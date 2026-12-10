// Shop-Teile der Fähigkeiten „Einkauf“ (Logik: src/sim/skills_einkauf.js, Daten: src/data/einkauf.js). ui.js ruft nur kleine Haken:
//   ekTop      – Leiste oben im Shop: Lager (wo, wie viel passt noch) und offene Vorbestellungen mit Liefertag
//   ekCat/ekUsedView – Reiter „Gebraucht“ (Gebrauchtmarkt, Nr. 25)
//   ekDevRow   – Zeilen auf Geräte-Karten: Vorbestellen (Nr. 24), FPGA-Bausatz (Nr. 22), „Ins Lager“ (Nr. 19)
//   ekTplBox, ekCfgSave, ekLastBuild – Vorlagen und Serie (Nr. 26) im Reiter Rigs, im Konfigurator und bei „Wie zuletzt“
//   ekStockCard – Bestand „Ausgepackt“: FPGA-Bausatz löten (Mini-Spiel „bausatz“) oder löten lassen
// Ohne Fähigkeit: nichts zu sehen – außer sie ist gerade lernbar, dann eine Zeile mit dem Grund und dem Weg in den Baum.
// Geht etwas gerade nicht (kein Platz, Monatsgrenze, Vorlage doppelt), fehlt der Knopf und der Grund steht da – grau wird nur, was am Geld hängt (wie im ganzen Shop).
import { PLACEABLE, PART } from '../data/hardware.js';
import { SKILL } from '../data/skills.js';
import { FACILITY, UPGRADES } from '../data/world.js';
import { SERIE, FKIT, PRE } from '../data/einkauf.js';
import { fmtUSD, fmtHash, fmtWatt } from '../sim/game.js';
import { keyLabel as K } from '../keys.js';
import { T, tn, dateShort } from '../i18n/index.js';
import { playMinigame } from './minigame.js';
import './einkauf.css';

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dateOf = (day) => dateShort(new Date(day * 864e5));
const perDay = (v) => `<b class="${v >= 0 ? 'pos' : 'neg'}">${v >= 0 ? '+' : ''}${fmtUSD(v)}</b>`;
const SVG = {
  box: '<svg class="ek-ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h18v11H3zM5 9V5h14v4M9 13h6"/></svg>',
  cal: '<svg class="ek-ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  used: '<svg class="ek-ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7.5 12 4l5 3.5M12 4v6M4.5 13l3 5.5h9l3-5.5M8 13h8"/></svg>',
};
const skillBtn = (ui, id) => { const b = h(`<button class="btn small ek-sk">${T`Ansehen`}</button>`); b.onclick = (e) => { e.stopPropagation(); ui.resume(); ui.skills(id); }; return b; };
const lockRow = (ui, id, what) => { const r = h(`<div class="sk-lock ek-lock"><span>${what} ${esc(T`Erst „${SKILL[id].name}“ lernen (${K('skills')})`)}</span></div>`); r.append(skillBtn(ui, id)); return r; };
const NO_MONEY = () => T`Nicht genug Geld`;
const learnable = (g, id) => g.has('skills') && g.skillState(id).st === 'open';
const rigName = (type, gpu, n) => { const d = PLACEABLE[type], f = d.id === 'tower' ? T`Mining-PC` : d.name; return n && PART[gpu] ? T`${f} mit ${n}× ${PART[gpu].name}` : f; };

