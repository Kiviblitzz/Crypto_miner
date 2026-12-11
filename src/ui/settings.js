// Einstellungsmenü: Grafik · Ton · Steuerung · Tasten · Spiel · Sprache. Alles wirkt sofort und wird gespeichert (prefs.js, Plattform-Datei „settings“).
// Nur, was es gibt: „Sprache“ erst ab der zweiten fertigen Sprache (prefs.LANGS), in der Tastenliste (aus der Pause) nur Freigeschaltetes (ui.keyOk).
// Hinweise beim Tastenbelegen stehen in der Fußzeile (fest reserviert) – die Liste springt nicht unter der Maus weg.
// Erreichbar über „Einstellungen“ im Titelbild und in der Pause. Esc schließt das Menü (zurück zur Pause bzw. zum Titelbild);
// beim Tastenbelegen bricht Esc nur das Belegen ab. Solange das Menü offen ist, lösen Tasten nichts im Spiel aus.
import { platform } from '../platform.js';
import * as P from '../prefs.js';
import * as KEYS from '../keys.js';
import { T } from '../i18n/index.js';
import { icon } from './icons.js';
import { eingestellteSkala, setzeSkala, skalaStufen } from './skala.js';
import './settings.css';

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pct = (v) => `${Math.round(v * 100)} %`;
const de1 = (v) => v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const TABS = [['gfx', T`Grafik`, 'grafik'], ['snd', T`Ton`, 'ton'], ['ctl', T`Steuerung`, 'maus'], ['keys', T`Tasten`, 'tasten'], ['game', T`Spiel`, 'spiel'], ['lang', T`Sprache`, 'sprache']];
const tabs = () => TABS.filter(([id]) => id !== 'lang' || P.LANGS.filter((x) => x[2]).length > 1); // eine Sprache: nichts zu wählen, Reiter weg
const FOOT = '<span>Änderungen gelten sofort und werden gespeichert. <kbd>Esc</kbd> zurück</span>';
const QNAME = { auto: 'Auto', low: 'Niedrig', medium: 'Mittel', high: 'Hoch', ultra: 'Ultra' };
const SENS_BASE = 0.0022;
const bedienbar = 'button, a[href], input, summary, [tabindex]';
const sichtbar = (el) => el?.isConnected && el.checkVisibility({ visibilityProperty: true });

export function auswahlHoehe(knopf, oben, unten, abstand, zeilenhoehe, anzahl) {
  const bedarf = Math.min(6, anzahl) * zeilenhoehe;
  const davor = knopf.top - oben - abstand, danach = unten - knopf.bottom - abstand;
  const nachOben = danach < bedarf && davor > danach;
  return { oben: nachOben, hoehe: Math.max(0, Math.min(bedarf, nachOben ? davor : danach)) };
}

function auswahlPlatzieren(details) {
  const pane = details.closest('.set-body');
  const summary = details.querySelector('summary'), list = details.querySelector('.set-options');
  const knopf = summary.getBoundingClientRect(), inhalt = pane.getBoundingClientRect();
  const stil = getComputedStyle(pane);
  const zoom = Number(stil.getPropertyValue('--ui-skala')) || 1;
  const abstand = parseFloat(stil.getPropertyValue('--sp-2')) * zoom;
  const { oben, hoehe } = auswahlHoehe(knopf, inhalt.top, inhalt.bottom, abstand, knopf.height, list.childElementCount);
  if (!hoehe || knopf.top < inhalt.top - 1 || knopf.bottom > inhalt.bottom + 1) {
    if (list.contains(document.activeElement)) summary.focus({ preventScroll: true });
    details.open = false;
    return false;
  }
  const y = oben ? knopf.top - abstand - hoehe : knopf.bottom + abstand;
  list.style.width = `${knopf.width / zoom}px`;
  list.style.height = `${hoehe / zoom}px`;
  list.style.left = `${(knopf.left - inhalt.left) / zoom + pane.scrollLeft}px`;
  list.style.top = `${(y - inhalt.top) / zoom + pane.scrollTop}px`;
  return true;
}

