// Standorte, Kapitel, Story-Nachrichten und Nachrichten-Ticker
import { T } from '../i18n/index.js';
import { toDay } from './history.js';
import { keyLabel as K } from '../keys.js'; // Tasten in Nachrichten nach der Belegung (Einstellungen)
import { PLACEABLE, FIRST_ASIC_DAY } from './hardware.js';

export const FACILITIES = [
  {
    id: 'kinder', tier: 0, circuits: [1, 1], dustFactor: 1, name: 'Einzimmerwohnung', short: 'Wohnung', place: 'Lindental, Altbau-Hinterhaus, Hochparterre', w: 4, d: 3.5, h: 2.6, // ID bleibt 'kinder' (Spielstände)
    power: [{ kw: 1.8, label: 'Altbau-Sicherung' }, { kw: 3.6, cost: 250, label: 'Eigener Stromkreis' }],
    elec: 'household', elecMult: 1.0, rent: 260, cost: 0, baseCool: 600, ambient: 0, grid: 0.5, slots: 6, move: 0, // move: Umzugskosten je Gerät (Game.moveFee); rent: Warmmiete (bis März 2011 mit Strompauschale), läuft immer – hier wohnst du
    style: 'bedroom', desc: 'Deine erste eigene Bude: ein Zimmer, Kochnische, feuchte Ecke, die Tapete löst sich. Bett, Schreibtisch, ein altes Poster – und ein PC.',
  },
  {
    id: 'keller', tier: 1, circuits: [2, 3, 6], dustFactor: 1.4, name: 'Hobbykeller', short: 'Keller', place: 'Lindental, Altbau-Hinterhaus, Keller', w: 7, d: 5, h: 2.4,
    power: [{ kw: 4.5, label: 'Hausanschluss' }, { kw: 11, cost: 1500, label: 'Starkstrom 16 A' }, { kw: 22, cost: 4000, label: 'Starkstrom 32 A' }],
    elec: 'household', elecMult: 0.6, rent: 50, cost: 0, baseCool: 1600, ambient: -3, grid: 0.5, slots: 16, move: 0, // eigener Zähler am alten Heizstrom-Tarif des Hauses; Wohnung ↔ Keller: selbst runtertragen; Miete: 50 $ an Herrn Krause (und zu Weihnachten ein Kasten Bier)
    style: 'basement', desc: 'Der alte Hobbyraum im Keller von Herrn Krauses Altbau: kühl, ein bisschen muffig, nebenan rumpelt die Waschküche. Perfekt für die ersten Open-Frame-Rigs.',
  },
  {
    id: 'werkstatt', tier: 2, circuits: [4, 6, 8], dustFactor: 1.2, name: 'Werkstatt hinterm Laden', short: 'Werkstatt', place: 'Lindental, Hinterhof Elektro Brandt', w: 10, d: 8, h: 3.6,
    power: [{ kw: 25, label: 'Gewerbeanschluss' }, { kw: 60, cost: 12000, label: 'Verstärkter Anschluss' }, { kw: 120, cost: 30000, label: 'Eigener Trafo-Abgang' }],
    elec: 'household', elecMult: 0.72, rent: 450, cost: 0, baseCool: 5000, ambient: 0, grid: 0.5, slots: 40, move: 10, // Papas Lieferwagen
    style: 'workshop', desc: 'Papas alte Lagerwerkstatt mit Rolltor. Viel Platz, ein Gewerbeanschluss und Kaffee aus dem Laden.',
  },
  {
    id: 'halle', tier: 3, circuits: [8, 10, 12], dustFactor: 0.8, name: 'Lagerhalle', short: 'Halle', place: 'Gewerbegebiet Lindental-Nord', w: 24, d: 16, h: 7,
    power: [{ kw: 400, label: 'Mittelspannung' }, { kw: 1000, cost: 180000, label: 'Trafostation 1 MVA' }, { kw: 2000, cost: 400000, label: 'Zweite Trafostation' }],
    elec: 'household', elecMult: 0.45, rent: 2000, cost: 20000, baseCool: 50000, ambient: 0, grid: 0.5, slots: 60, move: 25,
    style: 'warehouse', desc: 'Eine echte Halle. Stahlträger, Rolltore, Hallenstrahler. Zeit für Racks.',
  },
  {
    id: 'rz', tier: 4, circuits: [12, 12, 12], dustFactor: 0.25, name: 'Rechenzentrum', short: 'RZ', place: 'Frankfurt-Ost', w: 36, d: 24, h: 5,
    power: [{ kw: 2500, label: '2,5 MW' }, { kw: 6000, cost: 1500000, label: '6 MW Ausbau' }, { kw: 12000, cost: 3500000, label: '12 MW Umspannwerk' }],
    elec: 'household', elecMult: 0.27, rent: 30000, cost: 500000, baseCool: 220000, ambient: -1, grid: 0.5, slots: 200, move: 150, // Spedition nach Frankfurt
    style: 'datacenter', desc: 'Doppelboden, Kaltgang/Warmgang, Präzisionsklima. Hashwerk wird erwachsen.',
  },
  {
    id: 'fjord', tier: 5, circuits: [12, 12, 12], dustFactor: 0.15, name: 'Fjordhalle', short: 'Fjord', place: 'Sogn, Norwegen (Wasserkraft)', w: 64, d: 40, h: 12,
    power: [{ kw: 30000, label: '30 MW Wasserkraft' }, { kw: 60000, cost: 8000000, label: '60 MW' }, { kw: 120000, cost: 20000000, label: '120 MW' }],
    elec: 'fixed', elecFixed: 0.035, rent: 80000, cost: 3000000, baseCool: 3000000, ambient: -12, grid: 0.5, slots: 48, move: 400, // Schwertransport nach Norwegen
    area: 150, // Platz nach Grundfläche (Game.slotUnits): 48 Container-Plätze à 150 Felder von 0,5 × 0,5 m = 7.200 Plätze (1.800 m² von 2.560 m², Rest Gänge); ein ASIC belegt 1, ein Rack 6
    style: 'fjord', desc: 'Grüner Strom aus dem Wasserkraftwerk, eiskalte Luft vom Fjord. Das Endspiel.',
  },
];
export const FACILITY = Object.fromEntries(FACILITIES.map((f) => [f.id, f]));
// Hilfen für Bonusziele: Tagesergebnis eines Standorts, Zahl der Mining-Geräte
const facNet = (g, id) => { const sm = g.summary?.[id]; if (!sm || sm.tripped || !(sm.rev > 0)) return -1; return sm.rev * sm.throttle - Math.max(0, (sm.watt / 1000) * 24 - g.solarKwh(id)) * sm.elec - (FACILITY[id].rent / 30.4) * g.fx('rent', id); };
const devices = (s, g) => (g?.deviceCount ? g.deviceCount() : 0);
// Werkstatt-Zwischenziel: Rigs mit Grafikkarte plus FPGA-Boards in der Werkstatt (einzeln oder im Regal)
const wsRigs = (s, h) => { let n = h.rigsAt('werkstatt'); for (const o of s.fac.werkstatt?.objects || []) { if (PLACEABLE[o.type]?.look === 'fpga') n++; else for (const it of o.items || []) if (PLACEABLE[it.id]?.look === 'fpga') n++; } return n; };
// Jahr mit Gewinn abgeschlossen (Jahresabschluss am 1. Januar, wie Bonus b4bear)
const yearPlus = (s, y) => { const Y = s.stats.y?.[y]; return !!Y && Y.nw1 != null && Y.rev - Y.elec - Y.fix > 0; };
// Objekte an allen eigenen Standorten
const objsAll = (s) => s.unlocked.flatMap((id) => s.fac[id]?.objects || []);
// Werkstatt bis zu den ASICs: ein FPGA-Board, das wirklich rechnet (einzeln mit geladenem Bitstream oder im Regal)
const fpgaOn = (s, g) => objsAll(s).some((o) => (PLACEABLE[o.type]?.look === 'fpga' && !g.bitNeed?.(o)) || (o.items || []).some((it) => PLACEABLE[it.id]?.look === 'fpga'));
// Halle: meiste Geräte in einem Serverrack (Fortschritt zu „Ein Rack komplett bestücken“)
const rackMax = (s) => objsAll(s).reduce((n, o) => (o.type === 'rack' ? Math.max(n, o.items?.length || 0) : n), 0);
// Halving 2016 im Plus (Tagesabschluss). Eine zu 75 % ausgelastete Halle (wie fill4) erledigt das Hallen-Ziel auch, damit es den Umzug ins RZ nicht aufhält –
// dann ohne Toast: halvQuiet setzt check, Game.checkGoals liest doneText direkt danach
let halvQuiet = false;
const halvPlus = (s, g) => s.day >= toDay('2016-07-10') && s.day < toDay('2017-01-01') && g.dailyProfit().net > 0;
// Anteil an der Bitcoin-Netz-Hashrate (eigene SHA-256-Leistung gegen das Netz samt dir)
const btcShare = (s, h, g) => { const own = h.algoHash('sha256'), net = g.netHash('BTC'); return own > 0 ? own / (net + own) : 0; };

// Der erste offene Handgriff führt. Alte Stände können bereits Teile eingebaut haben.
const teileDa = s => s.flags.miningStarted || !Object.keys(s.loose || {}).length;
const gpuDa = (s, g) => s.flags.boughtGpu || g.bagList('gpu').length > 0;
const ohneLieferung = s => !s.flags.cpuStart || !s.flags.parcels;
export const ERSTE_SCHRITTE = [
  { id: 'look', beilaeufig: true, text: T`Sieh dich in deiner Bude um`, hint: T`Maus bewegen`, done: s => s.learn.blick >= 60 },
  { id: 'move', beilaeufig: true, text: T`Geh zum Schreibtisch`, keys: ['fwd', 'left', 'back', 'right'], done: s => s.learn.amTisch },
  { id: 'letter', unlock: ['letter'], text: T`Lies Deniz’ Brief am Schreibtisch`, key: 'use', hint: T`Lesen`, done: s => !s.letters || s.letters.deniz },
  { id: 'envelope', text: T`Steck Papas Umschlag am Tisch ein`, key: 'use', hint: T`Umschlag einstecken`, done: s => !(s.envelope > 0) },
  { id: 'parts', unlock: ['walk','take'], text: T`Hol deine PC-Teile aus dem Keller`, key: 'use', done: teileDa },
  { id: 'carry', beilaeufig: true, text: T`Bring die Teile hoch zu deinem PC`, done: s => s.learn.teileOben || s.flags.pcBuilt || s.flags.miningStarted },
  { id: 'build', unlock: ['pcbuild'], text: T`Bau die Teile in deinen PC ein`, key: 'use', done: s => s.flags.pcBuilt || s.flags.miningStarted },
  { id: 'power', text: T`Schalte deinen PC ein`, key: 'use', hint: T`Einschalten`, done: s => s.flags.miningStarted },
  { id: 'chat', text: T`Lies Deniz’ Nachricht am PC`, key: 'use', hint: T`Hinsetzen`, done: s => ['m0', 'm0b'].every(id => s.messages.some(m => m.id === id && m.read)) },
  { id: 'market', beilaeufig: true, unlock: ['market'], text: T`Schau dir die Börse an`, key: 'market', hint: T`oder am PC`, done: s => s.learn.done.market && s.learn.done.market !== 'zeit' },
  { id: 'order', unlock: ['build'], text: T`Bestell eine Grafikkarte im Shop`, key: 'build', hint: T`Shop öffnen`, grund: T`Dein Prozessor verdient weniger, als Miete und Strom kosten.`, done: (s, g) => gpuDa(s, g) || [...s.orders, ...s.parcels].some(p => p.items.some(it => g.itemGpus(it))) },
  { id: 'ffwd', entfaellt: ohneLieferung, unlock: ['speed2','sleep'], text: T`Spul an der Uhr bis zum Paket vor`, key: 'speed', done: (s, g) => gpuDa(s, g) || s.parcels.some(p => p.items.some(it => g.itemGpus(it))) },
  { id: 'parcel', entfaellt: ohneLieferung, unlock: ['parcel'], text: T`Hol das Paket vor deiner Wohnungstür`, key: 'use', hint: T`Aufheben`, done: (s, g) => gpuDa(s, g) || s.parcels.some(p => p === g.paketInHand && p.items.some(it => g.itemGpus(it))) },
  { id: 'unpack', entfaellt: ohneLieferung, text: T`Pack das Paket an deinem PC aus`, key: 'use', hint: T`Auspacken · an deinem PC`, done: gpuDa },
  { id: 'install', unlock: ['install'], text: T`Bau die Grafikkarte in deinen PC ein`, key: 'use', hint: T`PC ansehen`, done: s => s.flags.boughtGpu },
  { id: 'skill', unlock: ['skills'], text: T`Lern im Baum deine erste Fähigkeit`, key: 'skills', empfehlung: 'abluft', done: s => s.sk?.spent > 0 },
  { id: 'wait', text: T`Spul an der Uhr bis zum Verkauf vor`, key: 'speed', done: (s, g) => g.sellWorth() },
  { id: 'sell', text: T`Verkauf deine Bitcoin an der Börse`, key: 'market', hint: T`Börse öffnen`, done: s => s.stats.sold > 0 },
];

