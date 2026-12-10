// Szenen für die Steam-Bilder (scripts/steam/assets.mjs). Jede Szene baut einen Spielstand direkt im Spiel auf
// (Abkürzung über window.__hw, nichts davon ist erspielt), lädt ihn wie „Weiterspielen“ und stellt die Kamera.
//
// setup(k) läuft im Browser (wird als Quelltext übergeben: nur k und eigene Variablen benutzen). k enthält:
//   g (Game), s (Spielzustand), D('JJJJ-MM-TT') → Spieltag, done(n) (Ziele der Kapitel vor Kapitel n erledigt),
//   rig(standort, typ, x, z, rot, [gpus], extra?) · dev(standort, typ, x, z, rot) · holder(standort, typ, x, z, rot, gerät, anzahl)
//   obj(standort, typ, x, z, rot) für Kühlung, Deko, Robi · skills([ids]) als gelernt
//   x/z in Metern im Standort, rot in Vierteldrehungen: 0 = Vorderseite nach +z, 1 = nach −x, 2 = nach −z, 3 = nach +x.
// site: Standort, an dem das Bild entsteht. frac: Tageszeit (0–1).
// cam: { pos: [x, y, z], look: [x, y, z], fov } feste Kamera; ohne cam gilt player: { x, z, yaw, pitch } (Grad wie in drive.mjs).
// after(hw) läuft nach dem Laden (Fenster öffnen, Inspektor …). hud: Spiel-Oberfläche zeigen (Meldungen und Hinweise bleiben immer weg).
// settle: Spielzeit in ms vor dem Bild (Kamerafahrten, Licht).

const GPU_2013 = ['rhd7970', 'rhd7970', 'rhd7970', 'rhd7970', 'rhd7970', 'rhd7970'];

