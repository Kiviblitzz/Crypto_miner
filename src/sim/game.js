// Spielzustand + tägliche Simulation (Mining, Strom, Hitze, Defekte, Markt, Story)
import { COINS, COIN } from '../data/coins.js';
import { PLACEABLE, PART, PLACEABLES, PARTS, GPUS, FIRST_ASIC_DAY } from '../data/hardware.js';
import { FACILITIES, FACILITY, CHAPTERS, ERSTE_SCHRITTE, MESSAGES, NEWS, START_DAY, TECHS } from '../data/world.js'; // TECHS: nur noch für alte Spielstände
import { EVENTS, EVENT, REL_PERK } from '../data/events.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { UPGRADES, DIFFICULTY, FULL_TALK, FEATURES } from '../data/world.js';
import { ROLES, TRAITS, FIRST, LAST, STAFF_ROLES } from '../data/staff.js';
import { BANK_EVENTS } from '../data/events_bank.js';
import { BILL_EVENTS, BILL_GRACE, LANDLORD, SUPPLIER, PAPA_LOAN_MSG, PAPA_THANKS, PAPA_DONE, monthName } from '../data/bills.js';
import { CONTACT, CONTACTS, READY_BY, FEE_TIERS } from '../data/contacts.js';
import { FUTURE, futureModel, ENDLESS_GOALS, EGOAL, ENDLESS_NEWS } from '../data/endless.js';
import { BTC_HASH, POWER_HOUSEHOLD, GPU_BOOM, MONOLITH_SHARE, DAG_AET, DAG_AEC, seasonOffset, noise, toDay, BTC_PRICE, curve, HALVINGS, BTC_REWARD } from '../data/history.js';
import { ZUSTAND_METHODS, conditionStage, insertMiner } from './zustand.js';
import { BETRIEB_METHODS } from './betrieb.js';
import { STROMKREIS_METHODS, loadRatio } from './stromkreis.js';
import { HYDRO } from '../data/strom.js';
import { THERMIK_METHODS, inletCell, intakeMap, placementScore, heatThrottle, hourOffset, chipTemp, HEAT_LIMIT, HEAT_RESTART } from './thermik.js';
import { T } from '../i18n/index.js';
import { SKILL_METHODS, migrateSkills, skEmpty } from './skills.js'; // Fähigkeiten 2.0: Handgriffe statt Prozent-Boni
import { XP_POT, BIOSMOD } from '../data/skills.js';
import { HOME_EVENTS } from '../data/papa.js';
import { PAPA_METHODS } from './papa.js'; // Papas Miner (Neben-Quest) und Umzug ins Zimmer über dem Laden
import { JOB_METHODS, JOB_EVENTS, migrateJobs, jobsEmpty } from './jobs.js'; // Aufträge von Leuten in ruhigen Phasen (Daten: src/data/auftraege.js)
import { GERAETE_METHODS } from './skills_geraete.js'; // Pool/Solo, Vermieten, Dual-Mining, Heizungs-Miner
import { EINKAUF_METHODS, migrateEinkauf, ekEmpty } from './skills_einkauf.js'; // Lager, Vorbestellen, Gebrauchtmarkt, Serienbau, FPGA-Bausatz
import { STROM_METHODS } from './skills_strom.js'; // Stromtarif, Elektrik mit Opa, Sensoren, Fensterabluft, Hydro-Kühlkreislauf (Ereignis mama_tarif meldet sich dort selbst an)
for (const e of [...BANK_EVENTS, ...BILL_EVENTS, ...HOME_EVENTS, ...JOB_EVENTS]) if (!EVENT[e.id]) { EVENTS.push(e); EVENT[e.id] = e; } // Bankgespräch (Game.dispoDay), Mahnung (Game.billsDay), Umzug (Game.papaDay), Aufträge (Game.jobsDay)

const STARTER_GPU = 'rhd5770'; // erste Karte im Shop: ~108 W, passt zu Papas altem 400-W-Netzteil
const LAST_DATA_DAY = BTC_PRICE.lastDay;
const FREE_POWER_END = toDay('2011-03-01'); // bis dahin steckt der Strom der Wohnung in der Pauschale der Warmmiete – dann sieht Herr Krause die Abrechnung
export const SAVE_KEY = 'hashwerk-save-v1';
export const PHONE = { name: 'Nexo T2', price: 149, desc: 'Touchscreen, Kamera, Messenger. Ziemlich schick.' }; // Handy aus dem Shop (Anlernen ohne Handy, Game.orderPhone)
const DEFAULT_AUTOSELL = 0.8;
const LESSON_DAYS = 5; // Anlernen: so viele Spieltage hat eine Lektion, ehe die nächste kommt
const CALENDAR_EVENT_DELAY = 14; // Spieltage ab dem Vormerken
const monthDays = (day) => { const d = new Date(day * 864e5); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); }; // Tage im Monat des Tages
const round2 = (v) => Math.round(v * 100) / 100;
const isoPlus = (iso, n) => (n && typeof iso === 'string' ? new Date((toDay(iso) + n) * 864e5).toISOString().slice(0, 10) : iso); // Datum (JJJJ-MM-TT) + n Tage
const FAC_TO = { keller: 'in den Keller', werkstatt: 'in die Werkstatt', halle: 'in die Halle', rz: 'ins Rechenzentrum', fjord: 'in die Fjordhalle' }; // Richtung für Nachrichten
const CH_GAP = 30; // höchstens ein Kapitelwechsel in so vielen Tagen (ab Kapitel 2)
export const DELIVERY_TIME = 7 / 24;
export const SEC_PER_DAY = [Infinity, 86400, 1440, 24, 4, 0.5, 0.12];

export function waitSpeed(days, max, gpu) {
  if (max < 3) return 1;
  if (!Number.isFinite(days)) return Math.min(max, gpu ? 4 : 3);
  if (days > 30) return Math.min(max, 5);
  let best = 3, distance = Infinity;
  for (let level = 3; level <= Math.min(max, 5); level++) {
    const seconds = days * SEC_PER_DAY[level];
    const outside = Math.max(0, 5 - seconds, seconds - 20);
    if (outside < distance) { best = level; distance = outside; }
  }
  return best;
}
const FAC_THE = { keller: 'der Keller', werkstatt: 'die Werkstatt', halle: 'die Halle', rz: 'das Rechenzentrum', fjord: 'die Fjordhalle' }, FAC_PRON = { keller: 'ihn', werkstatt: 'sie', halle: 'sie', rz: 'es', fjord: 'sie' }, FAC_IN = { keller: 'im Keller', werkstatt: 'in der Werkstatt', halle: 'in der Halle', rz: 'im Rechenzentrum', fjord: 'in der Fjordhalle' }; // Bank-Nachricht: „die Werkstatt bleibt eingemottet … fahr sie wieder an“
const PAPA_MAX = 5000; // Papas Darlehen höchstens (Startgeld + ausgelegte Rechnungen), dann hilft er nicht mehr – Entspannt mehr (Game.papaMax, DIFFICULTY.papa)
export const BUILD_FEE = 0.1; // Montageaufschlag für fertig montierte PCs/Rigs (Neukunde; Stammkunden zahlen weniger: FEE_TIERS in contacts.js)