// Kapitel & Ziele (check bekommt den Spielzustand + Hilfsfunktionen)
const BETRIEBSBONUS = [
  { id: 'b2pflege', text: T`Alle Geräte über 80 % Zustand am Monatsende`, check: (s, h, g) => g.advancing && new Date(s.day * 864e5).getUTCDate() === 1 && g.fleetIntact(g.liveSites(), 80), reward: { xp: { hw: 25 }, text: T`Papa: „Hier schleift ja gar nichts mehr.“` } },
  { id: 'b2schalter', streak: 7, text: T`Eine Woche ohne gefallenen Schalter`, check: (s, h, g) => s.unlocked.includes('keller') && g.jobDayOk({ kind: 'noTrip' }), reward: { xp: { hw: 30 }, text: T`Opa nickt. „Die Leitungen halten.“` } },
  { id: 'b3einlass', text: T`Kein Einlass über 32 °C bei mindestens 15 kW`, check: (s, h, g) => g.liveSites().some((site) => g.summary?.[site]?.watt >= 15000 && g.jobDayOk({ kind: 'cool', site, arg: 32 })), reward: { xp: { hw: 50 }, text: T`Deniz: „So bleibt die Ansaugseite kühl.“` } },
];
export const CHAPTERS = [
  {
    title: 'Kapitel 1 – Die erste Bude', unlock: 'keller', minDate: '2011-01-01', site: 'kinder', // volle Wohnung: Herr Krause gibt den Hobbyraum im Keller sofort frei, sonst über die Feiertage
    intro: T`Im Oktober 2010 ziehst du in deine erste eigene Bude. Aus deinen alten PC-Teilen baust du eine Mining-Farm.`,
    goals: [
      { id: 'settle', how: { text: T`Am Schreibtisch umsehen` }, text: 'In der Bude umsehen', doneText: '', check: (s) => !s.flags.tutor || !!s.flags.idea || !!s.flags.miningStarted }, // Anlernen: erst Papas Nachricht, nach kurzer Zeit schreibt Deniz von Bitcoin (Game.denizIdea)
      { id: 'collect', how: { key: 'use', text: T`Im Kellerregal` }, text: 'PC-Teile im Keller suchen', doneText: 'Alle Teile gefunden!', check: (s) => s.flags.miningStarted || !s.loose || !Object.keys(s.loose).length, progress: (s) => [(s.looseN || 4) - Object.keys(s.loose || {}).length, s.looseN || 4, 'parts'] }, // looseN: 3 Startteile (CPU-Start), alte Stände 4
      { id: 'pcbuild', how: { key: 'use', text: T`Am PC einbauen` }, text: 'Teile einbauen', doneText: '', check: (s) => s.flags.miningStarted || !!s.flags.pcBuilt, progress: (s) => { const pc = s.fac.kinder.objects.find((o) => o.type === 'tower'); const p = pc?.parts || {}, need = s.flags.cpuStart ? [p.mobo, p.cpu, p.psu] : [p.mobo, p.cpu, p.gpus?.length, p.psu]; return [need.filter(Boolean).length, need.length, 'parts']; } },
      { id: 'look', how: { key: 'use', text: T`Am PC einschalten` }, text: 'PC einschalten', doneText: 'Dein PC läuft!', check: (s) => s.flags.miningStarted },
      // CPU-Start: die erste Grafikkarte im Shop bestellen (Monitor oder B), Paket am nächsten Morgen vor der Wohnungstür, einbauen
      { id: 'gpuorder', how: { key: 'build', text: T`Shop → Grafikkarten` }, text: 'Grafikkarte bestellen', doneText: '', check: (s) => !s.flags.cpuStart || !!s.flags.gpuOrdered || !!s.flags.boughtGpu },
      { id: 'gpu', how: { key: 'use', text: T`Am PC einbauen` }, text: 'Grafikkarte einbauen', doneText: 'Die Grafikkarte schürft mit!', check: (s) => s.flags.boughtGpu },
      { id: 'sell', how: { key: 'market', text: T`Börse → Verkaufen` }, text: 'Bitcoin verkaufen', orDate: '2011-06-01', doneText: 'Erste Bitcoin verkauft!', check: (s) => s.stats.sold > 0 }, // orDate: wer nur hält, hängt nicht für immer in Kapitel 1
      { id: 'rig2', how: { key: 'build', text: T`Shop → Rigs` }, text: 'Zweiten PC bauen', orDate: '2011-06-01', doneText: 'Zwei PCs schürfen!', check: (s, h) => h.rigsAt('kinder') >= 2, progress: (s, h) => [h.rigsAt('kinder'), 2, 'n'] }, // Shop → Rigs → „Als Bausatz“ (selbst einbauen); danach stellt Deniz Kemal vor (fertig bestückt, contacts.js). orDate: ohne Einkommen kein Hängen in Kapitel 1
      { id: 'fill1', how: { key: 'build', text: T`Shop → Rigs` }, text: 'Wohnung mit PCs füllen', orDate: true, skip: true, doneText: 'Deine Wohnung ist voll!', check: (s) => !!s.full?.kinder, progress: (s, h) => [h.fill('kinder'), 1, 'fill', 'kinder'] }, // alle Plätze belegt oder Strom am Limit
      { id: 'papa1', how: { key: 'goal', text: T`Hier überweisen` }, text: 'Strom-Nachzahlung überweisen', orDate: '2011-06-01', action: { label: '2.000 $ überweisen', cost: 2000, flag: 'papa1' }, check: (s) => s.flags.papa1 }, // Flag-Name aus alten Ständen (früher: Papas Stromrechnung). orDate: dann legt Papa das Geld aus (events.js papakeller)
    ],
    waitText: 'Herr Krause räumt mit Papa über die Feiertage das Gerümpel aus dem Hobbyraum im Keller – ab Januar darfst du ihn nutzen.',
    bonus: [
      { id: 'b1top', until: '2010-12-31', from: (s) => !!s.goals.sell, text: 'Über 0,35 $ verkauft', check: (s) => (s.stats.soldMaxP || 0) >= 0.35, reward: { rel: { deniz: 1 }, xp: { trade: 40 }, text: 'Deniz: „0,40 $! Gutes Timing!“' } },
      { id: 'b1hold', from: (s) => !!s.goals.gpu, text: '2.000 Bitcoin auf einmal', check: (s) => s.wallet.BTC.ex + s.wallet.BTC.cold >= 2000, progress: (s) => [s.wallet.BTC.ex + s.wallet.BTC.cold, 2000, 'coin'], reward: { rel: { opa: 1 }, text: 'Opa sammelt ja auch Briefmarken' } },
      { id: 'b1mine', from: (s) => !!s.goals.gpu, text: '10.000 Bitcoin geschürft', check: (s) => (s.stats.coins?.BTC || 0) >= 1e4, progress: (s) => [s.stats.coins?.BTC || 0, 1e4, 'coin'], reward: { rel: { mama: 1 }, text: 'Mama: „Zehntausend? Und deine Wäsche bringst du mir trotzdem noch?“' } },
    ],
  },
  {
    title: 'Kapitel 2 – Der Hobbykeller', unlock: 'werkstatt', minDate: '2012-06-01', site: 'keller', // voller Keller: die Werkstatt sofort (Papa redet mit Herrn Öztürk), sonst ab Juni 2012
    intro: 'Das Gerümpel vom Vormieter ist raus, Papa hat den Sperrmüll gefahren. Herr Krause überlässt dir den alten Hobbyraum im Keller – für 50 $ im Monat und einen Kasten Bier zu Weihnachten. Und solange die Waschküche nebenan weiterläuft.',
    goals: [
      { id: 'openrig', how: { key: 'build', text: T`Im Keller · Shop → Rigs` }, text: 'Erstes Rig im Keller bauen', orDate: '2013-03-01', check: (s, h, g) => h.rigsAt('keller') > 0 || (s.unlocked.includes('keller') && (s.fac.keller?.objects || []).some((o) => !o.parts && g.slotLive(o))) }, // Rig mit mindestens 1 GPU – oder ein Miner (FPGA, ASIC) im Keller; spätestens im März 2013 auch so (früher half dort die Bankfrist: nicht für immer im Keller festhängen)
      // Ausbauten kennenlernen: Opas Nachtstromzähler (UPGRADES.keller nightmeter, −30 % Strom im Keller) – Knopf im Ziel oder Firmenfenster → Ausbauten
      { id: 'night', how: { key: 'company', text: T`Meine Bude → Ausbauten` }, text: 'Nachtstromzähler anklemmen', orDate: '2011-10-01', open: 'company', doneText: 'Nachtstrom: Keller-Strom −30 %', check: (s) => !!s.fac.keller?.up?.nightmeter }, // open: Knopf im Ziel-Panel öffnet die Firma; orDate: kein Muss (sonst ab Oktober 2011)
      // Abschlussziel: Papa vermietet dir die Werkstatt (450 $ im Monat), wenn sich das trägt – 30 $ Gewinn am Tag nach Strom und Miete (Tagesabschluss); spätestens ab März 2013 auch so
      { id: 'earn2', how: { key: 'company', text: T`Tagesgewinn prüfen` }, text: '30 $ Gewinn am Tag', orDate: '2013-03-01', eod: true, doneText: 'Papa hält dir die Werkstatt frei.', check: (s, h, g) => g.dailyProfit().net >= 30, progress: (s, h, g) => [g.dailyProfit().net, 30, 'usd'] },
      { id: 'fill2', how: { key: 'build', text: T`Shop → Rigs` }, text: 'Keller füllen', orDate: true, skip: true, doneText: 'Der Keller ist voll!', check: (s) => !!s.full?.keller, progress: (s, h) => [h.fill('keller'), 1, 'fill', 'keller'] }, // orDate: ab minDate auch ohne vollen Keller erledigt
    ],
    waitText: 'Papas Untermieter Zweirad Öztürk zieht erst im Sommer 2012 aus der Werkstatt aus.', // Jahreszeit statt Monat: Schwer zieht 30 Tage später um (Game.chMinDate), die Zeile davor nennt den echten Monat
    bonus: [
      ...BETRIEBSBONUS,
      { id: 'b2fuse', streak: 60, text: '60 Tage ohne Sicherungsausfall', check: (s, h, g) => s.unlocked.includes('keller') && g.jobDayOk({ kind: 'noTrip', site: 'keller' }) && (g.summary?.keller?.watt || 0) >= 3000, reward: { rel: { opa: 1 }, text: 'Opa: „Sauber verkabelt, Junge.“' } },
      { id: 'b2ltc', text: '50.000 Litecoin geschürft', check: (s) => (s.stats.coins?.LTC || 0) >= 5e4, progress: (s) => [s.stats.coins?.LTC || 0, 5e4, 'coin'], reward: { rel: { deniz: 1 }, xp: { mining: 60 }, text: 'Deniz hatte den richtigen Riecher' } },
      { id: 'b2cold', text: '100 Bitcoin in der Cold-Wallet', check: (s) => s.wallet.BTC.cold >= 100, progress: (s) => [s.wallet.BTC.cold, 100, 'coin'], reward: { rel: { mama: 1 }, text: 'Mama: „Endlich legst du mal was zurück.“' } },
    ],
  },
  {
    title: 'Kapitel 3 – Die Werkstatt', unlock: 'halle', minDate: '2015-06-01', site: 'werkstatt', // nicht mitten in den Hashpreis-Absturz 2014: wer im Sommer 2014 eine Halle füllt, verliert alles
    intro: 'Zweirad Öztürk ist ausgezogen. Papa drückt dir den Schlüssel zur Werkstatt hinterm Laden in die Hand: „450 $ im Monat, wie bei jedem anderen auch. Der Kaffee geht aufs Haus.“',
    introLost: 'Elektro Brandt gibt es nicht mehr. Herr Öztürk hat das Haus ersteigert und vermietet dir die Werkstatt hinterm alten Laden. Papa trägt die erste Kiste hinein.', // nur alte Spielstände (früheres Ereignis „ladenzu“)
    goals: [
      // Bis zu den ersten ASICs (Februar 2013): die Werkstatt mit Rigs oder FPGA-Boards in Betrieb nehmen; danach auch so erledigt (alte Stände blockiert es nicht)
      { id: 'wrigs', how: { key: 'build', text: T`Shop → Rigs` }, text: 'Drei Rigs in der Werkstatt', orDate: '2013-02-01', doneText: 'Die Werkstatt brummt!', check: (s, h) => wsRigs(s, h) >= 3, progress: (s, h) => [wsRigs(s, h), 3, 'n'] },
      // 2012 ohne Leerlauf bis zu den ASICs: ein FPGA-Board (ab Juli 2011, Fähigkeit „FPGA-Boards bedienen“, Grund: Deniz' Nachricht m10). Kein Muss: im Februar 2013 auch so erledigt
      { id: 'wfpga', how: { key: 'use', text: T`Am Board Bitstream laden` }, text: 'FPGA-Board in Betrieb nehmen', orDate: '2013-02-01', doneText: 'Das FPGA rechnet – leise und sparsam!', check: (s, h, g) => fpgaOn(s, g) },
      { id: 'asic', how: { key: 'build', text: T`Im Shop bestellen` }, text: 'Ersten ASIC-Miner kaufen', check: (s) => s.flags.boughtAsic },
      { id: 'miners20', how: { key: 'build', text: T`Im Shop bestellen` }, text: '20 ASIC-Miner betreiben', check: (s, h) => h.asics() >= 20, progress: (s, h) => [h.asics(), 20, 'n'] }, // einzeln oder im Regal; FPGAs zählen nicht (2012 viel zu teuer für ihren Ertrag)
      { id: 'gmbh', how: { key: 'goal', text: T`Hier gründen` }, text: 'Hashwerk GmbH gründen', action: { label: 'Gründen · 25.000 $', cost: 25000, flag: 'gmbh' }, check: (s) => s.flags.gmbh },
      // Vor der GoxBank-Pleite (24.02.2014, NEWS exchangeLoss): fast alles in die Cold-Wallet (Grund: Deniz' Nachricht mGox). Danach still erledigt
      { id: 'wcold', how: { key: 'market', text: T`Börse → Cold-Wallet` }, text: 'Coins in die Cold-Wallet', orDate: '2014-02-24', fixDate: true, doneText: 'Deine Coins liegen sicher.', check: (s, h, g) => { const v = g.coinValue(); return v.cold > 0 && v.coldShare >= 0.9; } },
      // 2014: GoxBank-Pleite und Hashpreis-Absturz – trägt bis zum Jahresabschluss; bei Verlust am 2. Januar 2015 still erledigt
      { id: 'wy14', how: { key: 'company', text: T`Gewinn im Betrieb prüfen` }, text: '2014 mit Gewinn abschließen', orDate: '2015-01-02', fixDate: true, doneText: '2014 im Plus – trotz GoxBank!', check: (s) => yearPlus(s, 2014) },
    ],
    waitText: 'Die alte Halle in Lindental-Nord wird erst im Sommer 2015 frei – der Vormieter zieht später aus.',
    bonus: [
      ...BETRIEBSBONUS,
      { id: 'b3cold', until: '2014-02-23', text: 'Hälfte der Coins in der Cold-Wallet', check: (s, h, g) => { const v = g.coinValue(); return v.all >= 1e4 && v.coldShare >= 0.5; }, reward: { rel: { papa: 1 }, text: 'Papa: „Wie früher bei der Sparkasse.“' } },
      { id: 'b3top', until: '2014-05-31', text: 'Über 1.000 $ verkauft', check: (s) => !!s.stats.sold1000, reward: { rel: { opa: 1 }, xp: { trade: 120 }, text: 'Opa: „Oben verkaufen. Kluger Junge.“' } },
      { id: 'b3eff', text: 'Flotte unter 2.500 J/TH', check: (s, h, g) => h.algoHash('sha256') >= 1e12 && g.fleetJTH() <= 2500, progress: (s, h, g) => [g.fleetJTH(), 2500, 'jth'], reward: { mod: [{ key: 'fail', mult: 0.95 }], xp: { hw: 80 }, text: 'Kühlere Miner: 5 % weniger Ausfälle' } },
      { id: 'b3doge', text: 'Eine Million Dogecoin geschürft', check: (s) => (s.stats.coins?.DOGE || 0) >= 1e6, progress: (s) => [s.stats.coins?.DOGE || 0, 1e6, 'coin'], reward: { rel: { deniz: 1 }, text: 'Deniz druckt Hunde-Sticker' } },
      { id: 'b3full', text: 'Werkstatt bis unters Dach voll', check: (s) => !!s.full?.werkstatt, progress: (s, h) => [h.fill('werkstatt'), 1, 'fill', 'werkstatt'], reward: { rel: { papa: 1 }, xp: { hw: 100 }, text: 'Papa: „Die Kunden fragen, warum der Laden brummt.“' } },
      { id: 'b3solar', unit: 'kWp', text: '30 kWp Solar auf der Werkstatt', check: (s) => (s.fac.werkstatt.solar || 0) >= 30, progress: (s) => [s.fac.werkstatt.solar || 0, 30, 'n'], reward: { rel: { mama: 1 }, mod: [{ key: 'elec', mult: 0.95, fac: 'werkstatt' }], text: '−5 % Strom in der Werkstatt' } },
    ],
  },
  {
    // minDate = fill4.orDate: ohne volle Halle geht es ohnehin erst im Oktober 2017 weiter, mit voller Halle früher (Game.chSkip, höchstens ein Wechsel in 30 Tagen)
    title: 'Kapitel 4 – Die Lagerhalle', unlock: 'rz', minDate: '2017-10-01', site: 'halle',
    intro: 'Die Hashwerk GmbH zieht ins Gewerbegebiet Lindental-Nord. Deniz hat sich im Büro-Container schon den Platz am Fenster gesichert.',
    goals: [
      // erst ein schneller Erfolg (Rack, 1.400 $; Grund: Deniz' Tipp t_halle), dann bestücken, dann Robi
      { id: 'rack1', how: { key: 'build', text: T`Im Shop bestellen` }, text: 'Erstes Rack aufstellen', doneText: 'Das erste Rack steht!', check: (s) => objsAll(s).some((o) => o.type === 'rack') },
      { id: 'rack12', how: { key: 'use', text: T`Am Rack bestücken` }, text: 'Ein Rack komplett bestücken', check: (s, h) => h.fullRack(), progress: (s) => [rackMax(s), 12, 'n'] }, // 12 Geräte in einem Serverrack
      { id: 'tech', how: { key: 'build', text: T`Robi im Shop bestellen` }, text: 'Robi in die Lagerhalle stellen', orDate: '2018-07-01', check: (s) => (s.fac.halle?.objects || []).some((o) => o.type === 'robi') || !!s.flags.robiGift }, // id bleibt (Spielstände); früher: Techniker einstellen. Ohne Punkte: ab Oktober 2017 bietet Deniz einen gebrauchten Robi an (events.js robigebraucht), im Notfall ab Juli 2018 auch so
      { id: 'fill4', how: { key: 'use', text: T`Freie Rackplätze bestücken` }, text: 'Lagerhalle zu 75 % auslasten', orDate: '2017-10-01', skip: true, check: (s, h) => h.use('halle') >= 0.75, progress: (s, h) => [h.use('halle'), 0.75, 'use', 'halle'] }, // volle Racks zählen ganz, halbe halb (Game.facUse); orDate: spätestens im Oktober 2017 ist das RZ trotzdem frei – mitten im Boom, nicht erst im Winter 2018
      // Zwischenziel am echten Halving (Juli 2016) – bis Runde 3 im RZ-Kapitel, wo normale Spieler 2016 noch gar nicht waren. Hinter fill4: ab 70 % Füllstand steht dort „→ RZ sofort“
      { id: 'rzhalv', how: { key: 'company', text: T`Gewinn im Betrieb prüfen` }, text: 'Halving 2016 im Plus überstehen', orDate: '2017-01-01', fixDate: true, eod: true, get doneText() { return halvQuiet ? '' : 'Halving überstanden – du bist im Plus!'; }, check: (s, h, g) => { halvQuiet = !halvPlus(s, g); return !halvQuiet || h.use('halle') >= 0.75; } }, // später angekommen: still erledigt
    ],
    waitText: 'Ein Rechenzentrum in Frankfurt wird frei. Mit voller Halle bekommst du es früher, sonst ab Oktober 2017.',
    bonus: [
      ...BETRIEBSBONUS,
      { id: 'b4bear', until: '2016-01-07', text: '2015 mit Gewinn abgeschlossen', check: (s) => { const Y = s.stats.y?.[2015]; return !!Y && Y.nw1 != null && Y.rev - Y.elec - Y.fix > 0; }, reward: { rel: { papa: 1 }, text: 'Papa: „Wer im Winter verdient, schafft alles.“' } },
      { id: 'b4plus', streak: 90, text: 'Halle 90 Tage im Plus', check: (s, h, g) => facNet(g, 'halle') > 0, reward: { mod: [{ key: 'rent', mult: 0.8, fac: 'halle' }], text: 'Der Vermieter senkt die Hallenmiete um 20 %' } },
      { id: 'b4eff', text: 'Flotte unter 150 J/TH', check: (s, h, g) => h.algoHash('sha256') >= 1e14 && g.fleetJTH() <= 150, progress: (s, h, g) => [g.fleetJTH(), 150, 'jth'], reward: { rel: { deniz: 1 }, text: 'Deniz: „Effizienz ist alles.“' } },
      { id: 'b4cover', unit: 'Geräte', text: 'Robi betreut 60 Geräte', check: (s, h, g) => devices(s, g) >= 60 && s.unlocked.some((id) => g.robiIn(id).some((b) => b.mods?.steck)), progress: (s, h, g) => [devices(s, g), 60, 'n'], reward: { mod: [{ key: 'fail', mult: 0.95 }], text: '5 % weniger Ausfälle' } },
      { id: 'b4eth', text: '500 Ethereum geschürft', check: (s) => (s.stats.coins?.ETH || 0) >= 500, progress: (s) => [s.stats.coins?.ETH || 0, 500, 'coin'], reward: { rel: { opa: 1 }, text: 'Opa: „Ether? Damit hat man früher operiert.“' } },
    ],
  },
  {
    title: 'Kapitel 5 – Das Rechenzentrum', unlock: 'fjord', minDate: '2020-06-01', site: 'rz', hard: true, // hart: eine Fjordhalle im Krypto-Winter 2018/19 (80.000 $ Miete) ruiniert fast jeden
    intro: 'Ein echtes Rechenzentrum in Frankfurt. In der Branche spricht sich herum, dass es Hashwerk gibt – sogar bei MONOLITH in Zug.',
    goals: [
      { id: 'fill5', how: { key: 'use', text: T`Freie Rackplätze bestücken` }, text: 'Rechenzentrum zu 75 % auslasten', orDate: true, skip: true, check: (s, h) => h.use('rz') >= 0.75, progress: (s, h) => [h.use('rz'), 0.75, 'use', 'rz'] }, // orDate: im Krypto-Winter 2018–2020 keine Pflicht; Norwegen trotzdem erst ab Juni 2020 (hard)
      // skip + Füllstand: der Ausbau erscheint erst, wenn das RZ zu etwa 70 % voll ist (Plätze oder Strom) – nicht schon vor dem Füllen. hard: kein vorzeitiger Umzug
      { id: 'mw6', how: { key: 'company', text: T`Anschluss ausbauen` }, text: 'Rechenzentrum auf 6 MW ausbauen', orDate: true, skip: true, check: (s) => s.fac.rz.power >= 1, progress: (s, h) => [h.fill('rz'), 1, 'fill', 'rz'] }, // im Winter keine Pflicht
      // Zwischenziele bis Norwegen (Juni 2020), an echten Ereignissen: Boom Dezember 2017, Krypto-Winter 2018, Jahr 2019 (das Halving 2016 steht seit Runde 3 in der Halle)
      { id: 'rzboom', how: { key: 'market', text: T`Börse → Verkaufen` }, text: 'Bitcoin über 10.000 $ verkaufen', orDate: '2018-03-07', fixDate: true, doneText: 'Über 10.000 $ verkauft!', check: (s) => (s.stats.soldMaxP || 0) >= 1e4 }, // echte Tageskurse über 10.000 $: 01.12.2017 bis 06.03.2018 (mit Lücken)
      // Krypto-Winter: Strom sparen mit eigener Firmware (Fähigkeit „ASIC-Firmware flashen“, Grund: Deniz' Tipp t_fw18). Kein Muss: Anfang 2020 auch so erledigt
      { id: 'rzfw', how: { key: 'use', text: T`Am ASIC flashen` }, text: 'ASIC-Firmware flashen', orDate: '2020-01-02', doneText: 'Geflasht: weniger Strom, mehr Hashrate!', check: (s) => objsAll(s).some((o) => !!o.fw) },
      { id: 'rzy19', how: { key: 'company', text: T`Gewinn im Betrieb prüfen` }, text: '2019 mit Gewinn abschließen', orDate: '2020-01-02', fixDate: true, doneText: '2019 im Plus – der Winter ist vorbei!', check: (s) => yearPlus(s, 2019) },
    ],
    waitText: 'Das Wasserkraftwerk in Sogn liefert erst ab Sommer 2020 Strom für die Fjordhalle.',
    bonus: [
      ...BETRIEBSBONUS,
      { id: 'b5y18', until: '2019-01-07', text: 'Krypto-Winter 2018 ohne Verlust', check: (s) => { const Y = s.stats.y?.[2018]; return !!Y && Y.nw1 != null && Y.rev - Y.elec - Y.fix >= 0; }, reward: { mod: [{ key: 'elec', mult: 0.95, fac: 'rz' }], text: 'Neuer Stromvertrag: −5 % Strom im RZ' } },
      { id: 'b5eff', text: 'Flotte unter 60 J/TH', check: (s, h, g) => h.algoHash('sha256') >= 5e15 && g.fleetJTH() <= 60, progress: (s, h, g) => [g.fleetJTH(), 60, 'jth'], reward: { rel: { deniz: 1 }, text: 'Deniz rahmt das Datenblatt ein' } },
      { id: 'b5fam', text: 'Familie hält zusammen', check: (s) => ['papa', 'mama', 'opa', 'deniz'].every((k) => (s.rel?.[k] || 0) >= 2), reward: { rel: { mama: 1 }, text: 'Sonntagsessen bei Brandts' } },
      { id: 'b5eth', text: '1.000 Ethereum auf einmal', check: (s) => s.wallet.ETH.ex + s.wallet.ETH.cold >= 1000, progress: (s) => [s.wallet.ETH.ex + s.wallet.ETH.cold, 1000, 'coin'], reward: { rel: { papa: 1 }, xp: { trade: 150 }, text: 'Papa versteht jetzt, was ein Token ist' } },
      { id: 'b5mw12', text: 'Rechenzentrum auf 12 MW', check: (s) => s.fac.rz.power >= 2, reward: { rel: { opa: 1 }, text: 'Opa: „Zwölf Megawatt. Ich hab mal einen Bauernhof verkabelt.“' } },
    ],
  },
  {
    title: 'Kapitel 6 – Die Fjordhalle', unlock: null, minDate: '2021-01-01', site: 'fjord', // frühester Sieg: Neujahr 2021
    intro: 'Wasserkraft, Fjordluft, 30 Megawatt. Jetzt geht es um die erste Milliarde.',
    goals: [
      // Stufen bis zur Milliarde (Vermögen), damit die Jahre in Norwegen nicht nur ein fernes Ziel haben. Wer die Milliarde schafft, hat alle Stufen – kein zusätzliches Muss
      { id: 'nw100', text: '100 Mio. $ Vermögen', doneText: 'Hundert Millionen!', check: (s, h, g) => g.netWorth() >= 1e8, progress: (s, h, g) => [g.netWorth(), 1e8, 'usd'] },
      { id: 'nw250', text: '250 Mio. $ Vermögen', doneText: 'Eine Viertelmilliarde!', check: (s, h, g) => g.netWorth() >= 2.5e8, progress: (s, h, g) => [g.netWorth(), 2.5e8, 'usd'] },
      { id: 'nw500', text: '500 Mio. $ Vermögen', doneText: 'Eine halbe Milliarde!', check: (s, h, g) => g.netWorth() >= 5e8, progress: (s, h, g) => [g.netWorth(), 5e8, 'usd'] },
      { id: 'bn1', text: 'Erste Milliarde', doneText: 'Eine Milliarde!', check: (s, h, g) => g.netWorth() >= 1e9, progress: (s, h, g) => [g.netWorth(), 1e9, 'usd'] }, // das Ziel des Spiels (Vermögen); danach freies Spiel (data/endless.js)
    ],
    // Wartedatum nur als Sperre gegen einen Sieg vor 2021; sonst stehen die Bonusziele direkt unter dem aktuellen Ziel
    waitText: 'Die Bank bestätigt die Milliarde erst mit dem Jahresabschluss im Januar 2021.',
    bonus: [
      // eh1 war bis v0.52 Pflichtziel (s.goals.eh1): wer es so schon geschafft hat, bekommt den Bonus nicht noch einmal
      { id: 'eh1', from: (s) => !s.goals?.eh1, text: '1 EH/s geschafft', check: (s, h) => h.algoHash('sha256') >= 1e18, progress: (s, h) => [h.algoHash('sha256'), 1e18, 'hash'], reward: { rel: { deniz: 1 }, text: 'Deniz: „Eine Trillion Hashes pro Sekunde!“' } },
      ...BETRIEBSBONUS,
      { id: 'b6mono', text: 'MONOLITH überholt', check: (s, h) => h.algoHash('sha256') > h.monolithHash(), progress: (s, h) => [h.algoHash('sha256'), h.monolithHash(), 'hash'], reward: { rel: { deniz: 1 }, text: 'Deniz: „Kral guckt jetzt von hinten zu.“' } }, // früher das Hauptziel
      // China-Bann (21.05.2021): die halbe Netz-Hashrate geht offline – wer jetzt aufrüstet, schürft jeden hundertsten Block (Überraschung, kein Muss für den Sieg)
      { id: 'b6china', from: (s) => s.day >= toDay('2021-05-21'), until: '2021-12-31', text: '1 % der Bitcoin-Hashrate', check: (s, h, g) => btcShare(s, h, g) >= 0.01, progress: (s, h, g) => [h.algoHash('sha256'), g.netHash('BTC') / 99, 'hash'], reward: { rel: { deniz: 1 }, xp: { mining: 200 }, text: 'Deniz: „Jeder hundertste Block ist unserer.“' } },
      { id: 'b6cold', until: '2022-11-10', text: '80 % in der Cold-Wallet', check: (s, h, g) => { const v = g.coinValue(); return v.all >= 1e6 && v.coldShare >= 0.8; }, reward: { rel: { opa: 1 }, text: 'Opa: „Börsen kommen und gehen.“' } },
      { id: 'b6mw60', text: 'Fjordhalle auf 60 MW', check: (s) => s.fac.fjord.power >= 1, reward: { rel: { papa: 1 }, text: 'Papa fliegt zum ersten Mal nach Norwegen' } },
      { id: 'b6eff', text: 'Flotte unter 30 J/TH', check: (s, h, g) => h.algoHash('sha256') >= 1e17 && g.fleetJTH() <= 30, progress: (s, h, g) => [g.fleetJTH(), 30, 'jth'], reward: { rel: { deniz: 1 }, text: 'Deniz: „Das ist Weltspitze.“' } },
      { id: 'b6full', text: 'Fjordhalle voller Container', check: (s) => !!s.full?.fjord, progress: (s, h) => [h.fill('fjord'), 1, 'fill', 'fjord'], reward: { rel: { deniz: 1 }, text: 'Deniz: „Mehr Fjord gibt es nicht.“' } },
      { id: 'b6heat', text: 'Sogn heizt mit deiner Abwärme', check: (s) => !!s.techs?.heatsale || !!s.fac.fjord?.up?.fernwaerme, reward: { rel: { mama: 1 }, text: 'Mama: „Ein ganzes Dorf warm – das ist mein Kind!“' } },
    ],
  },
];
// Standort erstmals voll (Game.checkFull): wer was dazu sagt, und wie es weitergeht
export const FULL_TALK = {
  kinder: { from: 'Mama', text: 'Ich wollte dir nur Suppe vorbeibringen – du kannst ja nicht mal mehr zum Bett laufen! Und warm ist es hier wie im Backofen.', next: 'Herr Krause gibt dir den Hobbyraum im Keller.' },
  keller: { from: 'Papa', text: 'Vor der Waschküche passt nicht mal mehr ein Wäschekorb hin, Kind, und Herr Krause guckt schon komisch. Ich red mit Herrn Öztürk wegen der Werkstatt.', next: 'Die Werkstatt hinterm Laden wartet.' },
  werkstatt: { from: 'Papa', text: 'Die Kunden fragen schon, warum der ganze Laden brummt. Hinten passt keine Kiste mehr rein.', next: 'In Lindental-Nord wird eine alte Lagerhalle frei.' },
  halle: { from: 'Deniz', text: 'Alle Rack-Plätze an der Stromschiene sind belegt. Wir brauchen ein richtiges Rechenzentrum.', next: 'In Frankfurt wird ein Rechenzentrum frei.' },
  rz: { from: 'Deniz', text: 'Frankfurt ist voll. Kaltgang, Warmgang, alles dicht. In Norwegen gibt es Wasserkraft und Platz ohne Ende.', next: 'Die Fjordhalle in Sogn ruft.' },
  fjord: { from: 'Deniz', text: 'Mehr Fjord gibt es nicht. Ab jetzt zählt nur noch, was in jedem Container steckt.', next: '' },
};
// Jahresrückblick (1. Januar): Titel je Jahr, danach Endlos-Titel
export const YEAR_TITLES = {
  2010: 'Eine Bude und ein leeres Gehäuse', 2011: 'Milchkisten und 30 Dollar', 2012: 'Das erste Halving', 2013: 'ASIC-Goldrausch', 2014: 'Die GoxBank-Pleite',
  2015: 'Der lange Winter', 2016: 'Effizienz oder Ende', 2017: 'Das Krypto-Fieber', 2018: 'Die Eiszeit', 2019: 'Tauwetter', 2020: 'Lockdown und Halving',
  2021: 'China schaltet ab', 2022: 'Merge, Energiekrise, FXT', 2023: 'Durchatmen', 2024: 'Fonds und das vierte Halving', 2025: '125.000 Dollar', 2026: 'Im Heute angekommen',
};
export function yearTitle(y) {
  if (YEAR_TITLES[y]) return YEAR_TITLES[y];
  if ((y - 2012) % 4 === 0) return `Das ${(y - 2012) / 4 + 1}. Halving`;
  return ['Ohne Landkarte', 'Neuland', 'Eigene Wege', 'Weiter, immer weiter', 'Nebel über dem Fjord', 'Das Unbekannte'][(y - 2027) % 6] || 'Ein neues Jahr';
}
// Familienzeile im Jahresrückblick: Stimmung je Beziehungsstufe (≤ −2, −1, 0, 1–2, 3–4, 5)
export const FAMILY_MOOD = {
  papa: ['Papa spricht kaum noch mit dir.', 'Papa ist ein bisschen enttäuscht.', 'Papa fragt, wann du mal wieder zum Essen kommst.', 'Papa ist stolz auf dich.', 'Papa erzählt jedem Kunden von dir.', 'Papa hat dein Logo ins Schaufenster geklebt.'],
  mama: ['Mama macht sich große Sorgen um dich.', 'Mama findet, du arbeitest zu viel.', 'Mama hofft, dass du genug schläfst.', 'Mama schickt dir jede Woche Kuchen.', 'Mama strickt dir einen Hashwerk-Schal.', 'Mama zeigt allen Nachbarinnen deine Zeitungsartikel.'],
  opa: ['Opa brummelt nur noch.', 'Opa hält das alles für Spinnerei.', 'Opa will wissen, was du da eigentlich machst.', 'Opa nickt anerkennend.', 'Opa nennt dich jetzt „Herr Ingenieur“.', 'Opa redet im Skatclub nur noch von dir.'],
  deniz: ['Deniz meldet sich gar nicht mehr.', 'Deniz ist ein bisschen sauer.', 'Deniz schickt dir Memes, wie immer.', 'Deniz ist richtig gut drauf.', 'Deniz würde für dich durchs Feuer gehen.', 'Deniz nennt Hashwerk nur noch „unser Baby“.'],
};
export const moodTier = (v) => (v <= -2 ? 0 : v < 0 ? 1 : v === 0 ? 2 : v <= 2 ? 3 : v <= 4 ? 4 : 5);

