import { FACILITIES, FACILITY, yearTitle } from '../data/world.js';
import { fmtUSD, fmtNum, fmtHash, fmtDate, fmtWatt } from '../sim/game.js';
import { toDay } from '../data/history.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { ROLES, TRAITS, QUOTES } from '../data/staff.js';
import { BILL_STAGE } from '../data/bills.js';
import { jobsPane, jobList } from './jobs.js';
import { chatAvatar } from './chat.js';
import { icon } from './icons.js';
import { T } from '../i18n/index.js';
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
const chartColor = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
// Meine Bude: Beträge ohne Cent (unter 1 $ und ab 1 Mio. wie fmtUSD)
const usd0 = (v) => (Math.abs(v) < 1 || Math.abs(v) >= 0.995e6 ? fmtUSD(v) : `${v < 0 ? '−' : ''}${Math.round(Math.abs(v)).toLocaleString('de-DE')} $`);
const pctDE = (x) => (x * 100).toPrecision(3).replace('.', ',');
const kvRows = (rows) => `<div class="kv bude-kv">${rows.map(([label, value]) => `<div class="kv-row"><div class="k">${label}</div><div class="v">${value}</div></div>`).join('')}</div>`;
const signed = (v) => `<span class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${v > 0 ? '+' : ''}${usd0(v)}</span>`;
const tile = (symbol, label, value, note = '') => `<div class="card value-tile">
  <span class="eyebrow tag">${label}</span>${icon(symbol, 20)}<strong>${value}</strong>${note ? `<small>${note}</small>` : ''}</div>`;
