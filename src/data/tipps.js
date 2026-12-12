// Tipps beim ersten Mal (src/ui/tipps.js): kleine Karte unten links, genau dann, wenn sie hilft – jeder Tipp nur einmal.
// Vorbilder (nur Prinzipien): Factorio „Tipps & Tricks“ (Tipp kommt mit der Situation, alle gesehenen Tipps später nachlesbar, abschaltbar),
// Two Point Hospital (kurzer Satz vom Berater im richtigen Moment, blockiert nichts), Cities: Skylines (Zahlen erklären sich beim Drüberfahren).
// Regeln: kurz wie ein Kumpel, kein KI-Ton, echte Tasten über c.k(aktion), nichts doppelt, was das Anlernen schon zeigt (Lektionen in world.js FEATURES).
//
// Felder je Tipp:
//   id, thema (TIPP_THEMEN), titel
//   text(c)  → HTML (bei neuen Tipps höchstens zwei kurze Sätze)
//   wann(c)  → true, wenn die Lage passt (wird jede Sekunde geprüft, nur solange der Tipp noch nicht gesehen ist)
//   halten   → so viele Sekunden muss wann(c) am Stück stimmen (gegen Aufblitzen; Standard 3)
//   kennt(c) → der Spieler kann es offensichtlich schon: dann kommt keine Karte, der Tipp steht aber in der Hilfe
//              (auch für alte Spielstände ohne Tipp-Stand: dort wird alles Bekannte still als gesehen übernommen)
//   hilfe(c) → Text für die Hilfe in der Pause (ohne die Lage von eben); fehlt er, steht dort text(c)
// Kontext c (ui/tipps.js ctx): g, s, has(f), mining, speed, speedMax, stufen, k(aktion), lesson, waitParcel, waitDate, night, bedHere, bett,
//   did { fast, sleeps, resetBreaker, braked, crouch, carry }, load, broken, robi, jobs, fee, drop, held, billSoon, lossShown, walletShown, closedLong,
//   pointsFree, facIn(id, groß), bude, usd(v), num(v, d), esc(t), hilfe (true in der Hilfe)
// Betrieb am aktuellen Standort: kreise, kreisvoll (Kreisnummer oder null), geraete, offen(kind),
//   einlassMax, gedrosselt, staubMax, stufenZustand, umgesteckt, gewartet, unten, tragbar, taste(aktion), datum(tag)
import { T } from '../i18n/index.js';

export const TIPP_THEMEN = [
  ['zeit', 'Zeit & Schlafen'],
  ['geld', 'Geld & Zahlen'],
  ['strom', 'Strom & Hitze'],
  ['geraete', 'Geräte & Fähigkeiten'],
  ['orte', 'Standorte & Aufträge'],
  ['betrieb', T`Farm-Betrieb`],
];

const unbekannt = () => false;
const schalterHandgriff = (c) => T`Schalte ein Gerät am Kreis aus und halte am Kasten ${c.k('use')}.`;

