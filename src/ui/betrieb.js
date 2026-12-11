import { dayToDate } from '../data/history.js';
import { FACILITY } from '../data/world.js';
import { PLACEABLE } from '../data/hardware.js';
import { zoneOf } from '../sim/stromkreis.js';
import { conditionStage, needsCleaning } from '../sim/zustand.js';
import { T, dateShort, num } from '../i18n/index.js';
import { playMinigame } from './minigame.js';
import { icon } from './icons.js';
import './betrieb.css';

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const grace = (g) => g.s.flags?.opsGrace > g.s.day;
const pct = (v) => T`${num(v * 100)} %`;
const boxLabel = (id) => T`Sicherungskasten · ${FACILITY[id].short}`;
const isDevice = (o) => ['rig', 'device', 'holder'].includes(PLACEABLE[o.type]?.kind);
const HEAT_OFF = 46; // Hitzeschutz in src/sim/betrieb.js (opsStep).
const alarmKind = { main: 'trip', breaker: 'trip', hot: 'heat', heatPause: 'heat', heating: 'heat', unstable: 'fan', fan: 'fan', dust: 'dust' };
const priority = Object.keys(alarmKind);
const boxAlarm = (e) => e.kind === 'main' || e.kind === 'breaker';
const mainTripText = () => T`Hauptsicherung raus`;
const switchTripText = (name) => T`Schalter ${name} raus`;
const circuitTone = (sm, c) => sm.mainTrip || c.tripped || c.r >= 1.13 ? 'bad' : c.r >= 1 ? 'warn' : 'ok';
export function powerOutText(sm, ck) {
  if (sm?.mainTrip) return mainTripText();
  const c = ck == null ? (sm?.tripped && sm.circuits.find((c) => c.tripped)) : sm?.circuits[ck];
  return c?.tripped ? switchTripText(c.name) : '';
}

export function circuitLoad(sm) {
  if (sm.circuits.length < 2) return '';
  const trip = sm.circuits.find((c) => c.tripped);
  if (trip) return `<span class="cp circuit-load bad">${esc(switchTripText(trip.name))}</span>`;
  const c = sm.circuits.reduce((a, b) => b.r > a.r ? b : a);
  if (c.r < 0.5) return '';
  const tone = circuitTone(sm, c);
  return `<span class="cp circuit-load ${tone}">${esc(T`Kreis ${c.name} ${pct(c.r)}`)}</span>`;
}

function incidents(g) {
  const all = (g.s.inc || []).filter((e) => e.open && alarmKind[e.kind] && g.s.unlocked.includes(e.fac) &&
    (boxAlarm(e) || e.kind === 'heatPause' || g.facOf(e.uid) === e.fac));
  for (const fac of g.s.unlocked) {
    if (g.summary[fac]?.mainTrip) all.push({ kind: 'main', fac, open: true, day: g.s.day, hour: g.s.opsHours });
  }
  return all;
}

function heatWarnings(g) {
  const warnings = [];
  for (const fac of g.s.unlocked) {
    const sm = g.summary[fac];
    const soon = sm?.heatPauseSoon || 0;
    if (!soon && !(sm?.temp < HEAT_OFF && sm.tempTarget > HEAT_OFF)) continue;
    let uid, hottest = -Infinity;
    for (const [id, a] of sm.per) {
      if ((!soon || a.willPause) && a.watt > 0 && a.units.length && a.tDev > hottest) { uid = id; hottest = a.tDev; }
    }
    if (uid != null) warnings.push({ kind: 'heating', fac, uid, open: true, day: g.s.day, hour: g.s.opsHours, target: sm.tempTarget, soon });
  }
  return warnings;
}

