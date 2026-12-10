import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import postcss from 'postcss';
import { parseAst } from 'rollup/parseAst';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

// Eigene Namen von UI.prototype vor Schritt A, einschließlich constructor.
const originalMethods = `
constructor money missText sellWorth buildAfford buildPrices refresh onDay speedBar speedMax
speedOk tooEarly speedNext setSpeed top pauseTag btcRate objMarker msgMark pendingBtc liveWallet
bumpWallet hashCap devClass clsCount jumpBase jumpCheck jumpToast jumpFly classCard siteBits
sites goSite switchSite fade build decorOk buyLabel parcelLabel shopOffer shopTop placeFromStock
pickParcel ordered orderItem openShop anyPanelOpen openUI stickyModal resume toTitle pause
resetSession openInspector flashCash featureCard showFeatures lessonKeyed lessonCard
restoreLesson lessonDone wakeUp toggleHeat keysHint keyOk refreshKeys toggleBuild prompt useProp
sleepScene morningOn setMorning psSync morningCard monitorUse searchTrip houseMove travel inspect
orderAgain moveButton movePicker doMove offerMove hashProfile inspectStats unitCoins coinYield
pcBuild powerOnSequence bestGpu partPicker holderUI goals asicDay asicOk goalWait goalVisible
goalStep rigStock goalActionKey bonusDone tutorial unlock dock dockFit toggleMap openModal
fitModal closeInspector closeModal story promptLife talk pickKeep keepCard face letterCard pcMsg
eventChat market phone billMsg contactsOk famShown kontoOk phoneContacts papaLoanBox phoneKonto
debtsSec billCard popupBusy tryEvent evWaiting evKeyFree evPill evReopen eventCard onBill
ideaTick ringCard costsSec homeRow homeOutLabel homeOutTill rentLabel budeName company reCompany
facExtras staffSec offer ending techs ranking rankEntries rankTick logShell achPane chronPane
initProgress tryYear yearReview keyDecision familyLine menu ticker toast tip flushXp xpPop
levelUp skills escSoft escLocal milestone msPump nwChart hint drawHint modeHint kitLic rentNote
unlockDoorText exitDoor kwText capDevices facRent tripText tripNext roiText monthYear capInfo
livePlc goalProg capStrip rigCard rigSlots rigEntry saveText kitsBar lockText lockLine lockWire
kitSec assembleAllUI callContact rigWarn lastBuildCard startBuild pauseHint placedAgain
configurator likeMyPc partsView rigBuild armSell sellGpu gpuSale saleCovers facFull nextSiteStep
`.trim().split(/\s+/);

const mixins = ['hud', 'shop', 'nachrichten', 'inspektor', 'bude'];
const windows = [...mixins, 'baum', 'menue'];

test('Alle bisherigen UI-Methoden sind genau einmal definiert und am Prototyp erreichbar', async () => {
  // Doppelte Definitionen sieht man nur im Quelltext: Object.assign würde sie überschreiben.
  const definitions = [];
  for (const file of ['ui', ...mixins]) {
    const ast = parseAst(read(`src/ui/${file}.js`));
    const exports = ast.body.filter(n => n.type === 'ExportNamedDeclaration').map(n => n.declaration);
    if (file === 'ui') {
      const cls = exports.find(n => n?.type === 'ClassDeclaration' && n.id.name === 'UI');
      definitions.push(...cls.body.body.filter(m => !m.static).map(m => m.key.name));
    } else {
      const name = file.toUpperCase() + '_METHODS';
      const mixin = exports.flatMap(n => n?.declarations || []).find(d => d.id.name === name);
      definitions.push(...mixin.init.properties.map(m => m.key.name));
    }
  }

  // Node braucht nur für die CSS-Importe aus den bestehenden UI-Modulen einen Lade-Haken.
  const hook = registerHooks({
    load(url, context, next) {
      return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context);
    },
  });
  try {
    const { UI } = await import('../src/ui/ui.js');
    for (const name of [...originalMethods, 'onMessage', 'showMsg', 'flushMsgs']) {
      assert.equal(definitions.filter(key => key === name).length, 1, name);
      const descriptor = Object.getOwnPropertyDescriptor(UI.prototype, name);
      assert.equal(typeof descriptor?.value, 'function', name);
      assert.equal(descriptor.enumerable, false, name);
    }
  } finally {
    hook.deregister();
  }
});

// Quelle: git show e7ae9752912611b333b4630f73d03e32e97d3c07:src/style.css.
// Jeder Eintrag ist ein vollständiger Originalblock. Dadurch zählen auch identische Kopien,
// die Selektorliste, alle Deklarationen und der komplette Inhalt jeder @-Regel.
function cssRules(name) {
  const css = read(name === 'style' ? 'src/style.css' : `src/ui/${name}.css`);
  return postcss.parse(css).nodes.filter(node => node.type !== 'comment')
    .map(node => css.slice(node.source.start.offset, node.source.end.offset));
}

const digest = rules => createHash('sha256').update(JSON.stringify(rules)).digest('hex');
const originalOrder = {
  style: '14005273eb64fdcbea4bbb86150d59e5ac931f11664f8dd35b00369ca19d547a',
  hud: 'f0c0375491b4d873a3787dc3ee9442afa135fb5039e101d56595e3f9330b8787',
  shop: 'cab8a44c242c1458d1ef026057453e2b615bcd63c5f67723ad1de915210bb284',
  nachrichten: '77a09f65adb3acda7f3812a606a718699a93c6aa85605bdb51c2d740a4bf9b43',
  inspektor: 'd55b2ab0ec4465153e6605dbd9f29003bf8944aea6c64f0d55f3738ee47ab35b',
  bude: 'ae96aecb3dd4f189a17182cf1ef41906f89ac12c7154f1eb993c6dc496f2ecbc',
  baum: '5eb1b4693743c6531d220095275b860f7c2e0ef5119343e0c9b636df967c14b1',
  menue: 'd44ec465e4853a44d3602b00c48b37e518eba9404e26373cff12812db22901f7',
};

test('Alle 1713 CSS-Blöcke einschließlich Media-Queries und Keyframes sind wortgleich vorhanden', () => {
  const rules = ['style', ...windows].flatMap(cssRules);
  assert.equal(rules.length, 1713);
  assert.equal(digest(rules.sort()), 'e0fcbe46dfb3aca9787c71e0bbe98e3e84eb7a76f8cd5caee326cb682b894607');
});

test('Jede CSS-Datei enthält ihre Blöcke in der Reihenfolge des Originals', () => {
  for (const [file, hash] of Object.entries(originalOrder)) {
    assert.equal(digest(cssRules(file)), hash, file + '.css');
  }
});

test('Die Fenster-Stylesheets laden zwischen Basis und Skala in fester Reihenfolge', () => {
  const links = [...read('index.html').matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"/g)];
  assert.deepEqual(links.map(m => m[1]), [
    '/src/fonts.css', '/src/style.css', ...windows.map(file => `/src/ui/${file}.css`), '/src/ui/skala.css',
  ]);
});
