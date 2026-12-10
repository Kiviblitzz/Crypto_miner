// Fähigkeiten „Geräte“ – Spiellogik als Methoden für Game (Object.assign(Game.prototype, GERAETE_METHODS) in game.js).
// Daten: src/data/geraete.js · Inspektor und Firmenfenster: src/ui/geraete.js
//   Pool und Solo (Nr. 20): o.solo = 1 · Bitcoin-Einheiten schürfen solo; dayRates führt sie im Schnitt (so), advanceDay würfelt ganze Blöcke (s.solo.seed)
//   Vermieten (Nr. 36): o.rent = 1 · Einheit ohne Coin mit rent (Anzahl Karten), rev = Miete in $ – dayRates.m, Gutschrift als Geld (s.stats.rent)
//   Dual-Mining (Nr. 45): o.dual = Coin-ID · Haupt-Einheit (Ethash) × DUAL.H, zweite Einheit u.dual mit eigenem Coin und eigenem Strom
//   Heizungs-Miner (Nr. 40): s.lent = [{ o, who, day, from }] · alte ASICs bei Nachbarn, Nov.–März Coins ohne Strom; s.lentSummer = 'stay' | 'back'
// Eine Ertragsrechnung: analyze() ruft geraeteUnits(), dayRates/mineMark/advanceDay/dailyProfit lesen die Einheiten – Anzeige und Gutschrift sind dieselbe Zahl.
// Läuft auch im Langlauf (Node, ohne DOM).
import { SOLO, RENT, DUAL, HEAT, NEIGHBORS, NEIGHBOR } from '../data/geraete.js';
import { SKILL } from '../data/skills.js';
import { PLACEABLE, PART } from '../data/hardware.js';
import { COIN, COINS } from '../data/coins.js';
import { BTC_REWARD, toDay } from '../data/history.js';
import { keyLabel as K } from '../keys.js';
import { T, tn, num } from '../i18n/index.js';

