import { ERSTE_SCHRITTE } from '../data/world.js';
import { SKILL } from '../data/skills.js';
import { T } from '../i18n/index.js';
import { kbd } from '../keys.js';
import { fmtUSD } from '../sim/game.js';
import { icon } from './icons.js';
import { partSvg, PNAME } from './inspektor.js';
import { LV } from '../world/house.js';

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

// Hauszonen umfassen auch die Stufen und die Nische vor dem Kellerabteil.
export function teileOrt(ui, id) {
  const w = ui.w, zone = w.houseWhere?.();
  if (zone === 'kel' && id === 'parts') {
    const loose = ui.g.s.loose || {}, spots = w.room?.looseSpots;
    const typ = [w.aim?.loose, w.markLoose].find(t => loose[t]) || Object.keys(loose)[0];
    const p = spots?.[typ], auge = w.camera?.position;
    if (p && auge && Math.hypot(auge.x - p[0], auge.y - p[1] - .1, auge.z - p[2]) <= 2.2) return 'regal';
  }
  if (zone === 'low' || zone === 'up') {
    const pos = w.houseXYZ?.(), tuer = w.house?.points.kellerDoor;
    if (zone === 'low' && pos && tuer && Math.hypot(pos[0] - tuer[0], pos[2] - tuer[2]) < .75) return 'kellertuer';
    if (pos && (zone === 'low' ? pos[1] > LV.LK + .1 : pos[1] < LV.L0 - .1)) return 'treppe';
  }
  return zone;
}

export function schrittHandgriff(ui, step) {
  const g = ui.g, s = g.s, tab = ui.mk?.where && ui.mk.tab;
  const key = step.key ? kbd(step.key) : (step.keys || []).map(k => kbd(k)).join(' ');
  const zeile = (hint, ziel = null) => ({ hint, ziel });
  const klick = (name, ziel) => zeile(esc(T`Klick auf „${name}“`), ziel);
  const pc = (ui.inspUid || step.id === 'build') && g.facObjects('kinder').find(o => o.type === 'tower');
  const inspektor = pc && ui.inspUid === pc.uid;
  const schliessen = () => zeile(`<kbd>Esc</kbd> ${T`Fenster schließen`}`);
  if (ui.modalKind === 'letter') {
    const nehmen = ui.briefVon === 'papa';
    return zeile(`${kbd('use')} ${nehmen ? T`Einstecken` : T`Weglegen`}`, '#modal .letter .primary');
  }
  if (step.id === 'skill') {
    const id = step.empfehlung, name = SKILL[id].name;
    if (ui.modalKind !== 'skills') return zeile(`${key} · ${esc(T`„${name}“ lernen`)}`);
    if (ui.skView?.tip === id) return klick(T`Freischalten`, '#modal .tp-buy');
    return klick(name, `#modal [data-sk="${id}"]`);
  }
  const fenster = ui.modalKind || ui.inspUid || tab;
  if (fenster && ['look', 'move', 'letter', 'envelope', 'parts', 'carry', 'parcel', 'unpack'].includes(step.id)) return schliessen();
  switch (step.id) {
    case 'chat': {
      if (!ui.modalKind && inspektor && ui.showRun) return klick(T`Zum Monitor`, '#inspector [data-monitor]');
      if (!ui.modalKind && tab === 'msgs') return klick(T`Deniz`, '[data-who="Deniz"]');
      if (!ui.modalKind && (ui.mk?.atMonitor || ui.mk?.pcWin)) return klick(T`Nachrichten`, '[data-program="msgs"]');
      if (fenster) return schliessen();
      break;
    }
    case 'parts':
    case 'carry': {
      const need = g.firstNeed();
      const ort = teileOrt(ui, step.id);
      const count = `${need.filter(t => !s.loose?.[t]).length}/${need.length}`;
      if (step.id === 'carry') {
        const weg = { kel: T`Durch die Kellertür`, low: T`Zur Treppe`, kellertuer: T`Zur Treppe`, up: T`Durch die Wohnungstür`, apt: T`Zu deinem PC` }[ort] || T`Treppe hoch`;
        return zeile(`${weg} · ${count}`);
      }
      const weg = { apt: T`Durch die Wohnungstür`, low: T`Im Kellergang zur Tür`, kellertuer: T`Ins Kellerabteil`, kel: T`Zum Kellerregal`, regal: `${key} ${T`Teil nehmen`}` }[ort] || T`Treppe runter`;
      return zeile(`${weg} · ${count} ${teileChips(g)}`);
    }
    case 'build': {
      const n = g.firstNeed().length, count = `${pc ? n - g.firstMissing(pc).length : 0}/${n}`;
      const aktion = inspektor && !ui.modalKind ? klick(T`Einbauen`, '#inspector .pcb-step.next button') : zeile(`${key} ${T`PC ansehen`}`);
      return zeile(`${aktion.hint} · ${count}`, aktion.ziel);
    }
    case 'power':
      if (inspektor && !ui.modalKind) return klick(T`PC einschalten`, '#inspector .start [data-insp-next]');
      return zeile(`${key} ${T`PC ansehen`}`);
    case 'install':
      if (inspektor && !ui.modalKind) return klick(T`Einbauen`, '#inspector [data-slot^="gpu:"].free.open + .rb-pick .rb-opt button, #inspector [data-slot^="gpu:"].free:not(.open) button');
      break;
    case 'market':
      if (tab && tab !== 'market' && !ui.modalKind) return zeile(`${key} ${T`oder am PC`} · ${T`Klick auf „Börse“`}`, '[data-program="market"]');
      break;
    case 'order':
      if (!ui.modalKind && tab === 'shop') {
        if (ui.cat !== 'parts') return klick(T`Teile`, '#build [data-cat="parts"]');
        return klick(g.parcelMode() ? T`Bestellen` : T`Kaufen`, '#build .item.part .place:not(:disabled)');
      }
      break;
    case 'sell': {
      if (ui.modalKind || tab !== 'market') break;
      if (!ui.trade?.open) return klick(T`Verkaufen`, '.mkp-big.sell');
      if (ui.trade.mode !== 'sell') return klick(T`Zurück`, '.mkp-no');
      if (!ui.trade.gewaehlt) return zeile(T`Menge wählen`, '.mkp-chips[data-g="k"] .on');
      return klick(T`Verkaufen`, '.mkp-ok');
    }
    case 'ffwd':
    case 'wait': {
      const ziel = g.waitTarget();
      if (!ziel) return zeile(g.s.parcels?.length ? `${kbd('use')} ${T`Paket auspacken`}` : '');
      const wert = step.id === 'wait' ? ` · <span data-verkaufswert>${fmtUSD(g.sellValue())}</span> / 5 $` : '';
      return { ...zeile(`<span class="vorspul-taste${ui.spultVor() ? '' : ' taste-pulst'}">${key} ${T`Vorspulen`}</span>`), warteziel: esc(ziel.text) + wert };
    }
  }
  return zeile(`${key} ${esc(step.hint || '')}`.trim());
}