// ---------- Leiste oben: Lager und Vorbestellungen ----------
export function ekTop(ui, list) {
  const g = ui.g, s = g.s, bits = [];
  if (g.knows('lager')) {
    const spots = g.lagerSpots(), cap = g.lagerCap(), used = g.lagerUsed(), where = spots.map((x) => `${esc(x.name)} ${x.cap}`).join(' · ');
    const more = !spots.some((x) => x.fid !== 'keller') && g.liveSites().some((fid) => (UPGRADES[fid] || []).some((u) => u.store && !g.upActive(fid, u))) ? T` · mehr Platz: Ausbau „Hochregal“ (${K('company')})` : '';
    if (!cap) bits.push(T`<b>Lager:</b> noch kein Lagerplatz – Ausbau „Hochregal“ (${K('company')})`);
    else if (used > cap) bits.push(T`<b>Lager:</b> ${used} Stück warten, Platz für ${cap} (${where}) – erst aufstellen, dann wieder bestellen${more}`);
    else bits.push(T`<b>Lager:</b> ${used} von ${cap} belegt, noch ${cap - used} frei – ${where}${more}`);
  }
  const pre = [...(s.ek?.pre || [])].sort((a, b) => a.due - b.due);
  if (pre.length) bits.push(T`<b>Vorbestellt:</b> ${pre.map((p) => `${p.n}× ${esc(PLACEABLE[p.id]?.name || p.id)} – ${dateOf(p.due)}${p.late ? ` ${T`(verschoben)`}` : ''}`).join(' · ')}`);
  if (!bits.length) return null;
  const el = h(`<div class="ekbar">${pre.length && !g.knows('lager') ? SVG.cal : SVG.box}<span>${bits.join('<br/>')}</span></div>`);
  list.append(el); return el;
}