// Handy-Nachrichten. when: Datum ODER cond(state, helpers). Entfernte IDs (m8, m11, m16, m19, m28, m29: doppelt zu Ereignissen) nicht neu vergeben –
// alte Spielstände haben sie im Verlauf (der Text steht in s.messages, chat.js schlägt nur „tip“ nach)
export const MESSAGES = [
  { id: 'm0', date: '2010-10-01', from: 'Deniz', text: 'Ey, meine alte Grafikkarte schürft jetzt Bitcoin. Internetgeld, das der Rechner selbst macht!' }, // Anlernen: kommt am PC, sobald er läuft (Game.startMining)
  { id: 'm0b', date: '2010-10-01', from: 'Deniz', text: 'Den Miner hab ich dir schon draufgespielt. Deine Kiste schürft jetzt mit.' },
  { id: 'm2', date: '2010-10-09', from: 'Deniz', text: 'Tipp: Crimson-Karten minen viel schneller als Verdant. Die RHD 5770 reicht für den Anfang.' },
  { id: 'm3', cond: (s, h) => h.maxTemp() > 32, from: 'Mama', text: 'Ich hab dir vorhin die Wäsche vor die Tür gestellt. Warum ist es bei dir so warm? Und was brummt da?' },
  { id: 'm4', date: '2010-11-06', from: 'Deniz', text: '0,39 $ pro Bitcoin!! Ich glaub, ich spinne.' },
  // Grund fürs Ziel „Strom-Nachzahlung“ (papa1): Herr Krause merkt, dass zwei Rechner rund um die Uhr laufen
  { id: 'mKrause', cond: (s) => s.chapter === 0 && !!s.goals.rig2 && !s.flags.papa1, from: 'Herr Krause', text: 'Bei Ihnen brummt’s Tag und Nacht. Die Pauschale war für einen Kühlschrank, nicht für zwei Rechner. Macht 2.000 $ Nachzahlung – dann reden wir über den Hobbyraum im Keller.' },
  // Grund für die Deko im Shop: Mama findet die Bude ungemütlich
  { id: 'mDeko', cond: (s) => s.chapter <= 1 && (!!s.goals.rig2 || s.chapter === 1), from: 'Mama', text: 'Ich war vorhin kurz bei dir. Zwei Computer, aber kein einziges Bild an der Wand! Mach’s dir mal ein bisschen gemütlich – in deinem Online-Shop gibt’s doch bestimmt auch Pflanzen und Lampen.' },
  { id: 'm5w', cond: (s) => s.flags.papa1 && s.day < toDay('2011-01-01'), from: 'Herr Krause', text: 'Die Nachzahlung ist da. Respekt. Ab Januar ist der Hobbyraum im Keller Ihrer: 50 $ im Monat und zu Weihnachten ein Kasten Bier. Strom geht ab jetzt nach Zähler.' },
  { id: 'm5', cond: (s) => s.flags.papa1 && s.day >= toDay('2011-01-01') && !s.messages.some((m) => m.id === 'm5w'), from: 'Herr Krause', text: 'Die Nachzahlung ist da. Respekt. Den Hobbyraum im Keller können Sie haben: 50 $ im Monat und zu Weihnachten ein Kasten Bier. Strom geht ab jetzt nach Zähler.' },
  { id: 'm6', date: '2011-04-10', from: 'Deniz', text: 'Die Leute bauen jetzt Rigs in Milchkisten. Sieht wild aus, läuft aber.' },
  { id: 'm9', cond: (s, h) => h.facilityTripped(), from: 'Opa Heinz', text: 'Sicherung raus? Ich leg dir einen eigenen Stromkreis. Kostet aber.' },
  { id: 'm10', date: '2011-07-15', from: 'Deniz', text: 'Es gibt jetzt FPGA-Boards. Wenig Strom, viel Leistung. Aber teuer.' },
  // Werkstatt: Papa vermietet sie dir, sobald Zweirad Öztürk auszieht (Kapitel-2-Ziel earn2). m12/m12b: nur alte Spielstände (Laden gerettet)
  { id: 'm12x', cond: (s) => s.chapter === 1 && !!s.goals.openrig && !s.flags.debt && !s.flags.shopLost && s.day >= toDay('2012-06-01') && !s.messages.some((m) => m.id === 'm12w'), from: 'Papa', text: 'Die Werkstatt hinterm Laden steht leer. Willst du sie? 450 $ Miete im Monat. Zeig mir vorher, dass sich das trägt: 30 $ Gewinn am Tag.' },
  { id: 'm12w', cond: (s) => s.chapter === 1 && !!s.goals.openrig && !s.flags.debt && !s.flags.shopLost && s.day < toDay('2012-06-01'), from: 'Papa', text: 'Im Sommer 2012 wird die Werkstatt hinterm Laden frei. Willst du sie? 450 $ Miete im Monat. Zeig mir vorher 30 $ Gewinn am Tag. Und lass dich öfter blicken.' },
  { id: 'm12', cond: (s) => s.flags.debt && s.day < toDay('2012-06-01'), from: 'Papa', text: 'Der Laden ist gerettet! Wenn Zweirad Öztürk im Sommer 2012 auszieht, gehört die Werkstatt hinten dir. Wird’s dir im Keller vorher zu eng, red ich mit ihm.' },
  { id: 'm12b', cond: (s) => s.flags.debt && s.day >= toDay('2012-06-01') && !s.messages.some((m) => m.id === 'm12'), from: 'Papa', text: 'Der Laden ist gerettet! Zweirad Öztürk ist schon ausgezogen – die Werkstatt hinten gehört dir.' },
  { id: 'm13', date: '2012-11-28', from: 'Deniz', text: 'Halving! Nur noch 25 BTC pro Block. Unsere Erträge halbieren sich.' },
  // ASIC-Fenster ankündigen (nur ein Hinweis, keine Vorbestellung): wer im Februar/März 2013 kauft, kommt durch. Auf Schwer ohne Hinweis
  // ASICs: Deniz meldet sich genau an dem Tag, an dem der erste ASIC-Miner im Shop steht (FIRST_ASIC_DAY, hardware.js) – keine Vorwarnung, auf jeder Stufe.
  // Bringt zugleich die Fähigkeit „ASIC in Betrieb nehmen“ (skills.js, gleicher Tag). m14: nur alte Stände, die den früheren Dezember-Hinweis schon hatten
  { id: 'mAsic', tip: true, cond: (s) => s.day >= FIRST_ASIC_DAY && s.day < FIRST_ASIC_DAY + 40 && !s.messages.some((m) => m.id === 'm14'), from: 'Deniz', text: 'Die ersten ASICs sind im Shop! Chips nur fürs Mining, eine Kiste schafft so viel wie 100 Grafikkarten. Hinstellen, Pool-Adresse eintragen, fertig. Sind aber knapp.' },
  { id: 'm14', cond: (s) => s.day >= FIRST_ASIC_DAY && s.day < FIRST_ASIC_DAY + 40 && s.messages.some((m) => m.id === 'mAsic' && m.day < FIRST_ASIC_DAY), from: 'Deniz', text: 'Die ersten ASICs sind im Shop. Eine Kiste schafft so viel wie 100 Grafikkarten. Hinstellen, Pool-Adresse eintragen, fertig.' },
  // Grund fürs Werkstatt-Ziel „Coins in die Cold-Wallet“ (wcold): kommt mit dem Ziel, also nach der GmbH
  { id: 'mGox', cond: (s) => s.chapter === 2 && !!s.goals.gmbh && !s.goals.wcold && s.day < toDay('2014-02-07'), from: 'Deniz', text: 'GoxBank lässt sich mit Auszahlungen ewig Zeit. Ich trau denen nicht mehr. Hol deine Coins da runter, ab in die Cold-Wallet.' },
  { id: 'm15', date: '2013-11-29', from: 'Mama', text: 'Im Fernsehen reden sie über Bitcoin. Über 1.000 Dollar! Ist das dein Ding?' },
  // Papas Umzugsdarlehen (s.papaLoan, Game.repayPapa): nach zwei Jahren ohne Rate erinnert Mama sanft – keine Strafe
  { id: 'mLoan', cond: (s) => s.papaLoan?.left > 0 && s.day - Math.max(s.papaLoan.since || 0, s.papaLoan.last || 0) >= 730, from: 'Mama', text: 'Schatz, Papa hat gestern dein Umzugsgeld erwähnt. Ganz nebenbei. Kein Druck! Eine kleine Rate würde ihn aber freuen.' },
  { id: 'm17', cond: (s) => typeof s.ev?.done?.kralcard === 'number' && s.day >= s.ev.done.kralcard + 3 && s.day <= toDay('2014-05-31') && (s.flags.gmbh || s.unlocked.includes('werkstatt')), from: 'Viktor Kral', text: 'Kral hier, wegen neulich im Laden. Das Angebot steht: MONOLITH kauft kleine Betriebe. Denken Sie drüber nach.' }, // Nachtrag zur Visitenkarte (events.js kralcard), kein zweiter Erstkontakt
  { id: 'm18', cond: (s) => s.flags.gmbh, from: 'Deniz', text: 'Hashwerk GmbH! Ich kündige und steig ein. CTO? Sag ja.' },
  { id: 'm20', date: '2016-07-09', from: 'Deniz', text: 'Zweites Halving: 12,5 BTC pro Block. Nur sparsame ASICs lohnen sich noch.' },
  { id: 'mICO', cond: (s) => s.techs && s.techs.ico, from: 'Deniz', text: 'Unser ICO ist durch! Verkauf die Ethereum, bevor die Blase platzt.' },
  { id: 'm22', date: '2018-12-15', from: 'Deniz', text: 'Krypto-Winter. Und 3-GB-Karten können kein Ethereum mehr minen.' },
  { id: 'm23', date: '2019-11-30', from: 'Deniz', text: 'Monero läuft jetzt auf CPUs besser als auf Grafikkarten.' },
  { id: 'm24', date: '2020-03-13', from: 'Mama', text: 'Bleib zu Hause. Und pass auf dich auf. Soll ich dir Suppe vor die Tür stellen? Wie früher in deiner ersten Bude.' },
  { id: 'm25', date: '2020-12-10', from: 'Deniz', text: '4-GB-Karten fallen bei Ethereum raus. Auf Ethereum Classic laufen sie noch.' },
  { id: 'm26', date: '2021-05-21', from: 'Deniz', text: 'China verbietet Mining! Die halbe Welt geht offline. Mehr Blöcke für uns!', away: 'China verbietet Mining! Die halbe Welt geht offline. Mehr Blöcke für dich. Und leider auch für Kral.' }, // away: Deniz ist gerade bei MONOLITH (Game.checkMessages)
  { id: 'm30', date: '2023-08-20', from: 'Deniz', text: 'Kaspa-ASICs sind da. Auch da sind Grafikkarten jetzt raus.' },
  { id: 'm31', date: '2024-01-11', from: 'Papa', text: 'Im Radio sagen sie, es gibt jetzt Bitcoin-Fonds. Du warst echt früh dran, Kind.' },
  { id: 'm32', date: '2024-04-20', from: 'Deniz', text: 'Viertes Halving: 3,125 BTC. Jetzt zählt nur noch Effizienz.' },
  { id: 'm33', date: '2025-10-06', from: 'Opa Heinz', text: 'Fast 125.000 Dollar. Ich hab 2011 gesagt, verkauf. Gut, dass du nie auf mich hörst.' },
  { id: 'm34', cond: (s) => s.unlocked.includes('fjord'), from: 'Viktor Kral', text: 'Norwegen also. Mutig. Und teuer.' },
  // Vermögens-Stufen in Kapitel 6 (nw100/nw250/nw500): je ein Satz aus der Familie – nicht, wenn die Milliarde gleich mit dabei ist (dann kommt m35)
  { id: 'mNw100', cond: (s) => !!s.goals.nw100 && !s.goals.bn1, from: 'Papa', text: 'Hundert Millionen, Kind. Ich hab’s dreimal nachgezählt.' },
  { id: 'mNw250', cond: (s) => !!s.goals.nw250 && !s.goals.bn1, from: 'Opa Heinz', text: 'Zweihundertfünfzig Millionen. Dafür hätte ich viertausend Jahre Kabel verlegen müssen.' },
  { id: 'mNw500', cond: (s) => !!s.goals.nw500 && !s.goals.bn1, from: 'Mama', text: 'Eine halbe Milliarde! Isst du wenigstens ordentlich?' },
  { id: 'm35', cond: (s) => s.flags.won, from: 'Deniz', text: 'EINE MILLIARDE. Von deiner feuchten Bude bis hier. Wahnsinn.' },
  { id: 'm36', date: '2026-11-19', from: 'Deniz', text: 'Wir sind im Heute angekommen. Ab jetzt weiß keiner, was kommt.' },
  // ---------- Deniz-Tipps (ab Kapitel 2; tip: true – im Chat als „Tipp“ markiert) ----------
  { id: 't_gpuwait', tip: true, cond: (s) => s.chapter === 1 && s.day < FIRST_ASIC_DAY && (s.stats.pauseRun || 0) >= 30, from: 'Deniz', text: 'GPUs lohnen gerade nicht. Lass sie aus, halt die Bitcoin und spul ruhig vor.' }, // ≥ 75 % der Rigs seit 30 Tagen unrentabel pausiert (Game.progressDay)
  { id: 't_idle', tip: true, cond: (s) => s.chapter >= 1 && s.stats.idle > 0, from: 'Deniz', text: 'Ein Gerät pausiert – Strom kostet mehr, als es schürft. Anderer Coin oder verkaufen.' },
  { id: 't_hot', tip: true, cond: (s, h) => s.chapter >= 1 && h.maxTemp() > 34, from: 'Deniz', get text() { return `Über 34 Grad bei dir! Ab 38 drosseln die Karten. Lüfter gibt’s im Shop (${K('build')}).`; } },
  { id: 't_trip', tip: true, cond: (s) => s.chapter >= 1 && !!s.flags.everTripped, from: 'Deniz', get text() { return `Drück ${K('company')}: Da siehst du, was dein Anschluss schafft. Erst Strom ausbauen, dann neue Geräte.`; } },
  { id: 't_halv12', tip: true, date: '2012-10-29', from: 'Deniz', text: 'In einem Monat ist Halving: nur noch halb so viele Bitcoin pro Block. Alte, stromhungrige Karten rechnen sich danach kaum noch.' },
  { id: 't_net14', tip: true, date: '2014-06-10', from: 'Deniz', text: 'Die Netz-Hashrate verdoppelt sich alle zwei Monate. In 90 Tagen bezahlt sich so keiner. Kauf weniger, nur die sparsamsten.' },
  { id: 't_halv16', tip: true, date: '2016-06-09', from: 'Deniz', text: 'Noch 30 Tage bis zum zweiten Halving. Verkauf ineffiziente Miner jetzt, solange sie noch Geld bringen.' },
  { id: 't_halv20', tip: true, date: '2020-04-11', from: 'Deniz', text: 'In 30 Tagen halbiert sich die Belohnung wieder. Rechne nach, welche Miner das überleben – nur die sparsamen.' },
  { id: 't_halv24', tip: true, date: '2024-03-21', from: 'Deniz', text: 'Viertes Halving in 30 Tagen. Danach zählt jedes Joule pro Terahash.' },
  { id: 't_halv28', tip: true, date: '2028-03-16', from: 'Deniz', text: 'Fünftes Halving in einem Monat. Ab dann nur noch 1,5625 BTC pro Block.' },
  { id: 't_fw18', tip: true, cond: (s) => s.chapter === 4 && !!s.goals.rzboom && !s.goals.rzfw, from: 'Deniz', text: 'Flash die Miner mit eigener Firmware. Weniger Strom – das rettet uns, wenn der Kurs fällt.', away: 'Flash deine Miner mit eigener Firmware. Weniger Strom – das rettet dich, wenn der Kurs fällt. Sag Kral nicht, dass der Tipp von mir ist.' }, // Grund fürs RZ-Ziel rzfw (kommt mit dem Ziel)
  { id: 't_dag3', tip: true, date: '2018-11-15', from: 'Deniz', text: 'In einem Monat wächst die Ethereum-DAG über 3 GB. Karten mit 3 GB fallen dann raus – verkaufen oder auf Ethereum Classic stellen.' },
  { id: 't_merge', tip: true, date: '2022-08-15', from: 'Deniz', text: 'In einem Monat kommt der Merge. Danach ist Ethereum-Mining vorbei – Grafikkarten jetzt verkaufen oder umstellen.' },
  { id: 't_neg', tip: true, cond: (s) => s.chapter >= 1 && s.cash < 0, from: 'Deniz', text: 'Dein Konto ist im Minus! Die Bank nimmt dafür happige Zinsen. Verkauf ein paar Coins oder schalte unrentable Geräte ab.' },
  { id: 't_halle', tip: true, cond: (s) => s.unlocked.includes('halle'), from: 'Deniz', text: 'Willkommen in der Halle! Ein Serverrack fasst 12 Miner. Spart viel Platz am Boden.' },
  { id: 't_fjord', tip: true, cond: (s) => s.unlocked.includes('fjord'), from: 'Deniz', text: 'Fjordhalle! Ein Mining-Container fasst 200 Miner und kühlt sich selbst. Damit füllst du 30 MW.' },
];