const RELEASES = [...PLACEABLES, ...PARTS].filter((it) => it.releaseDay > START_DAY && (it.kind === 'device' || it.kind === 'rig' || it.type));
const BASE_EFF = Math.min(...PLACEABLES.filter((p) => p.kind === 'device' && p.algo === 'sha256').map((p) => p.watt / (p.hash / 1e12))); // bestes J/TH bei Datenende
const fmtHashS = (h, a) => fmtHash(h, a);
// Direkte Betriebsschritte können der Anzeigeuhr voraus sein.
const minedFraction = s => Math.min(1, Math.max(0, s.frac || 0, (s.opsHours || 0) / 24));
const curveSolar = curve([['2010-01', 3200], ['2013-01', 1900], ['2016-01', 1500], ['2020-01', 1100], ['2023-01', 1000], ['2026-01', 750]], { log: false });
function rnd(seed) { const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

const schrittFeatures = new Set(ERSTE_SCHRITTE.flatMap(step => step.unlock || []));
const startBonus = { id: 'ersteSchritte', text: T`Erste Schritte geschafft`, reward: { xp: { trade: 25 }, text: T`+25 Erfahrung` } };

// Für Deniz bleiben zwei Plätze frei, bis er vom laufenden PC schreibt.
function startpostVoll(s) {
  if (!s.flags.tutor || !s.learn?.mitWelt || s.learn.abgeschlossen || s.stats.sold > 0) return false;
  const reserviert = ['m0', 'm0b'].filter(id => !s.messages.some(m => m.id === id)).length;
  return reserviert + s.messages.filter(m => !m.read).length >= 3;
}

function zustellen(g, m) {
  if (m.id !== 'm0' && m.id !== 'm0b' && startpostVoll(g.s)) (g.s.learn.post ||= []).push(m);
  else { g.s.messages.push(m); g.emit('message', m); }
}

export class Game {
  constructor() {
    this.listeners = {};
    this.on('vorspulen', on => {
      this.waitStart = on ? { state: this.s, goals: { ...this.s.goals }, chapter: this.s.chapter, jobs: this.s.jobs?.on.map(j => j.id) || [] } : null;
    });
    this.on('offer', () => { this.offerState = this.s; });
    this.newGame();
  }

  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, ...a) { (this.listeners[ev] || []).forEach((f) => f(...a)); }

  newGame(diff = 'normal') {
    const s = {
      version: 1, opsVersion: 1, inc: [], opsHours: 0.83 * 24, day: START_DAY, frac: 0.83, cash: 300, nextUid: 1,
      wallet: Object.fromEntries(COINS.map((c) => [c.id, { ex: 0, cold: 0 }])),
      autoSell: Object.fromEntries(COINS.map((c) => [c.id, DEFAULT_AUTOSELL])),
      trades: [],
      payoutCold: false,
      unlocked: ['kinder'], current: 'kinder',
      fac: Object.fromEntries(FACILITIES.map((f) => [f.id, { power: 0, lastw: false, breakers: [], tripped: false, temp: 21, objects: [] }])),
      staff: { tech: 0 },
      chapter: 0, goals: {}, flags: { tempo6: true }, messages: [], newsIdx: 0, ticker: [],
      stats: { minedUSD: 0, sold: 0, soldAuto: 0, spentHW: 0, elec: 0, history: [] },
      endless: null, lastNet: {},
      feat: { phone: 1 },
      ev: { done: {}, open: null, log: [], later: [], last: 0 }, rel: { papa: 0, mama: 0, opa: 0, deniz: 0 }, mods: [], ach: {},
      full: {}, // Standort erstmals voll: Tag (Story-Moment, Kapitelziele)
      bag: {}, lastBuild: null, // Teile-Lager {Teil-ID: Anzahl}, zuletzt gekaufter Build
      contacts: {}, since: {}, // Geschäftskontakte (fertig montierte Hardware, src/data/contacts.js), Tag der Standort-Übernahme
    };
    Object.assign(s, { futureHW: [], netEff: 1, egoals: { done: {}, st: {}, cur: null }, fin: {}, ngPlus: 0, enews: {} }); // Endlosmodus & Finale
    this.registerFutureHW([]);
    for (const c of COINS) s.autoSell[c.id] = 0;
    this.initProgress(s);
    this.s = s;
    this.cache = {}; this.summary = {}; this.broke = null;
    this.initEcon(diff);
    // Startgeld = Papas Umzugsdarlehen: ohne Frist und Zinsen, zurückzahlen über Papas Kontakt im Handy (repayPapa). Miete und Strom kommen monatlich (s.bills)
    s.papaLoan = { total: s.cash, left: s.cash, paid: 0, since: START_DAY, last: 0 }; s.bills = { acc: null, open: null, hist: [] };
    s.messages.push({ id: 'm0p', day: START_DAY, from: 'Papa', text: PAPA_LOAN_MSG(s.cash), read: true });
    for (const id of ['m0', 'm0b']) { const m = MESSAGES.find((x) => x.id === id); if (m) s.messages.push({ id, day: START_DAY, from: m.from, text: m.text, read: true }); } // Deniz' Bitcoin-Idee (Anlernen: erst nach kurzer Zeit, denizIdea)
    // Start: leeres Gehäuse – den ersten Mining-PC baut der Spieler selbst zusammen.
    // Im Keller liegen nur die billigsten Teile (ohne Grafikkarte): erst CPU-Mining, die erste Grafikkarte bestellt man im Shop
    s.loose = { mobo: 'h55', cpu: 'cel33', psu: 'psu400' }; s.looseN = 3; s.inv = [];
    s.flags.cpuStart = 1; s.flags.parcels = 1; // Paket-Modus: Bestelltes kommt am nächsten Morgen vor die Wohnungstür (bis zur Werkstatt)
    s.orders = []; s.parcels = []; s.unpacked = []; s.nextParcel = 0;
    s.sk = skEmpty(); for (const id of ['bauen', 'cpustart']) { s.sk.known[id] = START_DAY; s.sk.src[id] = 'msg'; } // Deniz am ersten Tag (m0)
    s.keep = {}; s.talk = { last: {}, week: {}, joy: {}, got: {}, seen: {}, line: {} }; // Fundstücke, Gespräche (src/data/story.js)
    s.jobs = jobsEmpty(START_DAY); // Aufträge (src/sim/jobs.js)
    s.ek = ekEmpty(); // Einkauf: Vorbestellungen, Gebrauchtmarkt, Vorlagen (src/sim/skills_einkauf.js)
    const pc = this.addObject('kinder', 'tower', 1.75, 0.75, 0, { mobo: null, cpu: null, psu: null, gpus: [] }, true);
    pc.mode = 'off'; pc.os = 'xp'; // Einschalten erst, wenn alle Teile drin sind; auf der alten Platte ist noch Papas Windows XP
    while (s.newsIdx < NEWS.length && NEWS[s.newsIdx].day < s.day) s.newsIdx++;
    this.dayUpdate(true);
  }

  // ---------- Speichern / Laden ----------
  // Mit this.store (src/sim/saves.js, im Spiel über main.js): Plätze, Autosave-Rotation, Prüfsumme. Ohne (Node-Tests): der alte Einzelstand in localStorage.
  // why: Anlass fürs Autosave (month = Monatswechsel, gedrosselt; ngplus = Neues Spiel+ bleibt auf seinem Platz)
  save(why) { if (this.store) return this.store.save(this, why); try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.s)); return true; } catch (e) { return false; } }
  hasSave() { if (this.store) return this.store.hasAny(); try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
  saveInfo() { if (this.store) { const e = this.store.latest(); return e ? { day: e.day, cash: e.cash, site: e.site } : null; } try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s ? { day: s.day, cash: s.cash, sites: s.unlocked.length } : null; } catch (e) { return null; } }
  // src: Zustand oder JSON-Text (SaveStore.loadInto); ohne: der alte Einzelstand aus localStorage
  load(src) {
    const prev = { s: this.s, cache: this.cache, summary: this.summary }; // bei Fehler zurück zum laufenden Spiel
    try {
      const raw = src ?? localStorage.getItem(SAVE_KEY); if (!raw) return false;
      const s = typeof raw === 'string' ? JSON.parse(raw) : raw; if (!s || s.version !== 1) return false;
      s.fac ||= {}; s.wallet ||= {}; s.autoSell ||= {}; s.lastNet ||= {};
      s.futureHW = Array.isArray(s.futureHW) ? s.futureHW.filter((it) => it?.id && it.hash > 0 && it.watt > 0) : []; this.registerFutureHW(s.futureHW); // Zukunfts-Miner vor dem Aussortieren unbekannter Geräte eintragen
      for (const f of FACILITIES) s.fac[f.id] ||= { power: 0, tripped: false, temp: 21, objects: [] };
      // Alte Spielstände: Parodie-Kürzel auf echte Coins umstellen
      const MIG = { SLV: 'LTC', WUF: 'DOGE', SHD: 'XMR', AET: 'ETH', AEC: 'ETC', ZRP: 'ZEC', CRV: 'RVN', KSK: 'KAS' };
      for (const [o, n] of Object.entries(MIG)) {
        if (s.wallet[o]) { s.wallet[n] = s.wallet[o]; delete s.wallet[o]; }
        if (s.autoSell[o] != null) { s.autoSell[n] = s.autoSell[o]; delete s.autoSell[o]; }
        if (s.stats?.coins?.[o] != null) { s.stats.coins[n] = s.stats.coins[o]; delete s.stats.coins[o]; }
        if (s.endless?.[o]) { s.endless[n] = s.endless[o]; delete s.endless[o]; }
        if (s.lastNet[o] != null) { s.lastNet[n] = s.lastNet[o]; delete s.lastNet[o]; }
        for (const f of Object.values(s.fac)) for (const ob of f.objects || []) if (ob.coin === o) ob.coin = n;
      }
      // Unbekannte Objekte und Teile (z. B. aus anderen Spielversionen) aussortieren statt abzustürzen
      for (const f of Object.values(s.fac)) {
        f.objects = (f.objects || []).filter((ob) => ob && PLACEABLE[ob.type]);
        for (const ob of f.objects) {
          if (ob.coin !== 'auto' && !COIN[ob.coin]) ob.coin = 'auto';
          if (PLACEABLE[ob.type].kind === 'rig') { ob.parts ||= { mobo: null, cpu: null, psu: null, gpus: [] }; for (const k of ['mobo', 'cpu', 'psu']) if (ob.parts[k] && !PART[ob.parts[k]]) ob.parts[k] = null; ob.parts.gpus = (ob.parts.gpus || []).filter((id) => PART[id]); }
          if (PLACEABLE[ob.type].kind === 'holder') ob.items = (ob.items || []).filter((it) => it && PLACEABLE[it.id]);
        }
      }
      s.unlocked = (s.unlocked || ['kinder']).filter((id) => FACILITY[id]); if (!s.unlocked.length) s.unlocked = ['kinder'];
      if (!s.unlocked.includes(s.current)) s.current = s.unlocked[0];
      if (s.endless) for (const c of COINS) s.endless[c.id] ||= { p: 1, h: 1 };
      s.staff ||= { tech: 0 }; s.goals ||= {}; s.ticker ||= [];
      s.messages = Array.isArray(s.messages)
        ? s.messages.filter((m) => m && typeof m === 'object' && typeof m.from === 'string' && m.from.trim() !== '')
        : [];
      if (!Number.isFinite(s.cash)) s.cash = 0;
      for (const c of COINS) { s.wallet[c.id] ||= { ex: 0, cold: 0 }; if (s.autoSell[c.id] == null) s.autoSell[c.id] = DEFAULT_AUTOSELL; }
      s.ev ||= { done: {}, open: null, log: [], later: [], last: 0 }; s.ev.done ||= {}; s.ev.log ||= []; s.ev.later ||= [];
      s.ev.later = s.ev.later.filter((l) => l && EVENT[l.id]); // entfallene Ereignisse (z. B. ICO-Kette ico/icoreg) nicht mehr nachreichen; ein offenes räumt migrateBills ab, Ether und Flags bleiben
      s.rel ||= { papa: 0, mama: 0, opa: 0, deniz: 0 }; s.mods ||= []; s.ach ||= {}; s.flags ||= {};
      if (!s.flags.tempo6) { s.speed = { 0: 0, 1: 4, 2: 4, 3: 5, 4: 6 }[s.speed] ?? 4; s.flags.tempo6 = true; } // Tempo neu: 1 = Echtzeit; alte Stufen auf die passenden neuen
      s.stats ||= { minedUSD: 0, sold: 0, spentHW: 0, elec: 0, history: [] }; s.stats.history ||= [];
      if (s.flags.tutor) {
        const L = s.learn ||= { done: {}, q: [], cur: null, day: s.day };
        L.done ||= {}; L.q = (L.q || []).filter(f => !schrittFeatures.has(f));
        if (schrittFeatures.has(L.cur)) L.cur = null;
        if (schrittFeatures.has(L.back)) L.back = null;
        if (L.blick == null) {
          L.mitWelt = true;
          const amTisch = s.letters?.deniz || s.letters?.papa || s.flags.idea || s.flags.miningStarted || !s.letters;
          L.blick = amTisch ? 60 : 0; L.amTisch = !!amTisch;
          L.teileOben = !!(s.flags.pcBuilt || s.flags.miningStarted || (s.inv?.length && s.inv.length < s.looseN && !Object.keys(s.loose || {}).length));
          if (s.flags.gpuOrdered || s.flags.boughtGpu) L.done.market = s.day;
          if (s.stats.sold > 0 || s.chapter > 0) L.abgeschlossen = true;
        }
      }
      this.migrateBills(s); // Monatsabrechnung, Papas Darlehen, entfallene Bankfrist
      s.futureHW ||= []; s.netEff ||= 1; s.egoals ||= { done: {}, st: {}, cur: null }; s.egoals.done ||= {}; s.egoals.st ||= {}; s.fin ||= {}; s.ngPlus ||= 0; s.enews ||= {};
      s.keep ||= {}; s.talk ||= { last: {}, week: {}, joy: {}, got: {}, seen: {}, line: {} };
      migrateJobs(s); // Aufträge: alte Stände bekommen einen leeren Zustand (erstes Angebot frühestens nach JOB_GAP Tagen)
      this.initProgress(s);
      this.migrateEcon(s);
      if (s.goals.rigs8 && s.goals.night === undefined) s.goals.night = 'date'; // alte Stände: früheres Kapitel-2-Ziel „8 Rigs“ zählt für den Nachtstromzähler
      { // Story-Nachrichten, die der alte Stand nicht kennt, deren Moment aber vorbei ist: still als bekannt merken (old: nicht im Chat), statt sie nachträglich zu schicken
        const known = (id) => s.messages.some((m) => m.id === id), quiet = (id) => { const m = MESSAGES.find((x) => x.id === id); if (m && !known(id)) s.messages.push({ id, day: s.day, from: m.from, text: m.text, read: true, old: true }); };
        if (s.chapter === 1) quiet('mDeko'); // Mamas Deko-Nachricht kam erst später dazu: im Keller nicht mehr nachreichen (schaltet die Deko trotzdem frei, UI.decorOk)
        if (known('m5')) quiet('m5w'); // Herr Krause hat die Nachzahlung schon bestätigt (m5) – die neue Fassung vor Januar 2011 (m5w) nicht doppelt
      }
      const oldFull = !s.full; s.full ||= {};
      s.bag ||= {}; for (const id of Object.keys(s.bag)) if (!PART[id] || !(s.bag[id] > 0)) delete s.bag[id]; if (s.lastBuild && !PLACEABLE[s.lastBuild.type]) s.lastBuild = null;
      this.migrateParcels(s); // Bestellungen, Pakete, Bestand „zum Aufstellen“ (alte Stände: leer, Paket-Modus aus)
      this.papaMigrate(s); // Papas Miner, Umzug (alte Stände: Quest und Angebot kommen ganz normal)
      migrateSkills(s); // Fähigkeiten 2.0: alte EP → Punkte, Techniken → Fähigkeiten/Ausbauten, Geräte mit Betriebssystem (src/sim/skills.js)
      migrateEinkauf(s); // Einkauf: Vorbestellungen, Vorlagen, Gebrauchtmarkt (alte Stände: leer, src/sim/skills_einkauf.js)
      s.since ||= {}; const oldContacts = !s.contacts || typeof s.contacts !== 'object'; if (oldContacts) s.contacts = {};
      for (const id of Object.keys(s.contacts)) { const c = s.contacts[id]; if (!CONTACT[id] || !c || typeof c !== 'object') delete s.contacts[id]; else { c.met = +c.met || 0; c.on = +c.on || 0; c.n = Math.max(0, +c.n || 0); } }
      if (oldContacts) this.migrateContacts(s); // alte Stände: Kontakte, die man nach dem Spielstand schon hätte, still freischalten
      this.migrateOps(s);
      this.s = s; this.cache = {}; this.summary = {}; this.broke = null;
      if (s.flags.tutor && s.flags.miningStarted && !s.learn.abgeschlossen && !s.bonus.ersteSchritte) this.pcIdea();
      this.robiMigrate(); // keine Techniker mehr: alte Stände bekommen einen Robi samt Station (src/sim/skills.js)
      if (oldFull) { this.summary = {}; for (const id of s.unlocked) this.summary[id] = this.facSummary(id); this.checkFull(true); } // alte Stände: schon volle Standorte ohne Story-Moment merken
      this.achQuiet = true; try { this.dayUpdate(true); } finally { this.achQuiet = false; } // alter Stand: schon Erreichtes still eintragen, danach kommen Erfolge sofort
      this.skPayout(); return true; // skPayout: alte Stände einmal Geld statt Prozent-Übergang
    } catch (e) {
      console.warn(e); this.registerFutureHW(prev.s?.futureHW || []);
      if (this.s !== prev.s) { this.s = prev.s; this.cache = prev.cache; this.summary = prev.summary; try { this.dayUpdate(true); } catch (e2) { /* alter Stand bleibt */ } }
      return false;
    }
  }

  // ---------- Technologien ----------
  // Faktoren aus Ereignissen (s.mods), Schwierigkeit, Personal, Ausbauten, Beziehungen. Techniken und Fähigkeiten wirken nur noch über Handgriffe am Gerät (src/sim/skills.js)
  fx(key, facId = null) { let m = this.fxExt(key, facId);
    for (const md of this.s.mods || []) if (md.key === key && (!md.fac || md.fac === facId) && this.s.day < md.until) m *= md.mult; return m * this.relFx(key, facId) * (key === 'monolith' ? this.diff(key) : 1); } // Schwierigkeit wirkt nie auf den Ertrag (Entspannt ohne Coin-Bonus), nur auf Krals Hashrate
  // Beziehungen ab Stufe 3 wirken (Texte: REL_PERK in events.js; Opa: siehe powerCost)
  relFx(key, facId) {
    const r = this.s.rel; if (!r) return 1;
    if (key === 'rent' && facId === 'werkstatt' && r.papa >= 3 && !this.s.flags.shopLost) return 0; // Papa: keine Werkstattmiete
    if (key === 'repair' && r.papa >= 3 && this.s.flags.shopLost) return 0.8; // ohne Laden: Papa repariert mit (−20 % Reparaturkosten)
    if (key === 'cool' && facId === 'kinder' && r.mama >= 3) return 1.2; // Mama: +20 % Kühlung in der Wohnung (ihr alter Standventilator)
    if (key === 'fail' && r.deniz >= 3) return 0.9; // Deniz: −10 % Ausfälle
    return 1;
  }
  techAvailable(t) { return this.s.day >= toDay(t.date) && (!t.minTier || Math.max(...this.s.unlocked.map((id) => FACILITY[id].tier)) >= t.minTier); }
  buyTech() { return false; } // Techniken (TECHS) sind in den Fähigkeiten aufgegangen (Taste T, data/skills.js TECH_MAP) – bleibt für alte Aufrufer

  // ---------- Markt ----------
  price(id, day = this.s.day) {
    const c = COIN[id]; if (day < c.start) return 0;
    if (day > LAST_DATA_DAY && this.s.endless) return c.price(LAST_DATA_DAY) * this.endlessMult(id, day, 0);
    if (id === 'BTC' && day <= c.price.dailyEnd) return c.price(day); // echte Tageskurse, kein künstliches Rauschen
    const vol = id === 'BTC' ? 0.045 : 0.07;
    return c.price(day) * Math.exp(noise(day, id.charCodeAt(0) + id.charCodeAt(1)) * vol);
  }
  netHash(id, day = this.s.day) {
    const c = COIN[id]; if (day < c.start) return Infinity;
    if (day > LAST_DATA_DAY && this.s.endless) return c.hash(LAST_DATA_DAY) * this.endlessMult(id, day, 1);
    if (id === 'BTC' && day <= c.hash.dailyEnd) return c.hash(day); // echte Netz-Hashrate
    return c.hash(day) * Math.exp(noise(day, 99 + id.charCodeAt(0)) * 0.03);
  }
  // Netz für den Ertrag: bei Bitcoin aus der echten Difficulty (nicht aus der geschätzten Hashrate). Gleiches Rauschen und gleicher Endlosmodus wie netHash.
  netHashPay(id, day = this.s.day) {
    const n = this.netHash(id, day), c = COIN[id];
    if (!c.payHash || day > LAST_DATA_DAY || day < c.start) return n;
    return n * (c.payHash(day) / c.hash(day));
  }
  // Endlosmodus: Kurs- (k=0) bzw. Hashraten-Faktor (k=1) eines vergangenen Tages aus der Historie, heute der laufende Wert
  endlessMult(id, day, k) {
    const s = this.s, e = s.endless[id]; if (!e) return 1;
    const H = s.endlessHist, i = day < s.day && H ? H.ids.indexOf(id) : -1, r = i >= 0 && H.d[day];
    return r ? r[i * 2 + k] : k ? e.h : e.p;
  }
  coinActive(id, day = this.s.day) { const c = COIN[id]; return day >= c.start && (!c.end || day < c.end); }
  coinAlgo(id, day = this.s.day) { return COIN[id].algo(day); }
  elecPrice(facId, day = this.s.day, full = false) {
    const f = FACILITY[facId];
    if (facId === 'kinder' && !full && !this.s.flags.papa1 && day < FREE_POWER_END) return 0; // Strompauschale in der Warmmiete – bis März 2011 oder bis zur Nachzahlung (full: regulärer Preis, z. B. für die Kartenwahl)
    if (f.elec === 'fixed') return f.elecFixed * (day > toDay('2022-03-01') && day < toDay('2023-06-01') ? 1.6 : 1) * this.fx('elec', facId) * this.fx('fjordElec');
    return POWER_HOUSEHOLD(day) * f.elecMult * this.fx('elec', facId) * this.tarifMul(facId); // Stromtarif (Nr. 11): Neukundentarif bzw. danach teurer
  }
  // USD pro (H/s) pro Tag für Coin
  revPerHash(id, day = this.s.day) {
    if (!this.coinActive(id, day)) return 0;
    const own = this.s.lastNet[id] || 0;
    return (COIN[id].emission(day) * this.price(id, day)) / (this.netHashPay(id, day) + own);
  }
  dagOk(vram, coinId, day = this.s.day) {
    const c = COIN[coinId];
    if (!c.dag) return true;
    const dag = c.dag === 'ETH' ? DAG_AET(day) : DAG_AEC(day);
    return vram >= dag + 0.05;
  }
  // Ertrag eines Hash-Profils {algo: H/s} für Coin
  revenueFor(hash, coinId, vram = 99, day = this.s.day) {
    const algo = this.coinAlgo(coinId, day);
    const h = hash[algo] || 0; if (!h) return 0;
    if (!this.dagOk(vram, coinId, day)) return 0;
    let r = h * this.revPerHash(coinId, day) * this.fx('rev');
    const c = COIN[coinId];
    if (coinId === 'LTC' && day >= COIN.DOGE.mergedFrom) r += h * this.revPerHash('DOGE', day);
    return r;
  }
  // Ertrag für Anzeigen (Shop, Inspektor, Sprung): genau wie die echte Gutschrift (dayRates: Netz und Ausschüttung von morgen, Kurs von heute) – so steht überall dieselbe Zahl
  revenueNow(hash, coinId, vram = 99) {
    const s = this.s, d = s.day, d1 = d + 1, algo = this.coinAlgo(coinId, d), h = hash[algo] || 0; if (!h || !this.coinActive(coinId, d) || !this.dagOk(vram, coinId, d)) return 0;
    const ln = s.lastNet || {}, per = (c) => COIN[c].emission(d1) * this.fx('rev') / (this.netHashPay(c, d1) + (ln[c] || 0));
    let r = h * per(coinId) * this.price(coinId, d);
    if (coinId === 'LTC' && d1 >= COIN.DOGE.mergedFrom) r += h / (this.netHash('DOGE', d1) + (ln.DOGE || 0)) * COIN.DOGE.emission(d1) * this.price('DOGE', d);
    return r;
  }
  bestCoin(hash, vram = 99, day = this.s.day) {
    let best = null, br = 0;
    for (const c of COINS) {
      if (c.mergedWith && day >= c.mergedFrom) continue; // DOGE läuft dann über LTC
      const r = this.revenueFor(hash, c.id, vram, day);
      if (r > br) { br = r; best = c.id; }
    }
    return best;
  }
  hashprice(algo, day) {
    let best = 0;
    for (const c of COINS) { if (this.coinActive(c.id, day) && c.algo(day) === algo) best = Math.max(best, (c.emission(day) * c.price(day)) / (c.payHash || c.hash)(day)); }
    return best;
  }

  // ---------- Hardware-Preise & Verfügbarkeit ----------
  itemPrice(item, day = this.s.day) {
    const years = Math.max(0, (day - item.releaseDay) / 365);
    let p = item.price;
    if (item.type === 'gpu') p *= Math.max(0.3, 1 - 0.13 * years) * GPU_BOOM(day);
    else if (item.type === 'cpu' || item.type === 'mobo' || item.type === 'psu') p *= Math.max(0.35, 1 - 0.12 * years);
    else if (item.kind === 'device') {
      const k = `hp_${item.algo}_${item.releaseDay}`;
      const h0 = this.cache[k] ??= this.hashprice(item.algo, Math.min(item.releaseDay + 15, LAST_DATA_DAY)) || 1; // Zukunfts-Hardware: Preis kommt aus dem Markt beim Erscheinen
      const d1 = Math.min(day, LAST_DATA_DAY); if (this.hpDay !== d1) { this.hpDay = d1; this.hpC = {}; } // je Tag einmal rechnen (große Flotten)
      const h1 = (this.hpC[item.algo] ??= this.hashprice(item.algo, d1)) || h0;
      if (item.fut) p = this.futureBase(item, day); // Zukunfts-Hardware: Listenpreis folgt dem aktuellen Hashpreis
      const ratio = Math.min(2.6, Math.max(0.06, Math.pow(h1 / h0, 0.55)));
      p *= ratio * Math.max(0.35, 1 - 0.1 * years);
    } else p *= Math.pow(1.02, Math.max(0, (day - toDay('2010-01-01')) / 365));
    if (this.s?.mods?.length) p *= this.fx('price') * this.fx('price:' + (item.kind === 'device' ? 'asic' : item.type || item.kind));
    if (item.stock?.mult && day < toDay(item.stock.until)) p *= item.stock.mult; // Graumarkt-Aufschlag während des Kontingents
    p *= this.diff('hw');
    return Math.max(1, Math.round(p));
  }
  available(item, day = this.s.day) {
    if (day < item.releaseDay) return false;
    const years = (day - item.releaseDay) / 365;
    if (item.type === 'gpu' || item.type === 'cpu') return years < 7;
    // Netzteile, Mainboards, Rahmen, Regale, Kühlung, Deko laufen nie aus (sonst ist der Handel im Endlosmodus leer)
    if (item.kind === 'device') return years < 5.5;
    return true;
  }
  facTier(facId) { return FACILITY[facId].tier; }
  placeableAllowed(item, facId) {
    const t = this.facTier(facId);
    if (item.minTier != null && t < item.minTier) return false;
    if (item.maxTier != null && t > item.maxTier) return false;
    if (item.hydro) return this.hydroFits(facId); // Hydro-Miner nur in Container/Rack – frei stehend nur mit Trockenkühler (Nr. 39, src/sim/skills_strom.js)
    return true;
  }
  shopList(cat, facId) {
    return PLACEABLES.filter((p) => p.cat === cat && this.available(p) && (this.placeableAllowed(p, facId) || (p.hydro && this.facTier(facId) >= 3)));
  }
  partList(type) { return PARTS.filter((p) => p.type === type && this.available(p) && (type !== 'gpu' || this.gpuShopOk(p))).sort((a, b) => b.releaseDay - a.releaseDay); }
  // Am Anfang gibt's im Shop nur eine Einsteigerkarte (läuft mit dem 400-W-Netzteil); die große Auswahl kommt ein paar Tage nach der ersten Karte mit Deniz' Nachricht
  gpuShopOk(p) { const s = this.s; return !s.feat || !!s.flags.gpuMore || p.id === STARTER_GPU; }

  // ---------- Objekte ----------
  facObjects(facId = this.s.current) { return this.s.fac[facId].objects; }
  findObj(uid) { for (const f of Object.values(this.s.fac)) { const o = f.objects.find((x) => x.uid === uid); if (o) return o; } return null; }
  facOf(uid) { for (const [id, f] of Object.entries(this.s.fac)) if (f.objects.some((x) => x.uid === uid)) return id; return null; }

  // ---------- Freischaltungen (am Anfang kann man wenig, alles kommt nach und nach) ----------
  has(f) { return !this.s.feat || !!this.s.feat[f]; }
  // Freischalten. Anlernen (s.flags.tutor, neue Spiele aus der Oberfläche): nicht sofort, sondern der Reihe nach über tutorTick
  grant(f) {
    if (this.has(f)) return false;
    const L = this.s.flags?.tutor && this.s.learn;
    if (L && schrittFeatures.has(f)) return this.introduce(f);
    if (L && FEATURES[f]) { if (L.cur !== f && !L.q.includes(f)) { L.q.push(f); this.tutorTick(); } return false; }
    return this.introduce(f);
  }
  introduce(f) { this.s.feat[f] = this.s.day || 1; if (f === 'autosell') for (const c of COINS) if (!this.s.autoSell[c.id]) this.s.autoSell[c.id] = DEFAULT_AUTOSELL; this.emit('feature', f); return true; }
  // ---------- Anlernen: jede Funktion kommt erst, wenn sie gebraucht wird – mit Handy-Nachricht und Tastenhinweis ----------
  // s.learn = { cur: laufende Lektion, q: Warteschlange, day: Start der Lektion, done: { f: Tag } }.
  // Die nächste Lektion kommt, sobald die laufende benutzt wurde (learned, z. B. Handy geöffnet) – oder nach LESSON_DAYS Spieltagen
  // (vor dem ersten Mining steht die Zeit: dann wartet die Lektion). Bots, Tests und alte Spielstände (ohne tutor): alles sofort wie bisher.
  startTutor(mitWelt = false) {
    const s = this.s; s.flags.tutor = 1; s.flags.sk2 = 1; s.feat = {}; /* sk2: Betriebssystem, Bitstream und Shop-Sperren der Fähigkeiten */ s.learn = { cur: null, q: [], day: s.day, done: {}, blick: 0, mitWelt };
    s.frac = 0.3; s.opsHours = s.frac * 24; // Aufwachen am Morgen
    s.messages = s.messages.filter((m) => m.id !== 'm0' && m.id !== 'm0b' && m.id !== 'm0p'); s.flags.idea = 0; delete s.goals.settle; // kein Handy am Anfang: Papas Geld und Deniz' Plan liegen als Briefe auf dem Tisch
    s.letters = { deniz: 0, papa: 0 }; // 0 = liegt noch da, sonst der Tag, an dem man ihn gelesen hat
    s.envelope = s.cash; s.cash = 0; // Papas Startgeld (je nach Schwierigkeit) liegt im Umschlag – aufs Konto erst mit „Einstecken“ (takeEnvelope). Alte Stände: kein Feld, Geld schon da
    this.dayUpdate(true);
  }
  // Brief auf dem Schreibtisch lesen (World: letters.js, Oberfläche: Briefkarte). Deniz' Brief ist der Plan: runter in den Keller
  readLetter(who) {
    const s = this.s; if (!s.letters || !(who in s.letters) || s.letters[who]) return false;
    s.letters[who] = s.day || 1;
    if (who === 'deniz') { this.denizIdea(); this.learned('letter'); }
    if (who === 'papa') this.takeEnvelope();
    this.emit('letters'); this.checkFeatures(); this.emit('refresh'); return true;
  }
  // Papas Umschlag einstecken: Startgeld aufs Konto, Ereignis 'cashIn' (Betrag, 'papa') für die Geld-Animation.
  // auto: nie geöffnet, aber das Geld wird gebraucht (erste Monatsabrechnung) – dann verschwindet er vom Tisch, mit kurzer Meldung
  takeEnvelope(auto = false) {
    const s = this.s, amt = s.envelope || 0; if (!(amt > 0)) return 0;
    s.envelope = 0; s.cash += amt;
    if (auto && s.letters && !s.letters.papa) { s.letters.papa = s.day || 1; this.emit('letters'); this.toast(`Papas Umschlag eingesteckt: +${fmtUSD(amt)}`, 'good', 5000); }
    this.emit('cashIn', amt, 'papa'); this.dayUpdate(true); return amt;
  }
  // Anlernen: Deniz' Plan – mit Brief (readLetter) oder spätestens beim ersten aufgehobenen Teil. Alte Stände ohne Briefe (Handy): seine Nachrichten wie früher.
  // Mit Briefen kommt die Bitcoin-Idee (m0, m0b) erst am PC, sobald er läuft (startMining → pcIdea). Ohne Anlernen liegen die Nachrichten schon beim Start da.
  ideaPending() { const s = this.s; return !!s.flags?.tutor && !s.flags.idea && !s.flags.miningStarted; }
  denizIdea() {
    const s = this.s; if (!this.ideaPending()) return false;
    s.flags.idea = s.day || 1;
    if (!s.letters) this.pcIdea();
    this.emit('idea'); this.checkGoals(); this.emit('refresh'); return true;
  }
  pcIdea() { const s = this.s; for (const id of ['m0', 'm0b']) { const m = MESSAGES.find((x) => x.id === id); if (!m || s.messages.some((x) => x.id === id)) continue; const x = { id, day: s.day, from: m.from, text: m.text, read: false }; s.messages.push(x); this.emit('message', x); } }
  schrittErledigt(step) {
    const s = this.s;
    if (!s.flags.tutor || !s.learn) return false;
    if (step.entfaellt?.(s) || step.done(s, this)) return true;
    if (!step.beilaeufig) return false;
    // Ein späterer Handgriff belegt den Fortschritt auch ohne Kameradaten.
    return ERSTE_SCHRITTE.slice(ERSTE_SCHRITTE.indexOf(step) + 1).some(folge => !folge.entfaellt?.(s) && folge.done(s, this));
  }
  schritt() {
    const s = this.s;
    if (!s.flags.tutor || !s.learn || s.learn.abgeschlossen || s.bonus?.ersteSchritte) return null;
    return ERSTE_SCHRITTE.find(step => !this.schrittErledigt(step)) || null;
  }
  // Nur tatsächlich beobachtete Handgriffe merken. Die Szene kennt Blick und Position.
  schrittUmgebung(grad, abstand, wohnung) {
    const s = this.s, L = s.learn;
    if (!s.flags.tutor || !L) return false;
    L.mitWelt = true;
    let erreicht = false;
    if (L.blick < 60) {
      L.blick = Math.min(60, L.blick + Math.abs(grad));
      erreicht = L.blick === 60;
    }
    if (wohnung && !L.amTisch && abstand < 1.6) { L.amTisch = true; erreicht = true; }
    if (wohnung && !L.teileOben && s.inv?.length && !Object.keys(s.loose || {}).length) { L.teileOben = true; erreicht = true; }
    if (erreicht) this.checkFeatures();
    return erreicht;
  }
  paketTragen(id) { this.paketInHand = this.s.parcels?.find(p => p.id === id); }
  nachrichtenLesen(nachrichten) {
    const deniz = nachrichten.some(m => !m.read && (m.id === 'm0' || m.id === 'm0b'));
    for (const m of nachrichten) m.read = true;
    if (deniz && this.s.flags.tutor) this.checkFeatures();
  }
  lesson() { return this.s.flags?.tutor ? this.s.learn?.cur || null : null; }
  tutorTick() {
    const s = this.s, L = s.learn; if (!s.flags?.tutor || !L || (L.mitWelt && this.schritt())) return;
    if (L.cur) { if (!(s.flags.miningStarted && s.day - L.day >= LESSON_DAYS)) return; L.done[L.cur] = 'zeit'; L.cur = null; this.emit('lesson', null); }
    if (L.back) { const b = L.back; L.back = null; if (!L.done[b]) { L.cur = b; L.day = s.day; this.emit('feature', b); this.emit('lesson', b); return; } } // nach „Handy“ geht die unterbrochene Lektion weiter (phoneNow)
    while (L.q.length) {
      const f = L.q.shift(), F = FEATURES[f]; if (this.has(f)) continue;
      if (F?.stale?.(s, this)) continue; // z. B. „Paket abholen“, obwohl es schon aufgehoben ist
      L.cur = f; L.day = s.day; this.introduce(f);
      const txt = typeof F?.msg === 'function' ? F.msg(s, this) : F?.msg;
      if (txt) this.pushMsg({ from: F.from || 'Deniz', text: txt });
      this.emit('lesson', f); return;
    }
  }
  // Der Spieler hat es benutzt (Oberfläche: Handy geöffnet, Shop geöffnet …; Spiel: bestellt, Paket aufgehoben, Karte eingebaut)
  learned(key) {
    const s = this.s, L = s.learn;
    if (key === 'market' && s.flags.tutor && L && this.has('market') && !(L.done.market > 0)) {
      L.done.market = s.day || 1; this.checkFeatures(); return true;
    }
    if (!s.flags?.tutor || !L?.cur) return false;
    if (L.cur !== key && FEATURES[L.cur]?.by !== key) { if (L.back && (L.back === key || FEATURES[L.back]?.by === key)) { L.done[L.back] = s.day || 1; L.back = null; } return false; } // die unterbrochene Lektion zählt auch so
    L.done[L.cur] = s.day || 1; L.cur = null; this.emit('lesson', null); this.tutorTick(); if (!L.cur) this.checkFeatures(); return true; // gleich prüfen, ob die nächste schon dran ist
  }
  checkFeatures() {
    const s = this.s; if (!s.feat) return;
    const btc = this.coinsHeld('BTC');
    if (s.flags.tutor && s.learn) {
      const step = this.schritt();
      // Simulationsläufe ohne Kamera bauen den PC direkt und verwenden die bisherigen Freischaltungen.
      const direkt = !s.learn.mitWelt && s.flags.miningStarted;
      if (step && !direkt) {
        // Der gelernte Lüfter braucht sofort die Rubrik „Kühlung“ im Shop.
        if (this.knows('abluft') && !this.has('heat')) this.introduce('heat');
        for (const entry of ERSTE_SCHRITTE) {
          for (const f of entry.unlock || []) this.grant(f);
          if (entry === step) break;
        }
        this.skDue();
        return;
      }
      if (direkt) {
        this.grant('market');
        if (s.flags.gpuOrdered) this.grant('speed2');
      }
      if (!step && !s.learn.abgeschlossen && !s.bonus.ersteSchritte && s.stats.sold > 0) this.grantBonus(startBonus);
      if (s.flags.boughtGpu) this.grant('skills');
      if (s.letters && !this.has('phone') && s.unlocked.includes('keller') && !s.flags.phoneHint) {
        s.flags.phoneHint = s.day || 1;
        this.pushMsg({ from: 'Deniz', text: T`Hol dir mal ein Handy aus dem Shop, ich erreich dich nie.` });
      }
    }
    if (s.flags.miningStarted && btc * this.price('BTC') >= 12) this.grant('market');
    if (!s.flags.tutor && s.flags.miningStarted) this.grant('speed2'); // Tempo: sobald der PC läuft (im Anlernen: mit der ersten Bestellung, vor dem Schlafen)
    if (s.flags.boughtGpu) { this.grant('build'); this.grant('speed2'); this.grant('rigs'); } // gleich weitere Mining-PCs bauen
    if (s.flags.boughtGpu && !s.flags.gpuMore) { s.flags.gpuDay ??= s.day; if (s.day >= s.flags.gpuDay + 3 || s.chapter >= 1) { s.flags.gpuMore = true; if (s.chapter < 1) this.pushMsg({ from: 'Deniz', text: 'Läuft die Karte? Dann wird’s jetzt richtig was: Im Shop gibt’s auch die dicken. Aber guck aufs Netzteil.' }); } }
    if (s.flags.cpuStart && s.flags.miningStarted) this.grant('build'); // CPU-Start: der Shop ist sofort da – die erste Grafikkarte bestellt man dort
    if (s.goals.rig2 || (s.unlocked.includes('kinder') && this.summary?.kinder?.watt > 1200)) this.grant('company'); // Strom ausbauen (Eigener Stromkreis)
    if (this.has('build')) { let hot = false; for (const id of s.unlocked) if ((this.summary[id]?.temp || 0) > 30) hot = true; if (hot) this.grant('heat'); }
    if (s.chapter >= 1) { this.grant('rigs'); this.grant('autosell'); this.grant('speed3'); this.grant('company'); this.grant('build'); this.grant('speed2'); this.grant('market'); this.grant('buycoins'); } // Coins kaufen schon im Keller: 2012 lohnt Halten mehr als GPUs
    else if (s.flags.miningStarted && (s.goals.fill1 || this.saving(CHAPTERS[s.chapter]))) this.grant('speed3'); // Wohnung voll oder nur noch sparen: schneller vorspulen
    if (s.chapter >= 1 && s.day >= toDay('2011-10-07')) this.grant('coins');
    if (s.chapter >= 1 && s.day >= toDay('2011-06-20')) this.grant('cold');
    if (s.unlocked.length >= 2) this.grant('map');
    if (s.chapter >= 2) { this.grant('skills'); this.grant('ranking'); this.grant('loan'); this.grant('buycoins'); this.grant('coins'); this.grant('cold'); this.grant('heat'); }
    if (s.chapter >= 1) { this.grant('skills'); this.grant('ranking'); } // Fähigkeiten (Opas Werkbank) und das Logbuch schon im Keller
    this.tutorTick(); // Anlernen: abgelaufene Lektion beenden, nächste einführen
    this.skDue(); // Fähigkeiten: Grundlagen per Handy, Pflicht-Auswege
  }
  startMining(uid) { const o = this.findObj(uid); if (!o || (o.parts && !(this.isFirstPc(o) ? this.firstReady(o) : this.pcReady(o)))) return false; o.mode = 'auto'; const first = !this.s.flags.miningStarted; this.learned('pcbuild'); if (first) { this.s.mineDay0 = this.s.day; this.s.mineFrac0 = minedFraction(this.s); } this.s.flags.miningStarted = true; this.s.flags.seenPc = true; if (first) this.addXp('mining', 40); if (first && this.s.letters) this.pcIdea(); /* Anlernen ohne Handy: Deniz schreibt am PC, sobald er läuft */ this.checkGoals(); this.dayUpdate(true); this.emit('objects', this.facOf(uid)); return true; }
  // Zentraler Geld-Check: nur kaufen, was wirklich bezahlt werden kann (kein Kauf bei Minus-Konto)
  canAfford(usd) { return Number.isFinite(usd) && usd >= 0 && Number.isFinite(this.s.cash) && this.s.cash >= usd; }
  addObject(facId, type, x, z, rot, parts, free = false) {
    const def = PLACEABLE[type];
    if (!free && def.kind === 'betrieb' && (!this.s.unlocked.includes(facId) || !this.placeableAllowed(def, facId))) return null;
    if (!free && this.stockLeft(def) < 1) return null; // Kontingent erschöpft
    if (!free && this.skillLock(def)) return null; // z. B. FPGA erst mit der Fähigkeit
    if (!free && !this.slotOk(facId, def)) return null; // alle Stellplätze belegt
    const o = { uid: this.s.nextUid++, type, x, z, rot, coin: 'auto', broken: false, bought: this.s.day };
    if (def.kind === 'rig') o.parts = parts || { mobo: null, cpu: null, psu: null, gpus: [] };
    if (def.kind === 'holder') o.items = [];
    if (!free) { const p = this.itemPrice(def); if (!this.canAfford(p)) return null; this.s.cash -= p; this.s.stats.spentHW += p; this.addXp('hw', 10); this.rigNew(o, false, facId); }
    if (!free) this.stockUse(def, 1);
    this.s.fac[facId].objects.push(o);
    if (def.kind === 'device' && def.look !== 'fpga' && def.look !== 'usb') this.s.flags.boughtAsic = true;
    this.dayUpdate(true); if (!free) this.capWarn(facId);
    this.emit('objects', facId);
    return o;
  }
  removeObject(uid) {
    const facId = this.facOf(uid); if (!facId) return;
    const f = this.s.fac[facId];
    const o = f.objects.find((x) => x.uid === uid);
    this.s.cash += this.objectValue(o);
    f.objects = f.objects.filter((x) => x !== o);
    this.dayUpdate(true); this.emit('objects', facId);
  }
  // ---------- Umziehen: Gerät samt Teilen/Bestückung an einen anderen Standort tragen ----------
  // Umzugskosten je Gerät (FACILITY.move; Regal/Rack/Container: Halter + jedes Gerät darin); es zählt der teurere der beiden Standorte
  moveFee(o, to, from = this.facOf(o.uid)) { const n = PLACEABLE[o.type].kind === 'holder' ? 1 + (o.items?.length || 0) : 1; return Math.round(Math.max(FACILITY[from]?.move || 0, FACILITY[to]?.move || 0) * n); }
  moveWhy(o, to) {
    const from = o && this.facOf(o.uid), def = o && PLACEABLE[o.type], F = FACILITY[to]; if (!from || !F) return 'Geht nicht';
    if (from === to) return 'Steht schon hier';
    if (!this.s.unlocked.includes(to)) return `${F.short} ist noch nicht frei`;
    if (this.siteGone(to)) return 'Da wohnst du nicht mehr';
    if (this.isFirstPc(o)) return 'Dein erster PC bleibt in der Wohnung';
    if (!this.placeableAllowed(def, to)) return `Passt nicht in ${F.short}`;
    if (!this.slotOk(to, def)) return this.slotsUsed(to) >= this.slotsMax(to) ? `${F.short}: alle ${this.slotsMax(to)} Plätze belegt` : `${F.short}: zu wenig Platz frei`;
    const fee = this.moveFee(o, to, from); if (fee && !this.canAfford(fee)) return `Umzug kostet ${fmtUSD(fee)}`;
    if (!this.freeSpot(to, def)) return `${F.short}: kein Fleck mehr frei`;
    return '';
  }
  moveObject(uid, to, spot = null) {
    const o = this.findObj(uid), from = this.facOf(uid); if (!o || this.moveWhy(o, to)) return null;
    const sp = spot || this.freeSpot(to, PLACEABLE[o.type]); if (!sp) return null;
    const fee = this.moveFee(o, to, from); this.s.cash -= fee;
    this.s.fac[from].objects = this.s.fac[from].objects.filter((x) => x !== o);
    o.x = sp.x; o.z = sp.z; o.rot = sp.rot || 0; delete o.ck; this.s.fac[to].objects.push(o);
    this.dayUpdate(true); this.capWarn(to); this.emit('objects', from); this.emit('objects', to);
    return { o, fee, from, to };
  }
  // Neuer Standort: was lohnt sich mitzunehmen? Geräte von Standorten mit teurerem Strom, die dort hinpassen (größte Ersparnis zuerst)
  moveCandidates(to) {
    const el = this.elecPrice(to, this.s.day, true), out = [];
    for (const from of this.s.unlocked) {
      if (from === to || this.elecPrice(from, this.s.day, true) <= el) continue;
      const d0 = this.elecPrice(from, this.s.day, true) - el;
      for (const o of this.s.fac[from].objects) { const d = PLACEABLE[o.type]; if (!this.slotKind(d) || this.isFirstPc(o) || !this.placeableAllowed(d, to) || !this.slotLive(o)) continue; out.push({ o, from, fee: this.moveFee(o, to, from), save: (this.analyze({ ...o, mode: 'on', broken: false }).watt / 1000) * 24 * d0 }); }
    }
    return out.sort((a, b) => b.save - a.save);
  }
  moveAll(to, list = this.moveCandidates(to)) { let n = 0, fee = 0; for (const c of list) { const r = this.moveObject(c.o.uid, to); if (r) { n++; fee += r.fee; } } return { n, fee }; }
  // Freier Fleck auf dem Raster (Raum-Hindernisse über layoutOf, das die Welt setzt; ohne Welt nur Wände und Geräte)
  freeSpot(facId, def, near = null) { // near [x, z]: der freie Fleck, der dem Punkt am nächsten liegt (sonst mit freier, kühler Ansaugseite)
    const F = FACILITY[facId], L = this.layoutOf?.(facId), g = F.grid || 0.5, e = 0.001, objs = this.s.fac[facId]?.objects || [];
    const hit = (a, r) => a.x0 < r.x1 - e && a.x1 > r.x0 + e && a.z0 < r.z1 - e && a.z1 > r.z0 + e;
    const rects = objs.map((o) => { const d = PLACEABLE[o.type], [w, h] = o.rot % 2 ? [d.size[1], d.size[0]] : d.size; return { x0: o.x - w / 2, x1: o.x + w / 2, z0: o.z - h / 2, z1: o.z + h / 2 }; });
    const keep = L ? [...(L.doors || []).map((dd) => ({ x0: dd.c[0] - dd.s[0] / 2 - 0.6, x1: dd.c[0] + dd.s[0] / 2 + 0.6, z0: dd.c[2] - dd.s[2] / 2 - 0.6, z1: dd.c[2] + dd.s[2] / 2 + 0.6 })), ...(L.spawn ? [{ x0: L.spawn.x - 0.6, x1: L.spawn.x + 0.6, z0: L.spawn.z - 0.6, z1: L.spawn.z + 0.6 }] : [])] : [];
    keep.push(...this.homeRects(facId), ...this.crateRects(facId)); // Papas Ecke (Feldbett, Schreibtisch) und Umzugskisten in der Werkstatt
    const field = !near && ['device', 'rig', 'holder'].includes(def.kind) && this.summary?.[facId]?.fieldTarget;
    const intakes = field && intakeMap(field, objs);
    let best = null;
    for (const rot of field ? [0, 2, 1, 3] : [0, 1]) {
      const [w, d] = rot % 2 ? [def.size[1], def.size[0]] : def.size; if (!field && rot && w === d) continue;
      for (let z = d / 2; z <= F.d - d / 2 + 1e-9; z += g) for (let x = w / 2; x <= F.w - w / 2 + 1e-9; x += g) {
        const r = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 };
        if (L && L.blocked.some((b) => hit(b, r))) continue;
        if (this.spotWhy(def, facId, r, rot)) continue; // Fensterabluft nur am Fenster, Hydro-Miner nur mit Kühlwasser
        if (keep.some((b) => hit(b, r)) || rects.some((b) => hit(b, r))) continue;
        if (!near && !field) return { x, z, rot };
        const dd = near ? Math.hypot(x - near[0], z - near[1]) : placementScore(field, { type: def.id, x, z, rot }, intakes) +
          // Eine freie Ansaugseite lassen, auch wenn am leeren Standort alles gleich kühl ist.
          ((rot === 0 && z + d / 2 >= F.d || rot === 2 && z - d / 2 <= 0 ||
            rot === 1 && x - w / 2 <= 0 || rot === 3 && x + w / 2 >= F.w) ? 3 : 0); if (!best || dd < best.dd) best = { x, z, rot, dd };
      }
    }
    return best ? { x: best.x, z: best.z, rot: best.rot } : null;
  }
  objectValue(o) {
    const def = PLACEABLE[o.type];
    let v = this.itemPrice(def) * 0.5;
    if (o.parts) for (const pid of this.partIds(o)) v += this.itemPrice(PART[pid]) * 0.5 * (pid === o.parts.psu ? this.psuCount(o) : 1); // Doppel-Netzteil zählt doppelt
    if (o.broken) v *= 0.4;
    if (o.items) for (const it of o.items) v += this.itemPrice(PLACEABLE[it.id]) * (it.b ? 0.2 : 0.5);
    return Math.round(v);
  }
  // Verkaufen erlaubt? Den ersten PC in der Wohnung braucht man in Kapitel 1 noch (sonst Sackgasse) – weitere Mining-PCs schon
  canSell(o) { return !!o && this.has('build') && !(this.s.chapter === 0 && this.isFirstPc(o)); }
  isFirstPc(o) { return !!o && o.uid === 1 && o.type === 'tower'; } // der allererste PC (Tutorial) – bleibt in der Wohnung
  partIds(o) { const p = o.parts; return [p.mobo, p.cpu, p.psu, ...p.gpus].filter(Boolean); }
  // ---------- Fähigkeiten: lernen durch Tun ----------
  // Alte Schlüssel (hw, mining, trade) → Erfahrungstöpfe Werkstatt, Rechner, Geschäft (Ereignisse, Bonusziele, Fundstücke rufen weiter addXp)
  addXp(k, n, quiet = false) { return this.addEp(XP_POT[k] || k, n, quiet); }
  creditPending(coin, n) { const s = this.s; if (!(n > 0)) return; s.wallet[coin].ex += n; const n0 = s.accr?.day === s.day && s.accr.coin === coin ? s.accr.n || 0 : 0; s.accr = { day: s.day, f: minedFraction(s), coin, n: n0 + n }; } // n: heute schon gutgeschrieben
  // ---------- Ertrag und Strom des laufenden Tages (abschnittsweise, s.mineAcc = { day, f, n: {Coin: Menge}, e: {Standort: [Kosten, kWh, Preis]} }) ----------
  // Coins pro Tag je Coin bei der aktuellen Leistung – wie die Gutschrift in advanceDay (Netzwerte des Folgetags, eigener Anteil von gestern); dazu je Standort kWh pro Tag und Preis
  coinRates() { return this.dayRates().r; }
  dayRates() {
    const s = this.s, c0 = this.rateCache; if (c0 && c0.sum === this.summary && c0.day === s.day && c0.s === s) return c0;
    const so = {}; let m = 0;
    const day = s.day + 1, r = {}, e = {}, perH = {}, ln = s.lastNet || {}, coinPerH = (c) => (perH[c] ??= COIN[c].emission(day) * this.fx('rev') / (this.netHashPay(c, day) + (ln[c] || 0)));
    for (const id of s.unlocked) {
      const sm = this.summary?.[id]; if (!sm || sm.tripped) continue;
      e[id] = [Math.max(0, (sm.watt / 1000) * 24 - this.solarKwh(id, day)), sm.elec];
      for (const a of sm.per.values()) for (const u of a.units || []) {
        if (u.rent) { m += this.rentRate(u, day) * sm.throttle; continue; } // Vermieten: Geld statt Coins (src/sim/skills_geraete.js)
        if (!u.coin || !u.rev) continue; const h = u.h * sm.throttle; r[u.coin] = (r[u.coin] || 0) + h * coinPerH(u.coin);
        if (u.solo) so[u.coin] = (so[u.coin] || 0) + h * coinPerH(u.coin); // Solo: im Schnitt dasselbe, gewürfelt wird am Tagesende
        if (u.coin === 'LTC' && day >= COIN.DOGE.mergedFrom) r.DOGE = (r.DOGE || 0) + h / (this.netHash('DOGE', day) + (ln.DOGE || 0)) * COIN.DOGE.emission(day);
      }
    }
    const lr = s.lent?.length ? this.lentRates(day, r, so, coinPerH) : null; // Heizungs-Miner bei Nachbarn: Coins ohne eigenen Strom
    return (this.rateCache = { sum: this.summary, day: s.day, s, r, e, so, m, lr }); // so: Solo-Anteil von r · m: Miete in $ am Tag · lr: Anteil der Heizungs-Miner
  }
  // Leistung hat sich mitten am Tag geändert (Karte eingebaut, Gerät an/aus, gekauft …): Ertrag und Strom bis jetzt mit der alten Rate merken – sonst zählt der ganze Tag mit der neuen
  mineMark(old, frac) {
    const s = this.s; if ((!s.flags?.miningStarted && frac == null) || this.advancing) return;
    const nw = this.dayRates(), diff = (x, y) => { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { const a = x[k] || 0, b = y[k] || 0; if (Math.abs(a - b) > 1e-9 * Math.max(a, b)) return true; } return false; };
    const powerChanged = Object.keys({ ...old.e, ...nw.e }).some(id => {
      const [kwh, price] = old.e[id] || [0, 0], [next, tariff] = nw.e[id] || [0, 0];
      return kwh !== next || (kwh > 0 && price !== tariff);
    });
    if (!powerChanged && !diff(old.r, nw.r) && !diff({ ...old.so, $m: old.m || 0 }, { ...nw.so, $m: nw.m || 0 })) return;
    const f = frac == null ? minedFraction(s) : Math.min(1, Math.max(0, frac)), acc = s.mineAcc?.day === s.day ? s.mineAcc : (s.mineAcc = { day: s.day, f: 0, n: {}, e: {} });
    const from = Math.max(s.mineDay0 === s.day ? s.mineFrac0 || 0 : 0, acc.f), k = f - from; acc.e ||= {};
    if (k > 0) {
      for (const [c, v] of Object.entries(old.r)) if (v > 0) acc.n[c] = (acc.n[c] || 0) + v * k;
      for (const [id, [kwh, el]] of Object.entries(old.e)) if (kwh > 0) { const b = (acc.e[id] ||= [0, 0, el]); b[0] += kwh * k * el; b[1] += kwh * k; }
      for (const [c, v] of Object.entries(old.so || {})) if (v > 0) { acc.n[c] -= v * k; (acc.so ||= {})[c] = (acc.so[c] || 0) + v * k; } // Solo-Anteil wird am Tagesende gewürfelt
      if (old.m > 0) acc.m = (acc.m || 0) + old.m * k; // Miete (Vermieten)
    }
    acc.f = Math.max(acc.f, f);
  }
  // Heute schon geschürft, aber noch nicht gutgeschrieben: behaltener Anteil (nach Auto-Verkauf), ohne vorab Gutgeschriebenes (creditPending) – für die Anzeige am Bestand
  pendingToday(coin = 'BTC') {
    const s = this.s; if (!s.flags?.miningStarted) return 0;
    const acc = s.mineAcc?.day === s.day ? s.mineAcc : null, f0 = s.mineDay0 === s.day ? s.mineFrac0 || 0 : 0, f = minedFraction(s), pre = s.accr?.day === s.day && (s.accr.coin || 'BTC') === coin ? s.accr : null;
    const dr = this.dayRates(), rate = Math.max(0, (dr.r[coin] || 0) - (dr.so?.[coin] || 0)), keep = 1 - (s.autoSell?.[coin] || 0); // Solo zählt erst, wenn ein Block gefunden ist
    if (pre && pre.n == null) return rate * keep * Math.max(0, f - Math.max(f0, acc?.f || 0, pre.f || 0)); // vorab gutgeschrieben in alten Ständen: nur ab dann
    const mined = (acc?.n[coin] || 0) + rate * Math.max(0, f - Math.max(f0, acc?.f || 0));
    return Math.max(0, mined * keep - (pre?.n || 0));
  }
  // ---------- Herumliegende Teile ----------
  pickUp(type) { const s = this.s; if (!s.loose?.[type]) return false; if (this.ideaPending()) this.denizIdea(); s.inv.push(type); s.invIds = { ...(s.invIds || {}), [type]: s.loose[type] }; delete s.loose[type]; this.learned('cellar'); this.learned('take'); this.learned('walk'); this.checkGoals(); this.checkFeatures(); this.emit('loose'); return true; }
  installLoose(uid, type) {
    const s = this.s, o = this.findObj(uid); if (!o?.parts || !s.inv?.includes(type)) return false;
    if ((type === 'cpu' || type === 'gpu') && !o.parts.mobo) return false;
    const id = s.invIds[type]; if (type === 'gpu') o.parts.gpus.push(id); else o.parts[type] = id;
    s.inv = s.inv.filter((t) => t !== type);
    if (this.firstReady(o)) s.flags.pcBuilt = true;
    this.addXp('hw', 25); this.dayUpdate(true); this.emit('objects', this.facOf(uid)); return true;
  }
  pcMissing(o) { const p = o.parts; return ['mobo', 'cpu', 'gpu', 'psu'].filter((t) => (t === 'gpu' ? !p.gpus.length : !p[t])); }
  pcReady(o) { return o?.parts && this.pcMissing(o).length === 0; } // voll bestückter Rig (mit Grafikkarte)
  pcRuns(o) { return !!this.pcReady(o) && !this.osNeed?.(o); } // bestückt und mit System (ohne System schürft er nicht, analyze: 'noos')
  // Erster PC: welche Teile braucht er zum Einschalten? CPU-Start (neue Spiele): Mainboard, CPU, Netzteil – die Grafikkarte kommt später aus dem Shop
  firstNeed() { return this.s.flags?.cpuStart ? ['mobo', 'cpu', 'psu'] : ['mobo', 'cpu', 'gpu', 'psu']; }
  firstMissing(o) { const p = o.parts; return this.firstNeed().filter((t) => (t === 'gpu' ? !p.gpus.length : !p[t])); }
  firstReady(o) { return !!o?.parts && this.firstMissing(o).length === 0; }

  // Teil in Rig einbauen (altes wird verkauft)
  setPart(uid, slot, partId, gpuIndex = 0) {
    const o = this.findObj(uid); if (!o || !o.parts) return false;
    const part = partId ? PART[partId] : null;
    const mult = slot === 'psu' ? this.psuCount(o) : 1;
    const price = part ? this.itemPrice(part) * mult : 0;
    let old = slot === 'gpu' ? o.parts.gpus[gpuIndex] : o.parts[slot];
    const refund = old ? Math.round(this.itemPrice(PART[old]) * (this.s.flags.miningStarted ? 0.5 : 1) * mult) : 0; // Beim ersten Zusammenbau: voller Umtausch
    if (!Number.isFinite(price) || this.s.cash + refund < price || (price > refund && this.s.cash < 0)) return false;
    this.s.cash += refund - price; this.s.stats.spentHW += price;
    if (slot === 'gpu') {
      if (partId) o.parts.gpus[gpuIndex] = partId; else o.parts.gpus.splice(gpuIndex, 1);
      o.parts.gpus = o.parts.gpus.filter(Boolean);
      if (partId && this.s.flags.miningStarted) { this.s.flags.boughtGpu = true; this.addXp('hw', 20); }
    } else {
      o.parts[slot] = partId; if (slot === 'psu') delete o.psuMod;
      if (slot === 'mobo') { const cap = this.rigGpuCap(o); if (o.parts.gpus.length > cap) { for (const g of o.parts.gpus.slice(cap)) this.s.cash += Math.round(this.itemPrice(PART[g]) * 0.5); o.parts.gpus = o.parts.gpus.slice(0, cap); } }
    }
    if (!this.s.flags.miningStarted && o.type === 'tower' && (this.isFirstPc(o) ? this.firstReady(o) : this.pcReady(o))) this.s.flags.pcBuilt = true;
    this.dayUpdate(true); if (partId && slot === 'gpu') this.capWarn(this.facOf(uid)); this.emit('objects', this.facOf(uid));
    return true;
  }
  psuCount(o) { return PLACEABLE[o.type].maxGpu >= 8 ? 2 : 1; }
  rigGpuCap(o) { const def = PLACEABLE[o.type]; const mb = o.parts.mobo ? PART[o.parts.mobo] : null; return mb ? Math.min(def.maxGpu, mb.slots) : 0; }

  rigWatt(o) { return 25 + this.partIds(o).reduce((a, id) => a + (PART[id].watt || 0), 0); }
  fitPsu(o, extraW = 0) {
    const need = this.rigWatt(o) + extraW; const n = this.psuCount(o);
    const psus = this.partList('psu').sort((a, b) => a.cap - b.cap);
    const fit = psus.find((x) => x.cap * n >= need) || psus[psus.length - 1];
    return fit;
  }
  quickBase(uid) {
    const o = this.findObj(uid); if (!o || !o.parts) return false;
    const def = PLACEABLE[o.type];
    if (!o.parts.mobo) {
      const mbs = this.partList('mobo'); const best = Math.max(...mbs.map((m) => Math.min(m.slots, def.maxGpu)));
      const mb = mbs.filter((m) => Math.min(m.slots, def.maxGpu) === best).sort((a, b) => this.itemPrice(a) - this.itemPrice(b))[0];
      if (!mb || !this.setPart(uid, 'mobo', mb.id)) return false;
    }
    if (!o.parts.cpu) { const c = this.partList('cpu').sort((a, b) => this.itemPrice(a) - this.itemPrice(b))[0]; if (!c || !this.setPart(uid, 'cpu', c.id)) return false; }
    if (!o.parts.psu) { const ps = this.fitPsu(o, this.rigGpuCap(o) * 160); if (!ps || !this.setPart(uid, 'psu', ps.id)) return false; }
    return true;
  }
  fillGpus(uid, gpuId) {
    const o = this.findObj(uid); if (!o || !o.parts?.mobo) return 0;
    const cap = this.rigGpuCap(o); let n = 0;
    const maxCap = Math.max(0, o.parts.psu ? PART[o.parts.psu].cap : 0, ...this.partList('psu').map((x) => x.cap)) * this.psuCount(o); // ohne Netzteil im Handel kein -Infinity
    while (o.parts.gpus.length < cap && this.canAfford(this.itemPrice(PART[gpuId]))) {
      if (this.rigWatt(o) + PART[gpuId].watt > maxCap) { this.toast(`Kein Netzteil schafft mehr GPUs (max. ${maxCap} W)`, 'info'); break; }
      if (!this.setPart(uid, 'gpu', gpuId, o.parts.gpus.length)) break; n++;
    }
    if (o.parts.psu && this.rigWatt(o) > this.psuCap(o)) { const ps = this.fitPsu(o); if (ps && ps.id !== o.parts.psu) this.setPart(uid, 'psu', ps.id); }
    return n;
  }
  // Noch so einen: Rigs mit Teilen kommen fertig montiert (Montageaufschlag des Kontakts) oder als Bausatz (kit: Teile ins Lager)
  cloneCost(o, kit = false) {
    const def = PLACEABLE[o.type]; let c = this.itemPrice(def);
    if (o.parts) { for (const id of this.partIds(o)) c += this.itemPrice(PART[id]) * (id === o.parts.psu ? this.psuCount(o) : 1); }
    if (o.items) for (const it of o.items) c += this.itemPrice(PLACEABLE[it.id]);
    if (this.cloneRig(o) && !kit) c *= 1 + this.buildFee(o.type);
    return Math.round(c);
  }
  cloneRig(o) { return !!o?.parts && PLACEABLE[o.type]?.kind === 'rig' && this.partIds(o).length > 0; } // Rig mit Teilen: Kopie = fertig montierter Auftrag
  // Duplizieren nur mit Hardware, die es noch zu kaufen gibt: Name des ersten ausgelaufenen Teils, sonst null
  cloneBlocked(o) {
    const items = [PLACEABLE[o.type], ...(o.parts ? this.partIds(o).map((id) => PART[id]) : []), ...(o.items || []).map((it) => PLACEABLE[it.id])];
    const it = items.find((x) => x && !this.available(x)); return it ? it.name : null;
  }
  // Warum geht „Noch so einen“ nicht? '' = geht (Geld und Platz prüft der Aufrufer)
  cloneWhy(src, kit = false) {
    const blk = this.cloneBlocked(src); if (blk) return `${blk} gibt es nicht mehr zu kaufen`;
    const ov = this.cloneRig(src) && this.rigOverload(src); // auch als Bausatz nicht: dieselbe Karte liefe dort ebenso nicht
    if (ov) return `Netzteil zu schwach (${ov.w} W > ${ov.cap} W) – erst ein stärkeres einbauen, dann nachbauen`;
    return this.cloneStockOk(src) ? '' : `Kontingent: ${this.stockText()}`; // wie im Shop (orderWhy), sonst hieße es „Nicht genug Geld“
  }
  cloneObject(src, facId, x, z, rot, kit = false) {
    if (this.cloneBlocked(src)) return null;
    const rig = this.cloneRig(src); kit = kit && rig;
    if (rig && this.rigOverload(src)) return null; // nur mit passendem Netzteil (fertig montiert und als Bausatz)
    if (rig && !kit && !this.readyOk(src.type)) return null; // fertig montiert erst über einen Kontakt
    const cost = this.cloneCost(src, kit); if (!this.canAfford(cost)) return null;
    if (!this.cloneStockOk(src)) return null; // Kontingent erschöpft
    const def = PLACEABLE[src.type];
    if (!this.slotOk(facId, def)) return null; // alle Stellplätze belegt
    if (this.skillLock(def)) return null;
    const o = { uid: this.s.nextUid++, type: src.type, x, z, rot, coin: src.coin, broken: false, bought: this.s.day };
    if (src.prof && !kit) o.prof = src.prof;
    if (src.parts) o.parts = kit ? { mobo: null, cpu: null, psu: null, gpus: [] } : JSON.parse(JSON.stringify(src.parts));
    if (kit) { const np = this.psuCount(src); for (const id of this.partIds(src)) { const n = id === src.parts.psu ? np : 1; this.bagAdd(id, n); this.freshAdd(id, n); } o.kit = JSON.parse(JSON.stringify(src.parts)); }
    if (src.items) o.items = src.items.map((i) => ({ id: i.id, b: 0 }));
    this.s.cash -= cost; this.s.stats.spentHW += cost; this.cloneStockOk(src, true);
    if (def.kind === 'device' && def.look !== 'fpga' && def.look !== 'usb') this.s.flags.boughtAsic = true;
    this.addXp('hw', 10, true); this.rigNew(o, rig && !kit, facId);
    this.s.fac[facId].objects.push(o); if (rig && !kit) this.contactOrder(src.type); this.dayUpdate(true); this.capWarn(facId); this.emit('objects', facId); if (kit) this.emit('bag'); return o;
  }
  // ---------- Schnell bauen & Stellplätze (Kern-Kreislauf: mehr Geräte → Standort voll → größerer Standort) ----------
  // Stellplätze: Rigs, Einzelgeräte und Halter (Regal, Rack, Container) brauchen je einen, Kühlung und Deko nicht.
  // Standorte mit FACILITY.area (Fjordhalle) zählen nach Grundfläche: Platz = ein Feld von 0,5 × 0,5 m, ein Gerät belegt so viele Felder wie seine Fläche
  // (ASIC 1, Regal 2, Rack 6, 12er-Rahmen 3, Container 150); max = slots × area. So ist die Halle erst voll, wenn sie auch voll aussieht
  slotKind(def) { const k = def?.kind; return k === 'rig' || k === 'device' || k === 'holder'; }
  slotUnits(def, facId) { if (!this.slotKind(def)) return 0; if (!FACILITY[facId]?.area) return 1; const [w, d] = def.size || [0.5, 0.5]; return Math.max(1, Math.round(w / 0.5) * Math.round(d / 0.5)); }
  slotsUsed(facId) { let n = 0; for (const o of this.s.fac[facId]?.objects || []) n += this.slotUnits(PLACEABLE[o.type], facId); return n; }
  // Plätze mit Geräten, die schürfen können: Rig fertig bestückt (mit Karte), Einzelgerät, Regal/Rack mit mindestens einem Gerät – leere Gehäuse zählen für „voll“ nicht
  slotLive(o) { const d = PLACEABLE[o.type]; return d.kind === 'device' || (d.kind === 'rig' && this.pcReady(o)) || (d.kind === 'holder' && (o.items?.length || 0) > 0); }
  slotsLive(facId) { let n = 0; for (const o of this.s.fac[facId]?.objects || []) if (this.slotKind(PLACEABLE[o.type]) && this.slotLive(o)) n += this.slotUnits(PLACEABLE[o.type], facId); return n; }
  slotsMax(facId) { const F = FACILITY[facId]; if (!F) return Infinity; return F.area ? (F.slots ?? 0) * F.area : F.slots ?? Infinity; }
  slotOk(facId, def) { if (this.siteGone(facId)) return false; return !this.slotKind(def) || this.slotsUsed(facId) + this.slotUnits(def, facId) <= this.slotsMax(facId); } // Grenze: jedes aufgestellte Gerät belegt einen Platz (Fjordhalle: seine Fläche); in der gekündigten Wohnung gar nichts mehr
  // Wie viele Geräte dieser Art passen noch hin? (Fjordhalle: freie Fläche durch die Fläche des Geräts)
  slotsFree(facId, def) { const u = this.slotUnits(def, facId) || 1; return Math.max(0, Math.floor((this.slotsMax(facId) - this.slotsUsed(facId)) / u)); }
  // Belegung eines Standorts: Plätze, Strom am aktuellen Anschluss; voll = alle Plätze mit lauffähigen Geräten belegt oder letzter Ausbau zu 95 % ausgelastet
  facCap(facId) {
    const fd = FACILITY[facId], f = this.s.fac[facId], sm = this.summary?.[facId];
    const used = this.slotsUsed(facId), live = this.slotsLive(facId), max = this.slotsMax(facId), cf = this.fx('cap', facId);
    const capW = fd.power[f.power].kw * cf * 1000, maxW = fd.power[fd.power.length - 1].kw * cf * 1000, last = f.power >= fd.power.length - 1;
    const watt = sm && !sm.tripped ? sm.watt : 0, power = last && watt >= capW * 0.95;
    return { used, live, max, watt, capW, maxW, last, power, full: live >= max || power, fill: Math.min(1, Math.max(live / max, watt / (maxW * 0.95))) };
  }
  // Auslastung für Ziele: laufende Plätze (Rig mit GPU, Gerät, Halter anteilig nach Bestückung) bzw. Strom am letzten Ausbau
  facUse(facId) {
    let n = 0; for (const o of this.s.fac[facId]?.objects || []) { const d = PLACEABLE[o.type], u = this.slotUnits(d, facId); if (d.kind === 'device') n += u; else if (d.kind === 'rig') n += this.pcReady(o) ? u : 0; else if (d.kind === 'holder') n += u * Math.min(1, (o.items?.length || 0) / d.slots); }
    const c = this.facCap(facId); return Math.min(1, Math.max(n / c.max, c.watt / c.maxW));
  }
  // Erstmals voll: kleiner Story-Moment (ui: 'facfull'), merkt sich den Tag in s.full
  checkFull(silent = false) {
    const s = this.s; if (!s.full || !s.flags?.miningStarted) return;
    for (const id of s.unlocked) {
      if (s.full[id] || !this.summary?.[id] || this.siteGone(id)) continue;
      const c = this.facCap(id); if (!c.full) continue;
      s.full[id] = s.day || 1; if (silent) continue;
      const t = FULL_TALK[id]; if (t) { const m = { id: 'full:' + id, day: s.day, from: t.from, text: t.text, read: false }; s.messages.push(m); }
      this.emit('facfull', id, c);
    }
  }
  // Fertig bestückter Rig: Rahmen + Mainboard (meiste Plätze) + günstigste CPU + passendes Netzteil + Grafikkarten.
  // Kartenmodell nach Amortisation des vollen Rigs (zum regulären Strompreis – Mamas Gratisstrom endet), dann so viele Karten, wie bezahlbar sind (mind. 1).
  readyRig(type, facId = this.s.current, budget = this.s.cash, ready = true, day = this.s.day) {
    const def = PLACEABLE[type]; if (def?.kind !== 'rig' || !this.available(def, day)) return null;
    const mbs = this.partList('mobo'), cpus = this.partList('cpu'), psus = this.partList('psu').sort((a, b) => a.cap - b.cap); if (!mbs.length || !cpus.length || !psus.length) return null;
    const pr = (it) => this.itemPrice(it, day), capOf = (m) => Math.min(m.slots, def.maxGpu), top = Math.max(...mbs.map(capOf));
    const mb = mbs.filter((m) => capOf(m) === top).sort((a, b) => pr(a) - pr(b))[0], cpu = [...cpus].sort((a, b) => pr(a) - pr(b))[0];
    const np = this.psuCount({ type }), baseW = 25 + mb.watt + cpu.watt, el = this.elecPrice(facId, day, true);
    const cfgFor = (gp, n) => { const ps = psus.find((x) => x.cap * np >= baseW + n * gp.watt); return ps ? { type, mobo: mb.id, cpu: cpu.id, psu: ps.id, gpu: gp.id, n } : null; };
    let best = null, bv = -Infinity;
    const gl = this.partList('gpu'), full = (gp) => { let n = top, c = null; while (n >= 1 && !(c = cfgFor(gp, n))) n--; return c; };
    // Belastungsprobe: halber Ertrag (die Schwierigkeit steigt) zum regulären Strompreis – so gewinnen sparsame Karten statt Ladenhüter
    const stress = (c) => { const st = this.buildStats(c, facId, ready, day, el), net = st.rev * 0.5 - (st.rev - st.net); return { net, roi: net > 0 ? st.price / net : Infinity }; };
    const rows = gl.map((gp) => { const c = full(gp); return c && { gp, c, t: stress(c) }; }).filter(Boolean);
    const score = (r) => (r.t.net > 0 ? 1e6 - r.t.roi : r.t.net); // erst rentabel, dann kürzeste Amortisation
    for (const r of rows) if (score(r) > bv) { bv = score(r); best = r; }
    // bezahlbare Alternative (mind. 1 Karte), wenn sie höchstens doppelt so lange zum Amortisieren braucht wie das beste Modell
    const one = (r) => { const c1 = cfgFor(r.gp, 1); return c1 && this.buildStats(c1, facId, ready, day).price <= budget; };
    if (best && !one(best)) { let alt = null; for (const r of rows) if (one(r) && r.t.net > 0 && (!(best.t.net > 0) || r.t.roi <= best.t.roi * 2) && (!alt || score(r) > score(alt))) alt = r; if (alt) best = alt; }
    best = best?.c;
    if (!best) return null;
    let out = null; for (let n = best.n; n >= 1; n--) { const c = cfgFor(PART[best.gpu], n); if (!c) continue; out = this.buildStats(c, facId, ready, day); if (out.price <= budget) break; }
    if (out && out.price > budget) out = this.buildStats(best, facId, ready, day); // nichts bezahlbar: den vollen Rig zeigen (mit „Dir fehlen …“)
    return out;
  }
  // Build = Gehäuse + Mainboard + CPU + Netzteil (bei 8er-Rahmen doppelt) + n gleiche GPUs
  buildParts(cfg) { const n = Math.max(0, Math.min(cfg.n || 0, this.buildCap(cfg))); return { mobo: cfg.mobo || null, cpu: cfg.cpu || null, psu: cfg.psu || null, gpus: cfg.gpu ? Array(n).fill(cfg.gpu) : [] }; }
  buildCap(cfg) { const def = PLACEABLE[cfg.type], mb = PART[cfg.mobo]; return def && mb ? Math.min(def.maxGpu, mb.slots) : 0; }
  buildStats(cfg, facId = this.s.current, ready = true, day = this.s.day, elec = null) {
    const def = PLACEABLE[cfg.type], parts = this.buildParts(cfg), np = this.psuCount({ type: cfg.type }), pr = (it) => (it ? this.itemPrice(it, day) : 0);
    const ids = [parts.mobo, parts.cpu, ...parts.gpus].filter(Boolean), watt = 25 + ids.reduce((a, id) => a + (PART[id].watt || 0), 0), cap = parts.psu ? PART[parts.psu].cap * np : 0;
    const kit = pr(def) + ids.reduce((a, id) => a + pr(PART[id]), 0) + pr(PART[parts.psu]) * np, price = Math.round(ready ? kit * (1 + this.buildFee(cfg.type)) : kit);
    const hash = {}; for (const id of [parts.cpu, ...parts.gpus].filter(Boolean)) for (const [a, v] of Object.entries(PART[id].hash)) hash[a] = (hash[a] || 0) + v;
    const vram = parts.gpus.length ? Math.min(...parts.gpus.map((id) => PART[id].vram)) : 99, ok = !!(parts.mobo && parts.cpu && parts.psu) && watt <= cap;
    const coin = ok ? this.bestCoin(hash, vram, day) : null, rev = coin ? this.revenueFor(hash, coin, vram, day) : 0, w = Math.round(watt * this.fx('rigPower')), net = rev - (w / 1000) * 24 * (elec ?? this.elecPrice(facId, day, true)); // Katalog: regulärer Strompreis (Mamas Gratisstrom endet bald)
    const why = !parts.mobo ? 'Mainboard fehlt' : !parts.cpu ? 'Prozessor fehlt' : !parts.psu ? 'Netzteil fehlt' : watt > cap ? `Netzteil zu schwach (${watt} W > ${cap} W)` : '';
    return { ...cfg, n: parts.gpus.length, parts, np, price, kit: Math.round(kit), rev, net, watt: w, cap, coin, hash, ok, why, ready, roi: net > 0 ? price / net : Infinity, template: { type: cfg.type, rot: 0, coin: 'auto', parts } };
  }
  buildBlocked(cfg) { const items = [PLACEABLE[cfg.type], ...[cfg.mobo, cfg.cpu, cfg.psu, cfg.n > 0 ? cfg.gpu : null].filter(Boolean).map((id) => PART[id])]; const it = items.find((x) => !x || !this.available(x)); return it ? it.name || 'Teil' : null; }
  // Build platzieren: fertig montiert (Teile drin, +10 %) oder als Bausatz (leeres Gehäuse, Teile ins Lager)
  placeBuild(cfg, facId, x, z, rot, ready = true) {
    const def = PLACEABLE[cfg.type]; if (def?.kind !== 'rig' || this.buildBlocked(cfg) || !this.slotOk(facId, def) || this.skillLock(def)) return null;
    if (ready && !this.readyOk(cfg.type)) return null; // fertig montiert erst über einen Kontakt (Kemal, Jonas)
    const st = this.buildStats(cfg, facId, ready); if (!st.ok) return null; // auch als Bausatz nur mit passendem Netzteil
    if (!this.canAfford(st.price)) return null;
    const o = { uid: this.s.nextUid++, type: cfg.type, x, z, rot, coin: 'auto', broken: false, bought: this.s.day, parts: ready ? JSON.parse(JSON.stringify(st.parts)) : { mobo: null, cpu: null, psu: null, gpus: [] } };
    if (!ready) { const p = st.parts; for (const id of [p.mobo, p.cpu, ...p.gpus]) if (id) { this.bagAdd(id, 1); this.freshAdd(id, 1); } if (p.psu) { this.bagAdd(p.psu, st.np); this.freshAdd(p.psu, st.np); } o.kit = JSON.parse(JSON.stringify(p)); } // kit: welche Teile zu diesem Bausatz gehören (Serien-Einbau)
    this.s.cash -= st.price; this.s.stats.spentHW += st.price; this.addXp('hw', 10, true); this.rigNew(o, ready, facId);
    this.s.lastBuild = { type: cfg.type, mobo: cfg.mobo, cpu: cfg.cpu, psu: cfg.psu, gpu: cfg.gpu, n: st.n, ready };
    this.s.fac[facId].objects.push(o); if (ready) this.contactOrder(cfg.type); this.dayUpdate(true); this.capWarn(facId); this.emit('objects', facId); if (!ready) this.emit('bag'); return o;
  }
  // ---------- Kontakte: fertig montierte Hardware gibt es erst über Leute, die man kennenlernt (src/data/contacts.js) ----------
  contactState(id) { return this.s.contacts?.[id] || null; }
  contactMet(id) { return !!this.s.contacts?.[id]?.met; }
  contactOn(id) { return !!this.s.contacts?.[id]?.on; }
  readyBy(type) { return READY_BY[type] || null; } // wer liefert diesen Typ fertig bestückt?
  readyOk(type) { const c = READY_BY[type]; return !c || this.contactOn(c); } // Typen ohne Kontakt: immer
  contactTier(id) { const n = this.s.contacts?.[id]?.n || 0; let t = 0; for (let i = 0; i < FEE_TIERS.length; i++) if (n >= FEE_TIERS[i].n) t = i; return t; }
  buildFee(type) { const c = READY_BY[type]; return c ? FEE_TIERS[this.contactTier(c)].fee : BUILD_FEE; }
  // Meldet er sich jetzt? (Ereignis-Bedingung): noch nicht kennengelernt, möglich, und selbst gebaut oder spätestens am Stichtag
  contactDue(id) { const c = CONTACT[id], s = this.s; return !!c && !this.contactMet(id) && c.can(s, this) && (c.trigger(s, this) || s.day >= c.due(s)); }
  // Kennenlernen: save = Nummer gespeichert (sonst später über die Kontaktliste anrufen)
  meetContact(id, save = true) {
    const c = CONTACT[id]; if (!c) return false; const st = ((this.s.contacts ||= {})[id] ||= { met: 0, on: 0, n: 0 });
    st.met ||= this.s.day || 1;
    if (save && !st.on) { st.on = this.s.day || 1; this.s.messages.push({ id: `ct:${id}:hi`, day: this.s.day, from: c.name, text: c.lines.hello, read: true }); } // die Antwort im Ereignis zeigt die Zeile schon
    this.emit('contact', id); return true;
  }
  callContact(id) {
    const st = this.s.contacts?.[id], c = CONTACT[id]; if (!c || !st?.met || st.on) return false;
    st.on = this.s.day || 1; this.contactMsg(id, c.lines.call); this.logStory('contact', `${c.name} (${c.biz}) angerufen – ${c.callLog || 'liefert jetzt fertig montiert'}`);
    this.emit('contact', id); return true;
  }
  contactMsg(id, text) { const c = CONTACT[id]; if (!c || !text) return; const m = { id: `ct:${id}:${this.s.day}:${Math.random().toString(36).slice(2, 6)}`, day: this.s.day, from: c.name, text, read: false }; this.s.messages.push(m); this.emit('message', m); }
  // Fertig montierter Auftrag: zählt für den Stammkunden-Rabatt; erste Lieferung, Rabattstufen und jede 5. Lieferung mit Nachricht
  contactOrder(type) {
    const id = READY_BY[type], st = id && this.s.contacts?.[id]; if (!st) return;
    const t0 = this.contactTier(id); st.n = (st.n || 0) + 1; const t1 = this.contactTier(id), L = CONTACT[id].lines;
    if (t1 > t0) this.contactMsg(id, L.tier[t1]);
    else if (st.n === 1) this.contactMsg(id, L.first);
    else if (st.n % 5 === 0) this.contactMsg(id, L.order[(st.n / 5 - 1) % L.order.length]);
  }
  // Alte Spielstände (ohne s.contacts): wer schon so weit ist oder fertige Geräte gekauft hat, kennt die Leute schon – still, ohne Ereignis
  migrateContacts(s) {
    const lb = s.lastBuild, kinds = (types) => { let n = 0; for (const f of Object.values(s.fac || {})) for (const o of f.objects || []) if (types.includes(o.type)) n++; return n; }; // auch leere Gehäuse: wer schon Rigs aufstellt, behält „Fertig bestückt“
    const kemal = s.chapter >= 1 || s.day >= CONTACT.kemal.due(s) || kinds(CONTACTS.flatMap((c) => c.types)) >= 2 || !!lb?.ready;
    const jonas = s.chapter >= 2 || (s.unlocked.includes('keller') && s.day >= CONTACT.jonas.due(s)) || kinds(CONTACT.jonas.types) > 0 || (!!lb?.ready && CONTACT.jonas.types.includes(lb.type));
    const lq = !!s.flags?.gmbh || s.unlocked.some((id) => FACILITY[id]?.tier >= 3); // Großhändler: ab GmbH oder Lagerhalle
    for (const [id, on] of [['kemal', kemal], ['jonas', jonas], ['lindqvist', lq]]) if (on) { s.contacts[id] = { met: s.day || 1, on: s.day || 1, n: 0 }; s.ev.done[CONTACT[id].intro] = 'migr'; }
  }
  // ---------- Teile-Lager: kaufen, einbauen, ausbauen, tauschen, verkaufen ----------
  bagN(id) { return this.s.bag?.[id] || 0; }
  bagAdd(id, n = 1) { const b = (this.s.bag ||= {}); b[id] = (b[id] || 0) + n; if (b[id] <= 0) delete b[id]; }
  bagList(type = null) { return Object.entries(this.s.bag || {}).filter(([id, n]) => n > 0 && PART[id] && (!type || PART[id].type === type)).map(([id, n]) => ({ id, n, part: PART[id] })).sort((a, b) => b.part.releaseDay - a.part.releaseDay); }
  // Schrauben-EP gibt es nur für neu gekaufte Teile (sonst ließe sich durch Aus- und Einbauen endlos EP sammeln)
  freshAdd(id, n) { const f = (this.s.fresh ||= {}); f[id] = Math.max(0, (f[id] || 0) + n); if (!f[id]) delete f[id]; }
  bagCount() { let n = 0; for (const v of Object.values(this.s.bag || {})) n += v; return n; }
  partResale(id) { return Math.round(this.itemPrice(PART[id]) * 0.5); }
  bagValue() { let v = 0; for (const [id, n] of Object.entries(this.s.bag || {})) if (PART[id] && n > 0) v += this.partResale(id) * n; return v; }
  buyPart(id, n = 1) {
    const it = PART[id]; if (!it || !this.available(it)) return 0; const p = this.itemPrice(it); let k = 0;
    while (k < n && this.canAfford(p)) { this.s.cash -= p; this.s.stats.spentHW += p; this.bagAdd(id, 1); this.freshAdd(id, 1); k++; }
    if (k) { this.addXp('hw', 3 * k, true); this.emit('bag'); }
    return k;
  }
  sellPart(id, n = 1) { const k = Math.min(n, this.bagN(id)); if (k <= 0) return 0; const v = this.partResale(id) * k; this.s.cash += v; this.bagAdd(id, -k); if ((this.s.fresh?.[id] || 0) > this.bagN(id)) this.freshAdd(id, this.bagN(id) - this.s.fresh[id]); this.emit('bag'); return v; }
  // Warum passt das Teil nicht? '' = passt
  installWhy(o, id, idx = null) {
    const it = PART[id], p = o?.parts; if (!it || !p) return 'Passt nicht';
    if (this.bagN(id) < (it.type === 'psu' ? this.psuCount(o) : 1)) return it.type === 'psu' && this.psuCount(o) > 1 ? `Dieser Rahmen braucht ${this.psuCount(o)} Netzteile` : 'Nicht im Lager';
    if ((it.type === 'cpu' || it.type === 'gpu') && !p.mobo) return 'Erst ein Mainboard einbauen';
    if (it.type === 'gpu' && (idx == null || !p.gpus[idx]) && p.gpus.length >= this.rigGpuCap(o)) return 'Alle Steckplätze belegt';
    return this.psuWhy(o, id, idx);
  }
  // Reicht das Netzteil nach dem Einbau? '' = ja (ohne Netzteil im Rig wird nicht geprüft – das kommt beim Netzteil selbst)
  psuWhy(o, id, idx = null) {
    const it = PART[id], p = o.parts, ps = it.type === 'psu' ? it : p.psu ? PART[p.psu] : null; if (!ps) return '';
    const w = this.wattAfter(o, id, idx), cap = this.psuCap(o, ps); if (w <= cap) return '';
    return it.type === 'psu' ? `Zu schwach für diesen Rig (${w} W nötig)` : `Netzteil zu schwach (${w} W > ${cap} W) – erst ein stärkeres einbauen`;
  }
  // Verbrauch des Rigs nach dem Einbau (ersetzt das Teil an der Stelle; neues Mainboard wirft überzählige Karten raus)
  wattAfter(o, id, idx = null) {
    const it = PART[id], p = o.parts; let w = this.rigWatt(o);
    if (it.type === 'psu') return w;
    if (it.type === 'gpu') return w - (idx != null && p.gpus[idx] ? PART[p.gpus[idx]].watt || 0 : 0) + (it.watt || 0);
    w += (it.watt || 0) - (p[it.type] ? PART[p[it.type]].watt || 0 : 0);
    if (it.type === 'mobo') for (const gid of p.gpus.slice(Math.min(PLACEABLE[o.type].maxGpu, it.slots))) w -= PART[gid].watt || 0;
    return w;
  }
  // Neu kaufen und gleich einbauen (Inspektor, Teile-Auswahl): reicht das Netzteil nicht, kommt das passende gleich mit (das alte ins Lager)
  buyPlan(o, id, idx = null) {
    const it = PART[id], p = o?.parts; if (!it || !p) return null;
    if (!this.available(it)) return { why: 'Nicht mehr im Handel' };
    if ((it.type === 'cpu' || it.type === 'gpu') && !p.mobo) return { why: 'Erst ein Mainboard einbauen' };
    if (it.type === 'gpu' && (idx == null || !p.gpus[idx]) && p.gpus.length >= this.rigGpuCap(o)) return { why: 'Alle Steckplätze belegt' };
    const np = this.psuCount(o), n = it.type === 'psu' ? np : 1, price = this.itemPrice(it) * n;
    if (it.type === 'psu') { const w = this.rigWatt(o); if (w > it.cap * np) return { why: `Zu schwach für diesen Rig (${w} W nötig)` }; return { id, n, price, psu: null, np: 0, extra: 0, total: price, why: '' }; }
    let psu = null, extra = 0;
    if (p.psu) {
      const w = this.wattAfter(o, id, idx);
      if (w > this.psuCap(o)) {
        psu = this.partList('psu').sort((a, b) => a.cap - b.cap || this.itemPrice(a) - this.itemPrice(b)).find((x) => x.cap * np >= w);
        if (!psu) return { why: `Dafür reicht kein Netzteil im Handel (${w} W nötig)` };
        extra = this.itemPrice(psu) * np;
      }
    }
    return { id, n, price, psu: psu?.id || null, np: psu ? np : 0, extra, total: price + extra, why: '' };
  }
  buyInstall(uid, id, idx = null) {
    const o = this.findObj(uid), pl = this.buyPlan(o, id, idx); if (!pl || pl.why || !this.canAfford(pl.total)) return null;
    if (pl.psu) { if (this.buyPart(pl.psu, pl.np) < pl.np || !this.installPart(uid, pl.psu)) return null; }
    if (this.buyPart(id, pl.n) < pl.n || !this.installPart(uid, id, idx)) return null;
    return pl;
  }
  // Netzteil überlastet? { w, cap } sonst null
  rigOverload(o) { const p = o?.parts; if (!p?.psu) return null; const w = this.rigWatt(o), cap = this.psuCap(o); return w > cap ? { w, cap } : null; }
  installPart(uid, id, idx = null) {
    const o = this.findObj(uid); if (!o?.parts || this.installWhy(o, id, idx)) return false;
    const it = PART[id], p = o.parts, n = it.type === 'psu' ? this.psuCount(o) : 1;
    if (it.type === 'gpu') { if (idx != null && p.gpus[idx]) this.bagAdd(p.gpus.splice(idx, 1)[0], 1); p.gpus.push(id); if (this.s.flags.miningStarted) this.s.flags.boughtGpu = true; if (BIOSMOD.cards.includes(id)) delete o.bios; } // neue Karte kommt hinten dazu (Einbau-Animation); neue Polaris-Karte: BIOS noch nicht geflasht
    else {
      if (p[it.type]) this.bagAdd(p[it.type], n);
      p[it.type] = id; if (it.type === 'psu') delete o.psuMod;
      if (it.type === 'mobo') { const cap = this.rigGpuCap(o); while (p.gpus.length > cap) this.bagAdd(p.gpus.pop(), 1); }
    }
    this.bagAdd(id, -n); const fresh = (this.s.fresh?.[id] || 0) > 0; if (fresh) this.freshAdd(id, -n);
    if (o.kit && this.pcReady(o) && !this.kitPlan(o).length) { delete o.kit; this.s.stats.kits = (this.s.stats.kits || 0) + 1; } // Bausatz fertig (auch Teil für Teil eingebaut)
    if (!this.s.flags.miningStarted && o.type === 'tower' && (this.isFirstPc(o) ? this.firstReady(o) : this.pcReady(o))) this.s.flags.pcBuilt = true;
    if (fresh) this.addXp('hw', 15);
    this.dayUpdate(true); if (it.type === 'gpu') this.capWarn(this.facOf(uid)); this.emit('objects', this.facOf(uid)); this.emit('bag'); return true;
  }
  // ---------- Bausätze in Serie einbauen ----------
  // Einbauplan aus dem Lager: zuerst die Teile, die zu diesem Bausatz gehören (o.kit), sonst passende Teile aus dem Lager.
  // bag: geteiltes Lager-Abbild, wenn mehrere Bausätze nacheinander geplant werden
  kitPlan(o, bag = null, res = null) {
    const p = o?.parts; if (!p) return [];
    if (!bag) { bag = { ...(this.s.bag || {}) }; if (!o.kit) { res = this.kitReserved(o.uid); for (const [id, n] of Object.entries(res)) bag[id] = (bag[id] || 0) - n; } } // ohne eigenen Bausatz: nichts nehmen, was anderen Bausätzen gehört
    const def = PLACEABLE[o.type], np = this.psuCount(o), out = [], take = (id, n = 1) => { if (!id || !PART[id] || (bag[id] || 0) < n) return false; bag[id] -= n; out.push(id); return true; };
    const k = o.kit, pick = (t) => this.bagList(t).find((b) => (bag[b.id] || 0) >= (t === 'psu' ? np : 1))?.id;
    let mobo = p.mobo;
    if (!mobo) { const id = k?.mobo && (bag[k.mobo] || 0) >= 1 ? k.mobo : k ? null : pick('mobo'); if (take(id)) mobo = id; }
    if (!mobo) return out; // ohne Mainboard passen weder CPU noch Karten
    if (!p.cpu) take(k?.cpu && (bag[k.cpu] || 0) >= 1 ? k.cpu : k ? null : pick('cpu'));
    if (!p.psu) take(k?.psu && (bag[k.psu] || 0) >= np ? k.psu : k ? null : pick('psu'), np); // Netzteil: np Stück, im Plan einmal (installPart nimmt alle)
    let free = Math.min(def.maxGpu, PART[mobo].slots) - p.gpus.length;
    if (k) { const have = [...p.gpus]; for (const id of k.gpus || []) { if (free <= 0) break; const i = have.indexOf(id); if (i >= 0) { have.splice(i, 1); continue; } if (take(id)) free--; } }
    else for (const b of this.bagList('gpu')) while (free > 0 && take(b.id)) free--;
    const ps = p.psu || out.find((id) => PART[id].type === 'psu'); // Karten, für die das Netzteil nicht reicht, bleiben im Lager (sonst bliebe der Bausatz ewig „offen“)
    if (ps) { const cap = PART[ps].cap * np; let w = this.rigWatt(o) + out.reduce((a, id) => a + (PART[id].type === 'psu' ? 0 : PART[id].watt || 0), 0); for (let i = out.length - 1; i >= 0 && w > cap; i--) if (PART[out[i]].type === 'gpu') { w -= PART[out[i]].watt || 0; bag[out[i]] = (bag[out[i]] || 0) + 1; out.splice(i, 1); } }
    return out;
  }
  // Teile, die offene Bausätze (o.kit) noch brauchen – gehören ihnen, auch wenn sie im gemeinsamen Lager liegen
  kitReserved(except = null) {
    const r = {}, need = (id, n) => { if (id) r[id] = (r[id] || 0) + n; };
    for (const f of this.s.unlocked) for (const o of this.s.fac[f]?.objects || []) {
      if (!o.kit || !o.parts || o.uid === except) continue;
      if (!o.parts.mobo) need(o.kit.mobo, 1); if (!o.parts.cpu) need(o.kit.cpu, 1); if (!o.parts.psu) need(o.kit.psu, this.psuCount(o));
      const have = [...o.parts.gpus]; for (const id of o.kit.gpus || []) { const i = have.indexOf(id); if (i >= 0) have.splice(i, 1); else need(id, 1); }
    }
    return r;
  }
  // Offene Bausätze am Standort: Rigs, die noch nicht laufen und für die Teile im Lager liegen
  kitsOpen(facId = this.s.current) {
    const bag = { ...(this.s.bag || {}) }, res = this.kitReserved(); for (const [id, n] of Object.entries(res)) bag[id] = (bag[id] || 0) - n; // erst die Bausätze mit eigenen Teilen, dann Gehäuse mit Lagerteilen
    const rigs = (this.s.fac[facId]?.objects || []).filter((o) => o.parts && PLACEABLE[o.type].kind === 'rig' && (!this.pcReady(o) || o.kit));
    const kb = { ...(this.s.bag || {}) }, withKit = rigs.filter((o) => o.kit && this.kitPlan(o, kb).length > 0);
    return [...withKit, ...rigs.filter((o) => !o.kit && this.kitPlan(o, bag).length > 0)];
  }
  assembleKit(uid) {
    const o = this.findObj(uid); if (!o?.parts) return 0; let n = 0;
    for (const id of this.kitPlan(o)) if (this.installPart(uid, id)) n++;
    if (o.kit && this.pcReady(o) && !this.kitPlan(o).length) { delete o.kit; this.s.stats.kits = (this.s.stats.kits || 0) + 1; } // fertig geschraubt (oder Rest nicht mehr im Lager)
    return n;
  }
  assembleAll(facId = this.s.current) { let kits = 0, parts = 0; for (const o of this.kitsOpen(facId)) { const n = this.assembleKit(o.uid); if (n) { kits++; parts += n; } } return { kits, parts }; }
  // Ausbauen: Teil zurück ins Lager. Ohne Mainboard kommen auch CPU und Karten raus; ohne Pflichtteil steht das Gerät still
  removePart(uid, slot, idx = 0) {
    const o = this.findObj(uid), p = o?.parts; if (!p) return false;
    if (slot === 'gpu') { if (!p.gpus[idx]) return false; this.bagAdd(p.gpus.splice(idx, 1)[0], 1); }
    else {
      if (!p[slot]) return false;
      this.bagAdd(p[slot], slot === 'psu' ? this.psuCount(o) : 1); p[slot] = null; if (slot === 'psu') delete o.psuMod;
      if (slot === 'mobo') { if (p.cpu) { this.bagAdd(p.cpu, 1); p.cpu = null; } while (p.gpus.length) this.bagAdd(p.gpus.pop(), 1); }
    }
    this.dayUpdate(true); this.emit('objects', this.facOf(uid)); this.emit('bag'); return true;
  }
  // Eingebautes Teil direkt verkaufen (Gebrauchtpreis wie im Lager) – auch aus dem ersten PC, der selbst bleibt: Notausgang, wenn Papa nicht mehr hilft.
  // Mainboard, CPU und Netzteil erst mit „Mehr PCs“ (wie das Ausbauen im Fenster), die Grafikkarte immer
  canSellPart(o, slot, idx = 0) { const p = o?.parts; if (!p || !this.has('build')) return false; if (slot === 'gpu') return !!p.gpus[idx]; return !!p[slot] && this.has('rigs'); }
  sellPartOf(uid, slot, idx = 0) {
    const o = this.findObj(uid), p = o?.parts; if (!this.canSellPart(o, slot, idx)) return 0;
    const id = slot === 'gpu' ? p.gpus[idx] : p[slot], n = slot === 'psu' ? this.psuCount(o) : 1, had = this.bagN(id);
    if (!this.removePart(uid, slot, idx)) return 0;
    return this.sellPart(id, Math.min(n, this.bagN(id) - had)); // nur das eben ausgebaute Teil (ohne Mainboard kommen CPU und Karten ins Lager)
  }
  // Kosten/Ertrag eines Geräts am Standort (Katalog): Netto pro Tag und Amortisation in Tagen
  devOffer(def, facId = this.s.current, day = this.s.day) {
    const h = { [def.algo]: def.hash * this.fx('asicHash') }, c = this.bestCoin(h, def.vram || 99, day), rev = c ? this.revenueFor(h, c, def.vram || 99, day) : 0;
    const net = rev - (def.watt * this.fx('asicPower') / 1000) * 24 * this.elecPrice(facId, day, true), price = this.itemPrice(def, day);
    return { price, rev, net, coin: c, roi: net > 0 ? price / net : Infinity };
  }
  holderAdd(uid, devId, n = 1) {
    const o = this.findObj(uid); if (!o || !o.items) return 0;
    const def = PLACEABLE[o.type], dev = PLACEABLE[devId]; if (!dev) return 0;
    const p0 = this.itemPrice(dev);
    let added = 0;
    n = Math.min(n, this.stockLeft(dev), def.slots - o.items.length); // Kontingent, freie Plätze
    let k = n; while (k > 0 && !this.canAfford(p0 * k)) k--;
    const price = p0;
    while (added < k) { insertMiner(o, devId); this.s.cash -= price; this.s.stats.spentHW += price; added++; }
    this.stockUse(dev, added);
    if (added) { if (dev.look !== 'fpga' && dev.look !== 'usb') this.s.flags.boughtAsic = true; this.addXp('hw', 2 * added, true); this.dayUpdate(true); this.capWarn(this.facOf(uid)); this.emit('objects', this.facOf(uid)); }
    return added;
  }
  holderRemove(uid, idx) {
    const o = this.findObj(uid); if (!o || !o.items[idx]) return;
    const it = o.items[idx];
    this.s.cash += Math.round(this.itemPrice(PLACEABLE[it.id]) * (it.b ? 0.2 : 0.5));
    o.items.splice(idx, 1); this.dayUpdate(true); this.emit('objects', this.facOf(uid));
  }
  holderSellAll(uid, devId) {
    const o = this.findObj(uid); if (!o) return;
    for (let i = o.items.length - 1; i >= 0; i--) if (!devId || o.items[i].id === devId) { const it = o.items[i]; this.s.cash += Math.round(this.itemPrice(PLACEABLE[it.id]) * (it.b ? 0.2 : 0.5)); o.items.splice(i, 1); }
    this.dayUpdate(true); this.emit('objects', this.facOf(uid));
  }
  repairCost(o) {
    if (this.canReplaceFan(o) && !o.items?.some((it) => it.b)) return 35;
    if (o.items) { let c = 0; for (const it of o.items) if (it.b) c += this.itemPrice(PLACEABLE[it.id]) * 0.08; return Math.round(c * this.fx('repair')); }
    let base = this.itemPrice(PLACEABLE[o.type]);
    if (o.parts) for (const pid of this.partIds(o)) base += this.itemPrice(PART[pid]);
    return Math.max(5, Math.round(base * 0.08 * this.fx('repair') * this.wreckMul(o))); // wreckMul: C-Ware vom Gebrauchtmarkt (src/sim/skills_einkauf.js)
  }
  brokenIn(facId) { let n = 0, c = 0; for (const o of this.s.fac[facId].objects) { if (o.broken || (o.items && o.items.some((i) => i.b))) { n++; c += this.repairCost(o); } } return { n, c }; }
  repairAll(facId) { let n = 0; for (const o of this.s.fac[facId].objects) if ((o.broken || (o.items && o.items.some((i) => i.b))) && this.repair(o.uid)) n++; return n; }
  repair(uid) {
    const o = this.findObj(uid); if (!o) return false;
    const c = this.repairCost(o); if (!this.canAfford(c)) return false;
    if (!(o.broken || o.items?.some((it) => it.b))) {
      if (!this.canReplaceFan(o)) return false;
      this.s.cash -= c; o.hp = 70; this.restored(o);
      this.dayUpdate(true); this.emit('objects', this.facOf(uid)); return true;
    }
    this.s.cash -= c; o.hp = 85; this.restored(o); o.broken = false; delete o.defect; delete o.wreck; delete o.fa; delete o.far; if (o.items) o.items.forEach((it) => { it.b = 0; delete it.fa; delete it.far; }); // „Reparieren lassen“: Händler-Service zum vollen Preis
    this.dayUpdate(true); this.emit('objects', this.facOf(uid)); return true;
  }

  // ---------- Online-Shop: Bestellen, Pakete, Bestand „zum Aufstellen“ ----------
  // Paket-Modus (neue Spiele, bis die Werkstatt frei ist): bestellt wird sofort bezahlt, geliefert am nächsten Morgen als Paket
  // vor die Wohnungstür (alle Bestellungen eines Tages in einem Paket). Aufheben: Teile ins Lager (frisch, Schrauben-EP beim Einbau),
  // Platzierbares (Gehäuse, Bausätze, fertige PCs, Miner, Kühlung, Deko) in den Bestand s.unpacked – Aufstellen kostet dann nichts mehr.
  // s.orders: [{ day, due, items }] · s.parcels: [{ id, label, items, day }] (Welt: world.syncParcels, Aufheben: world.onParcel(id))
  // Posten: { k: 'part', id, n } | { k: 'place', type, parts?, kit?, items?, coin?, ready? } | { k: 'dev', id, n, holder } (Geräte für ein Regal)
  // Die Sofort-Funktionen (buyPart, placeBuild, cloneObject, addObject …) bleiben unverändert – Bots, Tests und spätere Kapitel nutzen sie.
  parcelMode() { const s = this.s; return !!s.flags?.parcels && !s.unlocked.includes('werkstatt'); }
  static emptyParts() { return { mobo: null, cpu: null, psu: null, gpus: [] }; }
  // Alles, was bestellt, unterwegs, vor der Tür oder ausgepackt ist (Platzprüfung, Vermögen)
  pendingItems(withStock = true) { const s = this.s, out = []; for (const o of s.orders || []) out.push(...o.items); for (const p of s.parcels || []) out.push(...p.items); if (withStock) for (const e of s.unpacked || []) out.push({ k: 'place', ...e }); return out; }
  pendingSlots() { let n = 0; for (const it of this.pendingItems()) if (it.k === 'place' && this.slotKind(PLACEABLE[it.type])) n++; for (const p of this.s.ek?.pre || []) if (this.slotKind(PLACEABLE[p.id])) n += p.n; return n; } // ek.pre: offene Vorbestellungen (src/sim/skills_einkauf.js)
  pendingHolder(uid) { let n = 0; for (const it of this.pendingItems(false)) if (it.k === 'dev' && it.holder === uid) n += it.n; return n; }
  pendingParts() { const m = {}; for (const it of this.pendingItems(false)) if (it.k === 'part') m[it.id] = (m[it.id] || 0) + it.n; return m; } // unterwegs oder vor der Tür
  // Freie Stellplätze für Bestellungen: an allen Standorten, wo das Gerät stehen darf – minus alles, was schon bestellt oder ausgepackt ist
  orderRoom(def) {
    if (!this.slotKind(def)) return Infinity; let free = 0;
    for (const id of this.liveSites()) if (this.placeableAllowed(def, id)) free += this.slotsFree(id, def); // Fjordhalle: nach Fläche
    return free - this.pendingSlots() + this.lagerCap(); // Fähigkeit „Lager und Logistik“: Kellerabteil und Hochregale (src/sim/skills_einkauf.js)
  }
  orderRoomOk(def) { return this.orderRoom(def) >= 1; }
  itemGpus(it) { if (it.k === 'part') return PART[it.id]?.type === 'gpu' ? it.n : 0; if (it.k === 'place') return (it.parts?.gpus?.length || 0) + (it.kit?.gpus?.length || 0); return 0; }
  orderAdd(items, cost) {
    const s = this.s; s.cash -= cost; s.stats.spentHW += cost; s.orders ||= [];
    let o = s.orders.find((x) => x.day === s.day); if (!o) { o = { day: s.day, due: s.day + 1, items: [] }; s.orders.push(o); } // Bestellungen eines Tages kommen zusammen
    for (const it of items) { const same = it.k === 'part' && o.items.find((x) => x.k === 'part' && x.id === it.id); if (same) same.n += it.n; else o.items.push(it); }
    if (items.some((it) => this.itemGpus(it) > 0)) s.flags.gpuOrdered ||= s.day || 1;
    this.learned('build'); this.dayUpdate(true); this.emit('orders'); return o;
  }
  // Einzelne Teile ins Lager bestellen (wie buyPart)
  orderPart(id, n = 1) {
    const it = PART[id]; if (!it || !this.available(it) || !(n >= 1)) return 0; const p = this.itemPrice(it);
    let k = 0; while (k < n && this.canAfford(p * (k + 1))) k++; if (!k) return 0;
    this.orderAdd([{ k: 'part', id, n: k }], p * k); this.addXp('hw', 3 * k, true);
    return k;
  }
  // Warum geht die Bestellung nicht? '' = geht (für Geräte, Halter, Kühlung, Deko, leere Gehäuse)
  orderWhy(def) {
    if (!def || !this.available(def)) return 'Nicht mehr im Handel';
    if (this.stockLeft(def) < 1) return `Kontingent: ${this.stockText()}`;
    const lk = this.skillLock(def); if (lk) return lk;
    if (!this.orderRoomOk(def)) return this.lagerFullWhy() || (this.pendingSlots() ? 'Kein Platz mehr – Bestelltes und Ausgepacktes belegt schon alle freien Plätze' : 'Kein Platz mehr – Zeit für einen größeren Standort');
    if (!this.canAfford(this.itemPrice(def))) return 'Nicht genug Geld';
    return '';
  }
  orderPlace(type) {
    const def = PLACEABLE[type]; if (this.orderWhy(def)) return null;
    const it = { k: 'place', type }; if (def.kind === 'rig') it.parts = Game.emptyParts(); if (def.kind === 'holder') it.items = [];
    this.stockUse(def, 1); this.orderAdd([it], this.itemPrice(def)); return it;
  }
  // Rig bestellen: fertig montiert (über den Kontakt) oder als Bausatz (Gehäuse + Teile, Einbauplan o.kit) – wie placeBuild
  orderBuild(cfg, facId = this.s.current, ready = true) {
    const def = PLACEABLE[cfg.type]; if (def?.kind !== 'rig' || this.buildBlocked(cfg) || !this.orderRoomOk(def) || this.skillLock(def)) return null;
    if (ready && !this.readyOk(cfg.type)) return null;
    const st = this.buildStats(cfg, facId, ready); if (!st.ok || !this.canAfford(st.price)) return null;
    const p = st.parts, items = [];
    if (ready) items.push({ k: 'place', type: cfg.type, parts: JSON.parse(JSON.stringify(p)), ready: true });
    else {
      items.push({ k: 'place', type: cfg.type, parts: Game.emptyParts(), kit: JSON.parse(JSON.stringify(p)) });
      for (const id of [p.mobo, p.cpu, ...p.gpus]) if (id) items.push({ k: 'part', id, n: 1 }); if (p.psu) items.push({ k: 'part', id: p.psu, n: st.np });
    }
    this.orderAdd(items, st.price);
    this.s.lastBuild = { type: cfg.type, mobo: cfg.mobo, cpu: cfg.cpu, psu: cfg.psu, gpu: cfg.gpu, n: st.n, ready };
    if (ready) this.contactOrder(cfg.type); this.emit('bag'); return st;
  }
  // „Noch so einen“ bestellen – wie cloneObject (Rigs fertig montiert über den Kontakt oder als Bausatz)
  orderClone(src, kit = false) {
    if (!src || this.cloneBlocked(src)) return null;
    const rig = this.cloneRig(src); kit = kit && rig;
    if (rig && this.rigOverload(src)) return null;
    if (rig && !kit && !this.readyOk(src.type)) return null;
    const def = PLACEABLE[src.type]; if (!def || !this.orderRoomOk(def)) return null;
    const cost = this.cloneCost(src, kit); if (!this.canAfford(cost) || !this.cloneStockOk(src)) return null;
    const it = { k: 'place', type: src.type, coin: src.coin || 'auto' }, items = [it];
    if (src.parts) it.parts = kit ? Game.emptyParts() : JSON.parse(JSON.stringify(src.parts));
    if (kit) { const np = this.psuCount(src); for (const id of this.partIds(src)) items.push({ k: 'part', id, n: id === src.parts.psu ? np : 1 }); it.kit = JSON.parse(JSON.stringify(src.parts)); }
    else if (rig) it.ready = true;
    if (src.items) it.items = src.items.map((i) => ({ id: i.id, b: 0 }));
    this.cloneStockOk(src, true); this.orderAdd(items, cost);
    if (rig && !kit) this.contactOrder(src.type); return it;
  }
  // Inspektor „Kaufen“ (buyPlan): Teil bestellen, reicht das Netzteil nicht, kommt das passende mit – eingebaut wird später aus dem Lager
  orderPlan(uid, id, idx = null) {
    const o = this.findObj(uid), pl = this.buyPlan(o, id, idx); if (!pl || pl.why || !this.canAfford(pl.total)) return null;
    const items = [{ k: 'part', id, n: pl.n }]; if (pl.psu) items.push({ k: 'part', id: pl.psu, n: pl.np });
    this.orderAdd(items, pl.total); this.addXp('hw', 3 * (pl.n + pl.np), true);
    return pl;
  }
  // „Basis-Teile kaufen“ als Bestellung: dieselbe Wahl wie quickBase (Mainboard mit den meisten Plätzen, günstigste CPU, passendes Netzteil)
  basePlan(o) {
    const def = PLACEABLE[o?.type], p = o?.parts; if (!p || def?.kind !== 'rig') return null;
    const pr = (x) => this.itemPrice(x), out = []; let mb = p.mobo ? PART[p.mobo] : null, cpu = p.cpu ? PART[p.cpu] : null;
    if (!mb) { const mbs = this.partList('mobo'); if (!mbs.length) return null; const best = Math.max(...mbs.map((m) => Math.min(m.slots, def.maxGpu))); mb = mbs.filter((m) => Math.min(m.slots, def.maxGpu) === best).sort((a, b) => pr(a) - pr(b))[0]; out.push({ id: mb.id, n: 1 }); }
    if (!cpu) { cpu = [...this.partList('cpu')].sort((a, b) => pr(a) - pr(b))[0]; if (!cpu) return null; out.push({ id: cpu.id, n: 1 }); }
    if (!p.psu) {
      const np = this.psuCount(o), need = 25 + mb.watt + cpu.watt + p.gpus.reduce((a, id) => a + (PART[id].watt || 0), 0) + Math.min(def.maxGpu, mb.slots) * 160;
      const psus = this.partList('psu').sort((a, b) => a.cap - b.cap), ps = psus.find((x) => x.cap * np >= need) || psus[psus.length - 1]; if (!ps) return null; out.push({ id: ps.id, n: np });
    }
    return { items: out, total: out.reduce((a, x) => a + pr(PART[x.id]) * x.n, 0) };
  }
  orderBase(uid) { const pl = this.basePlan(this.findObj(uid)); if (!pl || !pl.items.length || !this.canAfford(pl.total)) return null; this.orderAdd(pl.items.map((x) => ({ k: 'part', ...x })), pl.total); this.addXp('hw', 3 * pl.items.length, true); return pl; }
  // „Freie Plätze füllen“ als Bestellung: so viele Karten, wie Steckplätze, Netzteile im Handel und Geld hergeben (wie fillGpus)
  fillPlan(o, gpuId) {
    const gp = PART[gpuId], p = o?.parts; if (!gp || !p?.mobo) return null;
    const np = this.psuCount(o), psus = this.partList('psu').sort((a, b) => a.cap - b.cap), cur = p.psu ? this.psuCap(o) : 0;
    const maxCap = Math.max(cur, ...psus.map((x) => x.cap * np)), price = this.itemPrice(gp);
    for (let k = this.rigGpuCap(o) - p.gpus.length; k > 0; k--) {
      const w = this.rigWatt(o) + k * gp.watt; if (w > maxCap) continue;
      const ps = p.psu && w > cur ? psus.find((x) => x.cap * np >= w) : null, total = k * price + (ps ? this.itemPrice(ps) * np : 0);
      if (this.canAfford(total)) return { k, psu: ps?.id || null, np: ps ? np : 0, total };
    }
    return null;
  }
  orderFill(uid, gpuId) { const pl = this.fillPlan(this.findObj(uid), gpuId); if (!pl) return null; const items = [{ k: 'part', id: gpuId, n: pl.k }]; if (pl.psu) items.push({ k: 'part', id: pl.psu, n: pl.np }); this.orderAdd(items, pl.total); this.addXp('hw', 3 * pl.k, true); return pl; }
  // Geräte für ein Regal bestellen (wie holderAdd) – beim Aufheben kommen sie gleich hinein
  orderHolder(uid, devId, n = 1) {
    const o = this.findObj(uid), dev = PLACEABLE[devId]; if (!o?.items || !dev || !this.available(dev)) return 0;
    const def = PLACEABLE[o.type], p0 = this.itemPrice(dev); n = Math.min(n, def.slots - o.items.length - this.pendingHolder(uid), this.stockLeft(dev));
    let k = n; while (k > 0 && !this.canAfford(p0 * k)) k--; if (k <= 0) return 0;
    this.stockUse(dev, k); this.orderAdd([{ k: 'dev', id: devId, n: k, holder: uid }], p0 * k); return k;
  }
  // Paketaufschrift: „Grafikkarte“, „Tower-PC“, „3 Teile“
  parcelLabel(items) {
    const n = items.reduce((a, it) => a + (it.k === 'place' ? 1 : it.n || 1), 0), it = items[0];
    const ek = this.ekLabel(items); if (ek) return ek; // FPGA-Bausatz (src/sim/skills_einkauf.js)
    if (n !== 1 || !it) return `${n} ${items.some((x) => x.k === 'place' || x.k === 'dev') ? 'Sachen' : 'Teile'}`; // Geräte sind keine „Teile“
    if (it.k === 'phone') return 'Handy';
    if (it.k === 'part') return { gpu: 'Grafikkarte', cpu: 'Prozessor', mobo: 'Mainboard', psu: 'Netzteil' }[PART[it.id]?.type] || 'Teil';
    const d = PLACEABLE[it.k === 'dev' ? it.id : it.type]; if (!d) return 'Paket';
    return d.id === 'tower' ? (it.ready ? 'Mining-PC' : 'PC-Gehäuse') : d.short || d.name.replace(/\s*\(.*\)/, '');
  }
  // Tageswechsel: fällige Bestellungen liegen als Paket vor der Wohnungstür
  deliverDue(day = this.s.day) {
    const s = this.s; if (!s.orders?.length) return [];
    const due = s.orders.filter((o) => o.due <= day); if (!due.length) return [];
    s.orders = s.orders.filter((o) => o.due > day); s.parcels ||= []; const out = [], first = !(s.stats.parcels > 0);
    for (const o of due) { const p = { id: 'p' + (s.nextParcel = (s.nextParcel || 0) + 1), label: this.parcelLabel(o.items), items: o.items, day }; s.parcels.push(p); out.push(p); }
    s.stats.parcels = (s.stats.parcels || 0) + out.length;
    const txt = `Paket ist da – liegt vor deiner Wohnungstür${out.length === 1 ? ` (${out[0].label})` : ` (${out.length} Pakete)`}`;
    this.toast(txt, 'good', first ? 8000 : 6000); // Paketdienst ist keine Person: eine Zeile statt Chat
    this.learned('sleep'); this.checkFeatures(); this.emit('parcels'); return out;
  }
  // Paket aufheben: Teile ins Lager, Platzierbares in den Bestand, Regal-Geräte gleich ins Regal. Gibt eine Übersicht zurück (oder null)
  pickupParcel(id) {
    const s = this.s, i = (s.parcels || []).findIndex((p) => p.id === id); if (i < 0) return null;
    const p = s.parcels.splice(i, 1)[0], res = { id, label: p.label, parts: 0, place: 0, dev: 0, names: [] }, facs = new Set();
    s.unpacked ||= [];
    for (const it of p.items) {
      if (it.k === 'part' && PART[it.id]) { this.bagAdd(it.id, it.n); this.freshAdd(it.id, it.n); res.parts += it.n; res.names.push(`${it.n > 1 ? it.n + '× ' : ''}${PART[it.id].name}`); }
      else if (it.k === 'dev' && PLACEABLE[it.id]) {
        const h = this.findObj(it.holder), hd = h && PLACEABLE[h.type]; let n = it.n;
        if (h?.items && hd?.kind === 'holder') { while (n > 0 && h.items.length < hd.slots) { insertMiner(h, it.id); n--; } facs.add(this.facOf(h.uid)); }
        res.dev += it.n - n; for (; n > 0; n--) { this.stockAdd({ type: it.id }); res.place++; } // Regal weg oder voll: einzeln aufstellen
        const d = PLACEABLE[it.id]; if (d.look !== 'fpga' && d.look !== 'usb') s.flags.boughtAsic = true; res.names.push(`${it.n}× ${d.name}`);
      } else if (it.k === 'place' && PLACEABLE[it.type]) { const { k, ...e } = it; this.stockAdd(e); res.place++; res.names.push(this.stockName(e)); }
      else if (it.k === 'phone') { if (!this.has('phone')) this.phoneNow(); res.phone = true; res.names.push(`Handy ${PHONE.name}`); }
    }
    this.learned('parcel'); this.dayUpdate(true); for (const f of facs) if (f) this.emit('objects', f);
    this.emit('parcels'); this.emit('bag'); this.emit('unpacked'); return res;
  }
  stockAdd(e) { const s = this.s; (s.unpacked ||= []).push({ ...e, sid: 'u' + (s.nextParcel = (s.nextParcel || 0) + 1) }); }
  stockName(e) { if (e.fkit || e.used) return this.ekStockName(e); const d = PLACEABLE[e.type]; if (!d) return 'Gerät'; if (e.moved && d.kind === 'rig') return d.id === 'tower' ? 'Mining-PC' : d.name; if (d.kind === 'rig') return `${d.id === 'tower' ? (e.ready ? 'Mining-PC' : e.kit ? 'PC-Bausatz' : 'PC-Gehäuse') : d.name}${e.ready && d.id !== 'tower' ? ' (fertig bestückt)' : e.kit && d.id !== 'tower' ? ' (Bausatz)' : ''}`; return d.name; }
  stockKey(e) { return JSON.stringify([e.type, e.parts || null, e.kit || null, (e.items || []).map((i) => i.id), !!e.ready, e.coin || 'auto', e.moved ? 1 : 0, ...(e.fkit || e.used ? [e.fkit || '', e.used ? e.sid || 1 : 0] : [])]); } // Umzugskisten (moved) nie mit Gekauftem zusammenfassen; FPGA-Bausätze je Bestellung, Gebrauchtes einzeln
  // Bestand „zum Aufstellen“, gleiche Dinge zusammengefasst: [{ key, e, n }]
  stockGroups() { const m = new Map(); for (const e of this.s.unpacked || []) { const k = this.stockKey(e), g = m.get(k); if (g) g.n++; else m.set(k, { key: k, e, n: 1 }); } return [...m.values()]; }
  stockFind(key) { return (this.s.unpacked || []).find((e) => e.sid === key || this.stockKey(e) === key) || null; }
  // Aufstellen aus dem Bestand: kostet nichts, Stellplätze und Standort-Regeln gelten wie beim Kaufen
  placeStock(key, facId, x, z, rot) {
    const s = this.s, e = this.stockFind(key), def = e && PLACEABLE[e.type]; if (!def || e.fkit || !s.fac[facId] || !this.placeableAllowed(def, facId) || !this.slotOk(facId, def)) return null;
    let o;
    if (e.moved) { o = { ...JSON.parse(JSON.stringify(e.moved)), uid: s.nextUid++, type: e.type, x, z, rot }; delete o.ck; } // Umzugskiste: das Gerät, wie es in der Wohnung stand (Teile, System, Profile, Schäden)
    else {
      o = { uid: s.nextUid++, type: e.type, x, z, rot, coin: e.coin || 'auto', broken: false, bought: s.day };
      if (def.kind === 'rig') o.parts = e.parts ? JSON.parse(JSON.stringify(e.parts)) : Game.emptyParts();
      if (def.kind === 'rig' && e.kit) o.kit = JSON.parse(JSON.stringify(e.kit));
      if (def.kind === 'holder') o.items = (e.items || []).map((i) => ({ id: i.id, b: 0 }));
      if (e.mods) o.mods = { ...e.mods }; // Robi mit Greifarm/Lötkopf
      this.rigNew(o, !!e.ready, facId);
      if (e.used) this.usedApply(o, e); // Gebrauchtmarkt: Alter, Zustand (src/sim/skills_einkauf.js)
    }
    if (def.kind === 'rig') o.parts ||= Game.emptyParts(); if (def.kind === 'holder') o.items ||= [];
    s.unpacked = s.unpacked.filter((x) => x !== e); s.fac[facId].objects.push(o);
    if (def.kind === 'device' && def.look !== 'fpga' && def.look !== 'usb') s.flags.boughtAsic = true;
    this.addXp('hw', 10);
    this.dayUpdate(true); this.capWarn(facId); this.emit('objects', facId); this.emit('unpacked'); return o;
  }
  // Wiederverkaufswert von allem, was bestellt, unterwegs oder ausgepackt ist (zählt zum Vermögen)
  pendingValue() {
    let v = 0;
    for (const it of this.pendingItems()) {
      if (it.k === 'part' && PART[it.id]) v += this.partResale(it.id) * it.n;
      else if (it.k === 'dev' && PLACEABLE[it.id]) v += this.itemPrice(PLACEABLE[it.id]) * 0.5 * it.n;
      else if (it.k === 'place' && PLACEABLE[it.type]) v += this.objectValue(it.moved ? { ...it.moved, type: it.type } : { type: it.type, parts: PLACEABLE[it.type].kind === 'rig' ? it.parts || Game.emptyParts() : undefined, items: it.items, broken: false }); // Umzugskiste: Wert wie aufgestellt (auch defekt)
    }
    return v + this.preValue(); // bezahlte Vorbestellungen (src/sim/skills_einkauf.js)
  }
  // Alte Spielstände: Felder anlegen, Unbekanntes aussortieren (Paket-Modus bleibt aus, solange s.flags.parcels fehlt)
  migrateParcels(s) {
    const okParts = (p) => (p && typeof p === 'object' ? { mobo: PART[p.mobo] ? p.mobo : null, cpu: PART[p.cpu] ? p.cpu : null, psu: PART[p.psu] ? p.psu : null, gpus: (p.gpus || []).filter((id) => PART[id]) } : null);
    const okItem = (it) => {
      if (!it || typeof it !== 'object') return null;
      if (it.k === 'part') return PART[it.id] && it.n > 0 ? { k: 'part', id: it.id, n: Math.round(it.n) } : null;
      if (it.k === 'dev') return PLACEABLE[it.id] && it.n > 0 ? { k: 'dev', id: it.id, n: Math.round(it.n), holder: it.holder } : null;
      if (it.k === 'book') return null; // Bücher gibt es nicht mehr (Paket 18: nur Punkte)
      if (it.k === 'phone') return { k: 'phone' };
      if (it.k === 'place' || !it.k) {
        const d = PLACEABLE[it.type]; if (!d) return null; const e = { ...it, k: 'place' }; if (d.kind === 'rig') { e.parts = okParts(e.parts) || Game.emptyParts(); if (e.kit) e.kit = okParts(e.kit); } else { delete e.parts; delete e.kit; } if (d.kind === 'holder') e.items = (e.items || []).filter((i) => i && PLACEABLE[i.id]); else delete e.items;
        if (e.moved && typeof e.moved === 'object') { const m = (e.moved = { ...e.moved, type: it.type }); if (d.kind === 'rig') { m.parts = okParts(m.parts) || Game.emptyParts(); if (m.kit) m.kit = okParts(m.kit); } if (d.kind === 'holder') m.items = (m.items || []).filter((i) => i && PLACEABLE[i.id]); if (m.coin !== 'auto' && !COIN[m.coin]) m.coin = 'auto'; } else delete e.moved; // Umzugskiste: Inhalt prüfen wie ein aufgestelltes Gerät
        if (e.pos && !(Array.isArray(e.pos) && e.pos.every(Number.isFinite))) delete e.pos;
        return e;
      }
      return null;
    };
    const list = (a) => (Array.isArray(a) ? a.map(okItem).filter(Boolean) : []);
    s.orders = (Array.isArray(s.orders) ? s.orders : []).filter((o) => o && Number.isFinite(o.due)).map((o) => ({ day: +o.day || 0, due: o.due, items: list(o.items) })).filter((o) => o.items.length);
    s.parcels = (Array.isArray(s.parcels) ? s.parcels : []).filter((p) => p && p.id).map((p) => ({ ...p, items: list(p.items) })).filter((p) => p.items.length).map((p) => ({ ...p, label: p.label || this.parcelLabel(p.items) }));
    s.unpacked = list(s.unpacked).filter((e) => e.k === 'place').map(({ k, ...e }, i) => ({ ...e, sid: e.sid || 'u0' + i }));
    s.nextParcel = Math.max(+s.nextParcel || 0, s.parcels.length + s.unpacked.length);
  }

  // Alte Spielstände: Monatsabrechnung statt täglicher Abbuchung (Aufgelaufenes beginnt mit dem Laden), Wohnung und Keller bleiben mietfrei wie bisher,
  // kein Darlehen (das Startgeld war eigenes Geld). Bankfrist entfallen: angezahlte Raten für Papas Laden kommen zurück (Laden gerettet oder verloren:
  // Flags bleiben, wie sie sind), offene Entscheidungen zu entfallenen Ereignissen (bankdruck, ladenzu, ladenrueck) werden verworfen.
  migrateBills(s) {
    const old = !s.bills || typeof s.bills !== 'object';
    if (old) s.bills = { acc: null, open: null, hist: [] };
    const b = s.bills; b.hist = Array.isArray(b.hist) ? b.hist.filter((x) => x && typeof x === 'object' && Array.isArray(x.items)) : [];
    if (b.acc && (typeof b.acc !== 'object' || !b.acc.fac || !b.acc.other)) b.acc = null;
    if (b.open && !(b.open.amt >= 0)) b.open = null;
    if (b.open) { const o = b.open; o.fee = +o.fee || 0; o.stage = Math.max(0, Math.min(3, o.stage | 0)); o.sites = (o.sites || []).filter((id) => FACILITY[id]); o.months ||= []; o.who ||= []; if (!Number.isFinite(o.due)) o.due = s.day + BILL_GRACE; }
    for (const [id, f] of Object.entries(s.fac || {})) if (f?.cut && !b.open?.sites?.includes(id)) delete f.cut; // Sperre ohne offene Rechnung: aufheben
    if (!s.papaLoan || typeof s.papaLoan !== 'object') { s.papaLoan = { total: 0, left: 0, paid: 0, since: s.day || START_DAY, last: 0 }; if (old) s.flags.freeFlat = 1; }
    const L = s.papaLoan; for (const k of ['total', 'left', 'paid']) L[k] = Math.max(0, +L[k] || 0);
    const paid = +s.flags.debtPaid || 0;
    if (paid > 0 && !s.flags.debt && !s.flags.shopLost && !s.flags.debtRefund) { // angezahlt, aber weder gerettet noch verloren: Papa überweist zurück
      s.cash = (Number.isFinite(s.cash) ? s.cash : 0) + paid; s.flags.debtRefund = s.day || 1;
      s.messages.push({ id: 'mDebtRefund', day: s.day, from: 'Papa', text: `Die Bank und ich haben uns geeinigt, der Laden ist aus dem Gröbsten raus. Deine ${fmtUSD(paid)} hab ich dir zurücküberwiesen. Danke, Kind – das vergess ich dir nie.`, read: false });
    }
    if (s.ev?.open && !EVENT[s.ev.open.id]) s.ev.open = null;
    if (s.flags.tutor && s.flags.idea === undefined) s.flags.idea = s.messages.some((m) => m.id === 'm0') ? 1 : 0; // Anlernen von früher: Deniz hat schon geschrieben
  }

  // ---------- Geräte-Analyse ----------
  // Liefert pro Objekt: {watt, units:[{hash, vram, coin, rev, algo}], cool, heat, status}
  analyze(o, day = this.s.day, elec = null, facId = null) {
    const def = PLACEABLE[o.type];
    if (o.mode === 'off' && def.kind !== 'decor') return { watt: 0, cool: 0, heat: 0, units: [], status: 'off', note: 'Ausgeschaltet' };
    const r = { watt: 0, cool: 0, heat: 0, units: [], status: 'ok', note: '' };
    if (def.kind === 'rig') {
      const p = o.parts;
      if (!p.mobo || !p.cpu || !p.psu) { r.status = 'incomplete'; r.note = 'Mainboard, CPU und Netzteil nötig'; return r; }
      if (o.os === null && this.skOn()) { r.status = 'noos'; r.note = 'Kein Betriebssystem – Installer starten'; return r; }
      const parts = this.partIds(o).map((id) => PART[id]);
      r.watt = 25 + parts.reduce((a, x) => a + (x.watt || 0), 0);
      const cap = this.psuCap(o); // mit Netzteil-Mod +15 %
      const tu = this.devTune(o, facId), rigPow = this.fx('rigPower') * tu.P; // Profil, Lüfterkurve (Fähigkeiten)
      // Netzteil zu schwach: Karten von hinten abschalten, bis es reicht – der Rest läuft weiter (sonst stünde der ganze PC)
      let gpus = p.gpus;
      if (r.watt > cap) {
        let w = r.watt, k = gpus.length; while (k > 0 && w > cap) { k--; w -= PART[gpus[k]].watt || 0; }
        if (w > cap) { r.status = 'psu'; r.note = `Netzteil überlastet (${r.watt} W > ${cap} W)`; r.watt = 0; return r; }
        r.psuOff = gpus.length - k; gpus = gpus.slice(0, k); r.watt = w;
        r.note = `${r.psuOff === 1 ? '1 Karte' : r.psuOff + ' Karten'} aus – Netzteil zu schwach`;
      }
      if (o.broken) { r.status = 'broken'; r.watt = 0; return r; }
      r.watt = Math.round(r.watt * rigPow);
      const hash = {}; let vram = 99;
      for (const id of gpus) { const g = PART[id], bm = o.bios && BIOSMOD.cards.includes(id); for (const [a, h] of Object.entries(g.hash)) hash[a] = (hash[a] || 0) + h * (bm && a === 'ethash' ? BIOSMOD.H : 1); vram = Math.min(vram, g.vram); } // BIOS-Mod (Fähigkeit)
      const cpuH = PART[p.cpu].hash;
      // GPUs + CPU (CPU zählt bei SHA-256/CN/RX mit)
      for (const a of Object.keys(hash)) hash[a] *= tu.H;
      for (const [a, h] of Object.entries(cpuH)) hash[a] = (hash[a] || 0) + h;
      if (!gpus.length) vram = 99;
      r.units.push({ hash, vram, w: r.watt });
      r.heat = r.watt * (o.wk ? 0.3 : 1); // Wasserkühlung: 70 % der Wärme über den Radiator nach draußen
    } else if (def.kind === 'device') {
      if (o.broken) { r.status = 'broken'; return r; }
      if (this.bitNeed(o)) { r.status = 'nobit'; r.note = 'Bitstream fehlt – Board anschauen und laden'; return r; }
      const hy = def.hydro ? this.hyState(o, facId) : 0; if (hy < 0) { r.status = 'incomplete'; r.note = this.hyNote(); return r; } // frei stehender Hydro-Miner ohne Trockenkühler
      const tu = this.devTune(o, facId), ap = this.fx('asicPower') * tu.P, ah = this.fx('asicHash') * tu.H; // Firmware und Profil
      r.watt = def.watt * ap; r.heat = r.watt; if (hy > 0) this.hyWater(r); // am Trockenkühler: Wärme übers Wasser nach draußen, Pumpen +6 %
      r.units.push({ hash: { [def.algo]: def.hash * ah }, vram: def.vram || 99, w: r.watt });
    } else if (def.kind === 'holder') {
      if (o.broken) { r.status = 'broken'; return r; }
      let broken = 0;
      const groups = {};
      for (const it of o.items) { if (it.b) { broken++; continue; } (groups[it.id] ||= 0); groups[it.id]++; }
      const tu = this.devTune(o, facId);
      for (const [id, n] of Object.entries(groups)) {
        const d = PLACEABLE[id], fp = d.look === 'fpga' ? { P: 1, H: 1 } : tu; const ap = this.fx('asicPower') * fp.P, ah = this.fx('asicHash') * fp.H;
        const w = d.watt * n * ap, water = def.selfCooled || d.hydro;
        const draw = w * (water ? HYDRO.pump : 1), heat = w * (water ? HYDRO.heat : 1);
        r.watt += draw; r.heat += heat;
        r.units.push({ type: id, hash: { [d.algo]: d.hash * n * ah }, vram: d.vram || 99, w, draw, heat, n });
      }
      if (broken) { r.status = broken === o.items.length ? 'broken' : 'partial'; r.note = `${broken} ${broken === 1 ? 'Gerät' : 'Geräte'} defekt`; }
      if (!o.items.length) { r.status = 'empty'; r.note = 'Leer – Geräte einsetzen'; }
    } else if (def.kind === 'cooling') {
      r.watt = def.watt; r.cool = def.cool * this.fx('cool'); r.heat = def.watt;
    } else if (def.kind === 'robot') { r.watt = def.watt || 0; r.heat = r.watt; } // Roboter an der Ladestation
    // Coin-Wahl
    for (const u of r.units) {
      const coin = o.coin === 'auto' ? this.bestCoin(u.hash, u.vram, day) : o.coin;
      u.coin = coin;
      u.rev = coin ? this.revenueFor(u.hash, coin, u.vram, day) : 0;
      u.algo = coin ? this.coinAlgo(coin, day) : null;
      u.h = coin ? (u.hash[u.algo] || 0) : 0;
      if (coin && !this.dagOk(u.vram, coin, day)) u.note = 'Zu wenig VRAM für DAG';
    }
    if (o.solo || o.rent || o.dual) this.geraeteUnits(o, r, day, facId); // Solo, Vermieten, Dual-Mining (src/sim/skills_geraete.js)
    for (const u of r.units) {
      u.draw ??= u.w; u.heat ??= r.watt > 0 ? u.draw * r.heat / r.watt : 0;
    }
    // Auto-Betrieb: unrentable Einheiten pausieren
    if (elec != null && (o.mode || 'auto') === 'auto' && r.units.length) {
      let idle = 0;
      for (const u of r.units) {
        const cost = (u.draw / 1000) * 24 * elec;
        if (u.rev < cost) { u.idle = true; r.watt -= u.draw; r.heat -= u.heat; u.potential = u.rev; u.rev = 0; u.h = 0; idle++; }
      }
      if (idle) {
        r.watt = Math.max(0, r.watt); r.heat = Math.max(0, r.heat);
        if (idle === r.units.length && (r.status === 'ok' || r.status === 'partial')) { r.status = 'idle'; r.note = 'Pausiert: Strom teurer als Ertrag'; }
      }
    }
    return r;
  }

  // Facility-Zusammenfassung
  facSummary(facId, day = this.s.day, shed = null, previous = day === this.s.day && this.s.speed != null ? this.summary : null) {
    const f = this.s.fac[facId], fd = FACILITY[facId];
    f.lastw = f.objects.some((o) => o.type === 'lastwaechter');
    const roomCool = fd.baseCool * this.fx('cool', facId);
    let watt = 0, heat = 0, rev = 0; const per = new Map(); const hashByAlgo = {};
    const elecP = this.elecPrice(facId, day);
    let coolCap = 0, coolW = 0, fanLoss = 0; const coolers = [];
    const diy = this.diyOff(facId); this.hyPrep(facId); // Umbau mit Opa: alles aus · Kühlwasser der Trockenkühler verteilen (src/sim/skills_strom.js)
    const circuits = this.circuitList(facId);
    for (const o of f.objects) {
      if (['rig', 'device', 'holder'].includes(PLACEABLE[o.type].kind)) { o.hp ??= 100; o.dust ??= 0; }
      if (o.items?.length === 0) o.dust = 0;
      else if (o.items?.[0]?.dust != null) o.dust = o.items.reduce((sum, it) => sum + (it.dust ??= 0), 0) / o.items.length;
      const ck = this.circuitOf(o, facId), reason = this.circuitSupply(o, circuits[ck], shed);
      const note = f.cut ? 'Strom abgestellt – Rechnung offen' : diy ? this.diyNote() : f.mothball ? 'Eingemottet' : reason;
      const a = note ? { watt: 0, cool: 0, heat: 0, units: [], status: 'off', note } : this.analyze(o, day, elecP, facId);
      a.ck = ck; per.set(o.uid, a);
    }
    const prev = previous?.[facId];
    const realtime = this.s.speed != null && this.s.speed <= 2;
    // Beim Laden startet das Feld im Gleichgewicht. Eine laufende Wiederanlaufsperre bleibt wirksam.
    const savedRuns = realtime && previous && !prev && this.s.flags['heatWait:' + facId];
    const planBefore = savedRuns ? { savedRuns } : realtime ? prev : null;
    const auto = this.autoLimit(facId, per, elecP, day, f.lastw ? circuits : null, planBefore);
    this.dualPause(per); // Dual-Mining: Zweit-Coin nur, solange die Karten laufen (src/sim/skills_geraete.js)
    for (const o of f.objects) {
      const a = per.get(o.uid);
      if (PLACEABLE[o.type].kind === 'cooling') { coolCap += a.cool; if (o.type === 'fan') fanLoss += a.cool * 0.7; coolW += a.watt; coolers.push(a); continue; }
      watt += a.watt; heat += a.heat;
    }
    // Thermostat: Kühlgeräte laufen nur so stark wie nötig
    const util = coolCap ? Math.min(1, Math.max(0.05, (heat - fd.baseCool * 0.6) / coolCap)) : 0;
    for (const a of coolers) { a.watt *= util; a.heat = a.watt; a.util = util; }
    watt += coolW * util; heat += coolW * util;
    const mul = this.upFx(facId, 'coolMul'), add = this.upFx(facId, 'coolAdd', true);
    const cool = (roomCool + coolCap - fanLoss) * mul + add;
    const capKw = fd.power[f.power].kw * this.fx('cap', facId);
    const ambient = 21 + fd.ambient + seasonOffset(day) * (fd.style === 'basement' ? 0.4 : 1);
    for (const a of per.values()) circuits[a.ck].watt += a.watt;
    for (const c of circuits) c.r = loadRatio(c.watt, c.cap);
    if (f.lastw) {
      const more = this.shedLoads(per, circuits);
      if (more.size) return this.facSummary(facId, day, new Set([...(shed || []), ...more]), previous);
    }
    const mainTrip = loadRatio(watt, capKw * 1000) > 1 && !(day < this.s.flags.opsGrace);
    const tripped = mainTrip || circuits.every((c) => c.tripped);
    if (tripped) for (const a of per.values()) a.heat = 0;
    const fieldTarget = this.fieldFor(facId, per, roomCool * mul + add, mul);
    const field = prev?.field ?? fieldTarget, airAmbient = prev?.ambient ?? ambient;
    const offset = previous && this.s.speed <= 2 ? hourOffset(this.s.opsHours) : 0;
    let sameTarget = prev?.fieldTarget === fieldTarget && prev.ambientTarget === ambient;
    let sumT = 0, powerT = 0, tMax = airAmbient, thermalWatch = false;
    for (const o of f.objects) {
      const a = per.get(o.uid);
      const cell = inletCell(fieldTarget, o);
      let before = prev?.per.get(o.uid);
      // Ein umgezogener Miner bringt seine Temperatur an den neuen Platz mit.
      if (!before && previous) for (const site of Object.values(previous)) {
        before = site.per.get(o.uid); if (before) break;
      }
      a.tInTarget = ambient + fieldTarget.dT[cell];
      a.air = airAmbient + field.dT[cell];
      a.tIn = before?.tIn ?? a.air;
      a.dust = o.dust ?? 0; a.hp = o.hp ?? 100;
      a.tDevTarget = chipTemp(a.tInTarget, a.dust, a.hp);
      a.tDev = before?.tDev ?? chipTemp(a.tIn, a.dust, a.hp);
      if (before?.tDevTarget !== a.tDevTarget) sameTarget = false;
      a.st = conditionStage(a.hp, o.broken || a.status === 'broken'); a.thr = heatThrottle(a.tDev + offset);
      if (o.hotOff) thermalWatch = true;
      if (a.units.length && a.watt > 0 && !tripped) {
        powerT += a.watt; sumT += a.tDevTarget * a.watt; tMax = Math.max(tMax, a.tIn);
        // Obergrenze mit vollem Staub, schleifendem Lüfter und dem wärmsten Tageszeitpunkt.
        if (chipTemp(Math.max(a.air, a.tIn, a.tInTarget), 1, 0) + 2.5 >= 46) thermalWatch = true;
      }
      for (const u of a.units) {
        const k = tripped ? 0 : a.thr * (a.hp < 20 ? 0.85 : 1);
        if (u.rent) u.thr = k;
        if (tripped && u.rev) u.potential = u.rev;
        u.h *= k; u.rev *= k; rev += u.rev;
        if (u.algo) hashByAlgo[u.algo] = (hashByAlgo[u.algo] || 0) + u.h;
      }
    }
    const tempTarget = powerT ? sumT / powerT : ambient, throttle = this.fx('hash', facId);
    return { watt, heat: tripped ? 0 : heat, cool, rev, per, capKw, tripped, mainTrip, temp: prev?.temp ?? tempTarget,
      tempTarget, tMax, thermalWatch, ...auto, ambient: airAmbient, ambientTarget: ambient, field, fieldTarget,
      fieldStart: sameTarget ? prev.fieldStart : field.dT, fieldRest: sameTarget ? prev.fieldRest : prev ? 1 : 0,
      circuits, lastw: !!f.lastw, throttle, elec: elecP, hashByAlgo };
  }
  // Erst den rentablen Dauerbetrieb planen. In Echtzeit darf der Raum bis zur Drosselgrenze aufheizen.
  autoLimit(facId, per, elec, day, circuits = null, prev = null) {
    const f = this.s.fac[facId], fd = FACILITY[facId];
    const capW = fd.power[f.power].kw * this.fx('cap', facId) * 1000, cool0 = fd.baseCool * this.fx('cool', facId), fxh = this.fx('hash', facId);
    const ambient = 21 + fd.ambient + seasonOffset(day) * (fd.style === 'basement' ? 0.4 : 1);
    let W = 0, H = 0, R = 0, coolCap = 0, coolW = 0; const cand = [];
    const loads = circuits?.map(() => ({ watt: 0, coolW: 0 }));
    for (const o of f.objects) {
      const a = per.get(o.uid), def = PLACEABLE[o.type];
      if (def.kind === 'cooling') { coolCap += a.cool; coolW += a.watt; if (loads) loads[a.ck].coolW += a.watt; continue; }
      const auto = (o.mode || 'auto') === 'auto'; let aw = a.watt, ah = a.heat;
      for (const u of a.units) {
        if (!auto || u.idle) { R += u.rev; continue; }
        const we = u.draw, he = u.heat;
        cand.push({ uid: o.uid, a, u, we, he, n: u.n || 1, rev: u.rev, cost: (we / 1000) * 24 * elec }); aw -= we; ah -= he;
      }
      W += Math.max(0, aw); H += Math.max(0, ah); if (loads) loads[a.ck].watt += Math.max(0, aw);
    }
    const auto = { heatPauseSoon: 0, heatPaused: 0, heatPending: false, heatRestart: false, heatStopped: 0 };
    if (!cand.length) return auto;
    const util = (h) => (coolCap ? Math.min(1, Math.max(0.05, (h - fd.baseCool * 0.6) / coolCap)) : 0);
    const thr = (h) => heatThrottle(ambient + 12 * ((h + coolW * util(h)) / Math.max(1, cool0 + coolCap)));
    cand.sort((x, y) => (y.rev - y.cost) / (y.we || 1) - (x.rev - x.cost) / (x.we || 1));
    let t0 = thr(H);
    const fits = (c, n) => {
      const duty = util(H + c.he * (n / c.n)), ck = c.a.ck;
      let room = capW - W - coolW * duty;
      if (loads) room = Math.min(room, 1.13 * circuits[ck].cap - loads[ck].watt - loads[ck].coolW * duty);
      if (!c.we) return room >= 0 ? n : 0;
      return Math.min(n, Math.floor(loadRatio(c.n * Math.max(0, room), c.we)));
    };
    const reserve = (c, n) => {
      const k = n / c.n;
      W += c.we * k; H += c.he * k;
      if (loads) loads[c.a.ck].watt += c.we * k;
    };
    for (const c of cand) {
      const jmax = fits(c, c.n);
      const gain = (j) => { const kk = j / c.n; return (R + c.rev * kk) * thr(H + c.he * kk) * fxh - c.cost * kk - R * t0 * fxh; };
      let j = jmax;
      if (j > 0 && gain(j) < 0) { let best = 0; j = 0; for (let i = 1; i < jmax; i++) { const gi = gain(i); if (gi > best) { best = gi; j = i; } } }
      // Grund: Anschluss voll, echte Hitze – oder lohnt es sich gerade gar nicht (Ereignis drosselt die Hashrate: 'event', sonst 'loss')
      c.why = j < jmax ? (c.rev * fxh <= c.cost ? (fxh < 1 ? 'event' : 'loss') : 'heat') : jmax < c.n ? 'full' : '';
      c.plan = j; c.max = jmax;
      if (j > 0) { reserve(c, j); R += c.rev * (j / c.n); t0 = thr(H); }
    }
    // Die geplanten Geräte haben ihren Strom schon reserviert. Nur freie Leistung zum Anheizen nutzen.
    for (const c of cand) {
      const { a, u, plan } = c;
      let run = plan, eligible = plan, why = c.why;
      if (why === 'heat') {
        const extra = prev?.per ? fits(c, c.max - plan) : c.max - plan;
        eligible += extra;
        if (prev?.temp < HEAT_LIMIT) run = eligible;
      }
      const old = prev?.per?.get(c.uid)?.units.find(v => v.type === u.type && v.dual === u.dual);
      const wasRunning = !old || old.idle ? 0 : Math.round((old.n || 1) * (old.part ?? 1));
      if (old?.heatHeld) {
        // Im Regal warten nur die zuvor wegen Hitze pausierten Einschübe auf die Freigabe.
        const ready = Math.max(wasRunning, eligible - old.heatHeld);
        run = Math.min(run, prev.temp > HEAT_RESTART ? ready : Math.max(ready, plan));
      }
      const saved = prev?.savedRuns?.[c.uid]?.[u.type || (u.dual ? 'dual' : 'main')];
      if (Number.isInteger(saved) && saved >= 0) run = Math.min(run, saved);
      if (run !== plan) reserve(c, run - plan);
      if (run > plan) {
        auto.heatPending = true;
        if (!u.dual) { a.willPause = true; auto.heatPauseSoon += run - plan; }
      }
      if (run < plan) auto.heatRestart = true;
      if (run < eligible) {
        why = 'heat'; u.heatHeld = eligible - run;
        if (!u.dual) { // Der Zweit-Coin läuft auf derselben Hardware.
          auto.heatPaused += u.heatHeld;
          if (prev?.temp >= HEAT_LIMIT && !prev.tripped && wasRunning > run) auto.heatStopped += Math.min(wasRunning - run, u.heatHeld);
        }
      } else if (why === 'heat') why = 'full';
      const k = run / c.n;
      if (k >= 1) continue;
      a.watt = Math.max(0, a.watt - c.we * (1 - k)); a.heat = Math.max(0, a.heat - c.he * (1 - k));
      if (k > 0) { u.rev *= k; u.h *= k; u.part = k; } else { u.idle = true; u.potential = u.rev; u.rev = 0; u.h = 0; }
      a.limit = a.limit === 'full' ? 'full' : why;
    }
    const NOTE = { full: ['Pausiert: Anschluss voll', 'Teilweise pausiert: Anschluss voll'], heat: [T`Pausiert: Raum zu heiß`, T`Teilweise pausiert: Raum zu heiß`], event: ['Gedrosselt: ein Ereignis bremst die Hashrate', 'Teilweise gedrosselt: Ereignis'], loss: ['Pausiert: kaum rentabel', 'Teilweise pausiert: kaum rentabel'] };
    for (const a of per.values()) {
      if (!a.limit) continue; const t = NOTE[a.limit] || NOTE.heat;
      if (a.units.every((u) => u.idle) && (a.status === 'ok' || a.status === 'partial')) { a.status = a.limit === 'full' ? 'full' : 'idle'; a.note = t[0]; }
      else if (!a.note) a.note = t[1];
    }
    return auto;
  }
  // Warnung beim Kauf: Volllast (alle Geräte an) übersteigt den Anschluss
  capWarn(facId) {
    const f = this.s.fac[facId], fd = FACILITY[facId], sm = this.summary?.[facId]; if (!f || !sm) return;
    let w = 0;
    for (const o of f.objects) { const a = sm.per.get(o.uid), def = PLACEABLE[o.type]; if (!a) continue; if (def.kind === 'cooling') { w += a.status === 'off' ? 0 : def.watt; continue; } w += a.watt; for (const u of a.units) if (u.idle || u.part) w += u.draw * (u.idle ? 1 : 1 - u.part); }
    const cap = fd.power[f.power].kw * this.fx('cap', facId) * 1000; this.capWarned ||= {};
    if (loadRatio(w, cap) <= 1) { delete this.capWarned[facId]; return; }
    if (this.capWarned[facId] && w < this.capWarned[facId] * 1.5) return; // erst bei deutlich mehr Last erneut warnen
    this.capWarned[facId] = w;
    this.toast(`Volllast ${fmtWatt(w)} – mehr als der Anschluss (${fmtWatt(cap)})`, 'info', 6000);
  }

  // ---------- Kennzahlen ----------
  algoHash(algo) { let h = 0; for (const id of this.s.unlocked) { const sm = this.summary[id]; if (sm && !sm.tripped) h += (sm.hashByAlgo[algo] || 0) * sm.throttle; } return h; }
  // Coins in offenen Limit-Orders (sim/skills.js limitAdd): liegen reserviert auf der Börse, gehören aber weiter dir
  limitCoins(coin = 'BTC') { let n = 0; for (const l of this.s.limits || []) if (l.coin === coin) n += l.n; return n; }
  // Bestand eines Coins: Börse + Cold-Wallet + Limit-Orders (ohne heute schon Geschürftes, das zählt UI.pendingBtc dazu)
  // Rechnung, Bank, Insolvenz: Limit-Orders auflösen, die Coins gehen zurück auf die Börse (dann gelten die normalen Regeln). need: nur so viel (Wert nach Gebühr), größte Aufträge zuerst
  limitRelease(why = '', need = Infinity) {
    const s = this.s; if (!s.limits?.length || !(need > 0)) return 0; const fk = 1 - this.tradeFee(), freed = {}; let got = 0;
    for (const l of [...s.limits].sort((a, b) => b.n * this.price(b.coin) - a.n * this.price(a.coin))) {
      if (got >= need) break; const w = s.wallet[l.coin]; if (!w) continue;
      w.ex += l.n; got += l.n * this.price(l.coin) * fk; freed[l.coin] = (freed[l.coin] || 0) + l.n; s.limits = s.limits.filter((x) => x !== l);
    }
    const txt = Object.entries(freed).map(([c, n]) => `${fmtCoin(n)} ${c}`).join(', ');
    if (txt) this.toast(`Limit-Order aufgelöst${why ? ` (${why})` : ''}: ${txt} zurück auf der Börse`, 'info', 6000);
    return got;
  }
  coinsHeld(coin = 'BTC') { const w = this.s.wallet[coin]; return w ? w.ex + w.cold + this.limitCoins(coin) : 0; }
  walletValue() { let v = 0; for (const c of COINS) v += this.coinsHeld(c.id) * this.price(c.id); return v; }
  hardwareValue() { let v = this.bagValue() + this.pendingValue() + this.looseValue() + this.lentValue(); for (const f of Object.values(this.s.fac)) for (const o of f.objects) v += this.objectValue(o); return v; }
  looseValue() { const s = this.s; let v = 0; for (const id of Object.values(s.loose || {})) if (PART[id]) v += this.partResale(id); for (const t of s.inv || []) { const id = s.invIds?.[t]; if (PART[id]) v += this.partResale(id); } return v; } // Startteile im Kellerregal und in der Hand: so viel wert wie eingebaut (sonst stiege das Vermögen beim Einbauen)
  netWorth() { return this.s.cash + (this.s.envelope || 0) + this.walletValue() + this.hardwareValue() - (this.s.loan || 0) - this.privateDebt(); }
  privateDebt() { return this.papaLeft() + this.owed() + this.billAccrued(); } // Papas Darlehen, offene und aufgelaufene Rechnungen zählen als Schuld
  monolithHash(day = this.s.day) { return day < toDay('2014-03-01') ? 0 : BTC_HASH(Math.min(day, LAST_DATA_DAY)) * MONOLITH_SHARE(day) * (this.s.endless ? this.s.endless.BTC.h : 1) * this.fx('monolith'); }
  // Ertrag wie die echte Gutschrift (dayRates: Coins × Kurs von heute) – dieselbe Zahl wie „+x BTC/Tag“ im HUD, im Inspektor und im Shop (revenueNow)
  dailyProfit() { let rev = 0, cost = 0; for (const [c, n] of Object.entries(this.dayRates().r)) rev += n * (this.price(c) || 0); rev += this.dayRates().m || 0; for (const id of this.s.unlocked) { const sm = this.summary[id]; if (!sm) continue; if (!sm.tripped) { cost += Math.max(0, sm.watt / 1000 * 24 - this.solarKwh(id)) * sm.elec; } cost += FACILITY[id].rent / 30.4 * this.fx('rent', id); } cost += this.staffMonthly() / 30.4 + this.extraDaily(this.s.day, true); for (const md of this.s.mods || []) if (md.key === 'monthly' && this.s.day < md.until) cost += md.mult / 30.4; if (this.s.loan > 0) cost += this.s.loan * this.loanRate() / 365; return { rev, cost, net: rev - cost }; }
  techSalary(day = this.s.day) { return Math.round(2600 * Math.pow(1.03, (day - toDay('2014-01-01')) / 365)); }

  // Zusammenfassungen für alle Standorte neu berechnen
  dayUpdate(silent = false, keepHeat = silent && this.s.speed <= 2) {
    // Bei einem direkten Datumssprung gehören die bisherigen Betriebsstunden noch zum alten Tag.
    if (!this.advancing && this.sumS === this.s && this.sumDay !== this.s.day) this.s.opsHours = this.s.frac * 24;
    if (this.s.bills?.open && !this.billBusy) { this.billBusy = true; try { this.billAutoPay(); } finally { this.billBusy = false; } } // offene Rechnung: zahlen, sobald das Konto reicht (nach Verkäufen, Krediten …)
    const old = this.sumS === this.s && this.sumDay === this.s.day ? this.dayRates() : null; // Leistung vor der Änderung (gleicher Tag, gleiches Spiel)
    const previous = keepHeat ? this.summary : null;
    this.summary = {};
    for (const id of this.s.unlocked) this.updateSiteSummary(id, previous);
    this.syncIncidents();
    this.sumS = this.s; this.sumDay = this.s.day;
    if (old) this.mineMark(old);
    if (this.s.feat) { this.checkFull(); this.checkFeatures(); this.checkGoals(); this.checkAchievements(!!this.achQuiet); } // Erfolge gleich nach Verkauf, Einbau, Einschalten, Kauf – und jeden Tag
    if (!silent) this.emit('update');
    else this.emit('refresh');
  }

  // ---------- Zeit ----------
  sellWorth() {
    const s = this.s;
    return s.stats.sold > 0 || this.sellValue() >= 5;
  }
  sellValue() {
    const s = this.s, coins = (s.wallet.BTC?.ex || 0) + (s.payoutCold ? 0 : this.pendingToday('BTC'));
    return coins * this.price('BTC') * (1 - this.tradeFee());
  }
  goalVisible(go) {
    const s = this.s, unread = id => s.messages.some(m => m?.from && m.id === id && !m.read);
    if (go.skip && go.progress) { const [cur, tgt] = go.progress(s, this.helpers(), this); return tgt > 0 && cur / tgt >= 0.7; }
    if (go.id === 'papa1') return !!s.flags.papa1 || s.messages.some(m => m?.from && m.id === 'mKrause');
    if (go.id === 'asic' && !s.flags.boughtAsic) return PLACEABLES.some(d => d.kind === 'device' && d.look !== 'fpga' && d.look !== 'usb' && this.available(d));
    if (go.id === 'sell' && this.has('market')) return this.sellWorth();
    if (!s.flags.tutor) return true;
    if (go.id === 'settle') return !unread('m0p');
    if (go.id === 'collect') return (!this.ideaPending() && !unread('m0b')) || Object.keys(s.loose || {}).length < (s.looseN || 4);
    if (go.id === 'gpuorder') return this.has('build');
    if (go.id === 'rig2') return this.has('rigs');
    return true;
  }
  visibleGoal(ch) {
    for (const go of ch?.goals || []) {
      if (this.s.goals[go.id]) continue;
      if (this.goalVisible(go)) return go;
      if (!go.skip) break;
    }
    return null;
  }
  chapterWaitDay(ch) {
    let day = this.chReadyDay(ch);
    for (const go of ch.goals) {
      if (this.s.goals[go.id]) continue;
      if (!go.skip) return null;
      if (go.orDate) day = Math.max(day, toDay(this.orDate(ch, go)));
    }
    return day > this.s.day ? day : null;
  }
  goalWaitDay(go) {
    const release = { wfpga: PLACEABLE.fpga1.releaseDay, asic: FIRST_ASIC_DAY, rzhalv: toDay('2016-07-10') }[go?.id];
    return release > this.s.day ? release : null;
  }
  waitTarget() {
    const s = this.s;
    if (s.parcels?.length) return null;
    if (s.orders?.length) {
      const due = Math.min(...s.orders.map(o => o.due));
      const when = due === s.day + 1 ? T`morgen früh` : due <= s.day ? T`heute früh` : fmtDate(due);
      return { kind: 'parcel', text: T`bis das Paket kommt (${when})`, day: due + DELIVERY_TIME,
        done: state => !!state.parcels?.length || !state.orders?.some(o => o.due === due) };
    }
    if (!s.flags.miningStarted && s.feat) return null;
    if (this.schritt()?.id === 'wait') return { kind: 'sell', text: T`bis die Coins 5 $ wert sind`, done: (_, g) => g.sellWorth() };
    if (s.flags.bedWaitDay === s.day && s.frac >= 5 / 24 && s.frac < 20 / 24) {
      const day = s.day + 20 / 24;
      return { kind: 'sleep', text: T`bis du um 20 Uhr schlafen kannst`, day, done: state => state.day + state.frac >= day };
    }
    const money = (amount, done) => ({ kind: 'money', text: T`bis ${fmtUSD(amount)} zusammen sind`, done });
    const site = FACILITIES.find(f => this.canUnlock(f.id));
    if (site) return s.cash < site.cost ? money(site.cost, state => state.cash >= site.cost) : null;
    const ch = CHAPTERS[s.chapter], first = ch?.goals.find(go => !s.goals[go.id]);
    const go = this.visibleGoal(ch);
    const payment = go?.action ? go : this.saving(ch) ? first : null;
    if (payment) return this.canPayGoal(payment) ? null : money(this.payLeft(payment),
      (state, g) => !!state.goals[payment.id] || g.canPayGoal(payment));
    if (go && (go.id.startsWith('nw') || go.id === 'bn1')) {
      const [worth, amount] = go.progress(s, this.helpers(), this);
      return worth >= amount ? null : { kind: 'money', text: T`bis dein Vermögen ${fmtUSD(amount)} erreicht`,
        done: (state, g) => !!state.goals[go.id] || g.netWorth() >= amount };
    }
    if (first?.id === 'sell' && this.has('market') && !this.sellWorth()) {
      return { kind: 'sell', text: T`bis die Coins 5 $ wert sind`, done: (state, g) => !!state.goals.sell || g.sellWorth() };
    }
    const day = this.goalWaitDay(go || first) ?? (!go && ch ? this.chapterWaitDay(ch) : null);
    if (day != null) {
      const month = new Date(day * 864e5).toLocaleDateString('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' });
      return { kind: 'date', text: T`bis ${month}`, day, done: state => state.day >= day };
    }
    const tomorrow = s.day + 1;
    return { kind: 'mine', text: T`bis zur nächsten Tagesabrechnung`, day: tomorrow, done: state => state.day >= tomorrow };
  }
  needsPlayer() {
    const s = this.s;
    if (s.parcels?.length) return { kind: 'parcel', text: T`Paket ist da` };
    const block = this.blocker();
    if (block) return block.kind === 'trip' ? { kind: 'trip', text: T`Sicherung gefallen` } : block;
    const e = EVENT[s.ev?.open?.id];
    if (e?.choices?.length) return e.job ? { kind: 'job', text: T`Neuer Auftrag von ${e.from}` }
      : { kind: 'event', text: T`${e.from} wartet auf Antwort` };
    if (this.offerState === s && !s.flags.offerDeclined && !s.flags.soldOut) return { kind: 'offer', text: T`Krals Angebot ist da` };
    const start = this.waitStart;
    if (start?.state === s) {
      if (s.chapter !== start.chapter) return { kind: 'goal', text: T`Kapitel geschafft` };
      if (s.jobs?.on.some(j => !start.jobs.includes(j.id))) return { kind: 'job', text: T`Neuer Auftrag` };
      const goal = CHAPTERS[s.chapter]?.goals.find(go => s.goals[go.id] && !start.goals[go.id]);
      if (goal) return { kind: 'goal', text: goal.doneText || T`Ziel erreicht · ${goal.text}` };
    }
    if (!(s.flags.opsGrace > s.day)) {
      const incident = s.inc?.find(i => i.fac === s.current && this.incidentNeedsHand(i));
      if (incident) {
        const text = { breaker: T`Sicherung gefallen`, hot: T`Gerät zu heiß`, fan: T`Lüfter schleift`, unstable: T`Gerät instabil`, dust: T`Gerät stark verstaubt` };
        return { kind: 'alarm', text: text[incident.kind] || T`Betriebsalarm` };
      }
      const sm = this.summary[s.current];
      if (sm && !sm.heatPauseSoon && sm.temp < 46 && sm.tempTarget > 46 &&
          [...sm.per.values()].some(a => a.watt > 0 && a.units.length)) return { kind: 'alarm', text: T`Standort wird zu heiß` };
    }
    return null;
  }
  // Ein Zeitschritt der laufenden Uhr endet spätestens um Mitternacht.
  stepClock(frac) {
    const s = this.s;
    s.frac = frac;
    this.opsStep(frac * 24 - s.opsHours);
    if (frac >= DELIVERY_TIME - 1e-10 && s.orders?.length && s.orders[0].due <= s.day) this.deliverDue();
    if (frac >= 1 - 1e-10) { s.frac = 0; this.advanceDay(false); }
  }
  advanceDay(deliver = true) {
    const s = this.s, rest = 24 - s.opsHours, keepHeat = s.speed <= 2 && rest < 1e-9;
    this.opsStep(rest, !keepHeat); s.opsHours = 0;
    this.advancing = true; // Tageswechsel: keine Abschnitte merken (mineMark), frac gehört hier noch zum alten Tag
    s.day++;
    if (s.day > LAST_DATA_DAY) this.endlessStep();
    this.checkFeatures();
    const day = s.day;
    // Gutschrift nur für den Teil des Tages, der noch nicht gutgeschrieben ist (erster Tag ab dem Einschalten, vorab verkaufte Anteile)
    const D = day - 1, minedByCoin = {}, f0 = s.mineDay0 === D ? s.mineFrac0 || 0 : 0, startK = Math.max(0, 1 - f0);
    const acc = s.mineAcc?.day === D ? s.mineAcc : null, segK = Math.max(0, 1 - Math.max(f0, acc?.f || 0)); // abschnittsweise (mineMark): mit der Leistung am Tagesende erst ab der letzten Änderung, davor gemerkt
    // Vorab gutgeschrieben wurde nur der behaltene Anteil eines Coins (s.accr.coin) – Auto-Verkauf und andere Coins laufen voll weiter
    const accrC = s.accr?.day === D ? s.accr.coin || 'BTC' : null, keepK = (c) => (c === accrC && startK > 0 ? Math.max(0, 1 - Math.max(f0, s.accr.f || 0)) / startK : 1);
    let elecCost = 0; const elecBy = {}; // Strom je Standort: läuft über den Monat auf, abgebucht wird am 1. (issueBill)
    const netOwn = {}, perH = {}, coinPerH = (c) => (perH[c] ??= COIN[c].emission(day) * this.fx('rev') / (this.netHashPay(c, day) + (s.lastNet[c] || 0))); // je Coin einmal pro Tag
    const soloE = {}; let rentUSD = 0; // Solo-Coins (werden gewürfelt) und Miete in $ (src/sim/skills_geraete.js)
    for (const id of s.unlocked) {
      const f = s.fac[id], sm = this.facSummary(id, day, null, null);
      const wasTripped = f.mainTrip;
      f.tripped = sm.tripped; f.mainTrip = sm.mainTrip; f.temp = sm.temp;
      if (sm.mainTrip && !wasTripped) { this.toast(`Sicherung raus! ${(sm.watt / 1000).toFixed(1)} von ${sm.capKw} kW`, 'bad', 9000); s.flags.everTripped = true; }
      if (!sm.mainTrip && wasTripped) this.toast(`Strom in „${FACILITY[id].name}“ wieder da`, 'good');
      if (sm.tripped) continue;
      const kwh = Math.max(0, (sm.watt / 1000) * 24 - this.solarKwh(id, day)) * segK, ec = kwh * sm.elec; elecCost += ec; elecBy[id] = [ec, kwh, sm.elec]; // segK: ab der letzten Änderung (mineMark)
      for (const a of sm.per.values()) {
        for (const u of a.units) {
          if (u.rent) { rentUSD += this.rentRate(u, day) * sm.throttle * segK; continue; } // Vermieten: Geld statt Coins
          if (!u.coin || !u.rev) continue;
          const c = u.coin;
          const coins = u.h * sm.throttle * coinPerH(c) * segK, to = u.solo ? soloE : minedByCoin; // Solo: erst würfeln (geraeteDay)
          to[c] = (to[c] || 0) + coins;
          netOwn[c] = (netOwn[c] || 0) + u.h * sm.throttle;
          if (c === 'LTC' && day >= COIN.DOGE.mergedFrom) { const w = (u.h * sm.throttle) / (this.netHash('DOGE', day) + (s.lastNet.DOGE || 0)) * COIN.DOGE.emission(day) * segK; minedByCoin.DOGE = (minedByCoin.DOGE || 0) + w; netOwn.DOGE = (netOwn.DOGE || 0) + u.h * sm.throttle; }
        }
      }
    }
    if (acc) for (const [c, n] of Object.entries(acc.n)) if (n > 0) minedByCoin[c] = (minedByCoin[c] || 0) + n; // vor der Änderung mit der alten Leistung
    if (acc?.e) for (const [id, [ec, kwh, el]] of Object.entries(acc.e)) { if (!s.fac[id]) continue; const b = (elecBy[id] ||= [0, 0, el]); b[0] += ec; b[1] += kwh; elecCost += ec; } // Strom ebenso (auch wenn die Sicherung inzwischen raus ist)
    const rentIn = this.geraeteDay(day, minedByCoin, netOwn, soloE, rentUSD, segK, coinPerH, acc); // Heizungs-Miner, Solo-Blöcke würfeln, Miete gutschreiben
    if (s.mineAcc && !(s.mineAcc.day > D)) delete s.mineAcc;
    s.lastNet = netOwn;
    // Defekte des Tages: höchstens eine Meldung
    if (this.broke?.length) { const br = this.broke; this.broke = null; for (const fid of new Set(br.map((o) => this.facOf(o.uid)))) this.emit('objects', fid); const robi = br.some((o) => this.robiIn(this.facOf(o.uid)).some((b) => b.mods?.steck || b.mods?.loet)); this.toast(br.length === 1 ? `${PLACEABLE[br[0].type].name} ist kaputt!${robi ? ' Robi fährt hin.' : ''}` : `${br.length} Geräte kaputt${robi ? ' – Robi fährt hin' : ''}`, 'bad'); }
    // Coins gutschreiben & Auto-Verkauf
    let sold = 0, minedUSD = 0;
    s.stats.coins ||= {};
    for (const [c, n] of Object.entries(minedByCoin)) {
      const p = this.price(c, day); minedUSD += n * p; s.stats.coins[c] = (s.stats.coins[c] || 0) + n;
      const sell = this.traderSell(c, n * s.autoSell[c], p, day);
      sold += sell * p * (1 - this.tradeFee(this.limitMode()));
      const keep = c === accrC && s.accr.n != null ? Math.max(0, n - sell - s.accr.n) : (n - sell) * keepK(c); // vorab Gutgeschriebenes abziehen
      if (s.payoutCold) s.wallet[c].cold += keep; else s.wallet[c].ex += keep;
    }
    s.cash += sold;
    s.stats.minedUSD += minedUSD; s.stats.sold += sold; s.stats.elec += elecCost;
    // Monatskosten laufen über den Monat auf (Miete und Strom je Standort, Gehälter, Ausbauten, laufende Verträge) und kommen am 1. als Monatsabrechnung
    const A = this.billAcc(D), md0 = monthDays(D), fac = (id) => (A.fac[id] ||= { rent: 0, elec: 0, kwh: 0 });
    for (const [id, [ec, kwh, el]] of Object.entries(elecBy)) { const f = fac(id); f.elec += ec; f.kwh += kwh; if (!(el > 0)) f.pausch = 1; } // pausch: Strom steckt in der Warmmiete
    let fixed = 0;
    for (const id of s.unlocked) { const r = (FACILITY[id].rent * this.fx('rent', id)) / md0; if (r) { fac(id).rent += r; fixed += r; } }
    for (const md of s.mods) if (md.key === 'monthly' && day < md.until) { const v = md.mult / md0; A.other[v < 0 ? 'income' : 'deals'] = (A.other[v < 0 ? 'income' : 'deals'] || 0) + v; fixed += v; } // laufende Kosten/Erträge aus Ereignissen (negativ = Einnahme)
    { const st = this.staffMonthly(day) / md0, up = this.upMonthly() / md0; if (st) A.other.staff = (A.other.staff || 0) + st; if (up) A.other.ups = (A.other.ups || 0) + up; fixed += st + up; } // Personal, Ausbauten
    // Bank: Zinsen (Kredit, Umschuldung) gehen weiter täglich vom Konto
    const bank = (s.loanHi > 0 ? Math.min(s.loanHi, s.loan || 0) * this.hiRate(day) / 365 : 0) + (s.loan > 0 ? (s.loan * this.loanRate(day)) / 365 : 0);
    s.cash -= bank; fixed += bank;
    if (!Number.isFinite(s.cash)) s.cash = 0;
    if (new Date(day * 86400000).getUTCDate() === 1) this.issueBill(D); // Monatserster: Abrechnung des Vormonats
    if (s.cash < 0) {
      this.exCover(day); // Automatisch Coins von der Börse verkaufen, um das Minus auszugleichen
      if (s.cash < 0) this.dispoDay(day); // Dispo-Zins, ggf. Bankgespräch
    }
    if (s.cash >= 0 && s.flags.overSince) delete s.flags.overSince;
    this.econDay(day);
    this.billsDay(day); // offene Rechnungen: automatisch zahlen, sobald das Konto reicht, sonst Mahnstufen
    this.idleSiteDay(day);
    this.ekDay(day); // Einkauf: Vorbestellungen liefern (Paket-Modus: als Paket gleich mit), C-Ware nach der Reparatur, Schwemme-Nachricht
    if (deliver) this.deliverDue(day); // Ganztagsschritte liefern mit, die laufende Uhr liefert um sieben.
    this.skDay(day); // Fähigkeiten: Lernen, Lehrstunden, Skript-Profile, Roboter, Limit-Orders
    this.stromDay(day); // Umbau mit Opa fertig, Neukundentarif ausgelaufen, Sensor-Warnungen (src/sim/skills_strom.js)
    // News & Ereignisse
    while (s.newsIdx < NEWS.length && NEWS[s.newsIdx].day <= day) {
      const n = NEWS[s.newsIdx++];
      s.ticker.unshift({ day: n.day, text: n.text }); s.ticker = s.ticker.slice(0, 30);
      this.emit('news', n);
      if (n.effect?.exchangeLoss) this.exchangeCrash(n.effect.exchangeLoss, n.text);
    }
    // Kurs-Alarm bei starken Bewegungen (Bitcoin)
    {
      const p0 = this.price('BTC', day - 7), p1 = this.price('BTC', day), ch = p0 ? p1 / p0 - 1 : 0;
      if (Math.abs(ch) > 0.22 && (!s.flags.lastAlarm || day - s.flags.lastAlarm > 25)) {
        s.flags.lastAlarm = day;
        const held = (s.wallet.BTC.ex + s.wallet.BTC.cold) * p1;
        this.toast(ch > 0 ? `Bitcoin +${Math.round(ch * 100)} % diese Woche!` : `Bitcoin ${Math.round(ch * 100)} % diese Woche.`, ch > 0 ? 'good' : 'bad', 8000);
      }
    }
    // Neue Hardware im Handel
    for (const it of RELEASES) {
      if (it.releaseDay !== day) continue;
      const kind = { gpu: 'Grafikkarte', cpu: 'Prozessor', mobo: 'Mainboard', psu: 'Netzteil' }[it.type] || (it.kind === 'device' ? 'Miner' : it.kind === 'rig' ? 'Rig-Rahmen' : 'Hardware');
      const spec = it.kind === 'device' ? ` – ${fmtHashS(it.hash, it.algo)} bei ${it.watt} W` : it.type === 'gpu' ? ` – ${it.vram} GB, ${it.watt} W` : '';
      const text = `Neu im Handel: ${it.name.includes(kind) ? '' : kind + ' '}${it.name}${spec}`;
      s.ticker.unshift({ day, text }); s.ticker = s.ticker.slice(0, 30);
      this.emit('release', it, text);
    }
    // Story
    this.checkMessages(); this.checkGoals(true); this.checkEvents();
    this.papaDay(day); // Papas Miner, Umzugsangebot (src/sim/papa.js)
    this.jobsDay(day); // Aufträge: prüfen, Frist, in ruhigen Phasen ein neues Angebot (src/sim/jobs.js)
    this.endlessDay();
    if (day % 30 === 0) s.mods = s.mods.filter((m) => m.until > day);
    if (day >= toDay('2021-05-26') && day <= toDay('2021-12-31') && !s.flags.offerMade && s.flags.gmbh && !s.flags.won && !s.fin?.wonDay) { s.flags.offerMade = true; this.emit('offer', Math.max(40e6, Math.round(this.netWorthFast() * 1.4 / 1e6) * 1e6)); } // nach der Milliarde kauft Kral nicht mehr
    this.progressDay(day, minedUSD + rentIn, elecCost, fixed); // Jahreswerte, Erfolge, Bonus-Serien (Miete zählt zum Ertrag)
    // Statistik
    const d = new Date(day * 86400000);
    if (d.getUTCDay() === 1 || s.stats.history.length === 0) {
      s.stats.history.push({ d: day, c: Math.round(s.cash), n: Math.round(this.netWorthFast()), h: this.algoHashFrom(netOwn) });
      if (s.stats.history.length > 1200) s.stats.history.splice(0, s.stats.history.length - 1200);
    }
    if (d.getUTCDate() === 1) { this.save('month'); this.emit('autosave'); }
    this.dayUpdate(false, keepHeat); this.advancing = false;
    this.checkMilestones();
  }
  // Minus auf dem Konto: Coins von der Börse verkaufen, bis es wieder 50 $ im Plus ist (Zwangsverkauf: zählt in soldAuto, nicht als eigener Verkauf fürs Ziel „Bitcoin verkaufen“)
  exCover(day = this.s.day) {
    const s = this.s; if (!(s.cash < 0)) return 0; let need = -s.cash + 50, got = 0; const fk = 1 - this.tradeFee();
    for (const c of COINS) { const w = s.wallet[c.id], p = this.price(c.id, day); if (need <= 0 || !p || w.ex <= 0) continue; const n = Math.min(w.ex, need / (p * fk)); w.ex -= n; s.cash += n * p * fk; s.stats.soldAuto = (s.stats.soldAuto || 0) + n * p * fk; need -= n * p * fk; got += n * p * fk; }
    return got;
  }
  checkMilestones() {
    const ms = (this.s.milestones ||= {});
    const sha = this.algoHash('sha256');
    for (const [v, l] of [[1e9, '1 GH/s'], [1e10, '10 GH/s'], [1e11, '100 GH/s'], [1e12, '1 TH/s'], [1e13, '10 TH/s'], [1e14, '100 TH/s'], [1e15, '1 PH/s'], [1e16, '10 PH/s'], [1e17, '100 PH/s'], [1e18, '1 EH/s'], [1e19, '10 EH/s']]) {
      if (sha >= v && !ms['h' + v]) { ms['h' + v] = this.s.day; this.emit('milestone', `${l} Hashrate`, 'Deine SHA-256-Leistung wächst und wächst.'); }
    }
    const nw = this.s.day % 7 ? -Infinity : this.netWorthFast(); // Vermögen (alle Geräte bewerten) nur wöchentlich prüfen
    for (const [v, l, t] of [[1e4, '10.000 $ Vermögen', 'Mehr als Papas Laden im Jahr umsetzt.'], [1e5, '100.000 $ Vermögen', 'Sechsstellig. Mit Internetgeld.'], [1e6, 'Millionär!', 'Die erste Million. Mama glaubt es immer noch nicht.'], [1e7, '10 Mio. $ Vermögen', 'Hashwerk ist ein echtes Unternehmen.'], [1e8, '100 Mio. $ Vermögen', 'Die Wirtschaftspresse ruft an.'], [1e9, 'Milliardär!', 'Von der feuchten Einzimmerbude zur Milliarde.']]) {
      if (nw >= v && !ms['n' + v]) { ms['n' + v] = this.s.day; this.emit('milestone', l, t); }
    }
  }
  algoHashFrom(netOwn) { return netOwn.BTC || 0; }
  netWorthFast() { return this.s.cash + (this.s.envelope || 0) + this.walletValue() + this.hardwareValue() - (this.s.loan || 0) - this.privateDebt(); }


  exchangeCrash(loss, text) {
    loss = Math.min(1, loss * this.diff('exLoss')); // Schwierigkeit
    let lostUSD = 0, coldUSD = 0;
    for (const c of COINS) coldUSD += this.s.wallet[c.id].cold * this.price(c.id);
    const exUSD = COINS.reduce((a, c) => a + (this.s.wallet[c.id].ex + this.limitCoins(c.id)) * this.price(c.id), 0); // Limit-Orders liegen auch auf der Börse
    if (coldUSD > 1000 && exUSD < coldUSD * 0.05) { const ms = (this.s.milestones ||= {}); if (!ms.cold) { ms.cold = this.s.day; this.emit('milestone', 'Cold-Wallet-Profi', `${fmtUSD(coldUSD)} sicher – während andere alles verlieren.`); } }
    for (const c of COINS) { const w = this.s.wallet[c.id], onEx = w.ex + this.limitCoins(c.id); lostUSD += onEx * loss * this.price(c.id); if (c.id === 'BTC') { const st = (this.s.stats.lostBtc ||= {}); st[this.s.day < toDay('2018-01-01') ? 'gox' : 'fxt'] = (st[this.s.day < toDay('2018-01-01') ? 'gox' : 'fxt'] || 0) + onEx * loss; } w.ex *= 1 - loss; }
    // offene Limit-Orders: die reservierten Coins liegen auf derselben Börse und sind genauso weg (sonst wäre die Order eine Cold-Wallet zum Nulltarif)
    const lim = this.s.limits || []; for (const l of lim) l.n *= 1 - loss; this.s.limits = lim.filter((l) => l.n > 1e-9);
    if (lostUSD > 1) this.toast(`${text} – Coins für ${fmtUSD(lostUSD)} weg!`, 'bad', 9000);
    else this.toast(`${text} – deine Cold-Wallet ist sicher.`, 'good', 7000);
  }
  endlessStep() {
    const s = this.s;
    if (!s.endless) s.endless = Object.fromEntries(COINS.map((c) => [c.id, { p: 1, h: 1 }]));
    for (const c of COINS) {
      const e = s.endless[c.id];
      const vol = c.id === 'BTC' ? 0.028 : 0.045;
      // Kurs: Zufallspfad um einen sanften Trend (+9 %/Jahr), weich zurückgezogen – weder endlose Talfahrt noch Dauerrausch
      e.p *= Math.exp(gauss() * vol + 0.00025 - (Math.log(e.p) - 0.00025 * (s.day - LAST_DATA_DAY)) * 0.0008);
      // Netz-Hashrate folgt der Rentabilität: Ziel = Ertrag (Belohnung × Kurs) ÷ Effizienz der Netz-Miner, mit gut 5 Monaten Verzögerung
      // (der technische Fortschritt der Zukunfts-Hardware gilt für alle Netze – alte Altcoin-ASICs verlieren langsam an Wert)
      if (c.id === 'BTC') s.netEff = (s.netEff || 1) + (this.futureFront() - (s.netEff || 1)) / 900;
      const em0 = c.emission(LAST_DATA_DAY) || 1, target = Math.max(1e-6, (c.emission(s.day) / em0) * e.p / (s.netEff || 1));
      e.h *= Math.exp(gauss() * 0.006 + (Math.log(target) - Math.log(e.h)) / 160);
    }
    // Verlauf merken (Charts, Wochenvergleich), begrenzt auf ~2000 Tage
    const H = (s.endlessHist ||= { ids: COINS.map((c) => c.id), d: {} });
    H.d[s.day] = H.ids.flatMap((id) => (s.endless[id] ? [+s.endless[id].p.toPrecision(6), +s.endless[id].h.toPrecision(6)] : [1, 1]));
    delete H.d[s.day - 2000];
    this.futureStep(); this.endlessNews();
  }

  // ---------- Endlosmodus: Zukunfts-Hardware ----------
  // Bestes J/TH heute im Verhältnis zum besten Miner bei Datenende (1 = Stand 2026)
  futureFront() { let b = BASE_EFF; for (const it of this.s.futureHW || []) b = Math.min(b, it.watt / (it.hash / 1e12)); return b / BASE_EFF; }
  futureDue(n) { return LAST_DATA_DAY + FUTURE.every * (n + 1) + Math.round((rnd(n + 7) - 0.5) * 2 * FUTURE.jitter); }
  // Geräte aus dem Spielstand in den Katalog eintragen (und Reste eines anderen Spielstands entfernen)
  registerFutureHW(list) {
    const ids = new Set(list.map((it) => it.id));
    for (let i = PLACEABLES.length - 1; i >= 0; i--) if (PLACEABLES[i].fut && !ids.has(PLACEABLES[i].id)) { delete PLACEABLE[PLACEABLES[i].id]; PLACEABLES.splice(i, 1); }
    for (const it of list) { it.releaseDay ??= toDay(it.release); if (!PLACEABLE[it.id]) { PLACEABLES.push(it); PLACEABLE[it.id] = it; } }
  }
  makeFutureHW(n, day) {
    const m = futureModel(n), k = m.hydro ? 'hydro' : 'air', ref = m.hydro ? PLACEABLE.s23hyd : PLACEABLE.s23;
    const eff = Math.max(FUTURE.effMin, BASE_EFF * Math.pow(FUTURE.effStep, n + 1) * (m.hydro ? 1 : 1.12));
    const th = Math.min((ref?.hash || (m.hydro ? 580e12 : 318e12)) / 1e12 * Math.pow(FUTURE.hashStep[k], n + 1), FUTURE.maxW[k] / eff);
    const it = { id: 'fut' + (n + 1), fut: n + 1, kind: 'device', cat: 'asic', name: m.name, release: new Date(day * 864e5).toISOString().slice(0, 10), releaseDay: day,
      price: 0, watt: Math.round(th * eff), algo: 'sha256', hash: Math.round(th) * 1e12,
      size: [0.5, 0.5], minTier: m.hydro ? 3 : 0, look: m.look, ...(m.hydro ? { hydro: true } : {}), life: 9 };
    it.price = this.futureBase(it, day); // Listenpreis beim Erscheinen
    return it;
  }
  // Preis nach Hashpreis (wie am echten Markt): Hersteller verlangen etwa FUTURE.roiDays Tage Reinertrag bei FUTURE.refElec $/kWh
  futureBase(it, day = this.s.day) {
    if (this.hpNowDay !== day) { this.hpNowDay = day; this.hpNowV = COIN.BTC.emission(day) * this.price('BTC', day) / this.netHashPay('BTC', day) * 1e12; } // $ pro TH/s und Tag
    const th = it.hash / 1e12, eff = it.watt / th, k = it.hydro ? 'hydro' : 'air';
    const usd = Math.min(th * FUTURE.usdPerTH[k], Math.max(th * FUTURE.minPerTH, FUTURE.roiDays * th * (this.hpNowV - eff / 1000 * 24 * FUTURE.refElec)));
    return Number.isFinite(usd) ? Math.max(500, Math.round(usd / 50) * 50) : it.price || 5000;
  }
  futureStep() {
    const s = this.s, list = (s.futureHW ||= []); let it = null;
    while (s.day >= this.futureDue(list.length) && list.length < 60) { it = this.makeFutureHW(list.length, s.day); list.push(it); this.registerFutureHW(list); }
    if (!it) return;
    const jth = (it.watt / (it.hash / 1e12)).toLocaleString('de-DE', { maximumFractionDigits: 1 });
    const text = `Neu im Handel: Miner ${it.name} – ${fmtHash(it.hash, 'sha256')} bei ${it.watt} W (${jth} J/TH)`;
    s.ticker.unshift({ day: s.day, text }); s.ticker = s.ticker.slice(0, 30);
    this.emit('release', it, text);
    this.pushMsg({ from: 'Deniz', text: `Die ${it.name} ist raus! ${jth} J/TH${it.hydro ? ', nur für Rack und Container' : ''}. Unsere alten Kisten sehen dagegen ganz schön alt aus.` });
  }
  // Ticker im Endlosmodus: Halvings, Rekorde, Kursstürze und erfundene Marktmeldungen
  news(text) { const s = this.s, n = { day: s.day, text }; s.ticker.unshift(n); s.ticker = s.ticker.slice(0, 30); this.emit('news', n); }
  endlessNews() {
    const s = this.s, day = s.day, e = (s.enews ||= {}), p = this.price('BTC', day), nh = this.netHash('BTC', day);
    if (!e.ath) { e.ath = 0; e.hrec = 0; for (let d = toDay('2017-01-01'); d <= LAST_DATA_DAY; d += 3) { e.ath = Math.max(e.ath, COIN.BTC.price(d)); e.hrec = Math.max(e.hrec, COIN.BTC.hash(d)); } e.next = day + 25; e.used = []; }
    const fmtP = (v) => fmtUSD(Math.round(v / 1000) * 1000);
    for (const hd of HALVINGS) {
      if (hd <= LAST_DATA_DAY) continue;
      const r = BTC_REWARD(hd).toLocaleString('de-DE', { maximumFractionDigits: 5 });
      if (day === hd - 30) this.news(`In 30 Tagen ist Halving: Die Belohnung pro Block sinkt auf ${r} BTC`);
      if (day === hd) { this.news(`Halving! Ab heute gibt es nur noch ${r} BTC pro Block`); e.hdH = nh; }
      if (day === hd + 75 && e.hdH) { const ch = Math.round((nh / e.hdH - 1) * 100); this.news(ch < 0 ? `Nach dem Halving: ${-ch} % weniger Netz-Hashrate – alte Miner gehen vom Netz` : `Netz-Hashrate trotz Halving ${ch} % höher – die Miner glauben an den Kurs`); }
    }
    if (p > e.ath) { e.ath = p; if (day - (e.athDay || 0) > 45) { e.athDay = day; this.news(`Neues Allzeithoch: Bitcoin bei ${fmtP(p)}`); } }
    (e.wk ||= []).push(p); if (e.wk.length > 8) e.wk.shift(); // Kurse der letzten Woche (im Endlosmodus gibt es keine Kurshistorie)
    const ch = e.wk.length >= 8 ? p / e.wk[0] - 1 : 0;
    if (Math.abs(ch) > 0.2 && day - (e.crashDay || 0) > 40) { e.crashDay = day; this.news(ch < 0 ? `Bitcoin bricht ein: ${Math.round(ch * 100)} % in einer Woche` : `Bitcoin springt um ${Math.round(ch * 100)} % in einer Woche auf ${fmtP(p)}`); }
    if (nh > e.hrec * 1.15) { e.hrec = nh; this.news(`Rekord: Die Netz-Hashrate steigt auf ${fmtHash(nh, 'sha256')}`); }
    if (day >= e.next) { let pool = ENDLESS_NEWS.map((_, i) => i).filter((i) => !e.used.includes(i)); if (!pool.length) { e.used = []; pool = ENDLESS_NEWS.map((_, i) => i); } const i = pool[Math.floor(Math.random() * pool.length)]; e.used.push(i); e.next = day + 40 + Math.floor(Math.random() * 40); this.news(ENDLESS_NEWS[i]); }
  }
  // Neue Nachricht in den Chat der Person. „Gelernt: …“ am Ende ist kein Chat-Text, sondern ein kurzer Hinweis (Toast)
  pushMsg(m) {
    const s = this.s; let text = String(m.text || ''); const lm = /\s*Gelernt: ([^.]+)\.?\s*$/.exec(text); if (lm) { text = text.slice(0, lm.index).trim(); this.toast(`Gelernt: ${lm[1]}`, 'good', 4000); }
    zustellen(this, { id: 'eg' + s.day + Math.random().toString(36).slice(2, 6), day: s.day, from: m.from, text, read: false, ...(m.quiet && { quiet: true }) });
  }
  // Chat-Verlauf ohne Meldung (UI.eventChat: Ereignis, eigene Antwort, Reaktion) – schon gelesen; doppelte Zeile (wie die letzte der Person) entfällt
  chatLog(from, items) {
    const s = this.s; if (!from) return;
    for (const it of items || []) {
      const text = String(it?.text || '').trim();
      if (!text) continue;
      const last = s.messages.findLast((m) => m?.from === from);
      if (last && last.text === text && !!last.me === !!it.me) continue;
      s.messages.push({ id: 'cl' + s.day + Math.random().toString(36).slice(2, 6), day: s.day, from, text, me: !!it.me, read: true });
    }
  }
  // Handy (Anlernen ohne Handy): nach Deniz' Tipp im Shop, kommt als Paket – mit dem Aufheben gilt H
  // Handy da: H gilt sofort und ist gleich die Lektion „Handy [H]“ (bleibt, bis man es aufmacht)
  phoneNow() { const s = this.s, L = s.learn; this.introduce('phone'); if (!s.flags?.tutor || !L) return; if (L.cur && L.cur !== 'phone') L.back = L.cur; L.cur = 'phone'; L.day = s.day; this.emit('lesson', 'phone'); } // eine laufende Lektion wartet so lange (L.back)
  phoneOffer() { const s = this.s; return !this.has('phone') && !!s.flags?.phoneHint && !this.pendingItems(false).some((it) => it.k === 'phone'); }
  orderPhone() {
    if (!this.phoneOffer() || !this.canAfford(PHONE.price)) return false; const s = this.s;
    if (!this.parcelMode()) { s.cash -= PHONE.price; s.stats.spentHW += PHONE.price; if (!this.has('phone')) this.phoneNow(); this.dayUpdate(true); return true; }
    this.orderAdd([{ k: 'phone' }], PHONE.price); return true;
  }

  // ---------- Endlosziele (freies Spiel nach der ersten Milliarde) ----------
  endlessDay() {
    const s = this.s;
    if (s.day <= toDay('2011-03-31') && s.stats.coins) s.stats.btcWinter = s.stats.coins.BTC || 0; // für „Was wäre wenn“ im Finale
    if (!s.flags.won || s.chapter < CHAPTERS.length || !s.egoals) return;
    const eg = s.egoals;
    for (const goal of ENDLESS_GOALS) {
      if (eg.done[goal.id] || goal.action) continue;
      const st = (eg.st[goal.id] ||= {});
      const ok = goal.tick ? goal.tick(s, this, st) : (!goal.ready || goal.ready(s, this, st)) && goal.check(s, this, st);
      if (ok) this.finishEndlessGoal(goal);
    }
    const cur = this.endlessGoal();
    if (cur && !cur.waiting && eg.cur !== cur.id) { eg.cur = cur.id; const st = (eg.st[cur.id] ||= {}); if (cur.start && !st.started) { st.started = s.day; this.pushMsg(typeof cur.start === 'function' ? cur.start(s) : cur.start); } }
  }
  // Aktuelles Endlosziel: das erste offene, das schon dran ist. Ist keins dran, aber noch eins offen (z. B. nur das Halving 2028):
  // das erste offene als Warte-Ziel – eigenes Objekt mit dem Ziel als Prototyp: { waiting: true, text: Wartezeile, action: null }, id/sub/progress vom Ziel
  endlessGoal() {
    const s = this.s, eg = s.egoals; if (!eg) return null; let wait = null;
    for (const goal of ENDLESS_GOALS) { if (eg.done[goal.id]) continue; const st = (eg.st[goal.id] ||= {}); if (!goal.ready || goal.ready(s, this, st)) return goal; wait ||= goal; }
    if (!wait) return null;
    const st = eg.st[wait.id], fj = 'Erst die Fjordhalle';
    const text = { halving: () => `Halving ${new Date((st.h || s.day) * 864e5).getUTCFullYear()} abwarten`, mw120: () => fj, kraftwerk: () => fj, allplus: () => 'Zwei Standorte mit Miete', eigentum: () => 'Erst alle Standorte im Plus', kral: () => 'Erst die Stiftung' }[wait.id]?.() || 'Abwarten';
    return Object.create(wait, { waiting: { value: true, enumerable: true }, text: { value: text, enumerable: true }, action: { value: null, enumerable: true } }); // kaufen erst, wenn es dran ist (endlessAction prüft ready)
  }
  // Nächste Investition (Ziel mit Kaufknopf), auch wenn ein anderes Endlosziel gerade dran ist – Investitionen der Reihe nach
  endlessInvest() { const s = this.s, eg = s.egoals; if (!eg) return null; for (const goal of ENDLESS_GOALS) { if (!goal.action || eg.done[goal.id]) continue; const st = (eg.st[goal.id] ||= {}); return !goal.ready || goal.ready(s, this, st) ? goal : null; } return null; }
  finishEndlessGoal(goal) {
    const s = this.s; if (s.egoals.done[goal.id]) return;
    s.egoals.done[goal.id] = s.day; this.logStory('eg:' + goal.id, `Endlosziel: ${typeof goal.text === 'function' ? goal.text(s, this, s.egoals.st[goal.id] || {}) : goal.text}`);
    if (goal.done) this.pushMsg(goal.done);
    this.emit('egoal', goal.id);
  }
  endlessAction(id) {
    const goal = EGOAL[id], s = this.s; if (!goal?.action || s.egoals.done[id] || !s.flags.won || (this.endlessGoal() !== goal && this.endlessInvest() !== goal) || !this.canAfford(goal.action.cost)) return false;
    s.cash -= goal.action.cost; s.stats.invested = (s.stats.invested || 0) + goal.action.cost; if (goal.fx) this.applyFx(goal.fx);
    this.finishEndlessGoal(goal); this.dayUpdate(true); return true;
  }
  siteRent(id) { return FACILITY[id].rent * this.fx('rent', id); }

  // ---------- Finale, Verkauf, Neues Spiel+ ----------
  logStory(id, t) { const s = this.s; s.ev.log.push({ d: s.day, id, i: 0, t }); if (s.ev.log.length > 300) s.ev.log.shift(); }
  markWon() { const s = this.s; if (s.fin.wonDay) return; s.fin.wonDay = s.day; this.logStory('won', 'Die erste Milliarde'); }
  declineOffer(usd) { const s = this.s; s.flags.offerDeclined = s.day; s.fin.offerUsd = usd; this.logStory('offer', `Krals Angebot über ${fmtUSD(usd)} abgelehnt`); }
  sellOut(usd) { const s = this.s; s.flags.soldOut = s.day; s.fin.offerUsd = usd; s.fin.soldDay = s.day; s.fin.soldUsd = usd; this.logStory('sold', `Hashwerk für ${fmtUSD(usd)} an MONOLITH verkauft`); }
  tearContract() { const s = this.s; delete s.flags.soldOut; s.fin.soldDay = 0; s.flags.offerDeclined = s.day; s.flags.contractTorn = s.day; this.logStory('torn', 'Krals Kaufvertrag zerrissen – Hashwerk bleibt in Lindentaler Hand'); this.dayUpdate(true); }
  // Neues Spiel+: Opas Werkzeugkiste (−10 % auf alle Hardware, dauerhaft)
  newGamePlus(ending = 'won') {
    const old = this.s, n = (old.ngPlus || 0) + 1, prev = { ending, day: old.day, nw: Math.round(this.netWorth()), won: old.fin?.wonDay || 0 };
    this.newGame(old.diff || 'normal');
    const s = this.s; s.ngPlus = n; s.flags['ng+'] = 1; s.fin.prev = prev;
    s.mods.push({ key: 'price', mult: 0.9, fac: null, until: 1e9, src: 'ngplus' });
    this.dayUpdate(true); return true;
  }

  // ---------- Story ----------
  helpers() {
    return {
      countPlaced: (fn) => { let n = 0; for (const id of this.s.unlocked) n += this.s.fac[id].objects.filter(fn).length; return n; },
      algoHash: (a) => this.algoHash(a), netWorth: () => this.netWorth(), monolithHash: () => this.monolithHash(), dailyRev: () => this.dailyProfit().rev,
      maxTemp: () => Math.max(...this.s.unlocked.map((id) => this.s.fac[id].temp || 21)),
      facilityTripped: () => this.s.unlocked.some((id) => this.summary?.[id]?.tripped || this.s.fac[id].breakers?.some((b) => b.tripped)),
      firmValue: () => this.firmValue(), // Bargeld + Hardware − Kredit, ohne Coins
      rigsAt: (id) => this.rigsAt(id), rigsAll: () => this.s.unlocked.reduce((n, id) => n + this.rigsAt(id), 0), // betriebsbereite Rigs/PCs mit GPU
      miners: () => { let n = 0; for (const id of this.s.unlocked) for (const o of this.s.fac[id].objects) { const k = PLACEABLE[o.type].kind; if (k === 'device') n++; else if (k === 'holder') n += o.items.length; } return n; },
      asics: () => { let n = 0; const ok = (d) => d.kind === 'device' && d.look !== 'fpga'; for (const id of this.s.unlocked) for (const o of this.s.fac[id].objects) { const d = PLACEABLE[o.type]; if (ok(d)) n++; else if (d.kind === 'holder') for (const it of o.items) if (ok(PLACEABLE[it.id])) n++; } return n; }, // ohne FPGAs (die lohnen 2012 nicht)
      fullRack: () => this.s.unlocked.some((id) => this.s.fac[id].objects.some((o) => o.type === 'rack' && o.items.length >= PLACEABLE.rack.slots)),
      fill: (id) => (this.s.unlocked.includes(id) ? this.facCap(id).fill : 0), use: (id) => (this.s.unlocked.includes(id) ? this.facUse(id) : 0),
    };
  }
  checkMessages() {
    const s = this.s, h = this.helpers();
    const post = s.learn?.post;
    while (post?.length && !startpostVoll(s)) zustellen(this, post.shift());
    const away = !!s.flags.denizLeft && !s.flags.denizReturned, txt = (m) => (away && m.away ? m.away : m.text); // away: Deniz arbeitet gerade bei MONOLITH – kein „uns“
    const have = new Set(s.messages.map((m) => m.id)), hold = !!s.flags?.tutor && !s.flags.miningStarted; // Anlernen: Deniz' Bitcoin-Idee (m0, m0b) kommt erst über denizIdea/pcIdea
    for (const m of post || []) have.add(m.id);
    for (const m of MESSAGES) {
      if (have.has(m.id) || (hold && (m.id === 'm0' || m.id === 'm0b'))) continue;
      const ok = m.date ? s.day >= toDay(m.date) && s.day - toDay(m.date) < 40 : m.cond(s, h);
      if (m.date && s.day - toDay(m.date) >= 40) { have.add(m.id); s.messages.push({ id: m.id, day: toDay(m.date), from: m.from, text: txt(m), read: true, old: true }); continue; }
      if (ok) zustellen(this, { id: m.id, day: s.day, from: m.from, text: txt(m), read: false });
    }
  }
  // ---------- Ereignisse mit Entscheidungen ----------
  evText(e, k = 'text') {
    const v = e[k]; if (typeof v !== 'function') return v || '';
    const s = this.s, o = s.ev?.open;
    // Ein nachgereichtes Jahresereignis erzählt auch nach Silvester noch vom ursprünglichen Jahr.
    const scheduledDay = e.when?.yearly && o?.id === e.id ? s.ev.done[o.key] : undefined;
    const state = Number.isFinite(scheduledDay) ? { ...s, day: scheduledDay } : s;
    return v(state, this.helpers(), this);
  }
  // hide: Antwort gibt es erst mit einer späteren Funktion (show) – die Oberfläche blendet sie aus statt sie auszugrauen
  evChoices(e) { const s = this.s, h = this.helpers(); return (e.choices || []).map((c, i) => { const cost = typeof c.cost === 'function' ? c.cost(this) : c.cost || 0; const needOk = !c.need || c.need(s, h, this), ok = (!cost || this.canAfford(cost)) && needOk; return { hide: !!c.show && !c.show(s, h, this), needFail: !needOk, needText: typeof c.needText === 'function' ? c.needText(this) : c.needText, i, label: typeof c.label === 'function' ? c.label(this) : c.label, hint: typeof c.hint === 'function' ? c.hint(this) : c.hint || '', cost, ok }; }); }
  evDue(e, day) {
    const w = e.when || {}, s = this.s;
    if (w.date) { const d = toDay(w.date); if (day < d) return null; if (day > d + (w.window ?? 14)) return 'skip'; return e.id; }
    if (w.yearly) { const y = new Date(day * 86400000).getUTCFullYear(); if (w.from && y < +w.from) return null; if (w.to && y > +w.to) return null; const d = toDay(`${y}-${w.yearly}`); if (day < d || day > d + (w.window ?? 7)) return null; return `${e.id}:${y}`; }
    if (w.from || w.to || w.chance) {
      if (w.from && day < toDay(w.from)) return null; if (w.to && day > toDay(w.to)) return w.repeat ? null : 'skip';
      if (day % 7 !== 3) return null; // einmal pro Woche würfeln
      const key = w.repeat ? `${e.id}:${Math.floor(day / (w.repeat || 365))}` : e.id;
      if (s.ev.done[key]) return null;
      if (Math.random() >= (w.chance ?? 1) * (e.bad ? this.diff('badEvents') : 1)) return null; // schlechte Ereignisse je nach Schwierigkeit
      return key;
    }
    return e.id;
  }
  checkEvents() {
    const s = this.s; if (!s.ev || !s.flags.miningStarted) return;
    const day = s.day, h = this.helpers();
    s.ev.later = s.ev.later.filter((l) => !l.key || day - l.day <= CALENDAR_EVENT_DELAY);
    // fällige Folge-Ereignisse zuerst
    let next;
    if (!s.ev.open) {
      const li = s.ev.later.findIndex((l) => l.day <= day);
      if (li >= 0) {
        const [l] = s.ev.later.splice(li, 1), e = EVENT[l.id];
        // Für vorgemerkte Kalendereinträge wurde die Bedingung bereits am Fälligkeitstag geprüft.
        if (e && (l.key || !e.cond || e.cond(s, h, this))) next = { e, key: l.key || `${l.id}:${l.day}`, scheduledDay: l.key ? l.day : undefined };
      }
    }
    for (const e of EVENTS) {
      if (e.chain) continue; // nur als Folge-Ereignis
      const waiting = Boolean(s.ev.open || next);
      if (waiting && !(e.when?.date || e.when?.yearly)) continue;
      if (s.ev.done[e.id] && !(e.when?.yearly || e.when?.repeat)) continue;
      const key = this.evDue(e, day); if (!key) continue;
      if (key === 'skip') { if (!waiting) s.ev.done[e.id] = 'skip'; continue; }
      if (s.ev.done[key]) continue;
      const random = e.when?.chance != null;
      if (random && day - (s.ev.last || 0) < 21) continue;
      if (e.cond && !e.cond(s, h, this)) continue; // Datums-Ereignisse warten im Zeitfenster auf ihre Bedingung
      if (!waiting) next = { e, key };
      else {
        s.ev.done[key] = day;
        s.ev.later.push({ id: e.id, day, key });
      }
    }
    if (s.ev.open && day > s.ev.open.until) {
      const e = EVENT[s.ev.open.id], fb = typeof e?.fallback === 'function' ? e.fallback(this) : e?.fallback;
      this.chooseEvent(fb ?? (e?.choices?.length || 1) - 1, true);
    }
    if (next) this.openEvent(next.e, next.key, next.scheduledDay);
  }
  openEvent(e, key, scheduledDay) {
    const s = this.s; s.ev.done[key] = scheduledDay ?? s.day; s.ev.last = s.day;
    s.ev.open = { id: e.id, key, day: s.day, until: s.day + (e.expire ?? 21) };
    this.emit('event', e);
  }
  chooseEvent(i, auto = false) {
    const s = this.s, o = s.ev.open; if (!o) return null; const e = EVENT[o.id]; if (!e) { s.ev.open = null; return null; }
    const ch = (e.choices || [])[i]; if (!ch) { s.ev.open = null; return null; }
    const cost = typeof ch.cost === 'function' ? ch.cost(this) : ch.cost || 0;
    if (!auto && cost && !this.canAfford(cost)) return null;
    if (!auto && ch.need && !ch.need(s, this.helpers(), this)) return null;
    if (cost) { if (this.canAfford(cost)) s.cash -= cost; else return this.chooseEvent((e.choices.length || 1) - 1, true); }
    const title = this.evText(e, 'title'); // Die Mahnstufe kann sich beim Bezahlen ändern.
    s.ev.open = null;
    if (e.id === 'mahnung' && !auto && i === e.choices.length - 1 && s.bills?.open && this.billCoinOk()) s.bills.open.later = s.day || 1; // „Später zahlen“ gewählt, obwohl die Coins gereicht hätten: bis zur nächsten Erinnerung nicht automatisch mit Coins zahlen (billsDay)
    const fx = typeof ch.fx === 'function' ? ch.fx(this, s) : ch.fx || {};
    this.applyFx(fx);
    if (!ch.noLog) { s.ev.log.push({ d: s.day, id: e.logId || e.id, i, t: fx.log || `${title}: ${typeof ch.label === 'function' ? ch.label(this) : ch.label}` }); if (s.ev.log.length > 300) s.ev.log.shift(); } // noLog: z. B. „Keine Zeit“ bei Aufträgen; logId: Aufträge als „job:…“ (keine Story-Entscheidung)
    if (auto) {
      const suffix = ': Die Frist ist um.', maxTitle = 44 - suffix.length;
      const subject = title.length > maxTitle ? `${title.slice(0, maxTitle - 1).trimEnd()}…` : title;
      this.toast(subject + suffix, 'info', 6000);
    }
    this.dayUpdate(true);
    return typeof ch.reply === 'function' ? ch.reply(this) : ch.reply || null;
  }
  applyFx(fx) {
    const s = this.s; if (!fx) return;
    if (fx.cash) s.cash += fx.cash;
    for (const [c, n] of Object.entries(fx.coin || {})) { const w = s.wallet[c]; if (!w) continue; if (n >= 0) w.ex += n; else { let r = -n; const a = Math.min(w.ex, r); w.ex -= a; r -= a; w.cold = Math.max(0, w.cold - r); } }
    for (const [c, f] of Object.entries(fx.sellFrac || {})) this.sell(c, f);
    for (const [k, n] of Object.entries(fx.rel || {})) { const old = s.rel[k] || 0, pk = k === 'papa' && s.flags.shopLost && REL_PERK.papaLost ? 'papaLost' : k; s.rel[k] = Math.max(-3, Math.min(5, old + n)); if (old < 3 && s.rel[k] >= 3 && REL_PERK[pk]) this.toast(REL_PERK[pk], 'good', 8000); }
    for (const m of fx.mod || []) s.mods.push({ key: m.key, mult: m.mult, fac: m.fac || null, until: m.days ? s.day + m.days : 1e9, src: m.src || null });
    for (const f of [].concat(fx.flag || [])) s.flags[f] = s.day || 1;
    for (const a of [].concat(fx.ach || [])) this.unlockAch(a);
    for (const [k, n] of Object.entries(fx.xp || {})) this.addXp(k, n);
    for (const n of [].concat(fx.next || [])) s.ev.later.push({ id: n.id, day: s.day + (n.inDays || 1) });
    if (fx.msg) { const m = { id: 'ev' + s.day + Math.random().toString(36).slice(2, 6), day: s.day, from: fx.msg.from, text: fx.msg.text, read: false }; s.messages.push(m); this.emit('message', m); }
    if (fx.stat) for (const [k, n] of Object.entries(fx.stat)) s.stats[k] = (s.stats[k] || 0) + n;
    if (fx.toast) this.toast(fx.toast, 'good', 6000);
    if (fx.do) fx.do(this, s);
  }
  checkAchievements(quiet = false) { const s = this.s; if (!s) return; s.ach ||= {}; let h = null; for (const a of ACHIEVEMENTS) if (!s.ach[a.id] && a.check && a.check(s, h ||= this.helpers(), this)) { if (quiet) s.ach[a.id] = s.day || 1; else this.unlockAch(a.id); } } // quiet: beim Laden still nachtragen (kein Banner-Regen)
  unlockAch(id) { const s = this.s; s.ach ||= {}; if (s.ach[id]) return false; s.ach[id] = s.day || 1; this.emit('achievement', id); return true; }
  relLv(k) { return this.s.rel?.[k] || 0; }
  chapter() { return CHAPTERS[Math.min(this.s.chapter, CHAPTERS.length - 1)]; }
  // eod = Tagesabschluss: Ziele mit eod:true zählen nur dort
  checkGoals(eod = false) {
    const s = this.s, h = this.helpers();
    const ch = CHAPTERS[s.chapter]; if (!ch) { this.checkBonus(); return; } // nach dem Sieg: keine Pflichtziele mehr, aber die Boni des letzten Kapitels laufen weiter
    let fresh = false; // neu erledigt: danach gleich die Nachrichten prüfen (der Grund fürs nächste Ziel soll nicht bis morgen warten)
    for (const g of ch.goals) {
      if (g.live && s.goals[g.id] && !g.check(s, h, this)) { delete s.goals[g.id]; continue; } // live: gilt nur, solange es erfüllt ist (z. B. vor MONOLITH liegen)
      if (s.goals[g.id] === 'date' && g.check(s, h, this)) s.goals[g.id] = true; // doch noch voll geworden
      if (s.goals[g.id] || (g.eod && !eod)) continue;
      if (!g.check(s, h, this)) { if (g.orDate && s.day >= toDay(this.orDate(ch, g))) { s.goals[g.id] = 'date'; fresh = true; } continue; } // orDate: ab dem Datum auch so erledigt (still)
      fresh = true; s.goals[g.id] = true; const again = g.live && s.flags['goal:' + g.id]; if (g.live) s.flags['goal:' + g.id] = s.day || 1; // erneut erreicht: keine zweite Meldung
      if (g.doneText && !again && !(s.flags.tutor && s.chapter === 0 && ['settle', 'collect', 'pcbuild', 'look', 'gpuorder', 'gpu', 'sell'].includes(g.id))) this.toast(g.doneText, 'good');
      if (!again) this.emit('goal', g);
    }
    this.checkBonus(ch);
    const done = ch.goals.every((g) => s.goals[g.id]);
    if (done && (s.day >= toDay(this.chMinDate(ch)) || this.chSkip(ch)) && !this.chGap(ch)) {
      if (ch.unlock) {
        s.chapter++; s.chDay = s.day || 1;
        if (!s.unlocked.includes(ch.unlock)) this.emit('unlockable', ch.unlock);
      } else if (!s.flags.won) { s.flags.won = true; this.emit('won'); s.chapter++; }
    }
    if (fresh) this.checkMessages();
  }
  // Standort voll (orDate-Ziel echt erfüllt): das Wartedatum des Kapitels entfällt
  chSkip(ch) { return !!ch && !ch.hard && ch.goals.some((g) => g.skip && this.s.goals[g.id] === true); } // skip: „Standort voll“-Ziele
  orDate(ch, g) { return typeof g.orDate === 'string' ? (g.fixDate ? g.orDate : isoPlus(g.orDate, this.diffAdd('moveDays'))) : this.chMinDate(ch); } // Schwer: Ausweich-Daten 30 Tage später; fixDate: echter Stichtag (Jahresende, Kursfenster), gilt auch auf Schwer
  chMinDate(ch) { return ch?.unlock ? isoPlus(ch.minDate, this.diffAdd('moveDays')) : ch?.minDate; } // Wartedatum des Umzugs (Schwer: 30 Tage später); das Finale (Sieg ab 2021) bleibt
  // Höchstens ein Kapitelwechsel in CH_GAP Tagen (ab Kapitel 2): wer spät ankommt, rauscht nicht in zwei Wochen durch alle Standorte. Rest-Tage oder 0
  chGap(ch, day = this.s.day) { const s = this.s; if (!ch?.unlock || s.chapter < 1 || !s.chDay || day < s.chDay) return 0; return Math.max(0, s.chDay + CH_GAP - day); } // day < chDay: Datum zurückgesetzt (Tests, neues Spiel+) – kein Abstand
  rigsAt(id) { let n = 0; for (const o of this.s.fac[id]?.objects || []) if (o.parts && PLACEABLE[o.type].kind === 'rig' && o.parts.gpus.length && this.pcRuns(o)) n++; return n; } // nur mit System: Ziel „Zwei PCs schürfen“
  // Ziele mit Bezahl-Knopf: Rest nach Raten (action.part: Ratenhöhe, bezahlt in s.flags[flag + 'Paid'], z. B. s.flags.debtPaid)
  payPaid(g) { const a = g?.action; return a?.part ? this.s.flags[a.flag + 'Paid'] || 0 : 0; }
  payLeft(g) { const a = g?.action; return a ? Math.max(0, a.cost - this.payPaid(g)) : 0; }
  payFunds() { return Math.max(0, this.s.cash) + this.coinFunds(); } // Bargeld + verkaufbare Coins (Börse und Cold-Wallet, nach Gebühr)
  canPayGoal(g, amt = this.payLeft(g)) { return amt > 0 && (this.canAfford(amt) || this.s.cash + this.coinFunds() >= amt); }
  exchangeValue() { const fk = 1 - this.tradeFee(); let v = 0; for (const c of COINS) { const w = this.s.wallet[c.id]; if (w && w.ex > 0) v += w.ex * this.price(c.id) * fk; } return v; }
  coinFunds() { const fk = 1 - this.tradeFee(); let v = 0; for (const c of COINS) { const w = this.s.wallet[c.id]; if (w) v += (Math.max(0, w.ex) + Math.max(0, w.cold) + this.limitCoins(c.id)) * this.price(c.id) * fk; } return v; } // mit den Coins in Limit-Orders (raiseCash löst sie bei Bedarf auf)
  // Fehlendes Geld aus Coins holen: erst von der Börse, dann Limit-Orders auflösen (Coins zurück auf die Börse), zuletzt aus der Cold-Wallet
  raiseCash(amt, why = '') {
    const s = this.s, fk = 1 - this.tradeFee(); let need = amt - s.cash + 0.01;
    const sell = (k) => { for (const c of COINS) { const w = s.wallet[c.id], p = this.price(c.id); if (need <= 0 || !p || !(w[k] > 0)) continue; const n = Math.min(w[k], need / (p * fk)); w[k] -= n; s.cash += n * p * fk; s.stats.soldAuto = (s.stats.soldAuto || 0) + n * p * fk; need -= n * p * fk; } }; // soldAuto: Zwangsverkauf (Rechnung, Strom), kein „Bitcoin verkauft“ für Ziel, Erfolg und Hinweise
    sell('ex'); if (need > 0 && this.limitRelease(why, need)) sell('ex'); sell('cold');
  }
  // part = true: eine Rate (action.part) statt des ganzen Rests
  goalAction(g, part = false) {
    const a = g?.action, s = this.s; if (!a || s.goals[g.id]) return false;
    const left = this.payLeft(g), amt = part && a.part ? Math.min(a.part, left) : left;
    if (!this.canPayGoal(g, amt)) return false;
    if (!this.canAfford(amt)) this.raiseCash(amt);
    if (!this.canAfford(amt)) return false;
    s.cash -= amt; if (a.part) s.flags[a.flag + 'Paid'] = this.payPaid(g) + amt;
    if (amt >= left) s.flags[a.flag] = true;
    this.checkGoals(); this.checkFeatures(); this.dayUpdate(true); return true;
  }
  canUnlock(facId) {
    const f = FACILITY[facId];
    const ci = CHAPTERS.findIndex((c) => c.unlock === facId);
    return ci >= 0 && this.s.chapter > ci && !this.s.unlocked.includes(facId);
  }
  unlockFacility(facId) {
    const f = FACILITY[facId];
    if (!this.canUnlock(facId) || !this.canAfford(f.cost)) return false;
    this.s.cash -= f.cost; this.s.unlocked.push(facId); (this.s.since ||= {})[facId] = this.s.day;
    if (facId === 'werkstatt' && this.s.flags.parcels && !this.s.flags.parcelsEnd) { this.s.flags.parcelsEnd = this.s.day || 1; this.pushMsg({ from: 'Papa', text: 'Hab mit meinem alten Großhändler telefoniert: Er liefert ab jetzt direkt in die Werkstatt. Was du im Shop kaufst, steht sofort da.' }); }
    this.dayUpdate(true); this.emit('unlocked', facId); return true;
  }
  upgradePower(facId) {
    const f = this.s.fac[facId], fd = FACILITY[facId];
    const next = fd.power[f.power + 1]; if (!next) return false;
    const wait = this.powerWaitUntil(facId); if (wait) { this.toast(f.diy ? `Opa baut gerade um – fertig am ${fmtDate(f.diy.until)}` : `Netzbetreiber: Ausbau erst ab ${fmtDate(wait)}`, 'info', 5000); return false; }
    const cost = this.powerCost(facId); if (!this.canAfford(cost)) return false;
    this.s.cash -= cost; f.power++; this.dayUpdate(true); return true;
  }
  // Preis des nächsten Stromausbaus: Ereignis-Modifikatoren (powerCost) und Opa ab Stufe 3 (−25 % in Keller/Werkstatt)
  powerCost(facId) {
    const f = this.s.fac[facId], next = FACILITY[facId].power[f.power + 1]; if (!next) return 0;
    let c = next.cost * this.fx('powerCost', facId);
    if ((facId === 'keller' || facId === 'werkstatt') && this.relLv('opa') >= 3) c *= 0.75;
    return Math.round(c);
  }
  // Ereignis-Sperre (Netzbetreiber, Gemeinde Sogn): Tag, bis zu dem nicht ausgebaut werden darf, sonst 0
  powerWaitUntil(facId) { let u = 0; for (const md of this.s.mods || []) if (md.key === 'powerWait' && md.mult === 0 && (!md.fac || md.fac === facId) && this.s.day < md.until) u = Math.max(u, md.until); return Math.max(u, this.diyWait(facId)); } // diyWait: Umbau mit Opa läuft

  // ---------- Wirtschaft: Schwierigkeit, Ausbauten, Einmotten, Dispo & Bank, Kontingente, Personal ----------
  diff(key) { const d = DIFFICULTY[this.s?.diff] || DIFFICULTY.normal; return d[key] ?? 1; } // Faktoren (Standard 1)
  diffAdd(key) { const d = DIFFICULTY[this.s?.diff] || DIFFICULTY.normal; return +d[key] || 0; } // Zuschläge (Standard 0), z. B. moveDays: Schwer zieht 30 Tage später um
  initEcon(diff = 'normal') {
    const s = this.s; s.diff = DIFFICULTY[diff] ? diff : 'normal'; s.cash = DIFFICULTY[s.diff].cash;
    s.staff = { list: [], pool: [], poolDay: 0, nextId: 1 }; s.stock = {};
    for (const f of Object.values(s.fac)) { f.up = {}; f.mothball = 0; }
  }
  migrateEcon(s) { // alte Spielstände: Normal, Personal-Listen (Techniker gehen in robiMigrate)
    s.diff ||= 'normal'; s.stock ||= {}; s.staff ||= {};
    const st = s.staff; st.list ||= []; st.pool ||= []; st.poolDay ||= 0; st.nextId ||= 1;
    for (const f of Object.values(s.fac)) { f.up ||= {}; f.mothball ||= 0; }
  }
  // Zusatzfaktoren für fx(): Schwierigkeit, Personal, Ausbauten, Einmotten
  fxExt(key, facId) {
    const s = this.s; if (!s) return 1;
    if (key === 'fail') return this.diff('wear');
    if (key === 'powerCost') return s.staff?.list && this.staffFx().elec ? 0.8 : 1;
    if (key === 'elec') return this.diff('elec') * (facId && s.fac?.[facId]?.up ? this.upFx(facId, 'elec') : 1) * this.peakFx('elec', facId); // Schwierigkeit, Ausbauten, Lastmanagement
    if (key === 'hash' && facId) return (s.fac?.[facId]?.up ? this.upFx(facId, 'hash') : 1) * this.peakFx('hash', facId);
    if (key === 'rent' && facId === 'kinder' && s.home?.rentEnd && this.homeRentOff()) return 0; // Wohnung gekündigt: ab dem nächsten Monat keine Miete mehr
    if (!facId || !s.fac?.[facId]?.up) return 1;
    let m = this.upFx(facId, key);
    if (key === 'rent' && (facId === 'kinder' || facId === 'keller') && s.flags?.freeFlat) return 0; // alte Spielstände: Wohnung und Keller bleiben mietfrei wie bisher
    if (key === 'rent' && facId !== 'kinder' && this.rentProbe !== facId && !this.facInUse(facId)) return 0; // ohne Mining-Geräte: der Mietvertrag ruht, bis das erste Gerät drinsteht (die Wohnung nicht – hier wohnst du)
    if (key === 'rent' && s.fac[facId].mothball && !(UPGRADES[facId] || []).some((u) => u.keepRent && this.upActive(facId, u))) m *= s.fac[facId].noRent ? 0 : 0.3;
    return m;
  }

  // Ausbauten je Standort (UPGRADES in world.js)
  upgrades(facId) { const l = UPGRADES[facId] || []; return this.s.flags?.shopLost && !this.s.flags.shopBack ? l.map((u) => (u.lost ? { ...u, ...u.lost } : u)) : l; } // lost: Variante, nachdem die Bank den Laden geschlossen hat
  upActive(facId, u) { const d = this.s.fac[facId]?.up?.[u.id]; return !!d && (!u.days || this.s.day - d < u.days); }
  upFx(facId, key, add = false) { let m = add ? 0 : 1; if (!this.s.fac[facId]?.up) return m; for (const u of UPGRADES[facId] || []) if (u.fx?.[key] != null && this.upActive(facId, u)) m = add ? m + u.fx[key] : m * u.fx[key]; return m; }
  upObsolete(facId, u) { const o = u.obsoleteBy && this.upgrades(facId).find((x) => x.id === u.obsoleteBy); return !!o && this.upActive(facId, o); }
  upMonthly() { let m = 0; for (const id of this.s.unlocked) for (const u of UPGRADES[id] || []) if (u.monthly && this.upActive(id, u)) m += u.monthly; return m; }
  buyUpgrade(facId, id) {
    const s = this.s, u = this.upgrades(facId).find((x) => x.id === id), f = s.fac[facId];
    if (!u || !f || !s.unlocked.includes(facId) || this.upActive(facId, u) || this.upObsolete(facId, u) || this.upLock(facId, u)) return false;
    const c = u.cost || 0; if (!this.canAfford(Math.max(c, u.monthly > 0 ? u.monthly : 0))) return false;
    s.cash -= c; (f.up ||= {})[id] = s.day || 1; if (u.rel) this.applyFx({ rel: u.rel });
    this.dayUpdate(true); this.emit('upgrade', facId, id); return true;
  }
  cancelUpgrade(facId, id) { const u = this.upgrades(facId).find((x) => x.id === id); if (!u?.cancel || !this.s.fac[facId]?.up?.[id]) return false; delete this.s.fac[facId].up[id]; this.dayUpdate(true); return true; }
  // Diebstahlschutz: die Wohnung (du schläfst daneben) und Profi-Standorte ab Rechenzentrum immer, sonst per Ausbau
  facSecure(facId) { if (facId === 'kinder' || (FACILITY[facId]?.tier ?? 0) >= 4) return true; return this.upgrades(facId).some((u) => u.secure && this.upActive(facId, u)); }
  facUps(facId) { return this.upgrades(facId).some((u) => u.ups && this.upActive(facId, u)); }

  // Einmotten: Geräte aus, Miete 30 %, kein Verschleiß; Wiederanfahren kostet 2 % des Hardwarewerts, frühestens nach 7 Tagen
  facInUse(facId) { return (this.s.fac[facId]?.objects || []).some((o) => { const k = PLACEABLE[o.type]?.kind; return k === 'rig' || k === 'device' || (k === 'holder' && o.items?.length > 0); }); } // Mining-Geräte vorhanden (sonst ruht die Miete)
  // Miete pro Tag, die das erste Gerät an einem noch leeren Standort startet (0: läuft schon oder mietfrei)
  rentStart(facId) {
    if (!FACILITY[facId]?.rent || !this.s.unlocked.includes(facId) || this.facInUse(facId)) return 0;
    this.rentProbe = facId; try { return (FACILITY[facId].rent / 30.4) * this.fx('rent', facId); } finally { this.rentProbe = null; }
  }
  canMothball(facId) { return facId !== 'kinder' && this.s.unlocked.includes(facId); }
  facHwValue(facId) { let v = 0; for (const o of this.s.fac[facId].objects) v += this.objectValue(o); return v; }
  restartCost(facId) { return Math.round(this.facHwValue(facId) * 0.02); }
  restartDay(facId) { const m = this.s.fac[facId]?.mothball; return m ? m + 7 : 0; }
  mothball(facId, on = true) {
    const s = this.s, f = s.fac[facId]; if (!f || !this.canMothball(facId)) return false;
    if (on) { if (f.mothball) return false; f.mothball = s.day || 1; const keep = (UPGRADES[facId] || []).some((u) => u.keepRent && this.upActive(facId, u)); this.toast(`${FACILITY[facId].name} eingemottet: Geräte aus, ${!FACILITY[facId].rent ? 'keine Miete' : keep ? 'Miete läuft weiter (Mietvertrag)' : 'Miete nur noch 30 %'}.`, 'info', 6000); }
    else {
      if (!f.mothball || s.day < this.restartDay(facId)) return false;
      const c = this.restartCost(facId); if (s.cash - c < -this.dispoLimit()) return false; // Wiederanfahren darf in den Dispo gehen
      s.cash -= c; f.mothball = 0; f.noRent = 0; this.toast(`${FACILITY[facId].name} läuft wieder.`, 'good');
    }
    this.dayUpdate(true); this.emit('objects', facId); return true;
  }

  // Dispo & Bank: Minus bis max(2.000 $, 10 % Hardwarewert) zu 12 % (Schwierigkeit), darüber Bankgespräch
  dispoLimit() { return Math.max(2000, Math.round(this.hardwareValue() * 0.1 / 100) * 100); }
  dispoRate() { return 0.12 * this.diff('dispo'); }
  hiRate(day = this.s.day) { return Math.max(0, 0.13 - this.loanRate(day)); } // Aufschlag der Umschuldung über den normalen Kreditzins
  extraDaily(day = this.s.day, withDispo = false) {
    const s = this.s; let d = this.upMonthly() / 30.4;
    if (s.loanHi > 0) d += Math.min(s.loanHi, s.loan || 0) * this.hiRate(day) / 365;
    if (withDispo && s.cash < 0) d += -s.cash * this.dispoRate() / 365;
    return d;
  }
  dispoDay(day) {
    const s = this.s; s.cash -= -s.cash * this.dispoRate() / 365;
    const lim = this.dispoLimit(), over = this.owed() - s.cash > lim; // offene Rechnungen zählen mit
    if (!s.flags.warnedNeg || day - s.flags.warnedNeg > 30) { s.flags.warnedNeg = day; this.toast(over ? `Dispo überzogen: ${fmtUSD(s.cash)} bei ${fmtUSD(lim)} Rahmen!` : `Konto im Minus: Dispo ${fmtUSD(-s.cash)} von ${fmtUSD(lim)} (${fmtNum(this.dispoRate() * 100, 0)} % Zinsen)`, 'bad', 8000); }
    if (over) s.flags.overSince ||= day; else delete s.flags.overSince;
    // Bankgespräch erst nach einer Woche über dem Rahmen: Miete und Strom kommen am Monatsersten auf einen Schlag, die Einnahmen täglich – keine Pleite am Ersten
    if (over && day - s.flags.overSince >= 7 && s.ev && !s.ev.open && day - (s.flags.bankTalk || -99) >= 14 && !this.bankQuiet(day)) {
      if (this.limitRelease('Bank') && (this.exCover(day), this.owed() - s.cash <= lim)) { delete s.flags.overSince; return; } // erst die Coins aus Limit-Orders (liegen auf der Börse) – reicht das, braucht es kein Gespräch
      s.flags.bankTalk = day; this.openEvent(EVENT.bank, 'bank:' + day);
    }
  }
  // Pfändungsschutz: Notverkauf und Insolvenz lassen die drei rentabelsten Geräte laufen – nach Tagesgewinn bei vollem Betrieb, reicht das nicht, nach Ertrag.
  // Stehen sie an mehreren Standorten, bleibt der billigste davon und dort die drei besten. Ein Gerät in einem Regal zählt einzeln. Der erste PC bleibt sowieso.
  // → { site, objs: Set (ganze Geräte), items: Map(Regal → Set der behaltenen Einträge), n }
  bankKeep() {
    const s = this.s, day = s.day, units = [];
    for (const id of this.liveSites()) {
      if (id === 'kinder' || !s.fac[id]) continue; const el = this.elecPrice(id, day);
      const rate = (o) => { const a = this.analyze(o, day, null, id); const rev = (a.units || []).reduce((x, u) => x + (u.rev || 0), 0); return { rev, net: rev - ((a.watt || 0) / 1000) * 24 * el }; };
      for (const o of s.fac[id].objects) {
        const k = PLACEABLE[o.type]?.kind; if (this.isFirstPc(o)) continue;
        if (k === 'rig' || k === 'device') units.push({ o, it: null, id, ...rate({ ...o, mode: 'on' }) });
        else if (k === 'holder') for (const it of o.items || []) units.push({ o, it, id, ...rate({ ...o, mode: 'on', items: [it] }) });
      }
    }
    const rank = (a, b) => (b.net > 0) - (a.net > 0) || (a.net > 0 ? b.net - a.net : b.rev - a.rev) || (b.o.bought || 0) - (a.o.bought || 0) || b.o.uid - a.o.uid; // erst die mit Gewinn (größter zuerst), dann nach Ertrag
    units.sort(rank);
    const top = units.slice(0, 3), out = { site: null, objs: new Set(), items: new Map(), n: 0 }; if (!top.length) return out;
    out.site = top.map((u) => u.id).sort((a, b) => FACILITY[a].rent - FACILITY[b].rent || FACILITY[a].tier - FACILITY[b].tier)[0];
    for (const u of units.filter((x) => x.id === out.site).slice(0, 3)) { if (u.it) { if (!out.items.has(u.o)) out.items.set(u.o, new Set()); out.items.get(u.o).add(u.it); } else out.objs.add(u.o); out.n++; }
    return out;
  }
  keepText(n, akk = false, sie = false) { return n === 1 ? (sie ? (akk ? 'Ihren besten Miner' : 'Ihr bester Miner') : akk ? 'deinen besten Miner' : 'dein bester Miner') : `${sie ? 'Ihre' : 'deine'} ${n === 2 ? 'zwei' : 'drei'} besten Miner`; } // akk: „lässt dir …“, sonst „… bleibt/bleiben“; sie: Bank (Herr Albers siezt)
  // Was die Bank verkauft: erst, was nichts (oder Verlust) bringt, dann die rentablen – je die ältesten zuerst; die Wohnung bleibt, Kühlung und Deko auch, der Pfändungsschutz (bankKeep) sowieso
  // → [{ o, it (Gerät in einem Regal mit geschützten Geräten, sonst null), v (Erlös) }]
  bankSaleList(keep = this.bankKeep()) {
    const all = [], gain = new Map();
    for (const id of this.s.unlocked) {
      if (id === 'kinder') continue; const sm = this.summary?.[id];
      for (const o of this.s.fac[id].objects) {
        const k = PLACEABLE[o.type].kind; if (k === 'decor' || k === 'cooling' || this.isFirstPc(o) || keep.objs.has(o)) continue;
        const a = sm && !sm.tripped ? sm.per.get(o.uid) : null, rev = a ? (a.units || []).reduce((x, u) => x + (u.rev || 0), 0) * sm.throttle : 0;
        gain.set(o, rev - (a ? ((a.watt || 0) / 1000) * 24 * (sm.elec || 0) : 0) > 0 ? 1 : 0);
        const kept = keep.items.get(o);
        if (kept) { for (const it of o.items) if (!kept.has(it)) all.push({ o, it, v: Math.round(this.itemPrice(PLACEABLE[it.id]) * (it.b ? 0.2 : 0.5)) }); } // das Regal bleibt, nur die übrigen Geräte gehen
        else all.push({ o, it: null, v: this.objectValue(o) });
      }
    }
    return all.sort((a, b) => gain.get(a.o) - gain.get(b.o) || (a.o.bought || 0) - (b.o.bought || 0) || a.o.uid - b.o.uid);
  }
  bankSaleNeed() { return this.owed() - this.s.cash - this.dispoLimit() * 0.8; } // so viel, bis das Konto wieder gut im Dispo-Rahmen liegt (20 % Luft)
  bankSalePreview() { const need = this.bankSaleNeed(); let v = 0; for (const e of this.bankSaleList()) { if (v >= need) break; v += e.v; } return v; }
  bankFireSale() {
    let n = 0, v = 0; const keep = this.bankKeep(), list = this.bankSaleList(keep);
    for (const e of list) { // nur bis in den Rahmen (der Rahmen sinkt mit dem Hardwarewert mit, deshalb jedes Mal neu); offene Rechnungen zahlt dayUpdate, sobald es reicht
      if (this.bankSaleNeed() <= 0) break;
      if (e.it) { const i = e.o.items.indexOf(e.it); if (i < 0) continue; this.holderRemove(e.o.uid, i); } else this.removeObject(e.o.uid);
      v += e.v; n++;
    }
    const all = n > 0 && n === list.length && keep.n > 0; // alles weg bis auf den Pfändungsschutz
    if (n) this.toast(`Notverkauf: ${n} ${n === 1 ? 'Gerät' : 'Geräte'} für ${fmtUSD(v)}${all ? ` – ${this.keepText(keep.n)} ${keep.n === 1 ? 'bleibt' : 'bleiben'}` : ''}`, 'info', 7000);
    if (all) this.bankKeepMsg(keep);
    return v;
  }
  // Insolvenz: die geschützten Geräte (nur ganze Geräte, keine Regal-Plätze) in den Standort mit der kleinsten Miete, wo alle Platz haben und die Sicherung hält – ohne Umzugskosten
  bankRelocate(keep) {
    const s = this.s, from = keep.site, objs = [...keep.objs]; if (!from || keep.items.size || !objs.length) return null;
    const sites = this.liveSites().filter((id) => id !== 'kinder' && id !== from && s.fac[id] && FACILITY[id].rent < FACILITY[from].rent).sort((a, b) => FACILITY[a].rent - FACILITY[b].rent || this.elecPrice(a) - this.elecPrice(b));
    const net = (id) => this.relocNet(id, objs), stay = net(from);
    for (const to of sites) {
      const F = s.fac[to], moth = F.mothball, back = []; let ok = true;
      for (const o of objs) {
        const def = PLACEABLE[o.type], sp = this.placeableAllowed(def, to) && this.slotOk(to, def) ? this.freeSpot(to, def) : null; if (!sp) { ok = false; break; }
        back.push([o, o.x, o.z, o.rot]); s.fac[from].objects = s.fac[from].objects.filter((x) => x !== o); o.x = sp.x; o.z = sp.z; o.rot = sp.rot || 0; F.objects.push(o);
      }
      if (ok) { const n = net(to); ok = n != null && (stay == null || n >= stay - 0.01); } // muss bei voller Last ohne Sicherung-raus laufen und darf (mit Miete) nicht schlechter sein als da, wo sie stehen
      if (ok) F.mothball = 0;
      if (ok) {
        for (const o of objs) delete o.ck;
        F.noRent = 0; this.emit('objects', from); this.emit('objects', to);
        this.pushMsg({ from: 'Papa', text: `Hab ${objs.length === 1 ? 'deine beste Kiste' : `deine ${objs.length === 2 ? 'zwei' : 'drei'} besten Kisten`} mit dem Lieferwagen ${FAC_TO[to] || `nach ${FACILITY[to].short}`} gefahren. Da ist die Miete am kleinsten.` });
        return to;
      }
      F.mothball = moth; for (const [o, x, z, r] of back.reverse()) { F.objects = F.objects.filter((y) => y !== o); o.x = x; o.z = z; o.rot = r; s.fac[from].objects.push(o); } // passt nicht: alles zurück
    }
    return null;
  }
  // Tagesbilanz der Geräte objs an Standort id nach Miete (Automatik wie im Spiel); null, wenn die Sicherung fliegt, sobald alle laufen
  relocNet(id, objs, full = true) {
    const F = this.s.fac[id], m0 = F.mothball, modes = objs.map((o) => o.mode), setModes = (m) => objs.forEach((o, i) => { const v = m ? m : modes[i]; if (v === undefined) delete o.mode; else o.mode = v; });
    F.mothball = 0;
    try {
      setModes('on'); if (full && this.facSummary(id).tripped) return null;
      setModes('auto'); const sm = this.facSummary(id);
      return sm.rev * sm.throttle - Math.max(0, (sm.watt / 1000) * 24 - this.solarKwh(id)) * sm.elec - this.siteRent(id) / 30.4;
    } finally { setModes(null); F.mothball = m0; }
  }
  // Nach der Insolvenz ruht der Standort der besten Miner (rechneten sich nicht): einmal Bescheid sagen, sobald sie wieder Gewinn machen würden (wöchentlich geprüft)
  idleSiteDay(day) {
    const s = this.s, id = s.flags.idleSite; if (!id) return; const F = s.fac[id]; if (!F?.mothball) { delete s.flags.idleSite; return; } if (day % 7) return;
    const objs = F.objects.filter((o) => ['rig', 'device', 'holder'].includes(PLACEABLE[o.type]?.kind)); if (!objs.length) { delete s.flags.idleSite; return; }
    if (this.relocNet(id, objs, false) > 0) { delete s.flags.idleSite; this.pushMsg({ from: 'Deniz', text: `Der Kurs zieht an – die Miner ${FAC_IN[id] || 'am Standort'} würden sich wieder rechnen. Fahr ${FAC_PRON[id] || 'ihn'} wieder an!` }); }
  }
  // Einmal je Krise: Herr Albers sagt ehrlich, was bleibt
  bankKeepMsg(keep, idle = false) {
    const s = this.s; if (!keep?.n || (s.flags.keepMsg && s.day - s.flags.keepMsg < 60)) return; s.flags.keepMsg = s.day || 1;
    const site = FACILITY[keep.site].short, one = keep.n === 1;
    const the = FAC_THE[keep.site] || site, keepS = `${this.keepText(keep.n, true, true)} (${site}) dürfen Sie behalten.`; // Herr Albers siezt (wie im Bankgespräch)
    this.pushMsg({ from: 'Lindentaler Bank', text: idle ? `${keepS} Gerade ${one ? 'kostet er' : 'kosten sie'} mehr, als ${one ? 'er bringt' : 'sie bringen'}. ${the[0].toUpperCase() + the.slice(1)} bleibt eingemottet, die Miete ruht. Fahren Sie ${FAC_PRON[keep.site] || 'ihn'} wieder an, wenn der Kurs steigt. – Albers` : `${keepS} Damit können Sie weitermachen. – Albers` });
  }
  bankSaving() { // Sparprogramm: alles einmotten (außer der Wohnung), Personal entlassen
    const s = this.s; let n = 0;
    for (const id of s.unlocked) if (this.canMothball(id) && !s.fac[id].mothball && (s.fac[id].objects.length || FACILITY[id].rent)) { s.fac[id].mothball = s.day || 1; n++; }
    const k = s.staff?.list?.length || 0; if (k) { s.staff.list = []; this.syncStaff(); }
    for (const id of s.unlocked) for (const u of UPGRADES[id] || []) if (u.cancel && u.monthly > 0 && s.fac[id].up?.[u.id]) delete s.fac[id].up[u.id];
    let m = 0; for (const md of s.mods) if (md.key === 'monthly' && md.mult > 0 && md.until > s.day) { md.until = s.day; m++; } // laufende Verträge aus Ereignissen ruhen
    if (n || k || m) this.toast(`Sparprogramm: ${[n && `${n} ${n === 1 ? 'Standort' : 'Standorte'} eingemottet`, k && `${k} ${k === 1 ? 'Person' : 'Leute'} entlassen`, m && 'Zusagen gestrichen'].filter(Boolean).join(', ')}`, 'info', 7000);
    this.dayUpdate(true); this.emit('objects', s.current); return n + k + m;
  }
  savingPossible() { const s = this.s; return (s.staff?.list?.length || 0) + s.unlocked.filter((id) => this.canMothball(id) && !s.fac[id].mothball && (s.fac[id].objects.length || FACILITY[id].rent)).length + s.mods.filter((md) => md.key === 'monthly' && md.mult > 0 && md.until > s.day).length > 0; }
  // Insolvenz: nur wenn nichts mehr hilft – Schulden weg, Kasse 0, Mietverträge eingemotteter Standorte ruhen bis zum Wiederanfahren
  insolvencyOk() { const s = this.s; return s.cash - this.owed() < -this.dispoLimit() && this.bankSalePreview() <= 0 && this.coldValue() < 1 && !this.reschedOk() && !!s.flags.opaBank && !this.savingPossible(); }
  bankInsolvency() {
    const s = this.s; this.limitRelease('Insolvenz'); // Coins aus Limit-Orders liegen auf der Börse – sie gehen mit in die Insolvenz
    const debt = Math.max(0, -s.cash) + (s.loan || 0) + this.owed() + Math.max(0, this.billAccrued()), keep = this.bankKeep();
    s.cash = 0; s.loan = 0; s.loanHi = 0; s.flags.insolvent = (s.flags.insolvent || 0) + 1; s.flags.insolventDay = s.day || 1;
    if (s.bills?.open) { for (const id of s.bills.open.sites || []) if (s.fac[id]) delete s.fac[id].cut; s.bills.open = null; for (const b of s.bills.hist) if (b.st === 'open') b.st = 'insolv'; } // offene Rechnungen gehen in die Insolvenz
    if (s.bills?.acc && this.billAccrued() > 0) s.bills.acc = null; // … und was in diesem Monat bis heute aufgelaufen ist, auch (sonst kommt es am Ersten trotzdem)
    for (const id of s.unlocked) if (s.fac[id].mothball) s.fac[id].noRent = 1;
    const moved = keep.n ? this.bankRelocate(keep) : null; if (moved) keep.site = moved; // billiger unterkommen: Papa fährt sie in den günstigsten Standort, an dem sie laufen
    const F = keep.n && s.fac[keep.site], idle = !!F && (this.relocNet(keep.site, [...keep.objs, ...keep.items.keys()]) ?? 1) <= 0 && (!!F.mothball || this.canMothball(keep.site)); // rechnen sie sich gerade nicht (Strom und Miete höher als der Ertrag): Standort ruht ohne Miete, bis du ihn wieder anfährst
    if (idle) { F.mothball ||= s.day || 1; F.noRent = 1; s.flags.idleSite = keep.site; this.emit('objects', keep.site); }
    else if (F?.mothball) { F.mothball = 0; F.noRent = 0; this.emit('objects', keep.site); } // Pfändungsschutz: der Standort mit den besten Minern läuft weiter
    for (const c of COINS) s.wallet[c.id].ex = 0;
    const K = keep.n && this.keepText(keep.n).replace(/^d/, 'D');
    this.toast(`Insolvenz: ${fmtUSD(debt)} Schulden weg. ${!keep.n ? 'Neuanfang bei null.' : `${K} ${keep.n === 1 ? (idle ? 'bleibt' : 'läuft weiter') : idle ? 'bleiben' : 'laufen weiter'}.`}`, 'bad', 9000); // kurz: das Warum steht in der Bank-Nachricht (bankKeepMsg)
    if (keep.n) { delete s.flags.keepMsg; this.bankKeepMsg(keep, idle); }
    this.dayUpdate(true); return debt;
  }
  coldValue() { let v = 0; for (const c of COINS) v += (this.s.wallet[c.id]?.cold || 0) * this.price(c.id); return v; }
  bankColdSale() { // Cold-Wallet anzapfen: so viel verkaufen, bis das Konto wieder 1.000 $ im Plus ist (wertvollste Coins zuerst)
    const s = this.s; let need = Math.max(0, this.owed() - s.cash) + 1000, got = 0;
    for (const c of [...COINS].sort((a, b) => (s.wallet[b.id].cold * this.price(b.id)) - (s.wallet[a.id].cold * this.price(a.id)))) {
      const w = s.wallet[c.id], p = this.price(c.id) * (1 - this.tradeFee()); if (need <= 0 || !p || !(w.cold > 0)) continue;
      const n = Math.min(w.cold, need / p); w.cold -= n; s.cash += n * p; s.stats.soldAuto = (s.stats.soldAuto || 0) + n * p; got += n * p; need -= n * p; // Bank verkauft: Zwangsverkauf
    }
    if (got > 0) this.toast(`Cold-Wallet angezapft: ${fmtUSD(got)} verkauft.`, 'info', 7000);
    this.dayUpdate(true); return got;
  }
  bankAuto() { // ohne Antwort: Geräte, dann Cold-Wallet, dann Sparprogramm – hilft das alles nicht mehr: Opa, zuletzt Insolvenz (keine Endlos-Schulden); der Pfändungsschutz (bankKeep) bleibt
    if (this.limitRelease('Bank')) { this.exCover(); if (this.bankSaleNeed() <= 0) return 'Limit-Orders aufgelöst'; } // Coins aus Limit-Orders zurück auf die Börse, dann wie immer: die Börse gleicht das Minus aus
    if (this.bankFireSale()) return 'Notverkauf alter Geräte'; if (this.bankColdSale()) return 'Cold-Wallet angezapft';
    if (this.savingPossible()) { this.bankSaving(); return 'Sparprogramm (eingemottet, Personal entlassen)'; }
    const s = this.s; if (s.cash - this.owed() >= -this.dispoLimit()) return 'Aufschub';
    if (!s.flags.opaBank) { this.applyFx({ cash: 5000, flag: 'opaBank', rel: { opa: 1 } }); this.toast('Opa Heinz springt ein: 5.000 $ fürs Konto.', 'info', 8000); return 'Opa springt ein'; }
    if (this.bankSalePreview() <= 0 && this.coldValue() < 1) { this.bankInsolvency(); this.applyFx({ rel: { papa: -1 } }); return 'Insolvenz'; }
    return 'Aufschub';
  }
  bankQuiet(day = this.s.day) { const r = this.s.flags?.resched; return !!r && day - r < 60; } // nach einer Umschuldung lässt die Bank dich 60 Tage in Ruhe
  reschedOk() { const s = this.s, amt = Math.max(0, this.owed() - s.cash) + 1000; return (s.loan || 0) + amt <= Math.max(20000, this.hardwareValue() * 0.8 + this.walletValue() * 0.5); }
  bankReschedule() { const s = this.s, amt = Math.ceil((Math.max(0, this.owed() - s.cash) + 1000) / 100) * 100; s.loan = (s.loan || 0) + amt; s.loanHi = (s.loanHi || 0) + amt; s.cash += amt; s.flags.resched = s.day || 1; return amt; }

  // Kontingente (stock in hardware.js): n Stück pro Kalendermonat bis zum Datum
  firmValue() { return this.s.cash + this.hardwareValue() - (this.s.loan || 0); } // Firmenwert: Kasse + Hardware − Kredit (ohne Coins)
  loanRisk() { // Risikoaufschlag: bis +6 % je nach Verschuldung gegenüber den Sicherheiten (einmal pro Tag berechnet)
    const s = this.s, L = s?.loan || 0; if (!(L > 0)) return 0;
    const c = (this.cache ||= {}).risk; if (c && c.d === s.day && c.L === L) return c.v;
    const v = Math.min(0.06, 0.06 * L / Math.max(1, this.hardwareValue() + this.walletValue()));
    this.cache.risk = { d: s.day, L, v }; return v;
  }
  loanPayment() { const L = this.s.loan || 0; return L > 0 ? Math.min(L, Math.max(100, Math.ceil(L / 60))) : 0; } // Tilgung: 5 Jahre Laufzeit
  monthKey(day) { return new Date(day * 86400000).toISOString().slice(0, 7); }
  stockLeft(def, day = this.s.day) {
    const st = def?.stock; if (!st || day >= toDay(st.until)) return Infinity;
    const u = this.s.stock?.[def.id]; return Math.max(0, st.n - (u && u.m === this.monthKey(day) ? u.n : 0));
  }
  stockUse(def, n) { if (!(n > 0) || this.stockLeft(def) === Infinity) return; const m = this.monthKey(this.s.day), st = (this.s.stock ||= {}); if (st[def.id]?.m !== m) st[def.id] = { m, n: 0 }; st[def.id].n += n; }
  stockNext(day = this.s.day) { const d = new Date(day * 86400000); return Math.round(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 86400000); }
  stockText() { return `ausverkauft bis ${fmtDate(this.stockNext())}`; }
  cloneStockOk(src, use = false) {
    const need = {}; if (PLACEABLE[src.type]?.stock) need[src.type] = 1;
    for (const it of src.items || []) if (PLACEABLE[it.id]?.stock) need[it.id] = (need[it.id] || 0) + 1;
    for (const [id, n] of Object.entries(need)) { if (use) this.stockUse(PLACEABLE[id], n); else if (this.stockLeft(PLACEABLE[id]) < n) return false; }
    return true;
  }

  // Personal (s.staff.list): Elektrik und Handel. Reparieren gibt es nur selbst, mit Robi oder als „Reparieren lassen“ – keine Techniker mehr
  staffAllowed() { return !!this.s.flags.gmbh || FACILITY[this.s.unlocked[this.s.unlocked.length - 1]].tier >= 3; }
  staffOf(role) { return (this.s.staff?.list || []).filter((p) => p.role === role); }
  roleName(p) { return ROLES[p.role]?.[p.g === 'f' ? 'f' : 'm'] || p.role; }
  staffSalary(p, day = this.s.day) { return Math.round(this.techSalary(day) * (ROLES[p.role]?.sal || 1)); }
  staffMonthly(day = this.s.day) { const l = this.s.staff?.list; if (!l) return 0; let m = 0; for (const p of l) m += this.techSalary(day) * (ROLES[p.role]?.sal || 1); return m; }
  staffFx() {
    return this.cache.sfx ??= (() => {
      return { elec: this.staffOf('elec').length > 0, trader: this.staffOf('trader').length > 0 };
    })();
  }
  syncStaff() { if (this.cache) delete this.cache.sfx; }
  makeStaff(role, st, day, fac = null) {
    const used = new Set([...st.list, ...(st.pool || [])].map((p) => p.name)); let name = '', g = 'm';
    for (let k = 0; k < 60; k++) { const [fn, gg] = FIRST[Math.floor(Math.random() * FIRST.length)]; name = `${fn} ${LAST[Math.floor(Math.random() * LAST.length)]}`; g = gg; if (!used.has(name)) break; }
    const tk = Object.keys(TRAITS);
    return { id: st.nextId++, name, g, role, trait: tk[Math.floor(Math.random() * tk.length)], fac, since: day };
  }
  // Bewerbungen: je fehlender Rolle (Elektrik, Handel) zwei; neue Runde alle 30 Tage, nach einer Einstellung fällt die Rolle weg
  staffPool() { const st = this.s.staff; if (this.s.day - st.poolDay >= 30 || st.pool.some((p) => !ROLES[p.role] || this.staffOf(p.role).length)) this.refreshPool(this.s.day - st.poolDay >= 30); return st.pool; }
  refreshPool(all = true) {
    const s = this.s, st = s.staff; if (all) st.pool = []; st.poolDay = s.day;
    st.pool = st.pool.filter((p) => ROLES[p.role] && !this.staffOf(p.role).length);
    for (const r of STAFF_ROLES) { if (this.staffOf(r).length) continue; while (st.pool.filter((p) => p.role === r).length < 2) st.pool.push(this.makeStaff(r, st, s.day, s.unlocked[s.unlocked.length - 1])); }
  }
  hire(pid) {
    const s = this.s, st = s.staff, i = st.pool.findIndex((p) => p.id === pid); if (i < 0 || !this.staffAllowed()) return false;
    const p = st.pool[i]; if (!this.canAfford(this.staffSalary(p))) return false;
    st.pool.splice(i, 1); p.since = s.day; p.fac = s.unlocked[s.unlocked.length - 1]; st.list.push(p); this.syncStaff(); this.refreshPool(false);
    this.dayUpdate(true); this.emit('staff', p); return true;
  }
  fire(pid) { const st = this.s.staff, i = st.list.findIndex((p) => p.id === pid); if (i < 0) return false; st.list.splice(i, 1); this.syncStaff(); this.dayUpdate(true); this.emit('staff'); return true; }
  // Händler: verkauft nur über dem 7-Tage-Schnitt, sonst bleiben die Coins auf der Börse liegen
  traderSell(c, want, p, day) {
    const s = this.s, lim = this.limitMode(); if (!(want > 0) || s.payoutCold || (!lim && (!s.staff?.list || !this.staffFx().trader))) return want; // Limit-Orders (Fähigkeit) wie der Händler
    let avg = 0; for (let k = 1; k <= 7; k++) avg += this.price(c, day - k); avg /= 7;
    const hold = (s.trHold ||= {});
    if (p < avg) { hold[c] = (hold[c] || 0) + want; return 0; }
    const w = s.wallet[c], extra = Math.min(hold[c] || 0, w.ex); hold[c] = 0;
    if (extra > 0) { w.ex -= extra; const usd = extra * p * (1 - this.tradeFee(lim)); s.cash += usd; s.stats.sold += usd; }
    return want;
  }
  // Täglich: auslaufende Verträge, Elektrikerin warnt vor der Sicherung
  econDay(day) {
    const s = this.s;
    if (new Date(day * 86400000).getUTCDate() === 1 && s.loan > 0) { const r = this.loanPayment(); s.loan -= r; s.cash -= r; if (s.loanHi) s.loanHi = Math.min(s.loanHi, s.loan); }
    if (day === FREE_POWER_END && !s.flags.papa1 && s.flags.miningStarted) this.applyFx({ msg: { from: 'Herr Krause', text: 'Hab die Nebenkostenabrechnung gesehen. Die Pauschale war für einen Kühlschrank, nicht für ein Rechenzentrum. Ab März zahlen Sie Strom nach Zähler.' } });
    for (const id of s.unlocked) for (const u of UPGRADES[id] || []) { const d = s.fac[id].up?.[u.id]; if (d && u.days && day - d === u.days) this.toast(`${u.name} (${FACILITY[id].short}) ist ausgelaufen.`, 'info', 7000); }
    if (s.staff?.list && this.staffFx().elec) {
      for (const id of s.unlocked) {
        const f = s.fac[id]; if (f.tripped || f.mothball || day - (f.tripWarn || -99) < 10) continue;
        if (this.facSummary(id, day + 3).tripped) { f.tripWarn = day; const p = this.staffOf('elec')[0]; this.toast(`${p.name}: ${FACILITY[id].short} – in drei Tagen fliegt die Sicherung`, 'bad', 8000); }
      }
    }
  }

  // ---------- Monatsabrechnung: Miete und Strom je Standort, Gehälter, Ausbauten, Verträge – abgebucht am Monatsersten (Texte: data/bills.js) ----------
  // s.bills = { acc: { m: 'JJJJ-MM', fac: { id: { rent, elec, kwh, pausch } }, other: { staff, ups, deals, income } }, open: offene Rechnung | null, hist: [Abrechnungen] }
  // open = { amt, fee, since, stage (0 Erinnerung … 3 gesperrt), due (Frist), sites, months, who, ask }
  billAcc(day = this.s.day) {
    const b = (this.s.bills ||= { acc: null, open: null, hist: [] }), m = this.monthKey(day);
    if (!b.acc) b.acc = { m, fac: {}, other: {} }; else if (b.acc.m !== m) b.acc.m = m; // Sprung über einen Monat (Tests, Laden): Aufgelaufenes kommt mit der nächsten Abrechnung
    return b.acc;
  }
  billAccrued() { const A = this.s.bills?.acc; if (!A) return 0; let v = 0; for (const x of Object.values(A.fac)) v += x.rent + x.elec; for (const x of Object.values(A.other)) v += x; return v; }
  nextBillDay(day = this.s.day) { return this.stockNext(day); } // der nächste Monatserste
  // Laufende Monatskosten bei heutiger Last (Firma, Handy): je Standort Miete und Strom, dazu Gehälter, Ausbauten, laufende Verträge
  monthlyCosts() {
    const s = this.s, rows = []; let total = 0;
    for (const id of s.unlocked) {
      const sm = this.summary?.[id], rent = FACILITY[id].rent * this.fx('rent', id), kwh = sm && !sm.tripped ? Math.max(0, (sm.watt / 1000) * 24 - this.solarKwh(id)) * 30.4 : 0, elec = kwh * (sm?.elec || 0);
      rows.push({ fac: id, rent, elec, kwh, pausch: kwh > 0 && !(sm.elec > 0), cut: !!s.fac[id]?.cut }); total += rent + elec;
    }
    const other = { staff: this.staffMonthly(), ups: this.upMonthly(), deals: 0, income: 0 };
    for (const md of s.mods || []) if (md.key === 'monthly' && s.day < md.until) other[md.mult < 0 ? 'income' : 'deals'] += md.mult;
    for (const v of Object.values(other)) total += v;
    return { rows, other, total };
  }
  // Was am nächsten Ersten etwa abgebucht wird: bisher aufgelaufen + der Rest des Monats bei heutiger Last
  billEstimate() { const s = this.s, n = Math.max(0, this.nextBillDay() - s.day); return this.billAccrued() + (this.monthlyCosts().total / monthDays(s.day)) * n; }
  owed() { const o = this.s.bills?.open; return o ? o.amt + o.fee : 0; } // offene Rechnungen samt Gebühren
  dispoOk() { return this.has('loan') && this.s.chapter >= 2; } // Lastschrift über den Dispo erst mit der Firma (Kapitel 3, Bankkredit) – vorher wird gemahnt
  billPayable(x) { const s = this.s; return x <= 0 || s.cash >= x - 1e-9 || (this.dispoOk() && s.cash - x >= -this.dispoLimit()); }
  // Monatserster: Aufgelaufenes des Vormonats (D) als Abrechnung buchen und abbuchen – reicht es nicht, bleibt sie offen (Mahnung)
  issueBill(D = this.s.day - 1) {
    const s = this.s, b = s.bills, A = b?.acc; if (!A) return null; b.acc = null;
    if (s.envelope > 0) this.takeEnvelope(true); // Umschlag nie geöffnet: Papas Geld zahlt die erste Abrechnung, statt dass gemahnt wird
    const items = [];
    for (const f of FACILITIES) { const x = A.fac[f.id]; if (!x) continue; const rent = round2(x.rent), elec = round2(x.elec); if (rent < 0.01 && elec < 0.01 && !x.pausch) continue; items.push({ fac: f.id, rent, elec, kwh: Math.round(x.kwh), pausch: x.pausch ? 1 : 0 }); }
    const other = {}; for (const [k, v] of Object.entries(A.other)) if (Math.abs(v) >= 0.01) other[k] = round2(v);
    if (!items.length && !Object.keys(other).length) return null;
    const total = round2(items.reduce((a, it) => a + it.rent + it.elec, 0) + Object.values(other).reduce((a, v) => a + v, 0));
    const bill = { m: A.m || this.monthKey(D), day: s.day, items, other, total, st: 'ok' };
    b.hist.unshift(bill); if (b.hist.length > 24) b.hist.length = 24;
    if (total <= 0) { s.cash -= total; bill.st = 'gut'; } else this.chargeBill(bill); // Gutschrift (z. B. Lachszucht, KI-Mieter)
    s.stats.bills = (s.stats.bills || 0) + 1;
    if (s.stats.bills === 1 && bill.st !== 'open') this.pushMsg({ from: 'Lindentaler Bank', text: `Monatsabrechnung ${monthName(bill.m)}: ${fmtUSD(total)} abgebucht. Ab jetzt jeden Monatsersten. Details unter „Konto“.`, quiet: true }); // Reiter „Konto“ heißt am PC und im Handy gleich; quiet: die Abrechnungs-Meldung (UI.onBill) sagt dasselbe, kein zweiter Toast
    this.grant('bills'); this.emit('bill', bill); return bill;
  }
  chargeBill(bill) {
    const s = this.s, amt = bill.total;
    if (!s.bills.open && this.billPayable(amt)) { s.cash -= amt; bill.st = s.cash < 0 ? 'dispo' : 'ok'; return true; }
    const o = (s.bills.open ||= { amt: 0, fee: 0, since: s.day, stage: 0, due: s.day + BILL_GRACE, sites: [], months: [], who: [] });
    o.amt = round2(o.amt + amt); if (!o.months.includes(bill.m)) o.months.push(bill.m);
    const cutNew = [];
    for (const it of bill.items) {
      if (!(it.rent > 0 || it.elec > 0)) continue; if (!o.sites.includes(it.fac)) o.sites.push(it.fac);
      if (o.stage >= 3 && s.fac[it.fac] && !s.fac[it.fac].cut) { s.fac[it.fac].cut = s.day || 1; cutNew.push(it.fac); } // schon gesperrt: neue Standorte mit offenen Posten auch (wie im Mahntext)
      for (const n of [it.rent > 0 && LANDLORD[it.fac], it.elec > 0 && SUPPLIER(it.fac)]) if (n && !o.who.includes(n)) o.who.push(n);
    }
    bill.st = 'open'; o.ask = 1; s.stats.billsOpen = (s.stats.billsOpen || 0) + 1;
    if (o.stage >= 3) o.due = s.day + 30; // gesperrt: diese Erinnerung ersetzt die Monats-Erinnerung aus billsDay (eine pro Monat reicht)
    if (cutNew.length) { this.toast(`Strom abgestellt: ${cutNew.map((id) => FACILITY[id].short).join(', ')}`, 'bad', 9000); this.dayUpdate(true); for (const id of cutNew) this.emit('objects', id); }
    this.toast('Miete und Strom sind offen', 'bad', 7000);
    return false;
  }
  // Täglich: offene Rechnung bezahlen, sobald das Konto reicht – sonst nach jeder Frist die nächste Mahnstufe (Gebühr), zuletzt Strom aus
  billsDay(day = this.s.day) {
    const s = this.s, o = s.bills?.open; if (!o) return;
    if (this.billAutoPay()) return;
    if (o.stage >= 3 && !o.later && s.ev?.open?.id !== 'mahnung' && this.billCoinOk() && this.payBills(true)) return; // Strom aus, aber die Coins reichen inzwischen: gleich zahlen statt bis zur nächsten Mahnung zu warten (wie die Mahnung ohne Antwort)
    if (day >= o.due) {
      if (o.stage < 3) {
        o.stage++; o.fee = round2(o.fee + Math.max(o.stage === 3 ? 30 : 5, Math.round(o.amt * 0.02))); o.due = day + (o.stage >= 3 ? 30 : BILL_GRACE); o.ask = 1;
        if (o.stage === 3) { for (const id of o.sites) if (s.fac[id]) s.fac[id].cut = day; s.stats.cuts = (s.stats.cuts || 0) + 1; this.toast(`Strom abgestellt: ${o.sites.map((id) => FACILITY[id].short).join(', ')}`, 'bad', 9000); this.dayUpdate(true); for (const id of o.sites) this.emit('objects', id); }
        else this.toast(`${o.stage === 1 ? 'Bitte bis' : 'Letzte Chance: bis'} ${fmtDate(o.due)} zahlen`, 'bad', 8000);
      } else { o.due = day + 30; o.ask = 1; } // gesperrt: einmal im Monat erinnern
    }
    if (o.ask && s.ev) { // Mahnung zeigen: läuft schon eine, gilt sie weiter (Text zeigt die neue Stufe), sonst sobald keine andere Entscheidung offen ist
      if (s.ev.open?.id === 'mahnung') { s.ev.open.until = day + (EVENT.mahnung.expire || 7); o.ask = 0; this.emit('event', EVENT.mahnung); }
      else if (!s.ev.open) { o.ask = 0; delete o.later; this.openEvent(EVENT.mahnung, 'mahnung:' + day); }
    }
  }
  billAutoPay() { const o = this.s.bills?.open; if (!o || !this.billPayable(o.amt + o.fee)) return false; this.payOpen(); return true; }
  billCoinOk() { return !!this.s.bills?.open && Math.max(0, this.s.cash) + this.coinFunds() >= this.owed() - 1e-6; }
  // Offenes bezahlen (coins: was fehlt, aus Coins verkaufen – erst Börse, dann Cold-Wallet; mit einem Dollar Luft, damit nicht 0,01 $ übrig bleiben)
  payBills(coins = false) { if (!this.s.bills?.open) return false; const amt = this.owed(); if (coins && !this.billPayable(amt)) this.raiseCash(Math.ceil(amt) + 1, 'Rechnung'); if (!this.billPayable(amt)) return false; this.payOpen(); return true; }
  payOpen() {
    const s = this.s, o = s.bills.open, amt = o.amt + o.fee; s.cash -= amt; s.bills.open = null; s.bills.lastWho = o.who?.[0] || '';
    for (const b of s.bills.hist) if (b.st === 'open') { b.st = 'paid'; b.paidDay = s.day || 1; }
    if (s.ev?.open?.id === 'mahnung') s.ev.open = null; // Mahnung erledigt
    const cut = (o.sites || []).filter((id) => s.fac[id]?.cut); for (const id of cut) delete s.fac[id].cut;
    s.stats.billFees = (s.stats.billFees || 0) + o.fee;
    this.toast(`Rechnung bezahlt: ${fmtUSD(amt)}${cut.length ? ' – Strom ist wieder da' : ''}`, 'good', 5000);
    this.dayUpdate(true); for (const id of cut) this.emit('objects', id); this.emit('bill', null); return amt;
  }
  bankTalk() { const s = this.s; s.flags.bankTalk = s.day; this.openEvent(EVENT.bank, 'bank:' + s.day); } // Mahnung → Bankgespräch (Herr Albers)
  // Hindernis vor allen Zielen (Ziel-Zeile, höchstens 6 Wörter): { text, kind: 'cut' | 'bill' | 'envelope' } oder null. Billig, wird oft gefragt
  blocker() {
    const s = this.s, o = s.bills?.open;
    if (o) {
      const sos = this.papaRescue(); // nichts reicht mehr: Papa ist der Ausweg
      for (const id of o.sites || []) if (s.fac[id]?.cut && s.unlocked.includes(id)) return { text: sos ? 'Strom gesperrt · Papa fragen' : 'Strom gesperrt · Rechnung zahlen', kind: 'cut' };
      if (sos) return { text: 'Papa um Hilfe bitten', kind: 'bill' };
      if (!this.billPayable(o.amt + o.fee)) { // reicht das Konto, zahlt billsDay von selbst
        let rent = false, elec = false; for (const b of s.bills.hist || []) if (b.st === 'open') for (const it of b.items || []) { if (it.rent > 0) rent = true; if (it.elec > 0) elec = true; }
        return { text: rent && elec ? 'Miete und Strom bezahlen' : rent ? 'Miete bezahlen' : elec ? 'Stromrechnung bezahlen' : 'Rechnung bezahlen', kind: 'bill' };
      }
    }
    for (const id of s.unlocked) if (s.fac[id]?.tripped && !s.fac[id].mothball) return { text: s.unlocked.length > 1 ? `Sicherung raus (${FACILITY[id].short}) · Gerät ausschalten` : 'Sicherung raus · ein Gerät ausschalten', kind: 'trip' }; // fliegt bei zu viel Last (facSummary) und geht von selbst wieder rein, sobald die Last passt
    if (s.envelope > 0 && s.flags.miningStarted && this.has('build')) return { text: 'Papas Umschlag einstecken', kind: 'envelope' }; // ohne Geld kein Shop: erst das Startgeld vom Tisch nehmen
    if (s.chapter <= 1 && this.skOn?.()) for (const id of s.unlocked) { // bestückter PC ohne System schürft nicht: erst installieren (später erledigen Robi bzw. die Automatik das)
      if (this.osAutoOk?.(id) || (this.knows?.('linux') && this.robiIn?.(id)?.length)) continue;
      for (const o of s.fac[id]?.objects || []) if (this.osNeed(o) && o.parts.mobo && o.parts.cpu && o.parts.psu) return { text: 'System installieren', kind: 'noos' };
    }
    return null;
  }

  // ---------- Papas Umzugsdarlehen (s.papaLoan = { total, left, paid, since, last, n, help, done }): ohne Frist und Zinsen ----------
  papaLeft() { return Math.max(0, this.s.papaLoan?.left || 0); }
  repayPapa(usd) {
    const s = this.s, L = s.papaLoan; if (!L || !(L.left > 0)) return 0;
    const amt = round2(Math.min(+usd || 0, L.left, Math.max(0, s.cash))); if (!(amt >= 0.01)) return 0;
    s.cash -= amt; L.left = round2(L.left - amt); L.paid = round2((L.paid || 0) + amt); L.last = s.day || 1; L.n = (L.n || 0) + 1;
    if (L.left < 0.01) { L.left = 0; L.done = s.day || 1; this.applyFx({ rel: { papa: 1 } }); this.pushMsg({ from: 'Papa', text: PAPA_DONE }); this.logStory('papaLoan', `Papas Umzugsdarlehen zurückgezahlt (${fmtUSD(L.total)})`); this.unlockAch('payback'); }
    else if (L.n === 1 || L.n % 3 === 0) this.pushMsg({ from: 'Papa', text: PAPA_THANKS[Math.floor(L.n / 3) % PAPA_THANKS.length] });
    this.dayUpdate(true); this.emit('papaLoan'); return amt;
  }
  // Papa hilft immer, solange das Darlehen samt dieser Hilfe höchstens PAPA_MAX beträgt. Die Beziehung macht nur den Ton (PAPA_HELP), sperrt aber nicht
  // Notfall: Kapitel 1–3 ohne Bank-Dispo, die Coins reichen nicht, letzte Mahnung oder Strom schon weg – dann legt Papa auch über PAPA_MAX aus, sonst gäbe es keinen Ausweg (Miete läuft weiter, Teile des ersten PCs sind unverkäuflich)
  papaMax() { return PAPA_MAX * this.diff('papa'); } // Entspannt: Papa legt mehr aus
  papaRescue() { const s = this.s, o = s.bills?.open; return !!o && s.chapter <= 2 && (o.stage || 0) >= 2 && !this.dispoOk() && !this.billCoinOk() && this.papaLeft() + this.owed() > this.papaMax() + 0.005; }
  papaHelpWhy() { const s = this.s; if (!s.bills?.open) return 'Es ist nichts offen'; if (s.chapter > 2) return 'Dafür ist Hashwerk längst zu groß – Papa hat so viel nicht'; if (this.papaLeft() + this.owed() > this.papaMax() + 0.005 && !this.papaRescue()) return this.papaLeft() >= 1 ? `Papa hat dir schon ${fmtUSD(this.papaLeft())} geliehen` : 'So viel hat Papa nicht'; return ''; }
  papaHelpOk() { return !this.papaHelpWhy(); }
  // Papa legt die offene Rechnung aus und schreibt sie zum Umzugsdarlehen (ab dem zweiten Mal: Papa −1)
  papaHelp() {
    if (!this.papaHelpOk()) return false; const s = this.s, amt = round2(this.owed()), sos = this.papaRescue();
    const L = (s.papaLoan ||= { total: 0, left: 0, paid: 0, since: s.day, last: 0 }); L.total = round2(L.total + amt); L.left = round2(L.left + amt); L.help = (L.help || 0) + 1; L.since = s.day || 1; delete L.done;
    if (sos) { L.rescue = (L.rescue || 0) + 1; L.rescueDay = s.day || 1; } // über seiner Grenze: eigener Satz (bills.js PAPA_RESCUE)
    if (L.help > 1) this.applyFx({ rel: { papa: -1 } });
    s.cash += amt; this.payOpen(); this.emit('papaLoan'); return true;
  }

  // ---------- Fortschritt: Bonusziele, Jahreswerte, Statistiken für Erfolge ----------
  initProgress(s) {
    s.stats.y ||= {}; s.stats.trips ||= 0; s.stats.halv ||= 0; s.stats.tmax ||= 0; s.bonus ||= {}; s.streak ||= {};
  }
  inWait(ch) { return !!ch && ch.goals.every((go) => this.s.goals[go.id]) && ((this.s.day < toDay(this.chMinDate(ch)) && !this.chSkip(ch)) || this.chGap(ch) > 0); }
  // Tag, ab dem das Kapitel weitergeht, wenn alle Ziele erledigt sind (Wartedatum, Kapitel-Abstand) – für die Ziel-Zeile
  chReadyDay(ch) { if (!ch) return 0; const s = this.s, d = this.chSkip(ch) ? s.day : Math.max(s.day, toDay(this.chMinDate(ch))); return Math.max(d, s.day + this.chGap(ch)); }
  // Sparphase: es fehlt nur noch eine Zahlung (z. B. die Strom-Nachzahlung an Herrn Krause), für die das Geld noch nicht reicht
  saving(ch) { const open = ch ? ch.goals.filter((go) => !this.s.goals[go.id]) : []; return open.length > 0 && open.every((go) => go.action && !this.canPayGoal(go)); }
  idlePhase(ch) { return this.inWait(ch) || this.saving(ch); }
  bonusOpen(ch, b) { const s = this.s; return !s.bonus?.[b.id] && !(b.until && s.day > toDay(b.until)) && (!b.from || b.from(s)) && (!b.wait || this.idlePhase(ch)); }
  bonusCh() { const s = this.s; return CHAPTERS[s.chapter] || (s.flags?.won ? CHAPTERS[CHAPTERS.length - 1] : null); } // nach dem Sieg: Boni des letzten Kapitels
  checkBonus(ch = this.bonusCh()) {
    const s = this.s; if (!ch?.bonus || !s.bonus) return; const h = this.helpers();
    for (const b of ch.bonus) { if (!this.bonusOpen(ch, b)) continue; if (b.streak ? (s.streak[b.id] || 0) >= b.streak : b.check(s, h, this)) this.grantBonus(b); }
  }
  // Serien („N Tage am Stück“) zählen einmal pro Tag
  bonusStreaks() {
    const s = this.s, ch = this.bonusCh(); if (!ch?.bonus) return; const h = this.helpers();
    for (const b of ch.bonus) { if (!b.streak || s.bonus[b.id]) continue; s.streak[b.id] = this.bonusOpen(ch, b) && b.check(s, h, this) ? (s.streak[b.id] || 0) + 1 : 0; }
  }
  bonusProgress(b) { const s = this.s; if (b.streak) return [s.streak?.[b.id] || 0, b.streak, 'days']; return b.progress ? b.progress(s, this.helpers(), this) : null; }
  grantBonus(b) {
    const s = this.s; s.bonus[b.id] = s.day || 1;
    const r = b.reward || {}, txt = this.rewardText(r);
    this.applyFx(r);
    s.ev.log.push({ d: s.day, id: 'bonus:' + b.id, i: 0, t: `Bonus: ${b.text}` }); if (s.ev.log.length > 300) s.ev.log.shift();
    this.emit('milestone', 'Bonus', txt ? `${b.text} · ${txt}` : b.text); this.emit('bonus', b);
  }
  rewardText(r = {}) {
    const NAME = { papa: 'Papa', mama: 'Mama', opa: 'Opa', deniz: 'Deniz' }, out = [];
    if (r.cash) out.push(`+${fmtUSD(r.cash)}`);
    for (const [k, n] of Object.entries(r.rel || {})) out.push(`${NAME[k] || k} ${n > 0 ? '+' : '−'}${Math.abs(n)}`);
    if (r.text) out.push(r.text);
    return out.join(' · ');
  }
  // Effizienz der laufenden Flotte eines Algorithmus in J/TH (bzw. J pro 10^12 Hash); Infinity ohne Leistung
  fleetJTH(algo = 'sha256') { let w = 0, hs = 0; for (const id of this.s.unlocked) { const sm = this.summary?.[id]; if (!sm || sm.tripped) continue; for (const a of sm.per.values()) for (const u of a.units || []) if (u.algo === algo && u.h > 0 && !u.idle) { w += u.w || 0; hs += u.h; } } return hs > 0 ? (w / hs) * 1e12 : Infinity; }
  coinValue() { let ex = 0, cold = 0; for (const c of COINS) { const w = this.s.wallet[c.id], p = this.price(c.id); ex += (w.ex + this.limitCoins(c.id)) * p; cold += w.cold * p; } return { ex, cold, all: ex + cold, coldShare: ex + cold > 0 ? cold / (ex + cold) : 0 }; } // Limit-Orders liegen auf der Börse: zählen zu ex
  deviceCount() { let n = 0; for (const id of this.s.unlocked) for (const o of this.s.fac[id].objects) { const k = PLACEABLE[o.type]?.kind; if (k === 'holder') n += o.items.length; else if (k === 'rig' || k === 'device') n++; } return n; }
  // Leitwert Hashrate: SHA-256, sonst der erste andere Algorithmus mit Leistung (wie oben in der Leiste)
  mainHash() { for (const a of ['sha256', 'scrypt', 'ethash', 'kawpow', 'kheavy', 'equihash', 'rx', 'cn']) { const v = this.algoHash(a); if (v > 0) return [v, a]; } return [0, 'sha256']; }
  yearOf(day) { return new Date(day * 86400000).getUTCFullYear(); }
  progressDay(day, mined = 0, elec = 0, fixed = 0) {
    const s = this.s, st = s.stats; this.initProgress(s);
    const D = day - 1, y = this.yearOf(D);
    let Y = st.y[y];
    if (!Y) { const [h0, a0] = this.mainHash(); Y = st.y[y] = { d0: D, rev: 0, elec: 0, fix: 0, nw0: Math.round(this.netWorthFast()), h0, a0, p0: this.price('BTC', D) }; }
    Y.rev += Number.isFinite(mined) ? mined : 0; Y.elec += Number.isFinite(elec) ? elec : 0; Y.fix += Number.isFinite(fixed) ? fixed : 0;
    // Sicherungen, Höchsttemperatur, Leerlauf (für Erfolge und Tipps)
    st.tp ||= {}; let idle = 0, rigs = 0, rigIdle = 0;
    for (const id of s.unlocked) {
      const f = s.fac[id], trips = (f.opsDay?.trips || 0) + Number(!!f.mainTrip && !st.tp[id]);
      st.trips += trips; Y.trips = (Y.trips || 0) + trips; st.tp[id] = !!f.mainTrip;
      if (Number.isFinite(f.opsDay?.tMax)) st.tmax = Math.max(st.tmax || 0, f.opsDay.tMax);
      const sm = this.summary?.[id]; if (sm && !sm.tripped) for (const a of sm.per.values()) if (a.status === 'idle') idle++;
      if (sm && !sm.tripped && !f.mothball) for (const o of f.objects) if (o.parts && !o.broken && o.mode !== 'off' && PLACEABLE[o.type].kind === 'rig' && this.pcReady(o)) { rigs++; const a = sm.per.get(o.uid); if (a?.status === 'idle' && a.limit !== 'heat' && a.limit !== 'event') rigIdle++; }
    }
    st.idle = idle;
    st.pauseRun = rigs && rigIdle >= rigs * 0.75 ? (st.pauseRun || 0) + 1 : 0; // Tage am Stück, an denen ≥ 75 % der Rigs unrentabel pausieren (Deniz-Tipp t_gpuwait)
    if (HALVINGS.includes(day) && mined > 0) st.halv++;
    if (s.flags.boughtAsic && !st.asicDay) st.asicDay = day;
    if (s.flags.won && !st.wonDay) st.wonDay = day;
    if (s.cash < 0 && !st.neg1) st.neg1 = day;
    if (day <= toDay('2011-03-31')) st.btc2010 = st.coins?.BTC || 0; // „erster Winter“ für den Was-wäre-wenn-Vergleich
    if ((st.sold || 0) > (st.soldPrev ?? st.sold) + 0.01) { const p = Math.max(this.price('BTC', D), this.price('BTC', day)); st.soldMaxP = Math.max(st.soldMaxP || 0, p); if (p >= 1000) st.sold1000 ||= day; }
    st.soldPrev = st.sold || 0;
    this.bonusStreaks(); this.checkBonus();
    // Jahreswechsel: Abschluss des alten Jahres + Rückblick
    if (this.yearOf(day) !== y) {
      const [h1, a1] = this.mainHash();
      Object.assign(Y, { nw1: Math.round(this.netWorthFast()), h1, a1, btc: this.coinsHeld('BTC'), cash: Math.round(s.cash), p1: this.price('BTC', day), rel: { ...s.rel } });
      this.emit('year', y);
    }
    this.checkAchievements();
  }

  // ---------- Solaranlage (Green Mining wie im Vorbild) ----------
  solarStep(facId) { return { kinder: 0, keller: 6, werkstatt: 30, halle: 250, rz: 400, fjord: 0 }[facId] || 0; }
  solarPricePerKwp(day = this.s.day) { return Math.round(curveSolar(day)); }
  solarKwh(facId, day = this.s.day) { const kwp = this.s.fac[facId].solar || 0; if (!kwp) return 0; const doy = (day % 365.25) / 365.25; const season = 0.2 + 0.8 * (0.5 - 0.5 * Math.cos(2 * Math.PI * doy)); return kwp * 4.5 * season; }
  buildSolar(facId) { const kwp = this.solarStep(facId); const cost = kwp * this.solarPricePerKwp(); if (!kwp || !this.canAfford(cost)) return false; this.s.cash -= cost; this.s.fac[facId].solar = (this.s.fac[facId].solar || 0) + kwp; this.dayUpdate(true); return true; }

  // ---------- Bankkredit ----------
  loanRate(day = this.s.day) { return (day < toDay('2022-06-01') ? 0.065 : day < toDay('2024-06-01') ? 0.115 : 0.09) + this.loanRisk(); }
  loanLimit() { return Math.max(0, Math.round((this.hardwareValue() * 0.5 + this.walletValue() * 0.25 * this.diff('loanCoin')) / 1000) * 1000 - (this.s.loan || 0)); } // Sicherheiten: Hardware und Coins (Schwer: 15 % statt 25 %), kein Bargeld
  takeLoan(usd) { usd = Math.min(usd, this.loanLimit()); if (usd <= 0) return 0; this.s.loan = (this.s.loan || 0) + usd; this.s.cash += usd; this.dayUpdate(true); return usd; }
  repayLoan(usd) { usd = Math.min(usd, this.s.loan || 0, Math.max(0, this.s.cash)); if (usd <= 0) return 0; this.s.loan -= usd; this.s.cash -= usd; this.dayUpdate(true); return usd; }

  // ---------- Wallet ----------
  tradeLog(coin, side, n, p, usd, d = this.s.day) {
    const trades = this.s.trades ||= [];
    trades.push({ d, coin, side, n, p, usd });
    if (trades.length > 60) trades.splice(0, trades.length - 60);
  }
  sell(coin, frac) {
    const w = this.s.wallet[coin]; const n = w.ex * frac; if (n <= 0) return 0;
    const p = this.price(coin), usd = n * p * (1 - this.tradeFee());
    w.ex -= n; this.s.cash += usd; this.s.stats.sold += usd;
    this.tradeLog(coin, 'sell', n, p, usd);
    if (usd >= 1) this.addXp('trade', Math.min(75, Math.max(2, usd / 10))); this.dayUpdate(true); return usd; // EP nach Volumen, nicht pro Klick
  }
  buy(coin, usd) {
    if (!this.has('buycoins')) return 0;
    usd = Math.min(+usd || 0, this.s.cash); if (!(usd > 0) || !this.canAfford(usd)) return 0;
    const p = this.price(coin); if (!p) return 0;
    const n = (usd * (1 - this.tradeFee())) / p;
    this.s.wallet[coin].ex += n; this.s.cash -= usd;
    this.tradeLog(coin, 'buy', n, p, usd);
    if (usd >= 1) this.addXp('trade', Math.min(50, Math.max(2, usd / 10))); this.dayUpdate(true); return usd;
  }
  transfer(coin, toCold) {
    const w = this.s.wallet[coin];
    if (toCold) { w.cold += w.ex; w.ex = 0; } else { w.ex += w.cold; w.cold = 0; }
    this.dayUpdate(true);
  }

  toast(text, kind = 'info', ms = 5000) { this.emit('toast', text, kind, ms); }
  sellAll() { let u = 0; for (const c of COINS) u += this.sell(c.id, 1); return u; }
}

