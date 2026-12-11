// Fähigkeiten „Geräte“ im Inspektor und im Firmenfenster. Logik: src/sim/skills_geraete.js · Daten: src/data/geraete.js
//   geraeteSecs(ui, o): Abschnitte im Inspektor (Schürfen oder vermieten, Dual-Mining, Pool oder Solo, Zu Nachbarn bringen) – nur mit der Fähigkeit sichtbar
//   geraeteStats(ui, o, a, sm, rows): Kennzahlen oben im Inspektor ehrlich machen (Solo: im Schnitt + Chance, Miete statt Coins, zwei Coins beim Dual-Mining)
//   lentSec(ui): Firmenfenster „Bei Nachbarn“ mit Zurückholen und der Sommer-Wahl
//   stockFrom(e): Untertitel im Bestand für Geräte, die von den Nachbarn zurückkommen
// Esc schließt wie immer erst den Inspektor bzw. das Firmenfenster (keine eigenen Fenster).
import { PLACEABLE } from '../data/hardware.js';
import { COIN } from '../data/coins.js';
import { FACILITY } from '../data/world.js';
import { RENT, DUAL, HEAT, NEIGHBORS } from '../data/geraete.js';
import { toDay } from '../data/history.js';
import { coinTxt } from '../sim/skills_geraete.js';
import { fmtUSD, fmtCoin, fmtWatt } from '../sim/game.js';
import { keyLabel as K } from '../keys.js';
import { icon } from './icons.js';
import { T, tn, num } from '../i18n/index.js';

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const RENT_DAY = toDay(RENT.from), DUAL_DAY = toDay(DUAL.from), HEAT_DAY = toDay(HEAT.from);
const dim = (t) => `<span style="color:var(--dim)">${t}</span>`;
const signed = (v) => (v >= 0 ? '+' : '') + fmtUSD(v);
// „1 zu N am Tag“ (bei sehr hohem Anteil: fast jeden Tag)
export function oddsTxt(info) {
  if (!(info?.p > 0)) return T`keine`;
  if (info.n < 1.5) return T`fast jeden Tag (${num(info.p * 100, 0)} %)`;
  return T`1 zu ${num(info.n, info.n < 10 ? 1 : 0)} am Tag`;
}
const seg2 = () => h('<div class="bios-seg seg" style="grid-template-columns:repeat(2,minmax(0,1fr))"></div>');
const segBtn = (on, label, tip) => h(`<button class="bios-b ${on ? 'on' : ''}" aria-pressed="${on}" title="${esc(tip)}">${label}</button>`); // nie ausgegraut: Was nicht geht, wird ausgeblendet und begründet

export function geraeteSecs(ui, o) {
  const g = ui.g, s = g.s, def = PLACEABLE[o.type], fac = g.facOf(o.uid), out = document.createDocumentFragment();
  if (!def || !fac || !s.flags?.miningStarted || !['rig', 'device', 'holder'].includes(def.kind)) return out;
  const re = () => ui.inspect(o.uid), pk = g.profKind(o);
  if (pk === 'gpu' && g.knows('vermieten') && s.day >= RENT_DAY && (o.rent || !g.rentWhy(o))) out.append(rentSec(ui, o, fac, re)); // Karten unter 8 GB: kein Abschnitt
  if (pk === 'gpu' && g.knows('dual') && s.day >= DUAL_DAY && !o.rent && (o.dual || !g.dualWhy(o))) out.append(dualSec(ui, o, fac, re)); // kein Ethash, kein Partner: kein Abschnitt (läuft schon Dual: Grund zeigen)
  if (g.knows('pool') && !o.rent && (o.solo || g.soloBtc(o))) out.append(soloSec(ui, o, fac, re)); // Solo nur bei Bitcoin
  if (g.knows('heizung') && s.day >= HEAT_DAY && g.heatOld(o)) out.append(heatSec(ui, o, fac)); // erst ab drei Jahren
  return out; // ohne die Fähigkeit: kein Abschnitt (wie Tuning – Fenster zeigen nur, was man gerade kann)
}

