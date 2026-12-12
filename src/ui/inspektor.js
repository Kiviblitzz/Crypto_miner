import { COINS, COIN, ALGO_LABEL } from '../data/coins.js';
import { PLACEABLE, PART } from '../data/hardware.js';
import { FACILITY } from '../data/world.js';
import { fmtUSD, fmtNum, fmtCoin, fmtHash, fmtWatt } from '../sim/game.js';
import { osWizard, deviceSecs, repairRow } from './skills.js';
import { CONTACT } from '../data/contacts.js';
import { geraeteSecs, geraeteStats } from './geraete.js';
import { stromInsp } from './strom.js';
import { betriebInspect, powerOutText } from './betrieb.js';
import { icon } from './icons.js';
import { T } from '../i18n/index.js';

const $ = (s) => document.querySelector(s);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BOOT_MS = 2600; // erstes Einschalten: so lange fährt der PC hoch (Piep, Lüfter), dann tickt „Schon geschürft“

export const PNAME = { mobo: 'Mainboard', cpu: 'Prozessor', gpu: 'Grafikkarte', psu: 'Netzteil' };
const PART_ICON = { mobo: 'mainboard', cpu: 'cpu', gpu: 'gpu', psu: 'netzteil' };
export const partSvg = (t, size = 22) => icon(PART_ICON[t], size);
const tick = () => '<i class="tick">' + icon('ok', 12) + '</i>';

function inspectorChoice(id, label, options, value, choose) {
  const box = h('<details class="insp-choice"></details>');
  if (id) box.id = id;
  const summary = h(`<summary class="btn small"><span></span>${icon('weiter', 16)}</summary>`);
  const list = h('<div class="insp-options"></div>');
  summary.onclick = () => {
    if (box.open) return;
    requestAnimationFrame(() => {
      if (box.open && box.isConnected) box.scrollIntoView({ block: 'nearest' });
    });
  };
  const show = (name) => {
    summary.firstElementChild.textContent = name;
    summary.setAttribute('aria-label', label + ' · ' + name);
  };
  show(options.find(([key]) => key === value)?.[1] || label);
  for (const [key, name, note] of options) {
    const row = h(`<button type="button" class="list-row${key === value ? ' on' : ''}" aria-pressed="${key === value}"><i class="row-line"></i>${icon('ok', 16)}<span class="row-text">${esc(name)}</span><small>${esc(note)}</small></button>`);
    row.onclick = () => {
      const previous = list.querySelector('.on');
      previous?.classList.remove('on');
      previous?.setAttribute('aria-pressed', 'false');
      row.classList.add('on');
      row.setAttribute('aria-pressed', 'true');
      show(name);
      box.open = false;
      summary.focus({ preventScroll: true });
      choose(key);
    };
    list.append(row);
  }
  box.append(summary, list);
  return box;
}

const inspectorControls = (el) => [...el.querySelectorAll('button:not(:disabled), input:not(:disabled), summary, a[href]')]
  .filter((node) => !node.closest('[inert]') && node.checkVisibility({ visibilityProperty: true }));

function inspectorListEscape(event) {
  if (event.key !== 'Escape' || event.repeat) return;
  const panel = $('#inspector:not(.hidden)');
  if (!panel || $('#modal:not(.hidden)')) return;
  const details = 'details[open]:is(.insp-choice, .pcb-parts)';
  const list = event.target.closest?.(`${details}, .rb-pick`) || panel.querySelector(`${details}, .rb-pick`);
  if (!list || !panel.contains(list)) return;
  event.preventDefault();
  event.stopPropagation();
  if (list.matches(details)) {
    list.open = false;
    list.querySelector('summary').focus({ preventScroll: true });
  } else {
    const toggle = list.previousElementSibling.querySelector('button');
    toggle.focus({ preventScroll: true });
    toggle.click();
  }
}

function inspectorPrimary(el, next) {
  for (const button of el.querySelectorAll('.btn.primary')) button.classList.remove('primary');
  next?.classList.add('primary');
}

function inspectorAction(symbol, label) {
  return h(`<button type="button" class="btn small insp-icon-action" title="${esc(label)}" aria-label="${esc(label)}">${icon(symbol, 16)}<span>${esc(label)}</span></button>`);
}

const PAUSE_LABEL = { heat: 'Pausiert (zu heiß)', event: 'Gedrosselt (Ereignis)', loss: 'Pausiert (kaum rentabel)' }; // Grund der Auto-Pause (Game.autoLimit)
const MOVE_TO = { kinder: 'In die Wohnung tragen', keller: 'In den Keller tragen', werkstatt: 'In die Werkstatt bringen', halle: 'In die Halle bringen', rz: 'Ins Rechenzentrum schicken', fjord: 'In die Fjordhalle schicken' };