// ---------- Reiter „Gebraucht“ ----------
export function ekUsedOk(g) { return g.knows('gebraucht'); }
export function ekCat(ui, cats) {
  if (!ekUsedOk(ui.g)) return;
  const b = h(`<button class="${ui.cat === 'used' ? 'on' : ''}" data-cat="used"><span class="ic">♻️</span>${T`Gebraucht`}</button>`);
  b.onclick = () => { ui.cat = ui.catPick = 'used'; ui.build(true); }; cats.append(b);
}
const condTxt = (g, x) => {
  const d = PLACEABLE[x.type];
  if (x.cond === 'A') return T`Zustand A – frisch gewartet`;
  if (x.cond === 'B') return T`Zustand B – läuft, Gebrauchsspuren`;
  if (d.kind === 'rig') return g.knows('loeten') ? T`Zustand C – defekt (Kondensator), du lötest das selbst` : T`Zustand C – defekt (Kondensator), ohne „Löten“ teuer zu reparieren`;
  if (d.look !== 'fpga' && d.look !== 'usb') return g.knows('hashboard') ? T`Zustand C – defekt (Hashboard), reparierst du selbst` : T`Zustand C – defekt (Hashboard), ohne „Hashboard-Reparatur“ nur teuer reparieren lassen`;
  return T`Zustand C – defekt, nur reparieren lassen`;
};
export function ekUsedView(ui, list, fac) {
  const g = ui.g, pm = g.parcelMode(), gl = g.glutNow(), offers = g.usedOffers(), haggle = g.knows('feilschen');
  const hint = haggle ? `<br/>${T`Handeln geht einmal. Bei Mängeln klappt’s immer.`}` : '';
  list.append(h(`<div class="ekbar ek-usedbar">${SVG.used}<span>${T`<b>Gebrauchtmarkt:</b> neue Angebote am ${dateOf(g.usedNext())}`}${gl ? ` · ${T`<b>Schwemme</b> – mehr Angebote, kleine Preise`}` : ''}<br/>${T`A: frisch gewartet · B: läuft · C: defekt – lohnt sich nur, wenn du selbst lötest oder Hashboards reparierst. Das Alter zählt beim Verschleiß mit.`}${hint}</span></div>`));
  if (!offers.length) { list.append(h(`<div class="empty">${T`Diese Woche bietet keiner was an.`}</div>`)); return; }
  for (const x of offers) {
    const d = PLACEABLE[x.type]; if (!d) continue;
    const rig = !!x.parts, n = x.parts?.gpus?.length || 0, gpu = x.parts?.gpus?.[0], name = rig ? rigName(x.type, gpu, n) : d.name;
    const net = rig ? g.buildStats({ type: x.type, mobo: x.parts.mobo, cpu: x.parts.cpu, psu: x.parts.psu, gpu, n }, fac, false, g.s.day, g.elecPrice(fac)).net : g.devOffer(d, fac).net;
    const yrs = g.usedRunYears(x), runtime = yrs ? tn(yrs, '1 Jahr gelaufen', '{n} Jahre gelaufen') : T`unter 1 Jahr gelaufen`;
    const dust = x.dust < 0.2 ? T`wenig` : x.dust < 0.4 ? T`mittel` : T`viel`;
    const details = T`Zustand ${x.hp} % · Staub: ${dust} · ${runtime} · von ${x.seller}`;
    const fan = g.canReplaceFan(x) ? ` · <span class="ek-why">${T`Lüfter schleift`}</span>` : '';
    const pct = Math.round((x.price / Math.max(1, x.np)) * 100), full = !x.sold && !g.orderRoomOk(d), why = full ? g.usedWhy(x) : '';
    const spec = rig ? T`${n}× ${PART[gpu]?.name || ''} · ${fmtWatt(g.buildStats({ type: x.type, mobo: x.parts.mobo, cpu: x.parts.cpu, psu: x.parts.psu, gpu, n }, fac, false).watt)}` : `${fmtHash(d.hash, d.algo)} · ${fmtWatt(d.watt)}`;
    const act = x.sold ? `<div class="ek-sold">${T`Verkauft`}</div>` : full ? `<div class="ek-why">${esc(why)}</div>` : `<button class="btn small primary place" ${x.price > g.s.cash ? 'disabled' : ''}>${pm ? ui.buyLabel(x.price) : `${T`Kaufen`} · ${ui.money(x.price)}`}</button>`; // verkauft oder kein Platz: kein Knopf, sondern der Grund
    const card = h(`<div class="item ek-used ${x.sold || x.price > g.s.cash ? 'dis' : ''}" data-price="${x.price}" data-oid="${x.oid}" ${x.sold ? 'data-sold="1"' : ''}><div class="t"><span>${esc(name)}<span class="ek-cond c${x.cond}">${x.cond}</span></span><span class="p">${ui.money(x.price)}</span></div><div class="s">${esc(condTxt(g, x))}<br/>${esc(details)}${fan}<br/>${T`${pct} % vom Neupreis (${ui.money(x.np)})`}<br/><span class="rc-dim">${spec}</span>${x.cond === 'C' ? '' : `<br/>≈ ${perDay(net)}${T`/Tag hier`}`}</div><div class="miss"></div>${act}</div>`);
    if (haggle && !x.sold && !x.haggled) {
      const b = h(`<button class="btn small ek-haggle">${T`Handeln`}</button>`);
      b.onclick = (ev) => {
        ev.stopPropagation();
        const price = x.price, reply = g.usedHaggle(x);
        if (reply) ui.toast(esc(reply), x.price < price ? 'good' : 'info');
        ui.build(true);
      };
      card.lastElementChild.before(b);
    }
    try { const url = ui.w.thumbnail(x.type); if (url) card.prepend(h(`<div class="thumb"><img alt="" src="${url}"/></div>`)); } catch (e) { /* ohne Vorschau */ }
    card.onclick = () => {
      if (x.sold || full) return; // der Grund steht schon auf der Karte
      const w = g.usedWhy(g.usedFind(x.oid)); if (w) { ui.toast(`${esc(w)}.`, 'bad'); return; }
      if (!g.usedBuy(x.oid)) {
        const why = g.usedWhy?.(g.usedFind(x.oid));
        ui.toast(why ? `${esc(why)}.` : T`Kaufen ging nicht.`, 'bad'); return;
      }
      ui.audio?.buy?.();
      if (pm) ui.ordered(T`${name} (gebraucht)`); else ui.toast(T`<b>Gekauft:</b> ${esc(name)} – liegt oben unter „Ausgepackt“, dort aufstellen.`, 'good', 4000);
      ui.build(true);
    };
    list.append(card);
  }
}