// Nachrichten-Ticker. effect: optionale Spielwirkung
export const NEWS = [
  ['2010-10-01', 'GPU-Mining-Software jetzt öffentlich – Netz-Hashrate explodiert'],
  ['2010-11-06', 'Bitcoin erreicht 0,40 $ – Allzeithoch'],
  ['2010-11-27', 'Erster Mining-Pool geht online'],
  ['2011-02-09', 'Bitcoin erreicht erstmals Parität mit dem US-Dollar'],
  ['2011-06-08', 'Bitcoin bei fast 30 $! Medien berichten weltweit'],
  ['2011-06-19', 'GoxBank gehackt – Kurs kurzzeitig auf 1 Cent'],
  ['2011-07-01', 'FPGA-Miner kommen auf den Markt'],
  ['2011-10-07', 'Litecoin (Scrypt) startet – „Silber zum Bitcoin-Gold“'],
  ['2012-11-28', 'Erstes Halving: Blockbelohnung sinkt auf 25 BTC'],
  ['2013-02-01', 'Erste ASIC-Miner ausgeliefert: Glacier A1 mit 66 GH/s'],
  ['2013-04-10', 'Bitcoin-Blase platzt: an einem Tag von 230 $ auf 160 $'],
  ['2013-11-28', 'Bitcoin über 1.000 $!'],
  ['2013-12-06', 'Dogecoin startet – ein Hund erobert das Internet'],
  ['2014-02-24', 'GoxBank insolvent! Kunden verlieren ihre Coins', { exchangeLoss: 0.7 }],
  ['2014-04-18', 'Monero startet – Privatsphäre-Coin mit CryptoNight'],
  ['2014-09-11', 'Dogecoin führt Merged Mining mit Litecoin ein'],
  ['2015-01-14', 'Bitcoin fällt unter 180 $ – Miner geben auf'],
  ['2015-07-01', 'Hitzewelle: bis 38 °C – Miner kämpfen mit der Kühlung'],
  ['2015-07-30', 'Ethereum geht live – Smart Contracts & Ethash'],
  ['2016-06-15', 'Swarm S9 vorgestellt: 13,5 TH/s – Effizienz-Sprung'],
  ['2016-07-09', 'Zweites Halving: 12,5 BTC pro Block'],
  ['2016-07-20', 'Ethereum spaltet sich: Ethereum Classic entsteht'],
  ['2016-10-28', 'Zcash startet – erste Coins für tausende Dollar gehandelt'],
  ['2017-06-15', 'GPU-Knappheit: Miner kaufen Grafikkarten leer'],
  ['2017-07-15', 'ICO-Fieber: Start-ups sammeln Milliarden in Ethereum ein'],
  ['2017-12-17', 'Bitcoin über 19.000 $ – Krypto-Fieber weltweit'],
  ['2018-01-03', 'Ravencoin startet – ASIC-resistent'],
  ['2018-02-06', 'Crash: Bitcoin halbiert sich in sieben Wochen'],
  ['2018-07-24', 'Dürresommer: zwei Wochen Hitzewelle – Rechenzentren am Limit'],
  ['2018-12-15', 'Krypto-Winter: Bitcoin bei 3.200 $'],
  ['2019-06-26', 'Bitcoin zurück bei fast 13.000 $'],
  ['2019-07-23', 'Hitzerekord: über 40 °C in Deutschland'],
  ['2019-11-30', 'Monero wechselt auf RandomX – CPU-Mining ist zurück'],
  ['2020-03-12', 'Corona-Crash: Bitcoin fällt an einem Tag um fast 40 %'],
  ['2020-05-11', 'Drittes Halving: 6,25 BTC pro Block'],
  ['2020-12-31', 'Bitcoin schließt das Jahr bei 29.000 $'],
  ['2021-02-18', 'Hersteller drosseln Mining-Leistung neuer Karten (LHR)'],
  ['2021-04-14', 'Bitcoin bei fast 63.000 $ – Krypto-Börse geht an die Nasdaq'],
  ['2021-05-08', 'Dogecoin bei 0,70 $ – der Hund ist Milliarden wert'],
  ['2021-05-21', 'China verbietet Krypto-Mining – Hashrate bricht ein'],
  ['2021-08-15', 'GPU-Preise auf Rekordniveau: VTX 3080 für 1.600 $ gehandelt'],
  ['2021-11-07', 'Kaspa startet – ein Block pro Sekunde'],
  ['2021-11-10', 'Bitcoin-Allzeithoch am Montag: 67.560 $'],
  ['2022-05-12', 'Stablecoin-Kollaps reißt den Markt mit'],
  ['2022-07-17', 'Hitzewelle und Energiekrise: Strom so teuer wie nie'],
  ['2022-09-15', 'The Merge: Ethereum wechselt zu Proof-of-Stake – GPU-Mining endet'],
  ['2022-11-11', 'Börse FXT bricht zusammen – Milliarden Kundengelder weg', { exchangeLoss: 0.85 }],
  ['2022-12-21', 'Großer Miner „CoreHash“ insolvent – zu viele Kredite, zu wenig Hashprice'],
  ['2023-08-15', 'Kaspa-ASICs ausgeliefert – GPUs verlieren'],
  ['2024-01-11', 'US-Behörde genehmigt Spot-Bitcoin-ETFs'],
  ['2024-03-14', 'Bitcoin knackte gestern die 73.000 $'],
  ['2024-04-20', 'Viertes Halving: 3,125 BTC pro Block'],
  ['2024-12-17', 'Bitcoin über 100.000 $ – neues Rekordhoch'],
  ['2025-10-06', 'Neues Allzeithoch: Bitcoin bei fast 125.000 $'],
  ['2025-11-10', 'Zcash verzehnfacht sich – Privacy-Coins im Fokus'],
  ['2026-01-24', 'Wintersturm in den USA: Miner schalten ab, Hashrate fällt stark'],
  ['2026-02-28', 'Bitcoin schwankt um 67.000 $'],
  ['2026-11-19', 'Gegenwart erreicht – ab jetzt ist der Markt unvorhersehbar'],
].map(([d, t, effect]) => ({ day: toDay(d), text: t, effect }));

