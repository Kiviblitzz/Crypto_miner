import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { parseAst } from 'rollup/parseAst';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

// Eigene Namen von UI.prototype vor Schritt A, einschließlich constructor.
const originalMethods = `
constructor money missText sellWorth buildAfford buildPrices refresh onDay speedBar speedMax
speedOk tooEarly vorspulen spultVor setSpeed top pauseTag btcRate objMarker msgMark pendingBtc liveWallet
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
const windows = ['hud', 'auftrag', ...mixins.slice(1), 'baum', 'menue'];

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

test('Die Fenster-Stylesheets laden zwischen Basis und Skala in fester Reihenfolge', () => {
  const links = [...read('index.html').matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"/g)];
  assert.deepEqual(links.map(m => m[1]), [
    '/src/fonts.css', '/src/style.css', ...windows.map(file => `/src/ui/${file}.css`), '/src/ui/skala.css',
  ]);
});