const RENT_DAY = toDay(RENT.from), DUAL_DAY = toDay(DUAL.from), HEAT_DAY = toDay(HEAT.from);
const learnWhy = (id) => T`Erst „${SKILL[id]?.name || id}“ lernen (${K('skills')})`;
const month = (day) => new Date(day * 864e5).getUTCMonth();
const dom = (day) => new Date(day * 864e5).getUTCDate();
// Blockbelohnung und Summen: 50 · 12,5 · 6,25 · 3,125 BTC (keine überflüssigen Nullen)
export const coinTxt = (v) => num(v, 0, { maximumFractionDigits: v >= 1000 ? 0 : 4 });
const copy = (o) => JSON.parse(JSON.stringify(o));
// Zufall je Spielstand und Tag (fest: Neuladen würfelt nicht neu)
function rand(seed, day, k = 0) {
  let h = (seed ^ Math.imul(day + 1, 0x9e3779b1) ^ Math.imul(k + 7, 0x85ebca77)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
// Blöcke an einem Tag: Poisson mit Mittel lam (ab 30 Normal-Näherung) – im Mittel genau so viel wie im Pool
function poisson(lam, u, u2) {
  if (!(lam > 0)) return 0;
  if (lam > 30) { const z = Math.sqrt(-2 * Math.log(Math.max(1e-12, u))) * Math.cos(2 * Math.PI * u2); return Math.max(0, Math.round(lam + Math.sqrt(lam) * z)); }
  let k = 0, p = Math.exp(-lam), c = p;
  while (u > c && k < 200) { k++; p *= lam / k; c += p; }
  return k;
}
const mining = (o) => { const k = PLACEABLE[o?.type]?.kind; return k === 'rig' || k === 'device' || k === 'holder'; };

export const GERAETE_METHODS = {
  // ---------- Haken in analyze() nach der Coin-Wahl (vor dem Auto-Betrieb) ----------
  geraeteUnits(o, r, day, facId) {
    if (!r.units.length) return;
    if (o.rent && !this.rentWhy(o, day)) { this.rentApply(o, r, day); return; } // Vermieten ersetzt das Schürfen
    if (o.dual) this.dualApply(o, r, day, facId);
    if (o.solo && this.knows('pool')) for (const u of r.units) if (u.coin === SOLO.coin) u.solo = true;
  },
  // Ertrag einer Einheit wie im Shop und in der Gutschrift (revenueNow: Netz von morgen, Kurs von heute) bzw. die Miete
  unitUsd(u, thr = 1) {
    if (u.rent) return this.rentRate(u) * thr;
    if (!u.coin || !(u.h > 0)) return 0;
    return this.revenueNow({ [u.algo]: u.h * thr }, u.coin, u.vram);
  },
  // Coins je Hash und Tag wie dayRates (Netz von morgen, eigener Anteil von gestern)
  perHNow(c) { const s = this.s, d1 = s.day + 1, ln = s.lastNet || {}; return (COIN[c].emission(d1) * this.fx('rev')) / (this.netHashPay(c, d1) + (ln[c] || 0)); },
  // Coins am Tag, die ein Gerät gerade für einen Coin schürft (wie dayRates: nur laufende Einheiten, mit Drosselung)
  devCoinsDay(o, coin = SOLO.coin) {
    const fac = this.facOf(o.uid), sm = this.summary?.[fac], a = sm?.per.get(o.uid); if (!a || sm.tripped) return 0;
    let h = 0; for (const u of a.units) if (u.coin === coin && u.rev > 0) h += u.h;
    return h > 0 ? h * sm.throttle * this.perHNow(coin) : 0;
  },

  // ---------- Pool und Solo (Nr. 20) ----------
  soloWhy(o) {
    if (!this.knows('pool')) return learnWhy('pool');
    if (!mining(o)) return T`Nur für Rechner und Miner`;
    if (o.rent) return T`Nicht beim Vermieten`;
    return '';
  },
  // Schürft das Gerät gerade Bitcoin? (Solo wirkt nur dann)
  soloBtc(o) { const fac = this.facOf(o.uid), a = this.summary?.[fac]?.per.get(o.uid) || this.analyze(o, this.s.day, null, fac); return (a.units || []).some((u) => u.coin === SOLO.coin); },
  soloState() { return (this.s.solo ||= { seed: (Math.random() * 4294967296) >>> 0, n: 0, btc: 0 }); },
  setSolo(uid, on) {
    const o = this.findObj(uid); if (!o || this.soloWhy(o) || (on && !this.soloBtc(o))) return false; // Solo wirkt nur bei Bitcoin
    if (on) { o.solo = 1; this.soloState(); } else delete o.solo;
    this.dayUpdate(true); this.emit('objects', this.facOf(uid)); return true;
  },
  // Alle Geräte eines Standorts, die gerade Bitcoin schürfen (bzw. alle mit Solo zurück auf Pool)
  soloAllN(facId, on) { return (this.s.fac[facId]?.objects || []).filter((o) => !!o.solo !== !!on && !this.soloWhy(o) && (!on || this.soloBtc(o))).length; },
  soloAll(facId, on) {
    let n = 0; for (const o of this.s.fac[facId]?.objects || []) { if (!!o.solo === !!on || this.soloWhy(o) || (on && !this.soloBtc(o))) continue; if (on) o.solo = 1; else delete o.solo; n++; }
    if (n) { if (on) this.soloState(); this.dayUpdate(true); this.emit('objects', facId); } return n;
  },
  // Chance auf mindestens einen Block am Tag: lam = Coins am Tag / Belohnung, p = 1 − e^−lam, „1 zu n“
  soloOdds(btcDay, day = this.s.day + 1) { const reward = BTC_REWARD(day), lam = btcDay > 0 ? btcDay / reward : 0, p = 1 - Math.exp(-lam); return { lam, p, n: p > 0 ? 1 / p : Infinity, reward }; },
  soloInfo(o) { const btcDay = this.devCoinsDay(o, SOLO.coin); return { on: !!o.solo, btcDay, mining: this.soloBtc(o), ...this.soloOdds(btcDay) }; },
  soloSite(facId) { let b = 0, k = 0; for (const o of this.s.fac[facId]?.objects || []) if (o.solo) { const v = this.devCoinsDay(o); if (v > 0) { b += v; k++; } } return { ...this.soloOdds(b), devs: k, btcDay: b }; }, // devs: Geräte, n: 1 zu n
  // Tagesende: erwartete Solo-Bitcoin E → ganze Blöcke (fest je Spielstand und Tag)
  soloRoll(day, E) {
    const S = this.soloState(), reward = BTC_REWARD(day), lam = E / reward;
    S.days = (S.days || 0) + 1; S.exp = (S.exp || 0) + E;
    const k = poisson(lam, rand(S.seed, day, 0), rand(S.seed, day, 1)); if (!k) return 0;
    const v = k * reward, first = !S.n; S.n += k; S.btc += v; S.last = day;
    this.emit('milestone', T`Block gefunden!`, k === 1 ? T`+${coinTxt(v)} BTC auf einen Schlag – solo, ganz allein.` : T`${k} Blöcke an einem Tag: +${coinTxt(v)} BTC!`);
    this.news(k === 1 ? T`Block gefunden! Ein Solo-Miner aus Lindental knackt einen ganzen Block (${coinTxt(v)} BTC).` : T`Block gefunden! Ein Solo-Miner aus Lindental knackt ${k} Blöcke an einem Tag (${coinTxt(v)} BTC).`);
    this.pushMsg({ from: 'Deniz', text: first ? T`BLOCK! Du hast solo einen ganzen Block gefunden: ${coinTxt(v)} BTC auf einen Schlag. Ich hab so laut geschrien, der Nachbar hat geklopft.` : T`Schon wieder ein Block! +${coinTxt(v)} BTC. Du Glückspilz.` });
    return v;
  },

  // ---------- Rechenleistung vermieten (Nr. 36) ----------
  rentWhy(o, day = this.s.day) {
    if (!this.knows('vermieten')) return learnWhy('vermieten');
    if (day < RENT_DAY) return T`Erst ab dem Merge (15.09.2022)`;
    if (this.profKind(o) !== 'gpu') return T`Nur für Rigs mit Grafikkarten`;
    if (o.parts.gpus.some((id) => (PART[id]?.vram || 0) < RENT.minVram)) return T`Alle Karten brauchen mindestens ${RENT.minVram} GB`;
    return '';
  },
  rentCards(o, r = null) { const g = o?.parts?.gpus || []; return r?.psuOff ? g.slice(0, Math.max(0, g.length - r.psuOff)) : g; }, // Netzteil zu schwach: hintere Karten aus
  rentPerCard(id, day = this.s.day) { const v = PART[id]?.vram || 0, f = RENT.vram.find(([m]) => v >= m)?.[1] || 0; return RENT.usd(day) * f; },
  rentUSD(o, day = this.s.day, r = null) { return this.rentCards(o, r).reduce((a, id) => a + this.rentPerCard(id, day), 0); },
  rentApply(o, r, day) { const u0 = r.units[0], cards = this.rentCards(o, r); r.units = [{ hash: {}, vram: u0.vram, w: u0.w ?? r.watt, coin: null, algo: null, h: 0, rev: this.rentUSD(o, day, r), rent: cards.length, cards }]; },
  // Miete einer laufenden Einheit am Tag (wie die Coins: Preis von morgen – dayRates, Gutschrift in advanceDay und Inspektor rechnen damit dieselbe Zahl)
  rentRate(u, day = this.s.day + 1) { return u?.rent && u.rev > 0 && !u.idle ? (u.cards || []).reduce((a, id) => a + this.rentPerCard(id, day), 0) * (u.part ?? 1) * (u.thr ?? 1) : 0; },
  setRent(uid, on) {
    const o = this.findObj(uid); if (!o || (on && this.rentWhy(o))) return false;
    if (on) o.rent = 1; else delete o.rent;
    this.dayUpdate(true); this.emit('objects', this.facOf(uid)); return true;
  },
  rentAllN(facId, on) { return (this.s.fac[facId]?.objects || []).filter((o) => !!o.rent !== !!on && (!on || !this.rentWhy(o))).length; },
  rentAll(facId, on) { let n = 0; for (const o of this.s.fac[facId]?.objects || []) { if (!!o.rent === !!on || (on && this.rentWhy(o))) continue; if (on) o.rent = 1; else delete o.rent; n++; } if (n) { this.dayUpdate(true); this.emit('objects', facId); } return n; },
  // Schürfen oder vermieten: beide Seiten mit Ertrag, Strom und Netto (Drosselung und Strompreis des Standorts)
  rentCompare(o) {
    const fac = this.facOf(o.uid), sm = this.summary?.[fac], thr = sm?.throttle ?? 1, el = sm?.elec ?? this.elecPrice(fac), day = this.s.day;
    const side = (rent) => {
      const a = this.analyze({ ...o, rent: rent ? 1 : 0, mode: 'on', broken: false }, day, null, fac); let usd = 0; const coins = [];
      for (const u of a.units) { const v = this.unitUsd(u, thr); usd += v; if (u.coin && v > 0 && !coins.includes(u.coin)) coins.push(u.coin); }
      const cost = (a.watt / 1000) * 24 * el; return { usd, cost, net: usd - cost, coins, watt: a.watt };
    };
    const cards = o.parts?.gpus || [], per = cards.map((id) => this.rentPerCard(id, day));
    return { mine: side(false), rent: { ...side(true), n: cards.length, per: per.length && per.every((x) => Math.abs(x - per[0]) < 1e-9) ? per[0] : null } };
  },

  // ---------- Dual-Mining (Nr. 45) ----------
  // Partner-Coins: aktiv, anderer Algorithmus aus DUAL.share, mindestens eine Karte kann ihn rechnen
  dualPartners(o, day = this.s.day) {
    if (day < DUAL_DAY) return []; const cards = o?.parts?.gpus || [];
    return COINS.filter((c) => { const a = c.algo(day); return a !== DUAL.main && DUAL.share[a] && this.coinActive(c.id, day) && !(c.mergedWith && day >= c.mergedFrom) && cards.some((id) => (PART[id]?.hash?.[a] || 0) > 0); })
      .map((c) => ({ coin: c.id, algo: c.algo(day), share: DUAL.share[c.algo(day)] }));
  },
  dualBase(o, day = this.s.day) { const fac = this.facOf(o.uid); return this.analyze({ ...o, dual: null, rent: 0, mode: 'on', broken: false }, day, null, fac).units[0] || null; },
  dualWhy(o, coin = null, day = this.s.day) {
    if (!this.knows('dual')) return learnWhy('dual');
    if (this.profKind(o) !== 'gpu') return T`Nur für Rigs mit Grafikkarten`;
    if (o.rent) return T`Nicht beim Vermieten`;
    const u = this.dualBase(o, day); if (!u || u.algo !== DUAL.main || !this.coinActive(u.coin, day)) return T`Nur, wenn die Karten Ethash schürfen (ETH oder ETC)`;
    const ps = this.dualPartners(o, day); if (!ps.length) return T`Gerade passt kein zweiter Coin dazu`;
    if (coin && !ps.some((p) => p.coin === coin)) return T`${COIN[coin]?.name || coin} passt nicht dazu`;
    return '';
  },
  dualApply(o, r, day, facId) {
    const u = r.units[0], c2 = COIN[o.dual]; if (!u || !c2 || u.algo !== DUAL.main || !u.coin || !this.coinActive(u.coin, day) || !this.knows('dual')) return;
    const a2 = c2.algo(day), sh = DUAL.share[a2]; if (!sh || a2 === DUAL.main || !this.coinActive(c2.id, day) || (c2.mergedWith && day >= c2.mergedFrom)) return;
    const cards = this.rentCards(o, r), tu = this.devTune(o, facId), h2 = cards.reduce((x, id) => x + (PART[id]?.hash?.[a2] || 0), 0) * tu.H * sh; if (!(h2 > 0)) return; // nur die Karten (keine CPU)
    const cw = cards.reduce((x, id) => x + (PART[id]?.watt || 0), 0), k = this.fx('rigPower') * tu.P, extra = Math.round(cw * k * (DUAL.P - 1));
    if (r.psuOff || (k > 0 && r.watt / k + cw * (DUAL.P - 1) > this.psuCap(o))) { r.dualPsu = true; return; } // Netzteil zu schwach für den zweiten Coin (geprüft wie in analyze: ohne Profil-Faktor)
    u.h *= DUAL.H; u.rev *= DUAL.H; u.dualMain = true;
    const hash = { [a2]: h2 };
    r.units.push({ hash, vram: u.vram, w: extra, coin: c2.id, algo: a2, h: h2, rev: this.revenueFor(hash, c2.id, u.vram, day), dual: true });
    r.watt += extra; r.heat += extra * (o.wk ? 0.3 : 1);
  },
  // facSummary nach autoLimit: Zweit-Coin läuft nur, solange die Karten laufen; lohnt er allein nicht (Auto-Betrieb), bekommt der Haupt-Coin seine 5 % zurück
  dualPause(per) {
    for (const a of per.values()) {
      const du = a.units?.find((u) => u.dual); if (!du) continue;
      const mu = a.units.find((u) => u.dualMain);
      if (!mu || mu.idle) { if (!du.idle) { const hk = a.watt > 0 ? a.heat / a.watt : 1; du.idle = true; du.potential = du.rev; du.rev = 0; du.h = 0; a.watt = Math.max(0, a.watt - du.w); a.heat = Math.max(0, a.heat - du.w * hk); if (a.status === 'ok') { a.status = 'idle'; a.note ||= 'Pausiert: Strom teurer als Ertrag'; } } }
      else if (du.idle) { mu.h /= DUAL.H; mu.rev /= DUAL.H; mu.dualMain = false; a.dualOff = true; }
    }
  },
  setDual(uid, coin) {
    const o = this.findObj(uid); if (!o) return false;
    if (!coin) delete o.dual; else { if (this.dualWhy(o, coin)) return false; o.dual = coin; }
    this.dayUpdate(true); this.emit('objects', this.facOf(uid)); return true;
  },
  // Je Partner die Abwägung in $ am Tag: Zweit-Coin dazu, Haupt-Coin weniger, Strom mehr
  dualOptions(o) {
    const fac = this.facOf(o.uid), sm = this.summary?.[fac], thr = sm?.throttle ?? 1, el = sm?.elec ?? this.elecPrice(fac), day = this.s.day;
    const base = this.analyze({ ...o, dual: null, rent: 0, mode: 'on', broken: false }, day, null, fac), usd0 = base.units.reduce((x, u) => x + this.unitUsd(u, thr), 0);
    return this.dualPartners(o, day).map((p) => {
      const a = this.analyze({ ...o, dual: p.coin, rent: 0, mode: 'on', broken: false }, day, null, fac), du = a.units.find((u) => u.dual);
      const main = a.units.filter((u) => !u.dual).reduce((x, u) => x + this.unitUsd(u, thr), 0), plus = du ? this.unitUsd(du, thr) : 0, watt = a.watt - base.watt, cost = (watt / 1000) * 24 * el;
      return { ...p, plus, loss: usd0 - main, watt, cost, net: plus - (usd0 - main) - cost, h: du ? du.h * thr : 0, ok: !!du, psu: !!a.dualPsu };
    });
  },

  // ---------- Heizungs-Miner für Lindental (Nr. 40) ----------
  heatAsic(o) { const d = PLACEABLE[o?.type]; return !!d && d.kind === 'device' && d.look !== 'fpga' && d.look !== 'usb' && !d.hydro; },
  heatOld(o, day = this.s.day) { const d = PLACEABLE[o?.type]; return this.heatAsic(o) && (d.releaseDay || 0) <= day - HEAT.minAge; },
  heatList() { return this.s.lent || []; },
  heatFree() { const used = new Set(this.heatList().map((e) => e.who)); return NEIGHBORS.find((n) => !used.has(n.id)) || null; },
  heatSeason(day = this.s.day) { return HEAT.months.includes(month(day)); },
  heatWhy(o, day = this.s.day) {
    if (!this.knows('heizung')) return learnWhy('heizung');
    if (day < HEAT_DAY) return T`Erst ab Oktober 2022`;
    if (!this.heatAsic(o)) return T`Nur für einzelne ASIC-Miner`;
    if (!this.heatOld(o, day)) return T`Noch zu neu – nur Miner ab drei Jahren`;
    if (o.broken) return T`Erst reparieren`;
    if (!this.heatFree()) return T`Alle ${NEIGHBORS.length} Nachbarn haben schon einen`;
    return '';
  },
  // Zu Nachbarn bringen: Opa fährt ihn hin – das Gerät verlässt den Standort und steht in der Liste „Bei Nachbarn“ (bleibt dein Besitz)
  heatBring(uid) {
    const s = this.s, o = this.findObj(uid), fac = this.facOf(uid); if (!o || !fac || this.heatWhy(o)) return null;
    const nb = this.heatFree(); s.fac[fac].objects = s.fac[fac].objects.filter((x) => x !== o);
    (s.lent ||= []).push({ o, who: nb.id, day: s.day, from: fac });
    this.addEp?.('w', 10);
    this.dayUpdate(true); this.emit('objects', fac); this.emit('lent'); return nb;
  },
  // Zurückholen: als Kiste in den Bestand (zum Aufstellen), mit allem, was es hatte (Firmware, Profile …)
  heatBack(uid, quiet = false) {
    const s = this.s, i = (s.lent || []).findIndex((e) => e.o.uid === uid); if (i < 0) return false;
    const e = s.lent.splice(i, 1)[0], keep = copy(e.o); for (const k of ['uid', 'x', 'z', 'rot']) delete keep[k]; for (const k of Object.keys(keep)) if (k[0] === '_') delete keep[k];
    this.stockAdd({ type: e.o.type, coin: e.o.coin || 'auto', moved: keep, from: 'nachbarn' });
    if (!quiet) { this.dayUpdate(true); this.emit('unpacked'); this.emit('lent'); } return true;
  },
  heatSummer(mode) { this.s.lentSummer = mode === 'back' ? 'back' : 'stay'; this.emit('lent'); return true; },
  // Einheiten eines Geräts bei Nachbarn: nur in der Heizsaison, immer an (die Nachbarn zahlen den Strom)
  heatUnits(e, day) { if (!this.heatSeason(day) || !PLACEABLE[e?.o?.type]) return []; const a = this.analyze({ ...e.o, mode: 'on', rent: 0 }, day); return (a.units || []).filter((u) => u.coin && u.rev > 0); },
  heatCoinsDay(e) { const d1 = this.s.day + 1, out = {}; for (const u of this.heatUnits(e, d1)) { out[u.coin] = (out[u.coin] || 0) + u.h * this.perHNow(u.coin); const dg = this.heatDoge(u, d1); if (dg) out.DOGE = (out.DOGE || 0) + dg; } return out; },
  // Litecoin-Miner bekommen Dogecoin dazu (Merged Mining, wie in dayRates/advanceDay)
  heatDoge(u, day) { return u.coin === 'LTC' && day >= COIN.DOGE.mergedFrom ? (u.h / (this.netHash('DOGE', day) + (this.s.lastNet?.DOGE || 0))) * COIN.DOGE.emission(day) : 0; },
  lentValue() { let v = 0; for (const e of this.s.lent || []) if (PLACEABLE[e?.o?.type]) v += this.objectValue(e.o) || 0; return v; },
  neighbor(id) { return NEIGHBOR[id] || { id, name: id, where: '' }; },
  // dayRates: Heizungs-Miner zählen wie Pool (bzw. Solo) mit
  lentRates(day, r, so, coinPerH) {
    const lr = {};
    for (const e of this.s.lent || []) for (const u of this.heatUnits(e, day)) {
      const n = u.h * coinPerH(u.coin), dg = this.heatDoge(u, day); r[u.coin] = (r[u.coin] || 0) + n; lr[u.coin] = (lr[u.coin] || 0) + n; if (u.solo) so[u.coin] = (so[u.coin] || 0) + n;
      if (dg) { r.DOGE = (r.DOGE || 0) + dg; lr.DOGE = (lr.DOGE || 0) + dg; }
    }
    return lr;
  },
  // 1. November: Saison läuft · 1. April: Sommerpause oder zurück in den Bestand
  heatDay(day) {
    const s = this.s, L = s.lent; if (!L?.length || dom(day) !== 1) return;
    const m = month(day);
    if (m === HEAT.months[0]) this.pushMsg({ from: 'Opa Heinz', text: tn(L.length, 'Heizsaison! Dein Miner bei den Nachbarn läuft wieder. Die zahlen den Strom, du kriegst die Coins.', 'Heizsaison! Deine {n} Miner bei den Nachbarn laufen wieder. Die zahlen den Strom, du kriegst die Coins.') });
    else if (m === 3) {
      if (s.lentSummer === 'back') { const n = L.length; for (const e of [...L]) this.heatBack(e.o.uid, true); this.dayUpdate(true); this.emit('unpacked'); this.emit('lent'); this.pushMsg({ from: 'Opa Heinz', text: tn(n, 'Frühling. Ich hab deinen Miner von den Nachbarn geholt. Er steht im Shop ({k}) unter „Ausgepackt“.', 'Frühling. Ich hab deine {n} Miner von den Nachbarn geholt. Sie stehen im Shop ({k}) unter „Ausgepackt“.', { k: K('build') }) }); }
      else this.toast(T`Sommerpause: Die Miner bei den Nachbarn stehen bis November still.`, 'info', 6000);
    }
  },

  // ---------- Tagesabschluss (advanceDay): Heizungs-Miner, Solo-Blöcke würfeln, Miete gutschreiben ----------
  // mined/netOwn: wie in advanceDay · soloE: erwartete Solo-Coins seit der letzten Änderung · rent: Miete seit der letzten Änderung ($) · acc: s.mineAcc (davor)
  // Gibt die gutgeschriebene Miete zurück (zählt zum Jahres-Ertrag).
  geraeteDay(day, mined, netOwn, soloE, rent, segK, coinPerH, acc = null) {
    const s = this.s;
    for (const e of s.lent || []) for (const u of this.heatUnits(e, day)) {
      const n = u.h * coinPerH(u.coin) * segK, dg = this.heatDoge(u, day) * segK, to = u.solo ? soloE : mined; to[u.coin] = (to[u.coin] || 0) + n; netOwn[u.coin] = (netOwn[u.coin] || 0) + u.h;
      if (dg) { mined.DOGE = (mined.DOGE || 0) + dg; netOwn.DOGE = (netOwn.DOGE || 0) + u.h; }
    }
    if (acc?.so) for (const [c, n] of Object.entries(acc.so)) if (n > 0) soloE[c] = (soloE[c] || 0) + n;
    rent += acc?.m || 0;
    for (const [c, n] of Object.entries(soloE)) {
      if (!(n > 0)) continue;
      const v = c === SOLO.coin ? this.soloRoll(day, n) : n; // nur Bitcoin wird gewürfelt
      if (v > 0) mined[c] = (mined[c] || 0) + v;
    }
    if (rent > 0) { s.cash += rent; s.stats.rent = (s.stats.rent || 0) + rent; this.unlockAch('ai'); }
    this.heatDay(day);
    return rent > 0 ? rent : 0;
  },
};