function incidentText(g, e) {
  const site = FACILITY[e.fac].short;
  if (e.kind === 'heating') {
    if (e.soon === 1) return T`${site} wird zu heiß · 1 Gerät pausiert bald`;
    if (e.soon) return T`${site} wird zu heiß · ${num(e.soon)} Geräte pausieren bald`;
    return T`${site} heizt auf ${num(e.target)} °C`;
  }
  if (e.kind === 'heatPause') return e.count === 1 ? T`${site} zu heiß · 1 Gerät pausiert` : T`${site} zu heiß · ${num(e.count)} Geräte pausiert`;
  const o = e.uid == null ? null : g.findObj(e.uid), d = PLACEABLE[o?.type];
  const name = d?.short || d?.name || T`Gerät`;
  switch (e.kind) {
    case 'main': return mainTripText();
    case 'breaker': {
      const name = g.summary[e.fac]?.circuits[e.ck]?.name ?? String.fromCharCode(65 + e.ck);
      return switchTripText(name);
    }
    case 'hot': return T`${name} zu heiß`;
    case 'fan': return T`${name}: Lüfter schleift`;
    case 'unstable': return T`${name} instabil`;
    case 'dust': return T`${name} stark verstaubt`;
  }
}

export function initBetrieb(ui) {
  const g = ui.g, top = document.getElementById('top'), notices = document.getElementById('notices');
  const cards = document.getElementById('notice-cards');
  const dock = document.getElementById('dock'), date = document.getElementById('rbox');
  const position = () => {
    const root = document.documentElement;
    root.style.setProperty('--notice-top', `${Math.ceil(top.getBoundingClientRect().bottom + 8)}px`);
    const hudEdge = Math.max(top.getBoundingClientRect().bottom, dock.getBoundingClientRect().bottom, date.getBoundingClientRect().bottom);
    const scale = Number(getComputedStyle(root).getPropertyValue('--ui-skala')) || 1;
    root.style.setProperty('--insp-top', `calc(${Math.ceil(hudEdge / scale)}px + var(--sp-2))`);
    root.style.setProperty('--notice-height', `${Math.ceil(notices.offsetHeight)}px`);
  };
  const resize = new ResizeObserver(position);
  for (const node of [top, notices, dock, date]) resize.observe(node);
  window.addEventListener('resize', position);
  // Die Lernkarte wird vom Fähigkeiten-Baum am body angehängt.
  new MutationObserver((changes) => {
    for (const change of changes) for (const node of change.addedNodes) {
      if (node.id === 'lvup') cards.prepend(node);
    }
  }).observe(document.body, { childList: true });
  let queued = false;
  const update = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; ui.sites(); });
  };
  g.on('incident', (e) => {
    if (!grace(g) && g.incidentNeedsHand(e)) {
      ui.audio?.alarm?.(alarmKind[e.kind]);
      if (e.kind === 'breaker') ui.audio?.breakerTrip?.();
    }
    update();
  });
  g.on('incidentDone', update);
}

function pinBrakeAlarm(ui, e) {
  if (grace(ui.g) || !alarmKind[e.kind] || !document.getElementById('notices').checkVisibility() ||
      ui.w.cine || ui.sleeping || ui.paused || ui.modalKind || ui.mk?.where) return false;
  const pin = { e, state: ui.g.s };
  ui.brakeAlarm = pin;
  setTimeout(() => {
    if (ui.brakeAlarm !== pin) return;
    ui.brakeAlarm = null;
    ui.sites();
  }, 6500);
  return true;
}

export function showBrakeAlarm(ui, e) {
  if (!pinBrakeAlarm(ui, e)) return false;
  ui.sites();
  return true;
}

export function updateBetriebHUD(ui, sites) {
  const all = incidents(ui.g);
  for (const site of sites.querySelectorAll('.site[data-fac]')) {
    const id = site.dataset.fac;
    betriebSite(ui, site, id, all.filter((e) => e.fac === id));
  }
  updateBetriebAlarm(ui, all);
}

