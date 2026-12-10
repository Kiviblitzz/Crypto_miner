// Fähigkeiten „Geräte“ (Runde 6b): Pool und Solo (Nr. 20), Rechenleistung vermieten (Nr. 36), Dual-Mining (Nr. 45), Heizungs-Miner für Lindental (Nr. 40).
// Reine Daten, kein DOM. Logik: src/sim/skills_geraete.js · Inspektor und Firmenfenster: src/ui/geraete.js · Knoten im Baum: src/data/skills.js
// Echte Kurse, Hashrate und Difficulty bleiben unberührt. Erfunden (aber plausibel) ist nur die Mietpreis-Kurve.
import { curve } from './history.js';
import { T } from '../i18n/index.js';

// ---------- Pool und Solo (Nr. 20) ----------
// Solo nur für Bitcoin: Chance je Tag = eigener Anteil am Netz × Blöcke am Tag (≈ 144), Belohnung = BTC_REWARD(Tag). Im Mittel genau so viel wie im Pool.
// Gewürfelt wird am Tagesende, fest je Spielstand (s.solo.seed) – Neuladen ändert das Ergebnis nicht.
export const SOLO = { coin: 'BTC' };

// ---------- Rechenleistung vermieten (Nr. 36) ----------
// Ab dem Merge: GPU-Rigs, deren Karten alle mindestens 8 GB haben. Fester Betrag je Karte und Tag (Auslastung schon eingerechnet), Geld statt Coins, Strom läuft weiter.
// usd: $ je 8-GB-Karte und Tag – 2022 wenig, 2023/24 KI-Boom, danach fallend (Größenordnung wie Miet-Marktplätze für Grafikkarten).
// vram: Faktor nach Speicher (größter passender Eintrag zählt) – für KI zählt vor allem der Speicher.
export const RENT = {
  from: '2022-09-15', minVram: 8,
  usd: curve([['2022-09-15', 0.3], ['2022-12-01', 0.45], ['2023-03-01', 0.8], ['2023-07-01', 1.25], ['2024-03-01', 1.6], ['2024-09-01', 1.4],
    ['2025-03-01', 1.1], ['2025-09-01', 0.85], ['2026-06-01', 0.65], ['2026-12-01', 0.55]], { log: false }),
  vram: [[32, 4], [24, 3], [16, 1.8], [12, 1.3], [8, 1]],
};

// ---------- Dual-Mining (Nr. 45) ----------
// Vorbild Claymore Dual Miner (2015–2018): Ethash ist speicherlastig, der Rechenkern hat Luft für einen zweiten Coin.
// Die echten Zweit-Coins (Decred, Siacoin, LBRY) gibt es im Spiel nicht – Partner sind die Coins, die am besten passen:
//   Kaspa (kHeavyHash, ab Nov. 2021): das echte Dual-Paar mit ETH/ETC im Jahr 2022, leichter Rechen-Algorithmus.
//   Monero (CryptoNight, bis zum Wechsel auf RandomX 11/2019): in den Claymore-Jahren der kleine Zweit-Coin, den GPU-Miner nebenbei mitnahmen.
// main: Algorithmus des Haupt-Coins (ETH, nach dem Merge nur noch ETC) · H: Hashrate des Haupt-Coins · P: Strom der Karten · share: Anteil der vollen Hashrate je Partner-Algorithmus
export const DUAL = { from: '2015-08-01', main: 'ethash', H: 0.95, P: 1.12, share: { kheavy: 0.7, cn: 0.4 } };