// ---------- Zeilen auf Geräte-Karten ----------
export function ekDevRow(ui, card, it, fac, noSlot) {
  const g = ui.g, rows = [];
  const btn = (label, p, fn) => { const b = h(`<button class="btn small ek-b" data-p="${p}" ${p > g.s.cash ? 'disabled' : ''}>${label}</button>`); b.onclick = (e) => { e.stopPropagation(); fn(); }; return b; }; // grau nur ohne Geld (buildAfford)
  // Vorbestellen beim Hersteller (Nr. 24): nur, solange das Gerät knapp ist und schon im Handel
  if (g.preOk(it)) {
    if (g.knows('vorbestellen')) {
      const p = g.prePrice(it), left = g.preLeft();
      const r = h(`<div class="ek-row"><span>${T`<b>Vorbestellen</b> beim Hersteller: ${ui.money(p)} statt ${ui.money(g.itemPrice(it))}, Lieferung in ${PRE.days[0]}–${PRE.days[1]} Tagen`} · ${left > 0 ? T`noch ${left} diesen Monat` : `<span class="ek-why">${esc(g.preWhy(it))}</span>`}</span></div>`);
      if (left > 0) r.append(btn(`${T`Vorbestellen`} · ${ui.money(p)}`, p, () => { const x = g.preOrder(it.id); if (!x) { ui.toast(`${esc(g.preWhy(it) || T`Vorbestellen ging nicht`)}.`, 'bad'); return; } ui.audio?.buy?.(); ui.toast(T`<b>Vorbestellt:</b> ${esc(it.name)} – Liefertag ${dateOf(x.due)}`, 'good', 4000); }));
      rows.push(r);
    } else if (learnable(g, 'vorbestellen')) rows.push(lockRow(ui, 'vorbestellen', T`Ohne Graumarkt-Aufschlag vorbestellen:`));
  }
  // FPGA-Bausatz (Nr. 22): 35 % billiger, einmal löten je Bestellung
  if (g.fkitOk(it) && g.available(it) && !g.skillLock(it)) {
    if (g.knows('fpgakit')) {
      const p = g.fkitPrice(it), ns = FKIT.n.filter((n) => g.orderRoom(it) >= n), why = ns.length ? '' : ` · <span class="ek-why">${esc(g.fkitWhy(it, 1))}</span>`;
      const r = h(`<div class="ek-row"><span>${T`<b>Bausatz</b> −${Math.round(FKIT.off * 100)} %: ${ui.money(p)} je Board – einmal löten je Bestellung`}${why}</span></div>`);
      for (const n of ns) { r.append(btn(`×${n} · ${ui.money(p * n)}`, p * n, () => { const x = g.fkitOrder(it.id, n); if (!x) { ui.toast(`${esc(g.fkitWhy(it, n) || T`Bestellen ging nicht`)}.`, 'bad'); return; } ui.audio?.buy?.(); if (g.parcelMode()) ui.ordered(T`FPGA-Bausatz (${n}× ${it.name})`); else ui.toast(T`<b>Bausatz da:</b> ${n}× ${esc(it.name)} – oben unter „Ausgepackt“ löten.`, 'good', 4000); })); }
      rows.push(r);
    } else if (learnable(g, 'fpgakit')) rows.push(lockRow(ui, 'fpgakit', T`Als Bausatz 35 % billiger:`));
  }
  // „Ins Lager“ (Nr. 19): ohne Paket-Modus und hier kein Platz – kaufen und später aufstellen
  if (!g.parcelMode() && noSlot && g.slotKind(it) && !it.hydro) {
    if (g.knows('lager')) {
      card.dataset.lager = '1'; // die Lager-Zeile erklärt's, die rote „Kein Platz mehr“-Zeile darunter entfällt
      const p = g.itemPrice(it), ok = g.orderRoomOk(it), sold = g.stockLeft(it) < 1;
      const r = h(`<div class="ek-row"><span>${ok && !sold ? T`Hier ist alles voll – ab ins Lager (noch ${g.lagerFree()} frei), aufstellen später.` : `<span class="ek-why">${esc(g.lagerWhy(it) || T`Das Lager ist auch voll.`)}</span>`}</span></div>`);
      if (ok && !sold) r.append(btn(`${T`Ins Lager`} · ${ui.money(p)}`, p, () => { if (!g.lagerBuy(it.id)) { ui.toast(`${esc(g.lagerWhy(it) || T`Geht gerade nicht`)}.`, 'bad'); return; } ui.audio?.buy?.(); ui.toast(T`<b>Ins Lager:</b> ${esc(it.name)} – aufstellen, sobald Platz ist (oben unter „Ausgepackt“).`, 'good', 4000); }));
      rows.push(r);
    } else if (learnable(g, 'lager')) rows.push(lockRow(ui, 'lager', T`Trotzdem kaufen und später aufstellen:`));
  }
  if (!rows.length) return;
  const at = card.querySelector('.place'); for (const r of rows) (at ? at.before(r) : card.append(r));
}

