// Aufträge von Leuten aus deinem Umfeld: kleine Farm-Aufgaben für ruhige Phasen (Warten aufs Datum, lange kein neues Ziel).
// Logik: src/sim/jobs.js (Angebot übers Ereignis-System, Prüfung am Tagesende, Game.jobs() für die Oberfläche). Zustand: s.jobs.
//
// Aufbau eines Auftrags (IDs nie umbenennen – Spielstände merken sie sich):
//   id, from (Absender wie im Handy), who (Beziehung s.rel: papa/mama/opa/deniz) oder contact (Geschäftskontakt, muss bekannt sein)
//   title, ask (Anfrage, „…“), goal (kurz, wie in der Ziel-Liste), days (Frist ab Zusage)
//   ch: [von, bis] Kapitel (s.chapter, 6 = nach dem Sieg), site: Standort, der da sein muss, when: { from, to } Datum, cond(s, g): sonst noch
//   kind + n (+ arg): was gemessen wird (Game.jobMeasure), am Standort site (sonst überall, wo es passt)
//     noTrip  – n Tage am Stück ohne Sicherungsausfall (site: nur dort, sonst überall)
//     cool    – n Tage am Stück höchstens arg °C am Standort, während dort etwas schürft
//     intact  – n Tage am Stück kein kaputtes Gerät am Standort
//     clean   – kein Gerät am Standort über 15 % Staub (Schwelle von needsCleaning)
//     fit     – alle Geräte am Standort über arg % Zustand
//     load    – n Tage am Stück am Tagesende kein Kreis über 100 % und kein Schalter gefallen
//     hash    – Standort schafft n H/s (arg: Algorithmus, Standard SHA-256)
//     power   – Stromanschluss am Standort mindestens Stufe n (FACILITY.power)
//     rigGpu  – n laufende Rigs mit je mindestens arg Grafikkarten (unit: Wort im Fortschritt, Standard „Rigs“)
//     coolers – n Kühlgeräte mit mindestens arg Watt Kühlleistung am Standort
//     stockGpu – n Grafikkarten im Lager (Teile-Lager, nicht eingebaut)
//     asics   – n ASIC-Miner insgesamt
//     elecShare – Stromkosten höchstens n (Anteil) vom Tagesertrag
//     use     – Standort zu n (Anteil) ausgelastet (wie das Kapitelziel „auslasten“)
//   reward: { cash, pts (Fähigkeitspunkte), rel }
//   yes / no: Antwort auf „Machen“ / „Keine Zeit“, done: Nachricht bei Erfolg, miss: Nachricht bei Ablauf (60 Tage Funkstille)
import { FIRST_ASIC_DAY, PLACEABLE } from './hardware.js';
import { needsCleaning } from '../sim/zustand.js';

export const JOB_QUIET = 40; // so viele Tage ohne neues Kapitelziel gelten als ruhige Phase
export const JOB_GAP = 30; // frühestens so viele Tage nach dem letzten Angebot kommt das nächste
export const JOB_MAX = 2; // höchstens so viele Aufträge gleichzeitig
export const JOB_EXPIRE = 10; // so lange wartet eine Anfrage auf Antwort, dann „Keine Zeit“

const dusty = (s, id) => s.fac[id]?.objects.some((o) => needsCleaning(o) && (o.dust >= 0.3 || o.items?.some((it) => it.dust >= 0.3)));

