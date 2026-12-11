import { BTC_PRICE, toDay } from '../../src/data/history.js';
import { PART } from '../../src/data/hardware.js';
import { SKILL } from '../../src/data/skills.js';
import { JOB_EVENTS } from '../../src/sim/jobs.js';
import { fmtCoin, fmtUSD } from '../../src/sim/game.js';

function expect(ok, what, actual) {
  if (!ok) throw new Error(`${what} (ist: ${JSON.stringify(actual)})`);
}

async function quickStart(t, date, cash, features) {
  await t.newGame('normal');
  await t.page.evaluate(({ day, cash, features }) => {
    const { game: g, ui } = window.__hw, s = g.s;
    s.flags.tutor = 0;
    s.flags.miningStarted = true;
    s.ev.open = null;
    s.ev.later = [];
    s.day = day;
    s.cash = cash;
    for (const id of features) s.feat[id] = day;
    ui.resume();
    ui.setSpeed(0);
    g.dayUpdate(true);
  }, { day: toDay(date), cash, features });
  t.note(`Anlernen, Datum (${date}), Bargeld und Freigaben per window.__hw gesetzt.`);
}

const button = (parent, name) => parent.getByRole('button', { name, exact: typeof name === 'string' });
const toast = (page, message) => page.locator('#toasts .toast').filter({ hasText: message });

