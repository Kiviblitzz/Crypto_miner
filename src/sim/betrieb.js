import { T } from '../i18n/index.js';
import { breakerHeat, hoursToTrip } from './stromkreis.js';
import { hourOffset, heatThrottle } from './thermik.js';

export const BETRIEB_METHODS = {
  incidentNeedsHand(e) {
    const f = this.s.fac[e.fac];
    if (!e.open || !f) return false;
    if (e.kind === 'breaker') return !f.lastw;
    if (e.kind === 'dust' && this.robiIn(e.fac).some((o) => this.summary?.[e.fac]?.per.get(o.uid)?.watt > 0)) return false;
    return true;
  },
  syncIncidents() {
    for (const e of this.s.inc) {
      if (!e.open) continue;
      const sm = this.summary[e.fac];
      if (e.kind === 'breaker') {
        if (!sm?.circuits[e.ck]?.tripped) this.finishIncident(e.kind, e.fac, e.ck);
        continue;
      }
      const a = sm?.per.get(e.uid);
      if (!a) {
        const to = this.facOf(e.uid);
        if (to && this.summary[to]) e.fac = to;
        else this.finishIncident(e.kind, e.fac, e.uid);
      }
    }
  },
  startIncident(kind, fac, target) {
    const s = this.s, box = kind === 'breaker';
    const existing = s.inc.find((v) => v.open && v.fac === fac && v.kind === kind && (v.uid ?? v.ck) === target);
    if (existing) return existing;
    const e = { kind, fac, uid: box ? null : target, ck: box ? target : null, day: s.day, hour: s.opsHours, open: true };
    const counts = s.stats.incidents ||= {};
    counts[kind] = (counts[kind] || 0) + 1;
    if (s.inc.length >= 20) {
      const i = s.inc.findIndex((v) => !v.open); s.inc.splice(i < 0 ? 0 : i, 1);
    }
    s.inc.push(e); this.emit('incident', e); return e;
  },
  finishIncident(kind, fac, target) {
    const e = this.s.inc?.find((v) => v.open && v.fac === fac && v.kind === kind && (v.uid ?? v.ck) === target);
    if (e) { e.open = false; this.emit('incidentDone', e); }
  },
  opsStep(hours) {
    const s = this.s;
    if (!Number.isFinite(hours) || hours <= 0) return;
    for (const id of s.unlocked) {
      if (this.summary?.[id]?.lastw !== !!s.fac[id].lastw) this.refreshOpsSites([id]);
    }
    // Direkte Aufrufe dürfen über Mitternacht hinausgehen. Der normale Bildtakt
    // endet genau an der Tagesgrenze und ruft dort selbst advanceDay auf.
    while (hours > 24 - s.opsHours + 1e-9) {
      const rest = 24 - s.opsHours;
      if (rest > 0) this.opsStep(rest);
      hours -= rest; this.advanceDay();
    }
    const end = Math.min(24, (s.opsHours || 0) + hours);
    while (s.opsHours < end - 1e-10) {
      const hour = Math.floor(s.opsHours + 1e-10) + 1;
      let dt = Math.min(end, hour) - s.opsHours;
      // Am Schaltzeitpunkt teilen: dieselben kWh im Einzelbild und im Tageslauf.
      for (const id of s.unlocked) {
        const f = s.fac[id], sm = this.summary?.[id]; if (!sm) continue;
        for (const c of sm.circuits) {
          const b = f.breakers[c.i];
          if (b.tripped) {
            if (f.lastw) dt = 0;
            else if (s.current !== id) dt = Math.min(dt, Math.max(0, 6 - b.away));
          } else if (!sm.tripped && !(s.day < s.flags.opsGrace)) dt = Math.min(dt, hoursToTrip(b.h, c.r));
        }
      }
      s.opsHours += dt;
      const tick = dt > 0 && Math.abs(hour - s.opsHours) < 1e-9;
      if (tick) s.opsHours = hour;
      this.opsSlice(dt, hour, tick);
    }
  },
  opsSlice(dt, hour, tick) {
    const s = this.s, grace = s.day < (s.flags.opsGrace || 0), offset = hourOffset(hour);
    const changed = [];
    for (const id of s.unlocked) {
      const f = s.fac[id], sm = this.summary?.[id]; if (!sm) continue;
      if (f.opsDay?.day !== s.day) f.opsDay = { day: s.day, tMax: null, trip: false, broken: false };
      const log = f.opsDay;
      if (sm.tripped || sm.circuits.some((c) => c.tripped)) log.trip = true;
      if (!sm.tripped && sm.rev > 0) log.tMax = Math.max(log.tMax ?? -Infinity, sm.tMax + offset);
      let dirty = false;
      for (const c of sm.circuits) {
        const b = f.breakers[c.i];
        if (b.tripped) {
          b.away = s.current === id ? 0 : b.away + dt;
          if (f.lastw || b.away >= 6 - 1e-10) {
            b.tripped = false; b.h = 0.6; b.away = 0; dirty = true;
            this.finishIncident('breaker', id, c.i);
          }
        } else if (!grace && !sm.tripped) {
          b.h = breakerHeat(b.h, c.r, dt);
          if (b.h >= 1) {
            b.tripped = true; b.away = 0; dirty = true;
            log.trip = true; log.trips = (log.trips || 0) + 1; f.lastTrip = s.day;
            for (const o of f.objects) {
              const a = sm.per.get(o.uid);
              if (a?.ck === c.i && a.watt > 0) this.damageDevice(o, 0.3, id);
            }
            this.startIncident('breaker', id, c.i);
            if (!s.flags.breakerIntro) {
              s.flags.breakerIntro = true;
              this.pushMsg({ from: 'Papa', text: T`Schalter raus? Nimm ein Gerät vom Kreis und leg den Schalter am Kasten wieder um.` });
            }
            s.flags.everTripped = true;
          }
        }
        c.h = b.h;
      }
      let sumT = 0, watts = 0;
      for (const o of f.objects) {
        const a = sm.per.get(o.uid);
        if (o.broken || a?.status === 'partial' || a?.status === 'broken') log.broken = true;
        if (!a || grace || !dt) continue;
        const t = a.tDev + offset;
        if (o.hotOff) {
          o.coolHours = t < 40 ? (o.coolHours || 0) + dt : 0;
          if (o.coolHours >= 2 - 1e-9) { delete o.hotOff; delete o.coolHours; dirty = true; this.finishIncident('hot', id, o.uid); }
        } else if (a.units.length && a.watt > 0 && !sm.tripped) {
          if (this.conditionHour(o, a, id, t, dt)) dirty = true;
          watts += a.watt; sumT += a.watt * a.tDev;
          if (tick && a.thr !== heatThrottle(a.tDev)) dirty = true;
          if (tick && t >= 46 && !o.broken && !f.breakers[a.ck].tripped) {
            o.hotOff = true; o.coolHours = 0; dirty = true;
            this.damageDevice(o, 1.5, id); this.startIncident('hot', id, o.uid);
          }
        }
      }
      if (watts > 0) f.temp = sm.temp = sumT / watts;
      if (dirty) changed.push(id);
    }
    if (changed.length) this.refreshOpsSites(changed);
  },
  refreshOpsSites(ids) {
    const old = this.dayRates(); this.summary = { ...this.summary };
    for (const id of ids) this.updateSiteSummary(id);
    this.mineMark(old, this.s.opsHours / 24);
    for (const id of ids) this.emit('objects', id);
    this.emit('refresh');
  },
  updateSiteSummary(id) {
    const sm = this.summary[id] = this.facSummary(id), f = this.s.fac[id];
    f.temp = sm.temp; f.tripped = sm.tripped;
  },
};
