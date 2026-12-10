// Aufträge von Leuten (Ruhephasen) – Methoden für Game. Daten und Texte: src/data/auftraege.js
//
// s.jobs = { on: [{ id, day (Zusage), until (Frist), n (Serie in Tagen) }], seen: {id: Tag des Angebots}, done: {id: Tag | 'miss' | 'no'},
//            mute: {Absender-ID: Tag, ab dem wieder Angebote kommen}, last: Tag des letzten Angebots,
//            gk: Zähler erledigter Kapitelziele, gDay: Tag, an dem sich daran zuletzt etwas getan hat }
// Angebot: ein Ereignis je Auftrag (auftrag_<id>, chain – kommt nur über jobsDay) mit „Machen“ / „Keine Zeit“. Ablehnen kostet nichts.
// Geprüft wird am Tagesende (jobsDay). Erfüllt: Belohnung + kurze Nachricht. Frist vorbei: 60 Tage keine Aufträge von der Person.
// Ohne Zufall: welcher Auftrag kommt, hängt nur vom Spielstand ab (Bots und Tests bleiben vergleichbar).
import { JOBS, JOB, JOB_QUIET, JOB_GAP, JOB_MAX, JOB_EXPIRE } from '../data/auftraege.js';
import { CHAPTERS, FACILITY } from '../data/world.js';
import { PLACEABLE, PART, FIRST_ASIC_DAY } from '../data/hardware.js';
import { toDay } from '../data/history.js';
import { T } from '../i18n/index.js';
import { hourOffset } from './thermik.js';
import { needsCleaning } from './zustand.js';

const JOB_MUTE_DAYS = 60;
const REL_NAME = { papa: 'Papa', mama: 'Mama', opa: 'Opa', deniz: 'Deniz' };
const nf = (d) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const usd = (v) => `${nf(0).format(Math.round(v))} $`;
const pct = (x) => `${nf(0).format(Math.round(x * 100))} %`;
function hashTxt(h) { const u = ['', 'k', 'M', 'G', 'T', 'P', 'E']; let i = 0; while (h >= 1000 && i < u.length - 1) { h /= 1000; i++; } return `${nf(h >= 100 ? 0 : h >= 10 ? 1 : 2).format(h)} ${u[i]}H/s`; }
const kwTxt = (kw) => (kw >= 1000 ? `${nf(1).format(kw / 1000)} MW` : `${nf(1).format(kw)} kW`);

export const jobEventId = (id) => 'auftrag_' + id;
// „1.500 $ · 1 Punkt · Papa +1“
export function jobRewardText(r = {}) {
  const out = [];
  if (r.cash) out.push(usd(r.cash));
  if (r.pts) out.push(`${r.pts} ${r.pts === 1 ? 'Punkt' : 'Punkte'}`);
  for (const [k, n] of Object.entries(r.rel || {})) out.push(`${REL_NAME[k] || k} +${n}`);
  return out.join(' · ');
}

// Ein Ereignis je Auftrag (game.js trägt sie in EVENTS/EVENT ein). logId: im Logbuch als „job:…“ (keine Story-Entscheidung, zählt nicht als Schlüsselmoment)
export const JOB_EVENTS = JOBS.map((j) => ({
  id: jobEventId(j.id), chain: true, job: j.id, logId: 'job:' + j.id, weight: 1, from: j.from, title: j.title, expire: JOB_EXPIRE, fallback: 1,
  text: `${j.ask}<br/><br/>Auftrag: <b>${j.goal}</b> · ${j.days} Tage Zeit`,
  choices: [
    { label: 'Machen', hint: () => T`Belohnung: ${jobRewardText(j.reward)} · Geplatzt: 2 Monate Funkstille`, fx: (g) => ({ do: () => g.jobAccept(j.id), log: `Auftrag von ${j.from}: ${j.title}` }), reply: `<b>${j.from}:</b> ${j.yes}` },
    { label: 'Keine Zeit', hint: 'Kostet nichts', noLog: true, fx: (g) => ({ do: () => g.jobDecline(j.id) }), reply: `<b>${j.from}:</b> ${j.no}` },
  ],
}));