// ---------- Pool oder Solo ----------
function soloSec(ui, o, fac, re) {
  const g = ui.g, s = g.s, info = g.soloInfo(o), sec = h(`<div class="sec bios geraete-solo"><h4>${T`Pool oder Solo`}</h4></div>`), seg = seg2();
  for (const [v, l, tip] of [[false, T`Pool`, T`Jeden Tag dein Anteil`], [true, T`Solo`, T`Ganze Blöcke – oder lange nichts`]]) {
    const b = segBtn(info.on === v, l, tip); b.dataset.solo = v ? '1' : '0';
    b.onclick = () => { if (info.on !== v) { g.setSolo(o.uid, v); ui.audio?.click?.(); } re(); }; seg.append(b);
  }
  sec.append(seg);
  let line;
  if (!info.mining) line = T`Solo gilt nur für Bitcoin. Das Gerät schürft gerade etwas anderes.`;
  else if (!(info.btcDay > 0)) line = T`Läuft gerade nicht – dann gibt es auch keine Chance auf einen Block.`;
  else if (info.on) line = T`Im Schnitt ${fmtCoin(info.btcDay)} BTC/Tag, Chance auf einen Block (${coinTxt(info.reward)} BTC): ${oddsTxt(info)}`;
  else line = T`Im Pool jeden Tag ${fmtCoin(info.btcDay)} BTC. Solo: Chance auf einen ganzen Block (${coinTxt(info.reward)} BTC): ${oddsTxt(info)}`;
  sec.append(h(`<div class="bios-row solo-ln"><span>${line}</span></div>`));
  const site = g.soloSite(fac); if (site.devs > 1) sec.append(h(`<div class="pl-fx">${T`Alle ${site.devs} Solo-Geräte in ${esc(FACILITY[fac].short)} zusammen: ${oddsTxt(site)}`}</div>`));
  const S = s.solo; if (S?.n) sec.append(h(`<div class="pl-fx">${tn(S.n, 'Bisher 1 Block solo gefunden ({b} BTC)', 'Bisher {n} Blöcke solo gefunden ({b} BTC)', { b: coinTxt(S.btc) })}</div>`));
  const row = h('<div class="row"></div>'), self = (on) => (!!o.solo !== on && (!on || info.mining) ? 1 : 0);
  for (const on of [true, false]) {
    const n = g.soloAllN(fac, on); if (n - self(on) < 1) continue;
    const b = h(`<button class="btn small" data-solo-all="${on ? 1 : 0}">${on ? T`Alle ${n} hier auf Solo` : T`Alle ${n} hier zurück in den Pool`}</button>`);
    b.onclick = () => { const k = g.soloAll(fac, on); ui.toast(on ? tn(k, '1 Gerät schürft jetzt solo', '{n} Geräte schürfen jetzt solo') : tn(k, '1 Gerät wieder im Pool', '{n} Geräte wieder im Pool'), 'good', 2500); re(); }; row.append(b);
  }
  if (row.childElementCount) sec.append(row);
  return sec;
}

