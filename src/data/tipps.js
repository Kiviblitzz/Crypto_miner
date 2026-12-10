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
//   did { fast, sleeps, trip }, hot, tripped, load, broken, robi, jobs, fee, drop, held, billSoon, lossShown, walletShown, closedLong,
//   pointsFree, facIn(id, groß), bude, usd(v), num(v, d), esc(t), hilfe (true in der Hilfe)

export const TIPP_THEMEN = [
  ['zeit', 'Zeit & Schlafen'],
  ['geld', 'Geld & Zahlen'],
  ['strom', 'Strom & Hitze'],
  ['geraete', 'Geräte & Fähigkeiten'],
  ['orte', 'Standorte & Aufträge'],
];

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
    id: 'hitze', thema: 'strom', titel: 'Zu heiß',
    wann: (c) => c.mining && !!c.hot && c.lesson !== 'heat',
    halten: 4,
    text: (c) => `${c.num(c.hot.temp, 0)} °C ${c.facIn(c.hot.id)}. Ab 38 °C drosseln die Geräte und schürfen langsamer. Lüfter helfen – oder verteil die Geräte auf mehrere Räume.`,
    hilfe: (c) => `Ab 38 °C drosseln die Geräte und schürfen langsamer. Lüfter helfen – oder verteil die Geräte auf mehrere Räume.${c.has('heat') ? ` Wo es heiß wird, zeigt das Wärmebild (${c.k('heat')}).` : ''}`,
  },
  {
    id: 'anschluss', thema: 'strom', titel: 'Strom wird knapp',
    // Opa Heinz warnt einmal im Anlernen (Lektion company) – hier kommen die echten Zahlen dazu
    wann: (c) => c.mining && !!c.load && c.load.share >= 0.85 && !c.tripped && c.lesson !== 'company',
    halten: 4,
    kennt: (c) => !!c.did.trip,
    text: (c) => `${c.facIn(c.load.id, true)} laufen ${c.num(c.load.kw, 2)} von ${c.num(c.load.cap, 2)} kW. Was drüber geht, wirft die Sicherung raus.${c.has('company') ? ` Stärkeren Anschluss gibt’s unter „${c.bude}“ (${c.k('company')}).` : ''}`,
    hilfe: (c) => `Jeder Standort hat einen Stromanschluss mit fester Leistung. Was drüber geht, wirft die Sicherung raus.${c.has('company') ? ` Stärkeren Anschluss gibt’s unter „${c.bude}“ (${c.k('company')}).` : ''}`,
  },
  {
    id: 'sicherung', thema: 'strom', titel: 'Sicherung raus',
    wann: (c) => !!c.tripped,
    halten: 1.5,
    text: (c) => `${c.facIn(c.tripped, true)} ziehen die Geräte mehr Strom, als der Anschluss schafft – jetzt steht alles. Schalt eins aus${c.has('company') ? ` oder hol dir unter „${c.bude}“ (${c.k('company')}) einen stärkeren Anschluss` : ''}.`,
    hilfe: (c) => `Ziehen die Geräte mehr Strom, als der Anschluss schafft, fliegt die Sicherung – dann steht alles. Schalt eins aus${c.has('company') ? ` oder hol dir unter „${c.bude}“ (${c.k('company')}) einen stärkeren Anschluss` : ''}.`,
  },
  // ---------- Geräte ----------
  {
    id: 'kaputt', thema: 'geraete', titel: 'Etwas ist kaputt',
    wann: (c) => c.mining && c.broken,
    halten: 3,
    text: (c) => `Ein Gerät ist kaputt – du erkennst es am roten Ausrufezeichen. Hingehen, anschauen, ${c.k('use')}: Selbst reparieren ist billiger, reparieren lassen geht immer.`,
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
];
export const TIPP = Object.fromEntries(TIPPS.map((t) => [t.id, t]));
// Reihenfolge, wenn mehrere gleichzeitig passen: Dringendes zuerst
export const TIPP_PRIO = ['sicherung', 'hitze', 'kaputt', 'anschluss', 'auftraege', 'vorspulen', 'nacht', 'abrechnung', 'kurs', 'zahlen', 'gebuehr', 'punkte', 'standorte', 'robi', 'fenster'];
