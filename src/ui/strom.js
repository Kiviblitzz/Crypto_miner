// Fähigkeiten „Strom und Kühlung“ im UI: Firmenfenster (Tarif, Selbst ausbauen, „Fällt bald aus“), Shop (Fensterabluft, Trockenkühler, Hydro-Miner), Inspektor, Standortleiste.
// Logik: src/sim/skills_strom.js · Daten: src/data/strom.js. Eingehängt in src/ui/ui.js (company/facExtras, build, inspectStats, sites) mit kleinen Haken.
import { FACILITY } from '../data/world.js';
import { DIY, HYDRO } from '../data/strom.js';
import { SKILL } from '../data/skills.js';
import { fmtWatt } from '../sim/game.js';
import { icon } from './icons.js';
import { keyLabel as K, kbd } from '../keys.js';
import { T, tn, num, money, dateShort } from '../i18n/index.js';

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const usd = (v) => money(num(v, Math.abs(v) < 100 ? 2 : 0));
const date = (d) => dateShort(new Date(d * 864e5));
const kw = (v) => `${num(v, v < 10 ? 1 : 0)} kW`;
const inDays = (n) => (n <= 0 ? T`heute` : n === 1 ? T`morgen` : tn(n, 'in {n} Tag', 'in {n} Tagen'));

// Ohne Fähigkeit: der Grund steht in der Zeile („Erst „Name“ lernen“), der Knopf öffnet den Baum an der Fähigkeit
// (ersetzt das Firmenfenster, kein Fenster über dem Fenster)
const learnWhy = (id) => T`Erst „${SKILL[id]?.name || id}“ lernen`;
function learnBtn(ui, id) {
  const b = h(`<button class="btn small" title="${esc(T`„${SKILL[id]?.name || id}“ im Fähigkeiten-Baum ansehen`)}">${esc(T`Fähigkeiten`)} ${kbd('skills')}</button>`);
  b.onclick = () => ui.skills(id); return b;
}