export function updateBetriebAlarm(ui, all = incidents(ui.g)) {
  const g = ui.g, s = g.s, alarm = document.getElementById('alarm');
  const warnings = grace(g) ? [] : heatWarnings(g);
  const hereWarning = warnings.find((e) => e.fac === s.current);
  const activePin = () => ui.brakeAlarm?.state === s ? ui.brakeAlarm.e : null;
  const pin = activePin();
  if ((!pin || pin.fac !== s.current || pin.kind === 'heating') &&
      hereWarning && !hereWarning.soon && s.speed > 3 && !s.flags.noBrake && g.incidentNeedsHand(hereWarning)) {
    // Wie bei echten Vorfällen: denselben Bremsgrund erst nach sechs Spielstunden wieder zulassen.
    if (ui.heatBrake?.state !== s) ui.heatBrake = { state: s, times: new Map() };
    const hour = s.day * 24 + s.opsHours, times = ui.heatBrake.times;
    if (hour - (times.get(s.current) ?? -Infinity) >= 6 && pinBrakeAlarm(ui, hereWarning)) {
      times.set(s.current, hour);
      ui.setSpeed(3);
    }
  }
  const open = grace(g) ? [] : [...all, ...warnings].map((e) => ({ e, hand: !e.soon && g.incidentNeedsHand(e) }));
  open.sort((a, b) => Number(b.hand) - Number(a.hand) || priority.indexOf(a.e.kind) - priority.indexOf(b.e.kind) ||
    Number(b.e.fac === g.s.current) - Number(a.e.fac === g.s.current) || b.e.day - a.e.day || b.e.hour - a.e.hour);
  const reason = activePin();
  const pinned = reason?.fac === s.current ? (reason.kind === 'heating' ? hereWarning : reason) : null;
  if (reason?.kind === 'heating' && !warnings.some((e) => e.fac === reason.fac)) ui.brakeAlarm = null;
  const first = pinned ? { e: pinned, hand: true } : open[0];
  alarm.classList.toggle('hidden', !first);
  if (!first) { alarm.replaceChildren(); delete alarm.dataset.incident; alarm.classList.remove('alarm-pulse'); return; }
  const { e, hand } = first, here = e.fac === g.s.current;
  const more = open.length - Number(open.some((item) => item.e === e));
  const heatPause = e.kind === 'heatPause';
  const place = e.kind === 'heating' || heatPause ? '' : `<span class="alarm-place"> · ${esc(FACILITY[e.fac].short)}</span>`;
  const text = `${icon('warnung', 18, 'alarm-icon')}<span class="alarm-text">${esc(incidentText(g, e))}</span>${place}${more > 0 ? `<b>${esc(T`+${num(more)}`)}</b>` : ''}`;
  alarm.classList.toggle('bad', hand); alarm.classList.toggle('warn', !hand);
  const action = boxAlarm(e) ? T`Zum Kasten` : T`Ansehen`;
  const markup = `<div class="alarm-info">${text}${here || heatPause || boxAlarm(e) ? `<button class="btn small" type="button">${esc(action)}</button>` : ''}</div>`;
  const incident = [e.kind, e.fac, e.uid, e.ck].join(':');
  if (alarm.dataset.incident !== incident) {
    alarm.dataset.incident = incident;
    alarm.classList.remove('alarm-pulse');
    void alarm.offsetWidth;
    alarm.classList.add('alarm-pulse');
  }
  if (alarm.dataset.content !== markup || !alarm.firstChild) { alarm.innerHTML = markup; alarm.dataset.content = markup; }
  const b = alarm.querySelector('button');
  if (b) b.onclick = () => {
    if ((!boxAlarm(e) && !heatPause && e.fac !== g.s.current) || (!pinned && !e.open)) return;
    if (ui.mk?.where || document.body.classList.contains('show-build')) ui.resume();
    if (boxAlarm(e)) openBreakerBox(ui, e.fac);
    else if (heatPause) {
      const paused = [...(g.summary[e.fac]?.per || [])].find(([, a]) => a.units.some((u) => u.heatHeld > 0));
      if (!paused) return;
      if (e.fac !== g.s.current) {
        // Wie beim entfernten Sicherungskasten: Gerät vom Standort aus ansehen.
        ui.closeModal();
        ui.inspect(paused[0]);
      } else ui.openInspector(paused[0]);
    }
    else if (g.facOf(e.uid) === e.fac) ui.openInspector(e.uid);
  };
}

