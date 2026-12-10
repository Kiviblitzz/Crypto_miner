import { T } from '../i18n/index.js';
import { breakerHeat, hoursToTrip } from './stromkreis.js';
import { hourOffset, heatThrottle, stepThermal, throttleDevice, HEAT_LIMIT, HEAT_RESTART } from './thermik.js';

function trimIncidents(s) {
  let extra = s.inc.length - 20;
  if (extra <= 0) return;
  s.inc = s.inc.filter(e => {
    if (e.open || !extra) return true;
    extra--; return false;
  });
}

export const BETRIEB_METHODS = {
  incidentNeedsHand(e) {
    const f = this.s.fac[e.fac];
    if (!e.open || !f || e.kind === 'heatPause') return false;
    if (e.kind === 'breaker') return !(f.lastw || (this.knows('robo_schalter') && this.poweredRobis(e.fac).length));
    if (e.kind === 'dust' && this.knows('robo_putzt') && this.poweredRobis(e.fac).length) return false;
    return true;
  },
  syncIncidents() {
    for (const e of this.s.inc) {
      if (!e.open) continue;
      const sm = this.summary[e.fac];
      if (e.kind === 'heatPause') {
        if (!sm?.heatPaused) this.finishIncident(e.kind, e.fac, null);
        continue;
      }
      if (e.kind === 'breaker') {
        if (!sm?.circuits[e.ck]?.tripped) this.finishIncident(e.kind, e.fac, e.ck);
        continue;
      }
      const a = sm?.per.get(e.uid);
      if (a && e.kind === 'dust' && a.dust < 0.8) this.finishIncident(e.kind, e.fac, e.uid);
      if (!a) {
        const to = this.facOf(e.uid);
        if (to && this.summary[to]) e.fac = to;
        else this.finishIncident(e.kind, e.fac, e.uid);
      }
    }
    trimIncidents(this.s);
  },
  startIncident(kind, fac, target, count) {
    const s = this.s, box = kind === 'breaker';
    const existing = s.inc.find((v) => v.open && v.fac === fac && v.kind === kind && (v.uid ?? v.ck) === target);
    if (existing) return existing;
    const e = { kind, fac, uid: box ? null : target, ck: box ? target : null, day: s.day, hour: s.opsHours, open: true };
    if (count != null) e.count = count;
    const counts = s.stats.incidents ||= {};
    counts[kind] = (counts[kind] || 0) + 1;
    s.inc.push(e); trimIncidents(s); this.emit('incident', e); return e;
  },
  finishIncident(kind, fac, target) {
    const e = this.s.inc?.find((v) => v.open && v.fac === fac && v.kind === kind && (v.uid ?? v.ck) === target);
    if (e) { e.open = false; trimIncidents(this.s); this.emit('incidentDone', e); }
  },
  // Ohne Spieluhr rechnet der Tageslauf mit dem stationären Feld.
  opsStep(hours, steady = this.s.speed == null || this.s.speed >= 3) {
    const s = this.s;
    if (!Number.isFinite(hours) || hours <= 0) return;
    // Direkte Aufrufe dürfen über Mitternacht hinausgehen. Der normale Bildtakt
    // endet genau an der Tagesgrenze und ruft dort selbst advanceDay auf.
    while (hours > 24 - s.opsHours + 1e-9) {
      const rest = 24 - s.opsHours;
      if (rest > 0) this.opsStep(rest, steady);
      hours -= rest; this.advanceDay();
    }
    if (steady) {
      const sites = s.unlocked.filter(id => this.summary[id]?.heatPending || this.summary[id]?.heatRestart);
      if (sites.length) this.refreshOpsSites(sites, null);
    }
    const end = Math.min(24, (s.opsHours || 0) + hours);
    while (s.opsHours < end - 1e-10) {
      const hour = Math.floor(s.opsHours + 1e-10) + 1;
      const second = (Math.floor(s.opsHours * 3600 + 1e-7) + 1) / 3600;
      let dt = Math.min(end, hour) - s.opsHours;
      // Am Schaltzeitpunkt teilen: dieselben kWh im Einzelbild und im Tageslauf.
      for (const id of s.unlocked) {
        const f = s.fac[id], sm = this.summary?.[id]; if (!sm) continue;
        // Den Temperaturschutz am selben Spielsekundentakt ablesen, auch in langen Bildern.
        if (!steady && ((sm.thermalWatch && !(s.day < s.flags.opsGrace)) || sm.heatPending || sm.heatRestart)) dt = Math.min(dt, second - s.opsHours);
        if (steady && sm.thermalWatch && !(s.day < s.flags.opsGrace)) {
          for (const o of f.objects) {
            if (o.hotOff && o.coolHours > 0 && o.coolHours < 2)
              dt = Math.min(dt, 2 - o.coolHours);
          }
        }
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
      const probe = steady ? tick : dt > 0 && Math.abs(second - s.opsHours) < 1e-10;
      this.opsSlice(dt, hour, tick, steady, probe);
    }
  },
  opsSlice(dt, hour, tick, steady, probe) {
    const s = this.s, grace = s.day < (s.flags.opsGrace || 0), offset = hourOffset(steady ? hour : s.opsHours);
    const changed = [];
    let oldRates, refresh = false;
    // HUD und offener Inspektor lesen beim Refresh. Höchstens einmal je realer Sekunde.
    const seconds = s.speed === 2 ? 60 : 3600;
    const show = !steady && Math.floor(s.opsHours * seconds) !== Math.floor((s.opsHours - dt) * seconds);
    for (const id of s.unlocked) {
      const f = s.fac[id], sm = this.summary?.[id]; if (!sm) continue;
      if (dt && steady && sm.fieldRest) refresh = true;
      const ramp = dt > 0 && s.speed != null && stepThermal(sm, id, dt, steady);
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
        } else if (!grace) {
          b.h = breakerHeat(b.h, sm.mainTrip ? 0 : c.r, dt);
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
        if (!a || !dt) continue;
        if (show && Math.round(a.tIn * 10) !== a.shownIn) {
          a.shownIn = Math.round(a.tIn * 10); refresh = true;
        }
        const t = a.tDev + offset;
        if (!grace && o.hotOff && (steady || probe)) {
          o.coolHours = t < 40 ? (o.coolHours || 0) + (steady ? dt : 1 / 3600) : 0;
          if (o.coolHours >= 2 - 1e-9) { delete o.hotOff; delete o.coolHours; dirty = true; this.finishIncident('hot', id, o.uid); }
        } else if (!grace && a.units.length && a.watt > 0 && !sm.tripped) {
          const target = a.tDevTarget;
          if (this.conditionHour(o, a, id, t, dt, !ramp)) dirty = true;
          if (ramp) a.tDev += (a.tDevTarget - target) * ramp.device;
          watts += a.watt; sumT += a.watt * a.tDevTarget;
          if (steady && tick && a.thr !== heatThrottle(a.tDev)) dirty = true;
          if (probe && (steady ? t : a.tDev + offset) >= 46 && !o.broken && !f.breakers[a.ck].tripped) {
            o.hotOff = true; o.coolHours = 0; dirty = true;
            this.damageDevice(o, 1.5, id); this.startIncident('hot', id, o.uid);
          }
        }
        if (s.speed != null && a.units.length && !sm.tripped) {
          const thr = heatThrottle(a.tDev + (steady ? 0 : offset));
          if (a.thr !== thr) {
            oldRates ??= this.dayRates();
            throttleDevice(sm, a, thr);
          }
        }
      }
      if (watts > 0) {
        const target = sumT / watts;
        if (ramp) sm.temp += (target - sm.tempTarget) * ramp.room;
        sm.tempTarget = target;
      }
      if (!ramp && dt) sm.temp = sm.tempTarget;
      f.temp = sm.temp;
      if (!steady && probe && ((sm.heatPending && sm.temp >= HEAT_LIMIT) || (sm.heatRestart && sm.temp <= HEAT_RESTART))) dirty = true;
      if (show && Math.round(sm.temp * 10) !== sm.shownTemp) {
        sm.shownTemp = Math.round(sm.temp * 10); refresh = true;
      }
      if (dirty) changed.push(id);
    }
    if (oldRates) { this.rateCache = null; this.mineMark(oldRates, s.opsHours / 24); }
    if (changed.length) this.refreshOpsSites(changed, steady ? null : this.summary);
    else if (refresh) this.emit('refresh');
  },
  refreshOpsSites(ids, previous = this.s.speed <= 2 ? this.summary : null) {
    const old = this.dayRates(); this.summary = { ...this.summary };
    for (const id of ids) this.updateSiteSummary(id, previous);
    this.mineMark(old, this.s.opsHours / 24);
    for (const id of ids) this.emit('objects', id);
    this.emit('refresh');
  },
  updateSiteSummary(id, previous) {
    const sm = this.summary[id] = this.facSummary(id, this.s.day, null, previous), f = this.s.fac[id];
    f.temp = sm.temp; f.tripped = sm.tripped;
    const key = 'heatWait:' + id;
    if (sm.heatRestart) {
      const runs = {};
      for (const [uid, a] of sm.per) for (const u of a.units) {
        if (!u.heatHeld) continue;
        const group = u.type || (u.dual ? 'dual' : 'main');
        (runs[uid] ||= {})[group] = u.idle ? 0 : Math.round((u.n || 1) * (u.part ?? 1));
      }
      this.s.flags[key] = runs;
    } else delete this.s.flags[key];
    if (!sm.heatPaused || sm.heatStopped) this.finishIncident('heatPause', id, null);
    if (sm.heatStopped) this.startIncident('heatPause', id, null, sm.heatStopped);
  },
};
