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

async function skalaWaehlen(t, wert) {
  await t.page.click('#settings .set-skala');
  await t.page.click(`#settings .set-select:has(.set-skala) .set-option[data-value="${wert}"]`);
}

async function escHalten(t, pruefung, text) {
  const { keyboard } = t.page;
  await keyboard.down('Escape');
  try {
    await keyboard.down('Escape');
    await t.wait(750);
    t.check(await pruefung(), text);
  } finally {
    await keyboard.up('Escape');
  }
  await t.advance(50);
  t.check(await pruefung(), `${text} – auch nach dem Loslassen`);
}

async function skalaListe(t, halten = false) {
  const regler = t.page.locator('#settings .set-skala');
  await regler.click();
  const geo = await t.hw(() => {
    const knopf = document.querySelector('#settings .set-skala');
    const list = knopf.parentElement.querySelector('.set-options');
    const r = list.getBoundingClientRect(), k = knopf.getBoundingClientRect();
    const f = document.querySelector('#settings .set-foot').getBoundingClientRect();
    const erste = list.firstElementChild.getBoundingClientRect();
    const trifft = (x, y) => list.contains(document.elementFromPoint(x, y));
    const frei = (r.bottom < k.top || r.top > k.bottom) && r.top >= 0 && r.bottom <= f.top + 1
      && r.left >= 0 && r.right <= innerWidth && trifft(r.left + r.width / 2, Math.max(r.top, erste.top) + 10);
    list.scrollTop = list.scrollHeight;
    const letzte = list.lastElementChild.getBoundingClientRect();
    return { frei, scrollt: list.scrollTop > 0 && trifft(letzte.left + letzte.width / 2, letzte.bottom - 8) };
  });
  t.check(geo.frei && geo.scrollt, 'Auswahlliste liegt neben dem Knopf im Fenster und scrollt bis 200 %');
  const geschlossen = () => regler.evaluate(b => b.checkVisibility() && document.activeElement === b && !b.parentElement.open);
  if (halten) await escHalten(t, geschlossen, 'Gehaltenes Esc schließt nur die Auswahlliste und fokussiert den Knopf');
  else {
    await t.press('Escape');
    t.check(await geschlossen(), 'Erstes Esc schließt die Liste und fokussiert den Knopf');
  }
}

async function innenScrollt(t, name, inhalt, fuss) {
  const passt = await t.hw(([inhalt, fuss]) => {
    const box = document.querySelector(inhalt), foot = document.querySelector(fuss);
    const vorher = foot.getBoundingClientRect();
    box.scrollTop = box.scrollHeight;
    const danach = foot.getBoundingClientRect();
    return box.clientHeight > 0 && box.scrollTop > 0 && box.scrollWidth <= box.clientWidth + 1
      && vorher.top === danach.top && danach.top >= 0 && danach.bottom <= innerHeight;
  }, [inhalt, fuss]);
  t.check(passt, `${name} scrollt innen, der Fuß bleibt im Bild`);
}

const fokus = (t, selector) => t.hw((s) => document.activeElement.matches(s)
  && document.activeElement.matches(':focus-visible, .menue-fokus'), selector);

async function pauseOeffnen(t) {
  await t.hw(() => window.__hw.ui.escSoft()); // Tipp oder Morgenkarte gehört vor die Pause.
  await t.press('Escape');
  await t.page.locator('#pause-resume').waitFor();
  t.check(await t.hw(() => window.__hw.ui.paused && !document.pointerLockElement), 'Esc öffnet die Pause und gibt die Maus frei');
}

