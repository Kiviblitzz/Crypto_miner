// Fähigkeiten „Strom und Kühlung“ – Spiellogik als Methoden für Game (Object.assign(Game.prototype, STROM_METHODS) in game.js).
// Daten: src/data/strom.js · Firmenfenster, Shop, Inspektor: src/ui/strom.js · Modelle: src/world/models_strom.js
//   Stromtarif (Nr. 11): s.fac[id].tarif = { m: Faktor auf den Haushaltsstrom, until?: Neukundentarif läuft bis, since } · s.flags.tarifN (Wechsel), tarifMama (1 ja, −1 nein), tarifAsk
//   Elektrik mit Opa (Nr. 14): s.fac[id].diy = { until, lvl, cost, from } – bis until ist am Standort alles aus, dann gilt die Stufe lvl
//   Sensoren (Nr. 38): am Gerät bzw. Regalplatz fa = Ausfall-Tag (vorab gewürfelt), far = Tag der Warnung
//   Fensterabluft (Nr. 8) und Hydro (Nr. 39): Stellplatz-Regeln (spotWhy), Kühlwasser für frei stehende Hydro-Miner (hyState)
// Alles ist optional im Spielstand: alte Stände ohne die Felder laufen wie vorher (kein Tarif = Grundversorgung, kein Umbau, keine Warnung).
// Zustandswechsel (Tarif läuft aus, Umbau fertig) passieren in stromDay nach der Tagesabrechnung – Anzeige und Abbuchung rechnen so mit demselben Preis.
// Läuft auch im Langlauf (Node, ohne DOM).
import { TARIF, DIY, SENS, WIN, HYDRO } from '../data/strom.js';
import { SKILL } from '../data/skills.js';
import { PLACEABLE } from '../data/hardware.js';
import { FACILITY } from '../data/world.js';
import { EVENTS, EVENT } from '../data/events.js';
import { keyLabel as K } from '../keys.js';
import { T, num, money, dateShort } from '../i18n/index.js';

const learnWhy = (id) => T`Erst „${SKILL[id]?.name || id}“ lernen (${K('skills')})`;
const usd = (v) => money(num(v, Math.abs(v) < 100 ? 2 : 0));
const date = (d) => dateShort(new Date(d * 864e5));
const kw = (v) => `${num(v, v < 10 ? 1 : 0)} kW`;
const SITE_IN = { kinder: T`in der Wohnung`, keller: T`im Keller`, werkstatt: T`in der Werkstatt`, halle: T`in der Halle`, rz: T`im Rechenzentrum`, fjord: T`in der Fjordhalle` };
const isHydro = (d) => !!d?.hydro && d.kind === 'device'; // frei stehender Hydro-Miner (im Rack/Container zählt er nicht)

// Mama bietet nach dem dritten Wechsel an, den Tarif jedes Jahr zu wechseln (kommt über s.ev.later, Game.tarifSwitch)
export const STROM_EVENTS = [
  {
    id: 'mama_tarif', chain: true, from: 'Mama', title: T`Stromtarif`, expire: 14,
    text: T`„Du wechselst ja jedes Jahr den Strom, hab ich gesehen. Soll ich das ab jetzt für dich machen? Die Unterlagen liegen eh bei mir in der Küchenschublade.“`,
    choices: [
      { label: T`Ja, mach du das`, hint: T`Mama wechselt jedes Jahr rechtzeitig`, fx: (g) => ({ do: () => g.tarifMama(true), log: T`Mama wechselt jetzt jedes Jahr den Stromtarif` }), reply: T`<b>Mama:</b> Mach ich. Und ruf mal wieder an!` },
      { label: T`Nein, ich mach das selbst`, hint: T`Du wechselst weiter selbst im Firmenfenster`, fx: (g) => ({ do: () => g.tarifMama(false), log: T`Stromtarif: Mamas Angebot abgelehnt` }), reply: T`<b>Mama:</b> Na gut. Aber vergiss es nicht wieder!` },
    ],
    fallback: 1,
  },
];
for (const e of STROM_EVENTS) if (!EVENT[e.id]) { EVENTS.push(e); EVENT[e.id] = e; }

