import { FACILITY } from '../data/world.js';
import { PLACEABLE } from '../data/hardware.js';
import { T } from '../i18n/index.js';
import { chipTemp } from './thermik.js';

const isDevice = (o) => ['rig', 'device', 'holder'].includes(PLACEABLE[o?.type]?.kind);
export const needsCleaning = (o, limit = 0.15) => isDevice(o) && (o.dust > limit || !!o.items?.some(it => it.dust > limit));
const dustGain = (factor, mul, days) => 0.004 * factor * mul * days;
export function insertMiner(holder, id) {
  // Gleich staubige Einschübe teilen sich bisher den Regalwert.
  if (holder.dust > 0 && holder.items[0]?.dust == null)
    for (const it of holder.items) it.dust = holder.dust;
  holder.items.push({ id, b: 0 });
}
export const conditionStage = (hp, broken) => broken || hp <= 0 ? 'broken' : hp < 20 ? 'unstable' : hp < 40 ? 'fan' : 'ok';
export function conditionAfter(o, temp, dustFactor, mul, days) {
  const dust = Math.min(1, (o.dust ?? 0) + dustGain(dustFactor, mul, days));
  const hp = Math.max(0, (o.hp ?? 100) - (0.02 + 0.05 * Math.max(0, temp - 32) / 6) * mul * days);
  return { dust, hp };
}
export const ZUSTAND_METHODS = {
  migrateOps(s) {
    const old = !s.opsVersion;
    s.inc = Array.isArray(s.inc) ? s.inc.filter((e) => e && FACILITY[e.fac]) : [];
    s.opsHours = Math.max(0, Math.min(24, Number.isFinite(s.opsHours) ? s.opsHours : (s.frac || 0) * 24));
    const init = (o) => {
      if (!isDevice(o)) return;
      o.dust = Math.min(1, Math.max(0, Number.isFinite(o.dust) ? o.dust : old ? 0.2 : 0));
      o.hp = Math.min(100, Math.max(0, Number.isFinite(o.hp) ? o.hp : old ? 90 : 100));
    };
    for (const f of Object.values(s.fac)) {
      f.lastw = f.objects.some((o) => o.type === 'lastwaechter');
      f.breakers = (Array.isArray(f.breakers) ? f.breakers : []).map((b) => ({
        h: Math.max(0, Math.min(1, Number(b?.h) || 0)), tripped: !!b?.tripped,
        away: Math.max(0, Math.min(6, Number(b?.away) || 0)),
      }));
      for (const o of f.objects) init(o);
    }
    for (const e of s.lent || []) init(e.o);
    for (const e of [...s.unpacked, ...s.orders.flatMap((p) => p.items), ...s.parcels.flatMap((p) => p.items)]) init(e.moved);
    if (old) {
      s.opsVersion = 1; s.flags.opsGrace = s.day + 14;
      s.messages.push({ id: 'opsDeniz', day: s.day, from: 'Deniz', read: false, text: T`Schau mal nach den Lüftern und den Schaltern. Zwei Wochen hast du zum Einrichten.` });
    }
  },
  conditionChange(o, id, hp, dust) {
    if (o.hp <= 0 && !o.broken) {
      o.broken = true;
      if (o.items) for (const it of o.items) it.b = 1;
      if (o.parts) o.defect = o.parts.gpus?.length ? 'steck' : 'loet';
      (this.broke ||= []).push(o);
      this.s.stats.failures = (this.s.stats.failures || 0) + 1;
      this.s.fac[id].lastFailure = this.s.day;
      if (this.s.fac[id].opsDay) this.s.fac[id].opsDay.broken = true;
    }
    if (hp >= 40 && o.hp < 40 && !o.broken) this.startIncident('fan', id, o.uid);
    if (hp >= 20 && o.hp < 20 && !o.broken) this.startIncident('unstable', id, o.uid);
    if (dust < 0.8 && o.dust >= 0.8) this.startIncident('dust', id, o.uid);
    return conditionStage(hp, false) !== conditionStage(o.hp, o.broken);
  },
  damageDevice(o, loss, id) {
    if (this.s.chapter === 0 || this.s.day < (this.s.flags.opsGrace || 0) || o.broken || !isDevice(o)) return;
    const hp = o.hp ?? 100;
    o.hp = Math.max(0, hp - loss * this.fx('fail', id) * this.wearMul(o, id));
    this.conditionChange(o, id, hp, o.dust);
  },
  conditionHour(o, a, id, temp, hours = 1, steady = true) {
    if (this.s.chapter === 0 || !isDevice(o) || o.broken) return false;
    const mul = a.wearFactor ??= this.fx('fail', id) * this.wearMul(o, id);
    const hp = o.hp ?? 100, dust = o.dust ?? 0;
    Object.assign(o, conditionAfter(o, temp, FACILITY[id].dustFactor, mul, hours / 24));
    if (o.items?.[0]?.dust != null) {
      const gain = dustGain(FACILITY[id].dustFactor, mul, hours / 24);
      let total = 0;
      for (const it of o.items) total += (it.dust = Math.min(1, (it.dust ?? 0) + gain));
      o.dust = total / o.items.length;
    }
    o.runHours = (o.runHours || 0) + hours;
    let slotFailed = false;
    if (o.runHours >= 24 - 1e-9) {
      o.runHours = Math.max(0, o.runHours - 24);
      if (this.sensHit(o, this.s.day, Math.random() < 0.0002 * mul)) o.hp = 0;
      // Vor dem Umbau konnten Sensoren einzelne Einschübe vormerken.
      for (const it of o.items || []) if (!it.b && it.fa != null && this.sensHit(it, this.s.day, false, o)) {
        it.b = 1; slotFailed = true; this.s.stats.failures = (this.s.stats.failures || 0) + 1;
        this.s.fac[id].lastFailure = this.s.day;
      }
    }
    a.dust = o.dust; a.hp = o.hp;
    a.tDevTarget = chipTemp(a.tInTarget, o.dust, o.hp);
    if (steady) a.tDev = a.tDevTarget;
    return this.conditionChange(o, id, hp, dust) || slotFailed;
  },
  cleanDevice(uid, quiet = false) {
    const o = this.findObj(uid); if (!needsCleaning(o, 0)) return false;
    const id = this.facOf(uid), dust = o.dust;
    if (o.items?.length > 1 && !this.knows('druckluft')) {
      // Erst beim einzelnen Putzen unterscheiden sich die Einschübe im Staub.
      for (const it of o.items) it.dust ??= dust;
      const dirtiest = o.items.reduce((a, b) => a.dust >= b.dust ? a : b);
      dirtiest.dust = 0;
      o.dust = o.items.reduce((sum, it) => sum + it.dust, 0) / o.items.length;
    } else o.dust = 0;
    if (!o.dust && o.items) for (const it of o.items) delete it.dust;
    if (dust >= 0.05 && !quiet) this.addEp('w', 3);
    if (o.dust < 0.8) this.finishIncident('dust', id, uid);
    if (!quiet) { this.dayUpdate(true); this.emit('objects', id); }
    return true;
  },
  canReplaceFan(o) { return isDevice(o) && !o.broken && o.hp > 0 && o.hp < 40; },
  replaceFan(uid, res) {
    const o = this.findObj(uid); if (!res?.ok || !this.knows('lueftertausch') || !this.canReplaceFan(o)) return false;
    o.hp = 70; this.restored(o); this.addEp('w', 10);
    this.dayUpdate(true); this.emit('objects', this.facOf(uid)); return true;
  },
  restored(o) {
    const id = this.facOf(o.uid);
    if (o.hp >= 40) this.finishIncident('fan', id, o.uid);
    if (o.hp >= 20) this.finishIncident('unstable', id, o.uid);
  },
};
