import { FACILITIES, FACILITY, yearTitle } from '../data/world.js';
import { fmtUSD, fmtNum, fmtHash, fmtDate, fmtWatt } from '../sim/game.js';
import { toDay } from '../data/history.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { ROLES, TRAITS, QUOTES } from '../data/staff.js';
import { BILL_STAGE } from '../data/bills.js';
import { jobsPane, jobList } from './jobs.js';
import { lentSec } from './geraete.js';
import { stromRows, stromSec } from './strom.js';
import { betriebCompany } from './betrieb.js';

const $ = (s) => document.querySelector(s);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Rangliste (UI.rankEntries): [Name, ab, Anteil am Netz, bis, feste Leistung in H/s] – alle Namen erfunden (keiner echten Firma oder Person nachgebaut), Länder als ISO-Kürzel (US, nicht USA), nur wo der Name das Land nicht schon nennt
const RANK_RIVALS = [
  ['GPU-Farm „Nachtfalter“ (US)', '2010-06-01', 0.03, '2013-01-01'], ['Bastlerforum „Bitbude“', '2010-07-15', 0.02, '2013-09-01'], ['Uni-Cluster Tokio', '2010-09-01', 0.012, '2014-01-01'],
  ['Studenten-WG Delft (NL)', '2011-02-01', 0.006, '2014-08-01'], ['Hashbaron Ostap (UA)', '2012-03-01', 0.005, '2016-06-01'], ['Drachenfluss Hash (CN)', '2013-05-01', 0.008, '2021-06-01'],
  ['Bergwerk Zillertal (AT)', '2013-09-01', 0.0025, '2020-03-01'], ['Rustbelt Hash (US)', '2014-01-01', 0.006], ['Nordlicht Hash (IS)', '2014-06-01', 0.0025],
  ['Taiga Hash (RU)', '2016-01-01', 0.0035], ['Pacific Rigs (CA)', '2017-01-01', 0.002], ['TexaHash Inc.', '2019-01-01', 0.0045], ['Desert Hash (AE)', '2021-06-01', 0.003], ['Paraná Hash (PY)', '2022-01-01', 0.0018],
  ['Kellerkind Jens (DE)', '2010-11-01', 0, '2014-01-01', 1.5e9], ['Garagen-Rig Sven (SE)', '2011-06-01', 0, '2016-01-01', 25e9], ['Dachboden Kowalski (PL)', '2013-03-01', 0, '2019-01-01', 9e11],
  ['Hobbyhalle Lüdenscheid', '2015-01-01', 0, '2021-01-01', 6e13], ['Solarscheune Meier (CH)', '2017-06-01', 0, null, 2.5e15], ['Windpark Friesland Hash', '2020-01-01', 0, null, 8e16],
];
// Logarithmische Achsen (Vermögen, Hashrate): Striche nur auf runden Werten – 1, 10, 100 … (bei kleiner Spanne auch 2 und 5), höchstens fünf
const logTicks = (mn, mx) => { const st = mx - mn < 1.2 ? [1, 2, 5] : mx - mn < 2.4 ? [1, 3] : [1]; let out = []; for (let k = Math.floor(mn); k <= Math.ceil(mx); k++) for (const m of st) { const l = Math.log10(m) + k; if (l >= mn - 1e-9 && l <= mx + 1e-9) out.push(m * 10 ** k); } while (out.length > 5) out = out.filter((_, i) => i % 2 === 0); return out; };
const axisUSD = (v) => (v >= 1e9 ? `${fmtNum(v / 1e9, v % 1e9 ? 1 : 0)} Mrd. $` : v >= 1e6 ? `${fmtNum(v / 1e6, v % 1e6 ? 1 : 0)} Mio. $` : v >= 1 ? `${Math.round(v).toLocaleString('de-DE')} $` : fmtUSD(v));
const axisHash = (v) => fmtHash(v).replace(/,0+(?=\s)/, '');
// Meine Bude: Beträge ohne Cent (unter 1 $ und ab 1 Mio. wie fmtUSD)
const usd0 = (v) => (Math.abs(v) < 1 || Math.abs(v) >= 0.995e6 ? fmtUSD(v) : `${v < 0 ? '−' : ''}${Math.round(Math.abs(v)).toLocaleString('de-DE')} $`);
const pctDE = (x) => (x * 100).toPrecision(3).replace('.', ',');
const ACH_SVG = {
  got: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3.5h8l-1.2 5.2M8 3.5l1.2 5.2"/><circle cx="12" cy="14.5" r="5.5" fill="currentColor" fill-opacity=".18"/><path d="M12 11.8l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z" fill="currentColor"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="10.5" width="13" height="9.5" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>',
  secret: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.2 9.3a2.9 2.9 0 1 1 4.1 2.6c-.8.4-1.3 1-1.3 1.9v.6"/><circle cx="12" cy="17.6" r=".6" fill="currentColor"/></svg>',
};
export const MONTH_RE = /^(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s+\d{4}:\s*/;

export const BUDE_METHODS = {
  // Firma → Monatskosten: Miete und Strom je Standort (bei heutiger Last), Sonstiges, nächste Abrechnung, Offenes, Papas Darlehen
  costsSec() {
    const g = this.g, s = g.s, mc = g.monthlyCosts(), nb = g.nextBillDay(), o = s.bills?.open, L = s.papaLoan;
    const OTHER = { staff: 'Gehälter', ups: 'Ausbauten (laufend)', deals: 'Laufende Verträge', income: 'Einnahmen aus Verträgen' }, rows = [];
    for (const r of mc.rows) { if (!(r.rent >= 0.5 || r.elec >= 0.5 || r.pausch)) continue; rows.push([`${esc(this.homeOutLabel(r.fac) || FACILITY[r.fac].name)}${r.cut ? ' <em class="neg">· Strom gesperrt</em>' : ''}`, [r.rent >= 0.5 ? `Miete ${usd0(r.rent)}${this.homeOutTill(r.fac)}` : '', r.pausch ? 'Strom in der Warmmiete' : r.elec >= 0.5 ? `Strom ~${usd0(r.elec)}` : ''].filter(Boolean).join(' · ')]); }
    for (const [k, v] of Object.entries(mc.other)) if (Math.abs(v) >= 0.5) rows.push([OTHER[k], v < 0 ? `<span class="pos">+${usd0(-v)}</span>` : usd0(v)]);
    { const hr = this.homeRow(); if (hr) rows.push(hr); } // Wohnung gekündigt
    rows.push(['<b>Pro Monat</b>', `<b>${usd0(mc.total)}</b>`], ['Nächste Abrechnung', `${fmtDate(nb)} · etwa ${usd0(g.billEstimate())}`]);
    if (o) rows.push([`Offen · ${esc(BILL_STAGE[Math.min(3, o.stage)])}`, `<span class="neg">${usd0(g.owed())}</span>`]);
    if (L?.left > 0) rows.push(['Papas Umzugsdarlehen', `${usd0(L.left)} · ohne Zinsen`]);
    const sec = h(`<div class="sec costs"><h4>Monatskosten</h4><div class="kv">${rows.map(([k, v]) => `<div class="k">${k}</div><div class="v">${v}</div>`).join('')}</div><div class="row"></div></div>`), r = sec.querySelector('.row');
    if (o && g.billCoinOk()) { const b = h('<button class="btn small primary">Coins verkaufen und bezahlen</button>'); b.onclick = () => { if (g.payBills(true)) this.audio?.cash?.(); this.reCompany(); }; r.append(b); }
    if (this.kontoOk() && g.has('phone')) { const b = h('<button class="btn small">Abrechnungen im Handy</button>'); b.onclick = () => { this.phone('konto'); this.modalBack = 'company'; }; r.append(b); } // ohne Handy: am PC unter „Konto“; Esc im Handy führt zurück in die Bude (escLocal)
    return sec;
  },
  // Wohnung gekündigt (Umzug ins Zimmer über dem Laden): bis Monatsende läuft die Miete, danach steht hier ein paar Monate „keine Miete mehr“
  homeRow() {
    const g = this.g, H = g.s.home; if (!H?.out || !H.rentEnd) return null;
    if (!g.homeRentOff()) return null; // solange die Miete läuft: steht in der Zeile der Wohnung selbst (homeOutLabel/homeOutTill)
    return g.s.day - H.rentEnd < 120 ? ['Wohnung · gekündigt', `<span class="pos">keine Miete mehr · spart ${usd0(FACILITY.kinder.rent)} im Monat</span>`] : null;
  },
  rentLabel(f, un) {
    const g = this.g; if (!f.rent) return 'keine';
    if (un && g.upgrades(f.id).some((u) => u.fx?.rent === 0 && g.upActive(f.id, u))) return 'keine (gekauft)';
    if (un && f.id !== 'kinder' && !g.facInUse(f.id)) return `ruht ohne Geräte (${usd0(f.rent)}/Monat)`;
    const r = f.rent * (un ? g.fx('rent', f.id) : 1); return r >= 0.5 ? `${usd0(r)}/Monat${f.id === 'kinder' ? ' (warm)' : ''}` : 'keine';
  },
  budeName() { return this.g.s.flags?.gmbh ? 'Firma' : 'Meine Bude'; }, // bis zur GmbH ist es einfach deine Bude
  company() {
    this.g.learned?.('company');
    const g = this.g, s = g.s;
    const body = h(`<div><h2>${this.budeName()}</h2><div class="cards"></div><div class="sec staff"></div></div>`);
    const cards = body.querySelector('.cards');
    for (const f of FACILITIES) {
      const un = s.unlocked.includes(f.id), can = g.canUnlock(f.id);
      if (!un && !can) continue; // gesperrte Standorte nicht ankündigen
      if (g.siteGone(f.id)) continue; // gekündigte Wohnung
      const fs = s.fac[f.id], sm = g.summary[f.id];
      const c = h(`<div class="card ${!un && !can ? 'lock' : ''}"><h3>${un ? '' : can ? '' : ''}${esc(f.name)}</h3><div class="sub">${esc(f.place)} · ${fmtNum(f.w, 1)}×${fmtNum(f.d, 1)} m</div>
        <div class="kv" style="margin:4px 0"><div class="k">Anschluss</div><div class="v">${fmtNum(f.power[fs.power].kw, 1)} kW</div>
        <div class="k">Strompreis</div><div class="v">${g.elecPrice(f.id) ? fmtUSD(g.elecPrice(f.id)) + '/kWh' : 'Pauschale in der Warmmiete'}</div>
        <div class="k">Miete</div><div class="v">${this.rentLabel(f, un)}</div>${un && fs.cut ? '<div class="k">Strom</div><div class="v neg">gesperrt – Rechnung offen</div>' : ''}
        ${un ? `<div class="k">Last</div><div class="v">${fmtWatt(sm.watt)}</div><div class="k">Temperatur</div><div class="v ${sm.temp > 38 ? 'neg' : ''}">${fmtNum(sm.temp, 1)} °C</div><div class="k">Stellplätze</div><div class="v ${g.slotsUsed(f.id) >= g.slotsMax(f.id) ? 'neg' : ''}">${g.slotsUsed(f.id)} / ${g.slotsMax(f.id)}</div>` : `<div class="k">Stellplätze</div><div class="v">${g.slotsMax(f.id).toLocaleString('de-DE')}</div>`}</div></div>`);
      if (un) {
        const nx = f.power[fs.power + 1];
        if (nx && fs.diy) c.append(h(`<div style="font-size:12px;color:var(--dim)">Opa baut gerade um – fertig am ${fmtDate(fs.diy.until)}.</div>`));
        else if (nx) { const pc = g.powerCost(f.id), wait = g.powerWaitUntil?.(f.id), b = h(`<button class="btn small">${esc(nx.label)}: ${fmtNum(nx.kw, nx.kw < 10 ? 1 : 0)} kW (${wait ? `ab ${fmtDate(wait)}` : usd0(pc)})</button>`); b.disabled = s.cash < pc || !!wait; b.onclick = () => { if (g.upgradePower(f.id)) { this.toast('Stromanschluss ausgebaut!', 'good'); this.company(); this.sites(); } }; c.append(b); }
        else c.append(h('<div style="font-size:12px;color:var(--dim)">Maximaler Anschluss erreicht.</div>'));
        const step = g.solarStep(f.id);
        if (step) { const cost = step * g.solarPricePerKwp(); const sb = h(`<button class="btn small">+${step} kWp Solar (${usd0(cost)})</button>`); sb.disabled = s.cash < cost; sb.onclick = () => { if (g.buildSolar(f.id)) { this.toast(`Solaranlage erweitert (${f.short})`, 'good'); this.company(); } }; c.append(sb); }
        if (s.current !== f.id) { const go = h('<button class="btn small" style="margin-left:6px">Hingehen</button>'); go.onclick = () => { this.closeModal(); this.goSite(f.id); }; c.append(go); }
        c.append(this.facExtras(f.id)); // Ausbauten, Einmotten
      } else if (can) { const b = h(`<button class="btn primary small">Übernehmen (${usd0(f.cost)})</button>`); b.onclick = () => { this.closeModal(); this.unlock(f.id); }; c.append(b); }
      cards.append(c);
    }
    { const nb = lentSec(this); if (nb) cards.after(nb); } // Bei Nachbarn: Heizungs-Miner (src/ui/geraete.js)
    const st = body.querySelector('.staff');
    const allowed = s.flags.gmbh;
    st.append(this.staffSec()); // Personal mit Namen, Rollen, Bewerbungen
    const stHide = !allowed && !(s.staff.list || []).length;
    const p = g.dailyProfit();
    const loan = s.loan || 0, lim = g.loanLimit();
    const lb = h(`<div class="sec"><h4>Bankkredit</h4><div class="kv"><div class="k">Offener Kredit</div><div class="v ${loan ? 'neg' : ''}">${usd0(loan)}</div><div class="k">Zinssatz</div><div class="v">${(g.loanRate() * 100).toFixed(1).replace('.', ',')} % p. a.</div><div class="k">Zinsen pro Tag</div><div class="v">${usd0(loan * g.loanRate() / 365)}</div><div class="k">Weiterer Rahmen</div><div class="v">${usd0(lim)}</div></div><div class="row"></div></div>`);
    const lr = lb.querySelector('.row');
    lb.querySelector('.kv').insertAdjacentHTML('beforeend', `<div class="k">Dispo-Rahmen</div><div class="v ${-s.cash > g.dispoLimit() ? 'neg' : ''}">${s.cash < 0 ? usd0(-s.cash) + ' von ' : ''}${usd0(g.dispoLimit())} · ${fmtNum(g.dispoRate() * 100, 0)} %</div>${loan > 0 ? `<div class="k">Tilgung</div><div class="v">${usd0(g.loanPayment())}/Monat</div>` : ''}${s.loanHi > 0 && loan > 0 ? `<div class="k">davon Umschuldung</div><div class="v">${usd0(Math.min(s.loanHi, loan))} · 13 %</div>` : ''}`);
    // Knöpfe nur, wenn sie etwas tun (ausblenden statt ausgrauen): Leihen nur mit freiem Rahmen, Tilgen nur bei offenem Kredit und Geld auf dem Konto
    for (const f of (lim >= 400 ? [0.25, 1] : [1])) { const amt = Math.round(lim * f / 100) * 100; if (amt <= 0) continue; const b = h(`<button class="btn small">${usd0(amt)} leihen</button>`); b.onclick = () => { const u = g.takeLoan(amt); if (u) { this.audio?.cash(); this.toast(`Kredit über ${usd0(u)} aufgenommen`, 'good'); } this.reCompany(); }; lr.append(b); }
    if (loan > 0 && s.cash > 0) { const rp = h(`<button class="btn small good">Tilgen (${usd0(Math.min(loan, s.cash))})</button>`); rp.onclick = () => { const u = g.repayLoan(loan); if (u) this.toast(`${usd0(u)} getilgt`, 'good'); this.reCompany(); }; lr.append(rp); }
    if (!lr.childElementCount) lr.replaceWith(h(`<div class="sv-ln kr-none">${loan > 0 ? 'Tilgen geht wieder, sobald Geld auf dem Konto ist.' : 'Noch kein Rahmen frei: Die Bank leiht nur gegen Hardware und Coins.'}</div>`));
    if (g.has('loan')) st.append(lb);
    if (stHide) { st.innerHTML = ''; if (g.has('loan')) st.append(lb); }
    st.prepend(this.costsSec()); // Monatskosten und nächste Abrechnung ganz oben
    { const ss = stromSec(this); if (ss) st.firstElementChild.after(ss); } // Sensoren: „Fällt bald aus“ gleich darunter (src/ui/strom.js)
    const nwc = h('<div class="sec"><h4 title="Logarithmische Skala: jeder Strich ist zehnmal so viel">Vermögen</h4><canvas class="nwchart" width="1100" height="260"></canvas></div>'); if (g.has('ranking') && (s.stats.history || []).length >= 3) st.append(nwc); requestAnimationFrame(() => this.nwChart(nwc.querySelector('canvas')));
    st.append(h(`<div class="sec"><h4>Bilanz pro Tag</h4><div class="kv"><div class="k">Mining-Ertrag</div><div class="v pos">${usd0(p.rev)}</div><div class="k">${s.staff?.list?.length ? 'Strom, Miete, Löhne' : 'Strom und Miete'}</div><div class="v neg">−${usd0(p.cost)}</div></div></div>`));
    st.append(h(`<div class="sec"><h4>Bisher</h4><div class="kv"><div class="k">Geschürft</div><div class="v">${usd0(s.stats.minedUSD)}</div><div class="k">Stromkosten</div><div class="v">${usd0(s.stats.elec)}</div><div class="k">In Hardware investiert</div><div class="v">${usd0(s.stats.spentHW)}</div></div></div>`)); // Summen seit dem Start – nicht unter „pro Tag“
    this.openModal(body, '', 'company');
  },

  // Firmenfenster neu zeichnen, ohne an den Anfang zu springen
  reCompany() { const c = $('#modal .modal-card'), y = c ? c.scrollTop : 0; this.company(); const c2 = $('#modal .modal-card'); if (c2) c2.scrollTop = y; this.sites(); },
  // Je Standort: Ausbauten und Einmotten (im Firmenfenster)
  facExtras(fid) {
    const g = this.g, s = g.s, f = s.fac[fid], box = h('<div class="fac-ext"></div>');
    const ups = g.upgrades(fid).filter((u) => !g.upObsolete(fid, u) && (g.upActive(fid, u) || !g.upLock(fid, u))); // nur, was man gerade bauen kann (oder schon hat)
    if (ups.length) {
      box.append(h('<div class="fx-h">Ausbauten</div>'));
      for (const u of ups) {
        if (g.upObsolete(fid, u)) continue;
        const on = g.upActive(fid, u), was = !!f.up?.[u.id];
        const price = u.cost ? usd0(u.cost) : u.monthly > 0 ? `${usd0(u.monthly)}/Monat` : '';
        const r = h(`<div class="fx-row ${on ? 'on' : ''}" title="${esc(u.desc)}"><div class="fx-t"><b>${esc(u.name)}</b><small>${esc(u.eff)}${u.monthly > 0 && u.cost ? ` · ${usd0(u.monthly)}/Monat` : ''}</small></div></div>`);
        if (on) {
          r.append(h(`<span class="fx-ok">${u.days ? 'bis ' + fmtDate(f.up[u.id] + u.days) : u.monthly > 0 ? `${usd0(u.monthly)}/Monat` : 'Gebaut'}</span>`));
          if (u.cancel) { const b = h('<button class="btn small">Kündigen</button>'); b.onclick = () => { g.cancelUpgrade(fid, u.id); this.toast(`${u.name} gekündigt`, 'info'); this.reCompany(); }; r.append(b); }
        } else {
          const need = Math.max(u.cost || 0, u.monthly > 0 ? u.monthly : 0), lk = g.upLock(fid, u);
          if (lk) continue; // Fähigkeit oder Datum fehlt: ausblenden statt ausgrauen
          const b = h(`<button class="btn small">${was ? 'Erneuern' : u.cost ? 'Kaufen' : 'Buchen'} · ${price}</button>`); b.disabled = !g.canAfford(need);
          b.onclick = () => { if (g.buyUpgrade(fid, u.id)) { this.audio?.cash?.(); this.toast(`${u.name}: ${u.eff}`, 'good'); } else this.toast('Nicht genug Geld.', 'bad'); this.reCompany(); };
          r.append(b);
        }
        box.append(r);
      }
    }
    if (g.knows('lastman') && FACILITY[fid].tier >= 2) { const on = !!f.peak; const r = h(`<div class="fx-row ${on ? 'on' : ''}"><div class="fx-t"><b>Lastmanagement</b><small>Bei Preisspitzen abschalten: Strom ×0,85, läuft 92 % der Zeit</small></div><button class="btn small ${on ? '' : 'primary'}">${on ? 'Ausschalten' : 'Einschalten'}</button></div>`); r.querySelector('button').onclick = () => { g.peakToggle(fid); this.reCompany(); }; box.append(r); }
    for (const r of stromRows(this, fid)) box.append(r); // Selbst ausbauen mit Opa, Stromtarif (src/ui/strom.js)
    box.append(betriebCompany(this, fid));
    if (g.canMothball(fid)) {
      const keep = g.upgrades(fid).some((u) => u.keepRent && g.upActive(fid, u));
      const rentTxt = FACILITY[fid].rent ? (keep ? 'Miete bleibt (Mietvertrag)' : 'Miete 30 %') : 'keine Miete';
      const r = h(`<div class="fx-row moth ${f.mothball ? 'on' : ''}"></div>`);
      if (!f.mothball) {
        r.innerHTML = `<div class="fx-t"><b>Einmotten</b><small>Alle Geräte aus · ${rentTxt} · kein Verschleiß</small></div>`;
        const b = h('<button class="btn small">Einmotten</button>'); b.onclick = () => { g.mothball(fid, true); this.reCompany(); }; r.append(b);
      } else {
        const rd = g.restartDay(fid), c = g.restartCost(fid), early = s.day < rd;
        r.innerHTML = `<div class="fx-t"><b>Eingemottet</b><small>seit ${fmtDate(f.mothball)} · ${rentTxt} · Anfahren ${usd0(c)}</small></div>`;
        const b = h(`<button class="btn small primary">${early ? 'Ab ' + fmtDate(rd) : 'Wieder anfahren'}</button>`); b.disabled = early || s.cash - c < -g.dispoLimit();
        b.onclick = () => { if (g.mothball(fid, false)) this.audio?.cash?.(); this.reCompany(); }; r.append(b);
      }
      box.append(r);
    }
    return box;
  },
  // Personal: Teamkarten und Bewerbungen (Elektrik, Handel) – Techniker gibt es nicht mehr, Reparieren macht Robi
  staffSec() {
    const g = this.g, s = g.s, list = s.staff.list || [], sec = h('<div class="staff2"></div>');
    const pay = g.staffMonthly();
    sec.append(h(`<h4>Personal</h4>`));
    sec.append(h(`<div class="kv"><div class="k">Team</div><div class="v">${list.length} ${list.length === 1 ? 'Person' : 'Leute'}</div><div class="k">Reparieren</div><div class="v">selbst, mit Robi (Shop → Roboter) oder „Reparieren lassen“</div><div class="k">Gehälter</div><div class="v">${fmtUSD(pay)}/Monat</div></div>`));
    const card = (p, cand) => {
      const R = ROLES[p.role], T = TRAITS[p.trait], sal = g.staffSalary(p);
      const q = cand ? (QUOTES[p.trait] || [])[p.id % 2] : '';
      const el = h(`<div class="pcard ${cand ? 'cand' : ''} r-${p.role}"><div class="pc-top"><span class="pc-av">${esc(p.name.split(' ').map((x) => x[0]).join(''))}</span><div class="pc-n"><b>${esc(p.name)}</b><small>${esc(g.roleName(p))}${cand ? '' : ` · seit ${fmtDate(p.since)}`}</small></div></div>
        <div class="pc-tags"><span class="pc-tag">${esc(T?.name || '')}</span></div>
        <div class="pc-eff">${esc(R?.eff || '')}</div>${q ? `<div class="pc-q">${esc(q)}</div>` : ''}
        <div class="pc-f"><span>${fmtUSD(sal)}/Monat</span></div></div>`);
      const b = cand ? h('<button class="btn small good">Einstellen</button>') : h('<button class="btn small danger">Entlassen</button>');
      if (cand) { b.disabled = !g.canAfford(sal); b.onclick = () => { if (g.hire(p.id)) { this.toast(`${p.name} fängt bei Hashwerk an.`, 'good'); } else this.toast('Dafür reicht das Geld nicht.', 'bad'); this.reCompany(); }; }
      else b.onclick = () => { if (this.fireArmed === p.id) { g.fire(p.id); this.fireArmed = null; this.toast(`${p.name} geht. Schade.`, 'info'); this.reCompany(); } else { this.fireArmed = p.id; b.textContent = 'Wirklich?'; } };
      el.querySelector('.pc-f').append(b); return el;
    };
    if (list.length) {
      const grid = h('<div class="pgrid"></div>'); for (const p of list) grid.append(card(p, false));
      sec.append(grid);
    } else sec.append(h('<div class="pc-empty">Noch niemand angestellt. Personal gibt es für Strom und Handel – kaputte Geräte repariert Robi (Shop → Roboter).</div>'));
    const cands = g.staffPool(); sec.append(h('<h4 class="pc-h2">Bewerbungen</h4>'));
    if (cands.length) { const pool = h('<div class="pgrid"></div>'); for (const p of cands) pool.append(card(p, true)); sec.append(pool); } else sec.append(h('<div class="pc-empty">Alle Stellen sind besetzt.</div>'));
    return sec;
  },

  ranking(tab = this.logTab || 'rank') {
    this.g.learned?.('ranking');
    if (tab === 'jobs' && !jobList(this.g).length) tab = 'rank'; // Aufträge-Reiter nur, solange es welche gibt
    this.logTab = tab;
    if (tab !== 'rank') { if (tab === 'ach') { this.achNew = 0; this.dock(); } this.openModal(this.logShell(tab, tab === 'ach' ? this.achPane() : tab === 'jobs' ? jobsPane(this) : this.chronPane()), 'narrow logbook-card', 'ranking'); return; }
    const g = this.g, s = g.s, net = g.netHash('BTC'), mine = g.algoHash('sha256'), entries = this.rankEntries(), rank = entries.findIndex((e) => e.me) + 1;
    const body = h(`<div><h3 class="lb-sub">Rangliste der Bitcoin-Miner</h3><p style="color:var(--dim);margin-top:-2px">Netz-Hashrate: <b style="color:#fff">${fmtHash(net)}</b> · Dein Anteil: <b style="color:#ffb000">${pctDE(mine / net)} %</b> · Platz <b>${rank}</b> von ${entries.length}</p>
      <table class="tbl"><tr><th>#</th><th>Miner</th><th>Hashrate</th><th>Anteil</th></tr>${entries.map((e, i) => `<tr class="${e.me ? 'me' : ''} ${e.rival ? 'rival' : ''}"><td>${i + 1}</td><td>${esc(e.name)}</td><td>${fmtHash(e.h)}</td><td>${pctDE(e.h / net)} %</td></tr>`).join('')}</table>
      <div class="sec"><h4 title="SHA-256, logarithmische Skala">Deine Hashrate</h4><canvas class="nwchart" width="1000" height="240"></canvas></div>
      <div class="sec"><h4>Dein Weg</h4><div class="path"></div></div></div>`);
    const ms = Object.entries(s.milestones || {}).sort((a, b) => a[1] - b[1]);
    const label = (k) => { if (k === 'cold') return 'Cold-Wallet-Profi (Börsenpleite überstanden)'; const v = +k.slice(1); return k[0] === 'h' ? `${fmtHash(v)} Hashrate` : v >= 1e9 ? 'Milliardär' : v >= 1e6 ? (v === 1e6 ? 'Millionär' : fmtUSD(v) + ' Vermögen') : fmtUSD(v) + ' Vermögen'; };
    const unl = s.unlocked.map((id) => [FACILITY[id].name, null]);
    body.querySelector('.path').innerHTML = (ms.length ? ms.map(([k, d]) => `<div style="display:flex;gap:10px;font-size:13px;padding:2px 0"><span style="color:#ffb000;min-width:86px">${fmtDate(d)}</span><span>${label(k)}</span></div>`).join('') : '<div class="empty">Noch keine Meilensteine.</div>') + `<div style="font-size:12px;color:var(--dim);margin-top:6px">Standorte: ${unl.map((u) => u[0]).join(' → ')}</div>`;
    requestAnimationFrame(() => {
      const cv = body.querySelector('canvas'); if (!cv) return; const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
      const hist = s.stats.history.filter((p) => p.h > 0);
      if (hist.length < 3) { ctx.fillStyle = '#c9b8a3'; ctx.font = '600 24px Nunito, sans-serif'; ctx.fillText('Noch zu wenig Daten.', 30, 60); return; }
      const lg = (v) => Math.log10(Math.max(1, v)); const net = hist.map((p) => g.netHash('BTC', p.d));
      const mn = lg(Math.min(...hist.map((p) => p.h))), mx = lg(Math.max(...net)) + 0.2;
      const x = (i) => 70 + (i / (hist.length - 1)) * (W - 90), y = (v) => H - 28 - ((lg(v) - mn) / (mx - mn || 1)) * (H - 50);
      ctx.fillStyle = '#d9c9b4'; ctx.font = '600 18px Nunito, sans-serif'; ctx.strokeStyle = 'rgba(255,255,255,.07)';
      const tk = logTicks(mn, mx); for (const v of tk.length >= 2 ? tk : [Math.pow(10, mn), Math.pow(10, mx)]) { const yy = y(v); ctx.beginPath(); ctx.moveTo(70, yy); ctx.lineTo(W - 10, yy); ctx.stroke(); ctx.fillText(axisHash(v), 2, yy - 4); }
      ctx.beginPath(); net.forEach((v, i) => (i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v)))); ctx.strokeStyle = '#8a7462'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); hist.forEach((p, i) => (i ? ctx.lineTo(x(i), y(p.h)) : ctx.moveTo(x(i), y(p.h)))); ctx.strokeStyle = '#ffb000'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#ffb000'; ctx.fillText('Du', W - 50, y(hist[hist.length - 1].h) - 8); ctx.fillStyle = '#c9b8a3'; ctx.fillText('Netz', W - 60, y(net[net.length - 1]) - 8);
    });
    this.openModal(this.logShell('rank', body), 'narrow logbook-card', 'ranking');
  },

  // Rangliste: große Farmen als Anteil am Netz, dazu Hobby-Miner mit fester Leistung zum Überholen – in jedem Jahr mindestens vier (Namen frei erfunden)
  rankEntries() {
    const g = this.g, s = g.s, day = s.day, net = g.netHash('BTC'), D = toDay;
    const entries = RANK_RIVALS.filter((e) => day >= D(e[1]) && (!e[3] || day < D(e[3]))).map((e) => { const d0 = D(e[1]), wob = Math.abs(Math.sin(d0 + day / 200)); return { name: e[0], h: e[4] ? e[4] * (0.9 + 0.2 * wob) : net * e[2] * (0.85 + 0.3 * wob) }; });
    const mono = g.monolithHash();
    if (mono) { const top = Math.max(0, ...entries.map((e) => e.h)); if (top > mono * 0.8) for (const e of entries) e.h *= (mono * 0.8) / top; entries.push({ name: 'MONOLITH Hash AG', h: mono, rival: true }); } // der Rivale ist der Größte der Konkurrenz
    entries.push({ name: `${s.flags.gmbh ? 'Hashwerk GmbH' : 'Meine Bude'} (Du)`, h: g.algoHash('sha256'), me: true }); // wie die Firma im Spiel heißt (bis zur GmbH „Meine Bude“)
    return entries.sort((a, b) => b.h - a.h);
  },
  // Platzwechsel: höchstens einmal im Monat (und nicht öfter als einmal pro Minute) eine kurze Meldung
  rankTick() {
    const g = this.g, s = g.s; if (!g.has('ranking') || !s.flags?.miningStarted || !(g.algoHash('sha256') > 0)) return;
    const E = this.rankEntries(), r = E.findIndex((e) => e.me) + 1, prev = this.rankLast; this.rankLast = r;
    if (!prev || r === prev || s.day - (this.rankDay ?? -99) < 30 || performance.now() - (this.rankT ?? -1e9) < 60000) return;
    this.rankDay = s.day; this.rankT = performance.now(); const nm = (e) => esc(e.name.replace(/\s*\([^)]*\)$/, ''));
    if (r < prev) this.toast(`<b>Rangliste:</b> Platz ${r}${E[r] ? ` – vor ${nm(E[r])}!` : '!'}`, 'good', 5000);
    else this.toast(`<b>Rangliste:</b> Platz ${r}${E[r - 2] ? ` – ${nm(E[r - 2])} zieht vorbei` : ''}`, 'info', 4500);
  },

  // ---------- Logbuch: Reiter Rangliste · Erfolge · Chronik ----------
  logShell(tab, pane) {
    const s = this.g.s, AL = ACHIEVEMENTS.filter((a) => !a.legacy || s.ach?.[a.id]), n = AL.filter((a) => s.ach?.[a.id]).length;
    const box = h('<div class="logbook"><div class="lb-head"><h2>Logbuch</h2><div class="lb-tabs" role="tablist"></div></div></div>');
    const tabs = box.querySelector('.lb-tabs');
    const nj = jobList(this.g).length;
    for (const [k, l] of [...(nj ? [['jobs', `Aufträge <small>${nj}</small>`]] : []), ['rank', 'Rangliste'], ['ach', `Erfolge <small>${n}/${AL.length}</small>`], ['log', 'Chronik']]) {
      const b = h(`<button class="lb-tab ${tab === k ? 'on' : ''}" role="tab" aria-selected="${tab === k}">${l}${k === 'ach' && this.achNew && tab !== 'ach' ? '<i class="lb-dot"></i>' : ''}</button>`);
      b.onclick = () => { if (tab !== k) this.ranking(k); };
      tabs.append(b);
    }
    pane.classList.add('lb-pane'); box.append(pane); return box;
  },
  achPane() {
    const s = this.g.s, got = s.ach || {}, AL = ACHIEVEMENTS.filter((a) => !a.legacy || got[a.id]), n = AL.filter((a) => got[a.id]).length; // legacy: nur alte Spielstände
    const pane = h(`<div class="ach-pane"><div class="ach-sum"><span><b>${n}</b> von ${AL.length} Erfolgen</span><div class="ach-bar"><div style="width:${Math.round((n / AL.length) * 100)}%"></div></div></div><div class="ach-grid"></div></div>`);
    const grid = pane.querySelector('.ach-grid');
    for (const a of AL) {
      const d = got[a.id], secret = a.hidden && !d;
      grid.append(h(`<div class="ach ${d ? 'got' : 'lock'} ${secret ? 'secret' : ''}"><div class="ach-ic">${ACH_SVG[d ? 'got' : secret ? 'secret' : 'lock']}</div><div class="ach-tx"><b>${secret ? '???' : esc(a.name)}</b><span>${secret ? 'Versteckter Erfolg' : esc(a.desc)}</span>${d ? `<em>${fmtDate(d)}</em>` : ''}</div></div>`));
    }
    return pane;
  },
  chronPane() {
    const g = this.g, log = [...(g.s.ev?.log || [])].sort((a, b) => b.d - a.d);
    const pane = h('<div class="chron"></div>');
    if (!log.length) { pane.append(h('<div class="empty">Noch keine Einträge. Deine Entscheidungen landen hier.</div>')); return pane; }
    let yr = null;
    for (const e of log) {
      const y = g.yearOf(e.d), bonus = String(e.id).startsWith('bonus:');
      if (y !== yr) { yr = y; pane.append(h(`<div class="cr-y"><b>${y}</b><span>${esc(yearTitle(y))}</span></div>`)); }
      const t = String(e.t || '').replace(MONTH_RE, '').replace(/^Bonus:\s*/, '');
      pane.append(h(`<div class="cr-r ${bonus ? 'bonus' : ''}"><span class="cr-d">${fmtDate(e.d)}</span><span class="cr-t">${bonus ? '<em>Bonus</em>' : ''}${esc(t)}</span></div>`));
    }
    return pane;
  },
  nwChart(cv) {
    const hist = this.g.s.stats.history; const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H); if (hist.length < 3) { ctx.fillStyle = '#c9b8a3'; ctx.font = '600 26px Nunito, sans-serif'; ctx.fillText('Noch zu wenig Daten – spiel ein paar Wochen.', 30, 60); return; }
    const vals = hist.map((p) => Math.max(1, p.n)); const lg = (v) => Math.log10(v);
    const mn = lg(Math.min(...vals)), mx = lg(Math.max(...vals)) + 0.01;
    const x = (i) => 70 + (i / (hist.length - 1)) * (W - 90), y = (v) => H - 30 - ((lg(v) - mn) / (mx - mn)) * (H - 60);
    ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.fillStyle = '#d9c9b4'; ctx.font = '600 20px Nunito, sans-serif';
    const tk = logTicks(mn, mx); for (const v of tk.length >= 2 ? tk : [Math.pow(10, mn), Math.pow(10, mx)]) { const yy = y(v); ctx.beginPath(); ctx.moveTo(70, yy); ctx.lineTo(W - 10, yy); ctx.stroke(); ctx.fillText(tk.length >= 2 ? axisUSD(v) : fmtUSD(v), 2, yy - 4); } // runde Zehnerpotenzen statt 22,97 $ / 528 $
    ctx.fillText(fmtDate(hist[0].d), 70, H - 6); ctx.fillText(fmtDate(hist[hist.length - 1].d), W - 150, H - 6);
    ctx.beginPath(); hist.forEach((p, i) => (i ? ctx.lineTo(x(i), y(vals[i])) : ctx.moveTo(x(i), y(vals[i])))); ctx.strokeStyle = '#ffb000'; ctx.lineWidth = 3; ctx.stroke();
  },
};