export function jobsEmpty(day = 0) { return { on: [], seen: {}, done: {}, mute: {}, last: day, gk: -1, gDay: day }; }
// Alte Spielstände (ohne s.jobs) und kaputte Einträge
export function migrateJobs(s) {
  const J = s.jobs && typeof s.jobs === 'object' ? s.jobs : (s.jobs = jobsEmpty(s.day || 0));
  J.on = (Array.isArray(J.on) ? J.on : []).filter((a) => a && JOB[a.id]); J.seen ||= {}; J.done ||= {}; J.mute ||= {};
  if (!Number.isFinite(J.last)) J.last = s.day || 0; if (!Number.isFinite(J.gDay)) J.gDay = s.day || 0; if (!Number.isFinite(J.gk)) J.gk = -1;
  for (const a of J.on) { a.n = +a.n || 0; a.day = +a.day || s.day || 0; a.until = +a.until || (a.day + JOB[a.id].days); }
}

export const JOB_METHODS = {
  // ---------- Messen ----------
  jobStockGpu() { let n = 0; for (const [id, k] of Object.entries(this.s.bag || {})) if (PART[id]?.type === 'gpu') n += k; return n; },
  jobSites(j) { return j.site ? (this.s.unlocked.includes(j.site) && !this.siteGone?.(j.site) ? [j.site] : []) : this.liveSites(); },
  fleetIntact(sites, minHp = 0) {
    let found = false;
    for (const id of sites) for (const o of this.facObjects(id)) {
      if (o.items ? !o.items.length : !['rig', 'device'].includes(PLACEABLE[o.type]?.kind)) continue;
      found = true;
      if ((o.hp ?? 100) <= minHp || o.broken || o.items?.some((it) => it.b)) return false;
    }
    return found;
  },
  jobSiteHash(id, algo = 'sha256') { const sm = this.summary?.[id]; return sm && !sm.tripped ? (sm.hashByAlgo[algo] || 0) * sm.throttle : 0; },
  jobElecShare() {
    const rev = this.dailyProfit().rev; let elec = 0;
    for (const id of this.liveSites()) { const sm = this.summary?.[id]; if (sm && !sm.tripped) elec += Math.max(0, (sm.watt / 1000) * 24 - this.solarKwh(id)) * sm.elec; }
    return rev > 0.01 ? elec / rev : Infinity;
  },
  // Serien-Bedingung für heute (noTrip, cool, intact, load) – true: der Tag zählt
  jobDayOk(j) {
    const s = this.s, sites = this.jobSites(j); if (!sites.length) return false;
    const day = s.day - (this.advancing ? 1 : 0);
    const record = (id) => s.fac[id]?.opsDay?.day === day ? s.fac[id].opsDay : null;
    if (j.kind === 'noTrip') return sites.every((id) => !record(id)?.trip && !this.summary?.[id]?.tripped && !s.fac[id]?.breakers?.some((b) => b.tripped));
    if (j.kind === 'cool') return sites.every((id) => {
      const sm = this.summary?.[id];
      if (!sm || sm.tripped || !Object.values(sm.hashByAlgo).some((h) => h > 0)) return false;
      const now = sm.tMax + hourOffset(this.advancing ? 24 : s.opsHours);
      return Math.max(sm.tMax, now, record(id)?.tMax ?? -Infinity) <= j.arg;
    });
    if (j.kind === 'intact') return sites.every((id) => !record(id)?.broken && s.fac[id].lastFailure !== day && this.fleetIntact([id]));
    if (j.kind === 'load') return sites.every((id) => {
      const sm = this.summary?.[id];
      return sm?.circuits?.length > 0 && !sm.tripped && !record(id)?.trip && sm.circuits.every((c) => c.r <= 1 && !c.tripped);
    });
    return false;
  },
  // Stand eines Auftrags: [jetzt, Ziel, Text]. a: aktiver Eintrag (Serien), sonst Stand ohne Serie
  jobMeasure(j, a = null) {
    const s = this.s, sites = this.jobSites(j), n = j.n;
    switch (j.kind) {
      case 'noTrip': case 'cool': case 'intact': case 'load': { const k = a?.n || 0; return [k, n, `${k}/${n} Tage`]; }
      case 'clean': {
        const ok = sites.length > 0 && sites.every((id) => !this.facObjects(id).some((o) => needsCleaning(o)));
        return [Number(ok), 1, ok ? T`Entstaubt` : T`Noch Staub`];
      }
      case 'fit': {
        const ok = this.fleetIntact(sites, j.arg);
        return [Number(ok), 1, ok ? T`In Schuss` : T`Pflege fällig`];
      }
      case 'hash': { const h = sites.reduce((x, id) => x + this.jobSiteHash(id, j.arg || 'sha256'), 0); return [h, n, `${hashTxt(h)} / ${hashTxt(n)}`]; }
      case 'power': { const id = sites[0], P = id && FACILITY[id].power; const cur = id ? s.fac[id].power || 0 : 0; return [cur, n, P ? `${kwTxt(P[cur].kw)} / ${kwTxt(P[Math.min(n, P.length - 1)].kw)}` : '–']; }
      case 'rigGpu': { let k = 0; for (const id of sites) for (const o of s.fac[id]?.objects || []) if (o.parts && PLACEABLE[o.type]?.kind === 'rig' && (o.parts.gpus?.length || 0) >= (j.arg || 1) && this.pcRuns(o)) k++; return [k, n, `${k}/${n} ${j.unit || 'Rigs'}`]; }
      case 'coolers': { let k = 0; for (const id of sites) for (const o of s.fac[id]?.objects || []) { const d = PLACEABLE[o.type]; if (d?.kind === 'cooling' && (d.cool || 0) >= (j.arg || 0)) k++; } return [k, n, `${k}/${n} Klimageräte`]; }
      case 'stockGpu': { const k = this.jobStockGpu(); return [k, n, `${k}/${n} Karten`]; }
      case 'asics': { const k = this.helpers().asics(); return [k, n, `${k}/${n} ASICs`]; }
      case 'elecShare': { const x = this.jobElecShare(); return [x <= n ? 1 : Number.isFinite(x) ? n / x : 0, 1, Number.isFinite(x) ? `${pct(x)} · Ziel unter ${pct(n)}` : `kein Ertrag · Ziel unter ${pct(n)}`]; }
      case 'use': { const u = sites[0] ? this.facUse(sites[0]) : 0; return [u, n, `${pct(u)} / ${pct(n)}`]; }
    }
    return [0, 1, ''];
  },
  jobProgress(j, a = null) { const [cur, tgt] = this.jobMeasure(j, a); return tgt > 0 ? Math.max(0, Math.min(1, cur / tgt)) : 0; },
  // ---------- Wann kommt ein Angebot? ----------
  // Ruhig: alle Kapitelziele erledigt und Warten aufs Datum oder Sparen (idlePhase), das offene Ziel wartet auf die ersten ASICs,
  // oder seit JOB_QUIET Tagen kein Kapitelziel geschafft. Nach dem Sieg (Endlosmodus) immer.
  jobQuiet() {
    const s = this.s, J = s.jobs; if (!s.flags?.miningStarted || s.learn?.cur) return false;
    const ch = CHAPTERS[s.chapter]; if (!ch) return true;
    if (this.idlePhase(ch)) return true;
    if (ch.goals.some((go) => go.id === 'asic' && !s.goals.asic) && s.day < FIRST_ASIC_DAY) return true;
    return s.day - (J?.gDay ?? s.day) >= JOB_QUIET;
  },
  jobOk(j) {
    const s = this.s, J = s.jobs, c = s.chapter;
    if (J.seen[j.id] || J.done[j.id] || J.on.some((a) => a.id === j.id)) return false;
    if (s.day < J.mute?.[j.who || j.contact]) return false;
    if (j.ch && (c < j.ch[0] || c > j.ch[1])) return false;
    if (j.site && (!s.unlocked.includes(j.site) || this.siteGone?.(j.site))) return false;
    if (j.when?.from && s.day < toDay(j.when.from)) return false;
    if (j.when?.to && s.day > toDay(j.when.to)) return false;
    if (j.who === 'deniz' && s.flags.denizLeft && !s.flags.denizReturned) return false; // Deniz arbeitet gerade bei MONOLITH
    if (j.contact && !s.contacts?.[j.contact]?.met) return false; // Geschäftskontakt erst, wenn man ihn kennt
    if (j.cond && !j.cond(s, this)) return false;
    return this.jobProgress(j) < 1; // schon erfüllt: kein Auftrag
  },
  jobOffer() { return JOBS.find((j) => this.jobOk(j)) || null; },
  // ---------- Tagesende ----------
  jobsDay(day = this.s.day) {
    const s = this.s; if (!s?.jobs) return; const J = s.jobs;
    const gk = s.chapter * 1000 + Object.keys(s.goals || {}).length; if (gk !== J.gk) { J.gk = gk; J.gDay = day; } // Fortschritt bei den Kapitelzielen
    for (const a of [...J.on]) {
      const j = JOB[a.id]; if (!j) { J.on = J.on.filter((x) => x !== a); continue; }
      if (j.kind === 'noTrip' || j.kind === 'cool' || j.kind === 'intact' || j.kind === 'load') a.n = this.jobDayOk(j) ? (a.n || 0) + 1 : 0;
      if (this.jobProgress(j, a) >= 1) this.jobFinish(a, true);
      else if (day >= a.until) this.jobFinish(a, false);
    }
    if (J.on.length >= JOB_MAX || s.ev?.open || day - J.last < JOB_GAP || day - (s.ev?.last || 0) < 3 || !this.jobQuiet()) return;
    const j = this.jobOffer(); if (!j) return;
    J.seen[j.id] = day; J.last = day;
    this.openEvent(EVENT_OF(j.id), jobEventId(j.id) + ':' + day);
  },
  jobAccept(id) {
    const s = this.s, j = JOB[id]; if (!j || !s.jobs || s.jobs.on.some((a) => a.id === id) || s.jobs.on.length >= JOB_MAX) return false;
    s.jobs.on.push({ id, day: s.day, until: s.day + j.days, n: 0 }); this.emit('jobs'); return true;
  },
  jobDecline(id) { const s = this.s; if (!s.jobs || !JOB[id]) return false; s.jobs.done[id] ||= 'no'; this.emit('jobs'); return true; },
  jobFinish(a, ok) {
    const s = this.s, J = s.jobs, j = JOB[a.id]; J.on = J.on.filter((x) => x !== a); J.done[a.id] = ok ? s.day || 1 : 'miss';
    if (ok) {
      const r = j.reward || {}; this.applyFx({ cash: r.cash || 0, rel: r.rel || {} }); if (r.pts) this.givePoints?.(r.pts);
      this.pushMsg({ from: j.from, text: j.done });
      this.toast(`Auftrag erledigt: ${j.title} · ${jobRewardText(r)}`, 'good', 6000);
      this.logStory('job:' + j.id, `Auftrag erledigt: ${j.title}`);
    } else {
      (J.mute ||= {})[j.who || j.contact] = s.day + JOB_MUTE_DAYS;
      this.pushMsg({ from: j.from, text: j.miss, quiet: true });
      this.toast(T`Auftrag geplatzt: ${j.title}. ${j.from} meldet sich erst mal nicht.`, 'info', 6000);
    }
    this.emit('jobs');
  },
  // ---------- Oberfläche ----------
  // [{ id, from, title, goal, progress (0..1), progressText („12/30 Tage“), daysLeft, reward („1.500 $ · 1 Punkt“) }]
  jobs() {
    const s = this.s; if (!s?.jobs) return [];
    return s.jobs.on.filter((a) => JOB[a.id]).map((a) => { const j = JOB[a.id], [, , txt] = this.jobMeasure(j, a); return { id: j.id, from: j.from, title: j.title, goal: j.goal, progress: this.jobProgress(j, a), progressText: txt, daysLeft: Math.max(0, a.until - s.day), reward: jobRewardText(j.reward) }; });
  },
};
// Ereignis zu einem Auftrag (ohne Import aus events.js: game.js trägt JOB_EVENTS dort ein)
const JOB_EVENT = Object.fromEntries(JOB_EVENTS.map((e) => [e.job, e]));
const EVENT_OF = (id) => JOB_EVENT[id];