// ---------- Heizungs-Miner für Lindental (Nr. 40) ----------
// Ab Oktober 2022 (Energiekrise): alte ASIC-Miner (Modell mindestens minAge Tage alt) gehen als Heizung zu Nachbarn.
// months: Heizsaison (0 = Januar) – dann zahlen die Nachbarn den Strom, die Coins gehören dir. Sonst Sommerpause (stehen still) oder zurück, je nach s.lentSummer.
export const HEAT = { from: '2022-10-01', minAge: 3 * 365, months: [10, 11, 0, 1, 2] };
// Nachbarn in Lindental (erfunden): je Nachbar ein Miner
export const NEIGHBORS = [
  { id: 'kowalczyk', name: 'Frau Kowalczyk', get where() { return T`Vorderhaus`; } },
  { id: 'yilmaz', name: 'Familie Yilmaz', get where() { return T`Altbau gegenüber`; } },
  { id: 'petersen', name: 'Herr Petersen', get where() { return T`Gartenlaube`; } },
  { id: 'hartmann', name: 'Frau Dr. Hartmann', get where() { return T`Praxis an der Ecke`; } },
  { id: 'nowak', name: 'Familie Nowak', get where() { return T`Reihenhaus`; } },
  { id: 'martin', name: 'Gemeindehaus St. Martin', get where() { return T`Kirchplatz`; } },
  { id: 'tsv', name: 'TSV Lindental', get where() { return T`Vereinsheim`; } },
  { id: 'albrecht', name: 'Herr Albrecht', get where() { return T`Werkstatt im Hof`; } },
];
export const NEIGHBOR = Object.fromEntries(NEIGHBORS.map((n) => [n.id, n]));

// ---------- Texte der vier Knoten im Baum (src/data/skills.js nimmt sie per Spread, can landet im Tooltip) ----------
export const GERAETE_TXT = {
  pool: {
    desc: T`Am Gerät „Pool“ oder „Solo“ wählen. Der Pool zahlt jeden Tag deinen Anteil. Solo bringt im Schnitt dasselbe, aber in ganzen Blöcken – oder lange gar nichts.`,
    use: T`Inspektor → Pool oder Solo`,
    hint: T`Solo lohnt sich nur, solange dein Anteil am Netz spürbar ist. Ende 2010 ist ein Block 50 BTC wert.`,
    can: T`Du kannst allein auf ganze Blöcke schürfen statt im Pool.`,
  },
  vermieten: {
    desc: T`Betriebsart „Vermieten“ für GPU-Rigs, deren Karten alle mindestens 8 GB haben: KI- und Render-Kunden zahlen einen festen Betrag je Karte und Tag. Geld statt Coins, den Strom zahlst du weiter.`,
    use: T`Inspektor → Schürfen oder vermieten`,
    hint: T`Im Inspektor stehen beide Zahlen nebeneinander. 2023 und 2024 zahlen die KI-Leute am besten.`,
    can: T`Du kannst deine Grafikkarten an KI-Kunden vermieten.`,
  },
  dual: {
    desc: T`An Rigs, die Ethash schürfen (ETH oder ETC), einen zweiten Coin dazunehmen: Der Haupt-Coin verliert 5 % Hashrate, die Karten brauchen 12 % mehr Strom, dafür kommt Monero oder später Kaspa obendrauf. Mit dem Merge endet es für ETH.`,
    use: T`Inspektor → Dual-Mining`,
    hint: T`Lohnt sich, wenn der Strom billig ist und der zweite Coin gerade gut steht.`,
    can: T`Du kannst mit deinen Grafikkarten zwei Coins gleichzeitig schürfen.`,
  },
  heizung: {
    desc: T`Alte ASIC-Miner (ab drei Jahren) zu Nachbarn in Lindental bringen. Von November bis März heizen sie dort, die Nachbarn zahlen den Strom, die Coins gehören dir. Im Sommer stehen sie still oder kommen zurück, wie du willst.`,
    use: T`Inspektor → Zu Nachbarn bringen`,
    hint: T`Besser als verschrotten: Ein alter Miner, der dich nur Strom kostet, verdient im Winter bei Frau Kowalczyk.`,
    can: T`Du kannst alte Miner als Heizung zu den Nachbarn bringen.`,
  },
};