export const TIPPS = [
  // ---------- Zeit ----------
  {
    id: 'vorspulen', thema: 'zeit', titel: 'Vorspulen',
    // Wartet man (Paket kommt morgen, Ziel erst ab einem Datum) und schleicht mit 1× oder 60×: die Tempo-Stufen erklären.
    // Das Anlernen zeigt nur „Leertaste“ (Lektion speed2/speed3) – hier kommen die Stufen, Zifferntasten und Anhalten dazu.
    wann: (c) => c.mining && c.speedMax >= 3 && c.speed > 0 && c.speed < 3 && (c.waitParcel || c.waitDate) && !['speed2', 'speed3'].includes(c.lesson),
    halten: 12,
    kennt: (c) => !!c.did.fast,
    text: (c) => `${c.waitParcel ? 'Das Paket kommt erst morgen früh.' : 'Bis dahin dauert’s noch.'} ${c.k('speed')} macht die Zeit schneller: ${c.stufen}. ${c.k('sp1')} bis ${c.k('sp' + c.speedMax)} wählen direkt, ${c.k('halt')} hält an.`,
    hilfe: (c) => `${c.k('speed')} macht die Zeit schneller: ${c.stufen}. ${c.k('sp1')} bis ${c.k('sp' + c.speedMax)} wählen direkt, ${c.k('halt')} hält an. Praktisch, wenn du auf ein Paket oder ein Datum wartest.`,
  },
  {
    id: 'nacht', thema: 'zeit', titel: 'Schlafen',
    wann: (c) => c.mining && c.night && c.speed > 0 && c.speed < 4 && c.bedHere && c.lesson !== 'sleep',
    halten: 4, // bei 1 h/s ist die Nacht nach 9 Sekunden vorbei
    kennt: (c) => (c.did.sleeps || 0) >= 2,
    text: (c) => `Nachts passiert nicht viel. ${c.bett} anschauen, ${c.k('use')} – und schon ist es 7 Uhr. Die Rechner schürfen im Schlaf weiter.`,
    hilfe: (c) => `Ab 20 Uhr kannst du schlafen: Bett anschauen, ${c.k('use')} – und schon ist es 7 Uhr. Die Rechner schürfen im Schlaf weiter.`,
  },
  {
    id: 'fenster', thema: 'zeit', titel: 'Die Uhr steht',
    wann: (c) => c.mining && c.s.flags.usedVorspulen && c.has('speed2') && c.closedLong,
    halten: 1,
    text: (c) => T`Beim Stöbern im Shop, an der Börse oder am Handy steht die Uhr still. Mit ${c.k('speed')} kannst du auch hier vorspulen.`,
  },
  // ---------- Geld ----------
  {
    id: 'zahlen', thema: 'geld', titel: 'Die Zahlen oben',
    wann: (c) => c.mining && c.has('market') && c.walletShown && c.lesson !== 'market',
    halten: 20,
    kennt: (c) => (c.s.stats?.sold || 0) > 0,
    text: (c) => c.lossShown || c.hilfe
      ? T`Unterm Kontostand stehen die Tageskosten. Deine Coins (₿) verkaufst du an der Börse (${c.k('market')}).`
      : T`Oben links stehen Dollar und deine Coins (₿). Coins verkaufst du an der Börse (${c.k('market')}).`,
  },
  {
    id: 'abrechnung', thema: 'geld', titel: 'Monatsabrechnung',
    wann: (c) => c.mining && c.billSoon,
    halten: 3,
    kennt: (c) => (c.s.bills?.hist?.length || 0) > 0,
    text: (c) => `Am 1. des Monats gehen Miete und Strom vom Konto ab. Reicht das Geld nicht, ${c.has('market') ? `verkauf vorher Coins an der Börse (${c.k('market')})` : 'gibt’s eine Mahnung'}.`,
  },
  {
    id: 'gebuehr', thema: 'geld', titel: 'Börsengebühr',
    wann: (c) => c.has('market') && (c.s.stats?.sold || 0) > 0 && c.fee > 0,
    halten: 3,
    kennt: (c) => (c.s.chapter || 0) >= 2,
    text: (c) => `Bei jedem Verkauf behält die Börse ${c.num(c.fee * 100, 1)} %. Darum kommt etwas weniger an, als deine Coins gerade wert sind.`,
  },
  {
    id: 'kurs', thema: 'geld', titel: 'Kurs im Keller',
    wann: (c) => c.has('market') && c.drop >= 0.25 && c.held >= 5,
    halten: 3,
    text: (c) => `Bitcoin hat diese Woche ${c.num(c.drop * 100, 0)} % verloren. Verkaufen musst du nicht – Coins darf man halten. Nur Miete und Strom wollen Dollar.`,
    hilfe: () => 'Fällt der Kurs, musst du nicht verkaufen – Coins darf man halten. Nur Miete und Strom wollen Dollar.',
  },
  // ---------- Strom und Hitze ----------
  {
    id: 'hitze', thema: 'strom', titel: T`Zu heiß`,
    wann: (c) => c.mining && c.gedrosselt && !c.offen('hot') && c.lesson !== 'heat',
    halten: 4,
    text: () => T`Ab 38 °C schürft das Gerät langsamer. Dreh es oder rück es vom Nachbarn weg.`,
    hilfe: (c) => TIPP.hitze.text(c),
  },
  {
    id: 'anschluss', thema: 'strom', titel: T`Strom wird knapp`,
    // Opa Heinz warnt einmal im Anlernen (Lektion company) – hier kommen die echten Zahlen dazu
    wann: (c) => c.mining && !!c.load && c.load.share >= 0.85 && c.lesson !== 'company',
    halten: 4,
    text: (c) => T`${c.facIn(c.load.id, true)} sind ${c.num(c.load.kw, 2)} von ${c.num(c.load.cap, 2)} kW belegt. Drossle ein Gerät oder schalte es aus.`,
    hilfe: (c) => c.has('company')
      ? T`Hauptsicherung raus? Schalte ein Gerät aus oder bau den Anschluss unter „${c.bude}“ (${c.k('company')}) aus.`
      : T`Hauptsicherung raus? Schalte ein Gerät aus, damit der Strom zurückkommt.`,
  },
  {
    id: 'kreise', thema: 'strom', titel: T`Stromkreise`,
    wann: (c) => c.kreise?.length > 1 && c.geraete >= 3,
    halten: 4,
    kennt: (c) => !!c.umgesteckt,
    text: () => T`Beim Aufstellen siehst du die Zonen der Stromkreise. Verteil die Geräte auf mehrere Zonen.`,
    hilfe: (c) => TIPP.kreise.text(c),
  },
  {
    id: 'schalter', thema: 'strom', titel: T`Schalter`,
    wann: (c) => !!c.kreise?.some((k) => k.tripped),
    halten: 2,
    kennt: (c) => !!c.did?.resetBreaker,
    text: (c) => T`Schalter ${c.kreise.find((k) => k.tripped).name} raus. ${schalterHandgriff(c)}`,
    hilfe: (c) => T`Schalter raus? ${schalterHandgriff(c)}`,
  },
  {
    id: 'kreisvoll', thema: 'strom', titel: T`Stromkreis am Limit`,
    wann: (c) => c.kreisvoll != null && !!c.kreise?.some((k) => k.i === c.kreisvoll && k.r > 1 && !k.tripped),
    halten: 1,
    kennt: (c) => !!c.umgesteckt,
    text: () => T`Ein Stromkreis zieht zu viel. Steck im Gerätefenster auf den Nachbarkreis um oder drossle ein Gerät.`,
    hilfe: (c) => TIPP.kreisvoll.text(c),
  },
  {
    id: 'einlass', thema: 'strom', titel: T`Warme Luft am Einlass`,
    wann: (c) => c.einlassMax > 32 && !c.offen?.('hot') && c.lesson !== 'heat',
    halten: 4,
    kennt: unbekannt,
    text: (c) => c.has?.('heat')
      ? T`Das Wärmebild (${c.k('heat')}) zeigt, wo sich die Luft staut. Dreh das Gerät oder rück es vom Nachbarn weg.`
      : T`Ein Gerät saugt zu warme Luft an. Dreh es oder rück es vom Nachbarn weg.`,
    hilfe: (c) => TIPP.einlass.text(c),
  },
  {
    id: 'hitzepause', thema: 'strom', titel: T`Hitzepause`,
    wann: (c) => c.heatPauseSoon > 0 || !!c.offen?.('heatPause'),
    halten: 4,
    kennt: unbekannt,
    text: () => T`Kühl oder lüfte den Raum. Du kannst die Geräte auch verteilen.`,
    hilfe: (c) => TIPP.hitzepause.text(c),
  },
  {
    id: 'abschaltung', thema: 'strom', titel: T`Wegen Hitze aus`,
    wann: (c) => !!c.offen?.('hot'),
    halten: 1,
    kennt: unbekannt,
    text: () => T`Dreh das heiße Gerät oder rück es vom Nachbarn weg. Ist es lange genug kühl, startet es von selbst.`,
    hilfe: (c) => TIPP.abschaltung.text(c),
  },
  // ---------- Geräte ----------
  {
    id: 'kaputt', thema: 'geraete', titel: 'Etwas ist kaputt',
    wann: (c) => c.mining && c.broken,
    halten: 3,
    text: (c) => T`Ein Gerät ist defekt. Schau es an und öffne mit ${c.k('use')} den Inspektor. Dort kannst du es selbst reparieren oder reparieren lassen.`,
  },
  {
    id: 'staub', thema: 'geraete', titel: T`Staub`,
    wann: (c) => c.staubMax > 0.4,
    halten: 3,
    kennt: unbekannt,
    text: (c) => c.g.knows('druckluft')
      ? T`Schau hin und halte ${c.k('use')}. So putzt du ein Rack am Stück.`
      : T`Schau hin und halte ${c.k('use')}. So putzt du ein Gerät oder einen Einschub.`,
    hilfe: (c) => TIPP.staub.text(c),
  },
  {
    id: 'luefter', thema: 'geraete', titel: T`Lüfter schleift`,
    wann: (c) => !!c.stufenZustand?.has('fan'),
    halten: 3,
    kennt: unbekannt,
    text: () => T`Ein Lüfter schleift und das Gerät wird wärmer. Im Inspektor findest du „Lüfter tauschen“.`,
    hilfe: (c) => TIPP.luefter.text(c),
  },
  {
    id: 'instabil', thema: 'geraete', titel: T`Gerät läuft instabil`,
    wann: (c) => !!c.stufenZustand?.has('unstable'),
    halten: 3,
    kennt: (c) => !!c.gewartet,
    text: () => T`Das Gerät kann bald ausfallen. Mit „Wartung“ kannst du es im Gerätefenster warten.`,
    hilfe: (c) => TIPP.instabil.text(c),
  },
  {
    id: 'punkte', thema: 'geraete', titel: 'Fähigkeitspunkte',
    wann: (c) => c.has('skills') && c.pointsFree > 0 && c.lesson !== 'skills',
    halten: 45, // erst wenn der Punkt eine Weile ungenutzt liegt (die Punkt-Karte sagt schon, wo man ihn einlöst)
    kennt: (c) => (c.s.sk?.spent || 0) > 0,
    text: (c) => `${c.pointsFree === 1 ? 'Ein Fähigkeitspunkt liegt' : `${c.pointsFree} Fähigkeitspunkte liegen`} noch rum. Erfahrung dafür gibt’s beim Schrauben, Schürfen und Handeln. Jede Fähigkeit im Baum (${c.k('skills')}) ist ein neuer Handgriff.`,
    hilfe: (c) => `Erfahrung gibt’s beim Schrauben, Schürfen und Handeln, daraus werden Fähigkeitspunkte. Jede Fähigkeit im Baum (${c.k('skills')}) ist ein neuer Handgriff – sie wirkt da, wo du selbst Hand anlegst.`,
  },
  {
    id: 'robi', thema: 'geraete', titel: 'Robi',
    wann: (c) => c.robi,
    halten: 5,
    text: () => 'Robi fährt von seiner Ladestation allein los: System auf neue Rigs, mit Greifarm oder Lötkopf auch Reparaturen. Pro Tag schafft er nur ein paar Fahrten – kommt er nicht hinterher, hilft ein zweiter Robi.',
  },
  // ---------- Standorte und Aufträge ----------
  {
    id: 'standorte', thema: 'orte', titel: 'Mehrere Standorte',
    wann: (c) => (c.s.unlocked?.length || 0) >= 2 && c.mining && c.lesson !== 'map',
    halten: 20,
    kennt: (c) => (c.s.unlocked?.length || 0) >= 3,
    text: (c) => c.has('map') ? T`Standorte findest du auf der Karte (${c.k('map')}). Geräte ziehst du im Gerätefenster um.` :
      T`Miete und Strom hängen vom Standort ab. Geräte ziehst du im Gerätefenster um.`,
  },
  {
    id: 'auftraege', thema: 'orte', titel: 'Aufträge',
    wann: (c) => c.jobs.length > 0,
    halten: 2,
    text: (c) => `${c.jobs[0]?.from ? `${c.esc(c.jobs[0].from)} hat` : 'Da ist'} einen Auftrag für dich. Unterm Ziel siehst du, wie weit du bist und wie viele Tage bleiben.${c.has('ranking') ? ` Alles dazu im Logbuch (${c.k('ranking')}).` : ''}`,
    hilfe: (c) => `Manchmal hat jemand einen Auftrag für dich. Unterm Ziel siehst du, wie weit du bist und wie viele Tage bleiben.${c.has('ranking') ? ` Alles dazu im Logbuch (${c.k('ranking')}).` : ''}`,
  },
  // ---------- Betrieb ----------
  {
    id: 'bremse', thema: 'betrieb', titel: T`Zeitraffer gebremst`,
    wann: (c) => !!c.did?.braked && !c.s?.flags?.noBrake,
    halten: 1,
    kennt: (c) => !!c.s?.flags?.noBrake,
    text: () => T`Du musst vor Ort ran, darum bremst die Zeit. Abschalten kannst du das unter „Einstellungen → Spiel“.`,
    hilfe: (c) => TIPP.bremse.text(c),
  },
  {
    id: 'schonfrist', thema: 'betrieb', titel: T`Schonfrist`,
    wann: (c) => c.s?.flags?.opsGrace > c.s?.day,
    halten: 2,
    kennt: unbekannt,
    text: (c) => T`Du hast Schonfrist bis ${c.datum(c.s.flags.opsGrace)}. So lange bleiben die Schalter drin und deine Geräte laufen bei Hitze oder Verschleiß weiter.`,
    hilfe: () => T`Alte Spielstände bekommen zwei Wochen Schonfrist. Schalter bleiben drin und Geräte fallen durch Hitze oder Verschleiß nicht aus.`,
  },
  {
    id: 'ducken', thema: 'betrieb', titel: T`Ducken`,
    wann: (c) => !!c.unten && !!c.taste?.('crouch'),
    halten: 1,
    kennt: (c) => !!c.did?.crouch,
    text: (c) => T`Halte ${c.k('crouch')}, um dich zu ducken. So siehst du besser in die unteren Fächer.`,
    hilfe: (c) => TIPP.ducken.text(c),
  },
  {
    id: 'tragen', thema: 'betrieb', titel: T`Geräte tragen`,
    wann: (c) => !c.lesson && !!c.tragbar && !!c.taste?.('carry'),
    halten: 4,
    kennt: (c) => !!c.did?.carry,
    text: (c) => c.taste?.('carry') ? T`Schau ein Gerät an und heb es mit ${c.k('carry')} auf. Drück die Taste am neuen Platz nochmal.` : '',
    hilfe: (c) => TIPP.tragen.text(c),
  },
];
export const TIPP = Object.fromEntries(TIPPS.map((t) => [t.id, t]));
// Reihenfolge, wenn mehrere gleichzeitig passen: Dringendes zuerst
export const TIPP_PRIO = ['schalter', 'abschaltung', 'instabil', 'kaputt', 'kreisvoll', 'bremse', 'schonfrist', 'hitzepause', 'einlass', 'hitze', 'luefter', 'staub', 'kreise', 'anschluss', 'auftraege', 'vorspulen', 'nacht', 'abrechnung', 'kurs', 'zahlen', 'gebuehr', 'punkte', 'standorte', 'robi', 'fenster', 'ducken', 'tragen'];
