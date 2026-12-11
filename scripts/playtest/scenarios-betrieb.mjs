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

async function kalterKeller(t) {
  const { uid } = await keller(t);
  await t.hw(() => {
    const { game: g, ui } = window.__hw, s = g.s, f = s.fac.keller;
    f.power = 1;
    f.objects.filter((o) => o.type === 's9').forEach((o, i) => {
      Object.assign(o, { x: 1.25 + 2 * i, z: 2.25, mode: 'off', dust: 0, hp: 100 });
    });
    s.mods.push({ key: 'cool', fac: 'keller', mult: 0.8, until: s.day + 1 });
    s.opsHours = 12; s.frac = 0.5;
    ui.resume();
    g.dayUpdate(true, false);
  });
  return uid;
}

const s9Schalten = (t, mode) => t.hw((mode) => {
  const g = window.__hw.game;
  for (const o of g.s.fac.keller.objects) if (o.type === 's9') o.mode = mode;
  g.dayUpdate(true);
}, mode);

export const SCENARIOS_BETRIEB = [
  {
    name: 'hud-oben-ruhig', title: 'Tageskosten bleiben bei unveränderter Last ruhig',
    viewport: { width: 1366, height: 768 },
    async run(t) {
      await keller(t);
      const read = () => t.hw(() => {
        const stats = [...document.querySelectorAll('#top .stats > .stat')].filter(el => el.checkVisibility());
        const bottom = Math.max(...stats.map(el => el.getBoundingClientRect().bottom));
        const row = document.querySelector('#st-profit'), value = row.querySelector('.v');
        return { rows: stats.map(el => el.id), gap: document.querySelector('#goals').getBoundingClientRect().top - bottom,
          value: value?.textContent.trim(), text: row.innerText,
          oneLine: row.querySelector('.cost-row')?.getClientRects().length === 1 &&
            Math.abs(row.querySelector('.cost-label').getBoundingClientRect().top -
              (row.querySelector('.bill-due')?.getBoundingClientRect().top ?? -100)) < 2 };
      });
      await t.hw(() => {
        const { game: g, ui } = window.__hw;
        g.s.day = Math.round(Date.UTC(2017, 3, 28) / 864e5);
        g.s.frac = 7 / 24; g.s.opsHours = 7;
        g.dayUpdate(true); ui.resume(); ui.top(); ui.goals();
      });
      const before = await read();
      t.check(/^st-cash st-profit( st-wallet)?$/.test(before.rows.join(' ')) && before.gap >= 10, `Höchstens drei Zeilen mit mindestens 10 px Abstand zum Ziel (${before.rows.join(' ')} · ${before.gap} px)`);
      t.check(before.oneLine && /\/ Tag.*Abrechnung in 3 Tagen/.test(before.text) && /^[+−][\d.]+(?:,\d+)? \$$/.test(before.value), 'Tageswert und Abrechnung stehen in einer Zeile');
      await t.page.locator('#st-profit').hover();
      const costs = t.page.locator('#hudtip:not(.hidden) .ht-r > span');
      const labels = await costs.allTextContents();
      t.check(labels.includes('Miete') && labels.includes('Strom'), 'Der Tooltip schlüsselt Miete und Strom auf');
      await t.hw(() => {
        const { game: g, ui } = window.__hw;
        g.s.frac += 0.5 / 24; g.s.opsHours += 0.5; ui.top();
      });
      t.check((await read()).value === before.value, 'Die halbe Spielstunde bei gleicher Last ändert die Tageszahl nicht');
      await t.hw(() => {
        const { game: g, ui } = window.__hw;
        g.facObjects('keller').find(o => o.type === 's9').mode = 'off';
        g.dayUpdate(true); ui.top();
      });
      t.check((await read()).value !== before.value, 'Die Tageszahl übernimmt die neue Last');
    },
  },
  {
    name: 'aufstellen-ueberlast', title: 'Aufstellen warnt vor Überlast und nennt eine freie Zone',
    viewport: { width: 1366, height: 768 },
    async run(t) {
      await keller(t);
      await t.hw(() => {
        const { game: g, ui } = window.__hw;
        g.removeObject(g.facObjects('keller').filter(o => o.type === 's9').at(-1).uid);
        ui.resume();
      });
      const pose = (type, x) => t.hw(({ type, x }) => {
        const { world: w } = window.__hw;
        w.player.setPose(x, 3.65, 0, -.76);
        w.scene.updateMatrixWorld(true);
        if (w.placing?.type !== type) w.startPlacement(type);
      }, { type, x });
      const hint = t.page.locator('#hint');
      await pose('s9', 2.25); await t.advance(100);
      t.check(/^Kreis A überlastet.*Zone B/.test(await hint.innerText()), 'Kreis A warnt vorne und nennt Zone B');
      t.check(await hint.locator('.hint-why').count() === 1, 'Überlast ist als Warnung markiert');
      const oneLine = () => hint.evaluate(el => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const rects = [...range.getClientRects()];
        return rects.length > 0 && Math.max(...rects.map(r => r.bottom)) - Math.min(...rects.map(r => r.top)) < 22
          && el.getBoundingClientRect().right <= innerWidth && el.scrollWidth <= el.clientWidth;
      });
      t.check(await oneLine(), 'Warnung passt in eine Zeile');
      await pose('s9', 5.25); await t.advance(100);
      t.check(/^Kreis B \d+ % · Klick setzen · R drehen$/.test(await hint.innerText()), 'Zone B zeigt ihre Last und die zwei Tasten');
      await t.press('KeyX');
      await pose('vorhang', 5.25); await t.advance(100);
      t.check(!/Kreis/.test(await hint.innerText()) && await oneLine(), 'Vorhang braucht keinen Stromkreis');
    },
  },
  {
    name: 'inspektor-alles-sichtbar', title: 'Alle Bedienelemente passen bei 1366 × 768 in den Inspektor',
    viewport: { width: 1366, height: 768 },
    async run(t) {
      const { uid } = await keller(t);
      await t.hw(uid => window.__hw.ui.openInspector(uid), uid);
      const panel = t.page.locator('#inspector');
      const plug = panel.getByRole('button', { name: 'Umstecken', exact: true });
      const coins = panel.locator('#insp-coin');
      const summary = coins.locator('summary');
      await plug.waitFor();
      await t.wait(300);
      const clipped = (selector) => panel.evaluate((el, selector) => {
        const inside = el.getBoundingClientRect();
        return [...el.querySelectorAll(selector)].filter(b => {
          if (b.closest('details:not([open])') && !b.matches('summary')) return false;
          if (!b.checkVisibility({ visibilityProperty: true })) return false;
          const r = b.getBoundingClientRect();
          const x = r.left + r.width / 2, y = r.top + r.height / 2;
          return r.top < inside.top || r.bottom > inside.bottom || r.left < inside.left || r.right > inside.right ||
            ![[x, r.top + 2], [x, r.bottom - 2], [r.left + 2, y], [r.right - 2, y]]
              .every(([px, py]) => b.contains(document.elementFromPoint(px, py)));
        }).map(b => b.textContent.trim());
      }, selector);
      t.check(await summary.isVisible(), 'Coin-Auswahl vorhanden');
      for (const [phase, expanded] of [['Vor Umstecken', false], ['Nach Umstecken', true]]) {
        if (expanded) {
          await plug.click();
          t.check(await panel.getByRole('button', { name: /^Kreis B/ }).isVisible(), 'Umstecken zeigt Kreis B');
        }
        const closed = await clipped('button, summary, select');
        t.check(!closed.length, `${phase} verdeckt: ${closed.join(', ') || 'nichts'}`);
        await summary.click();
        await t.hw(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
        const options = coins.locator('.insp-options button');
        const labels = await options.allTextContents();
        const covered = await clipped('#insp-coin summary, #insp-coin .insp-options button, .insp-foot button');
        t.check(await coins.getAttribute('open') !== null && labels.some(label => /Auto \(profitabelster Coin\)/.test(label)) &&
          labels.some(label => /Bitcoin \(BTC\)/.test(label)) && labels.length === await options.filter({ visible: true }).count() &&
          !covered.length, `${phase}, Coin-Liste offen – verdeckt: ${covered.join(', ') || 'nichts'}`);
        await t.shot(expanded ? 'coin-nach-umstecken' : 'coin-vor-umstecken');
        await t.page.keyboard.press('Escape');
      }
    },
  },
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
      await t.page.setViewportSize({ width: 1340, height: 756 });
      await keller(t);
      await t.hw(() => window.__hw.ui.company());
      const frames = await t.hw(() => {
        const { ui } = window.__hw;
        const modal = document.querySelector('#modal .modal-card');
        const rect = () => [modal.offsetLeft, modal.offsetTop, modal.offsetWidth, modal.offsetHeight];
        const company = rect();
        ui.ranking();
        const logbook = rect();
        ui.company();
        return { company, logbook };
      });
      t.check(frames.company.every((value, i) => value === frames.logbook[i]), 'Bude und Logbuch teilen Größe und Position');
      const tab = (name) => t.page.getByRole('tab', { name, exact: true });
      for (const name of ['Überblick', 'Kosten', 'Ausbauten']) {
        await tab(name).click();
        t.check(await t.hw(() => {
          const card = document.querySelector('#modal .bude-card');
          const pane = card.querySelector('[role="tabpanel"]:not([hidden])');
          return !!pane && card.scrollWidth <= card.clientWidth + 1 && pane.scrollWidth <= pane.clientWidth + 1;
        }), '„' + name + '“ passt bei 1340×756 ohne waagrechtes Scrollen');
      }
      for (const [fac, label, expected] of [['kinder', 'Wohnung', 1], ['keller', 'Keller', 6]]) {
        if (fac === 'keller') await t.hw(() => {
          const { game: g } = window.__hw;
          g.s.fac.keller.power = 2;
          g.dayUpdate(true);
        });
        await t.page.getByRole('button', { name: 'Sicherungskasten · ' + label, exact: true }).click();
        await t.wait(350);
        const result = await t.hw((id) => {
          const modal = document.querySelector('#modal .modal-card'), b = modal.getBoundingClientRect();
          const circuits = window.__hw.game.facSummary(id).circuits;
          const list = modal.querySelector('.breaker-list'), grid = list.getBoundingClientRect();
          const rows = [...list.querySelectorAll('.breaker')];
          const bounds = rows.map((row) => row.getBoundingClientRect());
          const inside = (r) => r.top >= b.top && r.bottom <= b.bottom && r.left >= b.left && r.right <= b.right;
          const head = modal.querySelector('.breakerbox > .modal-head').getBoundingClientRect();
          const button = modal.querySelector(':scope > .modal-x'), close = button.getBoundingClientRect();
          const cap = button.querySelector('kbd');
          return {
            count: rows.length,
            header: Math.abs(head.top - b.top) < 1 && Math.abs(head.left - b.left) < 1 && Math.abs(head.right - b.right) < 1 &&
              close.left >= head.left && close.right <= head.right && close.top >= head.top - 1 && close.bottom <= head.bottom + 1 &&
              Math.abs(close.top + close.height / 2 - head.top - head.height / 2) < 1 &&
              cap?.textContent === 'Esc' && button.contains(document.elementFromPoint(close.x + close.width / 2, close.y + close.height / 2)),
            load: rows.every((row, i) => {
              const load = row.querySelector('.load');
              return Math.abs(+load.style.getPropertyValue('--r') - circuits[i]?.r) < 1e-8 &&
                Math.abs(parseFloat(load.firstElementChild.style.width) - Math.min(1, circuits[i]?.r) * 100) < 0.001;
            }),
            fit: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth &&
              bounds.every(inside) && modal.scrollHeight <= modal.clientHeight + 1 && modal.scrollWidth <= modal.clientWidth + 1,
            fill: bounds.length && bounds.every((r) => Math.abs(r.top - bounds[0].top) < 1) &&
              Math.abs(bounds.at(-1).right - grid.right) < 1,
          };
        }, fac);
        t.check(result.count === expected && result.load, label + ' zeigt alle ' + expected + ' Stromkreise mit der Last aus der Simulation');
        t.check(result.fit && result.fill, label + ' füllt die Kachelreihe bei 1340×756 ohne Überlauf');
        t.check(result.header, label + ' hat eine bündige Kopfzeile mit Esc-Knopf im Band');
        await t.shot('kasten-' + expected + '-kreise');
        await t.press('Escape');
        t.check(await tab('Ausbauten').getAttribute('aria-selected') === 'true', 'Esc führt zurück zu den Ausbauten');
      }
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
      await t.page.keyboard.down('Escape');
      await t.wait(650);
      await t.page.keyboard.down('Escape'); // Playwright sendet das zweite keydown mit repeat.
      await t.page.keyboard.up('Escape');
      await t.wait(250);
      t.check(!await box(t).isVisible(), 'Esc schließt den Kasten');
      t.check(await t.hw(() => !window.__hw.ui.paused && document.getElementById('pause').classList.contains('hidden')), 'Spiel geht nicht in die Pause');
    },
  },
  {
    name: 'hud-kreis-warnung', title: 'Strom im HUD warnt vor dem vollsten Kreis',
    async run(t) {
      const { uid, r } = await keller(t);
      await t.hw(() => window.__hw.ui.resume());
      const load = t.page.locator('#sites .on .cp.circuit-load');
      t.check(Math.round(r * 100) === 141, 'Drei S9 lasten Kreis A zu 141 % aus');
      t.check(await load.isVisible() && (await load.innerText()).includes('Kreis A 141 %'), 'HUD nennt Kreis A und seine Last');
      t.check(await load.count() === 1 && await load.evaluate((el) => el.classList.contains('bad')), 'Bei 141 % ist die Anzeige rot');
      await t.hw((uid) => window.__hw.ui.openInspector(uid), uid);
      const kreis = t.page.locator('#inspector .inspect-circuit');
      for (const [ratio, tone] of [[1.13, 'bad'], [1.12, 'warn'], [1, 'warn'], [0.99, 'ok'], [0.5, 'ok'], [0.49, null]]) {
        await t.hw((ratio) => {
          const { game: g, ui } = window.__hw;
          g.summary.keller.circuits[0].r = ratio;
          ui.sites(); ui.inspectStats();
        }, ratio);
        if (tone) t.check(await load.count() === 1 && await load.evaluate((el, tone) => el.classList.contains(tone), tone), `Bei ${ratio * 100} % hat die Anzeige die Klasse „${tone}“`);
        else t.check(await load.count() === 0, 'Unter 50 % steht kein Kreis im HUD');
        const color = (loc) => loc.evaluate(el => getComputedStyle(el).color);
        if (tone === 'warn' || tone === 'bad')
          t.check(await color(kreis) === await color(load), `Bei ${Math.round(ratio * 100)} % hat das Gerätefenster dieselbe Warnfarbe wie das HUD`);
        else t.check(await kreis.evaluate(el => el.classList.contains('ok')), 'Die Kreiszeile im Gerätefenster ist neutral');
      }
      await t.hw(() => window.__hw.ui.resume());
      await t.hw(() => {
        const { game: g, ui } = window.__hw;
        const c = g.summary.keller.circuits[0];
        g.s.fac.keller.breakers[0].tripped = true;
        c.r = 0; c.tripped = true;
        g.summary.keller.circuits[1].r = 0.47;
        ui.sites();
      });
      t.check(await load.innerText() === 'Schalter A raus' && await load.evaluate(el => el.classList.contains('bad')), 'Der gefallene Schalter A steht in Rot im HUD');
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
      t.check(await t.page.locator('#sites .on button').filter({ hasText: 'Hauptsicherung raus' }).isVisible(), 'Standort hat die rote Alarmmarke');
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
      const shop = await measure(['#alarm', '#toasts .toast:last-child', '#dock', '#mkwin .mkb-bar']);
      t.check(shop.visible && shop.disjoint, 'Alarm und Meldung überschneiden weder Dock noch Shop-Kopfzeile');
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
    viewport: { width: 1340, height: 756 },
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
        const hud = ['#dock', '#rbox'].map((selector) => document.querySelector(selector)).filter((el) => el.checkVisibility());
        const hudFree = hud.every((el) => bounds.top > el.getBoundingClientRect().bottom);
        const modesFirst = panel.querySelector('.insp-h').nextElementSibling.matches('.insp-modes');
        return r && hudFree && modesFirst && panel.querySelectorAll('.btn.primary').length <= 1 && bounds.top >= 0 && bounds.bottom <= innerHeight && r.top >= bounds.top &&
          r.bottom <= bounds.bottom && document.elementFromPoint(r.left + r.width / 2, r.bottom - 3)?.closest('button') === button;
      }), 'Inspektor liegt unter Dock und Datum, Betriebsart steht oben und der Verkaufsbutton bleibt im Bild');
    },
  },
  {
    name: 'geraet-ausschalten', title: 'Gerät im Inspektor aus- und wieder einschalten',
    async run(t) {
      const { uid } = await keller(t);
      await t.hw((uid) => window.__hw.ui.openInspector(uid), uid);
      const panel = t.page.locator('#inspector'), off = panel.getByRole('button', { name: 'Aus', exact: true });
      t.check(await off.isVisible(), 'Das laufende Gerät lässt sich auf Aus stellen');
      if (!await off.isVisible()) return;
      await off.click();
      const state = () => t.hw((uid) => {
        const { game: g } = window.__hw;
        return { mode: g.findObj(uid).mode, watt: g.summary.keller.per.get(uid).watt };
      }, uid);
      const stopped = await state();
      t.check(stopped.mode === 'off' && stopped.watt === 0, 'Das Gerät ist aus und zieht keinen Strom');
      await panel.getByRole('button', { name: 'Immer an', exact: true }).click();
      const running = await state();
      t.check(running.mode === 'on' && running.watt > 0, 'Das Gerät läuft wieder');
      const coins = panel.locator('#insp-coin');
      await coins.locator('summary').click();
      await t.page.keyboard.press('Escape');
      t.check(await panel.isVisible() && !await panel.locator('#insp-coin[open]').count(), 'Esc schließt nur die Coin-Auswahl');
      await coins.locator('summary').click();
      await coins.getByRole('button', { name: /Bitcoin \(BTC\)/ }).click();
      t.check(await t.hw((id) => window.__hw.game.findObj(id).coin === 'BTC', uid) &&
        await coins.locator('summary').innerText() === 'Bitcoin (BTC)', 'Coin aus der Liste wählen übernimmt und schließt die Auswahl');
    },
  },
  {
    name: 'hud-temp-richtung', title: 'Standort zeigt Aufheizen und Abkühlen mit ruhigen Ziffern',
    async run(t) {
      await kalterKeller(t);
      const read = () => t.hw(() => {
        const sm = window.__hw.game.summary.keller;
        const row = document.querySelector('#sites .on .site-temp');
        return { text: row.innerText, now: Math.round(sm.temp), target: Math.round(sm.tempTarget),
          width: row.getBoundingClientRect().width, hot: !!row.querySelector('.temp-arrow.hot') };
      });
      t.check(/^[\d−-]+ °C$/.test((await read()).text), 'Im Gleichgewicht steht nur die Ist-Temperatur');
      await t.hw(() => window.__hw.ui.setSpeed(2));
      await s9Schalten(t, 'on');
      await t.advance(1000 / 3); // 20 Spielsekunden bei 60×
      await t.wait(250);
      const first = await read();
      t.check(first.text === `${first.now} °C ↑ ${first.target}` && first.hot, 'Nach 20 Spielsekunden steht das heiße Ziel rechts vom Aufwärtspfeil');
      await t.advance(1500); // Erst genug Restwärme für mehr als 1,5 K Abstand sammeln.
      await t.wait(250);
      const second = await read();
      t.check(second.now > first.now && second.text === `${second.now} °C ↑ ${second.target}` &&
        Math.abs(second.width - first.width) < 0.5, 'Die Ziffern ändern sich, die Breite bleibt gleich');
      await s9Schalten(t, 'off');
      await t.advance(1000 / 3);
      await t.wait(250);
      const cooling = await read();
      t.check(cooling.text === `${cooling.now} °C ↓ ${cooling.target}` && !cooling.hot, 'Beim Abkühlen zeigt der neutrale Pfeil nach unten');
      t.check(!await t.page.locator('#sites .on .circuit-load').count(), 'Ohne Last steht kein Kreis im HUD');
      t.check(await t.hw(() => {
        const cash = document.querySelector('#st-cash'), board = cash.closest('.stats');
        const values = ['#st-cash .cv', '#st-profit .cost-value', '#st-wallet .wv'].map(sel => board.querySelector(sel));
        const channels = color => color.match(/[\d.]+/g).map(Number);
        const luminance = ([r, g, b]) => [r, g, b].map(c => c / 255)
          .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
          .reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
        const [r, g, b, alpha = 1] = channels(getComputedStyle(board).backgroundColor);
        // Eine weiße Wand ist der ungünstigste Untergrund für die hellen Zahlen.
        const background = luminance([r, g, b].map(c => c * alpha + 255 * (1 - alpha)));
        const bounds = board.getBoundingClientRect();
        return values.every(value => {
          if (!value?.textContent.trim() || !value.checkVisibility({ visibilityProperty: true })) return false;
          const rect = value.getBoundingClientRect();
          return rect.left >= bounds.left && rect.right <= bounds.right && rect.top >= bounds.top && rect.bottom <= bounds.bottom &&
            (luminance(channels(getComputedStyle(value).color)) + .05) / (background + .05) >= 4.5;
        });
      }), 'Kontostand, Tageswert und Coin-Bestand sind auf der dunklen Tafel lesbar');
    },
  },
  {
    name: 'alarm-hitzepause', title: 'Vier S9 heizen kalt an und pausieren bei 38 °C',
    async run(t) {
      await kalterKeller(t);
      const setup = await t.hw(() => {
        const { game: g, world: w, ui } = window.__hw, s = g.s, f = s.fac.keller;
        s.day = Math.round(Date.UTC(2017, 3, 28) / 864e5);
        s.opsHours = 7; s.frac = 7 / 24;
        s.mods = s.mods.filter(m => m.key !== 'cool' || m.fac !== 'keller');
        g.refreshOpsSites(['keller'], null);
        const cold = g.summary.keller.temp;
        ui.setSpeed(2);
        for (const [i, x] of [1.25, 2.25, 3.25, 5.25].entries()) {
          const o = f.objects[i] || g.addObject('keller', 's9', x, 2.25, 0, null, true);
          Object.assign(o, { x, mode: 'auto' });
        }
        g.refreshOpsSites(['keller']); w.syncObjects();
        const sm = g.summary.keller;
        const target = sm.tempTarget;
        sm.tempTarget = 44; ui.sites();
        const warningBelow46 = document.querySelector('#alarm').innerText.includes('2 Geräte pausieren bald');
        sm.tempTarget = target; ui.sites();
        return { cold, running: [...sm.per.values()].filter(a => a.watt > 0).length,
          uid: [...sm.per].find(([, a]) => a.willPause)?.[0], warningBelow46 };
      });
      const line = alarm(t).getByRole('button');
      t.check(setup.cold < 20 && setup.running === 4 && !!setup.uid, 'Im kalten Keller laufen alle vier S9');
      t.check(setup.warningBelow46, 'Hitzepause wird auch unter der Abschaltschwelle von 46 °C angekündigt');
      t.check(await line.isVisible() && (await alarm(t).innerText()).includes('Keller wird zu heiß · 2 Geräte pausieren bald'), 'Alarmzeile warnt vor zwei Hitzepausen');
      await t.hw((uid) => window.__hw.ui.openInspector(uid), setup.uid);
      t.check(await t.page.locator('#inspector .heat-pause-soon').innerText() === 'Pausiert bald: Raum wird zu heiß', 'Gerätefenster zeigt die Vorwarnung');
      const stopped = await t.hw(() => {
        const { game: g, world: w, ui } = window.__hw;
        ui.resume();
        let threshold;
        g.on('incident', (e) => { if (e.kind === 'heatPause') threshold = g.summary.keller.temp; });
        for (let i = 0; i < 60 && threshold == null; i++) g.opsStep(1 / 60);
        w.updateStatus(); ui.sites();
        const sm = g.summary.keller, uids = [...sm.per].filter(([, a]) => a.units.some(u => u.heatHeld > 0)).map(([uid]) => uid);
        return { threshold, uids, badges: uids.filter(uid => {
          const sprite = w.entries.get(uid)?.sprite;
          return sprite?.visible && sprite.material.map === w.icons.sleep;
        }).length };
      });
      t.check(stopped.threshold >= 38 && stopped.threshold < 38.05 && stopped.uids.length === 2, 'Zwei Geräte pausieren beim Erreichen von 38 °C');
      t.check(stopped.badges === 2, 'Beide pausierten Geräte zeigen Zz');
      t.check(await line.isVisible() && (await alarm(t).innerText()).includes('Keller zu heiß · 2 Geräte pausiert'), 'Alarmzeile meldet die beiden Hitzepausen');
      if (await line.isVisible()) await line.click();
      t.check(stopped.uids.includes(await t.hw(() => window.__hw.ui.inspUid)), 'Alarm öffnet ein pausiertes Gerät');
    },
  },
  {
    name: 'alarm-heizt-auf', title: 'Hitzealarm warnt vor der Abschaltung und bremst auf Wunsch',
    async run(t) {
      await kalterKeller(t);
      await s9Schalten(t, 'on');
      const state = await t.hw(() => {
        const g = window.__hw.game, sm = g.summary.keller;
        const devices = [...sm.per].filter(([, a]) => a.watt > 0 && a.units.length);
        const [uid] = devices.reduce((a, b) => b[1].tDev > a[1].tDev ? b : a);
        return { uid, target: Math.round(sm.tempTarget), running: devices.length === 3 && !g.s.inc.some((e) => e.kind === 'hot') };
      });
      const line = alarm(t).getByRole('button');
      t.check(state.running && await line.isVisible() && (await alarm(t).locator('.alarm-text').innerText()).replace(/\s+/g, ' ') === `Keller heizt auf ${state.target} °C`, 'Eine Warnung, während alle drei S9 noch laufen');
      const speeds = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s;
        s.flags.noBrake = true; ui.setSpeed(5);
        const off = s.speed;
        s.flags.noBrake = false; ui.setSpeed(5);
        const on = s.speed;
        ui.setSpeed(5);
        const repeat = s.speed;
        ui.setSpeed(0);
        return { off, on, repeat };
      });
      t.check(speeds.off === 5 && speeds.on === 3 && speeds.repeat === 5, 'Die Warnung beachtet die Einstellung und die Sperre gegen Wiederholungen');
      if (await line.isVisible()) await line.click();
      t.check(await t.hw(() => window.__hw.ui.inspUid) === state.uid, 'Der Alarm öffnet das heißeste laufende Gerät');
      await s9Schalten(t, 'off');
      t.check(!await alarm(t).isVisible(), 'Nach dem Ausschalten verschwindet auch eine angeheftete Warnung');
    },
  },
  {
    name: 'inspektor-temp-richtung', title: 'Inspektor zeigt die Richtung am Einlass',
    async run(t) {
      const uid = await kalterKeller(t);
      await t.hw((uid) => window.__hw.ui.openInspector(uid), uid);
      const read = () => t.hw((uid) => {
        const a = window.__hw.game.summary.keller.per.get(uid);
        const meter = document.querySelector('#inspector .betrieb-meters .meter');
        const text = meter.innerText.replace(/\s+/g, ' ');
        return { text, now: Math.round(a.tIn), target: Math.round(a.tInTarget),
          fits: meter.querySelector('b').scrollWidth <= meter.clientWidth };
      }, uid);
      const stable = await read();
      t.check(!/[↑↓]/.test(stable.text), 'Im Gleichgewicht bleibt der Pfeil aus');
      await t.hw(() => window.__hw.ui.setSpeed(2));
      await s9Schalten(t, 'on');
      await t.advance(6000);
      await t.wait(250);
      const heat = await read();
      t.check(heat.text === `Einlass ${heat.now} °C ↑ ${heat.target}` && heat.fits, 'Einlass und Ziel passen in dieselbe Temperaturzeile');
      await s9Schalten(t, 'off');
      const cool = await read();
      t.check(cool.text === `Einlass ${cool.now} °C ↓ ${cool.target}` && cool.fits, 'Am ausgeschalteten Gerät bleibt der fallende Einlass sichtbar');
    },
  },
  {
    name: 'morgenkarte-ertrag', title: 'Morgenkarte zeigt den BTC-Zuwachs nach einer Nacht mit Überlast',
    async run(t) {
      await keller(t);
      const before = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s;
        s.mods.push({ key: 'cool', fac: 'keller', mult: 4, until: s.day + 2 });
        g.refreshOpsSites(['keller'], null);
        s.frac = 23 / 24; s.opsHours = 23;
        s.payoutCold = true; // Alte Börsennachrichten aus dem Datumssprung ändern die Gutschrift nicht.
        ui.setMorning(true);
        const c = g.summary.keller.circuits[0];
        const state = { btc: g.coinsHeld('BTC') + g.pendingToday('BTC'), overloaded: c.r > 1.13 && !c.tripped };
        ui.useProp({ action: 'sleep' });
        return state;
      });
      t.check(before.overloaded, 'Kreis A ist zu Schlafbeginn überlastet und noch eingeschaltet');
      const card = t.page.locator('#morning');
      await card.waitFor({ timeout: 10000 });
      await t.wait(350);
      const amount = await card.locator('.hc-coin').textContent();
      const shown = Number(amount.replace(/\./g, '').replace(',', '.').trim());
      const after = await t.hw(() => {
        const g = window.__hw.game, s = g.s;
        const hours = s.opsHours;
        g.opsStep(s.frac * 24 - hours, true);
        const trip = s.inc.find(e => e.kind === 'breaker' && e.fac === 'keller' && e.ck === 0 && e.day === s.day);
        return { btc: g.coinsHeld('BTC') + g.pendingToday('BTC'), hours, tripHour: trip?.hour, wakeHour: s.frac * 24 };
      });
      const expected = after.btc - before.btc;
      t.check(after.tripHour > 0 && after.tripHour < after.wakeHour, 'Kreis A fällt zwischen Mitternacht und Aufwachen aus');
      t.check(Math.abs(after.hours - after.wakeHour) < 1e-9, 'Die Betriebsuhr steht beim Anzeigen der Karte schon auf der Weckzeit');
      t.check(expected >= 0.00001 && Math.abs(shown - expected) <= expected * 0.01,
        `Morgenkarte ₿ ${shown}, tatsächlicher Zuwachs ₿ ${expected}`);
    },
  },
  {
    name: 'morgenkarte-schlafen', title: 'Am Bett bleibt nur „E weiter“, auch nach 16 Sekunden',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Abends direkt vor der Matratze, ohne Anlernen. Beide E-Drücke gehen über die Spielsteuerung.');
      const aim = (bed) => t.hw((bed) => {
        const w = window.__hw.world;
        const [x, y, z] = w.room.props.find((p) => p.action === 'sleep').c;
        w.player.setPose(x + 1.3, z, bed ? Math.PI / 2 : -Math.PI / 2, Math.atan2(y - 1.62, 1.3));
      }, bed);
      await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s;
        g.readLetter('deniz'); g.readLetter('papa');
        for (const k of Object.keys(s.loose || {})) g.pickUp(k);
        s.feat = null; s.flags.tutor = 0; s.flags.miningStarted = true;
        s.frac = 21 / 24; s.opsHours = 21;
        ui.tipps.setOn(false); ui.setMorning(true); ui.resume(); ui.setSpeed(0);
      });
      await aim(true);
      await t.advance(200);
      const card = t.page.locator('#morning');
      const prompt = t.page.locator('#prompt');
      t.check(await prompt.isVisible() && /Schlafen/.test(await prompt.innerText()), 'Am Bett ist „E Schlafen“ vor dem Schlafen sichtbar');
      await t.page.keyboard.press('KeyE');
      await card.waitFor({ timeout: 10000 });
      t.check(!await prompt.isVisible(), 'Bei offener Morgenkarte ist der Benutzen-Hinweis ausgeblendet');
      await t.advance(1100);
      t.check(!await prompt.isVisible(), 'Auch nach dem Neuzeichnen bleibt der Benutzen-Hinweis ausgeblendet');
      await t.wait(16000);
      t.check(await card.isVisible(), 'Die Morgenkarte ist nach 16 Sekunden Echtzeit noch sichtbar');
      await t.page.keyboard.press('KeyE');
      t.check(!await t.page.locator('#morning:not(.out)').isVisible(), 'E schließt die Morgenkarte');
      t.check(!await prompt.isVisible() || !/Schlafen/.test(await prompt.innerText()), 'Der Bett-Hinweis bleibt beim Schließen ausgeblendet');
      const stayedAwake = await t.hw(() => !window.__hw.ui.sleeping && !document.querySelector('#sleepfx') && !document.querySelector('#toasts')?.textContent.includes('Noch nicht müde'));
      t.check(stayedAwake, 'E löst weder erneutes Schlafen noch den Hinweis „Noch nicht müde“ aus');
      await card.waitFor({ state: 'detached' });
      await aim(false);
      await t.advance(200);
      await aim(true);
      await t.advance(200);
      t.check(await prompt.isVisible() && /Schlafen/.test(await prompt.innerText()), 'Beim erneuten Anvisieren des Betts erscheint der Hinweis wieder');
    },
  },
];
