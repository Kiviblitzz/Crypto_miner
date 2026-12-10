// Grafik weg: Der WebGL-Kontext ist verloren (Treiber-Reset, Standby, GPU-Prozess abgestürzt). Ohne Handler bliebe das Bild weiß oder schwarz,
// das HUD liefe weiter, und niemand sagt etwas. Darum: sofort sichern, Spielzeit anhalten (main.js: gfx.stop) und eine ruhige Karte zeigen.
// „Grafik neu starten“ lädt die Seite neu, direkt in den eben gesicherten Stand (SavesUI.reloadInto) – es geht genau dort weiter.
// Kommt die Grafik von selbst zurück (webglcontextrestored), passiert dasselbe von allein: three.js baut nach einem Verlust nicht alles wieder auf
// (Umgebungslicht aus dem PMREM-Generator, Render-Ziele), ein frischer Start schon.
// Die Karte ist eine eigene Ebene über allem (auch über Pause, Titelbild und Fehlerfenster). Esc und alle anderen Tasten gehen nicht ins Spiel; nur der Knopf schließt sie.
import './gfxlost.css';
import { platform } from '../platform.js';

const RESTORE_MS = 700; // Grafik von selbst zurück: kurz zeigen, was passiert, dann neu starten
const ICON = '<svg viewBox="0 0 48 48" width="46" height="46" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="9" width="36" height="24" rx="3"/><path d="M18 40h12M24 33v7"/><path d="M26 14l-5 7h6l-5 7"/></svg>';

export class GfxLost {
  // opt: inGame() → bool, save() → bool (Stand sichern), onShow() (Maus frei, Ton aus), freeMouse(), restart() (neu laden in den Stand)
  constructor(canvas, opt = {}) { this.canvas = canvas; this.opt = opt; this.open = false; this.saved = false; this.inGame = false; this.going = false; this.el = null; }
  get stop() { return this.open; } // Hauptschleife: keine Simulation, kein Bild
  install() {
    const c = this.canvas; if (!c) return;
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost(); }); // preventDefault: sonst darf der Browser den Kontext nie wiederherstellen
    c.addEventListener('webglcontextrestored', () => this.restored());
    // Karte offen: keine Taste geht ins Spiel (vor Pause, Spielstand-Liste und Welt registriert); Enter/Leertaste lösen weiter den Knopf aus
    window.addEventListener('keydown', (e) => {
      if (!this.open) return;
      e.stopImmediatePropagation();
      if (e.key === 'Escape') e.preventDefault();
    }, true);
    document.addEventListener('pointerlockchange', () => { if (this.open && document.pointerLockElement) this.call('freeMouse'); }); // Maus bleibt frei für den Knopf
  }
  call(k) { try { return this.opt[k]?.(); } catch (e) { return undefined; } }
  lost() {
    if (this.open) return;
    this.open = true; this.going = false;
    this.inGame = !!this.call('inGame');
    this.saved = this.inGame && !!this.call('save');
    try { platform.log(`Grafik weg (WebGL-Kontext verloren)${this.inGame ? ` – Stand ${this.saved ? 'gesichert' : 'nicht gesichert'}` : ''}`); } catch (e) { /* egal */ }
    this.call('onShow');
    this.show();
  }
  show() {
    let el = this.el;
    if (!el || !el.isConnected) {
      el = document.createElement('div'); el.id = 'gfxlost'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'gl-h');
      el.innerHTML = `<div class="gl-card"><div class="gl-ic">${ICON}</div><h3 id="gl-h">Die Grafik ist kurz weg.</h3><p class="gl-sub"></p><button type="button" class="btn big primary gl-go">Grafik neu starten</button></div>`;
      el.querySelector('.gl-go').onclick = () => this.restart();
      document.body.append(el); this.el = el;
    }
    const sub = !this.inGame ? 'Die Grafikkarte wurde zurückgesetzt.'
      : this.saved ? 'Die Grafikkarte wurde zurückgesetzt. Dein Stand ist gespeichert.'
      : 'Die Grafikkarte wurde zurückgesetzt. Sichern ging gerade nicht – es geht beim letzten Stand weiter.';
    el.querySelector('.gl-sub').textContent = sub;
    const b = el.querySelector('.gl-go'); b.disabled = false;
    el.classList.remove('hidden');
    try { b.focus({ preventScroll: true }); } catch (e) { /* egal */ }
  }
  // Der Browser hat den Kontext wiederhergestellt: frisch starten (dasselbe wie der Knopf)
  restored() {
    if (!this.open || this.going) return;
    const sub = this.el?.querySelector('.gl-sub'); if (sub) sub.textContent = 'Grafik ist wieder da – startet neu …';
    setTimeout(() => this.restart(), RESTORE_MS);
  }
  restart() {
    if (this.going) return; this.going = true;
    const b = this.el?.querySelector('.gl-go'); if (b) b.disabled = true;
    try { if (this.opt.restart) this.opt.restart(); else location.reload(); } catch (e) { try { location.reload(); } catch (e2) { /* nichts mehr zu tun */ } }
  }
}
