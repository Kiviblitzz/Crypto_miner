import { dayToDate } from '../data/history.js';
import { FACILITY } from '../data/world.js';
import { PLACEABLE } from '../data/hardware.js';
import { zoneOf } from '../sim/stromkreis.js';
import { conditionStage, needsCleaning } from '../sim/zustand.js';
import { T, dateShort, num } from '../i18n/index.js';
import { playMinigame } from './minigame.js';
import './betrieb.css';

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const grace = (g) => g.s.flags?.opsGrace > g.s.day;
const pct = (v) => T`${num(v * 100)} %`;
const boxLabel = (id) => T`Sicherungskasten · ${FACILITY[id].short}`;
const isDevice = (o) => ['rig', 'device', 'holder'].includes(PLACEABLE[o.type]?.kind);
const alarmKind = { breaker: 'trip', hot: 'heat', unstable: 'fan', fan: 'fan', dust: 'dust' };
const priority = Object.keys(alarmKind);

function incidents(g) {
  return (g.s.inc || []).filter((e) => e.open && alarmKind[e.kind] && g.s.unlocked.includes(e.fac) &&
    (e.kind === 'breaker' || g.facOf(e.uid) === e.fac));
}

function incidentText(g, e) {
  const o = e.uid == null ? null : g.findObj(e.uid), d = PLACEABLE[o?.type];
  const name = d?.short || d?.name || T`Gerät`;
  switch (e.kind) {
    case 'breaker': {
      const name = g.summary[e.fac]?.circuits[e.ck]?.name ?? String.fromCharCode(65 + e.ck);
      return T`Schalter ${name} raus`;
    }
    case 'hot': return T`${name} überhitzt`;
    case 'fan': return T`Lüfter schleift`;
    case 'unstable': return T`${name} instabil`;
    case 'dust': return T`${name} stark verstaubt`;
  }
}

