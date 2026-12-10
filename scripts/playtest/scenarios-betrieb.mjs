async function keller(t, trip = false) {
  await t.newGame('normal');
  t.note('Abkürzung: Keller freigeschaltet, drei Swarm S9 auf Kreis A, Zeit steht. Für den Ausfall ist der Schalter vorgewärmt.');
  const state = await t.hw((trip) => {
    const { game: g, ui } = window.__hw, s = g.s;
    g.readLetter('deniz'); g.readLetter('papa');
    s.day = Math.round(Date.UTC(2016, 6, 2) / 864e5);
    s.chapter = 1; s.feat = null; s.ev.open = null; s.ev.later = [];
    Object.assign(s.flags, { tutor: 0, miningStarted: true, opsGrace: 0, breakerIntro: true });
    if (!s.unlocked.includes('keller')) s.unlocked.push('keller');
    ui.tipps?.setOn(false); ui.closeModal(); ui.resume(); ui.setSpeed(0);
    const miners = [0.75, 1.75, 2.75].map((x) => g.addObject('keller', 's9', x, 1, 0, undefined, true));
    for (const o of miners) o.mode = 'on';
    miners[0].dust = 0.6; miners[0].hp = 35;
    g.dayUpdate(true); ui.switchSite('keller');
    const r = g.summary.keller.circuits[0].r;
    if (trip) { s.opsHours = 0; s.fac.keller.breakers[0].h = 0.9; g.opsStep(1); }
    ui.openUI();
    return { uid: miners[0].uid, r, tripped: g.summary.keller.circuits[0].tripped };
  }, trip);
  await t.wait(650);
  return state;
}

const alarm = (t) => t.page.locator('#alarm');
const box = (t) => t.page.locator('#modal .breakerbox');

export const SCENARIOS_BETRIEB = [
  {
    name: 'alarm-schalter', title: 'Gefallener Schalter meldet sich im HUD und lässt sich zurücklegen',
    async run(t) {
      const { uid, r, tripped } = await keller(t, true);
      t.check(r > 1.13 && tripped, 'Überlast und Ausfall kommen aus der Simulation');
      t.check(await alarm(t).isVisible() && /Schalter[\s\S]*Keller/.test(await alarm(t).innerText()), 'Alarm mit Schalter und Standort');
      await alarm(t).getByRole('button').click();
      t.check(await box(t).isVisible(), 'Alarm öffnet den Sicherungskasten');
      t.check(/zu viel/.test(await box(t).innerText()), 'Kasten zeigt die verbleibende Überlast');
      await t.hw((uid) => { const g = window.__hw.game; g.findObj(uid).mode = 'off'; g.dayUpdate(true); }, uid);
      await t.page.getByRole('button', { name: 'Schalter rein' }).click();
      t.check(await t.hw(() => !window.__hw.game.summary.keller.circuits[0].tripped), 'Schalter ist wieder drin');
      t.check(!await alarm(t).isVisible(), 'Alarm ist weg');
    },
  },
  {
    name: 'kasten-kreise', title: 'Kasten zeigt jeden Stromkreis und seine Auslastung',
    async run(t) {
      await t.page.setViewportSize({ width: 1366, height: 768 });
      await keller(t);
      await t.hw(() => window.__hw.ui.company());
      await t.page.getByRole('button', { name: 'Sicherungskasten · Keller', exact: true }).click();
      await t.wait(350);
      const result = await t.hw(() => {
        const modal = document.querySelector('#modal .modal-card'), b = modal.getBoundingClientRect();
        const circuits = window.__hw.game.facSummary('keller').circuits;
        const rows = [...modal.querySelectorAll('.breaker-list .breaker')];
        const inside = (r) => r.top >= b.top && r.bottom <= b.bottom && r.left >= b.left && r.right <= b.right;
        return { count: rows.length, expected: circuits.length,
          load: rows.every((e, i) => Math.abs(+e.querySelector('.load').style.getPropertyValue('--r') - circuits[i]?.r) < 1e-8),
          fits: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth && rows.every((e) => inside(e.getBoundingClientRect())) && modal.scrollHeight <= modal.clientHeight + 1 && modal.scrollWidth <= modal.clientWidth + 1 };
      });
      t.check(result.count === result.expected, `${result.count} Stromkreise, erwartet ${result.expected}`);
      t.check(result.load, 'Lastbalken entsprechen der Simulation');
      t.check(result.fits, 'Alle Zeilen bei 1366×768 vollständig sichtbar');
      await t.shot('kasten-kreise');
      await t.press('Escape');
      t.check(await t.hw(() => window.__hw.ui.modalKind === 'company'), 'Esc führt zurück zur Firma');
    },
  },
  {
    name: 'inspektor-zustand', title: 'Inspektor zeigt drei Messwerte und putzt das Gerät',
    async run(t) {
      const { uid } = await keller(t);
      await t.hw((uid) => window.__hw.ui.inspect(uid), uid);
      const insp = t.page.locator('#inspector');
      t.check(await insp.locator('.meter').count() === 3, 'Drei Meter für Einlass, Staub und Zustand');
      t.check(/Lüfter schleift/.test(await insp.innerText()), 'Schleifender Lüfter bei 35 Zustand');
      await insp.getByRole('button', { name: 'Sauber machen' }).click();
      t.check(await t.hw((uid) => window.__hw.game.findObj(uid).dust === 0, uid), 'Staub ist nach dem Putzen bei 0');
      t.check(!await insp.getByRole('button', { name: 'Sauber machen' }).count(), 'Putzknopf verschwindet');
      const fan = insp.locator('.betrieb-inspect [data-fan]');
      await t.hw((uid) => {
        const { game: g, ui } = window.__hw, o = g.findObj(uid);
        o.hp = 15; delete g.s.sk.known.lueftertausch; g.s.cash = 0;
        g.refreshOpsSites(['keller']); ui.inspectStats();
      }, uid);
      t.check(await fan.isVisible() && (await fan.innerText()) === 'Lüfterservice · 35 $', 'Auch ein instabiler Lüfter kann zum Service');
      await fan.click();
      t.check(await t.page.locator('#toasts .toast.bad').filter({ hasText: 'Nicht genug Geld.' }).isVisible(), 'Fehlendes Geld meldet der rote Toast');
      await t.hw(() => { window.__hw.game.s.cash = 50; });
      await fan.click();
      t.check(await t.hw(uid => {
        const g = window.__hw.game;
        return g.findObj(uid).hp === 70 && g.s.cash === 15;
      }, uid) && !(await fan.count()), 'Service kostet 35 $ und die Aktion verschwindet nach der Reparatur');
      await t.hw(uid => {
        const { game: g, ui } = window.__hw;
        g.findObj(uid).hp = 35; g.s.sk.known.lueftertausch = true;
        g.refreshOpsSites(['keller']); ui.inspectStats();
      }, uid);
      t.check(await fan.innerText() === 'Lüfter tauschen', 'Mit Fähigkeit bietet der Inspektor den eigenen Tausch an');
    },
  },
  {
    name: 'alarm-esc', title: 'Esc schließt den Sicherungskasten ohne Pause',
    async run(t) {
      await keller(t, true);
      await alarm(t).getByRole('button').click();
      t.check(await box(t).isVisible(), 'Sicherungskasten ist offen');
      await t.press('Escape');
      await t.wait(250);
      t.check(!await box(t).isVisible(), 'Esc schließt den Kasten');
      t.check(await t.hw(() => !window.__hw.ui.paused && document.getElementById('pause').classList.contains('hidden')), 'Spiel geht nicht in die Pause');
    },
  },
];
