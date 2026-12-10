"""Baut src/data/btc_daily.js aus Quellen, die eine kommerzielle Nutzung erlauben.

Aufruf aus dem Repo-Ordner (Python 3.11+, keine Zusatzpakete; mit -I, weil heruntergeladene Dateien gelesen werden):
  python3 -I scripts/kursdaten/build_btc_daily.py --raw /tmp/kursdaten-roh --fetch      # Rohdaten laden, dann bauen
  python3 -I scripts/kursdaten/build_btc_daily.py --raw /tmp/kursdaten-roh              # nur aus vorhandenen Rohdaten bauen
  Optionen: --end JJJJ-MM-TT (letzter Tag), --bitstamp-from JJJJ-MM-TT (erster Bitstamp-Tag, Standard: erster Tag
            der API), --out <Datei> (Standard src/data/btc_daily.js), --compare <alte btc_daily.js> (nur lesen)

Rohdaten (Ordner --raw, außerhalb des Repos; --fetch lädt sie, sonst werden sie nur gelesen):
  bitstamp/ohlc_*.json       Bitstamp, offizielle API /api/v2/ohlc/btcusd/?step=86400 (UTC-Tageskerzen ab 2011-09-13).
  mtgoxUSD.csv.gz            bitcoincharts-Archiv aller Mt.Gox-BTC/USD-Trades (unixzeit,preis,menge), Kopie aus
                             github.com/randypng/mtgox-history (Wayback-Abzug), SHA-256 wird geprüft.
  block-timestamps.csv       height,time aller Blöcke, github.com/bitcoin-data/block-arrival-times (CC0), bis Block 942357.
  electrum_checkpoints.json  Target je 2016er-Periode, github.com/spesmilo/electrum (MIT). Dient zur Prüfung der
                             nachgerechneten Difficulty und für die Zeit nach dem Ende der CC0-Liste (siehe unten).

Rechnung:
  Kurs        UTC-Tagesschluss. Vor dem ersten Bitstamp-Tag: letzter Mt.Gox-Trade des Tages (Menge > 0).
              Ab dem ersten Bitstamp-Tag: Schluss der Bitstamp-Tageskerze (Umsatz > 0). Tage ohne Handel:
              letzter Kurs fortgeschrieben (wird protokolliert). 4 signifikante Stellen.
  Difficulty  Je Periode nach der Konsensregel (Bitcoin Core pow.cpp) aus den Zeitstempeln nachgerechnet und gegen
              alle Electrum-Targets geprüft. Tageswert = Mittel über die Blöcke mit Zeitstempel am UTC-Tag, 4 Stellen.
  Hashrate    Σ (D · 2^32) / 86400 s über die Blöcke des UTC-Tags, in GH/s, dann 7-Tage-Mittel zentriert
              (d-3 … d+3, am Rand der Daten gekappt). 3 signifikante Stellen.
  Nach dem letzten Block der CC0-Liste fehlen Einzelzeitstempel. Dort ergibt sich die Dauer jeder Periode exakt aus
  zwei aufeinanderfolgenden Electrum-Targets (T_neu = T_alt · Dauer / 2 Wochen); die Blöcke der Periode werden
  gleichmäßig über diese Dauer verteilt. Hashrate und Difficulty sind dort Periodenmittel (Schätzung, wird protokolliert).
"""
import argparse, csv, datetime as dt, glob, gzip, hashlib, json, os, re, statistics, sys, time, urllib.request

UA = {'User-Agent': 'hashwerk-data-build'}
BITSTAMP_URL = 'https://www.bitstamp.net/api/v2/ohlc/btcusd/?step=86400&limit=1000&start=%d'
BITSTAMP_FIRST = '2011-09-13'  # erste Tageskerze der API
MTGOX_URL = 'https://raw.githubusercontent.com/randypng/mtgox-history/5050f60edcefec92396485954b80a03406c66f8f/raw/mtgoxUSD.csv.gz'
MTGOX_SHA256 = '1a880feeadfe3c535c54aec4e66912fa6f277b3fb14f00829f05a345ab4b91eb'
BLOCKS_URL = ('https://raw.githubusercontent.com/bitcoin-data/block-arrival-times/'
              '1bb1c1b750dcc4633a54f01cbaaed8d789c3f4c0/qa/block-timestamps/block-timestamps.csv')