function betriebSite(ui, site, id, open) {
  const name = site.querySelector('.n');
  const sm = ui.g.summary[id];
  const trips = sm?.circuits.filter((c) => c.tripped).map((c) => switchTripText(c.name)) || [];
  const trip = sm?.mainTrip ? mainTripText() : trips.join(' · ');
  if (!open.length && !trip) return;
  site.classList.add('betrieb-vorfall');
  const bad = trip || open.some((e) => ui.g.incidentNeedsHand(e));
  const text = esc(T`Offener Vorfall`);
  if (trip) {
    const b = h(`<button type="button" class="chip bad" title="${esc(trip)}" aria-label="${esc(T`${trip} · ${boxLabel(id)}`)}">${icon('warnung', 16)} ${esc(trip)}</button>`);
    b.onclick = (e) => { e.stopPropagation(); openBreakerBox(ui, id); };
    name.append(b);
  } else name.append(h(`<span class="chip ${bad ? 'bad' : 'warn'}" title="${text}" aria-label="${text}">${icon('warnung', 16)}</span>`));
}

export function betriebCompany(ui, id) {
  const row = h(`<div class="fx-row card"><div class="fx-t"><b>${icon('kasten', 18)} ${esc(T`Sicherungskasten`)}</b></div><button type="button" class="btn small" aria-label="${esc(boxLabel(id))}">${esc(T`Öffnen`)}</button></div>`);
  const button = row.querySelector('button');
  button.id = 'bude-kasten-' + id;
  button.onclick = () => {
    const card = row.closest('.modal-card'), scroll = card.scrollTop;
    openBreakerBox(ui, id);
    ui.onModalClose = () => {
      ui.company('expansions');
      card.scrollTop = scroll;
      document.getElementById(button.id)?.focus({ preventScroll: true });
    };
  };
  return row;
}

const load = (r, tone) => `<div class="load progress-bar ${tone}" style="--r:${r}" aria-hidden="true"><i style="width:${Math.min(1, Math.max(r, 0)) * 100}%"></i></div>`;
const watts = (watt, cap) => esc(T`${num(watt)} / ${num(cap)} W`);

