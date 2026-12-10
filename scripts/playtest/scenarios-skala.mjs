const hud = ['#top .stat', '#rbox', '#sites .site.on', '#goals', '#keys', '#dock', '#prompt', '#alarm', '#toasts .toast',
  '#tipcard', '#objmark .om-in', '#msgmark svg', '#crosshair', '#clickhint', '#holdring'];

async function imBild(t, name, selektoren) {
  const draussen = await t.hw((selektoren) => selektoren.flatMap((s) => [...document.querySelectorAll(s)].flatMap((el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') return [];
    return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ? [s] : [];
  })), selektoren);
  t.check(!draussen.length, draussen.length ? `${name} ragt aus dem Bild: ${draussen.join(', ')}` : `${name} passt ins Bild`);
}

async function faktor(t, soll, text = 'Anzeigefaktor') {
  const ist = await t.hw(() => Number(getComputedStyle(document.documentElement).getPropertyValue('--ui-skala')));
  t.check(ist === soll, `${text}: ${ist} (erwartet ${soll})`);
}

async function keller(t) {
  await t.newGame('normal');
  t.note('Keller, Fähigkeiten und Swarm S9 für die Ansichten per Testhook vorbereitet.');
  const uid = await t.hw(() => {
    const { game: g, ui } = window.__hw, s = g.s;
    g.readLetter('deniz'); g.readLetter('papa');
    s.day = Math.round(Date.UTC(2017, 4, 3) / 864e5);
    s.chapter = 1; s.feat = null; s.ev.open = null; s.ev.later = []; s.cash = 25000;
    Object.assign(s.flags, { tutor: 0, miningStarted: true, breakerIntro: true });
    if (!s.unlocked.includes('keller')) s.unlocked.push('keller');
    ui.resume(); ui.setSpeed(0);
    const miner = g.addObject('keller', 's9', 1.25, 2.25, 0, undefined, true);
    miner.mode = 'on';
    g.dayUpdate(true); ui.switchSite('keller');
    return miner.uid;
  });
  await t.wait(650);
  await t.advance(300);
  return uid;
}

