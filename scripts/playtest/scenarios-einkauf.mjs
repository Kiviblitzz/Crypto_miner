// Szenarien der Fähigkeiten „Einkauf“ (Runde 6b): Lager und Logistik (Nr. 19), FPGA-Bausatz löten (Nr. 22), Vorbestellen (Nr. 24),
// Gebrauchtmarkt (Nr. 25), Serienbau und Vorlagen (Nr. 26). Je Fähigkeit: Logik in Node (wie die sim-*-Szenarien) und die sichtbare UI im Browser
// (Knopf im Shop da, echter Klick wirkt, erstes Esc schließt das Fenster ohne Pause; beim Bausatz bricht Esc nur das Löten ab).
// Logik: src/sim/skills_einkauf.js · UI: src/ui/einkauf.js · Daten: src/data/einkauf.js
import { toDay } from '../../src/data/history.js';
import { SKILL, TREE } from '../../src/data/skills.js';
import { PLACEABLE } from '../../src/data/hardware.js';
import { UPGRADES } from '../../src/data/world.js';
import { PRE, USED, GLUTS, SERIE, FKIT, HOCHREGAL } from '../../src/data/einkauf.js';
import { Game } from '../../src/sim/game.js';

const IDS = ['lager', 'vorbestellen', 'gebraucht', 'serie', 'fpgakit'];
// Spiel in Node (ohne Browser): Anlernen aus, Ereignis-Schlange leer, alle Funktionen frei (s.feat = null), viel Geld
const unlock = (s, l) => { for (const id of l) if (!s.unlocked.includes(id)) s.unlocked.push(id); };
const learn = (g, l) => { for (const k of l) g.s.sk.known[k] = g.s.day; };
const prep = (d, sites = ['keller'], known = []) => {
  const g = new Game(); g.newGame('normal'); const s = g.s;
  s.flags.miningStarted = true; s.flags.tutor = 0; s.ev.open = null; s.ev.later = []; s.feat = null; s.day = toDay(d); s.cash = 1e6;
  unlock(s, sites); learn(g, known); s.ek.seed = 4242; g.dayUpdate(true); return g; // fester Zufall für den Gebrauchtmarkt
};
// Standort voll machen (direkt in die Objektliste, wie sim-fjord-flaeche)
const fill = (g, fid, type = 'fpga1') => { const s = g.s, def = PLACEABLE[type]; let i = 0; while (g.slotOk(fid, def) && i < 500) { s.fac[fid].objects.push({ uid: s.nextUid++, type, x: 1 + (i % 10) * 0.6, z: 1 + Math.floor(i / 10) * 0.6, rot: 0, coin: 'auto', broken: false, bought: s.day }); i++; } g.dayUpdate(true); return i; };
const near = (a, b, eps = 0.011) => Math.abs(a - b) <= eps;

// Browser: Datum, Standorte, gelernte Fähigkeiten, Fenster zu (wie setup in scenarios-geraete.mjs)
const setup = (t, o) => t.hw(({ day, sites, cur, known, fillCur }) => {
  const { game: g, ui } = window.__hw, s = g.s;
  s.flags.miningStarted = true; s.flags.idea = true; s.flags.tutor = 0; s.feat = undefined; s.loose = {};
  for (const id of sites) if (!s.unlocked.includes(id)) s.unlocked.push(id);
  s.day = day; s.cash = 5e6; s.ev.open = null; s.ev.later = [];
  for (const k of known) s.sk.known[k] = day;
  if (cur && s.current !== cur) ui.switchSite(cur);
  if (fillCur) { const dev = { kind: 'device', size: [0.5, 0.5] }; let i = 0; while (g.slotOk(s.current, dev) && i < 200) { s.fac[s.current].objects.push({ uid: s.nextUid++, type: fillCur, x: 1 + (i % 8) * 0.6, z: 1 + Math.floor(i / 8) * 0.6, rot: 0, coin: 'auto', broken: false, bought: day }); i++; } }
  g.dayUpdate(true); ui.closeModal?.(); ui.resume?.(); ui.tipps?.setOn?.(false);
  return { cur: s.current, pm: g.parcelMode() };
}, o);
// Shop öffnen, Rubrik wählen
const shop = (t, cat) => t.hw((c) => { const { ui } = window.__hw; if (!document.body.classList.contains('show-build')) ui.toggleBuild(); ui.cat = ui.catPick = c; ui.build(true); return document.body.classList.contains('show-build'); }, cat);
const shopState = (t) => t.hw(() => { const { ui } = window.__hw; return { build: document.body.classList.contains('show-build'), where: ui.mk?.where || '', modal: ui.modalKind || '', paused: !!ui.paused, mg: !!ui.mg }; });
// Der zweite keydown kommt mit repeat, bevor Esc losgelassen wird.
const escKey = async (t) => {
  await t.page.keyboard.down('Escape');
  await t.wait(120);
  await t.page.keyboard.down('Escape');
  await t.page.keyboard.up('Escape');
  await t.wait(350);
  await t.advance(100);
};
const esc1 = async (t, what) => {
  await escKey(t); const r = await shopState(t);
  t.check(!r.build && !r.where && !r.modal && !r.paused, `${what}: erstes Esc schließt den Shop, keine Pause (${JSON.stringify(r)})`);
  if (r.paused) { await t.hw(() => window.__hw.ui.resume()); await t.advance(100); }
};
// echter Klick auf ein Element (Playwright), vorher ins Bild scrollen
const click = async (t, sel) => { const el = t.page.locator(sel).first(); if (!(await el.count())) return false; await el.scrollIntoViewIfNeeded().catch(() => {}); await el.click({ timeout: 3000 }); await t.wait(150); await t.advance(50); return true; };