export function openBreakerBox(ui, facId) {
  const g = ui.g;
  if (!g.s.unlocked.includes(facId)) return;
  const body = h(`<section class="breakerbox"><h2 class="modal-head">${icon('kasten')}${esc(boxLabel(facId))}</h2><div class="breaker-content"><div class="breaker-main"></div><div class="breaker-list"></div><div class="breaker-notes" aria-live="polite"></div></div></section>`);
  const main = body.querySelector('.breaker-main'), list = body.querySelector('.breaker-list');
  const notes = body.querySelector('.breaker-notes');
  let mainHtml, listHtml, notesHtml;
  const draw = () => {
    const sm = g.summary[facId] ?? g.facSummary(facId), f = g.s.fac[facId], cap = sm.capKw * 1000;
    const mainState = sm.mainTrip ? mainTripText() : T`Hauptsicherung · an`;
    const mainHelp = sm.mainTrip ? `<div>${esc(T`Geräte ausschalten oder drosseln. Der Strom kommt von selbst zurück.`)}</div>` : '';
    const mainRatio = cap > 0 ? sm.watt / cap : 0;
    const mainTone = sm.mainTrip || mainRatio >= 1 ? 'bad' : mainRatio >= 0.8 ? 'warn' : 'good';
    const nextMain = `<div class="breaker ${sm.mainTrip ? 'tripped' : 'on'}">
      <div class="betrieb-line"><span class="eyebrow tag">${esc(T`Hauptanschluss`)}</span><b class="number">${watts(sm.watt, cap)}</b></div>
      ${load(mainRatio, mainTone)}<div class="breaker-state"><i></i>${esc(mainState)}</div>${mainHelp}</div>${f.lastw ? `<div>${esc(T`Lastwächter aktiv`)}</div>` : ''}${grace(g) ? `<div>${esc(T`Schonfrist bis ${dateShort(dayToDate(g.s.flags.opsGrace))}: bis dahin fällt nichts aus.`)}</div>` : ''}`;
    if (nextMain !== mainHtml) { main.innerHTML = nextMain; mainHtml = nextMain; }
    const warnings = [];
    const devices = sm.circuits.map(() => []);
    for (const o of f.objects) {
      if (isDevice(o) || PLACEABLE[o.type]?.watt > 0) devices[g.circuitOf(o, facId)]?.push(o);
    }
    const nextList = sm.circuits.map((c) => {
      // Bei offenem Schalter ist die gemessene Last null. Für den Hinweis zählt der Bedarf beim Einschalten.
      const demand = c.tripped && !f.cut && !f.mothball && !g.diyOff(facId) ? devices[c.i].reduce((w, o) => w + (o.hotOff ? 0 : g.analyze(o, g.s.day, sm.elec, facId).watt), 0) : 0;
      const warning = demand > c.cap ? T`Noch zu viel Last. Steck ein Gerät um.` :
        !sm.mainTrip && !c.tripped && c.r > 1.13 && c.h >= 0.6 ? T`Noch zu viel Last. Fällt gleich wieder.` : '';
      if (warning) warnings.push(T`Kreis ${c.name} · ${warning}`);
      else if (!sm.mainTrip && c.r >= 1) warnings.push(T`Kreis ${c.name} ist überlastet. Geräte umstecken oder Strom ausbauen.`);
      const count = devices[c.i].length, label = count === 1 ? T`${num(count)} Gerät` : T`${num(count)} Geräte`;
      const state = c.tripped ? switchTripText(c.name) : T`${c.name} · ${sm.mainTrip ? T`ohne Strom` : T`an`}`;
      const tone = c.tripped || c.r >= 1 ? 'bad' : c.r >= 0.8 ? 'warn' : 'good';
      return `<div class="breaker ${c.tripped ? 'tripped' : sm.mainTrip ? '' : 'on'}">
        <span class="breaker-switch" aria-hidden="true"><i></i></span>
        <div class="breaker-data"><b class="breaker-state"><i></i>${esc(state)}</b><span class="number">${watts(c.watt, c.cap)}</span>
        ${load(c.r, tone)}<span>${esc(label)}</span></div>
        ${c.tripped ? `<button type="button" class="btn small" data-reset="${c.i}">${esc(T`Schalter rein`)}</button>` : ''}</div>`;
    }).join('');
    if (nextList !== listHtml) {
      const focused = document.activeElement?.dataset.reset;
      list.innerHTML = nextList; listHtml = nextList;
      if (focused != null) (list.querySelector(`[data-reset="${focused}"]`) || list.querySelector('[data-reset]') || body.closest('.modal-card')?.querySelector('.modal-x'))?.focus({ preventScroll: true });
    }
    const nextNotes = warnings.map((text) => `<p>${icon('warnung', 16)} ${esc(text)}</p>`).join('');
    if (nextNotes !== notesHtml) { notes.innerHTML = nextNotes; notesHtml = nextNotes; }
    list.classList.toggle('single', sm.circuits.length === 1);
    list.classList.toggle('many', sm.circuits.length > 6);
  };
  body.onkeydown = (event) => {
    if (event.code === 'Space' && event.target.matches('button:focus-visible')) event.stopPropagation();
  };
  list.onclick = (e) => {
    const button = e.target.closest('[data-reset]');
    if (button && g.resetBreaker(facId, Number(button.dataset.reset))) {
      ui.audio?.breakerReset?.();
      if (ui.modalBack === 'insp') document.getElementById('inspector').classList.add('hidden');
      draw();
    }
  };
  draw();
  ui.openModal(body, 'breaker-card', 'breakerbox', true);
  const timer = setInterval(() => {
    if (!body.isConnected || ui.modalKind !== 'breakerbox') clearInterval(timer);
    else draw();
  }, 1000);
}