function auswahlOeffnen(details) {
  details.querySelector('summary').scrollIntoView({ block: 'nearest' });
  details.open = true;
  if (!auswahlPlatzieren(details)) return false;
  const list = details.querySelector('.set-options');
  list.scrollTop = 0;
  const wahl = list.querySelector('[aria-pressed="true"]')?.getBoundingClientRect();
  const fenster = list.getBoundingClientRect();
  if (wahl && wahl.bottom > fenster.bottom) {
    const zoom = Number(getComputedStyle(list).getPropertyValue('--ui-skala')) || 1;
    list.scrollTop = (wahl.top - fenster.top) / zoom;
  }
  return true;
}

export function menueFokus(el) {
  if (!sichtbar(el) || el === document.body || el.matches(':disabled') || el.closest('[inert]')) return;
  el.focus({ focusVisible: true });
  if (document.activeElement !== el || el.classList.contains('menue-fokus')) return;
  el.classList.add('menue-fokus');
  el.addEventListener('blur', () => el.classList.remove('menue-fokus'), { once: true });
}

export function menueTasten(e, root, allePfeile = false) {
  if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return false;
  const aktiv = document.activeElement;
  const knoepfe = (box) => [...box.querySelectorAll(bedienbar)].filter((el) => {
    const geschlossen = el.closest('details:not([open])');
    return !el.matches(':disabled') && !el.closest('[inert]') && sichtbar(el)
      && (!geschlossen || el === geschlossen.querySelector('summary'));
  });
  if (e.key === 'Tab') {
    const liste = knoepfe(root).filter((el) => el.tabIndex >= 0);
    const rand = e.shiftKey ? liste[0] : liste.at(-1);
    if (aktiv !== rand && liste.includes(aktiv)) return false;
    e.preventDefault();
    (e.shiftKey ? liste.at(-1) : liste[0])?.focus();
    return true;
  }
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return false;
  const gruppe = allePfeile ? root : aktiv?.closest('[role="tablist"], [role="radiogroup"], .set-select, .set-key, .set-body');
  if (!gruppe || !root.contains(gruppe) || aktiv?.matches('input, [tabindex="0"]:not(button, summary)')) return false;
  const richtung = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 1;
  if (aktiv?.matches('.set-sel')) {
    if (auswahlOeffnen(gruppe)) gruppe.querySelector('[aria-pressed="true"]')?.focus();
    e.preventDefault();
    return true;
  }
  const liste = knoepfe(gruppe);
  if (!liste.length) return false;
  const i = liste.indexOf(aktiv), ziel = liste[(Math.max(i, richtung < 0 ? 0 : -1) + richtung + liste.length) % liste.length];
  e.preventDefault();
  ziel.focus();
  if (gruppe.matches('[role="tablist"], [role="radiogroup"]')) ziel.click();
  return true;
}