export const START_DAY = toDay('2010-10-01');

// Alte Technologien (bis 11/2026 Taste T): sind in den Fähigkeiten aufgegangen (data/skills.js TECH_MAP). Bleiben nur für alte Spielstände und die Migration.
export const TECHS = [
  { id: 'undervolt', name: 'Undervolting-Guide', icon: '🪫', date: '2010-12-01', cost: 300, desc: 'GPU-Rigs brauchen 12 % weniger Strom bei gleicher Leistung.', fx: { rigPower: 0.88 } },
  { id: 'pool', name: 'Eigener Pool-Server', icon: '🖧', date: '2011-06-01', cost: 2500, desc: 'Keine Poolgebühren mehr: +2 % Ertrag auf alles.', fx: { rev: 1.02 } },
  { id: 'dustfilter', name: 'Staubfilter & Wartungsplan', icon: '🧹', date: '2012-06-01', cost: 6000, minTier: 2, desc: '35 % weniger Ausfälle.', fx: { fail: 0.65 } },
  { id: 'firmware', name: 'Hashwerk-ASIC-Firmware', icon: '💾', date: '2016-01-01', cost: 60000, minTier: 3, desc: 'Eigene Firmware: ASICs +6 % Hashrate, −8 % Strom.', fx: { asicHash: 1.06, asicPower: 0.92 } },
  { id: 'ico', hidden: true, name: 'Eigener Coin: HashwerkToken-ICO', icon: '🪙', date: '2017-06-01', cost: 400000, minTier: 3, desc: 'Eigener Token. Käufer zahlen in Ethereum.', fx: {} }, // jetzt ein Ereignis (events.js); bleibt für alte Spielstände
  { id: 'aisle', name: 'Kalt-/Warmgang-Einhausung', icon: '🧊', date: '2017-06-01', cost: 250000, minTier: 3, desc: '+35 % Kühlleistung in allen Standorten.', fx: { cool: 1.35 } },
  { id: 'immersion', name: 'Immersionskühlung', icon: '🛢️', date: '2020-09-01', cost: 1500000, minTier: 4, desc: 'Miner baden in Kühlflüssigkeit: +10 % Hashrate (Übertakten), 30 % weniger Ausfälle.', fx: { asicHash: 1.10, fail: 0.7 } },
  { id: 'heatsale', name: 'Abwärme an Fernwärmenetz', icon: '♨️', date: '2022-01-01', cost: 3000000, minTier: 5, desc: 'Die Fjordhalle heizt das Dorf: −20 % Stromkosten in der Fjordhalle.', fx: { fjordElec: 0.8 } },
  { id: 'trading', name: 'Stromhandels-Abteilung', icon: '📉', date: '2023-06-01', cost: 8000000, minTier: 4, desc: 'Flexibler Einkauf & Abschalten bei Preisspitzen: −10 % Strom überall.', fx: { elec: 0.9 } },
  { id: 'predict', name: 'KI-Wartung (Predictive Maintenance)', icon: '🤖', date: '2024-01-01', cost: 5000000, minTier: 4, desc: 'Sensoren erkennen Defekte vorher: −50 % Ausfälle.', fx: { fail: 0.5 } },
];