export const SCENARIOS_NACHT = [
  {
    name: 'nacht-baum-wo', title: 'Fähigkeiten: Können, Ort und Aktion im Tooltip, Esc schließt zuerst die Karte',
    viewport: { width: 1366, height: 768 },
    async run(t) {
      const { page } = t;
      await quickStart(t, '2014-03-06', 1000, ['skills', 'build']);
      await page.evaluate(() => {
        const { game: g } = window.__hw;
        g.learnSkill('gebraucht');
        g.givePoints(3);
      });
      await t.press('KeyT');
      const tree = page.locator('#modal .skt'), tip = tree.locator('.skt-tip');
      const viewport = page.viewportSize();
      for (const [id, action] of [['gebraucht', 'Zeig mir wo'], ['feilschen', 'Freischalten · 1 Punkt']]) {
        const node = tree.locator(`[data-sk="${id}"]`);
        expect(await node.count() === 1, `Baumknoten ${id} vorhanden`, await node.count());
        // Enter bedient den fokussierbaren SVG-Knoten und öffnet dieselbe feste Karte wie der Klick.
        await node.press('Enter');
        const content = await tip.evaluate(el => [...el.children].map(child => ({
          text: (child.querySelector('b') || child).textContent.trim(),
          button: child.matches('.tp-act') ? child.querySelector('button')?.textContent.trim() : null,
        })));
        expect(await tip.isVisible() && await button(tip, action).isVisible() && content[0]?.text === SKILL[id].name &&
          content[1]?.text === SKILL[id].can && content[2]?.text.startsWith('Wo: ') &&
          content[2].text.length > 4 && content[3]?.button === action,
        `${id}: Name, Können, Wo und Aktion in dieser Reihenfolge`, content);
        const box = await tip.boundingBox();
        expect(box && box.x >= 0 && box.y >= 0 &&
          box.x + box.width <= viewport.width && box.y + box.height <= viewport.height,
        `${id}: Tooltip ganz im Fenster ${viewport.width}×${viewport.height}`, box);
        await t.shot(id);
        await t.press('Escape');
        const after = {
          tip: await tip.isVisible(),
          tree: await tree.isVisible(),
          pause: await page.locator('#pause').isVisible(),
        };
        expect(!after.tip && after.tree && !after.pause, 'Esc schließt nur den Tooltip', after);
      }
    },
  },
  {
    name: 'nacht-shop-kreis', title: 'Shop: Abwärme und Überlastwarnung, Bausatz bleibt bestellbar',
    async run(t) {
      const { page } = t;
      await quickStart(t, '2017-07-01', 100000, ['build', 'rigs']);
      await page.evaluate(() => {
        const { game: g, ui } = window.__hw, s = g.s;
        s.flags.gpuMore = true;
        if (!s.unlocked.includes('keller')) s.unlocked.push('keller');
        s.fac.keller.power = 0;
        for (const x of [1, 2, 5, 6]) g.addObject('keller', 'a6', x, 2.25, 0, null, true).mode = 'on';
        g.dayUpdate(true);
        ui.switchSite('keller', { quiet: true });
      });
      t.note('Volles GPU-Sortiment freigeschaltet, vier laufende A6 als Vorlast in den Keller gestellt; Standortwechsel per window.__hw.');
      const config = page.locator('#modal .cfgr');
      const field = key => config.locator(`[data-cf-part="${key}"]`);
      const pick = async (key, id) => {
        const row = field(key);
        await row.locator('.cf-choice').click();
        await row.locator(`.cf-option[data-value="${id}"]`).click();
      };
      const openConfig = async () => {
        await t.press('KeyB');
        await button(page.locator('#build .cats'), /Rigs$/).click();
        await button(page.locator('#build .rigc[data-id="tower"]'), 'Selbst bauen').click();
        await pick('mobo', 'p67');
        await pick('cpu', 's72600');

        const gpu = field('gpu');
        await gpu.locator('.cf-choice').click();
        const cards = await gpu.locator('.cf-option').evaluateAll(els => els.map(el => el.dataset.value));
        expect(cards.length > 0, 'Grafikkarten im Konfigurator auswählbar', cards);
        cards.sort((a, b) => PART[b].watt - PART[a].watt);
        await gpu.locator(`.cf-option[data-value="${cards[0]}"]`).click();

        const count = config.locator('.cf-count');
        const current = Number(await count.locator('output').innerText());
        const max = Number(await count.getAttribute('data-max'));
        expect(Number.isInteger(current) && current >= 1 && Number.isInteger(max) && max >= current,
          'Grafikkartenanzahl im Konfigurator auswählbar', { current, max });
        for (let n = current; n < max; n++) await count.locator('.cf-more').click();
        expect(Number(await count.locator('output').innerText()) === max, 'Maximale Grafikkartenanzahl gewählt', max);

        const heat = config.locator('#cf-heat');
        await config.locator('[aria-describedby="cf-heat"]').hover();
        await heat.waitFor({ state: 'visible' });
        const forecast = await heat.innerText();
        expect(/Abwärme:\s+[\d.,]+\s*(?:kW|W)\s*· Raum danach ≈ \d+ °C/.test(forecast), 'Tooltip zeigt Abwärme und Raumtemperatur', forecast);
        const txt = await config.innerText();
        expect(txt.includes('Geld wieder drin') && !/Amortisation/i.test(txt), 'Konfigurator nennt „Geld wieder drin“', txt);
      };
      await openConfig();
      const circuit = await config.evaluate(el => {
        const key = [...el.querySelectorAll('.cf-sum .k')].find(row => row.textContent === 'Stromkreis');
        const value = key?.nextElementSibling;
        return value && {
          load: value.firstChild.textContent.trim(),
          warning: value.querySelector('.cf-circuit-warn')?.textContent.trim(),
          color: getComputedStyle(value).color,
          negative: value.classList.contains('neg'),
        };
      });
      const load = circuit?.load.match(/^Kreis ([AB]): 75 % → (\d+) %$/);
      expect(load && Number(load[2]) > 100, 'Stromkreis zeigt 75 % Vorlast und mehr als 100 % mit Bausatz', circuit);
      const [red, green, blue] = circuit.color.match(/\d+/g)?.map(Number) || [];
      expect(circuit.negative && red > green && red > blue &&
        circuit.warning === `Kreis ${load[1]} wäre überlastet. Anderer Platz oder Strom ausbauen.`,
      'Überlastwarnung erscheint in Rot', circuit);
      const order = button(config.locator('.cf-go'), /^Bausatz ·/);
      expect(await order.isVisible() && await order.isEnabled(), 'Bausatz bleibt bei Überlast bestellbar', await order.getAttribute('disabled'));
      await t.shot('keller-ueberlast');

      await page.evaluate(() => {
        const { ui } = window.__hw;
        ui.resume();
        ui.switchSite('kinder', { quiet: true });
      });
      await openConfig();
      const text = await config.innerText();
      expect(!text.includes('Stromkreis'), 'Wohnung zeigt keine Stromkreiszeile', text);
      await t.shot('wohnung-ein-kreis');
    },
  },
  {
    name: 'nacht-shop-lindqvist', title: 'Shop: Lindqvists Kachel öffnet das Angebot und verschwindet nach Ablehnung',
    async run(t) {
      const { page } = t;
      await quickStart(t, '2017-07-01', 100000, ['build']);
      await t.press('KeyB');
      const offer = page.locator('.shop-offer'), shop = page.locator('#mkwin');
      const dialog = page.locator('#modal .ch-thread[data-ev="lq_offer"]');
      expect(await shop.isVisible() && await offer.count() === 0, 'Shop ohne Angebot enthält keine Kachel', await offer.count());
      const event = await page.evaluate(() => {
        const { game: g, ui } = window.__hw, s = g.s;
        if (!s.unlocked.includes('werkstatt')) s.unlocked.push('werkstatt');
        (s.contacts ||= {}).lindqvist = { met: s.day, on: s.day, n: 0 };
        (s.ws ||= { deliv: [] }).next = s.day;
        g.wsTimer();
        if (s.ev.open?.id !== 'lq_offer') return s.ev.open;
        s.ev.open.until = s.day + 5;
        ui.build(true);
        return s.ev.open;
      });
      t.note('Lindqvists Sammelangebot per wsTimer erzeugt und Restlaufzeit auf fünf Tage gesetzt.');
      expect(event?.id === 'lq_offer', 'Lindqvist hat ein Sammelangebot erzeugt', event);
      const tile = await offer.locator('span').innerText();
      expect(await offer.isVisible() && await page.locator('#build .items > .shop-offer:first-child').count() === 1 &&
        /^Herr Lindqvist: \d+× .+ · [\d.]+ \$ statt [\d.]+ \$ · noch 5 Tage$/.test(tile),
      'Lindqvist-Kachel steht mit Posten, Preis und Restlaufzeit ganz oben', tile);
      await t.shot('kachel-oben');

      // Alte Klassenwerte rückwärts prüfen, damit auch eine Überlappung im selben Klick auffällt.
      const windows = await page.evaluateHandle(() => {
        const elements = [...document.querySelectorAll('#mkwin, #modal')];
        const records = [];
        const observer = new MutationObserver(changes => records.push(...changes));
        for (const el of elements) observer.observe(el, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
        return {
          overlapped() {
            records.push(...observer.takeRecords());
            observer.disconnect();
            const open = new Map(elements.map(el => [el, !el.classList.contains('hidden')]));
            if ([...open.values()].every(Boolean)) return true;
            return records.reverse().some(({ target, oldValue }) => {
              open.set(target, !(oldValue || '').split(/\s+/).includes('hidden'));
              return [...open.values()].every(Boolean);
            });
          },
        };
      });
      await button(offer, 'Ansehen').click();
      const shown = {
        overlap: await windows.evaluate(w => w.overlapped()),
        shop: await shop.isVisible(),
        dialog: await dialog.isVisible(),
        sender: await dialog.locator('.ch-head .ch-name').textContent(),
        question: await dialog.locator('.ch-log').innerText(),
      };
      await windows.dispose();
      expect(!shown.overlap && !shown.shop && shown.dialog && shown.sender === 'Herr Lindqvist' &&
        shown.question.includes(tile.split(': ')[1].split(' · ')[0]) && shown.question.includes('Spedition'), '„Ansehen“ wechselt direkt zu Lindqvists Angebot', shown);
      await t.shot('angebot');
      await button(dialog, 'Diesmal nicht').click();
      expect(await page.locator('#modal .ch-b.me').last().innerText() === 'Diesmal nicht', 'Ablehnung steht im Gespräch');
      await t.press('Escape');
      await t.press('KeyB');
      const after = { shop: await shop.isVisible(), dialog: await dialog.isVisible(), offers: await offer.count() };
      expect(after.shop && !after.dialog && after.offers === 0, 'Nach Ablehnung öffnet der Shop ohne Kachel', after);
      await t.shot('abgelehnt');
    },
  },
  {
    name: 'nacht-gebraucht', title: 'Gebrauchtmarkt: Zustand, Verkäufer, einmaliges Handeln und Aufstellen',
    async run(t) {
      const { page } = t;
      await quickStart(t, '2017-03-06', 100000, ['build']);
      const offers = await page.evaluate(() => {
        const { game: g, ui } = window.__hw, s = g.s;
        s.chapter = 2;
        if (!s.unlocked.includes('werkstatt')) s.unlocked.push('werkstatt');
        s.ek.seed = 2;
        s.sk.known.gebraucht = s.day;
        delete s.sk.known.feilschen;
        ui.switchSite('werkstatt', { quiet: true });
        return g.usedOffers();
      });
      t.note('Werkstatt und Gebrauchtmarkt freigeschaltet, Markt-Saat wie im Node-Test gesetzt.');
      await t.press('KeyB');
      const shop = page.locator('#build');
      const usedTab = shop.locator('.cats button[data-cat="used"]');
      await usedTab.click();
      const cards = shop.locator('.items[data-cat="used"] .ek-used');
      const hint = shop.locator('.ek-usedbar');
      const hintText = 'Handeln geht einmal. Bei Mängeln klappt’s immer.';
      const details = await cards.evaluateAll(els => els.map(el => ({
        oid: +el.dataset.oid,
        facts: [...el.querySelectorAll('.ek-facts > span')].map(e => e.title),
        seller: el.querySelector('.ek-seller').innerText.trim(),
      })));
      expect(details.length > 0 && details.length === offers.length, 'Alle Gebrauchtangebote haben eine Karte', details);
      for (const { oid, facts, seller } of details) {
        const x = offers.find(item => item.oid === oid);
        const dust = x && (x.dust < 0.2 ? 'wenig' : x.dust < 0.4 ? 'mittel' : 'viel');
        expect(x && facts.includes(`Zustand ${x.hp} %`) && facts.includes(`Staub: ${dust}`) &&
          seller === `von ${x.seller}`, `Angebot ${oid} zeigt Zustand, Staub und Verkäufer`, { facts, seller });
      }
      const before = { buttons: await button(shop, 'Handeln').count(), hint: await hint.innerText() };
      expect(before.buttons === 0 && !before.hint.includes('Handeln geht einmal'), 'Ohne Feilschen fehlen Handelsknöpfe und Hinweis', before);
      await page.evaluate(() => {
        const { game: g } = window.__hw;
        g.s.sk.known.feilschen = g.s.day;
      });
      await usedTab.click();
      const hintNow = await hint.innerText();
      expect(hintNow.includes(hintText), 'Feilschen zeigt den Hinweis zum einmaligen Handeln', hintNow);

      const device = offers.find(x => x.cond === 'B' && x.dust >= 0.4);
      expect(device, 'Testwoche enthält ein B-Gerät mit viel Staub', offers);
      const card = cards.and(page.locator(`[data-oid="${device.oid}"]`));
      const detail = await card.locator('.ek-facts > span:nth-child(2)').getAttribute('title');
      expect(detail === 'Staub: viel', 'Das ausgewählte B-Gerät zeigt „Staub: viel“', detail);
      const priceBefore = await card.locator('.p').innerText();
      const haggle = button(card, 'Handeln');
      await haggle.click();
      const price = await page.evaluate(oid => {
        const { game: g } = window.__hw, x = g.usedFind(oid);
        return x && { now: x.price, floor: g.usedFloor(x) };
      }, device.oid);
      const priceAfter = await card.locator('.p').innerText();
      expect(price && price.now < device.price && price.now >= price.floor && priceAfter !== priceBefore,
        'Handeln senkt den angezeigten Preis bis höchstens zur Preisuntergrenze', { price, priceBefore, priceAfter });
      expect(await haggle.count() === 0, 'Das gehandelte Angebot hat keinen Handelsknopf mehr', await haggle.count());
      const reply = toast(page, /^Na gut, 10 % runter\.$/);
      expect(await reply.isVisible(), 'Verkäufer meldet den Nachlass per Toast', await page.locator('#toasts').innerText());
      await t.shot('gehandelt');

      await button(card, /^Kaufen ·/).click();
      const placed = await page.evaluate(() => {
        const { game: g } = window.__hw, stock = g.s.unpacked.at(-1);
        if (!stock) return null;
        const o = g.placeStock(stock.sid, 'werkstatt', 4, 4, 0);
        return o && { hp: o.hp, dust: o.dust };
      });
      expect(placed?.hp === device.hp && placed.dust === device.dust,
        'Das aufgestellte B-Gerät übernimmt Zustand und Staub', { placed, hp: device.hp, dust: device.dust });
      await t.shot('gekauft-und-aufgestellt');
    },
  },
  {
    name: 'nacht-limitkauf', title: 'Börse: Limit-Kauf setzen, streichen, ausführen und bei Geldmangel verfallen lassen',
    async run(t) {
      const { page } = t;
      await quickStart(t, '2013-12-04', 1000, ['market', 'buycoins', 'coins']);
      await t.press('KeyM');
      const market = page.locator('#mkwin .mkb-mk .mkp');
      const actions = market.locator('.mkp-act'), limit = button(actions, 'Limit-Kauf');
      const before = { buy: await button(actions, 'Kaufen').isVisible(), limit: await limit.count() };
      expect(before.buy && before.limit === 0, 'Bei Kaufberechtigung ohne Fähigkeit fehlt „Limit-Kauf“', before);
      await page.evaluate(() => {
        const { game: g, ui } = window.__hw;
        g.s.sk.known.limitkauf = g.s.day;
        ui.market(true);
      });
      await button(market, /BTC$/).click();
      const cash = () => page.evaluate(() => window.__hw.game.s.cash);
      const order = market.locator('.mkp-opt').filter({ hasText: /^Limit-Kauf:/ });
      const setOrder = async () => {
        await limit.click();
        await button(market, '50 %').click();
        await button(market, '−5 %').click();
        await button(market, 'Auftrag setzen').click();
        const text = await order.locator(':scope > span').allTextContents();
        expect(text.length === 1 && text[0].trim() === 'Limit-Kauf: 500 $ in BTC ab 1.070 $', 'Offener BTC-Auftrag steht unter dem Chart', text);
        const balance = await cash();
        expect(balance === 1000, 'Setzen reserviert kein Bargeld', balance);
      };
      await setOrder();
      await t.shot('auftrag-offen');
      await button(order, 'Streichen').click();
      expect(await order.count() === 0, 'Streichen entfernt die Auftragszeile', await order.count());
      await setOrder();
      const nextDay = () => page.evaluate(() => {
        const { game: g, ui } = window.__hw;
        g.advanceDay();
        ui.market(true);
      });
      await nextDay();
      expect(await order.count() === 0, 'Ausgeführter Auftrag verschwindet', await order.count());
      const balance = await cash();
      expect(balance === 497.49, 'Ausführung bucht 502,51 $ ab', balance);
      const log = market.locator('.mkp-log');
      const history = log.locator('.mkp-history');
      const trades = history.locator('.mkp-trade');
      if (!await log.evaluate(el => el.open)) await log.locator('summary').click();
      const day = toDay('2013-12-05'), rate = BTC_PRICE(day);
      const trade = await t.hw(() => window.__hw.game.s.trades.at(-1));
      const fields = await trades.locator(':scope > time, :scope > strong, :scope > span:nth-child(3), :scope > b').allTextContents();
      expect(rate === 1024 && trade?.d === day && trade.p === rate && trade.usd === 1000 - balance &&
        await history.locator('h3').textContent() === 'Letzte Trades' && await trades.count() === 1 && await trades.first().isVisible() &&
        fields[0] === '05.12.2013' && fields[1] === 'Limit-Kauf' && fields[2] === `${fmtCoin(500 / rate)} BTC zu ${fmtUSD(rate)}` &&
        fields[3] === `−${fmtUSD(1000 - balance)}`, 'Ausführung steht zum Tageskurs unter „Letzte Trades“', { fields, trade });
      await trades.first().scrollIntoViewIfNeeded();
      await t.shot('ausgefuehrt');

      await page.evaluate(day => {
        const { game: g, ui } = window.__hw;
        g.s.day = day;
        g.s.cash = 1000;
        g.dayUpdate(true);
        ui.market(true);
      }, toDay('2013-12-04'));
      await setOrder();
      await page.evaluate(() => { window.__hw.game.s.cash = 10; });
      await nextDay();
      const failed = toast(page, /^Limit-Kauf geplatzt: zu wenig Geld\.$/);
      expect(await failed.isVisible(), 'Geldmangel wird per Toast gemeldet', await page.locator('#toasts').innerText());
      const after = { cash: await cash(), orders: await order.count(), trades: await trades.count() };
      expect(after.cash === 10 && after.orders === 0 && after.trades === 1, 'Bei Geldmangel verfällt der Auftrag ohne weiteren Trade oder Abbuchung', after);
      await t.shot('geldmangel');
    },
  },
  {
    name: 'nacht-auftrag-platzt', title: 'Opas Staubtest: Fristablauf führt zu Funkstille, Ablehnen bleibt folgenlos',
    async run(t) {
      const { page } = t;
      await quickStart(t, '2010-10-10', 1000, []);
      const baseline = await page.evaluate(() => {
        const { game: g } = window.__hw, s = g.s;
        const pc = g.facObjects('kinder').find(o => o.type === 'tower');
        for (const part of ['mobo', 'cpu', 'psu']) {
          g.pickUp(part);
          g.installLoose(pc.uid, part);
        }
        pc.mode = 'on';
        pc.dust = 0.30;
        s.jobs.last = s.day;
        g.dayUpdate(true);
        return { cash: s.cash, rel: s.rel.opa, jobs: s.jobs };
      });
      t.note('Start-PC aufgebaut und eingestaubt; Angebot und Frist des Staubtests per window.__hw.');
      const { id, expire } = JOB_EVENTS.find(e => e.job === 'opa_staub');
      const dialog = page.locator(`#modal .ch-thread[data-ev="${id}"]`);
      const offer = () => page.evaluate(e => {
        const { game: g } = window.__hw;
        g.openEvent(e, `${e.id}:${g.s.day}`);
      }, { id, expire });
      await offer();
      await t.press('KeyG');
      const accept = button(dialog, /^Machen\b/);
      const hint = (await accept.locator('small').innerText()).replace(/\s+/g, ' ');
      expect(hint === 'Belohnung: 1 Punkt · Opa +1 · Geplatzt: 2 Monate Funkstille', 'Unter „Machen“ stehen Belohnung und Funkstille', hint);
      await t.shot('machen-mit-hinweis');
      await accept.click();
      const result = await page.evaluate(() => {
        const { game: g } = window.__hw, s = g.s;
        const job = s.jobs.on.find(a => a.id === 'opa_staub');
        if (!job) return null;
        job.until = s.day;
        g.jobsDay();
        return { days: s.jobs.mute.opa - s.day, cash: s.cash, rel: s.rel.opa, active: s.jobs.on.some(a => a.id === job.id) };
      });
      expect(result && !result.active && result.days === 60 && result.cash === baseline.cash && result.rel === baseline.rel,
        'Fristablauf führt zu 60 Tagen Funkstille bei unverändertem Bargeld und Verhältnis', { result, cash: baseline.cash, rel: baseline.rel });
      expect(await toast(page, /^Auftrag geplatzt:/).isVisible(), 'Fristablauf meldet „Auftrag geplatzt:“ per Toast', await page.locator('#toasts').innerText());
      const silence = page.locator('#modal .ch-b.them').filter({ hasText: 'Ich meld mich in zwei Monaten wieder.' });
      expect(await silence.count() === 1 && await silence.isVisible(), 'Opa kündigt die Funkstille selbst an');
      await t.shot('geplatzt');
      await t.press('Escape');

      await page.evaluate(jobs => { window.__hw.game.s.jobs = jobs; }, baseline.jobs);
      await offer();
      await t.press('KeyG');
      await button(dialog, /^Keine Zeit\b/).click();
      const declined = await page.evaluate(() => {
        const { game: g } = window.__hw;
        return { muted: Object.hasOwn(g.s.jobs.mute, 'opa'), active: g.s.jobs.on.some(a => a.id === 'opa_staub'), event: g.s.ev.open?.id };
      });
      expect(!declined.muted && !declined.active && declined.event !== id, '„Keine Zeit“ beendet das Angebot ohne Funkstille', declined);
      await t.shot('abgelehnt');
    },
  },
];