// Titel und Pause behalten ihr Markup. Der Fokus folgt dem sichtbaren Menü.
function titelUndPause() {
  const titel = document.getElementById('splash'), pause = document.getElementById('pause');
  if (!titel || !pause) return;
  const aktiv = () => {
    if (document.querySelector('#laden:not([inert]), #settings:not(.hidden), #hilfe, .sv-back, #crash:not(.hidden), #gfxlost:not(.hidden)')) return null;
    return [titel, pause].find((el) => !el.classList.contains('hidden'));
  };
  const fokus = (changes = []) => {
    const menue = aktiv();
    if (!menue || (menue.contains(document.activeElement) && sichtbar(document.activeElement))) return;
    const zurueck = menue === titel && changes.some((change) => [...change.removedNodes].some((el) => el.matches?.('.diff-pick')));
    const knopf = zurueck ? titel.querySelector('#btn-new') : [...menue.querySelectorAll('.btn.primary')].find(sichtbar);
    menueFokus(knopf);
  };
  const observer = new MutationObserver(fokus);
  observer.observe(titel, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
  observer.observe(pause, { attributes: true, attributeFilter: ['class'] });
  const laden = document.getElementById('laden');
  if (laden) observer.observe(laden, { attributes: true, attributeFilter: ['inert'] });
  queueMicrotask(() => fokus());
  window.addEventListener('keydown', (e) => {
    const menue = aktiv();
    if (!menue) return;
    if (e.key === 'Escape') {
      if (menue === titel && (e.repeat || !titel.querySelector('.diff-pick'))) { e.preventDefault(); e.stopImmediatePropagation(); }
      return;
    }
    if (menueTasten(e, menue, true)) e.stopImmediatePropagation();
  }, true);
}

export function initSettings({ world, ui, audio }) {
  const S = { open: false, from: null, tab: 'gfx', cap: null, note: '' };
  let root = null, back = null, umschalt = null;

  // ---------- Anwenden (Start und nach jeder Änderung) ----------
  function applyAll() {
    const s = P.get();
    world.setFpsLimit?.(s.fps);
    if (s.scale !== 1 || world.rscale) world.setRenderScale?.(s.scale);
    world.setFov?.(s.fov);
    world.player.sens = SENS_BASE * s.sens; world.player.invertY = s.invertY;
    audio.setVolumes?.(s.vol); audio.setMuted?.(s.mute);
    ui.refreshKeys?.();
  }
  // Vollbild und Fenstergröße merkt sich die Desktop-Hülle selbst (electron/main.cjs, auch F11): hier nur anzeigen und weiterreichen
  applyAll();
  // Beschriftungen nach dem echten Tastatur-Layout (Chrome/Edge/Desktop)
  try { navigator.keyboard?.getLayoutMap?.().then((m) => { if (KEYS.setLayout([...m.entries()])) { ui.refreshKeys?.(); if (S.open) render(); } }).catch(() => {}); } catch (e) { /* ohne Layout: Standard-Beschriftungen */ }

  // ---------- Knöpfe in Titelbild und Pause ----------
  const btnHtml = (id) => `<button id="${id}" class="btn big"><span class="bi">${icon('einstellungen')}</span><span class="bt">${T`Einstellungen`}</span></button>`;
  const tb = document.getElementById('btn-settings') || (() => { const box = document.querySelector('#splash .splash-btns'); if (!box) return null; const b = h(btnHtml('btn-settings')); box.append(b); return b; })();
  if (tb) tb.onclick = () => open('title');
  const pb = document.getElementById('pause-settings') || (() => { const r = document.getElementById('pause-resume'); if (!r) return null; const b = h(btnHtml('pause-settings')); r.after(b); return b; })();
  if (pb) pb.onclick = () => open('pause');
  titelUndPause();

  // ---------- Öffnen / Schließen ----------
  function build() {
    // feste Kartenhöhe: die Karte springt beim Reiterwechsel nicht, der Inhalt scrollt (.set-body)
    root = h(`<div id="settings" class="hidden" role="dialog" aria-modal="true" aria-labelledby="set-title"><div class="set-card w-l">
      <div class="set-head"><h2 id="set-title">${icon('einstellungen')}${T`Einstellungen`}</h2><button class="btn ghost set-x modal-x" title="${T`Schließen (Esc)`}" aria-label="${T`Zurück`}">${icon('x', 18)}<kbd>Esc</kbd></button></div>
      <div class="set-tabs tabs" role="tablist" aria-orientation="vertical">${tabs().map(([id, l, symbol]) => `<button id="set-tab-${id}" class="set-tab tab" role="tab" data-t="${id}" aria-controls="set-pane">${icon(symbol, 18)}${l}<i class="tab-line"></i></button>`).join('')}</div>
      <div id="set-pane" class="set-body" role="tabpanel"></div>
      <div class="set-foot" aria-live="polite">${FOOT}</div>
    </div></div>`);
    root.querySelector('.set-x').onclick = () => close();
    root.querySelectorAll('.set-tab').forEach((b) => { b.onclick = () => { S.tab = b.dataset.t; S.cap = null; S.note = ''; render(); }; });
    root.addEventListener('pointerdown', (e) => {
      if (S.cap && !e.target.closest('.kb, .set-foot')) { S.cap = null; render(); }
      for (const list of root.querySelectorAll('.set-select[open]')) if (!list.contains(e.target)) list.open = false;
    });
    root.querySelector('.set-body').addEventListener('scroll', offeneAuswahlPlatzieren);
    document.body.append(root);
  }
  function offeneAuswahlPlatzieren() {
    const auswahl = root.querySelector('.set-select[open]');
    if (auswahl) auswahlPlatzieren(auswahl);
  }
  function open(from) {
    if (!root) build();
    S.open = true; S.from = from; S.cap = null; S.note = ''; back = document.activeElement;
    if (!tabs().some(([id]) => id === S.tab)) S.tab = 'gfx';
    root.classList.remove('hidden'); document.body.classList.add('settings-open'); document.body.dataset.settings = from;
    render(); menueFokus(root.querySelector(`.set-tab[data-t="${S.tab}"]`));
  }
  function close() {
    if (!S.open) return;
    S.open = false; S.cap = null; umschalt = null; root?.classList.add('hidden'); document.body.classList.remove('settings-open'); delete document.body.dataset.settings;
    menueFokus(back);
    back = null;
  }

  // ---------- Bausteine ----------
  const row = (label, sub, ctl, cls = '') => {
    const r = h(`<div class="set-row ${cls}"><div class="set-l"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</div><div class="set-c"></div></div>`);
    if (ctl.matches('[role="switch"]') && !ctl.hasAttribute('aria-label')) ctl.setAttribute('aria-label', r.querySelector('b').textContent);
    r.lastElementChild.append(ctl);
    return r;
  };
  function seg(opts, cur, pick, label) {
    const el = h(`<div class="seg set-seg" role="radiogroup" aria-label="${esc(label)}"></div>`);
    for (const [v, l] of opts) { const b = h(`<button class="btn ${v === cur ? 'on' : ''}" role="radio" aria-checked="${v === cur}">${l}</button>`); b.onclick = () => pick(v); el.append(b); }
    return el;
  }
  function toggle(on, change, labels = ['An', 'Aus']) {
    const b = h(`<button class="set-tg ${on ? 'on' : ''}" role="switch" aria-checked="${on}"><i aria-hidden="true"><i></i></i><span>${on ? labels[0] : labels[1]}</span></button>`);
    b.onclick = () => change(!on); return b;
  }
  function slider(min, max, step, val, fmt, input, done, label) {
    const el = h(`<label class="set-sl"><input type="range" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${esc(label)}"/><b>${fmt(val)}</b></label>`);
    const inp = el.querySelector('input'), out = el.querySelector('b');
    const fill = () => inp.style.setProperty('--p', `${((+inp.value - min) / (max - min)) * 100}%`); fill(); // gefüllter Teil der Leiste
    inp.oninput = () => { out.textContent = fmt(+inp.value); fill(); input(+inp.value); };
    inp.onchange = () => done?.(+inp.value);
    return el;
  }
  const note = (html, cls = '') => h(`<div class="set-note ${cls}">${html}</div>`);
  function auswahl(opts, cur, pick, label, cls = '') {
    const el = h(`<details class="set-select" name="set-auswahl"><summary class="btn set-sel ${cls}" tabindex="0" aria-label="${esc(label)}"><span></span>${icon('weiter', 16)}</summary><div class="set-options" role="group" aria-label="${esc(label)}"></div></details>`);
    const summary = el.querySelector('summary'), text = summary.querySelector('span'), list = el.querySelector('.set-options');
    summary.onclick = (e) => {
      e.preventDefault();
      if (el.open) el.open = false;
      else auswahlOeffnen(el);
    };
    const choose = (value) => {
      text.textContent = opts.find(([v]) => v === value)?.[1] ?? '';
      summary.setAttribute('aria-label', T`${label} · ${text.textContent}`);
      for (const b of list.children) b.setAttribute('aria-pressed', b.dataset.value === String(value ?? ''));
    };
    for (const [value, name] of opts) {
      const b = h(`<button class="list-row set-option" data-value="${esc(value ?? '')}"><i class="row-line"></i><span>${esc(name)}</span>${icon('ok', 16)}</button>`);
      b.onclick = () => { choose(value); el.open = false; summary.focus(); pick(value); };
      list.append(b);
    }
    choose(cur);
    return el;
  }

  // ---------- Reiter ----------
  function paneGfx(body) {
    const s = P.get(), mode = world.gfx?.mode || s.gfx.mode || 'auto';
    body.append(row('Qualität', 'Ultra bringt weiche Schatten und Bodenspiegelungen für starke Grafikkarten.', seg(Object.entries(QNAME), mode, (k) => { if (world.setGfxMode) world.setGfxMode(k); else world.setQuality?.(k === 'auto' ? 'high' : k); render(); }, 'Qualität')));
    const cur = QNAME[world.quality] || 'Hoch';
    body.append(note(mode === 'auto' ? `Gerade: ${cur}. Ruckelt es, stellt das Spiel selbst runter.` : 'Ruckelt es? Stell auf „Niedrig“ oder auf „Auto“.'));
    if (world.glInfo) body.append(note(world.glSoft ? (platform.desktop ? 'Die Grafikkarte wird nicht genutzt – die 3D-Grafik läuft auf dem Prozessor. Abhilfe: Grafiktreiber aktualisieren.' : 'Die Grafikkarte wird nicht genutzt – der Browser rechnet die 3D-Grafik auf dem Prozessor. Abhilfe: im Browser „Hardwarebeschleunigung verwenden“ einschalten.') : `Grafikkarte: ${esc(world.glInfo)}`, world.glSoft ? 'warn' : 'dim'));
    body.append(row('Bildrate begrenzen', 'Höchstens so viele Bilder pro Sekunde', seg(P.FPS_STEPS.map((n) => [n, n ? String(n) : 'Aus']), s.fps, (n) => { P.set({ fps: n }); world.setFpsLimit?.(n); render(); }, 'Bildrate')));
    const fs = platform.isFullscreen();
    body.append(row('Vollbild', '', toggle(fs, (on) => { platform.setFullscreen(on); P.set({ fullscreen: on }); setTimeout(render, 250); })));
    const groesse = T`Größe der Anzeige`;
    const skala = auswahl([[null, T`Automatisch`], ...skalaStufen.map((v) => [v, `${v} %`])], eingestellteSkala(), setzeSkala, groesse, 'set-skala');
    body.append(row(groesse, 'Automatisch passt die Anzeige an die Fensterhöhe an.', skala));
    body.append(row('Bildschärfe', 'Weniger = flüssiger', seg(P.SCALE_STEPS.map((v) => [v, pct(v)]), s.scale, (v) => { P.set({ scale: v }); world.setRenderScale?.(v); render(); }, 'Bildschärfe')));
    if (platform.canResize()) {
      const sizes = (platform.displaySizes() || []).filter((x) => Array.isArray(x) && x.length === 2), cur = fs && s.win ? s.win : [window.innerWidth, window.innerHeight];
      if (sizes.length) {
        if (!sizes.some(([w, hh]) => w === cur[0] && hh === cur[1])) sizes.unshift(cur); // jetzige Größe auch dann zeigen, wenn sie nicht in der Liste steht
        const label = T`Fenstergröße`;
        const sel = auswahl(sizes.map(([w, hh]) => [`${w}x${hh}`, `${w} × ${hh}`]), cur.join('x'), (value) => {
          const [w, hh] = value.split('x').map(Number);
          platform.setWindowSize(w, hh); P.set({ win: [w, hh] });
        }, label);
        body.append(row('Fenstergröße', fs ? 'Gilt, sobald das Spiel im Fenster läuft' : '', sel));
      }
    }
  }
  function paneSnd(body) {
    const s = P.get();
    body.append(row('Ton', '', toggle(!s.mute, (on) => { P.set({ mute: !on }); audio.setMuted?.(!on); render(); })));
    const vol = (k, label, sub) => body.append(row(label, sub, slider(0, 100, 1, Math.round(s.vol[k] * 100), (v) => `${v} %`, (v) => audio.setVolume?.(k, v / 100), (v) => { P.set({ vol: { [k]: v / 100 } }); if (k === 'sfx' || k === 'master') audio.click?.(); }, label)));
    vol('master', 'Gesamt', '');
    vol('music', 'Musik', 'Ruhige Klänge, im Spiel erzeugt · 0 % = aus');
    vol('sfx', 'Effekte', 'Klicks, Kasse, Nachrichten, Schritte');
    vol('amb', 'Umgebung', 'Rauschen und Brummen der Geräte');
    if (s.mute) body.append(note('Der Ton ist aus – die Regler gelten, sobald er wieder an ist.', 'dim'));
  }
  function paneCtl(body) {
    const s = P.get();
    body.append(row('Mausempfindlichkeit', '', slider(P.SENS.min, P.SENS.max, 0.1, s.sens, (v) => `${de1(v)}×`, (v) => { world.player.sens = SENS_BASE * v; }, (v) => P.set({ sens: v }), 'Mausempfindlichkeit')));
    body.append(row('Maus umkehren', 'Oben und unten tauschen', toggle(s.invertY, (on) => { P.set({ invertY: on }); world.player.invertY = on; render(); })));
    body.append(row('Sichtfeld', 'Wie viel du auf einmal siehst', slider(P.FOV.min, P.FOV.max, 1, s.fov, (v) => `${v}°`, (v) => world.setFov?.(v), (v) => P.set({ fov: v }), 'Sichtfeld')));
    body.append(note(`Tasten belegst du im Reiter „Tasten“.`, 'dim'));
  }
  // Aus der Pause nur, was der Spieler schon hat (wie Dock und Tastenleiste); im Titelbild alles (noch kein Spiel)
  const keyShown = (id) => S.from !== 'pause' || !ui.keyOk || ui.keyOk(id);
  function paneKeys(body) {
    const un = new Set(KEYS.unbound());
    const map = KEYS.bindings();
    for (const [gid, gname] of KEYS.GROUPS) {
      const acts = KEYS.ACTIONS.filter((x) => x.group === gid && keyShown(x.id)); if (!acts.length) continue;
      const grp = h(`<div class="set-grp"><h4 class="eyebrow">${gname}</h4></div>`);
      for (const a of acts) {
        const r = h(`<div class="set-key list-row ${un.has(a.id) ? 'bad' : ''}" data-a="${a.id}"><span class="n">${esc(a.name)}${un.has(a.id) ? '<em>nicht belegt</em>' : ''}</span></div>`);
        for (const slot of [0, 1]) {
          const code = map[a.id][slot], on = S.cap && S.cap.act === a.id && S.cap.slot === slot, lab = code ? KEYS.codeLabel(code) : '–';
          const b = h(`<button class="kb ${slot ? 'alt' : ''} ${on ? 'cap' : ''} ${code ? '' : 'empty'} ${lab.length > 9 ? 'long' : ''}" data-s="${slot}" title="${slot ? 'Zweite Taste' : 'Taste'} für „${esc(a.name)}“ – klicken und neue Taste drücken"><kbd>${on ? '…' : esc(lab)}</kbd></button>`);
          b.onclick = (e) => { e.stopPropagation(); S.cap = { act: a.id, slot }; S.note = ''; render(); };
          r.append(b);
        }
        grp.append(r);
      }
      body.append(grp);
    }
    body.append(h('<div class="set-grp"><div class="set-key list-row fixed"><span class="n">Menü und Pause</span><kbd>Esc</kbd><span class="fx">fest</span></div></div>'));
    if (KEYS.isDefault()) return; // alles wie am Anfang: nichts wiederherzustellen, Knopf weg
    const rs = h('<div class="set-act"><button class="btn">Standard wiederherstellen</button></div>');
    rs.querySelector('button').onclick = () => { KEYS.reset(); S.cap = null; S.note = 'Alle Tasten wie am Anfang.'; P.save(); ui.refreshKeys?.(); render(); };
    body.append(rs);
  }
  // Fußzeile: beim Belegen „Taste für … drücken“, danach der Hinweis (Tausch, keine Taste), sonst der feste Satz. Feste Mindesthöhe (settings.css)
  function foot() {
    const f = root.querySelector('.set-foot'); f.className = 'set-foot';
    if (S.tab === 'keys' && S.cap) {
      const a = KEYS.ACTION[S.cap.act]; f.classList.add('cap');
      f.innerHTML = `<span class="sf-t">Taste für „${esc(a.name)}“ drücken …</span><small><kbd>Esc</kbd> bricht ab</small><button class="btn small" aria-keyshortcuts="Shift+Tab">Taste entfernen</button>`;
      f.querySelector('button').onclick = () => {
        const { act, slot } = S.cap;
        KEYS.clear(act, slot); S.cap = null;
        S.note = KEYS.unbound().includes(act) ? `„${esc(a.name)}“ hat jetzt keine Taste.` : '';
        P.save(); ui.refreshKeys?.(); render();
        menueFokus(root.querySelector(`.set-key[data-a="${act}"] .kb[data-s="${slot}"]`));
      };
      return;
    }
    if (S.tab === 'keys' && S.note) { f.classList.add('note'); if (KEYS.unbound().length) f.classList.add('warn'); f.innerHTML = `<span>${S.note}</span><small><kbd>Esc</kbd> ${T`zurück`}</small>`; return; }
    f.innerHTML = FOOT;
  }
  // Spielablauf: Karten, die von selbst kommen (in der Pause stehen dieselben Schalter als Kurzschalter – ui.psSync zieht sie nach)
  function paneGame(body) {
    const s = P.get();
    body.append(row('Tagesbilanz nach dem Schlafen', 'Am Morgen eine kleine Karte: nachts geschürft, Kurs, Pakete, Rechnung', toggle(s.morning !== false, (on) => { P.set({ morning: on }); ui.psSync?.(); render(); })));
    body.append(row('Jahresrückblick', 'Am 1. Januar ein Blick aufs alte Jahr', toggle(s.year !== false, (on) => { P.set({ year: on }); ui.psSync?.(); render(); })));
    if (ui.tipps) body.append(row('Tipps', 'Kleine Karte unten links, wenn etwas zum ersten Mal passiert. Nachlesen: Pause → Hilfe', toggle(ui.tipps.on(), (on) => { ui.tipps.setOn(on); render(); })));
    if (S.from === 'pause') {
      const flags = ui.g.s.flags, label = T`Zeitraffer bei Alarm bremsen`;
      const ctl = toggle(!flags.noBrake, (on) => { flags.noBrake = !on; render(); }, [T`An`, T`Aus`]);
      ctl.setAttribute('aria-label', label);
      body.append(row(esc(label), esc(T`Wenn du vor Ort eingreifen musst, sinkt das Tempo auf eine Spielstunde pro Sekunde.`), ctl));
    }
  }
  function paneLang(body) {
    const s = P.get(), list = h('<div class="set-langs" role="radiogroup" aria-label="Sprache"></div>');
    for (const [id, l, ok] of P.LANGS) {
      if (!ok) continue;
      const b = h(`<button class="set-lang list-row ${s.lang === id ? 'on' : ''}" role="radio" aria-checked="${s.lang === id}"><i></i>${esc(l)}</button>`);
      b.onclick = () => { P.set({ lang: id }); render(); };
      list.append(b);
    }
    body.append(row('Sprache', '', list)); // Noch nicht Verfügbares ausgeblendet statt ausgegraut (Wunschprofil „Menüs zu voll“); der Reiter kommt erst mit der zweiten Sprache
  }
  function render() {
    if (!root || !S.open) return;
    const tab = root.querySelector(`.set-tab[data-t="${S.tab}"]`);
    root.querySelectorAll('.set-tab').forEach((b) => { const on = b === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    const body = root.querySelector('.set-body'), keep = body.dataset.t === S.tab ? body.scrollTop : 0;
    const active = document.activeElement, index = [...body.querySelectorAll(bedienbar)].indexOf(active);
    const inFoot = root.querySelector('.set-foot').contains(active);
    body.innerHTML = ''; body.dataset.t = S.tab; body.setAttribute('aria-labelledby', tab.id);
    ({ gfx: paneGfx, snd: paneSnd, ctl: paneCtl, keys: paneKeys, game: paneGame, lang: paneLang })[S.tab](body);
    body.scrollTop = keep; foot();
    if (index >= 0) {
      const next = body.querySelectorAll(bedienbar)[index];
      menueFokus(sichtbar(next) ? next : next?.closest('.set-select')?.querySelector('summary') || tab);
    }
    else if (inFoot) menueFokus(root.querySelector('.set-foot button') || tab);
  }

  // ---------- Tastenbelegen ----------
  function commit(code, key) {
    const { act, slot } = S.cap, a = KEYS.ACTION[act]; S.cap = null;
    if (KEYS.FIXED.includes(code)) { S.note = 'Esc bleibt fürs Menü.'; render(); return; }
    KEYS.learn(code, key);
    const r = KEYS.assign(act, slot, code);
    S.note = r.moved.map((m) => `„${esc(KEYS.ACTION[m.act].name)}“ hat jetzt ${m.code ? `<kbd>${esc(KEYS.codeLabel(m.code))}</kbd>` : 'keine Taste'}.`).join(' ');
    if (r.moved.length) S.note = `<kbd>${esc(KEYS.codeLabel(code))}</kbd> ist jetzt „${esc(a.name)}“. ` + S.note;
    P.save(); ui.refreshKeys?.(); render();
  }
  window.addEventListener('keydown', (e) => {
    if (!S.open) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      if (e.repeat) return;
      const list = root.querySelector('.set-select[open]');
      if (list) { list.open = false; menueFokus(list.querySelector('summary')); return; }
      if (S.cap) { S.cap = null; render(); return; }
      close();
      return;
    }
    if (S.cap && !e.target.closest?.('.set-foot button')) {
      e.preventDefault();
      if (e.repeat) return;
      const code = KEYS.codeOf(e);
      // Umschalt allein bleibt belegbar. Umschalt+Tab führt zur Aktion im Fuß.
      if (e.key === 'Shift') { umschalt = { code, cap: S.cap }; return; }
      umschalt = null;
      if (e.key === 'Tab' && e.shiftKey) menueFokus(root.querySelector('.set-foot button'));
      else if (code) commit(code, e.key);
      return;
    }
    menueTasten(e, root);
  }, true);
  window.addEventListener('keyup', (e) => {
    if (e.key !== 'Shift' || !umschalt) return;
    const { code, cap } = umschalt;
    umschalt = null;
    if (S.open && S.cap === cap) commit(code, e.key);
  }, true);
  document.addEventListener('fullscreenchange', () => { if (S.open && S.tab === 'gfx') render(); });
  window.addEventListener('resize', () => {
    if (!S.open || S.tab !== 'gfx') return;
    if (platform.desktop) render();
    else offeneAuswahlPlatzieren();
  });

  const api = { open, close, render, apply: applyAll, isOpen: () => S.open, state: S, get from() { return S.from; }, pauseOff() { if (S.open && S.from === 'pause') close(); } };
  ui.settings = api;
  return api;
}