export const STROM_METHODS = {
  // ---------- Stromtarif wechseln (Nr. 11) ----------
  // Faktor auf den Haushaltsstrom (elecPrice): 1 = Grundversorgung, TARIF.neu im ersten Jahr, TARIF.alt danach
  tarifMul(facId) { return this.s?.fac?.[facId]?.tarif?.m || 1; },
  tarifSite(facId) { return TARIF.sites.includes(facId) && FACILITY[facId]?.elec !== 'fixed'; },
  // Grund, warum der Knopf nicht geht ('' = wechseln möglich)
  tarifWhy(facId) {
    const s = this.s, f = s.fac[facId]; if (!f || !this.tarifSite(facId)) return T`Hier gibt es keinen Haushaltstarif`;
    if (!this.elecPrice(facId)) return T`Strom steckt noch in der Warmmiete – da gibt’s nichts zu wechseln.`;
    if (!this.knows('tarif')) return learnWhy('tarif');
    if (f.cut) return T`Strom gesperrt – erst die Rechnung zahlen`;
    if (f.tarif?.until > s.day) return T`Neukundentarif läuft bis ${date(f.tarif.until)}`;
    return '';
  },
  // Wechsel ab sofort, nichts rückwirkend: der Tag bis jetzt läuft mit dem alten Preis (dayUpdate → mineMark)
  tarifSwitch(facId, quiet = false) {
    const s = this.s, f = s.fac[facId]; if (!f || this.tarifWhy(facId)) return false;
    f.tarif = { m: TARIF.neu, since: s.day, until: s.day + TARIF.days };
    s.flags.tarifN = (s.flags.tarifN || 0) + 1;
    if (!quiet) this.addEp('g', 15);
    if (s.flags.tarifN >= TARIF.mama && !s.flags.tarifMama && !s.flags.tarifAsk && s.ev?.later) { s.flags.tarifAsk = s.day || 1; s.ev.later.push({ id: 'mama_tarif', day: s.day + 2 }); }
    if (!quiet) this.dayUpdate(true);
    return true;
  },
  // Mamas Angebot: ja → sie wechselt ab jetzt jedes Jahr (auch gleich dort, wo der Neukundentarif schon ausgelaufen ist)
  tarifMama(yes) {
    const s = this.s; s.flags.tarifMama = yes ? 1 : -1;
    if (yes) { let n = 0; for (const id of TARIF.sites) if (s.unlocked.includes(id) && !this.siteGone?.(id) && this.tarifSwitch(id, true)) n++; if (n) this.dayUpdate(true); }
    return true;
  },
  // Text für das Firmenfenster: welcher Tarif gerade gilt
  tarifState(facId) {
    const s = this.s, t = s.fac[facId]?.tarif, pct = (m) => `${m < 1 ? '−' : '+'}${num(Math.abs(m - 1) * 100)} %`;
    if (!t) return T`Grundversorgung`;
    if (t.until > s.day) return T`Neukundentarif ${pct(t.m)} bis ${date(t.until)}`;
    return T`Ausgelaufen: ${pct(t.m)} teurer als die Grundversorgung`;
  },

  // ---------- Elektrik mit Opa (Nr. 14) ----------
  diyNext(facId) { const f = this.s.fac[facId], st = DIY.steps[facId]; if (!f || !st) return null; const lvl = f.power + 1, nx = FACILITY[facId].power[lvl]; return nx ? { lvl, nx, ok: st.includes(lvl) } : null; },
  diyCost(facId) { return Math.round(this.powerCost(facId) * DIY.mul); },
  diyWhy(facId) {
    const s = this.s, f = s.fac[facId]; if (!f || !DIY.steps[facId]) return T`Hier nicht`;
    if (!this.knows('elektrik')) return learnWhy('elektrik');
    if (f.diy) return T`Opa und du sind dran – Strom wieder da am ${date(f.diy.until)}`;
    const n = this.diyNext(facId); if (!n) return T`Maximaler Anschluss erreicht`;
    if (!n.ok) return T`Den Trafo-Abgang macht nur der Netzbetreiber`;
    if (this.siteGone?.(facId)) return T`Hier wohnst du nicht mehr`;
    if (f.cut) return T`Strom gesperrt – erst die Rechnung zahlen`;
    if (f.mothball) return T`Eingemottet – erst wieder anfahren`;
    const w = this.powerWaitUntil(facId); if (w) return T`Netzbetreiber: erst ab ${date(w)}`;
    const c = this.diyCost(facId); if (!this.canAfford(c)) return T`Material kostet ${usd(c)}`;
    return '';
  },
  // Selbst ausbauen: Material bezahlen, heute und morgen ist der Standort aus, danach gilt die neue Stufe (stromDay)
  diyStart(facId) {
    const s = this.s, f = s.fac[facId]; if (!f || this.diyWhy(facId)) return false;
    const n = this.diyNext(facId), c = this.diyCost(facId);
    s.cash -= c; f.diy = { until: s.day + DIY.days, lvl: n.lvl, cost: c, from: s.day };
    this.addEp('w', 30);
    this.pushMsg({ from: 'Opa Heinz', text: T`Ich bring den Werkzeugkoffer mit. Heute und morgen bleibt der Strom ${SITE_IN[facId] || ''} aus, dann hast du ${kw(n.nx.kw)}. Kabel zahlst du, Kaffee ich.` });
    this.dayUpdate(true); this.emit('objects', facId);
    return true;
  },
  diyOff(facId) { return !!this.s.fac[facId]?.diy; }, // facSummary: alle Geräte aus
  diyNote() { return T`Umbau mit Opa – Strom ist aus`; },
  diyWait(facId) { return this.s.fac[facId]?.diy?.until || 0; }, // powerWaitUntil: währenddessen kein zweiter Ausbau

  // ---------- Sensoren und Frühwarnung (Nr. 38) ----------
  // Restzufall nach einem Betriebstag: hit = seltener Elektronikdefekt. Mit der Fähigkeit kommt er erst SENS.min–max Tage später (fa) und steht so lange in „Fällt bald aus“.
  // Gewartet nach der Warnung (serv ≥ far) oder das Gerät lief am Ausfalltag nicht (aus, kaputt): Warnung verfällt. Ohne die Fähigkeit genau wie vorher.
  sensHit(x, day, hit, holder = x) {
    if (x.fa != null) {
      if (day <= x.fa + 1 && !((holder.serv || 0) >= x.far)) { if (day < x.fa) return false; delete x.fa; delete x.far; return true; }
      delete x.fa; delete x.far;
    }
    if (!hit || !this.knows('sensoren')) return hit;
    x.fa = day + SENS.min + Math.floor(Math.random() * (SENS.max - SENS.min + 1)); x.far = day;
    (this.sensNew ||= []).push(holder);
    return false;
  },
  sensLive(x, holder, day = this.s.day) { return x.fa != null && day <= x.fa + 1 && !((holder.serv || 0) >= x.far); },
  // „Fällt bald aus“: alle Geräte mit Vorwarnung, früheste zuerst
  sensList() {
    const s = this.s, out = []; if (!this.knows('sensoren')) return out;
    for (const id of s.unlocked) {
      if (this.siteGone?.(id)) continue;
      for (const o of s.fac[id]?.objects || []) {
        let fa = null, n = 0;
        if (!o.broken && this.sensLive(o, o)) { fa = o.fa; n = 1; }
        for (const it of o.items || []) if (!it.b && this.sensLive(it, o)) { fa = fa == null ? it.fa : Math.min(fa, it.fa); n++; }
        if (fa != null) out.push({ o, id, def: PLACEABLE[o.type], fa, n, days: Math.max(0, fa - s.day), cost: this.serviceCost(o) });
      }
    }
    return out.sort((a, b) => a.fa - b.fa);
  },
  sensWhy(o) { if (!this.knows('sensoren')) return learnWhy('sensoren'); const c = this.serviceCost(o); if (!c) return T`Nichts zu warten`; if (!this.canAfford(c)) return T`Material kostet ${usd(c)}`; return ''; },
  // „Vorher warten“: die normale Wartung (Material wie im Inspektor), auch wenn sie gerade erst war – die Vorwarnung ist damit weg
  sensServe(uid, quiet = false) {
    const o = this.findObj(uid); if (!o || this.sensWhy(o)) return false;
    this.s.cash -= this.serviceCost(o); o.serv = this.s.day || 1; o.hp = Math.min(100, (o.hp ?? 100) + 40); this.restored(o);
    delete o.fa; delete o.far; for (const it of o.items || []) { delete it.fa; delete it.far; }
    this.addEp('w', 5, true);
    if (!quiet) { this.dayUpdate(true); this.emit('objects', this.facOf(uid)); }
    return true;
  },
  sensServeAll() {
    let n = 0; const fs = new Set();
    for (const e of this.sensList()) if (this.sensServe(e.o.uid, true)) { n++; fs.add(e.id); }
    if (n) { this.dayUpdate(true); for (const id of fs) this.emit('objects', id); }
    return n;
  },
  sensCostAll() { return this.sensList().reduce((a, e) => a + e.cost, 0); },

  // ---------- Fensterabluft (Nr. 8) und Hydro-Kühlkreislauf (Nr. 39): Stellplätze ----------
  // Warum der Platz für dieses Ding nicht geht ('' = passt). Fragen: World.placeReason (Geist beim Aufstellen), Game.freeSpot (Umzug, Robi …)
  spotWhy(def, facId, r, rot = 0, ignoreUid = null) {
    if (def?.winOnly) {
      const W = WIN.sites[facId], e = 0.001, cx = r ? (r.x0 + r.x1) / 2 : -1;
      if (!W || !r || r.z1 > WIN.d + e || !W.some(([a, b]) => cx > a + e && cx < b - e)) return T`Nur direkt vor einem Fenster`;
      if ((((rot || 0) % 4) + 4) % 4) return T`Schlauch zum Fenster drehen (${K('rotate')})`;
    }
    if (isHydro(def)) {
      if (ignoreUid != null && (this.s.fac[facId]?.objects || []).some((o) => o.uid === ignoreUid)) return ''; // steht schon hier, wird nur verschoben
      return this.hydroWhy(facId);
    }
    return '';
  },
  // Kühlwasser am Standort: Plätze aller Trockenkühler, versorgt werden die ersten frei stehenden Hydro-Miner (Reihenfolge der Aufstellung)
  hyPrep(facId) {
    const objs = this.s.fac[facId]?.objects || []; let cap = 0; const all = [];
    for (const o of objs) {
      const d = PLACEABLE[o.type];
      if (d?.hydroSlots) {
        if (o.mode !== 'off' && !this.s.fac[facId].breakers?.[this.circuitOf(o, facId)]?.tripped) cap += d.hydroSlots;
      } else if (isHydro(d)) all.push(o.uid);
    }
    const c = { objs, n: objs.length, s: this.s, cap, used: all.length, ok: new Set(all.slice(0, cap)), all: new Set(all) };
    (this.hyC ||= {})[facId] = c; return c;
  },
  hyInfo(facId) { const c = this.hyC?.[facId], objs = this.s.fac[facId]?.objects; return c && c.s === this.s && c.objs === objs && c.n === objs?.length ? c : this.hyPrep(facId); },
  // 1 = versorgt, −1 = frei stehend ohne Kühlwasser, 0 = gehört nicht dazu (Rack, Container, Shop-Angebot)
  hyState(o, facId = null) {
    if (o?.uid == null) return 0;
    const fid = facId || this.facOf(o.uid); if (!fid || !this.s.fac[fid]) return 0;
    const c = this.hyInfo(fid); return c.ok.has(o.uid) ? 1 : c.all.has(o.uid) ? -1 : 0;
  },
  // analyze(): Wärme geht übers Wasser nach draußen, Pumpen und Lüfter kosten Strom (wie im Container)
  hyWater(r) { r.watt *= HYDRO.pump; r.heat = r.watt * HYDRO.heat; r.sc = 1; },
  hyNote() { return T`Kein Kühlwasser – Trockenkühler aufstellen`; },
  hydroCap(facId) { return this.hyInfo(facId).cap; },
  hydroUsed(facId) { return this.hyInfo(facId).used; },
  hydroWhy(facId) {
    const c = this.hyInfo(facId); if (!c.cap) return T`Erst einen „Trockenkühler und Verteiler“ aufstellen`;
    if (c.used >= c.cap) return T`Verteiler voll (${c.used}/${c.cap}) – noch einen Trockenkühler aufstellen`;
    return '';
  },
  hydroFits(facId) { return !!this.s.fac[facId] && !this.hydroWhy(facId); },

  // ---------- Tageswechsel (advanceDay, nach der Abrechnung des Vortags) ----------
  stromDay(day) {
    const s = this.s;
    // Umbau mit Opa fertig: neue Stufe, Geräte laufen wieder
    for (const [id, f] of Object.entries(s.fac)) {
      if (!f?.diy || day < f.diy.until) continue;
      const P = FACILITY[id].power, lvl = Math.min(f.diy.lvl, P.length - 1); delete f.diy; f.power = Math.max(f.power, lvl);
      if (!s.unlocked.includes(id) || this.siteGone?.(id)) continue;
      this.pushMsg({ from: 'Opa Heinz', text: T`Fertig. ${P[f.power].label}, ${kw(P[f.power].kw)}. Und nicht dranfassen, wenn’s brummt.` });
      this.toast(T`Strom wieder da – ${FACILITY[id].short} hat jetzt ${kw(P[f.power].kw)}`, 'good', 6000); this.emit('objects', id);
    }
    // Neukundentarif ausgelaufen: Mama wechselt (wenn sie darf), sonst Erinnerung – ab jetzt gilt der teurere Bestandstarif
    for (const id of TARIF.sites) {
      const f = s.fac[id], t = f?.tarif; if (!t?.until || day < t.until) continue;
      const here = s.unlocked.includes(id) && !this.siteGone?.(id);
      if (here && s.flags.tarifMama === 1 && !f.cut && this.elecPrice(id)) {
        f.tarif = { m: TARIF.neu, since: day, until: day + TARIF.days }; s.flags.tarifN = (s.flags.tarifN || 0) + 1;
        this.pushMsg({ from: 'Mama', text: T`Hab den Strom ${SITE_IN[id]} wieder gewechselt. Neukundentarif bis ${date(f.tarif.until)}. Gern geschehen!` });
        continue;
      }
      t.m = TARIF.alt; t.end = t.until; delete t.until;
      if (here) this.pushMsg({ from: 'Mama', text: T`Dein Neukundentarif ${SITE_IN[id]} ist ausgelaufen. Jetzt zahlst du ${num((TARIF.alt - 1) * 100)} % mehr als normal. Wechsel wieder, das dauert fünf Minuten: Firma (${K('company')}).` });
    }
    // Sensoren: neue Vorwarnungen des Tages, höchstens eine Meldung
    const nw = this.sensNew; this.sensNew = null;
    if (nw?.length && this.knows('sensoren')) {
      const o = nw[0], id = this.facOf(o.uid), name = PLACEABLE[o.type]?.name || '';
      this.toast(nw.length === 1 ? T`Sensoren: ${name} ${SITE_IN[id] || ''} fällt bald aus – Firma (${K('company')})` : T`Sensoren: ${nw.length} Geräte fallen bald aus – Firma (${K('company')})`, 'info', 7000);
    }
  },
};