function temperatureText(now, target, hotTarget, decimals, currentTone = '') {
  const trend = Math.abs(target - now) > 1.5;
  const current = esc(num(now, trend ? 0 : decimals));
  if (!trend) return `<span class="${currentTone}">${current} °C</span>`;
  return `<span class="${currentTone}"><span class="temp-now">${current}</span> °C</span> <span class="temp-arrow${hotTarget > HEAT_OFF ? ' hot' : ''}">${target > now ? '↑' : '↓'}</span> <span class="temp-target">${esc(num(target))}</span>`;
}

export function siteTemperatureText(sm) {
  return temperatureText(sm.temp, sm.tempTarget, sm.tempTarget, 0, tempTone(sm.temp));
}

function meter(symbol, label, valueHtml, ratio, tone, note = '', valueClass = '') {
  return `<div class="meter ${tone}">${icon(symbol, 16)}<span>${esc(label)}</span><b class="${valueClass}">${valueHtml}</b><div class="bar" aria-hidden="true"><i style="width:${Math.max(0, Math.min(1, ratio)) * 100}%"></i></div>${note ? `<small>${esc(note)}</small>` : ''}</div>`;
}

function inletText(a) {
  return temperatureText(a.tIn, a.tInTarget, a.tDevTarget, 1, tempTone(a.tIn));
}

export function refreshTemperatures(ui) {
  for (const row of document.querySelectorAll('#sites .site[data-fac] .site-temp')) {
    const sm = ui.g.summary[row.closest('.site').dataset.fac];
    if (!sm) continue;
    const text = siteTemperatureText(sm);
    if (row.innerHTML !== text) row.innerHTML = text;
  }
  const inlet = document.querySelector('#inspector .inlet-temp');
  if (!inlet || !ui.inspUid) return;
  const a = ui.g.summary[ui.g.facOf(ui.inspUid)]?.per.get(ui.inspUid);
  if (!Number.isFinite(a?.tIn)) return;
  const text = inletText(a);
  if (inlet.innerHTML !== text) inlet.innerHTML = text;
  inlet.nextElementSibling.firstElementChild.style.width = `${Math.max(0, Math.min(1, a.tIn / HEAT_OFF)) * 100}%`;
  const tone = `meter inlet ${tempTone(a.tIn)}`;
  if (inlet.parentElement.className !== tone) inlet.parentElement.className = tone;
}

const tempTone = (t) => t < 30 ? 'temp-neutral' : t <= 38 ? 'temp-warm' : 'temp-hot';