async function hauptknopf(t, selector) {
  const anzahl = await t.page.locator(`${selector} .btn.primary:visible`).count();
  t.check(anzahl === 1, `${selector} hat einen sichtbaren Hauptknopf (${anzahl})`);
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
      await t.hw(() => window.__hw.ui.resume());
      await pauseOeffnen(t);
      await imBild(t, 'Pause', ['.pause-card', '.pause-card button']);
      await t.shot('pause');
      await t.page.click('#pause-settings');
      await imBild(t, 'Einstellungen', ['.set-card', '.set-tabs', '.set-foot', '.set-skala']);
      await t.shot('einstellungen');
      await t.press('Escape');
      await t.page.click('#pause-save');
      await imBild(t, 'Speichern', ['#svwin .sv-card', '#svwin .sv-h', '#svwin .sv-body']);
      await t.shot('spielstaende');
      await t.press('Escape');
      await t.page.click('#pause-help');
      await imBild(t, 'Hilfe', ['#hilfe .hl-card', '#hilfe .hl-tabs', '#hilfe .set-foot']);
      await t.shot('hilfe');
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
      const regler = t.page.locator('#settings .set-skala');
      await t.page.click('#btn-settings');
      t.check(await regler.innerText() === 'Automatisch', '„Automatisch“ ist voreingestellt');
      await skalaWaehlen(t, 120);
      await faktor(t, 1.2, 'Sofort nach „120 %“');
      await t.reload();
      await faktor(t, 1.2, 'Nach dem Neuladen');
      await t.page.click('#btn-settings');
      t.check(await regler.innerText() === '120 %', 'Auswahl zeigt weiter „120 %“');
      await skalaWaehlen(t, '');
      await faktor(t, 1.4, 'Wieder „Automatisch“');
      await t.page.setViewportSize({ width: 2560, height: 1440 });
      await t.page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--ui-skala') === '1.9');
      await faktor(t, 1.9, 'Nach Größenänderung');
    },
  },
  {
    name: 'skala-menues-200', title: 'Menüs bei 200 % mit Tastatur und Scrollen',
    viewport: { width: 1920, height: 1080 },
    async run(t) {
      const { keyboard } = t.page;
      t.check(await fokus(t, '#splash .btn.primary'), 'Hauptmenü startet mit sichtbarem Fokus');
      await hauptknopf(t, '#splash');
      await keyboard.press('ArrowDown');
      t.check(await fokus(t, '#btn-settings'), 'Pfeil führt zu „Einstellungen“');
      await keyboard.press('Enter');
      t.check(await fokus(t, '#settings .set-tab.on'), 'Einstellungen starten am aktiven Reiter');
      await skalaWaehlen(t, 200);
      await faktor(t, 2);

      await t.page.locator('#settings .set-tab[data-t="gfx"]').focus();
      await keyboard.press('ArrowDown');
      t.check(await fokus(t, '#settings .set-tab[data-t="snd"].on'), 'Pfeil wechselt zum Ton-Reiter');
      await t.page.click('#settings .set-tab[data-t="keys"]');
      const scrollt = await t.hw(() => {
        const body = document.querySelector('#settings .set-body');
        body.scrollTop = body.scrollHeight;
        return body.scrollTop > 0;
      });
      t.check(scrollt, 'Tastenliste scrollt');
      await imBild(t, 'Einstellungen bei 200 %', ['.set-card', '.set-head', '.set-tabs', '.set-foot']);
      await t.shot('einstellungen');
      await keyboard.press('Escape');
      t.check(await fokus(t, '#btn-settings'), 'Esc gibt den Fokus an den Menüknopf zurück');

      await keyboard.press('ArrowUp');
      await keyboard.press('Enter');
      t.check(await fokus(t, '.diff-pick [data-diff="normal"]'), 'Schwierigkeitswahl öffnet mit Fokus auf „Normal“');
      await keyboard.press('Escape');
      t.check(await fokus(t, '#btn-new'), 'Schwierigkeitswahl gibt den Fokus an „Neues Spiel“ zurück');

      await t.newGame('normal');
      await t.hw(() => { const { ui } = window.__hw; ui.pref.year = false; ui.pref.morning = false; });
      await pauseOeffnen(t);
      await t.page.waitForFunction(() => document.activeElement.id === 'pause-resume');
      t.check(await fokus(t, '#pause-resume'), 'Pause startet auf „Weiterspielen“');
      await hauptknopf(t, '#pause');
      const layout = await t.hw(() => {
        const pause = document.getElementById('pause');
        const widths = [...pause.querySelectorAll('.btn')].filter((b) => b.checkVisibility()).map((b) => b.getBoundingClientRect().width);
        const rolls = pause.scrollHeight > pause.clientHeight;
        return { equal: widths.length >= 6 && new Set(widths).size === 1, rolls };
      });
      t.check(layout.equal, 'Alle sichtbaren Pause-Knöpfe sind gleich breit');
      t.check(layout.rolls, 'Pause mit beiden Kurzschaltern kann scrollen');
      await keyboard.press('ArrowDown');
      t.check(await fokus(t, '#pause-save'), 'Pfeil führt zu „Speichern“');
      await keyboard.press('Enter');
      t.check(await fokus(t, '#svwin .sv-do'), 'Erster Speicherknopf ist fokussiert');
      await hauptknopf(t, '#svwin');
      await imBild(t, 'Speicherstände bei 200 %', ['#svwin .sv-card', '#svwin .sv-h', '#svwin .sv-body']);
      await t.shot('spielstaende');
      const pauseFokus = async (id) => await t.hw(() => window.__hw.ui.paused && !window.__hw.saves.open && !window.__hw.ui.settings.isOpen())
        && await fokus(t, id);
      await escHalten(t, () => pauseFokus('#pause-save'), 'Gehaltenes Esc schließt die Speicherliste und kehrt zum Speicherknopf zurück');

      await keyboard.press('ArrowDown');
      await keyboard.press('ArrowDown');
      await keyboard.press('Enter');
      t.check(await fokus(t, '#settings .set-tab.on'), 'Einstellungen aus der Pause per Tastatur erreicht');
      await t.page.locator('#settings .set-tab[data-t="gfx"]').click();
      await skalaListe(t, true);
      await escHalten(t, () => pauseFokus('#pause-settings'), 'Gehaltenes Esc schließt nur Einstellungen');
      await t.press('Escape');
      t.check(await t.hw(() => !window.__hw.ui.paused), 'Neuer Esc-Druck schließt die Pause');
    },
  },
  {
    name: 'skala-768', title: '1366 × 768 behält die bisherige Größe',
    viewport: { width: 1366, height: 768 },
    async run(t) {
      await t.shot('titel');
      await t.newGame('normal');
      await faktor(t, 1);
      t.check(await t.hw(() => document.getElementById('top').currentCSSZoom === 1), 'HUD bleibt bei Originalgröße');
      await pauseOeffnen(t);
      await imBild(t, 'Pause', ['.pause-card', '.pause-card button']);
      await t.shot('pause');
      await t.page.click('#pause-settings');
      await imBild(t, 'Einstellungen', ['.set-card', '.set-tabs', '.set-foot', '.set-skala']);
      await t.shot('einstellungen');
      await t.press('Escape');
      t.check(await t.hw(() => window.__hw.ui.paused && !window.__hw.ui.settings.isOpen()),
        'Esc schließt Einstellungen und lässt die Pause offen');
      await t.page.click('#pause-save');
      await imBild(t, 'Speichern', ['#svwin .sv-card', '#svwin .sv-h', '#svwin .sv-body', '#svwin .sv-card > .sv-foot']);
      await t.shot('spielstaende');
      await t.press('Escape');
      await t.page.click('#pause-help');
      await imBild(t, 'Hilfe', ['#hilfe .hl-card', '#hilfe .hl-tabs', '#hilfe .set-foot']);
      await t.press('Escape');
      await t.page.click('#pause-settings');
      await skalaListe(t);
      await skalaWaehlen(t, 200);
      await faktor(t, 2);
      await skalaListe(t);
      await t.page.click('#settings .set-tab[data-t="keys"]');
      await innenScrollt(t, 'Einstellungen bei 200 %', '#settings .set-body', '#settings .set-foot');
      await t.press('Escape');
      await t.page.click('#pause-save');
      await innenScrollt(t, 'Speichern bei 200 %', '#svwin .sv-body', '#svwin .sv-card > .sv-foot');
      await t.press('Escape');
      await t.page.click('#pause-help');
      await innenScrollt(t, 'Hilfe bei 200 %', '#hilfe .hl-body', '#hilfe .set-foot');
    },
  },
];