export function schrittHinweis(ui, step) {
  return schrittHandgriff(ui, step).hint;
}

export function auftragskarte(text, hint, { step, g, cls = '', title = '', warteziel = '' } = {}) {
  const el = document.createElement('template');
  const n = step && ERSTE_SCHRITTE.filter(item => g.schrittErledigt(item)).length;
  const kopf = step ? `<div class="auftrag-kopf">${T`Erste Schritte`} <progress value="${n}" max="${ERSTE_SCHRITTE.length}"></progress><span>${n}/${ERSTE_SCHRITTE.length}</span></div>` : '';
  const grund = warteziel ? `<small class="auftrag-grund warteziel">${warteziel}</small>` : step?.grund ? `<small class="auftrag-grund">${esc(step.grund)}</small>` : '';
  el.innerHTML = `<div class="goal auftrag ${cls}" title="${esc(title)}">${kopf}<div class="auftrag-inhalt"><strong class="goal-text">${esc(text)}</strong><div class="auftrag-hilfe">${hint}</div>${grund}</div></div>`;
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
      const hilfe = alt.id.startsWith('start:') && alt.row.querySelector('.auftrag-hilfe');
      if (hilfe) {
        const n = ui.g.firstNeed().length;
        hilfe.textContent = ['start:build', 'start:parts'].includes(alt.id) ? `${n}/${n}` : '';
      }
      ui.audio?.cash?.();
      alt.timer = setTimeout(() => { alt.abgehakt = true; ui.goals(); }, 350);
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
