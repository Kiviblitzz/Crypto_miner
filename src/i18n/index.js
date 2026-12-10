// Sprachen. Deutsch ist die Quelle: Der Schlüssel jedes Textes ist der deutsche Text selbst (wie gettext).
//   T`Hallo ${name}`          → Übersetzung von „Hallo {0}“, Platzhalter in der Reihenfolge der ${…}
//   t('Hallo {name}', { name }) → benannte Platzhalter
//   tn(n, 'ein Tag', '{n} Tage') → Mehrzahl; Übersetzung als { one, few, many, other } (Intl.PluralRules) oder als Text
// Reihenfolge: gewählte Sprache → Englisch → Deutsch. Fehlt eine Übersetzung, steht nie etwas Leeres da.
// Die Sprache gilt ab dem Start; Umschalten lädt das Spiel neu (viele Texte entstehen beim Laden der Daten).
// Erste Sprache: aus den Einstellungen, sonst aus der Systemsprache (navigator.language), sonst Englisch.
// Wörterbücher: src/i18n/<id>.js mit `export default { 'deutscher Text': 'Übersetzung', … }` (läuft im Browser und in Node).
import { platform } from '../platform.js';
import en from './en.js';
import fr from './fr.js';
import nl from './nl.js';
import es from './es.js';
import ptBR from './pt-BR.js';
import ru from './ru.js';
import zhHans from './zh-Hans.js';

// [id, Name in der eigenen Sprache, Locale für Zahlen und Daten]
export const LANGS = [
  ['de', 'Deutsch', 'de-DE'],
  ['en', 'English', 'en-US'],
  ['fr', 'Français', 'fr-FR'],
  ['nl', 'Nederlands', 'nl-NL'],
  ['es', 'Español', 'es-ES'],
  ['pt-BR', 'Português (Brasil)', 'pt-BR'],
  ['ru', 'Русский', 'ru-RU'],
  ['zh-Hans', '简体中文', 'zh-CN'],
];
const DICTS = { en, fr, nl, es, 'pt-BR': ptBR, ru, 'zh-Hans': zhHans };
const IDS = LANGS.map((l) => l[0]);

// Systemsprache → unsere Sprache (de-AT → de, pt-PT → pt-BR, zh-CN/zh-SG → zh-Hans; zh-TW bleibt Englisch)
export function fromSystem(tag) {
  const t = String(tag || '').toLowerCase();
  if (!t) return 'en';
  if (t.startsWith('zh')) return /hant|tw|hk|mo/.test(t) ? 'en' : 'zh-Hans';
  if (t.startsWith('pt')) return 'pt-BR';
  const base = t.split('-')[0];
  return IDS.includes(base) ? base : 'en';
}

function startLang() {
  try { // Tests und Links: ?lang=xx gewinnt
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') : null;
    if (q && IDS.includes(q)) return q;
  } catch (e) { /* egal */ }
  try { const s = JSON.parse(platform.read('settings') || 'null'); if (s && IDS.includes(s.lang)) return s.lang; } catch (e) { /* egal */ }
  try { return fromSystem(typeof navigator !== 'undefined' ? navigator.language : ''); } catch (e) { return 'de'; }
}

export let LANG = startLang();
export let LOC = (LANGS.find((l) => l[0] === LANG) || LANGS[0])[2];
let D = DICTS[LANG] || null, EN = LANG === 'de' ? null : en;
let PR = new Intl.PluralRules(LOC);

// Nur für Tests und Werkzeuge (z. B. Store-Bilder): Sprache ohne Neuladen setzen. Schon gebaute Texte bleiben, wie sie sind.
export function setLangForTools(id) {
  if (!IDS.includes(id)) return;
  LANG = id; LOC = (LANGS.find((l) => l[0] === id) || LANGS[0])[2];
  D = DICTS[id] || null; EN = id === 'de' ? null : en; PR = new Intl.PluralRules(LOC);
}

const look = (key) => (D && D[key] != null ? D[key] : EN && EN[key] != null ? EN[key] : null);
const fill = (s, vals) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vals && vals[k] != null ? vals[k] : m));

// Schlüssel eines T``-Textes: die festen Teile, verbunden mit {0}, {1} …
export const keyOf = (strings) => strings.reduce((a, s, i) => (i ? `${a}{${i - 1}}${s}` : s), '');

export function T(strings, ...vals) {
  if (LANG === 'de') return strings.reduce((a, s, i) => (i ? a + vals[i - 1] + s : s), '');
  const tr = look(keyOf(strings));
  if (tr == null) return strings.reduce((a, s, i) => (i ? a + vals[i - 1] + s : s), '');
  return fill(tr, vals);
}

export function t(text, vals) {
  if (LANG === 'de') return vals ? fill(text, vals) : text;
  const tr = look(text);
  return fill(tr == null ? text : tr, vals);
}

// Mehrzahl. Schlüssel ist die Mehrzahl-Form („{n} Tage“); die Einzahl wird mit übersetzt (Objekt).
export function tn(n, one, other, vals) {
  const v = { n, ...(vals || {}) };
  if (LANG === 'de') return fill(n === 1 ? one : other, v);
  const tr = look(other);
  if (tr == null) return fill(n === 1 ? one : other, v);
  if (typeof tr === 'string') return fill(tr, v);
  const cat = PR.select(n);
  return fill(tr[cat] ?? tr.other ?? other, v);
}

// Zahlen nach Sprache (Dezimal- und Tausendertrennung). Währungszeichen setzt money().
export const num = (v, d = 0, opt) => Number(v).toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d, ...(opt || {}) });
// „1.234 $“ (de, fr, nl, es, ru) · „$1,234“ (en, zh) · „US$ 1.234“ (pt-BR); neg mit echtem Minus vorne
const PREFIX = { en: '$', 'zh-Hans': '$', 'pt-BR': 'US$ ' };
export function money(text, neg = false) {
  const p = PREFIX[LANG];
  const body = p ? p + text : `${text} $`;
  return neg ? `−${body}` : body;
}
// Monat und Jahr („Juli 2017“ / „July 2017“), Datum kurz
export const monthYear = (date) => new Intl.DateTimeFormat(LOC, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
export const dateShort = (date, opt) => new Intl.DateTimeFormat(LOC, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC', ...(opt || {}) }).format(date);
