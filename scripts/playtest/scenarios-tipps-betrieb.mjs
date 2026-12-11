const betrieb = ['kreise', 'schalter', 'kreisvoll', 'einlass', 'staub', 'luefter', 'instabil', 'abschaltung', 'bremse', 'schonfrist', 'ducken', 'tragen'];

async function keller(t, trip = false) {
  await t.newGame('normal');
  t.note('Abkürzung: Keller ohne Anlernen. Für den Schaltertest stehen drei laufende S9 am selben Kreis, für den Staubtest einer mit 60 % Staub.');
  return t.hw((trip) => {
    const { game: g, ui } = window.__hw, s = g.s;
    g.readLetter('deniz'); g.readLetter('papa');
    s.day = Math.round(Date.UTC(2016, 6, 2) / 864e5);
    s.chapter = 1; s.feat = null; s.ev.open = null; s.ev.later = [];
    Object.assign(s.flags, { tutor: 0, miningStarted: true, opsGrace: 0, breakerIntro: true });
    if (!s.unlocked.includes('keller')) s.unlocked.push('keller');
    ui.closeModal(); ui.resume(); ui.setSpeed(0);
    const miners = (trip ? [0.75, 1.75, 2.75] : [0.75]).map((x) => g.addObject('keller', 's9', x, 1, 0, undefined, true));
    for (const o of miners) o.mode = 'on';
    if (!trip) miners[0].dust = 0.6;
    g.dayUpdate(true); ui.switchSite('keller');
    if (trip) { s.opsHours = 0; s.fac.keller.breakers[0].h = 0.9; g.opsStep(1); }
    return { uid: miners[0].uid, tripped: g.summary.keller.circuits[0].tripped };
  }, trip);
}

