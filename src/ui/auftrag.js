import { ERSTE_SCHRITTE } from '../data/world.js';
import { T } from '../i18n/index.js';
import { kbd } from '../keys.js';
import { fmtUSD } from '../sim/game.js';
import { icon } from './icons.js';
import { partSvg, PNAME } from './inspektor.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function teileChips(g) {
  const names = { mobo: T`Mainboard`, cpu: T`Prozessor`, gpu: T`Grafikkarte`, psu: T`Netzteil` };
  return `<span class="bag">${g.firstNeed().map(t => {
    const fehlt = !!g.s.loose?.[t];
    return `<i class="${fehlt ? 'miss' : 'got'}" title="${esc(PNAME[t])}">${partSvg(t, 16)}<em>${names[t]}</em>${fehlt ? '' : icon('ok', 12)}</i>`;
  }).join('')}</span>`;
}

export function warteHinweis(g) {
  const ziel = g.waitTarget();
  if (!ziel && g.s.parcels?.length && g.has('speed2')) return `${kbd('use')} ${T`Paket auspacken`} · ${kbd('speed')} ${T`Danach vorspulen`}`;
  return ziel ? `${g.has('speed2') ? kbd('speed') + ' ' + T`Vorspulen` + ' ' : ''}${esc(ziel.text)}` : '';
}

export function schrittHinweis(ui, step) {
  const g = ui.g, s = g.s, zone = ui.w.houseWhere?.();
  const key = step.key ? kbd(step.key) : (step.keys || []).map(k => kbd(k)).join(' ');
  switch (step.id) {
    case 'chat':
    case 'parcel': return `<span class="auftrag-raus"><kbd>Esc</kbd> ${T`Fenster schließen`} · </span>${key} ${esc(step.hint)}`;
    case 'parts': {
      const need = g.firstNeed();
      const weg = zone === 'kel' ? T`Im Regal` : zone === 'low' ? T`Zur Kellertür` : T`Treppe runter`;
      return `${weg} · ${key} ${need.filter(t => !s.loose[t]).length}/${need.length} ${teileChips(g)}`;
    }
    case 'carry': return zone === 'up' ? T`Durch die Wohnungstür` : T`Treppe hoch`;
    case 'build': {
      const pc = g.facObjects('kinder').find(o => o.type === 'tower'), n = g.firstNeed().length;
      return `${key} ${T`Einbauen`} · ${pc ? n - g.firstMissing(pc).length : 0}/${n}`;
    }
    case 'ffwd': return `<span class="vorspul-taste${ui.spultVor() ? '' : ' taste-pulst'}">${warteHinweis(g)}</span>`;
    case 'wait': return `${warteHinweis(g)} · <span data-verkaufswert>${fmtUSD(g.sellValue())}</span> / 5 $`;
    default: return `${key} ${esc(step.hint || '')}`.trim();
  }
}

export function auftragskarte(text, hint, { step, g, cls = '', title = '' } = {}) {
  const el = document.createElement('template');
  const n = step && ERSTE_SCHRITTE.filter(item => item.done(g.s, g)).length;
  const kopf = step ? `<div class="auftrag-kopf">${T`Erste Schritte`} <progress value="${n}" max="${ERSTE_SCHRITTE.length}"></progress><span>${n}/${ERSTE_SCHRITTE.length}</span></div>` : '';
  el.innerHTML = `<div class="goal auftrag ${cls}" title="${esc(title)}">${kopf}<div class="auftrag-inhalt"><strong class="goal-text">${esc(text)}</strong><div class="auftrag-hilfe">${hint}</div></div></div>`;
  return el.content.firstElementChild;
}

// Bei Zwischenständen bleiben Knoten, Fokus und laufende Animation erhalten.
export function zeigeAuftrag(ui, el, row, id, erledigt) {
  const alt = ui.auftragView;
  if (alt?.state === ui.g.s && alt.id === id && row && !alt.timer) {
    if (alt.html !== row.innerHTML) {
      alt.row.replaceChildren(...row.childNodes);
      alt.html = alt.row.innerHTML;
    }
    alt.row.title = row.title;
    return;
  }
  if (alt?.state === ui.g.s && alt.id !== id && alt.erledigt?.() && !alt.abgehakt) {
    if (!alt.timer) {
      alt.row.classList.remove('auftrag-neu');
      alt.row.classList.add('auftrag-fertig');
      alt.row.inert = true;
      alt.row.querySelector('.goal-text')?.insertAdjacentHTML('afterbegin', icon('ok', 20));
      ui.audio?.cash?.();
      alt.timer = setTimeout(() => { alt.abgehakt = true; ui.goals(); }, 600);
    }
    return;
  }
  if (alt) { clearTimeout(alt.timer); alt.row.remove(); }
  ui.auftragView = null;
  if (!row) return;
  row.classList.add('auftrag-neu');
  row.onanimationend = e => { if (e.target === row) row.classList.remove('auftrag-neu'); };
  el.prepend(row);
  ui.auftragView = { state: ui.g.s, id, html: row.innerHTML, row, erledigt };
}
