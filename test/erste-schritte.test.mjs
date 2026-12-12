import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { DOMParser } from '@xmldom/xmldom';
import { Vector3 } from 'three';
import { CHAPTERS, ERSTE_SCHRITTE } from '../src/data/world.js';
import { DELIVERY_TIME, Game } from '../src/sim/game.js';

const css = registerHooks({ load: (url, ctx, next) => url.endsWith('.css')
  ? { format: 'module', source: '', shortCircuit: true } : next(url, ctx) });
let UI, hausWeg, markerAngabe, auftragskarte, schrittHandgriff, zeigeAuftrag, teileOrt;
try {
  ({ UI } = await import('../src/ui/ui.js'));
  ({ hausWeg, markerAngabe } = await import('../src/ui/hud.js'));
  ({ auftragskarte, schrittHandgriff, zeigeAuftrag, teileOrt } = await import('../src/ui/auftrag.js'));
} finally { css.deregister(); }

const schritte = Object.fromEntries(ERSTE_SCHRITTE.map(step => [step.id, step]));

test('Das Warteziel sitzt unter dem Handgriff und kürzt den Live-Wert in derselben Zeile', t => {
  const vorher = globalThis.document;
  t.after(() => { if (vorher) globalThis.document = vorher; else delete globalThis.document; });
  globalThis.document = { createElement: () => ({ content: {}, set innerHTML(html) {
    this.content.firstElementChild = new DOMParser().parseFromString(html, 'text/html').documentElement;
  } }) };
  const g = { waitTarget: () => ({ text: 'bis die Coins 5 $ wert sind' }), sellValue: () => .229, schrittErledigt: () => false, s: {} };
  const step = schritte.wait, aktion = schrittHandgriff({ g, w: {}, spultVor: () => false }, step);
  const row = auftragskarte(step.text, aktion.hint, { step, g, warteziel: aktion.warteziel });
  const [titel, taste, wert] = Array.from(row.lastChild.childNodes);
  assert.equal(titel.textContent, step.text);
  assert.equal(taste.textContent, 'Leertaste Vorspulen');
  assert.equal(wert.textContent, 'bis die Coins 5 $ wert sind · 0,229 $ / 5 $');
  assert.ok(wert.getElementsByTagName('span')[0].hasAttribute('data-verkaufswert'));
  const stil = readFileSync(new URL('../src/ui/auftrag.css', import.meta.url), 'utf8');
  assert.match(stil, /\.auftrag-grund\s*\{[^}]*overflow: hidden;[^}]*color: var\(--dim\)/);
  assert.match(stil, /\.auftrag-grund\.warteziel \{[^}]*max-width: 100%;[^}]*white-space: nowrap;[^}]*text-overflow: ellipsis/);
});

test('Deniz gelesen ohne Kameradaten führt mit 3/18 zu Papas Umschlag', () => {
  const g = new Game();
  g.startTutor(true);
  assert.equal(g.schritt().id, 'look');
  g.readLetter('deniz');
  assert.equal(g.schritt().id, 'envelope');
  assert.deepEqual(ERSTE_SCHRITTE.filter(step => g.schrittErledigt(step)).map(step => step.id), ['look', 'move', 'letter']);
  assert.ok(g.load(structuredClone(g.s)));
  assert.equal(g.schritt().id, 'envelope');
});

test('Eine Bestellung zählt als Börsenbesuch, entfallene Lieferwege beim Direktkauf zählen dafür nicht', () => {
  const g = new Game();
  bisBestellung(g);
  delete g.s.learn.done.market;
  assert.equal(g.schritt().id, 'ffwd');
  g.advanceDay();
  assert.equal(g.schritt().id, 'parcel');
  g.s.flags.parcels = false;
  g.s.parcels = [];
  assert.equal(g.schritt().id, 'market');
});