export const SCENARIOS_TIPPS_BETRIEB = [
  {
    name: 'tipp-schalter', title: 'Schalter im Keller löst genau einmal die Tipp-Karte aus',
    async run(t) {
      const { uid, tripped } = await keller(t, true);
      t.check(tripped, 'Kreis A ist durch die Betriebssimulation gefallen');
      const card = t.page.locator('#tipcard[data-tip="schalter"]:not(.out)');
      await card.waitFor({ timeout: 20000 });
      t.check(await card.locator('.tc-t').innerText() === 'Schalter', 'Karte „Schalter“ erscheint');
      await t.shot('schalter');
      await t.press('Enter');
      await t.page.locator('#alarm').getByRole('button').click();
      await t.hw((uid) => { const g = window.__hw.game; g.findObj(uid).mode = 'off'; g.dayUpdate(true); }, uid);
      await t.page.getByRole('button', { name: 'Schalter rein' }).click();
      t.check(await t.hw(() => {
        const g = window.__hw.game;
        return !g.summary.keller.circuits[0].tripped && g.s.tipps.did.resetBreaker === 1;
      }), 'Schalter liegt zurück, Handgriff ist gemerkt');
      await t.press('Escape');
      const retrip = await t.hw((uid) => {
        const { game: g, ui } = window.__hw;
        g.findObj(uid).mode = 'on'; g.dayUpdate(true); g.opsStep(2);
        ui.tipps.lastEnd = -1e9; // Abstand zur ersten Karte für diesen Test überspringen.
        return g.summary.keller.circuits[0].tripped;
      }, uid);
      t.check(retrip, 'Der Kreis ist erneut gefallen');
      await t.wait(2500);
      t.check(await card.count() === 0, 'Nach dem Zurücklegen kommt die Schalterkarte nicht wieder');
    },
  },
  {
    name: 'tipp-staub', title: 'Staubkarte nennt die aktuell belegte Benutzen-Taste',
    async run(t) {
      await keller(t);
      const card = t.page.locator('#tipcard[data-tip="staub"]:not(.out)');
      await card.waitFor({ timeout: 20000 });
      const taste = await t.hw(() => {
        const k = document.createElement('template');
        k.innerHTML = window.__hw.ui.tipps.ctx().k('use');
        return k.content.textContent;
      });
      t.check(await card.locator('.tc-b kbd').innerText() === taste, `Staubkarte nennt die Benutzen-Taste (${taste})`);
      t.check(/halte/.test(await card.locator('.tc-b').innerText()), 'Karte erklärt den langen Handgriff');
      await t.shot('staub');
    },
  },
  {
    name: 'tipp-hilfe-betrieb', title: 'Pause → Hilfe zeigt die Betriebstipps vollständig bei 1366×768',
    viewport: { width: 1366, height: 768 },
    async run(t) {
      await keller(t);
      t.note('Abkürzung: Betriebstipps im Spielstand als gesehen markiert.');
      const ids = await t.hw((ids) => {
        const { game: g, ui } = window.__hw, c = ui.tipps.ctx();
        const seen = ui.tipps.st().seen;
        for (const id of ids) seen[id] = g.s.day;
        return ids.filter((id) => id !== 'tragen' || c.taste('carry'));
      }, betrieb);
      const help = t.page.locator('#pause-help');
      for (let i = 0; i < 3 && !await help.isVisible(); i++) { await t.press('Escape'); await t.wait(450); }
      await help.click();
      t.check(await t.page.locator('#hl-tab-keys').evaluate((b) => document.activeElement === b && b.getAttribute('aria-selected') === 'true'), 'Hilfe öffnet den Reiter „Tasten“ mit Fokus');
      await t.page.keyboard.press('ArrowRight');
      t.check(await t.page.locator('#hl-tab-tips').evaluate((b) => document.activeElement === b && b.getAttribute('aria-selected') === 'true'), 'Pfeil wechselt zum Reiter „Tipps“');
      await t.wait(250);
      const layout = await t.hw((ids) => {
        const dialog = document.querySelector('#hilfe .hl-card'), body = dialog.querySelector('.hl-body');
        const box = dialog.getBoundingClientRect(), viewport = body.getBoundingClientRect();
        const rows = [...body.querySelectorAll('.hl-tip')];
        const visible = rows.filter((row) => {
          row.scrollIntoView({ block: 'nearest' });
          const r = row.getBoundingClientRect(), p = row.querySelector('p');
          return r.top >= viewport.top - 1 && r.bottom <= viewport.bottom + 1 &&
            r.left >= viewport.left - 1 && r.right <= viewport.right + 1 &&
            p.scrollHeight <= p.clientHeight + 1 && p.scrollWidth <= p.clientWidth + 1 && !!p.textContent.trim();
        }).map((row) => row.dataset.tip);
        body.scrollTop = 0;
        return { missing: ids.filter((id) => !visible.includes(id)), carry: rows.some((row) => row.dataset.tip === 'tragen'),
          fits: box.top >= 0 && box.bottom <= innerHeight && box.left >= 0 && box.right <= innerWidth && body.scrollWidth <= body.clientWidth + 1 };
      }, ids);
      t.check(layout.fits, 'Hilfefenster liegt vollständig im Bild');
      t.check(!layout.missing.length, `${ids.length} Betriebstipps vollständig lesbar${layout.missing.length ? `, fehlen: ${layout.missing.join(', ')}` : ''}`);
      t.check(layout.carry === ids.includes('tragen'), 'Tragen steht bei verfügbarer Aktion in der Hilfe');
      await t.shot('hilfe-betrieb');
      await t.page.keyboard.press('Tab');
      await t.page.keyboard.press('Tab');
      const schalter = t.page.locator('#hl-tips .set-tg');
      t.check(await schalter.evaluate((b) => document.activeElement === b), 'Tipps-Schalter ist per Tab erreichbar');
      const an = await schalter.getAttribute('aria-checked');
      await t.page.keyboard.press('Enter');
      t.check(await schalter.getAttribute('aria-checked') !== an, 'Enter schaltet Tipps um');
      t.check(await schalter.evaluate((b) => document.activeElement === b), 'Fokus bleibt nach dem Umschalten am Schalter');
    },
  },
  {
    name: 'tipp-kreis-vorher', title: 'Stromkreis am Limit erscheint vor dem Fall des Schalters',
    async run(t) {
      await keller(t);
      const auslastung = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s;
        ui.tipps.setOn(true);
        ui.tipps.startAt = performance.now();
        s.day = Math.round(Date.UTC(2020, 0, 8) / 864e5);
        const alt = s.fac.keller.objects.find(o => o.type === 's9');
        alt.mode = 'off';
        for (const [type, x] of [['m20', 0.75], ['fpga1', 1.75], ['mobileac', 5]]) {
          g.addObject('keller', type, x, 2, 0, undefined, true).mode = 'on';
        }
        g.dayUpdate(true);
        return Math.round(g.summary.keller.circuits[0].r * 100);
      });
      t.check(auslastung > 100 && auslastung < 125, `Kreis A ist zu ${auslastung} % ausgelastet`);
      // Die Neu-Karte für das FPGA-Board blendet das Spiel selbst aus.
      await t.page.locator('#jumpcard:not(.out)').waitFor({ state: 'hidden', timeout: 15000 });
      await t.hw(() => {
        const { ui } = window.__hw;
        ui.tipps.startAt = -1e9; // Wartezeit nach Spielstart überspringen, Tipp normal prüfen.
        ui.tipps.tick();
      });
      const card = t.page.locator('#tipcard[data-tip="kreisvoll"]:not(.out)');
      t.check(await card.isVisible() && await t.hw(() => !window.__hw.game.summary.keller.circuits[0].tripped),
        'Die Warnung erscheint beim ersten Prüfen und bei eingelegtem Schalter');
      await t.shot('kreis-vorher');
      t.check(await t.hw(() => {
        const g = window.__hw.game;
        g.opsStep(6);
        return g.summary.keller.circuits[0].tripped;
      }), 'Bei anhaltender Überlast fällt der Schalter später');
    },
  },
];
