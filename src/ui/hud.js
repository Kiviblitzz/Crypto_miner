import { auftragskarte, schrittHandgriff, teileChips, teileOrt, warteHinweis, zeigeAuftrag } from './auftrag.js';
import { ALGO_LABEL } from '../data/coins.js';
import { PLACEABLE, PART } from '../data/hardware.js';
import { FACILITIES, FACILITY, CHAPTERS, FEATURES } from '../data/world.js';
import { fmtUSD, fmtNum, fmtCoin, fmtHash, fmtDate, fmtWatt } from '../sim/game.js';
import { skillCard, pointCard, POT_SVG } from './skills.js';
import { POTS } from '../data/skills.js';
import { toDay, inHeatwave } from '../data/history.js';
import { PEOPLE, talkWho, KEEPSAKE } from '../data/story.js';
import { endlessGoals } from './finale.js';
import { unreadChats } from './chat.js';
import { icon } from './icons.js';
import { papaPrompt } from './papa.js';
import { keyLabel as K, keyHtml as KH, kbd, keyFor, is as keyIs } from '../keys.js';
import { jobRows } from './jobs.js';
import { stromBadge } from './strom.js';
import { updateBetriebHUD, circuitLoad, powerOutText, siteTemperatureText } from './betrieb.js';
import { T } from '../i18n/index.js';
import { uiSkala } from './skala.js';
import { PNAME } from './inspektor.js';
import { Vector3 } from 'three';
import { pcScreen } from '../world/monitor.js';
import { HOUSE_OFF, LV } from '../world/house.js';