// ---------- Vorlagen und Serie (Nr. 26) ----------
export function ekTplBox(ui, fac) {
  const g = ui.g; if (!g.knows('serie')) return null;
  const L = g.tplList(), pm = g.parcelMode();
  const box = h(`<div class="ekbox"><div class="ek-h">${T`Vorlagen`} <span>${T`${L.length} von ${SERIE.max} · speichern im Konfigurator („Selbst bauen“) oder bei „Wie zuletzt“ · als Bausätze in einem Paket, schrauben musst du selbst`}</span></div><div class="ek-tpls"></div></div>`), row = box.querySelector('.ek-tpls');
  if (!L.length) row.append(h(`<div class="ek-empty">${T`Noch keine Vorlage. Stell im Konfigurator einen Rig zusammen und tipp „Als Vorlage speichern“.`}</div>`));
  L.forEach((c, i) => {
    const st = g.buildStats(c, fac, false, g.s.day, g.elecPrice(fac)), blk = g.buildBlocked(c), name = rigName(c.type, c.gpu, st.n), why1 = g.tplWhy(c, 1);
    const el = h(`<div class="ek-tpl"><div class="ek-tt"><b>${esc(name)}</b><span>${blk ? esc(T`${blk} gibt es nicht mehr`) : T`Bausatz ${ui.money(st.price)} · ≈ ${perDay(st.net)}/Tag`}</span></div><div class="ek-tb"></div></div>`), bb = el.querySelector('.ek-tb');
    for (const n of SERIE.n) {
      const why = g.tplWhy(c, n); if (why && why !== NO_MONEY()) continue; // geht gerade nicht (Platz, Fähigkeit, Teil weg): kein Knopf, der Grund steht unter dem Namen; ohne Geld nur grau, bis es reicht (buildAfford)
      const b = h(`<button class="btn small ${n === 1 ? '' : 'primary'} ek-b" data-p="${st.price * n}" ${st.price * n > g.s.cash ? 'disabled' : ''}>×${n} · ${ui.money(st.price * n)}</button>`);
      b.onclick = (e) => {
        e.stopPropagation(); const r = g.tplOrder(i, n); if (!r) { ui.toast(`${esc(g.tplWhy(c, n) || T`Bestellen ging nicht`)}.`, 'bad'); return; }
        ui.audio?.buy?.();
        if (pm) ui.ordered(T`${n}× ${name} als Bausatz`); else ui.toast(T`<b>${n}× Bausatz</b> liegt bereit – oben unter „Ausgepackt“ aufstellen, die Teile sind im Lager.`, 'good', 4500);
      };
      bb.append(b);
    }
    const x = h(`<button class="btn small ek-del" title="${esc(T`Vorlage löschen`)}">✕</button>`); x.onclick = (e) => { e.stopPropagation(); g.tplDel(i); }; bb.append(x);
    const whyN = why1 && why1 !== NO_MONEY() ? why1 : SERIE.n.map((n) => g.tplWhy(c, n)).find((w) => w && w !== NO_MONEY()); // z. B. „Nur noch 3 Plätze frei“ für ×5
    if (whyN && !blk) el.querySelector('.ek-tt').append(h(`<span class="rc-warn">${esc(whyN)}</span>`));
    row.append(el);
  });
  return box;
}
// „Als Vorlage speichern“ im Konfigurator (cfg wie dort gewählt)
const note = (txt) => h(`<span class="ek-note">${esc(txt)}</span>`);
export function ekCfgSave(ui, goEl, cfg) {
  const g = ui.g; if (!g.knows('serie')) return;
  const why = g.tplWhySave(cfg); if (why) { goEl.append(note(why)); return; } // doppelt oder schon fünf: kein Knopf, nur der Grund
  const b = h(`<button class="btn big ek-save" title="${esc(T`Für die Serie: im Shop unter Rigs → Vorlagen`)}">${T`Als Vorlage speichern`}</button>`);
  b.onclick = () => { const w = g.tplSave(cfg); ui.toast(w ? `${esc(w)}.` : T`Vorlage gespeichert – im Shop unter Rigs → Vorlagen.`, w ? 'bad' : 'good', 3000); b.replaceWith(note(w || T`Als Vorlage gespeichert`)); };
  goEl.append(b);
}
// „Als Vorlage“ bei „Wie zuletzt“
export function ekLastBuild(ui, card, lb) {
  const g = ui.g; if (!g.knows('serie')) return;
  const row = card.querySelector('.rc-row'); if (!row) return;
  if (g.tplWhySave(lb)) return; // schon gespeichert oder schon fünf: kein Knopf (die Vorlagen stehen gleich darunter)
  const b = h(`<button class="btn small ek-save" title="${esc(T`Für die Serie: Vorlagen oben`)}">${T`Als Vorlage`}</button>`);
  b.onclick = (e) => { e.stopPropagation(); const w = g.tplSave(lb); ui.toast(w ? `${esc(w)}.` : T`Vorlage gespeichert.`, w ? 'bad' : 'good', 2500); };
  row.append(b);
}