export const SCENES = [
  {
    name: 'bude', title: 'Erste Bude mit altem PC', hud: true, site: 'kinder',
    setup(k) {
      const { s, D, rig, done } = k;
      s.day = D('2010-11-20'); s.chapter = 0; s.cash = 184; done(0);
      for (const id of ['settle', 'collect', 'pcbuild', 'look', 'gpuorder', 'gpu', 'sell', 'rig2']) s.goals[id] = s.day - 5;
      Object.assign(s.flags, { boughtGpu: true, gpuOrdered: true, pcBuilt: true });
      s.stats.sold = 12; s.stats.soldMaxP = 0.28;
      const pc = s.fac.kinder.objects.find((o) => o.uid === 1);
      Object.assign(pc, { parts: { mobo: 'h55', cpu: 'cel33', psu: 'psu400', gpus: ['rhd5770'] }, mode: 'auto', os: 'xp' });
      s.loose = {}; s.looseN = 0;
      s.wallet.BTC.ex = 41.7;
      rig('kinder', 'tower', 0.95, 0.75, 0, ['rhd5870']);
      s.frac = 21.4 / 24;
    },
    cam: { pos: [3.3, 1.45, 2.9], look: [1.55, 0.8, 0.45], fov: 60 },
  },
  {
    name: 'keller', title: 'Keller mit Rigs und Kabeln', hud: true, site: 'keller',
    setup(k) {
      const { s, D, rig, obj, done } = k;
      s.day = D('2013-11-21'); s.chapter = 1; s.cash = 8420; done(1);
      for (const id of ['openrig', 'night']) s.goals[id] = s.day - 30;
      s.wallet.BTC.ex = 212.4; s.wallet.BTC.cold = 150;
      // Nordwand: Alu-Rahmen mit sechs Karten, dazu Milchkisten
      for (const x of [1.25, 2.4, 3.55]) rig('keller', 'frame6', x, 0.75, 0, ['rhd7970', 'rhd7970', 'rhd7970', 'rhd7970', 'rhd7970', 'rhd7970']);
      rig('keller', 'crate', 4.45, 0.75, 0, ['rhd6990', 'rhd6990']);
      rig('keller', 'crate', 5.0, 0.75, 0, ['rhd5870', 'rhd5870', 'rhd5870']);
      // Südwand: Milchkisten-Rigs
      const cards = [['rhd5870', 'rhd5870', 'rhd5870'], ['rhd6950', 'rhd6950', 'rhd6950'], ['rhd7970', 'rhd7970'], ['rhd5970', 'rhd5970'], ['rhd5870', 'rhd5870', 'rhd5870']];
      [1.0, 1.55, 2.1, 2.65, 3.2].forEach((x, i) => rig('keller', 'crate', x, 4.25, 2, cards[i]));
      obj('keller', 'splitac', 0.25, 2.0, 3); // hinten an der Westwand, nicht vor der Kamera
      obj('keller', 'mobileac', 0.3, 3.35, 3);
      s.frac = 20.5 / 24;
    },
    cam: { pos: [6.55, 1.62, 3.3], look: [1.6, 0.75, 2.2], fov: 66 },
  },
  {
    name: 'werkstatt', title: 'Werkstatt mit Regalen', hud: false, site: 'werkstatt',
    setup(k) {
      const { s, D, rig, holder, obj, done, skills } = k;
      s.day = D('2014-08-12'); s.chapter = 2; s.cash = 61800; done(2);
      skills(['bauen', 'cpustart', 'gpuminer', 'boerse', 'riser', 'linux', 'fpga', 'asic']);
      // Südwand: Schwerlastregale voller ASICs und FPGA-Boards
      holder('werkstatt', 'shelf', 1.6, 7.75, 2, 'gla1', 8);
      holder('werkstatt', 'shelf', 2.7, 7.75, 2, 's1', 8);
      holder('werkstatt', 'shelf', 3.8, 7.75, 2, 's3', 7);
      holder('werkstatt', 'shelf', 4.9, 7.75, 2, 'fpga4', 8);
      holder('werkstatt', 'shelf', 6.0, 7.75, 2, 's3', 8);
      holder('werkstatt', 'shelf', 7.1, 7.75, 2, 'gla1', 6);
      // Westwand: Regale quer
      holder('werkstatt', 'shelf', 0.25, 3.0, 3, 's1', 8);
      holder('werkstatt', 'shelf', 0.25, 4.1, 3, 'fpga1', 8);
      holder('werkstatt', 'shelf', 0.25, 5.2, 3, 's3', 5);
      // Mitte: GPU-Rigs für Scrypt, zwei Doppelreihen
      for (const z of [3.2, 5.2]) for (const x of [3.6, 4.7, 5.8, 6.9]) {
        rig('werkstatt', 'frame6', x, z, 0, ['r9290x', 'r9290x', 'r9290x', 'r9290x', 'r9290x', 'r9290x']);
        rig('werkstatt', 'frame6', x, z + 0.5, 2, ['r9280x', 'r9280x', 'r9280x', 'r9280x', 'r9280x', 'r9280x']);
      }
      obj('werkstatt', 'robi', 8.6, 4.4, 1);
      obj('werkstatt', 'indfan', 9.6, 7.2, 1);
      s.frac = 15.5 / 24;
    },
    cam: { pos: [9.2, 1.85, 1.9], look: [3.0, 0.95, 6.4], fov: 60 },
  },
  {
    name: 'rechenzentrum', title: 'Rechenzentrum voller Racks', hud: false, site: 'rz',
    setup(k) {
      const { s, D, holder, obj, done } = k;
      s.day = D('2020-09-03'); s.chapter = 4; s.cash = 3.2e6; done(4);
      // Kalt-/Warmgang: Reihen paarweise mit den Fronten zueinander
      for (const [z, rot] of [[7.75, 0], [10.75, 2], [15.25, 0], [18.25, 2]]) for (let x = 12.5; x <= 33.5; x += 1) holder('rz', 'rack', x, z, rot, x % 3 === 1.5 ? 's19' : 's17', 12);
      for (const x of [12, 16, 20, 24, 28, 32]) obj('rz', 'crac', x, 23.25, 2);
      s.frac = 23 / 24;
    },
    cam: { pos: [35.2, 1.75, 9.25], look: [14, 1.05, 9.25], fov: 58 },
  },
  {
    name: 'fjord', title: 'Fjordhalle bei Nacht', hud: false, site: 'fjord',
    setup(k) {
      const { s, D, holder, done } = k;
      s.day = D('2024-02-08'); s.chapter = 5; s.cash = 4.1e8; done(5);
      // vier Reihen 40-ft-Container längs, Fronten zum Mittelgang; durch die Glaswand (rechts) schneit es
      let i = 0;
      for (const z of [10, 16, 22, 28]) for (const x of [8, 21, 34, 47]) holder('fjord', 'container', x, z, z === 16 ? 0 : z === 22 ? 2 : (i % 2) * 2, i++ % 3 === 1 ? 's21hyd' : 's21', 200);
      s.frac = 21.5 / 24;
    },
    cam: { pos: [63, 1.75, 19.3], look: [0, 2.5, 19.6], fov: 44 },
  },
  {
    name: 'boerse', title: 'Börse mit Chart am PC', hud: true, site: 'kinder', settle: 2600,
    setup(k) {
      const { s, D, rig, done } = k;
      s.day = D('2011-06-08'); s.chapter = 1; s.cash = 3150; done(1);
      const pc = s.fac.kinder.objects.find((o) => o.uid === 1);
      Object.assign(pc, { parts: { mobo: 'h55', cpu: 'cel33', psu: 'psu650', gpus: ['rhd6990'] }, mode: 'auto', os: 'xp' });
      s.loose = {}; s.looseN = 0;
      s.wallet.BTC.ex = 388.5; s.stats.sold = 910; s.stats.soldMaxP = 9.6;
      rig('kinder', 'tower', 0.95, 0.75, 0, ['rhd6990', 'rhd5870']);
      s.frac = 22 / 24;
    },
    after(hw) {
      const { ui, world } = hw;
      const pr = world.room?.props?.find((p) => p.label === 'PC-Monitor');
      if (pr) ui.useProp(pr);
      ui.mk?.setTab?.('market');
    },
  },
  {
    name: 'faehigkeiten', title: 'Fähigkeiten-Baum', hud: true, site: 'werkstatt', settle: 1200,
    setup(k) {
      const { s, D, rig, done, skills } = k;
      s.day = D('2015-03-02'); s.chapter = 2; s.cash = 45200; done(2);
      skills(['bauen', 'cpustart', 'gpuminer', 'boerse', 'windows', 'linux', 'takt', 'wartung', 'loeten', 'riser', 'stecken', 'limit', 'cold', 'image', 'fpga', 'asic', 'luefter', 'skript', 'psumod', 'asictakt', 'robo_usb']);
      s.sk.ep = 2200; s.sk.spent = 14;
      for (const x of [3.6, 4.7]) rig('werkstatt', 'frame6', x, 4.2, 0, ['r9290x', 'r9290x', 'r9290x', 'r9290x', 'r9290x', 'r9290x']);
      s.frac = 14 / 24;
    },
    after(hw) { hw.ui.skills('wasser'); }, // noch nicht gelernt: Karte zeigt „Lernen“, steht rechts im freien Bereich
    async pageAfter(page, adv) { // etwas hineinzoomen: der Baum füllt sonst nur die Mitte
      const r = await page.locator('.skt-view').boundingBox();
      if (r) { await page.mouse.move(r.x + r.width * 0.45, r.y + r.height * 0.5); for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, -120); await adv(60); } }
    },
  },
  {
    name: 'inspektor', title: 'Inspektor beim PC-Zusammenbau', hud: true, site: 'kinder', settle: 2600,
    setup(k) {
      const { s, D } = k;
      s.day = D('2010-10-02'); s.chapter = 0; s.cash = 300;
      for (const id of ['settle', 'collect']) s.goals[id] = s.day;
      const pc = s.fac.kinder.objects.find((o) => o.uid === 1);
      Object.assign(pc, { parts: { mobo: 'h55', cpu: 'cel33', psu: null, gpus: [] }, mode: 'off', os: null });
      s.flags.miningStarted = false; s.flags.cpuStart = 1;
      s.loose = {}; s.looseN = 3; s.inv = ['psu']; s.invIds = { psu: 'psu400' }; // Netzteil in der Hand: Zeile „Netzteil“ zeigt „Einbauen“
      s.frac = 20.2 / 24;
    },
    after(hw) { hw.ui.inspect(1); },
  },
];