const $ = (s) => document.querySelector(s);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const featureIcons = { build: 'shop', market: 'boerse', phone: 'handy', bills: 'konto', company: 'bude', skills: 'baum', ranking: 'logbuch', map: 'karte', heat: 'waermebild', speed2: 'schnell', speed3: 'schnell', rigs: 'rigs', autosell: 'verkauf', coins: 'btc', cold: 'schloss', loan: 'bank', buycoins: 'kauf' };
export const SPEEDS = [{ l: 'II', v: 0, t: 'Pause' }, { l: '1×', v: 1, t: 'Echtzeit – eine Sekunde ist eine Sekunde' }, { l: '60×', v: 2, t: '1 Minute pro Sekunde' }, { l: '1 h/s', v: 3, t: '1 Stunde pro Sekunde – ein Tag in 24 s' }, { l: '6 h/s', v: 4, t: '6 Stunden pro Sekunde – ein Tag in 4 s' }, { l: '2 Tage/s', v: 5, t: '2 Tage pro Sekunde' }, { l: '8 Tage/s', v: 6, t: '8 Tage pro Sekunde' }];
export const FAC_ACC = { kinder: 'die Wohnung', keller: 'den Keller', werkstatt: 'die Werkstatt', halle: 'die Halle', rz: 'das RZ', fjord: 'die Fjordhalle' };
// Spätere Lektionen haben ihren Platz auf derselben Auftragskarte.
const LESSON_LINE = { phone: 'Handy ansehen', bills: 'Kontoauszug ansehen', speed3: 'Zeit vorspulen', heat: 'Wärmebild ansehen', rigs: 'Rigs im Shop ansehen', autosell: 'Auto-Verkauf ansehen', company: 'Meine Bude ansehen', coins: 'Coin am Rechner einstellen', cold: 'Cold-Wallet ansehen', map: 'Karte ansehen', ranking: 'Logbuch ansehen', loan: 'Bankkredit ansehen', buycoins: 'Börse ansehen' };
const potSvg = (k, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${POT_SVG[k] || POT_SVG.w}</svg>`; // Erfahrungstöpfe (Werkstatt, Rechner, Geschäft)

function monitorEdge(world, prop) {
  const mesh = prop.label === 'PC-Monitor' && pcScreen(world)?.mesh;
  // Das Gehäuse ist 32 cm hoch, die Bildfläche 28,5 cm (furniture.js, rooms.js).
  if (mesh) return mesh.localToWorld(new Vector3(0, mesh.geometry.parameters.height / 2 + .0175, 0)).toArray();
  return [prop.c[0], prop.c[1] + (prop.s?.[1] ?? .4) / 2, prop.c[2]];
}

// Alle Punkte liegen im selben Szenenraum. Die Höhe gehört nur zum letzten Punkt.
export function markerAngabe(start, weg, zielHoehe) {
  let meter = 0, von = start;
  for (const punkt of weg) {
    meter += Math.hypot(punkt[0] - von[0], punkt[1] - von[1], punkt[2] - von[2]);
    von = punkt;
  }
  const hoehe = zielHoehe(von);
  return { meter: Math.round(meter), pfeil: hoehe > 0 ? '↑' : hoehe < 0 ? '↓' : '' };
}

const lokal = (p, off) => [p[0] - off[0], p[1] - off[1], p[2] - off[2]];
const bodenMeter = (a, b) => Math.round(Math.hypot(a[0] - b[0], a[2] - b[2]));
const grafikkartenPaket = g => g.s.parcels?.find(p => p.items.some(it => g.itemGpus(it)));
// Hauskoordinaten: Das Schild steht am Objekt, die Gehstrecke liegt auf dem Boden.
export function hausWeg(P, zone, start, target, ende) {
  // shortcut: Im Zimmer zählt die direkte Bodenstrecke; bei unterteilten Räumen Zwischenpunkte ergänzen.
  if (ende && (zone === 'kel' && target === 'keller' || zone === 'apt' && target === 'kinder')) {
    return { punkt: ende, ziel: ende, meter: bodenMeter(start, ende), final: true };
  }
  // Beide Treppen münden nebeneinander im Eingang. Erst hier kann man die Seite wechseln.
  const kehre = [P.landing[0], P.stairTop[1], P.haustuerSpawn.z];
  const oben = [[P.aptDoor, LV.L0], [P.landing, LV.L0], [kehre, LV.LE]];
  const unten = [[[P.stairTop[0], kehre[1], kehre[2]], LV.LE], [P.stairTop, LV.LE], [P.stairBottom, LV.LK],
    [[P.stairBottom[0], P.kellerNiche[1], P.kellerNiche[2]], LV.LK], [P.kellerNiche, LV.LK], [P.kellerDoor, LV.LK]];
  let punkte = [...oben, ...unten];
  if (target === 'haustuer') punkte = [...(zone === 'kel' || zone === 'low' ? unten.reverse() : oben), [P.haustuer, LV.LE]];
  else if (target === 'parcels') punkte = zone === 'apt' ? [oben[0]] : [...unten.reverse(), oben[2], oben[1]];
  else if (target !== 'keller') punkte.reverse();
  if (ende) punkte.push([ende, target === 'keller' ? LV.LK : LV.L0]);
  // Im Ausgangszimmer führt der Weg zuerst durch die eigene Tür.
  const zimmer = zone === 'apt' || zone === 'kel';
  if (zimmer) punkte.unshift([start, start[1]]);
  // Rückwärts ist die Reststrecke hinter jedem Projektionspunkt schon bekannt.
  let rest = 0, meter = 0, naechster = 0, abstand = Infinity;
  for (let i = punkte.length - 1; i > 0; i--) {
    const [a, ay] = punkte[i - 1], [b, by] = punkte[i];
    const dx = b[0] - a[0], dy = by - ay, dz = b[2] - a[2];
    const laenge = Math.hypot(dx, dy, dz);
    if (!zimmer || i === 1) {
      const x = start[0] - a[0], y = start[1] - ay, z = start[2] - a[2];
      const t = laenge ? Math.min(1, Math.max(0, (x * dx + y * dy + z * dz) / (laenge * laenge))) : 0;
      const quer = Math.hypot(x - t * dx, y - t * dy, z - t * dz);
      if (quer < abstand) {
        abstand = quer;
        meter = rest + (1 - t) * laenge;
        naechster = t > .96 ? Math.min(i + 1, punkte.length - 1) : i;
      }
    }
    rest += laenge;
  }
  const ziel = punkte.at(-1)[0];
  // Auf dem letzten geraden Stück ergibt sich so der direkte Abstand zum Ziel.
  return { punkt: punkte[naechster][0], ziel, meter: Math.round(Math.hypot(meter, abstand)), final: naechster === punkte.length - 1 };
}

// Nächste freie Position der linken oberen Schildecke, in Bildschirm-Pixeln.
function schildPlatz(x, y, breite, hoehe, tafeln, luft, rand) {
  const maxX = Math.floor(innerWidth - breite), maxY = Math.floor(innerHeight - hoehe);
  const begrenze = (v, max) => Math.min(max, Math.max(0, Math.round(v)));
  x = begrenze(x, maxX); y = begrenze(y, maxY);
  const frei = (l, o) => tafeln.every(r => l + breite <= r.left - luft || l >= r.right + luft ||
    o + hoehe <= r.top - luft || o >= r.bottom + luft);
  if (frei(x, y)) return [x, y];
  const xs = new Set([x, 0, maxX]), ys = new Set([y, 0, maxY]);
  for (const r of tafeln) {
    xs.add(Math.floor(r.left - luft - breite)); xs.add(Math.ceil(r.right + luft));
    ys.add(Math.floor(r.top - luft - hoehe)); ys.add(Math.ceil(r.bottom + luft));
  }
  let beste = Infinity, platz = null;
  for (const l of xs) for (const o of ys) {
    // Ein Randpfeil bleibt an seiner Seite, solange dort ein freies Stück ist.
    const d = (l - x) ** 2 + (o - y) ** 2 + (rand && l !== x ? innerWidth ** 2 + innerHeight ** 2 : 0);
    if (l >= 0 && l <= maxX && o >= 0 && o <= maxY && d < beste && frei(l, o)) { platz = [l, o]; beste = d; }
  }
  return platz;
}

export const HUD_METHODS = {
  // ---------- Topbar ----------
  speedBar() {
    const el = $('#speed'), s = this.g.s;
    el.innerHTML = '';
    el.classList.toggle('hidden', !!s.flags.tutor && !this.g.has('speed2'));
    for (const [level, name, key, symbol] of [[0, T`Pause`, 'halt', 'pause'], [1, T`Normal`, 'sp1', 'play'], [3, T`Vorspulen`, 'speed', 'schnell']]) {
      const wert = key === 'speed' ? `<span class="speed-wert">${kbd(key)}<small></small></span>` : '';
      const wort = key === 'sp1'
        ? `<span class="speed-name speed-manuell" data-max="${SPEEDS.at(-1).l}"><span>${esc(name)}</span><small></small></span>`
        : `<span class="speed-name">${esc(name)}</span>`;
      const b = h(`<button type="button" title="${esc(name)} (${KH(key)})" aria-label="${esc(name)}">${icon(symbol, 16)}${wort}${wert}</button>`);
      b.onclick = () => key === 'speed' ? this.vorspulen() : this.setSpeed(level);
      if (!this.speedOk(level)) b.classList.add('hidden');
      el.append(b);
    }
    s.speed ??= 0;
    if (s.speed) this.lastSpeed = s.speed;
    this.paintSpeed();
  },
  paintSpeed() {
    const speed = this.g.s.speed, run = this.spultVor();
    [...$('#speed').children].forEach((b, i) => {
      const active = i === (run ? 2 : speed ? 1 : 0);
      b.classList.toggle('on', active);
      b.setAttribute('aria-pressed', active);
      if (i > 0) b.querySelector('small').textContent = active && speed > 1 ? SPEEDS[speed].l : '';
    });
    const band = $('#wait-band');
    band.classList.toggle('hidden', !run);
    if (run) {
      band.innerHTML = `${icon('schnell', 20)}<b>${T`Vorspulen`}</b><span>${esc(this.waitRun.target.text)}</span><span class="wait-stop">${kbd('speed')} ${T`Stopp`}</span>`;
    }
  },
  top() {
    const g = this.g, s = g.s;
    const vf = s.frac ?? 0.5, day = vf > 0.27 && vf < 0.79; // Spielzeit, nicht das nachziehende Licht (world.visFrac)
    const mins = Math.floor((vf - Math.floor(vf)) * 1440 + 1e-8) % 1440;
    const clk = s.speed >= 5 && !this.mk?.where && !this.spultVor() ? '' : `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
    const hot = inHeatwave(s.day), dk = `${s.day}|${clk}|${day}|${hot}`;
    if (dk !== this.dateKey) { // nur bei Minutenwechsel ins DOM schreiben
      this.dateKey = dk;
      $('#date').innerHTML = `<span class="date-day">${fmtDate(s.day, true)}</span>${clk ? `<span class="clk">${clk}</span>` : ''}<span class="tod">${icon(day ? 'sonne' : 'mond', 16)}</span>${hot ? `<span class="hw-ic">${icon('hitze', 16)}</span>` : ''}`;
    }
    this.pauseTag(); // Tempo 0: klares „Pausiert“-Schild
    if (this.sleeping && this.tipps?.cardId === 'nacht') this.tipps.closeCard(true);
    if (this.w.aim?.prop?.action === 'sleep' && (this.sleeping ? !this.hideBedHint : this.hideBedHint && !this.tooEarly())) this.prompt(this.w.aim);
    const btc = g.price('BTC'), btc7 = g.price('BTC', s.day - 7) || btc;
    const ch = ((btc / btc7 - 1) * 100);
    let sh = g.algoHash('sha256'), shAlgo = 'sha256';
    if (!sh) { for (const a of ['scrypt', 'ethash', 'kawpow', 'kheavy', 'equihash', 'rx', 'cn']) { const v = g.algoHash(a); if (v) { sh = v; shAlgo = a; break; } } }
    const smc = g.summary[s.current], heat = $('#heat');
    const heatLevel = smc && !smc.tripped ? Math.max(0, Math.min(1, (smc.temp - 38) / 12)) : 0;
    if (heat.style.opacity !== String(heatLevel)) heat.style.opacity = heatLevel;
    const nw = g.netWorthFast();
    const now = performance.now(), k = 1 - Math.exp(-Math.min(2, (now - (this.lastTop || now - 200)) / 1000) / 0.22); this.lastTop = now;
    const ease = (cur, target) => (cur == null || Math.abs(target - cur) > Math.abs(target) * 0.5 + 1e4 || Math.abs(target - cur) < 0.005 ? target : cur + (target - cur) * k);
    this.dCash = ease(this.dCash, s.cash); this.dNw = ease(this.dNw, nw);
    const mOn = !s.feat || s.flags.miningStarted;
    for (const [id, ok] of [['#st-hash', mOn], ['#st-nw', g.has('rigs')], ['#st-btc', !s.flags.tutor || g.has('market')]]) $(id).style.display = ok ? '' : 'none';
    document.body.classList.toggle('tut-nobtc', !!s.flags.tutor && !g.has('market')); // Anlernen: Bitcoin-Kurs erst mit der Börse (CSS erzwingt sonst die Anzeige)
    // Erklärungen zu Kontostand, Vermögen, Gewinn: eigener Tooltip mit Aufschlüsselung (ui/tipps.js hudTips)
    const ob = g.owed?.() || 0, dl = (g.nextBillDay?.() ?? s.day + 99) - s.day;
    const bsub = ob > 0 ? T`Rechnung offen` : mOn && s.flags.miningStarted && dl >= 0 && dl <= 3 ?
      (dl <= 0 ? T`Abrechnung heute` : dl === 1 ? T`Abrechnung morgen` : T`Abrechnung in ${dl} Tagen`) : '';
    const profitOn = !!(mOn && s.flags.miningStarted), amount = profitOn ? g.dailyProfit().net : 0;
    // Kontostand: feste Knoten, nur Text und Klasse wechseln – sonst begänne das Aufleuchten (flashCash) alle 200 ms von vorn und bliebe hängen
    const ce = $('#st-cash');
    if (!ce.querySelector('.cv')) ce.innerHTML = `<div class="l">${T`Kontostand`}</div><div class="cash-row"><div class="v"><span class="cv"></span></div></div>`;
    const cv = ce.querySelector('.cv');
    const whole = Math.abs(this.dCash) < 1 || (this.dCash !== s.cash && Math.abs(this.dCash) < 100);
    const ct = fmtUSD(whole ? Math.sign(this.dCash) * Math.round(Math.abs(this.dCash)) : this.dCash);
    if (cv.textContent !== ct) cv.textContent = ct; cv.classList.toggle('neg', s.cash < 0);
    const put = (id, html) => { const c = (this.topHtml ||= {}); if (c[id] !== html) { c[id] = html; $(id).innerHTML = html; } }; // nur bei Änderung ins DOM (Animationen laufen durch)
    put('#st-nw', `<div class="l">Vermögen</div><div class="v">${fmtUSD(this.dNw)}</div>`);
    $('#st-profit').style.display = bsub || profitOn ? '' : 'none';
    put('#st-profit', `<span class="cost-row">${profitOn ? `<span class="v ${amount < 0 ? 'neg' : 'pos'}"><span class="cost-value">${amount < 0 ? '−' : '+'}${fmtUSD(Math.abs(amount))}</span></span> <span class="cost-label">${T`/ Tag`}</span>` : ''}${bsub ? ` <span class="bill-due${ob > 0 ? ' neg' : ''}">${profitOn ? '· ' : ''}${esc(bsub)}</span>` : ''}</span>`);
    put('#st-btc', `<div class="l">${T`Bitcoin`}</div><div class="v">${icon('btc', 16)} ${fmtUSD(btc)} <small class="${ch >= 0 ? 'pos' : 'neg'}">${ch >= 0 ? '▲' : '▼'} ${fmtNum(Math.abs(ch), 1)} %</small></div>`);
    put('#st-hash', `<div class="l">${ALGO_LABEL[shAlgo]} Hashrate</div><div class="v">${fmtHash(sh, shAlgo)}</div>`);
    const walletIcon = $('#st-wallet .cn');
    if (walletIcon && !walletIcon.firstElementChild) walletIcon.innerHTML = icon('btc', 16);
    if (!$('#hud-metrics')) ce.parentElement.append(h('<div id="hud-metrics"></div>'));
    put('#hud-metrics', `${mOn ? `<span>${icon('hash', 16)} ${fmtHash(sh, shAlgo)}</span>` : ''}${g.has('rigs') ? `<span>${esc(T`Vermögen`)} ${fmtUSD(this.dNw)}</span>` : ''}`);
  },

  // Tempo 0 (Taste, Knopf II): „Pausiert“-Schild oben, wie in Cities: Skylines – sonst steht die Zeit, ohne dass man es merkt
  pauseTag() {
    const s = this.g.s, on = s.speed === 0 && !this.paused && !this.sleeping && this.w.mode !== 'map' && !!$('#splash')?.classList.contains('hidden');
    let el = this.pTag; if (!el && !on) return;
    if (!el) { el = this.pTag = h(`<div id="pausetag" class="hidden eyebrow tag">${T`Pausiert`}</div>`); $('#rbox').append(el); }
    el.classList.toggle('hidden', !on); if (on) el.title = `Weiter mit ${K('halt')}`;
  },
  // Zielhinweis direkt am Objekt: wo der nächste Handgriff wartet
  objMarker() {
    const el = $('#objmark'); if (!el) return;
    const g = this.g, s = g.s, w = this.w, step = this.auftragSchritt?.id, gl = this.goalLine || '';
    const play = w.mode === 'play' && !this.paused && !this.sleeping && !this.morningOff && !w.cine && !this.modalKind && !this.inspUid && !this.mk?.where;
    const where = w.houseWhere?.(), home = where === 'apt' || (!where && w.facId === 'kinder');
    const weg = this.walkGoal;
    if (weg && (performance.now() > weg.until || where === (weg.id === 'keller' ? 'kel' : 'apt'))) {
      this.walkGoal = null;
      if (this.auftragView?.id === 'weg:' + weg.id) this.goals();
    }
    let pos = null, obj = null, label = '', kind = '', aimed = false, final = false, tdoor = null, parcelId;
    let pfad, fernBoden;
    const raum = id => id === w.facId ? w.room : (w.roomCache?.get(id) || w.roomCache?.get(id + ':dusty'))?.room;
    const route = (target, name, punkt) => {
      const off = HOUSE_OFF[target] || w.hoff;
      const ende = punkt && punkt.map((v, i) => v + off[i]);
      if (ende && HOUSE_OFF[target] && target !== w.facId) fernBoden = off[1] - w.hoff[1];
      const start = w.player.pos.toArray().map((v, i) => v + w.hoff[i]);
      pfad = hausWeg(w.house.points, where, start, target, ende);
      pos = lokal(pfad.punkt, w.hoff); label = name; kind = 'walk';
    };
    const pc = (name, unpack = false) => {
      const tower = g.facObjects(where ? 'kinder' : w.facId).find(o => o.type === 'tower');
      if (!tower) return;
      pos = [tower.x, .78, tower.z];
      if (where) { route('kinder', T`Wohnung`, pos); if (!home) return; }
      obj = w.entries?.get(tower.uid)?.group;
      label = name; kind = unpack ? 'unpack' : 'pc'; aimed = unpack ? w.aim?.unpackUid === tower.uid : w.aim?.uid === tower.uid;
    };
    const monitor = name => {
      const pr = raum(where ? 'kinder' : w.facId)?.props?.find(p => p.label === 'PC-Monitor');
      if (!home && where) { route('kinder', T`Wohnung`, pr?.c); return; }
      if (pr) { pos = monitorEdge(w, pr); obj = pcScreen(w)?.mesh; label = name; kind = 'monitor'; aimed = w.aim?.prop === pr; }
    };
    const go = this.shownGoal?.id;
    if (play && step !== 'look') {
      if (['move', 'letter', 'envelope'].includes(step) || gl === 'Papas Umschlag einstecken') {
        const papa = step === 'envelope' || !step, who = papa ? 'papa' : 'deniz', p = raum('kinder')?.letterSpots?.[who];
        if (!home && where) route('kinder', T`Wohnung`, p && [p[0], p[1] + .06, p[2]]);
        else if (p) { pos = [p[0], p[1] + .06, p[2]]; obj = w.letterItems?.[who]; label = papa ? T`Umschlag` : T`Brief`; kind = papa ? 'letter:papa' : 'letter'; aimed = w.aim?.letter === who; }
      } else if (step === 'parts' || go === 'collect') {
        const spots = raum('keller')?.looseSpots || {}, parts = Object.keys(s.loose || {}).filter(t => spots[t]);
        const t = parts.includes(this.markLoose) ? this.markLoose : parts[0], p = spots[t];
        pos = p && [p[0], p[1] + .1, p[2]];
        if (where && (pos || where !== 'kel')) route('keller', T`Keller`, pos);
        if (t && (!where || where === 'kel')) { this.markLoose = w.markLoose = t; obj = w.looseItems?.[t]; label = PNAME[t]; kind = 'loose:' + t; aimed = w.aim?.loose === t; }
      } else if (['carry', 'build', 'power', 'install', 'unpack'].includes(step) || ['pcbuild', 'look'].includes(go) || gl === 'Grafikkarte einbauen' || gl === 'Paket am PC auspacken') {
        const unpack = step === 'unpack' || gl === 'Paket am PC auspacken';
        pc(unpack ? T`Auspacken` : T`Dein PC`, unpack);
      } else if (step === 'parcel' || gl === 'Paket holen') {
        const gpuPaket = step === 'parcel' && grafikkartenPaket(g);
        const ablage = gpuPaket && w.drops?.get(gpuPaket.id);
        const dropped = w.dropMarks?.().find(p => !gpuPaket || p.id === gpuPaket.id);
        if (where && ablage?.house && ablage.fac && where !== (ablage.fac === 'keller' ? 'kel' : 'apt')) {
          route(ablage.fac, T`Paket`, lokal([ablage.x, ablage.y, ablage.z], HOUSE_OFF[ablage.fac]));
          parcelId = gpuPaket.id;
        } else if (dropped) { pos = dropped.pos; parcelId = dropped.id; final = true; }
        else {
          pos = w.parcelPos(); parcelId = gpuPaket?.id;
          if (pos && where) { route('parcels', T`Paket`, pos); final = pfad.final; }
        }
        if (pos) { kind = 'parcel'; label = T`Paket`; aimed = w.aim?.parcel != null && (parcelId == null || w.aim.parcel === parcelId); }
      } else if (!step && this.walkGoal && this.auftragView?.id === 'weg:' + this.walkGoal.id) {
        route(this.walkGoal.id, this.walkGoal.id === 'keller' ? T`Keller` : T`Wohnung`);
      } else if (step === 'chat') monitor(T`Nachricht`);
      else if (step === 'market' || step === 'sell' || gl === LESSON_LINE.buycoins || go === 'sell') monitor(T`Börse`);
      else if (step === 'order' || go === 'gpuorder' || (gl === this.shownGoal?.text && this.shownGoal.how?.key === 'build')) monitor(T`Shop`);
      else if (!step && gl.includes(' frei · ')) {
        const fu = FACILITIES.find(f => g.canUnlock(f.id)), door = this.exitDoor();
        if (fu && where) {
          const kel = fu.id === 'keller'; route(kel ? 'keller' : 'haustuer', fu.short);
          kind = 'unlock'; final = pfad.final && where === (kel ? 'low' : 'up'); tdoor = { kind: kel ? 'kellertuer' : 'haustuer', label: kel ? 'Kellertür' : 'Haustür' };
        } else if (fu && door) { pos = [door.c[0], Math.min(1.7, door.c[1] + .5), door.c[2]]; label = fu.short; kind = 'unlock'; aimed = w.aim?.door === door; }
      } else if (!step && gl === 'Umzugskisten auspacken') {
        const crate = Object.entries(w.papaCrates || {}).find(([sid]) => g.stockFind(sid));
        if (crate) { const [sid, mesh] = crate; pos = [mesh.position.x, .62, mesh.position.z]; obj = mesh; label = T`Kiste`; kind = 'crate:' + sid; aimed = w.aim?.prop?.key === sid; }
      } else if (!step && !go && !this.goalLesson && (gl.includes('bezahlen') || gl.includes('Rechnung zahlen')) && !g.has('phone')) monitor(T`Konto`);
    }
    w.zielLicht?.(pos, { klein: kind.startsWith('letter') });
    w.zielObjekt?.(obj || null);
    this.msgMark(play && !step && kind !== 'monitor' && s.flags.miningStarted && !g.has('phone') && unreadChats(s) > 0 && (home || w.facId === 'werkstatt' && g.homeOut()));
    const fremdziel = !!pos && !aimed;
    if (this.fremdziel !== fremdziel) { this.fremdziel = fremdziel; $('#prompt').classList.toggle('fremdziel', fremdziel); }
    const sp = pos && w.toScreen(...pos);
    this.objTarget = sp && sp.dist <= 2.2 ? { label, kind, pos, final, door: tdoor, parcelId } : null;
    if (!sp || aimed) { el.classList.add('hidden'); return; }
    el.classList.toggle('far', sp.dist > 8);
    el.classList.remove('hidden'); el.classList.toggle('edge', !sp.on); el.classList.toggle('left', !sp.on && sp.side < 0);
    const angabe = markerAngabe(w.camera.position.toArray(), [pfad ? lokal(pfad.ziel, w.hoff) : pos], ende => {
      const hoehe = w.zielHoehe(ende);
      // groundAt enthält nur den Boden des geladenen Zimmers und das Treppenhaus.
      if (fernBoden == null) return hoehe;
      const delta = fernBoden - w.player.pos.y;
      return Math.abs(delta) > 1.2 ? Math.sign(delta) : 0;
    });
    const meter = pfad?.meter ?? angabe.meter;
    const wort = angabe.pfeil ? angabe.pfeil + ' ' + label : label;
    const t = el.querySelector('.om-t'); if (t.textContent !== wort) t.textContent = wort;
    let dist = el.querySelector('.om-dist');
    if (!dist) { dist = h('<span class="om-dist"></span>'); t.after(dist); }
    const meters = T`${meter} m`;
    if (dist.textContent !== meters) dist.textContent = meters;
    const scale = uiSkala(), schild = el.querySelector('.om-in').getBoundingClientRect();
    const breite = schild.right - schild.left, hoehe = schild.bottom - schild.top;
    const x = sp.on ? sp.x - breite / 2 : sp.side < 0 ? 12 : innerWidth - 12 - breite;
    const y = (sp.front || sp.on ? sp.y : innerHeight * .55) - hoehe - 8 * scale;
    const tafeln = [];
    for (const tafel of document.querySelectorAll('#goals, #top .stats, #rbox, #sites, #keys, #dock, #wait-band, #alarm:not(.hidden), #toasts .toast, #featcards .featcard, .hcard:not(.wait), #tipcard')) {
      const r = tafel.getBoundingClientRect();
      if (r.right > r.left && r.bottom > r.top) tafeln.push(r);
    }
    // Auch Spitze, Schatten und die höhere HUD-Skala zählen zum sichtbaren Abstand.
    const platz = schildPlatz(x, y, breite, hoehe + 4 * scale, tafeln, 12 + 2 * scale, !sp.on);
    el.style.visibility = platz ? '' : 'hidden';
    if (platz) el.style.transform = `translate(${platz[0]}px, ${platz[1]}px)`;
  },
  // Kleines Brief-Symbol über dem PC-Monitor: Ungelesenes wartet, ist aber gerade nicht das Ziel (kein Pfeil am Rand)
  msgMark(on) {
    let el = document.getElementById('msgmark'); const w = this.w, pr = on && w.room?.props?.find((p) => p.label === 'PC-Monitor' && (w.facId === 'kinder' || p.home));
    const sp = pr && w.toScreen(...monitorEdge(w, pr));
    if (!sp || !sp.on || sp.dist > 9 || w.aim?.prop === pr) { el?.classList.add('hidden'); return; }
    if (!el) { el = h(`<div id="msgmark" class="hidden" title="${esc(T`Neue Nachricht am PC`)}"><span class="om-in">${icon('nachrichten', 16)}<span class="om-count"></span></span></div>`); document.body.append(el); }
    const count = el.querySelector('.om-count'), unread = String(unreadChats(this.g.s));
    if (count.textContent !== unread) count.textContent = unread;
    el.classList.remove('hidden'); el.style.transform = `translate(${Math.round(sp.x)}px, ${Math.round(sp.y)}px)`;
  },
  bumpWallet() { const el = $('#st-wallet'); if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); },
  jumpToast(msg) { // Einbau und Leistungszuwachs gehören in dieselbe Meldung.
    const now = performance.now(), mate = [...$('#toasts').children].reverse().find((e) => now - (e._t || 0) < 400 && e.classList.contains('good') && /eingebaut/i.test(e.textContent));
    let sub = ''; if (mate) { sub = ` · <span class="tsub">${mate.querySelector('.toast-body').innerHTML}</span>`; mate.remove(); }
    this.audio?.jump?.(); this.toast(msg + sub, 'good', 5500);
  },
  jumpFly(text, kind = 'jumpfly') {
    this.jumpNumber?.remove();
    clearTimeout(this.jumpNumberT);
    const row = $('#st-cash .cash-row'); if (!row) return;
    const el = h(`<span class="${kind}">${esc(text)}</span>`); row.append(el);
    this.jumpNumber = el; this.jumpNumberT = setTimeout(() => { el.remove(); this.jumpNumber = null; }, 1900);
  },
  // Erstes Gerät einer Klasse (Rig, FPGA, ASIC, Container): einmal eine kleine Karte mit dem, was es kann
  classCard(c, rt = '') {
    const g = this.g; let id = null; for (const f of g.s.unlocked || []) for (const o of g.s.fac[f]?.objects || []) { if (this.devClass(o.type) === c) id = o.type; for (const it of o.items || []) if (it?.id && this.devClass(it.id) === c) id = it.id; }
    const d = PLACEABLE[id]; if (!d) return;
    const gpuRef = (algo) => { let best = 0; for (const f of g.s.unlocked || []) for (const o of g.s.fac[f]?.objects || []) for (const gid of o.parts?.gpus || []) best = Math.max(best, PART[gid]?.hash?.[algo] || 0); if (!best) for (const p of g.partList('gpu')) best = Math.max(best, p.hash?.[algo] || 0); return best; };
    const T = { rig: 'Mining-Rig', fpga: 'FPGA-Board', asic: 'ASIC-Miner', container: 'Mining-Container' }[c];
    let sub = '';
    if (c === 'rig') sub = `Platz für ${d.maxGpu} Grafikkarten`;
    else if (c === 'container') sub = `Platz für ${d.slots} Miner`;
    else { const n = Math.round(d.hash / (gpuRef(d.algo) || Infinity)); sub = `${fmtHash(d.hash, d.algo)} · ${c === 'asic' && n >= 2 ? `so viel wie ${n.toLocaleString('de-DE')} Grafikkarten` : d.watt ? `nur ${fmtWatt(d.watt)}` : esc(d.short || d.name)}`; }
    if (rt && !/Grafikkarten$/.test(sub)) sub += ` · ${rt}`;
    document.getElementById('jumpcard')?.remove(); clearTimeout(this.jcT);
    const el = h(`<div id="jumpcard" class="hcard"><div class="hc-k">Neu</div><div class="hc-t">${esc(T)}</div><div class="hc-s">${sub}</div></div>`); document.body.append(el);
    this.audio?.jump?.();
    // 5,2 s sichtbar – solange Pause, Intro, Schlafszene oder Tagesbilanz (gleiche Stelle) davor sind, wartet die Karte unsichtbar
    const hid = () => this.paused || this.sleeping || this.modalKind === 'intro' || !!this.morningOff || !!document.getElementById('settings')?.matches(':not(.hidden)');
    let seen = 0; const tick = () => { if (!el.isConnected) return; const w = hid(); el.classList.toggle('wait', w); if (!w) seen += 250; if (seen >= 5200) { el.classList.add('out'); setTimeout(() => el.remove(), 500); return; } this.jcT = setTimeout(tick, 250); };
    el.classList.toggle('wait', hid()); this.jcT = setTimeout(tick, 250);
  },
  sites() {
    const el = $('#sites'); el.innerHTML = '';
    const g = this.g;
    const switcher = h(`<div class="site-switch" role="group" aria-label="${esc(T`Standort wechseln`)}"></div>`);
    for (const f of FACILITIES) {
      const un = g.s.unlocked.includes(f.id);
      if (g.siteGone(f.id)) continue; // gekündigte Wohnung
      const sm = g.summary[f.id] || (un ? g.facSummary(f.id) : null);
      if (!un) {
        if (g.canUnlock(f.id)) {
          const b = h(`<button type="button" class="site unlock" title="${T`Freischalten`}"><span class="n">${esc(f.short)}</span><span class="m">${f.cost > 0 ? `${this.money(f.cost)} · ` : ''}${T`freischalten`}</span></button>`);
          b.onclick = () => this.company('expansions');
          el.append(b);
        }
        continue; // gesperrte Standorte nicht ankündigen
      }
      const kw = sm.watt / 1000, cap = sm.capKw, ci = this.capInfo(f.id), sb = this.siteBits(f.id);
      const current = g.s.current === f.id;
      const caps = `${sb.plc ? `<span class="cp ${ci.sp >= 100 ? 'full' : ci.sp >= 80 ? 'warn' : ''}" title="Stellplätze für Rigs, Miner und Regale">${icon('platz', 16)}<em>${T`Platz`}</em> ${ci.plc}<i><b style="width:${ci.sp}%"></b></i></span>` : ''}${sb.pw || sm.circuits.length > 1 ? `<span class="cp power-load ${ci.pp >= 100 ? 'full' : ci.pp >= 80 ? 'warn' : ''}" title="Last am Stromanschluss">${icon('strom', 16)}<em>${T`Strom`}</em> ${ci.pw}<i><b style="width:${ci.pp}%"></b></i></span>` : ''}${circuitLoad(sm)}`;
      const b = h(`<div class="site ${current ? 'on' : ''}" data-fac="${f.id}"><div class="n">${esc(current ? (this.w.locationName() ?? f.short) : f.short)} ${g.s.fac[f.id].mothball ? '<b class="moth">· eingemottet</b>' : ''}${stromBadge(g, f.id)}</div>
        ${sb.temp ? `<div class="m" title="${kw < 10 ? kw.toFixed(2) : kw.toFixed(0)} / ${cap} kW">${icon('temp', 16)}<span class="site-temp">${siteTemperatureText(sm)}</span></div>` : ''}
        ${caps ? `<div class="caps">${caps}</div>` : ''}</div>`);
      b.onclick = () => { if (!current) this.goSite(f.id); };
      el.append(b);
      const pick = h(`<button type="button" class="${current ? 'on' : ''}" aria-pressed="${current}">${esc(f.short)}</button>`);
      pick.onclick = () => { if (!current) this.goSite(f.id); };
      switcher.append(pick);
    }
    updateBetriebHUD(this, el);
    if (switcher.childElementCount > 1) el.append(switcher);
    const hb = h(`<div class="site ${this.w.heatMode ? 'on' : ''}" title="Wärmebild ein/aus (Taste ${KH('heat')})"><div class="n">Wärmebild</div><div class="m">Taste ${KH('heat')}</div></div>`);
    hb.onclick = () => this.toggleHeat(); if (g.has('heat')) el.append(hb);
    const br = g.brokenIn(g.s.current);
    if (br.n) { const b = h(`<div class="site fix"><div class="n" title="Alle defekten Geräte hier reparieren">${br.n} defekt</div><div class="m">Alle reparieren: ${fmtUSD(br.c)}</div></div>`); b.onclick = () => { const n = g.repairAll(g.s.current); this.toast(n ? `${n} ${n === 1 ? 'Gerät' : 'Geräte'} repariert` : 'Nicht genug Geld.', n ? 'good' : 'bad'); this.sites(); }; el.append(b); }
  },
  flashCash(u) { const el = $('#st-cash'); if (!el) return; el.classList.remove('flash'); el.classList.toggle('loss', u < 0); void el.offsetWidth; el.classList.add('flash'); clearTimeout(this.flashT); this.flashT = setTimeout(() => el.classList.remove('flash'), 600); if (u > 0) this.jumpFly(`+${fmtUSD(u)}`, 'cashfly'); },
  // „Neu freigeschaltet“-Karte mit kurzer Erklärung
  featureCard(f) {
    if (!FEATURES[f]) return;
    (this.featQ ||= []).push(f);
    clearTimeout(this.featT); this.featT = setTimeout(() => this.showFeatures(), 60);
  },
  showFeatures() {
    const les = this.g.lesson(), isLes = les && (this.featQ || []).includes(les); // Anlernen: Lektionskarte darf neben der Handy-Nachricht stehen
    if (this.w.mode !== 'play' || this.paused || this.w.cine || document.getElementById('lvup') || this.lvQ || this.lvBusy || (!isLes && document.querySelector('#toasts .toast.msg'))) { clearTimeout(this.featT); this.featT = setTimeout(() => this.showFeatures(), 700); return; }
    const done = this.g.s.flags?.tutor ? this.g.s.learn?.done || {} : {}, q = (this.featQ || []).filter((f) => f === les || !done[f]); this.featQ = []; if (!q.length) return; // schon benutzt (z. B. Shop gleich geöffnet): keine nachträgliche „Neu“-Karte
    if (isLes) { this.lessonCard(les); return; }
    this.audio?.message();
    const box = $('#featcards'); box.innerHTML = '';
    const PRIO = ['market', 'build', 'skills', 'speed2', 'autosell', 'rigs', 'company', 'coins', 'cold', 'heat', 'map', 'techs', 'ranking', 'loan', 'buycoins', 'speed3', 'phone'];
    const top = [...q].sort((a, b) => (PRIO.indexOf(a) + 99) % 99 - (PRIO.indexOf(b) + 99) % 99)[0], rest = q.filter((f) => f !== top);
    const f = FEATURES[top], tk = f.key ? `<kbd class="fc-k">${esc(keyFor(f.key))}</kbd>` : '';
    const el = h(`<div class="featcard ${f.text ? '' : 'mini'}"><div class="fc-t eyebrow tag">${T`Neu`}</div><div class="fc-h">${icon(featureIcons[top] || 'neu', 28)}<span>${esc(f.title)}</span>${tk}</div>${f.text ? `<div class="fc-b">${f.text}</div>` : ''}${rest.length && top !== 'market' ? `<div class="fc-more">${T`Außerdem:`} ${rest.map((id) => esc(FEATURES[id].title)).join(', ')}</div>` : ''}</div>`);
    box.append(el); clearTimeout(this.featHide);
    this.featHide = setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); this.restoreLesson(); }, 600); }, top === 'market' ? 4000 : 5200); // danach die laufende Lektionskarte wieder hin
    this.speedBar(); this.dock(); this.keysHint(); this.sites(); this.goals();
  },
  // Anlernen (Game.tutorTick): Hinweiskarte mit Taste, bleibt stehen, bis man es benutzt hat (Game.learned → lessonDone)
  // Karte nur mit echter, überall gültiger Taste (T, B, M, H, Leertaste, I, K, L, C). Schritte ohne eigene Taste (Brief, Keller, Teile, Paket,
  // Schlafen, Einbau …) führen Ziel-Zeile und Marker – das E steht nur am Fadenkreuz, wenn man das Ding anschaut
  lessonKeyed(f) { const F = FEATURES[f]; if (!F) return false; if (f === 'bills') return this.g.has('phone'); return !F.pseudo && !!F.key && F.key !== 'E'; },
  lessonCard(f, quiet = false) {
    const F = FEATURES[f]; if (!F || this.g.lesson() !== f) return;
    const box = $('#featcards'); box.querySelectorAll('.featcard').forEach((x) => x.remove()); clearTimeout(this.featHide);
    if (!this.lessonKeyed(f)) { this.speedBar(); this.dock(); this.keysHint(); this.sites(); this.goals(); return; } // „benutzt“ zählt weiter über Game.learned
    if (f === 'phone') {
      if (!quiet) this.toast(`${T`Handy bereit`} ${kbd('phone')}`, 'info', 6000);
      this.dock(); this.keysHint(); return;
    }
    const ph = this.g.has('phone');
    if (!F.text) { // Anlernen: ganz kurz – Titel und Taste (die Erklärung steht, wenn nötig, in den Nachrichten)
      const title = f === 'bills' ? (ph ? 'Kontoauszug im Handy' : 'Kontoauszug am PC') : F.title, k = f === 'bills' ? (ph ? K('phone') : '') : keyFor(F.key);
      const el = h(`<div class="featcard lesson mini" data-f="${f}"><div class="fc-h">${icon(featureIcons[f] || 'tipp', 28)}<span>${esc(title)}</span>${k ? `<kbd class="fc-k">${esc(k)}</kbd>` : ''}</div></div>`);
      box.append(el); if (!quiet) this.audio?.message?.(); this.speedBar(); this.dock(); this.keysHint(); this.sites(); this.goals(); return;
    }
    const key = F.key && !F.pseudo ? `<kbd class="fc-k">${esc(keyFor(F.key))}</kbd>` : '';
    const el = h(`<div class="featcard lesson" data-f="${f}"><div class="fc-t eyebrow tag">${F.pseudo ? T`Nächster Schritt` : T`Neu`}</div><div class="fc-h">${icon(featureIcons[f] || 'tipp', 28)}<span>${esc(F.title)}</span>${key}</div><div class="fc-b">${F.text}</div></div>`);
    box.append(el); if (!quiet) this.audio?.message();
    this.speedBar(); this.dock(); this.keysHint(); this.sites(); this.goals();
  },
  // Laufende Lektionskarte wiederherstellen (nach der „Neu“-Karte, nach dem Laden) – nur, wenn gerade keine andere Karte steht und man spielt
  restoreLesson(tries = 0) {
    const les = this.g.lesson(); if (!les || !this.lessonKeyed(les)) return;
    if (document.querySelector('#featcards .featcard.lesson:not(.out)')) return;
    if (this.w.mode !== 'play' || this.paused || this.w.cine || document.querySelector('#featcards .featcard:not(.out):not(.ring2)') || !$('#splash')?.classList.contains('hidden')) { if (tries < 40) { clearTimeout(this.lesT); this.lesT = setTimeout(() => this.restoreLesson(tries + 1), 800); } return; }
    this.lessonCard(les, true);
  },
  lessonDone() { const el = document.querySelector('#featcards .featcard.lesson'); if (el) { el.classList.add('out'); setTimeout(() => el.remove(), 600); } this.dock(); this.keysHint(); },
  // Tasten-Hinweise unten rechts: nur, was schon freigeschaltet ist
  keysHint() {
    const g = this.g, el = $('#keys'); if (!el) return;
    const unread = unreadChats(g.s), pl = !!this.w.placing;
    const ks = [['build', 'Shop'], ['market', 'Börse']].filter(([f]) => g.has(f));
    if (this.w.carry && !pl) ks.unshift(['drop', 'Karton abstellen']); // beim Aufstellen stellt Q nichts ab
    if (g.has('phone')) ks.unshift(['phone', unread ? `Handy (${unread})` : 'Handy']);
    if (this.w.facId === 'keller' && this.w.dusty) ks.unshift(['lamp', this.w.vm?.lampOn ? 'Lampe aus' : 'Taschenlampe']);
    const escL = pl ? (this.placedRun ? 'Fertig' : 'Abbrechen') : 'Menü'; // Aufstellen: Esc bricht ab (nach dem ersten gesetzten Stück: fertig), sonst Menü
    const sichtbar = ks.slice(0, 3);
    if (g.s.flags.tutor && g.has('skills')) sichtbar.push(['skills', T`Fähigkeiten`]);
    el.innerHTML = sichtbar.map(([a, l]) => `<span data-aktion="${a}">${kbd(a)}${l}</span>`).join('') + `<span><kbd>Esc</kbd>${escL}</span>`;
  },
  prompt(aim) {
    const el = $('#prompt');
    if (this.w.mode !== 'play') this.morningOff?.(); // Beim Wechsel in den Fenster-Modus räumt World.setMode den Hinweis auf.
    if (aim?.prop?.action !== 'sleep' || !this.tooEarly()) this.hideBedHint = false;
    if (aim?.prop?.action === 'sleep' && this.sleeping) this.hideBedHint = true;
    if (!aim || this.w.mode !== 'play' || this.morningOff || this.hideBedHint || this.sleeping) { el.classList.add('hidden'); return; }
    if (aim.keep || aim.prop?.action === 'talk') { el.innerHTML = this.promptLife(aim); el.classList.remove('hidden'); return; }
    let html = '';
    if (aim.letter) {
      html = aim.letter === 'papa' ? `${kbd('use')}Umschlag einstecken<span> · von Papa</span>` : `${kbd('use')}Brief lesen<span> · von Deniz</span>`;
    } else if (aim.loose) {
      html = `${kbd('use')}${PNAME[aim.loose]} nehmen`; // wie die Lektion „Teile nehmen“
    } else if (aim.parcel != null) {
      const label = this.parcelLabel(this.w.parcelOf?.(aim.parcel)) || aim.label;
      html = `${kbd('use')}Paket holen${label ? `<span> · ${esc(label)}</span>` : ''}`;
    } else if (aim.door) {
      const k = aim.door.kind;
      html = k === 'kellertuer' ? (this.g.canUnlock('keller') ? `${kbd('use')}${esc(FACILITY.keller.short)} aufschließen` : `${kbd('use')}Kellertür<span> · abgeschlossen</span>`) : k === 'haustuer' ? `${kbd('use')}Haustür<span> · raus in die Stadt</span>` : `${kbd('use')}${esc(aim.door.label)}`;
    } else if (aim.prop && (aim.prop.action === 'papaRig' || aim.prop.action === 'crate')) {
      html = papaPrompt(this, aim.prop);
    } else if (aim.prop) {
      const mon = this.monitorUse(aim.prop), un = mon && aim.prop.label === 'PC-Monitor' ? unreadChats(this.g.s) : 0; // PC-Monitor: Shop, Börse, Nachrichten
      const many = mon && mon !== 'msgs' && (mon === 'both' || (aim.prop.label === 'PC-Monitor' && (this.w.facId === 'kinder' || aim.prop.home) && (this.g.s.messages || []).length > 0)); // mehrere Programme: einfach „An den PC“
      html = un ? `${kbd('use')}An den PC<span> · ${un === 1 ? 'eine neue Nachricht' : `${un} neue Nachrichten`}</span>` : mon === 'msgs' ? `${kbd('use')}Nachrichten` : many ? `${kbd('use')}An den PC` : mon ? `${kbd('use')}${mon === 'shop' ? 'Online-Shop' : esc(aim.prop.hint)}` : aim.prop.action === 'market' ? `Monitor · ${this.g.s.flags.miningStarted ? 'Miner läuft' : 'aus'}` : aim.prop.action === 'sleep' && this.tooEarly() ? `${kbd('use')}${esc(aim.prop.hint)}<span> · ab 20 Uhr</span>` : `${kbd('use')}${esc(aim.prop.hint)}`;
    } else {
      const o = this.g.findObj(aim.uid); if (!o) { el.classList.add('hidden'); return; }
      const def = PLACEABLE[o.type], sm = this.g.summary[this.g.facOf(aim.uid)], a = sm?.per.get(aim.uid);
      let line = '';
      if (a && a.units.length) { const rev = a.units.reduce((x, u) => x + u.rev, 0) * sm.throttle; const cost = a.watt / 1000 * 24 * sm.elec; line = `${a.units.filter((u) => u.h).map((u) => fmtHash(u.h * sm.throttle, u.algo)).join(' · ') || 'pausiert'} · <span class="${rev - cost >= 0 ? 'pos' : 'neg'}">${rev - cost >= 0 ? '+' : ''}${fmtUSD(rev - cost)}/Tag</span>`; }
      else if (def.kind === 'cooling') line = `kühlt ${fmtWatt(def.cool)}`;
      const st = (def.kind !== 'decor' && powerOutText(sm, a?.ck)) || (a?.psuOff && a.status === 'ok' ? `Netzteil zu schwach – ${a.psuOff === 1 ? '1 Karte' : a.psuOff + ' Karten'} aus` : { broken: 'Defekt – reparieren', partial: 'Teilweise defekt', psu: 'Netzteil zu schwach', incomplete: 'Teile fehlen – bestücken', noos: 'Kein Betriebssystem – installieren', nobit: 'Bitstream fehlt – laden', empty: 'Leer – Geräte einsetzen', idle: { heat: 'pausiert (zu heiß)', event: 'gedrosselt (Ereignis)', loss: 'pausiert (kaum rentabel)' }[a?.limit] || 'pausiert (unrentabel)', full: 'pausiert (Anschluss voll)', off: 'aus' }[a?.status]);
      const build = o.type === 'tower' && o.parts && !this.g.s.flags.miningStarted, first = this.g.isFirstPc(o), need = first ? this.g.firstNeed().length : 4, miss = build ? (first ? this.g.firstMissing(o) : this.g.pcMissing(o)).length : 0;
      const gp = !build && def.kind === 'rig' && o.parts?.mobo && o.parts.gpus.length < this.g.rigGpuCap(o) ? this.g.bagList('gpu') : []; // passende Karte im Lager und ein Platz frei: „Grafikkarte einbauen“ wie in der Ziel-Zeile
      const gpOk = gp.length && gp.some((b) => !this.g.psuWhy(o, b.id));
      if (gp.length) { html = `${kbd('use')}Grafikkarte einbauen${gpOk ? '' : '<div class="st">Netzteil zu schwach</div>'}`; el.innerHTML = this.w.betrieb.prompt(aim, html); el.classList.remove('hidden'); return; }
      const symbol = a?.status === 'empty' ? icon('plus', 16) : a?.status === 'off' ? icon('pause', 16) : '';
      html = build ? `${kbd('use')}${miss ? 'Teile einbauen' : 'PC einschalten'}<div class="st">${need - miss} von ${need} Teilen eingebaut</div>` : `${kbd('use')}Ansehen${st ? `<div class="st">${symbol}${esc(st)}</div>` : line ? `<div class="ln">${line}</div>` : ''}`;
    }
    el.innerHTML = this.w.betrieb.prompt(aim, html); el.classList.remove('hidden');
  },
  morningCard(day, mined) {
    if (this.paused || this.anyPanelOpen() || this.mk?.where) return false;
    const g = this.g, s = g.s, p1 = g.price('BTC') || 0, p0 = g.price('BTC', s.day - 7) || p1, ch = p0 > 0 ? (p1 / p0 - 1) * 100 : 0, L = [];
    if (mined >= 0.00001) L.push(`<span>${T`Nachts geschürft`}</span><span class="hc-mined"><b>${icon('btc', 16)} <span class="hc-coin">${fmtCoin(mined)}</span></b>${mined * p1 >= 0.005 ? ` <span class="hc-d pos">≈ +${fmtUSD(mined * p1)}</span>` : ''}</span>`);
    if (p1 > 0 && (g.has('market') || !s.flags.tutor)) L.push(`<span>${T`Bitcoin`}</span><b>${fmtUSD(p1)} <span class="${ch >= 0 ? 'pos' : 'neg'}">${ch >= 0 ? '▲' : '▼'} ${fmtNum(Math.abs(ch), 1)} %</span></b>`);
    const ob = g.owed?.() || 0, dl = (g.nextBillDay?.() ?? s.day + 99) - s.day, est = ob <= 0 && s.flags.miningStarted && dl <= 3 ? g.billEstimate?.() || 0 : 0;
    if (s.parcels?.length) L.push(`Heute: ${s.parcels.length > 1 ? `${s.parcels.length} Pakete` : 'Paket'} vor der Tür`);
    else if (ob > 0) L.push(`<span class="neg">Offene Rechnung: ${fmtUSD(ob)}</span>`);
    else if (est >= 1) L.push(`Abrechnung ${dl <= 0 ? 'heute' : dl === 1 ? 'morgen' : `in ${dl} Tagen`}: ~${fmtUSD(est)}`); // wie im HUD unterm Kontostand
    if (!L.length) return false; // nichts zu melden: nur der kurze Toast (sleepScene)
    this.morningOff?.(); s.flags.mornSeen ||= s.day || 1; // ab jetzt steht der Kurzschalter „Tagesbilanz“ in der Pause
    const el = h(`<div id="morning" class="hcard" title="Weiter mit ${esc(K('use'))}, Leertaste oder Klick"><div class="hc-k">${icon('sonne', 20)} ${T`Guten Morgen`} · ${esc(day)}</div>${L.slice(0, 3).map((t) => `<div class="hc-l">${t}</div>`).join('')}<div class="hc-x">${kbd('use')} ${T`weiter`}</div></div>`);
    document.body.append(el); const t0 = performance.now();
    const coin = el.querySelector('.hc-coin'), usd = el.querySelector('.hc-d');
    if (coin && !document.body.classList.contains('lowfx') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const count = (now) => {
        if (!el.isConnected || el.classList.contains('out')) return;
        const p = Math.min(1, (now - t0) / 300);
        coin.textContent = fmtCoin(mined * p);
        if (usd) usd.textContent = `≈ +${fmtUSD(mined * p1 * p)}`;
        if (p < 1) requestAnimationFrame(count);
      };
      requestAnimationFrame(count);
    }
    const sp0 = s.speed || 0; if (sp0 > 1) this.setSpeed(1); // beim Lesen keine Stunden verlieren: kurz Echtzeit, danach wieder das alte Tempo
    const off = () => {
      if (this.morningOff !== off) return;
      this.morningOff = null;
      if (sp0 > 1 && this.g.s === s && s.speed === 1) this.setSpeed(sp0);
      window.removeEventListener('keydown', onKey, true); window.removeEventListener('pointerdown', onPtr, true);
      el.classList.add('out'); setTimeout(() => el.remove(), 500);
      if (this.w.mode === 'play') this.prompt(this.w.aim);
    };
    const onKey = (e) => { if (performance.now() - t0 < 400 || e.repeat) return; if (e.key === 'Escape' || keyIs('use', e) || keyIs('speed', e) || e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); off(); } }; // nur die Karte – kein Pausenmenü, kein Tempo, nichts benutzen
    const onPtr = (e) => { if (performance.now() - t0 < 400 || e.button > 0) return; e.preventDefault(); e.stopImmediatePropagation(); off(); };
    this.morningOff = off; window.addEventListener('keydown', onKey, true); window.addEventListener('pointerdown', onPtr, true);
    if (this.w.mode === 'play') this.prompt(this.w.aim);
    return true;
  },

  // ---------- Ziele ----------
  // Mehrere Meldungen desselben Handgriffs erst nach dem Fensteraufbau zusammenführen.
  auftragAktualisieren() {
    if (!this.auftragSchritt || this.auftragFaellig) return;
    this.auftragFaellig = true;
    queueMicrotask(() => { this.auftragFaellig = false; if (this.auftragSchritt) this.goals(); });
  },
  // Eine Karte für den nächsten Handgriff, dazu laufende Aufträge und Ereignisse.
  goals() {
    const el = $('#goals'), g = this.g, s = g.s;
    const ch = CHAPTERS[s.chapter];
    const step = g.schritt?.();
    this.auftragSchritt = step; this.shownGoal = null; this.goalLine = ''; this.goalLesson = null; this.goalPlace = null;
    let row = null, id, erledigt, aktion;
    const fin = () => {
      const vorher = this.auftragView?.id;
      zeigeAuftrag(this, el, row, id || this.goalLine, erledigt);
      const root = !this.modalKind && this.mk?.where ? this.mk.el : document;
      const knopf = aktion?.ziel && root?.querySelector(aktion.ziel);
      if (knopf !== this.auftragKnopf) {
        this.auftragKnopf?.classList.remove('auftrag-puls');
        knopf?.classList.add('auftrag-puls');
        this.auftragKnopf = knopf;
      }
      jobRows(this, el); this.evPill(el); el.classList.toggle('empty', !el.childElementCount);
      if (step && vorher !== this.auftragView?.id && this.w?.mode === 'play') this.objMarker();
    };
    const line = (txt, cls = '', title = '', extra = '') => {
      this.goalLine = txt;
      const hint = cls.includes('wait') ? warteHinweis(g) : '';
      row = auftragskarte(txt, [extra, hint].filter(Boolean).join(' · '), { cls, title });
    };
    if (step) {
      this.goalLine = step.text; this.goalLesson = step.id;
      const ablage = step.id === 'parcel' && this.w.drops?.get(grafikkartenPaket(g)?.id);
      if (ablage) this.goalLine = T`Hol dein Paket · ${FACILITY[ablage.fac]?.short || T`Treppenhaus`}`;
      id = 'start:' + step.id; erledigt = () => g.schrittErledigt(step);
      aktion = schrittHandgriff(this, step);
      if (step.id === 'parts' || step.id === 'carry') this.auftragOrt = teileOrt(this, step.id);
      const cls = step.id === 'skill' ? 'auftrag-baum' : '';
      row = auftragskarte(this.goalLine, aktion.hint, { step, g, cls, warteziel: aktion.warteziel });
      const block = g.blocker();
      if (block && block.kind !== 'envelope') row.lastElementChild.append(h(`<small class="block">${esc(block.text)}</small>`));
      fin(); return;
    }
    if (this.walkGoal && this.walkGoal.until > performance.now()) {
      const keller = this.walkGoal.id === 'keller';
      id = 'weg:' + this.walkGoal.id;
      erledigt = () => this.w.houseWhere?.() === (keller ? 'kel' : 'apt');
      line(keller ? T`Geh in den Keller` : T`Geh in deine Wohnung`, '', '', keller ? T`Treppe runter` : T`Treppe hoch`);
      fin(); return;
    }
    // Hindernis (offene Rechnung, Strom gesperrt, Papas Umschlag): ersetzt die Zeile, statt angehängt zu werden
    const blk = g.blocker?.();
    if (blk?.text) {
      if (blk.kind === 'bill' && blk.text !== 'Papa um Hilfe bitten' && this.evWaiting()?.e.id === 'mahnung') { fin(); return; }
      const fac = blk.kind === 'trip' && s.unlocked.find((id) => !s.fac[id].mothball && g.summary[id]?.tripped);
      const sm = fac && g.summary[fac];
      const txt = sm ? `${powerOutText(sm)} (${FACILITY[fac].short}) · ${sm.mainTrip ? 'Gerät ausschalten' : 'Kasten öffnen'}` : blk.text;
      const konto = blk.kind === 'bill' || blk.kind === 'cut';
      const ort = konto ? T`Konto öffnen` : blk.kind === 'envelope' ? T`Am Schreibtisch` : blk.kind === 'trip' ? T`Am Gerät` : T`Am PC`;
      line(txt, `next block ${blk.kind || ''}`, '', `${kbd(konto && g.has('phone') ? 'phone' : 'use')} ${ort}`); fin(); return;
    }
    // Freischaltbarer Standort: eine Zeile – reicht das Konto nicht, erst sparen
    const fu = FACILITIES.find((f) => g.canUnlock(f.id));
    if (fu) { if (fu.cost > 0 && s.cash < fu.cost) line(`Spar ${this.money(fu.cost)} für ${FAC_ACC[fu.id] || fu.short}`, 'next wait', 'Kostet beim Einzug – dann durch die Tür', `<span class="cnt">${fmtNum(Math.max(0, Math.floor(s.cash)), 0)} / ${this.money(fu.cost)}</span>`); else line(`${fu.short} frei · ${this.unlockDoorText(fu.id)}`, 'next', '', kbd('use') + ' ' + T`Tür öffnen`); fin(); return; }
    const mc = g.moveCrates().filter((e) => g.liveSites().some((id) => g.placeableAllowed(PLACEABLE[e.type], id) && g.slotOk(id, PLACEABLE[e.type]))).length; if (mc) { line(T`Umzugskisten auspacken`, '', '', kbd('use') + ' · ' + mc); fin(); return; } // nach dem Umzug: erst die Kisten
    if (!ch) {
      const box = document.createElement('div'); endlessGoals(this, box);
      const goal = box.firstElementChild, invest = goal?.nextElementSibling;
      const action = invest?.querySelector('button:not(:disabled)');
      if (action) goal.lastElementChild.append(action);
      invest?.remove();
      for (const button of box.querySelectorAll('.btn')) {
        if (button.disabled) button.remove(); else button.classList.remove('primary');
      }
      const body = goal?.lastElementChild, name = [...(body?.childNodes || [])].find(n => n.nodeType === 3);
      if (name) {
        line(name.textContent.trim(), goal.classList.contains('wait') ? 'wait' : '');
        for (const child of body.querySelectorAll('.eg-prog, .bar, button')) row.lastElementChild.append(child);
        const egoal = g.endlessGoal?.(); id = 'endlos:' + (egoal?.id || this.goalLine);
        erledigt = () => !!s.egoals?.done[egoal?.id];
      }
      fin(); return;
    }
    const first = ch.goals.find((x) => !s.goals[x.id]);
    const go = g.visibleGoal(ch);
    if (!go) {
      // Wartezeit: bis das Kapitel weitergeht – Wartedatum = spätestes aus minDate und den orDates der offenen „Fülle …“-Ziele (Grund im Tooltip)
      const ww = first ? this.goalWait(first) : '', wdD = g.chapterWaitDay(ch);
      if (ww) line(ww, 'wait'); // z. B. „Noch keine ASICs im Handel“
      else if (s.flags.miningStarted && wdD != null) { const wi = new Date(wdD * 864e5).toISOString().slice(0, 10); line(ch.unlock ? `${FACILITY[ch.unlock].short} ab ${this.monthYear(wi)}` : `Finale ab ${this.monthYear(wi)}`, 'wait', toDay(g.chMinDate(ch)) > s.day ? ch.waitText || '' : ''); }
      else {
        const les = g.lesson(), feature = FEATURES[les];
        if (feature) {
          this.goalLesson = les;
          const key = feature.key ? '<kbd>' + esc(keyFor(feature.key)) + '</kbd>' : kbd('use');
          line(LESSON_LINE[les] || feature.title, '', '', key);
        } else if (s.flags.miningStarted) line(T`Warte auf den nächsten Ertrag`, 'wait');
      }
      fin(); return;
    }
    this.shownGoal = go;
    let prog = '';
    if (go.progress && !(go.id === 'pcbuild' && this.w.facId === 'keller')) { const [cur, tgt, kind, fid] = go.progress(s, g.helpers(), g); if (kind === 'n' || kind === 'fill' || kind === 'use') prog = this.goalProg(cur, tgt, kind, fid); else if (kind === 'parts') { const lp = this.lastPick && performance.now() - this.lastPick.at < 1200 ? `<span class="lastpick">+ ${PNAME[this.lastPick.t]}</span>` : ''; prog = `<span class="cnt">${cur} / ${tgt}</span>${lp}`; } else { const f = (v) => (kind === 'hash' ? fmtHash(v) : fmtUSD(v)); prog = `<span class="cnt">${f(Math.max(0, cur))} / ${f(tgt)}</span>`; } }
    // Bezahl-Ziele: Fortschritt aus Konto + verkaufbaren Coins (Börse und Cold-Wallet) bis zum offenen Rest
    const left = go.action ? g.payLeft(go) : 0, paid = go.action ? g.payPaid(go) : 0;
    if (go.action) { const fund = Math.min(g.payFunds(), left); prog = `<span class="cnt" title="Konto und Coins (nach Gebühr) – was auf dem Konto fehlt, wird beim Bezahlen aus den Coins verkauft">${fmtNum(Math.floor(fund), 0)} / ${this.money(left)}</span>`; }
    const bag = go.id === 'collect' && s.loose ? teileChips(g) : '';
    const handgriff = this.goalStep(go);
    const gtext = handgriff || (go.text + (go.skip && ch.unlock && !ch.hard ? ` → ${FACILITY[ch.unlock].short} sofort` : ''));
    const waiting = go.action && !g.canPayGoal(go) || g.goalWaitDay(go) != null || handgriff === 'Auf das Paket warten' ||
      (go.id === 'sell' && !g.has('market')) || go.id.startsWith('nw') || go.id === 'bn1';
    const how = handgriff ? (handgriff.includes('Fähigkeit') ? { key: 'skills', text: T`Im Baum lernen` } :
      { key: handgriff === 'Gehäuse aufstellen' ? 'goal' : 'use', text: '' }) : go.how;
    const hint = waiting ? warteHinweis(g) : how ? [how.key && kbd(how.key), esc(how.text)].filter(Boolean).join(' ') : '';
    this.goalLine = gtext; id = s.chapter + ':' + go.id + ':' + handgriff;
    erledigt = () => !!s.goals[go.id];
    row = auftragskarte(gtext, [hint, prog, bag].filter(Boolean).join(' '), {
      title: go.orDate && !go.skip ? `Sonst ab ${this.monthYear(g.orDate(ch, go))} auch so` : '',
    });
    if (go.action && g.canPayGoal(go)) { const b = h(`<button class="btn small">${esc(paid > 0 && left > 0 ? `Rest überweisen · ${fmtUSD(left)}` : go.action.label)}${kbd('goal')}</button>`); b.onclick = () => { if (g.goalAction(go)) { this.toast(T`Erledigt!`, 'good'); this.goals(); } }; row.lastElementChild.append(b); }
    this.goalPlace = null;
    if (handgriff === 'Gehäuse aufstellen') { const st = this.rigStock(s.current); if (st) { this.goalPlace = st.key; const pb = h(`<button class="btn small">${T`Aufstellen`}${kbd('goal')}</button>`); pb.onclick = () => this.placeFromStock(st.key); row.lastElementChild.append(pb); } }
    if (go.open === 'company' && g.has('company')) { const cb = h(`<button class="btn small">${T`Ausbauten`}${kbd('company')}</button>`); cb.onclick = () => this.company('expansions'); row.lastElementChild.append(cb); } // z. B. Opas Nachtstromzähler
    fin();
  },
  // Grund schon da? Ziele erscheinen erst nach ihrer Nachricht bzw. Freischaltung; „Fülle …“ erst ab etwa 70 %
  goalVisible(go) { return this.g.goalVisible(go); },
  // Was ist gerade der nächste Handgriff? Ersetzt den Zieltext, statt eine zweite Zeile aufzumachen
  goalStep(go) {
    const g = this.g, s0 = g.s;
    if (go.id === 'gpu') { const bag = g.bagList('gpu'), pc0 = g.facObjects('kinder').find((x) => x.type === 'tower' && x.parts); if (bag.length) return !pc0 || bag.some((b) => !g.psuWhy(pc0, b.id)) ? '' : 'Stärkeres Netzteil einbauen'; if (s0.parcels?.length) return this.w.carry ? 'Paket am PC auspacken' : 'Paket holen'; if (s0.orders?.length) return T`Auf das Paket warten`; return ''; } // Hindernis ersetzt die Zeile (das Wie steht im Inspektor)
    if (go.id === 'tech' && !s0.flags.robiGift && PLACEABLE.robi && g.skillLock?.(PLACEABLE.robi) && !g.s.unlocked.some((id) => (s0.fac[id]?.objects || []).some((o) => o.type === 'robi'))) return 'Robi-Fähigkeit lernen'; // ohne Fähigkeit gibt es Robi nicht im Shop
    if (go.id === 'wfpga') { const f1 = PLACEABLE.fpga1, ww = this.goalWait(go); if (ww) return ww; if (f1 && g.skillLock?.(f1)) return 'FPGA-Fähigkeit lernen'; if (s0.unlocked.some((id) => (s0.fac[id]?.objects || []).some((o) => g.bitNeed?.(o)))) return 'Bitstream laden'; return ''; } // zählt erst mit geladenem Bitstream
    if (go.id === 'rzfw' && g.skOn?.() && !g.knows?.('firmware')) return 'Firmware-Fähigkeit lernen';
    if (go.id === 'rzhalv' && g.goalWaitDay(go)) return 'Halving im Juli 2016 abwarten';
    if (go.id === 'rzboom' && (g.price('BTC') || 0) < 1e4) return 'Bitcoin noch unter 10.000 $';
    const site = { rig2: 'kinder', openrig: 'keller' }[go.id]; if (!site || !g.has('rigs') || !g.s.unlocked.includes(site)) return '';
    if (this.rigStock(site)) return g.s.current === site ? 'Gehäuse aufstellen' : `Gehäuse ${site === 'kinder' ? 'in der Wohnung' : 'im Keller'} aufstellen`; // ausgepackter Bausatz wartet: erst hinstellen (Knopf an der Ziel-Zeile)
    if (g.facObjects(site).some((o) => g.osNeed?.(o) && g.pcReady(o))) return 'Betriebssystem installieren'; // Fähigkeiten: ohne System schürft er nicht
    if (g.kitsOpen(site).length) return g.s.current === site ? 'Teile einbauen' : `Teile ${site === 'kinder' ? 'in der Wohnung' : 'im Keller'} einbauen`;
    return '';
  },
  // Bonusziel geschafft: Überraschung mit Belohnung (vorher nirgends angekündigt)
  bonusDone(b) {
    const rw = this.g.rewardText(b.reward);
    if (b.id === 'ersteSchritte') {
      this.milestone(b.text, rw, T`Hallo Welt`, 'start-abschluss');
      this.goals();
      return;
    }
    this.milestone(b.text, rw, 'Bonus geschafft');
    this.toast(`<b>Bonus geschafft:</b> ${esc(b.text)}${rw ? ` – ${esc(rw)}` : ''}`, 'good', 8000);
  },
  // Schritt-für-Schritt-Hinweise (oben in der Mitte)
  tutorial() {
    this.ideaTick();
    const el = $('#tut'); if (!el) return;
    if (this.g.s.feat) { el.classList.add('hidden'); return; }
    const g = this.g, s = g.s; let t = '';
    if (s.chapter === 0) {
      const btc = s.wallet.BTC.ex;
      if (!s.flags.miningStarted) t = this.inspUid ? 'Klick auf <b>Mining starten</b>.' : `Dein PC steht neben dem Schreibtischstuhl. Geh hin, schau ihn an und drück ${kbd('use')}.`;
      else if (!g.has('market')) t = this.inspUid ? `Dein PC schürft jetzt Bitcoin. Schließ das Fenster mit ${kbd('use')} und lass ihn ein paar Tage arbeiten.` : 'Dein PC schürft Bitcoin. Lass ihn ein paar Tage arbeiten, bis sich etwas angesammelt hat …';
      else if (!(s.stats.sold > 0)) t = this.mk?.open ? 'Klick auf <b>Verkaufen</b>, dann <b>Alles</b> und bestätigen.' : `Du hast ${fmtCoin(btc)} BTC. Geh zum <b>PC-Monitor</b> auf dem Schreibtisch und drück ${kbd('use')}, um sie zu verkaufen.`;
      else if (!s.flags.boughtGpu) t = this.inspUid ? 'Klick auf den <b>freien GPU-Slot</b> und kauf eine zweite Grafikkarte.' : `Mehr Grafikkarten = mehr Bitcoin. Schau deinen PC an (${kbd('use')}) und bau eine zweite Karte ein.`;
    }
    if (!t) {
      const ch = CHAPTERS[s.chapter], go = ch && ch.goals.find((x) => !s.goals[x.id] && x.action);
      const rest = ch && ch.goals.filter((x) => !s.goals[x.id] && !x.action).length;
      if (go && !rest) t = s.cash >= go.action.cost ? `Drück <b>${KH('goal')}</b>: ${esc(go.action.label)}.` : `Spare für „${esc(go.action.label)}“ – ${fmtUSD(s.cash)} / ${fmtUSD(go.action.cost)}.`;
    }
    if (!t && FACILITIES.some((f) => g.canUnlock(f.id))) t = `Ein neuer Standort ist frei: Geh zur <b>${this.w.hoff ? 'Haustür' : 'Tür'}</b>, schau sie an und drück <b>${KH('use')}</b>.`;
    if (!t && s.chapter === 0 && s.goals.gpu && !s.goals.rig2) t = g.readyOk('tower') ? `Drück <b>${KH('build')}</b> → Rigs → Tower: <b>Fertig bestückt</b> kaufen und hinstellen – oder als Bausatz selbst bauen.` : `Drück <b>${KH('build')}</b> → Rigs → Tower: <b>Als Bausatz</b> kaufen und hinstellen. Dann anschauen, <b>${KH('use')}</b> und die Teile aus dem Lager einbauen.`;
    if (!t && s.chapter === 1 && !s.goals.openrig) t = `Drück <b>${KH('build')}</b> → Rigs: Stell eine <b>Milchkiste</b> auf. Dann anschauen, <b>${KH('use')}</b> und bestücken (Mainboard, CPU, Netzteil, GPUs).`;
    if (!t) { const ch = CHAPTERS[s.chapter], go = ch && ch.goals.find((x) => !s.goals[x.id]); if (go) t = `Nächstes Ziel: ${esc(go.text)}`; }
    if (this.evWaiting()) t = `${kbd('goal')} ${esc(T`Nachricht beantworten`)}`;
    if (el.dataset.t !== t) { el.dataset.t = t; el.innerHTML = t; el.classList.toggle('hidden', !t); if (t) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } }
  },

  // ---------- Dock ----------
  dock() {
    const el = $('#dock'), g = this.g;
    const unread = unreadChats(g.s); // wie Handy-Reiter und PC-Reiter (market.js); eine offene Entscheidung zeigt die Pille unter dem Ziel
    const skN = g.has('skills') && g.s.sk && g.skillsOpenN() ? g.fpFree() : 0; // Zahl = freie Punkte (wie oben im Baum), nur wenn man davon gerade etwas lernen kann
    el.innerHTML = '';
    const btns = [
      ['shop', T`Shop`, 'B', () => this.toggleBuild()], ['boerse', T`Börse`, 'M', () => this.market()], ['handy', T`Handy`, 'H', () => this.phone(), unread],
      ['bude', this.budeName(), 'C', () => this.company(), 0, g.s.flags?.gmbh ? T`Firma` : T`Bude`], ['baum', T`Fähigkeiten`, 'T', () => this.skills(), skN, T`Baum`],
      ['logbuch', T`Logbuch`, 'L', () => this.ranking(), this.achNew || 0], ['karte', this.w.empire ? T`Zurück` : T`Karte`, 'K', () => this.toggleMap()], ['menue', T`Menü`, 'ESC', () => this.menu()],
    ];
    const need = { B: 'build', M: 'market', H: 'phone', C: 'company', T: 'skills', L: 'ranking', K: 'map' };
    const act = document.body.classList.contains('show-build') ? 'B' : this.w.empire ? 'K' : ({ market: 'M', phone: 'H', intro: 'H', company: 'C', skills: 'T', ranking: 'L', menu: 'ESC' })[this.modalKind] || (this.paused ? 'ESC' : null);
    const les = g.lesson(), lf = les && (les === 'bills' ? 'phone' : FEATURES[les]?.by || les); // Anlernen: der Knopf der laufenden Lektion leuchtet (Monatsabrechnung: das Handy)
    for (const [ic, name, key, fn, count, label = name] of btns.filter((x) => !need[x[2]] || g.has(need[x[2]]))) {
      const kl = need[key] ? K(need[key]) : 'Esc', on = act === key;
      const pop = key === 'T' && skN > (this.dockPoints ?? skN);
      const e = h(`<button type="button" class="${on ? 'on' : ''} ${lf && need[key] === lf ? 'learn' : ''}" title="${esc(`${name} (${kl})`)}" aria-label="${esc(name)}" data-name="${esc(name)}" data-aktion="${need[key] || 'menu'}" aria-pressed="${on}">${icon(ic, 20)}<span class="dock-word">${esc(label)}</span><kbd class="key">${esc(kl)}</kbd>${count ? `<span class="bdg${pop ? ' pop' : ''}">${count}</span>` : ''}<i class="dock-line" aria-hidden="true"></i></button>`);
      e.onclick = () => { if (this.stickyModal()) return; fn(); }; el.append(e);
    }
    this.dockPoints = skN;
    el.classList.toggle('solo', el.childElementCount <= 1); // nur „Menü“: die Leiste oben bliebe verwaist – dann weg (Esc tut's auch)
    this.dockFit();
  },
  dockFit() {
    const el = $('#dock'), top = $('#top'), card = $('#modal .modal-card'); if (!el || !top) return;
    if (el.parentElement === $('#hud')) {
      const slot = h('<div class="dock-slot"></div>'); top.append(slot); slot.append(el);
      const goals = $('#goals'), goalSlot = h('<div class="hud-goal-slot"></div>'); goals.before(goalSlot); goalSlot.append(goals);
      const resize = new ResizeObserver(() => this.dockFit());
      for (const zone of [card, top, goalSlot]) resize.observe(zone);
      const sites = $('#sites');
      new ResizeObserver(() => document.documentElement.style.setProperty('--hud-site-height', `${sites.offsetHeight}px`)).observe(sites);
      for (const stat of top.querySelectorAll('.stat:not(#st-nw, #st-hash), #date')) {
        stat.tabIndex = 0;
        stat.setAttribute('aria-describedby', 'hudtip');
        // Derselbe Zahlen-Tooltip reagiert auf Tastaturfokus.
        stat.addEventListener('focus', () => stat.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
        stat.addEventListener('blur', () => this.hudTip?.hide());
      }
    }
    const fenster = $('#mkwin:not(.hidden)');
    if (fenster) {
      const unten = Math.max(top.getBoundingClientRect().bottom, $('.hud-goal-slot').getBoundingClientRect().bottom);
      const minimum = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top-h'));
      fenster.style.setProperty('--top-h', `${Math.max(minimum, unten / uiSkala())}px`);
    }
    const room = (innerWidth / uiSkala() - card.offsetWidth) / 2;
    document.body.classList.toggle('hud-toast-side', room >= 392);
  },

  // ---------- Lebendige Welt: Gespräche & Fundstücke ----------
  promptLife(aim) {
    if (aim.keep) { const k = KEEPSAKE[aim.keep]; return `${kbd('use')}${esc(k?.label || 'Etwas')} aufheben<div class="st">Sieht nach einer Erinnerung aus</div>`; }
    const s = this.g.s, who = talkWho(s, aim.prop.who), p = PEOPLE[who];
    const today = s.talk?.last?.[who] === s.day;
    return `${kbd('use')}Mit ${esc(p.as)} reden<div class="st">${esc(p.role(s))}${today ? ' · heute schon gesprochen' : ''}</div>`;
  },

  // ---------- Ticker / Toasts / Hinweis ----------
  ticker() {
    const t = this.g.s.ticker.slice(0, 6);
    $('#tk-text').innerHTML = t.length ? t.map((n) => `<span class="d">${fmtDate(n.day)}</span>${esc(n.text)}`).join('<span class="sep">◆</span>') : '<span class="d">Lindental</span>Willkommen bei HASHWERK.';
  },
  toast(html, kind = 'info', ms = 4500, who) {
    html = String(html).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{26FF}\u{2B50}\u{23E9}-\u{23FA}\u{2705}\u{2728}\u{2744}\u{274C}]\u{FE0F}?\s?/gu, '');
    const type = kind.split(/\s+/)[0];
    if (type === 'bad' || (type === 'msg' && who)) {
      const bill = this.g?.s?.bills?.open && this.evWaiting();
      if (bill?.e.id === 'mahnung' && (html === 'Miete und Strom sind offen' ||
          (who === bill.who && html.startsWith(esc(T`${who}: ${this.g.evText(bill.e, 'title')}`))))) return;
    }
    if (type === 'bad') this.audio?.bad(); else if (type === 'msg' && !who) this.audio?.message();
    const art = who && type === 'msg' && typeof this.chatAvatar === 'function' ? this.chatAvatar(who, 24) : '';
    const symbol = art || icon({ good: 'ok', bad: 'fehler', msg: 'nachrichten', warn: 'warnung' }[type] || 'info', type === 'msg' ? 24 : 20);
    const key = html.match(/<kbd\b[^>]*>[^<]*<\/kbd>\s*$/i);
    const body = (key ? html.slice(0, key.index).trimEnd() : html).replace(/\s*<br\s*\/?\s*>\s*/gi, ' · ');
    const el = h(`<div class="toast ${esc(kind)}"><i class="toast-bar" aria-hidden="true"></i><span class="toast-icon">${symbol}</span><span class="toast-body">${body}</span>${key ? `<span class="toast-key">${key[0]}</span>` : ''}</div>`);
    const box = $('#toasts'); el._t = performance.now();
    while (box.childElementCount >= 3) box.firstElementChild.remove();
    box.append(el);
    setTimeout(() => el.classList.add('out'), Math.max(0, ms - 120));
    setTimeout(() => el.remove(), ms);
    return el;
  },
  tip(uid, pos) {
    let el = document.getElementById('tip');
    if (!uid || !pos) { el?.remove(); return; }
    if (!el) { el = h('<div id="tip"></div>'); document.body.append(el); }
    const g = this.g, o = g.findObj(uid); if (!o) { el.remove(); return; }
    const def = PLACEABLE[o.type], sm = g.summary[g.facOf(uid)], a = sm?.per.get(uid);
    let line = '';
    if (a && a.units.length) { const rev = a.units.reduce((x, u) => x + u.rev, 0) * sm.throttle; const cost = a.watt / 1000 * 24 * sm.elec; line = `${fmtWatt(a.watt)} · <span class="${rev - cost >= 0 ? 'pos' : 'neg'}">${fmtUSD(rev - cost)}/Tag</span>`; }
    else if (def.kind === 'cooling') line = `kühlt ${fmtWatt(def.cool)}`;
    const outage = def.kind !== 'decor' && powerOutText(sm, a?.ck);
    if (outage) line = `<span class="neg">${esc(outage)}</span>`;
    else if (a?.status && a.status !== 'ok') line += `<br/><span class="neg">${{ broken: 'Defekt', partial: 'Teilweise defekt', psu: 'Netzteil überlastet', incomplete: 'Unvollständig', noos: 'Kein Betriebssystem', nobit: 'Bitstream fehlt', empty: 'Leer', idle: 'Pausiert (unrentabel)', full: 'Anschluss voll', off: 'Aus' }[a.status] || ''}</span>`;
    if (o.items) line += `<br/>${o.items.length}/${def.slots} belegt`;
    el.innerHTML = `<b>${esc(def.name)}</b><br/>${line}`;
    const scale = uiSkala(), pad = 10 * scale;
    const x = Math.max(pad, Math.min(pos[0] + 14 * scale, innerWidth - el.offsetWidth * scale - pad));
    const y = Math.max(pad, Math.min(pos[1] + 14 * scale, innerHeight - el.offsetHeight * scale - pad));
    el.style.left = `${x / scale}px`; el.style.top = `${y / scale}px`;
  },
  // Erfahrung: kleine Einblendung, beim Stufenaufstieg eine große Karte
  flushXp() { const q = this.xpQ || []; this.xpQ = []; q.forEach(([k, n, lv]) => this.xpPop(k, n, lv)); },
  xpPop(k, n, lv) {
    if (!this.g.has('skills')) return; // vor dem Fähigkeiten-Baum still mitzählen – keine „+25 EP“, die man noch nicht versteht
    if (this.installing && k === 'w') { (this.xpQ ||= []).push([k, n, lv]); return; }
    const box = $('#xpbox') || (() => { const b = h('<div id="xpbox"></div>'); document.body.append(b); return b; })();
    if (n > 0) { const el = h(`<div class="xp"><span class="xi">${potSvg(k, 16)}</span>+${n} ${POTS[k]?.long || 'Erfahrung'}</div>`); box.append(el); setTimeout(() => el.remove(), 2400); } // Game.givePoints meldet n = 0: nur die Punkt-Karte
    if (lv) { if (this.w.focus) this.lvQ = ['pt', k]; else setTimeout(() => this.levelUp('pt', k), 900); }
    this.dock();
  },
  // Große Karte: Fähigkeitspunkt frei (pt) oder gelernt (sk) – wartet, solange der Spieler gerade etwas fokussiert
  levelUp(kind, v) { if (!this.g.has('skills')) return; if (kind === 'sk') skillCard(this, v); else pointCard(this, v); },
  milestone(title, sub, kicker = 'Meilenstein', klasse = '') {
    if (performance.now() < (this.msBusy || 0)) { (this.msQ ||= []).push([title, sub, kicker, klasse]); this.msPump(); return; } // nacheinander statt übereinander
    this.msBusy = performance.now() + 4140;
    document.getElementById('milestone')?.remove();
    const el = h(`<div id="milestone" class="${esc(klasse)}"><div class="t1 eyebrow tag">${esc(kicker)}</div><div class="t2">${esc(title)}</div>${sub ? `<div class="t3">${esc(sub)}</div>` : ''}</div>`);
    $('#notice-cards').append(el); setTimeout(() => el.remove(), 4140);
    this.audio?.fanfare();
    if (this.msQ?.length) this.msPump();
  },
  msPump() { if (this.msT) return; this.msT = setTimeout(() => { this.msT = null; const q = this.msQ?.shift(); if (q) this.milestone(...q); }, Math.max(150, (this.msBusy || 0) - performance.now() + 150)); },
  hint(text) { this.hintBase = text || ''; this.drawHint(); },
  drawHint() {
    const e = $('#hint'); if (!e) return;
    const place = this.hintKind === 'place', p = this.w.placing, info = p?.info;
    let text = this.hintBase, why = place ? this.placeWhyTxt : '';
    if (place) {
      const circuits = this.g.summary[this.w.facId]?.circuits, c = circuits?.[info?.ck];
      const watt = c ? Math.max(0, info.r * c.cap - c.watt) : 0;
      const powered = p?.def?.watt > 0 || watt > 0.01;
      const action = p?.carried ? T`Klick absetzen` : this.placeAgainTxt || T`Klick setzen`;
      text = `${action} · ${T`${K('rotate')} drehen`}`;
      if (!why && c && powered) {
        if (info.r >= 1) {
          const other = circuits.find(n => n !== c && !n.tripped && n.watt + watt < n.cap);
          why = other ? T`Kreis ${info.name} überlastet – stell ihn in Zone ${other.name}` :
            T`Kreis ${info.name} überlastet – erst etwas ausschalten`;
        } else if (c.tripped) why = T`Schalter ${info.name} raus`;
        else text = `${T`Kreis ${info.name} ${Math.round(info.r * 100)} %`} · ${text}`;
      }
    }
    e.classList.toggle('placement-hint', place);
    e.classList.toggle('hidden', !text && !why);
    const html = `${why ? `<b class="hint-why">${esc(why)}</b>${text ? ' · ' : ''}` : ''}${esc(text || '')}`;
    if (e.innerHTML !== html) e.innerHTML = html;
  },
  // Hinweis unten für Karte bzw. Platzieren – Tasten nach der Belegung (refreshKeys zeichnet neu)
  modeHint() { this.hint(this.hintKind === 'empire' ? `Ziehen = drehen · Rad = Zoom · ${K('map')} = zurück` : null); },
  goalProg(cur, tgt, kind, fid) {
    if (kind === 'fill' && fid) { const ci = this.capInfo(fid); return `<span class="cnt gfill" title="Für „voll“ zählen nur Plätze mit Geräten, die schürfen können – leere Gehäuse nicht">${this.livePlc(ci)} · ${ci.pw}</span>`; }
    if (kind === 'use') return `<span class="cnt">${Math.round(Math.min(cur, tgt) * 100)} / ${Math.round(tgt * 100)} %</span>`;
    return `<span class="cnt">${Math.round(Math.min(cur, tgt)).toLocaleString('de-DE')} / ${Math.round(tgt).toLocaleString('de-DE')}</span>`;
  },
};
