import { ALGO_LABEL } from '../data/coins.js';
import { PLACEABLE, PART } from '../data/hardware.js';
import { FACILITIES, FACILITY, CHAPTERS, FEATURES } from '../data/world.js';
import { fmtUSD, fmtNum, fmtCoin, fmtHash, fmtDate, fmtWatt } from '../sim/game.js';
import { skillCard, pointCard, POT_SVG } from './skills.js';
import { POTS } from '../data/skills.js';
import { toDay, inHeatwave } from '../data/history.js';
import { PEOPLE, talkWho, KEEPSAKE } from '../data/story.js';
import { endlessGoals } from './finale.js';
import { unreadChats } from './chat.js';
import { icon } from './icons.js';
import { papaPrompt } from './papa.js';
import { keyLabel as K, keyHtml as KH, kbd, keyFor, is as keyIs } from '../keys.js';
import { jobRows } from './jobs.js';
import { stromBadge } from './strom.js';
import { updateBetriebHUD, circuitLoad, powerOutText, siteTemperatureText } from './betrieb.js';
import { T } from '../i18n/index.js';
import { uiSkala } from './skala.js';
import { PNAME, partSvg } from './inspektor.js';
import { Vector3 } from 'three';
import { pcScreen } from '../world/monitor.js';

const $ = (s) => document.querySelector(s);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const featureIcons = { build: 'shop', market: 'boerse', phone: 'handy', bills: 'konto', company: 'bude', skills: 'baum', ranking: 'logbuch', map: 'karte', heat: 'waermebild', speed2: 'schnell', speed3: 'schnell', rigs: 'rigs', autosell: 'verkauf', coins: 'btc', cold: 'schloss', loan: 'bank', buycoins: 'kauf' };
export const SPEEDS = [{ l: 'II', v: 0, t: 'Pause' }, { l: '1×', v: 1, t: 'Echtzeit – eine Sekunde ist eine Sekunde' }, { l: '60×', v: 2, t: '1 Minute pro Sekunde' }, { l: '1 h/s', v: 3, t: '1 Stunde pro Sekunde – ein Tag in 24 s' }, { l: '6 h/s', v: 4, t: '6 Stunden pro Sekunde – ein Tag in 4 s' }, { l: '2 Tage/s', v: 5, t: '2 Tage pro Sekunde' }, { l: '8 Tage/s', v: 6, t: '8 Tage pro Sekunde' }];
export const FAC_ACC = { kinder: 'die Wohnung', keller: 'den Keller', werkstatt: 'die Werkstatt', halle: 'die Halle', rz: 'das RZ', fjord: 'die Fjordhalle' };
// Ziel-Zeile ohne sichtbares Ziel: die laufende Lektion als kurzer Satz (ohne Taste – die steht auf der Karte bzw. am Fadenkreuz)
const LESSON_LINE = { letter: 'Brief lesen', walk: 'Runter in den Keller', take: 'Teile nehmen', pcbuild: 'Teile einbauen', phone: 'Handy ansehen', bills: 'Kontoauszug ansehen', market: 'Börse ansehen', build: 'Shop ansehen', sleep: 'Abends ins Bett', parcel: 'Paket holen', install: 'Grafikkarte einbauen', skills: 'Fähigkeiten ansehen', speed2: 'Zeit vorspulen', speed3: 'Zeit vorspulen', heat: 'Wärmebild ansehen', rigs: 'Rigs im Shop ansehen', autosell: 'Auto-Verkauf ansehen', company: 'Meine Bude ansehen', coins: 'Coin am Rechner einstellen', cold: 'Cold-Wallet ansehen', map: 'Karte ansehen', ranking: 'Logbuch ansehen', loan: 'Bankkredit ansehen', buycoins: 'Börse ansehen' };
const potSvg = (k, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${POT_SVG[k] || POT_SVG.w}</svg>`; // Erfahrungstöpfe (Werkstatt, Rechner, Geschäft)

function monitorEdge(world, prop) {
  const mesh = prop.label === 'PC-Monitor' && pcScreen(world)?.mesh;
  // Das Gehäuse ist 32 cm hoch, die Bildfläche 28,5 cm (furniture.js, rooms.js).
  if (mesh) return mesh.localToWorld(new Vector3(0, mesh.geometry.parameters.height / 2 + .0175, 0)).toArray();
  return [prop.c[0], prop.c[1] + (prop.s?.[1] ?? .4) / 2, prop.c[2]];
}

export const HUD_METHODS = {
  // ---------- Topbar ----------
  speedBar() {
    const el = $('#speed'); el.innerHTML = '';
    SPEEDS.forEach((s) => {
      const label = s.v === 0 ? icon('pause', 16) : s.v === 1 ? `<span class="speed-symbol">${icon('play', 16)}<span>${s.l}</span></span>` : s.l;
      const b = h(`<button type="button" title="${esc(`${s.t} (Taste ${K(s.v ? 'sp' + s.v : 'halt')})`)}">${label}</button>`);
      b.onclick = () => this.setSpeed(s.v); if (!this.speedOk(s.v)) b.style.display = 'none'; el.append(b);
    });
    el.style.display = this.g.s.flags?.tutor && !this.g.has('speed2') ? 'none' : ''; // Anlernen: Tempo-Knöpfe erst mit dem Zeitraffer
    this.setSpeed(this.g.s.speed ?? 0);
  },
  top() {
    const g = this.g, s = g.s;
    const vf = s.frac ?? 0.5, day = vf > 0.27 && vf < 0.79; // Spielzeit, nicht das nachziehende Licht (world.visFrac)
    const mins = Math.floor((vf - Math.floor(vf)) * 1440 + 1e-8) % 1440;
    const clk = s.speed >= 5 && !this.mk?.where ? '' : `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
    const hot = inHeatwave(s.day), dk = `${s.day}|${clk}|${day}|${hot}`;
    if (dk !== this.dateKey) { // nur bei Minutenwechsel ins DOM schreiben
      this.dateKey = dk;
      $('#date').innerHTML = `<span class="date-day">${fmtDate(s.day, true)}</span>${clk ? `<span class="clk">${clk}</span>` : ''}<span class="tod">${icon(day ? 'sonne' : 'mond', 16)}</span>${hot ? `<span class="hw-ic">${icon('hitze', 16)}</span>` : ''}`;
    }
    this.pauseTag(); // Tempo 0: klares „Pausiert“-Schild
    if (this.sleeping && this.tipps?.cardId === 'nacht') this.tipps.closeCard(true);
    if (this.w.aim?.prop?.action === 'sleep' && (this.sleeping ? !this.hideBedHint : this.hideBedHint && !this.tooEarly())) this.prompt(this.w.aim);
    const btc = g.price('BTC'), btc7 = g.price('BTC', s.day - 7) || btc;
    const ch = ((btc / btc7 - 1) * 100);
    let sh = g.algoHash('sha256'), shAlgo = 'sha256';
    if (!sh) { for (const a of ['scrypt', 'ethash', 'kawpow', 'kheavy', 'equihash', 'rx', 'cn']) { const v = g.algoHash(a); if (v) { sh = v; shAlgo = a; break; } } }
    const smc = g.summary[s.current], heat = $('#heat');
    const heatLevel = smc && !smc.tripped ? Math.max(0, Math.min(1, (smc.temp - 38) / 12)) : 0;
    if (heat.style.opacity !== String(heatLevel)) heat.style.opacity = heatLevel;
    const nw = g.netWorthFast();
    const now = performance.now(), k = 1 - Math.exp(-Math.min(2, (now - (this.lastTop || now - 200)) / 1000) / 0.22); this.lastTop = now;
    const ease = (cur, target) => (cur == null || Math.abs(target - cur) > Math.abs(target) * 0.5 + 1e4 || Math.abs(target - cur) < 0.005 ? target : cur + (target - cur) * k);
    this.dCash = ease(this.dCash, s.cash); this.dNw = ease(this.dNw, nw);
    const mOn = !s.feat || s.flags.miningStarted;
    for (const [id, ok] of [['#st-hash', mOn], ['#st-nw', g.has('rigs')], ['#st-btc', !s.flags.tutor || g.has('market')]]) $(id).style.display = ok ? '' : 'none';
    document.body.classList.toggle('tut-nobtc', !!s.flags.tutor && !g.has('market')); // Anlernen: Bitcoin-Kurs erst mit der Börse (CSS erzwingt sonst die Anzeige)
    // Erklärungen zu Kontostand, Vermögen, Gewinn: eigener Tooltip mit Aufschlüsselung (ui/tipps.js hudTips)
    const ob = g.owed?.() || 0, dl = (g.nextBillDay?.() ?? s.day + 99) - s.day;
    const bsub = ob > 0 ? T`Rechnung offen` : mOn && s.flags.miningStarted && dl >= 0 && dl <= 3 ?
      (dl <= 0 ? T`Abrechnung heute` : dl === 1 ? T`Abrechnung morgen` : T`Abrechnung in ${dl} Tagen`) : '';
    const profitOn = !!(mOn && s.flags.miningStarted), amount = profitOn ? g.dailyProfit().net : 0;
    // Kontostand: feste Knoten, nur Text und Klasse wechseln – sonst begänne das Aufleuchten (flashCash) alle 200 ms von vorn und bliebe hängen
    const ce = $('#st-cash');
    if (!ce.querySelector('.cv')) ce.innerHTML = `<div class="l">${T`Kontostand`}</div><div class="cash-row"><div class="v"><span class="cv"></span></div></div>`;
    const cv = ce.querySelector('.cv');
    const whole = Math.abs(this.dCash) < 1 || (this.dCash !== s.cash && Math.abs(this.dCash) < 100);
    const ct = fmtUSD(whole ? Math.sign(this.dCash) * Math.round(Math.abs(this.dCash)) : this.dCash);
    if (cv.textContent !== ct) cv.textContent = ct; cv.classList.toggle('neg', s.cash < 0);
    const put = (id, html) => { const c = (this.topHtml ||= {}); if (c[id] !== html) { c[id] = html; $(id).innerHTML = html; } }; // nur bei Änderung ins DOM (Animationen laufen durch)
    put('#st-nw', `<div class="l">Vermögen</div><div class="v">${fmtUSD(this.dNw)}</div>`);
    $('#st-profit').style.display = bsub || profitOn ? '' : 'none';
    put('#st-profit', `<span class="cost-row">${profitOn ? `<span class="v ${amount < 0 ? 'neg' : 'pos'}"><span class="cost-value">${amount < 0 ? '−' : '+'}${fmtUSD(Math.abs(amount))}</span></span> <span class="cost-label">${T`/ Tag`}</span>` : ''}${bsub ? ` <span class="bill-due${ob > 0 ? ' neg' : ''}">${profitOn ? '· ' : ''}${esc(bsub)}</span>` : ''}</span>`);
    put('#st-btc', `<div class="l">${T`Bitcoin`}</div><div class="v">${icon('btc', 16)} ${fmtUSD(btc)} <small class="${ch >= 0 ? 'pos' : 'neg'}">${ch >= 0 ? '▲' : '▼'} ${fmtNum(Math.abs(ch), 1)} %</small></div>`);
    put('#st-hash', `<div class="l">${ALGO_LABEL[shAlgo]} Hashrate</div><div class="v">${fmtHash(sh, shAlgo)}</div>`);
    const walletIcon = $('#st-wallet .cn');
    if (walletIcon && !walletIcon.firstElementChild) walletIcon.innerHTML = icon('btc', 16);
    if (!$('#hud-metrics')) ce.parentElement.append(h('<div id="hud-metrics"></div>'));
    put('#hud-metrics', `${mOn ? `<span>${icon('hash', 16)} ${fmtHash(sh, shAlgo)}</span>` : ''}${g.has('rigs') ? `<span>${esc(T`Vermögen`)} ${fmtUSD(this.dNw)}</span>` : ''}`);
  },

  // Tempo 0 (Taste, Knopf II): „Pausiert“-Schild oben, wie in Cities: Skylines – sonst steht die Zeit, ohne dass man es merkt
  pauseTag() {
    const s = this.g.s, on = s.speed === 0 && !this.paused && !this.sleeping && this.w.mode !== 'map' && !!$('#splash')?.classList.contains('hidden');
    let el = this.pTag; if (!el && !on) return;
    if (!el) { el = this.pTag = h(`<div id="pausetag" class="hidden eyebrow tag">${icon('pause', 12)}<span>${T`Pausiert`}</span></div>`); $('#rbox').append(el); }
    el.classList.toggle('hidden', !on); if (on) el.title = `Weiter mit ${K('halt')}`;
  },
  // Zielhinweis direkt am Objekt: wo der nächste Handgriff wartet
  objMarker() {
    const el = $('#objmark'); if (!el) return;
    const g = this.g, s = g.s, w = this.w; let pos = null, label = '', kind = '', aimed = false, final = false, tdoor = null; // Marker: 1–2 Wörter, nur am echten Ziel
    const play = w.mode === 'play' && !this.paused && !w.cine, where = w.houseWhere?.() || null; // Haus: 'apt' | 'up' | 'low' | 'kel'
    const route = (t, lab, k = 'walk') => { const p = w.houseRoute(t); if (p) { pos = p; label = lab; kind = k; final = (t === 'haustuer' || t === 'parcels') && where === 'up'; } };
    const lying = Object.keys(s.loose || {});
    const monPos = pr => monitorEdge(w, pr);
    const blk = g.blocker?.() || null, home = where === 'apt' || (!where && w.facId === 'kinder'); // Hindernis der Ziel-Zeile: Marker zeigt dorthin
    const ls = w.room?.letterSpots?.deniz; // Start ohne Handy: erst Deniz' Brief auf dem Schreibtisch
    if (s.letters && !s.letters.deniz && !s.flags.idea && play && (where === 'apt' || (!where && w.facId === 'kinder')) && ls) { pos = [ls[0], ls[1] + 0.06, ls[2]]; label = 'Brief'; kind = 'letter'; aimed = w.aim?.letter === 'deniz'; }
    else if (s.chapter === 0 && play && !s.flags.miningStarted && where) { // Anfang: zu Fuß in den Keller, Teile suchen, wieder hoch zum PC
      if (lying.length && where !== 'kel') route('keller', 'Keller');
      else if (lying.length) {
        const spots = w.room?.looseSpots || {}, here = lying.filter((t) => spots[t]);
        if (here.length) { const cp = w.camera.position, d = (t) => Math.hypot(spots[t][0] - cp.x, spots[t][2] - cp.z) + (w.toScreen(spots[t][0], spots[t][1] + 0.1, spots[t][2]).on ? 0 : 100); const keep = here.includes(this.markLoose) && w.toScreen(spots[this.markLoose][0], spots[this.markLoose][1] + 0.1, spots[this.markLoose][2]).on; const t = keep ? this.markLoose : here.sort((a, b) => d(a) - d(b))[0]; this.markLoose = w.markLoose = t; pos = [spots[t][0], spots[t][1] + 0.1, spots[t][2]]; label = PNAME[t]; kind = 'loose:' + t; aimed = w.aim?.loose === t; }
      } else if (where !== 'apt') route('kinder', 'Wohnung');
      else { const pc = g.facObjects('kinder').find((o) => o.type === 'tower'); if (pc) { pos = [pc.x, 0.78, pc.z]; label = 'Dein PC'; kind = 'pc'; aimed = w.aim?.uid === pc.uid; } }
    } else if (s.chapter === 0 && play && !where && w.facId === 'kinder') { // (ohne Treppenhaus)
      const pc = g.facObjects('kinder').find((o) => o.type === 'tower'); if (pc && !s.flags.miningStarted) { pos = [pc.x, 0.78, pc.z]; label = 'Dein PC'; kind = 'pc'; aimed = w.aim?.uid === pc.uid; }
    }
    if (!pos && play && blk?.kind === 'envelope' && home && w.room?.letterSpots?.papa) { const lp = w.room.letterSpots.papa; pos = [lp[0], lp[1] + 0.06, lp[2]]; label = 'Umschlag'; kind = 'letter:papa'; aimed = w.aim?.letter === 'papa'; } // Papas Startgeld liegt noch auf dem Tisch
    if (!pos && play && (blk?.kind === 'bill' || blk?.kind === 'cut') && home && !g.has('phone')) { const pr = w.room?.props?.find((p) => p.action === 'market'); if (pr) { pos = monPos(pr); label = 'PC'; kind = 'monitor'; aimed = w.aim?.prop === pr; } } // ohne Handy: Rechnung am PC unter „Konto“
    const gl = this.goalLine || '', parcelFirst = !!(where && w.parcelsLying?.()); // Marker folgt der Ziel-Zeile; ein Paket vor der Tür geht vor (Börse/Freischalten können warten)
    if (!pos && play && (where || !this.visiting) && s.flags.miningStarted && gl.includes(' frei · ')) { // neuer Standort frei (Ziel-Zeile): im Haus an der Haustür bzw. Kellertür, sonst am Rolltor/Ausgang
      const fu = FACILITIES.find((f) => g.canUnlock(f.id)), door = this.exitDoor();
      if (fu && where) { if (fu.id === 'keller') { route('keller', fu.short, 'unlock'); final = where === 'low'; tdoor = { kind: 'kellertuer', label: 'Kellertür' }; } else { route('haustuer', fu.short, 'unlock'); tdoor = { kind: 'haustuer', label: 'Haustür' }; } }
      else if (fu && door) { pos = [door.c[0], Math.min(1.7, door.c[1] + 0.5), door.c[2]]; label = fu.short; kind = 'unlock'; aimed = w.aim?.door === door; }
    }
    if (!pos && play && w.carry && (where || home)) { if (where === 'up' || where === 'low') route('kinder', 'Wohnung'); else { const pc = g.facObjects(w.facId).find((o) => o.type === 'tower'), u = w.room?.unpack?.[0]; const at = pc ? [pc.x, 0.78, pc.z] : u && [u.c[0], u.c[1] + u.s[1] / 2 + 0.1, u.c[2]]; if (at) { pos = at; label = 'Auspacken'; kind = 'unpack'; aimed = !!w.aim?.unpack; } } } // Karton in der Hand: zum PC (Auspack-Platz)
    if (!pos && play && !w.carry && (where || home) && g.s.parcels?.length && !w.parcelsLying?.()) { const m = w.dropMarks?.()[0]; if (m) { pos = m.pos; label = 'Paket'; kind = 'parcel'; aimed = w.aim?.parcel === m.id; } } // abgestellter Karton
    if (!pos && play && where && gl === 'Paket holen' && parcelFirst) { route('parcels', 'Paket', 'parcel'); { const q = pos && w.toScreen(...pos); if (q && q.dist < 1.7 && q.on) pos = null; } }
    if (!pos && play && home && gl === 'Abends ins Bett') { const pr = w.room?.props?.find((p) => p.action === 'sleep'); if (pr) { pos = [pr.c[0], pr.c[1] + (pr.s?.[1] || 0.4) / 2 + 0.35, pr.c[2]]; label = 'Bett'; kind = 'bed'; aimed = w.aim?.prop === pr; } }
    if (!pos && play && (home || where) && (gl === 'Grafikkarte einbauen' || gl === 'Stärkeres Netzteil einbauen') && !(home || where === 'up')) route('kinder', 'Wohnung'); // Paket im Treppenhaus/Keller ausgepackt: erst zurück in die Wohnung
    if (!pos && play && (home || where === 'up') && (gl === 'Grafikkarte einbauen' || gl === 'Stärkeres Netzteil einbauen')) { const pc = g.facObjects('kinder').find((o) => o.type === 'tower' && o.parts); if (pc) { pos = [pc.x, 0.78, pc.z]; label = 'Dein PC'; kind = 'pc'; aimed = w.aim?.uid === pc.uid; } }
    const msgMain = !this.shownGoal && !this.goalLesson; // ungelesene Nachricht als Hauptmarker nur, wenn die Ziel-Zeile auf sie wartet (nicht bei „Karte ansehen“ & Co.) – sonst kleines Symbol am Monitor (msgMark)
    if (!pos && !parcelFirst && play && gl === LESSON_LINE.market) {
      const pr = w.room?.props?.find(p => p.label === 'PC-Monitor');
      if (pr) { pos = monPos(pr); label = 'Börse'; kind = 'monitor'; aimed = w.aim?.prop === pr; }
    }
    if (!pos && play && !where && w.facId === 'werkstatt') { // Werkstatt: Umzugskisten, Papas Miner, Papa selbst (Quest), ohne Handy der PC in Papas Ecke
      const fitsHere = (sid) => { const e = g.stockFind(sid), d = e && PLACEABLE[e.type]; return !!d && g.placeableAllowed(d, 'werkstatt') && g.slotOk('werkstatt', d); }; // volle Werkstatt: kein Dauer-Marker auf Kisten
      const cr = Object.entries(w.papaCrates || {}).filter(([sid]) => fitsHere(sid)), cp = w.camera.position, st = g.papaSt();
      if (cr.length) { const [sid, c] = cr.sort((a, b) => Math.hypot(a[1].position.x - cp.x, a[1].position.z - cp.z) - Math.hypot(b[1].position.x - cp.x, b[1].position.z - cp.z))[0]; pos = [c.position.x, 0.62, c.position.z]; label = 'Kisten'; kind = 'crate:' + sid; aimed = w.aim?.prop?.key === sid; }
      else if ((st === 'psu' || st === 'heat') && w.papaEntry) { const A = w.papaEntry.obj; pos = [A.x, A.y + 0.62, A.z]; label = 'Papas Miner'; kind = 'papaRig'; aimed = w.aim?.prop?.action === 'papaRig'; }
      else if ((st === 'panic' || st === 'proud') && w.people?.userData?.papa) { const pp = w.people.userData.papa.position; pos = [pp.x, 1.95, pp.z]; label = 'Papa'; kind = 'papaTalk'; aimed = w.aim?.prop?.who === 'papa'; }
      else if (msgMain && g.homeOut() && !g.has('phone') && unreadChats(s) > 0) { const pr = w.room?.props?.find((p) => p.label === 'PC-Monitor'); if (pr) { pos = monPos(pr); label = 'Nachricht'; kind = 'monitor'; aimed = w.aim?.prop === pr; } }
    }
    if (!pos && msgMain && play && (where === 'apt' || (!where && w.facId === 'kinder')) && s.flags.miningStarted && !g.has('phone') && unreadChats(s) > 0) { const pr = w.room?.props?.find((p) => p.action === 'market'); if (pr) { pos = monPos(pr); label = 'Nachricht'; kind = 'monitor'; aimed = w.aim?.prop === pr; } } // ohne Handy: Ungelesenes wartet im Messenger am PC
    if (!pos && s.chapter === 0 && play && (where === 'apt' || (!where && w.facId === 'kinder')) && s.flags.miningStarted && s.flags.cpuStart && g.has('build') && !s.flags.gpuOrdered && !s.flags.boughtGpu && !blk) { const pr = w.room?.props?.find((p) => p.action === 'market'); if (pr) { pos = monPos(pr); label = 'Shop'; kind = 'monitor'; aimed = w.aim?.prop === pr; } } // erstes Ziel nach dem Einschalten (Grafikkarte bestellen): der Shop am Monitor
    if (!pos && !parcelFirst && !blk && s.chapter === 0 && play && (where === 'apt' || (!where && w.facId === 'kinder')) && s.flags.miningStarted && g.has('market') && !(s.stats.sold > 0) && (g.lesson() === 'market' || (s.flags.boughtGpu && this.sellWorth()))) { const pr = w.room?.props?.find((p) => p.action === 'market'); if (pr) { pos = monPos(pr); label = 'Börse'; kind = 'monitor'; aimed = w.aim?.prop === pr; } } // nur, wenn die Ziel-Zeile auch „Börse ansehen“ bzw. „Bitcoin verkaufen“ sagt
    if (!pos && play && where && w.parcelsLying?.()) { // Pakete vor der Wohnungstür
      route('parcels', 'Paket', 'parcel'); { const q = pos && w.toScreen(...pos); if (q && q.dist < 1.7 && q.on) pos = null; }
    }
    if (!pos && play && where && this.walkGoal) { // Klick auf Wohnung/Keller oben: Weg zeigen
      const done = this.walkGoal.id === 'keller' ? where === 'kel' : where === 'apt';
      if (done || performance.now() > this.walkGoal.until) this.walkGoal = null; else route(this.walkGoal.id, this.walkGoal.id === 'keller' ? 'Keller' : 'Wohnung');
    }
    this.msgMark(play && kind !== 'monitor' && s.flags.miningStarted && !g.has('phone') && unreadChats(s) > 0 && (home || (!where && w.facId === 'werkstatt' && g.homeOut())));
    const sp = pos && w.toScreen(...pos);
    this.objTarget = sp && sp.dist < 2.0 ? { label, kind, pos, final, door: tdoor } : null;
    if (!sp || aimed || (w.aim && !aimed)) { el.classList.add('hidden'); return; }
    el.classList.toggle('far', sp.dist > 8);
    el.classList.remove('hidden'); el.classList.toggle('edge', !sp.on); el.classList.toggle('left', !sp.on && sp.side < 0);
    const t = el.querySelector('.om-t'); if (t.textContent !== label) t.textContent = label;
    let dist = el.querySelector('.om-dist');
    if (!dist) { dist = h('<span class="om-dist"></span>'); t.after(dist); }
    const meters = sp.dist > 8 ? T`${Math.round(sp.dist)} m` : '';
    if (dist.textContent !== meters) dist.textContent = meters;
    const scale = uiSkala(), fc = sp.side >= 0 && document.querySelector('#featcards .featcard');
    const fcTop = fc ? fc.getBoundingClientRect().top - 40 * scale : innerHeight;
    const edgeX = Math.min(150 * scale, innerWidth / 2);
    const ex = sp.side < 0 ? edgeX : innerWidth - edgeX;
    const ey = Math.min(innerHeight - 140 * scale, fcTop, Math.max(200 * scale, sp.front ? sp.y : innerHeight * 0.55));
    const y = kind === 'monitor' ? sp.y : Math.min(sp.y, innerHeight - 120 * scale);
    el.style.transform = sp.on ? `translate(${Math.round(sp.x)}px, ${Math.round(y)}px)` : `translate(${ex}px, ${Math.round(ey)}px)`;
    // nicht mit Meldungen und Lektionskarten überlappen (der Marker scheint sonst durch die Handy-Karte)
    const mr = el.querySelector('.om-in').getBoundingClientRect(); let hit = false; for (const t of document.querySelectorAll('#alarm:not(.hidden), #toasts .toast, #featcards .featcard, .hcard:not(.wait), #tipcard')) { const r = t.getBoundingClientRect(); if (mr.right > r.left - 12 && mr.left < r.right + 12 && mr.bottom > r.top - 12 && mr.top < r.bottom + 12) { hit = true; break; } } el.style.visibility = hit ? 'hidden' : '';
  },
  // Kleines Brief-Symbol über dem PC-Monitor: Ungelesenes wartet, ist aber gerade nicht das Ziel (kein Pfeil am Rand)
  msgMark(on) {
    let el = document.getElementById('msgmark'); const w = this.w, pr = on && w.room?.props?.find((p) => p.label === 'PC-Monitor' && (w.facId === 'kinder' || p.home));
    const sp = pr && w.toScreen(...monitorEdge(w, pr));
    if (!sp || !sp.on || sp.dist > 9 || w.aim?.prop === pr) { el?.classList.add('hidden'); return; }
    if (!el) { el = h(`<div id="msgmark" class="hidden" title="${esc(T`Neue Nachricht am PC`)}"><span class="om-in">${icon('nachrichten', 16)}<span class="om-count"></span></span></div>`); document.body.append(el); }
    const count = el.querySelector('.om-count'), unread = String(unreadChats(this.g.s));
    if (count.textContent !== unread) count.textContent = unread;
    el.classList.remove('hidden'); el.style.transform = `translate(${Math.round(sp.x)}px, ${Math.round(sp.y)}px)`;
  },
  bumpWallet() { const el = $('#st-wallet'); if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); },
  jumpToast(msg) { // Einbau und Leistungszuwachs gehören in dieselbe Meldung.
    const now = performance.now(), mate = [...$('#toasts').children].reverse().find((e) => now - (e._t || 0) < 400 && e.classList.contains('good') && /eingebaut/i.test(e.textContent));
    let sub = ''; if (mate) { sub = ` · <span class="tsub">${mate.querySelector('.toast-body').innerHTML}</span>`; mate.remove(); }
    this.audio?.jump?.(); this.toast(msg + sub, 'good', 5500);
  },
  jumpFly(text, kind = 'jumpfly') {
    this.jumpNumber?.remove();
    clearTimeout(this.jumpNumberT);
    const row = $('#st-cash .cash-row'); if (!row) return;
    const el = h(`<span class="${kind}">${esc(text)}</span>`); row.append(el);
    this.jumpNumber = el; this.jumpNumberT = setTimeout(() => { el.remove(); this.jumpNumber = null; }, 1900);
  },
  // Erstes Gerät einer Klasse (Rig, FPGA, ASIC, Container): einmal eine kleine Karte mit dem, was es kann
  classCard(c, rt = '') {
    const g = this.g; let id = null; for (const f of g.s.unlocked || []) for (const o of g.s.fac[f]?.objects || []) { if (this.devClass(o.type) === c) id = o.type; for (const it of o.items || []) if (it?.id && this.devClass(it.id) === c) id = it.id; }
    const d = PLACEABLE[id]; if (!d) return;
    const gpuRef = (algo) => { let best = 0; for (const f of g.s.unlocked || []) for (const o of g.s.fac[f]?.objects || []) for (const gid of o.parts?.gpus || []) best = Math.max(best, PART[gid]?.hash?.[algo] || 0); if (!best) for (const p of g.partList('gpu')) best = Math.max(best, p.hash?.[algo] || 0); return best; };
    const T = { rig: 'Mining-Rig', fpga: 'FPGA-Board', asic: 'ASIC-Miner', container: 'Mining-Container' }[c];
    let sub = '';
    if (c === 'rig') sub = `Platz für ${d.maxGpu} Grafikkarten`;
    else if (c === 'container') sub = `Platz für ${d.slots} Miner`;
    else { const n = Math.round(d.hash / (gpuRef(d.algo) || Infinity)); sub = `${fmtHash(d.hash, d.algo)} · ${c === 'asic' && n >= 2 ? `so viel wie ${n.toLocaleString('de-DE')} Grafikkarten` : d.watt ? `nur ${fmtWatt(d.watt)}` : esc(d.short || d.name)}`; }
    if (rt && !/Grafikkarten$/.test(sub)) sub += ` · ${rt}`;
    document.getElementById('jumpcard')?.remove(); clearTimeout(this.jcT);
    const el = h(`<div id="jumpcard" class="hcard"><div class="hc-k">Neu</div><div class="hc-t">${esc(T)}</div><div class="hc-s">${sub}</div></div>`); document.body.append(el);
    this.audio?.jump?.();
    // 5,2 s sichtbar – solange Pause, Intro, Schlafszene oder Tagesbilanz (gleiche Stelle) davor sind, wartet die Karte unsichtbar
    const hid = () => this.paused || this.sleeping || this.modalKind === 'intro' || !!this.morningOff || !!document.getElementById('settings')?.matches(':not(.hidden)');
    let seen = 0; const tick = () => { if (!el.isConnected) return; const w = hid(); el.classList.toggle('wait', w); if (!w) seen += 250; if (seen >= 5200) { el.classList.add('out'); setTimeout(() => el.remove(), 500); return; } this.jcT = setTimeout(tick, 250); };
    el.classList.toggle('wait', hid()); this.jcT = setTimeout(tick, 250);
  },
  sites() {
    const el = $('#sites'); el.innerHTML = '';
    const g = this.g;
    const switcher = h(`<div class="site-switch" role="group" aria-label="${esc(T`Standort wechseln`)}"></div>`);
    for (const f of FACILITIES) {
      const un = g.s.unlocked.includes(f.id);
      if (g.siteGone(f.id)) continue; // gekündigte Wohnung
      const sm = g.summary[f.id] || (un ? g.facSummary(f.id) : null);
      if (!un) {
        if (g.canUnlock(f.id)) {
          const b = h(`<button type="button" class="site unlock" title="${T`Freischalten`}"><span class="n">${esc(f.short)}</span><span class="m">${f.cost > 0 ? `${this.money(f.cost)} · ` : ''}${T`freischalten`}</span></button>`);
          b.onclick = () => this.company('expansions');
          el.append(b);
        }
        continue; // gesperrte Standorte nicht ankündigen
      }
      const kw = sm.watt / 1000, cap = sm.capKw, ci = this.capInfo(f.id), sb = this.siteBits(f.id);
      const current = g.s.current === f.id;
      const caps = `${sb.plc ? `<span class="cp ${ci.sp >= 100 ? 'full' : ci.sp >= 80 ? 'warn' : ''}" title="Stellplätze für Rigs, Miner und Regale">${icon('platz', 16)}<em>${T`Platz`}</em> ${ci.plc}<i><b style="width:${ci.sp}%"></b></i></span>` : ''}${sb.pw || sm.circuits.length > 1 ? `<span class="cp power-load ${ci.pp >= 100 ? 'full' : ci.pp >= 80 ? 'warn' : ''}" title="Last am Stromanschluss">${icon('strom', 16)}<em>${T`Strom`}</em> ${ci.pw}<i><b style="width:${ci.pp}%"></b></i></span>` : ''}${circuitLoad(sm)}`;
      const b = h(`<div class="site ${current ? 'on' : ''}" data-fac="${f.id}"><div class="n">${esc(current ? (this.w.locationName() ?? f.short) : f.short)} ${g.s.fac[f.id].mothball ? '<b class="moth">· eingemottet</b>' : ''}${stromBadge(g, f.id)}</div>
        ${sb.temp ? `<div class="m" title="${kw < 10 ? kw.toFixed(2) : kw.toFixed(0)} / ${cap} kW">${icon('temp', 16)}<span class="site-temp">${siteTemperatureText(sm)}</span></div>` : ''}
        ${caps ? `<div class="caps">${caps}</div>` : ''}</div>`);
      b.onclick = () => { if (!current) this.goSite(f.id); };
      el.append(b);
      const pick = h(`<button type="button" class="${current ? 'on' : ''}" aria-pressed="${current}">${esc(f.short)}</button>`);
      pick.onclick = () => { if (!current) this.goSite(f.id); };
      switcher.append(pick);
    }
    updateBetriebHUD(this, el);
    if (switcher.childElementCount > 1) el.append(switcher);
    const hb = h(`<div class="site ${this.w.heatMode ? 'on' : ''}" title="Wärmebild ein/aus (Taste ${KH('heat')})"><div class="n">Wärmebild</div><div class="m">Taste ${KH('heat')}</div></div>`);
    hb.onclick = () => this.toggleHeat(); if (g.has('heat')) el.append(hb);
    const br = g.brokenIn(g.s.current);
    if (br.n) { const b = h(`<div class="site fix"><div class="n" title="Alle defekten Geräte hier reparieren">${br.n} defekt</div><div class="m">Alle reparieren: ${fmtUSD(br.c)}</div></div>`); b.onclick = () => { const n = g.repairAll(g.s.current); this.toast(n ? `${n} ${n === 1 ? 'Gerät' : 'Geräte'} repariert` : 'Nicht genug Geld.', n ? 'good' : 'bad'); this.sites(); }; el.append(b); }
  },
  flashCash(u) { const el = $('#st-cash'); if (!el) return; el.classList.remove('flash'); el.classList.toggle('loss', u < 0); void el.offsetWidth; el.classList.add('flash'); clearTimeout(this.flashT); this.flashT = setTimeout(() => el.classList.remove('flash'), 600); if (u > 0) this.jumpFly(`+${fmtUSD(u)}`, 'cashfly'); },
  // „Neu freigeschaltet“-Karte mit kurzer Erklärung
  featureCard(f) {
    if (!FEATURES[f]) return;
    (this.featQ ||= []).push(f);
    clearTimeout(this.featT); this.featT = setTimeout(() => this.showFeatures(), 60);
  },
  showFeatures() {
    const les = this.g.lesson(), isLes = les && (this.featQ || []).includes(les); // Anlernen: Lektionskarte darf neben der Handy-Nachricht stehen
    if (this.w.mode !== 'play' || this.paused || this.w.cine || document.getElementById('lvup') || this.lvQ || this.lvBusy || (!isLes && document.querySelector('#toasts .toast.msg'))) { clearTimeout(this.featT); this.featT = setTimeout(() => this.showFeatures(), 700); return; }
    const done = this.g.s.flags?.tutor ? this.g.s.learn?.done || {} : {}, q = (this.featQ || []).filter((f) => f === les || !done[f]); this.featQ = []; if (!q.length) return; // schon benutzt (z. B. Shop gleich geöffnet): keine nachträgliche „Neu“-Karte
    if (isLes) { this.lessonCard(les); return; }
    this.audio?.message();
    const box = $('#featcards'); box.innerHTML = '';
    const PRIO = ['market', 'build', 'skills', 'speed2', 'autosell', 'rigs', 'company', 'coins', 'cold', 'heat', 'map', 'techs', 'ranking', 'loan', 'buycoins', 'speed3', 'phone'];
    const top = [...q].sort((a, b) => (PRIO.indexOf(a) + 99) % 99 - (PRIO.indexOf(b) + 99) % 99)[0], rest = q.filter((f) => f !== top);
    const f = FEATURES[top], tk = f.key ? `<kbd class="fc-k">${esc(keyFor(f.key))}</kbd>` : '';
    const el = h(`<div class="featcard ${f.text ? '' : 'mini'}"><div class="fc-t eyebrow tag">${T`Neu`}</div><div class="fc-h">${icon(featureIcons[top] || 'neu', 28)}<span>${esc(f.title)}</span>${tk}</div>${f.text ? `<div class="fc-b">${f.text}</div>` : ''}${rest.length && top !== 'market' ? `<div class="fc-more">${T`Außerdem:`} ${rest.map((id) => esc(FEATURES[id].title)).join(', ')}</div>` : ''}</div>`);
    box.append(el); clearTimeout(this.featHide);
    this.featHide = setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); this.restoreLesson(); }, 600); }, top === 'market' ? 4000 : 5200); // danach die laufende Lektionskarte wieder hin
    this.speedBar(); this.dock(); this.keysHint(); this.sites(); this.goals();
  },
  // Anlernen (Game.tutorTick): Hinweiskarte mit Taste, bleibt stehen, bis man es benutzt hat (Game.learned → lessonDone)
  // Karte nur mit echter, überall gültiger Taste (T, B, M, H, Leertaste, I, K, L, C). Schritte ohne eigene Taste (Brief, Keller, Teile, Paket,
  // Schlafen, Einbau …) führen Ziel-Zeile und Marker – das E steht nur am Fadenkreuz, wenn man das Ding anschaut
  lessonKeyed(f) { const F = FEATURES[f]; if (!F) return false; if (f === 'bills') return this.g.has('phone'); return !F.pseudo && !!F.key && F.key !== 'E'; },
  lessonCard(f, quiet = false) {
    const F = FEATURES[f]; if (!F || this.g.lesson() !== f) return;
    const box = $('#featcards'); box.querySelectorAll('.featcard').forEach((x) => x.remove()); clearTimeout(this.featHide);
    if (!this.lessonKeyed(f)) { this.speedBar(); this.dock(); this.keysHint(); this.sites(); this.goals(); return; } // „benutzt“ zählt weiter über Game.learned
    if (f === 'phone') {
      if (!quiet) this.toast(`${T`Handy bereit`} ${kbd('phone')}`, 'info', 6000);
      this.dock(); this.keysHint(); return;
    }
    const ph = this.g.has('phone');
    if (!F.text) { // Anlernen: ganz kurz – Titel und Taste (die Erklärung steht, wenn nötig, in den Nachrichten)
      const title = f === 'bills' ? (ph ? 'Kontoauszug im Handy' : 'Kontoauszug am PC') : F.title, k = f === 'bills' ? (ph ? K('phone') : '') : keyFor(F.key);
      const el = h(`<div class="featcard lesson mini" data-f="${f}"><div class="fc-h">${icon(featureIcons[f] || 'tipp', 28)}<span>${esc(title)}</span>${k ? `<kbd class="fc-k">${esc(k)}</kbd>` : ''}</div></div>`);
      box.append(el); if (!quiet) this.audio?.message?.(); this.speedBar(); this.dock(); this.keysHint(); this.sites(); this.goals(); return;
    }
    const key = F.key && !F.pseudo ? `<kbd class="fc-k">${esc(keyFor(F.key))}</kbd>` : '';
    const el = h(`<div class="featcard lesson" data-f="${f}"><div class="fc-t eyebrow tag">${F.pseudo ? T`Nächster Schritt` : T`Neu`}</div><div class="fc-h">${icon(featureIcons[f] || 'tipp', 28)}<span>${esc(F.title)}</span>${key}</div><div class="fc-b">${F.text}</div></div>`);
    box.append(el); if (!quiet) this.audio?.message();
    this.speedBar(); this.dock(); this.keysHint(); this.sites(); this.goals();
  },
  // Laufende Lektionskarte wiederherstellen (nach der „Neu“-Karte, nach dem Laden) – nur, wenn gerade keine andere Karte steht und man spielt
  restoreLesson(tries = 0) {
    const les = this.g.lesson(); if (!les || !this.lessonKeyed(les)) return;
    if (document.querySelector('#featcards .featcard.lesson:not(.out)')) return;
    if (this.w.mode !== 'play' || this.paused || this.w.cine || document.querySelector('#featcards .featcard:not(.out):not(.ring2)') || !$('#splash')?.classList.contains('hidden')) { if (tries < 40) { clearTimeout(this.lesT); this.lesT = setTimeout(() => this.restoreLesson(tries + 1), 800); } return; }
    this.lessonCard(les, true);
  },
  lessonDone() { const el = document.querySelector('#featcards .featcard.lesson'); if (el) { el.classList.add('out'); setTimeout(() => el.remove(), 600); } this.dock(); this.keysHint(); },
  // Tasten-Hinweise unten rechts: nur, was schon freigeschaltet ist
  keysHint() {
    const g = this.g, el = $('#keys'); if (!el) return;
    const unread = unreadChats(g.s), pl = !!this.w.placing;
    const ks = [['build', 'Shop'], ['market', 'Börse']].filter(([f]) => g.has(f));
    if (this.w.carry && !pl) ks.unshift(['drop', 'Karton abstellen']); // beim Aufstellen stellt Q nichts ab
    if (g.has('phone')) ks.unshift(['phone', unread ? `Handy (${unread})` : 'Handy']);
    if (this.w.facId === 'keller' && this.w.dusty) ks.unshift(['lamp', this.w.vm?.lampOn ? 'Lampe aus' : 'Taschenlampe']);
    const escL = pl ? (this.placedRun ? 'Fertig' : 'Abbrechen') : 'Menü'; // Aufstellen: Esc bricht ab (nach dem ersten gesetzten Stück: fertig), sonst Menü
    el.innerHTML = ks.slice(0, 3).map(([a, l]) => `<span>${kbd(a)}${l}</span>`).join('') + `<span><kbd>Esc</kbd>${escL}</span>`;
  },
  prompt(aim) {
    const el = $('#prompt');
    if (this.w.mode !== 'play') this.morningOff?.(); // Beim Wechsel in den Fenster-Modus räumt World.setMode den Hinweis auf.
    if (aim?.prop?.action !== 'sleep' || !this.tooEarly()) this.hideBedHint = false;
    if (aim?.prop?.action === 'sleep' && this.sleeping) this.hideBedHint = true;
    if (!aim || this.w.mode !== 'play' || this.morningOff || this.hideBedHint || this.sleeping) { el.classList.add('hidden'); return; }
    if (aim.keep || aim.prop?.action === 'talk') { el.innerHTML = this.promptLife(aim); el.classList.remove('hidden'); return; }
    let html = '';
    if (aim.letter) {
      html = aim.letter === 'papa' ? `${kbd('use')}Umschlag einstecken<span> · von Papa</span>` : `${kbd('use')}Brief lesen<span> · von Deniz</span>`;
    } else if (aim.loose) {
      html = `${kbd('use')}${PNAME[aim.loose]} nehmen`; // wie die Lektion „Teile nehmen“
    } else if (aim.parcel != null) {
      const label = this.parcelLabel(this.w.parcelOf?.(aim.parcel)) || aim.label;
      html = `${kbd('use')}Paket holen${label ? `<span> · ${esc(label)}</span>` : ''}`;
    } else if (aim.door) {
      const k = aim.door.kind;
      html = k === 'kellertuer' ? (this.g.canUnlock('keller') ? `${kbd('use')}${esc(FACILITY.keller.short)} aufschließen` : `${kbd('use')}Kellertür<span> · abgeschlossen</span>`) : k === 'haustuer' ? `${kbd('use')}Haustür<span> · raus in die Stadt</span>` : `${kbd('use')}${esc(aim.door.label)}`;
    } else if (aim.prop && (aim.prop.action === 'papaRig' || aim.prop.action === 'crate')) {
      html = papaPrompt(this, aim.prop);
    } else if (aim.prop) {
      const mon = this.monitorUse(aim.prop), un = mon && aim.prop.label === 'PC-Monitor' ? unreadChats(this.g.s) : 0; // PC-Monitor: Shop, Börse, Nachrichten
      const many = mon && mon !== 'msgs' && (mon === 'both' || (aim.prop.label === 'PC-Monitor' && (this.w.facId === 'kinder' || aim.prop.home) && (this.g.s.messages || []).length > 0)); // mehrere Programme: einfach „An den PC“
      html = un ? `${kbd('use')}An den PC<span> · ${un === 1 ? 'eine neue Nachricht' : `${un} neue Nachrichten`}</span>` : mon === 'msgs' ? `${kbd('use')}Nachrichten` : many ? `${kbd('use')}An den PC` : mon ? `${kbd('use')}${mon === 'shop' ? 'Online-Shop' : esc(aim.prop.hint)}` : aim.prop.action === 'market' ? `Monitor · ${this.g.s.flags.miningStarted ? 'Miner läuft' : 'aus'}` : aim.prop.action === 'sleep' && this.tooEarly() ? `${kbd('use')}${esc(aim.prop.hint)}<span> · ab 20 Uhr</span>` : `${kbd('use')}${esc(aim.prop.hint)}`;
    } else {
      const o = this.g.findObj(aim.uid); if (!o) { el.classList.add('hidden'); return; }
      const def = PLACEABLE[o.type], sm = this.g.summary[this.g.facOf(aim.uid)], a = sm?.per.get(aim.uid);
      let line = '';
      if (a && a.units.length) { const rev = a.units.reduce((x, u) => x + u.rev, 0) * sm.throttle; const cost = a.watt / 1000 * 24 * sm.elec; line = `${a.units.filter((u) => u.h).map((u) => fmtHash(u.h * sm.throttle, u.algo)).join(' · ') || 'pausiert'} · <span class="${rev - cost >= 0 ? 'pos' : 'neg'}">${rev - cost >= 0 ? '+' : ''}${fmtUSD(rev - cost)}/Tag</span>`; }
      else if (def.kind === 'cooling') line = `kühlt ${fmtWatt(def.cool)}`;
      const st = (def.kind !== 'decor' && powerOutText(sm, a?.ck)) || (a?.psuOff && a.status === 'ok' ? `Netzteil zu schwach – ${a.psuOff === 1 ? '1 Karte' : a.psuOff + ' Karten'} aus` : { broken: 'Defekt – reparieren', partial: 'Teilweise defekt', psu: 'Netzteil zu schwach', incomplete: 'Teile fehlen – bestücken', noos: 'Kein Betriebssystem – installieren', nobit: 'Bitstream fehlt – laden', empty: 'Leer – Geräte einsetzen', idle: { heat: 'pausiert (zu heiß)', event: 'gedrosselt (Ereignis)', loss: 'pausiert (kaum rentabel)' }[a?.limit] || 'pausiert (unrentabel)', full: 'pausiert (Anschluss voll)', off: 'aus' }[a?.status]);
      const build = o.type === 'tower' && o.parts && !this.g.s.flags.miningStarted, first = this.g.isFirstPc(o), need = first ? this.g.firstNeed().length : 4, miss = build ? (first ? this.g.firstMissing(o) : this.g.pcMissing(o)).length : 0;
      const gp = !build && def.kind === 'rig' && o.parts?.mobo && o.parts.gpus.length < this.g.rigGpuCap(o) ? this.g.bagList('gpu') : []; // passende Karte im Lager und ein Platz frei: „Grafikkarte einbauen“ wie in der Ziel-Zeile
      const gpOk = gp.length && gp.some((b) => !this.g.psuWhy(o, b.id));
      if (gp.length) { html = `${kbd('use')}Grafikkarte einbauen${gpOk ? '' : '<div class="st">Netzteil zu schwach</div>'}`; el.innerHTML = this.w.betrieb.prompt(aim, html); el.classList.remove('hidden'); return; }
      const symbol = a?.status === 'empty' ? icon('plus', 16) : a?.status === 'off' ? icon('pause', 16) : '';
      html = build ? `${kbd('use')}${miss ? 'Teile einbauen' : 'PC einschalten'}<div class="st">${need - miss} von ${need} Teilen eingebaut</div>` : `${kbd('use')}Ansehen${st ? `<div class="st">${symbol}${esc(st)}</div>` : line ? `<div class="ln">${line}</div>` : ''}`;
    }
    el.innerHTML = this.w.betrieb.prompt(aim, html); el.classList.remove('hidden');
  },
  morningCard(day, mined) {
    if (this.paused || this.anyPanelOpen() || this.mk?.where) return false;
    const g = this.g, s = g.s, p1 = g.price('BTC') || 0, p0 = g.price('BTC', s.day - 7) || p1, ch = p0 > 0 ? (p1 / p0 - 1) * 100 : 0, L = [];
    if (mined >= 0.00001) L.push(`<span>${T`Nachts geschürft`}</span><span class="hc-mined"><b>${icon('btc', 16)} <span class="hc-coin">${fmtCoin(mined)}</span></b>${mined * p1 >= 0.005 ? ` <span class="hc-d pos">≈ +${fmtUSD(mined * p1)}</span>` : ''}</span>`);
    if (p1 > 0 && (g.has('market') || !s.flags.tutor)) L.push(`<span>${T`Bitcoin`}</span><b>${fmtUSD(p1)} <span class="${ch >= 0 ? 'pos' : 'neg'}">${ch >= 0 ? '▲' : '▼'} ${fmtNum(Math.abs(ch), 1)} %</span></b>`);
    const ob = g.owed?.() || 0, dl = (g.nextBillDay?.() ?? s.day + 99) - s.day, est = ob <= 0 && s.flags.miningStarted && dl <= 3 ? g.billEstimate?.() || 0 : 0;
    if (s.parcels?.length) L.push(`Heute: ${s.parcels.length > 1 ? `${s.parcels.length} Pakete` : 'Paket'} vor der Tür`);
    else if (ob > 0) L.push(`<span class="neg">Offene Rechnung: ${fmtUSD(ob)}</span>`);
    else if (est >= 1) L.push(`Abrechnung ${dl <= 0 ? 'heute' : dl === 1 ? 'morgen' : `in ${dl} Tagen`}: ~${fmtUSD(est)}`); // wie im HUD unterm Kontostand
    if (!L.length) return false; // nichts zu melden: nur der kurze Toast (sleepScene)
    this.morningOff?.(); s.flags.mornSeen ||= s.day || 1; // ab jetzt steht der Kurzschalter „Tagesbilanz“ in der Pause
    const el = h(`<div id="morning" class="hcard" title="Weiter mit ${esc(K('use'))}, Leertaste oder Klick"><div class="hc-k">${icon('sonne', 20)} ${T`Guten Morgen`} · ${esc(day)}</div>${L.slice(0, 3).map((t) => `<div class="hc-l">${t}</div>`).join('')}<div class="hc-x">${kbd('use')} ${T`weiter`}</div></div>`);
    document.body.append(el); const t0 = performance.now();
    const coin = el.querySelector('.hc-coin'), usd = el.querySelector('.hc-d');
    if (coin && !document.body.classList.contains('lowfx') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const count = (now) => {
        if (!el.isConnected || el.classList.contains('out')) return;
        const p = Math.min(1, (now - t0) / 300);
        coin.textContent = fmtCoin(mined * p);
        if (usd) usd.textContent = `≈ +${fmtUSD(mined * p1 * p)}`;
        if (p < 1) requestAnimationFrame(count);
      };
      requestAnimationFrame(count);
    }
    const sp0 = s.speed || 0; if (sp0 > 1) this.setSpeed(1); // beim Lesen keine Stunden verlieren: kurz Echtzeit, danach wieder das alte Tempo
    const off = () => {
      if (this.morningOff !== off) return;
      this.morningOff = null;
      if (sp0 > 1 && this.g.s === s && s.speed === 1) this.setSpeed(sp0);
      window.removeEventListener('keydown', onKey, true); window.removeEventListener('pointerdown', onPtr, true);
      el.classList.add('out'); setTimeout(() => el.remove(), 500);
      if (this.w.mode === 'play') this.prompt(this.w.aim);
    };
    const onKey = (e) => { if (performance.now() - t0 < 400 || e.repeat) return; if (e.key === 'Escape' || keyIs('use', e) || keyIs('speed', e) || e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); off(); } }; // nur die Karte – kein Pausenmenü, kein Tempo, nichts benutzen
    const onPtr = (e) => { if (performance.now() - t0 < 400 || e.button > 0) return; e.preventDefault(); e.stopImmediatePropagation(); off(); };
    this.morningOff = off; window.addEventListener('keydown', onKey, true); window.addEventListener('pointerdown', onPtr, true);
    if (this.w.mode === 'play') this.prompt(this.w.aim);
    return true;
  },

  // ---------- Ziele ----------
  // Eine Zeile: das erste offene Ziel, dessen Grund schon da ist (goalVisible). Bonusziele bleiben unsichtbar, bis man sie schafft (bonusDone).
  goals() {
    const el = $('#goals'), g = this.g, s = g.s;
    const ch = CHAPTERS[s.chapter];
    if (this.goalState === s && this.shownGoal && s.goals[this.shownGoal.id]) {
      this.toast(esc(this.goalLine), 'good', 1200);
    }
    this.goalState = s;
    el.innerHTML = ''; this.shownGoal = null; this.goalLine = ''; this.goalLesson = null; // goalLesson: Ziel-Zeile ist eine Lektion („Karte ansehen“) – der Marker zeigt dann nicht auf Nachrichten
    const fin = () => {
      jobRows(this, el); this.evPill(el); el.classList.toggle('empty', !el.childElementCount);
    };
    const line = (txt, cls = '', title = '', extra = '') => (this.goalLine = txt, el.append(h(`<div class="goal ${cls}" ${title ? `title="${esc(title)}"` : ''}><div class="ck"></div><div><span class="goal-text">${esc(txt)}</span>${extra}</div></div>`)));
    // Hindernis (offene Rechnung, Strom gesperrt, Papas Umschlag): ersetzt die Zeile, statt angehängt zu werden
    const blk = g.blocker?.();
    if (blk?.text) {
      if (blk.kind === 'bill' && blk.text !== 'Papa um Hilfe bitten' && this.evWaiting()?.e.id === 'mahnung') { fin(); return; }
      const fac = blk.kind === 'trip' && s.unlocked.find((id) => !s.fac[id].mothball && g.summary[id]?.tripped);
      const sm = fac && g.summary[fac];
      const txt = sm ? `${powerOutText(sm)} (${FACILITY[fac].short}) · ${sm.mainTrip ? 'Gerät ausschalten' : 'Kasten öffnen'}` : blk.text;
      line(txt, `next block ${blk.kind || ''}`); fin(); return;
    }
    // Freischaltbarer Standort: eine Zeile – reicht das Konto nicht, erst sparen
    const fu = FACILITIES.find((f) => g.canUnlock(f.id));
    if (fu) { if (fu.cost > 0 && s.cash < fu.cost) line(`Spar ${this.money(fu.cost)} für ${FAC_ACC[fu.id] || fu.short}`, 'next', 'Kostet beim Einzug – dann durch die Tür', `<span class="cnt">${fmtNum(Math.max(0, Math.floor(s.cash)), 0)} / ${this.money(fu.cost)}</span>`); else line(`${fu.short} frei · ${this.unlockDoorText(fu.id)}`, 'next'); fin(); return; }
    const mc = g.moveCrates().filter((e) => g.liveSites().some((id) => g.placeableAllowed(PLACEABLE[e.type], id) && g.slotOk(id, PLACEABLE[e.type]))).length; if (mc) { this.goalLine = 'Umzugskisten auspacken'; el.append(h(`<div class="goal next"><div class="ck"></div><div>Umzugskisten auspacken <span class="cnt">${mc}</span></div></div>`)); fin(); return; } // nach dem Umzug: erst die Kisten
    if (!ch) {
      endlessGoals(this, el);
      const goal = el.firstElementChild, invest = goal?.nextElementSibling;
      const action = invest?.querySelector('button:not(:disabled)');
      if (action) goal.lastElementChild.append(action);
      invest?.remove();
      for (const button of el.querySelectorAll('.btn')) {
        if (button.disabled) button.remove(); else button.classList.remove('primary');
      }
      fin(); return;
    }
    const first = ch.goals.find((x) => !s.goals[x.id]);
    let go = null; for (const x of ch.goals) { if (s.goals[x.id]) continue; if (this.goalVisible(x)) { go = x; break; } if (!x.skip) break; } // der Reihe nach; nur „Fülle …“ unter 70 % wird übersprungen
    if (!go) {
      // Wartezeit: bis das Kapitel weitergeht – Wartedatum = spätestes aus minDate und den orDates der offenen „Fülle …“-Ziele (Grund im Tooltip)
      const wd = ch.goals.filter((x) => !s.goals[x.id] && x.skip && x.orDate).reduce((d, x) => (g.orDate(ch, x) > d ? g.orDate(ch, x) : d), g.chMinDate?.(ch) || ch.minDate);
      const ww = first ? this.goalWait(first) : '', wdD = Math.max(toDay(wd), g.chReadyDay?.(ch) || 0); // Kapitel-Sperre: höchstens ein Wechsel pro 30 Tage (Game.chReadyDay)
      if (first?.id === 'gpuorder' && g.lesson() === 'market') { this.goalLesson = 'market'; line('Börse ansehen'); } // Anlernen: zwischen Einschalten und Shop – erst die Börse ansehen
      else if (ww) line(ww, 'wait'); // z. B. „Noch keine ASICs im Handel“
      else if (s.flags.miningStarted && s.day < wdD && ch.goals.every((x) => s.goals[x.id] || x.skip)) { const wi = new Date(wdD * 864e5).toISOString().slice(0, 10); line(ch.unlock ? `${FACILITY[ch.unlock].short} ab ${this.monthYear(wi)}` : `Finale ab ${this.monthYear(wi)}`, 'wait', toDay(wd) > s.day ? ch.waitText || '' : ''); }
      else { const les = g.lesson(), lt = les ? (les === 'parcel' && this.w.carry ? 'Paket am PC auspacken' : LESSON_LINE[les] || FEATURES[les]?.title) : ''; if (lt) { this.goalLesson = les; line(lt); } else if (s.flags.miningStarted) line('PC schürfen lassen', 'wait'); } // nie leer: die laufende Lektion (ohne Taste), sonst weiter schürfen
      fin(); return;
    }
    this.shownGoal = go;
    let prog = '';
    if (go.progress && !(go.id === 'pcbuild' && this.w.facId === 'keller')) { const [cur, tgt, kind, fid] = go.progress(s, g.helpers(), g); if (kind === 'n' || kind === 'fill' || kind === 'use') prog = this.goalProg(cur, tgt, kind, fid); else if (kind === 'parts') { const lp = this.lastPick && performance.now() - this.lastPick.at < 1200 ? `<span class="lastpick">+ ${PNAME[this.lastPick.t]}</span>` : ''; prog = `<span class="cnt">${cur} / ${tgt}</span>${lp}`; } else { const f = (v) => (kind === 'hash' ? fmtHash(v) : fmtUSD(v)); prog = `<span class="cnt">${f(Math.max(0, cur))} / ${f(tgt)}</span>`; } }
    // Bezahl-Ziele: Fortschritt aus Konto + verkaufbaren Coins (Börse und Cold-Wallet) bis zum offenen Rest
    const left = go.action ? g.payLeft(go) : 0, paid = go.action ? g.payPaid(go) : 0;
    if (go.action) { const fund = Math.min(g.payFunds(), left); prog = `<span class="cnt" title="Konto und Coins (nach Gebühr) – was auf dem Konto fehlt, wird beim Bezahlen aus den Coins verkauft">${fmtNum(Math.floor(fund), 0)} / ${this.money(left)}</span>`; }
    const gk = s.chapter + ':' + go.id, enter = gk !== this.goalKey; this.goalKey = gk;
    const bag = s.loose && !s.flags.miningStarted && go.id === 'collect' ? `<span class="bag">${g.firstNeed().map((t) => `<i class="${s.loose[t] ? 'miss' : 'got'}" title="${PNAME[t]}${s.loose[t] ? ' – noch nicht gefunden' : ' – eingesammelt'}">${partSvg(t, 16)}<em>${{ mobo: 'Mainboard', cpu: 'Prozessor', gpu: 'Grafikkarte', psu: 'Netzteil' }[t]}</em>${s.loose[t] ? '' : `<b class="tk">${icon('ok', 12)}</b>`}</i>`).join('')}</span>` : '';
    const step = this.goalStep(go);
    const gtext = step || ((go.id === 'sell' && !g.has('market') ? 'PC schürfen lassen' : go.id === 'pcbuild' && this.w.facId === 'keller' ? 'Zurück in die Wohnung' : go.text) + (go.skip && ch.unlock && !ch.hard ? ` → ${FACILITY[ch.unlock].short} sofort` : '')); // kurz: höchstens ein paar Wörter; „sofort“ nur, wenn ein voller Standort das Wartedatum wirklich aufhebt (Game.chSkip)
    this.goalLine = gtext;
    const summary = `<span class="goal-text">${esc(gtext)}</span>${step ? '' : prog}`;
    const row = h(`<div class="goal ${enter ? 'enter' : ''}" ${go.orDate && !go.skip ? `title="Sonst ab ${this.monthYear(g.orDate(ch, go))} auch so"` : ''}><div class="ck"></div><div>${bag ? `<div class="goal-line">${summary}</div>${bag}` : summary}</div></div>`);
    if (go.action && g.canPayGoal(go)) { const b = h(`<button class="btn small">${esc(paid > 0 && left > 0 ? `Rest überweisen · ${fmtUSD(left)}` : go.action.label)}${kbd('goal')}</button>`); b.onclick = () => { if (g.goalAction(go)) { this.toast(T`Erledigt!`, 'good'); this.goals(); } }; row.lastElementChild.append(b); }
    this.goalPlace = null;
    if (step === 'Gehäuse aufstellen') { const st = this.rigStock(s.current); if (st) { this.goalPlace = st.key; const pb = h(`<button class="btn small">${T`Aufstellen`}${kbd('goal')}</button>`); pb.onclick = () => this.placeFromStock(st.key); row.lastElementChild.append(pb); } }
    if (go.open === 'company' && g.has('company')) { const cb = h(`<button class="btn small">${T`Ausbauten`}${kbd('company')}</button>`); cb.onclick = () => this.company('expansions'); row.lastElementChild.append(cb); } // z. B. Opas Nachtstromzähler
    el.append(row); fin();
  },
  // Grund schon da? Ziele erscheinen erst nach ihrer Nachricht bzw. Freischaltung; „Fülle …“ erst ab etwa 70 %
  goalVisible(go) {
    const g = this.g, s = g.s, tut = !!s.flags?.tutor, unread = (id) => s.messages.some((m) => m?.from && m.id === id && !m.read);
    if (go.skip) { if (!go.progress) return true; const [cur, tgt] = go.progress(s, g.helpers(), g); return tgt > 0 && cur / tgt >= 0.7; }
    if (go.id === 'papa1') return !!s.flags.papa1 || s.messages.some((m) => m?.from && m.id === 'mKrause'); // Herr Krause meldet sich wegen der Nachzahlung
    if (go.id === 'asic' && !s.flags.boughtAsic && !this.asicOk()) return false; // erste ASICs erst ab Februar 2013 (Warte-Zeile: goalWait)
    if (go.id === 'sell' && g.has('market') && !this.sellWorth()) return false; // erst, wenn sich ein Verkauf lohnt – die Börse sagt bis dahin „komm in ein paar Tagen wieder“
    if (!tut) return true;
    if (go.id === 'settle') return !unread('m0p'); // erst Papas Nachricht lesen
    if (go.id === 'collect') return (!g.ideaPending?.() && !unread('m0b')) || Object.keys(s.loose || {}).length < (s.looseN || 4); // Deniz' Idee gelesen (oder schon ein Teil gefunden)
    if (go.id === 'gpuorder') return g.has('build'); // Deniz' Shop-Nachricht
    if (go.id === 'rig2') return g.has('rigs'); // „Mehr PCs“
    return true;
  },
  // Was ist gerade der nächste Handgriff? Ersetzt den Zieltext, statt eine zweite Zeile aufzumachen
  goalStep(go) {
    const g = this.g, s0 = g.s;
    if (go.id === 'gpu') { const bag = g.bagList('gpu'), pc0 = g.facObjects('kinder').find((x) => x.type === 'tower' && x.parts); if (bag.length) return !pc0 || bag.some((b) => !g.psuWhy(pc0, b.id)) ? '' : 'Stärkeres Netzteil einbauen'; if (s0.parcels?.length) return this.w.carry ? 'Paket am PC auspacken' : 'Paket holen'; if (s0.orders?.length) return 'Abends ins Bett'; return ''; } // Hindernis ersetzt die Zeile (das Wie steht im Inspektor)
    if (go.id === 'tech' && !s0.flags.robiGift && PLACEABLE.robi && g.skillLock?.(PLACEABLE.robi) && !g.s.unlocked.some((id) => (s0.fac[id]?.objects || []).some((o) => o.type === 'robi'))) return 'Robi-Fähigkeit lernen'; // ohne Fähigkeit gibt es Robi nicht im Shop
    if (go.id === 'wfpga') { const f1 = PLACEABLE.fpga1, ww = this.goalWait(go); if (ww) return ww; if (f1 && g.skillLock?.(f1)) return 'FPGA-Fähigkeit lernen'; if (s0.unlocked.some((id) => (s0.fac[id]?.objects || []).some((o) => g.bitNeed?.(o)))) return 'Bitstream laden'; return ''; } // zählt erst mit geladenem Bitstream
    if (go.id === 'rzfw' && g.skOn?.() && !g.knows?.('firmware')) return 'Firmware-Fähigkeit lernen';
    if (go.id === 'rzhalv' && s0.day < toDay('2016-07-10')) return 'Halving im Juli 2016 abwarten'; // Ziele mit Datum: kurze Wartezeile statt einer Aufgabe, die noch nicht geht
    if (go.id === 'rzboom' && (g.price('BTC') || 0) < 1e4) return 'Bitcoin noch unter 10.000 $';
    const site = { rig2: 'kinder', openrig: 'keller' }[go.id]; if (!site || !g.has('rigs') || !g.s.unlocked.includes(site)) return '';
    if (this.rigStock(site)) return g.s.current === site ? 'Gehäuse aufstellen' : `Gehäuse ${site === 'kinder' ? 'in der Wohnung' : 'im Keller'} aufstellen`; // ausgepackter Bausatz wartet: erst hinstellen (Knopf an der Ziel-Zeile)
    if (g.facObjects(site).some((o) => g.osNeed?.(o) && g.pcReady(o))) return 'Betriebssystem installieren'; // Fähigkeiten: ohne System schürft er nicht
    if (g.kitsOpen(site).length) return g.s.current === site ? 'Teile einbauen' : `Teile ${site === 'kinder' ? 'in der Wohnung' : 'im Keller'} einbauen`;
    return '';
  },
  // Bonusziel geschafft: Überraschung mit Belohnung (vorher nirgends angekündigt)
  bonusDone(b) {
    const rw = this.g.rewardText(b.reward);
    this.milestone(b.text, rw, 'Bonus geschafft');
    this.toast(`<b>Bonus geschafft:</b> ${esc(b.text)}${rw ? ` – ${esc(rw)}` : ''}`, 'good', 8000);
  },
  // Schritt-für-Schritt-Hinweise (oben in der Mitte)
  tutorial() {
    this.ideaTick();
    const el = $('#tut'); if (!el) return;
    if (this.g.s.feat) { el.classList.add('hidden'); return; }
    const g = this.g, s = g.s; let t = '';
    if (s.chapter === 0) {
      const btc = s.wallet.BTC.ex;
      if (!s.flags.miningStarted) t = this.inspUid ? 'Klick auf <b>Mining starten</b>.' : `Dein PC steht neben dem Schreibtischstuhl. Geh hin, schau ihn an und drück ${kbd('use')}.`;
      else if (!g.has('market')) t = this.inspUid ? `Dein PC schürft jetzt Bitcoin. Schließ das Fenster mit ${kbd('use')} und lass ihn ein paar Tage arbeiten.` : 'Dein PC schürft Bitcoin. Lass ihn ein paar Tage arbeiten, bis sich etwas angesammelt hat …';
      else if (!(s.stats.sold > 0)) t = this.mk?.open ? 'Klick auf <b>Verkaufen</b>, dann <b>Alles</b> und bestätigen.' : `Du hast ${fmtCoin(btc)} BTC. Geh zum <b>PC-Monitor</b> auf dem Schreibtisch und drück ${kbd('use')}, um sie zu verkaufen.`;
      else if (!s.flags.boughtGpu) t = this.inspUid ? 'Klick auf den <b>freien GPU-Slot</b> und kauf eine zweite Grafikkarte.' : `Mehr Grafikkarten = mehr Bitcoin. Schau deinen PC an (${kbd('use')}) und bau eine zweite Karte ein.`;
    }
    if (!t) {
      const ch = CHAPTERS[s.chapter], go = ch && ch.goals.find((x) => !s.goals[x.id] && x.action);
      const rest = ch && ch.goals.filter((x) => !s.goals[x.id] && !x.action).length;
      if (go && !rest) t = s.cash >= go.action.cost ? `Drück <b>${KH('goal')}</b>: ${esc(go.action.label)}.` : `Spare für „${esc(go.action.label)}“ – ${fmtUSD(s.cash)} / ${fmtUSD(go.action.cost)}.`;
    }
    if (!t && FACILITIES.some((f) => g.canUnlock(f.id))) t = `Ein neuer Standort ist frei: Geh zur <b>${this.w.hoff ? 'Haustür' : 'Tür'}</b>, schau sie an und drück <b>${KH('use')}</b>.`;
    if (!t && s.chapter === 0 && s.goals.gpu && !s.goals.rig2) t = g.readyOk('tower') ? `Drück <b>${KH('build')}</b> → Rigs → Tower: <b>Fertig bestückt</b> kaufen und hinstellen – oder als Bausatz selbst bauen.` : `Drück <b>${KH('build')}</b> → Rigs → Tower: <b>Als Bausatz</b> kaufen und hinstellen. Dann anschauen, <b>${KH('use')}</b> und die Teile aus dem Lager einbauen.`;
    if (!t && s.chapter === 1 && !s.goals.openrig) t = `Drück <b>${KH('build')}</b> → Rigs: Stell eine <b>Milchkiste</b> auf. Dann anschauen, <b>${KH('use')}</b> und bestücken (Mainboard, CPU, Netzteil, GPUs).`;
    if (!t) { const ch = CHAPTERS[s.chapter], go = ch && ch.goals.find((x) => !s.goals[x.id]); if (go) t = `Nächstes Ziel: ${esc(go.text)}`; }
    if (this.evWaiting()) t = `${kbd('goal')} ${esc(T`Nachricht beantworten`)}`;
    if (el.dataset.t !== t) { el.dataset.t = t; el.innerHTML = t; el.classList.toggle('hidden', !t); if (t) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } }
  },

  // ---------- Dock ----------
  dock() {
    const el = $('#dock'), g = this.g;
    const unread = unreadChats(g.s); // wie Handy-Reiter und PC-Reiter (market.js); eine offene Entscheidung zeigt die Pille unter dem Ziel
    const skN = g.has('skills') && g.s.sk && g.skillsOpenN() ? g.fpFree() : 0; // Zahl = freie Punkte (wie oben im Baum), nur wenn man davon gerade etwas lernen kann
    el.innerHTML = '';
    const btns = [
      ['shop', T`Shop`, 'B', () => this.toggleBuild()], ['boerse', T`Börse`, 'M', () => this.market()], ['handy', T`Handy`, 'H', () => this.phone(), unread],
      ['bude', this.budeName(), 'C', () => this.company(), 0, g.s.flags?.gmbh ? T`Firma` : T`Bude`], ['baum', T`Fähigkeiten`, 'T', () => this.skills(), skN, T`Baum`],
      ['logbuch', T`Logbuch`, 'L', () => this.ranking(), this.achNew || 0], ['karte', this.w.empire ? T`Zurück` : T`Karte`, 'K', () => this.toggleMap()], ['menue', T`Menü`, 'ESC', () => this.menu()],
    ];
    const need = { B: 'build', M: 'market', H: 'phone', C: 'company', T: 'skills', L: 'ranking', K: 'map' };
    const act = document.body.classList.contains('show-build') ? 'B' : this.w.empire ? 'K' : ({ market: 'M', phone: 'H', intro: 'H', company: 'C', skills: 'T', ranking: 'L', menu: 'ESC' })[this.modalKind] || (this.paused ? 'ESC' : null);
    const les = g.lesson(), lf = les && (les === 'bills' ? 'phone' : FEATURES[les]?.by || les); // Anlernen: der Knopf der laufenden Lektion leuchtet (Monatsabrechnung: das Handy)
    for (const [ic, name, key, fn, count, label = name] of btns.filter((x) => !need[x[2]] || g.has(need[x[2]]))) {
      const kl = need[key] ? K(need[key]) : 'Esc', on = act === key;
      const pop = key === 'T' && skN > (this.dockPoints ?? skN);
      const e = h(`<button type="button" class="${on ? 'on' : ''} ${lf && need[key] === lf ? 'learn' : ''}" title="${esc(`${name} (${kl})`)}" aria-label="${esc(name)}" data-name="${esc(name)}" aria-pressed="${on}">${icon(ic, 20)}<span class="dock-word">${esc(label)}</span><kbd class="key">${esc(kl)}</kbd>${count ? `<span class="bdg${pop ? ' pop' : ''}">${count}</span>` : ''}<i class="dock-line" aria-hidden="true"></i></button>`);
      e.onclick = () => { if (this.stickyModal()) return; fn(); }; el.append(e);
    }
    this.dockPoints = skN;
    el.classList.toggle('solo', el.childElementCount <= 1); // nur „Menü“: die Leiste oben bliebe verwaist – dann weg (Esc tut's auch)
    this.dockFit();
  },
  dockFit() {
    const el = $('#dock'), top = $('#top'), card = $('#modal .modal-card'); if (!el || !top) return;
    if (el.parentElement === $('#hud')) {
      const slot = h('<div class="dock-slot"></div>'); top.append(slot); slot.append(el);
      const goals = $('#goals'), goalSlot = h('<div class="hud-goal-slot"></div>'); goals.before(goalSlot); goalSlot.append(goals);
      new ResizeObserver(() => this.dockFit()).observe(card);
      const sites = $('#sites');
      new ResizeObserver(() => document.documentElement.style.setProperty('--hud-site-height', `${sites.offsetHeight}px`)).observe(sites);
      for (const stat of top.querySelectorAll('.stat:not(#st-nw, #st-hash), #date')) {
        stat.tabIndex = 0;
        stat.setAttribute('aria-describedby', 'hudtip');
        // Derselbe Zahlen-Tooltip reagiert auf Tastaturfokus.
        stat.addEventListener('focus', () => stat.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
        stat.addEventListener('blur', () => this.hudTip?.hide());
      }
    }
    const room = (innerWidth / uiSkala() - card.offsetWidth) / 2;
    document.body.classList.toggle('hud-toast-side', room >= 392);
  },

  // ---------- Lebendige Welt: Gespräche & Fundstücke ----------
  promptLife(aim) {
    if (aim.keep) { const k = KEEPSAKE[aim.keep]; return `${kbd('use')}${esc(k?.label || 'Etwas')} aufheben<div class="st">Sieht nach einer Erinnerung aus</div>`; }
    const s = this.g.s, who = talkWho(s, aim.prop.who), p = PEOPLE[who];
    const today = s.talk?.last?.[who] === s.day;
    return `${kbd('use')}Mit ${esc(p.as)} reden<div class="st">${esc(p.role(s))}${today ? ' · heute schon gesprochen' : ''}</div>`;
  },

  // ---------- Ticker / Toasts / Hinweis ----------
  ticker() {
    const t = this.g.s.ticker.slice(0, 6);
    $('#tk-text').innerHTML = t.length ? t.map((n) => `<span class="d">${fmtDate(n.day)}</span>${esc(n.text)}`).join('<span class="sep">◆</span>') : '<span class="d">Lindental</span>Willkommen bei HASHWERK.';
  },
  toast(html, kind = 'info', ms = 4500, who) {
    html = String(html).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{26FF}\u{2B50}\u{23E9}-\u{23FA}\u{2705}\u{2728}\u{2744}\u{274C}]\u{FE0F}?\s?/gu, '');
    const type = kind.split(/\s+/)[0];
    if (type === 'bad' || (type === 'msg' && who)) {
      const bill = this.g?.s?.bills?.open && this.evWaiting();
      if (bill?.e.id === 'mahnung' && (html === 'Miete und Strom sind offen' ||
          (who === bill.who && html.startsWith(esc(T`${who}: ${this.g.evText(bill.e, 'title')}`))))) return;
    }
    if (type === 'bad') this.audio?.bad(); else if (type === 'msg' && !who) this.audio?.message();
    const art = who && type === 'msg' && typeof this.chatAvatar === 'function' ? this.chatAvatar(who, 24) : '';
    const symbol = art || icon({ good: 'ok', bad: 'fehler', msg: 'nachrichten', warn: 'warnung' }[type] || 'info', type === 'msg' ? 24 : 20);
    const key = html.match(/<kbd\b[^>]*>[^<]*<\/kbd>\s*$/i);
    const body = (key ? html.slice(0, key.index).trimEnd() : html).replace(/\s*<br\s*\/?\s*>\s*/gi, ' · ');
    const el = h(`<div class="toast ${esc(kind)}"><i class="toast-bar" aria-hidden="true"></i><span class="toast-icon">${symbol}</span><span class="toast-body">${body}</span>${key ? `<span class="toast-key">${key[0]}</span>` : ''}</div>`);
    const box = $('#toasts'); el._t = performance.now();
    while (box.childElementCount >= 3) box.firstElementChild.remove();
    box.append(el);
    setTimeout(() => el.classList.add('out'), Math.max(0, ms - 120));
    setTimeout(() => el.remove(), ms);
    return el;
  },
  tip(uid, pos) {
    let el = document.getElementById('tip');
    if (!uid || !pos) { el?.remove(); return; }
    if (!el) { el = h('<div id="tip"></div>'); document.body.append(el); }
    const g = this.g, o = g.findObj(uid); if (!o) { el.remove(); return; }
    const def = PLACEABLE[o.type], sm = g.summary[g.facOf(uid)], a = sm?.per.get(uid);
    let line = '';
    if (a && a.units.length) { const rev = a.units.reduce((x, u) => x + u.rev, 0) * sm.throttle; const cost = a.watt / 1000 * 24 * sm.elec; line = `${fmtWatt(a.watt)} · <span class="${rev - cost >= 0 ? 'pos' : 'neg'}">${fmtUSD(rev - cost)}/Tag</span>`; }
    else if (def.kind === 'cooling') line = `kühlt ${fmtWatt(def.cool)}`;
    const outage = def.kind !== 'decor' && powerOutText(sm, a?.ck);
    if (outage) line = `<span class="neg">${esc(outage)}</span>`;
    else if (a?.status && a.status !== 'ok') line += `<br/><span class="neg">${{ broken: 'Defekt', partial: 'Teilweise defekt', psu: 'Netzteil überlastet', incomplete: 'Unvollständig', noos: 'Kein Betriebssystem', nobit: 'Bitstream fehlt', empty: 'Leer', idle: 'Pausiert (unrentabel)', full: 'Anschluss voll', off: 'Aus' }[a.status] || ''}</span>`;
    if (o.items) line += `<br/>${o.items.length}/${def.slots} belegt`;
    el.innerHTML = `<b>${esc(def.name)}</b><br/>${line}`;
    const scale = uiSkala(), pad = 10 * scale;
    const x = Math.max(pad, Math.min(pos[0] + 14 * scale, innerWidth - el.offsetWidth * scale - pad));
    const y = Math.max(pad, Math.min(pos[1] + 14 * scale, innerHeight - el.offsetHeight * scale - pad));
    el.style.left = `${x / scale}px`; el.style.top = `${y / scale}px`;
  },
  // Erfahrung: kleine Einblendung, beim Stufenaufstieg eine große Karte
  flushXp() { const q = this.xpQ || []; this.xpQ = []; q.forEach(([k, n, lv]) => this.xpPop(k, n, lv)); },
  xpPop(k, n, lv) {
    if (!this.g.has('skills')) return; // vor dem Fähigkeiten-Baum still mitzählen – keine „+25 EP“, die man noch nicht versteht
    if (this.installing && k === 'w') { (this.xpQ ||= []).push([k, n, lv]); return; }
    const box = $('#xpbox') || (() => { const b = h('<div id="xpbox"></div>'); document.body.append(b); return b; })();
    if (n > 0) { const el = h(`<div class="xp"><span class="xi">${potSvg(k, 16)}</span>+${n} ${POTS[k]?.long || 'Erfahrung'}</div>`); box.append(el); setTimeout(() => el.remove(), 2400); } // Game.givePoints meldet n = 0: nur die Punkt-Karte
    if (lv) { if (this.w.focus) this.lvQ = ['pt', k]; else setTimeout(() => this.levelUp('pt', k), 900); }
    this.dock();
  },
  // Große Karte: Fähigkeitspunkt frei (pt) oder gelernt (sk) – wartet, solange der Spieler gerade etwas fokussiert
  levelUp(kind, v) { if (!this.g.has('skills')) return; if (kind === 'sk') skillCard(this, v); else pointCard(this, v); },
  milestone(title, sub, kicker = 'Meilenstein') {
    if (performance.now() < (this.msBusy || 0)) { (this.msQ ||= []).push([title, sub, kicker]); this.msPump(); return; } // nacheinander statt übereinander
    this.msBusy = performance.now() + 4140;
    document.getElementById('milestone')?.remove();
    const el = h(`<div id="milestone"><div class="t1 eyebrow tag">${esc(kicker)}</div><div class="t2">${esc(title)}</div>${sub ? `<div class="t3">${esc(sub)}</div>` : ''}</div>`);
    $('#notice-cards').append(el); setTimeout(() => el.remove(), 4140);
    this.audio?.fanfare();
    if (this.msQ?.length) this.msPump();
  },
  msPump() { if (this.msT) return; this.msT = setTimeout(() => { this.msT = null; const q = this.msQ?.shift(); if (q) this.milestone(...q); }, Math.max(150, (this.msBusy || 0) - performance.now() + 150)); },
  hint(text) { this.hintBase = text || ''; this.drawHint(); },
  drawHint() {
    const e = $('#hint'); if (!e) return;
    const place = this.hintKind === 'place', p = this.w.placing, info = p?.info;
    let text = this.hintBase, why = place ? this.placeWhyTxt : '';
    if (place) {
      const circuits = this.g.summary[this.w.facId]?.circuits, c = circuits?.[info?.ck];
      const watt = c ? Math.max(0, info.r * c.cap - c.watt) : 0;
      const powered = p?.def?.watt > 0 || watt > 0.01;
      const action = p?.carried ? T`Klick absetzen` : this.placeAgainTxt || T`Klick setzen`;
      text = `${action} · ${T`${K('rotate')} drehen`}`;
      if (!why && c && powered) {
        if (info.r >= 1) {
          const other = circuits.find(n => n !== c && !n.tripped && n.watt + watt < n.cap);
          why = other ? T`Kreis ${info.name} überlastet – stell ihn in Zone ${other.name}` :
            T`Kreis ${info.name} überlastet – erst etwas ausschalten`;
        } else if (c.tripped) why = T`Schalter ${info.name} raus`;
        else text = `${T`Kreis ${info.name} ${Math.round(info.r * 100)} %`} · ${text}`;
      }
    }
    e.classList.toggle('placement-hint', place);
    e.classList.toggle('hidden', !text && !why);
    const html = `${why ? `<b class="hint-why">${esc(why)}</b>${text ? ' · ' : ''}` : ''}${esc(text || '')}`;
    if (e.innerHTML !== html) e.innerHTML = html;
  },
  // Hinweis unten für Karte bzw. Platzieren – Tasten nach der Belegung (refreshKeys zeichnet neu)
  modeHint() { this.hint(this.hintKind === 'empire' ? `Ziehen = drehen · Rad = Zoom · ${K('map')} = zurück` : null); },
  goalProg(cur, tgt, kind, fid) {
    if (kind === 'fill' && fid) { const ci = this.capInfo(fid); return `<span class="cnt gfill" title="Für „voll“ zählen nur Plätze mit Geräten, die schürfen können – leere Gehäuse nicht">${this.livePlc(ci)} · ${ci.pw}</span>`; }
    if (kind === 'use') return `<span class="cnt">${Math.round(Math.min(cur, tgt) * 100)} / ${Math.round(tgt * 100)} %</span>`;
    return `<span class="cnt">${Math.round(Math.min(cur, tgt)).toLocaleString('de-DE')} / ${Math.round(tgt).toLocaleString('de-DE')}</span>`;
  },
};