BLOCKS_SHA256 = '85800b9110c2784f6711ebd348164f7de0a140692622251a4d8ee964a445046f'
ELECTRUM_URL = ('https://raw.githubusercontent.com/spesmilo/electrum/'
                'd54a1496eedadadd07c448cd1adff19a6a2ccaa9/electrum/chains/mainnet/checkpoints.json')
ELECTRUM_SHA256 = '99441e4e1b4cc347f9d4f6c2a0bbc7b06d43eafba2700b7d2902bdd1ea7e148d'
FIRST_DAY = dt.date(2010, 7, 18)
KNOWN_DAYS = ['2010-07-18', '2011-06-08', '2013-12-04', '2017-12-17', '2021-11-10', '2024-03-14']

# ---------------------------------------------------------------- Laden
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r:
        return r.read()

def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''): h.update(chunk)
    return h.hexdigest()

def fetch_pinned(path, url, want):
    if not (os.path.exists(path) and sha256(path) == want):
        print('lade', url)
        data = get(url)
        with open(path + '.tmp', 'wb') as f: f.write(data)
        os.replace(path + '.tmp', path)
    if sha256(path) != want: sys.exit('SHA-256 von %s passt nicht (erwartet %s)' % (path, want))

def fetch_bitstamp(folder):
    os.makedirs(folder, exist_ok=True)
    for old in glob.glob(os.path.join(folder, 'ohlc_*.json')): os.remove(old)
    t, page = int(dt.datetime.fromisoformat(BITSTAMP_FIRST).replace(tzinfo=dt.UTC).timestamp()), 0
    while True:
        raw = get(BITSTAMP_URL % t)
        candles = json.loads(raw)['data']['ohlc']
        with open(os.path.join(folder, 'ohlc_%02d.json' % page), 'wb') as f: f.write(raw)
        print('Bitstamp Seite %d: %d Kerzen ab %s' % (page, len(candles), dt.datetime.fromtimestamp(t, dt.UTC).date()))
        if len(candles) < 1000: break
        t, page = max(int(c['timestamp']) for c in candles) + 86400, page + 1
        time.sleep(1)  # höflich bleiben

# ---------------------------------------------------------------- Difficulty
INTERVAL, TIMESPAN = 2016, 14 * 24 * 3600
def c2t(c):
    s, w = c >> 24, c & 0x007fffff
    return w >> 8 * (3 - s) if s <= 3 else w << 8 * (s - 3)
def t2c(t):
    s = (t.bit_length() + 7) // 8
    c = t << 8 * (3 - s) if s <= 3 else t >> 8 * (s - 3)
    if c & 0x00800000: c >>= 8; s += 1
    return c | s << 24
POW_LIMIT = c2t(0x1d00ffff)

def block_times(raw):
    times = []
    with open(os.path.join(raw, 'block-timestamps.csv')) as f:
        for row in csv.reader(f):
            if not row or not row[0].isdigit(): continue
            if int(row[0]) != len(times): sys.exit('Lücke in block-timestamps.csv bei Höhe %d' % len(times))
            times.append(int(row[1]))
    return times

