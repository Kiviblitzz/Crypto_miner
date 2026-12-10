// Tipps beim ersten Mal (src/ui/tipps.js): kleine Karte unten links, genau dann, wenn sie hilft – jeder Tipp nur einmal.
// Vorbilder (nur Prinzipien): Factorio „Tipps & Tricks“ (Tipp kommt mit der Situation, alle gesehenen Tipps später nachlesbar, abschaltbar),
// Two Point Hospital (kurzer Satz vom Berater im richtigen Moment, blockiert nichts), Cities: Skylines (Zahlen erklären sich beim Drüberfahren).
// Regeln: kurz wie ein Kumpel, kein KI-Ton, echte Tasten über c.k(aktion), nichts doppelt, was das Anlernen schon zeigt (Lektionen in world.js FEATURES).
//
// Felder je Tipp:
//   id, thema (TIPP_THEMEN), titel
//   text(c)  → HTML (kurz, höchstens drei Sätze)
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
const staubHandgriff = (c) => c.g.knows('druckluft')
  ? T`Ein Rack putzt du am Stück.`
  : T`Von Hand putzt du ein Gerät oder einen Einschub.`;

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
    wann: (c) => c.mining && c.has('speed2') && c.closedLong,
    halten: 1,
    text: () => 'Solange Shop, Börse oder Handy offen sind, steht die Uhr still. In Ruhe stöbern kostet also keine Zeit.',
  },
  // ---------- Geld ----------
  {
    id: 'zahlen', thema: 'geld', titel: 'Die Zahlen oben',
    wann: (c) => c.mining && c.has('market') && c.walletShown && c.lesson !== 'market',
    halten: 20,
    kennt: (c) => (c.s.stats?.sold || 0) > 0,
    text: (c) => `Oben links: dein Konto in Dollar. Die ₿-Zeile sind deine Coins – Dollar werden daraus erst, wenn du sie an der Börse (${c.k('market')}) verkaufst.${c.lossShown || c.hilfe ? ' Rot dazwischen: was dich ein Tag gerade kostet – Miete und Strom minus das Geschürfte.' : ''}`,
    hilfe: (c) => `${TIPP.zahlen.text(c)} Ist ein Fenster offen, erklärt sich jede Zahl oben, wenn du mit der Maus drüberfährst.`,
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
    text: () => T`Ab 38 °C am Gerät regelt es runter und schürft langsamer. Kühlt es ab, steigt die Hashrate wieder.`,
    hilfe: (c) => TIPP.hitze.text(c),
  },
  {
    id: 'anschluss', thema: 'strom', titel: T`Strom wird knapp`,
    // Opa Heinz warnt einmal im Anlernen (Lektion company) – hier kommen die echten Zahlen dazu
    wann: (c) => c.mining && !!c.load && c.load.share >= 0.85 && c.lesson !== 'company',
    halten: 4,
    text: (c) => T`${c.facIn(c.load.id, true)} ziehen die Geräte ${c.num(c.load.kw, 2)} kW bei ${c.num(c.load.cap, 2)} kW Anschlussleistung. ${TIPP.anschluss.hilfe(c)}`,
    hilfe: (c) => c.has('company')
      ? T`Ist der Hauptanschluss überlastet, steht der ganze Standort, bis du Last wegnimmst. Ausbauen kannst du ihn unter „${c.bude}“ (${c.k('company')}).`
      : T`Ist der Hauptanschluss überlastet, steht der ganze Standort, bis du Last wegnimmst.`,
  },
  {
    id: 'kreise', thema: 'strom', titel: T`Stromkreise`,
    wann: (c) => c.kreise?.length > 1 && c.geraete >= 3,
    halten: 4,
    kennt: (c) => !!c.umgesteckt,
    text: () => T`Jede Zone im Raum hat ihren eigenen Stromkreis. Verteil die Geräte auf mehrere Zonen, damit sich die Last nicht in einer Ecke stapelt.`,
    hilfe: (c) => TIPP.kreise.text(c),
  },
  {
    id: 'schalter', thema: 'strom', titel: T`Schalter`,
    wann: (c) => !!c.kreise?.some((k) => k.tripped),
    halten: 2,
    kennt: (c) => !!c.did?.resetBreaker,
    text: (c) => T`Ein Stromkreis ist raus. Nimm erst Last vom Kreis, sonst fliegt der Schalter gleich wieder. Geh zum Kasten und halte ${c.k('use')}, um ihn zurückzulegen.`,
    hilfe: (c) => T`Ist ein Stromkreis raus, nimm erst Last vom Kreis. Am Kasten legst du den Schalter mit ${c.k('use')} (halten) zurück. Ein Klick auf die Alarmzeile öffnet den Kasten auch.`,
  },
  {
    id: 'kreisvoll', thema: 'strom', titel: T`Stromkreis am Limit`,
    wann: (c) => c.kreisvoll != null,
    halten: 4,
    kennt: (c) => !!c.umgesteckt,
    text: () => T`Ein Kreis zieht schon eine Weile zu viel Strom. Bei stärkerer Überlast kann der Schalter fallen. Steck im Inspektor Geräte auf den Nachbarkreis um oder drossle sie.`,
    hilfe: (c) => TIPP.kreisvoll.text(c),
  },
  {
    id: 'einlass', thema: 'strom', titel: T`Warme Luft am Einlass`,
    wann: (c) => c.einlassMax > 32 && !c.offen?.('hot') && c.lesson !== 'heat',
    halten: 4,
    kennt: unbekannt,
    text: (c) => c.has?.('heat')
      ? T`Ein Gerät saugt zu warme Luft an, oft die Abluft vom Nachbarn. Dreh die Geräte oder lass mehr Platz. Mit ${c.k('heat')} siehst du die warmen Stellen.`
      : T`Ein Gerät saugt zu warme Luft an, oft die Abluft vom Nachbarn. Dreh die Geräte oder lass mehr Platz.`,
    hilfe: (c) => T`Warme Abluft kann im nächsten Einlass landen. Dreh die Geräte oder lass mehr Platz. Das Wärmebild (${c.k('heat')}) zeigt die warmen Stellen.`,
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
    text: (c) => T`Staub macht Geräte wärmer. Schau hin und halte ${c.k('use')}. ${staubHandgriff(c)}`,
    hilfe: (c) => T`Schau hin und halte ${c.k('use')}. ${staubHandgriff(c)} Im Inspektor geht’s auch über „Sauber machen“.`,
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
    text: () => T`Ein Gerät läuft instabil und kann bald ausfallen. Mit der Fähigkeit „Wartung“ kannst du es im Inspektor warten. Ist es defekt, hilft eine Reparatur.`,
    hilfe: (c) => TIPP.instabil.text(c),
  },
  {
    id: 'abschaltung', thema: 'geraete', titel: T`Wegen Hitze aus`,
    wann: (c) => !!c.offen?.('hot'),
    halten: 1,
    kennt: unbekannt,
    text: () => T`Ein Gerät war zu heiß und hat sich selbst abgeschaltet. Es startet wieder, wenn es lange genug kühl bleibt. Führ die warme Abluft an den Einlässen vorbei.`,
    hilfe: (c) => TIPP.abschaltung.text(c),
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
    text: (c) => `Jeder Standort hat eigene Miete, eigenen Strom und eigene Hitze. Ein Gerät ziehst du über sein Fenster um (anschauen, ${c.k('use')}).${c.has('map') ? ` Alle Standorte auf einen Blick: ${c.k('map')}.` : ''}`,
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
    text: () => T`Der Zeitraffer bremst, wenn du vor Ort eingreifen musst. Unter „Einstellungen → Spiel“ kannst du „Zeitraffer bei Alarm bremsen“ ausschalten.`,
    hilfe: (c) => TIPP.bremse.text(c),
  },
  {
    id: 'schonfrist', thema: 'betrieb', titel: T`Schonfrist`,
    wann: (c) => c.s?.flags?.opsGrace > c.s?.day,
    halten: 2,
    kennt: unbekannt,
    text: (c) => T`Bis zum ${c.datum(c.s.flags.opsGrace)} greift die Schonfrist. Schalter, Hitze und Verschleiß legen dir bis dahin keine Geräte lahm. Zeit zum Umstellen.`,
    hilfe: () => T`Ältere Spielstände bekommen zwei Wochen Schonfrist für den Umbau. In der Zeit bleiben Schalter drin und Geräte fallen weder durch Hitze noch durch Verschleiß aus.`,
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
    text: (c) => c.taste?.('carry') ? T`Schau ein tragbares Gerät an und heb es mit ${c.k('carry')} auf. Such dir mit der Vorschau einen Platz und drück die Taste nochmal zum Absetzen.` : '',
    hilfe: (c) => TIPP.tragen.text(c),
  },
];
export const TIPP = Object.fromEntries(TIPPS.map((t) => [t.id, t]));
// Reihenfolge, wenn mehrere gleichzeitig passen: Dringendes zuerst
export const TIPP_PRIO = ['schalter', 'abschaltung', 'instabil', 'kaputt', 'kreisvoll', 'bremse', 'schonfrist', 'einlass', 'hitze', 'luefter', 'staub', 'kreise', 'anschluss', 'auftraege', 'vorspulen', 'nacht', 'abrechnung', 'kurs', 'zahlen', 'gebuehr', 'punkte', 'standorte', 'robi', 'fenster', 'ducken', 'tragen'];