// Funktionen, die nach und nach freigeschaltet werden. Anlernen (neue Spiele, Game.tutorTick): jede kommt einzeln, wenn sie gebraucht wird –
// mit Handy-Nachricht (from, msg) und einer Hinweiskarte mit der Taste, die stehen bleibt, bis man es benutzt hat (by: Aktion, die als „benutzt“ zählt).
// pseudo: nur Lektion (Schlafen, Paket, Einbau), keine eigene Taste. stale(s, g): Lektion fällt weg, wenn sie sich schon erledigt hat.
export const FEATURES = {
  // Anlernen ohne Handy: Brief auf dem Tisch, Keller, Teile, PC. Karten ganz kurz (Titel + Taste), die Erklärungen stehen in den Nachrichten am PC
  letter: { title: 'Brief lesen', key: 'E', pseudo: true, by: 'letter', text: '', stale: (s) => !!s.flags.idea || !!s.flags.miningStarted },
  walk: { title: 'Runter in den Keller', key: '', pseudo: true, by: 'cellar', text: '', stale: (s) => !!s.flags.miningStarted || !Object.keys(s.loose || {}).length },
  take: { title: 'Teile nehmen', key: 'E', pseudo: true, by: 'take', text: '', stale: (s) => !!s.flags.miningStarted || !Object.keys(s.loose || {}).length },
  pcbuild: { title: 'Teile einbauen', key: 'E', pseudo: true, text: '', stale: (s) => !!s.flags.miningStarted },
  phone: { title: 'Handy', key: 'H', text: '' }, // erst gekauft (Shop, Paket) – alte Spielstände und Spiele ohne Anlernen haben es von Anfang an
  bills: { title: 'Kontoauszug', key: '', pseudo: true, by: 'konto', text: '' }, // am PC → Bank (mit Handy: Konto)
  market: { title: 'Börse', key: 'M', by: 'market', text: '' },
  build: { title: 'Shop', key: 'B', text: '' },
  sleep: { title: T`Schlafen`, key: 'E', pseudo: true, text: '', stale: (s) => !s.orders?.length || !!s.flags.boughtGpu },
  parcel: { title: 'Paket holen', key: 'E', pseudo: true, text: '', stale: (s) => !s.parcels?.length },
  install: { title: 'Grafikkarte einbauen', key: 'E', pseudo: true, text: '', stale: (s) => !!s.flags.boughtGpu }, // als Anleitung formuliert: stimmt auch, wenn man die Nachricht erst nach dem Einbau liest
  skills: { title: 'Fähigkeiten', key: 'T', by: 'skills', text: '' },
  speed2: { title: T`Vorspulen`, key: 'Leertaste', by: 'speed2', text: '' },
  heat: { title: 'Wärmebild', key: 'I', by: 'heat', text: '', from: 'Deniz', msg: () => `Bei dir wird’s warm! Mit ${K('heat')} siehst du, wo die Hitze steht. Lüfter gibt’s im Shop.` },
  rigs: { title: 'Mehr PCs', key: 'B', by: 'build', text: '', from: 'Deniz', msg: 'Ein PC ist gut, zwei sind besser. Im Shop unter „Rigs“ gibt’s Gehäuse als Bausatz.' },
  autosell: { title: 'Auto-Verkauf', key: 'M', by: 'market', text: '', from: 'Deniz', msg: 'Keine Lust, jeden Tag selbst zu verkaufen? An der Börse geht jetzt Auto-Verkauf.' },
  speed3: { title: T`Schneller vorspulen`, key: 'Leertaste', by: 'speed3', text: '', from: 'Deniz', msg: () => T`Noch Wochen hin? Mit ${K('speed')} gehen jetzt auch lange Wartezeiten schneller rum.` },
  company: { title: 'Meine Bude', key: 'C', by: 'company', text: '', from: 'Opa Heinz', msg: () => `Noch ein paar Rechner, und die Sicherung fliegt. Drück ${K('company')}, dann leg ich dir einen eigenen Stromkreis.` },
  coins: { title: 'Mehr Coins', key: 'E', by: 'inspect', text: '', from: 'Deniz', msg: () => `Es gibt jetzt mehr als Bitcoin! Schau dir deine Rechner an (${K('use')}), da stellst du den Coin ein.` },
  cold: { title: 'Cold-Wallet', key: 'M', by: 'market', text: '', from: 'Deniz', msg: 'Lass nicht alles auf der Börse liegen! Leg deine Coins in die Cold-Wallet, da kommt kein Hacker ran.' },
  map: { title: 'Karte', key: 'K', by: 'map', text: '', from: 'Papa', msg: () => `Der Hobbyraum im Keller ist frei! Mit ${K('map')} siehst du alle deine Standorte.` },
  ranking: { title: 'Logbuch', key: 'L', by: 'ranking', text: '', from: 'Deniz', msg: () => `Ich hab dir ein Logbuch angelegt: Rangliste, Erfolge, Chronik. Drück ${K('ranking')}.` },
  loan: { title: 'Bankkredit', key: 'C', by: 'company', text: '', from: 'Papa', msg: () => `Die Bank würde dir jetzt Geld leihen. Mit Zinsen, natürlich. Steht unter ${K('company')}.` },
  buycoins: { title: 'Coins kaufen', key: 'M', by: 'market', text: '', from: 'Deniz', msg: 'An der Börse kannst du jetzt auch kaufen. Günstig rein, teuer raus. Theoretisch.' },
};
// Start ohne Handy (Anlernen): zwei Briefe auf dem Schreibtisch (World: letters.js, Game.readLetter)
export const LETTERS = {
  deniz: { from: 'Deniz', title: 'Brief von Deniz', lines: ['Hey!', 'Deine alten PC-Teile stehen unten im Keller im Regal. Hol sie hoch und bau dir was zusammen.', 'Ich meld mich am PC.', '– Deniz'] },
  papa: { from: 'Papa', title: 'Umschlag von Papa', lines: (amt) => [`${amt} fürs Erste.`, 'Zahl’s zurück, wenn du kannst. Kein Stress, keine Zinsen.', '– Papa'] },
};

