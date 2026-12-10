// Fähigkeiten „Einkauf“ – Spiellogik als Methoden für Game (Object.assign(Game.prototype, EINKAUF_METHODS) in game.js).
// Daten: src/data/einkauf.js · Shop-Teile: src/ui/einkauf.js · Mini-Spiel „bausatz“: src/ui/minigame.js
//   Lager und Logistik (Nr. 19): orderRoom() zählt lagerCap() mit (Kellerabteil + Hochregale) – der Bestand s.unpacked darf über die freien Plätze wachsen.
//     Ohne Paket-Modus: „Ins Lager“ (lagerBuy) auf vollen Geräte- und Regal-Karten. Gelöscht wird nie etwas: Was nicht passt, wartet im Bestand.
//   Vorbestellen (Nr. 24): s.ek.pre = [{ id, n, day, due, price, late }] · Listenpreis ohne Graumarkt-Aufschlag, Lieferung nach 45–120 Tagen (einmal +30 mit Nachricht)
//   Gebrauchtmarkt (Nr. 25): s.ek.used = { wk, list } · jede Woche neue Angebote (fest je Spielstand: s.ek.seed). Gekauftes trägt used: { born, cond, hp, dust } bis zum
//     Aufstellen (placeStock → usedApply): o.bought = born (Alter zählt in wear), A frisch gewartet, C defekt (o.wreck: ohne Löten/Hashboard-Reparatur teurer, bis repariert).
//   Serienbau (Nr. 26): s.ek.tpl = [{ type, mobo, cpu, psu, gpu, n }] · bis zu 5 Vorlagen, Bestellung ×n als Bausätze in einem Paket (montieren bleibt Handarbeit)
//   FPGA-Bausatz (Nr. 22): Bestand-Einträge mit fkit (Bestell-Nummer) und fsave (Ersparnis je Board) – erst nach dem Löten (fkitDone) aufstellbar.
// Läuft auch im Langlauf (Node, ohne DOM). Ohne die Fähigkeiten ändert sich nichts.
import { PLACEABLE, PLACEABLES, PART, PARTS } from '../data/hardware.js';
import { UPGRADES, FACILITY } from '../data/world.js';
import { SKILL, REPAIR } from '../data/skills.js';
import { toDay } from '../data/history.js';
import { keyLabel as K } from '../keys.js';
import { T, tn, dateShort } from '../i18n/index.js';
import { LAGER, PRE, MAKER, USED, GLUTS, GLUT_FROM, SERIE, FKIT } from '../data/einkauf.js';