// ---------- Schürfen oder vermieten ----------
function rentSec(ui, o, fac, re) {
  const g = ui.g, why = g.rentWhy(o), on = !!o.rent, sec = h(`<div class="sec bios geraete-rent"><h4>${T`Schürfen oder vermieten`}</h4></div>`), seg = seg2();
  if (why && !on) { sec.append(h(`<div class="sk-lock">${esc(why)}</div>`)); return sec; } // nur der Grund, kein grauer Knopf
  for (const [v, l, tip] of [[false, T`Schürfen`, T`Coins wie bisher`], [true, T`Vermieten`, T`Fester Betrag je Karte und Tag, Geld statt Coins`]]) {
    const b = segBtn(on === v, l, tip); b.dataset.rent = v ? '1' : '0';
    b.onclick = () => { if (on !== v && g.setRent(o.uid, v)) { ui.audio?.click?.(); ui.toast(v ? T`Vermietet: Die Karten rechnen jetzt für KI-Kunden.` : T`Die Karten schürfen wieder.`, 'good', 2500); } re(); }; seg.append(b);
  }
  sec.append(seg);
  const c = g.rentCompare(o), m = c.mine, r = c.rent, mc = m.coins.length ? m.coins.join(' + ') : T`kein Coin`;
  const per = r.per != null ? T`${r.n} × ${fmtUSD(r.per)}` : tn(r.n, '1 Karte', '{n} Karten');
  const net = (v) => `<b class="${v >= 0 ? 'pos' : 'neg'}">${signed(v)}</b>`;
  sec.append(h(`<div class="bios-kv rent-cmp" style="grid-template-columns:auto repeat(2,minmax(0,1fr))"><span></span><b>${T`Schürfen`}</b><b>${T`Vermieten`}</b><span>${T`Ertrag/Tag`}</span><b>${fmtUSD(m.usd)}</b><b>${fmtUSD(r.usd)}</b><span>${T`Strom/Tag`}</span><b>−${fmtUSD(m.cost)}</b><b>−${fmtUSD(r.cost)}</b><span>${T`Netto/Tag`}</span>${net(m.net)}${net(r.net)}</div>`));
  sec.append(h(`<div class="pl-fx">${T`Schürfen: ${esc(mc)} · Vermieten: ${per}`}</div>`));
  const best = r.net > m.net + 0.005 ? T`Vermieten bringt gerade ${fmtUSD(r.net - m.net)} mehr am Tag.` : m.net > r.net + 0.005 ? T`Schürfen bringt gerade ${fmtUSD(m.net - r.net)} mehr am Tag.` : T`Gerade ungefähr gleich.`;
  sec.append(h(`<div class="pl-fx">${best} ${T`(je Tag, nach Strom)`}</div>`));
  const row = h('<div class="row"></div>');
  for (const v of [true, false]) {
    const n = g.rentAllN(fac, v), self = !!o.rent !== v && (!v || !why) ? 1 : 0; if (n - self < 1) continue;
    const b = h(`<button class="btn small" data-rent-all="${v ? 1 : 0}">${v ? T`Alle ${n} passenden hier vermieten` : T`Alle ${n} hier wieder schürfen`}</button>`);
    b.onclick = () => { const k = g.rentAll(fac, v); ui.toast(v ? tn(k, '1 Rig vermietet', '{n} Rigs vermietet') : tn(k, '1 Rig schürft wieder', '{n} Rigs schürfen wieder'), 'good', 2500); re(); }; row.append(b);
  }
  if (row.childElementCount) sec.append(row);
  return sec;
}

// ---------- Dual-Mining ----------
function dualSec(ui, o, fac, re) {
  const g = ui.g, sec = h(`<div class="sec bios geraete-dual"><h4>${T`Dual-Mining`}</h4></div>`), why = g.dualWhy(o), cur = o.dual && !g.dualWhy(o, o.dual) ? o.dual : null;
  if (why) { sec.append(h(`<div class="sk-lock">${esc(why)}</div>`)); return sec; }
  const all = g.dualOptions(o), opts = all.filter((p) => !p.psu);
  if (!opts.length) { sec.append(h(`<div class="sk-lock">${T`Das Netzteil schafft den zweiten Coin nicht (+${num((DUAL.P - 1) * 100, 0)} % Strom) – stärkeres Netzteil einbauen.`}</div>`)); return sec; }
  const seg = h(`<div class="bios-seg seg" style="grid-template-columns:repeat(${opts.length + 1},minmax(0,1fr))"></div>`);
  const off = segBtn(!opts.some((p) => p.coin === cur), T`Nur ${COIN[g.dualBase(o)?.coin]?.id || 'ETH'}`, T`Ein Coin, volle Hashrate`); off.dataset.dual = '';
  off.onclick = () => { if (cur) { g.setDual(o.uid, null); ui.audio?.click?.(); } re(); }; seg.append(off);
  for (const p of opts) { const b = segBtn(cur === p.coin, T`+ ${COIN[p.coin].name}`, T`Zweiter Coin dazu`); b.dataset.dual = p.coin; b.onclick = () => { if (cur !== p.coin) { g.setDual(o.uid, p.coin); ui.audio?.click?.(); } re(); }; seg.append(b); }
  sec.append(seg);
  const main = COIN[g.dualBase(o)?.coin]?.id || 'ETH', rows = [];
  for (const p of opts) rows.push(`<span>${T`+ ${esc(COIN[p.coin].name)} unterm Strich`}</span><b class="${p.net >= 0 ? 'pos' : 'neg'}">${T`${signed(p.net)}/Tag`}</b>`);
  sec.append(h(`<div class="bios-kv dual-cmp">${rows.join('')}</div>`));
  for (const p of opts) sec.append(h(`<div class="pl-fx">${T`${esc(COIN[p.coin].name)} +${fmtUSD(p.plus)} · ${main} −${fmtUSD(p.loss)} · Strom +${fmtWatt(p.watt)} (−${fmtUSD(p.cost)})`}</div>`));
  const a = g.summary?.[fac]?.per.get(o.uid);
  sec.append(h(`<div class="pl-fx">${cur && a?.dualOff ? T`Zweit-Coin pausiert: lohnt sich gerade nicht (Auto-Betrieb).` : T`${main} verliert ${num((1 - DUAL.H) * 100, 0)} % Hashrate, die Karten brauchen ${num((DUAL.P - 1) * 100, 0)} % mehr Strom.`}</div>`));
  return sec;
}