// ---------- Bestand „Ausgepackt“: FPGA-Bausatz löten ----------
export function ekStockCard(ui, c, gr) {
  const g = ui.g, e = gr.e; if (!e.fkit) return;
  const cost = g.fkitPayCost(e.fkit), sub = c.querySelector('.up-t span'), old = c.querySelector('.btn');
  c.classList.remove('dis'); if (sub) sub.textContent = T`Bausatz – erst löten, dann aufstellen`;
  const self = h(`<button class="btn small primary ek-solder">${T`Löten`}</button>`), pay = h(`<button class="btn small ek-pay" data-p="${cost}" ${cost > g.s.cash ? 'disabled' : ''} title="${esc(T`Ein Bekannter lötet – kostet die Ersparnis`)}">${T`Löten lassen`} · ${ui.money(cost)}</button>`);
  self.onclick = (ev) => { ev.stopPropagation(); ekSolder(ui, e.fkit); };
  pay.onclick = (ev) => { ev.stopPropagation(); if (!g.fkitDone(e.fkit, 'pay')) { ui.toast(T`Nicht genug Geld.`, 'bad'); return; } ui.audio?.install?.(); ui.toast(T`<b>Gelötet</b> (lassen) – die Boards sind fertig zum Aufstellen.`, 'good', 3500); };
  const wrap = h('<div class="ek-up-b"></div>'); wrap.append(self, pay); if (old) old.replaceWith(wrap); else c.append(wrap);
}
// Mini-Spiel: einmal je Bestellung. Der Shop ist solange ausgeblendet (kein Fenster über dem Fenster) und kommt danach wieder; Esc bricht nur das Löten ab.
export async function ekSolder(ui, kid) {
  const g = ui.g; if (ui.mg) return null;
  const grp = g.fkitOpen().find((x) => x.kid === kid); if (!grp) return null;
  const d = PLACEABLE[grp.type]; document.body.classList.add('ek-mg');
  let r = null;
  try { r = await playMinigame(ui, { kind: 'bausatz', easy: g.knows('loeten'), title: T`FPGA-Bausatz löten`, label: tn(grp.n, '{n} Board (Bausatz)', '{n} Boards (Bausatz)'), n: grp.n }); }
  finally { document.body.classList.remove('ek-mg'); }
  if (r.skipped) ui.toast(T`Abgebrochen – der Bausatz liegt noch da.`, 'info', 2200);
  else if (!r.ok) ui.toast(T`Lötstellen nicht sauber – probier’s noch mal.`, 'bad', 3000);
  else if (g.fkitDone(kid, 'self')) { ui.audio?.powerOn?.(); ui.toast(T`<b>Gelötet!</b> ${grp.n}× ${esc(d?.name || '')} – jetzt aufstellen.`, 'good', 3500); }
  if (document.body.classList.contains('show-build')) ui.build(true);
  return r;
}
