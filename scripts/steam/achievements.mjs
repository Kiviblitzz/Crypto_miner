// Steam-Erfolge aus den Spieldaten: schreibt steam/achievements.json (Vorlage zum Eintragen in Steamworks).
// Quelle ist src/data/achievements.js – nichts hier erfinden, nur übersetzen. Erfolge mit legacy: true fehlen
// (nicht mehr erreichbar). API-Name = ACH_ + Spiel-ID in Großbuchstaben; genau so meldet ihn das Spiel an Steam
// (src/main.js → electron/steam.cjs). Die Symbole (256 × 256, farbig und grau) baut scripts/steam/compose.mjs.
//
//   node scripts/steam/achievements.mjs          Datei neu schreiben
//   node scripts/steam/achievements.mjs --check  nur prüfen, ob die Datei zu den Spieldaten passt (Exit 1, wenn nicht)
//
// Englisch: zuerst aus src/i18n/en.js (Schlüssel = deutscher Text), sonst aus EN unten. Weitere Sprachen
// (fr, nl, es, pt-BR, ru, zh-Hans) kommen automatisch dazu, sobald die Wörterbücher die Texte enthalten.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACHIEVEMENTS } from '../../src/data/achievements.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'steam', 'achievements.json');

export const apiName = (id) => `ACH_${String(id).toUpperCase()}`;

// Steam-Sprachkennung je Spielsprache (Steamworks: „API language code“)
const STEAM_LANG = { de: 'german', en: 'english', fr: 'french', nl: 'dutch', es: 'spanish', 'pt-BR': 'brazilian', ru: 'russian', 'zh-Hans': 'schinese' };

// Englische Texte, solange src/i18n/en.js sie nicht hat: [Name, Beschreibung]
const EN = {
  firstsale: ['Hello World', 'Sold your first Bitcoin.'],
  milk: ['Milkman', 'Five milk-crate rigs set up at the same time.'],
  selfmade: ['Built It Myself', 'Assembled ten kits with your own hands.'],
  regular: ['Regular', 'Became "best customer" at Kemal\'s or Jonas\'s.'],
  cold: ['Shoebox', 'Put coins into a cold wallet.'],
  opa: ['Grandpa Was Right', 'Blew the fuse three times.'],
  sauna: ['Sauna Club', 'One of your sites got hotter than 40 °C.'],
  pizza: ['Pizza Day', 'Paid for a pizza with Bitcoin.'],
  pizzarich: ['Most Expensive Pizza', 'Your pizza Bitcoin are now worth over $100,000.'],
  payback: ['A Matter of Honour', 'Paid back Dad\'s moving loan to the last cent.'],
  diamond: ['Diamond Paws', 'Didn\'t sell in June 2011 – and still had 50 BTC at the end of 2013.'],
  early: ['Early Bird', 'Bought an ASIC miner before 1 July 2013.'],
  coolhead: ['Cool Head', 'Got through the GoxBank collapse without losing a coin.'],
  muchwow: ['Much Wow', 'Mined 100,000 Dogecoin.'],
  eth: ['World Computer', 'Mined your first Ethereum.'],
  blackzero: ['Out of the Red', 'Not a single day in the red until the end of 2015.'],
  winter15: ['Wintered Through', 'Closed the year 2015 with a profit.'],
  tinker: ['Tinkerer', 'Unlocked five skills.'],
  loetmeister: ['Solder Master', 'Ten clean repairs soldered yourself.'],
  kraltorn: ['Not Interested', 'Tore up Kral\'s business card in front of him.'],
  ice18: ['Ice Age', 'Closed the year 2018 with a profit.'],
  master: ['Master Craftsman', 'Learned every skill in one branch.'],
  sun: ['Child of the Sun', '1 MWp of solar on your roofs.'],
  onepct: ['One Percent', '1 % of the global Bitcoin hashrate in the ASIC era (from 2015).'],
  prodigal: ['Pretzels to Welcome You', 'Deniz came back from MONOLITH.'],
  notforsale: ['Not for Sale', 'Turned down Kral\'s takeover offer.'],
  halv4: ['Four Halvings', 'Had miners running through four halvings.'],
  merge: ['After the Merge', 'Kept mining with graphics cards after the Ethereum Merge.'],
  twice: ['Lucky Twice', 'Got through the FXT collapse without a loss, too.'],
  family: ['Family Ties', 'Dad, Mum, Grandpa and Deniz – all at level 3.'],
  allsites: ['Six Sites', 'Unlocked all six sites.'],
  bn1: ['Nine Zeros', 'Your first billion.'],
  goliath: ['Goliath', 'Overtook MONOLITH.'],
  prodigy: ['Ahead of Schedule', 'Overtook MONOLITH before 2022.'],
  ai: ['Second Pillar', 'Rented out space to an AI company.'],
  treasure: ['Treasure Hunter', 'Found every keepsake.'],
  talker: ['Family Person', 'Talked to three people from your family.'],
  oldbox: ['The Old Box', 'Your very first PC is still standing in 2026 – and switched on.'],
};