// Rohbilder ohne Oberfläche für Capsules und Library (scripts/steam/compose.mjs setzt das Logo darauf). size: Breite × Höhe in Pixeln.
// Idee der Capsules: links die erste Bude (warm), rechts das Rechenzentrum (kühl) – „von der Einzimmerbude zur Milliarde“.
const bude = SCENES.find((s) => s.name === 'bude'), rz = SCENES.find((s) => s.name === 'rechenzentrum');
const BUDE_CAM = { pos: [3.25, 1.4, 2.85], look: [1.45, 0.85, 0.45] };
const RZ_CAM = { pos: [35.2, 1.6, 9.25], look: [14, 1.2, 9.25] };
export const KEYART = [
  { name: 'key_bude', title: 'Keyart: erste Bude (breit)', site: 'kinder', size: [2560, 1440], setup: bude.setup, cam: { ...BUDE_CAM, fov: 58 } },
  { name: 'key_rz', title: 'Keyart: Rechenzentrum (breit)', site: 'rz', size: [2560, 1440], setup: rz.setup, cam: { ...RZ_CAM, fov: 58 } },
  { name: 'key_rz_tall', title: 'Keyart: Rechenzentrum (hoch)', site: 'rz', size: [1200, 1800], setup: rz.setup, cam: { pos: [35.2, 1.5, 9.25], look: [14, 1.5, 9.25], fov: 78 } },
  { name: 'hero_bude', title: 'Library-Hero: erste Bude', site: 'kinder', size: [3840, 1240], setup: bude.setup, cam: { ...BUDE_CAM, fov: 34 } },
  { name: 'hero_rz', title: 'Library-Hero: Rechenzentrum', site: 'rz', size: [3840, 1240], setup: rz.setup, cam: { ...RZ_CAM, fov: 34 } },
];

// Kamerafahrten fürs Trailer (assets.mjs --stage <name>): von cam der Szene nach pos/look in secs Sekunden (weich an- und auslaufend).
export const TRAILER = {
  bude: { pos: [2.75, 1.3, 2.05], look: [1.5, 0.85, 0.4], secs: 8 },
  keller: { pos: [5.6, 1.5, 2.6], look: [1.4, 0.7, 2.3], secs: 8 },
  werkstatt: { pos: [8.2, 1.7, 3.4], look: [2.5, 0.9, 6.0], secs: 8 },
  rechenzentrum: { pos: [24, 1.75, 9.25], look: [10, 1.05, 9.25], secs: 10 },
  fjord: { pos: [52, 1.9, 19], look: [0, 2.7, 19], secs: 10 },
};