test('Die Paketkarte nennt den Ablageort, der nächste Auftrag markiert den Fähigkeitenbaum im Inspektor', t => {
  const vorher = globalThis.document;
  t.after(() => { if (vorher) globalThis.document = vorher; else delete globalThis.document; });
  let html;
  const goals = { prepend: row => { html = row.innerHTML; }, querySelector: () => null, classList: { toggle() {} } };
  globalThis.document = {
    querySelector: () => goals, createElement: () => ({ content: {}, set innerHTML(wert) {
      this.content.firstElementChild = { innerHTML: wert, classList: { add() {} }, remove() {} };
    } }),
  };
  const g = new Game(); bisBestellung(g); g.advanceDay();
  const id = g.s.parcels[0].id, w = { mode: 'ui', drops: new Map() };
  const ui = Object.assign(Object.create(UI.prototype), { g, w, evPill() {} });
  ui.goals(); assert.equal(ui.goalLine, 'Hol das Paket vor deiner Wohnungstür');
  for (const [fac, ort] of [[null, 'Treppenhaus'], ['keller', 'Keller'], ['kinder', 'Wohnung']]) {
    w.drops.set(id, { house: true, fac }); ui.auftragView = null;
    ui.goals(); assert.equal(ui.goalLine, 'Hol dein Paket · ' + ort);
  }
  g.paketTragen(id); g.pickupParcel(id); g.installPart(1, 'rhd5770');
  ui.auftragView = null; ui.inspUid = 1; ui.goals();
  assert.match(html, /class="goal auftrag auftrag-baum"/);
  assert.match(html, /<kbd>T<\/kbd>/);
  const stil = readFileSync(new URL('../src/ui/auftrag.css', import.meta.url), 'utf8');
  assert.match(stil, /#hud:has\(\.auftrag-baum\) \[data-aktion="skills"\][^{}]*\{ outline:/);
});

function bisBestellung(g, umschlagZuerst = false) {
  const { s } = g;
  const ist = id => assert.equal(g.schritt()?.id, id);
  g.startTutor(true);
  ist('look');
  g.schrittUmgebung(35, 3, true);
  ist('look');
  g.schrittUmgebung(-25, 1.6, true);
  ist('move');
  g.schrittUmgebung(0, 1.59, true);
  ist('letter');
  assert.ok(g.has('letter'));
  if (umschlagZuerst) { g.readLetter('papa'); ist('letter'); }
  g.readLetter('deniz');
  if (!umschlagZuerst) { ist('envelope'); g.readLetter('papa'); }
  ist('parts');
  const text = g.schritt().text;
  g.schrittUmgebung(0, Infinity, false);
  assert.equal(g.schritt().text, text);
  for (const [i, t] of g.firstNeed().entries()) {
    assert.ok(g.pickUp(t)); ist(i === 2 ? 'carry' : 'parts');
  }
  g.schrittUmgebung(0, Infinity, true);
  ist('build');
  for (const [i, t] of g.firstNeed().entries()) {
    assert.ok(g.installLoose(1, t)); ist(i === 2 ? 'power' : 'build');
  }
  assert.ok(g.startMining(1));
  ist('chat');
  assert.ok(!g.has('market') && !g.has('build'));
  g.nachrichtenLesen(s.messages.filter(m => m.id === 'm0'));
  ist('chat');
  g.nachrichtenLesen(s.messages.filter(m => m.id === 'm0b'));
  ist('market');
  assert.ok(g.has('market') && !g.has('build'));
  assert.ok(g.learned('market'));
  ist('order');
  assert.ok(g.has('build') && !g.has('speed2'));
  assert.equal(g.orderPart('rhd5770'), 1);
  ist('ffwd');
  assert.ok(g.has('speed2') && !g.has('skills'));
  assert.equal(g.lesson(), null);
}

test('Vom ersten Blick bis zum Verkauf durch echte Handgriffe, mit einmaligem Abschluss', t => {
  const g = new Game(), s = g.s, bonus = [];
  const karten = [], ui = Object.assign(Object.create(UI.prototype), { g, goals() {}, milestone: (...args) => karten.push(args) });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  g.on('bonus', b => bonus.push(b));
  g.on('bonus', b => ui.bonusDone(b));
  g.on('achievement', id => ui.zeigeErfolg(id));
  const ist = id => {
    assert.equal(g.schritt()?.id, id);
    assert.ok(s.messages.filter(m => !m.read).length <= 3);
  };
  bisBestellung(g);
  assert.equal(g.waitTarget().kind, 'parcel');
  const wartezeile = (tab, spult = false) => schrittHandgriff({ g, w: {}, spultVor: () => spult, mk: tab && { where: 'win', tab } }, g.schritt());
  const wartekarte = (tab, ziel) => {
    for (const spult of [false, true]) {
      const { hint, warteziel } = wartezeile(tab, spult);
      assert.equal(hint.replace(/<[^>]*>/g, ''), 'Leertaste Vorspulen');
      assert.match(warteziel, ziel);
      assert.deepEqual(wartezeile(null, spult), wartezeile(tab, spult));
    }
  };
  wartekarte('shop', /^bis das Paket kommt \(morgen früh\)$/);
  g.stepClock(1);
  ist('ffwd');
  g.stepClock(DELIVERY_TIME);
  ist('parcel');
  const paket = s.parcels[0].id;
  g.paketTragen(paket);
  ist('unpack');
  g.paketTragen(null);
  ist('parcel');
  g.paketTragen(paket);
  assert.equal(g.pickupParcel(paket).parts, 1);
  ist('install');
  assert.ok(!g.has('skills'));
  assert.ok(g.installPart(1, 'rhd5770'));
  ist('skill');
  assert.ok(g.has('skills'));
  g.learned('skills');
  ist('skill');
  const luefter = g.shopList('cool', 'kinder').find(it => it.id === 'winvent');
  assert.ok(g.skillLock(luefter));
  assert.equal(g.startLearn(g.schritt().empfehlung), '');
  assert.ok(g.has('heat'));
  assert.equal(g.skillLock(luefter), '');
  ist('wait');
  assert.equal(g.waitTarget().kind, 'sell');
  wartekarte('market', /^bis die Coins 5 \$ wert sind · <span data-verkaufswert>[^<]+<\/span> \/ 5 \$$/);
  for (let h = 0; h < 168 && !g.sellWorth(); h++) g.stepClock(Math.min(1, s.frac + 1 / 24));
  ist('sell');
  const ep = s.sk.ep;
  t.mock.timers.tick(10000); karten.length = 0;
  g.creditPending('BTC', g.pendingToday('BTC'));
  const erloes = g.sell('BTC', .5);
  assert.ok(erloes > 0);
  assert.equal(g.schritt(), null);
  const handelsEp = erloes < 1 ? 0 : Math.round(Math.min(75, Math.max(2, erloes / 10)));
  assert.equal(s.sk.ep - ep - handelsEp, 25);
  assert.ok(s.ach.firstsale);
  g.sell('BTC', 1); g.checkFeatures();
  assert.deepEqual(bonus.map(b => b.id), ['ersteSchritte']);
  assert.equal(g.visibleGoal(CHAPTERS[0])?.id, 'rig2');
  const gespeichert = structuredClone(s);
  const epNachVerkauf = s.sk.ep;
  assert.ok(g.load(gespeichert));
  assert.equal(g.s.sk.ep, epNachVerkauf);
  assert.equal(g.schritt(), null);
  assert.equal(bonus.length, 1);
  t.mock.timers.tick(10000);
  assert.deepEqual(karten, [['Erste Schritte geschafft', '+25 Erfahrung', 'Hallo Welt', 'start-abschluss']]);
});

test('Auftragszeile und pulsierendes Bedienelement folgen dem offenen Fenster', () => {
  const g = new Game();
  g.startTutor(true);
  const basis = { g, w: { mode: 'ui', houseWhere: () => 'apt' }, spultVor: () => false };
  const boerse = { mk: { where: 'win', tab: 'market' } };
  const pruefe = (id, zustand, erwartet, ziel = null) => {
    const aktion = schrittHandgriff({ ...basis, ...zustand }, schritte[id]);
    assert.equal(aktion.hint.replace(/<[^>]*>/g, ''), erwartet, id);
    assert.equal(aktion.ziel, ziel, id);
  };
  pruefe('look', {}, 'Maus bewegen');
  pruefe('move', {}, 'W A S D');
  pruefe('carry', {}, 'Zu deinem PC · 0/3');
  for (const id of ['look', 'move', 'letter', 'envelope', 'parts', 'carry', 'unpack']) pruefe(id, boerse, 'Esc Fenster schließen');
  pruefe('letter', {}, 'E Lesen');
  pruefe('envelope', { modalKind: 'letter', briefVon: 'deniz' }, 'E Weglegen', '#modal .letter .primary');
  pruefe('envelope', {}, 'E Umschlag einstecken');
  pruefe('envelope', { modalKind: 'letter', briefVon: 'papa' }, 'E Einstecken', '#modal .letter .primary');
  pruefe('build', {}, 'E PC ansehen · 0/3');
  pruefe('build', { inspUid: 1 }, 'Klick auf „Einbauen“ · 0/3', '#inspector .pcb-step.next button');
  pruefe('power', {}, 'E PC ansehen');
  pruefe('power', { inspUid: 1 }, 'Klick auf „PC einschalten“', '#inspector .start [data-insp-next]');
  pruefe('chat', {}, 'E Hinsetzen');
  pruefe('chat', { inspUid: 1, showRun: true }, 'Klick auf „Zum Monitor“', '#inspector [data-monitor]');
  pruefe('chat', { mk: { where: 'pc', tab: 'msgs' } }, 'Klick auf „Deniz“', '[data-who="Deniz"]');
  pruefe('parcel', boerse, 'Esc Fenster schließen');
  pruefe('parcel', {}, 'E Aufheben');
  pruefe('unpack', {}, 'E Auspacken · an deinem PC');
  pruefe('install', {}, 'E PC ansehen');
  const einbau = schrittHandgriff({ ...basis, inspUid: 1 }, schritte.install);
  assert.equal(einbau.hint, 'Klick auf „Einbauen“');
  assert.match(einbau.ziel, /data-slot\^="gpu:/);
  pruefe('market', {}, 'M oder am PC');
  pruefe('market', { mk: { where: 'pc', tab: 'msgs' } }, 'M oder am PC · Klick auf „Börse“', '[data-program="market"]');
  pruefe('order', {}, 'B Shop öffnen');
  pruefe('order', { mk: { where: 'win', tab: 'shop' }, cat: 'parts' }, 'Klick auf „Bestellen“', '#build .item.part .place:not(:disabled)');
  assert.equal(schritte.order.grund, 'Dein Prozessor verdient weniger, als Miete und Strom kosten.');
  pruefe('skill', {}, 'T · „Luftstrom und Fensterabluft“ lernen');
  pruefe('skill', { modalKind: 'skills' }, 'Klick auf „Luftstrom und Fensterabluft“', '#modal [data-sk="abluft"]');
  pruefe('skill', { modalKind: 'skills', skView: { tip: 'abluft' } }, 'Klick auf „Freischalten“', '#modal .tp-buy');
  pruefe('sell', {}, 'M Börse öffnen');
  for (const where of ['pc', 'win']) {
    const mk = { where, tab: 'market' }, trade = { mode: 'sell', open: true };
    pruefe('sell', { mk }, 'Klick auf „Verkaufen“', '.mkp-big.sell');
    pruefe('sell', { mk, trade }, 'Menge wählen', '.mkp-chips[data-g="k"] .on');
    pruefe('sell', { mk, trade: { ...trade, gewaehlt: true } }, 'Klick auf „Verkaufen“', '.mkp-ok');
    pruefe('sell', { mk: { ...mk, where: null }, trade }, 'M Börse öffnen');
  }
});

test('Teile je Hauszone und letzter Einbau bis zum sichtbaren Haken', t => {
  const g = new Game();
  g.startTutor(true);
  const ui = { g, w: {} };
  for (const [zone, text] of Object.entries({ apt: 'Durch die Wohnungstür', up: 'Treppe runter', low: 'Im Kellergang zur Tür', kel: 'Zum Kellerregal' })) {
    ui.w.houseWhere = () => zone;
    assert.ok(schrittHandgriff(ui, schritte.parts).hint.startsWith(text));
  }
  for (const [i, typ] of g.firstNeed().entries()) {
    g.pickUp(typ); g.installLoose(1, typ);
    assert.ok(schrittHandgriff(ui, schritte.build).hint.endsWith(`${i + 1}/3`));
  }
  const hilfe = { textContent: '2/3' }, klassen = { remove() {}, add() {} };
  const alt = { classList: klassen, querySelector: sel => sel === '.auftrag-hilfe' ? hilfe : null, remove() {} };
  ui.auftragView = { state: g.s, id: 'start:build', row: alt, erledigt: () => schritte.build.done(g.s, g) };
  const el = { prepend(row) { this.row = row; } }, neu = { classList: klassen };
  ui.goals = () => zeigeAuftrag(ui, el, neu, 'start:power');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  ui.goals();
  assert.equal(hilfe.textContent, '3/3');
  t.mock.timers.tick(700);
  assert.equal(el.row, neu);
});

test('Marker addiert räumliche Teilstrecken und fragt die Ebene am Endziel ab', () => {
  const treppe = [[3, 0, 0], [3, -3, 4], [3, -3, 6]];
  const hinweis = (start, weg) => markerAngabe(start, weg, ziel => Math.sign(ziel[1] - start[1]));
  assert.deepEqual(hinweis([0, 0, 0], treppe), { meter: 10, pfeil: '↓' });
  assert.deepEqual(hinweis(treppe[2], [treppe[1], treppe[0], [0, 0, 0]]), { meter: 10, pfeil: '↑' });
  assert.deepEqual(hinweis([3, -3, 5], [treppe[2]]), { meter: 1, pfeil: '' });
});

const hausPunkte = {
  aptDoor: [4.17, .008, 3.025], landing: [4.9, .9, 1.9], stairTop: [6.25, -.1, .35],
  stairBottom: [6.25, -1.7, 2.95], kellerNiche: [5.6, -1.4, 3.85],
  kellerDoor: [4.17, -2.69, 3.85], haustuerSpawn: { z: -1.45 },
};

test('Jedes Bild übernimmt die neue Hauszone und zeigt E erst in Griffweite des Regals', () => {
  const g = new Game(); g.startTutor(true);
  const w = { mode: 'play', player: { pos: new Vector3(), yaw: 0, pitch: 0 }, camera: { position: new Vector3() },
    room: { looseSpots: { mobo: [2.76, .578, .2] } }, house: { points: hausPunkte } };
  let zeile, aufbauten = 0;
  const ui = Object.assign(Object.create(UI.prototype), { g, w, goals() {
    aufbauten++;
    this.auftragOrt = teileOrt(this, this.auftragSchritt.id);
    zeile = schrittHandgriff(this, this.auftragSchritt).hint.split(' <span class="bag">')[0];
  } });
  const abschnitte = [
    ['apt', [2.5, 0, 3], 'Durch die Wohnungstür', 'Zu deinem PC'],
    ['up', [4.3, 0, 3], 'Treppe runter', 'Durch die Wohnungstür'],
    ['low', [6.25, -1.8, 1.55], 'Treppe runter', 'Treppe hoch'],
    ['low', [6.25, -2.7, 3.75], 'Im Kellergang zur Tür', 'Zur Treppe'],
    ['low', [4.4, -2.7, 3.85], 'Ins Kellerabteil', 'Zur Treppe'],
    ['kel', [3.95, -2.7, 3.85], 'Zum Kellerregal', 'Durch die Kellertür'],
    ['kel', [-.24, -2.7, 1.0], '<kbd>E</kbd> Teil nehmen', 'Durch die Kellertür'],
  ];
  for (const id of ['parts', 'carry']) {
    if (id === 'carry') for (const typ of g.firstNeed()) g.pickUp(typ);
    ui.auftragSchritt = schritte[id]; ui.auftragOrt = null;
    for (const [zone, pos, parts, carry] of id === 'parts' ? abschnitte : [...abschnitte].reverse()) {
      w.houseWhere = () => zone; w.houseXYZ = () => pos;
      w.player.pos.fromArray(pos);
      if (zone === 'kel') w.player.pos.sub(new Vector3(-3, -2.7, 0));
      w.camera.position.copy(w.player.pos); w.camera.position.y += 1.62;
      ui.schrittBewegung();
      assert.equal(zeile, id === 'parts' ? parts + ' · 0/3' : carry + ' · 3/3');
      const vorher = aufbauten; ui.schrittBewegung(); assert.equal(aufbauten, vorher);
    }
  }
});

test('Restmeter fallen auf beiden Wegen über die Türschwellen bis zum Regal und zurück', () => {
  // Fußpositionen auf Podest, beiden Treppenläufen, im Gang und hinter der Kellertür.
  const weg = [[2.6, 0, .34], [4.17, 0, 3.025], [4.9, 0, 1.9], [4.9, 0, 1.45],
    [4.9, -.85, .06], [4.9, -.85, -1.45], [6.25, -.85, -1.45], [6.25, -.85, .065],
    [6.25, -2.7, 3.035], [6.25, -2.7, 3.85], [5.6, -2.7, 3.85], [4.17, -2.7, 3.85], [-.24, -2.7, .2]];
  for (const ziel of ['keller', 'kinder']) {
    const punkte = ziel === 'keller' ? weg : [...weg].reverse(), ende = [...punkte.at(-1)];
    ende[1] += .68;
    let vorher = Infinity;
    for (let i = 1; i < punkte.length; i++) for (let j = 0; j <= 32; j++) {
      const a = punkte[i - 1], b = punkte[i], p = a.map((v, k) => v + (b[k] - v) * j / 32);
      const zone = p[0] < 4 ? p[1] === 0 ? 'apt' : 'kel' : p[1] > -1 ? 'up' : 'low';
      const { meter } = hausWeg(hausPunkte, zone, p, ziel, ende);
      assert.ok(meter <= vorher && meter >= 0, `${ziel} ${zone} [${p}] ${vorher} → ${meter}`);
      vorher = meter;
    }
    assert.equal(vorher, 0);
  }
});

test('Wegweiser führt von der Kellertür zum Tower und bleibt beim Auspacken bis zum Anvisieren sichtbar', t => {
  const gespeichert = Object.getOwnPropertyDescriptors(globalThis);
  t.after(() => {
    for (const k of ['document', 'innerWidth', 'innerHeight']) {
      if (gespeichert[k]) Object.defineProperty(globalThis, k, gespeichert[k]); else delete globalThis[k];
    }
  });
  const label = {}, dist = {}, klassen = new Set(), karten = [];
  let projektion = { x: 900, y: 450, dist: .5, on: true, side: 1, front: true };
  const rechteck = { getBoundingClientRect: () => ({ left: 700, right: 820, top: 480, bottom: 510 }) };
  const schild = { style: {}, classList: { add: k => klassen.add(k), remove: k => klassen.delete(k), toggle() {} },
    querySelector(sel) { return sel === '.om-t' ? label : sel === '.om-dist' ? dist : rechteck; } };
  Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080, document: {
    querySelector: sel => ['#objmark', '#prompt'].includes(sel) ? schild : null,
    querySelectorAll: sel => karten.filter(k => sel.split(', ').includes(k.selector)),
  } });
  const g = new Game(), pc = g.facObjects('kinder')[0];
  const P = hausPunkte;
  let endziel, wegpunkt;
  const w = { mode: 'play', facId: 'keller', hoff: [-3, -2.7, 0], house: { points: P }, houseWhere: () => 'kel',
    camera: { position: new Vector3(6.9, 1.6, 3.85) }, player: { pos: new Vector3(6.9, 0, 3.85) },
    zielHoehe(p) { endziel = p; return 0; }, zielLicht(p) { wegpunkt = p; },
    toScreen: () => projektion };
  const ui = Object.assign(Object.create(UI.prototype), { w, g, auftragSchritt: schritte.carry, auftragView: { timer: 1 }, msgMark() {} });
  ui.objMarker();
  assert.deepEqual(endziel, [pc.x + 3, .78 + 2.7, pc.z]);
  assert.deepEqual(wegpunkt, [P.kellerDoor[0] + 3, P.kellerDoor[1] + 2.7, 3.85]);
  assert.equal(label.textContent, '↑ Wohnung');
  assert.ok(parseInt(dist.textContent) > 10);
  Object.assign(w, { facId: 'kinder', hoff: [0, 0, 0], houseWhere: () => 'apt', aim: { unpack: true, unpackUid: null } });
  ui.auftragSchritt = schritte.unpack;
  for (const [selector, left, right, top, bottom] of [
    ['#goals', 16, 605, 140, 252], ['#top .stats', 16, 368, 16, 126], ['#rbox', 1450, 1900, 16, 130],
    ['#sites', 16, 340, 945, 1060], ['#keys', 1380, 1900, 980, 1060], ['#toasts .toast', 730, 960, 450, 490],
  ]) karten.push({ selector, getBoundingClientRect: () => ({ left, right, top, bottom }) });
  for (const on of [true, false]) for (const tafel of karten) {
    const r = tafel.getBoundingClientRect(), x = (r.left + r.right) / 2;
    projektion = { x, y: r.bottom + 5, dist: 4, side: x < innerWidth / 2 ? -1 : 1, on, front: true };
    ui.objMarker();
    assert.equal(klassen.has('hidden'), false);
    assert.equal(schild.style.visibility, '');
    const [, l, o] = /translate\((\d+)px, (\d+)px\)/.exec(schild.style.transform).map(Number);
    const right = l + 120, bottom = o + 30 + 4; // Schild mit Spitze
    assert.ok(l >= 0 && o >= 0 && right <= innerWidth && bottom <= innerHeight);
    if (!on) assert.equal(l, projektion.side < 0 ? 12 : innerWidth - 12 - 120);
    for (const nachbar of karten) {
      const b = nachbar.getBoundingClientRect();
      assert.ok(right <= b.left - 12 || l >= b.right + 12 || bottom <= b.top - 12 || o >= b.bottom + 12, nachbar.selector);
    }
  }
  w.aim.unpackUid = pc.uid;
  ui.objMarker();
  assert.ok(klassen.has('hidden'));
});