// Symbol je Erfolg (Emoji, gerendert mit Noto Color Emoji in compose.mjs)
export const ICON = {
  firstsale: '💸', milk: '🥛', selfmade: '🪛', regular: '🛒', cold: '📦', opa: '⚡', sauna: '🌡️', pizza: '🍕', pizzarich: '💰',
  payback: '🤝', diamond: '💎', early: '🐦', coolhead: '🧊', muchwow: '🐕', eth: '🌐', blackzero: '📈', winter15: '❄️', tinker: '💡',
  loetmeister: '🔥', kraltorn: '✂️', ice18: '🥶', master: '🎓', sun: '☀️', onepct: '🌍', prodigal: '🥨', notforsale: '🚫', halv4: '➗',
  merge: '🔀', twice: '🍀', family: '🏠', allsites: '🗺️', bn1: '🏦', goliath: '🏹', prodigy: '🚀', ai: '🤖', treasure: '🧭', talker: '💬',
  oldbox: '🖥️',
};

async function dicts() {
  const out = {};
  for (const id of Object.keys(STEAM_LANG)) {
    if (id === 'de') continue;
    const f = join(ROOT, 'src', 'i18n', `${id}.js`);
    if (!existsSync(f)) continue;
    try { out[id] = (await import(f)).default || {}; } catch { out[id] = {}; }
  }
  return out;
}

export async function build() {
  const D = await dicts();
  const list = ACHIEVEMENTS.filter((a) => !a.legacy);
  const missing = [];
  const items = list.map((a) => {
    const name = { german: a.name }, desc = { german: a.desc };
    for (const [id, steam] of Object.entries(STEAM_LANG)) {
      if (id === 'de') continue;
      const d = D[id] || {};
      const n = typeof d[a.name] === 'string' ? d[a.name] : id === 'en' ? EN[a.id]?.[0] : null;
      const t = typeof d[a.desc] === 'string' ? d[a.desc] : id === 'en' ? EN[a.id]?.[1] : null;
      if (n) name[steam] = n;
      if (t) desc[steam] = t;
      if (id === 'en' && (!n || !t)) missing.push(a.id);
    }
    if (!ICON[a.id]) missing.push(`${a.id} (Symbol)`);
    return {
      apiName: apiName(a.id), gameId: a.id, hidden: !!a.hidden,
      displayName: name, description: desc,
      icon: `assets/achievements/${a.id}.png`, iconGray: `assets/achievements/${a.id}_gray.png`,
    };
  });
  const doc = {
    _note: 'Vorlage für Steamworks → Stats & Achievements. Erzeugt von scripts/steam/achievements.mjs aus src/data/achievements.js – nicht von Hand ändern. hidden = „Hidden until achieved“. Symbole: steam/assets/achievements/ (256×256, Steam verlangt farbig und grau).',
    count: items.length,
    languages: Object.values(STEAM_LANG).filter((l) => items.some((i) => i.displayName[l])),
    achievements: items,
  };
  return { doc, missing };
}

async function main() {
  const { doc, missing } = await build();
  const text = `${JSON.stringify(doc, null, 2)}\n`;
  if (process.argv.includes('--check')) {
    const cur = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
    if (cur !== text) { console.error('steam/achievements.json passt nicht zu den Spieldaten – node scripts/steam/achievements.mjs ausführen.'); process.exit(1); }
    console.log(`steam/achievements.json aktuell (${doc.count} Erfolge).`);
  } else {
    writeFileSync(OUT, text);
    console.log(`steam/achievements.json: ${doc.count} Erfolge (${doc.languages.join(', ')})`);
  }
  if (missing.length) { console.error(`Ohne englischen Text oder Symbol: ${missing.join(', ')} – in scripts/steam/achievements.mjs ergänzen.`); process.exitCode = 1; }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