function hd(width, height, soll, minSchrift) {
  return {
    name: `skala-${height}`, title: `Die Anzeige wächst bei ${width} × ${height}`, viewport: { width, height }, quality: 'high',
    async run(t) {
      await imBild(t, 'Titelbild', ['#splash .logo-wrap', '#splash button', '#splash .disclaimer']);
      await t.shot('titel');
      const uid = await keller(t);
      await faktor(t, soll);
      const { px, canvas } = await t.hw(() => {
        const el = document.querySelector('#sites .site.on .caps .cp em');
        const leinwand = document.querySelector('#c'), c = leinwand.getBoundingClientRect();
        return { px: el?.getClientRects().length ? parseFloat(getComputedStyle(el).fontSize) * el.currentCSSZoom : 0,
          canvas: leinwand.currentCSSZoom === 1 && c.left === 0 && c.top === 0 && c.width === innerWidth && c.height === innerHeight };
      });
      t.check(px >= minSchrift, `HUD-Schrift unten links ${px.toFixed(1)} px (mindestens ${minSchrift} px)`);
      t.check(canvas, '3D-Leinwand füllt das Fenster');
      await imBild(t, 'HUD', hud);
      await t.shot('hud');

      await t.press('KeyM');
      const shop = t.page.locator('#mkwin .mkb-tab').filter({ hasText: 'Shop' });
      await shop.click();
      t.check(await shop.evaluate((el) => el.classList.contains('on')), 'Klick trifft den Reiter „Shop“');
      await imBild(t, 'Shop', [...hud, '#mkwin .mkw-card', '#mkwin .mkb-bar']);
      await t.wait(500); // Einblenden abwarten, sonst zeigt das Bild das halb durchsichtige Fenster
      await t.shot('shop');
      await t.page.click('#mkwin .mkb-x');

      await t.press('KeyT');
      const knoten = t.page.locator('.skn[data-sk="start"] .skn-c');
      await knoten.click();
      t.check(await t.hw(() => window.__hw.ui.skView.userPin && window.__hw.ui.skView.tip === 'start'), 'Klick trifft den Startknoten');
      await imBild(t, 'Fähigkeiten', [...hud, '.skt-card', '.skt-view', '.skt-tip']);
      if (height === 1440) {
        const layout = await t.hw(() => {
          const { ui } = window.__hw;
          const toast = ui.toast('Hobbykeller – Lindental', 'info location-toast', 3000);
          const rect = s => document.querySelector(s).getBoundingClientRect();
          const layout = {
            strip: rect('.skt-foot').top >= rect('.skt-view').bottom,
            locationHidden: !toast.checkVisibility(),
          };
          toast.remove();
          return layout;
        });
        t.check(layout.strip, 'Baum-Hinweise haben einen eigenen Streifen unter der Karte');
        t.check(layout.locationHidden, 'Ortsmeldung ist bei offenem Baum ausgeblendet');
      }
      await t.shot('baum');

      await t.hw((uid) => { const { ui } = window.__hw; ui.closeModal(); ui.openInspector(uid); }, uid);
      await t.page.locator('#inspector .insp-h').waitFor();
      await imBild(t, 'Gerätefenster', [...hud, '#inspector', '#inspector .insp-foot']);
      const glass = await t.page.locator('#inspector').evaluate(el => {
        const style = getComputedStyle(el), channels = style.backgroundColor.match(/[\d.]+/g).map(Number);
        return (channels[3] ?? 1) * Number(style.opacity);
      });
      t.check(glass >= .9, 'Gerätefenster ist schon beim Öffnen zu mindestens 90 % deckend');
      await t.shot('geraet');
      await t.hw(() => { const { ui } = window.__hw; ui.closeInspector(); ui.pause(true); });
      await t.page.locator('#pause-resume').waitFor();
      await imBild(t, 'Pause', ['.pause-card', '.pause-card button']);
      await t.shot('pause');
      await t.page.click('#pause-settings');
      await imBild(t, 'Einstellungen', ['.set-card', '.set-tabs', '.set-foot', '.set-skala']);
      await t.shot('einstellungen');
    },
  };
}

export const SCENARIOS_SKALA = [
  hd(1920, 1080, 1.4, 15),
  hd(2560, 1440, 1.9, 20),
  {
    name: 'skala-regler', title: 'Anzeigegröße gilt sofort und bleibt nach dem Neuladen',
    viewport: { width: 1920, height: 1080 },
    async run(t) {
      const regler = t.page.getByRole('combobox', { name: 'Größe der Anzeige' });
      await t.page.click('#btn-settings');
      t.check(await regler.inputValue() === '', '„Automatisch“ ist voreingestellt');
      await regler.selectOption('120');
      await faktor(t, 1.2, 'Sofort nach „120 %“');
      await t.reload();
      await faktor(t, 1.2, 'Nach dem Neuladen');
      await t.page.click('#btn-settings');
      t.check(await regler.inputValue() === '120', 'Regler zeigt weiter „120 %“');
      await regler.selectOption('');
      await faktor(t, 1.4, 'Wieder „Automatisch“');
      await t.page.setViewportSize({ width: 2560, height: 1440 });
      await t.page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--ui-skala') === '1.9');
      await faktor(t, 1.9, 'Nach Größenänderung');
    },
  },
  {
    name: 'skala-768', title: '1366 × 768 behält die bisherige Größe',
    viewport: { width: 1366, height: 768 },
    async run(t) {
      await t.newGame('normal');
      await faktor(t, 1);
      t.check(await t.hw(() => document.getElementById('top').currentCSSZoom === 1), 'HUD bleibt bei Originalgröße');
    },
  },
];