export const JOBS = [
  // ---------- Wohnung ----------
  {
    id: 'papa_sicherung', from: 'Papa', who: 'papa', title: 'Ein Monat ohne Knall', ch: [0, 0], site: 'kinder', cond: (s) => (s.stats.trips || 0) > 0,
    ask: '„Mama sagt, bei dir fliegt dauernd die Sicherung raus. Schaffst du einen Monat ohne? Dann leg ich was drauf.“',
    goal: '30 Tage ohne Sicherungsausfall', kind: 'noTrip', n: 30, days: 50, reward: { cash: 150, rel: { papa: 1 } },
    yes: 'Abgemacht. Ich frag jeden Abend bei Mama nach.', no: 'Gut. Aber zieh nicht wieder alles über eine Steckdosenleiste.',
    done: 'Ein ganzer Monat ohne Knall! Hab dir was überwiesen. Und Mama schläft wieder.', miss: 'Hat nicht ganz geklappt mit dem Monat. Macht nix, Kind. Hauptsache, es brennt nichts.',
  },
  {
    id: 'deniz_drei', from: 'Deniz', who: 'deniz', title: 'Drei Kisten am Laufen', ch: [0, 0], site: 'kinder',
    ask: '„Wetten, du kriegst keine drei PCs gleichzeitig zum Laufen? In der Bude? Niemals.“',
    goal: 'Drei PCs schürfen gleichzeitig', kind: 'rigGpu', n: 3, arg: 1, unit: 'PCs', days: 45, reward: { pts: 1, rel: { deniz: 1 } },
    yes: 'Die Wette gilt. Verlierer zahlt Döner.', no: 'Feigling. Aber okay.',
    done: 'Drei Kisten, eine Bude. Ich geb mich geschlagen, Döner geht auf mich.', miss: 'Ha! Döner geht auf dich. Nee, Spaß, war eh knapp.',
  },
  {
    id: 'mama_sauna', from: 'Mama', who: 'mama', title: 'Die Sauna', ch: [0, 0], site: 'kinder', cond: (s) => (s.fac.kinder?.temp || 0) >= 29,
    ask: '„Ich war gestern bei dir, das ist ja eine Sauna! Halt die Wohnung mal zwei Wochen unter 30 Grad, sonst schimmeln dir die Tapeten.“',
    goal: '14 Tage Wohnung unter 30 °C', kind: 'cool', n: 14, arg: 30, days: 40, reward: { cash: 100, rel: { mama: 1 } },
    yes: 'Danke, Schatz. Ein Ventilator kostet nicht die Welt.', no: 'Dann mach wenigstens das Fenster auf.',
    done: 'Hab vorhin gelüftet, es ist richtig angenehm bei dir! Ich hab dir was fürs Kino überwiesen.', miss: 'Immer noch warm bei dir. Ich bring dir nächste Woche einen Ventilator mit.',
  },
  // ---------- Keller ----------
  {
    id: 'opa_leitung', from: 'Opa Heinz', who: 'opa', title: 'Ordentlich Strom im Keller', ch: [1, 1], site: 'keller', cond: (s) => (s.fac.keller?.power || 0) < 1,
    ask: '„Junge, dein Keller hängt noch an der alten Leitung. Lass die aufrüsten, bevor dir was abfackelt. Wenn’s erledigt ist, zeig ich dir ein paar Kniffe.“',
    goal: 'Strom im Keller ausbauen', kind: 'power', n: 1, days: 60, reward: { pts: 1, rel: { opa: 1 } },
    yes: 'Recht so. Und nicht am Querschnitt sparen.', no: 'Sag Bescheid, bevor’s brennt. Nicht danach.',
    done: 'Saubere Arbeit an der Leitung. Komm am Sonntag vorbei, dann zeig ich dir, wie man Kabel richtig abisoliert.', miss: 'Die alte Leitung hält noch. Aber ich hab ein Auge drauf.',
  },
  {
    id: 'jonas_vierer', from: 'Jonas', contact: 'jonas', title: 'Zwei richtige Rigs', ch: [1, 2],
    ask: '„Moin! Im Forum läuft gerade ein Wettbewerb: zwei Rigs mit je vier Karten, sauber verkabelt. Machst du mit? Der Gewinner kriegt was aus der Forumskasse.“',
    goal: 'Zwei Rigs mit je 4 Grafikkarten', kind: 'rigGpu', n: 2, arg: 4, days: 45, reward: { cash: 250, pts: 1 },
    yes: 'Stark! Schick mir dann ein Foto.', no: 'Schade. Nächstes Mal.',
    done: 'Dein Foto hat gewonnen! Die Forumskasse ist überwiesen. Kabelbinder in Orange hätten noch einen Punkt mehr gebracht.', miss: 'Der Wettbewerb ist durch. Nächstes Jahr wieder, dann bist du dabei.',
  },
  {
    id: 'kemal_reserve', from: 'Kemal', contact: 'kemal', title: 'Ersatzkarten', ch: [1, 2], cond: (s, g) => g.jobStockGpu() < 2,
    ask: '„Bei mir kommt die nächsten Wochen kaum Ware rein. Leg dir ein paar Karten auf Lager, dann stehst du nicht still, wenn eine abraucht.“',
    goal: '4 Grafikkarten auf Lager', kind: 'stockGpu', n: 4, days: 40, reward: { pts: 1 },
    yes: 'Gut so. Lieber eine im Schrank als eine im Laden, den es nicht gibt.', no: 'Okay. Wenn was ist, ruf an.',
    done: 'Ersatz im Schrank, so muss das. Meine Mutter sagt, du bist vernünftiger als ich.', miss: 'Ware ist wieder da. War diesmal also kein Drama.',
  },
  {
    id: 'mama_strom', from: 'Mama', who: 'mama', title: 'Die Stromrechnung', ch: [1, 1], site: 'keller',
    ask: '„Papa hat deine Stromrechnung gesehen und ist ganz blass geworden. Krieg den Strom mal unter 40 Prozent von dem, was du verdienst, ja?“',
    goal: 'Stromkosten unter 40 % vom Ertrag', kind: 'elecShare', n: 0.4, days: 60, reward: { cash: 200, rel: { mama: 1 } },
    yes: 'Danke, Schatz. Papa schläft dann auch besser.', no: 'Na gut. Aber sag nicht, ich hätte nichts gesagt.',
    done: 'Papa hat die Rechnung nachgerechnet und gelächelt! Ich hab dir was überwiesen.', miss: 'Die Rechnung ist immer noch hoch. Na ja, du weißt schon, was du tust.',
  },
  // ---------- Werkstatt ----------
  {
    id: 'papa_licht', from: 'Papa', who: 'papa', title: 'Das flackernde Licht', ch: [2, 2], site: 'werkstatt', cond: (s) => (s.stats.trips || 0) > 0,
    ask: '„Die Kunden fragen, warum bei uns dauernd das Licht flackert. Ein Monat ohne rausfliegende Sicherung in der Werkstatt, dann geb ich einen aus.“',
    goal: '30 Tage ohne Sicherungsausfall in der Werkstatt', kind: 'noTrip', n: 30, days: 50, reward: { cash: 500, rel: { papa: 1 } },
    yes: 'Ich zähl mit. Ein Kreuz pro Tag am Kalender.', no: 'Dann leg ich mir halt eine Taschenlampe hinter die Kasse.',
    done: 'Dreißig Kreuze am Kalender, kein Flackern. Hab dir was überwiesen. Die Kunden merken nichts mehr.', miss: 'Hat wieder geflackert. Egal, Kind. Wir kriegen das schon hin.',
  },
  {
    id: 'opa_werkstrom', from: 'Opa Heinz', who: 'opa', title: 'Mehr Saft für die Werkstatt', ch: [2, 2], site: 'werkstatt', cond: (s) => (s.fac.werkstatt?.power || 0) < 1,
    ask: '„Die 25 Kilowatt in der Werkstatt reichen doch hinten und vorne nicht. Lass einen dickeren Anschluss legen, ich schau dem Elektriker auf die Finger.“',
    goal: 'Werkstatt auf 60 kW ausbauen', kind: 'power', n: 1, days: 60, reward: { pts: 1, rel: { opa: 1 } },
    yes: 'Gut. Ich bring meinen Spannungsprüfer mit.', no: 'Wie du meinst. Die Sicherung wird’s dir sagen.',
    done: 'Der neue Anschluss sitzt. Der Elektriker hat sogar Danke gesagt, dass ich ihm geholfen hab.', miss: 'Der Anschluss ist noch der alte. Die Leitung hält, aber knapp.',
  },
  {
    id: 'kemal_klima', from: 'Kemal', contact: 'kemal', title: 'Richtige Kühlung', ch: [2, 2], site: 'werkstatt',
    ask: '„Ein Kunde von mir hat seine Garage abgefackelt, nur mit Ventilatoren drin. Stell dir in die Werkstatt mindestens zwei richtige Klimageräte, dann schlaf ich ruhiger.“',
    goal: 'Zwei Klimageräte in der Werkstatt', kind: 'coolers', n: 2, arg: 2600, days: 45, reward: { pts: 1 },
    yes: 'Danke. Und lass die Filter regelmäßig sauber machen.', no: 'Okay. Aber stell wenigstens einen Feuerlöscher hin.',
    done: 'Zwei Klimas, sehr gut. Ich hab Deniz gesagt, er soll dir dafür mal den Abwasch abnehmen.', miss: 'Noch keine Klimas? Pass auf im Sommer.',
  },
  {
    id: 'deniz_2th', from: 'Deniz', who: 'deniz', title: 'Zwei Terahash', ch: [2, 2], site: 'werkstatt', when: { from: '2014-07-01' },
    ask: '„Ich hab ausgerechnet: Mit den neuen Kisten schafft die Werkstatt locker 2 TH/s. Wollen wir?“',
    goal: 'Werkstatt auf 2 TH/s', kind: 'hash', n: 2e12, days: 60, reward: { pts: 1, rel: { deniz: 1 } },
    yes: 'Ich mach schon mal Platz auf der Werkbank.', no: 'Okay. Dann rechne ich halt weiter auf Papier.',
    done: 'Zwei Terahash! Ich hab einen Screenshot gemacht und ihn ausgedruckt.', miss: 'Nicht ganz geschafft. War trotzdem schön, so viel zu rechnen.',
  },
  {
    id: 'deniz_asics', from: 'Deniz', who: 'deniz', title: 'Erste ASIC-Reihe', ch: [2, 2], site: 'werkstatt', cond: (s) => s.day >= FIRST_ASIC_DAY + 20 && s.day < FIRST_ASIC_DAY + 400,
    ask: '„Eine ASIC-Kiste ist schön, aber drei nebeneinander, das wär was. Schaffst du das?“',
    goal: 'Drei ASIC-Miner am Laufen', kind: 'asics', n: 3, days: 50, reward: { pts: 1, rel: { deniz: 1 } },
    yes: 'Ich hol schon mal die Mehrfachsteckdose mit Schalter.', no: 'Auch gut. Erst mal sparen.',
    done: 'Drei ASICs in einer Reihe. Das klingt wie ein Föhn-Orchester.', miss: 'Na ja, eine Kiste ist auch was. Die anderen kommen schon.',
  },
  // ---------- Lagerhalle ----------
  {
    id: 'opa_hallenstrom', from: 'Opa Heinz', who: 'opa', title: 'Ein Megawatt', ch: [3, 3], site: 'halle', cond: (s) => (s.fac.halle?.power || 0) < 1,
    ask: '„Ein Megawatt in der Halle, Junge. So viel hatte damals das ganze Gewerbegebiet. Bauen wir das aus?“',
    goal: 'Lagerhalle auf 1 MW ausbauen', kind: 'power', n: 1, days: 75, reward: { pts: 1, rel: { opa: 1 } },
    yes: 'Ich ruf den Hubert vom Netz an.', no: 'Dann eben später. Die Trafostation läuft nicht weg.',
    done: 'Ein Megawatt! Ich hab mir den Zähler eine halbe Stunde angeguckt.', miss: 'Noch nicht ausgebaut. Ist ja auch eine Menge Geld.',
  },
  {
    id: 'deniz_heil', from: 'Deniz', who: 'deniz', title: 'Alles heil', ch: [3, 4], site: 'halle',
    ask: '„Ich hab durchgezählt: Bei uns liegt ständig irgendwas kaputt rum. Zwei Wochen lang alles heil, wetten, das schaffst du nicht?“',
    goal: '14 Tage Halle ohne Defekt', kind: 'intact', n: 14, days: 40, reward: { pts: 1, rel: { deniz: 1 } },
    yes: 'Ich leg schon mal den Lötkolben bereit.', no: 'Okay, dann reparier ich halt weiter allein.',
    done: 'Vierzehn Tage, nichts kaputt. Ich hab den Lötkolben abkühlen lassen. Zum ersten Mal.', miss: 'Wieder was abgeraucht. Passiert, bei so vielen Kisten.',
  },
  {
    id: 'lq_katalog', from: 'Herr Lindqvist', contact: 'lindqvist', title: 'Eine Seite im Katalog', ch: [3, 3], site: 'halle',
    ask: '„God dag! Ich mache einen Katalog über die schönsten Farmen Europas. Wenn Ihre Halle 100 TH/s schafft, kommen Sie hinein, mit Foto und Gutschein.“',
    goal: 'Lagerhalle auf 100 TH/s', kind: 'hash', n: 100e12, days: 90, reward: { cash: 3000, pts: 1 },
    yes: 'Tack! Ich schicke dann den Fotografen.', no: 'Schade. Vielleicht nächstes Jahr.',
    done: 'Der Fotograf war begeistert. Seite 14, mit Ihrem Rolltor. Der Gutschein ist überwiesen.', miss: 'Der Katalog ist leider schon im Druck. Beim nächsten sind Sie dabei.',
  },
  {
    id: 'mama_strom2', from: 'Mama', who: 'mama', title: 'Strom sparen, die Zweite', ch: [3, 4],
    ask: '„Ich hab gelesen, dass so eine Mining-Farm mehr Strom braucht als ganz Lindental. Kriegst du die Kosten unter 30 Prozent vom Ertrag?“',
    goal: 'Stromkosten unter 30 % vom Ertrag', kind: 'elecShare', n: 0.3, days: 75, reward: { cash: 1000, rel: { mama: 1 } },
    yes: 'Schön. Ich erzähl’s meinen Kolleginnen, die halten dich eh für einen Stromfresser.', no: 'Na gut. Du bist ja inzwischen groß.',
    done: 'Unter 30 Prozent! Ich hab’s meinen Kolleginnen gezeigt. Hab dir was fürs Essen überwiesen.', miss: 'Immer noch viel Strom. Aber du machst das schon.',
  },
  // ---------- Rechenzentrum ----------
  {
    id: 'deniz_kartenlager', from: 'Deniz', who: 'deniz', title: 'Karten bunkern', ch: [3, 4], when: { from: '2017-04-01', to: '2017-10-31' }, cond: (s, g) => g.jobStockGpu() < 4,
    ask: '„Die Ethereum-Leute kaufen gerade alle Grafikkarten leer. Leg dir zehn auf Lager, solange es noch welche gibt.“',
    goal: 'Lager auf 10 Grafikkarten', kind: 'stockGpu', n: 10, days: 30, reward: { pts: 1, rel: { deniz: 1 } },
    yes: 'Gut. Ich mach im Lagerregal schon mal Platz.', no: 'Okay. Aber heul nicht, wenn sie bald das Doppelte kosten.',
    done: 'Zehn Karten im Regal. Wir sind vorbereitet.', miss: 'Die Regale sind noch leer. Na ja, die Preise siehst du ja selbst.',
  },
  {
    id: 'opa_kaltgang', from: 'Opa Heinz', who: 'opa', title: 'Kühler Kopf', ch: [4, 4], site: 'rz', when: { from: '2017-05-01' },
    ask: '„In Frankfurt ist es heiß, und ein Rechenzentrum wird heiß. Halt es mal einen Monat unter 32 Grad. Dann weiß ich, dass du’s verstanden hast.“',
    goal: '30 Tage unter 32 °C im Rechenzentrum', kind: 'cool', n: 30, arg: 32, days: 60, reward: { pts: 1, rel: { opa: 1 } },
    yes: 'Kalter Gang, warmer Gang. Und die Türen zu.', no: 'Dann schwitz halt.',
    done: 'Einen Monat kühl. Ich bin stolz auf dich, Junge.', miss: 'War zu warm. Im Sommer ist das auch eine Kunst.',
  },
  {
    id: 'papa_rz', from: 'Papa', who: 'papa', title: 'Ruhige Nächte', ch: [4, 5], cond: (s) => (s.stats.trips || 0) > 0,
    ask: '„Ich wach nachts immer noch auf und denk, bei dir ist die Sicherung raus. Ein Monat ohne, an allen Standorten, dann kann ich endlich durchschlafen.“',
    goal: '30 Tage ohne Sicherungsausfall', kind: 'noTrip', n: 30, days: 50, reward: { cash: 2000, rel: { papa: 1 } },
    yes: 'Danke, Kind. Ich stell mir trotzdem den Wecker.', no: 'Dann bleib ich halt wach.',
    done: 'Einen Monat durchgeschlafen! Mama sagt, ich bin ein neuer Mensch. Hab dir was überwiesen.', miss: 'Wieder ein Knall. Na ja. Ich hab mich dran gewöhnt.',
  },
  {
    id: 'lq_petahash', from: 'Herr Lindqvist', contact: 'lindqvist', title: 'Ein Petahash', ch: [4, 4], site: 'rz',
    ask: '„Ein Kunde aus Oslo fragt, ob ein deutsches Rechenzentrum ein Petahash schafft. Ich habe gesagt: Hashwerk schafft das. Habe ich recht?“',
    goal: 'Rechenzentrum auf 1 PH/s', kind: 'hash', n: 1e15, days: 90, reward: { cash: 20000, pts: 1 },
    yes: 'Tack. Ich wusste es.', no: 'Dann sage ich ihm, er soll warten.',
    done: 'Ein Petahash, wie versprochen. Der Kunde aus Oslo hat eine Prämie für Sie dagelassen.', miss: 'Der Kunde hat sich anders entschieden. Kein Problem, es kommen andere.',
  },
  // ---------- Fjordhalle und danach ----------
  {
    id: 'deniz_fjordvoll', from: 'Deniz', who: 'deniz', title: 'Ein Viertel Fjord', ch: [5, 6], site: 'fjord',
    ask: '„Die Halle ist so groß, dass mein Echo zurückkommt. Lass uns wenigstens ein Viertel vollmachen.“',
    goal: 'Fjordhalle zu 25 % auslasten', kind: 'use', n: 0.25, days: 90, reward: { pts: 1, rel: { deniz: 1 } },
    yes: 'Ich klebe schon mal Markierungen auf den Boden.', no: 'Okay. Dann eben Echo.',
    done: 'Ein Viertel voll. Das Echo ist weg. Ich vermiss es fast.', miss: 'Immer noch viel Platz hier. Das wird schon.',
  },
  {
    id: 'mama_fjordstrom', from: 'Mama', who: 'mama', title: 'Billiger Strom vom Fjord', ch: [5, 6], site: 'fjord',
    ask: '„Ihr habt doch jetzt Wasserkraft. Dann kriegst du die Stromkosten doch bestimmt unter 20 Prozent vom Ertrag, oder?“',
    goal: 'Stromkosten unter 20 % vom Ertrag', kind: 'elecShare', n: 0.2, days: 90, reward: { pts: 1, rel: { mama: 1 } },
    yes: 'Ich wusste es. Wasser ist eben billiger als Kohle.', no: 'Na gut, du bist der Chef.',
    done: 'Unter 20 Prozent! Ich hab’s Frau Kowalczyk erzählt. Die will jetzt auch einen Fjord.', miss: 'Noch nicht ganz. Aber der Fjord läuft ja nicht weg.',
  },
  {
    id: 'lq_fjordhash', from: 'Herr Lindqvist', contact: 'lindqvist', title: 'Hundert Petahash', ch: [5, 6], site: 'fjord',
    ask: '„God dag! Von Göteborg ist es ja nicht weit bis zu Ihrem Fjord. Wenn die Fjordhalle 100 PH/s schafft, kommen Sie in meine Liste der größten Farmen im Norden.“',
    goal: 'Fjordhalle auf 100 PH/s', kind: 'hash', n: 100e15, days: 120, reward: { cash: 250000, pts: 2 },
    yes: 'Tack! Ich komme dann persönlich vorbei.', no: 'Gut, vielleicht später.',
    done: 'Hundert Petahash! Ich war da, es war laut und kalt und wunderschön. Ihre Prämie ist überwiesen.', miss: 'Die Liste ist erschienen, aber das nächste Jahr kommt bestimmt.',
  },
  // ---------- Betrieb ----------
  {
    id: 'opa_staub', from: 'Opa Heinz', who: 'opa', title: 'Opas Staubtest', ch: [0, 1], site: 'kinder', cond: (s) => dusty(s, 'kinder'),
    ask: '„Junge, dein Rechner klingt wie mein alter Staubsauger. Mach den sauber, bevor er abraucht.“',
    goal: 'Alle PCs in der Wohnung entstauben', kind: 'clean', days: 14, reward: { pts: 1, rel: { opa: 1 } },
    yes: 'Zieh vorher den Stecker, Junge.', no: 'Dann hör wenigstens hin, wenn er lauter wird.',
    done: 'Jetzt hör ich wieder die Wanduhr.', miss: 'Der klingt ja immer noch wie meiner.',
  },
  {
    id: 'deniz_keller30', from: 'Deniz', who: 'deniz', title: 'Kühler Keller', ch: [1, 1], site: 'keller', cond: (s) => (s.fac.keller?.temp || 0) >= 29,
    ask: '„Im Keller kann man Eier braten. Eine Woche bei höchstens 30 Grad, dann schlepp ich die nächste Kiste runter.“',
    goal: '7 Tage Keller bei höchstens 30 °C', kind: 'cool', n: 7, arg: 30, days: 30, reward: { pts: 1, rel: { deniz: 1 } },
    yes: 'Ich stell die Kiste schon mal an die Kellertür.', no: 'Dann bleibt die Kiste oben.',
    done: 'Endlich Kellerwetter, ich hol die Kiste.', miss: 'Die Kiste bleibt lieber oben im Kühlen.',
  },
  {
    id: 'papa_kreis', from: 'Papa', who: 'papa', title: 'Kreise im Griff', ch: [1, 2], site: 'keller',
    ask: '„Opa sagt, dein Keller läuft am Anschlag. Zwei Wochen kein Kreis über 100 Prozent, dann bin ich beruhigt.“',
    goal: '14 Tage kein Kreis über 100 %', kind: 'load', n: 14, days: 35, reward: { cash: 200, rel: { papa: 1 } },
    yes: 'Gut, Kind, dann lass ich dich machen.', no: 'Pass trotzdem auf die Leitungen auf.',
    done: 'Die Leitungen halten, das beruhigt mich.', miss: 'Der Keller macht mir noch Sorgen.',
  },
  {
    id: 'mama_waesche', from: 'Mama', who: 'mama', title: 'Graue Wäsche', ch: [1, 2], site: 'keller', cond: (s) => dusty(s, 'keller'),
    ask: '„Ich hab unten Wäsche aufgehängt. Die ist jetzt grau. Putz mal deine Rechner!“',
    goal: 'Alle Geräte im Keller entstauben', kind: 'clean', days: 21, reward: { cash: 150, rel: { mama: 1 } },
    yes: 'Danke, Schatz, ich lass dir das Fenster auf.', no: 'Dann trockne ich die Wäsche eben oben.',
    done: 'Jetzt kann ich sogar die weißen Laken wieder unten aufhängen.', miss: 'Die Laken bleiben vorerst oben.',
  },
  {
    id: 'papa_pflege', from: 'Papa', who: 'papa', title: 'Werkzeug in Schuss', ch: [2, 2], site: 'werkstatt',
    cond: (s) => s.fac.werkstatt?.objects.some((o) => o.hp < 70 && (o.items ? o.items.length : ['rig', 'device'].includes(PLACEABLE[o.type]?.kind))),
    ask: '„Bei mir im Laden wird Werkzeug gepflegt. Bring alle Kisten auf über 70 Prozent.“',
    goal: 'Alle Geräte in der Werkstatt über 70 % Zustand', kind: 'fit', n: 1, arg: 70, days: 45, reward: { cash: 500, rel: { papa: 1 } },
    yes: 'Das Werkzeug liegt in der oberen Schublade.', no: 'Dann hör hin, wenn einer der Lüfter schleift.',
    done: 'So ordentlich läuft’s bei mir im Laden auch.', miss: 'Ein paar Kisten brauchen noch deine Hand.',
  },
  {
    id: 'jonas_warmgang', from: 'Jonas', contact: 'jonas', title: 'Wette im Warmgang', ch: [2, 3], site: 'werkstatt',
    ask: '„Wette: Du kriegst keinen Warmgang hin. Zwei Wochen bei höchstens 30 Grad, und ich zahl.“',
    goal: '14 Tage Werkstatt bei höchstens 30 °C', kind: 'cool', n: 14, arg: 30, days: 40, reward: { cash: 400, pts: 1 },
    yes: 'Moin, ich leg das Geld schon mal auf die Werkbank.', no: 'Dann bleibt die Wette fürs nächste Mal.',
    done: 'Sauber, die Kohle schick ich dir rüber.', miss: 'Knapp, aber mein Geld bleibt in der Werkbank.',
  },
  {
    id: 'opa_kreise', from: 'Opa Heinz', who: 'opa', title: 'Last gut verteilt', ch: [3, 3], site: 'halle',
    ask: '„Mindestens acht Kreise hat die Halle. Verteil die Last ordentlich: ein Monat kein Kreis über 100 Prozent.“',
    goal: '30 Tage kein Kreis über 100 %', kind: 'load', n: 30, days: 60, reward: { pts: 1, rel: { opa: 1 } },
    yes: 'Pack dir einen Zettel für die Kreise an den Kasten.', no: 'Dann behalt den Kasten im Auge, Junge.',
    done: 'So ruhig hab ich noch keinen Kasten gehört.', miss: 'Beim Verteilen ist noch Luft nach oben.',
  },
  {
    id: 'deniz_putztag', from: 'Deniz', who: 'deniz', title: 'Putztag im Rack', ch: [3, 4], site: 'halle', cond: (s) => dusty(s, 'halle'),
    ask: '„Ich hab mit dem Finger ‚Putz mich‘ auf Rack 3 geschrieben. Man kann es lesen.“',
    goal: 'Alle Geräte in der Halle entstauben', kind: 'clean', days: 21, reward: { pts: 1, rel: { deniz: 1 } },
    yes: 'Ich hol schon mal einen Lappen.', no: 'Dann lass ich die Schrift noch stehen.',
    done: 'Jetzt kann man sogar die Seriennummern lesen.', miss: 'Auf dem nächsten Rack ist auch noch Platz zum Schreiben.',
  },
  {
    id: 'lq_besuch', from: 'Herr Lindqvist', contact: 'lindqvist', title: 'Besuch aus Schweden', ch: [3, 4], site: 'halle',
    ask: '„God dag! Nächsten Monat bringe ich einen Kunden mit. Bitte alles in gutem Zustand, ja?“',
    goal: 'Alle Geräte in der Halle über 80 % Zustand', kind: 'fit', n: 1, arg: 80, days: 30, reward: { cash: 4000, pts: 1 },
    yes: 'Tack, ich trage den Besuch ein.', no: 'Gut, dann verschiebe ich den Termin.',
    done: 'Mein Kunde war sehr angetan von Ihrer Halle.', miss: 'Mein Kunde hat inzwischen einen anderen Termin.',
  },
  {
    id: 'deniz_prospekt', from: 'Deniz', who: 'deniz', title: 'Wie im Prospekt', ch: [4, 5], site: 'rz',
    ask: '„Im Rechenzentrum soll’s aussehen wie im Prospekt. Alles über 90 Prozent, schaffst du das?“',
    goal: 'Alle Geräte im RZ über 90 % Zustand', kind: 'fit', n: 1, arg: 90, days: 45, reward: { pts: 1, rel: { deniz: 1 } },
    yes: 'Ich lad schon mal den Kameraakku.', no: 'Okay, dann bleibt die Kamera zu Hause.',
    done: 'Die Fotos hängen jetzt bei mir am Schreibtisch.', miss: 'Dann machen wir die Fotos ein andermal.',
  },
  {
    id: 'opa_fjord', from: 'Opa Heinz', who: 'opa', title: 'Schalter am Fjord', ch: [5, 6], site: 'fjord',
    ask: '„Zwölf Kreise und ein Wasserfall. Ein Monat ohne Kreis über 100 Prozent, dann komm ich gucken.“',
    goal: '30 Tage kein Kreis über 100 %', kind: 'load', n: 30, days: 60, reward: { pts: 1, rel: { opa: 1 } },
    yes: 'Ich such schon mal meine dicke Jacke.', no: 'Dann guck ich mir den Wasserfall auf Fotos an.',
    done: 'Jetzt will ich den Wasserfall auch mal hören, Junge.', miss: 'Der Wasserfall läuft uns ja nicht weg, Junge.',
  },
];
export const JOB = Object.fromEntries(JOBS.map((j) => [j.id, j]));