// ---------- Zu Nachbarn bringen ----------
function heatSec(ui, o, fac) {
  const g = ui.g, why = g.heatWhy(o), nb = g.heatFree(), sec = h(`<div class="sec bios geraete-heat"><h4>${T`Heizung für Lindental`}</h4></div>`);
  sec.append(h(`<div class="pl-fx" style="text-align:left">${T`November bis März heizt er bei Nachbarn: Die zahlen den Strom, die Coins gehören dir.`}</div>`));
  if (why) { sec.append(h(`<div class="sk-lock">${esc(why)}</div>`)); return sec; } // nur der Grund, kein grauer Knopf
  const b = h(`<button class="btn" data-heat="1" title="${esc(T`Opa Heinz fährt ihn hin`)}">${nb ? T`Zu Nachbarn bringen (${esc(nb.name)})` : T`Zu Nachbarn bringen`}</button>`);
  b.onclick = () => { const name = PLACEABLE[o.type]?.name || ''; const n = g.heatBring(o.uid); if (!n) return; ui.audio?.click?.(); ui.toast(T`Opa Heinz lädt den ${esc(name)} ins Auto und bringt ihn zu ${esc(n.name)} (${esc(n.where)}). Die Liste steht im Firmenfenster (${esc(K('company'))}).`, 'good', 6000); ui.resume(); };
  sec.append(b);
  return sec;
}

// ---------- Kennzahlen oben im Inspektor ----------
export function geraeteStats(ui, o, a, sm, rows) {
  const g = ui.g; if (!a?.units?.length || !(o.solo || o.rent || o.dual)) return;
  const set = (k, v) => { const r = rows.find((x) => x[0] === k); if (r) { r[1] = v; return; } const i = rows.findIndex((x) => x[0] === 'Verbrauch'); if (i >= 0) rows.splice(i, 0, [k, v]); else rows.push([k, v]); };
  const cost = (a.watt / 1000) * 24 * sm.elec, gain = (usd) => { if (rows.some((x) => x[0] === 'Gewinn / Tag')) set('Gewinn / Tag', `<b class="${usd - cost >= 0 ? 'pos' : 'neg'}">${fmtUSD(usd - cost)}</b>`); };
  const ru = a.units.find((u) => u.rent);
  if (ru) {
    set('Leistung', ru.idle ? dim(T`pausiert – Miete wäre ${fmtUSD(ru.potential)}/Tag`) : tn(ru.rent, '1 Karte an KI-Kunden vermietet', '{n} Karten an KI-Kunden vermietet'));
    const usd = g.rentRate(ru) * sm.throttle; set('Ertrag / Tag', `<span class="pos">${fmtUSD(usd)}</span> ${dim(T`Miete`)}`); gain(usd); return;
  }
  const coins = [...new Set(a.units.filter((u) => u.coin && u.rev > 0).map((u) => u.coin))]; if (!coins.length) return;
  const by = coins.map((c) => [c, g.devCoinsDay(o, c)]), usd = by.reduce((x, [c, n]) => x + n * (g.price(c) || 0), 0);
  const solo = a.units.some((u) => u.solo && u.rev > 0), info = solo ? g.soloInfo(o) : null;
  const txt = by.map(([c, n]) => `${n >= 10 ? num(n, 0) : fmtCoin(n)} ${c}`).join(' + ');
  set('Ertrag / Tag', `<span class="pos">${solo ? T`im Schnitt ≈ ${txt}` : `≈ ${txt}`}</span> ${dim(`(${fmtUSD(usd)})`)}${solo ? `<br>${dim(T`Solo: Chance auf einen Block ${oddsTxt(info)}`)}` : ''}`);
  gain(usd);
}