test('Die gemeinsame Abschlusskarte bleibt auch im Börsenfenster lesbar', t => {
  const vorher = globalThis.document;
  t.after(() => { if (vorher === undefined) delete globalThis.document; else globalThis.document = vorher; });
  let karte;
  globalThis.document = {
    querySelector: () => ({ append(el) { karte = el; } }), getElementById: () => karte,
    createElement() { return { content: {}, set innerHTML(html) { this.content.firstElementChild = { html, remove() { karte = null; } }; } }; },
  };
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const ui = Object.assign(Object.create(UI.prototype), { g: new Game(), goals() {} });
  ui.bonusDone({ id: 'ersteSchritte', text: 'Erste Schritte geschafft', reward: { text: '+25 Erfahrung' } });
  assert.match(karte.html, /start-abschluss.*Erste Schritte geschafft.*\+25 Erfahrung/);
  // Die ersten und letzten 8 % der Standzeit sind die Überblendung.
  t.mock.timers.tick(3400);
  assert.ok(karte);
  t.mock.timers.tick(1000);
  assert.equal(karte, null);
  const stil = readFileSync(new URL('../src/ui/auftrag.css', import.meta.url), 'utf8');
  assert.match(stil, /body:is\(\.mk-win, \.at-monitor\) #notice-cards:has\(\.start-abschluss\)\s*\{ display: grid/);
});

test('Umschlag vor Brief, Paket am Morgen auch ohne Vorspulen', () => {
  const g = new Game();
  bisBestellung(g, true);
  g.s.frac = 21 / 24;
  g.advanceDay(); // Derselbe Tageswechsel wie beim Schlafen am Abend.
  assert.equal(g.schritt().id, 'parcel');
  assert.ok(!g.s.flags.usedVorspulen);
  g.paketTragen(g.s.parcels[0].id);
  assert.equal(g.schritt().id, 'unpack');
  assert.ok(g.load(structuredClone(g.s)));
  assert.equal(g.schritt().id, 'parcel');
});

test('Auch beim langen Warten bleibt Platz für Deniz und die übrige Post kommt nach', () => {
  const g = new Game(), s = g.s;
  g.startTutor(true);
  for (let i = 0; i < 4; i++) g.pushMsg({ from: 'Papa', text: 'Brief ' + i });
  g.pcIdea();
  for (let i = 0; i < 38; i++) {
    g.advanceDay();
    assert.ok(s.messages.filter(m => !m.read).length <= 3);
  }
  assert.ok(['m0', 'm0b'].every(id => s.messages.some(m => !m.read && m.id === id)));
  g.nachrichtenLesen(s.messages);
  g.checkMessages();
  assert.deepEqual(s.messages.filter(m => m.from === 'Papa' && !m.read).map(m => m.text), ['Brief 1', 'Brief 2', 'Brief 3']);
});

test('Ohne Anlernen kein Schritt, ältere Stände steigen beim offenen Handgriff ein', () => {
  const g = new Game();
  assert.equal(g.schritt(), null);
  bisBestellung(g);
  const alt = structuredClone(g.s);
  alt.learn = { cur: 'speed2', day: alt.day, q: ['sleep', 'parcel'], done: {} };
  assert.ok(g.load(structuredClone(alt)));
  assert.equal(g.schritt().id, 'ffwd');
  assert.equal(g.lesson(), null);
  g.advanceDay(); g.pickupParcel(g.s.parcels[0].id);
  assert.equal(g.schritt().id, 'install');
  assert.ok(g.load(structuredClone(g.s)));
  assert.equal(g.schritt().id, 'install');
  const direktkauf = structuredClone(alt);
  direktkauf.flags.parcels = false; direktkauf.orders = []; direktkauf.parcels = [];
  direktkauf.messages = direktkauf.messages.filter(m => m.id !== 'm0b');
  assert.ok(g.load(direktkauf));
  assert.equal(g.schritt().id, 'chat');
  g.nachrichtenLesen(g.s.messages);
  assert.equal(g.schritt().id, 'order');
  g.buyPart('rhd5770');
  assert.equal(g.schritt().id, 'install');
  assert.ok(CHAPTERS.slice(0, 2).every(ch => ch.goals.every(go => go.how?.text)));
  assert.equal(new Set(ERSTE_SCHRITTE.map(step => step.id)).size, 18);
});
