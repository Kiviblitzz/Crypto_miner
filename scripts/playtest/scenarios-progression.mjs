import { TREE } from '../../src/data/skills.js';

async function stand(t, site) {
  await t.newGame('normal');
  await t.hw(site => {
    const { game: g, ui } = window.__hw, s = g.s;
    g.readLetter('deniz'); g.readLetter('papa');
    s.chapter = { keller: 1, werkstatt: 2, halle: 3 }[site];
    s.unlocked = ['kinder', 'keller', 'werkstatt', 'halle'].slice(0, s.chapter + 1);
    s.day = Math.round(Date.UTC(site === 'keller' ? 2011 : 2016, 0, 8) / 864e5);
    s.opsHours = 0; s.frac = 0; s.cash = 100000; s.feat = null; s.ev.open = null;
    Object.assign(s.flags, { tutor: 0, sk2: 1, cpuStart: 0, miningStarted: true });
    ui.tipps?.setOn(false); ui.closeModal(); ui.resume();
    g.dayUpdate(true); ui.switchSite(site); ui.setSpeed(0); ui.openUI();
  }, site);
}

export const SCENARIOS_PROGRESSION = [
  {
    name: 'shop-kein-sprung', title: 'Bestellen bleibt auch nach zwei Klicks an derselben Stelle',
    viewport: { width: 1366, height: 768 },
    async run(t) {
      await stand(t, 'keller');
      await t.hw(() => {
        const { game: g, ui } = window.__hw;
        g.s.day = Math.round(Date.UTC(2017, 3, 28) / 864e5);
        g.s.flags.parcels = true;
        g.dayUpdate(true); ui.openShop();
      });
      const cats = t.page.locator('#mkwin #build .cats');
      const miners = cats.locator('[data-cat="asic"]');
      await miners.click();
      const buy = t.page.locator('#mkwin #build .items[data-cat="asic"] [data-id="s9"] .place');
      await buy.waitFor();
      await buy.evaluate(el => el.scrollIntoView({ block: 'center' }));
      await buy.click({ trial: true });
      t.check(/^Bestellen · /.test(await buy.innerText()), 'Der Swarm S9 ist im Paket-Shop bestellbar');
      const first = await buy.boundingBox();
      const count = () => t.hw(() => window.__hw.game.s.orders.flatMap(o => o.items).filter(i => i.type === 's9').length);
      const before = await count();
      const x = first.x + first.width / 2, y = first.y + first.height / 2;
      for (let i = 1; i <= 2; i++) {
        t.check(await buy.evaluate((el, [x, y]) => el.contains(document.elementFromPoint(x, y)), [x, y]),
          `Der feste Mauspunkt trifft den Bestellknopf vor Klick ${i}`);
        await t.page.mouse.click(x, y);
        const next = await buy.boundingBox();
        t.check(next && Math.abs(first.x - next.x) <= 2 && Math.abs(first.y - next.y) <= 2, `Position nach Bestellung ${i} weicht höchstens 2 px ab`);
        t.check(await count() === before + i, `Klick ${i} bestellt denselben Miner`);
      }
      const tabBefore = await miners.boundingBox();
      await cats.locator('button:not([data-cat="asic"])').first().click();
      const tabAfter = await miners.boundingBox();
      t.check(Math.abs(tabBefore.x - tabAfter.x) <= 2 && Math.abs(tabBefore.y - tabAfter.y) <= 2,
        'Beim Wechsel der Rubrik bleibt der Miner-Reiter an derselben Stelle');
      await miners.click();
      t.check(await buy.isVisible(), 'Zurück bei den Minern ist der Swarm S9 noch bestellbar');
    },
  },
  {
    name: 'shop-nur-verfuegbar', title: 'Der Shop blendet gesperrte Artikel und leere Kategorien aus',
    async run(t) {
      await stand(t, 'halle');
      await t.hw(() => window.__hw.ui.openShop());
      const cats = t.page.locator('#build .cats button');
      t.check(!/Betrieb|Roboter/.test((await cats.allTextContents()).join(' ')), 'Reiter mit ausschließlich gesperrten Artikeln fehlen');
      for (let i = 0; i < await cats.count(); i++) {
        await cats.nth(i).click();
        t.check(!await t.page.locator('#build .item.sk-locked').count(), 'Der Reiter zeigt keine gesperrten Artikel');
      }
      await t.hw(() => {
        const { game: g, ui } = window.__hw;
        g.givePoints(2); g.startLearn('lastwaechter'); ui.build(true);
      });
      await t.page.locator('#build .cats').getByRole('button', { name: /Betrieb/ }).click();
      t.check(await t.page.locator('#build [data-id="lastwaechter"]').isVisible(), 'Der gelernte Artikel erscheint');
      t.check(!await t.page.locator('#build .item.sk-locked, #build [data-id="vorhang"]').count(), 'Der Vorhang bleibt verborgen');
    },
  },
  {
    name: 'baum-betrieb', title: 'Der Betrieb im Fähigkeitenbaum bei 1366 × 768',
    viewport: { width: 1366, height: 768 },
    async run(t) {
      await stand(t, 'halle');
      t.note('Halle und Robis USB-Stick sind freigeschaltet. Druckluft ist bereits gelernt.');
      await t.hw(() => {
        const { game: g, ui } = window.__hw;
        g.learnSkill('robo_usb', 'msg'); g.givePoints(8); g.startLearn('druckluft'); ui.skills();
      });
      const box = t.page.locator('.skt-view');
      const ids = ['druckluft', 'lueftertausch', 'lastwaechter', 'kaltgang', 'robo_putzt', 'robo_schalter'];
      const bounds = await box.evaluate((view, ids) => {
        const rect = view.getBoundingClientRect(), nodes = [...view.querySelectorAll('.skn-c')];
        const target = ids.map(id => view.querySelector(`[data-sk="${id}"] .skn-c`)?.getBoundingClientRect()).filter(Boolean);
        const label = [...view.querySelectorAll('.skt-lane')].find(el => el.textContent === 'Betrieb');
        if (label) target.push(label.getBoundingClientRect());
        const circles = nodes.map(el => el.getBoundingClientRect());
        const clear = circles.every((a, i) => circles.slice(i + 1).every(b =>
          Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2) >= (a.width + b.width) / 2));
        return { count: target.length, clear, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2,
          cx: (Math.min(...target.map(r => r.left)) + Math.max(...target.map(r => r.right))) / 2,
          cy: (Math.min(...target.map(r => r.top)) + Math.max(...target.map(r => r.bottom))) / 2 };
      }, ids);
      t.check(bounds.count === 7, 'Astname und alle sechs Handgriffe stehen im Baum');
      t.check(bounds.clear, 'Die sichtbaren Knotenkreise überlappen sich nicht');
      if (bounds.count === 7) {
        await t.page.mouse.move(bounds.x, bounds.y); await t.page.mouse.down();
        await t.page.mouse.move(2 * bounds.x - bounds.cx, 2 * bounds.y - bounds.cy, { steps: 6 }); await t.page.mouse.up();
        const inside = await box.evaluate((view, ids) => {
          const v = view.getBoundingClientRect();
          return ids.every(id => {
            const r = view.querySelector(`[data-sk="${id}"]`).getBoundingClientRect();
            return r.left >= v.left && r.right <= v.right && r.top >= v.top && r.bottom <= v.bottom;
          });
        }, ids);
        t.check(inside, 'Alle Betriebsknoten passen gemeinsam ins Fenster');
      }
      await t.shot('betrieb');
    },
  },
  {
    name: 'lastwaechter-kaufen', title: 'Lastwächter im Shop kaufen und einen überlasteten Kreis sichern',
    async run(t) {
      await stand(t, 'werkstatt');
      const before = await t.hw(() => {
        const { game: g, ui } = window.__hw;
        g.givePoints(2); g.startLearn('lastwaechter');
        for (const z of [2, 3, 4]) g.addObject('werkstatt', 's19', 1, z, 0, null, true).mode = 'on';
        g.dayUpdate(true); ui.openShop();
        return { cash: g.s.cash, r: g.summary.werkstatt.circuits[0].r };
      });
      t.check(before.r > 1.13, 'Kreis A ist überlastet');
      await t.page.locator('.cats').getByRole('button', { name: /Betrieb/ }).click();
      const card = t.page.locator('[data-id="lastwaechter"][data-price]');
      const cost = Number(await card.getAttribute('data-price'));
      await card.getByRole('button', { name: /Platzieren/ }).click();
      const result = await t.hw(() => {
        const { world: w, game: g } = window.__hw, p = w.placing;
        if (p?.type !== 'lastwaechter') return null;
        const spot = g.freeSpot(w.facId, p.def);
        if (!spot || w.placeReason(p.def, spot.x, spot.z, spot.rot)) return null;
        Object.assign(p, spot, { valid: true }); w.confirmPlacement();
        g.opsStep(6); const sm = g.summary.werkstatt;
        return { cash: g.s.cash, on: g.s.fac.werkstatt.lastw, r: sm.circuits[0].r,
          shed: [...sm.per.values()].some(a => a.watt === 0 && a.note.includes('Lastwächter')),
          trips: g.s.stats.incidents?.breaker || 0 };
      });
      t.check(result?.on && result.cash === before.cash - cost, 'Aufstellen bezahlt den Shoppreis und aktiviert den Wächter');
      t.check(result?.shed && result.r <= 1.13 && result.trips === 0, 'Ein Miner pausiert, der Schalter hält sechs Stunden');
    },
  },
  {
    name: 'bonusziel-woche', title: 'Nach sieben Tagen meldet sich der Wochenbonus',
    async run(t) {
      await stand(t, 'keller');
      const state = await t.hw(() => {
        const g = window.__hw.game;
        for (let i = 0; i < 6; i++) g.advanceDay();
        const six = g.s.streak.b2schalter, early = !!g.s.bonus.b2schalter;
        g.advanceDay();
        return { six, early, day: g.s.day, paid: g.s.bonus.b2schalter };
      });
      t.check(state.six === 6 && !state.early && state.day === state.paid, 'Die siebte Tagesabrechnung löst den Bonus aus');
      const msg = t.page.locator('#toasts .toast, #milestone').filter({ hasText: 'Eine Woche ohne gefallenen Schalter' });
      t.check(await msg.first().isVisible(), 'Die Bonusmeldung erscheint auf dem Bildschirm');
      await t.shot('wochenbonus');
    },
  },
  {
    name: 'baum-symbole', title: 'Alle Fähigkeiten im Baum tragen ein eigenes Symbol',
    async run(t) {
      await stand(t, 'halle');
      const symbole = await t.hw((ids) => {
        const { game: g, ui } = window.__hw;
        for (const id of ids) g.s.sk.known[id] = g.s.day;
        ui.skills();
        return [...document.querySelectorAll('.skn-sym')].map(e => e.textContent.trim());
      }, TREE.map(({ id }) => id));
      t.check(symbole.length === TREE.length - 2 + 1, `${symbole.length} Knoten sichtbar, Robis drei Stufen stehen gemeinsam`);
      t.check(symbole.every(s => s && s !== '•') && new Set(symbole).size === symbole.length, 'Jeder sichtbare Knoten trägt ein eigenes Symbol');
      await t.shot('symbole');
    },
  },
  {
    name: 'baum-karte-frei', title: 'Detailkarte lässt den Knoten und seine Nachbarn frei',
    viewport: { width: 1366, height: 768 },
    async run(t) {
      await stand(t, 'halle');
      await t.hw(() => {
        const { game: g, ui } = window.__hw;
        g.givePoints(8); g.startLearn('druckluft'); g.learnSkill('image', 'msg'); ui.skills();
      });
      const id = 'robo_putzt';
      await t.page.locator(`[data-sk="${id}"] .skn-c`).click();
      const layout = await t.hw((id) => {
        const { L, view } = window.__hw.ui.skTree;
        const n = L.N[id], card = document.querySelector('.skt-tip').getBoundingClientRect();
        const box = view.getBoundingClientRect();
        const nodes = [id, ...n.par, ...n.kids].map(key => view.querySelector(`[data-sk="${key}"]`)).filter(Boolean);
        const frei = nodes.every(node => {
          const r = node.getBoundingClientRect();
          return r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom &&
            (r.right <= card.left || r.left >= card.right || r.bottom <= card.top || r.top >= card.bottom);
        });
        const hint = document.querySelector('.skt-tip .tp-act');
        return { frei, anzahl: nodes.length, hint: hint.textContent, button: !!hint.querySelector('button') };
      }, id);
      t.check(layout.anzahl >= 3 && layout.frei, 'Knoten und direkte Nachbarn liegen vollständig im Bild neben der Karte');
      t.check(/Erst.*Robi: USB-Stick.*lernen/.test(layout.hint) && !layout.button, 'Robis Voraussetzung ist als Hinweis lesbar');
      await t.shot('karte-frei');
      await t.press('Escape');
      t.check(await t.page.locator('.skt-tip').isHidden() && await t.page.locator('.skt-view').isVisible(), 'Einmal Esc schließt die Detailkarte');
      await t.press('Escape');
      t.check(await t.page.locator('.skt-view').isHidden(), 'Erst der nächste Druck schließt den Baum');
    },
  },
  {
    name: 'shop-betrieb', title: 'Lastwächter und Kaltgang-Vorhang stehen unter Betrieb',
    async run(t) {
      await stand(t, 'halle');
      await t.hw(() => {
        const { game: g, ui } = window.__hw;
        g.givePoints(4); g.startLearn('lastwaechter'); g.startLearn('kaltgang'); ui.openShop();
      });
      const cats = t.page.locator('.cats');
      await cats.getByRole('button', { name: /Kühlung/ }).click();
      const teile = t.page.locator('.items').locator('[data-id="lastwaechter"], [data-id="vorhang"]');
      t.check(await teile.count() === 0, 'Kühlung enthält weder Lastwächter noch Vorhang');
      await cats.getByRole('button', { name: /Betrieb/ }).click();
      t.check(await teile.count() === 2, 'Beide Teile sind im Reiter Betrieb verfügbar');
      await t.shot('shop-betrieb');
    },
  },
];