export const INSPEKTOR_METHODS = {
  openInspector(uid) { this.g.learned?.('inspect'); this.openedAt = performance.now(); if (!this.g.s.flags.seenPc) { this.g.s.flags.seenPc = true; this.g.checkGoals?.(); } this.w.select(uid); this.openUI(); },

  // ---------- Inspektor ----------
  inspect(uid, keep = false) {
    const el = $('#inspector');
    const same = uid === this.inspUid, wasOpen = !el.classList.contains('hidden');
    const scroll = keep && same ? el.querySelector('.insp-body')?.scrollTop : 0;
    const active = document.activeElement;
    const priorFocus = same && wasOpen ? inspectorControls(el).indexOf(active) : -1;
    const wasSlot = active?.closest('#inspector [data-slot]')?.dataset.slot;
    const coinOpen = keep && same && el.querySelector('#insp-coin')?.open;
    if (uid && !wasOpen && this.modalBack !== 'insp') this.inspOpener = document.activeElement;
    const expanded = keep && uid === this.inspUid && !!el.querySelector('[data-umstecken][aria-expanded="true"]');
    if (uid !== this.inspUid) this.pickType = null;
    this.inspUid = uid;
    this.auftragAktualisieren?.();
    if (!uid) { el.classList.add('hidden'); this.holderPick = null; if (this.inspOpener?.isConnected) this.inspOpener.focus({ preventScroll: true }); this.inspOpener = null; this.pickType = null; this.showRun = false; this.w.focusObject?.(null); this.w.ghostPart?.(null); return; }
    const o = this.g.findObj(uid); if (!o) { el.classList.add('hidden'); this.inspUid = null; return; }
    if (this.w.mode === 'play') this.openUI(); // Inspektor offen ⇒ Fenster-Modus mit freier Maus (sonst gibt Esc im Browser nur die Maus frei und das Spiel pausiert)
    el.classList.toggle('hidden', !!this.mg || this.modalBack === 'insp'); // Mini-Spiel ersetzt den Inspektor, bis es vorbei ist
    // Vor der globalen Esc-Regel, auch wenn der Fokus außerhalb des Inspektors liegt.
    document.addEventListener('keydown', inspectorListEscape);
    const def = PLACEABLE[o.type], g = this.g;
    this.w.focusObject?.(o.type === 'tower' && o.parts && g.s.chapter === 0 ? uid : null);
    const firstPc = o.type === 'tower' && g.facObjects('kinder').find((x) => x.type === 'tower')?.uid === uid; // nur der allererste PC heißt „Dein PC“
    const typeIcon = def.kind === 'rig' ? 'gpu' : def.kind === 'cooling' ? 'kuehlung' : def.kind === 'decor' ? 'deko' : 'miner';
    const name = esc(firstPc ? T`Dein PC` : o.type === 'tower' ? T`Mining-PC` : (def.short || def.name.replace(/[-‑]Gehäuse|\s*\(.*\)/g, '')));
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-labelledby', 'insp-title');
    el.innerHTML = `<div class="insp-h">${icon(typeIcon)}<div class="insp-heading"><h3 id="insp-title" title="${name}">${name}</h3><span id="insp-badge"></span></div><button type="button" class="modal-x insp-x" title="${esc(T`Schließen (Esc)`)}" aria-label="${esc(T`Schließen`)}">${icon('x', 18)}<kbd>Esc</kbd></button></div><div class="insp-body"><div id="insp-stats"></div><div id="insp-ctrl"></div></div><div class="insp-foot"></div>`;
    el.querySelector('.insp-x').onclick = () => this.resume();
    el.onkeydown = (event) => {
      if (event.code === 'Space' && event.target.matches(':focus-visible:is(button, summary, input[type="checkbox"])')) event.stopPropagation();
      if (event.key !== 'Tab') return;
      const controls = inspectorControls(el), first = controls[0], last = controls.at(-1);
      if (document.activeElement !== (event.shiftKey ? first : last)) return;
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    };
    const finish = (next) => {
      inspectorPrimary(el, next);
      el.querySelector('.insp-body').scrollTop = scroll || 0;
      if (el.classList.contains('hidden')) return;
      const controls = inspectorControls(el);
      if (priorFocus < 0 && same && wasOpen) return;
      const slot = wasSlot && el.querySelector(`[data-slot="${wasSlot}"] button`);
      (slot || controls[priorFocus] || el.querySelector('.insp-modes [aria-pressed="true"]') || next || controls.find((b) => !b.matches('.insp-x')) || controls[0])?.focus({ preventScroll: true });
    };
    this.inspectStats();
    if (expanded) el.querySelector('[data-umstecken]')?.click();
    const c = $('#insp-ctrl');
    if (def.kind === 'rig' && o.parts && o.type === 'tower' && g.s.chapter === 0 && (!g.s.flags.miningStarted || this.showRun)) { c.append(this.pcBuild(o)); finish(c.querySelector('[data-insp-next]:not(:disabled)')); return; }
    if (this.osWiz?.uid === uid) { osWizard(this, o, c); finish(c.querySelector('.btn.primary')); return; } // Betriebssystem-Installer (Esc bricht nur ihn ab)
    const device = ['rig', 'device', 'holder'].includes(def.kind);
    const setMode = (mode) => {
      const was = o.mode; o.mode = mode;
      if (was === 'off' && mode !== 'off') this.audio?.spinUp?.(1.6, 0.16);
      g.dayUpdate(true); this.w.updateStatus();
      this.inspectStats();
    };
    if (device && g.has('coins')) {
      const sec = h(`<div class="sec insp-coin"><h4 class="eyebrow">${T`Schürft`}</h4><span>${T`Coin`}</span></div>`);
      const hashProf = this.hashProfile(o);
      const options = [['auto', T`Auto (profitabelster Coin)`, '']];
      for (const cn of COINS) {
        if (!g.coinActive(cn.id)) continue;
        const revenue = hashProf ? g.revenueNow(hashProf.hash, cn.id, hashProf.vram) : 0;
        if (!revenue && cn.id !== o.coin) continue;
        options.push([cn.id, T`${cn.name} (${cn.id})`, T`${fmtUSD(revenue)}/Tag`]);
      }
      const choice = inspectorChoice('insp-coin', T`Coin`, options, o.coin || 'auto', (coin) => { o.coin = coin; g.dayUpdate(true); });
      choice.open = !!coinOpen;
      sec.append(choice);
      c.append(sec);
    }
    const system = deviceSecs(this, o);
    if (system.firstElementChild?.matches('.os-ok, .os-inst')) c.append(system.firstElementChild);
    if (def.kind === 'rig') c.append(this.rigBuild(o));
    c.append(system, geraeteSecs(this, o));
    if (def.kind === 'holder') c.append(this.holderUI(o));
    const actions = h('<div class="row insp-actions"></div>'), rrow = h('<div class="row sec repair-sec"></div>');
    const foot = el.querySelector('.insp-foot');
    if (device && g.s.flags.miningStarted) {
      const modes = h(`<div class="insp-modes seg" role="group" aria-label="${esc(T`Betrieb`)}"></div>`);
      for (const [mode, label] of [['auto', T`Auto`], ['on', T`Immer an`], ['off', T`Aus`]]) {
        const button = h(`<button type="button" class="btn small" aria-pressed="${mode === (o.mode || 'auto')}">${esc(label)}</button>`);
        button.onclick = () => {
          if (mode === (o.mode || 'auto')) return;
          for (const b of modes.children) b.setAttribute('aria-pressed', b === button);
          setMode(mode);
        };
        modes.append(button);
      }
      el.querySelector('.insp-h').after(modes);
    }
    repairRow(this, o, rrow); // selbst (Mini-Spiel) · Routine · reparieren lassen
    const topFix = () => { if (rrow.childElementCount) c.prepend(rrow); }; // defekt: Defekt-Zeile und Knöpfe ganz nach oben, sonst rutschen sie bei kleinen Fenstern unten raus
    const skillAction = c.querySelector('.btn.primary:not(:disabled)');
    if (!g.has('build')) { topFix(); finish(rrow.querySelector('button:not(:disabled)') || skillAction); return; }
    const ks = def.kind === 'rig' && o.parts ? this.kitSec(o) : null;
    if (g.slotKind(def) && (def.kind !== 'rig' || g.has('rigs')) && !g.cloneBlocked(o.kit && !g.pcReady(o) ? { ...o, parts: o.kit } : o)) { // weitere PCs erst ab „Mehr PCs“ (nach der ersten Grafikkarte)
      const src = o.kit && !g.pcReady(o) ? { ...o, parts: o.kit } : o; // offener Bausatz: „noch so einen“ = derselbe Bausatz, nicht das leere Gehäuse
      const fac = g.facOf(uid), pm = g.parcelMode(), full = pm ? !g.orderRoomOk(def) : !g.slotOk(fac, def), rig = g.cloneRig(src), lock = rig && (!g.readyOk(o.type) || src !== o), cc = g.cloneCost(src, lock), ck = rig ? g.cloneCost(src, true) : 0, cid = g.readyBy(o.type), ow = g.cloneWhy?.(src, lock) || ''; // auch für Geräte (Kontingent ausverkauft): grau mit Grund statt „Nicht genug Geld“
      const kitT = () => ({ type: o.type, rot: o.rot, coin: o.coin, parts: { mobo: null, cpu: null, psu: null, gpus: [] }, kit: true, src }); // Bausatz-Kopie: leeres Gehäuse, Teile ins Lager
      const againLabel = lock ? (pm ? T`Bausatz bestellen` : T`Noch ein Bausatz`) : (pm ? T`Noch einen bestellen` : T`Noch einer`);
      const ag = h(`<button class="btn small again" ${full || ow || cc > g.s.cash ? 'disabled' : ''} title="${full ? 'Alle Plätze belegt' : ow ? esc(ow) : lock ? 'Gleiches Gehäuse, alle Teile ins Lager – selbst einbauen' : rig && cid ? `Gleicher Rig, fertig montiert von ${esc(CONTACT[cid].name)} (${Math.round(g.buildFee(o.type) * 100)} % Montage)` : 'Gleiches Gerät mit allen Teilen noch mal kaufen und hinstellen'}">${full ? (pm ? 'Kein Platz mehr frei' : 'Kein Platz mehr hier') : `<span class="nw">${esc(againLabel)} · ${this.money(cc)}</span>`}</button>`);
      ag.onclick = () => { if (pm) { this.orderAgain(lock ? src : o, lock); return; } this.resume(); this.w.startPlacement(o.type, null, lock ? kitT() : o); };
      const as = h('<div class="sec again-sec"></div>'); as.append(ag);
      if (ow) as.append(h(`<div class="again-why">${esc(ow)}.</div>`));
      else if (rig && !full && lock && cid && !g.readyOk(o.type)) { const lt = this.lockLine(cid); if (lt) { const ll = h(lt); this.lockWire(ll); as.append(ll); } } // Sperrkasten erst nach Kemals Vorstellung
      else if (rig && !full && !lock) { const kb = h(`<button class="btn small again-kit" ${ck > g.s.cash ? 'disabled' : ''} title="Gleiches Gehäuse, alle Teile ins Lager – selbst einbauen (günstiger, Schrauben-EP)">Als Bausatz${pm ? ' bestellen' : ''} <span class="nw">· ${this.money(ck)}</span></button>`); kb.onclick = () => { if (pm) { this.orderAgain(o, true); return; } this.resume(); this.w.startPlacement(o.type, null, kitT()); }; as.append(kb); }
      foot.append(as);
    }
    if (ks) c.querySelector('.pcb.rb')?.prepend(ks);
    const first = g.isFirstPc(o); // der erste PC bleibt, wo er ist: kein Verschieben, Drehen oder Umziehen
    if (!first) { const mv = inspectorAction('zeigwo', T`Verschieben`); mv.onclick = () => { this.resume(); this.w.startPlacement(o.type, uid); }; actions.append(mv); }
    const mvb = first ? null : this.moveButton(o); if (mvb) actions.append(mvb);
    const rt = first ? null : inspectorAction('gebraucht', T`Drehen`); if (rt) rt.onclick = () => { const r0 = o.rot; o.rot = (o.rot + 1) % 4; if (!this.w.canPlace(def, o.x, o.z, o.rot, uid)) { o.rot = r0; this.toast('Kein Platz zum Drehen.', 'bad'); } this.w.syncObjects(); }; if (rt) actions.append(rt);
    if (def.kind !== 'decor' && !g.slotKind(def)) { const blk = g.cloneBlocked(o), pm = g.parcelMode(); const dp = h(`<button class="btn small" title="${blk ? esc(blk) + ' gibt es nicht mehr zu kaufen' : pm ? 'Gleiches Gerät noch mal bestellen – Lieferung morgen' : 'Gleiches Objekt inkl. Teilen noch mal kaufen'}" ${blk ? 'disabled' : ''}>${icon('tausch', 16)} <span>${pm ? 'Nachbestellen' : 'Duplizieren'} ${blk ? '· Teile nicht mehr im Handel' : `(${fmtUSD(this.g.cloneCost ? this.g.cloneCost(o) : 0)})`}</span></button>`); dp.onclick = () => { if (pm) { this.orderAgain(o, false); return; } this.resume(); this.w.startPlacement(o.type, null, o); }; actions.append(dp); }
    if (g.canSell(o)) {
      const sell = h(`<button class="btn small danger">${T`Verkaufen (+${fmtUSD(g.objectValue(o)).replace(/ /g, "\u00a0")})`}</button>`);
      this.armSell(sell, () => {
        if (!g.canSell(o)) return;
        const value = g.objectValue(o);
        g.removeObject(uid); this.resume(); this.audio?.cash?.(); this.toast(T`Verkauft für ${this.money(value)}`, 'good', 2500);
      }, 'object:' + uid);
      actions.prepend(sell);
    }
    if (actions.childElementCount) foot.append(actions);
    topFix();
    finish(rrow.querySelector('button:not(:disabled)') || ks?.querySelector('[data-insp-next="kit"]') ||
      c.querySelector('.rb-pick [data-insp-next]:not(:disabled)') || c.querySelector('.pcb-step [data-insp-next]') ||
      skillAction || c.querySelector('[data-insp-next]:not(:disabled)'));
  },
  // „Noch so einen“ / Nachbestellen im Paket-Modus (Game.orderClone)
  orderAgain(src, kit) {
    const g = this.g, def = PLACEABLE[src.type], why = g.cloneWhy(src, kit);
    if (why) { this.toast(`${esc(why)}.`, 'bad'); return; }
    if (!g.orderRoomOk(def)) { this.toast(esc(g.orderWhy(def) || 'Kein Platz mehr.'), 'bad'); return; }
    if (!g.orderClone(src, kit)) { this.toast(g.cloneRig(src) && !kit && !g.readyOk(src.type) ? 'Fertig bestückt geht erst über einen Kontakt – als Bausatz geht’s sofort.' : 'Nicht genug Geld.', 'bad'); return; }
    this.ordered(`${src.type === 'tower' ? (kit ? 'Mining-PC (Bausatz)' : 'Mining-PC') : def.name}${kit && src.type !== 'tower' ? ' als Bausatz' : ''}`, kit ? ' Die Teile kommen mit ins Paket.' : '');
    if (this.inspUid) this.inspect(this.inspUid);
  },
  // ---------- Umziehen: Gerät samt Teilen an einen anderen Standort ----------
  moveButton(o) {
    const g = this.g, def = PLACEABLE[o.type]; if (!g.slotKind(def) && def.kind !== 'cooling') return null;
    if (g.isFirstPc(o)) return null; // der erste PC bleibt in der Wohnung
    const from = g.facOf(o.uid), tg = g.liveSites().filter((id) => id !== from); if (!tg.length) return null;
    if (tg.length === 1) {
      const to = tg[0], why = g.moveWhy(o, to), fee = g.moveFee(o, to);
      const b = h(`<button class="btn small" ${why ? 'disabled' : ''} title="${esc(why || `Mit allen Teilen nach ${FACILITY[to].name}${fee ? ` · Umzug ${fmtUSD(fee)}` : ''}`)}">${esc(MOVE_TO[to] || `Nach ${FACILITY[to].short}`)}${fee ? ` · ${this.money(fee)}` : ''}</button>`);
      b.onclick = () => this.doMove(o.uid, to); return b;
    }
    const b = h('<button class="btn small" title="Mit allen Teilen an einen anderen Standort bringen">Zum Standort …</button>'); b.onclick = () => this.movePicker(o); return b;
  },
  movePicker(o) {
    const g = this.g, from = g.facOf(o.uid), def = PLACEABLE[o.type];
    const body = h(`<div><h2>Wohin damit?</h2><p style="color:var(--dim);margin-top:0">${esc(def.name)} – mit allen Teilen${o.items?.length ? ` und ${o.items.length} Geräten` : ''}</p><div class="cards"></div></div>`), cards = body.querySelector('.cards');
    for (const to of g.liveSites()) {
      if (to === from) continue; const f = FACILITY[to], why = g.moveWhy(o, to), fee = g.moveFee(o, to);
      const c = h(`<div class="card"><h3>${esc(f.name)}</h3><div class="sub">${esc(f.place)}</div><div style="font-size:var(--fs-sm);color:var(--dim)">Platz ${g.slotsUsed(to)}/${g.slotsMax(to)} · Strom ${fmtNum(g.elecPrice(to, g.s.day, true) * 100, 1)} ct/kWh${f.rent && g.rentStart(to) > 0 ? `<br/>${this.rentNote(to)}` : ''}</div>${why ? `<div style="font-size:var(--fs-sm);color:var(--bad-text)">${esc(why)}</div>` : ''}</div>`);
      const b = h(`<button class="btn small" style="margin-top:var(--sp-2)" ${why ? 'disabled' : ''}>${fee ? `Hinbringen · ${this.money(fee)}` : 'Hinbringen'}</button>`); b.onclick = () => { this.closeModal(); this.doMove(o.uid, to); };
      c.append(b); cards.append(c);
    }
    this.openModal(body, 'narrow', 'move', true); // Unterfenster des Inspektors
  },
  inspectStats() {
    const uid = this.inspUid; if (!uid) return;
    const o = this.g.findObj(uid); if (!o) { this.inspect(null); return; }
    const g = this.g, def = PLACEABLE[o.type], facId = g.facOf(uid), sm = g.summary[facId]; if (!sm) return;
    const a = sm.per.get(uid) || g.analyze(o);
    betriebInspect(this, o, facId, sm, a);
    const badge = $('#insp-badge');
    const outage = def.kind !== 'decor' && powerOutText(sm, a.ck);
    const st = outage ? ['bad', 'Kein Strom'] : a.status === 'broken' ? ['bad', 'Defekt'] : a.status === 'partial' ? ['warn', 'Teilweise defekt'] : a.status === 'psu' ? ['bad', 'Netzteil zu schwach'] : a.status === 'incomplete' ? ['warn', 'Unvollständig'] : a.status === 'noos' ? ['warn', 'Kein Betriebssystem'] : a.status === 'nobit' ? ['warn', 'Bitstream fehlt'] : a.status === 'empty' ? ['idle', 'Leer'] : a.status === 'idle' ? ['idle', PAUSE_LABEL[a.limit] || 'Pausiert (unrentabel)'] : a.status === 'full' ? ['idle', 'Pausiert (Anschluss voll)'] : a.status === 'off' ? ['idle', 'Aus'] : def.kind === 'decor' ? ['idle', 'Deko'] : a.psuOff ? ['warn', `${a.psuOff === 1 ? '1 Karte' : a.psuOff + ' Karten'} aus`] : ['ok', sm.throttle < 1 ? 'Läuft (gedrosselt)' : 'Läuft'];
    if (!outage && this.showRun && g.s.flags.miningStarted && o.type === 'tower') { if (badge) badge.innerHTML = `<span class="badge ok"><i></i>Läuft</span>`; const se = $('#insp-stats'); if (se) se.innerHTML = ''; return; }
    if (!g.s.flags.miningStarted && def.kind === 'rig' && o.parts) { const need = g.isFirstPc(o) ? g.firstNeed().length : 4, n = need - (g.isFirstPc(o) ? g.firstMissing(o) : g.pcMissing(o)).length; if (badge) badge.innerHTML = `<span class="badge ${n === need ? 'ok' : 'idle'}"><i></i>${n} / ${need} Teile</span>`; const se = $('#insp-stats'); if (se) se.innerHTML = ''; return; }
    if (badge) badge.innerHTML = `<span class="badge ${st[0]}"><i></i>${st[1]}</span>`;
    if (outage) { const el = $('#insp-stats'); if (el) el.innerHTML = `<div class="kv"><div class="k">Strom</div><div class="v"><span class="neg">${esc(outage)}</span>${sm.mainTrip ? `<br>${esc(this.tripText(facId))}` : ''}</div><div class="k">Ertrag / Tag</div><div class="v">–</div></div><div class="trip-next">${esc(sm.mainTrip ? this.tripNext(facId) : 'Schalter am Kasten zurücklegen.')}</div>`; return; }
    let rev = 0, hs = [];
    for (const u of a.units) { rev += u.rev * sm.throttle; if (u.idle) hs.push(`<span style="color:var(--dim)">pausiert – wäre ${fmtUSD(u.potential)}/Tag mit ${u.coin ? COIN[u.coin].name : '–'}</span>`); else if (u.coin) hs.push(`${fmtHash(u.h * sm.throttle, u.algo)} → ${COIN[u.coin].name}`); else if (Object.keys(u.hash).length) hs.push('kein lohnender Coin'); if (u.note) hs.push(`<span class="neg">${u.note}</span>`); }
    const cost = (a.watt / 1000) * 24 * sm.elec;
    const rows = [];
    if (a.status === 'off' && (def.kind === 'rig' || def.kind === 'device' || def.kind === 'holder')) {
      // Ausgeschaltet: zeigen, was das Gerät könnte
      const pa = g.analyze({ ...o, mode: 'on' }); let ph = 0, pr = 0, algo = null, coin = null; for (const u of pa.units) { ph += u.h || 0; pr += (u.rev || u.potential || 0); algo ||= u.algo; coin ||= u.coin; }
      if (ph) rows.push(['Rechenleistung', fmtHash(ph, algo)]);
      if (pa.watt) rows.push(['Verbrauch', fmtWatt(pa.watt)]);
      if (pr) { const px = g.price(coin || 'BTC') || 1, cn = pr / px; rows.push(['Ertrag / Tag', `<span class="pos">≈ ${cn >= 10 ? Math.round(cn).toLocaleString('de-DE') : fmtCoin(cn)} ${coin || 'BTC'}</span> <span style="color:var(--dim)">(${fmtUSD(pr)})</span>`]); }
      rows.push(...stromInsp(g, o, def, facId)); // auch ausgeschaltet: Sensor-Warnung (src/ui/strom.js)
      const el = $('#insp-stats'); if (el) el.innerHTML = `<div class="kv">${rows.map(([k, v]) => `<div class="k">${k}</div><div class="v">${v}</div>`).join('')}</div>`;
      return;
    }
    if (a.note && a.status !== 'off') rows.push(['Hinweis', `<span class="neg">${esc(a.note)}</span>`]);
    if (hs.length) rows.push(['Leistung', hs.join('<br/>')]);
    if (def.kind !== 'decor' && a.watt > 0) rows.push(['Verbrauch', fmtWatt(a.watt)]);
    if (def.kind === 'cooling' && !def.hydroSlots) { rows.push(['Kühlleistung', fmtWatt(def.cool)]); rows.push(['Auslastung', `${Math.round((a.util ?? 1) * 100)} %`]); }
    rows.push(...stromInsp(g, o, def, facId)); // Trockenkühler, Kühlwasser, Sensor-Warnung (src/ui/strom.js)
    if (sm.elec === 0 && g.s.flags.miningStarted) rows.push(['Strom', '<span class="pos">Pauschale in der Warmmiete</span>']);
    if (a.units.length) { const yr = this.unitCoins(a.units, sm.throttle)?.usd ?? rev; rows.push(['Ertrag / Tag', this.coinYield(a.units, sm.throttle, rev)]); if (cost > 0.005) rows.push(['Strom / Tag', `<span class="neg">−${fmtUSD(cost)}</span>`]); if (cost > 0.005) rows.push(['Gewinn / Tag', `<b class="${yr - cost >= 0 ? 'pos' : 'neg'}">${fmtUSD(yr - cost)}</b>`]); } // Gewinn aus demselben Ertrag wie die Zeile darüber
    else if (def.kind === 'cooling' && !def.hydroSlots) rows.push(['Strom / Tag', `<span class="neg">−${fmtUSD(cost)}</span>`]);
    geraeteStats(this, o, a, sm, rows); // Solo (im Schnitt + Chance), Miete, Dual-Mining (src/ui/geraete.js)
    const el = $('#insp-stats'); if (el) el.innerHTML = `<div class="kv">${rows.map(([k, v]) => `<div class="k">${k}</div><div class="v">${v}</div>`).join('')}</div>`;
  },
  // Erster Mining-PC: Schritt für Schritt zusammenbauen
  pcBuild(o) {
    const g = this.g, s = g.s, p = o.parts;
    const need = g.firstNeed(), steps = [['mobo', 'Mainboard'], ['cpu', 'Prozessor'], ['gpu', 'Grafikkarte'], ['psu', 'Netzteil']].filter(([t]) => need.includes(t)); // CPU-Start: ohne Grafikkarte
    const cur = (t) => (t === 'gpu' ? p.gpus[0] : p[t]);
    const running = s.flags.miningStarted;
    const firstNext = running ? null : steps.map(([t]) => t).find((t) => !cur(t) && s.inv?.includes(t) && !((t === 'cpu' || t === 'gpu') && !p.mobo));
    setTimeout(() => this.w.ghostPart?.(o.uid, firstNext, s.invIds?.[firstNext]), 0);
    const sec = h(`<div class="pcb ${running ? 'running' : ''}"></div>`);
    if (running) { const left = (this.bootUntil || 0) - performance.now(), boot = left > 0; sec.append(h(`<div class="pcb-live ${boot ? 'booting' : ''}"><span class="lab">${boot ? 'Gleich geht’s los' : 'Schon geschürft'}</span><b id="pcb-live">${boot ? 'Fährt hoch …' : '₿ 0'}</b><span class="sub">Dein PC arbeitet jetzt für dich.</span><i class="pcb-boot" style="animation-delay:${boot ? Math.round(left - BOOT_MS) : 0}ms"></i></div>`)); } // Hochfahren: Balken läuft weiter, auch wenn der Inspektor neu zeichnet
    const partsBox = running ? h(`<details class="pcb-parts"><summary>Verbaute Teile (${g.partIds(o).length})</summary></details>`) : null; if (partsBox) sec.append(partsBox);
    steps.forEach(([t, lab]) => {
      const id = cur(t), snapping = this.installing && this.installingType === t, it = id ? PART[id] : null, carried = s.inv?.includes(t), lying = s.loose?.[t];
      const needMobo = !it && carried && (t === 'cpu' || t === 'gpu') && !p.mobo;
      const st = it ? 'done' : carried ? (needMobo ? 'wait' : t === firstNext ? 'next' : 'ready') : 'lying';
      const sub = snapping ? 'rastet ein …' : it ? esc(it.name) : carried ? (needMobo ? 'Erst das Mainboard einbauen' : 'In deiner Tasche') : lying ? `Liegt noch im Keller` : '–';
      const row = h(`<div class="pcb-step ${st === 'done' ? 'done' : st === 'next' ? 'next' : st === 'ready' ? 'ready' : 'locked'}"><span class="ic">${partSvg(t)}${it && !snapping ? tick() : ''}</span><div class="tx"><b>${lab}</b><span>${sub}</span></div>${st === 'next' || st === 'ready' ? `<button class="btn small" ${st === 'next' ? 'data-insp-next' : ''} ${this.installing ? 'disabled' : ''}>Einbauen</button>` : ''}</div>`);
      const b = row.querySelector('button');
      if (b) { row.onmouseenter = b.onfocus = () => this.w.ghostPart?.(o.uid, t, s.invIds?.[t]); row.onmouseleave = b.onblur = () => this.w.ghostPart?.(o.uid, firstNext, s.invIds?.[firstNext]); }
      if (b) b.onclick = () => {
        if (this.installing) return; this.installing = true; this.installingType = t;
        if (!g.installLoose(o.uid, t)) { this.installing = false; this.flushXp(); return; }
        clearTimeout(this.instT); this.instT = setTimeout(() => { if (this.installing) { this.installing = false; this.flushXp(); if (this.inspUid) this.inspect(this.inspUid); if (this.afterSnap) { this.toast(this.afterSnap, 'good', 2600); this.afterSnap = null; } } }, 1600); this.w.ghostPart?.(null); this.inspect(o.uid); this.w.animateInstall?.(o.uid, t);
        this.afterSnap = g.firstReady(o) ? 'Alle Teile sind drin. Schalt deinen PC ein!' : `${lab} eingebaut`;
      };
      (partsBox || sec).append(row);
    });
    // CPU-Start: der Grafikkarten-Platz bleibt erst mal frei – die Karte bestellt man später im Shop
    if (!need.includes('gpu')) { const gid = p.gpus[0], gi = gid ? PART[gid] : null; (partsBox || sec).append(h(`<div class="pcb-step ${gi ? 'done' : 'opt'}"><span class="ic">${partSvg('gpu')}${gi ? tick() : ''}</span><div class="tx"><b>Grafikkarte</b><span>${gi ? esc(gi.name) : `Noch keine – der Prozessor schürft erst mal allein.${g.has('build') ? ' Eine Karte bestellst du im Shop.' : ''}`}</span></div></div>`)); }
    if (!running) {
      // Live-Vorschau: was der PC mit den eingebauten Teilen schafft
      const hs = [p.cpu, ...p.gpus].filter(Boolean).reduce((a, id) => a + (PART[id].hash.sha256 || 0), 0), watt = g.rigWatt(o);
      const rev = hs ? g.revenueNow({ sha256: hs }, 'BTC', 99) : 0, px = g.price('BTC') || 1, d1 = s.day + 1, per = COIN.BTC.emission?.(d1) * (g.fx?.('rev') ?? 1) / (g.netHashPay('BTC', d1) + (s.lastNet?.BTC || 0)); // wie Game.dayRates – dieselbe Zahl wie oben, sobald er läuft
      const cn = per > 0 ? hs * per : rev / px, rows = [['Rechenleistung', hs ? fmtHash(hs, 'sha256') : '–'], ['Verbrauch', !g.partIds(o).length ? '–' : p.psu ? `${watt} W von ${PART[p.psu].cap} W` : `${watt} W`], ['Ertrag / Tag', rev ? `<span class="pos">≈ ${cn >= 10 ? Math.round(cn).toLocaleString('de-DE') : fmtCoin(cn)} BTC</span> <span style="color:var(--dim)">(${fmtUSD(cn * px)})</span>` : '–']]; // wie Monitor und HUD (nicht auf ganze Coins gerundet)
      if (g.firstReady(o) || s.flags.pcBuilt) sec.append(h(`<div class="kv pcb-sum">${rows.map(([k, v]) => `<div class="k">${k}</div><div class="v">${v}</div>`).join('')}</div>`));
      const ready = g.firstReady(o), miss = g.firstMissing(o).length;
      if (ready) {
        const on = h(`<div class="sec start"><button class="btn big wide" data-insp-next ${this.installing ? 'disabled' : ''}>${icon('play', 18)}<span class="bt">${T`PC einschalten`}</span></button></div>`);
        on.querySelector('button').onclick = () => this.powerOnSequence(o);
        sec.append(on);
      } else sec.append(h(`<div class="pcb-left">${miss === 1 ? T`Noch 1 Teil bis zum Einschalten` : T`Noch ${miss} Teile bis zum Einschalten`}</div>`));
    } else {
      const bp = this.w.bootPending;
      const done = h(`<div class="sec start two"><button class="btn big" ${bp ? 'data-insp-next' : ''}>${T`Zum Monitor`}</button><button class="btn big" ${bp ? '' : 'data-insp-next'}>${T`Ins Zimmer`}</button></div>`);
      const [bm, bw] = done.querySelectorAll('button');
      bm.dataset.monitor = '';
      bm.onclick = () => {
        const pr = this.w.room?.props?.find((x) => x.label === 'PC-Monitor') || this.w.room?.props?.find((x) => x.action === 'market');
        const use = pr && this.monitorUse(pr);
        if (use && (g.schritt()?.id === 'chat' || bm.textContent === T`An den PC` || (bm.textContent === T`Zum Monitor` && !this.w.bootPending))) {
          this.closeInspector(); this.useProp(pr); return;
        }
        const mon = this.w.focusUid == null;
        if (mon) { this.w.focusObject?.(o.uid); bm.textContent = T`Zum Monitor`; }
        else { this.w.focusMonitor?.(); bm.textContent = use ? T`An den PC` : T`Zum PC`; }
        inspectorPrimary($('#inspector'), !mon && use ? bm : bw);
      };
      bw.onclick = () => this.resume();
      sec.append(done);
    }
    return sec;
  },
  // Der große Moment: Lüfter laufen an, Monitor bootet, erste Coins
  powerOnSequence(o) {
    const g = this.g; if (!g.startMining(o.uid)) return;
    const w0 = g.s.wallet.BTC; this.btcAtStart = w0.ex + w0.cold; this.slowUntil = performance.now() + 9000; this.bootUntil = performance.now() + BOOT_MS; // kurz hochfahren: Piep, Lüfter dreht hoch, dann tickt die Zahl
    this.audio?.boot ? this.audio.boot() : this.audio?.powerOn(); this.w.powerOn?.(o.uid); this.showRun = true; this.inspect(o.uid);
  },
  bestGpu() {
    const g = this.g; let best = null, bv = -Infinity; const elec = g.elecPrice(g.s.current);
    for (const it of g.partList('gpu')) { const c = g.bestCoin(it.hash, it.vram); const r = c ? g.revenueNow(it.hash, c, it.vram) : 0; const v = (r - it.watt / 1000 * 24 * elec) / Math.max(50, g.itemPrice(it)); if (v > bv) { bv = v; best = it; } }
    return best;
  },
  // Alle Teile eines Typs: kaufen und gleich einbauen (wie im Einbau-Fenster) – das alte Teil kommt ins Lager, nicht in den Verkauf
  partPicker(o, type, idx = 0) {
    const g = this.g, elec = g.elecPrice(g.facOf(o.uid)), slot = type === 'gpu' ? idx : null;
    const cur = type === 'gpu' ? o.parts.gpus[idx] : o.parts[type];
    const names = { mobo: 'Mainboard', cpu: 'Prozessor', psu: 'Netzteil', gpu: 'Grafikkarte' };
    const body = h(`<div><h2>${names[type]} wählen</h2><div class="list"></div></div>`);
    const list = body.querySelector('.list');
    if (cur) { const rm = h(`<div class="picker-row cur"><div><b>${esc(PART[cur].name)}</b><div class="s">eingebaut</div></div><div></div><button class="btn small">Ausbauen · ins Lager</button></div>`); rm.querySelector('button').onclick = () => { g.removePart(o.uid, type, idx); this.closeModal(); this.inspect(o.uid); this.toast(`${esc(PART[cur].name)} liegt im Lager${type === 'mobo' ? ' (mit CPU und Karten)' : ''}`, 'info', 3000); }; list.append(rm); }
    const parts = g.partList(type);
    const bestId = type === 'gpu' ? ((b) => { if (!b) return null; const c = g.bestCoin(b.hash, b.vram), el = g.elecPrice(g.s.current); return (c ? g.revenueNow(b.hash, c, b.vram) : 0) - (b.watt / 1000) * 24 * el > 0 ? b.id : null; })(this.bestGpu()) : null; // „Bester Wert“ nur mit Gewinn
    for (const it of parts) {
      if (it.id === cur) continue; // das eingebaute Modell steht schon oben („eingebaut · Ausbauen“) – keine zweite, graue Kaufzeile
      let s = `ab ${it.release.slice(0, 4)}`;
      if (type === 'gpu' || type === 'cpu') {
        const c = g.bestCoin(it.hash, it.vram || 99); const r = c ? g.revenueNow(it.hash, c, it.vram || 99) : 0; const cost = it.watt / 1000 * 24 * elec;
        const algos = Object.entries(it.hash).map(([a, v]) => `${ALGO_LABEL[a]} ${fmtHash(v, a)}`).slice(0, 3).join(' · ');
        const multi = g.has('coins'); s = `${it.watt} W${it.vram && multi ? ` · ${fmtNum(it.vram, it.vram < 1 ? 1 : 0)} GB` : ''} · ${algos}<br/>Schürft allein: ${c ? `<b class="${r - cost >= 0 ? 'pos' : 'neg'}">${fmtUSD(r - cost)}/Tag</b>${multi ? ` mit ${COIN[c].name}` : ''}` : 'kein lohnender Coin'}`;
      }
      if (type === 'psu') s = `${it.cap} W Kapazität`;
      if (type === 'mobo') s = `${it.slots} GPU-Slots (Rahmen: max. ${PLACEABLE[o.type].maxGpu})`;
      const pl = it.id === cur ? null : g.buyPlan(o, it.id, slot), price = pl?.total ?? g.itemPrice(it), why = pl?.why || '', short = !why && price > g.s.cash;
      if (pl?.psu) s += `<br/><span class="rc-dim">mit ${esc(PART[pl.psu].name)} (+${fmtUSD(pl.extra)}) – das alte Netzteil kommt ins Lager</span>`;
      const row = h(`<div class="picker-row ${it.id === cur ? 'cur' : ''}"><div><b>${esc(it.name)}</b>${it.id === bestId ? ' <span class="new">BESTER WERT</span>' : ''}${why ? ` <span style="color:var(--bad-text);font-size:var(--fs-sm)">${esc(why)}</span>` : short ? ' <span style="color:var(--bad-text);font-size:var(--fs-sm)">zu teuer</span>' : ''}<div class="s">${s}</div></div><div class="p" style="color:var(--text);font-weight:700">${fmtUSD(price)}</div><button class="btn small" ${!pl || why || short ? 'disabled' : ''}>${it.id === cur ? 'Eingebaut' : `${g.parcelMode() ? 'Bestellen' : cur ? 'Tauschen' : 'Kaufen'}${pl?.psu ? ' + Netzteil' : ''}`}</button></div>`);
      row.querySelector('button').onclick = () => {
        if (g.parcelMode()) { const r = g.orderPlan(o.uid, it.id, slot); if (!r) { this.toast(esc(g.buyPlan(o, it.id, slot)?.why || 'Nicht genug Geld.'), 'bad'); return; } this.closeModal(); this.ordered(`${it.name}${r.psu ? ` + ${PART[r.psu].name}` : ''}`, ' Dann aus dem Lager einbauen.'); this.inspect(o.uid); return; }
        const revOf = () => { const sm = g.summary[g.facOf(o.uid)], a = sm?.per.get(o.uid); return a ? a.units.reduce((x, u) => x + u.rev, 0) * sm.throttle : 0; };
        const before = revOf(), r = g.buyInstall(o.uid, it.id, slot);
        if (!r) { this.toast(esc(g.buyPlan(o, it.id, slot)?.why || 'Nicht genug Geld.'), 'bad'); return; }
        this.closeModal(); this.inspect(o.uid);
        const after = revOf(); this.audio?.powerOn(); this.w.pulse?.(o.uid);
        this.toast(`Eingebaut${after > before + 0.005 ? ` · ${fmtUSD(before)} → <b>${fmtUSD(after)}</b> pro Tag` : ''}${r.psu ? ' (mit neuem Netzteil)' : ''}${cur || r.psu ? ' · Altteile im Lager' : ''}`, 'good', 4500);
      };
      list.append(row);
    }
    if (!list.querySelector('.picker-row:not(.cur)')) list.append(h(`<div class="picker-none">Im Shop gibt’s gerade ${{ gpu: 'keine andere', cpu: 'keinen anderen' }[type] || 'kein anderes'}.</div>`));
    this.openModal(body, 'narrow insp-parts-card', 'parts', true); // Unterfenster des Inspektors
  },
  holderUI(o) {
    const g = this.g, def = PLACEABLE[o.type];
    const sec = h(`<div class="sec"><h4>Bestückung ${o.items.length} / ${def.slots}</h4></div>`);
    const groups = {};
    o.items.forEach((it) => { (groups[it.id] ||= { n: 0, b: 0 }); groups[it.id].n++; if (it.b) groups[it.id].b++; });
    for (const [id, gr] of Object.entries(groups)) {
      const d = PLACEABLE[id];
      const r = h(`<div class="slot filled"><span class="nm">${gr.n}× ${esc(d.name)}${gr.b ? ` <span class="neg">(${gr.b} defekt)</span>` : ''}</span><button class="btn small danger">Alle verkaufen</button></div>`);
      this.armSell(r.querySelector('button'), () => { g.holderSellAll(o.uid, id); this.inspect(o.uid); }, 'holder:' + o.uid + ':' + id);
      sec.append(r);
    }
    if (o.items.length < def.slots) {
      const devs = g.shopList('asic', g.facOf(o.uid)).filter((d) => def.id !== 'shelf' || !d.hydro).sort((a, b) => b.releaseDay - a.releaseDay);
      if (!devs.length) { sec.append(h('<div class="empty">Keine passenden Geräte im Handel.</div>')); return sec; } // ohne Auswahl keine Kauf-Knöpfe
      const options = devs.flatMap((d) => {
        const left = g.stockLeft(d);
        if (!left) return [];
        const p = g.itemPrice(d), hash = { [d.algo]: d.hash };
        const r = g.revenueNow(hash, g.bestCoin(hash, d.vram || 99) || 'BTC', d.vram || 99) - d.watt / 1000 * 24 * g.elecPrice(g.facOf(o.uid));
        return [[d.id, d.name, T`${fmtUSD(p)} (${r >= 0 ? '+' : ''}${fmtUSD(r)}/Tag)` + (left === Infinity ? '' : T` · noch ${left} diesen Monat`)]];
      });
      if (!options.length) { sec.append(h(`<div class="empty">${T`Keine passenden Geräte im Handel.`}</div>`)); return sec; }
      let selected = options.find(([id]) => id === this.holderPick?.id && o.uid === this.holderPick.uid)?.[0] || options[0][0];
      sec.append(inspectorChoice('', T`Gerät wählen`, options, selected, (id) => { selected = id; this.holderPick = { uid: o.uid, id }; }));
      const row = h('<div class="row"></div>');
      const others = g.facObjects(g.facOf(o.uid)).filter((x) => x.type === o.type && x.items.length < def.slots);
      if (others.length > 1) { const ab = h(`<button class="btn small good" style="margin-top:var(--sp-2)">Alle ${others.length} ${esc(def.name.split(' (')[0])} hier auffüllen</button>`); ab.onclick = () => { let k = 0; for (const x of others) k += g.parcelMode() ? g.orderHolder(x.uid, selected, def.slots) : g.holderAdd(x.uid, selected, def.slots); this.toast(k ? `${k}× ${esc(PLACEABLE[selected].name)} ${g.parcelMode() ? 'bestellt – kommen morgen früh' : 'eingesetzt'}` : 'Nicht genug Geld.', k ? 'good' : 'bad', 3000); this.inspect(o.uid); }; sec.append(ab); }
      const pm = g.parcelMode(), pend = pm ? g.pendingHolder(o.uid) : 0; if (pend) sec.append(h(`<div class="rc-dim" style="margin-top:var(--sp-1)">${pend} ${pend === 1 ? 'Gerät' : 'Geräte'} unterwegs – kommen mit dem Paket ins Regal</div>`));
      for (const n of [1, 5, 25, 'max']) { if (n !== 'max' && n > def.slots) continue; const b = h(`<button class="btn small" ${n === 'max' ? 'data-insp-next' : ''}>${n === 'max' ? (pm ? 'Auffüllen bestellen' : 'Auffüllen') : '+' + n}</button>`); b.onclick = () => { const k = pm ? g.orderHolder(o.uid, selected, n === 'max' ? def.slots : n) : g.holderAdd(o.uid, selected, n === 'max' ? def.slots : n); if (!k) this.toast('Nicht genug Geld oder kein Platz.', 'bad'); else if (pm) this.ordered(`${k}× ${PLACEABLE[selected].name}`, ' Beim Auspacken kommen sie gleich ins Regal.'); else this.toast(`${k}× ${PLACEABLE[selected].name} eingesetzt`, 'good', 2500); this.inspect(o.uid); }; row.append(b); }
      sec.append(row);
    }
    return sec;
  },
  closeInspector() { if (!this.inspUid) return; this.inspUid = null; $('#inspector').classList.add('hidden'); this.w.select(null); this.w.focusObject?.(null); this.w.ghostPart?.(null); this.pickType = null; this.showRun = false; this.osWiz = null; },
  // Inspektor oben: Serien-Einbau – diesen Bausatz komplett aus dem Lager, alle am Standort, oder weiter zum nächsten offenen Bausatz
  kitSec(o) {
    const g = this.g, uid = o.uid, fac = g.facOf(uid), fb = g.kitPlan(o), kits = g.kitsOpen(fac), others = kits.filter((x) => x.uid !== uid), box = h('<div class="sec kit-sec"></div>');
    if (fb.length >= 2 || (o.kit && fb.length)) {
      const b = h(`<button class="btn wide" data-insp-next="kit">Alles aus dem Lager einbauen (${fb.length} ${fb.length === 1 ? 'Teil' : 'Teile'})</button>`);
      b.onclick = () => { const last = PART[fb[fb.length - 1]]?.type, n = g.assembleKit(uid); this.rbOpen = null; this.inspect(uid); if (n) { this.w.animateInstall?.(uid, last); this.audio?.install?.(); const left = g.kitsOpen(fac).length; this.toast(`${n} ${n === 1 ? 'Teil' : 'Teile'} eingebaut${left ? ` · noch ${left} ${left === 1 ? 'Bausatz' : 'Bausätze'} hier` : ''}`, 'good', 3000); } };
      box.append(b);
    } else if (others.length) { const nx = others[0], b = h(`<button class="btn wide" data-insp-next>Nächster Bausatz (${others.length} offen) →</button>`); b.onclick = () => { this.rbOpen = null; this.openInspector(nx.uid); }; box.append(b); }
    if (kits.length >= 2) { const b = h(`<button class="btn small wide kit-all" title="Jeder Bausatz bekommt seine eigenen Teile aus dem Lager">Alle Bausätze hier fertig schrauben (${kits.length})</button>`); b.onclick = () => this.assembleAllUI(fac, uid); box.append(b); }
    return box.childElementCount ? box : null;
  },
  // Inspektor: Einbau wie beim ersten PC – Steckplätze, Lager, Ghost-Vorschau, Einrast-Animation
  rigBuild(o) {
    const g = this.g, p = o.parts, cap = g.rigGpuCap(o), np = g.psuCount(o), uid = o.uid, open = this.rbOpen?.uid === uid ? this.rbOpen.key : null;
    const pm = g.parcelMode(), pend = g.pendingParts(), pn = Object.values(pend).reduce((a, n) => a + n, 0), bc = g.bagCount(), sec = h(`<div class="sec pcb rb"><h4>Einbau <span class="rb-bag">${bc ? `Lager: ${bc} ${bc === 1 ? 'Teil' : 'Teile'}` : 'Lager leer'}${pn ? ` · ${pn} unterwegs` : ''}</span></h4></div>`);
    const rows = [['mobo', 'Mainboard', p.mobo, null], ['psu', np > 1 ? 'Netzteile (2 Stück)' : 'Netzteil', p.psu, null], ['cpu', 'Prozessor', p.cpu, null]];
    for (let i = 0; i < Math.max(cap, p.gpus.length); i++) rows.push(['gpu', p.gpus[i] ? `Grafikkarte ${i + 1}` : 'Grafikkarte', p.gpus[i] || null, i]); // freier Platz: „Platz 2 von 3 frei“ steht darunter
    if (!p.mobo) rows.push(['gpu', 'Grafikkarten', null, -1]);
    const revOf = () => { const sm = g.summary[g.facOf(uid)], a = sm?.per.get(uid); return a ? a.units.reduce((x, u) => x + u.rev, 0) * sm.throttle : 0; };
    const install = (id, idx) => {
      const before = revOf(), why = g.installWhy(o, id, idx); if (why) { this.toast(esc(why), 'bad'); return; }
      const t = PART[id].type; this.rbOpen = null; this.w.ghostPart?.(null);
      if (!g.installPart(uid, id, idx)) return;
      this.inspect(uid); this.w.animateInstall?.(uid, t); this.audio?.install?.();
      const after = revOf(), over = g.rigWatt(o) > (o.parts.psu ? PART[o.parts.psu].cap * np : Infinity);
      this.toast(over ? `${esc(PART[id].name)} eingebaut – <b>Netzteil zu schwach</b>` : `${esc(PART[id].name)} eingebaut${after > before + 0.005 ? ` · ${fmtUSD(before)} → <b>${fmtUSD(after)}</b> pro Tag` : ''}`, over ? 'bad' : 'good', 4000);
    };
    // Neu kaufen und einbauen – reicht das Netzteil nicht, kommt das passende gleich mit (Preis im Knopf)
    const buyIn = (id, idx) => {
      if (g.parcelMode()) { const r = g.orderPlan(uid, id, idx); if (!r) { this.toast(esc(g.buyPlan(o, id, idx)?.why || 'Nicht genug Geld.'), 'bad'); this.inspect(uid); return; } this.rbOpen = null; this.w.ghostPart?.(null); this.ordered(`${PART[id].name}${r.psu ? ` + ${PART[r.psu].name}` : ''}`, ' Paket holen, am PC auspacken, dann hier einbauen.'); this.inspect(uid); return; }
      const before = revOf(), t = PART[id].type, r = g.buyInstall(uid, id, idx);
      if (!r) { this.toast(esc(g.buyPlan(o, id, idx)?.why || 'Nicht genug Geld.'), 'bad'); this.inspect(uid); return; }
      this.rbOpen = null; this.w.ghostPart?.(null); this.inspect(uid); this.w.animateInstall?.(uid, t); this.audio?.install?.();
      const after = revOf();
      this.toast(`${esc(PART[id].name)} eingebaut${r.psu ? ` – mit ${esc(PART[r.psu].name)}, das alte Netzteil liegt im Lager` : ''}${after > before + 0.005 ? ` · ${fmtUSD(before)} → <b>${fmtUSD(after)}</b> pro Tag` : ''}`, 'good', 4500);
    };
    const shopFor = (t) => {
      const el = g.elecPrice(g.facOf(uid)), val = (it) => { const c = g.bestCoin(it.hash, it.vram); return (c ? g.revenueNow(it.hash, c, it.vram) : 0) - (it.watt / 1000) * 24 * el; };
      let l = g.partList(t);
      if (t === 'gpu') l = [...l].sort((a, b) => val(b) / g.itemPrice(b) - val(a) / g.itemPrice(a));
      else if (t === 'psu') { const need = g.rigWatt(o) - (p.psu ? 0 : 0); l = [...l].filter((x) => x.cap * np >= need).sort((a, b) => a.cap - b.cap); }
      else if (t === 'mobo') l = [...l].sort((a, b) => Math.min(b.slots, PLACEABLE[o.type].maxGpu) - Math.min(a.slots, PLACEABLE[o.type].maxGpu) || g.itemPrice(a) - g.itemPrice(b));
      else l = [...l].sort((a, b) => g.itemPrice(a) - g.itemPrice(b));
      return l.slice(0, 3);
    };
    const swapOk = g.has('rigs'); // Mainboard, Prozessor und Netzteil tauschen erst mit „Mehr PCs“ (dann gibt es die Teile auch einzeln)
    for (const [t, lab, id, idx] of rows) {
      const key = `${t}:${idx}`, locked = (t === 'cpu' || t === 'gpu') && !p.mobo, it = id ? PART[id] : null, isOpen = open === key, noSwap = !!it && t !== 'gpu' && !swapOk;
      const bagN = g.bagList(t).filter((b) => b.n >= (t === 'psu' ? np : 1)).length, pendT = Object.entries(pend).filter(([pid]) => PART[pid]?.type === t).reduce((a, [, n]) => a + n, 0);
      const fr = t === 'gpu' && idx >= 0 && !it ? `Steckplatz ${idx + 1} · frei` : 'frei', bagT = g.bagList(t).filter((b2) => b2.n >= (t === 'psu' ? np : 1)).reduce((a, b2) => a + b2.n, 0);
      const one = !it && !locked && !isOpen ? g.bagList(t).filter((b2) => b2.n >= (t === 'psu' ? np : 1) && !g.psuWhy(o, b2.id)) : []; // genau ein passendes Teil im Lager: ein Klick baut es ein
      const row = h(`<div class="pcb-step ${it ? 'done' : locked ? 'locked' : 'free'} ${isOpen ? 'open' : ''}"><span class="ic">${partSvg(t)}${it ? tick() : ''}</span><div class="tx"><b>${lab}</b><span>${it ? esc(it.name) : locked ? 'Erst ein Mainboard einbauen' : bagN && !(t === 'gpu' && idx > p.gpus.length) ? `${fr} · ${bagT} im Lager` : pendT && !(t === 'gpu' && idx > p.gpus.length) ? `${fr} · ${pendT} unterwegs` : fr}</span></div>${locked || noSwap ? '' : `<button class="btn small" ${one.length === 1 ? 'data-insp-next' : ''} ${one.length === 1 ? `title="${esc(one[0].part.name)} aus dem Lager"` : ''}>${isOpen ? 'Zu' : it ? 'Ändern…' : bagN || one.length ? 'Einbauen' : 'Kaufen…'}</button>`}</div>`);
      const b = row.querySelector('button');
      row.dataset.slot = key;
      if (b) b.onclick = () => {
        if (one.length === 1) { install(one[0].id, null); return; }
        this.rbOpen = isOpen ? null : { uid, key };
        this.w.ghostPart?.(null);
        this.inspect(uid, true);
        if (!isOpen) {
          const line = $(`#insp-ctrl [data-slot="${key}"]`);
          const pick = line?.nextElementSibling;
          if (pick?.matches('.rb-pick')) (pick.firstElementChild || pick).scrollIntoView({ block: 'nearest' });
        }
      };
      sec.append(row);
      if (!isOpen) continue;
      const pick = h('<div class="rb-pick"></div>');
      if (it && t === 'gpu' && g.canSellPart?.(o, 'gpu', idx)) { const sb = h(`<button class="btn small rb-out">Verkaufen · +${this.money(g.partResale(id))}</button>`); this.armSell(sb, () => this.sellGpu(o, idx), `${uid}:${idx}`); pick.append(sb); } // Notausgang: Karte direkt verkaufen (Gebrauchtpreis)
      if (it) { const rm = h(`<button class="btn small rb-out">Ausbauen · ins Lager</button>`); rm.onclick = () => { g.removePart(uid, t, idx); this.rbOpen = null; this.audio?.install?.(); this.toast(`${esc(it.name)} liegt im Lager${t === 'mobo' && (p.cpu || p.gpus.length) ? ' (mit CPU und Karten)' : ''}`, 'info', 3000); this.inspect(uid); }; pick.append(rm); }
      const own = g.bagList(t).filter((b2) => b2.n >= (t === 'psu' ? np : 1) && b2.id !== id);
      if (own.length) pick.append(h('<div class="rb-h">Aus dem Lager</div>'));
      for (const b2 of own) {
        const bw = g.psuWhy(o, b2.id, t === 'gpu' && id ? idx : null);
        const c = h(`<div class="rb-opt"><span><b>${esc(b2.part.name)}</b> <em>${b2.n}×${bw ? ' · ' + esc(bw) : ''}</em></span>${bw ? '' : '<button class="btn small" data-insp-next>Einbauen</button>'}</div>`);
        c.onmouseenter = () => this.w.ghostPart?.(uid, t, b2.id); c.onmouseleave = () => this.w.ghostPart?.(null);
        const installButton = c.querySelector('button');
        if (installButton) installButton.onclick = () => install(b2.id, t === 'gpu' && id ? idx : null);
        pick.append(c);
        if (bw && t !== 'psu' && p.psu) { // Netzteil zu schwach: Grund lesbar machen und das kleinste passende gleich anbieten
          const need = g.wattAfter(o, b2.id, t === 'gpu' && id ? idx : null), cap = PART[p.psu].cap * np;
          const fit = g.partList('psu').filter((x) => g.available(x) && x.cap * np >= need).sort((a, b) => a.cap - b.cap || g.itemPrice(a) - g.itemPrice(b))[0];
          const fx = h(`<div class="rb-fix"><span>Braucht ${need} W – dein Netzteil schafft nur ${cap} W.</span>${fit ? `<button class="btn small" data-insp-next>${pm ? 'Netzteil bestellen' : 'Netzteil kaufen'} · ${esc(fit.name)} · ${this.money(g.itemPrice(fit) * np)}</button>` : '<span>Dafür gibt es noch kein passendes Netzteil.</span>'}</div>`);
          if (fit) fx.querySelector('button').onclick = () => buyIn(fit.id, null);
          pick.append(fx);
        }
      }
      const shop = shopFor(t).filter((x) => x.id !== id);
      if (shop.length) pick.append(h(`<div class="rb-h">${pm ? 'Im Shop bestellen · Lieferung morgen' : 'Neu kaufen'}</div>`));
      for (const x of shop) {
        const si = t === 'gpu' && id ? idx : null, pl = g.buyPlan(o, x.id, si) || { why: 'Geht nicht' }, price = pl.total ?? g.itemPrice(x) * (t === 'psu' ? np : 1);
        const tip = pl.why || (pm ? (pl.psu ? `Bestellen – mit ${PART[pl.psu].name} (+${fmtUSD(pl.extra)}), weil das Netzteil sonst nicht reicht. Morgen früh im Paket.` : 'Bestellen – morgen früh im Paket, dann aus dem Lager einbauen') : pl.psu ? `Kaufen und gleich einbauen – mit ${PART[pl.psu].name} (+${fmtUSD(pl.extra)}), weil das Netzteil sonst nicht reicht. Das alte kommt ins Lager.` : 'Kaufen und gleich einbauen');
        const c = h(`<div class="rb-opt"><span><b>${esc(x.name)}</b> <em>${((sp) => (x.name.includes(sp) ? '' : sp))(t === 'psu' ? `${x.cap} W` : t === 'mobo' ? `${x.slots} Plätze` : `${x.watt} W`)}</em></span><button class="btn small" ${pl.why || price > g.s.cash ? 'disabled' : ''} title="${esc(tip)}">${pm ? (pl.psu ? 'Bestellen + Netzteil' : 'Bestellen') : pl.psu ? 'Kaufen + Netzteil' : 'Kaufen'} · ${this.money(price)}</button></div>`);
        c.onmouseenter = () => this.w.ghostPart?.(uid, t, x.id); c.onmouseleave = () => this.w.ghostPart?.(null);
        c.querySelector('button').onclick = () => buyIn(x.id, si);
        pick.append(c);
      }
      const more = h('<button class="btn small rb-more">Alle Teile ansehen …</button>'); more.onclick = () => this.partPicker(o, t, t === 'gpu' ? Math.max(0, idx ?? 0) : 0); if (!locked) pick.append(more);
      sec.append(pick);
    }
    if (p.psu && (swapOk || g.rigWatt(o) >= PART[p.psu].cap * np * 0.7)) { const watt = g.rigWatt(o), capW = PART[p.psu].cap * np; sec.append(h(`<div class="pcb-load"><span>Netzteil-Last</span><div class="bar"><div style="width:${Math.min(100, (watt / capW) * 100)}%;background:${watt > capW ? 'var(--bad-text)' : 'var(--acc)'}"></div></div><span>${watt} / ${capW} W</span></div>`)); }
    // Abkürzungen: Bausatz aus dem Lager komplett einbauen, Basis-Teile kaufen, freie Plätze füllen
    const qr = h('<div class="row rb-quick"></div>'); // Serien-Einbau steht oben (kitSec)
    const gpWait = g.bagList('gpu').length > 0 || Object.keys(pend).some((pid) => PART[pid]?.type === 'gpu'); // Karten im Lager oder unterwegs: kein Vorschlag, der mehr Karten bestellt als Plätze frei sind
    if (pm) { // Paket-Modus: dieselben Abkürzungen als Bestellung (Teile kommen morgen ins Lager)
      if (!p.mobo || !p.cpu || !p.psu) { const pl = g.basePlan(o); if (pl?.items.length) { const b = h(`<button class="btn small" ${pl.total > g.s.cash ? 'disabled' : ''}>Basis-Teile bestellen · ${this.money(pl.total)}</button>`); b.onclick = () => { if (!g.orderBase(uid)) this.toast('Nicht genug Geld.', 'bad'); else this.ordered('Basis-Teile', ' Paket holen, am PC auspacken, dann hier einbauen.'); this.inspect(uid); }; qr.append(b); } }
      else if (p.gpus.length < cap && !gpWait) { const bg = this.bestGpu(), pl = bg && g.fillPlan(o, bg.id); if (pl) { const b = h(`<button class="btn small" title="${pl.k}× ${esc(bg.name)}${pl.psu ? ` + ${esc(PART[pl.psu].name)}` : ''}">${pl.k}× ${esc(bg.name)} bestellen · ${this.money(pl.total)}</button>`); b.onclick = () => { if (!g.orderFill(uid, bg.id)) this.toast('Nicht genug Geld.', 'bad'); else this.ordered(`${pl.k}× ${bg.name}${pl.psu ? ` + ${PART[pl.psu].name}` : ''}`, ' Paket holen, am PC auspacken, dann hier einbauen.'); this.inspect(uid); }; qr.append(b); } }
    }
    else if (!p.mobo || !p.cpu || !p.psu) { const b = h('<button class="btn small">Basis-Teile kaufen & einbauen</button>'); b.onclick = () => { const r = g.quickBase(uid); if (!r) this.toast('Nicht genug Geld.', 'bad'); this.inspect(uid); }; qr.append(b); }
    else if (p.gpus.length < cap && !gpWait) { const bg = this.bestGpu(); if (bg) { const k = cap - p.gpus.length, pr = g.itemPrice(bg) * k; const b = h(`<button class="btn small">${k}× ${esc(bg.name)} kaufen · ${this.money(pr)}</button>`); b.onclick = () => { const n = g.fillGpus(uid, bg.id); if (!n) this.toast('Nicht genug Geld.', 'bad'); else { this.w.animateInstall?.(uid, 'gpu'); this.audio?.install?.(); } this.inspect(uid); }; qr.append(b); } }
    if (qr.childElementCount) sec.append(qr);
    const blk = g.blocker?.(), gi = p.gpus.length - 1; // Rechnung offen, kein Geld, Papa hilft nicht mehr: der Verkauf der Karte steht gleich sichtbar da
    if ((blk?.kind === 'bill' || blk?.kind === 'cut') && gi >= 0 && !g.papaHelpOk?.() && !g.billCoinOk?.() && g.canSellPart?.(o, 'gpu', gi) && this.saleCovers(g.partResale(p.gpus[gi]))) { const sb = h(`<button class="btn small danger rb-sos">Grafikkarte verkaufen · +${this.money(g.partResale(p.gpus[gi]))}</button>`); this.armSell(sb, () => this.sellGpu(o, gi), `${uid}:${gi}`); const sr = h('<div class="row rb-quick"></div>'); sr.append(sb); sec.append(sr); }
    return sec;
  },
  // Zwei Klicks zum Verkaufen: der erste fragt nach („Wirklich?“), nach 3 s ist die Frage wieder weg – übersteht das Neuzeichnen des Inspektors (key)
  armSell(btn, fn, key) {
    const lab = btn.innerHTML, wasDanger = btn.classList.contains('danger');
    const off = () => { if (this.sellArm?.key === key) this.sellArm = null; if (btn.isConnected) { delete btn.dataset.arm; btn.innerHTML = lab; btn.classList.toggle('danger', wasDanger); } };
    const arm = (ms) => { btn.dataset.arm = '1'; btn.classList.add('danger'); btn.innerHTML = T`Wirklich? ${lab}`; clearTimeout(btn._t); btn._t = setTimeout(off, ms); };
    const left = this.sellArm?.key === key ? 3000 - (performance.now() - this.sellArm.t) : 0; if (left > 0) arm(left);
    btn.onclick = (e) => { e.stopPropagation(); if (btn.dataset.arm) { this.sellArm = null; fn(); return; } this.sellArm = { key, t: performance.now() }; arm(3000); };
  },
  sellGpu(o, idx) {
    const g = this.g, id = o.parts?.gpus?.[idx], v = id ? g.sellPartOf?.(o.uid, 'gpu', idx) : 0; this.rbOpen = null; this.w.ghostPart?.(null);
    if (v > 0) { this.audio?.cash?.(); this.flashCash(v); this.toast(`${esc(PART[id].name)} verkauft · +${this.money(v)}`, 'good', 3000); this.w.syncObjects?.(); }
    if (this.inspUid) this.inspect(this.inspUid); this.goals();
  },
};