// Ausbauten je Standort: einmal kaufen (cost) oder laufend bezahlen (monthly, negativ = Einnahme).
// fx: Faktoren je Standort – coolMul (Kühlung gesamt), coolAdd (W), rent, elec, cap, hash (über Game.fx(key, fac)).
// secure: Diebstahlschutz (Game.facSecure), days: läuft nach so vielen Tagen aus, cancel: kündbar, keepRent: Einmotten spart keine Miete,
// rel: Beziehungen beim Kauf, obsoleteBy: entfällt, sobald dieser Ausbau gekauft ist. Kaufpreise ≈ 10 Jahresmieten (Geld-Senke für später).
export const UPGRADES = {
  kinder: [ // die erste Bude aufmöbeln: billig, kleine Wirkung (ID skylight aus alten Ständen)
    { id: 'seal', name: 'Fenster abdichten', cost: 30, fx: { coolAdd: 200 }, eff: '+200 W Kühlung', desc: 'Schaumstoffband in die Ritzen der alten Holzfenster: Im Sommer bleibt die Hitze draußen, im Winter der Wind. Und die Tapete hört endlich auf zu flattern.' },
    { id: 'strip', name: 'Leiste mit Überspannungsschutz', cost: 25, fx: { fail: 0.8 }, eff: 'Ausfälle ×0,8', desc: 'Ersetzt die wacklige alte Leiste. Schluss mit Abstürzen, sobald im Vorderhaus jemand den Föhn anmacht.' }, // Überspannungsschutz: weniger kaputte Teile in der Wohnung (wie Staubfilter-Matten); früher +2 % Hashrate
    { id: 'skylight', name: 'Lüfter im Kippfenster', cost: 80, fx: { coolAdd: 400 }, eff: '+400 W Kühlung', desc: 'Ein Baumarkt-Ventilator, mit Pappe ins Kippfenster geklemmt, bläst die warme Luft in den Hinterhof. Die Katze von gegenüber sitzt jetzt immer davor.' },
  ],
  keller: [
    { id: 'nightmeter', name: 'Opas Nachtstromzähler', cost: 400, fx: { elec: 0.7 }, eff: 'Strom −30 % im Keller', desc: 'Der alte Zähler der Nachtspeicherheizung hängt noch im Heizungskeller. Opa klemmt die Rigs auf den Nachtstrom-Tarif.' },
    { id: 'shaft', name: 'Opas Abluftschacht', cost: 600, fx: { coolMul: 1.3 }, eff: 'Kühlung ×1,3', desc: 'Opa Heinz mauert mit Herrn Krauses Segen einen Schacht vom Heizungsraum bis über das Dach.' },
    { id: 'bars', name: 'Fenstergitter', cost: 150, secure: true, eff: 'Diebstahlschutz', desc: 'Stahlgitter vor den Kellerfenstern. Sieht nach Gefängnis aus, hält aber.' },
  ],
  werkstatt: [
    { id: 'doorvent', name: 'Rolltor-Lüftung', cost: 1500, fx: { coolMul: 1.25 }, eff: 'Kühlung ×1,25', desc: 'Lamellen im Rolltor und ein Abluftgebläse unterm Dach.' },
    { id: 'alarm', name: 'Alarmanlage', cost: 900, secure: true, eff: 'Diebstahlschutz', desc: 'Bewegungsmelder und eine Sirene, die halb Lindental weckt.' },
    { id: 'dustmat', name: 'Staubfilter-Matten', cost: 1500, from: '2012-06-01', fx: { fail: 0.8 }, eff: 'Ausfälle ×0,8', desc: 'Filtermatten vor jedem Lufteinlass. Einmal im Monat ausklopfen, fertig.' },
    { id: 'buyshop', name: 'Werkstatt von Papa kaufen', cost: 45000, fx: { rent: 0 }, rel: { papa: 1 }, eff: 'Keine Miete mehr · Papa freut sich', desc: 'Papa verkauft dir die Werkstatt. Das Geld steckt er in den Laden.', lost: { name: 'Werkstatt von Herrn Öztürk kaufen', rel: null, eff: 'Keine Miete mehr', desc: 'Herr Öztürk verkauft dir die Werkstatt hinterm alten Laden. Papa hilft beim Umschreiben der Schilder.' } },
  ],
  halle: [
    { id: 'lease5', name: '5-Jahres-Mietvertrag', cost: 4000, days: 1826, keepRent: true, obsoleteBy: 'buyhall', fx: { rent: 0.75 }, eff: 'Miete −25 % für 5 Jahre', desc: 'Lange Bindung, kleinere Miete. Einmotten spart dann aber keine Miete mehr.' },
    { id: 'guard', name: 'Wachdienst', monthly: 1200, cancel: true, secure: true, eff: 'Diebstahlschutz', desc: 'Nachts fährt ein Wachmann zweimal ums Gelände. Monatlich kündbar.' },
    { id: 'roofvent', name: 'Dachventilatoren', cost: 25000, fx: { coolMul: 1.3 }, eff: 'Kühlung ×1,3', desc: 'Sechs große Ventilatoren im Hallendach ziehen die Hitze ab.' },
    { id: 'dustmat', name: 'Staubfilter-Matten', cost: 6000, from: '2012-06-01', fx: { fail: 0.8 }, eff: 'Ausfälle ×0,8', desc: 'Filtermatten vor den Hallentoren und Racks.' },
    { id: 'aisle', name: 'Kalt-/Warmgang-Einhausung', cost: 90000, from: '2017-06-01', fx: { coolMul: 1.35 }, eff: 'Kühlung ×1,35', desc: 'Plexiglas-Türen und Dachplatten trennen kalte und warme Luft zwischen den Rack-Reihen.' },
    { id: 'buyhall', name: 'Halle kaufen', cost: 240000, fx: { rent: 0 }, eff: 'Keine Miete mehr', desc: 'Der Vermieter will in Rente. Die Halle gehört dann dir.' },
  ],
  rz: [
    { id: 'diesel', name: 'Notstromdiesel', cost: 400000, ups: true, fx: { cap: 1.1 }, eff: 'USV · +10 % Anschluss', desc: 'Ein Diesel im Hof fängt Stromausfälle ab und deckt Lastspitzen.' },
    { id: 'green', name: 'Ökostrom-Vertrag', cost: 250000, fx: { elec: 0.88 }, eff: 'Strom −12 %', desc: 'Zehn Jahre Windstrom aus der Nordsee zum Festpreis.' },
    { id: 'dustmat', name: 'Staubfilter-Matten', cost: 30000, from: '2012-06-01', fx: { fail: 0.8 }, eff: 'Ausfälle ×0,8', desc: 'Feinstaubfilter in der ganzen Klimaanlage.' },
    { id: 'aisle', name: 'Kalt-/Warmgang-Einhausung', cost: 160000, from: '2017-06-01', fx: { coolMul: 1.35 }, eff: 'Kühlung ×1,35', desc: 'Der Doppelboden bekommt endlich dichte Kaltgänge.' },
    { id: 'immersion', name: 'Immersionsbecken', cost: 1200000, skill: 'immersion', imm: true, fx: { fail: 0.7 }, eff: 'Ausfälle ×0,7 · Turbo +12 %', desc: 'Die Miner baden in Kühlflüssigkeit. Mit Turbo takten sie höher, ohne sich kaputtzuheizen.' },
    { id: 'buyrz', name: 'Rechenzentrum kaufen', cost: 3600000, fx: { rent: 0 }, eff: 'Keine Miete mehr', desc: 'Der Betreiber zieht nach Amsterdam und verkauft das Gebäude.' },
  ],
  fjord: [
    { id: 'icechim', name: 'Eiskamin', cost: 1500000, fx: { coolMul: 1.2, hash: 1.03 }, eff: 'Kühlung ×1,2 · +3 % Hashrate', desc: 'Ein Schacht saugt Gletscherluft an. Die Miner takten etwas höher.' },
    { id: 'salmon', name: 'Lachszucht mit Abwärme', cost: 2500000, monthly: -60000, eff: '+60.000 $/Monat', desc: 'Die Abwärme hält die Becken der Lachszucht nebenan warm. Die zahlt dafür.' },
    { id: 'dustmat', name: 'Staubfilter-Matten', cost: 60000, from: '2012-06-01', fx: { fail: 0.8 }, eff: 'Ausfälle ×0,8', desc: 'Filter vor jedem Container – der Fjordwind bringt Salz und Sand.' },
    { id: 'immersion', name: 'Immersionsbecken', cost: 2500000, skill: 'immersion', imm: true, fx: { fail: 0.7 }, eff: 'Ausfälle ×0,7 · Turbo +12 %', desc: 'Tauchbecken für die Container-Miner. Mit Turbo takten sie höher, ohne sich kaputtzuheizen.' },
    { id: 'fernwaerme', name: 'Fernwärme Sogn', cost: 3000000, from: '2022-01-01', skill: 'abwaerme', fx: { elec: 0.8 }, eff: 'Strom −20 % · das Dorf heizt mit', desc: 'Wärmetauscher und eine Leitung ins Dorf: Schwimmbad, Schule und Fischfabrik heizen mit deiner Abwärme.' },
    { id: 'buyfjord', name: 'Fjordhalle kaufen', cost: 9600000, fx: { rent: 0 }, eff: 'Keine Miete mehr', desc: 'Die Gemeinde Sogn verkauft dir die Halle samt Kai.' },
    { id: 'hydro', name: 'Anteil am Wasserkraftwerk', cost: 30000000, fx: { elec: 0.6 }, eff: 'Strom −40 % in der Fjordhalle', desc: 'Ein Drittel des Kraftwerks gehört dann Hashwerk. Strom fast zum Selbstkostenpreis.' },
  ],
};