const preserveSpace = (event) => {
  if (event.code === 'Space' && event.target.matches('button:focus-visible')) event.stopPropagation();
};
const tabButton = (prefix, id, label, symbol, selected, cls = '') => h(`<button type="button" class="tab ${cls} ${selected ? 'on' : ''}" id="${prefix}-tab-${id}" data-tab="${id}" role="tab" aria-controls="${prefix}-pane-${id}" aria-selected="${selected}" tabindex="${selected ? 0 : -1}">${icon(symbol, 18)}${label}<i class="tab-line"></i></button>`);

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
    const sec = h(`<div class="sec costs"><h4>Monatskosten</h4>${kvRows(rows)}<div class="row"></div></div>`), r = sec.querySelector('.row');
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
  budeName() { return this.g.s.flags?.gmbh ? T`Firma` : T`Meine Bude`; }, // bis zur GmbH ist es einfach deine Bude
  company(tab = null) {
    this.g.learned?.('company');
    const g = this.g, s = g.s;
    const oldScroll = this.modalKind === 'company' ? $('#modal .modal-card').scrollTop : 0;
    const body = h(`<section class="bude"><div class="bude-head"><h2 class="modal-head">${icon('bude')}${esc(this.budeName())}</h2><div class="tabs bude-tabs" role="tablist" aria-label="${esc(this.budeName())}"></div></div>
      <section class="bude-pane" id="bude-pane-overview"></section>
      <section class="bude-pane" id="bude-pane-expansions"><div class="cards bude-sites"></div></section>
      <section class="bude-pane staff" id="bude-pane-costs"></section></section>`);
    body.onkeydown = preserveSpace;
    const overview = body.querySelector('#bude-pane-overview');
    const expansions = body.querySelector('#bude-pane-expansions');
    const costs = body.querySelector('#bude-pane-costs');
    const cards = body.querySelector('.bude-sites');
    for (const f of FACILITIES) {
      const un = s.unlocked.includes(f.id), can = g.canUnlock(f.id);
      if (!un && !can) continue; // gesperrte Standorte nicht ankündigen
      if (g.siteGone(f.id)) continue; // gekündigte Wohnung
      const fs = s.fac[f.id], sm = g.summary[f.id];
      const c = h(`<div class="card bude-site" data-bude-site="${f.id}"><h3>${icon('pin', 18)} ${esc(f.name)}</h3><div class="sub">${esc(f.place)} · ${fmtNum(f.w, 1)}×${fmtNum(f.d, 1)} m</div>
        <div class="kv bude-site-kv"><div class="k">Anschluss</div><div class="v">${fmtNum(f.power[fs.power].kw, 1)} kW</div>
        <div class="k">Strompreis</div><div class="v">${g.elecPrice(f.id) ? fmtUSD(g.elecPrice(f.id)) + '/kWh' : 'Pauschale in der Warmmiete'}</div>
        <div class="k">Miete</div><div class="v">${this.rentLabel(f, un)}</div>${un && fs.cut ? '<div class="k">Strom</div><div class="v neg">gesperrt – Rechnung offen</div>' : ''}
        ${un ? `<div class="k">Last</div><div class="v">${fmtWatt(sm.watt)}</div><div class="k">Temperatur</div><div class="v ${sm.temp > 38 ? 'neg' : ''}">${fmtNum(sm.temp, 1)} °C</div><div class="k">Stellplätze</div><div class="v ${g.slotsUsed(f.id) >= g.slotsMax(f.id) ? 'neg' : ''}">${g.slotsUsed(f.id)} / ${g.slotsMax(f.id)}</div>` : `<div class="k">Stellplätze</div><div class="v">${g.slotsMax(f.id).toLocaleString('de-DE')}</div>`}</div></div>`);
      if (un) {
        const nx = f.power[fs.power + 1];
        if (nx && fs.diy) c.append(h(`<div class="bude-note">${T`Opa baut gerade um – fertig am ${fmtDate(fs.diy.until)}.`}</div>`));
        else if (nx) {
          const pc = g.powerCost(f.id), wait = g.powerWaitUntil?.(f.id);
          const power = h(`<div class="fx-row card"><div class="fx-t"><b>${icon('strom', 18)} ${esc(nx.label)}</b><small>${fmtNum(nx.kw, nx.kw < 10 ? 1 : 0)} kW</small></div></div>`);
          if (wait) power.append(h(`<small>${T`Ab ${fmtDate(wait)}`}</small>`));
          else {
            const b = h(`<button class="btn small" data-bude-next>${T`Ausbauen · ${usd0(pc)}`}</button>`);
            b.disabled = s.cash < pc;
            if (b.disabled) power.querySelector('small').append(' · ' + T`Nicht genug Geld`);
            b.onclick = () => { if (g.upgradePower(f.id)) { this.toast(T`Stromanschluss ausgebaut!`, 'good'); this.reCompany(); } };
            power.append(b);
          }
          c.append(power);
        }
        else c.append(h(`<div class="bude-note">${T`Maximaler Anschluss erreicht.`}</div>`));
        const step = g.solarStep(f.id);
        if (step) {
          const cost = step * g.solarPricePerKwp();
          const solar = h(`<div class="fx-row card"><div class="fx-t"><b>${icon('sonne', 18)} ${T`Solar`}</b><small>${T`+${step} kWp`}${s.cash < cost ? ' · ' + T`Nicht genug Geld` : ''}</small></div></div>`);
          const sb = h(`<button class="btn small" data-bude-next>+${step} kWp Solar (${usd0(cost)})</button>`);
          sb.disabled = s.cash < cost;
          sb.onclick = () => { if (g.buildSolar(f.id)) { this.toast(T`Solaranlage erweitert (${f.short})`, 'good'); this.reCompany(); } };
          solar.append(sb); c.append(solar);
        }
        if (s.current !== f.id) { const go = h('<button class="btn small">Hingehen</button>'); go.onclick = () => { this.closeModal(); this.goSite(f.id); }; c.append(go); }
        c.append(this.facExtras(f.id)); // Ausbauten, Einmotten
      } else if (can) { const b = h(`<button class="btn small" data-bude-next>Übernehmen (${usd0(f.cost)})</button>`); b.onclick = () => { this.closeModal(); this.unlock(f.id); }; c.append(b); }
      cards.append(c);
    }
    const neighbors = lentSec(this);
    if (neighbors) expansions.append(neighbors);
    if (s.flags.gmbh || s.staff?.list?.length) expansions.append(this.staffSec());
    const primary = expansions.querySelector(`[data-bude-site="${s.current}"] [data-bude-next]:not(:disabled)`) ||
      expansions.querySelector('[data-bude-next]:not(:disabled)');
    primary?.classList.add('primary');
    const p = g.dailyProfit(), monthly = g.monthlyCosts();
    const loan = s.loan || 0, lim = g.loanLimit(), debt = loan + Math.max(0, -s.cash) + g.privateDebt();
    overview.innerHTML = `<div class="bude-values">
      ${tile('pin', T`Standort`, esc(FACILITY[s.current].short), esc(FACILITY[s.current].place))}
      ${tile('geld', T`Gewinn/Tag`, signed(p.net))}
      ${tile('uhr', T`Kosten/Monat`, usd0(monthly.total))}
      ${tile('bank', T`Schulden`, debt ? signed(-debt) : usd0(0))}
      </div><div class="sec"><h4>Bilanz pro Tag</h4>${kvRows([
        [T`Mining-Ertrag`, signed(p.rev)],
        [s.staff?.list?.length ? T`Strom, Miete, Löhne` : T`Strom und Miete`, signed(-p.cost)],
      ])}</div>`;
    const list = [
      [T`Offener Kredit`, loan ? signed(-loan) : usd0(0)],
      [T`Zinssatz`, `${fmtNum(g.loanRate() * 100, 1)} % p. a.`],
      [T`Zinsen pro Tag`, usd0(loan * g.loanRate() / 365)],
      [T`Weiterer Rahmen`, usd0(lim)],
      [T`Dispo-Rahmen`, `${s.cash < 0 ? usd0(-s.cash) + ' von ' : ''}${usd0(g.dispoLimit())} · ${fmtNum(g.dispoRate() * 100, 0)} %`],
    ];
    if (loan > 0) list.push([T`Tilgung`, `${usd0(g.loanPayment())}/Monat`]);
    if (s.loanHi > 0 && loan > 0) list.push([T`davon Umschuldung`, `${usd0(Math.min(s.loanHi, loan))} · 13 %`]);
    const loanFill = loan + lim > 0 ? loan / (loan + lim) : 0;
    const lb = h(`<div class="sec"><h4>Bankkredit</h4>
      <div class="progress-bar ${loanFill >= 1 ? 'bad' : loanFill >= 0.8 ? 'warn' : ''}" aria-hidden="true"><i style="width:${loanFill * 100}%"></i></div>${kvRows(list)}<div class="row"></div></div>`);
    const lr = lb.querySelector('.row');
    // Knöpfe nur, wenn sie etwas tun (ausblenden statt ausgrauen): Leihen nur mit freiem Rahmen, Tilgen nur bei offenem Kredit und Geld auf dem Konto
    for (const f of (lim >= 400 ? [0.25, 1] : [1])) { const amt = Math.round(lim * f / 100) * 100; if (amt <= 0) continue; const b = h(`<button class="btn small">${usd0(amt)} leihen</button>`); b.onclick = () => { const u = g.takeLoan(amt); if (u) { this.audio?.cash(); this.toast(`Kredit über ${usd0(u)} aufgenommen`, 'good'); } this.reCompany(); }; lr.append(b); }
    if (loan > 0 && s.cash > 0) { const rp = h(`<button class="btn small good">Tilgen (${usd0(Math.min(loan, s.cash))})</button>`); rp.onclick = () => { const u = g.repayLoan(loan); if (u) this.toast(`${usd0(u)} getilgt`, 'good'); this.reCompany(); }; lr.append(rp); }
    if (!lr.childElementCount) lr.replaceWith(h(`<div class="sv-ln kr-none">${loan > 0 ? 'Tilgen geht wieder, sobald Geld auf dem Konto ist.' : 'Noch kein Rahmen frei: Die Bank leiht nur gegen Hardware und Coins.'}</div>`));
    costs.append(this.costsSec());
    const sensors = stromSec(this);
    if (sensors) {
      if (!costs.querySelector('.btn.primary')) {
        const action = sensors.querySelector('[data-sensor-all]') || sensors.querySelector('button');
        action?.classList.add('primary');
      }
      costs.append(sensors);
    }
    if (g.has('loan')) costs.append(lb);
    costs.append(h(`<div class="sec"><h4>Bisher</h4><div class="bude-values bude-totals">
      ${tile('miner', T`Geschürft`, usd0(s.stats.minedUSD))}
      ${tile('strom', T`Stromkosten`, signed(-s.stats.elec))}
      ${tile('teile', T`In Hardware investiert`, usd0(s.stats.spentHW))}
    </div></div>`));
    if (g.has('ranking') && (s.stats.history || []).length >= 3) {
      const chart = h('<div class="sec"><h4 title="Logarithmische Skala: jeder Strich ist zehnmal so viel">Vermögen</h4><canvas class="nwchart" width="1100" height="260"></canvas></div>');
      overview.append(chart);
      requestAnimationFrame(() => { if (chart.isConnected) this.nwChart(chart.querySelector('canvas')); });
    }

    const tabs = body.querySelector('.bude-tabs');
    const entries = [['overview', T`Überblick`, 'bude', overview], ['expansions', T`Ausbauten`, 'bauen', expansions], ['costs', T`Kosten`, 'geld', costs]]
      .filter(([, , , pane]) => pane !== expansions || cards.childElementCount || expansions.childElementCount > 1);
    const select = (id) => {
      this.budeTab = id;
      for (const [key, , , pane] of entries) {
        const active = id === key, button = tabs.querySelector(`[data-tab="${key}"]`);
        pane.hidden = !active;
        button.classList.toggle('on', active);
        button.setAttribute('aria-selected', active);
        button.tabIndex = active ? 0 : -1;
      }
    };
    if (!entries.some(([id]) => id === 'expansions')) expansions.remove();
    for (const [id, label, symbol, pane] of entries) {
      const b = tabButton('bude', id, esc(label), symbol, false);
      pane.setAttribute('role', 'tabpanel');
      pane.setAttribute('aria-labelledby', b.id);
      b.onclick = () => {
        if (this.budeTab === id) return;
        select(id);
        $('#modal .modal-card').scrollTop = 0;
      };
      tabs.append(b);
    }
    const saved = tab || (this.budeState === s && this.budeTab);
    this.budeState = s;
    select(entries.some(([id]) => id === saved) ? saved : 'overview');
    this.openModal(body, 'bude-card w-l', 'company');
    $('#modal .modal-card').scrollTop = oldScroll;
  },

  reCompany() { this.company(); this.sites(); },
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
        const r = h(`<div class="fx-row card ${on ? 'on' : ''}" title="${esc(u.desc)}"><div class="fx-t"><b>${icon('bauen', 18)} ${esc(u.name)}</b><small>${esc(u.eff)}${u.monthly > 0 && u.cost ? ` · ${usd0(u.monthly)}/Monat` : ''}</small></div></div>`);
        if (on) {
          r.append(h(`<span class="fx-ok">${u.days ? 'bis ' + fmtDate(f.up[u.id] + u.days) : u.monthly > 0 ? `${usd0(u.monthly)}/Monat` : 'Gebaut'}</span>`));
          if (u.cancel) { const b = h('<button class="btn small">Kündigen</button>'); b.onclick = () => { g.cancelUpgrade(fid, u.id); this.toast(`${u.name} gekündigt`, 'info'); this.reCompany(); }; r.append(b); }
        } else {
          const need = Math.max(u.cost || 0, u.monthly > 0 ? u.monthly : 0), lk = g.upLock(fid, u);
          if (lk) continue; // Fähigkeit oder Datum fehlt: ausblenden statt ausgrauen
          const b = h(`<button class="btn small" data-bude-next>${was ? 'Erneuern' : u.cost ? T`Ausbauen` : 'Buchen'} · ${price}</button>`); b.disabled = !g.canAfford(need);
          if (b.disabled) r.querySelector('small').append(' · ' + T`Nicht genug Geld`);
          b.onclick = () => { if (g.buyUpgrade(fid, u.id)) { this.audio?.cash?.(); this.toast(`${u.name}: ${u.eff}`, 'good'); } else this.toast('Nicht genug Geld.', 'bad'); this.reCompany(); };
          r.append(b);
        }
        box.append(r);
      }
    }
    if (g.knows('lastman') && FACILITY[fid].tier >= 2) { const on = !!f.peak; const r = h(`<div class="fx-row card ${on ? 'on' : ''}"><div class="fx-t"><b>${icon('strom', 18)} Lastmanagement</b><small>Bei Preisspitzen abschalten: Strom ×0,85, läuft 92 % der Zeit</small></div><button class="btn small">${on ? 'Ausschalten' : 'Einschalten'}</button></div>`); r.querySelector('button').onclick = () => { g.peakToggle(fid); this.reCompany(); }; box.append(r); }
    for (const r of stromRows(this, fid)) box.append(r); // Selbst ausbauen mit Opa, Stromtarif (src/ui/strom.js)
    box.append(betriebCompany(this, fid));
    if (g.canMothball(fid)) {
      const keep = g.upgrades(fid).some((u) => u.keepRent && g.upActive(fid, u));
      const rentTxt = FACILITY[fid].rent ? (keep ? 'Miete bleibt (Mietvertrag)' : 'Miete 30 %') : 'keine Miete';
      const r = h(`<div class="fx-row card moth ${f.mothball ? 'on' : ''}"></div>`);
      if (!f.mothball) {
        r.innerHTML = `<div class="fx-t"><b>Einmotten</b><small>Alle Geräte aus · ${rentTxt} · kein Verschleiß</small></div>`;
        const b = h('<button class="btn small">Einmotten</button>'); b.onclick = () => { g.mothball(fid, true); this.reCompany(); }; r.append(b);
      } else {
        const rd = g.restartDay(fid), c = g.restartCost(fid), early = s.day < rd;
        r.innerHTML = `<div class="fx-t"><b>Eingemottet</b><small>seit ${fmtDate(f.mothball)} · ${rentTxt} · Anfahren ${usd0(c)}</small></div>`;
        const b = h(`<button class="btn small">${early ? 'Ab ' + fmtDate(rd) : 'Wieder anfahren'}</button>`); b.disabled = early || s.cash - c < -g.dispoLimit();
        if (!early) { b.onclick = () => { if (g.mothball(fid, false)) this.audio?.cash?.(); this.reCompany(); }; r.append(b); }
        else r.querySelector('small').append(' · ' + T`Ab ${fmtDate(rd)}`);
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
      const R = ROLES[p.role], trait = TRAITS[p.trait], sal = g.staffSalary(p);
      const q = cand ? (QUOTES[p.trait] || [])[p.id % 2] : '';
      const el = h(`<div class="pcard ${cand ? 'cand' : ''} r-${p.role}"><div class="pc-top"><span class="pc-av">${esc(p.name.split(' ').map((x) => x[0]).join(''))}</span><div class="pc-n"><b>${esc(p.name)}</b><small>${esc(g.roleName(p))}${cand ? '' : ` · seit ${fmtDate(p.since)}`}</small></div></div>
        <div class="pc-tags"><span class="pc-tag">${esc(trait?.name || '')}</span></div>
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
    const oldScroll = this.modalKind === 'ranking' && this.logTab === tab ? $('#modal .modal-card').scrollTop : 0;
    this.logTab = tab;
    const open = (pane) => {
      this.openModal(this.logShell(tab, pane), 'w-l logbook-card', 'ranking');
      $('#modal .modal-card').scrollTop = oldScroll;
    };
    if (tab !== 'rank') { if (tab === 'ach') { this.achNew = 0; this.dock(); } open(tab === 'ach' ? this.achPane() : tab === 'jobs' ? this.logJobs() : this.chronPane()); return; }
    const g = this.g, s = g.s, net = g.netHash('BTC'), mine = g.algoHash('sha256'), entries = this.rankEntries(), rank = entries.findIndex((e) => e.me) + 1;
    const body = h(`<div><h3 class="lb-sub">Rangliste der Bitcoin-Miner</h3><p class="lb-meta">Netz-Hashrate: <b>${fmtHash(net)}</b> · Dein Anteil: <b>${pctDE(mine / net)} %</b> · Platz <b>${rank}</b> von ${entries.length}</p>
      <div class="tbl lb-rank" role="table" aria-label="${esc(T`Rangliste der Bitcoin-Miner`)}">
        <div class="list-row lb-rank-head" role="row"><span role="columnheader">#</span><span role="columnheader">Miner</span><span role="columnheader">Hashrate · Anteil</span></div>
        ${entries.map((e, i) => `<div class="list-row ${e.me ? 'me on' : ''} ${e.rival ? 'rival' : ''}" role="row" ${e.me ? 'aria-current="true"' : ''}>
          <i class="row-line"></i><b role="cell" class="number">${i + 1}</b><span role="cell" class="row-text" title="${esc(e.name)}">${esc(e.name)}</span><span role="cell" class="number">${fmtHash(e.h)} <small>${pctDE(e.h / net)} %</small></span></div>`).join('')}</div>
      <div class="sec"><h4 title="SHA-256, logarithmische Skala">Deine Hashrate</h4><canvas class="nwchart" width="1000" height="240"></canvas></div>
      <div class="sec"><h4>Dein Weg</h4><div class="path"></div></div></div>`);
    const ms = Object.entries(s.milestones || {}).sort((a, b) => a[1] - b[1]);
    const label = (k) => { if (k === 'cold') return 'Cold-Wallet-Profi (Börsenpleite überstanden)'; const v = +k.slice(1); return k[0] === 'h' ? `${fmtHash(v)} Hashrate` : v >= 1e9 ? 'Milliardär' : v >= 1e6 ? (v === 1e6 ? 'Millionär' : fmtUSD(v) + ' Vermögen') : fmtUSD(v) + ' Vermögen'; };
    const unl = s.unlocked.map((id) => [FACILITY[id].name, null]);
    body.querySelector('.path').innerHTML = (ms.length ? ms.map(([k, d]) => `<div class="lb-path-row"><span class="lb-path-date">${fmtDate(d)}</span><span>${label(k)}</span></div>`).join('') : '<div class="empty">Noch keine Meilensteine.</div>') + `<div class="lb-meta">Standorte: ${unl.map((u) => u[0]).join(' → ')}</div>`;
    requestAnimationFrame(() => {
      const cv = body.querySelector('canvas'); if (!cv) return; const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
      const hist = s.stats.history.filter((p) => p.h > 0);
      if (hist.length < 3) { ctx.fillStyle = chartColor('--dim'); ctx.font = '600 24px Nunito, sans-serif'; ctx.fillText('Noch zu wenig Daten.', 30, 60); return; }
      const lg = (v) => Math.log10(Math.max(1, v)); const net = hist.map((p) => g.netHash('BTC', p.d));
      const mn = lg(Math.min(...hist.map((p) => p.h))), mx = lg(Math.max(...net)) + 0.2;
      const x = (i) => 70 + (i / (hist.length - 1)) * (W - 90), y = (v) => H - 28 - ((lg(v) - mn) / (mx - mn || 1)) * (H - 50);
      ctx.fillStyle = chartColor('--text2'); ctx.font = '600 18px Nunito, sans-serif'; ctx.strokeStyle = chartColor('--line');
      const tk = logTicks(mn, mx); for (const v of tk.length >= 2 ? tk : [Math.pow(10, mn), Math.pow(10, mx)]) { const yy = y(v); ctx.beginPath(); ctx.moveTo(70, yy); ctx.lineTo(W - 10, yy); ctx.stroke(); ctx.fillText(axisHash(v), 2, yy - 4); }
      ctx.beginPath(); net.forEach((v, i) => (i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v)))); ctx.strokeStyle = chartColor('--dim'); ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); hist.forEach((p, i) => (i ? ctx.lineTo(x(i), y(p.h)) : ctx.moveTo(x(i), y(p.h)))); ctx.strokeStyle = chartColor('--accent'); ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = chartColor('--accent'); ctx.fillText('Du', W - 50, y(hist[hist.length - 1].h) - 8); ctx.fillStyle = chartColor('--dim'); ctx.fillText('Netz', W - 60, y(net[net.length - 1]) - 8);
    });
    open(body);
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
    const box = h(`<section class="logbook"><div class="lb-head"><h2 class="modal-head">${icon('logbuch')}Logbuch</h2><div class="lb-tabs tabs" role="tablist" aria-label="${esc(T`Logbuch`)}"></div></div></section>`);
    box.onkeydown = preserveSpace;
    const tabs = box.querySelector('.lb-tabs');
    const nj = jobList(this.g).length;
    const entries = [
      ...(nj ? [['jobs', `${T`Aufträge`} <small class="tab-count">${nj}</small>`, 'ziel']] : []),
      ['rank', T`Rangliste`, 'hash'],
      ['ach', `${T`Erfolge`} <small>${n}/${AL.length}</small>`, 'punkt'],
      ['log', T`Chronik`, 'logbuch'],
    ];
    for (const [key, label, symbol] of entries) {
      const b = tabButton('lb', key, label, symbol, tab === key, 'lb-tab');
      if (key === 'ach' && this.achNew && tab !== 'ach') b.append(h('<i class="lb-dot"></i>'));
      b.setAttribute('aria-controls', 'lb-pane');
      b.onclick = () => {
        if (tab === key) return;
        this.ranking(key);
        $('#modal .lb-tab.on')?.focus({ preventScroll: true });
      };
      tabs.append(b);
    }
    pane.classList.add('lb-pane');
    pane.id = 'lb-pane';
    pane.setAttribute('role', 'tabpanel');
    pane.setAttribute('aria-labelledby', 'lb-tab-' + tab);
    box.append(pane);
    return box;
  },
  logJobs() {
    const pane = jobsPane(this);
    for (const card of pane.querySelectorAll('.jobcard')) {
      const name = card.querySelector('.jc-from')?.textContent.replace(/^von /, '');
      card.classList.add('card');
      if (name) card.querySelector('.jc-h').prepend(h(chatAvatar(name, 32)));
      card.querySelector('.jc-bar').classList.add('progress-bar');
      const deadline = card.querySelector('.jc-d');
      if (deadline) {
        deadline.classList.add('chip');
        deadline.insertAdjacentHTML('afterbegin', icon('uhr', 16) + ' ');
      }
    }
    return pane;
  },
  achPane() {
    const s = this.g.s, got = s.ach || {}, AL = ACHIEVEMENTS.filter((a) => !a.legacy || got[a.id]), n = AL.filter((a) => got[a.id]).length; // legacy: nur alte Spielstände
    const pane = h(`<div class="ach-pane"><div class="ach-sum"><span><b>${n}</b> von ${AL.length} Erfolgen</span><div class="ach-bar progress-bar"><div style="width:${Math.round((n / AL.length) * 100)}%"></div></div></div><div class="ach-grid"></div></div>`);
    const grid = pane.querySelector('.ach-grid');
    for (const a of AL) {
      const d = got[a.id], secret = a.hidden && !d;
      grid.append(h(`<div class="ach card ${d ? 'got' : 'lock'} ${secret ? 'secret' : ''}"><div class="ach-ic">${icon(d ? 'punkt' : secret ? 'hilfe' : 'schloss', 22)}</div><div class="ach-tx"><b>${secret ? '???' : esc(a.name)}</b><span>${secret ? T`Versteckter Erfolg` : esc(a.desc)}</span>${d ? `<em>${fmtDate(d)}</em>` : ''}</div></div>`));
    }
    return pane;
  },
  chronPane() {
    const g = this.g, log = [...(g.s.ev?.log || [])].sort((a, b) => b.d - a.d);
    const pane = h('<div class="chron"></div>');
    if (!log.length) { pane.append(h(`<div class="empty-state">${icon('logbuch', 40)}<span>${T`Noch keine Einträge. Deine Entscheidungen landen hier.`}</span></div>`)); return pane; }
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
    ctx.clearRect(0, 0, W, H); if (hist.length < 3) { ctx.fillStyle = chartColor('--dim'); ctx.font = '600 26px Nunito, sans-serif'; ctx.fillText('Noch zu wenig Daten – spiel ein paar Wochen.', 30, 60); return; }
    const vals = hist.map((p) => Math.max(1, p.n)); const lg = (v) => Math.log10(v);
    const mn = lg(Math.min(...vals)), mx = lg(Math.max(...vals)) + 0.01;
    const x = (i) => 70 + (i / (hist.length - 1)) * (W - 90), y = (v) => H - 30 - ((lg(v) - mn) / (mx - mn)) * (H - 60);
    ctx.strokeStyle = chartColor('--line'); ctx.fillStyle = chartColor('--text2'); ctx.font = '600 20px Nunito, sans-serif';
    const tk = logTicks(mn, mx); for (const v of tk.length >= 2 ? tk : [Math.pow(10, mn), Math.pow(10, mx)]) { const yy = y(v); ctx.beginPath(); ctx.moveTo(70, yy); ctx.lineTo(W - 10, yy); ctx.stroke(); ctx.fillText(tk.length >= 2 ? axisUSD(v) : fmtUSD(v), 2, yy - 4); } // runde Zehnerpotenzen statt 22,97 $ / 528 $
    ctx.fillText(fmtDate(hist[0].d), 70, H - 6); ctx.fillText(fmtDate(hist[hist.length - 1].d), W - 150, H - 6);
    ctx.beginPath(); hist.forEach((p, i) => (i ? ctx.lineTo(x(i), y(vals[i])) : ctx.moveTo(x(i), y(vals[i])))); ctx.strokeStyle = chartColor('--accent'); ctx.lineWidth = 3; ctx.stroke();
  },
};
