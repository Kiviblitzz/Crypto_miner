// DOM-Oberfläche: Topbar, Standorte, Baumenü, Inspektor, Ziele, Dock, Modals (Markt, Handy, Firma, Rangliste, Menü)
import { COINS, COIN, ALGO_LABEL } from '../data/coins.js';
import { PLACEABLE, PART, CATEGORIES, PLACEABLES } from '../data/hardware.js';
import { FACILITIES, FACILITY, CHAPTERS, FEATURES, MESSAGES, yearTitle, FAMILY_MOOD, moodTier, FULL_TALK } from '../data/world.js';
import { fmtUSD, fmtNum, fmtCoin, fmtHash, fmtDate, fmtWatt, BUILD_FEE } from '../sim/game.js';
import { skillsMenu, skRefresh, skCloseDetail, osWizard, osAbort, deviceSecs, repairRow, skillCard, pointCard, POT_SVG } from './skills.js'; // Fähigkeiten 2.0 (Taste T)
import { POTS, SKILL } from '../data/skills.js';
import { toDay, BTC_HASH, inHeatwave, HALVINGS, BTC_REWARD } from '../data/history.js';
import { EVENT } from '../data/events.js';
import { ACH, ACHIEVEMENTS } from '../data/achievements.js';
import { talkTo, PEOPLE, talkWho, KEEPSAKES, KEEPSAKE, pickKeepsake, keepsakeCount, TALK_REL } from '../data/story.js';
import { ROLES, TRAITS, QUOTES } from '../data/staff.js';
import { CONTACTS, CONTACT, FEE_TIERS, FAMILY_CONTACTS } from '../data/contacts.js';
import { showFinale, endlessGoals, egoalKey, egoalDone } from './finale.js';
import { BILL_STAGE, billText, monthName, PAPA_HELP, siteIn } from '../data/bills.js';
import { Market } from './market.js';
import { ChatView, unreadChats } from './chat.js';
import { LETTERS } from '../data/world.js';
import { papaRig, papaTalk, moveScene, papaPrompt } from './papa.js'; // Papas Miner, Umzug ins Zimmer über dem Laden
import { keyLabel as K, keyHtml as KH, kbd, keyFor, is as keyIs } from '../keys.js'; // Tasten nach der Belegung (Einstellungen)
import { get as getPrefs, save as savePrefs } from '../prefs.js';
import { Tipps } from './tipps.js'; // Tipps beim ersten Mal, Hilfe in der Pause, Erklärungen an den HUD-Zahlen
import { jobRows, jobsPane, jobList } from './jobs.js'; // Aufträge (game.jobs): Zeilen unterm Ziel, Logbuch-Reiter
import { geraeteSecs, geraeteStats, lentSec, stockFrom } from './geraete.js'; // Pool/Solo, Vermieten, Dual-Mining, Heizungs-Miner
import { stromRows, stromSec, stromCool, stromHydro, stromInsp, stromBadge } from './strom.js'; // Stromtarif, Elektrik mit Opa, Sensoren, Fensterabluft, Hydro-Kühlkreislauf
import { initBetrieb, updateBetriebHUD, updateBetriebAlarm, betriebCompany, betriebInspect, openBreakerBox, circuitLoad, powerOutText, siteTemperatureText, refreshTemperatures } from './betrieb.js';
import { ekTop, ekCat, ekUsedOk, ekUsedView, ekDevRow, ekTplBox, ekCfgSave, ekLastBuild, ekStockCard } from './einkauf.js'; // Lager, Vorbestellen, Gebrauchtmarkt, Serie, FPGA-Bausatz
import { T } from '../i18n/index.js';
import { uiSkala } from './skala.js';
import { shopForecast } from './shopwarn.js';

const $ = (s) => document.querySelector(s);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const circuitWarning = (c) => T`Kreis ${c.name} wäre überlastet. Anderer Platz oder Strom ausbauen.`;
const SPEEDS = [{ l: 'II', v: 0, t: 'Pause' }, { l: '1×', v: 1, t: 'Echtzeit – eine Sekunde ist eine Sekunde' }, { l: '60×', v: 2, t: '1 Minute pro Sekunde' }, { l: '1 h/s', v: 3, t: '1 Stunde pro Sekunde – ein Tag in 24 s' }, { l: '6 h/s', v: 4, t: '6 Stunden pro Sekunde – ein Tag in 4 s' }, { l: '2 Tage/s', v: 5, t: '2 Tage pro Sekunde' }, { l: '8 Tage/s', v: 6, t: '8 Tage pro Sekunde' }];
// Standorte im Satz: „steht jetzt in der Lagerhalle“, „Spar … für die Halle“
const FAC_IN = { kinder: 'in der Wohnung', keller: 'im Keller', werkstatt: 'in der Werkstatt', halle: 'in der Lagerhalle', rz: 'im Rechenzentrum', fjord: 'in der Fjordhalle' };
const RENT_NAME = { keller: 'Kellermiete', werkstatt: 'Werkstattmiete', halle: 'Hallenmiete', rz: 'RZ-Miete', fjord: 'Hallenmiete' };
const FAC_ACC = { kinder: 'die Wohnung', keller: 'den Keller', werkstatt: 'die Werkstatt', halle: 'die Halle', rz: 'das RZ', fjord: 'die Fjordhalle' };
// Ziel-Zeile ohne sichtbares Ziel: die laufende Lektion als kurzer Satz (ohne Taste – die steht auf der Karte bzw. am Fadenkreuz)
const LESSON_LINE = { letter: 'Brief lesen', walk: 'Runter in den Keller', take: 'Teile nehmen', pcbuild: 'Teile einbauen', phone: 'Handy ansehen', bills: 'Kontoauszug ansehen', market: 'Börse ansehen', build: 'Shop ansehen', sleep: 'Abends ins Bett', parcel: 'Paket holen', install: 'Grafikkarte einbauen', skills: 'Fähigkeiten ansehen', speed2: 'Zeit vorspulen', speed3: 'Zeit vorspulen', heat: 'Wärmebild ansehen', rigs: 'Rigs im Shop ansehen', autosell: 'Auto-Verkauf ansehen', company: 'Meine Bude ansehen', coins: 'Coin am Rechner einstellen', cold: 'Cold-Wallet ansehen', map: 'Karte ansehen', ranking: 'Logbuch ansehen', loan: 'Bankkredit ansehen', buycoins: 'Börse ansehen' };
const BOOT_MS = 2600; // erstes Einschalten: so lange fährt der PC hoch (Piep, Lüfter), dann tickt „Schon geschürft“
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
const SELL_MIN = 5; // erster Verkauf lohnt sich ab etwa 5 $ (Ziel-Zeile und Börse reden gleich: UI.sellWorth)
// Meine Bude: Beträge ohne Cent (unter 1 $ und ab 1 Mio. wie fmtUSD)
const usd0 = (v) => (Math.abs(v) < 1 || Math.abs(v) >= 0.995e6 ? fmtUSD(v) : `${v < 0 ? '−' : ''}${Math.round(Math.abs(v)).toLocaleString('de-DE')} $`);
// Toasts kurz halten: erster Satz, höchstens ~80 Zeichen (die ganze Nachricht steht im Handy)
const brief = (t, n = 80) => { t = String(t || '').replace(/\s+/g, ' ').trim(); const m = t.match(/^.{12,}?[.!?…](?=\s|$)/); if (m && m[0].length <= n) return m[0]; if (t.length <= n) return t; const c = t.slice(0, n); return c.slice(0, Math.max(30, c.lastIndexOf(' '))).replace(/[\s,–-]+$/, '') + ' …'; };
const pctDE = (x) => (x * 100).toPrecision(3).replace('.', ',');

const PART_ICON = {
      mobo: '<rect x="3" y="3" width="18" height="18" rx="3"/><rect x="8" y="8" width="6" height="6" rx="1"/><path d="M17.5 7v4M17.5 14v3M6 17.5h4"/>',
      cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M9 2.5v3M12 2.5v3M15 2.5v3M9 18.5v3M12 18.5v3M15 18.5v3M2.5 9h3M2.5 15h3M18.5 9h3M18.5 15h3"/>',
      gpu: '<rect x="2" y="6" width="20" height="11" rx="2.5"/><circle cx="9" cy="11.5" r="3"/><circle cx="16.5" cy="11.5" r="2"/><path d="M5 17v3M8.5 17v3"/>',
      psu: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="10" cy="12" r="4"/><path d="M10 9.5v5M7.5 12h5M17.5 9v6"/>' };
const PNAME = { mobo: 'Mainboard', cpu: 'Prozessor', gpu: 'Grafikkarte', psu: 'Netzteil' };
const potSvg = (k, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${POT_SVG[k] || POT_SVG.w}</svg>`; // Erfahrungstöpfe (Werkstatt, Rechner, Geschäft)
const partSvg = (t, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${PART_ICON[t]}</svg>`;
const ACH_SVG = {
  got: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3.5h8l-1.2 5.2M8 3.5l1.2 5.2"/><circle cx="12" cy="14.5" r="5.5" fill="currentColor" fill-opacity=".18"/><path d="M12 11.8l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z" fill="currentColor"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="10.5" width="13" height="9.5" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>',
  secret: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.2 9.3a2.9 2.9 0 1 1 4.1 2.6c-.8.4-1.3 1-1.3 1.9v.6"/><circle cx="12" cy="17.6" r=".6" fill="currentColor"/></svg>',
};
const LOCK_SVG = '<svg class="lock-ic" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5.5" y="10.5" width="13" height="9.5" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>';
const MONTH_RE = /^(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s+\d{4}:\s*/;
const PKG_SVG = '<svg class="pkg-ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5 12 11.5l8.5-4M12 11.5v9M7.8 5.5l8.4 4"/></svg>'; // Paket
const PHONE_SVG = '<svg class="ph-ic" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/></svg>';
const PAUSE_LABEL = { heat: 'Pausiert (zu heiß)', event: 'Gedrosselt (Ereignis)', loss: 'Pausiert (kaum rentabel)' }; // Grund der Auto-Pause (Game.autoLimit)
const MOVE_TO = { kinder: 'In die Wohnung tragen', keller: 'In den Keller tragen', werkstatt: 'In die Werkstatt bringen', halle: 'In die Halle bringen', rz: 'Ins Rechenzentrum schicken', fjord: 'In die Fjordhalle schicken' };

// Gesprächskarte: gezeichnetes Gesicht (kein Emoji), passend zu den Figuren in der Welt
const FACES = {
  papa: { bg: '#7a5230', shirt: '#5c3d22', skin: '#e0b089', hair: '#9b9b9b', extra: '<path d="M26.5 37.2q5.5-2.6 11 0q-1.2 2.4-5.5 1.6q-4.3.8-5.5-1.6z" fill="#8a8a8a"/>', top: '<path d="M19.5 27c-.6-9 5-13.5 12.5-13.5S45.1 18 44.5 27c-1.5-5-4.6-7.5-12.5-7.5S21 22 19.5 27z" fill="#9b9b9b"/>' },
  opa: { bg: '#5b6b4a', shirt: '#46533a', skin: '#ecc4a2', hair: '#e4e4e4', extra: '<g fill="none" stroke="#4a3b2c" stroke-width="1.4"><circle cx="27" cy="29" r="3.6"/><circle cx="37" cy="29" r="3.6"/><path d="M30.6 29h2.8"/></g><path d="M27.5 36.6q4.5-1.8 9 0" stroke="#d8d8d8" stroke-width="2.2" fill="none" stroke-linecap="round"/>', top: '<path d="M19.6 30c-1.4-4 .2-8.4 2.6-9.6c-.6 3 .2 5.2-.4 9.6zM44.4 30c1.4-4-.2-8.4-2.6-9.6c.6 3-.2 5.2.4 9.6z" fill="#e4e4e4"/>' },
  deniz: { bg: '#2e6fd6', shirt: '#24539e', skin: '#c89a72', hair: '#231811', extra: '', top: '<path d="M19 28c-2-10 4.5-15.5 13-15.5S47 18 45 28c-.8-3.6-2.4-5.6-4.4-6.6c-.6 2-3.4 2.6-5 .8c-1.4 1.8-4.6 1.8-5.6-.2c-1.4 1.6-4.6 1.4-5.2-.6c-2.6 1-4.6 3.2-5.8 6.6z" fill="#231811"/>' },
  tech: { bg: '#e07a10', shirt: '#b45f0a', skin: '#e0b394', hair: '#3a2a1c', extra: '', top: '<path d="M18.6 26.5a13.4 12 0 0 1 26.8 0z" fill="#ffd400"/><rect x="16.5" y="25.4" width="31" height="3" rx="1.5" fill="#f2c600"/><rect x="30.6" y="14.6" width="2.8" height="8" rx="1.2" fill="#f2c600"/>' },
  mama: { bg: '#c2577a', shirt: '#9c3f5d', skin: '#efc3a0', hair: '#7a4a2a', extra: '', top: '<path d="M18.8 31c-.8 6.4.4 11.4 2.6 14.4l3.2-1.2c-2-3.6-2.6-8.6-2.4-13.2zM45.2 31c.8 6.4-.4 11.4-2.6 14.4l-3.2-1.2c2-3.6 2.6-8.6 2.4-13.2z" fill="#7a4a2a"/><path d="M18.6 31.5c-1.6-11 4-18.4 13.4-18.4S47 20.5 45.4 31.5c-1-3-1.8-6.4-3-8.6c-3 1.8-7.4 2-10.6.4c-3.4 1.6-7.6 1.4-10.4-.4c-1.2 2.2-2 5.6-2.8 8.6z" fill="#7a4a2a"/>' },
  kemal: { bg: '#2f9d6e', shirt: '#22724f', skin: '#c9946b', hair: '#1c140f', extra: '<g fill="none" stroke="#1c140f" stroke-width="1.5"><rect x="23.2" y="26.4" width="7.4" height="5.4" rx="1.5"/><rect x="33.4" y="26.4" width="7.4" height="5.4" rx="1.5"/><path d="M30.6 28.6h2.8"/></g>', top: '<path d="M19.4 27.5c-1.2-9 4.6-14 12.6-14s13.8 5 12.6 14c-1.2-4-3.4-6.6-6-7.6c-3.4 1.4-9.8 1.4-13.2 0c-2.6 1-4.8 3.6-6 7.6z" fill="#1c140f"/>' },
  jonas: { bg: '#4f6fd0', shirt: '#3a4f99', skin: '#f0c7a6', hair: '#c9a25a', extra: '', top: '<path d="M20.4 29c.4-2.4 2.6-3.6 5.4-3.4l-.6 2.2c-1.8-.2-3.4.2-4.8 1.2zM43.6 29c-.4-2.4-2.6-3.6-5.4-3.4l.6 2.2c1.8-.2 3.4.2 4.8 1.2z" fill="#c9a25a"/><path d="M18.8 25.6a13.2 12.6 0 0 1 26.4 0z" fill="#d8643a"/><rect x="17.4" y="23.6" width="29.2" height="4.6" rx="2.3" fill="#b8502c"/><circle cx="32" cy="12.6" r="2.6" fill="#d8643a"/>' },
};
function faceSvg(who) {
  const f = FACES[who] || FACES.tech;
  return `<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="${f.bg}"/><path d="M9 64c2.5-11 11-16.5 23-16.5S52.5 53 55 64z" fill="${f.shirt}"/><rect x="28.5" y="40" width="7" height="9" rx="3" fill="${f.skin}"/><circle cx="19.6" cy="31" r="2.6" fill="${f.skin}"/><circle cx="44.4" cy="31" r="2.6" fill="${f.skin}"/><ellipse cx="32" cy="30" rx="12.4" ry="14" fill="${f.skin}"/>${f.top}<circle cx="27" cy="29.2" r="1.6" fill="#2a1d16"/><circle cx="37" cy="29.2" r="1.6" fill="#2a1d16"/><path d="M24.8 25.4h4.4M34.8 25.4h4.4" stroke="${f.hair}" stroke-width="1.6" stroke-linecap="round"/><path d="M28.4 38.4q3.6 2.6 7.2 0" stroke="#7a3f30" stroke-width="1.6" fill="none" stroke-linecap="round"/>${f.extra}</svg>`;
}

export class UI {
  constructor(game, world) {
    this.g = game; this.w = world; this.cat = 'rigs'; this.marketCoin = 'BTC'; this.lastBuildDay = -1;
    initBetrieb({ g: game, sites: () => this.sites(), audio: { alarm: kind => this.audio?.alarm(kind) } });
    this.mk = new Market(this); // Browser „Shop | Börse“ (market.js): Fenster und PC-Monitor
    this.dock(); this.speedBar();
    this.tipps = new Tipps(this, SPEEDS);
    world.onSelect = (uid) => this.inspect(uid);
    world.onHeat = () => this.sites();
    world.onEmpire = (on) => { this.dock(); this.hintKind = on ? 'empire' : null; this.modeHint(); document.body.classList.toggle('empire', on); };
    world.onPlacing = (on) => { this.placingHint = on; this.placedRun = 0; this.placeAgainTxt = null; this.prompt(null); this.hintKind = on ? 'place' : null; this.placeWhyTxt = on ? world.placeWhy || null : null; this.modeHint(); this.keysHint(); }; // Tastenleiste: beim Aufstellen „Esc Abbrechen“
    world.onPlaceWhy = (why, click) => { this.placeWhyTxt = why || null; this.drawHint(); if (click && why) { const e = $('#hint'); e.classList.remove('nope'); void e.offsetWidth; e.classList.add('nope'); this.audio?.bad?.(); } }; // roter Platz: Grund in der Hinweiszeile, Klick darauf rüttelt sie
    world.onAim = (aim) => { document.body.classList.toggle('aiming', !!aim); this.prompt(aim); };
    world.onInteract = (uid) => this.openInspector(uid);
    world.onPlaceInfo = () => this.modeHint();
    world.onDoor = (door) => this.travel(door);
    world.onParcel = (id) => this.pickParcel(id); // Paket vor der Wohnungstür aufheben (die Welt zeigt die Kartons: world.syncParcels)
    world.onProp = (p) => this.useProp(p);
    world.onSnap = () => this.audio?.install?.();
    world.onCarry = () => { this.keysHint(); this.goals(); }; // Paket tragen (World.carry): Tasten-Leiste und Ziel-Zeile („auspacken“ statt „holen“)
    world.onCarryNote = (txt) => this.toast(esc(txt), 'info', 2200);
    world.onNoAim = () => { // E ohne Ziel: das markierte Ziel in Reichweite benutzen
      const t = this.objTarget, g = this.g; if (!t) return;
      const lt = t.kind?.startsWith('loose:') ? t.kind.slice(6) : null; if (lt && g.s.loose?.[lt]) { world.onLoose(lt); return; }
      if (t.kind === 'letter' || t.kind === 'letter:papa') { this.letterCard(t.kind === 'letter' ? 'deniz' : 'papa'); return; } // Start ohne Handy: Deniz' Brief bzw. Papas Umschlag
      const pc = g.facObjects(g.s.current).find((o) => o.type === 'tower'); if (pc && t.kind === 'pc') { this.openInspector(pc.uid); return; }
      const pr = world.room?.props?.find((p) => p.label === 'PC-Monitor') || world.room?.props?.find((p) => p.action === 'market'); if (pr && t.kind === 'monitor') { this.useProp(pr); return; } // an den Monitor (Browser „Shop | Börse“)
      if (t.kind?.startsWith('crate:')) { this.placeFromStock(t.kind.slice(6)); return; } // Umzugskiste
      if (t.kind === 'papaRig') { papaRig(this); return; }
      if (t.kind === 'papaTalk') { this.talk('papa'); return; }
      if (t.kind === 'parcel' && t.final) { const p = g.s.parcels?.[0]; if (p) world.pickParcel(p.id); return; }
      if (t.kind === 'unlock') { if (world.hoff) { if (t.final) this.travel(t.door); } else if (world.room?.doors?.[0]) this.travel(world.room.doors[0]); }
    };
    // Haus (Wohnung ↔ Treppenhaus ↔ Keller): Standortwechsel zu Fuß, Türgeräusch, Hinweis auf die Taschenlampe
    world.onHouseMove = (id) => this.houseMove(id);
    world.onDoorSound = (key, open) => this.audio?.door?.(open);
    world.onZone = (where) => { this.sites(); if (where === 'kel' && world.dusty && !world.vm?.lampOn && !this.lampHinted) { this.lampHinted = true; this.lampHint = this.toast(`Dunkel hier – ${kbd('lamp')} Taschenlampe`, 'info', 4500); } };
    world.onInstalled = (uid) => { this.installing = false; this.flushXp(); if (this.inspUid === uid) this.inspect(uid); if (this.afterSnap) { this.toast(this.afterSnap, 'good', 2600); this.afterSnap = null; } };
    world.onLoose = (t) => { this.w.pickupFx(t); if (!this.g.s.loose?.[t]) return; this.toast(`${PNAME[t]} in der Tasche`, 'good', 2200); if (!this.g.pickUp(t)) return; this.lastPick = { t, at: performance.now() }; setTimeout(() => this.goals(), 1300); this.audio?.install?.(); this.goals(); };
    world.onKeep = (id) => this.pickKeep(id);
    world.onLetter = (who) => this.letterCard(who); // Start ohne Handy: Brief bzw. Umschlag auf dem Schreibtisch
    world.onPapaBeep = () => this.audio?.papaBeep?.(); // Papas Miner piept (Netzteil zu schwach)
    world.onAptLocked = () => this.toast('Hier wohnt jetzt jemand anders.', 'info', 2600); // gekündigte Wohnung
    game.on('home', (k, info) => { if (k === 'moved') setTimeout(() => moveScene(this, info), 60); this.sites(); this.goals(); }); // Umzug: Lieferwagen, Feldbett
    game.on('papa', () => { this.goals(); this.dock(); if (this.w.aim) this.prompt(this.w.aim); }); // Papas Miner: nächster Schritt
    game.on('xp', (k, n, lv) => this.xpPop(k, n, lv));
    game.on('skill', (id) => { if (!this.g.has('skills')) return; if (this.w.focus || this.installing) { this.lvQ = ['sk', id]; return; } setTimeout(() => skillCard(this, id), 700); this.dock(); }); // „Gelernt …“ (erst, wenn es den Fähigkeiten-Baum gibt)
    game.on('skillopen', (ids) => { if (!this.g.has('skills')) return; this.toast(`<b>Neu lernbar:</b> ${ids.slice(0, 3).map((id) => esc(SKILL[id]?.name || id)).join(', ')}${ids.length > 3 ? ' …' : ''} – ${kbd('skills')}`, 'good', 6000); this.dock(); });
    game.on('skills', () => { skRefresh(this); this.dock(); });
    world.onIncome = () => { this.bumpWallet(); this.audio?.tick?.(); };
    world.onLamp = (on) => { if (on) this.lampHint?.remove(); this.toast(on ? 'Taschenlampe an' : 'Taschenlampe aus', 'info', 1500); this.keysHint(); };
    world.onPause = () => { if (this.escSoft()) return; this.pause(true); }; // Browser hat die Maus per Esc freigegeben: erst Offenes (Morgenkarte) zu, dann Pause
    world.onUiEsc = () => { if (this.mg || this.stickyModal()) return; if (this.escLocal?.()) return; if (this.mk?.esc?.()) return; this.resume(); };
    world.onCanvasClickInUI = () => this.resume();
    world.onPowerChange = (off) => { if (off) this.audio?.powerCut?.(); else this.audio?.powerBack?.(); }; // Sicherung im laufenden Raum raus/rein (nicht beim Betreten): Licht flackert in der Welt, hier der Ton
    world.onPlaced = (o, p) => { const again = this.placedAgain(o, p); this.pauseHint(this.g.facOf(o.uid) || this.g.s.current); this.keysHint(); return again; }; // true = gleich noch einen setzen (Rigs, Miner, Regale)
    world.onModeChange = (m) => { document.body.dataset.mode = m; this.dock(); };
    window.addEventListener('resize', () => this.dockFit());
    world.onLockChange = (locked) => { $('#clickhint').classList.toggle('hidden', locked || this.w.mode !== 'play' || this.w.touchMode || !!this.paused); };
    $('#modal .modal-x').onclick = () => this.closeModal();
    $('#modal').addEventListener('pointerdown', (e) => { if (e.target.id === 'modal') this.closeModal(); });
    { const m = $('#modal'), card = m.querySelector('.modal-card'); new MutationObserver(() => this.fitModal()).observe(m, { attributes: true, attributeFilter: ['class'] }); // auf/zu: Fenster und Kontostand sortieren (fitModal)
      if (window.ResizeObserver) new ResizeObserver(() => { cancelAnimationFrame(this.fitRaf); this.fitRaf = requestAnimationFrame(() => this.fitModal()); }).observe(card); // Inhalt wächst (neu gezeichnet)
      addEventListener('resize', () => this.fitModal()); }
    $('#pause-resume').onclick = () => this.resume();
    $('#pause-menu').onclick = () => this.toTitle(); // Pause: zurück zum Titelbild (dort Weiterspielen oder Neues Spiel)
    // Ton, Grafik, Maus, Tasten: Einstellungen (settings.js, prefs.js) – hier nur noch der Jahresrückblick-Schalter (pref.year)
    Object.defineProperty(this, 'pref', { get: () => getPrefs(), configurable: true }); this.savePref = () => savePrefs(); // immer die aktuellen Einstellungen
    $('#clickhint').onclick = () => this.w.requestLock();
    game.on('toast', (t, k, ms) => { if (!String(t).startsWith('Sicherung raus!')) this.toast(t, k, ms); }); // Der Hauptanschluss hat seine eigene Alarmzeile.
    const showMsg = (m) => { if (document.querySelector('#featcards .featcard:not(.lesson)') || document.getElementById('lvup') || this.lvBusy) { setTimeout(() => showMsg(m), 1200); return; } this.toast(`<b>${esc(m.from)}:</b> ${esc(brief(m.text))}`, 'msg', 6000); this.dock(); };
    this.flushMsgs = (base = 3000) => { const q = this.msgQ || []; this.msgQ = []; q.forEach((m, i) => setTimeout(() => showMsg(m), base + i * 2500)); };
    game.on('message', (m) => {
      this.mk?.onMessage?.(); if (this.modalKind === 'phone' && this.phoneTab === 'msgs') this.phoneChat?.render(); // offene Chats laufen mit
      if (!this.g.has('phone')) { this.pcMsg(m); return; } // noch kein Handy: die Nachricht wartet im Messenger am PC
      if (m.quiet) { this.dock(); this.keysHint(); return; } // erste Bank-Nachricht: die Abrechnungs-Meldung (onBill) sagt dasselbe – nur der Zähler am Handy
      if (this.inspUid || this.w.focus) { (this.msgQ ||= []).push(m); this.dock(); return; } showMsg(m);
    });
    game.on('news', () => this.ticker());
    game.on('feature', (f) => { this.featureCard(f); this.goals(); this.sites(); }); // neue Funktion: Ziele und Standort-Leiste zeigen sie gleich
    game.on('lesson', (f) => { if (!f) this.lessonDone(); this.goals(); }); // Lektion benutzt: Hinweiskarte weg (die nächste kommt über 'feature')
    game.on('milestone', (t, sub) => { if (t !== 'Bonus') this.milestone(t, sub); }); // Bonusziele: eigene Überraschungskarte ('bonus')
    game.on('bonus', (b) => this.bonusDone(b));
    game.on('won', () => this.ending());
    game.on('egoal', (id) => egoalDone(this, id));
    game.on('event', () => { this.evSnooze = null; this.tryEvent(); if (document.body.classList.contains('show-build')) this.shopOffer($('#build .items')); });
    game.on('achievement', (id) => { const a = ACH[id]; if (a) setTimeout(() => this.milestone(a.name, a.desc, 'Erfolg'), 600); });
    game.on('offer', (usd) => this.offer(usd));
    game.on('release', (it, text) => { if (it.type !== 'psu' && it.type !== 'mobo') this.toast(`${esc(text)}`, 'info', 6000); this.ticker(); this.lastBuildDay = -99; });
    game.on('update', () => this.onDay());
    game.on('refresh', () => this.refresh());
    game.on('goal', () => { this.audio?.cash(); });
    game.on('cashIn', (amt, src) => { this.flashCash(amt); this.audio?.cash?.(); if (src === 'papa' && this.modalKind === 'letter') this.toast(`+${this.money(amt)} von Papa`, 'good', 3000); this.goals(); this.dock(); }); // Umschlag eingesteckt (beim Ein-Klick-Einstecken ohne Brief meldet sich das Spiel selbst)
    game.on('bill', (b) => this.onBill(b)); // Monatsabrechnung gebucht (b) oder offene Rechnung bezahlt (null)
    game.on('idea', () => { if (this.g.has('phone') && !this.g.s.letters) this.ringCard('Deniz'); }); // Anlernen (alte Stände mit Handy): Deniz schreibt von Bitcoin – mit Briefen kommt seine Idee am PC
    game.on('papaLoan', () => { if (this.modalKind === 'company') this.reCompany(); this.dock(); });
    game.on('facfull', (id, c) => this.facFull(id, c));
    game.on('objects', () => this.jumpCheck()); // Einbau, Aufstellen, Paket: Sprung feiern (UI.jumpCheck)
    for (const ev of ['keydown', 'pointerdown']) window.addEventListener(ev, (e) => { if (!e.repeat) this.inputAt = performance.now(); }, true); // wann der Spieler zuletzt etwas getan hat (Sprünge, wartende Fenster)
    game.on('bag', () => this.refresh()); // Teile gekauft/verkauft/ein- und ausgebaut
    game.on('parcels', () => { this.w.syncParcels?.(); this.refresh(); }); // Paket geliefert oder aufgehoben
    game.on('orders', () => this.refresh()); game.on('unpacked', () => this.refresh()); // Bestellt, ausgepackt, aufgestellt
    game.on('contact', () => { this.lastBuildDay = -99; this.refresh(); }); // Kontakt kennengelernt/angerufen: Katalog zeigt „Fertig bestückt“
    game.on('unlockable', (id) => { this.milestone('Kapitel geschafft', `${FACILITY[id].short} ist frei`); this.toast(`<b>${FACILITY[id].short}</b> ist frei`, 'good', 8000); this.goals(); this.sites(); });
    this.initProgress(); // Jahresrückblick, Erfolge im Logbuch, Bonusziele
    setInterval(() => { this.top(); this.buildAfford(); refreshTemperatures(this); updateBetriebAlarm(this); }, 200);
    this.refresh(); this.ticker();
  }

  // Geldbeträge im Katalog: ab 10 $ ganze Dollar, darunter mit Cent – überall gleich
  money(v) { return v >= 10 ? Math.ceil(v - 1e-9).toLocaleString('de-DE') + ' $' : fmtUSD(v); }
  // „Dir fehlen …“ – und wenn Coins auf der Börse liegen, die das decken: verkaufen (M)
  missText(p, ex = null) { const g = this.g, gap = p - g.s.cash; if (!(gap > 0)) return ''; ex ??= g.has('market') ? g.exchangeValue() : 0; const lim = ex < gap && g.has('loan') && g.has('company') ? g.loanLimit?.() || 0 : 0; return `Dir fehlen ${this.money(gap)}${ex >= gap ? ` – verkauf Bitcoin an der Börse (${KH('market')})` : ''}${lim >= gap ? `\nBankkredit bis ${this.money(lim)} (${K('company')})` : ''}`; } // zweite Zeile: der Kredit reicht (sonst hängt man fest, ohne dass etwas auf ihn zeigt)
  // Lohnt sich ein Verkauf? Vor dem ersten Verkauf erst ab etwa SELL_MIN $ auf der Börse – das Ziel „Bitcoin verkaufen“ und die Börse (market.js) reden gleich
  sellWorth() {
    const g = this.g, s = g.s; if (s.stats.sold > 0) return true;
    const w = s.wallet.BTC || { ex: 0 }, n = w.ex + (s.payoutCold ? 0 : this.pendingBtc());
    return n * (g.price('BTC') || 0) * (1 - (g.tradeFee?.() || 0)) >= SELL_MIN;
  }
  buildAfford() {
    if (!document.body.classList.contains('show-build')) return;
    const cash = this.g.s.cash, ex = this.g.has('market') ? this.g.exchangeValue() : 0; let again = false;
    for (const card of document.querySelectorAll('#build .item[data-price]')) {
      const p = +card.dataset.price, fp = +(card.dataset.fp || p), short = p > cash; const off = !!(card.dataset.hydro || card.dataset.sold || card.dataset.full); card.classList.toggle('dis', short || off); const pb = card.querySelector('.place'); if (pb) pb.disabled = short || off;
      const m = card.querySelector('.miss'); if (m) { const t = card.dataset.full ? (card.dataset.lager ? '' : 'Kein Platz mehr – Zeit für einen größeren Standort') : fp > cash ? (card.dataset.save ? this.saveText(fp, ex) : this.missText(fp, ex)) : ''; if (m.textContent !== t) m.textContent = t; } // fp: voller Rig („Dir fehlen …“), p: kleinster Einstieg
      if (card.dataset.save && fp <= cash) again = true; // jetzt reicht's: Vorschlag neu bauen
    }
    if (again && !this.affordT) this.affordT = setTimeout(() => { this.affordT = null; this.build(true); }, 50);
    for (const b of document.querySelectorAll('#build button[data-p]')) b.disabled = +b.dataset.p > cash || b.dataset.full === '1';
  }
  // Offener Katalog: Tagespreise aktualisieren, ohne die Karten neu aufzubauen
  buildPrices() {
    this.shopOffer($('#build .items'));
    if (!document.body.classList.contains('show-build')) return;
    for (const card of document.querySelectorAll('#build .item[data-id]')) {
      const it = PLACEABLE[card.dataset.id]; if (!it) continue; const p = this.g.itemPrice(it); if (+card.dataset.price === p) continue;
      if (card.dataset.rig) continue; // Rig-Karten: Preise hängen am Build, neu aufbauen reicht wöchentlich
      card.dataset.price = p; const pe = card.querySelector('.t .p'); if (pe) pe.textContent = this.money(p); const pb = card.querySelector('.place'); if (pb) pb.textContent = this.buyLabel(p);
    }
    this.buildAfford();
  }
  refresh() { this.top(); this.sites(); this.build(true); this.goals(); this.dock(); if (this.inspUid) this.inspect(this.inspUid, true); }
  onDay() {
    this.jumpBase(); // Ertrag ändert sich täglich (Schwierigkeit): Vergleichsbasis für Sprünge neu
    this.rankTick(); // Rangliste: Platzwechsel höchstens einmal im Monat melden
    if (this.g.s.ev?.open) this.tryEvent();
    this.sites(); this.goals(); this.keysHint();
    if (this.g.s.day % 7 === 0) this.dock();
    if (this.g.s.day - this.lastBuildDay >= 7) this.build(true); else this.buildPrices();
    if (this.inspUid) this.inspectStats();
    this.market(true); // Börse auffrischen, falls sie offen ist
    if (this.modalKind === 'ranking') this.ranking();
    if (this.modalKind === 'company') this.company();
  }

  // ---------- Topbar ----------
  speedBar() {
    const el = $('#speed'); el.innerHTML = '';
    SPEEDS.forEach((s) => { const b = h(`<button title="${esc(`${s.t} (Taste ${K(s.v ? 'sp' + s.v : 'halt')})`)}">${s.l}</button>`); b.onclick = () => this.setSpeed(s.v); if (!this.speedOk(s.v)) b.style.display = 'none'; el.append(b); });
    el.style.display = this.g.s.flags?.tutor && !this.g.has('speed2') ? 'none' : ''; // Anlernen: Tempo-Knöpfe erst mit dem Zeitraffer
    this.setSpeed(this.g.s.speed ?? 0);
  }
  // Tempo-Stufen kommen nach und nach: erst nur Echtzeit, mit dem laufenden PC 60× und 1 h/s, mit der ersten Grafikkarte 6 h/s, später Tage pro Sekunde
  speedMax() { const g = this.g, s = g.s; if (!s.feat || g.has('speed3')) return 6; if (!g.has('speed2')) return 1; return s.flags.boughtGpu ? 4 : 3; }
  speedOk(v) { return v === 0 ? this.speedMax() > 1 || !this.g.s.speed : v <= this.speedMax(); } // 0 (Pause) erst mit dem Zeitraffer – vorher hielte sie die Zeit unsichtbar an
  tooEarly() { const hr = (this.g.s.frac ?? 0.5) * 24; return hr >= 5 && hr < 20; } // Bett: erst ab 20 Uhr Spielzeit (bis 5 Uhr morgens geht es auch)
  speedNext() { const s = this.g.s, max = this.speedMax(); if (max <= 1) return; this.setSpeed(!s.speed ? Math.min(max, this.lastSpeed || 1) : s.speed >= max ? 1 : s.speed + 1); this.toast(`Tempo: ${SPEEDS.find((x) => x.v === this.g.s.speed)?.l}`, 'info', 1200); } // aus der Pause: zurück aufs Tempo davor
  setSpeed(v) {
    if (!this.speedOk(v)) return;
    this.g.s.speed = v; if (v) this.lastSpeed = v; this.g.s.paused = v === 0;
    if (v >= 2) this.g.learned?.('speed2'); if (v >= 5) this.g.learned?.('speed3');
    [...$('#speed').children].forEach((b, i) => b.classList.toggle('on', SPEEDS[i].v === this.g.s.speed));
    if (v > 3) updateBetriebAlarm(this); // Vor dem ersten stationären Wärmeschritt prüfen.
  }
  top() {
    const g = this.g, s = g.s;
    const vf = s.frac ?? 0.5, day = vf > 0.27 && vf < 0.79; // Spielzeit, nicht das nachziehende Licht (world.visFrac)
    const mins = Math.floor(((vf % 1) + 1) % 1 * 1440), clk = (s.speed || 0) >= 5 ? '' : `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`; // Uhr wie in Stardew Valley; bei Tagen pro Sekunde nur das Datum
    const dk = `${s.day}|${clk}|${day}|${inHeatwave(s.day)}`;
    if (dk !== this.dateKey) { // nur bei Minutenwechsel ins DOM schreiben
      this.dateKey = dk;
      const icon = day ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>' : '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z" fill="currentColor"/></svg>';
      $('#date').innerHTML = `${fmtDate(s.day, true)}${clk ? `<span class="clk">${clk}</span>` : ''}<span class="tod">${icon}</span>${inHeatwave(s.day) ? '<span class="hw-ic"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 4.5a2 2 0 0 1 4 0v9.2a4 4 0 1 1-4 0z"/><circle cx="12" cy="16.8" r="1.6" fill="currentColor"/><path d="M12 9v6"/></svg></span>' : ''}`;
    }
    this.pauseTag(); // Tempo 0: klares „Pausiert“-Schild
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
    const hour = s.day * 24 + Math.floor((s.frac || 0) * 24 + 1e-8);
    if (this.dayCosts?.state !== s || this.dayCosts.hour !== hour) {
      let costs = 0;
      for (const id of s.unlocked) {
        const sm = g.summary[id]; if (!sm) continue;
        costs += FACILITY[id].rent / 30.4 * g.fx('rent', id);
        if (!sm.tripped) costs += Math.max(0, sm.watt / 1000 * 24 - g.solarKwh(id)) * sm.elec;
      }
      this.dayCosts = { state: s, hour, amount: Math.round(costs) };
    }
    const amount = this.dayCosts.amount;
    // Kontostand: feste Knoten, nur Text und Klasse wechseln – sonst begänne das Aufleuchten (flashCash) alle 200 ms von vorn und bliebe hängen
    const ce = $('#st-cash'); if (!ce.querySelector('.cv')) ce.innerHTML = '<div class="l">Kontostand</div><div class="cash-row"><div class="v cv"></div></div>';
    const cv = ce.querySelector('.cv');
    const whole = Math.abs(this.dCash) < 1 || (this.dCash !== s.cash && Math.abs(this.dCash) < 100);
    const ct = fmtUSD(whole ? Math.sign(this.dCash) * Math.round(Math.abs(this.dCash)) : this.dCash);
    if (cv.textContent !== ct) cv.textContent = ct; cv.classList.toggle('neg', s.cash < 0);
    const put = (id, html) => { const c = (this.topHtml ||= {}); if (c[id] !== html) { c[id] = html; $(id).innerHTML = html; } }; // nur bei Änderung ins DOM (Animationen laufen durch)
    put('#st-nw', `<div class="l">Vermögen</div><div class="v">${fmtUSD(this.dNw)}</div>`);
    $('#st-profit').style.display = bsub || (mOn && s.flags.miningStarted) ? '' : 'none';
    put('#st-profit', `<span class="cost-row"><span class="v${amount ? ' neg' : ''}">${amount ? '−' : ''}${esc(T`${fmtNum(amount, 0)} $`)}</span> <span class="cost-label">${esc(T`/ Tag · Miete + Strom`)}</span>${bsub ? ` <span class="bill-due${ob > 0 ? ' neg' : ''}">· ${esc(bsub)}</span>` : ''}</span>`);
    put('#st-btc', `<div class="l">Bitcoin</div><div class="v">${fmtUSD(btc)} <small class="${ch >= 0 ? 'pos' : 'neg'}">${ch >= 0 ? '▲' : '▼'} ${Math.abs(ch).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %</small></div>`);
    put('#st-hash', `<div class="l">${ALGO_LABEL[shAlgo]} Hashrate</div><div class="v">${fmtHash(sh, shAlgo)}</div>`);
  }

  // Tempo 0 (Taste, Knopf II): „Pausiert“-Schild oben, wie in Cities: Skylines – sonst steht die Zeit, ohne dass man es merkt
  pauseTag() {
    const s = this.g.s, on = s.speed === 0 && !this.paused && !this.sleeping && this.w.mode !== 'map' && !!$('#splash')?.classList.contains('hidden');
    let el = this.pTag; if (!el && !on) return;
    if (!el) { el = this.pTag = h(`<div id="pausetag" class="hidden"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg><span>Pausiert</span></div>`); document.body.append(el); }
    el.classList.toggle('hidden', !on); if (on) el.title = `Weiter mit ${K('halt')}`;
  }
  // Bitcoin-Bestand im HUD: zählt zwischen den Tagesabrechnungen live mit. gross: was alle Geräte schürfen (wie Monitor und Inspektor) –
  // sonst nur, was auf der Börse ankommt (ohne den Auto-Verkauf; für den Live-Zähler)
  btcRate(gross = false) {
    const g = this.g, s = g.s, p = g.price('BTC') || 1; let r = g.coinRates?.()?.BTC; // wie die Börse rechnet (Game.coinRates)
    if (!(r >= 0)) { r = 0; for (const id of s.unlocked) { const sm = g.summary[id]; if (!sm || sm.tripped) continue; for (const a of sm.per.values()) for (const u of a.units || []) if (u.coin === 'BTC' && u.rev > 0) r += (u.rev * sm.throttle) / p; } }
    return gross ? r : r * (1 - (s.autoSell.BTC || 0));
  }
  // Zielhinweis direkt am Objekt: wo der nächste Handgriff wartet
  objMarker() {
    const el = $('#objmark'); if (!el) return;
    const g = this.g, s = g.s, w = this.w; let pos = null, label = '', kind = '', aimed = false, final = false, tdoor = null; // Marker: 1–2 Wörter, nur am echten Ziel
    const play = w.mode === 'play' && !this.paused && !w.cine, where = w.houseWhere?.() || null; // Haus: 'apt' | 'up' | 'low' | 'kel'
    const route = (t, lab, k = 'walk') => { const p = w.houseRoute(t); if (p) { pos = p; label = lab; kind = k; final = (t === 'haustuer' || t === 'parcels') && where === 'up'; } };
    const lying = Object.keys(s.loose || {});
    const monPos = (pr) => [pr.c[0], pr.c[1] + (pr.s?.[1] || 0.4) / 2 + 0.14, pr.c[2]]; // über dem Monitor, nicht mitten auf dem Bildschirm (Kurs, Shop)
    const blk = g.blocker?.() || null, home = where === 'apt' || (!where && w.facId === 'kinder'); // Hindernis der Ziel-Zeile: Marker zeigt dorthin
    const ls = w.room?.letterSpots?.deniz; // Start ohne Handy: erst Deniz' Brief auf dem Schreibtisch
    if (s.letters && !s.letters.deniz && !s.flags.idea && play && (where === 'apt' || (!where && w.facId === 'kinder')) && ls) { pos = [ls[0], ls[1] + 0.06, ls[2]]; label = 'Brief'; kind = 'letter'; aimed = w.aim?.letter === 'deniz'; }
    else if (s.chapter === 0 && play && !s.flags.miningStarted && where) { // Anfang: zu Fuß in den Keller, Teile suchen, wieder hoch zum PC
      if (lying.length && where !== 'kel') route('keller', 'Keller');
      else if (lying.length) {
        const spots = w.room?.looseSpots || {}, here = lying.filter((t) => spots[t]);
        if (here.length) { const cp = w.camera.position, d = (t) => Math.hypot(spots[t][0] - cp.x, spots[t][2] - cp.z) + (w.toScreen(spots[t][0], spots[t][1] + 0.1, spots[t][2]).on ? 0 : 100); const keep = here.includes(this.markLoose) && w.toScreen(spots[this.markLoose][0], spots[this.markLoose][1] + 0.1, spots[this.markLoose][2]).on; const t = keep ? this.markLoose : here.sort((a, b) => d(a) - d(b))[0]; this.markLoose = w.markLoose = t; pos = [spots[t][0], spots[t][1] + 0.1, spots[t][2]]; label = PNAME[t]; kind = 'loose:' + t; aimed = w.aim?.loose === t; }
      } else if (where !== 'apt') route('kinder', 'Wohnung');
      else { const pc = g.facObjects('kinder').find((o) => o.type === 'tower'); if (pc) { pos = [pc.x, 0.78, pc.z]; label = 'Dein PC'; kind = 'pc'; aimed = w.aim?.uid === pc.uid; } }
    } else if (s.chapter === 0 && play && !where && w.facId === 'kinder') { // (ohne Treppenhaus)
      const pc = g.facObjects('kinder').find((o) => o.type === 'tower'); if (pc && !s.flags.miningStarted) { pos = [pc.x, 0.78, pc.z]; label = 'Dein PC'; kind = 'pc'; aimed = w.aim?.uid === pc.uid; }
    }
    if (!pos && play && blk?.kind === 'envelope' && home && w.room?.letterSpots?.papa) { const lp = w.room.letterSpots.papa; pos = [lp[0], lp[1] + 0.06, lp[2]]; label = 'Umschlag'; kind = 'letter:papa'; aimed = w.aim?.letter === 'papa'; } // Papas Startgeld liegt noch auf dem Tisch
    if (!pos && play && (blk?.kind === 'bill' || blk?.kind === 'cut') && home && !g.has('phone')) { const pr = w.room?.props?.find((p) => p.action === 'market'); if (pr) { pos = monPos(pr); label = 'PC'; kind = 'monitor'; aimed = w.aim?.prop === pr; } } // ohne Handy: Rechnung am PC unter „Konto“
    const gl = this.goalLine || '', parcelFirst = !!(where && w.parcelsLying?.()); // Marker folgt der Ziel-Zeile; ein Paket vor der Tür geht vor (Börse/Freischalten können warten)
    if (!pos && play && (where || !this.visiting) && s.flags.miningStarted && gl.includes(' frei · ')) { // neuer Standort frei (Ziel-Zeile): im Haus an der Haustür bzw. Kellertür, sonst am Rolltor/Ausgang
      const fu = FACILITIES.find((f) => g.canUnlock(f.id)), door = this.exitDoor();
      if (fu && where) { if (fu.id === 'keller') { route('keller', fu.short, 'unlock'); final = where === 'low'; tdoor = { kind: 'kellertuer', label: 'Kellertür' }; } else { route('haustuer', fu.short, 'unlock'); tdoor = { kind: 'haustuer', label: 'Haustür' }; } }
      else if (fu && door) { pos = [door.c[0], Math.min(1.7, door.c[1] + 0.5), door.c[2]]; label = fu.short; kind = 'unlock'; aimed = w.aim?.door === door; }
    }
    if (!pos && play && w.carry && (where || home)) { if (where === 'up' || where === 'low') route('kinder', 'Wohnung'); else { const pc = g.facObjects(w.facId).find((o) => o.type === 'tower'), u = w.room?.unpack?.[0]; const at = pc ? [pc.x, 0.78, pc.z] : u && [u.c[0], u.c[1] + u.s[1] / 2 + 0.1, u.c[2]]; if (at) { pos = at; label = 'Auspacken'; kind = 'unpack'; aimed = !!w.aim?.unpack; } } } // Karton in der Hand: zum PC (Auspack-Platz)
    if (!pos && play && !w.carry && (where || home) && g.s.parcels?.length && !w.parcelsLying?.()) { const m = w.dropMarks?.()[0]; if (m) { pos = m.pos; label = 'Paket'; kind = 'parcel'; aimed = w.aim?.parcel === m.id; } } // abgestellter Karton
    if (!pos && play && where && gl === 'Paket holen' && parcelFirst) { route('parcels', 'Paket', 'parcel'); { const q = pos && w.toScreen(...pos); if (q && q.dist < 1.7 && q.on) pos = null; } }
    if (!pos && play && home && gl === 'Abends ins Bett') { const pr = w.room?.props?.find((p) => p.action === 'sleep'); if (pr) { pos = [pr.c[0], pr.c[1] + (pr.s?.[1] || 0.4) / 2 + 0.35, pr.c[2]]; label = 'Bett'; kind = 'bed'; aimed = w.aim?.prop === pr; } }
    if (!pos && play && (home || where) && (gl === 'Grafikkarte einbauen' || gl === 'Stärkeres Netzteil einbauen') && !(home || where === 'up')) route('kinder', 'Wohnung'); // Paket im Treppenhaus/Keller ausgepackt: erst zurück in die Wohnung
    if (!pos && play && (home || where === 'up') && (gl === 'Grafikkarte einbauen' || gl === 'Stärkeres Netzteil einbauen')) { const pc = g.facObjects('kinder').find((o) => o.type === 'tower' && o.parts); if (pc) { pos = [pc.x, 0.78, pc.z]; label = 'Dein PC'; kind = 'pc'; aimed = w.aim?.uid === pc.uid; } }
    const msgMain = !this.shownGoal && !this.goalLesson; // ungelesene Nachricht als Hauptmarker nur, wenn die Ziel-Zeile auf sie wartet (nicht bei „Karte ansehen“ & Co.) – sonst kleines Symbol am Monitor (msgMark)
    if (!pos && play && !where && w.facId === 'werkstatt') { // Werkstatt: Umzugskisten, Papas Miner, Papa selbst (Quest), ohne Handy der PC in Papas Ecke
      const fitsHere = (sid) => { const e = g.stockFind(sid), d = e && PLACEABLE[e.type]; return !!d && g.placeableAllowed(d, 'werkstatt') && g.slotOk('werkstatt', d); }; // volle Werkstatt: kein Dauer-Marker auf Kisten
      const cr = Object.entries(w.papaCrates || {}).filter(([sid]) => fitsHere(sid)), cp = w.camera.position, st = g.papaSt();
      if (cr.length) { const [sid, c] = cr.sort((a, b) => Math.hypot(a[1].position.x - cp.x, a[1].position.z - cp.z) - Math.hypot(b[1].position.x - cp.x, b[1].position.z - cp.z))[0]; pos = [c.position.x, 0.62, c.position.z]; label = 'Kisten'; kind = 'crate:' + sid; aimed = w.aim?.prop?.key === sid; }
      else if ((st === 'psu' || st === 'heat') && w.papaEntry) { const A = w.papaEntry.obj; pos = [A.x, A.y + 0.62, A.z]; label = 'Papas Miner'; kind = 'papaRig'; aimed = w.aim?.prop?.action === 'papaRig'; }
      else if ((st === 'panic' || st === 'proud') && w.people?.userData?.papa) { const pp = w.people.userData.papa.position; pos = [pp.x, 1.95, pp.z]; label = 'Papa'; kind = 'papaTalk'; aimed = w.aim?.prop?.who === 'papa'; }
      else if (msgMain && g.homeOut() && !g.has('phone') && unreadChats(s) > 0) { const pr = w.room?.props?.find((p) => p.label === 'PC-Monitor'); if (pr) { pos = monPos(pr); label = 'Nachricht'; kind = 'monitor'; aimed = w.aim?.prop === pr; } }
    }
    if (!pos && msgMain && play && (where === 'apt' || (!where && w.facId === 'kinder')) && s.flags.miningStarted && !g.has('phone') && unreadChats(s) > 0) { const pr = w.room?.props?.find((p) => p.action === 'market'); if (pr) { pos = monPos(pr); label = 'Nachricht'; kind = 'monitor'; aimed = w.aim?.prop === pr; } } // ohne Handy: Ungelesenes wartet im Messenger am PC
    if (!pos && s.chapter === 0 && play && (where === 'apt' || (!where && w.facId === 'kinder')) && s.flags.miningStarted && s.flags.cpuStart && g.has('build') && !s.flags.gpuOrdered && !s.flags.boughtGpu && !blk) { const pr = w.room?.props?.find((p) => p.action === 'market'); if (pr) { pos = monPos(pr); label = 'Shop'; kind = 'monitor'; aimed = w.aim?.prop === pr; } } // erstes Ziel nach dem Einschalten (Grafikkarte bestellen): der Shop am Monitor
    if (!pos && !parcelFirst && !blk && s.chapter === 0 && play && (where === 'apt' || (!where && w.facId === 'kinder')) && s.flags.miningStarted && g.has('market') && !(s.stats.sold > 0) && (g.lesson() === 'market' || (s.flags.boughtGpu && this.sellWorth()))) { const pr = w.room?.props?.find((p) => p.action === 'market'); if (pr) { pos = monPos(pr); label = 'Börse'; kind = 'monitor'; aimed = w.aim?.prop === pr; } } // nur, wenn die Ziel-Zeile auch „Börse ansehen“ bzw. „Bitcoin verkaufen“ sagt
    if (!pos && play && where && w.parcelsLying?.()) { // Pakete vor der Wohnungstür
      route('parcels', 'Paket', 'parcel'); { const q = pos && w.toScreen(...pos); if (q && q.dist < 1.7 && q.on) pos = null; }
    }
    if (!pos && play && where && this.walkGoal) { // Klick auf Wohnung/Keller oben: Weg zeigen
      const done = this.walkGoal.id === 'keller' ? where === 'kel' : where === 'apt';
      if (done || performance.now() > this.walkGoal.until) this.walkGoal = null; else route(this.walkGoal.id, this.walkGoal.id === 'keller' ? 'Keller' : 'Wohnung');
    }
    this.msgMark(play && kind !== 'monitor' && s.flags.miningStarted && !g.has('phone') && unreadChats(s) > 0 && (home || (!where && w.facId === 'werkstatt' && g.homeOut())));
    const sp = pos && w.toScreen(...pos);
    this.objTarget = sp && sp.dist < 2.0 ? { label, kind, pos, final, door: tdoor } : null;
    if (!sp || aimed || (w.aim && !aimed)) { el.classList.add('hidden'); return; }
    el.classList.toggle('far', sp.dist > 2.2);
    el.classList.remove('hidden'); el.classList.toggle('edge', !sp.on); el.classList.toggle('left', !sp.on && sp.side < 0);
    const scale = uiSkala(), fc = sp.side >= 0 && document.querySelector('#featcards .featcard');
    const fcTop = fc ? fc.getBoundingClientRect().top - 40 * scale : innerHeight;
    const edgeX = Math.min(150 * scale, innerWidth / 2);
    const ex = sp.side < 0 ? edgeX : innerWidth - edgeX;
    const ey = Math.min(innerHeight - 140 * scale, fcTop, Math.max(200 * scale, sp.front ? sp.y : innerHeight * 0.55));
    el.style.transform = sp.on ? `translate(${Math.round(sp.x)}px, ${Math.round(Math.min(sp.y, innerHeight - 120 * scale))}px)` : `translate(${ex}px, ${Math.round(ey)}px)`;
    // nicht mit Meldungen und Lektionskarten überlappen (der Marker scheint sonst durch die Handy-Karte)
    const mr = el.querySelector('.om-in').getBoundingClientRect(); let hit = false; for (const t of document.querySelectorAll('#alarm:not(.hidden), #toasts .toast, #featcards .featcard, .hcard:not(.wait), #tipcard')) { const r = t.getBoundingClientRect(); if (mr.right > r.left - 12 && mr.left < r.right + 12 && mr.bottom > r.top - 12 && mr.top < r.bottom + 12) { hit = true; break; } } el.style.visibility = hit ? 'hidden' : '';
    const t = el.querySelector('.om-t'), full = label; if (t.textContent !== full) t.textContent = full;
  }
  // Kleines Brief-Symbol über dem PC-Monitor: Ungelesenes wartet, ist aber gerade nicht das Ziel (kein Pfeil am Rand)
  msgMark(on) {
    let el = document.getElementById('msgmark'); const w = this.w, pr = on && w.room?.props?.find((p) => p.label === 'PC-Monitor' && (w.facId === 'kinder' || p.home));
    const sp = pr && w.toScreen(pr.c[0], pr.c[1] + (pr.s?.[1] || 0.4) / 2 + 0.12, pr.c[2]);
    if (!sp || !sp.on || sp.dist > 9 || w.aim?.prop === pr) { el?.classList.add('hidden'); return; }
    if (!el) { el = h('<div id="msgmark" class="hidden" title="Neue Nachricht am PC"><svg viewBox="0 0 24 24" width="16" height="16"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 6.5 12 13l8.5-6.5" fill="none" stroke="currentColor" stroke-width="2"/></svg></div>'); document.body.append(el); }
    el.classList.remove('hidden'); el.style.transform = `translate(${Math.round(sp.x)}px, ${Math.round(sp.y)}px)`;
  }
  // Heute schon geschürft, aber noch nicht gutgeschrieben
  pendingBtc() {
    const s = this.g.s; if (!s.flags.miningStarted) return 0;
    const pt = this.g.pendingToday?.('BTC'); if (pt != null) return pt; // abschnittsweise wie die Gutschrift (Ratenwechsel mitten am Tag)
    if (!this.rate || this.rateDay !== s.day) { this.rate = this.btcRate(); this.rateDay = s.day; }
    const f0 = s.mineDay0 === s.day ? s.mineFrac0 || 0 : 0, fa = s.accr?.day === s.day && (s.accr.coin || 'BTC') === 'BTC' ? s.accr.f : 0;
    return (this.rate || 0) * Math.max(0, (s.frac || 0) - Math.max(f0, fa));
  }
  liveWallet() {
    const g = this.g, s = g.s, el = $('#st-wallet'); if (!el) return;
    const on = (!s.feat || s.flags.miningStarted) && !document.getElementById('splash')?.offsetParent;
    el.style.display = on ? '' : 'none'; document.body.classList.toggle('has-wallet', on); document.body.classList.toggle('showrun', !!this.showRun); if (!on) return;
    if (!(s.stats.sold > 0) && g.has('market')) { const sw = this.sellWorth(); if (sw !== this.swLast) { this.swLast = sw; this.goals(); this.mk?.renderAct?.(); } } // erster Verkauf lohnt sich jetzt: Ziel-Zeile, Marker und Börse sofort, nicht erst am nächsten Tag
    if (this.rateDay !== s.day || !this.rateT || performance.now() - this.rateT > 1000) { this.rate = this.btcRate(); this.rateG = this.btcRate(true); this.rateDay = s.day; this.rateT = performance.now(); }
    const w = s.wallet.BTC, live = (g.coinsHeld ? g.coinsHeld('BTC') : w.ex + w.cold) + this.pendingBtc(), usd = live * g.price('BTC'), rate = s.flags.miningStarted ? this.rateG || 0 : 0; // Bruttozahl wie Monitor und Inspektor
    const as = Math.round((s.autoSell?.BTC || 0) * 100), tip = rate > 0 && as > 0 && g.has('autosell') ? `davon ${as} % Auto-Verkauf` : '';
    if (!el.querySelector('.wv')) el.innerHTML = '<div class="v"><span class="cn">₿</span> <span class="wv"></span></div><div class="l"><span class="wu"></span><span class="wr"> · <span class="pos wrate"></span></span></div>'; // feste Knoten, nur der Text wechselt (sonst startet jede Animation 10× pro Sekunde neu)
    const put = (sel, t) => { const e = el.querySelector(sel); if (e && e.textContent !== t) e.textContent = t; };
    put('.wv', fmtCoin(live)); put('.wu', usd < 0.01 ? '< 1 Cent' : `≈ ${fmtUSD(usd)}`); put('.wrate', `+${fmtCoin(rate)} BTC/Tag`); { const wr = el.querySelector('.wr'), d = rate > 0 ? '' : 'none'; if (wr && wr.style.display !== d) wr.style.display = d; } // Ertrag als Coins, am Bestand – nicht am Kontostand
    if (el.title) el.title = ''; // Auto-Verkaufs-Anteil steht im Tooltip (ui/tipps.js hudTips)
    const pl = document.getElementById('pcb-live'); if (pl) { const boot = performance.now() < (this.bootUntil || 0), pb = this.pendingBtc() + (w.ex + w.cold - (this.btcAtStart ?? 0)); const t2 = boot ? 'Fährt hoch …' : '₿ ' + fmtCoin(Math.max(0, pb)); if (pl.textContent !== t2) pl.textContent = t2; pl.parentElement?.classList.toggle('booting', boot); const lb = pl.parentElement?.querySelector('.lab'), l2 = boot ? 'Gleich geht’s los' : 'Schon geschürft'; if (lb && lb.textContent !== l2) lb.textContent = l2; } // dieselben gültigen Stellen wie oben (₿ 0,000361), nach dem kurzen Hochfahren
  }
  bumpWallet() { const el = $('#st-wallet'); if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

  // ---------- Sprünge feiern: Einbau, Aufstellen, Geräte aus dem Paket ----------
  // Leistung je Rechenverfahren ohne Sicherung und Drosselung: ändert sich nur durch Einbau, Aufstellen, Reparatur, An/Aus
  hashCap() { const g = this.g, o = {}; for (const id of g.s.unlocked || []) { const hb = g.summary[id]?.hashByAlgo; if (hb) for (const [a, v] of Object.entries(hb)) o[a] = (o[a] || 0) + v; } return o; }
  devClass(id) { const d = PLACEABLE[id]; if (!d) return null; if (d.kind === 'rig') return id === 'tower' ? null : 'rig'; if (id === 'container') return 'container'; if (d.kind !== 'device' || d.look === 'usb') return null; return d.look === 'fpga' ? 'fpga' : 'asic'; }
  clsCount() { const g = this.g, n = {}; for (const id of g.s.unlocked || []) for (const o of g.s.fac[id]?.objects || []) { const c = this.devClass(o.type); if (c) n[c] = (n[c] || 0) + 1; for (const it of o.items || []) { const ci = it?.id && this.devClass(it.id); if (ci) n[ci] = (n[ci] || 0) + 1; } } return n; }
  // Basis zum Vergleichen: nach jeder Änderung und jeden Tag neu (Schwierigkeit, Ausfälle); best = höchste Leistung bisher (Reparatur oder Wieder-Einschalten ist kein Sprung)
  jumpBase() { const g = this.g; if (!g.s.flags?.miningStarted) { this.jb = null; return; } const h = this.hashCap(), best = { ...(this.jb?.best || {}) }; for (const [a, v] of Object.entries(h)) best[a] = Math.max(best[a] || 0, v); this.jb = { rev: g.dailyProfit().rev, coins: { ...g.coinRates() }, best, cls: this.clsCount() }; }
  jumpCheck() {
    const g = this.g, s = g.s, b = this.jb; if (!s.flags?.miningStarted) { this.jb = null; return; }
    if (!b) { this.jumpBase(); return; }
    const mine = performance.now() - (this.inputAt || 0) < 3000; // nur, was der Spieler gerade selbst getan hat – kein Robi, nichts im Hintergrund
    const h = this.hashCap(), rev = g.dailyProfit().rev, coins = g.coinRates(), cls = this.clsCount(), seen = (s.flags.seenCls ||= {});
    let ratio = 0, ra = null; for (const [a, v] of Object.entries(h)) { const p = b.best[a] || 0; if (p > 0 && v >= 3 * p && v / p > ratio) { ratio = v / p; ra = a; } }
    const fresh = Object.keys(cls).filter((c) => cls[c] > (b.cls[c] || 0) && !(b.cls[c] > 0) && !seen[c]);
    for (const c of Object.keys(cls)) if (b.cls[c] > 0 && !seen[c]) seen[c] = s.day || 1; // alte Stände: was es schon gab, ist nicht neu
    this.jumpBase();
    if (!mine) return;
    const up = Object.entries(coins).filter(([k, v]) => v - (b.coins[k] || 0) > 1e-12 * Math.max(1, v)), dc = Object.keys({ ...coins, ...b.coins }).reduce((x, k) => x + ((coins[k] || 0) - (b.coins[k] || 0)) * (g.price(k) || 0), 0), dr = up.length ? dc : rev - b.rev; // Coins × Kurs wie im Inspektor und Shop (revenueNow) – dieselbe Zahl überall
    if (up.length || dr > 0.005) {
      const fly = up.length === 1 ? `+${fmtCoin(up[0][1] - (b.coins[up[0][0]] || 0))} ${up[0][0]}/Tag` : `+${fmtUSD(dr)}/Tag`;
      this.jumpFly(fly); const e = $('#st-wallet'); e.classList.remove('rise'); void e.offsetWidth; e.classList.add('rise'); clearTimeout(e._rt); e._rt = setTimeout(() => e.classList.remove('rise'), 1600);
    }
    const rt = ratio ? `${ratio >= 10 ? Math.round(ratio).toLocaleString('de-DE') : fmtNum(ratio, 1)}× so schnell` : '';
    if (fresh.length) { const c = fresh[0]; seen[c] = s.day || 1; this.classCard(c, rt); return; } // erstes Gerät dieser Klasse: Karte statt Toast (nicht beides)
    if (ratio) { const msg = `<b>${fmtHash(h[ra], ra)}</b> – ${rt}!`; setTimeout(() => this.jumpToast(msg), 0); }
  }
  jumpToast(msg) { // eine Meldung statt zwei: der Einbau-Toast, der im selben Klick kam, wird zur zweiten Zeile
    const now = performance.now(), mate = [...$('#toasts').children].reverse().find((e) => now - (e._t || 0) < 400 && e.classList.contains('good') && /eingebaut/i.test(e.textContent));
    let sub = ''; if (mate) { sub = `<br><span class="tsub">${mate.innerHTML}</span>`; mate.remove(); }
    this.audio?.jump?.(); this.toast(msg + sub, 'good', 5500);
  }
  jumpFly(text, kind = 'jumpfly') {
    this.jumpNumber?.remove();
    clearTimeout(this.jumpNumberT);
    const row = $('#st-cash .cash-row'); if (!row) return;
    const el = h(`<span class="${kind}">${esc(text)}</span>`); row.append(el);
    this.jumpNumber = el; this.jumpNumberT = setTimeout(() => { el.remove(); this.jumpNumber = null; }, 1900);
  }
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
  }

  // ---------- Standorte ----------
  // Was zeigt die Standort-Leiste schon? Platz erst mit „Mehr PCs“, Strom mit Opas Nachricht (Firma) oder sobald er nach Zähler zählt, °C mit dem Wärmebild
  siteBits(fid) { const g = this.g; return { plc: g.has('rigs'), pw: g.has('company') || g.elecPrice(fid) > 0, temp: g.has('heat') }; }
  sites() {
    const el = $('#sites'); el.innerHTML = '';
    const g = this.g;
    for (const f of FACILITIES) {
      const un = g.s.unlocked.includes(f.id);
      if (g.siteGone(f.id)) continue; // gekündigte Wohnung
      const sm = g.summary[f.id] || (un ? g.facSummary(f.id) : null);
      if (!un) {
        if (g.canUnlock(f.id)) { const b = h(`<div class="site" title="Freischalten"><div class="n">${f.short}</div><div class="m">${f.cost > 0 ? `${this.money(f.cost)} · ` : ''}freischalten</div></div>`); b.onclick = () => this.company(); el.append(b); }
        continue; // gesperrte Standorte nicht ankündigen
      }
      const kw = sm.watt / 1000, cap = sm.capKw, ci = this.capInfo(f.id), sb = this.siteBits(f.id);
      const caps = `${sb.plc ? `<span class="cp ${ci.c.used >= ci.c.max ? 'full' : ''}" title="Stellplätze für Rigs, Miner und Regale"><em>Platz</em> ${ci.plc}<i><b style="width:${ci.sp}%"></b></i></span>` : ''}${sb.pw || sm.circuits.length > 1 ? `<span class="cp power-load ${ci.pp >= 90 ? 'full' : ''}" title="Last am Stromanschluss"><em>Strom</em> ${ci.pw}<i><b style="width:${ci.pp}%"></b></i></span>` : ''}${circuitLoad(sm)}`;
      const b = h(`<div class="site ${g.s.current === f.id ? 'on' : ''}" data-fac="${f.id}"><div class="n">${esc(f.id === g.s.current ? (this.w.locationName() ?? f.short) : f.short)} ${g.s.fac[f.id].mothball ? '<b class="moth">· eingemottet</b>' : ''}${stromBadge(g, f.id)}</div>
        ${sb.temp ? `<div class="m" title="${kw < 10 ? kw.toFixed(2) : kw.toFixed(0)} / ${cap} kW"><span class="site-temp">${siteTemperatureText(sm)}</span></div>` : ''}
        ${caps ? `<div class="caps">${caps}</div>` : ''}</div>`);
      b.onclick = () => { if (g.s.current !== f.id) this.goSite(f.id); };
      el.append(b);
    }
    updateBetriebHUD(this, el);
    const hb = h(`<div class="site ${this.w.heatMode ? 'on' : ''}" title="Wärmebild ein/aus (Taste ${KH('heat')})"><div class="n">Wärmebild</div><div class="m">Taste ${KH('heat')}</div></div>`);
    hb.onclick = () => this.toggleHeat(); if (g.has('heat')) el.append(hb);
    const br = g.brokenIn(g.s.current);
    if (br.n) { const b = h(`<div class="site fix" title="Alle defekten Geräte hier reparieren"><div class="n">${br.n} defekt</div><div class="m">Alle reparieren: ${fmtUSD(br.c)}</div></div>`); b.onclick = () => { const n = g.repairAll(g.s.current); this.toast(n ? `${n} ${n === 1 ? 'Gerät' : 'Geräte'} repariert` : 'Nicht genug Geld.', n ? 'good' : 'bad'); this.sites(); }; el.append(b); }
  }
  // Standort wählen (Leiste oben, Firma, Haustür): Wohnung ↔ Keller geht man zu Fuß, alles andere per Überblendung
  goSite(id) {
    const w = this.w, home = id === 'kinder' || id === 'keller';
    if (home && w.hoff) { // schon im Haus: zu Fuß, auch aus der Karte heraus (kein Teleport im Haus)
      if (w.empire) { w.hideEmpire(); this.pause(false); w.setMode('play'); }
      this.resume(); this.walkGoal = { id, until: performance.now() + 90000 };
      this.toast(id === 'keller' ? 'Zu Fuß: raus in den Flur, die Kellertreppe runter.' : 'Zu Fuß: die Kellertreppe hoch.', 'info', 3800);
      return;
    }
    this.switchSite(id, { arrive: true, quiet: id === 'keller' });
    if (id === 'keller') { this.walkGoal = { id, until: performance.now() + 90000 }; this.toast('Zu Hause an der Haustür. Zum Keller geht es die Treppe runter.', 'info', 3800); } // Ankunft an der Haustür wie bei der Wohnung
  }
  // opt.arrive: Ankunft von einem anderen Standort – zu Hause beginnt man im Hausflur an der Haustür
  switchSite(id, opt = {}) {
    this.fade();
    const fromMap = !!this.w.empire; if (fromMap) this.w.hideEmpire(false); // Raum wird gleich ohnehin neu geladen
    const wasHouse = !!this.w.hoff && !fromMap;
    this.g.s.current = id; this.visiting = null; document.body.classList.remove('visiting'); this.walkGoal = null;
    this.w.loadFacility(id, { at: opt.bed ? 'bed' : opt.arrive && (id === 'kinder' || id === 'keller') && !wasHouse ? 'haustuer' : null }); // bed: am Feldbett aufwachen (nach dem Umzug)
    if (fromMap) { this.pause(false); this.w.setMode('play'); }
    if (this.inspUid) { this.inspUid = null; $('#inspector').classList.add('hidden'); }
    this.refresh(); if (!opt.quiet) this.toast(`${esc(FACILITY[id].name)} – ${esc(FACILITY[id].place)}`, 'info location-toast', 3000);
  }
  fade() { const f = $('#fade'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }

  // ---------- Shop (Baumenü) ----------
  // Paket-Modus (Game.parcelMode, neue Spiele bis zur Werkstatt): die Kaufknöpfe bestellen – geliefert wird am nächsten Morgen als Paket vor die
  // Wohnungstür. Oben stehen Lieferstatus und der Bestand „Ausgepackt – zum Aufstellen“ (aufstellen kostet nichts mehr).
  build(force = false) {
    const el = $('#build'), g = this.g, fac = g.s.current, pm = g.parcelMode();
    if (!force && el.childElementCount) return;
    const previous = el.querySelector('.items'), scroll = previous?.scrollTop || 0;
    this.lastBuildDay = g.s.day;
    el.innerHTML = '';
    const head = h(`<div class="bhead"><h2>Shop${pm ? '<span class="bsub">Online-Shop · Lieferung morgen vor deine Wohnungstür</span>' : ''}</h2><button class="modal-x" title="Schließen (${KH('build')})">✕</button></div>`); head.querySelector('button').onclick = () => this.resume(); const cs = this.capStrip(fac); if (cs) head.lastElementChild.before(cs); el.append(head);
    const cats = h('<div class="cats"></div>');
    const shopItems = (cat) => g.shopList(cat, fac).filter(it => !g.skillLock(it));
    const catOk = (c) => c.id === 'parts' ?
      (g.has('rigs') ? ['gpu', 'cpu', 'mobo', 'psu'] : g.s.flags.cpuStart ? ['gpu'] : []).some(type => g.partList(type).length) :
      (c.id !== 'rigs' || g.has('rigs')) && (c.id !== 'cool' || g.has('heat')) && (c.id !== 'decor' || this.decorOk()) && shopItems(c.id).length > 0;
    if (!(this.cat === 'used' && ekUsedOk(g)) && !CATEGORIES.some((c) => c.id === this.cat && catOk(c))) this.cat = (CATEGORIES.find((c) => c.id === this.catPick && catOk(c)) || CATEGORIES.find(catOk) || CATEGORIES[0]).id; // die zuletzt gewählte Rubrik bleibt gemerkt, auch wenn sie kurz fehlt
    for (const c of CATEGORIES.filter(catOk)) { const b = h(`<button class="${this.cat === c.id ? 'on' : ''}"><span class="ic">${c.icon}</span>${c.name}</button>`); b.onclick = () => { this.cat = this.catPick = c.id; this.build(true); }; cats.append(b); }
    ekCat(this, cats); // Reiter „Gebraucht“ (Gebrauchtmarkt, src/ui/einkauf.js)
    el.append(cats);
    const list = h('<div class="items"></div>');
    list.dataset.cat = this.cat;
    const showList = () => {
      el.append(list);
      if (previous?.dataset.cat === this.cat) list.scrollTop = scroll;
    };
    this.shopOffer(list);
    this.shopTop(list, fac); // Lieferstatus und Ausgepacktes – in allen Rubriken oben
    ekTop(this, list); // Lager und Vorbestellungen (src/ui/einkauf.js)
    this.mk?.shopExtra?.(list); // Handy (nach Deniz' Tipp, market.js)
    if (this.cat === 'used') { el.style.setProperty('--cols', 3); ekUsedView(this, list, fac); showList(); return; } // Gebrauchtmarkt (src/ui/einkauf.js)
    if (this.cat === 'parts') { el.style.setProperty('--cols', 3); this.partsView(list); showList(); return; }
    const items = shopItems(this.cat).sort((a, b) => b.releaseDay - a.releaseDay);
    if (this.cat === 'rigs') { const kb = this.kitsBar(fac); if (kb) list.append(kb); }
    if (this.cat === 'rigs' && g.s.lastBuild) { const lb = this.lastBuildCard(fac); if (lb) list.append(lb); }
    if (this.cat === 'rigs') { const tb = ekTplBox(this, fac); if (tb) list.append(tb); } // Vorlagen und Serie (src/ui/einkauf.js)
    el.style.setProperty('--cols', list.querySelector('.unpack, .shipbar, .ekbar, .ekbox') ? 3 : Math.max(1, Math.min(3, items.length)));
    if (!items.length) list.append(h('<div class="empty">Noch nichts da.</div>'));
    for (const it of items) {
      if (it.kind === 'rig') { list.append(this.rigCard(it, fac)); continue; }
      const price = g.itemPrice(it); const isNew = g.s.day - it.releaseDay < 120;
      const hy = stromHydro(g, it, fac), hyNo = hy.no; // Hydro-Miner: frei stehend mit Trockenkühler (Nr. 39), sonst Rack/Container
      let s = esc(it.desc || '');
      if (it.kind === 'device') { const of = g.devOffer(it, fac); s = `${fmtHash(it.hash, it.algo)} · ${fmtWatt(it.watt)} · ${ALGO_LABEL[it.algo]}<br/>≈ <b class="${of.net >= 0 ? 'pos' : 'neg'}">${of.net >= 0 ? '+' : ''}${fmtUSD(of.net)}/Tag</b> hier · ${this.roiText(of.roi)}${esc(hy.tag)}`; }
      if (it.kind === 'cooling') s = esc(stromCool(g, it, fac)) || `Kühlt ${fmtWatt(it.cool)} · verbraucht ${fmtWatt(it.watt)}`; // Fensterabluft, Trockenkühler
      if (it.kind === 'holder') s = `${esc(it.desc)}<br/><span class="rc-dim">${g.slotUnits(it, fac) > 1 ? g.slotUnits(it, fac) + ' Plätze' : '1 Stellplatz'} für ${it.slots} Geräte</span>`;
      if (it.kind === 'device' && g.facTier(fac) >= 1 && !it.hydro) s += `<br/><span class="rc-dim">Tipp: im Regal teilen sich 8 Miner einen Stellplatz</span>`;
      const left = g.stockLeft(it), sold = left === 0; if (left !== Infinity) s += `<br/><span class="stock ${sold ? 'neg' : ''}">${sold ? 'Kontingent: ' + esc(g.stockText(it)) : `Kontingent: noch ${left} Stück diesen Monat`}</span>`;
      if ((it.kind === 'device' || it.kind === 'holder') && g.slotOk(fac, it) && g.rentStart(fac) > 0) s += `<br/><b class="rc-warn">${this.rentNote(fac)}</b>`; // erstes Gerät am Miet-Standort
      const noSlot = pm ? !g.orderRoomOk(it) : !g.slotOk(fac, it); if (noSlot) s += `<br/><span class="stock neg">${pm && g.pendingSlots() ? 'Kein Platz mehr – Bestelltes belegt die letzten Plätze' : g.slotsUsed(fac) >= g.slotsMax(fac) ? `Alle ${g.slotsMax(fac)} Plätze belegt` : 'Zu wenig Platz frei'}</span>`;
      const card = h(`<div class="item ${price > g.s.cash || hyNo || noSlot ? 'dis' : ''}" data-price="${price}" data-id="${it.id}" ${hyNo ? 'data-hydro="1"' : ''} ${noSlot ? 'data-full="1"' : ''}><div class="t"><span>${esc(it.name)}${isNew ? '<span class="new">NEU</span>' : ''}</span><span class="p">${this.money(price)}</span></div><div class="s">${s}</div><div class="miss">${this.missText(price)}</div><button class="btn small primary place" ${price > g.s.cash || hyNo ? 'disabled' : ''}>${this.buyLabel(price)}</button></div>`);
      try { const url = this.w.thumbnail(it.id); if (url) card.prepend(h(`<div class="thumb"><img alt="" src="${url}"/></div>`)); } catch (e) { /* ohne Vorschau weiter */ }
      if (sold) { card.dataset.sold = '1'; card.classList.add('dis'); card.querySelector('.place').disabled = true; card.addEventListener('click', (e) => { e.stopImmediatePropagation(); this.toast(`${it.name}: ${g.stockText(it)}`, 'bad'); }); }
      card.onclick = () => {
        if (hyNo) { this.toast(hy.why, 'bad'); return; }
        if (g.parcelMode()) { this.orderItem(it); return; }
        if (!g.slotOk(fac, it)) { this.toast('Kein Platz mehr – Zeit für einen größeren Standort.', 'bad'); return; }
        if (g.itemPrice(it) > g.s.cash) { this.toast('Nicht genug Geld.', 'bad'); return; } // Preis von heute, nicht vom Öffnen
        this.resume(); this.w.startPlacement(it.id);
      };
      ekDevRow(this, card, it, fac, noSlot); // Vorbestellen, FPGA-Bausatz, „Ins Lager“ (src/ui/einkauf.js)
      list.append(card);
    }
    showList();
  }
  // Deko im Shop erst mit einem Grund (Mamas Nachricht), alte Stände ohne Anlernen wie bisher
  decorOk() { const s = this.g.s; return !s.flags?.tutor || s.chapter >= 2 || s.messages.some((m) => m.id === 'mDeko'); }
  // Kaufknopf: im Paket-Modus „Bestellen · X $“, sonst „Platzieren · X $“
  buyLabel(price, verb = null) { return `${verb || (this.g.parcelMode() ? 'Bestellen' : 'Platzieren')} · ${this.money(price)}`; }
  parcelLabel(p) {
    const count = /^(\d+) Teile$/.exec(p?.label)?.[1];
    return count && p.items?.some(it => it.k === 'place' || it.k === 'dev') ? T`${count} Sachen` : p?.label || '';
  }
  shopOffer(list) {
    if (!list) return;
    const g = this.g, offer = g.wsOffer(), card = list.querySelector('.shop-offer');
    if (!offer) { card?.remove(); return; }
    const event = g.s.ev.open, days = event.until - g.s.day;
    const left = days > 1 ? T`noch ${days} Tage` : days === 1 ? T`noch 1 Tag` : T`endet heute`;
    const label = T`Herr Lindqvist: ${offer.n}× ${PLACEABLE[offer.id].name} · ${this.money(offer.price)} statt ${this.money(offer.unit * offer.n)} · ${left}`;
    if (card) { if (card.firstElementChild.textContent !== label) card.firstElementChild.textContent = label; return; }
    const tile = h(`<div class="shop-offer"><span>${esc(label)}</span><button class="btn small primary">${T`Ansehen`}</button></div>`);
    tile.querySelector('button').onclick = () => {
      if (!g.wsOffer()) { this.shopOffer(list); return; }
      this.resume(); this.evSnooze = null; this.eventCard(); this.evPill();
    };
    list.prepend(tile);
  }
  // Shop oben: was unterwegs ist, was vor der Tür liegt, und der Bestand „Ausgepackt – zum Aufstellen“
  shopTop(list, fac) {
    const g = this.g, s = g.s, groups = g.stockGroups(), parcels = s.parcels || [], orders = s.orders || [];
    if (g.parcelMode() || parcels.length || orders.length) {
      const items = orders.flatMap(o => o.items), n = items.reduce((a, it) => a + (it.k === 'place' ? 1 : it.n || 1), 0);
      const noun = items.some(it => it.k !== 'part') ? 'Sachen' : 'Teilen', bits = [];
      if (orders.length) bits.push(`${orders.length === 1 ? 'Ein Paket' : `${orders.length} Pakete`}${n > orders.length ? ` mit ${n} ${noun}` : ''} unterwegs – kommt morgen früh`);
      if (parcels.length) bits.push(`<b>${parcels.length === 1 ? 'Ein Paket' : `${parcels.length} Pakete`} vor der Wohnungstür</b>${parcels.length === 1 ? ` · ${esc(this.parcelLabel(parcels[0]))}` : ''}`);
      const bar = h(`<div class="shipbar"${bits.length ? '' : ' hidden'}>${PKG_SVG}<span>${bits.map(bit => `<span>${bit}</span>`).join('')}</span></div>`);
      if (parcels.length && !this.w.syncParcels) { const b = h('<button class="btn small primary">Reinholen</button>'); b.onclick = (e) => { e.stopPropagation(); for (const p of [...parcels]) this.pickParcel(p.id); }; bar.append(b); } // Welt ohne Paket-Kartons: hier hereinholen
      list.append(bar);
    }
    if (!groups.length) return;
    const total = groups.reduce((a, x) => a + x.n, 0), box = h(`<div class="unpack"><div class="up-h">Ausgepackt <span>${total} Stück</span></div><div class="up-row"></div></div>`), row = box.querySelector('.up-row');
    for (const gr of groups) {
      const e = gr.e, def = PLACEABLE[e.type], ok = g.placeableAllowed(def, fac), full = !g.slotOk(fac, def);
      const w = def.kind === 'rig' ? (e.parts && g.partIds({ type: e.type, parts: e.parts }).length ? g.rigWatt({ type: e.type, parts: e.parts }) : 0) : def.watt || 0, warn = ok && !full ? this.rigWarn(fac, def, w) : '';
      const sub = !ok ? `Passt nicht in ${esc(FACILITY[fac].short)}` : full ? 'Hier ist kein Platz mehr' : e.moved ? stockFrom(e) || 'Umzugskiste aus der Wohnung' : e.kit ? 'Bausatz – Teile liegen im Lager' : e.ready ? `Fertig bestückt · ${e.parts?.gpus?.length || 0}× ${esc(PART[e.parts?.gpus?.[0]]?.name || 'ohne Karte')}` : def.kind === 'rig' ? 'Leeres Gehäuse' : def.kind === 'cooling' ? `Kühlt ${fmtWatt(def.cool)}` : def.kind === 'holder' ? `${e.items?.length || 0} / ${def.slots} Geräte` : def.kind === 'device' ? fmtHash(def.hash, def.algo) : 'Deko';
      const c = h(`<div class="up-card ${ok && !full ? '' : 'dis'}"><div class="up-th"></div><div class="up-t"><b>${esc(g.stockName(e))}${gr.n > 1 ? ` <em>×${gr.n}</em>` : ''}</b><span>${sub}</span>${warn ? `<span class="rc-warn">${esc(warn)}</span>` : ''}</div><button class="btn small primary" ${ok && !full ? '' : 'disabled'}>Aufstellen</button></div>`);
      try { const url = this.w.thumbnail(e.type); if (url) c.querySelector('.up-th').append(h(`<img alt="" src="${url}"/>`)); } catch (err) { /* ohne Vorschau */ }
      c.querySelector('button').onclick = (ev) => { ev.stopPropagation(); this.placeFromStock(gr.key); };
      ekStockCard(this, c, gr); // FPGA-Bausatz: erst löten (src/ui/einkauf.js)
      row.append(c);
    }
    list.append(box);
  }
  // Ausgepacktes aufstellen: Platzier-Modus wie beim Kaufen, aber gratis (Game.placeStock über main.js onPlace)
  placeFromStock(key) {
    const g = this.g, e = g.stockFind(key); if (!e) return; const def = PLACEABLE[e.type], fac = g.s.current;
    if (!g.placeableAllowed(def, fac)) { this.toast(`${esc(def.name)} passt nicht in ${esc(FACILITY[fac].short)}.`, 'bad'); return; }
    if (!g.slotOk(fac, def)) { this.toast('Hier ist kein Platz mehr.', 'bad'); return; }
    this.resume(); this.w.startPlacement(e.type, null, { type: e.type, rot: 0, coin: e.coin || 'auto', parts: e.parts, items: e.items, stock: g.stockKey(e) });
  }
  // Paket vor der Wohnungstür aufheben (world.onParcel)
  pickParcel(id) {
    const g = this.g, stock = new Set(g.s.unpacked);
    const r = g.pickupParcel(id); if (!r) return null;
    this.audio?.install?.();
    const names = r.names.slice(0, 2).join(', ') + (r.names.length > 2 ? ' …' : '');
    this.goals();
    const added = g.s.unpacked.filter(e => !stock.has(e)), fac = g.s.current;
    const fits = (e, id) => !e.fkit && g.placeableAllowed(PLACEABLE[e.type], id) && g.slotOk(id, PLACEABLE[e.type]);
    const sites = r.place ? g.liveSites() : [], other = sites.find(site => site !== fac && added.some(e => fits(e, site)));
    const next = added.some(e => fits(e, fac) && g.stockKey(e) === this.goalPlace) ? T`Jetzt aufstellen` :
      g.has('build') && added.some(e => fits(e, fac)) ? T`Im Shop: Aufstellen` :
      g.has('build') && added.some(e => e.fkit) ? T`Im Shop: Bausatz löten` :
      other ? T`Aufstellen: ${FACILITY[other].short}` :
      r.parts ? T`Teile am PC einbauen` : r.place ? (sites.some(site => added.some(e => g.placeableAllowed(PLACEABLE[e.type], site))) ?
        T`Erst Platz schaffen` : T`Passenden Standort freischalten`) : '';
    this.toast(`<b>Ausgepackt:</b> ${esc(names)}${next ? ` · ${esc(next)}` : ''}`, 'good', 4500);
    return r;
  }
  // Bestellt (Toast) – mit Hinweis auf die Lieferung
  ordered(what) { this.audio?.buy?.(); this.toast(`<b>Bestellt:</b> ${esc(what)} – kommt morgen früh`, 'good', 4000); this.goals(); }
  orderItem(it) {
    const g = this.g, why = g.orderWhy(it); if (why) { this.toast(`${esc(why)}.`, 'bad'); return false; }
    if (!g.orderPlace(it.id)) { this.toast(`${esc(g.orderWhy(PLACEABLE[it.id]) || 'Bestellen ging nicht')}.`, 'bad'); return false; }
    this.ordered(it.name); return true;
  }
  // Monitor in der Wohnung: Online-Shop oder Börse (die Börse ist der Desktop, oben ein Knopf „Shop“ – Market.atPc)
  openShop() { if (!document.body.classList.contains('show-build')) this.toggleBuild(); }

  // ---------- Ego-Steuerung: Panels öffnen/schließen ----------
  anyPanelOpen() { return !$('#modal').classList.contains('hidden') || !!this.inspUid || document.body.classList.contains('show-build'); }
  openUI() { this.pause(false); if (this.w.mode === 'play') this.w.setMode('ui'); }
  stickyModal() { return !$('#modal').classList.contains('hidden') && ['story', 'won', 'year', 'intro'].includes(this.modalKind); }
  resume() {
    this.pause(false);
    if (this.mk?.where) this.mk.left(); // Browser „Shop | Börse“ sofort zu, nicht erst im nächsten Bild (echtes Chrome unter Last: Bild kam Sekunden später, das Fenster stand im Spiel)
    if (!$('#modal').classList.contains('hidden') && this.modalKind === 'event' && this.g.s.ev?.open) this.evSnooze = this.g.s.ev.open.key; // ESC = später entscheiden
    if (!$('#modal').classList.contains('hidden')) { this.modalKind = null; document.body.dataset.modal = ''; $('#modal').classList.add('hidden'); this.onModalClose?.(); this.onModalClose = null; }
    this.modalBack = null; document.body.classList.remove('show-build', 'show-goals'); this.dock();
    if (this.inspUid) { this.inspUid = null; $('#inspector').classList.add('hidden'); this.w.select(null); }
    this.w.focusObject?.(null); this.pickType = null; this.showRun = false; this.w.ghostPart?.(null);
    const hadLv = !!this.lvQ;
    if (this.lvQ) { const [k, lv] = this.lvQ; this.lvQ = null; this.lvBusy = true; setTimeout(() => this.levelUp(k, lv), 2600); }
    this.osWiz = null; // Installer bricht mit dem Schließen des Inspektors ab
    this.flushMsgs?.(hadLv ? 7200 : 3000); this.keysHint(); this.evPill();
    if (this.w.mode === 'ui' || this.w.mode === 'play') this.w.setMode('play');
  }
  // Pause → „Hauptmenü“: speichern, dann neu laden – dort Weiterspielen oder Neues Spiel
  toTitle() { if (!this.g.save()) { this.toast('Speichern fehlgeschlagen – bleib lieber hier.', 'bad', 3000); return; } location.reload(); }
  pause(on) {
    if (!on) { this.settings?.pauseOff?.(); this.tipps?.helpOff(); } // Pause zu: die Einstellungen und die Hilfe darüber auch
    if (on) this.psSync(true); // Kurzschalter: Stand und Sichtbarkeit (Tagesbilanz und Jahresrückblick erst, wenn man die Karte einmal gesehen hat)
    if (on && !this.paused) this.pausedAt = performance.now();
    this.paused = on; this.w.paused = on; // Welt: keine Bewegung/Spieltasten in der Pause
    $('#pause').classList.toggle('hidden', !on);
    if (on) { $('#clickhint').classList.add('hidden'); this.prompt(null); }
  }
  // Neues Spiel / Laden: UI-Zustand aus der alten Sitzung verwerfen
  resetSession() {
    this.marketCoin = 'BTC'; this.trade = null; this.lastSpeed = null; this.evSnooze = null; this.delArmed = null;
    clearTimeout(this.jumpNumberT); this.jumpNumber?.remove(); this.jumpNumber = null;
    clearTimeout(this.featT); this.featQ = []; this.msgQ = []; this.xpQ = []; this.lvQ = null; this.lvBusy = false; $('#featcards').innerHTML = '';
    this.osWiz = null; this.mg?.cancel(); this.skView = null; // Fähigkeiten: Installer, Mini-Spiel, Baum-Ansicht
    clearTimeout(this.instT); this.installing = false; this.afterSnap = null; this.showRun = false; this.pickType = null; this.rate = 0; this.rateDay = null;
    this.visiting = null; this.walkGoal = null; this.lampHinted = false; this.idea0 = null; this.ideaRead = null; this.ideaSteps0 = 0; this.steps = 0; this.ringOff = null; this.phoneChat = null; this.pcMsgAt = 0; document.body.classList.remove('visiting', 'show-build', 'show-goals');
    if (this.w.heatMode) this.w.toggleHeat(false);
    if (this.inspUid) { this.inspUid = null; $('#inspector').classList.add('hidden'); this.w.select(null); }
    this.w.focusObject?.(null); this.w.ghostPart?.(null); this.pause(false);
    clearTimeout(this.lesT); this.lesT = setTimeout(() => this.restoreLesson(), 1500); // geladen mitten in einer Lektion: die Karte kommt wieder
  }
  openInspector(uid) { this.g.learned?.('inspect'); this.openedAt = performance.now(); if (!this.g.s.flags.seenPc) { this.g.s.flags.seenPc = true; this.g.checkGoals?.(); } this.w.select(uid); this.openUI(); }
  flashCash(u) { const el = $('#st-cash'); if (!el) return; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); clearTimeout(this.flashT); this.flashT = setTimeout(() => el.classList.remove('flash'), 900); if (u > 0) this.jumpFly(`+${fmtUSD(u)}`, 'cashfly'); }
  // „Neu freigeschaltet“-Karte mit kurzer Erklärung
  featureCard(f) {
    if (!FEATURES[f]) return;
    (this.featQ ||= []).push(f);
    clearTimeout(this.featT); this.featT = setTimeout(() => this.showFeatures(), 60);
  }
  showFeatures() {
    const les = this.g.lesson(), isLes = les && (this.featQ || []).includes(les); // Anlernen: Lektionskarte darf neben der Handy-Nachricht stehen
    if (this.w.mode !== 'play' || this.paused || this.w.cine || document.getElementById('lvup') || this.lvQ || this.lvBusy || (!isLes && document.querySelector('#toasts .toast.msg'))) { clearTimeout(this.featT); this.featT = setTimeout(() => this.showFeatures(), 700); return; }
    const done = this.g.s.flags?.tutor ? this.g.s.learn?.done || {} : {}, q = (this.featQ || []).filter((f) => f === les || !done[f]); this.featQ = []; if (!q.length) return; // schon benutzt (z. B. Shop gleich geöffnet): keine nachträgliche „Neu“-Karte
    if (isLes) { this.lessonCard(les); return; }
    this.audio?.message();
    const box = $('#featcards'); box.innerHTML = '';
    const PRIO = ['market', 'build', 'skills', 'speed2', 'autosell', 'rigs', 'company', 'coins', 'cold', 'heat', 'map', 'techs', 'ranking', 'loan', 'buycoins', 'speed3', 'phone'];
    const top = [...q].sort((a, b) => (PRIO.indexOf(a) + 99) % 99 - (PRIO.indexOf(b) + 99) % 99)[0], rest = q.filter((f) => f !== top);
    const T = FEATURES[top], tk = !T.text && T.key ? ` <kbd class="fc-k">${esc(keyFor(T.key))}</kbd>` : '';
    const el = h(`<div class="featcard ${T.text ? '' : 'mini'}"><div class="fc-t">Neu</div><div class="fc-h">${esc(T.title)}${tk}</div>${T.text ? `<div class="fc-b">${T.text}</div>` : ''}${rest.length && top !== 'market' ? `<div class="fc-more">Außerdem: ${rest.map((f) => esc(FEATURES[f].title)).join(', ')}</div>` : ''}</div>`);
    box.append(el); clearTimeout(this.featHide);
    this.featHide = setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); this.restoreLesson(); }, 600); }, top === 'market' ? 4000 : 5200); // danach die laufende Lektionskarte wieder hin
    this.speedBar(); this.dock(); this.keysHint(); this.sites(); this.goals();
  }
  // Anlernen (Game.tutorTick): Hinweiskarte mit Taste, bleibt stehen, bis man es benutzt hat (Game.learned → lessonDone)
  // Karte nur mit echter, überall gültiger Taste (T, B, M, H, Leertaste, I, K, L, C). Schritte ohne eigene Taste (Brief, Keller, Teile, Paket,
  // Schlafen, Einbau …) führen Ziel-Zeile und Marker – das E steht nur am Fadenkreuz, wenn man das Ding anschaut
  lessonKeyed(f) { const F = FEATURES[f]; if (!F) return false; if (f === 'bills') return this.g.has('phone'); return !F.pseudo && !!F.key && F.key !== 'E'; }
  lessonCard(f, quiet = false) {
    const F = FEATURES[f]; if (!F || this.g.lesson() !== f) return;
    const box = $('#featcards'); box.querySelectorAll('.featcard').forEach((x) => x.remove()); clearTimeout(this.featHide);
    if (!this.lessonKeyed(f)) { this.speedBar(); this.dock(); this.keysHint(); this.sites(); this.goals(); return; } // „benutzt“ zählt weiter über Game.learned
    const ring = f === 'phone', ph = this.g.has('phone');
    if (!F.text) { // Anlernen: ganz kurz – Titel und Taste (die Erklärung steht, wenn nötig, in den Nachrichten)
      const title = f === 'bills' ? (ph ? 'Kontoauszug im Handy' : 'Kontoauszug am PC') : F.title, k = f === 'bills' ? (ph ? K('phone') : '') : keyFor(F.key);
      const el = h(`<div class="featcard lesson mini ${ring ? 'ring' : ''}" data-f="${f}"><div class="fc-h">${ring ? PHONE_SVG : ''}<span>${esc(title)}</span>${k ? `<kbd class="fc-k">${esc(k)}</kbd>` : ''}</div></div>`);
      box.append(el); if (!quiet) this.audio?.message?.(); this.speedBar(); this.dock(); this.keysHint(); this.sites(); this.goals(); return;
    }
    const key = F.key && !F.pseudo ? `<kbd class="fc-k">${esc(keyFor(F.key))}</kbd>` : '';
    const el = h(`<div class="featcard lesson ${ring ? 'ring' : ''}" data-f="${f}"><div class="fc-t">${ring ? `${PHONE_SVG}Bzzz … bzzz …` : F.pseudo ? 'Nächster Schritt' : 'Neu'}</div><div class="fc-h">${key}${esc(F.title)}</div><div class="fc-b">${F.text}</div></div>`);
    box.append(el); if (!quiet) this.audio?.message();
    this.speedBar(); this.dock(); this.keysHint(); this.sites(); this.goals();
  }
  // Laufende Lektionskarte wiederherstellen (nach der „Neu“-Karte, nach dem Laden) – nur, wenn gerade keine andere Karte steht und man spielt
  restoreLesson(tries = 0) {
    const les = this.g.lesson(); if (!les || !this.lessonKeyed(les)) return;
    if (document.querySelector('#featcards .featcard.lesson:not(.out)')) return;
    if (this.w.mode !== 'play' || this.paused || this.w.cine || document.querySelector('#featcards .featcard:not(.out):not(.ring2)') || !$('#splash')?.classList.contains('hidden')) { if (tries < 40) { clearTimeout(this.lesT); this.lesT = setTimeout(() => this.restoreLesson(tries + 1), 800); } return; }
    this.lessonCard(les, true);
  }
  lessonDone() { const el = document.querySelector('#featcards .featcard.lesson'); if (el) { el.classList.add('out'); setTimeout(() => el.remove(), 600); } this.dock(); this.keysHint(); }
  // Neues Spiel: Aufwachen in der Wohnung (Kamerafahrt der Welt, wenn es sie gibt), dann liegt der Brief auf dem Tisch (alte Stände ohne Briefe: das Handy vibriert)
  wakeUp() {
    this.w.visFrac = this.g.s.frac; // Morgenlicht sofort (sonst dämmert es erst langsam vom Titelbild-Abend herüber)
    this.w.setMode('play');
    let done = false; const go = () => { if (done) return; done = true; if (this.g.s.letters) this.g.checkFeatures(); else this.g.grant('phone'); this.setSpeed(1); this.keysHint(); this.dock(); };
    if (this.w.wakeUp) { try { this.w.wakeUp(go); setTimeout(go, 15000); return; } catch (e) { /* ohne Kamerafahrt weiter */ } }
    setTimeout(go, 1400);
  }
  // Wärmebild (Taste I – H ist jetzt das Handy)
  toggleHeat() { if (!this.g.has('heat')) return; const on = this.w.toggleHeat(); this.sites(); this.g.learned?.('heat'); this.toast(on ? 'Wärmebild an' : 'Wärmebild aus', 'info', 1500); }
  // Tasten-Hinweise unten rechts: nur, was schon freigeschaltet ist
  keysHint() {
    const g = this.g, el = $('#keys'); if (!el) return;
    const unread = unreadChats(g.s), pl = !!this.w.placing;
    const ks = [['build', 'Shop'], ['market', 'Börse']].filter(([f]) => g.has(f));
    if (this.w.carry && !pl) ks.unshift(['drop', 'Karton abstellen']); // beim Aufstellen stellt Q nichts ab
    if (g.has('phone')) ks.unshift(['phone', unread ? `Handy (${unread})` : 'Handy']);
    if (this.w.facId === 'keller' && this.w.dusty) ks.unshift(['lamp', this.w.vm?.lampOn ? 'Lampe aus' : 'Taschenlampe']);
    const escL = pl ? (this.placedRun ? 'Fertig' : 'Abbrechen') : 'Menü'; // Aufstellen: Esc bricht ab (nach dem ersten gesetzten Stück: fertig), sonst Menü
    el.innerHTML = ks.map(([a, l]) => `<span>${kbd(a)}${l}</span>`).join('') + `<span><kbd>Esc</kbd>${escL}</span>`;
  }
  // Hat der Spieler diese Aktion schon? (Tastenliste in Einstellungen → Tasten, „Steuerung“ in der Hilfe) – wie Dock und Tastenleiste:
  // Fenster erst mit ihrer Freischaltung, Tempo-Stufen wie die Tempo-Knöpfe, Aufstellen erst, wenn man etwas aufstellen kann
  keyOk(act) {
    const g = this.g, s = g.s; if (!s) return true;
    const old = !s.flags?.tutor; // alte Stände und Spiele ohne Anlernen: alles da
    switch (act) {
      case 'phone': case 'build': case 'market': case 'skills': case 'company': case 'ranking': case 'map': case 'heat': return g.has(act);
      case 'speed': case 'halt': case 'sp1': return this.speedMax() > 1; // vor dem Zeitraffer gibt es nur Echtzeit
      case 'sp2': case 'sp3': case 'sp4': case 'sp5': case 'sp6': return +act[2] <= this.speedMax();
      case 'lamp': return old || !!s.flags.miningStarted || !!s.unlocked?.includes('keller') || this.w.facId === 'keller' || !!s.flags.idea; // Taschenlampe: ab dem Weg in den Keller
      case 'goal': return old || !!s.flags.boughtGpu || (s.chapter || 0) > 0 || !!this.goalPlace || !!this.shownGoal?.action || !!this.evWaiting?.(); // G: Ziel bezahlen, Gehäuse aufstellen, Entscheidung zurückholen
      case 'drop': return !!this.w.carry || !!s.parcels?.length || (g.parcelMode() && (!!s.orders?.length || !!s.flags.boughtGpu)); // Pakete tragen
      case 'rotate': case 'cancel': case 'sell': return old || g.has('rigs') || (g.has('build') && !g.parcelMode()) || !!s.unpacked?.length || !!this.w.placing;
      case 'tip': return !!this.tipps?.on?.();
      default: return true; // Laufen, Rennen, Benutzen
    }
  }
  // Tastenbelegung geändert (Einstellungen): alles mit Tasten-Hinweis neu zeichnen
  refreshKeys() {
    const om = document.querySelector('#objmark kbd'); if (om) om.textContent = K('use');
    [...($('#speed')?.children || [])].forEach((b, i) => { const sp = SPEEDS[i]; if (sp) b.title = `${sp.t} (Taste ${K(sp.v ? 'sp' + sp.v : 'halt')})`; });
    const les = this.g.lesson(); if (les && document.querySelector('#featcards .featcard.lesson')) this.lessonCard(les, true); // Lektionskarte mit der neuen Taste
    document.querySelectorAll('#featcards .featcard.ring2 kbd').forEach((k) => { k.textContent = K('phone'); });
    if (this.hintKind) this.modeHint();
    this.keysHint(); this.dock(); this.sites(); this.goals(); this.prompt(this.w.aim);
  }
  // Shop (B): Reiter im Browser „Shop | Börse“ (market.js) – als Fenster oder am PC-Monitor; der Katalog selbst bleibt build()
  toggleBuild() { (this.mk ||= new Market(this)).openTab('shop'); }
  prompt(aim) {
    const el = $('#prompt');
    if (this.w.mode !== 'play') this.morningOff?.(); // Beim Wechsel in den Fenster-Modus räumt World.setMode den Hinweis auf.
    if (!aim || this.w.mode !== 'play' || this.morningOff) { el.classList.add('hidden'); return; }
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
      const st = (def.kind !== 'decor' && powerOutText(sm, a?.ck)) || (a?.psuOff && a.status === 'ok' ? `Netzteil zu schwach – ${a.psuOff === 1 ? '1 Karte' : a.psuOff + ' Karten'} aus` : { broken: 'Defekt – reparieren', partial: 'Teilweise defekt', psu: 'Netzteil zu schwach', incomplete: 'Teile fehlen – bestücken', noos: 'Kein Betriebssystem – installieren', nobit: 'Bitstream fehlt – laden', empty: '➕ Leer – Geräte einsetzen', idle: { heat: 'pausiert (zu heiß)', event: 'gedrosselt (Ereignis)', loss: 'pausiert (kaum rentabel)' }[a?.limit] || 'pausiert (unrentabel)', full: 'pausiert (Anschluss voll)', off: '⏻ aus' }[a?.status]);
      const build = o.type === 'tower' && o.parts && !this.g.s.flags.miningStarted, first = this.g.isFirstPc(o), need = first ? this.g.firstNeed().length : 4, miss = build ? (first ? this.g.firstMissing(o) : this.g.pcMissing(o)).length : 0;
      const gp = !build && def.kind === 'rig' && o.parts?.mobo && o.parts.gpus.length < this.g.rigGpuCap(o) ? this.g.bagList('gpu') : []; // passende Karte im Lager und ein Platz frei: „Grafikkarte einbauen“ wie in der Ziel-Zeile
      const gpOk = gp.length && gp.some((b) => !this.g.psuWhy(o, b.id));
      if (gp.length) { html = `${kbd('use')}Grafikkarte einbauen${gpOk ? '' : '<div class="st">Netzteil zu schwach</div>'}`; el.innerHTML = this.w.betrieb.prompt(aim, html); el.classList.remove('hidden'); return; }
      html = build ? `${kbd('use')}${miss ? 'Teile einbauen' : 'PC einschalten'}<div class="st">${need - miss} von ${need} Teilen eingebaut</div>` : `${kbd('use')}Ansehen${st ? `<div class="st">${esc(st)}</div>` : line ? `<div class="ln">${line}</div>` : ''}`;
    }
    el.innerHTML = this.w.betrieb.prompt(aim, html); el.classList.remove('hidden');
  }
  useProp(p) {
    if (p.action === 'breaker') { openBreakerBox(this, this.w.facId); return; }
    if (p.action === 'talk') { this.talk(p.who); return; }
    if (p.action === 'papaRig') { papaRig(this); return; } // Papas Miner auf der Werkbank
    if (p.action === 'crate') { this.placeFromStock(p.key); return; } // Umzugskiste auspacken
    if (p.action === 'shop') { if (this.g.has('build')) this.openShop(); else this.toast('Bau erst deinen PC zusammen.', 'info', 3000); return; }
    if (p.action === 'market') { const mon = this.monitorUse(p); if (!mon) { this.toast(this.g.s.flags.miningStarted ? 'Noch nichts zu verkaufen.' : 'Erst den PC bauen.', 'info', 3000); return; } (this.mk ||= new Market(this)).atPc(p, mon); } // Browser „Shop | Börse“ auf dem Bildschirm
    else if (p.action === 'company') this.company();
    else if (p.action === 'techs') this.skills(); // Opas Werkbank: der Fähigkeiten-Baum
    else if (p.action === 'ranking') this.ranking();
    else if (p.action === 'sleep') {
      const s = this.g.s;
      if (s.feat && !s.flags.miningStarted) { this.toast('Erst den PC bauen.', 'info', 2500); return; }
      const hr = (s.frac ?? 0) * 24; // Spielzeit, nicht das geglättete Licht (sonst „nicht müde“ um 20:30)
      if (this.tooEarly()) { this.toast(this.speedMax() > 1 ? `Noch nicht müde – ab 20 Uhr. ${kbd('speed')} spult vor.` : 'Noch nicht müde – ab 20 Uhr.', 'info', 2600); return; }
      this.sleepScene(hr >= 20); // nach Mitternacht: bis 7 Uhr am selben Tag
    }
  }
  // Schlafen: Augen zu, Uhr tickt, Morgenlicht und Wecker; die Zeit steht währenddessen (main.js)
  sleepScene(nextDay) {
    if (this.sleeping) return; this.sleeping = true; const g = this.g, s = g.s;
    const btc = () => { const w = s.wallet.BTC || { ex: 0, cold: 0 }; return (g.coinsHeld ? g.coinsHeld('BTC') : w.ex + w.cold) + (this.pendingBtc?.() || 0); }, b0 = btc();
    const fx = h('<div id="sleepfx"><div class="zz">Zzz</div><div class="clk"><i></i><i></i></div></div>'); document.body.append(fx);
    requestAnimationFrame(() => fx.classList.add('in'));
    let n = 0; const tk = setInterval(() => { this.audio?.clockTick?.(); if (++n >= 8) clearInterval(tk); }, 280);
    setTimeout(() => {
      if (nextDay) g.advanceDay();
      s.frac = 0.29; this.w.visFrac = 0.29;
      g.opsStep(s.frac * 24 - s.opsHours, true);
      g.learned?.('sleep');
      const mined = btc() - b0, day = new Date(s.day * 864e5).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
      fx.classList.add('morning'); this.audio?.alarm?.();
      setTimeout(() => {
        fx.classList.add('out'); setTimeout(() => { fx.remove(); this.sleeping = false; }, 900);
        // Tagesbilanz (Morgenkarte) statt flüchtigem Toast – abschaltbar; ohne Inhalt nur der Toast
        if (!(this.morningOn() && this.morningCard(day, mined))) this.toast(`Guten Morgen – ${esc(day)}${mined >= 0.00001 ? ` · nachts geschürft: ₿ ${fmtCoin(mined)}` : ''}`, 'good', 4200);
      }, 1100);
    }, 2500);
  }
  // Nach echtem Schlafen (nicht beim Vorspulen): höchstens drei Zeilen wie Stardews Tagesabrechnung – weg mit E, Leertaste, Klick oder Esc (Esc nur die Karte)
  // Tagesbilanz an/aus: nur prefs.morning (Einstellungen → Spiel, Kurzschalter in der Pause); der alte Wert „hashwerk_morning“ wird in prefs.load() einmal übernommen
  morningOn() { return this.pref?.morning !== false; }
  setMorning(on) { if (this.pref) this.pref.morning = !!on; this.savePref?.(); this.psSync(); }
  psSync(open = false) { for (const f of this.psApply || []) f(open); const box = $('#pause .pause-set'); if (box) box.classList.toggle('empty', ![...box.children].some((c) => c.style.display !== 'none')); } // Kurzschalter in der Pause nachziehen (nach Änderung in den Einstellungen); open: Pause geht gerade auf – nur dann darf ein Schalter auch verschwinden (nie unter der Maus weg)
  morningCard(day, mined) {
    if (this.paused || this.anyPanelOpen() || this.mk?.where) return false;
    const g = this.g, s = g.s, p1 = g.price('BTC') || 0, p0 = g.price('BTC', s.day - 7) || p1, ch = p0 > 0 ? (p1 / p0 - 1) * 100 : 0, L = [];
    if (mined >= 0.00001) L.push(`Nachts geschürft: <b>₿ ${fmtCoin(mined)}</b>${mined * p1 >= 0.005 ? ` <span class="hc-d">(≈ ${fmtUSD(mined * p1)})</span>` : ''}`);
    if (p1 > 0 && (g.has('market') || !s.flags.tutor)) L.push(`Bitcoin ${fmtUSD(p1)} <span class="${ch >= 0 ? 'pos' : 'neg'}">${ch >= 0 ? '▲' : '▼'} ${fmtNum(Math.abs(ch), 1)} %</span>`);
    const ob = g.owed?.() || 0, dl = (g.nextBillDay?.() ?? s.day + 99) - s.day, est = ob <= 0 && s.flags.miningStarted && dl <= 3 ? g.billEstimate?.() || 0 : 0;
    if (s.parcels?.length) L.push(`Heute: ${s.parcels.length > 1 ? `${s.parcels.length} Pakete` : 'Paket'} vor der Tür`);
    else if (ob > 0) L.push(`<span class="neg">Offene Rechnung: ${fmtUSD(ob)}</span>`);
    else if (est >= 1) L.push(`Abrechnung ${dl <= 0 ? 'heute' : dl === 1 ? 'morgen' : `in ${dl} Tagen`}: ~${fmtUSD(est)}`); // wie im HUD unterm Kontostand
    if (!L.length) return false; // nichts zu melden: nur der kurze Toast (sleepScene)
    this.morningOff?.(); s.flags.mornSeen ||= s.day || 1; // ab jetzt steht der Kurzschalter „Tagesbilanz“ in der Pause
    const el = h(`<div id="morning" class="hcard" title="Weiter mit ${esc(K('use'))}, Leertaste oder Klick"><div class="hc-k">Guten Morgen · ${esc(day)}</div>${L.slice(0, 3).map((t) => `<div class="hc-l">${t}</div>`).join('')}<div class="hc-x">${kbd('use')} weiter</div></div>`);
    document.body.append(el); const t0 = performance.now();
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
  }
  // Was kann man am Monitor? 'both' (Shop und Börse), 'shop', 'market' oder '' – der Shop nur am PC-Monitor in der Wohnung
  monitorUse(p) {
    if (p?.action !== 'market') return ''; const g = this.g, shop = g.has('build') && (p.label === 'PC-Monitor' || this.w.facId === 'kinder'), mk = g.has('market');
    const msgs = p.label === 'PC-Monitor' && (this.w.facId === 'kinder' || p.home) && (g.s.flags.miningStarted || !g.s.feat) && (g.s.messages || []).length > 0; // Messenger am PC (nach dem Umzug: am Schreibtisch in der Werkstatt)
    return shop && mk ? 'both' : shop ? 'shop' : mk ? 'market' : msgs ? 'msgs' : '';
  }
  // Am Anfang in den verstaubten Keller: früher per Überblendung, jetzt zu Fuß (der Marker zeigt den Weg)
  searchTrip(down) {
    this.resume();
    if (down && this.w.facId !== 'keller' && this.w.hoff) this.toast('Raus in den Flur, die Kellertreppe runter.', 'info', 3500);
  }
  // Wechsel der Szene auf der Kellertreppe (World.checkHouseSwitch): Standort still umstellen, ohne Überblendung
  houseMove(id) {
    const s = this.g.s, cur = id === 'keller' && s.unlocked.includes('keller') ? 'keller' : 'kinder', prev = s.current;
    if (id === 'keller') this.g.learned?.('cellar'); // Anlernen: „Runter in den Keller“
    this.visiting = id === 'keller' && cur !== 'keller' ? 'keller' : this.g.siteGone(cur) ? 'kinder' : null; // Keller noch nicht frei (Teile-Suche): nur zu Besuch; nach dem Umzug oben nur noch Treppenhaus
    document.body.classList.toggle('visiting', !!this.visiting);
    if (cur !== prev) { s.current = cur; const inApt = id === 'kinder' && this.w.houseWhere?.() === 'apt'; this.toast(this.g.siteGone(cur) || (cur === 'kinder' && !inApt) ? 'Treppenhaus' : esc(FACILITY[cur].name), 'info', 1600); } // vom Keller hoch: erst das Treppenhaus, nicht schon die Wohnung
    this.top(); this.sites(); this.goals(); this.keysHint(); this.dock();
    if (document.body.classList.contains('show-build')) this.build(true);
  }
  travel(door) {
    const g = this.g;
    if (door?.kind === 'kellertuer') { // abgeschlossene Kellertür: Hinweis – oder jetzt freischalten
      if (g.canUnlock('keller')) { this.unlock('keller'); return; }
      this.audio?.click?.(); this.toast(esc(CHAPTERS[g.s.chapter]?.waitText || 'Abgeschlossen – das Kellerabteil ist noch voll mit Gerümpel vom Vormieter.'), 'info', 5000); return;
    }
    const home = door?.kind === 'haustuer'; // aus dem Haus: Wohnung und Keller erreicht man zu Fuß
    const dests = FACILITIES.filter((f) => !(home && (f.id === 'kinder' || f.id === 'keller')) && !g.siteGone(f.id));
    if (!dests.some((f) => f.id !== g.s.current && (g.s.unlocked.includes(f.id) || g.canUnlock(f.id)))) { this.toast(home ? 'Draußen wartet noch nichts.' : 'Die Tür bleibt zu.', 'info', 2600); return; }
    const body = h(`<div><h2>${esc(door.label)}</h2><p style="color:var(--dim);margin-top:-6px">Wohin willst du?</p><div class="cards"></div></div>`);
    const cards = body.querySelector('.cards');
    for (const f of dests) {
      const un = g.s.unlocked.includes(f.id), here = g.s.current === f.id, can = g.canUnlock(f.id);
      if (!un && !can) continue;
      const sm = g.summary[f.id];
      const cd = this.capDevices(f), rent = this.facRent(f.id);
      const c = h(`<div class="card"><h3>${esc(f.name)}</h3><div class="sub">${esc(f.place)}</div>${un && sm ? `<div style="font-size:12px;color:var(--dim)">${fmtWatt(sm.watt)} · ${fmtNum(sm.temp, 1)} °C · Platz ${g.slotsUsed(f.id)}/${g.slotsMax(f.id)}</div>` : `<div style="font-size:12px;color:var(--dim)">${cd ? `bis ${cd.n.toLocaleString('de-DE')} Miner in ${cd.in}` : `${f.slots} Stellplätze`} · ${this.kwText(f.power[0].kw)}</div>${rent ? `<div class="nw" style="font-size:12px;color:var(--dim)">Miete ${this.money(rent)}/Monat${f.cost ? ` · einmalig ${this.money(f.cost)}` : ''}</div>` : ''}`}</div>`);
      const b = h(`<button class="btn small ${here ? '' : 'primary'}" style="margin-top:6px">${here ? 'Hierbleiben' : un ? 'Hingehen' : f.cost ? `Mieten · ${this.money(f.cost)}` : 'Mieten'}</button>`);
      b.onclick = () => { this.closeModal(); if (here) return; if (!un) { this.unlock(f.id); return; } this.goSite(f.id); }; // goSite: im Haus zu Fuß, Keller von draußen über die Haustür
      c.append(b); cards.append(c);
    }
    this.openModal(body, 'narrow', 'travel');
  }

  // ---------- Inspektor ----------
  inspect(uid, keep = false) {
    const el = $('#inspector');
    const scroll = keep && uid === this.inspUid ? el.querySelector('.insp-body')?.scrollTop : 0;
    const expanded = keep && uid === this.inspUid && !!el.querySelector('[data-umstecken][aria-expanded="true"]');
    if (uid !== this.inspUid) this.pickType = null;
    this.inspUid = uid;
    if (!uid) { el.classList.add('hidden'); this.pickType = null; this.showRun = false; this.w.focusObject?.(null); this.w.ghostPart?.(null); return; }
    const o = this.g.findObj(uid); if (!o) { el.classList.add('hidden'); this.inspUid = null; return; }
    if (this.w.mode === 'play') this.openUI(); // Inspektor offen ⇒ Fenster-Modus mit freier Maus (sonst gibt Esc im Browser nur die Maus frei und das Spiel pausiert)
    el.classList.toggle('hidden', !!this.mg); // Mini-Spiel ersetzt den Inspektor, bis es vorbei ist
    const def = PLACEABLE[o.type], g = this.g;
    this.w.focusObject?.(o.type === 'tower' && o.parts && g.s.chapter === 0 ? uid : null);
    const firstPc = o.type === 'tower' && g.facObjects('kinder').find((x) => x.type === 'tower')?.uid === uid; // nur der allererste PC heißt „Dein PC“
    el.innerHTML = `<div class="insp-h"><h3>${esc(firstPc ? 'Dein PC' : o.type === 'tower' ? 'Mining-PC' : (def.short || def.name.replace(/[-‑]Gehäuse|\s*\(.*\)/g, '')))}</h3><span id="insp-badge"></span><button class="modal-x insp-x" title="Schließen (E/ESC)">✕</button></div><div class="insp-body"><div id="insp-stats"></div><div id="insp-ctrl"></div></div><div class="insp-foot"></div>`;
    el.querySelector('.insp-x').onclick = () => this.resume();
    this.inspectStats();
    if (expanded) el.querySelector('[data-umstecken]')?.click();
    const c = $('#insp-ctrl');
    if (def.kind === 'rig' && o.parts && o.type === 'tower' && g.s.chapter === 0 && (!g.s.flags.miningStarted || this.showRun)) { c.append(this.pcBuild(o)); return; }
    if (this.osWiz?.uid === uid) { osWizard(this, o, c); return; } // Betriebssystem-Installer (Esc bricht nur ihn ab)
    const device = ['rig', 'device', 'holder'].includes(def.kind);
    const setMode = (mode) => {
      const was = o.mode; o.mode = mode;
      if (was === 'off' && mode !== 'off') this.audio?.spinUp?.(1.6, 0.16);
      g.dayUpdate(true); this.w.updateStatus();
      this.inspectStats();
    };
    if (device && g.has('coins')) {
      const sec = h('<div class="sec insp-coin"><label for="insp-coin">Coin</label></div>');
      const sel = h('<select id="insp-coin"></select>');
      const hashProf = this.hashProfile(o);
      sel.append(h(`<option value="auto">Auto (profitabelster Coin)</option>`));
      for (const cn of COINS) { if (!g.coinActive(cn.id)) continue; const r = hashProf ? g.revenueNow(hashProf.hash, cn.id, hashProf.vram) : 0; if (!r && cn.id !== o.coin) continue; sel.append(h(`<option value="${cn.id}">${cn.name} (${cn.id}) – ${fmtUSD(r)}/Tag</option>`)); }
      sel.value = o.coin; sel.onchange = () => { o.coin = sel.value; g.dayUpdate(true); };
      sec.append(sel);
      c.append(sec);
    }
    c.append(deviceSecs(this, o)); // Fähigkeiten: System, Tuning, Firmware, Wartung, Wasserkühlung, Bitstream, Robi
    c.append(geraeteSecs(this, o)); // Schürfen oder vermieten, Dual-Mining, Pool oder Solo, Zu Nachbarn bringen (src/ui/geraete.js)
    if (def.kind === 'rig') c.append(this.rigBuild(o));
    if (def.kind === 'holder') c.append(this.holderUI(o));
    const row = h('<div class="row"></div>'), rrow = h('<div class="row sec repair-sec"></div>');
    const foot = el.querySelector('.insp-foot');
    if (device && g.s.flags.miningStarted) {
      const modes = h(`<div class="insp-modes" role="group" aria-label="${esc(T`Betrieb`)}"></div>`);
      for (const [mode, label] of [['auto', T`Auto`], ['on', T`Immer an`], ['off', T`Aus`]]) {
        const button = h(`<button type="button" class="btn small" aria-pressed="${mode === (o.mode || 'auto')}">${esc(label)}</button>`);
        button.onclick = () => {
          if (mode === (o.mode || 'auto')) return;
          for (const b of modes.children) b.setAttribute('aria-pressed', b === button);
          setMode(mode);
        };
        modes.append(button);
      }
      foot.append(modes);
    }
    repairRow(this, o, rrow); // selbst (Mini-Spiel) · Routine · reparieren lassen
    const topFix = () => { if (rrow.childElementCount) c.prepend(rrow); }; // defekt: Defekt-Zeile und Knöpfe ganz nach oben, sonst rutschen sie bei kleinen Fenstern unten raus
    if (!g.has('build')) { if (row.childElementCount) foot.append(row); topFix(); el.querySelector('.insp-body').scrollTop = scroll || 0; return; }
    const ks = def.kind === 'rig' && o.parts ? this.kitSec(o) : null;
    if (g.slotKind(def) && (def.kind !== 'rig' || g.has('rigs')) && !g.cloneBlocked(o.kit && !g.pcReady(o) ? { ...o, parts: o.kit } : o)) { // weitere PCs erst ab „Mehr PCs“ (nach der ersten Grafikkarte)
      const src = o.kit && !g.pcReady(o) ? { ...o, parts: o.kit } : o; // offener Bausatz: „noch so einen“ = derselbe Bausatz, nicht das leere Gehäuse
      const fac = g.facOf(uid), pm = g.parcelMode(), full = pm ? !g.orderRoomOk(def) : !g.slotOk(fac, def), rig = g.cloneRig(src), lock = rig && (!g.readyOk(o.type) || src !== o), cc = g.cloneCost(src, lock), ck = rig ? g.cloneCost(src, true) : 0, cid = g.readyBy(o.type), ow = g.cloneWhy?.(src, lock) || ''; // auch für Geräte (Kontingent ausverkauft): grau mit Grund statt „Nicht genug Geld“
      const kitT = () => ({ type: o.type, rot: o.rot, coin: o.coin, parts: { mobo: null, cpu: null, psu: null, gpus: [] }, kit: true, src }); // Bausatz-Kopie: leeres Gehäuse, Teile ins Lager
      const ag = h(`<button class="btn ${ks ? '' : 'primary'} wide again" ${full || ow || cc > g.s.cash ? 'disabled' : ''} title="${full ? 'Alle Plätze belegt' : ow ? esc(ow) : lock ? 'Gleiches Gehäuse, alle Teile ins Lager – selbst einbauen' : rig && cid ? `Gleicher Rig, fertig montiert von ${esc(CONTACT[cid].name)} (${Math.round(g.buildFee(o.type) * 100)} % Montage)` : 'Gleiches Gerät mit allen Teilen noch mal kaufen und hinstellen'}">${full ? (pm ? 'Kein Platz mehr frei' : 'Kein Platz mehr hier') : lock ? `Noch so einen als Bausatz${pm ? ' bestellen' : ''} <span class="nw">· ${this.money(cc)}</span>` : `Noch so einen ${pm ? 'bestellen' : 'bauen'} <span class="nw">· ${this.money(cc)}</span>`}</button>`);
      ag.onclick = () => { if (pm) { this.orderAgain(lock ? src : o, lock); return; } this.resume(); this.w.startPlacement(o.type, null, lock ? kitT() : o); };
      const as = h('<div class="sec again-sec"></div>'); as.append(ag);
      if (ow) as.append(h(`<div class="again-why">${esc(ow)}.</div>`));
      else if (rig && !full && lock && cid && !g.readyOk(o.type)) { const lt = this.lockLine(cid); if (lt) { const ll = h(lt); this.lockWire(ll); as.append(ll); } } // Sperrkasten erst nach Kemals Vorstellung
      else if (rig && !full && !lock) { const kb = h(`<button class="btn small again-kit" ${ck > g.s.cash ? 'disabled' : ''} title="Gleiches Gehäuse, alle Teile ins Lager – selbst einbauen (günstiger, Schrauben-EP)">Als Bausatz${pm ? ' bestellen' : ''} <span class="nw">· ${this.money(ck)}</span></button>`); kb.onclick = () => { if (pm) { this.orderAgain(o, true); return; } this.resume(); this.w.startPlacement(o.type, null, kitT()); }; as.append(kb); }
      c.prepend(as);
    }
    if (ks) c.prepend(ks);
    const first = g.isFirstPc(o); // der erste PC bleibt, wo er ist: kein Verschieben, Drehen oder Umziehen
    if (!first) { const mv = h('<button class="btn">✥ Verschieben</button>'); mv.onclick = () => { this.resume(); this.w.startPlacement(o.type, uid); }; row.append(mv); }
    const mvb = first ? null : this.moveButton(o); if (mvb) row.append(mvb);
    const rt = first ? null : h('<button class="btn">⟳ Drehen</button>'); if (rt) rt.onclick = () => { const r0 = o.rot; o.rot = (o.rot + 1) % 4; if (!this.w.canPlace(def, o.x, o.z, o.rot, uid)) { o.rot = r0; this.toast('Kein Platz zum Drehen.', 'bad'); } this.w.syncObjects(); }; if (rt) row.append(rt);
    if (def.kind !== 'decor' && !g.slotKind(def)) { const blk = g.cloneBlocked(o), pm = g.parcelMode(); const dp = h(`<button class="btn" title="${blk ? esc(blk) + ' gibt es nicht mehr zu kaufen' : pm ? 'Gleiches Gerät noch mal bestellen – Lieferung morgen' : 'Gleiches Objekt inkl. Teilen noch mal kaufen'}" ${blk ? 'disabled' : ''}>⧉ ${pm ? 'Nachbestellen' : 'Duplizieren'} ${blk ? '· Teile nicht mehr im Handel' : `(${fmtUSD(this.g.cloneCost ? this.g.cloneCost(o) : 0)})`}</button>`); dp.onclick = () => { if (pm) { this.orderAgain(o, false); return; } this.resume(); this.w.startPlacement(o.type, null, o); }; row.append(dp); }
    if (g.canSell(o)) { const sell = h(`<button class="btn danger">Verkaufen (+${fmtUSD(g.objectValue(o))})</button>`); sell.onclick = () => { const v = g.objectValue(o); if (!g.canSell(o)) return; g.removeObject(uid); this.resume(); this.audio?.cash?.(); this.toast(`Verkauft für ${this.money(v)}`, 'good', 2500); }; row.append(sell); } // nur, wo es auch wirklich geht
    if (row.childElementCount) foot.append(row);
    topFix();
    el.querySelector('.insp-body').scrollTop = scroll || 0;
  }
  // „Noch so einen“ / Nachbestellen im Paket-Modus (Game.orderClone)
  orderAgain(src, kit) {
    const g = this.g, def = PLACEABLE[src.type], why = g.cloneWhy(src, kit);
    if (why) { this.toast(`${esc(why)}.`, 'bad'); return; }
    if (!g.orderRoomOk(def)) { this.toast(esc(g.orderWhy(def) || 'Kein Platz mehr.'), 'bad'); return; }
    if (!g.orderClone(src, kit)) { this.toast(g.cloneRig(src) && !kit && !g.readyOk(src.type) ? 'Fertig bestückt geht erst über einen Kontakt – als Bausatz geht’s sofort.' : 'Nicht genug Geld.', 'bad'); return; }
    this.ordered(`${src.type === 'tower' ? (kit ? 'Mining-PC (Bausatz)' : 'Mining-PC') : def.name}${kit && src.type !== 'tower' ? ' als Bausatz' : ''}`, kit ? ' Die Teile kommen mit ins Paket.' : '');
    if (this.inspUid) this.inspect(this.inspUid);
  }
  // ---------- Umziehen: Gerät samt Teilen an einen anderen Standort ----------
  moveButton(o) {
    const g = this.g, def = PLACEABLE[o.type]; if (!g.slotKind(def) && def.kind !== 'cooling') return null;
    if (g.isFirstPc(o)) return null; // der erste PC bleibt in der Wohnung
    const from = g.facOf(o.uid), tg = g.liveSites().filter((id) => id !== from); if (!tg.length) return null;
    if (tg.length === 1) {
      const to = tg[0], why = g.moveWhy(o, to), fee = g.moveFee(o, to);
      const b = h(`<button class="btn" ${why ? 'disabled' : ''} title="${esc(why || `Mit allen Teilen nach ${FACILITY[to].name}${fee ? ` · Umzug ${fmtUSD(fee)}` : ''}`)}">${esc(MOVE_TO[to] || `Nach ${FACILITY[to].short}`)}${fee ? ` · ${this.money(fee)}` : ''}</button>`);
      b.onclick = () => this.doMove(o.uid, to); return b;
    }
    const b = h('<button class="btn" title="Mit allen Teilen an einen anderen Standort bringen">Zum Standort …</button>'); b.onclick = () => this.movePicker(o); return b;
  }
  movePicker(o) {
    const g = this.g, from = g.facOf(o.uid), def = PLACEABLE[o.type];
    const body = h(`<div><h2>Wohin damit?</h2><p style="color:var(--dim);margin-top:-6px">${esc(def.name)} – mit allen Teilen${o.items?.length ? ` und ${o.items.length} Geräten` : ''}</p><div class="cards"></div></div>`), cards = body.querySelector('.cards');
    for (const to of g.liveSites()) {
      if (to === from) continue; const f = FACILITY[to], why = g.moveWhy(o, to), fee = g.moveFee(o, to);
      const c = h(`<div class="card"><h3>${esc(f.name)}</h3><div class="sub">${esc(f.place)}</div><div style="font-size:12px;color:var(--dim)">Platz ${g.slotsUsed(to)}/${g.slotsMax(to)} · Strom ${fmtNum(g.elecPrice(to, g.s.day, true) * 100, 1)} ct/kWh${f.rent && g.rentStart(to) > 0 ? `<br/>${this.rentNote(to)}` : ''}</div>${why ? `<div style="font-size:12px;color:#ff8f84">${esc(why)}</div>` : ''}</div>`);
      const b = h(`<button class="btn small ${why ? '' : 'primary'}" style="margin-top:6px" ${why ? 'disabled' : ''}>${fee ? `Hinbringen · ${this.money(fee)}` : 'Hinbringen'}</button>`); b.onclick = () => { this.closeModal(); this.doMove(o.uid, to); };
      c.append(b); cards.append(c);
    }
    this.openModal(body, 'narrow', 'move', true); // Unterfenster des Inspektors
  }
  doMove(uid, to) {
    const g = this.g, o = g.findObj(uid); if (!o) return;
    const why = g.moveWhy(o, to); if (why) { this.toast(esc(why), 'bad'); return; }
    const r = g.moveObject(uid, to); if (!r) { this.toast('Kein Platz zum Abstellen gefunden.', 'bad'); return; }
    this.resume(); this.audio?.install?.();
    this.toast(`${esc(o.type === 'tower' ? 'Mining-PC' : PLACEABLE[o.type].name)} steht jetzt ${FAC_IN[to] || `in: ${esc(FACILITY[to].name)}`}${r.fee ? ` · Umzug ${fmtUSD(r.fee)}` : ''}`, 'good', 4000);
  }
  // Neuer Standort zum ersten Mal: Geräte von dort mitnehmen, wo der Strom teurer ist? („Deine 5 PCs mitnehmen?“)
  offerMove(to, tries = 0) {
    if (this.modalKind) { if (tries < 20) setTimeout(() => this.offerMove(to, tries + 1), 1500); return; } // erst, wenn kein anderes Fenster offen ist
    const g = this.g, list = g.moveCandidates(to); let room = g.slotsMax(to) - g.slotsUsed(to); if (!list.length || room <= 0) return;
    const take = list.filter((c) => { const u = g.slotUnits(PLACEABLE[c.o.type], to) || 1; if (u > room) return false; room -= u; return true; }); if (!take.length) return;
    const n = take.length, fee = take.reduce((a, c) => a + c.fee, 0), save = take.reduce((a, c) => a + c.save, 0), F = FACILITY[to];
    const pcs = take.every((c) => c.o.type === 'tower'), rigs = take.every((c) => PLACEABLE[c.o.type].kind === 'rig'), noun = pcs ? (n === 1 ? 'PC' : 'PCs') : rigs ? (n === 1 ? 'Rig' : 'Rigs') : n === 1 ? 'Gerät' : 'Geräte';
    const froms = [...new Set(take.map((c) => c.from))].map((id) => FACILITY[id].short).join(' und '), first = g.s.fac.kinder.objects.some((x) => g.isFirstPc(x)) && take.some((c) => c.from === 'kinder');
    const body = h(`<div class="story"><div class="ch">Umziehen?</div><p><b>Deine ${n} ${noun} mitnehmen?</b><br/>${esc(froms)} → ${esc(F.name)}: dort ist der Strom günstiger${save > 0.005 ? ` – spart etwa <b>${fmtUSD(save)}/Tag</b>` : ''}.${list.length > n ? ` Es passen ${n} von ${list.length}.` : ''}${first ? '<br/>Dein erster PC bleibt in der Wohnung.' : ''}${fee ? `<br/>Umzug: ${fmtUSD(fee)}.` : ''}${F.rent && g.rentStart(to) > 0 ? `<br/>Ab dann ${RENT_NAME[to] || 'Miete'} ${this.money(g.rentStart(to) * 30.4)}/Monat.` : ''}</p><div class="row" style="justify-content:flex-end;gap:8px"><button class="btn">Lieber nicht</button><button class="btn primary" ${fee > g.s.cash ? 'disabled' : ''}>Alle mitnehmen${fee ? ` · ${this.money(fee)}` : ''}</button></div></div>`);
    const [no, yes] = body.querySelectorAll('button');
    no.onclick = () => this.closeModal();
    yes.onclick = () => { const r = g.moveAll(to, take); this.closeModal(); if (r.n) { this.audio?.install?.(); this.toast(`${r.n} ${noun} stehen jetzt ${FAC_IN[to] || `in: ${esc(F.name)}`}${r.fee ? ` · Umzug ${fmtUSD(r.fee)}` : ''}`, 'good', 5000); } };
    this.openModal(body, 'narrow', 'move');
  }
  hashProfile(o) {
    const def = PLACEABLE[o.type];
    if (def.kind === 'device') return { hash: { [def.algo]: def.hash }, vram: def.vram || 99 };
    if (def.kind === 'rig') { const a = this.g.analyze({ ...o, broken: false }); return a.units[0] ? { hash: a.units[0].hash, vram: a.units[0].vram } : null; }
    if (def.kind === 'holder') { const a = this.g.analyze({ ...o, items: (o.items || []).map((i) => ({ ...i, b: 0 })) }); return a.units[0] ? { hash: a.units[0].hash, vram: a.units[0].vram } : null; }
    return null;
  }
  inspectStats() {
    const uid = this.inspUid; if (!uid) return;
    const o = this.g.findObj(uid); if (!o) { this.inspect(null); return; }
    const g = this.g, def = PLACEABLE[o.type], facId = g.facOf(uid), sm = g.summary[facId]; if (!sm) return;
    const a = sm.per.get(uid) || g.analyze(o);
    betriebInspect(this, o, facId, sm, a);
    const badge = $('#insp-badge');
    const outage = def.kind !== 'decor' && powerOutText(sm, a.ck);
    const st = outage ? ['bad', 'Kein Strom'] : a.status === 'broken' ? ['bad', 'Defekt'] : a.status === 'partial' ? ['warn', 'Teilweise defekt'] : a.status === 'psu' ? ['bad', 'Netzteil zu schwach'] : a.status === 'incomplete' ? ['warn', 'Unvollständig'] : a.status === 'noos' ? ['warn', 'Kein Betriebssystem'] : a.status === 'nobit' ? ['warn', 'Bitstream fehlt'] : a.status === 'empty' ? ['idle', 'Leer'] : a.status === 'idle' ? ['idle', PAUSE_LABEL[a.limit] || 'Pausiert (unrentabel)'] : a.status === 'full' ? ['idle', 'Pausiert (Anschluss voll)'] : a.status === 'off' ? ['idle', 'Aus'] : def.kind === 'decor' ? ['idle', 'Deko'] : a.psuOff ? ['warn', `${a.psuOff === 1 ? '1 Karte' : a.psuOff + ' Karten'} aus`] : ['ok', sm.throttle < 1 ? 'Läuft (gedrosselt)' : 'Läuft'];
    if (!outage && this.showRun && g.s.flags.miningStarted && o.type === 'tower') { if (badge) badge.innerHTML = `<span class="badge ok"><i></i>Läuft</span>`; const se = $('#insp-stats'); if (se) se.innerHTML = ''; return; }
    if (!g.s.flags.miningStarted && def.kind === 'rig' && o.parts) { const need = g.isFirstPc(o) ? g.firstNeed().length : 4, n = need - (g.isFirstPc(o) ? g.firstMissing(o) : g.pcMissing(o)).length; if (badge) badge.innerHTML = `<span class="badge ${n === need ? 'ok' : 'idle'}"><i></i>${n} / ${need} Teile</span>`; const se = $('#insp-stats'); if (se) se.innerHTML = ''; return; }
    if (badge) badge.innerHTML = `<span class="badge ${st[0]}"><i></i>${st[1]}</span>`;
    if (outage) { const el = $('#insp-stats'); if (el) el.innerHTML = `<div class="kv"><div class="k">Strom</div><div class="v"><span class="neg">${esc(outage)}</span>${sm.mainTrip ? `<br>${esc(this.tripText(facId))}` : ''}</div><div class="k">Ertrag / Tag</div><div class="v">–</div></div><div class="trip-next">${esc(sm.mainTrip ? this.tripNext(facId) : 'Schalter am Kasten zurücklegen.')}</div>`; return; }
    let rev = 0, hs = [];
    for (const u of a.units) { rev += u.rev * sm.throttle; if (u.idle) hs.push(`<span style="color:var(--dim)">pausiert – wäre ${fmtUSD(u.potential)}/Tag mit ${u.coin ? COIN[u.coin].name : '–'}</span>`); else if (u.coin) hs.push(`${fmtHash(u.h * sm.throttle, u.algo)} → ${COIN[u.coin].name}`); else if (Object.keys(u.hash).length) hs.push('kein lohnender Coin'); if (u.note) hs.push(`<span class="neg">${u.note}</span>`); }
    const cost = (a.watt / 1000) * 24 * sm.elec;
    const rows = [];
    if (a.status === 'off' && (def.kind === 'rig' || def.kind === 'device' || def.kind === 'holder')) {
      // Ausgeschaltet: zeigen, was das Gerät könnte
      const pa = g.analyze({ ...o, mode: 'on' }); let ph = 0, pr = 0, algo = null, coin = null; for (const u of pa.units) { ph += u.h || 0; pr += (u.rev || u.potential || 0); algo ||= u.algo; coin ||= u.coin; }
      if (ph) rows.push(['Rechenleistung', fmtHash(ph, algo)]);
      if (pa.watt) rows.push(['Verbrauch', fmtWatt(pa.watt)]);
      if (pr) { const px = g.price(coin || 'BTC') || 1, cn = pr / px; rows.push(['Ertrag / Tag', `<span class="pos">≈ ${cn >= 10 ? Math.round(cn).toLocaleString('de-DE') : fmtCoin(cn)} ${coin || 'BTC'}</span> <span style="color:var(--dim)">(${fmtUSD(pr)})</span>`]); }
      rows.push(...stromInsp(g, o, def, facId)); // auch ausgeschaltet: Sensor-Warnung (src/ui/strom.js)
      const el = $('#insp-stats'); if (el) el.innerHTML = `<div class="kv">${rows.map(([k, v]) => `<div class="k">${k}</div><div class="v">${v}</div>`).join('')}</div>`;
      return;
    }
    if (a.note && a.status !== 'off') rows.push(['Hinweis', `<span class="neg">${esc(a.note)}</span>`]);
    if (hs.length) rows.push(['Leistung', hs.join('<br/>')]);
    if (def.kind !== 'decor' && a.watt > 0) rows.push(['Verbrauch', fmtWatt(a.watt)]);
    if (def.kind === 'cooling' && !def.hydroSlots) { rows.push(['Kühlleistung', fmtWatt(def.cool)]); rows.push(['Auslastung', `${Math.round((a.util ?? 1) * 100)} %`]); }
    rows.push(...stromInsp(g, o, def, facId)); // Trockenkühler, Kühlwasser, Sensor-Warnung (src/ui/strom.js)
    if (sm.elec === 0 && g.s.flags.miningStarted) rows.push(['Strom', '<span class="pos">Pauschale in der Warmmiete</span>']);
    if (a.units.length) { const yr = this.unitCoins(a.units, sm.throttle)?.usd ?? rev; rows.push(['Ertrag / Tag', this.coinYield(a.units, sm.throttle, rev)]); if (cost > 0.005) rows.push(['Strom / Tag', `<span class="neg">−${fmtUSD(cost)}</span>`]); if (cost > 0.005) rows.push(['Gewinn / Tag', `<b class="${yr - cost >= 0 ? 'pos' : 'neg'}">${fmtUSD(yr - cost)}</b>`]); } // Gewinn aus demselben Ertrag wie die Zeile darüber
    else if (def.kind === 'cooling' && !def.hydroSlots) rows.push(['Strom / Tag', `<span class="neg">−${fmtUSD(cost)}</span>`]);
    geraeteStats(this, o, a, sm, rows); // Solo (im Schnitt + Chance), Miete, Dual-Mining (src/ui/geraete.js)
    const el = $('#insp-stats'); if (el) el.innerHTML = `<div class="kv">${rows.map(([k, v]) => `<div class="k">${k}</div><div class="v">${v}</div>`).join('')}</div>`;
  }
  // Ertrag eines Geräts: als Coins (mit Dollarwert in Klammern) – geschürft wird Bitcoin, kein Bargeld
  // Coins pro Tag eines Geräts als Anteil an Game.coinRates – dieselbe Quelle wie Bestand oben und Monitor (sonst 3,854 hier gegen 3,982 dort)
  unitCoins(units, thr) {
    const g = this.g, by = {}; for (const u of units) if (u.coin && u.rev > 0) by[u.coin] = (by[u.coin] || 0) + u.rev * thr;
    const ks = Object.keys(by); if (ks.length !== 1) return null;
    const c = ks[0], px = g.price(c) || 1, cr = (g.coinRates?.()?.[c] || 0) - (g.dayRates?.().lr?.[c] || 0); let tot = 0; // lr: Heizungs-Miner bei Nachbarn stehen an keinem Standort
    for (const id of g.s.unlocked || []) { const sm = g.summary[id]; if (!sm || sm.tripped) continue; for (const a of sm.per.values()) for (const u of a.units || []) if (u.coin === c && u.rev > 0) tot += u.rev * sm.throttle; }
    const n = cr > 0 && tot > 0 ? (cr * by[c]) / tot : by[c] / px; return { coin: c, n, usd: n * px };
  }
  coinYield(units, thr, rev) {
    const y = this.unitCoins(units, thr), multi = units.some((u) => u.coin && u.rev > 0);
    if (!y) return `<span class="pos">${fmtUSD(rev)}</span>${multi ? ' <span style="color:var(--dim)">in Coins</span>' : ''}`;
    return `<span class="pos">≈ ${y.n >= 10 ? Math.round(y.n).toLocaleString('de-DE') : fmtCoin(y.n)} ${y.coin}</span> <span style="color:var(--dim)">(${fmtUSD(y.usd)})</span>`;
  }
  // Erster Mining-PC: Schritt für Schritt zusammenbauen
  pcBuild(o) {
    const g = this.g, s = g.s, p = o.parts, spots = this.w.room?.looseSpots || {};
    const need = g.firstNeed(), steps = [['mobo', 'Mainboard'], ['cpu', 'Prozessor'], ['gpu', 'Grafikkarte'], ['psu', 'Netzteil']].filter(([t]) => need.includes(t)); // CPU-Start: ohne Grafikkarte
    const cur = (t) => (t === 'gpu' ? p.gpus[0] : p[t]);
    const running = s.flags.miningStarted;
    const firstNext = running ? null : steps.map(([t]) => t).find((t) => !cur(t) && s.inv?.includes(t) && !((t === 'cpu' || t === 'gpu') && !p.mobo));
    setTimeout(() => this.w.ghostPart?.(o.uid, firstNext, s.invIds?.[firstNext]), 0);
    const sec = h(`<div class="pcb ${running ? 'running' : ''}"></div>`);
    if (running) { const left = (this.bootUntil || 0) - performance.now(), boot = left > 0; sec.append(h(`<div class="pcb-live ${boot ? 'booting' : ''}"><span class="lab">${boot ? 'Gleich geht’s los' : 'Schon geschürft'}</span><b id="pcb-live">${boot ? 'Fährt hoch …' : '₿ 0'}</b><span class="sub">Dein PC arbeitet jetzt für dich.</span><i class="pcb-boot" style="animation-delay:${boot ? Math.round(left - BOOT_MS) : 0}ms"></i></div>`)); } // Hochfahren: Balken läuft weiter, auch wenn der Inspektor neu zeichnet
    const partsBox = running ? h(`<details class="pcb-parts"><summary>Verbaute Teile (${g.partIds(o).length})</summary></details>`) : null; if (partsBox) sec.append(partsBox);
    steps.forEach(([t, lab]) => {
      const id = cur(t), snapping = this.installing && this.installingType === t, it = id ? PART[id] : null, carried = s.inv?.includes(t), lying = s.loose?.[t];
      const needMobo = !it && carried && (t === 'cpu' || t === 'gpu') && !p.mobo;
      const st = it ? 'done' : carried ? (needMobo ? 'wait' : t === firstNext ? 'next' : 'ready') : 'lying';
      const sub = snapping ? 'rastet ein …' : it ? esc(it.name) : carried ? (needMobo ? 'Erst das Mainboard einbauen' : 'In deiner Tasche') : lying ? `Liegt noch im Keller` : '–';
      const row = h(`<div class="pcb-step ${st === 'done' ? 'done' : st === 'next' ? 'next' : st === 'ready' ? 'ready' : 'locked'}"><span class="ic">${partSvg(t)}${it && !snapping ? '<i class="tick"></i>' : ''}</span><div class="tx"><b>${lab}</b><span>${sub}</span></div>${st === 'next' || st === 'ready' ? `<button class="btn small ${st === 'next' ? 'primary' : ''}" ${this.installing ? 'disabled' : ''}>Einbauen</button>` : ''}</div>`);
      const b = row.querySelector('button');
      if (b) { row.onmouseenter = b.onfocus = () => this.w.ghostPart?.(o.uid, t, s.invIds?.[t]); row.onmouseleave = b.onblur = () => this.w.ghostPart?.(o.uid, firstNext, s.invIds?.[firstNext]); }
      if (b) b.onclick = () => {
        if (this.installing) return; this.installing = true; this.installingType = t;
        if (!g.installLoose(o.uid, t)) { this.installing = false; this.flushXp(); return; }
        clearTimeout(this.instT); this.instT = setTimeout(() => { if (this.installing) { this.installing = false; this.flushXp(); if (this.inspUid) this.inspect(this.inspUid); if (this.afterSnap) { this.toast(this.afterSnap, 'good', 2600); this.afterSnap = null; } } }, 1600); this.w.ghostPart?.(null); this.inspect(o.uid); this.w.animateInstall?.(o.uid, t);
        this.afterSnap = g.firstReady(o) ? 'Alle Teile sind drin. Schalt deinen PC ein!' : `${lab} eingebaut`;
      };
      (partsBox || sec).append(row);
    });
    // CPU-Start: der Grafikkarten-Platz bleibt erst mal frei – die Karte bestellt man später im Shop
    if (!need.includes('gpu')) { const gid = p.gpus[0], gi = gid ? PART[gid] : null; (partsBox || sec).append(h(`<div class="pcb-step ${gi ? 'done' : 'opt'}"><span class="ic">${partSvg('gpu')}${gi ? '<i class="tick"></i>' : ''}</span><div class="tx"><b>Grafikkarte</b><span>${gi ? esc(gi.name) : `Noch keine – der Prozessor schürft erst mal allein.${g.has('build') ? ' Eine Karte bestellst du im Shop.' : ''}`}</span></div></div>`)); }
    if (!running) {
      // Live-Vorschau: was der PC mit den eingebauten Teilen schafft
      const hs = [p.cpu, ...p.gpus].filter(Boolean).reduce((a, id) => a + (PART[id].hash.sha256 || 0), 0), watt = g.rigWatt(o);
      const rev = hs ? g.revenueNow({ sha256: hs }, 'BTC', 99) : 0, px = g.price('BTC') || 1, d1 = s.day + 1, per = COIN.BTC.emission?.(d1) * (g.fx?.('rev') ?? 1) / (g.netHashPay('BTC', d1) + (s.lastNet?.BTC || 0)); // wie Game.dayRates – dieselbe Zahl wie oben, sobald er läuft
      const cn = per > 0 ? hs * per : rev / px, rows = [['Rechenleistung', hs ? fmtHash(hs, 'sha256') : '–'], ['Verbrauch', !g.partIds(o).length ? '–' : p.psu ? `${watt} W von ${PART[p.psu].cap} W` : `${watt} W`], ['Ertrag / Tag', rev ? `<span class="pos">≈ ${cn >= 10 ? Math.round(cn).toLocaleString('de-DE') : fmtCoin(cn)} BTC</span> <span style="color:var(--dim)">(${fmtUSD(cn * px)})</span>` : '–']]; // wie Monitor und HUD (nicht auf ganze Coins gerundet)
      if (g.firstReady(o) || s.flags.pcBuilt) sec.append(h(`<div class="kv pcb-sum">${rows.map(([k, v]) => `<div class="k">${k}</div><div class="v">${v}</div>`).join('')}</div>`));
      const ready = g.firstReady(o), miss = g.firstMissing(o).length;
      const on = h(`<div class="sec start"><button class="btn primary big wide ${ready ? 'glow' : ''}" ${ready && !this.installing ? '' : 'disabled'}><span class="bi"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 3v8"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/></svg></span><span class="bt">PC einschalten</span></button>${ready ? '' : `<div class="pcb-left">Noch ${miss} ${miss === 1 ? 'Teil' : 'Teile'} bis zum Einschalten</div>`}</div>`);
      on.querySelector('button').onclick = () => this.powerOnSequence(o);
      sec.append(on);
    } else {
      const bp = this.w.bootPending; const done = h(`<div class="sec start two"><button class="btn big ${bp ? 'primary glow' : ''}">Zum Monitor</button><button class="btn big ${bp ? '' : 'primary'}">Ins Zimmer</button></div>`); const [bm, bw] = done.querySelectorAll('button'); bm.onclick = () => { const pr = this.w.room?.props?.find((x) => x.label === 'PC-Monitor') || this.w.room?.props?.find((x) => x.action === 'market'); const use = pr && this.monitorUse(pr); if (use && (bm.textContent === 'An den PC' || (bm.textContent === 'Zum Monitor' && !this.w.bootPending))) { this.closeInspector(); this.useProp(pr); return; } // gibt es am PC etwas zu tun: gleich der Browser auf dem passenden Reiter (Market.atPc), sonst nur die Kamera zum Bildschirm
      bm.classList.remove('glow', 'primary'); bw.classList.add('primary'); const mon = this.w.focusUid == null; if (mon) { this.w.focusObject?.(o.uid); bm.textContent = 'Zum Monitor'; } else { this.w.focusMonitor?.(); bm.textContent = use ? 'An den PC' : 'Zum PC'; if (use) { bm.classList.add('primary'); bw.classList.remove('primary'); } } }; bw.onclick = () => this.resume(); sec.append(done); // nach dem Hochfahren: „An den PC“ wie am Fadenkreuz
    }
    return sec;
  }
  // Der große Moment: Lüfter laufen an, Monitor bootet, erste Coins
  powerOnSequence(o) {
    const g = this.g; if (!g.startMining(o.uid)) return;
    const w0 = g.s.wallet.BTC; this.btcAtStart = w0.ex + w0.cold; this.slowUntil = performance.now() + 9000; this.bootUntil = performance.now() + BOOT_MS; // kurz hochfahren: Piep, Lüfter dreht hoch, dann tickt die Zahl
    this.audio?.boot ? this.audio.boot() : this.audio?.powerOn(); this.w.powerOn?.(o.uid); this.showRun = true; this.inspect(o.uid);
  }
  bestGpu() {
    const g = this.g; let best = null, bv = -Infinity; const elec = g.elecPrice(g.s.current);
    for (const it of g.partList('gpu')) { const c = g.bestCoin(it.hash, it.vram); const r = c ? g.revenueNow(it.hash, c, it.vram) : 0; const v = (r - it.watt / 1000 * 24 * elec) / Math.max(50, g.itemPrice(it)); if (v > bv) { bv = v; best = it; } }
    return best;
  }
  // Alle Teile eines Typs: kaufen und gleich einbauen (wie im Einbau-Fenster) – das alte Teil kommt ins Lager, nicht in den Verkauf
  partPicker(o, type, idx = 0) {
    const g = this.g, elec = g.elecPrice(g.facOf(o.uid)), slot = type === 'gpu' ? idx : null;
    const cur = type === 'gpu' ? o.parts.gpus[idx] : o.parts[type];
    const names = { mobo: 'Mainboard', cpu: 'Prozessor', psu: 'Netzteil', gpu: 'Grafikkarte' };
    const body = h(`<div><h2>${names[type]} wählen</h2><div class="list"></div></div>`);
    const list = body.querySelector('.list');
    if (cur) { const rm = h(`<div class="picker-row cur"><div><b>${esc(PART[cur].name)}</b><div class="s">eingebaut</div></div><div></div><button class="btn small">Ausbauen · ins Lager</button></div>`); rm.querySelector('button').onclick = () => { g.removePart(o.uid, type, idx); this.closeModal(); this.inspect(o.uid); this.toast(`${esc(PART[cur].name)} liegt im Lager${type === 'mobo' ? ' (mit CPU und Karten)' : ''}`, 'info', 3000); }; list.append(rm); }
    const parts = g.partList(type);
    const bestId = type === 'gpu' ? ((b) => { if (!b) return null; const c = g.bestCoin(b.hash, b.vram), el = g.elecPrice(g.s.current); return (c ? g.revenueNow(b.hash, c, b.vram) : 0) - (b.watt / 1000) * 24 * el > 0 ? b.id : null; })(this.bestGpu()) : null; // „Bester Wert“ nur mit Gewinn
    for (const it of parts) {
      if (it.id === cur) continue; // das eingebaute Modell steht schon oben („eingebaut · Ausbauen“) – keine zweite, graue Kaufzeile
      let s = `ab ${it.release.slice(0, 4)}`;
      if (type === 'gpu' || type === 'cpu') {
        const c = g.bestCoin(it.hash, it.vram || 99); const r = c ? g.revenueNow(it.hash, c, it.vram || 99) : 0; const cost = it.watt / 1000 * 24 * elec;
        const algos = Object.entries(it.hash).map(([a, v]) => `${ALGO_LABEL[a]} ${fmtHash(v, a)}`).slice(0, 3).join(' · ');
        const multi = g.has('coins'); s = `${it.watt} W${it.vram && multi ? ` · ${fmtNum(it.vram, it.vram < 1 ? 1 : 0)} GB` : ''} · ${algos}<br/>Schürft allein: ${c ? `<b class="${r - cost >= 0 ? 'pos' : 'neg'}">${fmtUSD(r - cost)}/Tag</b>${multi ? ` mit ${COIN[c].name}` : ''}` : 'kein lohnender Coin'}`;
      }
      if (type === 'psu') s = `${it.cap} W Kapazität`;
      if (type === 'mobo') s = `${it.slots} GPU-Slots (Rahmen: max. ${PLACEABLE[o.type].maxGpu})`;
      const pl = it.id === cur ? null : g.buyPlan(o, it.id, slot), price = pl?.total ?? g.itemPrice(it), why = pl?.why || '', short = !why && price > g.s.cash;
      if (pl?.psu) s += `<br/><span class="rc-dim">mit ${esc(PART[pl.psu].name)} (+${fmtUSD(pl.extra)}) – das alte Netzteil kommt ins Lager</span>`;
      const row = h(`<div class="picker-row ${it.id === cur ? 'cur' : ''}"><div><b>${esc(it.name)}</b>${it.id === bestId ? ' <span class="new">BESTER WERT</span>' : ''}${why ? ` <span style="color:#ff6b6b;font-size:11px">${esc(why)}</span>` : short ? ' <span style="color:#ff6b6b;font-size:11px">zu teuer</span>' : ''}<div class="s">${s}</div></div><div class="p" style="color:#ffb000;font-weight:700">${fmtUSD(price)}</div><button class="btn small primary" ${!pl || why || short ? 'disabled' : ''}>${it.id === cur ? 'Eingebaut' : `${g.parcelMode() ? 'Bestellen' : cur ? 'Tauschen' : 'Kaufen'}${pl?.psu ? ' + Netzteil' : ''}`}</button></div>`);
      row.querySelector('button').onclick = () => {
        if (g.parcelMode()) { const r = g.orderPlan(o.uid, it.id, slot); if (!r) { this.toast(esc(g.buyPlan(o, it.id, slot)?.why || 'Nicht genug Geld.'), 'bad'); return; } this.closeModal(); this.ordered(`${it.name}${r.psu ? ` + ${PART[r.psu].name}` : ''}`, ' Dann aus dem Lager einbauen.'); this.inspect(o.uid); return; }
        const revOf = () => { const sm = g.summary[g.facOf(o.uid)], a = sm?.per.get(o.uid); return a ? a.units.reduce((x, u) => x + u.rev, 0) * sm.throttle : 0; };
        const before = revOf(), r = g.buyInstall(o.uid, it.id, slot);
        if (!r) { this.toast(esc(g.buyPlan(o, it.id, slot)?.why || 'Nicht genug Geld.'), 'bad'); return; }
        this.closeModal(); this.inspect(o.uid);
        const after = revOf(); this.audio?.powerOn(); this.w.pulse?.(o.uid);
        this.toast(`Eingebaut${after > before + 0.005 ? ` · ${fmtUSD(before)} → <b>${fmtUSD(after)}</b> pro Tag` : ''}${r.psu ? ' (mit neuem Netzteil)' : ''}${cur || r.psu ? ' · Altteile im Lager' : ''}`, 'good', 4500);
      };
      list.append(row);
    }
    if (!list.querySelector('.picker-row:not(.cur)')) list.append(h(`<div class="picker-none">Im Shop gibt’s gerade ${{ gpu: 'keine andere', cpu: 'keinen anderen' }[type] || 'kein anderes'}.</div>`));
    this.openModal(body, 'narrow', 'parts', true); // Unterfenster des Inspektors
  }
  holderUI(o) {
    const g = this.g, def = PLACEABLE[o.type];
    const sec = h(`<div class="sec"><h4>Bestückung ${o.items.length} / ${def.slots}</h4></div>`);
    const groups = {};
    o.items.forEach((it) => { (groups[it.id] ||= { n: 0, b: 0 }); groups[it.id].n++; if (it.b) groups[it.id].b++; });
    for (const [id, gr] of Object.entries(groups)) {
      const d = PLACEABLE[id];
      const r = h(`<div class="slot filled"><span class="nm">${gr.n}× ${esc(d.name)}${gr.b ? ` <span class="neg">(${gr.b} defekt)</span>` : ''}</span><button class="btn small danger">Alle verkaufen</button></div>`);
      r.querySelector('button').onclick = (e) => { e.stopPropagation(); g.holderSellAll(o.uid, id); this.inspect(o.uid); };
      sec.append(r);
    }
    if (o.items.length < def.slots) {
      const devs = g.shopList('asic', g.facOf(o.uid)).filter((d) => def.id !== 'shelf' || !d.hydro).sort((a, b) => b.releaseDay - a.releaseDay);
      if (!devs.length) { sec.append(h('<div class="empty">Keine passenden Geräte im Handel.</div>')); return sec; } // ohne Auswahl keine Kauf-Knöpfe
      const sel = h('<select style="margin-top:6px"></select>');
      for (const d of devs) { const p = g.itemPrice(d); const r = g.revenueNow({ [d.algo]: d.hash }, g.bestCoin({ [d.algo]: d.hash }, d.vram || 99) || 'BTC', d.vram || 99) - d.watt / 1000 * 24 * g.elecPrice(g.facOf(o.uid)); const left = g.stockLeft(d); sel.append(h(`<option value="${d.id}" ${left === 0 ? 'disabled' : ''}>${esc(d.name)} – ${fmtUSD(p)} (${r >= 0 ? '+' : ''}${fmtUSD(r)}/Tag)${left === 0 ? ' · ' + g.stockText(d) : left !== Infinity ? ` · noch ${left} diesen Monat` : ''}</option>`)); }
      if (sel.selectedOptions[0]?.disabled) { const ok = [...sel.options].find((x) => !x.disabled); if (ok) sel.value = ok.value; }
      sec.append(sel);
      const row = h('<div class="row"></div>');
      const others = g.facObjects(g.facOf(o.uid)).filter((x) => x.type === o.type && x.items.length < def.slots);
      if (others.length > 1) { const ab = h(`<button class="btn small good" style="margin-top:6px">Alle ${others.length} ${esc(def.name.split(' (')[0])} hier auffüllen</button>`); ab.onclick = () => { let k = 0; for (const x of others) k += g.parcelMode() ? g.orderHolder(x.uid, sel.value, def.slots) : g.holderAdd(x.uid, sel.value, def.slots); this.toast(k ? `${k}× ${esc(PLACEABLE[sel.value].name)} ${g.parcelMode() ? 'bestellt – kommen morgen früh' : 'eingesetzt'}` : 'Nicht genug Geld.', k ? 'good' : 'bad', 3000); this.inspect(o.uid); }; sec.append(ab); }
      const pm = g.parcelMode(), pend = pm ? g.pendingHolder(o.uid) : 0; if (pend) sec.append(h(`<div class="rc-dim" style="margin-top:4px">${pend} ${pend === 1 ? 'Gerät' : 'Geräte'} unterwegs – kommen mit dem Paket ins Regal</div>`));
      for (const n of [1, 5, 25, 'max']) { if (n !== 'max' && n > def.slots) continue; const b = h(`<button class="btn small ${n === 'max' ? 'primary' : ''}">${n === 'max' ? (pm ? 'Auffüllen bestellen' : 'Auffüllen') : '+' + n}</button>`); b.onclick = () => { const k = pm ? g.orderHolder(o.uid, sel.value, n === 'max' ? def.slots : n) : g.holderAdd(o.uid, sel.value, n === 'max' ? def.slots : n); if (!k) this.toast('Nicht genug Geld oder kein Platz.', 'bad'); else if (pm) this.ordered(`${k}× ${PLACEABLE[sel.value].name}`, ' Beim Auspacken kommen sie gleich ins Regal.'); else this.toast(`${k}× ${PLACEABLE[sel.value].name} eingesetzt`, 'good', 2500); this.inspect(o.uid); }; row.append(b); }
      sec.append(row);
    }
    return sec;
  }

  // ---------- Ziele ----------
  // Eine Zeile: das erste offene Ziel, dessen Grund schon da ist (goalVisible). Bonusziele bleiben unsichtbar, bis man sie schafft (bonusDone).
  goals() {
    const el = $('#goals'), g = this.g, s = g.s;
    const ch = CHAPTERS[s.chapter];
    el.innerHTML = ''; this.shownGoal = null; this.goalLine = ''; this.goalLesson = null; // goalLesson: Ziel-Zeile ist eine Lektion („Karte ansehen“) – der Marker zeigt dann nicht auf Nachrichten
    const fin = () => { jobRows(this, el); this.evPill(el); el.classList.toggle('empty', !el.childElementCount); }; // unter dem Ziel: Aufträge (jobs.js), dann die aufgeschobene Entscheidung (evPill)
    const line = (txt, cls = '', title = '', extra = '') => (this.goalLine = txt, el.append(h(`<div class="goal ${cls}" ${title ? `title="${esc(title)}"` : ''}><div class="ck"></div><div>${esc(txt)}${extra}</div></div>`)));
    // Hindernis (offene Rechnung, Strom gesperrt, Papas Umschlag): ersetzt die Zeile, statt angehängt zu werden
    const blk = g.blocker?.();
    if (blk?.text) {
      const fac = blk.kind === 'trip' && s.unlocked.find((id) => !s.fac[id].mothball && g.summary[id]?.tripped);
      const sm = fac && g.summary[fac];
      const txt = sm ? `${powerOutText(sm)} (${FACILITY[fac].short}) · ${sm.mainTrip ? 'Gerät ausschalten' : 'Kasten öffnen'}` : blk.text;
      line(txt, `next block ${blk.kind || ''}`); fin(); return;
    }
    // Freischaltbarer Standort: eine Zeile – reicht das Konto nicht, erst sparen
    const fu = FACILITIES.find((f) => g.canUnlock(f.id));
    if (fu) { if (fu.cost > 0 && s.cash < fu.cost) line(`Spar ${this.money(fu.cost)} für ${FAC_ACC[fu.id] || fu.short}`, 'next', 'Kostet beim Einzug – dann durch die Tür', `<span class="cnt">${fmtNum(Math.max(0, Math.floor(s.cash)), 0)} / ${this.money(fu.cost)}</span>`); else line(`${fu.short} frei · ${this.unlockDoorText(fu.id)}`, 'next'); fin(); return; }
    const mc = g.moveCrates().filter((e) => g.liveSites().some((id) => g.placeableAllowed(PLACEABLE[e.type], id) && g.slotOk(id, PLACEABLE[e.type]))).length; if (mc) { this.goalLine = 'Umzugskisten auspacken'; el.append(h(`<div class="goal next"><div class="ck"></div><div>Umzugskisten auspacken <span class="cnt">${mc}</span></div></div>`)); fin(); return; } // nach dem Umzug: erst die Kisten
    if (!ch) { endlessGoals(this, el); fin(); return; }
    const first = ch.goals.find((x) => !s.goals[x.id]);
    let go = null; for (const x of ch.goals) { if (s.goals[x.id]) continue; if (this.goalVisible(x)) { go = x; break; } if (!x.skip) break; } // der Reihe nach; nur „Fülle …“ unter 70 % wird übersprungen
    if (!go) {
      // Wartezeit: bis das Kapitel weitergeht – Wartedatum = spätestes aus minDate und den orDates der offenen „Fülle …“-Ziele (Grund im Tooltip)
      const wd = ch.goals.filter((x) => !s.goals[x.id] && x.skip && x.orDate).reduce((d, x) => (g.orDate(ch, x) > d ? g.orDate(ch, x) : d), g.chMinDate?.(ch) || ch.minDate);
      const ww = first ? this.goalWait(first) : '', wdD = Math.max(toDay(wd), g.chReadyDay?.(ch) || 0); // Kapitel-Sperre: höchstens ein Wechsel pro 30 Tage (Game.chReadyDay)
      if (first?.id === 'gpuorder' && g.lesson() === 'market') { this.goalLesson = 'market'; line('Börse ansehen'); } // Anlernen: zwischen Einschalten und Shop – erst die Börse ansehen
      else if (ww) line(ww, 'wait'); // z. B. „Noch keine ASICs im Handel“
      else if (s.flags.miningStarted && s.day < wdD && ch.goals.every((x) => s.goals[x.id] || x.skip)) { const wi = new Date(wdD * 864e5).toISOString().slice(0, 10); line(ch.unlock ? `${FACILITY[ch.unlock].short} ab ${this.monthYear(wi)}` : `Finale ab ${this.monthYear(wi)}`, 'wait', toDay(wd) > s.day ? ch.waitText || '' : ''); }
      else { const les = g.lesson(), lt = les ? (les === 'parcel' && this.w.carry ? 'Paket am PC auspacken' : LESSON_LINE[les] || FEATURES[les]?.title) : ''; if (lt) { this.goalLesson = les; line(lt); } else if (s.flags.miningStarted) line('PC schürfen lassen', 'wait'); } // nie leer: die laufende Lektion (ohne Taste), sonst weiter schürfen
      fin(); return;
    }
    this.shownGoal = go;
    let prog = '';
    if (go.progress && !(go.id === 'pcbuild' && this.w.facId === 'keller')) { const [cur, tgt, kind, fid] = go.progress(s, g.helpers(), g); if (kind === 'n' || kind === 'fill' || kind === 'use') prog = this.goalProg(cur, tgt, kind, fid); else if (kind === 'parts') { const lp = this.lastPick && performance.now() - this.lastPick.at < 1200 ? `<span class="lastpick">+ ${PNAME[this.lastPick.t]}</span>` : ''; prog = `<span class="cnt">${cur} / ${tgt}</span>${lp}`; } else { const f = (v) => (kind === 'hash' ? fmtHash(v) : fmtUSD(v)); prog = `<span class="cnt">${f(Math.max(0, cur))} / ${f(tgt)}</span>`; } }
    // Bezahl-Ziele: Fortschritt aus Konto + verkaufbaren Coins (Börse und Cold-Wallet) bis zum offenen Rest
    const left = go.action ? g.payLeft(go) : 0, paid = go.action ? g.payPaid(go) : 0;
    if (go.action) { const fund = Math.min(g.payFunds(), left); prog = `<span class="cnt" title="Konto und Coins (nach Gebühr) – was auf dem Konto fehlt, wird beim Bezahlen aus den Coins verkauft">${fmtNum(Math.floor(fund), 0)} / ${this.money(left)}</span>`; }
    const gk = s.chapter + ':' + go.id, enter = gk !== this.goalKey; this.goalKey = gk;
    const bag = s.loose && !s.flags.miningStarted && go.id === 'collect' ? `<span class="bag">${g.firstNeed().map((t) => `<i class="${s.loose[t] ? 'miss' : 'got'}" title="${PNAME[t]}${s.loose[t] ? ' – noch nicht gefunden' : ' – eingesammelt'}">${partSvg(t, 16)}${s.loose[t] ? '' : '<b class="tk"></b>'}<em>${{ mobo: 'Mainboard', cpu: 'Prozessor', gpu: 'Grafikkarte', psu: 'Netzteil' }[t]}</em></i>`).join('')}</span>` : '';
    const step = this.goalStep(go);
    const gtext = step || ((go.id === 'sell' && !g.has('market') ? 'PC schürfen lassen' : go.id === 'pcbuild' && this.w.facId === 'keller' ? 'Zurück in die Wohnung' : go.text) + (go.skip && ch.unlock && !ch.hard ? ` → ${FACILITY[ch.unlock].short} sofort` : '')); // kurz: höchstens ein paar Wörter; „sofort“ nur, wenn ein voller Standort das Wartedatum wirklich aufhebt (Game.chSkip)
    this.goalLine = gtext;
    const row = h(`<div class="goal ${enter ? 'enter' : ''}" ${go.orDate && !go.skip ? `title="Sonst ab ${this.monthYear(g.orDate(ch, go))} auch so"` : ''}><div class="ck"></div><div>${bag ? `<div class="goal-line">${esc(gtext)}${step ? '' : prog}</div>${bag}` : `${esc(gtext)}${step ? '' : prog}`}</div></div>`);
    if (go.action) { const b = h(`<button class="btn small primary">${kbd('goal')}${esc(paid > 0 && left > 0 ? `Rest überweisen · ${fmtUSD(left)}` : go.action.label)}</button>`); b.disabled = !g.canPayGoal(go); b.onclick = () => { if (g.goalAction(go)) { this.toast('✔ Erledigt!', 'good'); this.goals(); } }; row.lastElementChild.append(b); }
    this.goalPlace = null;
    if (step === 'Gehäuse aufstellen') { const st = this.rigStock(s.current); if (st) { this.goalPlace = st.key; const pb = h(`<button class="btn small primary">${kbd('goal')}Aufstellen</button>`); pb.onclick = () => this.placeFromStock(st.key); row.lastElementChild.append(pb); } }
    if (go.open === 'company' && g.has('company')) { const cb = h(`<button class="btn small primary">${kbd('company')}Ausbauten</button>`); cb.onclick = () => this.company(); row.lastElementChild.append(cb); } // z. B. Opas Nachtstromzähler
    el.append(row); fin();
  }
  // Erste ASIC-Miner (nicht FPGA, nicht USB-Stick) im Handel? Sonst wartet das Ziel „Ersten ASIC-Miner kaufen“ (erst Februar 2013)
  asicDay() { const ds = PLACEABLES.filter((d) => d.kind === 'device' && d.look !== 'fpga' && d.look !== 'usb' && d.algo === 'sha256' && d.release); return ds.length ? ds.map((d) => d.release).sort()[0] : null; }
  asicOk() { const g = this.g; return PLACEABLES.some((d) => d.kind === 'device' && d.look !== 'fpga' && d.look !== 'usb' && g.available(d)); }
  // Warte-Zeile für ein Ziel, das noch nicht gehen kann (sonst '')
  goalWait(go) {
    if (go.id === 'wfpga') { const f1 = PLACEABLE.fpga1; if (f1 && f1.releaseDay > this.g.s.day) return `FPGAs gibt es ab ${this.monthYear(f1.release.length === 7 ? f1.release + '-01' : f1.release)}`; } // Entspannt: Werkstatt schon vor Juli 2011
    if (go.id === 'asic' && !this.g.s.flags.boughtAsic && !this.asicOk()) return 'Noch keine ASICs im Handel';
    return '';
  }
  // Grund schon da? Ziele erscheinen erst nach ihrer Nachricht bzw. Freischaltung; „Fülle …“ erst ab etwa 70 %
  goalVisible(go) {
    const g = this.g, s = g.s, tut = !!s.flags?.tutor, unread = (id) => s.messages.some((m) => m.id === id && !m.read);
    if (go.skip) { if (!go.progress) return true; const [cur, tgt] = go.progress(s, g.helpers(), g); return tgt > 0 && cur / tgt >= 0.7; }
    if (go.id === 'papa1') return !!s.flags.papa1 || s.messages.some((m) => m.id === 'mKrause'); // Herr Krause meldet sich wegen der Nachzahlung
    if (go.id === 'asic' && !s.flags.boughtAsic && !this.asicOk()) return false; // erste ASICs erst ab Februar 2013 (Warte-Zeile: goalWait)
    if (go.id === 'sell' && g.has('market') && !this.sellWorth()) return false; // erst, wenn sich ein Verkauf lohnt – die Börse sagt bis dahin „komm in ein paar Tagen wieder“
    if (!tut) return true;
    if (go.id === 'settle') return !unread('m0p'); // erst Papas Nachricht lesen
    if (go.id === 'collect') return (!g.ideaPending?.() && !unread('m0b')) || Object.keys(s.loose || {}).length < (s.looseN || 4); // Deniz' Idee gelesen (oder schon ein Teil gefunden)
    if (go.id === 'gpuorder') return g.has('build'); // Deniz' Shop-Nachricht
    if (go.id === 'rig2') return g.has('rigs'); // „Mehr PCs“
    return true;
  }
  // Was ist gerade der nächste Handgriff? Ersetzt den Zieltext, statt eine zweite Zeile aufzumachen
  goalStep(go) {
    const g = this.g, s0 = g.s;
    if (go.id === 'gpu') { const bag = g.bagList('gpu'), pc0 = g.facObjects('kinder').find((x) => x.type === 'tower' && x.parts); if (bag.length) return !pc0 || bag.some((b) => !g.psuWhy(pc0, b.id)) ? '' : 'Stärkeres Netzteil einbauen'; if (s0.parcels?.length) return this.w.carry ? 'Paket am PC auspacken' : 'Paket holen'; if (s0.orders?.length) return 'Abends ins Bett'; return ''; } // Hindernis ersetzt die Zeile (das Wie steht im Inspektor)
    if (go.id === 'tech' && !s0.flags.robiGift && PLACEABLE.robi && g.skillLock?.(PLACEABLE.robi) && !g.s.unlocked.some((id) => (s0.fac[id]?.objects || []).some((o) => o.type === 'robi'))) return 'Robi-Fähigkeit lernen'; // ohne Fähigkeit gibt es Robi nicht im Shop
    if (go.id === 'wfpga') { const f1 = PLACEABLE.fpga1, ww = this.goalWait(go); if (ww) return ww; if (f1 && g.skillLock?.(f1)) return 'FPGA-Fähigkeit lernen'; if (s0.unlocked.some((id) => (s0.fac[id]?.objects || []).some((o) => g.bitNeed?.(o)))) return 'Bitstream laden'; return ''; } // zählt erst mit geladenem Bitstream
    if (go.id === 'rzfw' && g.skOn?.() && !g.knows?.('firmware')) return 'Firmware-Fähigkeit lernen';
    if (go.id === 'rzhalv' && s0.day < toDay('2016-07-10')) return 'Halving im Juli 2016 abwarten'; // Ziele mit Datum: kurze Wartezeile statt einer Aufgabe, die noch nicht geht
    if (go.id === 'rzboom' && (g.price('BTC') || 0) < 1e4) return 'Bitcoin noch unter 10.000 $';
    const site = { rig2: 'kinder', openrig: 'keller' }[go.id]; if (!site || !g.has('rigs') || !g.s.unlocked.includes(site)) return '';
    if (this.rigStock(site)) return g.s.current === site ? 'Gehäuse aufstellen' : `Gehäuse ${site === 'kinder' ? 'in der Wohnung' : 'im Keller'} aufstellen`; // ausgepackter Bausatz wartet: erst hinstellen (Knopf an der Ziel-Zeile)
    if (g.facObjects(site).some((o) => g.osNeed?.(o) && g.pcReady(o))) return 'Betriebssystem installieren'; // Fähigkeiten: ohne System schürft er nicht
    if (g.kitsOpen(site).length) return g.s.current === site ? 'Teile einbauen' : `Teile ${site === 'kinder' ? 'in der Wohnung' : 'im Keller'} einbauen`;
    return '';
  }
  // Ausgepacktes Gehäuse (kein Umzug), das an diesem Standort Platz hat – für „Gehäuse aufstellen“
  rigStock(site) { const g = this.g; return g.stockGroups().find((x) => { const d = PLACEABLE[x.e.type]; return d?.kind === 'rig' && !x.e.moved && g.placeableAllowed(d, site) && g.slotOk(site, d); }) || null; }
  // Taste G: Bezahl-Aktion des sichtbaren Ziels (z. B. die Strom-Nachzahlung) – ohne sichtbares Bezahl-Ziel tut G nichts
  goalActionKey() {
    if (this.evWaiting() && this.evKeyFree()) return this.evReopen(); // aufgeschobene Entscheidung: die Ziel-Taste holt sie zurück, wenn es am Ziel nichts zu tun gibt
    const s = this.g.s, ch = CHAPTERS[s.chapter]; if (!ch) return egoalKey(this);
    if (this.goalPlace && this.goalLine === 'Gehäuse aufstellen') { const k = this.goalPlace; this.placeFromStock(k); return true; } // ausgepacktes Gehäuse: G stellt es auf
    const go = this.shownGoal; if (!go?.action || s.goals[go.id] || !ch.goals.includes(go)) return false;
    const left = this.g.payLeft(go);
    if (!this.g.canPayGoal(go)) { this.toast(`Du brauchst ${fmtUSD(left)}.`, 'bad'); return false; }
    if (this.g.goalAction(go)) { this.toast(`✔ ${esc(this.g.payPaid(go) > left ? `${fmtUSD(left)} überwiesen` : go.action.label)} – erledigt!`, 'good'); this.audio?.cash(); this.goals(); this.top(); return true; }
    return false;
  }
  // Bonusziel geschafft: Überraschung mit Belohnung (vorher nirgends angekündigt)
  bonusDone(b) {
    const rw = this.g.rewardText(b.reward);
    this.milestone(b.text, rw, 'Bonus geschafft');
    this.toast(`<b>Bonus geschafft:</b> ${esc(b.text)}${rw ? ` – ${esc(rw)}` : ''}`, 'good', 8000);
  }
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
    if (el.dataset.t !== t) { el.dataset.t = t; el.innerHTML = t; el.classList.toggle('hidden', !t); if (t) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } }
  }
  unlock(id) {
    const f = FACILITY[id];
    if (!this.g.unlockFacility(id)) { this.toast(`Du brauchst ${fmtUSD(f.cost)}.`, 'bad'); return; }
    if ((id === 'keller' || id === 'kinder') && this.w.hoff) { // im Haus: kein Teleport, die Kellertür ist jetzt offen (auch nicht aus der Karte)
      if (this.w.empire) { this.w.hideEmpire(); this.pause(false); this.w.setMode('play'); }
      if (this.w.facId === 'keller') this.w.reloadHere(); else this.w.prewarmHouse?.(); // verstaubten Keller gegen den freien tauschen (unter der Story-Karte)
      this.houseMove(this.w.facId); if (this.w.facId !== id) this.walkGoal = { id, until: performance.now() + 90000 };
    } else this.switchSite(id);
    const ci = CHAPTERS.findIndex((c) => c.unlock === id);
    const next = CHAPTERS[ci + 1];
    const k0 = FACILITIES[0], cd = this.capDevices(f), rent = this.facRent(id), xf = (v) => `${(v < 10 ? Math.round(v * 10) / 10 : Math.round(v)).toLocaleString('de-DE')}×`; // Faktoren ehrlich: 4,5 kW statt 1,8 kW sind 2,5×, nicht 3×
    this.story(next?.title || f.name, `${(this.g.s.flags.shopLost && next?.introLost) || next?.intro || ''}<br/><br/><b>${esc(f.name)}</b> – ${esc(f.place)}<br/>${fmtNum(f.w, f.w % 1 ? 1 : 0)} × ${fmtNum(f.d, f.d % 1 ? 1 : 0)} m · ${this.kwText(f.power[0].kw)} Anschluss${rent ? ` · Miete ${this.money(rent)}/Monat ab dem ersten Gerät` : ''}<br/><i>${esc(f.desc)}</i><br/><br/>${cd ? `Platz für bis zu <b>${cd.n.toLocaleString('de-DE')}</b> Miner in ${cd.in}` : `<b>${f.slots}</b> Stellplätze`} · <b>${xf((f.w * f.d) / (k0.w * k0.d))}</b> so groß wie deine erste Bude · <b>${xf(f.power[0].kw / k0.power[0].kw)}</b> so viel Strom.`);
    this.onModalClose = () => setTimeout(() => this.offerMove(id), 300); // danach: Geräte mitnehmen? (V2)
  }

  // ---------- Dock ----------
  dock() {
    const el = $('#dock'), g = this.g;
    const unread = unreadChats(g.s); // wie Handy-Reiter und PC-Reiter (market.js); eine offene Entscheidung zeigt die Pille unter dem Ziel
    const skN = g.has('skills') && g.s.sk && g.skillsOpenN() ? g.fpFree() : 0; // Zahl = freie Punkte (wie oben im Baum), nur wenn man davon gerade etwas lernen kann
    el.innerHTML = '';
    const btns = [
      ['', 'Shop', 'B', () => this.toggleBuild()], ['', 'Börse', 'M', () => this.market()], ['', 'Handy', 'H', () => this.phone(), unread], ['', this.budeName(), 'C', () => this.company()],
      ['', 'Fähigkeiten', 'T', () => this.skills(), skN], ['', 'Logbuch', 'L', () => this.ranking(), this.achNew || 0], ['', this.w.empire ? 'Zurück' : 'Karte', 'K', () => this.toggleMap()], ['', 'Menü', 'ESC', () => this.menu()],
    ];
    const need = { B: 'build', M: 'market', H: 'phone', C: 'company', T: 'skills', L: 'ranking', K: 'map' };
    const act = document.body.classList.contains('show-build') ? 'B' : this.w.empire ? 'K' : ({ market: 'M', phone: 'H', intro: 'H', company: 'C', skills: 'T', ranking: 'L', menu: 'ESC' })[this.modalKind] || (this.paused ? 'ESC' : null);
    const les = g.lesson(), lf = les && (les === 'bills' ? 'phone' : FEATURES[les]?.by || les); // Anlernen: der Knopf der laufenden Lektion leuchtet (Monatsabrechnung: das Handy)
    for (const [ic, l, key, fn, b] of btns.filter((x) => !need[x[2]] || g.has(need[x[2]]))) { const kl = need[key] ? KH(need[key]) : key; const e = h(`<button class="${act === key ? 'on' : ''} ${lf && need[key] === lf ? 'learn' : ''}" title="${l} (${kl})">${ic}${l}<span class="key">${kl}</span>${b ? `<span class="bdg">${b}</span>` : ''}</button>`); e.onclick = () => { if (this.stickyModal()) return; fn(); }; el.append(e); }
    el.classList.toggle('solo', el.childElementCount <= 1); // nur „Menü“: die Leiste oben bliebe verwaist – dann weg (Esc tut's auch)
    this.dockFit();
  }
  // Tasten in der Leiste immer zeigen – nur wenn es wirklich nicht passt (schmales Fenster, viele Knöpfe), fallen sie weg statt dass Knöpfe umbrechen
  dockFit() { const el = $('#dock'); if (!el) return; el.classList.remove('tight'); if (el.offsetWidth && el.scrollWidth > el.clientWidth + 1) el.classList.add('tight'); }
  toggleMap() {
    this.g.learned?.('map');
    if (this.w.empire) { this.w.hideEmpire(); this.pause(false); this.w.setMode('play'); }
    else { this.resume(); this.w.showEmpire(); }
  }

  // ---------- Modals ----------
  // Nie zwei Fenster übereinander: ein neues Fenster schließt Shop und Inspektor. child: Unterfenster des Inspektors (Teile-Auswahl, Umzug) –
  // der Inspektor wartet ausgeblendet und kommt beim Schließen zurück (Esc schließt genau das oberste Fenster).
  openModal(node, cls = '', kind = null, child = false) {
    document.getElementById('lvup')?.remove();
    if (document.body.classList.contains('show-build')) document.body.classList.remove('show-build');
    const sub = child && !!this.inspUid; if (this.inspUid) { if (sub) $('#inspector').classList.add('hidden'); else this.closeInspector(); }
    this.modalBack = sub ? 'insp' : kind === 'phone' && this.modalKind === 'phone' && this.modalBack === 'company' ? 'company' : null; // Handy aus der Bude: Reiterwechsel im Handy bleibt dieselbe Ebene (Esc → Bude)
    this.openUI(); const m = $('#modal'); m.classList.remove('hidden'); const card = m.querySelector('.modal-card'); card.className = 'modal-card ' + cls; card.classList.toggle('device-card', child); card.scrollTop = 0; /* neues Fenster beginnt oben (reCompany stellt die Position selbst wieder her) */ const b = m.querySelector('.modal-body'); b.innerHTML = ''; b.append(node); this.modalKind = kind; document.body.dataset.modal = kind || ''; this.dock(); this.fitModal(); }
  // Großes Fenster und Kontostand oben links nie übereinander (1366×768: „Meine Bude“ unter der BTC-Zeile): das Fenster rutscht unter die Anzeige
  // und scrollt dann; reicht der Platz dafür nicht, tritt die Anzeige zurück. Gilt für jedes Fenster in #modal, nicht nur für eins.
  fitModal() {
    const m = $('#modal'), card = m?.querySelector('.modal-card'); if (!card) return;
    const st = card.scrollTop; m.style.paddingTop = ''; card.style.maxHeight = ''; document.body.classList.remove('modal-hud-off');
    if (m.classList.contains('hidden') || innerWidth < 721) { card.scrollTop = st; return; } // schmal: das Fenster liegt ohnehin über dem HUD
    const scale = uiSkala(), x0 = card.offsetLeft, x1 = x0 + card.offsetWidth, y0 = card.offsetTop, y1 = y0 + card.offsetHeight; let b = 0; // offset*: ohne die Einblend-Animation (transform)
    for (const e of document.querySelectorAll('#top .stat')) { const q = e.getBoundingClientRect(); if (q.width && q.height && getComputedStyle(e).visibility !== 'hidden' && q.right / scale > x0 && q.left / scale < x1 && q.bottom / scale > y0 && q.top / scale < y1) b = Math.max(b, q.bottom / scale); }
    if (b) {
      const top = Math.ceil(b + 12), room = innerHeight / scale - top - Math.max(12, parseFloat(getComputedStyle(m).paddingBottom) || 0);
      if (room >= Math.min(card.offsetHeight, 420)) { m.style.paddingTop = `${top}px`; if (room < card.offsetHeight) card.style.maxHeight = `${Math.floor(room)}px`; }
      else document.body.classList.add('modal-hud-off');
    }
    card.scrollTop = st; // kurzes Zurücksetzen beim Messen verschiebt die Scroll-Position nicht
  }
  closeInspector() { if (!this.inspUid) return; this.inspUid = null; $('#inspector').classList.add('hidden'); this.w.select(null); this.w.focusObject?.(null); this.w.ghostPart?.(null); this.pickType = null; this.showRun = false; this.osWiz = null; }
  closeModal() { const wasEvent = this.modalKind === 'event', back = this.modalBack; this.modalBack = null; if (back === 'insp' && this.inspUid) $('#inspector').classList.remove('hidden'); $('#modal').classList.add('hidden'); this.modalKind = null; document.body.dataset.modal = ''; this.dock(); const cb = this.onModalClose; this.onModalClose = null; cb?.(); if (wasEvent && this.g.s.ev?.open) this.evSnooze = this.g.s.ev.open.key; else if (this.g.s.ev?.open) setTimeout(() => this.tryEvent(), 500); this.evPill(); if (!this.inspUid && !document.body.classList.contains('show-build') && $('#modal').classList.contains('hidden') && (this.w.mode === 'ui')) this.w.setMode('play'); }
  story(title, html, btn = 'Los geht’s') {
    const n = h(`<div class="story"><div class="ch">${esc(title)}</div><p>${html}</p><div class="row" style="justify-content:flex-end"><button class="btn primary">${btn}</button></div></div>`);
    n.querySelector('button').onclick = () => this.closeModal();
    this.openModal(n, 'narrow', 'story');
  }

  // ---------- Lebendige Welt: Gespräche & Fundstücke ----------
  promptLife(aim) {
    if (aim.keep) { const k = KEEPSAKE[aim.keep]; return `${kbd('use')}${esc(k?.label || 'Etwas')} aufheben<div class="st">Sieht nach einer Erinnerung aus</div>`; }
    const s = this.g.s, who = talkWho(s, aim.prop.who), p = PEOPLE[who];
    const today = s.talk?.last?.[who] === s.day;
    return `${kbd('use')}Mit ${esc(p.as)} reden<div class="st">${esc(p.role(s))}${today ? ' · heute schon gesprochen' : ''}</div>`;
  }
  talk(who0) {
    if (who0 === 'papa' && papaTalk(this)) return; // Papas Miner: Kurssturz (halten oder verkaufen), Abschluss
    const r = talkTo(this.g, who0, this.w.facId); if (!r) return;
    const heart = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>';
    const pips = `<i class="tk-pips" title="Einmal pro Woche zählt ein Gespräch für eure Beziehung">${Array.from({ length: TALK_REL.quarters }, (_, i) => `<b class="${i < r.quarters ? 'on' : ''}"></b>`).join('')}</i>`;
    const joy = r.relUp ? `<span class="tk-joy up">${heart}${esc(r.person.as)} mag eure Gespräche · Beziehung +1</span>` : r.joy ? `<span class="tk-joy">${heart}${esc(r.name)} freut sich${r.capped ? '' : pips}</span>` : '<span></span>';
    const n = h(`<div class="story talk"><div class="tk-who"><span class="tk-av">${faceSvg(r.who)}</span><div class="tk-n"><b>${esc(r.name)}</b><small>${esc(r.role)}</small></div></div><p class="tk-line">„${r.line}“</p><div class="tk-foot">${joy}<button class="btn primary">Bis später</button></div></div>`);
    n.querySelector('button').onclick = () => this.closeModal();
    this.openModal(n, 'narrow', 'talk');
    if (r.relUp) this.audio?.cash?.();
    this.refresh?.();
  }
  pickKeep(id) {
    const k = KEEPSAKE[id]; if (!k || this.g.s.keep?.[id]) return;
    this.w.keepFx(id);
    if (!pickKeepsake(this.g, id)) return;
    this.audio?.install?.(); this.refresh?.();
    setTimeout(() => this.keepCard(k), 480);
  }
  keepCard(k) {
    const s = this.g.s, n0 = keepsakeCount(s), all = KEEPSAKES.length;
    let pic = ''; try { pic = this.w.keepThumb?.(k.id) || ''; } catch (e) { pic = ''; }
    const n = h(`<div class="story keep"><div class="kp-tag">Fundstück ${n0} von ${all}</div>${pic ? `<div class="kp-pic"><img src="${pic}" alt=""></div>` : ''}<div class="ch">${esc(k.name)}</div><p>${k.text}</p><div class="kp-gain"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>${esc(k.gain)}</div>${n0 >= all ? '<div class="kp-all">Alle Erinnerungsstücke gefunden. Schatzsucher!</div>' : ''}<div class="row" style="justify-content:flex-end"><button class="btn primary">Einstecken</button></div></div>`);
    n.querySelector('button').onclick = () => this.closeModal();
    this.openModal(n, 'narrow', 'keep');
  }
  face(k) { return faceSvg(k); } // gezeichnete Gesichter für die Chats (chat.js)
  // Start ohne Handy: Brief von Deniz bzw. Papas Umschlag lesen (E nimmt ihn, Esc oder E legt die Karte weg)
  letterCard(who) {
    const g = this.g, L = LETTERS[who]; if (!L || !g.s.letters || g.s.letters[who]) return;
    const lines = typeof L.lines === 'function' ? L.lines(this.money(g.s.envelope > 0 ? g.s.envelope : g.s.papaLoan?.total || g.s.cash)) : L.lines; // neues Spiel: das Startgeld liegt noch im Umschlag
    const n = h(`<div class="story letter lt-${who}"><div class="lt-paper"><div class="lt-h">${esc(L.title)}</div>${lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div><div class="row" style="justify-content:flex-end"><button class="btn primary">${who === 'papa' ? 'Einstecken' : 'Weglegen'} ${kbd('use')}</button></div></div>`);
    n.querySelector('button').onclick = () => this.closeModal();
    this.audio?.click?.(); this.letterAt = performance.now();
    this.openModal(n, 'narrow', 'letter');
    if (who === 'papa') this.onModalClose = () => g.readLetter('papa'); // Papas Geld erst beim Einstecken (Knopf, E, Esc, ✕) – dann blinkt die Kasse und es kommt „+1.000 $ von Papa“
    else g.readLetter(who); // gelesen: das Modell verschwindet vom Tisch, Deniz' Brief schaltet „Runter in den Keller“ frei
  }
  // Ohne Handy: Nachrichten warten im Messenger am PC – kurzer Hinweis (höchstens alle paar Sekunden), „Uh-oh“, der Monitor blinkt (monitor.js)
  pcMsg() {
    this.w.screensDirty = true; this.dock(); this.keysHint();
    if (this.mk?.where) { this.audio?.message?.(); return; } // Browser am PC offen: Chat zeigt sie gleich, sonst steht die Zahl am Reiter „Nachrichten“ – kein „am PC“-Toast, man sitzt ja davor
    const now = performance.now(); if (this.pcMsgAt && now - this.pcMsgAt < 8000) return; this.pcMsgAt = now; // 0 heißt „noch nie“, auch in den ersten acht Sekunden nach dem Laden
    // Jubel geht vor: steht gerade ein Erfolgs-Toast („Dein PC läuft!“, „… × so schnell!“), wartet der Hinweis, bis er weg ist (bei offenem Fenster sieht man nur den letzten Toast)
    const t0 = now, show = () => { if (this.mk?.where) return; if ([...$('#toasts').children].some((e) => e.classList.contains('good')) && performance.now() - t0 < 20000) { setTimeout(show, 500); return; } this.audio?.uhoh?.(); this.toast('Neue Nachricht am PC', 'info', 4200); };
    setTimeout(show, 300); // inzwischen am PC: kein Toast
  }
  // Ereignis entschieden: Frage, eigene Antwort (rechts) und Reaktion landen im Chat der Person – die Reaktion bei der, die spricht („<b>Kemal:</b> …“)
  eventChat(e, intro, label, reply) {
    const g = this.g; if (!e?.from || !g.chatLog) return;
    const plain = (t) => String(t || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(), unq = (t) => t.replace(/^„(.*)“$/s, '$1');
    let who = e.from, text = plain(reply); const m = /^<b>([^<:]+):<\/b>\s*/.exec(String(reply || '')); if (m) { who = m[1].trim(); text = plain(String(reply).slice(m[0].length)); }
    g.chatLog(e.from, [{ text: unq(plain(intro)) }, { me: true, text: plain(typeof label === 'function' ? label(g) : label) }]);
    if (text) g.chatLog(who, [{ text: unq(text) }]);
    this.mk?.onMessage?.();
  }

  // Börse: eigene Seite (market.js) – als Fenster (M) oder am PC-Monitor (useProp → Market.atPc)
  market(update = false) { (this.mk ||= new Market(this)).show(update); }

  phone(tab = null) {
    this.g.learned?.('phone'); this.ringOff?.(); this.ringOff = null;
    const g = this.g;
    const unread = unreadChats(g.s), prevTab = this.modalKind === 'phone' ? this.phoneTab : null;
    const tabs = ['msgs', ...(this.contactsOk() ? ['contacts'] : []), ...(this.kontoOk() ? ['konto'] : [])]; // Reiter erst mit Grund (Papas Darlehen, erste Abrechnung)
    tab = tab || (unread || g.s.ev?.open ? 'msgs' : this.phoneTab || 'msgs'); if (!tabs.includes(tab)) tab = 'msgs'; this.phoneTab = tab;
    const newC = CONTACTS.filter((c) => g.contactMet(c.id) && !g.contactOn(c.id)).length, owe = g.owed?.() > 0;
    const body = h(`<div><h2>Handy</h2>${tabs.length > 1 ? `<div class="ph-tabs" role="tablist">${tabs.map((t) => `<button class="btn small ${tab === t ? 'on' : ''}" data-t="${t}">${{ msgs: `Nachrichten${unread ? ` <span class="ph-n">${unread}</span>` : ''}`, contacts: `Kontakte${newC ? ` <span class="ph-n">${newC}</span>` : ''}`, konto: `Konto${owe ? ' <span class="ph-n ph-warn">!</span>' : ''}` }[t]}</button>`).join('')}</div>` : ''}<div class="phone"></div></div>`);
    body.querySelectorAll('.ph-tabs button').forEach((b) => { b.onclick = () => this.phone(b.dataset.t); });
    const ph = body.querySelector('.phone');
    if (tab === 'contacts') { this.phoneContacts(ph); this.openModal(body, 'narrow', 'phone'); this.dock(); return; }
    if (tab === 'konto') { g.learned?.('konto'); this.phoneKonto(ph); this.openModal(body, 'narrow', 'phone'); this.dock(); return; }
    // Nachrichten: oben die Mahnung (billMsg), darunter die Chats – eine Zeile pro Person, darin der Verlauf (chat.js, dieselbe Ansicht wie am PC)
    const bm = this.billMsg(); if (bm) ph.append(bm);
    const pc = (this.phoneChat ||= new ChatView(g, { face: (k) => faceSvg(k), money: (v) => this.money(v), onEvent: () => { this.evSnooze = null; this.closeModal(); this.eventCard(); }, onCall: (id) => this.callContact(id),
      onRead: () => { const n = unreadChats(g.s), b = document.querySelector('#modal .ph-tabs [data-t="msgs"]'); if (b) b.innerHTML = `Nachrichten${n ? ` <span class="ph-n">${n}</span>` : ''}`; this.dock(); this.keysHint(); this.goals(); this.w.screensDirty = true; } }));
    if (prevTab !== 'msgs') pc.who = null; ph.append(pc.el);
    this.openModal(body, 'narrow', 'phone'); pc.render(); this.dock();
  }
  // Mahnung im Handy: wie viel, bis wann, was sonst passiert – mit „Jetzt zahlen“ bzw. „Coins verkaufen“
  billMsg() {
    const g = this.g, s = g.s, o = s.bills?.open; if (!o) return null;
    const amt = g.owed(), st = Math.min(3, o.stage), where = siteIn(o.sites || []);
    const next = o.stage >= 3 ? `${where.charAt(0).toUpperCase() + where.slice(1)} bleibt der Strom aus, bis alles bezahlt ist.` : o.stage === 2 ? `Sonst wird ${where} der Strom abgestellt.` : `Sonst kommt die ${o.stage === 0 ? '2. Mahnung' : 'letzte Mahnung'} mit Gebühr.`;
    const card = h(`<div class="msg decide bill st${st}"><div class="fr">${esc((o.who || [])[0] || 'Rechnung')}<span>${esc(BILL_STAGE[st])}</span></div><div class="bl-amt"><b>${fmtUSD(amt)}</b> offen${o.stage >= 3 ? ' · Strom abgestellt' : ` · zahlen bis <b>${fmtDate(o.due)}</b>`}</div><div class="bl-next">${esc(next)}</div><div class="row"></div></div>`);
    const row = card.querySelector('.row'), done = () => { this.audio?.cash?.(); this.phone('msgs', null); };
    if (g.billPayable(amt)) { const b = h(`<button class="btn small primary">Jetzt zahlen · ${fmtUSD(amt)}</button>`); b.onclick = () => { if (g.payBills(false)) done(); }; row.append(b); }
    else if (g.billCoinOk()) { const base = Math.max(0, s.cash) + (g.exchangeValue?.() || 0), fk = 1 - (g.tradeFee?.() || 0), lim = (s.limits || []).reduce((v, l) => v + l.n * (g.price(l.coin) || 0) * fk, 0), useLim = lim > 0 && base < amt - 1e-6, cold = base + lim < amt - 1e-6; const b = h(`<button class="btn small primary">Coins verkaufen und zahlen${useLim && cold ? ' (Limit-Orders und Cold-Wallet)' : useLim ? ' (löst Limit-Orders auf)' : cold ? ' (auch aus der Cold-Wallet)' : ''}</button>`); b.onclick = () => { if (g.payBills(true)) done(); }; row.append(b); }
    if (g.papaHelpOk() && !g.billPayable(amt)) { const b = h('<button class="btn small">Papa um Hilfe bitten</button>'); b.onclick = () => { if (g.papaHelp()) { this.toast(`<b>Papa:</b> ${esc(PAPA_HELP[Math.min(PAPA_HELP.length - 1, (s.papaLoan?.help || 1) - 1)])}`, 'msg', 8000); done(); } }; row.append(b); }
    if (s.ev?.open?.id === 'mahnung' && g.has('loan') && s.chapter >= 2) { const b = h('<button class="btn small">Mit der Bank reden</button>'); b.onclick = () => { this.evSnooze = null; this.closeModal(); this.eventCard(); }; row.append(b); }
    if (this.kontoOk()) { const b = h('<button class="btn small">Details</button>'); b.onclick = () => this.phone('konto'); row.append(b); }
    const gs = g.papaHelpOk() ? null : this.gpuSale();
    if (!g.billPayable(amt) && !g.billCoinOk()) row.before(h(`<div class="bl-next">Auf dem Konto: ${fmtUSD(s.cash)}. ${gs ? `Notfalls die Grafikkarte aus dem PC verkaufen: +${this.money(gs.v)}.` : g.papaHelpOk() ? 'Verkauf Teile oder Geräte, die du nicht brauchst – oder frag Papa.' : 'Verkauf Geräte, die du nicht brauchst, oder lass weiter schürfen.'}</div>`));
    return card;
  }
  // Reiter Kontakte: ab Papas Nachricht (Umzugsdarlehen zurückzahlen), dann mit jedem Kennenlernen bzw. ersten Gespräch
  contactsOk() { const s = this.g.s; return s.papaLoan?.total > 0 || CONTACTS.some((c) => this.g.contactMet(c.id)) || FAMILY_CONTACTS.some((f) => s.talk?.last?.[f.id] != null); }
  famShown(id) { const s = this.g.s; return s.talk?.last?.[id] != null || (id === 'papa' && s.papaLoan?.total > 0); }
  // Reiter Konto: ab der ersten Monatsabrechnung (bzw. wenn etwas offen ist)
  kontoOk() { const g = this.g, B = g.s.bills; return g.has('bills') || !!B?.open || !!B?.hist?.length; }
  // Handy → Kontakte: Geschäftskontakte (fertig montierte Hardware, Stammkunden-Rabatt) und Familie (Beziehung, Wirkung ab Stufe 3)
  phoneContacts(ph) {
    const g = this.g, s = g.s;
    ph.classList.add('ph-contacts');
    const biz = CONTACTS.filter((c) => g.contactMet(c.id)); // nur, wen man kennt (keine „?“-Karten)
    if (biz.length) ph.append(h('<div class="ct-sec">Geschäftlich</div>'));
    for (const c of biz) {
      const st = g.contactState(c.id), met = !!st?.met, on = !!st?.on, tier = g.contactTier(c.id), T = FEE_TIERS[tier], nx = FEE_TIERS[tier + 1], n = st?.n || 0;
      const badge = on ? '<span class="ct-b on">Freigeschaltet</span>' : met ? '<span class="ct-b off">Nicht gespeichert</span>' : '<span class="ct-b lock">Noch nicht kennengelernt</span>';
      const tierLine = on && !c.wholesale ? `<div class="ct-tier"><b>${esc(T.label)}</b> · ${Math.round(T.fee * 100)}&nbsp;% Montage · ${n} ${n === 1 ? 'Auftrag' : 'Aufträge'}${nx ? `<br/><span>Noch ${nx.n - n} ${nx.n - n === 1 ? 'Auftrag' : 'Aufträge'} bis „${esc(nx.label)}“ (${Math.round(nx.fee * 100)}&nbsp;%)</span>` : ''}</div>` : '';
      const last = on ? [...s.messages].reverse().find((m) => m.from === c.name && !m.me) : null;
      const card = h(`<div class="ct-card ${on ? 'on' : met ? 'met' : 'unknown'}"><div class="ct-av">${met ? faceSvg(c.id) : `<span class="ct-q">?</span>`}</div><div class="ct-main"><div class="ct-name"><b>${esc(met ? c.name : c.unknown)}</b>${met ? `<span class="ct-biz">${esc(c.biz)}</span>` : ''}${badge}</div>${met ? `<div class="ct-role">${esc(c.role)}</div>` : ''}<div class="ct-offer">${on ? 'Liefert' : 'Bietet'}: ${esc(c.offer)}</div>${tierLine}${last ? `<div class="ct-last">„${esc(last.text)}“</div>` : ''}${!met ? `<div class="ct-how">${LOCK_SVG}<span>${esc(c.meet(s, g, fmtDate))}</span></div>` : ''}<div class="ct-act"></div></div></div>`);
      const act = card.querySelector('.ct-act');
      if (met && !on) { const b = h(`<button class="btn small primary">${esc(c.name)} anrufen</button>`); b.onclick = () => { this.callContact(c.id); this.phone('contacts'); }; act.append(b); act.append(h(`<span class="ct-hint">${esc(c.callHint || 'Danach gibt’s fertig bestückte Geräte im Katalog.')}</span>`)); }
      if (on && !c.wholesale && g.has('build')) { const b = h('<button class="btn small">Zum Shop</button>'); b.onclick = () => { this.closeModal(); this.cat = 'rigs'; this.toggleBuild(); }; act.append(b); }
      if (!act.childElementCount) act.remove();
      ph.append(card);
    }
    const fam = FAMILY_CONTACTS.filter((f) => this.famShown(f.id)); // Familie erst nach dem ersten Gespräch (Papa gleich wegen des Darlehens)
    if (fam.length) ph.append(h('<div class="ct-sec">Familie</div>'));
    for (const f of fam) {
      const lv = s.rel?.[f.id] || 0, face = f.id;
      const dots = Array.from({ length: 5 }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
      const card = h(`<div class="ct-card fam"><div class="ct-av">${faceSvg(face)}</div><div class="ct-main"><div class="ct-name"><b>${esc(f.name)}</b><span class="ct-rel" title="Beziehung ${lv} von 5 – wächst mit Gesprächen">${lv < 0 ? `<em class="neg">verstimmt (${lv})</em>` : `<small>Beziehung</small><span class="ct-dots">${dots}</span>`}</span></div><div class="ct-role">${esc(f.role(s))}</div></div></div>`);
      if (f.id === 'papa') { const lb = this.papaLoanBox(() => this.phone('contacts')); if (lb) card.querySelector('.ct-main').append(lb); }
      ph.append(card);
    }
  }
  // Papas Umzugsdarlehen (Kontakte → Papa): Rest, Raten, alles zurückzahlen
  papaLoanBox(re = () => this.phone('contacts')) {
    const g = this.g, s = g.s, L = s.papaLoan; if (!L || !(L.total > 0)) return null;
    if (!(L.left > 0)) return h(`<div class="ct-loan done">Umzugsdarlehen <b>zurückgezahlt</b>${L.done ? ` am ${fmtDate(L.done)}` : ''} · ${this.money(L.total)}</div>`);
    const pc = Math.round(Math.max(0, Math.min(1, 1 - L.left / L.total)) * 100), rate = Math.min(L.left, Math.max(50, Math.round(L.total / 10 / 50) * 50));
    const el = h(`<div class="ct-loan"><div>Umzugsdarlehen: noch <b>${this.money(L.left)}</b> von ${this.money(L.total)} · ohne Zinsen, ohne Frist</div><div class="bar"><div style="width:${pc}%"></div></div><div class="ct-act"></div></div>`);
    const act = el.querySelector('.ct-act');
    const pay = (v) => { const r = g.repayPapa(v); if (r) { this.audio?.cash?.(); this.toast(g.papaLeft() > 0 ? `${this.money(r)} an Papa überwiesen – noch ${this.money(g.papaLeft())}` : `${this.money(r)} an Papa überwiesen – alles zurückgezahlt!`, 'good', 4000); } re(); };
    const b1 = h(`<button class="btn small">${this.money(rate)} zurückzahlen</button>`); b1.disabled = !g.canAfford(rate); b1.onclick = () => pay(rate); act.append(b1);
    if (L.left > rate) { const b2 = h(`<button class="btn small primary">Alles zurückzahlen · ${this.money(L.left)}</button>`); b2.disabled = !g.canAfford(L.left); b2.onclick = () => pay(L.left); act.append(b2); }
    if (!g.canAfford(rate)) act.append(h('<span class="ct-hint">Dafür reicht dein Konto gerade nicht.</span>'));
    return el;
  }
  // Handy → Konto bzw. am PC → Konto (market.js): Kontostand, nächste Abrechnung, offene Rechnung (Mahnung), laufende Monatskosten, Monatsabrechnungen, Schulden
  phoneKonto(ph, opt = {}) {
    const re = opt.re || (() => this.phone('konto')), toMarket = opt.toMarket || (() => { this.closeModal(); this.market(); });
    const g = this.g, s = g.s, B = s.bills || { hist: [] }, o = B.open, nb = g.nextBillDay();
    ph.classList.add('ph-contacts', 'ph-konto');
    ph.append(h(`<div class="kt-head"><div><span>Kontostand</span><b class="${s.cash < 0 ? 'neg' : ''}">${fmtUSD(s.cash)}</b></div><div><span>Nächste Abrechnung</span><b>${fmtDate(nb)}</b><small>etwa ${fmtUSD(g.billEstimate())} · bisher ${fmtUSD(g.billAccrued())}</small></div></div>`));
    if (o) {
      const box = h(`<div class="kt-open st${o.stage}"><div class="kt-oh"><b>${esc(BILL_STAGE[Math.min(3, o.stage)])}</b><span>${fmtUSD(g.owed())} offen</span></div><div class="kt-ot">${billText(s, g)}</div><div class="ct-act"></div></div>`);
      const act = box.querySelector('.ct-act');
      if (g.billPayable(g.owed())) { const b = h(`<button class="btn small primary">Jetzt zahlen · ${fmtUSD(g.owed())}</button>`); b.onclick = () => { if (g.payBills(false)) this.audio?.cash?.(); re(); }; act.append(b); }
      else if (g.billCoinOk()) { const b = h('<button class="btn small primary">Coins verkaufen und bezahlen</button>'); b.onclick = () => { if (g.payBills(true)) this.audio?.cash?.(); re(); }; act.append(b); }
      if (g.has('market')) { const b = h('<button class="btn small">Zur Börse</button>'); b.onclick = () => toMarket(); act.append(b); }
      if (g.papaHelpOk()) { const b = h('<button class="btn small">Papa um Hilfe bitten</button>'); b.onclick = () => { if (g.papaHelp()) { this.audio?.cash?.(); this.toast(`<b>Papa:</b> ${esc(PAPA_HELP[Math.min(PAPA_HELP.length - 1, (s.papaLoan?.help || 1) - 1)])}`, 'msg', 8000); } re(); }; act.append(b); }
      else if (!g.billPayable(g.owed()) && !g.billCoinOk()) { const gs = this.gpuSale(); if (gs) act.before(h(`<div class="kt-ot">Papa kann nicht mehr helfen. Notfalls die Grafikkarte aus dem PC verkaufen: +${this.money(gs.v)}.</div>`)); } // Notausgang (Rig-Fenster: „Grafikkarte verkaufen“)
      ph.append(box);
    }
    this.debtsSec(ph, re); // Schulden gleich oben, damit man sie nicht vergisst – ein Block, am PC und im Handy gleich
    const mc = g.monthlyCosts(), OTHER = { staff: 'Gehälter', ups: 'Ausbauten (laufend)', deals: 'Laufende Verträge', income: 'Einnahmen aus Verträgen' };
    const rows = mc.rows.filter((r) => r.rent >= 0.5 || r.elec >= 0.5 || r.pausch).map((r) => [`${esc(this.homeOutLabel(r.fac) || FACILITY[r.fac].short)}${r.cut ? ' <em class="neg">gesperrt</em>' : ''}`, [r.rent >= 0.5 ? `Miete ${fmtUSD(r.rent)}${this.homeOutTill(r.fac)}` : '', r.pausch ? 'Strom in der Warmmiete' : r.elec >= 0.5 ? `Strom ~${fmtUSD(r.elec)}` : ''].filter(Boolean).join(' · ')]);
    for (const [k, v] of Object.entries(mc.other)) if (Math.abs(v) >= 0.5) rows.push([OTHER[k], v < 0 ? `<span class="pos">+${fmtUSD(-v)}</span>` : fmtUSD(v)]);
    { const hr = this.homeRow(); if (hr) rows.push(hr); } // Wohnung gekündigt
    ph.append(h('<div class="ct-sec">Monatskosten bei heutiger Last</div>'));
    ph.append(h(`<div class="kt-card"><div class="kv">${rows.map(([k, v]) => `<div class="k">${k}</div><div class="v">${v}</div>`).join('') || '<div class="k">Noch keine laufenden Kosten</div><div class="v">–</div>'}<div class="k"><b>Pro Monat</b></div><div class="v"><b>${fmtUSD(mc.total)}</b></div></div></div>`));
    ph.append(h('<div class="ct-sec">Monatsabrechnungen</div>'));
    if (!B.hist?.length) ph.append(h(`<div class="kt-card kt-empty">Noch keine Abrechnung. Miete und Strom werden am ${fmtDate(nb)} zum ersten Mal abgebucht.</div>`));
    (B.hist || []).slice(0, 12).forEach((b, i) => ph.append(this.billCard(b, i === 0)));
  }
  // Konto → Schulden: Papas Umzugsdarlehen (mit denselben Knöpfen wie unter Kontakte → Papa) und der Bankkredit (getilgt wird in der Bude)
  debtsSec(ph, re) {
    const g = this.g, s = g.s, L = s.papaLoan, loan = s.loan || 0; if (!(L?.total > 0) && !(loan > 0)) return;
    ph.append(h('<div class="ct-sec">Schulden</div>'));
    const lb = L?.total > 0 ? this.papaLoanBox(re) : null; if (lb) ph.append(lb);
    if (loan > 0) ph.append(h(`<div class="kt-card kt-debt"><div class="kv"><div class="k">Bankkredit</div><div class="v neg">${fmtUSD(loan)}</div></div><div class="ct-hint">Tilgen in „${esc(this.budeName())}“ (${KH('company')})</div></div>`));
  }
  // Eine Monatsabrechnung: Miete und Strom je Standort, sonstige Posten, Summe, Status
  billCard(b, open = false) {
    const ST = { ok: ['abgebucht', 'pos'], dispo: ['abgebucht · Dispo', 'warn'], open: ['offen', 'neg'], paid: [`bezahlt am ${b.paidDay ? fmtDate(b.paidDay) : '–'}`, 'pos'], gut: ['gutgeschrieben', 'pos'], insolv: ['Insolvenz', ''] }[b.st] || ['', ''];
    const OTHER = { staff: 'Gehälter', ups: 'Ausbauten (laufend)', deals: 'Laufende Verträge', income: 'Einnahmen aus Verträgen' }, L = [];
    for (const it of b.items || []) {
      const F = FACILITY[it.fac]?.short || it.fac;
      if (it.rent > 0) L.push([`Miete ${esc(F)}${it.fac === 'kinder' ? ' (warm)' : ''}`, fmtUSD(it.rent)]);
      if (it.pausch && !(it.elec > 0)) L.push([`Strom ${esc(F)} · ${fmtNum(it.kwh || 0, 0)} kWh`, 'in der Warmmiete']);
      else if (it.elec > 0) L.push([`Strom ${esc(F)} · ${fmtNum(it.kwh || 0, 0)} kWh`, fmtUSD(it.elec)]);
    }
    for (const [k, v] of Object.entries(b.other || {})) L.push([OTHER[k] || esc(k), v < 0 ? `+${fmtUSD(-v)}` : fmtUSD(v)]);
    const tot = b.total < 0 ? '+' + fmtUSD(-b.total) : fmtUSD(b.total);
    return h(`<details class="kt-bill kt-card" ${open ? 'open' : ''}><summary><span class="kt-m">${esc(monthName(b.m))}</span><span class="kt-st ${ST[1]}">${ST[0]}</span><b class="kt-sum">${tot}</b></summary><div class="kv">${L.map(([k, v]) => `<div class="k">${k}</div><div class="v">${v}</div>`).join('')}<div class="k"><b>Summe</b></div><div class="v"><b>${tot}</b></div></div></details>`);
  }

  // Ereignis mit Entscheidung: erscheint, sobald kein anderes Fenster offen ist
  // Wartende Fenster (Ereignis, Jahresrückblick) nie über ein offenes Fenster legen und nicht vor eine Taste drängeln, die der Spieler gerade gedrückt hat
  popupBusy() { return !!(this.modalKind || this.inspUid || this.w.focus || this.w.empire || this.paused || this.sleeping || this.mg || this.mk?.where || this.morningOff || document.getElementById('lvup') || !document.getElementById('splash')?.classList.contains('hidden') || document.body.classList.contains('show-build') || performance.now() - (this.inputAt || 0) < 1200); }
  tryEvent() {
    const o = this.g.s.ev?.open; this.evPill(); if (!o || this.evSnooze === o.key) { this.dock(); return; }
    if (this.popupBusy()) { this.dock(); return; }
    this.eventCard();
  }
  // Mit Esc aufgeschobene Entscheidung: eine kleine Zeile unter dem Ziel („Deniz wartet auf Antwort · noch 5 Tage“), bis entschieden oder abgelaufen ist.
  // Klick öffnet das Ereignis wieder, ebenso die Ziel-Taste, wenn das Ziel gerade nichts zu bezahlen oder aufzustellen hat (evKeyFree). Auch ohne Handy (Kapitel 1).
  evWaiting() { const s = this.g.s, o = s.ev?.open, e = o && EVENT[o.id]; return e && this.evSnooze === o.key && this.modalKind !== 'event' ? { e, o } : null; }
  evKeyFree() { const s = this.g.s; return !!CHAPTERS[s.chapter] && !this.shownGoal?.action && !(this.goalPlace && this.goalLine === 'Gehäuse aufstellen'); }
  evPill(el = $('#goals')) {
    if (!el) return; let p = el.querySelector('#evwait'); const w = this.evWaiting();
    if (!w) { if (p) { p.remove(); el.classList.toggle('empty', !el.childElementCount); } return; }
    const left = typeof w.o.until === 'number' ? w.o.until - this.g.s.day : null, from = String(w.e.from || '').trim();
    const html = `<div class="ck"></div><div>${this.evKeyFree() ? kbd('goal') : ''}${esc(from ? `${from} wartet auf Antwort` : 'Entscheidung offen')}${left != null && left >= 0 && left <= 60 ? ` <span class="cnt">noch ${left <= 0 ? 'heute' : left === 1 ? '1 Tag' : `${left} Tage`}</span>` : ''}</div>`;
    if (!p) { p = h('<div id="evwait" class="goal evwait" role="button" tabindex="-1" title="Klicken: Entscheidung ansehen"></div>'); p.onclick = (ev) => { ev.stopPropagation(); this.evReopen(); }; }
    if (p._h !== html) { p.innerHTML = html; p._h = html; }
    if (p !== el.lastElementChild) el.append(p);
    el.classList.remove('empty');
  }
  evReopen() {
    const w = this.evWaiting(); if (!w || this.stickyModal() || this.mg || this.sleeping || this.paused) return false;
    if (this.modalKind) this.closeModal();
    this.evSnooze = null; this.eventCard(); this.evPill(); return true;
  }
  eventCard() {
    const g = this.g, o = g.s.ev?.open, e = o && EVENT[o.id]; if (!e) return;
    const ch = g.evChoices(e);
    const body = h(`<div class="story event"><div class="ev-from"><span class="ev-av">${esc((e.from || '?').slice(0, 1))}</span><span>${esc(e.from || '')}</span><span class="ev-date">${fmtDate(g.s.day)}</span></div><div class="ch">${esc(g.evText(e, 'title'))}</div><p>${g.evText(e)}</p><div class="ev-choices"></div></div>`);
    const box = body.querySelector('.ev-choices');
    for (const c of ch) {
      if (c.hide) continue; // gibt es erst später (z. B. die Bank ab Kapitel 3): ausblenden statt ausgrauen
      const b = h(`<button class="btn ${c.i === 0 ? 'primary' : ''} ev-c" ${c.ok ? '' : 'disabled'}><span class="ev-l">${esc(c.label)}${c.cost ? ` <span class="ev-cost">· ${this.money(c.cost)}</span>` : ''}</span>${c.hint ? `<small>${esc(c.hint)}</small>` : ''}${!c.ok && c.cost && !c.needFail ? '<small>Dafür reicht dein Geld nicht.</small>' : ''}${!c.ok && c.needFail ? `<small>${esc(c.needText || 'Gerade nicht möglich.')}</small>` : ''}</button>`);
      b.onclick = () => { const k0 = o.key, intro = g.evText(e), reply = g.chooseEvent(c.i); if (g.s.ev?.open?.key !== k0) this.eventChat(e, intro, c.label, reply); this.evSnooze = null; this.closeModal(); if (g.s.ev?.open && g.s.ev.open.key !== k0) { this.evSnooze = null; setTimeout(() => this.tryEvent(), 600); } this.audio?.cash?.(); if (reply) this.toast(reply, 'msg', 7000); this.refresh(); this.dock(); }; // Folge-Ereignis (z. B. Mahnung → Bankgespräch) gleich zeigen
      box.append(b);
    }
    this.openModal(body, 'narrow', 'event');
  }
  // Monatsabrechnung gebucht: kurze Meldung (im Zeitraffer nur die ersten, offene und Dispo-Abbuchungen), Details im Handy → Konto
  onBill(b) {
    this.dock(); this.mk?.onBill?.(); if (this.modalKind === 'phone' && this.phoneTab === 'konto') this.phone('konto');
    if (!b || b.st === 'open') return; // offen: chargeBill meldet sich selbst, die Mahnung kommt als Ereignis
    const s = this.g.s, first = (s.stats.bills || 0) <= 2;
    if (!first && (s.speed || 0) >= 5 && b.st !== 'dispo') return;
    const papa = (s.stats.bills || 0) === 1 && this.g.papaLeft() > 0 ? ` · Papa: ${fmtUSD(this.g.papaLeft())} offen` : ''; // erste Abrechnung: Papas Darlehen nicht vergessen
    this.toast(`<b>Abrechnung ${esc(monthName(b.m))}:</b> ${b.total < 0 ? `<span class="pos">+${fmtUSD(-b.total)}</span>` : `<span class="neg">−${fmtUSD(b.total)}</span>`}${b.st === 'dispo' ? ' – Konto im Minus' : ''}${papa}`, b.st === 'dispo' ? 'bad' : 'info', first ? 6000 : 4000); // Details im Handy → Konto
  }
  // Anlernen: nach Papas Nachricht schreibt Deniz – nach ein paar Schritten oder spätestens 40 Sekunden (liest man das Handy nicht: nach 90 Sekunden)
  ideaTick() {
    const g = this.g; if (!g.ideaPending?.() || !g.has('phone')) { if (!g.ideaPending?.()) this.idea0 = null; return; }
    if (this.w.cine || !$('#splash').classList.contains('hidden')) return;
    const now = performance.now(); this.idea0 ??= now;
    if (!this.ideaRead && g.s.messages.find((m) => m.id === 'm0p')?.read) { this.ideaRead = now; this.ideaSteps0 = this.steps || 0; }
    const t = (now - this.idea0) / 1000, tr = this.ideaRead ? (now - this.ideaRead) / 1000 : 0, st = (this.steps || 0) - (this.ideaSteps0 || 0);
    if (!((this.ideaRead && tr >= 8 && (st >= 8 || tr >= 40)) || t >= 90)) return;
    if (this.modalKind === 'phone' || this.paused) return; // erst, wenn das Handy wieder zu ist
    g.denizIdea();
  }
  // Das Handy klingelt (neue Nachricht außerhalb einer Lektion): Karte bis zum Öffnen des Handys
  ringCard(from) {
    const box = $('#featcards'); if (!box) return; box.querySelector('.featcard.ring2')?.remove();
    const el = h(`<div class="featcard ring ring2"><div class="fc-t">${PHONE_SVG}Bzzz … bzzz …</div><div class="fc-h">${kbd('phone', 'fc-k')}${esc(from)} schreibt dir</div><div class="fc-b">Neue Nachricht! Drück ${kbd('phone')} für dein Handy.</div></div>`);
    box.prepend(el); this.audio?.message?.(); this.keysHint(); this.dock();
    let gone = false; const off = () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => el.remove(), 600); }; this.ringOff = off; setTimeout(off, 45000); // bleibt, bis das Handy aufgeht (spätestens 45 Sekunden)
  }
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
  }
  // Wohnung gekündigt (Umzug ins Zimmer über dem Laden): bis Monatsende läuft die Miete, danach steht hier ein paar Monate „keine Miete mehr“
  homeRow() {
    const g = this.g, H = g.s.home; if (!H?.out || !H.rentEnd) return null;
    if (!g.homeRentOff()) return null; // solange die Miete läuft: steht in der Zeile der Wohnung selbst (homeOutLabel/homeOutTill)
    return g.s.day - H.rentEnd < 120 ? ['Wohnung · gekündigt', `<span class="pos">keine Miete mehr · spart ${usd0(FACILITY.kinder.rent)} im Monat</span>`] : null;
  }
  homeOutLabel(fac) { return fac === 'kinder' && this.g.homeOut?.() ? 'Wohnung · gekündigt' : ''; }
  homeOutTill(fac) { const H = this.g.s.home; return fac === 'kinder' && H?.out && H.rentEnd && !this.g.homeRentOff() ? ` bis ${fmtDate(H.rentEnd - 1)}` : ''; }
  rentLabel(f, un) {
    const g = this.g; if (!f.rent) return 'keine';
    if (un && g.upgrades(f.id).some((u) => u.fx?.rent === 0 && g.upActive(f.id, u))) return 'keine (gekauft)';
    if (un && f.id !== 'kinder' && !g.facInUse(f.id)) return `ruht ohne Geräte (${usd0(f.rent)}/Monat)`;
    const r = f.rent * (un ? g.fx('rent', f.id) : 1); return r >= 0.5 ? `${usd0(r)}/Monat${f.id === 'kinder' ? ' (warm)' : ''}` : 'keine';
  }
  budeName() { return this.g.s.flags?.gmbh ? 'Firma' : 'Meine Bude'; } // bis zur GmbH ist es einfach deine Bude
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
  }

  // Firmenfenster neu zeichnen, ohne an den Anfang zu springen
  reCompany() { const c = $('#modal .modal-card'), y = c ? c.scrollTop : 0; this.company(); const c2 = $('#modal .modal-card'); if (c2) c2.scrollTop = y; this.sites(); }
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
  }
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
  }

  offer(usd) {
    const g = this.g;
    const body = h(`<div class="story"><div class="ch">Ein Anruf aus Zug</div>
      <p><b>Viktor Kral, MONOLITH Hash AG:</b> „China hat die halbe Branche abgeschaltet. Ich kaufe jetzt. <b>${fmtUSD(usd)}</b> in bar für die Hashwerk GmbH – alle Standorte, alle Maschinen. Sie wären mit Anfang dreißig fertig mit Arbeiten.“</p>
      <p style="color:var(--dim)">Dein aktuelles Vermögen: ${fmtUSD(g.netWorth())}. Deniz schaut dich an und sagt nichts.</p>
      <div class="row" style="justify-content:flex-end"><button class="btn danger" data-a="yes">Verkaufen</button><button class="btn primary" data-a="no">Ablehnen – wir machen weiter</button></div></div>`);
    let answered = false;
    body.querySelector('[data-a=no]').onclick = () => { answered = true; g.declineOffer(usd); this.onModalClose = null; this.closeModal(); this.toast('<b>Deniz:</b> JA! Wir schaffen die Milliarde.', 'msg', 7000); };
    body.querySelector('[data-a=yes]').onclick = () => { answered = true; this.onModalClose = null; this.closeModal(); g.sellOut(usd); showFinale(this, 'sold', usd); }; // echtes Ende mit Abspann
    this.openModal(body, 'narrow', 'story');
    this.onModalClose = () => { if (!answered) g.declineOffer(usd); };
  }

  // Finale: mehrseitige Abschluss-Sequenz (src/ui/finale.js)
  ending() { showFinale(this, 'won'); }

  techs() { this.skills(); } // Technik ist in den Fähigkeiten aufgegangen (Taste T)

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
  }

  // Rangliste: große Farmen als Anteil am Netz, dazu Hobby-Miner mit fester Leistung zum Überholen – in jedem Jahr mindestens vier (Namen frei erfunden)
  rankEntries() {
    const g = this.g, s = g.s, day = s.day, net = g.netHash('BTC'), D = toDay;
    const entries = RANK_RIVALS.filter((e) => day >= D(e[1]) && (!e[3] || day < D(e[3]))).map((e) => { const d0 = D(e[1]), wob = Math.abs(Math.sin(d0 + day / 200)); return { name: e[0], h: e[4] ? e[4] * (0.9 + 0.2 * wob) : net * e[2] * (0.85 + 0.3 * wob) }; });
    const mono = g.monolithHash();
    if (mono) { const top = Math.max(0, ...entries.map((e) => e.h)); if (top > mono * 0.8) for (const e of entries) e.h *= (mono * 0.8) / top; entries.push({ name: 'MONOLITH Hash AG', h: mono, rival: true }); } // der Rivale ist der Größte der Konkurrenz
    entries.push({ name: `${s.flags.gmbh ? 'Hashwerk GmbH' : 'Meine Bude'} (Du)`, h: g.algoHash('sha256'), me: true }); // wie die Firma im Spiel heißt (bis zur GmbH „Meine Bude“)
    return entries.sort((a, b) => b.h - a.h);
  }
  // Platzwechsel: höchstens einmal im Monat (und nicht öfter als einmal pro Minute) eine kurze Meldung
  rankTick() {
    const g = this.g, s = g.s; if (!g.has('ranking') || !s.flags?.miningStarted || !(g.algoHash('sha256') > 0)) return;
    const E = this.rankEntries(), r = E.findIndex((e) => e.me) + 1, prev = this.rankLast; this.rankLast = r;
    if (!prev || r === prev || s.day - (this.rankDay ?? -99) < 30 || performance.now() - (this.rankT ?? -1e9) < 60000) return;
    this.rankDay = s.day; this.rankT = performance.now(); const nm = (e) => esc(e.name.replace(/\s*\([^)]*\)$/, ''));
    if (r < prev) this.toast(`<b>Rangliste:</b> Platz ${r}${E[r] ? ` – vor ${nm(E[r])}!` : '!'}`, 'good', 5000);
    else this.toast(`<b>Rangliste:</b> Platz ${r}${E[r - 2] ? ` – ${nm(E[r - 2])} zieht vorbei` : ''}`, 'info', 4500);
  }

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
  }
  achPane() {
    const s = this.g.s, got = s.ach || {}, AL = ACHIEVEMENTS.filter((a) => !a.legacy || got[a.id]), n = AL.filter((a) => got[a.id]).length; // legacy: nur alte Spielstände
    const pane = h(`<div class="ach-pane"><div class="ach-sum"><span><b>${n}</b> von ${AL.length} Erfolgen</span><div class="ach-bar"><div style="width:${Math.round((n / AL.length) * 100)}%"></div></div></div><div class="ach-grid"></div></div>`);
    const grid = pane.querySelector('.ach-grid');
    for (const a of AL) {
      const d = got[a.id], secret = a.hidden && !d;
      grid.append(h(`<div class="ach ${d ? 'got' : 'lock'} ${secret ? 'secret' : ''}"><div class="ach-ic">${ACH_SVG[d ? 'got' : secret ? 'secret' : 'lock']}</div><div class="ach-tx"><b>${secret ? '???' : esc(a.name)}</b><span>${secret ? 'Versteckter Erfolg' : esc(a.desc)}</span>${d ? `<em>${fmtDate(d)}</em>` : ''}</div></div>`));
    }
    return pane;
  }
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
  }

  // ---------- Jahresrückblick (am 1. Januar, abschaltbar im Pausenmenü) ----------
  initProgress() {
    const g = this.g;
    g.on('year', (y) => { if (this.pref?.year === false) return; (this.yearQ ||= []).push(y); this.tryYear(); });
    g.on('achievement', (id) => { if (ACH[id]) { this.achNew = (this.achNew || 0) + 1; this.dock(); } });
    setInterval(() => { jobRows(this); this.evPill(); if (this.yearQ?.length) this.tryYear(); else { const o = this.g.s.ev?.open; if (o && this.evSnooze !== o.key && !this.popupBusy()) this.tryEvent(); } }, 1000); // zurückgestellte Fenster kommen, sobald Ruhe ist
    const box = $('#pause .pause-set');
    if (box && !$('#ps-year')) {
      const b = h('<button id="ps-year" class="ps-t"></button>'); box.append(b);
      const apply = (open) => { const on = this.pref?.year !== false, show = !!this.g.s?.flags?.yrSeen || !on; if (show || open) b.style.display = show ? '' : 'none'; b.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>${on ? '<path d="M9 14.5l2 2 4-4"/>' : '<path d="M10 13l4 4M14 13l-4 4"/>'}</svg><span>Jahresrückblick ${on ? 'an' : 'aus'}</span>`; b.classList.toggle('off', !on); b.setAttribute('aria-pressed', on); b.title = on ? 'Am 1. Januar erscheint ein Rückblick aufs alte Jahr – klicken zum Ausschalten' : 'Kein Jahresrückblick – klicken zum Einschalten'; };
      b.onclick = () => { if (!this.pref) return; this.pref.year = this.pref.year === false; this.savePref?.(); apply(); };
      apply(true); (this.psApply ||= []).push(apply);
    }
    // Kurzschalter in der Pause erst, wenn man das Ding einmal gesehen hat (oder es ausgeschaltet ist, damit man es wieder anbekommt); in Einstellungen → Spiel immer
    if (box && !$('#ps-morning')) { // Tagesbilanz (Morgenkarte) nach dem Schlafen: Kurzschalter wie der Jahresrückblick, dieselben Schalter stehen in Einstellungen → Spiel
      const b = h('<button id="ps-morning" class="ps-t"></button>'); box.append(b);
      const apply = (open) => { const on = this.morningOn(), show = !!this.g.s?.flags?.mornSeen || !on; if (show || open) b.style.display = show ? '' : 'none'; b.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18h16M7 18a5 5 0 0 1 10 0"/><path d="M12 6v3M5.6 9.6l1.8 1.8M18.4 9.6l-1.8 1.8"/>${on ? '' : '<path d="M4 4l16 16"/>'}</svg><span>Tagesbilanz ${on ? 'an' : 'aus'}</span>`; b.classList.toggle('off', !on); b.setAttribute('aria-pressed', on); b.title = on ? 'Nach dem Schlafen eine kleine Karte: was nachts passiert ist – klicken zum Ausschalten' : 'Nach dem Schlafen nur eine kurze Zeile – klicken für die Tagesbilanz'; };
      b.onclick = () => { this.setMorning(!this.morningOn()); apply(); };
      apply(true); (this.psApply ||= []).push(apply);
    }
  }
  // wie tryEvent: nie über ein anderes Fenster legen, sondern warten
  tryYear() {
    if (!this.yearQ?.length) return;
    if (this.popupBusy()) return;
    const y = this.yearQ.shift();
    if (!this.yearReview(y) && this.yearQ.length) this.tryYear();
  }
  yearReview(y) {
    const g = this.g, s = g.s, Y = s.stats?.y?.[y]; if (!Y || Y.nw1 == null) return false;
    const log = (s.ev?.log || []).filter((e) => g.yearOf(e.d) === y);
    if (!(Y.rev > 0) && !log.length) return false; // z. B. allererstes Jahr ohne Mining: nichts zu erzählen
    const gain = Y.rev - Y.elec - Y.fix, nw = Y.nw0 > 0 && Y.nw1 > 0 ? Y.nw1 / Y.nw0 : 0; // Prozent nur, wenn Anfang und Ende über 0 liegen (sonst „98 $ → −644 $ −757 %“)
    const nwTxt = !nw || Math.round(Math.abs(nw - 1) * 100) === 0 ? '' : nw >= 2 ? `×${fmtNum(nw, nw >= 10 ? 0 : 1)}` : `${nw >= 1 ? '+' : '−'}${Math.round(Math.abs(nw - 1) * 100)} %`;
    const hs = (v, a) => (v > 0 ? `${fmtHash(v, a)}${a !== 'sha256' ? ` <small>${esc(ALGO_LABEL[a] || a)}</small>` : ''}` : '0');
    const cell = (l, v, cls = '') => `<div class="yr-c"><span>${l}</span><b class="${cls}">${v}</b></div>`;
    const rows = [['Hashrate', `${hs(Y.h0, Y.a0)} → <b>${hs(Y.h1, Y.a1)}</b>`], ['Vermögen', `<span class="${Y.nw0 < 0 ? 'neg' : ''}">${fmtUSD(Y.nw0)}</span> → <b class="${Y.nw1 < 0 ? 'neg' : ''}">${fmtUSD(Y.nw1)}</b>${nwTxt ? ` <small class="${nw >= 1 ? 'pos' : 'neg'}">${nwTxt}</small>` : ''}`]];
    if (Y.p0 && Y.p1) rows.push(['Bitcoin-Kurs', `${fmtUSD(Y.p0)} → <b>${fmtUSD(Y.p1)}</b>`]);
    if (Y.trips) rows.push(['Sicherung', `${Y.trips}× rausgeflogen`]);
    const dec = this.keyDecision(log), fam = this.familyLine();
    const w0 = s.stats.btc2010 || 0, wi = w0 > 0 && y >= 2011 ? `Die <b>${fmtCoin(w0)} BTC</b> aus deinem ersten Winter wären heute <b>${fmtUSD(w0 * g.price('BTC'))}</b> wert.` : '';
    const partial = Y.d0 > toDay(`${y}-01-01`) + 1;
    const body = h(`<div class="story yr"><div class="ch">Jahresrückblick${partial ? ` · ab ${fmtDate(Y.d0)}` : ''}</div>
      <div class="yr-t"><b>${y}</b><span>${esc(yearTitle(y))}</span></div>
      <div class="yr-grid">${cell('Ertrag', fmtUSD(Y.rev), 'pos')}${cell('Strom', Y.elec > 0 ? '−' + fmtUSD(Y.elec) : 'Pauschale')}${cell(Y.fix < 0 ? 'Feste Einnahmen' : 'Fixkosten', Y.fix > 0 ? '−' + fmtUSD(Y.fix) : Y.fix < 0 ? '+' + fmtUSD(-Y.fix) : '–', Y.fix < 0 ? 'pos' : '')}${cell('Gewinn', `${gain >= 0 ? '+' : ''}${fmtUSD(gain)}`, gain >= 0 ? 'pos' : 'neg')}</div>
      <div class="yr-rows">${rows.map(([l, v]) => `<div class="yr-r"><span>${l}</span><span>${v}</span></div>`).join('')}</div>
      ${dec ? `<div class="yr-p"><span class="yr-k">Wichtigste Entscheidung</span>${esc(dec)}</div>` : ''}
      <div class="yr-p"><span class="yr-k">Familie</span>${esc(fam)}</div>
      ${wi ? `<div class="yr-p"><span class="yr-k">Was wäre wenn</span>${wi}</div>` : ''}
      <div class="row yr-act"><span class="yr-off">Abschalten: Pause · Jahresrückblick</span><button class="btn primary">Auf ins Jahr ${y + 1}</button></div></div>`);
    body.querySelector('button').onclick = () => this.closeModal();
    this.audio?.message?.(); s.flags.yrSeen ||= s.day || 1;
    this.openModal(body, 'narrow yr-card', 'year');
    return true;
  }
  // „Wichtigste Entscheidung“: echte Wahl mit mehreren Antworten vor Zufalls-/Jahresereignissen, bei Gleichstand die spätere
  keyDecision(log) {
    let best = null, bw = -99;
    for (const e of log) {
      if (String(e.id).startsWith('bonus:')) continue;
      const ev = EVENT[e.id], ch = ev?.choices?.[e.i];
      const w = !ev ? -1 : ((ev.choices || []).length > 1 ? 2 : 0) + (ch?.cost ? 1 : 0) - (ev.when?.chance != null || ev.when?.yearly ? 2 : 0);
      if (w >= bw) { bw = w; best = e; }
    }
    return best ? String(best.t || '').replace(MONTH_RE, '') : '';
  }
  familyLine() {
    const s = this.g.s, r = s.rel || {}, away = s.flags.denizLeft && !s.flags.denizReturned;
    const vals = ['papa', 'mama', 'opa', 'deniz'].filter((k) => !(k === 'deniz' && away)).map((k) => [k, r[k] || 0]);
    const tail = away ? ' Deniz arbeitet jetzt bei MONOLITH.' : '';
    if (!vals.some(([, v]) => v)) return `Bei Brandts ist alles beim Alten: Papa ${this.g.s.flags.shopLost && !this.g.s.flags.shopBack ? 'an der Werkbank' : 'im Laden'}, Mama im Garten, Opa am Radio.` + tail;
    const hi = vals.reduce((a, b) => (b[1] > a[1] ? b : a)), lo = vals.reduce((a, b) => (b[1] < a[1] ? b : a));
    let t = hi[1] > 0 ? FAMILY_MOOD[hi[0]][moodTier(hi[1])] : '';
    if (lo[1] < 0 && lo[0] !== hi[0]) t += (t ? ' ' : '') + FAMILY_MOOD[lo[0]][moodTier(lo[1])];
    return (t || FAMILY_MOOD[hi[0]][moodTier(hi[1])]) + tail;
  }

  // „Menü“ (Dock, Esc): die Pause mit Ton, Grafik und Maus – das frühere Extra-Fenster ist darin aufgegangen
  menu() { this.resume(); this.pause(true); }

  // ---------- Ticker / Toasts / Hinweis ----------
  ticker() {
    const t = this.g.s.ticker.slice(0, 6);
    $('#tk-text').innerHTML = t.length ? t.map((n) => `<span class="d">${fmtDate(n.day)}</span>${esc(n.text)}`).join('<span class="sep">◆</span>') : '<span class="d">Lindental</span>Willkommen bei HASHWERK.';
  }
  toast(html, kind = 'info', ms = 4500) {
    html = String(html).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{26FF}\u{2B50}\u{23E9}-\u{23FA}\u{2705}\u{2728}\u{2744}\u{274C}]\u{FE0F}?\s?/gu, '');
    if (kind === 'bad') this.audio?.bad(); else if (kind === 'msg') this.audio?.message();
    const el = h(`<div class="toast ${kind}">${html}</div>`); el._t = performance.now(); $('#toasts').append(el);
    while ($('#toasts').childElementCount > 5) $('#toasts').firstElementChild.remove();
    setTimeout(() => el.remove(), ms);
    return el;
  }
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
  }
  // Erfahrung: kleine Einblendung, beim Stufenaufstieg eine große Karte
  flushXp() { const q = this.xpQ || []; this.xpQ = []; q.forEach(([k, n, lv]) => this.xpPop(k, n, lv)); }
  xpPop(k, n, lv) {
    if (!this.g.has('skills')) return; // vor dem Fähigkeiten-Baum still mitzählen – keine „+25 EP“, die man noch nicht versteht
    if (this.installing && k === 'w') { (this.xpQ ||= []).push([k, n, lv]); return; }
    const box = $('#xpbox') || (() => { const b = h('<div id="xpbox"></div>'); document.body.append(b); return b; })();
    if (n > 0) { const el = h(`<div class="xp"><span class="xi">${potSvg(k, 16)}</span>+${n} ${POTS[k]?.long || 'Erfahrung'}</div>`); box.append(el); setTimeout(() => el.remove(), 2400); } // Game.givePoints meldet n = 0: nur die Punkt-Karte
    if (lv) { if (this.w.focus) this.lvQ = ['pt', k]; else setTimeout(() => this.levelUp('pt', k), 900); }
    this.dock();
  }
  // Große Karte: Fähigkeitspunkt frei (pt) oder gelernt (sk) – wartet, solange der Spieler gerade etwas fokussiert
  levelUp(kind, v) { if (!this.g.has('skills')) return; if (kind === 'sk') skillCard(this, v); else pointCard(this, v); }
  skills(sel) { if (!this.g.has('skills') && this.g.s.flags?.tutor) return; skillsMenu(this, sel); } // noch kein Baum: T tut nichts
  // Esc zuerst für das, was gerade offen ist: Mini-Spiel, Installer, Details im Baum (main.js) – true = erledigt
  // Karten ohne Fenster-Modus (Maus bleibt gefangen) haben eigene Esc-Tasten – die erreicht Esc im echten Browser nicht, nur das Freigeben der Maus. Dann schließt es hier.
  escSoft() { if (this.mk?.dropLater?.()) return true; if (this.morningOff) { this.morningOff(); return true; } if (this.tipps?.escSoft()) return true; return false; } // gemerktes B/M (Rückfahrt vom Monitor), Morgenkarte, dann Tipp-Karte
  escLocal() {
    if (this.mg) { this.mg.cancel(); return true; } if (this.osWiz) return osAbort(this); if (skCloseDetail(this)) return true;
    if (this.modalKind === 'phone' && this.phoneTab === 'msgs' && this.phoneChat?.back()) return true; // Handy-Chat: erst zurück zur Liste
    const b = this.modalBack; if (b && !$('#modal').classList.contains('hidden') && !this.stickyModal()) { if (b === 'company') { this.modalBack = null; this.company(); return true; } this.closeModal(); if (b === 'shop' && !this.mk?.where) this.toggleBuild(); return true; } // im Browser „Shop | Börse“ springt der Shop-Reiter von selbst zurück // Unterfenster: zurück zu Inspektor, Shop bzw. Meine Bude (Handy aus der Bude: gleich das Bude-Fenster statt zu und wieder auf)
    if (this.modalKind === 'breakerbox') { this.closeModal(); return true; }
    return false;
  }
  milestone(title, sub, kicker = 'Meilenstein') {
    if (performance.now() < (this.msBusy || 0)) { (this.msQ ||= []).push([title, sub, kicker]); this.msPump(); return; } // nacheinander statt übereinander
    this.msBusy = performance.now() + 3200;
    document.getElementById('milestone')?.remove();
    const el = h(`<div id="milestone"><div class="t1">${esc(kicker.toUpperCase())}</div><div class="t2">${esc(title)}</div><div class="t3">${esc(sub || '')}</div></div>`);
    $('#notice-cards').append(el); setTimeout(() => el.remove(), 4300);
    this.audio?.fanfare();
    if (this.msQ?.length) this.msPump();
  }
  msPump() { if (this.msT) return; this.msT = setTimeout(() => { this.msT = null; const q = this.msQ?.shift(); if (q) this.milestone(...q); }, Math.max(150, (this.msBusy || 0) - performance.now() + 150)); }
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
  }
  hint(text) { this.hintBase = text || ''; this.drawHint(); }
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
  }
  // Hinweis unten für Karte bzw. Platzieren – Tasten nach der Belegung (refreshKeys zeichnet neu)
  modeHint() { this.hint(this.hintKind === 'empire' ? `Ziehen = drehen · Rad = Zoom · ${K('map')} = zurück` : null); }

  // ---------- Kern-Kreislauf: Belegung, Fertig-PCs, Bausätze, Teile-Lager, Einbau ----------
  // Windows-Lizenz, die ein Bausatz hier noch kostet (ohne Linux und ohne Automatik) – gehört in die Amortisation
  kitLic(fac) { const g = this.g; return g.skOn?.() && !g.osAutoOk?.(fac) && !g.knows?.('linux') ? g.osPrice('win') : 0; }
  // Miet-Standort ohne Gerät: der Vertrag startet mit dem ersten Gerät (Game.rentStart ist pro Tag)
  rentNote(fac) { const r = this.g.rentStart?.(fac) || 0; return r > 0 ? `Ab dem ersten Gerät: ${RENT_NAME[fac] || 'Miete'} ${this.money(r * 30.4)}/Monat` : ''; }
  // Ziel-Zeile „… frei“: welche Tür? Im Haus Kellertür bzw. Haustür, sonst das Rolltor oder der Ausgang
  unlockDoorText(id) {
    const w = this.w; if (w.hoff) return id === 'keller' ? (w.facId === 'keller' ? 'zur Kellertür' : 'runter zur Kellertür') : 'raus zur Haustür';
    const d = this.exitDoor(); return !d ? 'durch die Tür' : d.label === 'Rolltor' || d.label === 'Ausgang' ? `zum ${d.label}` : `zur ${d.label}`;
  }
  exitDoor() { const ds = (this.w.room?.doors || []).filter((d) => !d.auto); return ds.find((d) => d.label === 'Rolltor' || d.label === 'Ausgang') || ds[0] || null; } // Werkstatt: Rolltor statt „Tür zum Laden“
  // Standort-Kärtchen: Anschluss ab 1.000 kW in MW, Kapazität in Geräten statt Stellplätzen (Regal/Rack/Container zählen sonst als einer), Miete mit Zuschlägen
  kwText(kw) { return kw >= 1000 ? `${fmtNum(kw / 1000, kw % 1000 ? 1 : 0)} MW` : `${fmtNum(kw, kw % 1 ? 1 : 0)} kW`; }
  capDevices(f) { if (!f || f.tier < 2) return null; const best = PLACEABLES.filter((d) => d.kind === 'holder' && (d.minTier || 0) <= f.tier && d.slots > 1).sort((a, b) => b.slots - a.slots)[0]; return best ? { n: best.slots * f.slots, in: { shelf: 'Regalen', rack: 'Racks', container: 'Containern' }[best.id] || 'Halterungen' } : null; }
  facRent(id) { const f = FACILITY[id], g = this.g; if (!f?.rent) return 0; if (g.rentStart) { const r = g.rentStart(id); if (r > 0) return r * 30.4; } return f.rent * (g.relFx?.('rent', id) ?? 1); } // Game.fx('rent') ist 0, solange der Standort ruht – hier zählt der Vertrag
  // Sicherung raus (facSummary.tripped): Last gegen Anschluss und der kürzeste Ausweg
  tripText(fac) { const sm = this.g.summary[fac]; return sm ? `Kein Strom – Last ${fmtNum(sm.watt / 1000, 1)} von ${fmtNum(sm.capKw, 1)} kW` : 'Kein Strom'; }
  tripNext(fac) { const g = this.g, nx = FACILITY[fac]?.power?.[(g.s.fac[fac]?.power || 0) + 1]; return `Ein Gerät ausschalten${nx && g.has('company') ? ` oder ${nx.label} (${this.budeName()})` : ''}.`; }
  roiText(roi) { return Number.isFinite(roi) ? `amortisiert in ${Math.max(1, Math.round(roi)).toLocaleString('de-DE')} Tagen` : 'lohnt sich hier nicht'; }
  monthYear(d) { const [y, m] = d.split('-'); return `${['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][+m - 1]} ${y}`; }
  capInfo(fac) {
    const c = this.g.facCap(fac), mw = c.capW >= 1e6, f = (w) => (mw ? fmtNum(w / 1e6, 1) : fmtNum(w / 1000, c.capW < 1e4 ? 1 : 0));
    return { c, plc: `${c.used}/${c.max}`, pw: `${f(c.watt)}/${f(c.capW)} ${mw ? 'MW' : 'kW'}`, sp: Math.min(100, (c.used / c.max) * 100), pp: Math.min(100, (c.watt / c.capW) * 100) };
  }
  livePlc(ci) { const c = ci.c; return c.live < c.used ? `In Betrieb ${c.live}/${c.max}` : `Platz ${ci.plc}`; } // leere Gehäuse zählen fürs Volle nicht
  goalProg(cur, tgt, kind, fid) {
    if (kind === 'fill' && fid) { const ci = this.capInfo(fid); return `<span class="cnt gfill" title="Für „voll“ zählen nur Plätze mit Geräten, die schürfen können – leere Gehäuse nicht">${this.livePlc(ci)} · ${ci.pw}</span>`; }
    if (kind === 'use') return `<span class="cnt">${Math.round(Math.min(cur, tgt) * 100)} / ${Math.round(tgt * 100)} %</span>`;
    return `<span class="cnt">${Math.round(Math.min(cur, tgt)).toLocaleString('de-DE')} / ${Math.round(tgt).toLocaleString('de-DE')}</span>`;
  }
  // Kopfzeile im Katalog: Plätze und Strom am Standort
  capStrip(fac) {
    const g = this.g, f = FACILITY[fac], ci = this.capInfo(fac), nx = f.power[g.s.fac[fac].power + 1], sb = this.siteBits(fac);
    if (!sb.plc && !sb.pw && !sb.temp) return null; // am Anfang: nichts, was man schon braucht
    const tmp = g.summary[fac]?.temp ?? 21;
    const el = h(`<div class="bcap"><span class="bc-n">${esc(f.short)}</span>${sb.temp ? `<span class="bc-i ${tmp > 35 ? 'full' : ''}" title="${tmp > 35 ? 'Zu warm: Kühlung (Shop → Kühlung) hält die Geräte auf Tempo' : 'Raumtemperatur'}">${Math.round(tmp)} °C</span>` : ''}${sb.plc ? `<span class="bc-i ${ci.c.used >= ci.c.max ? 'full' : ''}" title="Stellplätze für Rigs, Miner und Regale – Kühlung und Deko brauchen keinen"><em>Platz</em> ${ci.plc}<i><b style="width:${ci.sp}%"></b></i></span>` : ''}${sb.pw ? `<span class="bc-i ${ci.pp >= 90 ? 'full' : ''}" title="Last am Stromanschluss"><em>Strom</em> ${ci.pw}<i><b style="width:${ci.pp}%"></b></i></span>` : ''}${nx && g.has('company') && ci.pp >= 60 ? '<button class="btn small bc-up">Strom ausbauen</button>' : ''}</div>`);
    const b = el.querySelector('.bc-up'); if (b) b.onclick = () => { this.resume(); this.company(); };
    return el;
  }
  // Rig-Karte: Vorschlag aus dem, was man sich gerade leisten kann (Bausatz bzw. fertig bestückt), selbst zusammenstellen, nur Gehäuse.
  // Klick kauft genau die gezeigte Zusammenstellung (Preis/Verfügbarkeit werden geprüft). Reicht das Geld für gar nichts: „Spar noch X $“.
  rigCard(it, fac) {
    const g = this.g, pm = g.parcelMode(), lock = !g.readyOk(it.id), rd = !lock, el = g.elecPrice(fac), cp = g.itemPrice(it), full = pm ? !g.orderRoomOk(it) : !g.slotOk(fac, it), isNew = g.s.day - it.releaseDay < 120;
    const r0 = g.readyRig(it.id, fac, g.s.cash, rd), r = r0 && r0.price <= g.s.cash ? g.buildStats(r0, fac, rd, g.s.day, el) : null; // Strom wie im Inspektor (Pauschale = 0)
    const entry = r ? null : this.rigEntry(it, fac, rd), price = r ? r.price : entry ? entry.price : cp;
    const cfg = r ? { type: r.type, mobo: r.mobo, cpu: r.cpu, psu: r.psu, gpu: r.gpu, n: r.n } : null;
    const per = (x) => `<b class="${x.net >= 0 ? 'pos' : 'neg'}">${x.net >= 0 ? '+' : ''}${fmtUSD(x.net)}/Tag</b>`;
    const spec = r ? `${lock ? 'Bausatz' : 'Fertig'}: ${r.n}× ${esc(PART[r.gpu].name)} · ${fmtWatt(r.watt)}<br/>schürft ≈ ${per(r)} · ${this.roiText(lock ? (r.net > 0 ? (r.price + this.kitLic(fac)) / r.net : Infinity) : r.roi)}` : entry ? `Einstieg: 1× ${esc(PART[entry.gpu].name)} · ${fmtWatt(entry.watt)}<br/>schürft ≈ ${per(entry)}` : esc(it.desc || '');
    const fd = full ? 'data-full="1"' : '', warn = r && !full ? this.rigWarn(fac, it, r.watt) : '', cid = g.readyBy(it.id), slots = this.rigSlots(it);
    const loss = !!r && !(r.net > 0), pc = loss ? '' : 'primary'; // Vorschlag macht Verlust: Knopf neutral, Klick auf die Karte öffnet den Konfigurator
    const main = !r ? '' : lock ? `<button class="btn small ${pc} wide rc-kit" data-p="${r.price}" ${fd} ${full ? 'disabled' : ''} title="${pm ? 'Gehäuse und Teile kommen morgen im Paket – auspacken, aufstellen, selbst einbauen' : 'Gehäuse wird aufgestellt, die Teile liegen im Lager – selbst einbauen'}">${pm ? 'Bausatz bestellen' : 'Als Bausatz'} · ${this.money(r.price)}</button>` : `<button class="btn small ${pc} wide rc-ready" data-p="${r.price}" ${fd} ${full ? 'disabled' : ''} title="${cid ? `Fertig montiert von ${esc(CONTACT[cid].name)} · ${Math.round(g.buildFee(it.id) * 100)} % Montage` : 'Fertig montiert'}">${pm ? 'Fertig bestellen' : 'Fertig bestückt'} · ${this.money(r.price)}</button>`;
    const save = !r && !full && entry; // nichts bezahlbar: statt eines leeren Kastens „Spar noch X $“
    const card = h(`<div class="item rigc ${full || price > g.s.cash ? 'dis' : ''}" data-rig="1" data-price="${price}" data-fp="${price}" data-id="${it.id}" ${save ? 'data-save="1"' : ''} ${fd}><div class="t"><span>${esc(it.name)}${isNew ? '<span class="new">NEU</span>' : ''}</span><span class="p">${save ? 'ab ' : ''}${this.money(price)}</span></div><div class="s">${spec}<br/><span class="rc-dim">bis ${slots} ${slots === 1 ? 'Grafikkarte' : 'Grafikkarten'}${full || !g.has('rigs') ? '' : ` · Platz ${g.slotsUsed(fac)}/${g.slotsMax(fac)}`}</span>${warn ? `<br/><b class="rc-warn">${esc(warn)}</b>` : ''}</div>${lock && cid ? this.lockLine(cid) : ''}<div class="miss ${save ? 'rc-save' : ''}">${full ? (pm && g.pendingSlots() ? 'Kein Platz mehr – Bestelltes belegt die letzten Plätze' : 'Kein Platz mehr – Zeit für einen größeren Standort') : save ? this.saveText(price) : ''}</div>${main}<div class="rc-row"><button class="btn small rc-cfg" data-p="0" ${fd} ${full ? 'disabled' : ''} title="Teile selbst wählen${lock ? '' : ': als Bausatz oder fertig montiert'}">Selbst bauen</button><button class="btn small rc-case" data-p="${cp}" ${fd} ${full || cp > g.s.cash ? 'disabled' : ''} title="Leeres Gehäuse – Teile einzeln einbauen">Gehäuse · ${this.money(cp)}</button></div></div>`);
    try { const url = this.w.thumbnail(it.id); if (url) card.prepend(h(`<div class="thumb"><img alt="" src="${url}"/></div>`)); } catch (e) { /* ohne Vorschau weiter */ }
    const go = (fn) => (e) => { e?.stopPropagation(); if (g.parcelMode() ? !g.orderRoomOk(it) : !g.slotOk(fac, it)) { this.toast(g.parcelMode() ? `${esc(g.orderWhy(it))}.` : 'Kein Platz mehr – Zeit für einen größeren Standort.', 'bad'); return; } fn(); };
    // gekauft wird genau die gezeigte Zusammenstellung; hat sich der Preis spürbar geändert oder ist ein Teil ausgelaufen: Katalog neu
    const buy = (c, ready, shown) => go(() => {
      const blk = g.buildBlocked(c), now = blk ? 0 : g.buildStats(c, fac, ready).price;
      if (blk || Math.abs(now - shown) > Math.max(2, shown * 0.02)) { this.toast(blk ? `${esc(blk)} gibt es nicht mehr.` : `Neuer Preis: ${this.money(now)}.`, 'info', 4500); this.build(true); return; }
      this.startBuild(c, ready);
    });
    const ready = cfg ? buy(cfg, true, r.price) : null, kit = cfg ? buy(cfg, false, r.price) : null;
    const caseOnly = go(() => { if (g.itemPrice(it) > g.s.cash) { this.toast('Nicht genug Geld.', 'bad'); return; } if (g.parcelMode()) { this.orderItem(it); return; } this.resume(); this.w.startPlacement(it.id); });
    card.querySelector('.rc-ready')?.addEventListener('click', ready);
    card.querySelector('.rc-kit')?.addEventListener('click', kit);
    card.querySelector('.rc-case').onclick = caseOnly;
    card.querySelector('.rc-cfg').onclick = go(() => this.configurator(it.id, null, true));
    this.lockWire(card);
    card.onclick = r && !loss ? (lock ? kit : ready) : r || save ? go(() => this.configurator(it.id, null, true)) : caseOnly;
    return card;
  }
  // Wie viele Grafikkarten passen wirklich? (Rahmen und das Mainboard mit den meisten Plätzen, das es gerade gibt)
  rigSlots(it) { const mbs = this.g.partList('mobo'); return Math.min(it.maxGpu, mbs.length ? Math.max(...mbs.map((m) => m.slots)) : it.maxGpu); }
  // Günstigster sinnvoller Einstieg: 1 Karte, billigstes Board und CPU, kleinstes passendes Netzteil (für „Spar noch X $“)
  rigEntry(it, fac, ready) {
    const g = this.g, el = g.elecPrice(fac), np = g.psuCount({ type: it.id }), pr = (x) => g.itemPrice(x);
    const mb = g.partList('mobo').filter((m) => Math.min(m.slots, it.maxGpu) >= 1).sort((a, b) => pr(a) - pr(b))[0], cpu = [...g.partList('cpu')].sort((a, b) => pr(a) - pr(b))[0], psus = [...g.partList('psu')].sort((a, b) => a.cap - b.cap);
    if (!mb || !cpu || !psus.length) return null;
    let best = null;
    for (const gp of g.partList('gpu')) { const ps = psus.find((x) => x.cap * np >= 25 + mb.watt + cpu.watt + gp.watt); if (!ps) continue; const st = g.buildStats({ type: it.id, mobo: mb.id, cpu: cpu.id, psu: ps.id, gpu: gp.id, n: 1 }, fac, ready, g.s.day, el); if (st.ok && st.net > 0 && (!best || st.price < best.price)) best = st; }
    return best;
  }
  saveText(price, ex = null) { const g = this.g, gap = price - g.s.cash; if (!(gap > 0)) return ''; ex ??= g.has('market') ? g.exchangeValue() : 0; return `Spar noch ${this.money(gap)}${ex >= gap ? ` – oder verkauf Bitcoin an der Börse (${KH('market')})` : ''}`; }
  // Katalog: offene Bausätze am Standort in einem Rutsch fertig schrauben
  kitsBar(fac) {
    const g = this.g, k = g.kitsOpen(fac); if (!k.length) return null; const n = k.reduce((a, o) => a + g.kitPlan(o).length, 0);
    const el = h(`<div class="kitbar"><div class="kb-t">${partSvg('mobo', 18)}<b>${k.length} ${k.length === 1 ? 'Bausatz wartet' : 'Bausätze warten'}</b> aufs Einbauen · ${n} Teile im Lager</div><button class="btn small primary">${k.length === 1 ? 'Fertig schrauben' : 'Alle fertig schrauben'}</button></div>`);
    el.querySelector('button').onclick = (e) => { e.stopPropagation(); this.assembleAllUI(fac); };
    return el;
  }
  // Gesperrt: wer liefert fertig montiert, und wie lernt man ihn kennen? (abgelehnt: gleich anrufen)
  lockText(cid) {
    const g = this.g, c = CONTACT[cid], st = g.contactState(cid);
    if (st?.met) return { short: `Fertig bestückt liefert dir ${esc(c.name)}, sobald du ihn anrufst.`, long: `${c.name} (${c.biz}): ${c.offer}.${g.has('phone') ? ` Auch im Handy (${K('phone')}) unter Kontakte.` : ''}`, call: true };
    return { short: esc(c.soon), long: c.meet(g.s, g, fmtDate), call: false };
  }
  lockLine(cid) {
    if (!this.g.contactMet(cid)) return ''; // Sperrkasten erst, wenn man den Kontakt kennt (vorher nichts ankündigen)
    const t = this.lockText(cid);
    return `<div class="rc-lock" title="${esc(t.long)}">${LOCK_SVG}<span>${t.short}</span>${t.call ? `<button class="btn small rc-call" data-c="${cid}">${esc(CONTACT[cid].name)} anrufen</button>` : ''}</div>`;
  }
  lockWire(el) { el.querySelectorAll('.rc-call').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); this.callContact(b.dataset.c); }; }); }
  // Inspektor oben: Serien-Einbau – diesen Bausatz komplett aus dem Lager, alle am Standort, oder weiter zum nächsten offenen Bausatz
  kitSec(o) {
    const g = this.g, uid = o.uid, fac = g.facOf(uid), fb = g.kitPlan(o), kits = g.kitsOpen(fac), others = kits.filter((x) => x.uid !== uid), box = h('<div class="sec kit-sec"></div>');
    if (fb.length >= 2 || (o.kit && fb.length)) {
      const b = h(`<button class="btn primary wide">Alles aus dem Lager einbauen (${fb.length} ${fb.length === 1 ? 'Teil' : 'Teile'})</button>`);
      b.onclick = () => { const last = PART[fb[fb.length - 1]]?.type, n = g.assembleKit(uid); this.rbOpen = null; this.inspect(uid); if (n) { this.w.animateInstall?.(uid, last); this.audio?.install?.(); const left = g.kitsOpen(fac).length; this.toast(`${n} ${n === 1 ? 'Teil' : 'Teile'} eingebaut${left ? ` · noch ${left} ${left === 1 ? 'Bausatz' : 'Bausätze'} hier` : ''}`, 'good', 3000); } };
      box.append(b);
    } else if (others.length) { const nx = others[0], b = h(`<button class="btn primary wide">Nächster Bausatz (${others.length} offen) →</button>`); b.onclick = () => { this.rbOpen = null; this.openInspector(nx.uid); }; box.append(b); }
    if (kits.length >= 2) { const b = h(`<button class="btn small wide kit-all" title="Jeder Bausatz bekommt seine eigenen Teile aus dem Lager">Alle Bausätze hier fertig schrauben (${kits.length})</button>`); b.onclick = () => this.assembleAllUI(fac, uid); box.append(b); }
    return box.childElementCount ? box : null;
  }
  // Alle offenen Bausätze am Standort einbauen (Inspektor, Katalog)
  assembleAllUI(fac = this.g.s.current, uid = null) {
    const r = this.g.assembleAll(fac); if (!r.parts) { this.toast('Keine passenden Teile im Lager.', 'info', 3000); return; }
    this.audio?.install?.(); this.toast(`${r.kits} ${r.kits === 1 ? 'Bausatz' : 'Bausätze'} fertig geschraubt · ${r.parts} Teile eingebaut`, 'good', 4000);
    if (uid && this.inspUid === uid) this.inspect(uid); this.build(true); this.pauseHint(fac);
  }
  callContact(id) { if (!this.g.callContact(id)) return; this.audio?.message?.(); this.toast(`<b>${esc(CONTACT[id].name)}:</b> ${esc(CONTACT[id].lines.call)}`, 'msg', 6000); this.refresh(); }
  // Passt noch einer rein, ohne dass es zu heiß wird oder der Anschluss nicht reicht?
  rigWarn(fac, def, watt) {
    const sm = this.g.summary?.[fac]; if (!sm || !watt) return '';
    const forecast = shopForecast(this.g, fac, def, watt);
    if (forecast.circuit?.overload) return circuitWarning(forecast.circuit);
    if (sm.tripped) return '';
    const rent = this.g.rentStart?.(fac) || 0; // erstes Gerät an einem Miet-Standort: der Mietvertrag startet (sonst ruht er)
    return sm.watt + watt > sm.capKw * 1000 ? 'Anschluss reicht nicht – erst Strom ausbauen' : forecast.hot ? 'Wird hier zu heiß – erst Kühlung aufstellen' : rent > 0 ? this.rentNote(fac) : '';
  }
  lastBuildCard(fac) {
    const g = this.g, lb = g.s.lastBuild; if (!lb || g.buildBlocked(lb) || !g.placeableAllowed(PLACEABLE[lb.type], fac)) return null;
    const lock = lb.ready && !g.readyOk(lb.type), ready = lb.ready && !lock; // fertig montiert gesperrt (z. B. alter Stand): als Bausatz wiederholen
    const pm = g.parcelMode(), st = g.buildStats(lb, fac, ready, g.s.day, g.elecPrice(fac)), full = pm ? !g.orderRoomOk(PLACEABLE[lb.type]) : !g.slotOk(fac, PLACEABLE[lb.type]), fd = full ? 'data-full="1"' : '';
    const card = h(`<div class="item rigc lastb ${full || st.price > g.s.cash ? 'dis' : ''}" data-rig="1" data-price="${st.price}" ${fd}><div class="t"><span>Wie zuletzt</span><span class="p">${this.money(st.price)}</span></div><div class="s">${esc(PLACEABLE[lb.type].name)} · ${st.n}× ${esc(PART[lb.gpu]?.name || 'ohne Grafikkarte')}<br/>${ready ? `fertig montiert${g.readyBy(lb.type) ? ` von ${esc(CONTACT[g.readyBy(lb.type)].name)}` : ''}` : 'als Bausatz zum Selbsteinbauen'}<br/>≈ <b class="${st.net >= 0 ? 'pos' : 'neg'}">${st.net >= 0 ? '+' : ''}${fmtUSD(st.net)}/Tag</b> · ${this.roiText(st.roi)}${!full && st.ok ? ((w) => (w ? `<br/><b class="rc-warn">${esc(w)}</b>` : ''))(this.rigWarn(fac, PLACEABLE[lb.type], st.watt)) : ''}</div>${lock ? this.lockLine(g.readyBy(lb.type)) : ''}<div class="miss">${full ? 'Kein Platz mehr – Zeit für einen größeren Standort' : ''}</div><button class="btn small primary wide lb-again" data-p="${st.price}" ${fd} ${full || st.price > g.s.cash ? 'disabled' : ''}>${lock ? (pm ? 'Nochmal als Bausatz bestellen' : 'Nochmal als Bausatz') : pm ? 'Nochmal bestellen' : 'Nochmal bauen'} · ${this.money(st.price)}</button><div class="rc-row"><button class="btn small lb-edit" data-p="0" ${fd}>Ändern</button></div></div>`);
    const again = card.querySelector('.lb-again'), edit = card.querySelector('.lb-edit');
    again.onclick = (e) => { e.stopPropagation(); this.startBuild(lb, ready); };
    edit.onclick = (e) => { e.stopPropagation(); this.configurator(lb.type, lb, true); };
    this.lockWire(card);
    ekLastBuild(this, card, lb); // „Als Vorlage“ (Serienbau, src/ui/einkauf.js)
    card.onclick = () => this.startBuild(lb, ready);
    return card;
  }
  // Build kaufen und hinstellen (mehrere hintereinander: Platzier-Modus bleibt an)
  startBuild(cfg, ready) {
    const g = this.g, fac = g.s.current, st = g.buildStats(cfg, fac, ready), blk = g.buildBlocked(cfg);
    if (blk) { this.toast(`${esc(blk)} gibt es nicht mehr zu kaufen.`, 'bad'); return; }
    if (ready && !g.readyOk(cfg.type)) { this.toast('Fertig montiert gibt’s erst über einen Kontakt.', 'info', 3500); return; }
    if (!st.ok) { this.toast(esc(st.why), 'bad'); return; }
    const pm = g.parcelMode();
    if (pm ? !g.orderRoomOk(PLACEABLE[cfg.type]) : !g.slotOk(fac, PLACEABLE[cfg.type])) { this.toast(pm ? `${esc(g.orderWhy(PLACEABLE[cfg.type]) || 'Kein Platz mehr')}.` : 'Kein Platz mehr – Zeit für einen größeren Standort.', 'bad'); return; }
    if (st.price > g.s.cash) { this.toast(`${this.missText(st.price).replace('\n', ' · ')}.`, 'bad'); return; }
    if (pm) { // Paket-Modus: bestellen statt hinstellen – morgen früh vor der Tür, dann „Ausgepackt“ → Aufstellen
      if (!g.orderBuild(cfg, fac, ready)) {
        const blocked = g.buildBlocked(cfg);
        const why = blocked ? `${blocked} gibt es nicht mehr zu kaufen` : g.orderWhy(PLACEABLE[cfg.type]);
        this.toast(`${esc(why || 'Bestellen ging nicht')}.`, 'bad'); return;
      }
      if (this.modalKind === 'config') this.closeModal();
      this.ordered(`${cfg.type === 'tower' ? (ready ? 'Mining-PC' : 'Mining-PC (Bausatz)') : PLACEABLE[cfg.type].name}${ready ? (cfg.type === 'tower' ? '' : ' (fertig bestückt)') : cfg.type === 'tower' ? '' : ' als Bausatz'}${st.n ? ` mit ${st.n}× ${PART[cfg.gpu]?.name || 'Karte'}` : ''}`, ready ? '' : ' Die Teile kommen mit ins Paket.');
      if (document.body.classList.contains('show-build')) this.build(true); return;
    }
    this.resume();
    this.w.startPlacement(cfg.type, null, { type: cfg.type, rot: 0, coin: 'auto', parts: ready ? st.parts : { mobo: null, cpu: null, psu: null, gpus: [] }, build: { type: cfg.type, mobo: cfg.mobo, cpu: cfg.cpu, psu: cfg.psu, gpu: cfg.gpu, n: st.n }, ready });
  }
  // Nach dem Setzen: pausieren Geräte, weil es zu heiß ist oder der Anschluss voll? Dann sagen, was hilft.
  pauseHint(fac) {
    const g = this.g, sm = g.summary?.[fac]; if (!sm || sm.tripped || !g.s.flags?.miningStarted) return;
    // Kühlung nur bei echter Hitze vorschlagen (limit 'heat'); Ereignis-Drosselung und kaum rentable Geräte sind kein Kühlproblem
    let heat = 0, full = 0, loss = 0; for (const a of sm.per.values()) { if (a.status === 'idle' && a.limit === 'heat') heat++; else if (a.status === 'full') full++; else if (a.status === 'idle' && a.limit === 'loss') loss++; }
    if (!heat && !full && !loss) { this.pauseKey = null; return; }
    const key = `${fac}:${heat}:${full}:${loss}`; if (this.pauseKey === key) return; this.pauseKey = key;
    const n = (k) => `${k} ${k === 1 ? 'Gerät pausiert' : 'Geräte pausieren'}`;
    this.pauseToast?.remove();
    if (full) this.pauseToast = this.toast(`Anschluss voll: ${n(full)} – Strom ausbauen`, 'info', 6000);
    else if (!heat) this.pauseToast = this.toast(`Kaum rentabel: ${n(loss)}`, 'info', 5000);
    else this.pauseToast = this.toast(`Zu heiß: ${n(heat)} – Kühlung aufstellen`, 'info', 6000);
  }
  // Nach dem Setzen: gleich noch einen? (Rigs, Miner, Regale – solange Geld, Platz und Kontingent reichen)
  placedAgain(o, p) {
    const g = this.g, d = PLACEABLE[o.type], fac = g.facOf(o.uid) || g.s.current, t = p?.template, n = (this.placedRun = (this.placedRun || 0) + 1);
    const empty = (d.kind === 'rig' && !g.pcReady(o)) || (d.kind === 'holder' && !o.items?.length), src = t?.kit ? t.src : t;
    if (t?.stock) { // aus dem Bestand „Ausgepackt“: gleich das nächste gleiche Stück, solange eins da ist und Platz bleibt
      const left = g.stockGroups().find((x) => x.key === t.stock)?.n || 0;
      if (left && g.slotOk(fac, d)) {
        this.placeAgainTxt = T`Noch eins (${left} übrig)`;
        this.drawHint();
        return true;
      }
      let moved = false; try { moved = JSON.parse(t.stock)[6] === 1; } catch (e) { moved = false; } // Umzugskiste (Game.stockKey): das Gerät stand schon so in der Wohnung
      if (moved) this.toast(o.parts && !(o.parts.mobo && o.parts.cpu && o.parts.psu) ? 'Wieder aufgestellt – Teile fehlen noch' : 'Wieder aufgestellt', 'good', 3000);
      else if (empty) this.toast(o.kit ? 'Bausatz steht – Teile einbauen' : 'Steht – jetzt bestücken', 'good', 3500);
      if (left) this.toast('Hier ist kein Platz mehr.', 'info', 3500);
      return false;
    }
    const tipE = () => { if (empty) this.toast((t?.build && !t.ready) || t?.kit ? 'Bausatz steht – Teile einbauen' : 'Steht – jetzt bestücken', 'good', 3500); };
    if (!g.slotKind(d)) { tipE(); return false; }
    const cost = t?.build ? g.buildStats(t.build, fac, t.ready).price : src ? g.cloneCost(src, !!t.kit) : g.itemPrice(d);
    const why = !g.slotOk(fac, d) ? 'full' : !g.canAfford(cost) ? 'money' : (t?.build ? g.buildBlocked(t.build) : src ? g.cloneBlocked(src) || !g.cloneStockOk(src) : g.stockLeft(d) < 1) ? 'stock' : '';
    if (!why) {
      this.placeAgainTxt = T`Klick setzen (${this.money(cost)})`;
      this.drawHint();
      return true;
    }
    tipE();
    if (why === 'full') this.toast(`${n > 1 ? `${n} Stück gesetzt. ` : ''}Kein Platz mehr – Zeit für einen größeren Standort.`, 'info', 5000);
    else if (why === 'money' && n > 1) this.toast(`${n} Stück gesetzt – für den nächsten fehlen ${this.money(cost - g.s.cash)}.`, 'info', 4000);
    return false;
  }
  // Konfigurator: Gehäuse, Mainboard, CPU, Grafikkarten, Netzteil – live Hashrate, Watt, Ertrag, Amortisation.
  // Vorbelegt „wie dein PC“ (sonst das Bezahlbare); Felder mit nur einer Möglichkeit stehen als Text da. fromShop: Esc führt zurück in den Shop.
  configurator(type, cfg0 = null, fromShop = false) {
    const g = this.g, fac = g.s.current;
    const base = cfg0 || this.likeMyPc(type) || g.readyRig(type, fac, g.s.cash, false) || { type };
    const cfg = { type: base.type || type, mobo: base.mobo, cpu: base.cpu, psu: base.psu, gpu: base.gpu, n: Math.max(1, base.n ?? 1), psuWant: base.psuWant ?? base.psu }; // psuWant: das gewählte Netzteil – automatisch hochgestuft wird nur, solange es nicht reicht
    const body = h(`<div class="cfgr"><h2>PC zusammenstellen</h2><p class="cf-x"></p><div class="cf-grid"></div><div class="cf-sum"></div><div class="cf-go"></div></div>`);
    const grid = body.querySelector('.cf-grid'), sum = body.querySelector('.cf-sum'), goEl = body.querySelector('.cf-go'), el = g.elecPrice(fac), cfx = body.querySelector('.cf-x');
    const val = (it) => { const c = g.bestCoin(it.hash, it.vram); const r = c ? g.revenueNow(it.hash, c, it.vram) : 0; return r - (it.watt / 1000) * 24 * el; }; // Strom wie im Inspektor (Pauschale = 0)
    const render = () => {
      grid.innerHTML = ''; goEl.innerHTML = '';
      const cid = g.readyBy(cfg.type), lock = !g.readyOk(cfg.type), met = cid && g.contactMet(cid), fee = Math.round(g.buildFee(cfg.type) * 100);
      cfx.innerHTML = `Die Teile kommen ins Lager, du baust sie selbst ein${g.parcelMode() ? ' – Lieferung morgen früh' : ''}.${lock ? '' : ` Fertig montiert läuft er sofort (+${fee}&nbsp;%${cid ? ` bei ${esc(CONTACT[cid].name)}` : ''}).`}`;
      const rigs = PLACEABLES.filter((x) => x.kind === 'rig' && g.available(x) && g.placeableAllowed(x, fac));
      const np = g.psuCount({ type: cfg.type });
      // Auswahlfeld – oder bei nur einer Möglichkeit eine Textzeile
      const sel = (lab, list, cur, txt, key, num = false) => {
        if (list.length === 1) { cfg[key] = num ? +list[0].id : list[0].id; const r = h(`<div class="cf-r one"><span>${lab}</span><b>${esc(txt(list[0]))}</b></div>`); grid.append(r); return r; }
        const r = h(`<label class="cf-r"><span>${lab}</span><select>${list.map((it) => `<option value="${it.id}" ${String(it.id) === String(cur) ? 'selected' : ''}>${esc(txt(it))}</option>`).join('')}</select></label>`); r.querySelector('select').onchange = (e) => { cfg[key] = num ? +e.target.value : e.target.value; if (key === 'psu') cfg.psuWant = cfg.psu; if (key === 'type' || key === 'mobo') cfg.n = Math.max(cfg.n, 1); render(); }; grid.append(r); return r;
      };
      sel('Gehäuse', rigs, cfg.type, (it) => `${it.name} · ${this.money(g.itemPrice(it))}`, 'type');
      const mbl = g.partList('mobo'); if (!mbl.some((x) => x.id === cfg.mobo)) cfg.mobo = mbl[0]?.id;
      sel('Mainboard', mbl, cfg.mobo, (it) => `${it.name} · ${Math.min(it.slots, PLACEABLE[cfg.type].maxGpu)} Plätze · ${this.money(g.itemPrice(it))}`, 'mobo');
      const cpl = [...g.partList('cpu')].sort((a, b) => g.itemPrice(a) - g.itemPrice(b)); if (!cpl.some((x) => x.id === cfg.cpu)) cfg.cpu = cpl[0]?.id;
      sel('Prozessor', cpl, cfg.cpu, (it) => `${it.name} · ${it.watt} W · ${this.money(g.itemPrice(it))}`, 'cpu');
      const gl = [...g.partList('gpu')].sort((a, b) => val(b) / g.itemPrice(b) - val(a) / g.itemPrice(a));
      if (!gl.some((x) => x.id === cfg.gpu)) cfg.gpu = gl[0]?.id;
      const perDay = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v) >= 10 ? `${Math.round(Math.abs(v)).toLocaleString('de-DE')} $` : fmtUSD(Math.abs(v))}/Tag`; // kurz, sonst schneidet die Auswahl ab („+45,71 $/T…“)
      sel('Grafikkarte', gl, cfg.gpu, (it) => `${it.name} · ${this.money(g.itemPrice(it))} · ${perDay(val(it))}`, 'gpu');
      const cap = g.buildCap(cfg); cfg.n = Math.max(1, Math.min(cfg.n, cap));
      sel('Anzahl', Array.from({ length: Math.max(1, cap) }, (_, i) => ({ id: i + 1 })), cfg.n, (it) => `${it.id} ${it.id === 1 ? 'Grafikkarte' : 'Grafikkarten'}`, 'n', true); // mindestens eine Karte
      const w0 = 25 + [cfg.mobo, cfg.cpu].filter(Boolean).reduce((a, id) => a + (PART[id].watt || 0), 0) + (cfg.gpu ? PART[cfg.gpu].watt * cfg.n : 0);
      const psl = [...g.partList('psu')].sort((a, b) => a.cap - b.cap), fit = psl.find((x) => x.cap * np >= w0), want = psl.find((x) => x.id === cfg.psuWant);
      cfg.psu = want && want.cap * np >= w0 ? want.id : fit?.id || psl[psl.length - 1]?.id; // zu schwach: das kleinste passende; werden die Karten wieder kleiner, zurück zum gewählten – reicht keins: das größte
      sel(np > 1 ? 'Netzteile (2 Stück)' : 'Netzteil', psl.filter((x) => x.cap * np >= w0).length ? psl.filter((x) => x.cap * np >= w0) : psl, cfg.psu, (it) => `${it.name}${np > 1 || !it.name.includes(`${it.cap} W`) ? ` · ${it.cap * np} W` : ''} · ${this.money(g.itemPrice(it) * np)}`, 'psu'); // „Netzteil 400 W · 400 W“: die Watt nur, wenn sie nicht schon im Namen stehen
      const kit = g.buildStats(cfg, fac, false, g.s.day, el), rd = g.buildStats(cfg, fac, true, g.s.day, el), algo = kit.coin ? g.coinAlgo(kit.coin) : null;
      const osTxt = !g.skOn?.() || g.osAutoOk?.(fac) ? '' : g.knows?.('linux') ? 'Linux · gratis' : `Windows 7 · ${this.money(g.osPrice('win'))}`, lic = this.kitLic(fac); // Bausatz kommt ohne System: Lizenz gehört in die Rechnung
      const roiKit = kit.net > 0 ? (kit.price + lic) / kit.net : Infinity, noPsu = !fit && w0 > 0;
      const cn = kit.coin ? kit.rev / (g.price(kit.coin) || 1) : 0;
      const pausch = el === 0 && kit.watt > 0;
      const forecast = shopForecast(g, fac, PLACEABLE[cfg.type], kit.watt), circuit = forecast?.circuit;
      const heatRow = forecast ? `<div class="k">${T`Abwärme`}</div><div class="v ${forecast.hot ? 'neg' : ''}">${T`${fmtWatt(kit.watt)} · Raum danach ≈ ${Math.round(forecast.temp)} °C`}</div>` : '';
      const circuitRow = circuit ? `<div class="k">${T`Stromkreis`}</div><div class="v ${circuit.overload ? 'neg' : ''}">${T`Kreis ${circuit.name}: ${circuit.before} % → ${circuit.after} %`}${circuit.overload ? `<small class="cf-circuit-warn">${esc(circuitWarning(circuit))}</small>` : ''}</div>` : '';
      sum.innerHTML = `<div class="kv"><div class="k">Rechenleistung</div><div class="v">${algo ? fmtHash(kit.hash[algo] || 0, algo) : '–'}</div><div class="k">Verbrauch</div><div class="v ${kit.cap && kit.watt > kit.cap ? 'neg' : ''}">${fmtWatt(kit.watt)} von ${fmtWatt(kit.cap)}</div>${heatRow}${circuitRow}<div class="k">Ertrag / Tag</div><div class="v pos">${kit.coin ? `≈ ${cn >= 10 ? Math.round(cn).toLocaleString('de-DE') : fmtCoin(cn)} ${kit.coin} <span style="color:var(--dim)">(${fmtUSD(kit.rev)})</span>` : '–'}</div><div class="k">Strom</div><div class="v ${pausch ? 'pos' : 'neg'}">${pausch ? 'Pauschale in der Warmmiete' : `−${fmtUSD(kit.rev - kit.net)}/Tag`}</div>${pausch ? '' : `<div class="k">Gewinn / Tag</div><div class="v"><b class="${kit.net >= 0 ? 'pos' : 'neg'}">${fmtUSD(kit.net)}</b></div>`}${osTxt ? `<div class="k">System</div><div class="v">${osTxt}${lic ? `<small class="cf-os">${lock ? 'kommt beim Installieren dazu' : 'beim Bausatz extra · fertig schon drauf'}</small>` : ''}</div>` : ''}<div class="k">${T`Geld wieder drin`}</div><div class="v">${Number.isFinite(lock ? roiKit : rd.roi) ? T`nach ${Math.max(1, Math.round(lock ? roiKit : rd.roi)).toLocaleString('de-DE')} Tagen` : 'lohnt sich hier nicht'}</div></div>${noPsu ? '<div class="cf-why">Kein Netzteil schafft das – weniger Karten.</div>' : kit.why ? `<div class="cf-why">${esc(kit.why)}</div>` : ''}`;
      const pm = g.parcelMode(), full = pm ? !g.orderRoomOk(PLACEABLE[cfg.type]) : !g.slotOk(fac, PLACEABLE[cfg.type]);
      const bk = h(`<button class="btn big ${lock ? 'primary' : ''}" ${full || !kit.ok || kit.price > g.s.cash ? 'disabled' : ''} title="${pm ? 'Bestellen – ' : ''}Gehäuse wird aufgestellt, die Teile liegen im Lager – selbst einbauen">Bausatz · <span class="nw">${this.money(kit.price)}</span></button>`); // kurz, und der Preis bricht nie um („355 / $“)
      bk.onclick = () => this.startBuild(cfg, false); goEl.append(bk);
      if (!lock) { const br = h(`<button class="btn big primary" ${full || !rd.ok || rd.price > g.s.cash ? 'disabled' : ''} title="${pm ? 'Bestellen – fertig montiert, läuft sofort' : 'Fertig montiert, läuft sofort'}">Fertig · <span class="nw">${this.money(rd.price)}</span></button>`); br.onclick = () => this.startBuild(cfg, true); goEl.append(br); }
      else if (met) { const lt = this.lockText(cid); const br = h(`<button class="btn big cf-call" title="${esc(lt.long)} Danach geht’s fertig montiert.">${esc(CONTACT[cid].name)} anrufen</button>`); br.onclick = () => { this.callContact(cid); this.configurator(cfg.type, cfg, fromShop); }; goEl.append(br); } // fertig montiert erst über den Kontakt
      ekCfgSave(this, goEl, cfg); // „Als Vorlage speichern“ (Serienbau, src/ui/einkauf.js)
      if (full) goEl.append(h(`<div class="cf-why">${pm && g.pendingSlots() ? 'Kein Platz mehr – Bestelltes belegt die letzten Plätze.' : 'Kein Platz mehr – Zeit für einen größeren Standort.'}</div>`));
      else if (kit.price > g.s.cash) goEl.append(h(`<div class="cf-why">${this.saveText(kit.price)}.</div>`));
    };
    render();
    document.body.classList.remove('show-build'); // Katalog zu, sonst liegt er über dem Fenster
    this.openModal(body, 'narrow cfg', 'config');
    this.modalBack = fromShop ? 'shop' : null; // Esc: zurück in den Shop
  }
  // „Wie dein PC“: die Teile des ersten PCs, sofern es sie noch zu kaufen gibt
  likeMyPc(type) {
    const g = this.g, pc = g.facObjects('kinder').find((o) => g.isFirstPc(o)), p = pc?.parts; if (!p || type !== 'tower') return null;
    const ok = (id) => id && PART[id] && g.available(PART[id]); if (![p.mobo, p.cpu, p.psu, p.gpus[0]].every(ok)) return null;
    return { type, mobo: p.mobo, cpu: p.cpu, psu: p.psu, gpu: p.gpus[0], n: p.gpus.length };
  }
  // Katalog „Teile“: Lager + Handel (Grafikkarten, Prozessoren, Mainboards, Netzteile)
  partsView(list) {
    const g = this.g, fac = g.s.current, more = g.has('rigs'), el = g.elecPrice(fac), multi = g.has('coins'); // Prozessoren, Mainboards, Netzteile erst mit „Mehr PCs“
    const tabsWithParts = (more ? ['gpu', 'cpu', 'mobo', 'psu'] : ['gpu']).filter(type => g.partList(type).length);
    const T = tabsWithParts.includes(this.partTab) ? this.partTab : tabsWithParts[0] || 'gpu';
    const NAMES = { gpu: 'Grafikkarten', cpu: 'Prozessoren', mobo: 'Mainboards', psu: 'Netzteile' };
    if (more) { const tabs = h(`<div class="pv-tabs">${tabsWithParts.map((t) => `<button class="btn small ${t === T ? 'on' : ''}" data-t="${t}">${partSvg(t, 16)}${NAMES[t]}</button>`).join('')}</div>`); tabs.querySelectorAll('button').forEach((b) => { b.onclick = () => { this.partTab = b.dataset.t; this.build(true); }; }); list.append(tabs); }
    const pm = g.parcelMode(), pend = g.pendingParts(), pn = Object.values(pend).reduce((a, n) => a + n, 0);
    const bag = g.bagList(), bc = g.bagCount();
    if (bag.length) { // Lager nur, wenn etwas drin ist (Unterwegs steht schon oben im Lieferstatus)
      const bx = h(`<div class="pv-bag"><div class="pv-h">Dein Lager${bag.length ? ` · ${bc} ${bc === 1 ? 'Teil' : 'Teile'} · Restwert ${this.money(g.bagValue())}` : ''}${pn ? ` · ${pn} unterwegs oder vor der Tür` : ''}</div></div>`);
      for (const b of bag) { const c = h(`<span class="pv-chip">${partSvg(b.part.type, 14)}<b>${b.n}×</b> ${esc(b.part.name)}<button class="btn small" title="Ein Stück verkaufen">+${this.money(g.partResale(b.id))}</button></span>`); c.querySelector('button').onclick = (e) => { e.stopPropagation(); g.sellPart(b.id, 1); this.audio?.cash?.(); }; bx.append(c); }
      list.append(bx);
    }
    const kb = this.kitsBar(fac); if (kb) list.append(kb);
    const val = (it) => { const c = g.bestCoin(it.hash, it.vram); const r = c ? g.revenueNow(it.hash, c, it.vram) : 0; return { c, r, net: r - (it.watt / 1000) * 24 * el }; };
    let parts = g.partList(T); if (T === 'gpu') parts = [...parts].sort((a, b) => val(b).net / g.itemPrice(b) - val(a).net / g.itemPrice(a)); if (T === 'psu') parts = [...parts].sort((a, b) => a.cap - b.cap);
    const bestId = T === 'gpu' && parts.length > 1 && val(parts[0]).net > 0 ? parts[0]?.id : null; // „Bester Wert“ nur, wenn es mehr als eine Karte gibt – und nur mit Gewinn
    for (const it of parts) {
      const price = g.itemPrice(it), n = g.bagN(it.id), isNew = g.s.day - it.releaseDay < 120;
      let spec = '';
      let psuNeed = 0; // passt die Karte in keinen PC mit freiem Platz, weil das Netzteil zu schwach ist? Dann gleich beim Kauf sagen
      if (T === 'gpu') { const v = val(it); const rigs = g.facObjects(fac).filter((o2) => o2.parts?.mobo && o2.parts.psu && PLACEABLE[o2.type]?.kind === 'rig' && o2.parts.gpus.length < g.rigGpuCap(o2)); if (rigs.length && rigs.every((o2) => g.psuWhy(o2, it.id))) psuNeed = Math.min(...rigs.map((o2) => g.wattAfter(o2, it.id)));
        spec = `${it.watt} W${multi ? ` · ${fmtNum(it.vram, it.vram < 1 ? 1 : 0)} GB` : ''}${v.c ? ` · ${fmtHash(it.hash[g.coinAlgo(v.c)] || 0, g.coinAlgo(v.c))}` : ''}<br/>schürft allein ≈ <b class="${v.net >= 0 ? 'pos' : 'neg'}">${v.net >= 0 ? '+' : ''}${fmtUSD(v.net)}/Tag</b>${v.c && multi ? ` mit ${COIN[v.c].name}` : ''}${psuNeed ? `<br/><b class="neg">Netzteil zu schwach (ab ${psuNeed} W)</b>${more ? '' : '<br/><span class="pv-psu">Ein stärkeres gibt’s beim Einbau dazu</span>'}` : ''}`; } // vor „Mehr PCs“ gibt es Netzteile nicht einzeln im Shop, aber im PC-Fenster beim Einbau („Kaufen + Netzteil“) // VRAM und Coin erst, wenn es mehr als Bitcoin gibt
      if (T === 'cpu') spec = `${it.watt} W${it.hash.sha256 ? ` · schürft mit (${fmtHash(it.hash.sha256, 'sha256')})` : ''}`;
      if (T === 'mobo') spec = `${it.slots} Grafikkarten-Plätze · ${it.watt} W`;
      if (T === 'psu') spec = [it.name.includes(`${it.cap} W`) ? '' : `${it.cap} W`, it.cap >= 1600 ? 'Große Rahmen brauchen zwei' : ''].filter(Boolean).join(' · '); // die Watt stehen schon im Namen („Netzteil 400 W“)
      const card = h(`<div class="item part" data-price="${price}"><div class="t"><span>${esc(it.name)}${isNew ? '<span class="new">NEU</span>' : ''}</span><span class="p">${this.money(price)}</span></div><div class="s">${[it.id === bestId ? '<b class="pv-best">Bester Wert für dein Geld</b>' : '', spec, n ? `<b class="pv-n">Im Lager: ${n}</b>` : ''].filter(Boolean).join('<br/>')}${pm ? `<b class="pv-n pv-pending">${pend[it.id] ? `Unterwegs: ${pend[it.id]}` : ''}</b>` : ''}</div><div class="miss"></div><div class="rc-row"><button class="btn small primary place" data-p="${price}">${pm ? 'Bestellen' : 'Kaufen'} · ${this.money(price)}</button></div></div>`);
      const [b1] = card.querySelectorAll('button');
      const buy = (k) => (e) => { e.stopPropagation(); if (g.parcelMode()) { const got = g.orderPart(it.id, k); if (!got) { this.toast('Nicht genug Geld.', 'bad'); return; } this.ordered(`${got}× ${it.name}`); return; } const got = g.buyPart(it.id, k); if (!got) { this.toast('Nicht genug Geld.', 'bad'); return; } this.audio?.buy?.(); this.toast(`${got}× ${esc(it.name)} im Lager`, 'good', 3000); };
      b1.onclick = buy(1); card.onclick = buy(1);
      list.append(card);
    }
  }
  // Inspektor: Einbau wie beim ersten PC – Steckplätze, Lager, Ghost-Vorschau, Einrast-Animation
  rigBuild(o) {
    const g = this.g, p = o.parts, cap = g.rigGpuCap(o), np = g.psuCount(o), uid = o.uid, open = this.rbOpen?.uid === uid ? this.rbOpen.key : null;
    const pm = g.parcelMode(), pend = g.pendingParts(), pn = Object.values(pend).reduce((a, n) => a + n, 0), bc = g.bagCount(), sec = h(`<div class="sec pcb rb"><h4>Einbau <span class="rb-bag">${bc ? `Lager: ${bc} ${bc === 1 ? 'Teil' : 'Teile'}` : 'Lager leer'}${pn ? ` · ${pn} unterwegs` : ''}</span></h4></div>`);
    const rows = [['mobo', 'Mainboard', p.mobo, null], ['cpu', 'Prozessor', p.cpu, null]];
    for (let i = 0; i < Math.max(cap, p.gpus.length); i++) rows.push(['gpu', p.gpus[i] ? `Grafikkarte ${i + 1}` : 'Grafikkarte', p.gpus[i] || null, i]); // freier Platz: „Platz 2 von 3 frei“ steht darunter
    if (!p.mobo) rows.push(['gpu', 'Grafikkarten', null, -1]);
    rows.push(['psu', np > 1 ? 'Netzteile (2 Stück)' : 'Netzteil', p.psu, null]);
    const revOf = () => { const sm = g.summary[g.facOf(uid)], a = sm?.per.get(uid); return a ? a.units.reduce((x, u) => x + u.rev, 0) * sm.throttle : 0; };
    const install = (id, idx) => {
      const before = revOf(), why = g.installWhy(o, id, idx); if (why) { this.toast(esc(why), 'bad'); return; }
      const t = PART[id].type; this.rbOpen = null; this.w.ghostPart?.(null);
      if (!g.installPart(uid, id, idx)) return;
      this.inspect(uid); this.w.animateInstall?.(uid, t); this.audio?.install?.();
      const after = revOf(), over = g.rigWatt(o) > (o.parts.psu ? PART[o.parts.psu].cap * np : Infinity);
      this.toast(over ? `${esc(PART[id].name)} eingebaut – <b>Netzteil zu schwach</b>` : `${esc(PART[id].name)} eingebaut${after > before + 0.005 ? ` · ${fmtUSD(before)} → <b>${fmtUSD(after)}</b> pro Tag` : ''}`, over ? 'bad' : 'good', 4000);
    };
    // Neu kaufen und einbauen – reicht das Netzteil nicht, kommt das passende gleich mit (Preis im Knopf)
    const buyIn = (id, idx) => {
      if (g.parcelMode()) { const r = g.orderPlan(uid, id, idx); if (!r) { this.toast(esc(g.buyPlan(o, id, idx)?.why || 'Nicht genug Geld.'), 'bad'); this.inspect(uid); return; } this.rbOpen = null; this.w.ghostPart?.(null); this.ordered(`${PART[id].name}${r.psu ? ` + ${PART[r.psu].name}` : ''}`, ' Paket holen, am PC auspacken, dann hier einbauen.'); this.inspect(uid); return; }
      const before = revOf(), t = PART[id].type, r = g.buyInstall(uid, id, idx);
      if (!r) { this.toast(esc(g.buyPlan(o, id, idx)?.why || 'Nicht genug Geld.'), 'bad'); this.inspect(uid); return; }
      this.rbOpen = null; this.w.ghostPart?.(null); this.inspect(uid); this.w.animateInstall?.(uid, t); this.audio?.install?.();
      const after = revOf();
      this.toast(`${esc(PART[id].name)} eingebaut${r.psu ? ` – mit ${esc(PART[r.psu].name)}, das alte Netzteil liegt im Lager` : ''}${after > before + 0.005 ? ` · ${fmtUSD(before)} → <b>${fmtUSD(after)}</b> pro Tag` : ''}`, 'good', 4500);
    };
    const shopFor = (t) => {
      const el = g.elecPrice(g.facOf(uid)), val = (it) => { const c = g.bestCoin(it.hash, it.vram); return (c ? g.revenueNow(it.hash, c, it.vram) : 0) - (it.watt / 1000) * 24 * el; };
      let l = g.partList(t);
      if (t === 'gpu') l = [...l].sort((a, b) => val(b) / g.itemPrice(b) - val(a) / g.itemPrice(a));
      else if (t === 'psu') { const need = g.rigWatt(o) - (p.psu ? 0 : 0); l = [...l].filter((x) => x.cap * np >= need).sort((a, b) => a.cap - b.cap); }
      else if (t === 'mobo') l = [...l].sort((a, b) => Math.min(b.slots, PLACEABLE[o.type].maxGpu) - Math.min(a.slots, PLACEABLE[o.type].maxGpu) || g.itemPrice(a) - g.itemPrice(b));
      else l = [...l].sort((a, b) => g.itemPrice(a) - g.itemPrice(b));
      return l.slice(0, 3);
    };
    const swapOk = g.has('rigs'); // Mainboard, Prozessor und Netzteil tauschen erst mit „Mehr PCs“ (dann gibt es die Teile auch einzeln)
    for (const [t, lab, id, idx] of rows) {
      const key = `${t}:${idx}`, locked = (t === 'cpu' || t === 'gpu') && !p.mobo, it = id ? PART[id] : null, isOpen = open === key, noSwap = !!it && t !== 'gpu' && !swapOk;
      const bagN = g.bagList(t).filter((b) => b.n >= (t === 'psu' ? np : 1)).length, pendT = Object.entries(pend).filter(([pid]) => PART[pid]?.type === t).reduce((a, [, n]) => a + n, 0);
      const fr = t === 'gpu' && idx >= 0 && !it ? `Steckplatz ${idx + 1} · frei` : 'frei', bagT = g.bagList(t).filter((b2) => b2.n >= (t === 'psu' ? np : 1)).reduce((a, b2) => a + b2.n, 0);
      const one = !it && !locked && !isOpen ? g.bagList(t).filter((b2) => b2.n >= (t === 'psu' ? np : 1) && !g.psuWhy(o, b2.id)) : []; // genau ein passendes Teil im Lager: ein Klick baut es ein
      const row = h(`<div class="pcb-step ${it ? 'done' : locked ? 'locked' : 'free'} ${isOpen ? 'open' : ''}"><span class="ic">${partSvg(t)}${it ? '<i class="tick"></i>' : ''}</span><div class="tx"><b>${lab}</b><span>${it ? esc(it.name) : locked ? 'Erst ein Mainboard einbauen' : bagN && !(t === 'gpu' && idx > p.gpus.length) ? `${fr} · ${bagT} im Lager` : pendT && !(t === 'gpu' && idx > p.gpus.length) ? `${fr} · ${pendT} unterwegs` : fr}</span></div>${locked || noSwap ? '' : `<button class="btn small ${!it ? 'primary' : ''}" ${one.length === 1 ? `title="${esc(one[0].part.name)} aus dem Lager"` : ''}>${isOpen ? 'Zu' : it ? 'Ändern…' : bagN || one.length ? 'Einbauen' : 'Kaufen…'}</button>`}</div>`);
      const b = row.querySelector('button');
      if (b) b.onclick = () => { if (one.length === 1) { install(one[0].id, null); return; } this.rbOpen = isOpen ? null : { uid, key }; this.w.ghostPart?.(null); this.inspect(uid); };
      sec.append(row);
      if (!isOpen) continue;
      const pick = h('<div class="rb-pick"></div>');
      if (it && t === 'gpu' && g.canSellPart?.(o, 'gpu', idx)) { const sb = h(`<button class="btn small rb-out">Verkaufen · +${this.money(g.partResale(id))}</button>`); this.armSell(sb, () => this.sellGpu(o, idx), `${uid}:${idx}`); pick.append(sb); } // Notausgang: Karte direkt verkaufen (Gebrauchtpreis)
      if (it) { const rm = h(`<button class="btn small rb-out">Ausbauen · ins Lager</button>`); rm.onclick = () => { g.removePart(uid, t, idx); this.rbOpen = null; this.audio?.install?.(); this.toast(`${esc(it.name)} liegt im Lager${t === 'mobo' && (p.cpu || p.gpus.length) ? ' (mit CPU und Karten)' : ''}`, 'info', 3000); this.inspect(uid); }; pick.append(rm); }
      const own = g.bagList(t).filter((b2) => b2.n >= (t === 'psu' ? np : 1) && b2.id !== id);
      if (own.length) pick.append(h('<div class="rb-h">Aus dem Lager</div>'));
      for (const b2 of own) {
        const bw = g.psuWhy(o, b2.id, t === 'gpu' && id ? idx : null);
        const c = h(`<div class="rb-opt"><span><b>${esc(b2.part.name)}</b> <em>${b2.n}×${bw ? ' · Netzteil zu schwach' : ''}</em></span><button class="btn small primary" ${bw ? `disabled title="${esc(bw)}"` : ''}>Einbauen</button></div>`);
        c.onmouseenter = () => this.w.ghostPart?.(uid, t, b2.id); c.onmouseleave = () => this.w.ghostPart?.(null);
        c.querySelector('button').onclick = () => install(b2.id, t === 'gpu' && id ? idx : null);
        pick.append(c);
        if (bw && t !== 'psu' && p.psu) { // Netzteil zu schwach: Grund lesbar machen und das kleinste passende gleich anbieten
          const need = g.wattAfter(o, b2.id, t === 'gpu' && id ? idx : null), cap = PART[p.psu].cap * np;
          const fit = g.partList('psu').filter((x) => g.available(x) && x.cap * np >= need).sort((a, b) => a.cap - b.cap || g.itemPrice(a) - g.itemPrice(b))[0];
          const fx = h(`<div class="rb-fix"><span>Braucht ${need} W – dein Netzteil schafft nur ${cap} W.</span>${fit ? `<button class="btn small primary">${pm ? 'Netzteil bestellen' : 'Netzteil kaufen'} · ${esc(fit.name)} · ${this.money(g.itemPrice(fit) * np)}</button>` : '<span>Dafür gibt es noch kein passendes Netzteil.</span>'}</div>`);
          if (fit) fx.querySelector('button').onclick = () => buyIn(fit.id, null);
          pick.append(fx);
        }
      }
      const shop = shopFor(t).filter((x) => x.id !== id);
      if (shop.length) pick.append(h(`<div class="rb-h">${pm ? 'Im Shop bestellen · Lieferung morgen' : 'Neu kaufen'}</div>`));
      for (const x of shop) {
        const si = t === 'gpu' && id ? idx : null, pl = g.buyPlan(o, x.id, si) || { why: 'Geht nicht' }, price = pl.total ?? g.itemPrice(x) * (t === 'psu' ? np : 1);
        const tip = pl.why || (pm ? (pl.psu ? `Bestellen – mit ${PART[pl.psu].name} (+${fmtUSD(pl.extra)}), weil das Netzteil sonst nicht reicht. Morgen früh im Paket.` : 'Bestellen – morgen früh im Paket, dann aus dem Lager einbauen') : pl.psu ? `Kaufen und gleich einbauen – mit ${PART[pl.psu].name} (+${fmtUSD(pl.extra)}), weil das Netzteil sonst nicht reicht. Das alte kommt ins Lager.` : 'Kaufen und gleich einbauen');
        const c = h(`<div class="rb-opt"><span><b>${esc(x.name)}</b> <em>${((sp) => (x.name.includes(sp) ? '' : sp))(t === 'psu' ? `${x.cap} W` : t === 'mobo' ? `${x.slots} Plätze` : `${x.watt} W`)}</em></span><button class="btn small" ${pl.why || price > g.s.cash ? 'disabled' : ''} title="${esc(tip)}">${pm ? (pl.psu ? 'Bestellen + Netzteil' : 'Bestellen') : pl.psu ? 'Kaufen + Netzteil' : 'Kaufen'} · ${this.money(price)}</button></div>`);
        c.onmouseenter = () => this.w.ghostPart?.(uid, t, x.id); c.onmouseleave = () => this.w.ghostPart?.(null);
        c.querySelector('button').onclick = () => buyIn(x.id, si);
        pick.append(c);
      }
      const more = h('<button class="btn small rb-more">Alle Teile ansehen …</button>'); more.onclick = () => this.partPicker(o, t, t === 'gpu' ? Math.max(0, idx ?? 0) : 0); if (!locked) pick.append(more);
      sec.append(pick);
    }
    if (p.psu && (swapOk || g.rigWatt(o) >= PART[p.psu].cap * np * 0.7)) { const watt = g.rigWatt(o), capW = PART[p.psu].cap * np; sec.append(h(`<div class="pcb-load"><span>Netzteil-Last</span><div class="bar"><div style="width:${Math.min(100, (watt / capW) * 100)}%;background:${watt > capW ? '#ff8f84' : 'var(--acc)'}"></div></div><span>${watt} / ${capW} W</span></div>`)); }
    // Abkürzungen: Bausatz aus dem Lager komplett einbauen, Basis-Teile kaufen, freie Plätze füllen
    const qr = h('<div class="row rb-quick"></div>'); // Serien-Einbau steht oben (kitSec)
    const gpWait = g.bagList('gpu').length > 0 || Object.keys(pend).some((pid) => PART[pid]?.type === 'gpu'); // Karten im Lager oder unterwegs: kein Vorschlag, der mehr Karten bestellt als Plätze frei sind
    if (pm) { // Paket-Modus: dieselben Abkürzungen als Bestellung (Teile kommen morgen ins Lager)
      if (!p.mobo || !p.cpu || !p.psu) { const pl = g.basePlan(o); if (pl?.items.length) { const b = h(`<button class="btn small" ${pl.total > g.s.cash ? 'disabled' : ''}>Basis-Teile bestellen · ${this.money(pl.total)}</button>`); b.onclick = () => { if (!g.orderBase(uid)) this.toast('Nicht genug Geld.', 'bad'); else this.ordered('Basis-Teile', ' Paket holen, am PC auspacken, dann hier einbauen.'); this.inspect(uid); }; qr.append(b); } }
      else if (p.gpus.length < cap && !gpWait) { const bg = this.bestGpu(), pl = bg && g.fillPlan(o, bg.id); if (pl) { const b = h(`<button class="btn small" title="${pl.k}× ${esc(bg.name)}${pl.psu ? ` + ${esc(PART[pl.psu].name)}` : ''}">${pl.k}× ${esc(bg.name)} bestellen · ${this.money(pl.total)}</button>`); b.onclick = () => { if (!g.orderFill(uid, bg.id)) this.toast('Nicht genug Geld.', 'bad'); else this.ordered(`${pl.k}× ${bg.name}${pl.psu ? ` + ${PART[pl.psu].name}` : ''}`, ' Paket holen, am PC auspacken, dann hier einbauen.'); this.inspect(uid); }; qr.append(b); } }
    }
    else if (!p.mobo || !p.cpu || !p.psu) { const b = h('<button class="btn small">Basis-Teile kaufen & einbauen</button>'); b.onclick = () => { const r = g.quickBase(uid); if (!r) this.toast('Nicht genug Geld.', 'bad'); this.inspect(uid); }; qr.append(b); }
    else if (p.gpus.length < cap && !gpWait) { const bg = this.bestGpu(); if (bg) { const k = cap - p.gpus.length, pr = g.itemPrice(bg) * k; const b = h(`<button class="btn small">${k}× ${esc(bg.name)} kaufen · ${this.money(pr)}</button>`); b.onclick = () => { const n = g.fillGpus(uid, bg.id); if (!n) this.toast('Nicht genug Geld.', 'bad'); else { this.w.animateInstall?.(uid, 'gpu'); this.audio?.install?.(); } this.inspect(uid); }; qr.append(b); } }
    if (qr.childElementCount) sec.append(qr);
    const blk = g.blocker?.(), gi = p.gpus.length - 1; // Rechnung offen, kein Geld, Papa hilft nicht mehr: der Verkauf der Karte steht gleich sichtbar da
    if ((blk?.kind === 'bill' || blk?.kind === 'cut') && gi >= 0 && !g.papaHelpOk?.() && !g.billCoinOk?.() && g.canSellPart?.(o, 'gpu', gi) && this.saleCovers(g.partResale(p.gpus[gi]))) { const sb = h(`<button class="btn small danger rb-sos">Grafikkarte verkaufen · +${this.money(g.partResale(p.gpus[gi]))}</button>`); this.armSell(sb, () => this.sellGpu(o, gi), `${uid}:${gi}`); const sr = h('<div class="row rb-quick"></div>'); sr.append(sb); sec.append(sr); }
    return sec;
  }
  // Zwei Klicks zum Verkaufen: der erste fragt nach („Wirklich?“), nach 3 s ist die Frage wieder weg – übersteht das Neuzeichnen des Inspektors (key)
  armSell(btn, fn, key) {
    const lab = btn.innerHTML, wasDanger = btn.classList.contains('danger');
    const off = () => { if (this.sellArm?.key === key) this.sellArm = null; if (btn.isConnected) { delete btn.dataset.arm; btn.innerHTML = lab; btn.classList.toggle('danger', wasDanger); } };
    const arm = (ms) => { btn.dataset.arm = '1'; btn.classList.add('danger'); btn.innerHTML = `Wirklich? ${lab}`; clearTimeout(btn._t); btn._t = setTimeout(off, ms); };
    const left = this.sellArm?.key === key ? 3000 - (performance.now() - this.sellArm.t) : 0; if (left > 0) arm(left);
    btn.onclick = (e) => { e.stopPropagation(); if (btn.dataset.arm) { this.sellArm = null; fn(); return; } this.sellArm = { key, t: performance.now() }; arm(3000); };
  }
  sellGpu(o, idx) {
    const g = this.g, id = o.parts?.gpus?.[idx], v = id ? g.sellPartOf?.(o.uid, 'gpu', idx) : 0; this.rbOpen = null; this.w.ghostPart?.(null);
    if (v > 0) { this.audio?.cash?.(); this.flashCash(v); this.toast(`${esc(PART[id].name)} verkauft · +${this.money(v)}`, 'good', 3000); this.w.syncObjects?.(); }
    if (this.inspUid) this.inspect(this.inspUid); this.goals();
  }
  // Wertvollste Grafikkarte, die man direkt aus einem PC verkaufen kann (Mahnung ohne Papa) – nur, wenn der Verkauf mit Konto und Coins die Rechnung deckt
  gpuSale() {
    const g = this.g; let best = null; if (!g.canSellPart) return null;
    for (const fid of g.s.unlocked || []) for (const o of g.s.fac[fid]?.objects || []) for (let i = 0; i < (o.parts?.gpus?.length || 0); i++) if (g.canSellPart(o, 'gpu', i)) { const v = g.partResale(o.parts.gpus[i]); if (!best || v > best.v) best = { o, i, v }; }
    return best && this.saleCovers(best.v) ? best : null;
  }
  saleCovers(v) { const g = this.g; return Math.max(0, g.s.cash) + g.coinFunds() + v >= g.owed() - 1e-6; }
  // Standort erstmals voll: kleiner Story-Moment und der Weg zum nächsten Standort
  facFull(id, c) {
    const g = this.g, f = FACILITY[id], t = FULL_TALK[id];
    this.milestone(`${f.short} ist voll`, c.live >= c.max ? `Alle ${c.max} Plätze belegt` : `Strom am Limit: ${fmtWatt(c.watt)}`, 'Standort voll');
    this.audio?.message?.();
    setTimeout(() => {
      if (t) this.toast(`<b>${esc(t.from)}:</b> ${esc(t.text)}`, 'msg', 9000);
      const step = this.nextSiteStep(id); if (step) setTimeout(() => this.toast(step, 'good', 10000), 1200);
      this.goals(); this.dock(); this.sites();
    }, 1800);
  }
  nextSiteStep(id) {
    const g = this.g, s = g.s, f = FACILITY[id], nx = FACILITIES.find((x) => x.tier === f.tier + 1); if (!nx) return '';
    if (s.unlocked.includes(nx.id)) return `Platz gibt es <b>${esc(FAC_IN[nx.id] || 'im ' + nx.short)}</b> – Karte ${kbd('map')} oder durch die Tür.`; // „in der Werkstatt“ statt „im Werkstatt“
    if (g.canUnlock(nx.id)) return `<b>${esc(nx.short)} freischalten:</b> geh durch die Tür${nx.cost ? ` (${fmtUSD(nx.cost)})` : ''}.`;
    const ci = CHAPTERS.findIndex((x) => x.unlock === nx.id), ch = CHAPTERS[ci]; if (!ch || s.chapter > ci) return '';
    const open = ch.goals.filter((x) => !s.goals[x.id] && !x.orDate);
    if (open.length) { const ww = this.goalWait(open[0]); return `Für ${esc(FAC_ACC[nx.id] || nx.short)} fehlt noch: <b>${esc(open[0].text)}</b>${ww ? ` · ${esc(ww)}` : ''}`; } // z. B. „Noch keine ASICs im Handel“
    const rd = g.chReadyDay ? g.chReadyDay(ch) : (g.chSkip(ch) ? s.day : toDay(g.chMinDate?.(ch) || ch.minDate)); if (rd > s.day) return `${esc(nx.short)}: ab ${this.monthYear(new Date(rd * 864e5).toISOString().slice(0, 10))}.${toDay(g.chMinDate?.(ch) || ch.minDate) > s.day && ch.waitText ? ' ' + esc(ch.waitText) : ''}`; // Schwer: Umzug 30 Tage später, dazu höchstens ein Kapitelwechsel pro 30 Tage
    return '';
  }
}