// Schwierigkeitsgrade (Faktoren über Game.diff(key)); cash: Papas Umzugsdarlehen = Startgeld (s.papaLoan). IDs bleiben (Spielstände speichern sie)
// Ertrag und Coins sind auf jeder Stufe gleich (kein rev-Faktor mehr). Entspannt hilft über Geld und Glück: papa = Faktor auf Papas Grenze (Game.papaMax, 5.000 $ → 8.000 $),
// hw = Shop-Preise, wear = Ausfälle, badEvents = Pech-Ereignisse (events.js bad: true), monolith = nur Krals Hashrate (Rangliste)
export const DIFFICULTY = {
  easy: { name: 'Entspannt', desc: 'Papa hilft mehr, alles billiger, weniger Pech.', cash: 1500, papa: 1.6, wear: 0.5, dispo: 0.5, exLoss: 0.5, badEvents: 0.6, hw: 0.9, elec: 0.75, monolith: 0.8 },
  normal: { name: 'Normal', desc: 'So ist das Spiel gedacht.', cash: 1000, wear: 1, dispo: 1, exLoss: 1, badEvents: 1, hw: 1 },
  // Schwer trifft auch den Halte-Weg (Runde 3): fee = Faktor Börsengebühr (1,5 % → 2 %), loanCoin = Faktor Coin-Anteil am Kreditrahmen (25 % → 15 %),
  // moveDays = Umzüge und Ausweich-Daten der Ziele so viele Tage später (Game.diffAdd), exLoss = Börsenpleiten härter (Cold-Wallet schützt weiter)
  hard: { name: 'Schwer', desc: 'Teurer Strom, höhere Gebühren, mehr Pech. Neue Standorte erst einen Monat später.', cash: 1000, wear: 1.3, dispo: 1.5, exLoss: 1.5, badEvents: 1.3, hw: 1, elec: 1.2, fee: 4 / 3, loanCoin: 0.6, moveDays: 30 },
};