// ---------- Firmenfenster: Zeilen je Standort (in facExtras) ----------
export function stromRows(ui, fid) {
  const g = ui.g, s = g.s, f = s.fac[fid], out = []; if (!f) return out;
  const open = (id) => g.knows(id) || g.has('skills');
  // Elektrik mit Opa (Nr. 14): Stromausbau selbst, 40 % billiger, Standort heute und morgen aus
  const n = g.diyNext(fid);
  if (DIY.steps[fid] && (f.diy || (n && open('elektrik')))) {
    const why = g.diyWhy(fid), pc = g.powerCost(fid), c = g.diyCost(fid);
    const st = g.knows('elektrik') ? null : g.skillState('elektrik'), later = st?.hw && st.why ? ` (${st.why})` : ''; // z. B. „(ab Standort Keller)“
    const sub = f.diy ? T`Umbau läuft – alle Geräte aus bis ${date(f.diy.until)}` : why && g.knows('elektrik') ? why : (st ? learnWhy('elektrik') + later + ' · ' : '') + T`${n.nx.label} (${kw(n.nx.kw)}) für ${usd(c)} statt ${usd(pc)} · heute und morgen kein Strom`;
    const r = h(`<div class="fx-row card ${f.diy ? 'on' : ''}" data-strom="diy" data-fac="${fid}"><div class="fx-t"><b>${icon('bauen', 18)} ${esc(T`Selbst ausbauen mit Opa`)}</b><small>${esc(sub)}</small></div></div>`);
    if (f.diy) r.append(h(`<span class="fx-ok">${esc(T`Läuft`)}</span>`));
    else if (!g.knows('elektrik')) r.append(learnBtn(ui, 'elektrik'));
    else if (!why) { // mit Grund kein grauer Knopf: der Grund steht in der Zeile
      const b = h(`<button class="btn small" data-bude-next>${esc(T`Selbst machen`)}</button>`);
      b.onclick = () => { if (g.diyStart(fid)) { ui.audio?.cash?.(); ui.toast(T`Opa kommt mit dem Werkzeugkoffer – ${FACILITY[fid].short} ist bis ${date(f.diy.until)} ohne Strom.`, 'info', 6000); } ui.reCompany(); };
      r.append(b);
    }
    out.push(r);
  }
  // Stromtarif (Nr. 11): Neukundentarif im Haushaltsstrom, in der Warmmiete gibt es nichts zu wechseln
  const warm = g.tarifSite(fid) && !g.elecPrice(fid) && !f.cut;
  if (g.tarifSite(fid) && (open('tarif') || warm)) {
    const why = g.tarifWhy(fid), run = f.tarif?.until > s.day, mama = s.flags.tarifMama === 1 && g.knows('tarif');
    const sub = warm ? T`Strom ist pauschal in der Miete drin` : `${g.knows('tarif') ? '' : learnWhy('tarif') + ' · '}${g.tarifState(fid)}${mama ? ' · ' + T`Mama wechselt jedes Jahr für dich` : ''}${why && !run && g.knows('tarif') ? ' · ' + why : ''}`;
    const r = h(`<div class="fx-row card ${run ? 'on' : ''}" data-strom="tarif" data-fac="${fid}"><div class="fx-t"><b>${icon('strom', 18)} ${esc(T`Stromtarif`)}</b><small>${esc(sub)}</small></div></div>`);
    if (warm) r.append(h(`<span class="fx-ok" style="color:var(--dim)">${esc(T`Warmmiete – nichts zu wechseln`)}</span>`)); // statt Knopf: hier gibt es nichts zu tun
    else if (!g.knows('tarif')) r.append(learnBtn(ui, 'tarif'));
    else if (run) r.append(h(`<span class="fx-ok">${esc(T`Läuft`)}</span>`));
    else if (!why) {
      const b = h(`<button class="btn small" data-bude-next>${esc(T`Neukundentarif wählen`)}</button>`);
      b.onclick = () => { if (g.tarifSwitch(fid)) { ui.audio?.cash?.(); ui.toast(T`Gewechselt: ${FACILITY[fid].short} zahlt ab jetzt ${num((1 - g.tarifMul(fid)) * 100)} % weniger, bis ${date(f.tarif.until)}.`, 'good', 6000); } ui.reCompany(); };
      r.append(b);
    }
    out.push(r);
  }
  return out;
}

// ---------- Firmenfenster: „Fällt bald aus“ (Sensoren, Nr. 38) ----------
export function stromSec(ui) {
  const g = ui.g; if (!g.knows('sensoren')) return null;
  const list = g.sensList(), sec = h(`<div class="sec strom-sens"><h4>${icon('zustand', 18)} ${esc(T`Fällt bald aus`)}</h4><div class="fac-ext"></div></div>`), box = sec.querySelector('.fac-ext');
  if (!list.length) { box.append(h(`<div class="fx-row card"><div class="fx-t"><small>${esc(T`Die Sensoren melden nichts. Alles läuft.`)}</small></div></div>`)); return sec; }
  for (const e of list.slice(0, 12)) {
    const why = g.sensWhy(e.o), more = e.n > 1 ? ' · ' + tn(e.n, '{n} Gerät', '{n} Geräte') : '';
    const r = h(`<div class="fx-row card" data-uid="${e.o.uid}"><div class="fx-t"><b>${esc(e.def?.name || '')}</b><small>${esc(T`${FACILITY[e.id]?.short || ''} · fällt ${inDays(e.days)} aus${more}${why ? ' · ' + why : ''}`)}</small></div></div>`);
    if (!why) { // mit Grund (z. B. zu wenig Geld) kein grauer Knopf, der Grund steht in der Zeile
      const b = h(`<button class="btn small">${esc(T`Vorher warten · ${usd(e.cost)}`)}</button>`);
      b.onclick = () => { if (g.sensServe(e.o.uid)) { ui.audio?.install?.(); ui.toast(T`${e.def?.name || ''} gewartet – fällt jetzt nicht aus.`, 'good'); } ui.reCompany(); };
      r.append(b);
    }
    box.append(r);
  }
  if (list.length > 12) box.append(h(`<div class="fx-row card"><div class="fx-t"><small>${esc(T`… und ${list.length - 12} weitere`)}</small></div></div>`));
  if (list.length > 1) {
    const all = g.sensCostAll(), ok = g.canAfford(all), r = h(`<div class="fx-row card"><div class="fx-t"><b>${esc(tn(list.length, '{n} Gerät', '{n} Geräte'))}</b><small>${esc(ok ? T`Alles auf einmal warten` : T`Alles auf einmal kostet ${usd(all)} – so viel ist gerade nicht da`)}</small></div></div>`);
    if (ok) {
      const b = h(`<button class="btn small" data-sensor-all>${esc(T`Alle vorher warten · ${usd(all)}`)}</button>`);
      b.onclick = () => { const k = g.sensServeAll(); if (k) { ui.audio?.install?.(); ui.toast(tn(k, '{n} Gerät gewartet – fällt jetzt nicht aus.', '{n} Geräte gewartet – fallen jetzt nicht aus.'), 'good'); } ui.reCompany(); };
      r.append(b);
    }
    box.append(r);
  }
  return sec;
}

