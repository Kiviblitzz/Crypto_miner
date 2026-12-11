// Aufträge (Schnittstelle der Simulation: game.jobs() → [{ id, from, title, goal, progress 0..1, progressText, daysLeft, reward }])
// HUD: kurze Zeilen unterm Ziel, vor der Pille für aufgeschobene Entscheidungen (#evwait). Logbuch: Reiter „Aufträge“, nur wenn es welche gibt.
// Defensiv gebaut: fehlt jobs() oder liefert es Unfug, gibt es einfach keine Zeilen (Tests überschreiben game.jobs über window.__hw).
import { fmtUSD } from '../sim/game.js';
import { T } from '../i18n/index.js';
import { icon } from './icons.js';

const $ = (s) => document.querySelector(s);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const str = (v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
const MAX_ROWS = 2;

// Belohnung: Text, Dollarbetrag oder { text | usd }
function rewardText(r) {
  if (typeof r === 'string') return r.trim();
  if (typeof r === 'number' && Number.isFinite(r)) return fmtUSD(r);
  if (r && typeof r === 'object') return str(r.text) || (Number.isFinite(r.usd) ? fmtUSD(r.usd) : '');
  return '';
}
export function jobList(g) {
  let a = [];
  try { a = typeof g?.jobs === 'function' ? g.jobs() : []; } catch (e) { a = []; }
  if (!Array.isArray(a)) return [];
  return a.filter((j) => j && typeof j === 'object' && (str(j.title) || str(j.goal))).map((j, i) => {
    const p = +j.progress, d = j.daysLeft == null || j.daysLeft === '' ? NaN : +j.daysLeft;
    return {
      id: str(j.id) || 'job' + i, from: str(j.from), title: str(j.title) || str(j.goal), goal: str(j.goal),
      progress: Number.isFinite(p) ? Math.max(0, Math.min(1, p)) : 0, progressText: str(j.progressText),
      daysLeft: Number.isFinite(d) ? Math.max(0, Math.ceil(d)) : null, reward: rewardText(j.reward),
    };
  });
}
export const daysText = (d) => (d == null ? '' : d <= 0 ? T`heute fällig` : d === 1 ? T`noch 1 Tag` : T`noch ${d} Tage`);

// HUD-Zeilen in #goals (vor #evwait). Aufruf nach jedem goals()-Aufbau und jede Sekunde (UI.initProgress)
export function jobRows(ui, el = $('#goals')) {
  if (!el) return;
  const jobs = ui.g?.s?.flags?.miningStarted || !ui.g?.s?.feat ? jobList(ui.g) : [];
  let box = el.querySelector('#jobrows');
  if (!jobs.length) { if (box) { box.remove(); el.classList.toggle('empty', !el.childElementCount); } return; }
  if (!box) {
    box = h('<div id="jobrows"></div>');
    box.onclick = (e) => { e.stopPropagation(); if (ui.g.has('ranking')) ui.ranking('jobs'); };
    box.onkeydown = (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat) box.click();
    };
  }
  const canOpen = ui.g.has('ranking');
  box.tabIndex = canOpen ? 0 : -1;
  if (canOpen) box.setAttribute('role', 'button'); else box.removeAttribute('role');
  const more = jobs.length - MAX_ROWS;
  const html = jobs.slice(0, MAX_ROWS).map((j, i) => {
    const dt = daysText(j.daysLeft), urg = j.daysLeft != null && j.daysLeft <= 2;
    const progress = (j.progress * 100).toFixed(1);
    const extra = i === MAX_ROWS - 1 && more > 0 ? `<span class="jr-more" title="${esc(more === 1 ? T`1 weiterer Auftrag` : T`${more} weitere Aufträge`)}">+${more}</span>` : '';
    return `<div class="jobrow${urg ? ' urg' : ''}" data-job="${esc(j.id)}"><div class="jr-l"><span class="jr-ic">${icon('ziel', 16)}</span><span class="jr-t">${j.from ? `<b>${esc(j.from)}</b> · ` : ''}${esc(j.title)}</span><span class="jr-p">${esc(j.progressText || `${Math.round(j.progress * 100)} %`)}</span>${dt ? `<span class="jr-d">${esc(dt)}</span>` : ''}${extra}</div><div class="jr-bar"><i style="width:${progress}%"></i></div></div>`;
  }).join('');
  if (box._h !== html) { box.innerHTML = html; box._h = html; }
  box.title = canOpen ? T`Aufträge im Logbuch` : '';
  const ev = el.querySelector('#evwait');
  if (ev) { if (box.nextElementSibling !== ev) el.insertBefore(box, ev); } else if (box !== el.lastElementChild) el.append(box);
  el.classList.remove('empty');
}

// Logbuch-Reiter „Aufträge“
export function jobsPane(ui) {
  const jobs = jobList(ui.g);
  const box = h('<div class="lb-jobs"><h3 class="lb-sub">Aufträge</h3></div>');
  if (!jobs.length) { box.append(h('<p class="lb-empty">Gerade hat niemand einen Auftrag für dich.</p>')); return box; }
  for (const j of jobs) {
    const dt = daysText(j.daysLeft), urg = j.daysLeft != null && j.daysLeft <= 2;
    box.append(h(`<div class="jobcard${urg ? ' urg' : ''}" data-job="${esc(j.id)}">
      <div class="jc-h"><b>${esc(j.title)}</b>${j.from ? `<span class="jc-from">von ${esc(j.from)}</span>` : ''}</div>
      ${j.goal && j.goal !== j.title ? `<div class="jc-g">${esc(j.goal)}</div>` : ''}
      <div class="jc-bar"><i style="width:${(j.progress * 100).toFixed(1)}%"></i></div>
      <div class="jc-f"><span>${esc(j.progressText || `${Math.round(j.progress * 100)} %`)}</span>${dt ? `<span class="jc-d">${dt}</span>` : ''}${j.reward ? `<span class="jc-r">Belohnung: ${esc(j.reward)}</span>` : ''}</div>
    </div>`));
  }
  return box;
}