export const SCENARIOS_EINKAUF = [
  {
    name: 'einkauf-baum', title: 'Einkauf: Lager, Vorbestellen, Gebrauchtmarkt, Serie und FPGA-Bausatz sind fertig im Baum (play, kein „Bald“, Texte, „Zeig mir wo“)',
    async run(t) {
      for (const id of IDS) {
        const k = SKILL[id];
        t.check(k && k.play === true && !k.soon, `${id}: play: true, kein soon`);
        t.check(TREE.includes(k), `${id}: steht im Baum`);
        t.check(!!k.desc && !!k.use && !!k.hint && !!k.where && !!k.can, `${id}: desc, use, hint, where, can gesetzt (${k.where})`);
      }
      const g = prep('2016-06-01', ['keller', 'werkstatt'], ['loeten', 'fpga']), st = Object.fromEntries(IDS.map((id) => [id, g.skillState(id).st]));
      t.check(IDS.every((id) => st[id] !== 'wip'), `Zustand nicht „Bald“ (${JSON.stringify(st)})`);
      t.check(SKILL.hashboard.needs?.join() === 'loeten', `Hashboard-Reparatur braucht nur noch Löten (${SKILL.hashboard.needs})`);
      const g0 = prep('2012-12-15', [], []);
      t.check(g0.skillState('lager').st === 'soon' && /Keller/.test(g0.skillState('lager').why), `Lager: erst ab dem Keller (${g0.skillState('lager').why})`);
      t.check(g0.skillState('vorbestellen').st !== 'open' && g0.skillState('gebraucht').st !== 'open', `Dezember 2012: Vorbestellen und Gebrauchtmarkt noch nicht lernbar (${g0.skillState('vorbestellen').why} · ${g0.skillState('gebraucht').why})`);
      const g1 = prep('2013-03-01', ['keller'], []);
      t.check(g1.skillState('vorbestellen').st === 'open', `März 2013 (Glacier knapp): Vorbestellen lernbar (${g1.skillState('vorbestellen').st})`);
      const g2 = prep('2014-06-01', ['keller'], []);
      t.check(g2.skillState('vorbestellen').st === 'soon' && /knapp/.test(g2.skillState('vorbestellen').why), `Juni 2014 (nichts knapp): Vorbestellen wartet (${g2.skillState('vorbestellen').why})`);
    },
  },
  {
    name: 'einkauf-lager', title: 'Lager und Logistik: über die freien Plätze hinaus bestellen (Kellerabteil 4, Hochregal), Anzeige wo und wie viel, nichts verschwindet beim Umzug; Shop „Ins Lager“',
    async run(t) {
      // --- Logik (Node), Paket-Modus: Wohnung + Keller voll ---
      const g = prep('2013-06-01', ['keller'], ['fpga']), s = g.s, D = PLACEABLE.fpga4;
      fill(g, 'kinder'); fill(g, 'keller');
      t.check(g.parcelMode() && g.orderRoom(D) === 0 && g.lagerCap() === 0 && /größeren Standort/.test(g.orderWhy(D)), `Ohne Fähigkeit: Wohnung und Keller voll, nichts bestellbar („${g.orderWhy(D)}“)`);
      learn(g, ['lager']);
      t.check(g.lagerCap() === 4 && g.orderRoom(D) === 4 && g.lagerSpots().map((x) => `${x.fid}:${x.cap}`).join() === 'keller:4', `Mit Fähigkeit: Kellerabteil 4, bestellbar 4 (${JSON.stringify(g.lagerSpots())})`);
      const n = [1, 2, 3, 4, 5].map(() => !!g.orderPlace('fpga4')).filter(Boolean).length;
      t.check(n === 4 && g.lagerUsed() === 4 && g.lagerFree() === 0, `4 bestellt, 5. geht nicht (Lager ${g.lagerUsed()}/${g.lagerCap()})`);
      t.check(/Lager sind voll/.test(g.orderWhy(D)), `Grund: „${g.orderWhy(D)}“`);
      g.deliverDue(s.day + 1); const pk = s.parcels.find((p) => p.items.some((it) => it.type === 'fpga4')), res = pk && g.pickupParcel(pk.id);
      const st = (s.unpacked || []).filter((e) => e.type === 'fpga4');
      t.check(res && st.length === 4, `Paket ausgepackt: ${st.length}× im Bestand „zum Aufstellen“`);
      t.check(!g.placeStock(g.stockKey(st[0]), 'keller', 3, 3, 0) && (s.unpacked || []).filter((e) => e.type === 'fpga4').length === 4, 'Aufstellen geht erst, wenn Platz ist – der Bestand bleibt');
      { const g0 = prep('2013-06-01', [], ['lager']); t.check(g0.lagerCap() === 0, 'Ohne Keller kein Kellerabteil'); }
      // Hochregal (Ausbau, nur mit der Fähigkeit)
      t.check(Object.keys(HOCHREGAL).every((fid) => UPGRADES[fid].filter((u) => u.id === 'hochregal').length === 1 && UPGRADES[fid].find((u) => u.id === 'hochregal').skill === 'lager'), `Hochregal als Ausbau in ${Object.keys(HOCHREGAL).join(', ')} (einmal, mit skill: lager)`);
      { const g0 = prep('2013-06-01', ['keller', 'werkstatt'], []), u = UPGRADES.werkstatt.find((x) => x.id === 'hochregal');
        t.check(/Lager und Logistik/.test(g0.upLock('werkstatt', u)) && !g0.buyUpgrade('werkstatt', 'hochregal'), `Ohne Fähigkeit: Hochregal gesperrt („${g0.upLock('werkstatt', u)}“)`); }
      unlock(s, ['werkstatt']); const room0 = g.orderRoom(D), cash0 = s.cash, ok = g.buyUpgrade('werkstatt', 'hochregal');
      t.check(ok && g.lagerCap() === 4 + HOCHREGAL.werkstatt.store && g.orderRoom(D) === room0 + HOCHREGAL.werkstatt.store && near(cash0 - s.cash, HOCHREGAL.werkstatt.cost), `Hochregal Werkstatt: +${HOCHREGAL.werkstatt.store} Plätze für ${HOCHREGAL.werkstatt.cost} $ (Lager ${g.lagerCap()}: ${g.lagerSpots().map((x) => x.name + ' ' + x.cap).join(' · ')})`);
      // Ohne Paket-Modus (Werkstatt): „Ins Lager“ kaufen, wenn hier alles voll ist
      fill(g, 'werkstatt'); const u0 = s.unpacked.length, e = g.lagerBuy('fpga4');
      t.check(!g.parcelMode() && e && s.unpacked.length === u0 + 1, `Werkstatt voll: „Ins Lager“ kauft trotzdem (${u0} → ${s.unpacked.length} im Bestand)`);
      // Umzug aus der Wohnung: Bestand bleibt, Wohnungsgeräte kommen als Kisten dazu
      const sids = s.unpacked.map((x) => x.sid), inKinder = s.fac.kinder.objects.length, mv = g.moveHome();
      const left = sids.filter((id) => s.unpacked.some((x) => x.sid === id)).length, crates = s.unpacked.filter((x) => x.moved).length;
      t.check(mv !== null && left === sids.length && crates === inKinder, `Umzug: ${left}/${sids.length} im Lager bleiben, ${crates} Kisten aus der Wohnung (${inKinder} Geräte)`);
      t.check(!g.liveSites().includes('kinder') && g.lagerUsed() >= sids.length, `Nach dem Umzug: Lager ${g.lagerUsed()}/${g.lagerCap()} (nichts gelöscht)`);
      // Fjordhalle zählt nach Fläche – das Hochregal dort fasst Stück
      { const g0 = prep('2023-06-01', ['keller', 'werkstatt', 'halle', 'rz', 'fjord'], ['lager']), C = PLACEABLE.container, S = PLACEABLE.s19, r0 = g0.orderRoom(C), r1 = g0.orderRoom(S);
        g0.s.fac.fjord.up = { hochregal: g0.s.day }; g0.dayUpdate(true);
        t.check(g0.orderRoom(C) === r0 + HOCHREGAL.fjord.store && g0.orderRoom(S) === r1 + HOCHREGAL.fjord.store && r0 < r1, `Fjordhalle: Container ${r0} → ${g0.orderRoom(C)}, ASIC ${r1} → ${g0.orderRoom(S)} (Fläche zählt, Hochregal +${HOCHREGAL.fjord.store} Stück)`); }
      // Alter Stand ohne s.ek lädt
      { const raw = JSON.parse(JSON.stringify(s)); delete raw.ek; const g2 = new Game(); t.check(g2.load(JSON.stringify(raw)) && Array.isArray(g2.s.ek?.pre) && g2.s.unpacked.length === s.unpacked.length, 'Alter Stand ohne s.ek: lädt, Bestand vollständig'); }

      // --- Im Spiel: Keller voll, Werkstatt da (kein Paket-Modus) ---
      await t.newGame('normal');
      const r0 = await setup(t, { day: toDay('2013-06-01'), sites: ['keller', 'werkstatt'], cur: 'keller', known: ['fpga'], fillCur: 'fpga1' });
      t.check(r0.cur === 'keller' && !r0.pm, `Im Keller, ohne Paket-Modus (${JSON.stringify(r0)})`);
      await shop(t, 'asic'); await t.advance(100);
      const lk = await t.hw(() => { const c = document.querySelector('#build .item[data-id="fpga4"]'); return { card: !!c, lock: c?.querySelector('.ek-lock')?.innerText || '', btn: !!c?.querySelector('.ek-b') }; });
      t.check(lk.card && /Erst „Lager und Logistik“ lernen/.test(lk.lock) && !lk.btn, `Ohne Fähigkeit: Zeile mit Grund auf der vollen Karte („${lk.lock.replace(/\s+/g, ' ')}“)`);
      await t.hw(() => { const { game: g, ui } = window.__hw; g.s.sk.known.lager = g.s.day; ui.build(true); });
      const b = await t.hw(() => { const c = document.querySelector('#build .item[data-id="fpga4"]'), bt = c?.querySelector('.ek-b'); return { txt: bt?.innerText || '', dis: !!bt?.disabled, bar: document.querySelector('#build .ekbar')?.innerText || '', n: window.__hw.game.s.unpacked.length }; });
      t.check(/Ins Lager/.test(b.txt) && !b.dis, `Knopf „${b.txt}“ auf der vollen Karte`);
      t.check(/Lager:/.test(b.bar) && /Kellerabteil 4/.test(b.bar), `Leiste oben: „${b.bar.replace(/\s+/g, ' ')}“`);
      await t.shot('lager-knopf');
      await click(t, '#build .item[data-id="fpga4"] .ek-b');
      const a = await t.hw(() => { const g = window.__hw.game; return { n: g.s.unpacked.length, fp: g.s.unpacked.filter((e) => e.type === 'fpga4').length, bar: document.querySelector('#build .ekbar')?.innerText || '', up: document.querySelector('#build .unpack')?.innerText || '' }; });
      t.check(a.n === b.n + 1 && a.fp === 1, `Klick: ${a.fp}× im Bestand (${b.n} → ${a.n})`);
      t.check(/Fieldforge/.test(a.up), `Bestand oben im Shop sichtbar („${a.up.replace(/\s+/g, ' ').slice(0, 90)}“)`);
      t.check(/von 4 belegt/.test(a.bar), `Lager-Leiste nach dem Kauf: „${a.bar.replace(/\s+/g, ' ')}“`);
      await t.shot('lager-gekauft');
      await esc1(t, 'Shop');
    },
  },
  {
    name: 'einkauf-vorbestellen', title: 'Vorbestellen: nur knappe Miner, Listenpreis ohne Aufschlag, 45–120 Tage, 10 % Verzug mit Nachricht, 10 je Monat, Liefertag sichtbar; kein Vorbestellen im Dezember 2012',
    async run(t) {
      // --- Logik (Node) ---
      { const g = prep('2012-12-15', ['keller'], ['vorbestellen']); t.check(!g.preDevs().length && !g.preOk(PLACEABLE.gla1) && !g.preOrder('gla1'), 'Dezember 2012: nichts vorbestellbar (Glacier erst ab Februar im Handel)'); }
      const g = prep('2013-03-01', ['keller'], ['vorbestellen']), s = g.s, D = PLACEABLE.gla1;
      t.check(g.preDevs().map((d) => d.id).join() === 'gla1', `März 2013: vorbestellbar ${g.preDevs().map((d) => d.id)}`);
      const lp = g.itemPrice(D), pp = g.prePrice(D);
      t.check(pp === Math.round(lp / D.stock.mult) && pp < lp, `Preis ${pp} $ statt ${lp} $ (ohne Graumarkt-Aufschlag ×${D.stock.mult})`);
      const cash0 = s.cash, a = g.preOrder('gla1', () => 0), a2 = g.preOrder('gla1', () => 0.999);
      t.check(a && a === a2 && a.n === 2 && a.due === s.day + PRE.days[0] && near(cash0 - s.cash, 2 * pp), `Zwei am selben Tag: eine Charge, Liefertag in ${a?.due - s.day} Tagen, bezahlt ${cash0 - s.cash} $`);
      const dues = []; for (let i = 0; i < 8; i++) { s.day++; const x = g.preOrder('gla1'); if (x) dues.push(x.due - x.day); }
      t.check(dues.length === 8 && dues.every((d) => d >= PRE.days[0] && d <= PRE.days[1]), `Liefertage ${dues.join(', ')} (zwischen ${PRE.days[0]} und ${PRE.days[1]})`);
      t.check(g.preLeft() === 0 && !g.preOrder('gla1') && /Diesen Monat schon 10/.test(g.preWhy(D)), `11. im März geht nicht („${g.preWhy(D)}“)`);
      t.check(g.pendingValue() > 0 && g.preValue() > 0, `Bezahlte Vorbestellungen zählen zum Vermögen (${Math.round(g.preValue())} $)`);
      // Verzug: einmal +30 Tage, Nachricht vom Hersteller
      const p0 = s.ek.pre[0], due0 = p0.due, m0 = s.messages.length; g.preDay(due0, () => 0);
      const msg = s.messages[s.messages.length - 1];
      t.check(p0.late === 1 && p0.due === due0 + PRE.lateDays && s.messages.length === m0 + 1 && msg.from === 'Glacier' && /Lieferverzug/.test(msg.text), `Verzug: +${p0.due - due0} Tage, Nachricht von ${msg.from} („${msg.text}“)`);
      // Liefertag im Paket-Modus: über den echten Tageslauf (ekDay vor deliverDue) als Paket vor die Tür
      s.ek.pre = [p0]; p0.due = s.day + 1; s.parcels = [];
      g.advanceDay(); if (s.ev.open) s.ev.open = null;
      const pk = s.parcels.find((p) => p.items.some((it) => it.type === 'gla1'));
      t.check(!s.ek.pre.length && pk && pk.items.filter((it) => it.type === 'gla1').length === p0.n, `Liefertag: Paket „${pk?.label}“ mit ${pk?.items.length}× vor der Tür, Vorbestellung erledigt`);
      const res = pk && g.pickupParcel(pk.id); t.check(res && s.unpacked.filter((e) => e.type === 'gla1').length === p0.n, `Ausgepackt: ${res?.names?.join(', ')}`);
      // Ohne Paket-Modus: gleich in den Bestand, Nachricht
      { const g2 = prep('2013-03-01', ['keller', 'werkstatt'], ['vorbestellen']), x = g2.preOrder('gla1', () => 0); const n0 = g2.s.messages.length; g2.preDay(x.due, () => 0.5);
        const m = g2.s.messages[g2.s.messages.length - 1]; t.check(g2.s.unpacked.some((e) => e.type === 'gla1') && g2.s.messages.length === n0 + 1 && /Vorbestellung ist da/.test(m.text), `Werkstatt: in den Bestand, Nachricht „${m.text}“`); }
      // Ende der Knappheit: Glacier ab 2014 nicht mehr, Swarm S1 bis April 2014
      { const g2 = prep('2014-01-15', ['keller'], ['vorbestellen']); t.check(!g2.preOk(PLACEABLE.gla1) && g2.preOk(PLACEABLE.s1), `Januar 2014: ${g2.preDevs().map((d) => d.id).join()} vorbestellbar`); }
      // Alter Stand: Vorbestellung auf ein unbekanntes Gerät → Geld zurück, nichts verloren
      { const raw = JSON.parse(JSON.stringify(s)); raw.ek.pre = [{ id: 'gibtsnicht', n: 2, price: 500, due: s.day + 3 }]; const c = raw.cash, g2 = new Game(); g2.load(JSON.stringify(raw));
        t.check(!g2.s.ek.pre.length && near(g2.s.cash, c + 1000), `Kaputte Vorbestellung: Geld zurück (${c} → ${g2.s.cash})`); }

      // --- Im Spiel ---
      await t.newGame('normal');
      await setup(t, { day: toDay('2013-03-01'), sites: ['keller'], cur: '', known: [] });
      await shop(t, 'asic'); await t.advance(100);
      const lk = await t.hw(() => { const c = document.querySelector('#build .item[data-id="gla1"]'); return { card: !!c, lock: c?.querySelector('.ek-lock')?.innerText || '' }; });
      t.check(lk.card && /Erst „Vorbestellen beim Hersteller“ lernen/.test(lk.lock), `Ohne Fähigkeit: Zeile mit Grund („${lk.lock.replace(/\s+/g, ' ')}“)`);
      await t.hw(() => { const { game: g, ui } = window.__hw; g.s.sk.known.vorbestellen = g.s.day; ui.build(true); });
      const kb = await t.hw(() => { const c = document.querySelector('#build .item[data-id="gla1"]'); return { row: c?.querySelector('.ek-row')?.innerText || '', btn: c?.querySelector('.ek-b')?.innerText || '' }; });
      t.check(/Vorbestellen/.test(kb.btn) && /45–120 Tagen/.test(kb.row), `Zeile auf der Karte: „${kb.row.replace(/\s+/g, ' ')}“ · Knopf „${kb.btn}“`);
      await click(t, '#build .item[data-id="gla1"] .ek-b');
      const af = await t.hw(() => { const g = window.__hw.game; return { pre: g.s.ek.pre.map((p) => `${p.n}×${p.id}@${p.due - p.day}`), bar: document.querySelector('#build .ekbar')?.innerText || '' }; });
      t.check(af.pre.length === 1 && /Vorbestellt:/.test(af.bar) && /Glacier/.test(af.bar), `Klick: ${af.pre.join()} · Leiste „${af.bar.replace(/\s+/g, ' ')}“`);
      await t.shot('vorbestellt');
      await esc1(t, 'Shop');
    },
  },
  {
    name: 'einkauf-gebraucht', title: 'Gebrauchtmarkt: Reiter „Gebraucht“, wöchentlich neue Angebote (Miner und Karten-Rigs, 1–3 Jahre, 50–80 %, A/B/C, nie unter dem Wiederverkaufswert), Schwemmen 2015, 2018/19 und nach dem Merge; Alter zählt, C nur mit Löten',
    async run(t) {
      // --- Logik (Node) ---
      { const g = prep('2014-01-10', ['keller', 'werkstatt'], []); t.check(g.skillState('gebraucht').st !== 'open', `Januar 2014: noch nicht lernbar (${g.skillState('gebraucht').why})`); }
      const g = prep('2016-06-01', ['keller', 'werkstatt'], ['gebraucht']), s = g.s;
      t.check(!g.glutNow(), 'Juni 2016: keine Schwemme');
      const L = g.usedOffers();
      t.check(L.length >= USED.n[0] && L.length <= USED.n[1], `${L.length} Angebote diese Woche`);
      const bad = L.filter((x) => !(x.age >= USED.age[0] && x.age <= USED.age[1]) || !['A', 'B', 'C'].includes(x.cond) || !(x.price === g.usedFloor(x) || (x.price / x.np >= USED.cond[x.cond].p[0] - 0.01 && x.price / x.np <= USED.cond[x.cond].p[1] + 0.01)));
      t.check(!bad.length, `Alter 1–3 Jahre, Zustand A/B/C, Preis passt zum Zustand (${L.map((x) => `${x.type}${x.parts ? '+' + x.parts.gpus.length + '×' + x.parts.gpus[0] : ''} ${x.cond} ${Math.round((100 * x.price) / x.np)} %`).join(' | ')})`);
      t.check(JSON.stringify(g.usedOffers()) === JSON.stringify(L), 'Innerhalb der Woche dieselben Angebote');
      { const g2 = new Game(); g2.load(JSON.stringify(s)); t.check(JSON.stringify(g2.usedOffers()) === JSON.stringify(L), 'Nach dem Laden dieselben Angebote (nicht neu gewürfelt)'); }
      // über viele Wochen: Miner und Karten-Rigs, alle Zustände, Preise 50–80 % und immer über dem, was der Händler zahlt (kein Geld aus dem Nichts)
      const all = []; for (let w = 0; w < 26; w++) all.push(...g.usedGen(g.usedWeek() + w));
      const share = all.map((x) => x.price / x.np), conds = new Set(all.map((x) => x.cond));
      t.check(all.some((x) => x.k === 'rig') && all.some((x) => x.k === 'dev') && conds.size === 3, `26 Wochen: ${all.filter((x) => x.k === 'dev').length} Miner, ${all.filter((x) => x.k === 'rig').length} Karten-Rigs, Zustände ${[...conds].join('')}`);
      t.check(Math.min(...share) >= 0.5 && Math.max(...share) <= 0.81, `Preise ${Math.round(Math.min(...share) * 100)}–${Math.round(Math.max(...share) * 100)} % vom Neupreis`);
      const resale = (x) => g.objectValue(x.k === 'rig' ? { type: x.type, parts: x.parts } : { type: x.type }), arb = all.filter((x) => !(x.price > resale(x)));
      t.check(!arb.length, `Kein Angebot unter dem Wiederverkaufswert (${arb.slice(0, 3).map((x) => `${x.type} ${x.price} $ / ${resale(x)} $`).join(', ') || 'alle darüber'})`);
      t.check(!all.some((x) => x.cond === 'C' && x.k === 'dev' && ['fpga', 'usb'].includes(PLACEABLE[x.type].look)), 'FPGA-Boards nie im Zustand C (die repariert nur der Händler)');
      t.check(g.usedNext() - s.day >= 1 && g.usedNext() - s.day <= 7, `Neue Angebote in ${g.usedNext() - s.day} Tagen`);
      // Schwemmen: mehr und billiger; Merge: vor allem Grafikkarten
      for (const [d, id] of [['2015-06-01', 'w2015'], ['2018-10-01', 'w2018'], ['2022-10-01', 'merge']]) {
        const h = prep(d, ['keller', 'werkstatt', 'halle'], ['gebraucht']), G = GLUTS.find((x) => x.id === id), list = []; for (let w = 0; w < 8; w++) list.push(h.usedGen(h.usedWeek() + w));
        const flat = list.flat(), mx = Math.max(...flat.map((x) => x.price / x.np)), rigs = flat.filter((x) => x.k === 'rig').length / flat.length;
        const arb2 = flat.filter((x) => !(x.price > h.objectValue(x.k === 'rig' ? { type: x.type, parts: x.parts } : { type: x.type })));
        t.check(h.glutNow()?.id === id && list.every((x) => x.length >= G.n[0] && x.length <= G.n[1]) && mx <= Math.max(0.8 * G.mul, 0.53) + 0.01 && !arb2.length, `${d}: Schwemme „${id}“, ${list.map((x) => x.length).join('/')} Angebote je Woche, höchstens ${Math.round(mx * 100)} %, keins unter dem Wiederverkaufswert (${arb2.length})`);
        if (G.gpu) t.check(rigs >= 0.6, `Nach dem Merge vor allem Grafikkarten (${Math.round(rigs * 100)} % Rigs)`);
        const m0 = h.s.messages.length; h.ekDay(h.s.day); h.ekDay(h.s.day + 1); const m = h.s.messages.slice(m0);
        t.check(m.length === 1 && m[0].from === 'Jonas', `${id}: eine Nachricht von ${m[0]?.from} („${m[0]?.text}“)`);
      }
      // Kaufen (ohne Paket-Modus): Bestand, Alter, Zustand C kaputt und ohne Fähigkeit teuer
      const dv = [...L].sort((x, y) => (y.k === 'dev') - (x.k === 'dev') || y.np - x.np)[0]; dv.cond = 'C'; // der teuerste Miner der Woche
      const cash0 = s.cash, u0 = s.unpacked.length, it = g.usedBuy(dv.oid);
      t.check(it && s.unpacked.length === u0 + 1 && near(cash0 - s.cash, dv.price) && !g.usedBuy(dv.oid) && /verkauft/i.test(g.usedWhy(dv)), `Gekauft: ${dv.type} für ${dv.price} $, kein zweites Mal („${g.usedWhy(dv)}“)`);
      const e = s.unpacked[s.unpacked.length - 1];
      t.check(/gebraucht, Zustand C/.test(g.stockName(e)), `Im Bestand: „${g.stockName(e)}“`);
      const o = g.placeStock(e.sid, 'werkstatt', 4, 4, 0);
      t.check(o && o.bought === s.day - dv.age && o.broken && o.wreck === 1 && s.ek.wreck.includes(o.uid), `Aufgestellt: ${s.day - o.bought} Tage alt (zählt beim Verschleiß), Zustand C kaputt`);
      const c3 = g.repairCost(o); o.wreck = 0; const c1 = g.repairCost(o); o.wreck = 1;
      t.check(near(c3 / c1, USED.wreck, 0.2), `C ohne Fähigkeit: „Reparieren lassen“ ${c3} $ statt ${c1} $ (${o.type}, neu ${dv.np} $)`);
      { const k = g.repairKind(o); if (k === 'chip') { learn(g, ['loeten', 'hashboard']); t.check(g.repairCost(o) === c1 && g.repairSelfCost(o) < c1, `Mit Hashboard-Reparatur: normaler Preis ${g.repairCost(o)} $, selbst ${g.repairSelfCost(o)} $`); delete s.sk.known.hashboard; delete s.sk.known.loeten; } else t.note(`${o.type}: kein Hashboard-Miner (${k || 'nur reparieren lassen'})`); }
      t.check(g.repair(o.uid) && !o.broken, 'Repariert'); g.ekDay(s.day);
      t.check(!o.wreck && !s.ek.wreck.includes(o.uid), 'Nach der Reparatur ein normales Gerät');
      // Karten-Rig C: Kondensator, nur mit Löten günstig
      { const h = prep('2018-10-01', ['keller', 'werkstatt', 'halle'], ['gebraucht']), rl = h.usedOffers(), x = rl.find((y) => y.k === 'rig') || h.usedGen(h.usedWeek() + 1).find((y) => y.k === 'rig');
        if (x) { if (!rl.includes(x)) h.s.ek.used = { wk: h.usedWeek(), list: [x] }; x.cond = 'C'; h.usedBuy(x.oid); const ee = h.s.unpacked[h.s.unpacked.length - 1], fid = ['halle', 'werkstatt', 'keller'].find((f) => h.placeableAllowed(PLACEABLE[ee.type], f) && h.slotOk(f, PLACEABLE[ee.type])), ro = h.placeStock(ee.sid, fid, 5, 5, 0);
          const noSk = h.repairCost(ro), selfNo = h.repairSelfCost(ro); learn(h, ['loeten']); const sk = h.repairCost(ro), selfSk = h.repairSelfCost(ro);
          t.check(ro && ro.defect === 'loet' && ro.parts.gpus.length > 0 && noSk > sk * 2 && selfSk < selfNo, `Rig C (${ro?.parts.gpus.length}× ${ro?.parts.gpus[0]}): ohne Löten ${noSk} $ / selbst ${selfNo} $, mit Löten ${sk} $ / selbst ${selfSk} $`);
          const tot = (x.price + selfSk) / x.np; t.check(tot < USED.cond.B.p[0] + 0.01, `C + selbst gelötet: ${Math.round(tot * 100)} % vom Neupreis (B ab ${USED.cond.B.p[0] * 100} %)`); }
        else t.warn(false, 'Kein Karten-Rig im Angebot gefunden'); }
      // Zustand A: frisch gewartet
      { const h = prep('2016-06-01', ['keller', 'werkstatt'], ['gebraucht']), x = h.usedOffers()[0]; x.cond = 'A'; h.usedBuy(x.oid); const ee = h.s.unpacked[h.s.unpacked.length - 1], ao = h.placeStock(ee.sid, 'werkstatt', 3, 3, 0);
        t.check(ao && ao.serv === h.s.day && !ao.broken && ao.used === 'A', 'Zustand A: läuft und ist frisch gewartet'); }
      // Paket-Modus: als Paket, Aufheben bringt es in den Bestand (mit Alter)
      { const h = prep('2014-06-01', ['keller'], ['gebraucht']), x = h.usedOffers()[0]; h.usedBuy(x.oid);
        const ord = h.s.orders.flatMap((q) => q.items).find((q) => q.used); h.deliverDue(h.s.day + 1); const pk = h.s.parcels[h.s.parcels.length - 1]; h.pickupParcel(pk.id);
        const ee = h.s.unpacked.find((q) => q.used);
        t.check(h.parcelMode() && ord && ee && ee.used.born === h.s.day - x.age, `Paket-Modus: „${pk.label}“ – ausgepackt mit Alter (${h.s.day - ee.used.born} Tage)`); }
      { const h = prep('2016-06-01', ['keller', 'werkstatt'], []); t.check(/Gebrauchtmarkt/.test(h.usedWhy(h.usedGen(h.usedWeek())[0])), 'Ohne Fähigkeit: kaufen geht nicht'); }

      // --- Im Spiel ---
      await t.newGame('normal');
      await setup(t, { day: toDay('2016-06-01'), sites: ['keller', 'werkstatt'], cur: 'werkstatt', known: [] });
      await shop(t, 'asic'); await t.advance(100);
      t.check(!(await t.hw(() => !!document.querySelector('#build [data-cat="used"]'))), 'Ohne Fähigkeit: kein Reiter „Gebraucht“');
      await t.hw(() => { const { game: g, ui } = window.__hw; g.s.sk.known.gebraucht = g.s.day; ui.build(true); });
      t.check(await click(t, '#build .cats button[data-cat="used"]'), 'Reiter „Gebraucht“ da und angeklickt');
      const v = await t.hw(() => {
        const cards = [...document.querySelectorAll('#build .item.ek-used')];
        return {
          cards: cards.length, bar: document.querySelector('#build .ek-usedbar')?.innerText || '',
          grades: cards.map(c => c.querySelector('.ek-grade')?.innerText || ''),
          facts: cards.every(c => c.querySelector('.ek-facts').children.length === 3 && !c.querySelector('.ek-facts').innerText.includes('·')),
          sellers: cards.every(c => c.querySelector('.ek-seller > span')?.innerText.startsWith('von ')),
          first: document.querySelector('#build .item.ek-used:not(.dis) .place')?.innerText || '',
        };
      });
      t.check(v.cards >= 4 && /Gebrauchtmarkt/.test(v.bar) && v.grades.every(grade => /^[ABC]\s+\S/.test(grade)),
        `${v.cards} Angebote mit Zustandsbuchstabe und Text (${v.grades.join(' · ')})`);
      t.check(v.facts && v.sellers, 'Drei gruppierte Kennwerte und Verkäufer ohne überzählige Trennpunkte');
      await t.shot('gebraucht');
      const n0 = await t.hw(() => window.__hw.game.s.unpacked.length);
      await click(t, '#build .item.ek-used:not(.dis) .place');
      const a = await t.hw(() => { const c = document.querySelector('#build .item.ek-used[data-sold]'); return { n: window.__hw.game.s.unpacked.length, used: window.__hw.game.s.unpacked.filter((e) => e.used).length, sold: document.querySelectorAll('#build .item.ek-used[data-sold]').length, lbl: c?.querySelector('.ek-sold')?.innerText || '', btn: !!c?.querySelector('button') }; });
      t.check(a.n === n0 + 1 && a.used === 1 && a.sold === 1 && a.lbl === 'Verkauft' && !a.btn, `Klick „${v.first}“: im Bestand (${n0} → ${a.n}), Karte „${a.lbl}“ ohne Knopf`);
      await esc1(t, 'Shop (Gebraucht)');
    },
  },
  {
    name: 'einkauf-konfigurator', title: 'Teilewahl, GPU-Menge, Esc und leerer Grafikkartenhandel',
    async run(t) {
      await t.newGame('normal');
      await setup(t, { day: toDay('2017-07-01'), sites: ['keller'], cur: 'keller', known: ['riser'] });
      await t.hw(() => { window.__hw.game.s.flags.gpuMore = true; });
      await shop(t, 'rigs');
      const layout = await t.page.locator('#build .items').evaluate(list => {
        const cards = [...list.querySelectorAll('.shop-grid .item')];
        const actions = [...list.querySelectorAll('.shop-actions > .shop-action:enabled')];
        return {
          scroll: getComputedStyle(list).overflowY === 'auto',
          horizontal: list.scrollWidth > list.clientWidth,
          height: list.closest('#build').offsetHeight,
          rows: Math.max(...cards.map(card => card.querySelectorAll('.shop-stat').length)),
          gap: Math.min(...actions.map(button => button.getBoundingClientRect().top - button.parentElement.getBoundingClientRect().top)),
          primary: list.querySelectorAll('.btn.primary').length,
        };
      });
      t.check(layout.scroll && !layout.horizontal && layout.rows <= 3 && layout.gap >= 12 && layout.primary === 0,
        `Shop scrollt innen, drei Kennzeilen, 12 px Abstand und neutrale Katalogknöpfe (${JSON.stringify(layout)})`);
      await click(t, '#build .cats button[data-cat="asic"]');
      const miner = await t.hw(() => {
        const build = document.getElementById('build'), list = build.querySelector('.items'), active = build.querySelector('.cats button.on');
        return { width: innerWidth, height: build.offsetHeight, columns: getComputedStyle(list.querySelector('.shop-grid')).gridTemplateColumns.split(' ').length,
          horizontal: list.scrollWidth > list.clientWidth, line: getComputedStyle(active.querySelector('.row-line')).display,
          radius: getComputedStyle(active).borderRadius };
      });
      t.check(layout.height === miner.height && !miner.horizontal && miner.line === 'block' && miner.radius === '0px'
        && (miner.width !== 1366 || miner.columns === 3), `Fensterhöhe stabil, aktive Kategorie mit Balken, bei 1366 px drei Spalten (${JSON.stringify(miner)})`);
      await click(t, '#build .cats button[data-cat="rigs"]');
      await click(t, '#build .rigc[data-id="tower"] .rc-cfg');
      const config = t.page.locator('#modal .cfgr');
      const gpu = config.locator('[data-cf-part="gpu"]');
      const choice = gpu.locator('.cf-choice');
      const before = await choice.getAttribute('data-value');
      const geometry = () => config.evaluate(root => {
        const { top, bottom } = root.getBoundingClientRect();
        const foot = root.querySelector('.modal-actions').getBoundingClientRect();
        const scroll = root.querySelector('.cf-scroll').getBoundingClientRect();
        return { top, bottom, foot: foot.top, visible: foot.top >= scroll.bottom - 1 && foot.bottom <= innerHeight };
      });
      await t.wait(250);
      const closed = await geometry();
      const caseChoice = config.locator('[data-cf-part="type"] .cf-choice');
      await caseChoice.click();
      const pictures = await config.locator('[data-cf-part="type"] .cf-option .cf-part-thumb').evaluateAll(thumbs =>
        thumbs.map(thumb => thumb.querySelector('img')?.getAttribute('src') || thumb.innerHTML));
      t.check(pictures.length >= 2 && new Set(pictures).size === pictures.length, 'Jedes Gehäuse hat eine eigene Vorschau');
      await escKey(t);
      await choice.click();
      const opened = await geometry();
      t.check(closed.visible && opened.visible && closed.top === opened.top && closed.bottom === opened.bottom && closed.foot === opened.foot,
        'Teileliste überlagert den Inhalt, Fenster und sichtbare Aktionszeile behalten ihre Position');
      const next = gpu.locator('.cf-option:not(.on)').first();
      const id = await next.getAttribute('data-value');
      await next.click();
      t.check(id !== before && await choice.getAttribute('data-value') === id && await choice.getAttribute('aria-expanded') === 'false',
        `Anderes GPU-Modell ausgewählt (${before} → ${id})`);
      const board = config.locator('[data-cf-part="mobo"]');
      await board.locator('.cf-choice').click();
      await board.locator('.cf-option[data-value="p67"]').click();
      const count = config.locator('.cf-count'), output = count.locator('output');
      const start = Number(await output.innerText()), max = Number(await count.getAttribute('data-max'));
      const step = start < max ? '.cf-more' : '.cf-less';
      await count.locator(step).click();
      t.check(max > 1 && Number(await output.innerText()) === start + (step === '.cf-more' ? 1 : -1), 'Mengenknopf passt die Anzahl an');
      t.check(await config.locator('.btn.primary').count() === 1 && await config.locator('select').count() === 0,
        'Konfigurator mit einem Hauptknopf und eigener Auswahl');
      t.check(await config.locator('.cf-sum .k').filter({ hasText: 'Abwärme' }).count() === 0 && await config.locator('.cf-help #cf-heat').count() === 1,
        'Abwärme steht im Tooltip beim Verbrauch');
      await choice.click();
      await escKey(t);
      t.check(await config.isVisible() && await choice.getAttribute('aria-expanded') === 'false'
        && await choice.evaluate(button => button === document.activeElement), 'Erstes Esc schließt nur die Teileliste und fokussiert den Knopf');
      await escKey(t);
      const back = await shopState(t);
      t.check(back.build && !back.modal && !back.paused && await t.page.locator('#build .cats button.on').getAttribute('data-cat') === 'rigs',
        'Zweites Esc führt zur selben Shoprubrik zurück');
      await esc1(t, 'Shop nach dem Konfigurator');

      await setup(t, { day: toDay('2033-06-01'), sites: ['keller'], cur: 'keller', known: [] });
      await shop(t, 'rigs');
      await click(t, '#build .rigc[data-id="tower"] .rc-cfg');
      t.check(await gpu.locator('.cf-none').innerText() === 'Keine Grafikkarte im Handel' && await count.count() === 0,
        'Ohne Karten im Handel stehen Hinweis und keine Anzahl im Konfigurator');
      await t.shot('ohne-grafikkarte');
      await escKey(t);
      await esc1(t, 'Shop ohne Grafikkarten');
    },
  },
  {
    name: 'einkauf-serie', title: 'Serienbau: bis zu 5 Vorlagen (Konfigurator, „Wie zuletzt“), ×1/×5/×10 als Bausätze in einem Paket, montieren bleibt Handarbeit',
    async run(t) {
      // --- Logik (Node), Paket-Modus ---
      const g = prep('2014-06-01', ['keller'], ['serie']), s = g.s;
      const cfg = g.readyRig('frame6', s.current, 1e6, false) || g.readyRig('tower', s.current, 1e6, false);
      t.check(cfg && PLACEABLE[cfg.type].kind === 'rig', `Build: ${JSON.stringify(cfg)}`);
      t.check(g.tplSave(cfg) === '' && g.tplList().length === 1 && /gibt es schon/.test(g.tplSave(cfg)), `Gespeichert, doppelt nicht („${g.tplWhySave(cfg)}“)`);
      for (let n = 0; n < 9; n++) g.tplSave({ ...cfg, n }); // gleiche Teile, andere Kartenzahl: eigene Vorlagen
      const six = { ...cfg, type: cfg.type === 'tower' ? 'frame6' : 'tower', n: 0 };
      t.check(g.tplList().length === SERIE.max && /Schon 5 Vorlagen/.test(g.tplWhySave(six)) && g.tplSave(six) !== '', `Höchstens ${SERIE.max} (${g.tplList().map((c) => c.n).join('/')} Karten · „${g.tplWhySave(six)}“)`);
      t.check(g.tplDel(4) && g.tplList().length === 4, 'Löschen geht');
      s.ek.tpl = [g.tplNorm(cfg)];
      const st = g.buildStats(cfg, s.current, false), room = g.orderRoom(PLACEABLE[cfg.type]), cash0 = s.cash, r = g.tplOrder(0, 5);
      const ord = s.orders.filter((o) => o.day === s.day), places = ord.flatMap((o) => o.items).filter((it) => it.k === 'place'), parts = ord.flatMap((o) => o.items).filter((it) => it.k === 'part');
      t.check(r && ord.length === 1 && places.length === 5 && places.every((it) => it.kit && !it.ready && !it.parts.gpus.length) && near(cash0 - s.cash, st.price * 5), `×5: ein Paket, 5 Gehäuse mit Einbauplan (nicht montiert), ${parts.map((p) => p.n + '×' + p.id).join(', ')} · ${cash0 - s.cash} $`);
      const gp = parts.find((p) => p.id === cfg.gpu); t.check(!cfg.gpu || (gp && gp.n === 5 * st.n), `Karten: ${gp?.n} = 5 × ${st.n}`);
      t.check(room - 5 < 10 ? !!g.tplWhy(s.ek.tpl[0], 10) : true, `×10 bei ${room - 5} freien Plätzen: „${g.tplWhy(s.ek.tpl[0], 10)}“`);
      g.deliverDue(s.day + 1); const pk = s.parcels[s.parcels.length - 1], res = g.pickupParcel(pk.id);
      t.check(res && s.unpacked.filter((e) => e.kit).length === 5 && (!cfg.gpu || s.bag[cfg.gpu] >= 5 * st.n), `Ausgepackt: 5 Bausätze im Bestand, Teile im Lager (${res?.names?.join(', ')})`);
      // „Wie zuletzt“ als Vorlage
      { s.ek.tpl = []; s.lastBuild = { ...cfg, ready: false }; t.check(g.tplSave(s.lastBuild) === '' && g.tplList().length === 1, '„Wie zuletzt“ als Vorlage gespeichert'); }
      { const h = prep('2014-06-01', ['keller'], []); t.check(/Serienbau/.test(h.tplWhySave(cfg)) && h.tplSave(cfg) !== '', 'Ohne Fähigkeit: kein Speichern'); }

      // --- Im Spiel (Paket-Modus) ---
      await t.newGame('normal');
      await setup(t, { day: toDay('2014-06-01'), sites: ['keller'], cur: '', known: ['serie'] });
      await shop(t, 'rigs'); await t.advance(100);
      const b = await t.hw(() => ({ box: document.querySelector('#build .ekbox')?.innerText || '' }));
      t.check(/Vorlagen/.test(b.box) && /0 von 5/.test(b.box), `Kasten „Vorlagen“ im Reiter Rigs („${b.box.replace(/\s+/g, ' ').slice(0, 90)}…“)`);
      const ty = await t.hw(() => { const { game: g, ui } = window.__hw, c = g.readyRig('frame6', g.s.current, g.s.cash, false) || g.readyRig('tower', g.s.current, g.s.cash, false); ui.configurator(c.type, c, true); return c.type; });
      await t.advance(100);
      const cf = await t.hw(() => ({ modal: window.__hw.ui.modalKind, btn: document.querySelector('#modal .ek-save')?.innerText || '' }));
      t.check(cf.modal === 'config' && /Als Vorlage speichern/.test(cf.btn), `Konfigurator (${ty}): Knopf „${cf.btn}“`);
      await t.shot('konfigurator');
      await click(t, '#modal .ek-save');
      const sv = await t.hw(() => ({ n: window.__hw.game.s.ek.tpl.length, btn: !!document.querySelector('#modal .ek-save'), note: document.querySelector('#modal .ek-note')?.innerText || '' }));
      t.check(sv.n === 1 && !sv.btn && /gespeichert/.test(sv.note), `Klick: Vorlage gespeichert (${sv.n}), statt Knopf „${sv.note}“`);
      await escKey(t); const back = await shopState(t);
      t.check(!back.modal && back.build && !back.paused, `Esc im Konfigurator: zurück in den Shop, keine Pause (${JSON.stringify(back)})`);
      await t.hw(() => { const { ui } = window.__hw; ui.cat = ui.catPick = 'rigs'; ui.build(true); });
      const tplRow = () => t.hw(() => ({ tpl: document.querySelectorAll('#build .ek-tpl').length, btns: [...document.querySelectorAll('#build .ek-tpl .ek-b')].map((x) => x.innerText.split(' ·')[0]).join(' '), grey: document.querySelectorAll('#build .ek-tpl .ek-b:disabled').length, warn: document.querySelector('#build .ek-tpl .rc-warn')?.innerText || '' }));
      let row = await tplRow();
      if (ty !== 'tower') { // Alu-Rahmen braucht „Riser und Open-Frame“: keine Knöpfe, der Grund steht dran
        t.check(row.tpl === 1 && !row.btns && /Riser und Open-Frame/.test(row.warn), `Ohne Riser-Fähigkeit: kein Bestell-Knopf, Grund „${row.warn}“`);
        await t.hw(() => { const { game: g, ui } = window.__hw; g.s.sk.known.riser = g.s.day; ui.build(true); }); row = await tplRow(); }
      t.check(row.tpl === 1 && row.btns === '×1 ×5 ×10' && !row.grey, `Vorlage im Shop mit ${row.btns} (grau: ${row.grey})`);
      await click(t, '#build .ek-tpl .ek-b:nth-of-type(2)');
      const o = await t.hw(() => { const s = window.__hw.game.s; return s.orders.flatMap((x) => x.items).filter((it) => it.k === 'place' && it.kit).length; });
      t.check(o === 5, `Klick ×5: ${o} Bausätze bestellt (ein Paket morgen früh)`);
      await t.shot('serie');
      await esc1(t, 'Shop (Rigs)');
    },
  },
  {
    name: 'einkauf-fpgakit', title: 'FPGA-Bausatz: −35 %, ein Paket „FPGA-Bausatz“, erst nach dem Löten ein Gerät; einmal löten je Bestellung (Mini-Spiel, Esc bricht nur das ab), löten lassen kostet die Ersparnis',
    async run(t) {
      // --- Logik (Node), Paket-Modus ---
      const g = prep('2012-06-01', ['keller'], ['fpga', 'loeten', 'fpgakit']), s = g.s, D = PLACEABLE.fpga4;
      const lp = g.itemPrice(D), kp = g.fkitPrice(D);
      t.check(kp === Math.round(lp * (1 - FKIT.off)) && g.fkitOk(D) && !g.fkitOk(PLACEABLE.gla1), `Bausatz ${kp} $ statt ${lp} $ (nur Fieldforge-Boards)`);
      const cash0 = s.cash, r = g.fkitOrder('fpga4', 4);
      t.check(r && near(cash0 - s.cash, 4 * kp) && s.orders.length === 1 && s.orders[0].items.every((it) => it.fkit === r.kid), `×4 bestellt: ${cash0 - s.cash} $, ein Paket`);
      const [pk] = g.deliverDue(s.day + 1);
      t.check(pk?.label === 'FPGA-Bausatz', `Paket-Aufschrift: „${pk?.label}“`);
      g.pickupParcel(pk.id); const grp = g.stockGroups().filter((x) => x.e.fkit);
      t.check(grp.length === 1 && grp[0].n === 4 && /Bausatz \(erst löten\)/.test(g.stockName(grp[0].e)), `Im Bestand: ${grp[0]?.n}× „${grp[0] && g.stockName(grp[0].e)}“`);
      t.check(!g.placeStock(grp[0].key, 'keller', 2, 2, 0) && s.unpacked.filter((e) => e.fkit).length === 4, 'Ungelötet lässt es sich nicht aufstellen');
      const r2 = g.fkitOrder('fpga4', 1); g.deliverDue(s.day + 1); g.pickupParcel(s.parcels[s.parcels.length - 1].id);
      t.check(g.fkitOpen().length === 2 && r2.kid !== r.kid, `Zweite Bestellung: eigener Bausatz (${g.fkitOpen().map((x) => `${x.kid}:${x.n}`).join(', ')})`);
      const pay = g.fkitPayCost(r.kid), c1 = s.cash; g.fkitDone(r.kid, 'pay');
      t.check(near(pay, 4 * (lp - kp), 1) && near(c1 - s.cash, pay) && !s.unpacked.some((e) => e.fkit === r.kid), `Löten lassen: kostet die Ersparnis (${pay} $ = 4 × ${lp - kp} $) – zusammen der volle Preis`);
      const k0 = g.stockGroups().find((x) => x.e.type === 'fpga4' && !x.e.fkit), o = k0 && g.placeStock(k0.key, 'keller', 2, 2, 0);
      t.check(o && o.type === 'fpga4', 'Gelötet: wird ein normales Gerät');
      const c2 = s.cash; s.sk.day = { d: -1, n: 0 }; const ep0 = s.sk.ep; g.fkitDone(r2.kid, 'self');
      t.check(s.cash === c2 && !g.fkitOpen().length && s.sk.ep > ep0, `Selbst gelötet: kostet nichts, bringt Erfahrung (EP ${ep0} → ${s.sk.ep})`);
      { const h = prep('2012-06-01', ['keller'], ['fpga']); t.check(/FPGA-Bausatz löten/.test(h.fkitWhy(D)) && !h.fkitOrder('fpga4', 1), `Ohne Fähigkeit: „${h.fkitWhy(D)}“`); }

      // --- Im Spiel (Paket-Modus, Wohnung) ---
      await t.newGame('normal');
      await setup(t, { day: toDay('2012-06-01'), sites: ['keller'], cur: '', known: ['fpga', 'loeten', 'fpgakit'] });
      await shop(t, 'asic'); await t.advance(100);
      const b = await t.hw(() => { const c = document.querySelector('#build .item[data-id="fpga4"]'); return { row: c?.querySelector('.ek-row')?.innerText || '', btns: [...(c?.querySelectorAll('.ek-b') || [])].map((x) => x.innerText.split(' ·')[0]).join(' ') }; });
      t.check(/Bausatz/.test(b.row) && b.btns === '×1 ×4', `Karte Fieldforge: „${b.row.replace(/\s+/g, ' ')}“ · ${b.btns}`);
      await click(t, '#build .item[data-id="fpga4"] .ek-b:nth-of-type(2)');
      const o1 = await t.hw(() => window.__hw.game.s.orders.flatMap((x) => x.items).filter((it) => it.fkit).length);
      t.check(o1 === 4, `Klick ×4: ${o1} Boards als Bausatz bestellt`);
      await esc1(t, 'Shop');
      // Lieferung: Paket vor der Tür, tragen und auspacken (wie ein Spieler: takeParcel → unpackCarry)
      const del = await t.hw(() => { const { game: g, world: w } = window.__hw, s = g.s; const [p] = g.deliverDue(s.day + 1); if (!p) return { ok: false }; const took = w.takeParcel(p.id), un = w.unpackCarry(); return { ok: true, label: p.label, took, un, kit: s.unpacked.filter((e) => e.fkit).length }; });
      t.check(del.ok && del.label === 'FPGA-Bausatz' && del.took && del.un && del.kit === 4, `Paket „${del.label}“ getragen und ausgepackt: ${del.kit} Boards im Bestand`);
      await shop(t, 'asic'); await t.advance(100);
      const sc = await t.hw(() => ({ solder: document.querySelector('#build .ek-solder')?.innerText || '', pay: document.querySelector('#build .ek-pay')?.innerText || '' }));
      t.check(/Löten/.test(sc.solder) && /Löten lassen/.test(sc.pay), `Bestand oben: „${sc.solder}“ und „${sc.pay}“`);
      await t.shot('bausatz-bestand');
      // Löten öffnen, Esc bricht nur das Mini-Spiel ab (Shop bleibt, keine Pause)
      await click(t, '#build .ek-solder'); await t.wait(300);
      const mg = await t.hw(() => ({ mg: !!document.getElementById('mg'), on: !!window.__hw.ui.mg, cls: document.body.classList.contains('ek-mg'), hid: getComputedStyle(document.getElementById('mkwin') || document.body).visibility }));
      t.check(mg.mg && mg.on && mg.cls && mg.hid === 'hidden', `Mini-Spiel offen, der Shop ist solange weg (${JSON.stringify(mg)})`);
      await t.shot('bausatz-loeten');
      await escKey(t);
      const af = await shopState(t), kit1 = await t.hw(() => ({ kit: window.__hw.game.s.unpacked.filter((e) => e.fkit).length, mg: !!document.getElementById('mg'), cls: document.body.classList.contains('ek-mg') }));
      t.check(!kit1.mg && !af.mg && !kit1.cls && af.build && !af.paused && kit1.kit === 4, `Esc: nur das Löten abgebrochen, Shop wieder da, keine Pause, Bausatz liegt noch (${JSON.stringify({ ...af, ...kit1 })})`);
      // Noch mal löten und schaffen (Leertaste halten, im grünen Bereich loslassen)
      await click(t, '#build .ek-solder'); await t.wait(300);
      for (let j = 0; j < 4; j++) { await t.page.keyboard.down('Space'); await t.wait(60); await t.hw(() => { if (window.__hw.ui.mg) window.__hw.ui.mg.st.heat = 0.7; }); await t.page.keyboard.up('Space'); await t.wait(120); }
      await t.wait(1600); await t.advance(100);
      const won = await t.hw(() => ({ kit: window.__hw.game.s.unpacked.filter((e) => e.fkit).length, fp: window.__hw.game.s.unpacked.filter((e) => e.type === 'fpga4').length, mg: !!window.__hw.ui.mg, build: document.body.classList.contains('show-build') }));
      t.check(won.kit === 0 && won.fp === 4 && !won.mg && won.build, `Gelötet: ${won.fp} Boards fertig zum Aufstellen, zurück im Shop (${JSON.stringify(won)})`);
      await esc1(t, 'Shop nach dem Löten');
    },
  },
];