// ---------- Shop ----------
// Text der Karte für Fensterabluft und Trockenkühler ('' = wie jedes Kühlteil)
export function stromCool(g, it, fac) {
  if (it.winOnly) return T`Kühlt ${fmtWatt(it.cool)} · verbraucht ${fmtWatt(it.watt)} · nur direkt vor einem Fenster`;
  if (it.hydroSlots) { const c = g.hydroCap(fac), u = g.hydroUsed(fac); return T`Kühlwasser für ${it.hydroSlots} Hydro-Miner · Pumpen und Lüfter +${num((HYDRO.pump - 1) * 100)} % am Miner` + (c || u ? ` · ${T`hier ${u}/${c} belegt`}` : ''); }
  return '';
}
// Hydro-Miner im Shop: kaufbar, wenn hier Kühlwasser frei ist (sonst Rack/Container wie bisher)
export function stromHydro(g, it, fac) {
  const no = !!it.hydro && !g.placeableAllowed(it, fac);
  const tag = !it.hydro ? '' : !g.knows('hydro') ? ' · nur in Rack/Container' : no ? ` · ${g.hydroWhy(fac)}` : ` · ${T`frei aufstellbar (Kühlwasser ${g.hydroUsed(fac)}/${g.hydroCap(fac)})`}`;
  const why = !no ? '' : g.knows('hydro') ? g.hydroWhy(fac) : 'Hydro-Miner nur in Rack oder Container.';
  return { no, tag, why };
}

// ---------- Inspektor: Zeilen [Name, HTML] ----------
export function stromInsp(g, o, def, facId) {
  const rows = [];
  if (def.hydroSlots) { const c = g.hydroCap(facId), u = g.hydroUsed(facId); rows.push([T`Hydro-Miner`, `${num(Math.min(u, c))} / ${num(c)} ${esc(T`versorgt`)}${u > c ? ` · <span class="neg">${esc(T`${u - c} ohne Kühlwasser`)}</span>` : ''}`]); }
  if (def.hydro && def.kind === 'device' && g.hyState(o, facId) > 0) rows.push([T`Kühlung`, esc(T`Kühlwasser vom Trockenkühler`)]);
  const live = (x) => g.knows('sensoren') && g.sensLive(x, o); let fa = null;
  if (!o.broken && live(o)) fa = o.fa;
  for (const it of o.items || []) if (!it.b && live(it)) fa = fa == null ? it.fa : Math.min(fa, it.fa);
  if (fa != null) rows.push([T`Sensoren`, `<span class="neg">${esc(T`fällt ${inDays(fa - g.s.day)} aus – Firma (${K('company')})`)}</span>`]);
  return rows;
}

// ---------- Standortleiste: Umbau mit Opa ----------
export function stromBadge(g, fid) { return g.s.fac[fid]?.diy ? `<b class="moth">· ${esc(T`Umbau mit Opa`)}</b>` : ''; }