Object.assign(Game.prototype, THERMIK_METHODS, STROMKREIS_METHODS, BETRIEB_METHODS, ZUSTAND_METHODS);
Object.assign(Game.prototype, SKILL_METHODS); // Fähigkeiten 2.0 (src/sim/skills.js)
Object.assign(Game.prototype, PAPA_METHODS); // Papas Miner und Umzug (src/sim/papa.js)
Object.assign(Game.prototype, JOB_METHODS); // Aufträge (src/sim/jobs.js)
Object.assign(Game.prototype, GERAETE_METHODS); // Pool/Solo, Vermieten, Dual-Mining, Heizungs-Miner (src/sim/skills_geraete.js)
Object.assign(Game.prototype, EINKAUF_METHODS); // Lager, Vorbestellen, Gebrauchtmarkt, Serienbau, FPGA-Bausatz (src/sim/skills_einkauf.js)
Object.assign(Game.prototype, STROM_METHODS); // Stromtarif, Elektrik mit Opa, Sensoren, Fensterabluft, Hydro (src/sim/skills_strom.js)

// ---------- Formatierung ----------
const nf = (d) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: d, minimumFractionDigits: d });
export function fmtUSD(v, compact = true) {
  const a = Math.abs(v), sign = v < 0 ? '−' : '';
  if (compact && a >= 0.995e9) return `${sign}${nf(2).format(a / 1e9)} Mrd. $`; // 999,996 Mio. → „1,00 Mrd.“ statt „1.000,00 Mio.“
  if (compact && a >= 0.995e6) return `${sign}${nf(2).format(a / 1e6)} Mio. $`;
  if (a >= 100) return `${sign}${nf(0).format(a)} $`;
  if (a >= 1) return `${sign}${nf(2).format(a)} $`;
  if (a < 1e-5) return '0 $';
  return `${sign}${a.toPrecision(3).replace('.', ',')} $`;
}
export function fmtNum(v, d = 2) { return nf(d).format(v); }
export function fmtCoin(v) { const a = Math.abs(v); if (a >= 1e6) return nf(2).format(v / 1e6) + ' Mio.'; if (a >= 1000) return nf(0).format(v); if (a >= 100) return nf(1).format(v); if (a >= 10) return nf(2).format(v); if (a >= 1) return nf(3).format(v); if (a === 0) return '0'; return SIG3.format(v); } // unter 1: drei gültige Stellen, nie „7,68e-7“
const SIG3 = new Intl.NumberFormat('de-DE', { minimumSignificantDigits: 3, maximumSignificantDigits: 3 });
export function fmtHash(h, algo) {
  const unit = algo === 'equihash' ? 'Sol/s' : 'H/s';
  const u = ['', 'k', 'M', 'G', 'T', 'P', 'E']; let i = 0;
  while (h >= 1000 && i < u.length - 1) { h /= 1000; i++; }
  return `${nf(h >= 100 ? 0 : h >= 10 ? 1 : 2).format(h)} ${u[i]}${unit}`;
}
export function fmtDate(day, long = false) {
  const d = new Date(day * 86400000);
  return d.toLocaleDateString('de-DE', long ? { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' } : { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
}
export function fmtWatt(w) { if (w >= 1e6) return `${nf(2).format(w / 1e6)} MW`; if (w >= 1000) return `${nf(1).format(w / 1000)} kW`; return `${Math.round(w)} W`; }