def period_targets(times, checkpoints):
    """Target je Periode: aus den Zeitstempeln nachgerechnet, geprüft gegen Electrum, danach aus Electrum."""
    targets = [POW_LIMIT]
    for k in range(1, len(times) // INTERVAL + 1):
        span = min(max(times[k * INTERVAL - 1] - times[(k - 1) * INTERVAL], TIMESPAN // 4), TIMESPAN * 4)
        targets.append(c2t(t2c(min(targets[-1] * span // TIMESPAN, POW_LIMIT))))
    checked = 0
    for idx, (_, tgt) in enumerate(checkpoints):  # Eintrag idx = Target der Periode idx+1
        k = idx + 1
        if k < len(targets):
            if targets[k] != tgt: sys.exit('Difficulty weicht in Periode %d von Electrum ab' % k)
            checked += 1
        else:
            targets.append(tgt)
    return targets, checked

def extend_times(times, targets):
    """Zeitstempel nach dem Ende der CC0-Liste: Periodendauer aus zwei Targets, Blöcke gleichmäßig verteilt."""
    n_known, out = len(times), list(times)
    k = (n_known - 1) // INTERVAL  # Periode des letzten bekannten Blocks
    while k + 1 < len(targets):    # Dauer der Periode k folgt aus Target k+1
        first, last = k * INTERVAL, (k + 1) * INTERVAL - 1
        ratio = targets[k + 1] / targets[k]
        if not 0.26 < ratio < 3.9: sys.exit('Periode %d: Dauer nicht eindeutig (gekappt)' % k)
        span = TIMESPAN * ratio  # Zeit vom ersten bis zum letzten Block der Periode (2015 Abstände)
        if len(out) == first:    # erster Block der Periode: ein mittlerer Abstand nach dem letzten der Vorperiode
            out.append(round(out[-1] + span / (INTERVAL - 1)))
        t_last = out[first] + span
        h0, t0 = len(out) - 1, out[-1]
        for h in range(h0 + 1, last + 1):
            out.append(round(t0 + (t_last - t0) * (h - h0) / (last - h0)))
        k += 1
    return out, n_known

def day_of(ts): return dt.datetime.fromtimestamp(ts, dt.UTC).date()

def chain_daily(times, targets):
    work, dsum, cnt = {}, {}, {}
    for h in range(1, len(times)):
        d = day_of(times[h]); D = POW_LIMIT / targets[h // INTERVAL]
        work[d] = work.get(d, 0.0) + D * 2**32
        dsum[d] = dsum.get(d, 0.0) + D; cnt[d] = cnt.get(d, 0) + 1
    last_full = day_of(times[-1]) - dt.timedelta(days=1)
    hash_gh = {d: w / 86400 / 1e9 for d, w in work.items() if d <= last_full}
    diff = {d: dsum[d] / cnt[d] for d in dsum if d <= last_full}
    return hash_gh, diff, last_full

# ---------------------------------------------------------------- Kurse
def mtgox_closes(raw, cut):
    closes, prev = {}, 0
    with gzip.open(os.path.join(raw, 'mtgoxUSD.csv.gz'), 'rt') as f:
        for line in f:
            ts, price, amount = line.strip().split(',')
            ts = int(ts)
            if ts < prev: sys.exit('mtgoxUSD.csv ist nicht zeitlich sortiert')
            prev = ts
            if ts >= cut: break
            if float(amount) > 0 and float(price) > 0: closes[day_of(ts)] = float(price)
    return closes

def bitstamp_closes(raw):
    closes = {}
    pages = sorted(glob.glob(os.path.join(raw, 'bitstamp', '*.json')))
    if not pages: sys.exit('keine Bitstamp-Seiten in %s/bitstamp (erst mit --fetch laden)' % raw)
    for p in pages:
        for c in json.load(open(p))['data']['ohlc']:
            if float(c['volume']) > 0: closes[day_of(int(c['timestamp']))] = float(c['close'])
    today = dt.datetime.now(dt.UTC).date()
    closes.pop(today, None)  # laufender Tag ist noch nicht geschlossen
    return closes

# ---------------------------------------------------------------- Ausgabe
def sig(x, n):
    if x == 0: return '0'
    s = ('%.' + str(n) + 'g') % x
    if 'e' in s: s = '%.0f' % float(s)
    if s.startswith('0.'): s = s[1:]
    return s

def load_js(path):
    s = open(path).read()
    first = dt.date.fromisoformat(re.search(r"BTC_DAILY_FIRST = '([\d-]+)'", s).group(1))
    out = {}
    for name in ('BTC_DAILY_PRICE', 'BTC_DAILY_HASH_GH', 'BTC_DAILY_DIFF'):
        m = re.search(name + r' = \[([^\]]*)\]', s)
        if m: out[name] = {first + dt.timedelta(i): float(x) for i, x in enumerate(m.group(1).split(','))}
    return out

def compare(old_path, new):
    old = load_js(old_path)
    for name, label in (('BTC_DAILY_PRICE', 'Kurs'), ('BTC_DAILY_HASH_GH', 'Hashrate')):
        a, b = old[name], new[name]
        common = sorted(set(a) & set(b))
        dev = [(100 * (b[d] / a[d] - 1), d) for d in common]
        print('%s: %d gemeinsame Tage (%s … %s), mittl. |Abw.| %.2f %%, Median %.2f %%, max %.1f %% (%s), Tage > 5 %%: %d, gleich: %d' % (
            label, len(common), common[0], common[-1], statistics.mean(abs(x) for x, _ in dev),
            statistics.median(abs(x) for x, _ in dev), *max((abs(x), d) for x, d in dev),
            sum(1 for x, _ in dev if abs(x) > 5), sum(1 for d in common if sig(a[d], 9) == sig(b[d], 9))))
        years = sorted({d.year for d in common})
        for y in years:
            v = [(abs(x), d) for x, d in dev if d.year == y]
            print('   %d  n=%3d  mittl. %.2f %%  max %.1f %% (%s)' % (y, len(v), statistics.mean(x for x, _ in v), *max(v)))
    print('Bekannte Tage (alt → neu):')
    for s in KNOWN_DAYS:
        d = dt.date.fromisoformat(s)
        cells = []
        for name in ('BTC_DAILY_PRICE', 'BTC_DAILY_HASH_GH'):
            o, n = old[name].get(d), new[name].get(d)
            cells.append('%s %s → %s (%+.2f %%)' % (name[10:], sig(o, 4), sig(n, 4), 100 * (n / o - 1)) if o and n else '-')
        print('  %s  %s  DIFF %s' % (s, '  '.join(cells), sig(new['BTC_DAILY_DIFF'][d], 4)))

def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--raw', required=True, help='Ordner mit den Rohdaten (nicht im Repo)')
    ap.add_argument('--fetch', action='store_true', help='Rohdaten laden bzw. aktualisieren')
    ap.add_argument('--end', help='letzter Tag (Standard: letzter Tag mit Kurs und Hashrate)')
    ap.add_argument('--bitstamp-from', help='ab diesem Tag Bitstamp, davor Mt.Gox (Standard: erster Bitstamp-Tag)')
    ap.add_argument('--out', default='src/data/btc_daily.js')
    ap.add_argument('--compare', help='alte btc_daily.js zum Vergleich (nur lesen)')
    a = ap.parse_args()
    os.makedirs(a.raw, exist_ok=True)
    if a.fetch:
        fetch_pinned(os.path.join(a.raw, 'mtgoxUSD.csv.gz'), MTGOX_URL, MTGOX_SHA256)
        fetch_pinned(os.path.join(a.raw, 'block-timestamps.csv'), BLOCKS_URL, BLOCKS_SHA256)
        fetch_pinned(os.path.join(a.raw, 'electrum_checkpoints.json'), ELECTRUM_URL, ELECTRUM_SHA256)
        fetch_bitstamp(os.path.join(a.raw, 'bitstamp'))
    for name, want in (('mtgoxUSD.csv.gz', MTGOX_SHA256), ('block-timestamps.csv', BLOCKS_SHA256),
                       ('electrum_checkpoints.json', ELECTRUM_SHA256)):
        if sha256(os.path.join(a.raw, name)) != want: sys.exit('%s fehlt oder hat eine andere SHA-256 (--fetch)' % name)

    # Blockchain: Difficulty, Hashrate
    times = block_times(a.raw)
    checkpoints = json.load(open(os.path.join(a.raw, 'electrum_checkpoints.json')))
    targets, checked = period_targets(times, checkpoints)
    print('Difficulty: %d Perioden aus Zeitstempeln, alle %d Electrum-Targets im Überlapp gleich' % (len(times) // INTERVAL + 1, checked))
    all_times, n_known = extend_times(times, targets)
    est_from = day_of(times[-1])  # ab diesem Tag (einschließlich) sind Hashrate und Difficulty Periodenmittel
    print('CC0-Zeitstempel bis Block %d (%s UTC); geschätzt bis Block %d (%s)' % (
        n_known - 1, dt.datetime.fromtimestamp(times[-1], dt.UTC).strftime('%Y-%m-%d %H:%M'),
        len(all_times) - 1, day_of(all_times[-1])))
    hash_day, diff_day, hash_end = chain_daily(all_times, targets)

    # Kurse
    bs = bitstamp_closes(a.raw)
    bs_first = max(min(bs), dt.date.fromisoformat(a.bitstamp_from)) if a.bitstamp_from else min(bs)
    cut = int(dt.datetime.combine(bs_first, dt.time(), dt.UTC).timestamp())
    gox = mtgox_closes(a.raw, cut)
    price_end = max(bs)
    end = min(hash_end, price_end)
    if a.end: end = min(end, dt.date.fromisoformat(a.end))
    days = [FIRST_DAY + dt.timedelta(i) for i in range((end - FIRST_DAY).days + 1)]

    P, H, D, filled, last_p, last_d = [], [], [], {'Mt.Gox': [], 'Bitstamp': []}, None, None
    hash_first = FIRST_DAY  # Fenster am Reihenanfang gekappt (so war auch die alte Datei gebaut)
    for d in days:
        src = gox if d < bs_first else bs
        p = src.get(d)
        if p is None:
            if last_p is None: sys.exit('kein Kurs am Starttag %s' % d)
            p = last_p; filled['Mt.Gox' if d < bs_first else 'Bitstamp'].append(d.isoformat())
        P.append(p); last_p = p
        win = [hash_day.get(d + dt.timedelta(k), 0.0) for k in range(-3, 4) if hash_first <= d + dt.timedelta(k) <= hash_end]
        H.append(sum(win) / len(win))
        last_d = diff_day.get(d, last_d); D.append(last_d)
    for k, v in filled.items():
        print('Kurs %s: %d Tage ohne Handel fortgeschrieben %s' % (k, len(v), v[:12] + (['…'] if len(v) > 12 else [])))
    print('Tage %d (%s … %s), Mt.Gox bis %s, Bitstamp ab %s, Hashrate/Difficulty geschätzt ab %s' % (
        len(days), days[0], days[-1], bs_first - dt.timedelta(1), bs_first, est_from))

    tail = ('; ab %s (Ende der CC0-Liste, im 7-Tage-Mittel ab %s)\n//   Periodenmittel: Dauer jeder 2016er-Periode aus den Targets der Electrum-Checkpoints (github.com/spesmilo/electrum,\n//   MIT), Blöcke gleichmäßig verteilt; Schätzung, im Rückwärtstest 2025 im Mittel 2 %% Abweichung' % (
                est_from, est_from - dt.timedelta(3)) if est_from <= end else '')
    head = [
        '// Echte Tageswerte für Bitcoin: Kurs in USD (UTC-Tagesschluss), Netz-Hashrate in GH/s (7-Tage-Mittel, zentriert),',
        '// Difficulty (Mittel über die Blöcke des UTC-Tags). Erzeugt mit scripts/kursdaten/build_btc_daily.py, Stand %s.' % end,
        '// Kurs ab %s: Bitstamp (bitstamp.net, offizielle API, Tageskerzen BTC/USD).' % bs_first,
        '// Kurs %s bis %s: Mt.Gox-Trades aus dem Archiv von bitcoincharts.com (mtgoxUSD.csv.gz; Kopie aus' % (FIRST_DAY, bs_first - dt.timedelta(1)),
        '//   github.com/randypng/mtgox-history, Wayback-Abzug, SHA-256 %s…). Keine Lizenz bekannt, Restrisiko.' % MTGOX_SHA256[:16],
        '// Hashrate und Difficulty: eigene Rechnung nach der Konsensregel aus Block-Zeitstempeln (Bitcoin Block Arrival',
        '//   Time Dataset, github.com/bitcoin-data/block-arrival-times, CC0)%s.' % tail,
    ]
    with open(a.out, 'w') as f:
        f.write('\n'.join(head) + '\n')
        f.write("export const BTC_DAILY_FIRST = '%s';\n" % FIRST_DAY)
        f.write('export const BTC_DAILY_PRICE = [%s];\n' % ','.join(sig(x, 4) for x in P))
        f.write('export const BTC_DAILY_HASH_GH = [%s];\n' % ','.join(sig(x, 3) for x in H))
        f.write('export const BTC_DAILY_DIFF = [%s];\n' % ','.join(sig(x, 4) for x in D))
    print('geschrieben:', a.out, os.path.getsize(a.out), 'Bytes')
    if a.compare:
        compare(a.compare, load_js(a.out))

if __name__ == '__main__':
    main()
