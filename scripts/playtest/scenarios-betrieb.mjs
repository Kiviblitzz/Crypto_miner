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
  {
    name: 'hud-kreis-warnung', title: 'Strom im HUD warnt vor dem vollsten Kreis',
    async run(t) {
      const { r } = await keller(t);
      await t.hw(() => window.__hw.ui.resume());
      const load = t.page.locator('#sites .on .cp.circuit-load');
      t.check(Math.round(r * 100) === 141, 'Drei S9 lasten Kreis A zu 141 % aus');
      t.check(await load.isVisible() && (await load.innerText()).includes('Kreis A 141 %'), 'HUD nennt Kreis A und seine Last');
      t.check(await load.count() === 1 && await load.evaluate((el) => el.classList.contains('bad')), 'Bei 141 % ist die Anzeige rot');
      for (const [ratio, tone] of [[1.13, 'bad'], [1.12, 'warn'], [1, 'warn'], [0.99, 'ok']]) {
        await t.hw((ratio) => {
          const { game: g, ui } = window.__hw;
          g.summary.keller.circuits[0].r = ratio;
          ui.sites();
        }, ratio);
        t.check(await load.count() === 1 && await load.evaluate((el, tone) => el.classList.contains(tone), tone), `Bei ${ratio * 100} % hat die Anzeige die Klasse „${tone}“`);
      }
      await t.hw(() => {
        const { game: g, ui } = window.__hw;
        const c = g.summary.keller.circuits[0];
        g.s.fac.keller.breakers[0].tripped = true;
        c.r = 0; c.tripped = true;
        ui.sites();
      });
      t.check(await load.count() === 1 && await load.evaluate((el) => el.classList.contains('bad')), 'Bei gefallenem Schalter bleibt die Anzeige rot');
      await t.page.locator('#sites .on button').filter({ hasText: 'Schalter A raus' }).click();
      await box(t).getByRole('button', { name: 'Schalter rein' }).click();
      t.check((await box(t).innerText()).includes('Noch zu viel Last. Fällt gleich wieder.'), 'Der Kasten warnt nach dem Zurücklegen vor der verbliebenen Überlast');
    },
  },
  {
    name: 'alarm-hauptsicherung', title: 'Die Hauptsicherung meldet sich im HUD und im Kasten',
    async run(t) {
      await keller(t);
      await t.hw(() => {
        const { game: g, ui } = window.__hw;
        ui.resume();
        const o = g.addObject('keller', 's9', 5.25, 2.25, 0, undefined, true);
        o.mode = 'on';
        g.refreshOpsSites(['keller']);
      });
      t.check(await t.hw(() => {
        const sm = window.__hw.game.summary.keller;
        return sm.mainTrip && sm.circuits.every((c) => !c.tripped);
      }), 'Nur die Hauptsicherung ist raus');
      t.check(await alarm(t).isVisible() && /Hauptsicherung raus\s*·\s*Keller/.test(await alarm(t).innerText()), 'Alarm nennt die Hauptsicherung und den Ort');
      t.check(/Hauptsicherung raus/.test(await t.page.locator('#goals').innerText()), 'Zielzeile nutzt denselben Namen');
      t.check(await t.page.locator('#sites .on button').filter({ hasText: '! Hauptsicherung raus' }).isVisible(), 'Standort hat die rote Alarmmarke');
      if (await alarm(t).isVisible()) await alarm(t).getByRole('button').click();
      t.check(await box(t).isVisible() && /Hauptsicherung raus/.test(await box(t).innerText()), 'Alarm öffnet den Kasten mit derselben Wortwahl');
    },
  },
  {
    name: 'alarm-vorrang', title: 'Alarm, Lernkarte und Meilenstein haben eigene Plätze',
    viewport: { width: 1366, height: 768 },
    async run(t) {
      await keller(t, true);
      await t.hw(() => {
        const { ui } = window.__hw;
        ui.resume();
        ui.levelUp('sk', 'cold');
        ui.milestone('1 GH/s Hashrate', 'Deine Leistung wächst.');
      });
      await t.wait(450);
      const measure = (selectors) => t.hw((selectors) => {
        const rects = selectors.map((s) => document.querySelector(s)?.getBoundingClientRect());
        const visible = rects.every((r) => r?.width && r.height);
        const disjoint = visible && rects.every((a, i) => rects.slice(i + 1).every((b) =>
          a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));
        return { visible, disjoint };
      }, selectors);
      const cards = await measure(['#alarm', '#lvup.sklv', '#milestone']);
      const icon = await measure(['#alarm', '#lvup .lv-ic']);
      t.check(cards.visible, 'Alarm, „Gelernt“ und Meilenstein sind gleichzeitig sichtbar');
      t.check(cards.disjoint && icon.disjoint, 'Alarm und Karten schneiden sich nicht');
      await t.hw(() => {
        const { ui } = window.__hw;
        ui.toggleBuild();
        ui.toast('Mietkeller · Bei den Eltern', 'info', 4000);
      });
      await t.wait(300);
      const shop = await measure(['#alarm', '#toasts .toast:last-child', '#mkwin .mkb-bar']);
      t.check(shop.visible && shop.disjoint, 'Alarm und Ortsmeldung liegen frei über der Shop-Kopfzeile');
    },
  },
  {
    name: 'alarm-bremse', title: 'Zeitraffer zeigt den Bremsgrund und pausiert Wiederholungen',
    async run(t) {
      const { uid } = await keller(t, true);
      const heat = (hour) => t.hw(({ uid, hour }) => {
        const { game: g, ui } = window.__hw;
        const s = g.s;
        s.flags.noBrake = false;
        s.opsHours = hour;
        ui.setSpeed(5);
        g.startIncident('hot', 'keller', uid);
        const reason = document.querySelector('#alarm').innerText;
        g.finishIncident('hot', 'keller', uid);
        const speed = s.speed;
        ui.setSpeed(0);
        return { speed, reason };
      }, { uid, hour });
      const first = await heat(1);
      t.check(first.speed === 3 && /Swarm S9 zu heiß\s*· Keller/.test(first.reason), 'Beim Bremsen steht die konkrete Ursache vor dem offenen Schalteralarm');
      t.check((await heat(6.99)).speed === 5, 'Derselbe Grund am selben Gerät bremst innerhalb von sechs Spielstunden kein zweites Mal');
      t.check((await heat(7)).speed === 3, 'Nach sechs Spielstunden darf dieselbe Ursache wieder bremsen');
      await alarm(t).getByRole('button').click();
      t.check(await t.hw((uid) => window.__hw.ui.inspUid === uid, uid), 'Der Bremsalarm öffnet das betroffene Gerät');
    },
  },
  {
    name: 'inspektor-passt', title: '„Verkaufen“ bleibt nach „Umstecken“ ganz sichtbar',
    viewport: { width: 1366, height: 768 },
    async run(t) {
      const { uid } = await keller(t);
      await t.hw((uid) => {
        const { game: g, ui } = window.__hw;
        for (const x of [4.25, 5.25]) g.addObject('keller', 's9', x, 2.25, 0, undefined, true).mode = 'on';
        g.refreshOpsSites(['keller']);
        ui.openInspector(uid);
      }, uid);
      const panel = t.page.locator('#inspector');
      await panel.getByRole('button', { name: 'Umstecken', exact: true }).click();
      t.check(await panel.getByRole('button', { name: /Kreis B/ }).isVisible(), 'Die Auswahl zum Umstecken ist offen');
      t.check(/Hauptsicherung raus/.test(await panel.innerText()) && !/läuft rund/.test(await panel.innerText()), 'Die Zustandsanzeige widerspricht dem Stromausfall nicht');
      t.check(await t.hw(() => {
        const panel = document.querySelector('#inspector'), bounds = panel.getBoundingClientRect();
        const button = [...panel.querySelectorAll('button')].find((b) => b.textContent.startsWith('Verkaufen'));
        const r = button?.getBoundingClientRect();
        return r && bounds.top >= 0 && bounds.bottom <= innerHeight && r.top >= bounds.top &&
          r.bottom <= bounds.bottom && document.elementFromPoint(r.left + r.width / 2, r.bottom - 3)?.closest('button') === button;
      }), 'Fenster und Verkaufsbutton passen bei 1366×768 vollständig ins Bild');
    },
  },
  {
    name: 'geraet-ausschalten', title: 'Gerät im Inspektor aus- und wieder einschalten',
    async run(t) {
      const { uid } = await keller(t);
      await t.hw((uid) => window.__hw.ui.openInspector(uid), uid);
      const panel = t.page.locator('#inspector'), off = panel.getByRole('button', { name: 'Ausschalten', exact: true });
      t.check(await off.isVisible(), 'Das laufende Gerät hat einen Knopf zum Ausschalten');
      if (!await off.isVisible()) return;
      await off.click();
      const state = () => t.hw((uid) => {
        const { game: g } = window.__hw;
        return { mode: g.findObj(uid).mode, watt: g.summary.keller.per.get(uid).watt };
      }, uid);
      const stopped = await state();
      t.check(stopped.mode === 'off' && stopped.watt === 0, 'Das Gerät ist aus und zieht keinen Strom');
      await panel.getByRole('button', { name: 'Einschalten', exact: true }).click();
      const running = await state();
      t.check(running.mode === 'on' && running.watt > 0, 'Das Gerät läuft wieder');
    },
  },
];