export function betriebInspect(ui, o, facId, sm, a) {
  const stats = document.getElementById('insp-stats');
  const expanded = stats?.parentElement.querySelector('[data-umstecken]')?.getAttribute('aria-expanded') === 'true';
  stats?.parentElement.querySelector('.betrieb-inspect')?.remove();
  if (!stats || !isDevice(o) || !Number.isFinite(a.tIn) || !ui.g.s.flags.miningStarted || (ui.showRun && o.type === 'tower')) return;
  const g = ui.g, c = sm.circuits[a.ck], { tIn, dust } = a;
  const broken = o.broken || a.status === 'broken' || o.items?.some((it) => it.b);
  const hp = broken ? 0 : a.hp, stage = conditionStage(hp, broken);
  const [tone, label] = { ok: ['ok', ''], fan: ['warn', T`Lüfter schleift`], unstable: ['bad', T`instabil`], broken: ['bad', T`defekt`] }[stage];
  const zone = zoneOf(o.x, FACILITY[facId].w, sm.circuits.length);
  const targets = sm.circuits.filter((n) => n.i !== c.i && Math.abs(n.i - zone) <= 1);
  const canClean = needsCleaning(o), canSwap = g.knows('lueftertausch');
  const fanLabel = !broken && g.canReplaceFan(o) ? (canSwap ? T`Lüfter tauschen` : T`Lüfterservice · ${num(g.repairCost(o))} $`) : '';
  const panel = h(`<section class="betrieb-inspect">
    <div class="betrieb-meters">${meter('temp', T`Einlass`, inletText(a), tIn / HEAT_OFF, `inlet ${tempTone(tIn)}`, '', 'inlet-temp')}${meter('staub', T`Staub`, esc(pct(dust)), dust, dust >= 0.8 ? 'bad' : dust > 0.15 ? 'warn' : 'ok')}${meter('zustand', T`Zustand`, esc(pct(hp / 100)), hp / 100, tone, label)}</div>
    ${a.willPause ? `<div class="heat-pause-soon">${esc(T`Pausiert bald: Raum wird zu heiß`)}</div>` : ''}
    ${sm.circuits.length > 1 ? `<div class="betrieb-line"><span class="inspect-circuit ${circuitTone(sm, c)}">${esc(c.tripped ? switchTripText(c.name) : T`Kreis ${c.name} · ${pct(c.r)}`)}</span>${targets.length ? `<button class="btn small" data-umstecken aria-expanded="${expanded}">${esc(T`Umstecken`)}</button>` : ''}</div>` : ''}
    ${targets.length ? `<div class="betrieb-actions${expanded ? '' : ' hidden'}" data-kreise>${targets.map((n) => `<button class="btn small" data-ck="${n.i}">${esc(n.tripped ? T`Kreis ${n.name} (Schalter raus)` : T`Kreis ${n.name} · ${pct(n.r)}`)}</button>`).join('')}</div>` : ''}
    ${sm.tripped || c.tripped ? `<button class="btn small" data-kasten>${esc(T`Sicherungskasten`)}</button>` : ''}
    <div class="betrieb-actions">${canClean ? `<button class="btn small" data-clean>${esc(T`Sauber machen`)}</button>` : ''}${fanLabel ? `<button class="btn small" data-fan>${esc(fanLabel)}</button>` : ''}</div></section>`);
  stats.before(panel);
  const plug = panel.querySelector('[data-umstecken]');
  if (plug) plug.onclick = () => plug.setAttribute('aria-expanded', !panel.querySelector('[data-kreise]').classList.toggle('hidden'));
  for (const b of panel.querySelectorAll('[data-ck]')) b.onclick = () => { if (g.plugInto(o.uid, Number(b.dataset.ck))) ui.inspectStats(); };
  const box = panel.querySelector('[data-kasten]');
  if (box) box.onclick = () => openBreakerBox(ui, facId);
  const clean = panel.querySelector('[data-clean]');
  if (clean) clean.onclick = () => { if (g.cleanDevice(o.uid)) { ui.audio?.dustPuff?.(); ui.inspectStats(); } };
  const fan = panel.querySelector('[data-fan]');
  if (fan) fan.onclick = async () => {
    if (!g.knows('lueftertausch')) {
      if (g.repair(o.uid)) ui.inspectStats();
      else ui.toast(T`Nicht genug Geld.`, 'bad');
      return;
    }
    const game = playMinigame(ui, { kind: 'luefter', easy: g.knows('luefter'), title: T`Lüfter tauschen` });
    const caption = document.querySelector('#mg .mg-k');
    if (caption) caption.textContent = T`Wartung`;
    if (g.replaceFan(o.uid, await game)) ui.inspectStats();
  };
}

export function setHold(p) {
  const ring = document.getElementById('holdring');
  ring.classList.toggle('hidden', p == null);
  if (p != null) ring.style.setProperty('--p', Math.min(1, Math.max(0, p)));
}