const learnWhy = (id) => T`Erst „${SKILL[id]?.name || id}“ lernen (${K('skills')})`;
const copy = (o) => JSON.parse(JSON.stringify(o));
const dateOf = (day) => dateShort(new Date(day * 864e5));
const emptyParts = () => ({ mobo: null, cpu: null, psu: null, gpus: [] });
const COND = ['A', 'B', 'C'];
// Zufall je Spielstand und Woche (mulberry32): Neuladen würfelt die Angebote nicht neu
function rng(seed, k) {
  let a = (seed ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Eigener Wurf je Angebot, damit Geräteauswahl und Wochenpreise dieselben bleiben.
function usedDetails(seed, wk, oid, cond) {
  const R = rng(seed ^ Math.imul(oid, 0x85ebca6b), wk);
  const roll = ([lo, hi]) => lo + Math.floor(R() * (hi - lo + 1));
  const band = USED.cond[cond] || USED.cond.B;
  return { hp: roll(band.hp), dust: roll(band.dust) / 100, seller: USED.sellers[Math.floor(R() * USED.sellers.length)] };
}

export function ekEmpty(seed = 1 + Math.floor(Math.random() * 2e9)) { return { pre: [], preM: { m: '', n: 0 }, used: { wk: -1, list: [] }, tpl: [], glut: {}, wreck: [], kid: 0, seed }; }

// Laden: Standardwerte für alte Stände, Kaputtes aussortieren. Bezahlte Vorbestellungen gehen nie verloren (unbekanntes Gerät: Geld zurück).
export function migrateEinkauf(s) {
  const d = ekEmpty(s.day || 1); if (!s.ek || typeof s.ek !== 'object' || Array.isArray(s.ek)) s.ek = d;
  const e = s.ek;
  for (const k of Object.keys(d)) if (e[k] == null || typeof e[k] !== typeof d[k] || Array.isArray(e[k]) !== Array.isArray(d[k])) e[k] = d[k];
  const pre = [];
  for (const p of e.pre) {
    if (!p || typeof p !== 'object') continue; const n = Math.max(1, Math.round(+p.n || 1)), price = Math.max(0, +p.price || 0);
    if (!PLACEABLE[p.id]) { s.cash = (+s.cash || 0) + price * n; continue; }
    pre.push({ id: p.id, n, day: +p.day || 0, due: Number.isFinite(+p.due) ? Math.round(+p.due) : (s.day || 1) + 1, price, late: p.late ? 1 : 0 });
  }
  e.pre = pre;
  if (typeof e.preM.m !== 'string' || !Number.isFinite(e.preM.n)) e.preM = d.preM;
  const okId = (id) => id == null || !!PART[id];
  e.tpl = e.tpl.filter((c) => c && PLACEABLE[c.type]?.kind === 'rig' && okId(c.mobo) && okId(c.cpu) && okId(c.psu) && okId(c.gpu)).slice(0, SERIE.max).map((c) => ({ type: c.type, mobo: c.mobo || null, cpu: c.cpu || null, psu: c.psu || null, gpu: c.gpu || null, n: Math.max(0, Math.round(+c.n || 0)) }));
  if (!Number.isFinite(e.used.wk) || !Array.isArray(e.used.list) || e.used.list.some((x) => !x || !PLACEABLE[x.type] || (x.parts && !x.parts.gpus))) e.used = d.used; // Angebote sind kein Besitz: im Zweifel neu würfeln
  e.wreck = e.wreck.filter(Number.isFinite);
  e.kid = Math.max(0, Math.round(+e.kid || 0)); e.seed = Math.max(0, Math.round(+e.seed || 0)) || d.seed;
  for (const x of e.used.list) {
    if (x.hp != null && x.dust != null && x.seller != null) continue;
    const details = usedDetails(e.seed, e.used.wk, x.oid, x.cond);
    x.hp ??= details.hp; x.dust ??= details.dust; x.seller ??= details.seller;
  }
  return e;
}

export const EINKAUF_METHODS = {
  ekS() { return (this.s.ek ||= ekEmpty()); },

  // ---------- Lager und Logistik (Nr. 19) ----------
  // Wo der Vorrat liegt: Kellerabteil (solange der Keller ein Standort ist) und Hochregale (Ausbau je Standort)
  lagerSpots() {
    if (!this.knows('lager')) return [];
    const live = this.liveSites(), out = [];
    if (live.includes('keller')) out.push({ fid: 'keller', name: T`Kellerabteil`, cap: LAGER.keller });
    for (const fid of live) for (const u of UPGRADES[fid] || []) if (u.store && this.upActive(fid, u)) out.push({ fid, name: T`Hochregal ${FACILITY[fid]?.short || fid}`, cap: u.store });
    return out;
  },
  lagerCap() { if (!this.s?.sk?.known?.lager) return 0; let n = 0; for (const x of this.lagerSpots()) n += x.cap; return n; },
  // Stück im Lager: was bestellt, unterwegs oder ausgepackt ist und gerade keinen freien Stellplatz hätte
  lagerUsed() { let free = 0; for (const id of this.liveSites()) free += this.slotsFree(id, null); return Math.max(0, this.pendingSlots() - free); },
  lagerFree() { return Math.max(0, this.lagerCap() - this.lagerUsed()); },
  lagerWhy(def) { if (!this.knows('lager')) return learnWhy('lager'); return this.orderWhy(def); },
  // „Ins Lager“ (ohne Paket-Modus): kaufen, ohne aufzustellen – liegt dann im Bestand „zum Aufstellen“
  lagerBuy(type) {
    const def = PLACEABLE[type]; if (!def || this.lagerWhy(def)) return null;
    const s = this.s, p = this.itemPrice(def), e = { type, coin: 'auto' };
    if (def.kind === 'rig') e.parts = emptyParts(); if (def.kind === 'holder') e.items = [];
    s.cash -= p; s.stats.spentHW += p; this.stockUse(def, 1); this.stockAdd(e); this.addXp('hw', 3, true);
    this.dayUpdate(true); this.emit('unpacked'); return e;
  },
  lagerFullWhy() { return this.knows('lager') ? T`Kein Platz mehr – Stellplätze und Lager sind voll` : ''; },

  // ---------- Vorbestellen beim Hersteller (Nr. 24) ----------
  preOk(def, day = this.s.day) { return !!def?.stock?.mult && def.stock.mult > 1 && day < toDay(def.stock.until) && this.available(def, day); },
  preDevs() { return PLACEABLES.filter((d) => this.preOk(d)); },
  preLeft() { const e = this.ekS(), m = this.monthKey(this.s.day); return Math.max(0, PRE.month - (e.preM.m === m ? e.preM.n : 0)); },
  prePrice(def) { return Math.max(1, Math.round(this.itemPrice(def) / (def.stock?.mult || 1))); },
  preWhy(def) {
    if (!this.knows('vorbestellen')) return learnWhy('vorbestellen');
    if (!this.preOk(def)) return T`Nur bei knappen Geräten`;
    if (!this.orderRoomOk(def)) return this.lagerFullWhy() || T`Kein Platz mehr – erst etwas aufstellen`; // offene Vorbestellungen zählen in pendingSlots mit
    if (this.preLeft() < 1) return T`Diesen Monat schon ${PRE.month} vorbestellt – ab ${dateOf(this.stockNext())} wieder`;
    if (!this.canAfford(this.prePrice(def))) return T`Nicht genug Geld`;
    return '';
  },
  preOrder(type, rnd = Math.random) {
    const def = PLACEABLE[type]; if (this.preWhy(def)) return null;
    const s = this.s, e = this.ekS(), p = this.prePrice(def), [a, b] = PRE.days, m = this.monthKey(s.day);
    let x = e.pre.find((q) => q.id === type && q.day === s.day && q.price === p && !q.late); // am selben Tag: dieselbe Charge, ein Liefertag
    if (x) x.n++; else e.pre.push((x = { id: type, n: 1, day: s.day, due: s.day + a + Math.floor(rnd() * (b - a + 1)), price: p, late: 0 }));
    s.cash -= p; s.stats.spentHW += p; if (e.preM.m !== m) e.preM = { m, n: 0 }; e.preM.n++;
    this.addXp('trade', 5, true); this.dayUpdate(true); this.emit('orders'); return x;
  },
  preValue() { let v = 0; for (const p of this.s.ek?.pre || []) { const d = PLACEABLE[p.id]; if (d) v += this.itemPrice(d) * 0.5 * p.n; } return v; },
  // Liefertag: 10 % Verzug (einmal, mit Nachricht), sonst Paket vor die Tür (Paket-Modus) bzw. in den Bestand
  preDay(day = this.s.day, rnd = Math.random) {
    const s = this.s, e = s.ek; if (!e?.pre?.length) return 0;
    const got = {};
    for (const p of e.pre.filter((x) => x.due <= day)) {
      const d = PLACEABLE[p.id];
      if (!p.late && rnd() < PRE.late) { p.late = 1; p.due += PRE.lateDays; this.pushMsg({ from: MAKER[p.id] || T`Hersteller`, text: T`Sorry, Lieferverzug: Deine Vorbestellung (${d.name}) kommt erst am ${dateOf(p.due)}. Die Chips hängen noch in der Fabrik …` }); continue; }
      e.pre.splice(e.pre.indexOf(p), 1); got[p.id] = (got[p.id] || 0) + p.n;
    }
    let n = 0;
    for (const [id, k] of Object.entries(got)) {
      const items = Array.from({ length: k }, () => ({ k: 'place', type: id, coin: 'auto' })); n += k;
      if (this.parcelMode()) { (s.orders ||= []).push({ day, due: day, items }); continue; } // deliverDue legt das Paket gleich danach vor die Tür
      for (const { k: _k, ...x } of items) this.stockAdd(x);
      this.pushMsg({ from: MAKER[id] || T`Hersteller`, text: T`Deine Vorbestellung ist da: ${k}× ${PLACEABLE[id].name}. Steht im Shop unter „Ausgepackt – zum Aufstellen“ (${K('build')}).` });
    }
    if (n) { s.flags.boughtAsic = true; this.emit('unpacked'); this.emit('orders'); }
    return n;
  },

  // ---------- Gebrauchtmarkt (Nr. 25) ----------
  glutNow(day = this.s.day) { return GLUTS.find((x) => day >= toDay(x.from) && day <= toDay(x.to)) || null; },
  usedWeek(day = this.s.day) { return Math.floor(day / 7); },
  usedNext(day = this.s.day) { return (this.usedWeek(day) + 1) * 7; },
  usedOffers() { const e = this.ekS(), wk = this.usedWeek(); if (e.used.wk !== wk) e.used = { wk, list: this.usedGen(wk) }; return e.used.list; },
  // Angebote einer Woche: ASIC-Miner und Grafikkarten-Rigs, 1–3 Jahre alt, Zustand A/B/C, Preis als Anteil vom Neupreis
  usedGen(wk) {
    const s = this.s, e = this.ekS(), day = s.day, live = this.liveSites();
    const R = rng(e.seed, wk), gl = this.glutNow(day), [lo, hi] = gl ? gl.n : USED.n, want = lo + Math.floor(R() * (hi - lo + 1));
    const old = (x) => day - x.releaseDay >= USED.age[0] && day - x.releaseDay <= USED.rel, fits = (d) => live.some((id) => this.placeableAllowed(d, id));
    const devs = PLACEABLES.filter((d) => d.kind === 'device' && !d.hydro && old(d) && !this.skillLock(d) && fits(d) && this.itemPrice(d) >= USED.min);
    const gpus = PARTS.filter((p) => p.type === 'gpu' && old(p));
    const frames = PLACEABLES.filter((d) => d.kind === 'rig' && this.available(d) && !this.skillLock(d) && fits(d));
    const out = [];
    for (let i = 0; i < want * 4 && out.length < want; i++) {
      const rig = gpus.length && frames.length && (!devs.length || R() < (gl?.gpu ? 0.85 : 0.4));
      const x = rig ? this.usedRig(R, gpus[Math.floor(R() * gpus.length)], frames[Math.floor(R() * frames.length)]) : devs.length ? { k: 'dev', type: devs[Math.floor(R() * devs.length)].id } : null;
      if (!x) continue;
      const r = R(), c0 = r < USED.cond.A.w ? 'A' : r < USED.cond.A.w + USED.cond.B.w ? 'B' : 'C', cond = c0 === 'C' && x.k === 'dev' && ['fpga', 'usb'].includes(PLACEABLE[x.type].look) ? 'B' : c0, [p0, p1] = USED.cond[cond].p; // FPGA-Boards: nur reparieren lassen – kein C
      const rel = x.k === 'dev' ? PLACEABLE[x.type].releaseDay : PART[x.parts.gpus[0]].releaseDay, maxAge = Math.min(USED.age[1], day - rel);
      const age = USED.age[0] + Math.floor(R() * (maxAge - USED.age[0] + 1));
      const np = x.k === 'dev' ? this.itemPrice(PLACEABLE[x.type]) : x.np; // Neupreis heute (bei knappen Minern mit Graumarkt-Aufschlag – der Gebrauchtmarkt zieht mit)
      const price = Math.max(this.usedFloor(x), Math.round(np * (p0 + R() * (p1 - p0)) * (gl ? gl.mul : 1)));
      const oid = out.length + 1;
      out.push({ oid, k: x.k, type: x.type, parts: x.parts, age, cond, price, np: Math.round(np), ...usedDetails(e.seed, wk, oid, cond) });
    }
    return out;
  },
  // Ein gebrauchtes Rig: Gehäuse von heute, Mainboard mit den meisten Plätzen, günstigste CPU, passendes Netzteil, n gleiche alte Karten
  usedRig(R, gp, frame) {
    const pr = (x) => this.itemPrice(x), mbs = this.partList('mobo'), cpus = [...this.partList('cpu')].sort((a, b) => pr(a) - pr(b)), psus = [...this.partList('psu')].sort((a, b) => a.cap - b.cap);
    if (!mbs.length || !cpus.length || !psus.length) return null;
    const capOf = (m) => Math.min(m.slots, frame.maxGpu), top = Math.max(...mbs.map(capOf)), mb = mbs.filter((m) => capOf(m) === top).sort((a, b) => pr(a) - pr(b))[0];
    const np = this.psuCount({ type: frame.id }); let n = R() < 0.5 ? top : Math.max(1, top - Math.floor(R() * Math.ceil(top / 2)));
    for (; n >= 1; n--) {
      const w = 25 + mb.watt + cpus[0].watt + gp.watt * n, ps = psus.find((x) => x.cap * np >= w); if (!ps) continue;
      const cfg = { type: frame.id, mobo: mb.id, cpu: cpus[0].id, psu: ps.id, gpu: gp.id, n }, st = this.buildStats(cfg, this.s.current, false);
      if (!st.ok) continue;
      return { k: 'rig', type: frame.id, parts: copy(st.parts), np: st.kit };
    }
    return null;
  },
  // Untergrenze: immer etwas über dem, was der Händler fürs selbe Gerät zahlt (sonst kaufen und gleich wieder verkaufen = Geld aus dem Nichts, auch zerlegt in Teile)
  usedFloor(x) { return Math.max(1, Math.ceil(this.objectValue(x.k === 'rig' ? { type: x.type, parts: x.parts } : { type: x.type }) * USED.floor)); },
  usedFind(oid) { return this.usedOffers().find((x) => x.oid === oid) || null; },
  usedRunYears(x) {
    const release = Math.max(PLACEABLE[x.type].releaseDay, PART[x.parts?.gpus[0]]?.releaseDay ?? 0);
    const modelDays = this.ekS().used.wk * 7 - release; // am Wochenanfang, damit die Angabe fest bleibt
    const runDays = x.age * (1 - x.hp / 150); // weniger Verschleiß spricht für weniger Laufzeit
    return Math.max(0, Math.floor(Math.min(modelDays, runDays) / 365));
  },
  usedHaggle(x) {
    if (!this.knows('feilschen') || !this.knows('gebraucht') || !x || x.sold || x.haggled) return null;
    const offers = this.usedOffers(), index = offers.indexOf(x);
    if (index < 0) return null;
    x.haggled = 1;
    const flaw = x.cond === 'C' || x.dust >= 0.4 || this.canReplaceFan(x);
    if (!flaw) {
      const e = this.ekS(), reply = Math.floor(rng(e.seed ^ x.oid, e.used.wk)() * 3);
      if (reply === 1) return T`Preis steht.`;
      if (reply === 2) { offers.splice(index, 1); return T`Dann eben nicht.`; }
    }
    x.price = Math.max(this.usedFloor(x), Math.round(x.price * (flaw ? 0.9 : 0.95)));
    return flaw ? T`Na gut, 10 % runter.` : T`Okay, 5 % runter.`;
  },
  usedWhy(x) {
    if (!this.knows('gebraucht')) return learnWhy('gebraucht');
    const def = PLACEABLE[x?.type]; if (!def) return T`Angebot ist weg`;
    if (x.sold) return T`Schon verkauft`;
    if (!this.orderRoomOk(def)) return this.lagerFullWhy() || T`Kein Platz mehr – erst etwas aufstellen`;
    if (!this.canAfford(x.price)) return T`Nicht genug Geld`;
    return '';
  },
  // Kaufen: im Paket-Modus als Paket (morgen vor der Tür), sonst gleich in den Bestand „zum Aufstellen“
  usedBuy(oid) {
    const x = this.usedFind(oid); if (this.usedWhy(x)) return null;
    const s = this.s, it = { k: 'place', type: x.type, coin: 'auto', used: { born: s.day - x.age, cond: x.cond, hp: x.hp, dust: x.dust } };
    if (x.parts) { it.parts = copy(x.parts); it.ready = true; }
    x.sold = 1;
    if (this.parcelMode()) this.orderAdd([it], x.price);
    else { s.cash -= x.price; s.stats.spentHW += x.price; const { k, ...e } = it; this.stockAdd(e); this.dayUpdate(true); this.emit('unpacked'); }
    if (PLACEABLE[x.type].kind === 'device' && PLACEABLE[x.type].look !== 'fpga' && PLACEABLE[x.type].look !== 'usb') s.flags.boughtAsic = true;
    this.addXp('trade', 5, true); return it;
  },
  // Beim Aufstellen (placeStock): Alter zählt beim Verschleiß, A frisch gewartet, C defekt (Rig: Kondensator, Miner: Hashboard)
  usedApply(o, e) {
    const u = e?.used; if (!u) return;
    o.bought = Math.min(Number.isFinite(o.bought) ? o.bought : this.s.day, Number.isFinite(u.born) ? u.born : this.s.day); o.used = COND.includes(u.cond) ? u.cond : 'B';
    const details = u.hp == null || u.dust == null ? usedDetails(this.ekS().seed, o.bought, 0, o.used) : u; // alter Karton ohne Zustandswerte
    o.hp = u.hp ?? details.hp; o.dust = u.dust ?? details.dust;
    if (o.used === 'A') o.serv = this.s.day;
    if (o.used === 'C') { o.broken = true; if (o.parts) o.defect = 'loet'; o.wreck = 1; this.ekS().wreck.push(o.uid); }
  },
  // C-Ware bis zur ersten Reparatur: ohne die passende Fähigkeit (Löten bzw. Hashboard-Reparatur) wreck-mal so teuer – reparieren lassen wie selbst probieren
  wreckMul(o) { if (!o?.wreck || !o.broken) return 1; const k = this.repairKind?.(o); return k && REPAIR[k] && this.knows(REPAIR[k].sk) ? 1 : USED.wreck; },

  // ---------- Serienbau und Vorlagen (Nr. 26) ----------
  tplList() { return this.s.ek?.tpl || []; },
  tplSame(a, b) { return a.type === b.type && a.mobo === b.mobo && a.cpu === b.cpu && a.psu === b.psu && a.gpu === b.gpu && (a.n || 0) === (b.n || 0); },
  tplWhySave(cfg) {
    if (!this.knows('serie')) return learnWhy('serie');
    if (PLACEABLE[cfg?.type]?.kind !== 'rig') return T`Nur für Rigs`;
    const c = this.tplNorm(cfg); if (this.tplList().some((x) => this.tplSame(x, c))) return T`Die Vorlage gibt es schon`;
    if (this.tplList().length >= SERIE.max) return T`Schon ${SERIE.max} Vorlagen – erst eine löschen`;
    return '';
  },
  tplNorm(cfg) { const n = this.buildParts(cfg).gpus.length; return { type: cfg.type, mobo: cfg.mobo || null, cpu: cfg.cpu || null, psu: cfg.psu || null, gpu: n ? cfg.gpu || null : null, n }; },
  tplSave(cfg) { const why = this.tplWhySave(cfg); if (why) return why; this.ekS().tpl.push(this.tplNorm(cfg)); this.emit('orders'); return ''; },
  tplDel(i) { const L = this.ekS().tpl; if (!L[i]) return false; L.splice(i, 1); this.emit('orders'); return true; },
  tplWhy(c, n = 1) {
    if (!this.knows('serie')) return learnWhy('serie');
    if (!c) return T`Vorlage fehlt`;
    const blk = this.buildBlocked(c); if (blk) return T`${blk} gibt es nicht mehr`;
    const def = PLACEABLE[c.type], lk = this.skillLock(def); if (lk) return lk;
    const st = this.buildStats(c, this.s.current, false); if (!st.ok) return st.why;
    if (this.orderRoom(def) < n) return this.orderRoom(def) < 1 ? this.lagerFullWhy() || T`Kein Platz mehr – erst etwas aufstellen` : tn(Math.max(0, this.orderRoom(def)), 'Nur noch {n} Platz frei', 'Nur noch {n} Plätze frei');
    if (!this.canAfford(st.price * n)) return T`Nicht genug Geld`;
    return '';
  },
  // ×n als Bausätze: Gehäuse mit Einbauplan (kit) und alle Teile – im Paket-Modus ein Paket, sonst gleich in Bestand und Lager
  tplOrder(i, n = 1) {
    const c = this.tplList()[i]; if (!(n >= 1) || this.tplWhy(c, n)) return null;
    const s = this.s, st = this.buildStats(c, s.current, false), p = st.parts, total = st.price * n, items = [], parts = {};
    for (let k = 0; k < n; k++) items.push({ k: 'place', type: c.type, parts: emptyParts(), kit: copy(p) });
    for (const id of [p.mobo, p.cpu, ...p.gpus]) if (id) parts[id] = (parts[id] || 0) + n;
    if (p.psu) parts[p.psu] = (parts[p.psu] || 0) + st.np * n;
    for (const [id, k] of Object.entries(parts)) items.push({ k: 'part', id, n: k });
    if (this.parcelMode()) this.orderAdd(items, total);
    else {
      s.cash -= total; s.stats.spentHW += total;
      for (const it of items) { if (it.k === 'part') { this.bagAdd(it.id, it.n); this.freshAdd(it.id, it.n); } else { const { k, ...e } = it; this.stockAdd(e); } }
      this.learned?.('build'); this.dayUpdate(true); this.emit('unpacked'); this.emit('bag');
    }
    this.addXp('hw', 3 * n, true); return { n, price: total, st };
  },

  // ---------- FPGA-Bausatz löten (Nr. 22) ----------
  fkitOk(def) { return def?.kind === 'device' && def.look === 'fpga'; },
  fkitPrice(def) { return Math.max(1, Math.round(this.itemPrice(def) * (1 - FKIT.off))); },
  fkitWhy(def, n = 1) {
    if (!this.knows('fpgakit')) return learnWhy('fpgakit');
    if (!this.fkitOk(def) || !this.available(def)) return T`Gibt es nicht als Bausatz`;
    const lk = this.skillLock(def); if (lk) return lk;
    if (this.orderRoom(def) < n) return this.orderRoom(def) < 1 ? this.lagerFullWhy() || T`Kein Platz mehr – erst etwas aufstellen` : tn(Math.max(0, this.orderRoom(def)), 'Nur noch {n} Platz frei', 'Nur noch {n} Plätze frei');
    if (!this.canAfford(this.fkitPrice(def) * n)) return T`Nicht genug Geld`;
    return '';
  },
  // Bestellen: n Boards als ein Bausatz (eine Lötrunde). Paket-Modus: Paket, sonst gleich in den Bestand
  fkitOrder(type, n = 1) {
    const def = PLACEABLE[type]; if (!(n >= 1) || this.fkitWhy(def, n)) return null;
    const s = this.s, e = this.ekS(), kid = 'k' + ++e.kid, p = this.fkitPrice(def), save = Math.max(0, this.itemPrice(def) - p), total = p * n;
    const items = Array.from({ length: n }, () => ({ k: 'place', type, coin: 'auto', fkit: kid, fsave: save }));
    if (this.parcelMode()) this.orderAdd(items, total);
    else { s.cash -= total; s.stats.spentHW += total; for (const { k, ...x } of items) this.stockAdd(x); this.dayUpdate(true); this.emit('unpacked'); }
    this.addXp('hw', 2 * n, true); return { kid, n, price: total, save: save * n };
  },
  // Bausätze im Bestand (ausgepackt): [{ kid, type, n, save }]
  fkitOpen() { const m = new Map(); for (const e of this.s.unpacked || []) if (e.fkit) { const g = m.get(e.fkit) || { kid: e.fkit, type: e.type, n: 0, save: 0 }; g.n++; g.save += e.fsave || 0; m.set(e.fkit, g); } return [...m.values()]; },
  fkitPayCost(kid) { return Math.round((this.s.unpacked || []).filter((e) => e.fkit === kid).reduce((a, e) => a + (e.fsave || 0), 0)); },
  // Fertig: selbst gelötet (Mini-Spiel geschafft) oder löten lassen (kostet die Ersparnis) – danach normale Boards im Bestand
  fkitDone(kid, how = 'self') {
    const list = (this.s.unpacked || []).filter((e) => e.fkit === kid); if (!list.length) return false;
    if (how === 'pay') { const c = this.fkitPayCost(kid); if (!this.canAfford(c)) return false; this.s.cash -= c; this.s.stats.spentHW += c; }
    for (const e of list) { delete e.fkit; delete e.fsave; }
    if (how === 'self') this.addXp('hw', 15 + 5 * list.length);
    this.dayUpdate(true); this.emit('unpacked'); return true;
  },

  // ---------- Bestand, Pakete, Tageslauf ----------
  // Paketaufschrift: FPGA-Bausatz bzw. ein einzelnes gebrauchtes Gerät
  ekLabel(items) {
    const f = items.filter((it) => it.k === 'place' && it.fkit); if (f.length && f.length === items.length) return T`FPGA-Bausatz`;
    const u = items.length === 1 && items[0].k === 'place' && items[0].used && PLACEABLE[items[0].type]; if (!u) return '';
    return T`${u.id === 'tower' ? T`Mining-PC` : u.short || u.name.replace(/\s*\(.*\)/, '')} (gebraucht)`;
  },
  ekStockName(e) {
    const d = PLACEABLE[e.type]; if (!d) return T`Gerät`;
    const base = d.kind === 'rig' && d.id === 'tower' ? T`Mining-PC` : d.name;
    if (e.fkit) return T`${base} – Bausatz (erst löten)`;
    return T`${base} (gebraucht, Zustand ${e.used?.cond || 'B'})`;
  },
  ekDay(day = this.s.day) {
    const e = this.s.ek || (this.knows('gebraucht') ? this.ekS() : null); if (!e) return;
    this.preDay(day);
    if (e.wreck?.length) e.wreck = e.wreck.filter((uid) => { const o = this.findObj(uid); if (o && !o.broken) { delete o.wreck; return false; } return !!o; });
    if (this.knows('gebraucht')) { const gl = this.glutNow(day); if (gl && !e.glut[gl.id]) { e.glut[gl.id] = day; this.pushMsg({ from: GLUT_FROM, text: gl.msg }); } }
  },
};