export function initBetrieb(ui) {
  const g = ui.g, alarm = document.getElementById('alarm'), top = document.getElementById('top');
  const position = () => { alarm.style.top = `${Math.ceil(top.getBoundingClientRect().bottom + 8)}px`; };
  new ResizeObserver(position).observe(top);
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

export function updateBetriebHUD(ui, sites) {
  const g = ui.g, alarm = document.getElementById('alarm');
  const all = incidents(g);
  for (const site of sites.querySelectorAll('.site[data-fac]')) {
    const id = site.dataset.fac;
    betriebSite(ui, site, id, all.filter((e) => e.fac === id));
  }
  const open = grace(g) ? [] : all.map((e) => ({ e, hand: g.incidentNeedsHand(e) }));
  open.sort((a, b) => Number(b.hand) - Number(a.hand) || priority.indexOf(a.e.kind) - priority.indexOf(b.e.kind) ||
    Number(b.e.fac === g.s.current) - Number(a.e.fac === g.s.current) || b.e.day - a.e.day || b.e.hour - a.e.hour);
  const first = open[0];
  alarm.classList.toggle('hidden', !first);
  if (!first) { alarm.replaceChildren(); return; }
  const { e, hand } = first, here = e.fac === g.s.current;
  const text = `<span class="alarm-icon" aria-hidden="true">${e.kind === 'breaker' ? '⚡' : '⚠'}</span><span class="alarm-text">${esc(incidentText(g, e))}</span><span class="alarm-place">· ${esc(FACILITY[e.fac].short)}</span>${open.length > 1 ? `<b>${esc(T`+${num(open.length - 1)}`)}</b>` : ''}`;
  alarm.classList.toggle('bad', hand); alarm.classList.toggle('warn', !hand);
  const markup = here ? `<button type="button">${text}</button>` : `<span class="alarm-info">${text}</span>`;
  if (alarm.dataset.content !== markup || !alarm.firstChild) { alarm.innerHTML = markup; alarm.dataset.content = markup; }
  const b = alarm.querySelector('button');
  if (b) b.onclick = () => {
    if (!e.open || e.fac !== g.s.current) return;
    if (e.kind === 'breaker') openBreakerBox(ui, e.fac);
    else if (g.facOf(e.uid) === e.fac) ui.openInspector(e.uid);
  };
}

function betriebSite(ui, site, id, open) {
  const name = site.querySelector('.n');
  const legacy = name.querySelector('.neg');
  const trip = ui.g.s.fac[id].breakers?.some((c) => c.tripped);
  if (legacy) {
    const b = h(`<button type="button" class="chip bad" title="${esc(boxLabel(id))}"></button>`);
    b.textContent = legacy.textContent; legacy.replaceWith(b);
    b.onclick = (e) => { e.stopPropagation(); openBreakerBox(ui, id); };
  }
  if (!open.length && !trip) return;
  site.classList.add('betrieb-vorfall');
  const bad = trip && !open.length || open.some((e) => ui.g.incidentNeedsHand(e));
  const text = esc(T`Offener Vorfall`);
  if (trip && !legacy) {
    const b = h(`<button type="button" class="chip ${bad ? 'bad' : 'warn'}" title="${esc(boxLabel(id))}" aria-label="${esc(boxLabel(id))}">⚡</button>`);
    b.onclick = (e) => { e.stopPropagation(); openBreakerBox(ui, id); };
    name.append(b);
  } else if (open.length && !legacy) name.append(h(`<span class="chip ${bad ? 'bad' : 'warn'}" title="${text}" aria-label="${text}">!</span>`));
}

export function betriebCompany(ui, id) {
  const row = h(`<div class="fx-row"><div class="fx-t"><b>${esc(T`Sicherungskasten`)}</b></div><button type="button" class="btn small" aria-label="${esc(boxLabel(id))}">${esc(T`Öffnen`)}</button></div>`);
  row.querySelector('button').onclick = () => {
    const card = row.closest('.modal-card'), scroll = card.scrollTop;
    openBreakerBox(ui, id);
    ui.onModalClose = () => { ui.company(); card.scrollTop = scroll; };
  };
  return row;
}

const load = (r) => `<div class="load" style="--r:${r}" aria-hidden="true"></div>`;
const watts = (watt, cap) => esc(T`${num(watt)} / ${num(cap)} W`);

export function openBreakerBox(ui, facId) {
  const g = ui.g;
  if (!g.s.unlocked.includes(facId)) return;
  const body = h(`<section class="breakerbox"><h2>${esc(boxLabel(facId))}</h2><div class="breaker-main"></div><div class="breaker-list"></div></section>`);
  const main = body.querySelector('.breaker-main'), list = body.querySelector('.breaker-list');
  let mainHtml, listHtml;
  const draw = () => {
    const sm = g.summary[facId] ?? g.facSummary(facId), f = g.s.fac[facId], cap = sm.capKw * 1000;
    const mainState = sm.mainTrip ? T`raus` : T`an`;
    const mainHelp = sm.mainTrip ? `<div>${esc(T`Zu viel Last am Haus. Schalte Geräte aus oder drossle sie, dann kommt der Strom von selbst zurück.`)}</div>` : '';
    const nextMain = `<div class="breaker ${sm.mainTrip ? 'tripped' : 'on'}"><div class="breaker-data">
      <div class="betrieb-line"><b>${esc(T`Hauptanschluss · ${mainState}`)}</b><span>${watts(sm.watt, cap)}</span></div>
      ${load(sm.watt / cap)}${mainHelp}</div></div>${f.lastw ? `<div>${esc(T`Lastwächter aktiv`)}</div>` : ''}${grace(g) ? `<div>${esc(T`Schonfrist bis ${dateShort(dayToDate(g.s.flags.opsGrace))}: bis dahin fällt nichts aus.`)}</div>` : ''}`;
    if (nextMain !== mainHtml) { main.innerHTML = nextMain; mainHtml = nextMain; }
    const devices = sm.circuits.map(() => []);
    for (const o of f.objects) {
      if (isDevice(o) || PLACEABLE[o.type]?.watt > 0) devices[g.circuitOf(o, facId)].push(o);
    }
    const nextList = sm.circuits.map((c) => {
      // Bei offenem Schalter ist die gemessene Last null. Für den Hinweis zählt der Bedarf beim Einschalten.
      const demand = c.tripped && !f.cut && !f.mothball && !g.diyOff(facId) ? devices[c.i].reduce((w, o) => w + (o.hotOff ? 0 : g.analyze(o, g.s.day, sm.elec, facId).watt), 0) : 0;
      const excess = demand - c.cap;
      const reason = excess > 0 ? `<div class="neg">${esc(T`Bis zu ${num(excess / 1000, 1, { maximumFractionDigits: 2 })} kW zu viel – erst ein Gerät umstecken oder drosseln`)}</div>` : '';
      const count = devices[c.i].length, label = count === 1 ? T`${num(count)} Gerät` : T`${num(count)} Geräte`;
      const state = sm.mainTrip ? T`ohne Strom` : c.tripped ? T`gefallen` : T`an`;
      return `<div class="breaker ${c.tripped ? 'tripped' : sm.mainTrip ? '' : 'on'}"><div class="breaker-data">
        <div class="betrieb-line"><b>${esc(T`${c.name} · ${state}`)}</b><span>${watts(c.watt, c.cap)}</span></div>
        ${load(c.r)}<div class="betrieb-line"><span>${esc(label)}</span>${c.tripped ? `<button type="button" class="btn small" data-reset="${c.i}">${esc(T`Schalter rein`)}</button>` : ''}</div>${reason}</div></div>`;
    }).join('');
    if (nextList !== listHtml) {
      const focused = document.activeElement?.dataset.reset;
      list.innerHTML = nextList; listHtml = nextList;
      if (focused != null) list.querySelector(`[data-reset="${focused}"]`)?.focus({ preventScroll: true });
    }
    list.classList.toggle('many', sm.circuits.length > 6);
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

function meter(label, value, ratio, tone) {
  return `<div class="meter ${tone}"><span>${esc(label)}</span><b>${esc(value)}</b><div class="bar" style="--p:${ratio}" aria-hidden="true"></div></div>`;
}

export function betriebInspect(ui, o, facId, sm, a) {
  const stats = document.getElementById('insp-stats');
  stats?.parentElement.querySelector('.betrieb-inspect')?.remove();
  if (!stats || !isDevice(o) || !Number.isFinite(a.tIn) || !ui.g.s.flags.miningStarted || (ui.showRun && o.type === 'tower')) return;
  const g = ui.g, c = sm.circuits[a.ck], { tIn, dust } = a;
  const broken = o.broken || a.status === 'broken' || o.items?.some((it) => it.b);
  const hp = broken ? 0 : a.hp, stage = conditionStage(hp, broken);
  const [tone, label] = { ok: ['ok', T`läuft rund`], fan: ['warn', T`Lüfter schleift`], unstable: ['bad', T`instabil`], broken: ['bad', T`defekt`] }[stage];
  const zone = zoneOf(o.x, FACILITY[facId].w, sm.circuits.length);
  const targets = sm.circuits.filter((n) => n.i !== c.i && Math.abs(n.i - zone) <= 1);
  const canClean = needsCleaning(o), canSwap = g.knows('lueftertausch');
  const fanLabel = !broken && g.canReplaceFan(o) ? (canSwap ? T`Lüfter tauschen` : T`Lüfterservice · ${num(g.repairCost(o))} $`) : '';
  const panel = h(`<section class="betrieb-inspect"><div class="betrieb-line"><b>${esc(T`Zustand`)}</b><span class="chip ${tone}">${esc(label)}</span></div>
    <div class="betrieb-meters">${meter(T`Einlass`, T`${num(tIn, 1)} °C`, tIn / 46, tIn <= 27 ? 'ok' : tIn <= 32 ? 'warn' : 'bad')}${meter(T`Staub`, pct(dust), dust, dust >= 0.8 ? 'bad' : dust > 0.15 ? 'warn' : 'ok')}${meter(T`Zustand`, pct(hp / 100), hp / 100, tone)}</div>
    <div class="betrieb-line"><span>${esc(T`Stromkreis ${c.name} · ${pct(c.r)}`)}</span>${targets.length ? `<button class="btn small" data-umstecken aria-expanded="false">${esc(T`Umstecken`)}</button>` : ''}</div>
    ${targets.length ? `<div class="betrieb-actions hidden" data-kreise>${targets.map((n) => `<button class="btn small" data-ck="${n.i}">${esc(T`Kreis ${n.name} · ${n.tripped ? T`gefallen` : pct(n.r)}`)}</button>`).join('')}</div>` : ''}
    ${sm.tripped || c.tripped ? `<button class="btn small" data-kasten>${esc(T`Sicherungskasten`)}</button>` : ''}
    <div class="betrieb-actions">${canClean ? `<button class="btn small" data-clean>${esc(T`Sauber machen`)}</button>` : ''}${fanLabel ? `<button class="btn small" data-fan>${esc(fanLabel)}</button>` : ''}</div></section>`);
  stats.after(panel);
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