// ---------- Firmenfenster: Bei Nachbarn ----------
export function lentSec(ui) {
  const g = ui.g, s = g.s, L = s.lent || [];
  if (!L.length && !(g.knows('heizung') && s.day >= HEAT_DAY)) return null;
  const season = g.heatSeason(), sec = h(`<div class="sec geraete-lent"><h4>${icon('bude', 18)} ${T`Bei Nachbarn`}</h4><div class="fac-ext"></div></div>`), box = sec.querySelector('.fac-ext');
  box.append(h(`<div class="fx-h">${season ? T`Heizsaison: Die Nachbarn zahlen den Strom, die Coins gehören dir.` : T`Sommerpause: Die Miner bei Nachbarn stehen bis November still.`}</div>`));
  if (!L.length) box.append(h(`<div class="fx-row card"><div class="fx-t"><small>${T`Noch keiner. Alte ASIC-Miner (ab drei Jahren) im Inspektor: „Zu Nachbarn bringen“.`} ${tn(NEIGHBORS.length, '1 Nachbar hat Platz.', '{n} Nachbarn haben Platz.')}</small></div></div>`));
  for (const e of L) {
    const nb = g.neighbor(e.who), d = PLACEABLE[e.o.type], c = Object.entries(g.heatCoinsDay(e)), name = d?.name || e.o.type;
    const what = season ? (c.length ? T`≈ ${c.map(([k, v]) => `${fmtCoin(v)} ${k}`).join(' + ')} am Tag, Strom zahlen die Nachbarn` : T`lohnt gerade nichts`) : T`steht still bis November`;
    const r = h(`<div class="fx-row card ${season ? 'on' : ''}" data-lent="${e.o.uid}"><div class="fx-t"><b>${esc(nb.name)} · ${esc(nb.where)}</b><small>${esc(name)} · ${what}</small></div></div>`);
    const b = h(`<button class="btn small">${T`Zurückholen`}</button>`);
    b.onclick = () => { if (g.heatBack(e.o.uid)) { ui.audio?.click?.(); ui.toast(T`${esc(name)} ist zurück: im Shop (${esc(K('build'))}) unter „Ausgepackt“.`, 'good', 4500); ui.reCompany(); } };
    r.append(b); box.append(r);
  }
  const sum = s.lentSummer === 'back' ? 'back' : 'stay', row = h(`<div class="fx-row card"><div class="fx-t"><b>${T`Im Sommer (April bis Oktober)`}</b><small>${sum === 'back' ? T`Am 1. April holt Opa Heinz alle zurück.` : T`Sie bleiben bei den Nachbarn und stehen still.`}</small></div></div>`);
  for (const [v, l] of [['stay', T`Stehen lassen`], ['back', T`Zurückholen`]]) { const b = h(`<button class="btn small ${sum === v ? 'on' : ''}" aria-pressed="${sum === v}" data-summer="${v}">${l}</button>`); b.onclick = () => { g.heatSummer(v); ui.reCompany(); }; row.append(b); }
  box.append(row);
  return sec;
}

// Untertitel im Bestand („Ausgepackt“) für Geräte, die von den Nachbarn zurückkommen
export function stockFrom(e) { return e?.from === 'nachbarn' ? T`Zurück von den Nachbarn` : ''; }
