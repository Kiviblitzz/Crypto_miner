import { COIN, ALGO_LABEL } from '../data/coins.js';
import { PLACEABLE, PART, CATEGORIES, PLACEABLES } from '../data/hardware.js';
import { FACILITY } from '../data/world.js';
import { fmtUSD, fmtNum, fmtCoin, fmtHash, fmtWatt } from '../sim/game.js';
import { CONTACT } from '../data/contacts.js';
import { Market } from './market.js';
import { keyLabel as KH } from '../keys.js';
import { stockFrom } from './geraete.js';
import { stromCool, stromHydro } from './strom.js';
import { ekTop, ekCat, ekUsedOk, ekUsedView, ekDevRow, ekTplBox, ekCfgSave, ekLastBuild, ekStockCard } from './einkauf.js';
import { T } from '../i18n/index.js';
import { circuitWarning, shopForecast } from './shopwarn.js';
import { icon } from './icons.js';

const $ = (s) => document.querySelector(s);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CAT_ICON = { rigs: 'rigs', parts: 'teile', asic: 'miner', holder: 'lager', cool: 'kuehlung', betrieb: 'kasten', robo: 'bauen', decor: 'deko' };
const PART_ICON = { type: 'gehaeuse', mobo: 'mainboard', cpu: 'cpu', gpu: 'gpu', psu: 'netzteil' };
const CASE_ICON = { tower: 'gehaeuse', crate: 'paket', frame6: 'rigs', frame8: 'lager', frame12: 'kasten' };
const stat = (name, value) => `<div class="shop-stat">${icon(name, 16)}<span>${value}</span></div>`;
const signedMoney = value => `${value >= 0 ? '+' : '−'}${fmtUSD(Math.abs(value))}`;
const daily = value => `<b class="number ${value >= 0 ? 'pos' : 'neg'}">${signedMoney(value)}/Tag</b>`;
const warning = msg => msg ? `<div class="rc-warn shop-hint">${icon('warnung', 16)}<span>${esc(msg)}</span></div>` : '';
const newTag = () => `<span class="new eyebrow tag">${T`NEU`}</span>`;

export const SHOP_METHODS = {
  buildAfford() {
    if (!document.body.classList.contains('show-build')) return;
    const cash = this.g.s.cash, ex = this.g.has('market') ? this.g.exchangeValue() : 0; let again = false;
    for (const card of document.querySelectorAll('#build .item[data-price]')) {
      const p = +card.dataset.price, fp = +(card.dataset.fp || p), short = p > cash; const off = !!(card.dataset.hydro || card.dataset.sold || card.dataset.full); card.classList.toggle('dis', short || off); const pb = card.querySelector('.place'); if (pb) pb.disabled = short || off;
      // Bei einem Rig bezieht sich der Hinweis auf den ganzen Bausatz.
      const m = card.querySelector('.miss');
      if (m && !card.dataset.sold && !card.dataset.hydro && !card.dataset.full) {
        const t = fp > cash ? (card.dataset.save ? this.saveText(fp, ex) : this.missText(fp, ex)) : '';
        if (m.textContent !== t) m.textContent = t;
      }
      if (card.dataset.save && fp <= cash) again = true; // jetzt reicht's: Vorschlag neu bauen
    }
    if (again && !this.affordT) this.affordT = setTimeout(() => { this.affordT = null; this.build(true); }, 50);
    for (const b of document.querySelectorAll('#build button[data-p]')) b.disabled = +b.dataset.p > cash || b.dataset.full === '1';
  },
  // Offener Katalog: Tagespreise aktualisieren, ohne die Karten neu aufzubauen
  buildPrices() {
    this.shopOffer($('#build .items'));
    if (!document.body.classList.contains('show-build')) return;
    for (const card of document.querySelectorAll('#build .item[data-id]')) {
      const it = PLACEABLE[card.dataset.id]; if (!it) continue; const p = this.g.itemPrice(it); if (+card.dataset.price === p) continue;
      if (card.dataset.rig) continue; // Rig-Karten: Preise hängen am Build, neu aufbauen reicht wöchentlich
      card.dataset.price = p; const pe = card.querySelector('.t .p'); if (pe) pe.textContent = this.money(p); const pb = card.querySelector('.place'); if (pb) pb.textContent = this.buyLabel(p);
    }
    this.buildAfford();
  },

  // ---------- Shop (Baumenü) ----------
  // Paket-Modus (Game.parcelMode, neue Spiele bis zur Werkstatt): die Kaufknöpfe bestellen – geliefert wird am nächsten Morgen als Paket vor die
  // Wohnungstür. Oben stehen Lieferstatus und der Bestand „Ausgepackt – zum Aufstellen“ (aufstellen kostet nichts mehr).
  build(force = false) {
    const el = $('#build'), g = this.g, fac = g.s.current, pm = g.parcelMode();
    if (!force && el.childElementCount) return;
    const previous = el.querySelector('.items'), scroll = previous?.scrollTop || 0;
    const activeCat = document.activeElement?.closest('#build .cats button')?.dataset.cat;
    this.lastBuildDay = g.s.day;
    el.innerHTML = '';
    const head = h(`<div class="bhead"><h2><span class="shop-title">${icon('shop')}${T`Shop`}</span>${pm ? `<span class="bsub">${T`Online-Shop · Lieferung morgen vor deine Wohnungstür`}</span>` : ''}</h2><button class="modal-x" title="${T`Schließen (Esc)`}">${icon('x', 18)}<kbd>Esc</kbd></button></div>`);
    head.querySelector('button').onclick = () => this.resume();
    el.append(head);
    const cats = h(`<div class="cats tabs" role="group" aria-label="${T`Kategorien`}"></div>`);
    const shopItems = (cat) => g.shopList(cat, fac).filter(it => !g.skillLock(it));
    const catOk = (c) => c.id === 'parts' ?
      (g.has('rigs') ? ['gpu', 'cpu', 'mobo', 'psu'] : g.s.flags.cpuStart ? ['gpu'] : []).some(type => g.partList(type).length) :
      (c.id !== 'rigs' || g.has('rigs')) && (c.id !== 'cool' || g.has('heat')) && (c.id !== 'decor' || this.decorOk()) && shopItems(c.id).length > 0;
    if (!(this.cat === 'used' && ekUsedOk(g)) && !CATEGORIES.some((c) => c.id === this.cat && catOk(c))) this.cat = (CATEGORIES.find((c) => c.id === this.catPick && catOk(c)) || CATEGORIES.find(catOk) || CATEGORIES[0]).id; // die zuletzt gewählte Rubrik bleibt gemerkt, auch wenn sie kurz fehlt
    for (const c of CATEGORIES.filter(catOk)) {
      const on = this.cat === c.id;
      const b = h(`<button class="list-row${on ? ' on' : ''}" data-cat="${c.id}" aria-pressed="${on}"><i class="row-line" aria-hidden="true"></i>${icon(CAT_ICON[c.id], 18)}<span>${esc(c.name)}</span></button>`);
      b.onclick = () => { this.cat = this.catPick = c.id; this.build(true); };
      cats.append(b);
    }
    ekCat(this, cats); // Reiter „Gebraucht“ (Gebrauchtmarkt, src/ui/einkauf.js)
    el.append(cats);
    const cs = this.capStrip(fac);
    if (cs) el.append(cs);
    const list = h('<div class="items"></div>');
    const goods = h('<div class="shop-grid"></div>');
    list.dataset.cat = this.cat;
    const showList = () => {
      list.append(goods);
      el.append(list);
      if (previous?.dataset.cat === this.cat) list.scrollTop = scroll;
      if (activeCat) cats.querySelector(`[data-cat="${activeCat}"]`)?.focus({ preventScroll: true });
    };
    this.shopOffer(list);
    this.shopTop(list, fac); // Lieferstatus und Ausgepacktes – in allen Rubriken oben
    ekTop(this, list); // Lager und Vorbestellungen (src/ui/einkauf.js)
    this.mk?.shopExtra?.(goods); // Handy (nach Deniz' Tipp, market.js)
    if (this.cat === 'used') { ekUsedView(this, goods, fac); showList(); return; }
    if (this.cat === 'parts') { this.partsView(goods); showList(); return; }
    const items = shopItems(this.cat).sort((a, b) => b.releaseDay - a.releaseDay);
    if (this.cat === 'rigs') { const kb = this.kitsBar(fac); if (kb) list.append(kb); }
    if (this.cat === 'rigs') { const tb = ekTplBox(this, fac); if (tb) list.append(tb); } // Vorlagen und Serie (src/ui/einkauf.js)
    if (this.cat === 'rigs' && g.s.lastBuild) { const lb = this.lastBuildCard(fac); if (lb) goods.append(lb); }
    if (!items.length) goods.append(h(`<div class="empty empty-state">${icon('shop', 40)}<span>${T`Noch nichts da.`}</span></div>`));
    for (const it of items) {
      if (it.kind === 'rig') { goods.append(this.rigCard(it, fac)); continue; }
      const price = g.itemPrice(it); const isNew = g.s.day - it.releaseDay < 120;
      const hy = stromHydro(g, it, fac), hyNo = hy.no; // Hydro-Miner: frei stehend mit Trockenkühler (Nr. 39), sonst Rack/Container
      let s = it.desc ? stat(CAT_ICON[it.cat] || 'info', esc(it.desc)) : '', hints = '';
      if (it.kind === 'device') {
        const of = g.devOffer(it, fac);
        const rack = g.facTier(fac) >= 1 && !it.hydro ? T`Tipp: im Regal teilen sich 8 Miner einen Stellplatz` : '';
        s = stat('hash', `${fmtHash(it.hash, it.algo)} · ${ALGO_LABEL[it.algo]}`)
          + stat('strom', fmtWatt(it.watt))
          + stat('geld', `≈ ${daily(of.net)} hier · ${this.roiText(of.roi)}`);
        if (rack) hints += `<div class="shop-hint">${icon('info', 16)}<span>${rack}</span></div>`;
        if (hy.tag) hints += warning(hy.tag.trim().replace(/^·\s*/, ''));
      }
      if (it.kind === 'cooling') {
        const text = stromCool(g, it, fac) || T`Kühlt ${fmtWatt(it.cool)} · verbraucht ${fmtWatt(it.watt)}`;
        const facts = text.split(' · ').map((part, i) => {
          const value = esc(part).replace(/(\d) ([kM]?W)\b/g, '$1\u00a0$2');
          const prefix = i ? '·\u00a0' : '';
          return !it.hydroSlots && i < 2 ? `<span class="shop-fact">${prefix}${value}</span>` : prefix + value;
        });
        s = stat('kuehlung', facts.join(' '));
      }
      if (it.kind === 'holder') s += stat('platz', `${g.slotUnits(it, fac) > 1 ? g.slotUnits(it, fac) + ' Plätze' : '1 Stellplatz'} für ${it.slots} Geräte`);
      const left = g.stockLeft(it), sold = left === 0;
      if (left !== Infinity) hints += `<div class="stock ${sold ? 'neg' : ''}">${sold ? 'Kontingent: ' + esc(g.stockText(it)) : `Kontingent: noch ${left} Stück diesen Monat`}</div>`;
      if ((it.kind === 'device' || it.kind === 'holder') && g.slotOk(fac, it) && g.rentStart(fac) > 0) hints += warning(this.rentNote(fac));
      const noSlot = pm ? !g.orderRoomOk(it) : !g.slotOk(fac, it);
      let why = this.missText(price);
      if (noSlot) {
        const max = g.slotsMax(fac);
        why = pm && g.pendingSlots() ? T`Kein Platz mehr – Bestelltes belegt die letzten Plätze`
          : g.slotsUsed(fac) >= max ? T`Alle ${max} Plätze belegt` : T`Zu wenig Platz frei`;
      }
      const card = h(`<div class="item ${price > g.s.cash || hyNo || noSlot ? 'dis' : ''}" data-price="${price}" data-id="${it.id}" ${hyNo ? 'data-hydro="1"' : ''} ${noSlot ? 'data-full="1"' : ''}><div class="t"><span lang="de">${esc(it.name)}${isNew ? newTag() : ''}</span><span class="p">${this.money(price)}</span></div><div class="s">${s}${hints}</div><div class="miss">${why}</div><div class="shop-actions"><button class="btn place" ${price > g.s.cash || hyNo || noSlot ? 'disabled' : ''} ${sold || hyNo || noSlot ? 'hidden' : ''}>${this.buyLabel(price)}</button></div></div>`);
      this.shopPicture(card, it.id, CAT_ICON[it.cat]);
      if (sold) { card.dataset.sold = '1'; card.classList.add('dis'); card.querySelector('.place').disabled = true; card.addEventListener('click', (e) => { e.stopImmediatePropagation(); this.toast(`${it.name}: ${g.stockText(it)}`, 'bad'); }); }
      card.onclick = () => {
        if (hyNo) { this.toast(hy.why, 'bad'); return; }
        if (g.parcelMode()) { this.orderItem(it); return; }
        if (!g.slotOk(fac, it)) { this.toast('Kein Platz mehr – Zeit für einen größeren Standort.', 'bad'); return; }
        if (g.itemPrice(it) > g.s.cash) { this.toast('Nicht genug Geld.', 'bad'); return; } // Preis von heute, nicht vom Öffnen
        this.resume(); this.w.startPlacement(it.id);
      };
      ekDevRow(this, card, it, fac, noSlot); // Vorbestellen, FPGA-Bausatz, „Ins Lager“ (src/ui/einkauf.js)
      if (card.dataset.lager) card.querySelector('.miss').textContent = '';
      goods.append(card);
    }
    showList();
  },
  // Deko im Shop erst mit einem Grund (Mamas Nachricht), alte Stände ohne Anlernen wie bisher
  decorOk() { const s = this.g.s; return !s.flags?.tutor || s.chapter >= 2 || s.messages.some((m) => m.id === 'mDeko'); },
  shopThumbnail(id, symbol, size) {
    let url;
    try { if (id) url = this.w.thumbnail(id); } catch { /* Symbol statt Vorschau */ }
    return url ? `<img alt="" src="${esc(url)}"/>` : icon(symbol || 'shop', size);
  },
  shopPicture(card, id, symbol) {
    card.prepend(h(`<div class="thumb">${this.shopThumbnail(id, symbol, 40)}</div>`));
  },
  // Kaufknopf: im Paket-Modus „Bestellen · X $“, sonst „Platzieren · X $“
  buyLabel(price, verb = null) { return `${verb || (this.g.parcelMode() ? 'Bestellen' : 'Platzieren')} · ${this.money(price)}`; },
  shopOffer(list) {
    if (!list) return;
    const g = this.g, offer = g.wsOffer(), card = list.querySelector('.shop-offer');
    if (!offer) { card?.remove(); return; }
    const event = g.s.ev.open, days = event.until - g.s.day;
    const left = days > 1 ? T`noch ${days} Tage` : days === 1 ? T`noch 1 Tag` : T`endet heute`;
    const label = T`Herr Lindqvist: ${offer.n}× ${PLACEABLE[offer.id].name} · ${this.money(offer.price)} statt ${this.money(offer.unit * offer.n)} · ${left}`;
    if (card) { const text = card.querySelector('span'); if (text.textContent !== label) text.textContent = label; return; }
    const tile = h(`<div class="shop-offer">${icon('info', 18)}<span>${esc(label)}</span><button class="btn small">${T`Ansehen`}</button></div>`);
    tile.querySelector('button').onclick = () => {
      if (!g.wsOffer()) { this.shopOffer(list); return; }
      this.resume(); this.evSnooze = null; this.eventCard(); this.evPill();
    };
    list.prepend(tile);
  },
  // Shop oben: was unterwegs ist, was vor der Tür liegt, und der Bestand „Ausgepackt – zum Aufstellen“
  shopTop(list, fac) {
    const g = this.g, s = g.s, groups = g.stockGroups(), parcels = s.parcels || [], orders = s.orders || [], pm = g.parcelMode();
    if (pm || parcels.length || orders.length) {
      const items = orders.flatMap(o => o.items), n = items.reduce((a, it) => a + (it.k === 'place' ? 1 : it.n || 1), 0);
      const noun = items.some(it => it.k !== 'part') ? 'Sachen' : 'Teilen', bits = [];
      if (orders.length) bits.push(`${orders.length === 1 ? 'Ein Paket' : `${orders.length} Pakete`}${n > orders.length ? ` mit ${n} ${noun}` : ''} unterwegs – kommt morgen früh`);
      else if (pm) bits.push(T`Keine Lieferung unterwegs.`);
      if (parcels.length) bits.push(`<b>${parcels.length === 1 ? 'Ein Paket' : `${parcels.length} Pakete`} vor der Wohnungstür</b>${parcels.length === 1 ? ` · ${esc(this.parcelLabel(parcels[0]))}` : ''}`);
      const bar = h(`<div class="shipbar">${icon('paket', 18, 'pkg-ic')}<span>${bits.map(bit => `<span>${bit}</span>`).join('')}</span></div>`);
      if (parcels.length && !this.w.syncParcels) { const b = h('<button class="btn small">Reinholen</button>'); b.onclick = (e) => { e.stopPropagation(); for (const p of [...parcels]) this.pickParcel(p.id); }; bar.append(b); } // Welt ohne Paket-Kartons: hier hereinholen
      list.append(bar);
    }
    if (!groups.length) return;
    const total = groups.reduce((a, x) => a + x.n, 0), box = h(`<div class="unpack"><div class="up-h">Ausgepackt <span>${total} Stück</span></div><div class="up-row"></div></div>`), row = box.querySelector('.up-row');
    for (const gr of groups) {
      const e = gr.e, def = PLACEABLE[e.type], ok = g.placeableAllowed(def, fac), full = !g.slotOk(fac, def);
      const w = def.kind === 'rig' ? (e.parts && g.partIds({ type: e.type, parts: e.parts }).length ? g.rigWatt({ type: e.type, parts: e.parts }) : 0) : def.watt || 0, warn = ok && !full ? this.rigWarn(fac, def, w) : '';
      const sub = !ok ? `Passt nicht in ${esc(FACILITY[fac].short)}` : full ? 'Hier ist kein Platz mehr' : e.moved ? stockFrom(e) || 'Umzugskiste aus der Wohnung' : e.kit ? 'Bausatz – Teile liegen im Lager' : e.ready ? `Fertig bestückt · ${e.parts?.gpus?.length || 0}× ${esc(PART[e.parts?.gpus?.[0]]?.name || 'ohne Karte')}` : def.kind === 'rig' ? 'Leeres Gehäuse' : def.kind === 'cooling' ? `Kühlt ${fmtWatt(def.cool)}` : def.kind === 'holder' ? `${e.items?.length || 0} / ${def.slots} Geräte` : def.kind === 'device' ? fmtHash(def.hash, def.algo) : 'Deko';
      const c = h(`<div class="up-card ${ok && !full ? '' : 'dis'}"><div class="up-th"></div><div class="up-t"><b>${esc(g.stockName(e))}${gr.n > 1 ? ` <em>×${gr.n}</em>` : ''}</b><span>${sub}</span>${warning(warn)}</div><button class="btn small" ${ok && !full ? '' : 'hidden disabled'}>Aufstellen</button></div>`);
      try { const url = this.w.thumbnail(e.type); if (url) c.querySelector('.up-th').append(h(`<img alt="" src="${url}"/>`)); } catch (err) { /* ohne Vorschau */ }
      c.querySelector('button').onclick = (ev) => { ev.stopPropagation(); this.placeFromStock(gr.key); };
      ekStockCard(this, c, gr); // FPGA-Bausatz: erst löten (src/ui/einkauf.js)
      row.append(c);
    }
    list.append(box);
  },
  // Monitor in der Wohnung: Online-Shop oder Börse (die Börse ist der Desktop, oben ein Knopf „Shop“ – Market.atPc)
  openShop() { if (!document.body.classList.contains('show-build')) this.toggleBuild(); },
  // Shop (B): Reiter im Browser „Shop | Börse“ (market.js) – als Fenster oder am PC-Monitor; der Katalog selbst bleibt build()
  toggleBuild() { (this.mk ||= new Market(this)).openTab('shop'); },
  // Kopfzeile im Katalog: Plätze und Strom am Standort
  capStrip(fac) {
    const g = this.g, f = FACILITY[fac], ci = this.capInfo(fac), nx = f.power[g.s.fac[fac].power + 1], sb = this.siteBits(fac);
    if (!sb.plc && !sb.pw && !sb.temp) return null; // am Anfang: nichts, was man schon braucht
    const tmp = g.summary[fac]?.temp ?? 21;
    const meter = (name, label, value, percent) => `<span class="bc-i">${icon(name, 16)}<em>${label}</em> <b class="number">${value}</b><span class="bar ${percent >= 100 ? 'bad' : percent >= 80 ? 'warn' : 'good'}" aria-hidden="true"><i style="width:${Math.min(100, percent)}%"></i></span></span>`;
    const el = h(`<div class="bcap"><span class="bc-n">${esc(f.short)}</span>
      ${sb.temp ? `<span class="bc-i ${tmp > 35 ? 'full' : ''}" title="${tmp > 35 ? 'Zu warm: Kühlung (Shop → Kühlung) hält die Geräte auf Tempo' : 'Raumtemperatur'}">${icon('temp', 16)}<b class="number">${Math.round(tmp)} °C</b></span>` : ''}
      ${sb.plc ? meter('platz', T`Platz`, ci.plc, ci.sp) : ''}
      ${sb.pw ? meter('strom', T`Strom`, ci.pw, ci.pp) : ''}
      ${nx && g.has('company') && ci.pp >= 60 ? '<button class="btn small bc-up">Strom ausbauen</button>' : ''}</div>`);
    const b = el.querySelector('.bc-up'); if (b) b.onclick = () => { this.resume(); this.company('expansions'); };
    return el;
  },
  // Rig-Karte: Vorschlag aus dem, was man sich gerade leisten kann (Bausatz bzw. fertig bestückt), selbst zusammenstellen, nur Gehäuse.
  // Klick kauft genau die gezeigte Zusammenstellung (Preis/Verfügbarkeit werden geprüft). Reicht das Geld für gar nichts: „Spar noch X $“.
  rigCard(it, fac) {
    const g = this.g, pm = g.parcelMode(), lock = !g.readyOk(it.id), rd = !lock, el = g.elecPrice(fac), cp = g.itemPrice(it), full = pm ? !g.orderRoomOk(it) : !g.slotOk(fac, it), isNew = g.s.day - it.releaseDay < 120;
    const r0 = g.readyRig(it.id, fac, g.s.cash, rd), r = r0 && r0.price <= g.s.cash ? g.buildStats(r0, fac, rd, g.s.day, el) : null; // Strom wie im Inspektor (Pauschale = 0)
    const entry = r ? null : this.rigEntry(it, fac, rd), price = r ? r.price : entry ? entry.price : cp;
    const cfg = r ? { type: r.type, mobo: r.mobo, cpu: r.cpu, psu: r.psu, gpu: r.gpu, n: r.n } : null;
    const offer = r || entry;
    const spec = offer
      ? stat('gpu', `${r ? (lock ? 'Bausatz' : 'Fertig') : 'Einstieg'}: ${offer.n}× ${esc(PART[offer.gpu]?.name || T`ohne Grafikkarte`)}`)
        + stat('strom', fmtWatt(offer.watt))
        + stat('geld', `schürft ≈ ${daily(offer.net)}${r ? ` · ${this.roiText(lock ? (r.net > 0 ? (r.price + this.kitLic(fac)) / r.net : Infinity) : r.roi)}` : ''}`)
      : stat('gpu', T`bis ${this.rigSlots(it)} Grafikkarten`);
    const fd = full ? 'data-full="1"' : '', warn = r && !full ? this.rigWarn(fac, it, r.watt) : '', cid = g.readyBy(it.id);
    const main = !r || full ? '' : lock ? `<button class="btn small wide rc-kit" data-p="${r.price}" title="${pm ? 'Gehäuse und Teile kommen morgen im Paket – auspacken, aufstellen, selbst einbauen' : 'Gehäuse wird aufgestellt, die Teile liegen im Lager – selbst einbauen'}">${pm ? 'Bausatz bestellen' : 'Als Bausatz'} · ${this.money(r.price)}</button>` : `<button class="btn small wide rc-ready" data-p="${r.price}" title="${cid ? `Fertig montiert von ${esc(CONTACT[cid].name)} · ${Math.round(g.buildFee(it.id) * 100)} % Montage` : 'Fertig montiert'}">${pm ? 'Fertig bestellen' : 'Fertig bestückt'} · ${this.money(r.price)}</button>`;
    const save = !r && !full && entry; // nichts bezahlbar: statt eines leeren Kastens „Spar noch X $“
    const card = h(`<div class="item rigc ${full || price > g.s.cash ? 'dis' : ''}" data-rig="1" data-price="${price}" data-fp="${price}" data-id="${it.id}" ${save ? 'data-save="1"' : ''} ${fd}><div class="t"><span lang="de">${esc(it.name)}${isNew ? newTag() : ''}</span><span class="p">${save ? 'ab ' : ''}${this.money(price)}</span></div><div class="s">${spec}${warning(warn)}</div>${lock && cid ? this.lockLine(cid) : ''}<div class="miss ${save ? 'rc-save' : ''}">${full ? (pm && g.pendingSlots() ? 'Kein Platz mehr – Bestelltes belegt die letzten Plätze' : 'Kein Platz mehr – Zeit für einen größeren Standort') : save ? this.saveText(price) : ''}</div><div class="shop-actions"${full ? ' hidden' : ''}><button class="btn rc-cfg shop-action" data-p="0" ${fd} ${full ? 'disabled' : ''} title="Teile selbst wählen${lock ? '' : ': als Bausatz oder fertig montiert'}">Selbst bauen</button><div class="rc-row"><button class="btn small rc-case" data-p="${cp}" ${fd} ${full || cp > g.s.cash ? 'disabled' : ''} title="Leeres Gehäuse – Teile einzeln einbauen">Gehäuse · ${this.money(cp)}</button>${main}</div></div></div>`);
    this.shopPicture(card, it.id, 'rigs');
    const go = (fn) => (e) => { e?.stopPropagation(); if (g.parcelMode() ? !g.orderRoomOk(it) : !g.slotOk(fac, it)) { this.toast(g.parcelMode() ? `${esc(g.orderWhy(it))}.` : 'Kein Platz mehr – Zeit für einen größeren Standort.', 'bad'); return; } fn(); };
    // gekauft wird genau die gezeigte Zusammenstellung; hat sich der Preis spürbar geändert oder ist ein Teil ausgelaufen: Katalog neu
    const buy = (c, ready, shown) => go(() => {
      const blk = g.buildBlocked(c), now = blk ? 0 : g.buildStats(c, fac, ready).price;
      if (blk || Math.abs(now - shown) > Math.max(2, shown * 0.02)) { this.toast(blk ? `${esc(blk)} gibt es nicht mehr.` : `Neuer Preis: ${this.money(now)}.`, 'info', 4500); this.build(true); return; }
      this.startBuild(c, ready);
    });
    const ready = cfg ? buy(cfg, true, r.price) : null, kit = cfg ? buy(cfg, false, r.price) : null;
    const caseOnly = go(() => { if (g.itemPrice(it) > g.s.cash) { this.toast('Nicht genug Geld.', 'bad'); return; } if (g.parcelMode()) { this.orderItem(it); return; } this.resume(); this.w.startPlacement(it.id); });
    card.querySelector('.rc-ready')?.addEventListener('click', ready);
    card.querySelector('.rc-kit')?.addEventListener('click', kit);
    card.querySelector('.rc-case').onclick = caseOnly;
    card.querySelector('.rc-cfg').onclick = go(() => this.configurator(it.id, null, true));
    this.lockWire(card);
    card.onclick = card.querySelector('.rc-cfg').onclick;
    return card;
  },
  // Wie viele Grafikkarten passen wirklich? (Rahmen und das Mainboard mit den meisten Plätzen, das es gerade gibt)
  rigSlots(it) { const mbs = this.g.partList('mobo'); return Math.min(it.maxGpu, mbs.length ? Math.max(...mbs.map((m) => m.slots)) : it.maxGpu); },
  // Günstigster sinnvoller Einstieg: 1 Karte, billigstes Board und CPU, kleinstes passendes Netzteil (für „Spar noch X $“)
  rigEntry(it, fac, ready) {
    const g = this.g, el = g.elecPrice(fac), np = g.psuCount({ type: it.id }), pr = (x) => g.itemPrice(x);
    const mb = g.partList('mobo').filter((m) => Math.min(m.slots, it.maxGpu) >= 1).sort((a, b) => pr(a) - pr(b))[0], cpu = [...g.partList('cpu')].sort((a, b) => pr(a) - pr(b))[0], psus = [...g.partList('psu')].sort((a, b) => a.cap - b.cap);
    if (!mb || !cpu || !psus.length) return null;
    let best = null;
    for (const gp of g.partList('gpu')) { const ps = psus.find((x) => x.cap * np >= 25 + mb.watt + cpu.watt + gp.watt); if (!ps) continue; const st = g.buildStats({ type: it.id, mobo: mb.id, cpu: cpu.id, psu: ps.id, gpu: gp.id, n: 1 }, fac, ready, g.s.day, el); if (st.ok && st.net > 0 && (!best || st.price < best.price)) best = st; }
    return best;
  },
  saveText(price, ex = null) { const g = this.g, gap = price - g.s.cash; if (!(gap > 0)) return ''; ex ??= g.has('market') ? g.exchangeValue() : 0; return `Spar noch ${this.money(gap)}${ex >= gap ? ` – oder verkauf Bitcoin an der Börse (${KH('market')})` : ''}`; },
  // Katalog: offene Bausätze am Standort in einem Rutsch fertig schrauben
  kitsBar(fac) {
    const g = this.g, k = g.kitsOpen(fac); if (!k.length) return null; const n = k.reduce((a, o) => a + g.kitPlan(o).length, 0);
    const el = h(`<div class="kitbar"><div class="kb-t">${icon('mainboard', 18)}<b>${k.length} ${k.length === 1 ? 'Bausatz wartet' : 'Bausätze warten'}</b> aufs Einbauen · ${n} Teile im Lager</div><button class="btn small">${k.length === 1 ? 'Fertig schrauben' : 'Alle fertig schrauben'}</button></div>`);
    el.querySelector('button').onclick = (e) => { e.stopPropagation(); this.assembleAllUI(fac); };
    return el;
  },
  // Passt noch einer rein, ohne dass es zu heiß wird oder der Anschluss nicht reicht?
  rigWarn(fac, def, watt) {
    const sm = this.g.summary?.[fac]; if (!sm || !watt) return '';
    const forecast = shopForecast(this.g, fac, def, watt);
    if (forecast.circuit?.overload) return circuitWarning(forecast.circuit);
    if (sm.tripped) return '';
    const rent = this.g.rentStart?.(fac) || 0; // erstes Gerät an einem Miet-Standort: der Mietvertrag startet (sonst ruht er)
    return sm.watt + watt > sm.capKw * 1000 ? 'Anschluss reicht nicht – erst Strom ausbauen' : forecast.hot ? 'Wird hier zu heiß – erst Kühlung aufstellen' : rent > 0 ? this.rentNote(fac) : '';
  },
  lastBuildCard(fac) {
    const g = this.g, lb = g.s.lastBuild; if (!lb || g.buildBlocked(lb) || !g.placeableAllowed(PLACEABLE[lb.type], fac)) return null;
    const lock = lb.ready && !g.readyOk(lb.type), ready = lb.ready && !lock; // fertig montiert gesperrt (z. B. alter Stand): als Bausatz wiederholen
    const pm = g.parcelMode(), st = g.buildStats(lb, fac, ready, g.s.day, g.elecPrice(fac)), full = pm ? !g.orderRoomOk(PLACEABLE[lb.type]) : !g.slotOk(fac, PLACEABLE[lb.type]), fd = full ? 'data-full="1"' : '';
    const specs = stat('gpu', `${esc(PLACEABLE[lb.type].name)} · ${st.n}× ${esc(PART[lb.gpu]?.name || 'ohne Grafikkarte')}`)
      + stat('bauen', `${ready ? `fertig montiert${g.readyBy(lb.type) ? ` von ${esc(CONTACT[g.readyBy(lb.type)].name)}` : ''}` : 'als Bausatz zum Selbsteinbauen'}`)
      + stat('geld', `≈ ${daily(st.net)} · ${this.roiText(st.roi)}`);
    const card = h(`<div class="item rigc lastb ${full || st.price > g.s.cash ? 'dis' : ''}" data-rig="1" data-price="${st.price}" ${fd}><div class="t"><span>Wie zuletzt</span><span class="p">${this.money(st.price)}</span></div><div class="s">${specs}${!full && st.ok ? warning(this.rigWarn(fac, PLACEABLE[lb.type], st.watt)) : ''}</div>${lock ? this.lockLine(g.readyBy(lb.type)) : ''}<div class="miss">${full ? 'Kein Platz mehr – Zeit für einen größeren Standort' : ''}</div><div class="shop-actions"${full ? ' hidden' : ''}><button class="btn wide lb-again" data-p="${st.price}" ${fd} ${full || st.price > g.s.cash ? 'disabled' : ''}>${lock ? (pm ? 'Nochmal als Bausatz bestellen' : 'Nochmal als Bausatz') : pm ? 'Nochmal bestellen' : 'Nochmal bauen'} · ${this.money(st.price)}</button><div class="rc-row"><button class="btn small lb-edit" data-p="0" ${fd}>Ändern</button></div></div></div>`);
    this.shopPicture(card, lb.type, 'rigs');
    const again = card.querySelector('.lb-again'), edit = card.querySelector('.lb-edit');
    again.onclick = (e) => { e.stopPropagation(); this.startBuild(lb, ready); };
    edit.onclick = (e) => { e.stopPropagation(); this.configurator(lb.type, lb, true); };
    this.lockWire(card);
    ekLastBuild(this, card, lb); // „Als Vorlage“ (Serienbau, src/ui/einkauf.js)
    card.onclick = () => this.startBuild(lb, ready);
    return card;
  },
  // Build kaufen und hinstellen (mehrere hintereinander: Platzier-Modus bleibt an)
  startBuild(cfg, ready) {
    const g = this.g, fac = g.s.current, st = g.buildStats(cfg, fac, ready), blk = g.buildBlocked(cfg);
    if (blk) { this.toast(`${esc(blk)} gibt es nicht mehr zu kaufen.`, 'bad'); return; }
    if (ready && !g.readyOk(cfg.type)) { this.toast('Fertig montiert gibt’s erst über einen Kontakt.', 'info', 3500); return; }
    if (!st.ok) { this.toast(esc(st.why), 'bad'); return; }
    const pm = g.parcelMode();
    if (pm ? !g.orderRoomOk(PLACEABLE[cfg.type]) : !g.slotOk(fac, PLACEABLE[cfg.type])) { this.toast(pm ? `${esc(g.orderWhy(PLACEABLE[cfg.type]) || 'Kein Platz mehr')}.` : 'Kein Platz mehr – Zeit für einen größeren Standort.', 'bad'); return; }
    if (st.price > g.s.cash) { this.toast(`${this.missText(st.price).replace('\n', ' · ')}.`, 'bad'); return; }
    if (pm) { // Paket-Modus: bestellen statt hinstellen – morgen früh vor der Tür, dann „Ausgepackt“ → Aufstellen
      if (!g.orderBuild(cfg, fac, ready)) {
        const blocked = g.buildBlocked(cfg);
        const why = blocked ? `${blocked} gibt es nicht mehr zu kaufen` : g.orderWhy(PLACEABLE[cfg.type]);
        this.toast(`${esc(why || 'Bestellen ging nicht')}.`, 'bad'); return;
      }
      if (this.modalKind === 'config') this.closeModal();
      this.ordered(`${cfg.type === 'tower' ? (ready ? 'Mining-PC' : 'Mining-PC (Bausatz)') : PLACEABLE[cfg.type].name}${ready ? (cfg.type === 'tower' ? '' : ' (fertig bestückt)') : cfg.type === 'tower' ? '' : ' als Bausatz'}${st.n ? ` mit ${st.n}× ${PART[cfg.gpu]?.name || 'Karte'}` : ''}`, ready ? '' : ' Die Teile kommen mit ins Paket.');
      if (document.body.classList.contains('show-build')) this.build(true); return;
    }
    this.resume();
    this.w.startPlacement(cfg.type, null, { type: cfg.type, rot: 0, coin: 'auto', parts: ready ? st.parts : { mobo: null, cpu: null, psu: null, gpus: [] }, build: { type: cfg.type, mobo: cfg.mobo, cpu: cfg.cpu, psu: cfg.psu, gpu: cfg.gpu, n: st.n }, ready });
  },
  // Konfigurator: Gehäuse, Mainboard, CPU, Grafikkarten, Netzteil – live Hashrate, Watt, Ertrag, Amortisation.
  // Vorbelegt „wie dein PC“ (sonst das Bezahlbare). fromShop: Esc führt zurück in den Shop.
  configurator(type, cfg0 = null, fromShop = false) {
    const g = this.g, fac = g.s.current;
    const shopCat = this.cat;
    const base = cfg0 || this.likeMyPc(type) || g.readyRig(type, fac, g.s.cash, false) || { type };
    const cfg = { type: base.type || type, mobo: base.mobo, cpu: base.cpu, psu: base.psu, gpu: base.gpu,
      n: Math.max(1, base.n ?? 1), psuWant: base.psuWant ?? base.psu };
    const body = h(`<div class="cfgr">
      <h2 class="modal-head">${icon('bauen')}${T`PC zusammenstellen`}</h2>
      <div class="cf-scroll"><p class="cf-x"></p><div class="cf-columns">
        <div class="cf-grid"></div>
        <div class="cf-preview"><div class="cf-sum"></div></div>
      </div></div>
      <div class="modal-actions"><div class="cf-why" role="status"></div><div class="cf-buttons">
        ${fromShop ? `<button class="btn cf-back">${T`Zurück`}</button>` : ''}
        <div class="cf-go"></div>
      </div></div>
    </div>`);
    const grid = body.querySelector('.cf-grid'), sum = body.querySelector('.cf-sum');
    const scroll = body.querySelector('.cf-scroll');
    const goEl = body.querySelector('.cf-go'), whyEl = body.querySelector('.cf-why'), cfx = body.querySelector('.cf-x');
    const preview = body.querySelector('.cf-preview'), el = g.elecPrice(fac);
    const val = it => {
      const coin = g.bestCoin(it.hash, it.vram);
      return (coin ? g.revenueNow(it.hash, coin, it.vram) : 0) - (it.watt / 1000) * 24 * el;
    };
    let previewType, opened;
    const closeList = () => {
      if (!opened) return;
      const trigger = opened;
      opened = null;
      trigger.setAttribute('aria-expanded', 'false');
      trigger.nextElementSibling.hidden = true;
    };
    body.onkeydown = e => {
      if (e.key !== 'Escape' || e.repeat) return;
      if (opened) {
        const trigger = opened;
        closeList();
        trigger.focus({ preventScroll: true });
      } else if (!this.escLocal()) return;
      e.preventDefault();
      e.stopPropagation();
    };
    grid.addEventListener('focusout', e => {
      if (opened && !opened.parentElement.contains(e.relatedTarget)) closeList();
    });
    const choose = (key, label, list, detail = () => '', quantity = 1) => {
      const current = list.find(it => it.id === cfg[key]) || list[0];
      const row = h(`<div class="cf-r${list.length < 2 ? ' one' : ''}" data-cf-part="${key}"><span class="cf-label">${label}</span></div>`);
      grid.append(row);
      if (!current) {
        row.append(h(`<b class="cf-none">${key === 'gpu' ? T`Keine Grafikkarte im Handel` : T`Nicht im Handel`}</b>`));
        return;
      }
      const part = it => {
        const description = detail(it);
        const picture = key === 'type' ? `<span class="cf-part-thumb">${this.shopThumbnail(it.id, CASE_ICON[it.id], 32)}</span>` : icon(PART_ICON[key], 18);
        return `${picture}<span class="cf-name"><b>${esc(it.name)}</b>${description ? `<small>${esc(description)}</small>` : ''}</span><span class="number">${this.money(g.itemPrice(it) * quantity)}</span>`;
      };
      if (list.length === 1) {
        row.append(h(`<div class="cf-current list-row" data-value="${current.id}">${part(current)}</div>`));
        return;
      }
      const trigger = h(`<button class="cf-choice list-row" data-value="${current.id}" aria-expanded="false" aria-controls="cf-parts-${key}" aria-label="${esc(T`${label}: ${current.name}`)}">${part(current)}${icon('weiter', 16, 'cf-chevron')}</button>`);
      const options = h(`<div class="cf-options" id="cf-parts-${key}" role="group" aria-label="${esc(label)}" hidden></div>`);
      for (const it of list) {
        const selected = it.id === current.id;
        const option = h(`<button class="cf-option list-row${selected ? ' on' : ''}" data-value="${it.id}" aria-pressed="${selected}"><i class="row-line" aria-hidden="true"></i>${part(it)}</button>`);
        option.onclick = () => {
          cfg[key] = it.id;
          if (key === 'psu') cfg.psuWant = it.id;
          render();
          grid.querySelector(`[data-cf-part="${key}"] .cf-choice`)?.focus({ preventScroll: true });
        };
        options.append(option);
      }
      trigger.onclick = () => {
        const wasOpen = opened === trigger;
        closeList();
        if (wasOpen) return;
        opened = trigger;
        options.hidden = false;
        trigger.setAttribute('aria-expanded', 'true');
        const viewport = scroll.getBoundingClientRect(), anchor = trigger.getBoundingClientRect();
        const scale = viewport.height / scroll.offsetHeight || 1;
        const above = (anchor.top - viewport.top) / scale, below = (viewport.bottom - anchor.bottom) / scale;
        options.style.removeProperty('--cf-options-space');
        const height = options.offsetHeight;
        const up = below < height && above > below;
        options.classList.toggle('cf-up', up);
        options.style.setProperty('--cf-options-space', `${Math.max(0, Math.min(height, up ? above : below))}px`);
        const selected = options.querySelector('.on');
        options.scrollTop = selected.offsetTop - (options.clientHeight - selected.offsetHeight) / 2;
        selected.focus({ preventScroll: true });
      };
      row.append(trigger, options);
    };
    const render = () => {
      closeList();
      grid.replaceChildren();
      goEl.replaceChildren();
      const rigs = PLACEABLES.filter(x => x.kind === 'rig' && g.available(x) && g.placeableAllowed(x, fac));
      if (rigs.length && !rigs.some(x => x.id === cfg.type)) cfg.type = rigs[0].id;
      if (previewType !== cfg.type) {
        preview.querySelector('.thumb')?.remove();
        this.shopPicture(preview, cfg.type, CASE_ICON[cfg.type]);
        previewType = cfg.type;
      }
      const cid = g.readyBy(cfg.type), lock = !g.readyOk(cfg.type), met = cid && g.contactMet(cid);
      const pm = g.parcelMode(), fee = Math.round(g.buildFee(cfg.type) * 100);
      cfx.textContent = (pm ? T`Die Teile kommen ins Lager, du baust sie selbst ein – Lieferung morgen früh.` : T`Die Teile kommen ins Lager, du baust sie selbst ein.`)
        + (lock ? '' : cid ? T` Fertig montiert läuft er sofort (+${fee} % bei ${CONTACT[cid].name}).` : T` Fertig montiert läuft er sofort (+${fee} %).`);
      const np = g.psuCount({ type: cfg.type });
      choose('type', T`Gehäuse`, rigs);
      const mbl = g.partList('mobo');
      if (!mbl.some(x => x.id === cfg.mobo)) cfg.mobo = mbl[0]?.id;
      choose('mobo', T`Mainboard`, mbl, it => T`${Math.min(it.slots, PLACEABLE[cfg.type].maxGpu)} Plätze`);
      const cpl = [...g.partList('cpu')].sort((a, b) => g.itemPrice(a) - g.itemPrice(b));
      if (!cpl.some(x => x.id === cfg.cpu)) cfg.cpu = cpl[0]?.id;
      choose('cpu', T`Prozessor`, cpl, it => fmtWatt(it.watt));
      const gl = [...g.partList('gpu')].sort((a, b) => val(b) / g.itemPrice(b) - val(a) / g.itemPrice(a));
      if (!gl.some(x => x.id === cfg.gpu)) cfg.gpu = gl[0]?.id;
      choose('gpu', T`Grafikkarte`, gl, it => T`${signedMoney(val(it))}/Tag`);
      const cap = Math.max(1, g.buildCap(cfg));
      cfg.n = gl.length ? Math.max(1, Math.min(cfg.n, cap)) : 0;
      if (gl.length) {
        const step = (cls, label, symbol, off) => `<button class="btn icon ${cls}" aria-label="${label}" aria-disabled="${off}">${icon(symbol, 16)}</button>`;
        const count = h(`<div class="cf-count" role="group" aria-label="${T`Anzahl`}" data-max="${cap}">
          <span>${T`Anzahl`}</span>
          ${step('cf-less', T`Eine Grafikkarte weniger`, 'minus', cfg.n === 1)}
          <output class="number" aria-live="polite">${cfg.n}</output>
          ${step('cf-more', T`Eine Grafikkarte mehr`, 'plus', cfg.n === cap)}
        </div>`);
        for (const [cls, delta] of [['.cf-less', -1], ['.cf-more', 1]]) {
          const btn = count.querySelector(cls);
          btn.onclick = () => {
            if (btn.getAttribute('aria-disabled') === 'true') return;
            cfg.n += delta;
            render();
            grid.querySelector(cls).focus({ preventScroll: true });
          };
        }
        grid.append(count);
      }
      const w0 = 25 + [cfg.mobo, cfg.cpu].filter(Boolean).reduce((a, id) => a + (PART[id].watt || 0), 0)
        + (cfg.gpu ? PART[cfg.gpu].watt * cfg.n : 0);
      const psl = [...g.partList('psu')].sort((a, b) => a.cap - b.cap);
      const fits = psl.filter(x => x.cap * np >= w0), fit = fits[0], want = fits.find(x => x.id === cfg.psuWant);
      // Bei kleinerer Last wieder das ursprünglich gewählte Netzteil nehmen.
      cfg.psu = want?.id || fit?.id || psl.at(-1)?.id;
      choose('psu', np > 1 ? T`Netzteile (2 Stück)` : T`Netzteil`, fit ? fits : psl,
        it => np > 1 || !it.name.includes(`${it.cap} W`) ? fmtWatt(it.cap * np) : '', np);
      const kit = g.buildStats(cfg, fac, false, g.s.day, el), rd = g.buildStats(cfg, fac, true, g.s.day, el);
      const algo = kit.coin ? g.coinAlgo(kit.coin) : null;
      const osTxt = !g.skOn?.() || g.osAutoOk?.(fac) ? '' : g.knows?.('linux') ? T`Linux · gratis` : T`Windows 7 · ${this.money(g.osPrice('win'))}`;
      const lic = this.kitLic(fac), roiKit = kit.net > 0 ? (kit.price + lic) / kit.net : Infinity;
      const system = osTxt && (lic ? `${osTxt} · ${lock ? T`kommt beim Installieren dazu` : T`beim Bausatz extra · fertig schon drauf`}` : osTxt);
      const cn = kit.coin ? kit.rev / (g.price(kit.coin) || 1) : 0;
      const pausch = el === 0 && kit.watt > 0;
      const forecast = shopForecast(g, fac, PLACEABLE[cfg.type], kit.watt), circuit = forecast?.circuit;
      const roi = lock ? roiKit : rd.roi;
      const row = (label, value, cls = '') => `<div class="k">${label}</div><div class="v ${cls}">${value}</div>`;
      const hash = algo ? fmtHash(kit.hash[algo] || 0, algo) : '–';
      const help = (value, id, label, hot = false) => `<span class="cf-help${hot ? ' cf-hot' : ''}" tabindex="0" aria-describedby="${id}">${value} ${icon(hot ? 'warnung' : 'info', 16)}
        <span class="cf-tooltip" role="tooltip" id="${id}">${esc(label)}</span></span>`;
      const hashWithInfo = system ? help(hash, 'cf-system', T`System: ${system}`) : hash;
      const use = T`${fmtWatt(kit.watt)} von ${fmtWatt(kit.cap)}`;
      const heat = forecast && T`${fmtWatt(kit.watt)} · Raum danach ≈ ${Math.round(forecast.temp)} °C`;
      const heatInfo = heat ? help(use, 'cf-heat', `${T`Abwärme`}: ${heat}`, forecast.hot) : use;
      const showCircuit = circuit ? row(T`Stromkreis`, T`Kreis ${circuit.name}: ${circuit.before} % → ${circuit.after} %`
        + (circuit.overload ? `<small class="cf-circuit-warn">${icon('warnung', 16)}<span>${esc(circuitWarning(circuit))}</span></small>` : ''), circuit.overload ? 'neg' : '') : '';
      const coin = kit.coin ? `<span class="cf-coin">${kit.coin === 'BTC' ? icon('btc', 16) : ''}≈ ${cn >= 10 ? Math.round(cn).toLocaleString('de-DE') : fmtCoin(cn)} ${kit.coin}</span>` : '';
      sum.innerHTML = `<div class="kv">
        ${row(T`Rechenleistung`, hashWithInfo)}
        ${row(T`Verbrauch`, heatInfo, kit.cap && kit.watt > kit.cap ? 'neg' : '')}
        ${showCircuit}
        ${row(T`Ertrag / Tag`, kit.coin ? `<span class="pos">${signedMoney(kit.rev)}</span> ${coin}` : '–')}
        ${row(T`Strom`, pausch ? T`Pauschale in der Warmmiete` : `−${fmtUSD(kit.rev - kit.net)}/Tag`, pausch ? '' : 'neg')}
        ${pausch ? '' : row(T`Gewinn / Tag`, signedMoney(kit.net), `cf-profit ${kit.net >= 0 ? 'pos' : 'neg'}`)}
        ${row(T`Geld wieder drin`, Number.isFinite(roi) ? T`nach ${Math.max(1, Math.round(roi)).toLocaleString('de-DE')} Tagen` : T`lohnt sich hier nicht`)}
      </div>`;
      const full = pm ? !g.orderRoomOk(PLACEABLE[cfg.type]) : !g.slotOk(fac, PLACEABLE[cfg.type]);
      const problem = !kit.ok && (psl.length && !fit ? T`Kein Netzteil schafft das – weniger Karten.` : kit.why);
      whyEl.textContent = problem || (full ? (pm && g.pendingSlots() ? T`Kein Platz mehr – Bestelltes belegt die letzten Plätze.` : T`Kein Platz mehr – Zeit für einen größeren Standort.`)
        : kit.price > g.s.cash ? `${this.saveText(kit.price)}.` : '');
      ekCfgSave(this, goEl, cfg);
      if (!full && !problem) {
        const buy = (label, st, ready, tip) => {
          const price = this.money(st.price).replace(/ /g, '\u00a0');
          const b = h(`<button class="btn cf-buy" ${st.price > g.s.cash ? 'disabled' : ''} title="${esc(tip)}">${label} · ${price}</button>`);
          b.onclick = () => this.startBuild(cfg, ready);
          goEl.append(b);
          return b;
        };
        if (lock && met) {
          const br = h(`<button class="btn cf-call" title="${esc(this.lockText(cid).long)}">${esc(T`${CONTACT[cid].name} anrufen`)}</button>`);
          br.onclick = () => { this.callContact(cid); this.configurator(cfg.type, cfg, fromShop); };
          goEl.append(br);
        }
        const bk = buy(T`Bausatz`, kit, false, T`Die Teile liegen im Lager, du baust sie selbst ein.`);
        const br = lock ? null : buy(T`Fertig`, rd, true, T`Fertig montiert, läuft sofort.`);
        const main = br && !br.disabled ? br : bk;
        if (!main.disabled) main.classList.add('primary');
      }
    };
    render();
    this.openModal(body, 'cfg w-l', 'config');
    this.modalBack = fromShop ? 'shop' : null;
    if (fromShop) {
      body.querySelector('.cf-back').onclick = () => this.escLocal();
      if (this.mk?.where) this.onModalClose = () => {
        this.cat = shopCat;
        this.mk.backToShop();
        $('#build .cats button.on')?.focus({ preventScroll: true });
      };
    }
  },
  // „Wie dein PC“: die Teile des ersten PCs, sofern es sie noch zu kaufen gibt
  likeMyPc(type) {
    const g = this.g, pc = g.facObjects('kinder').find((o) => g.isFirstPc(o)), p = pc?.parts; if (!p || type !== 'tower') return null;
    const ok = (id) => id && PART[id] && g.available(PART[id]); if (![p.mobo, p.cpu, p.psu, p.gpus[0]].every(ok)) return null;
    return { type, mobo: p.mobo, cpu: p.cpu, psu: p.psu, gpu: p.gpus[0], n: p.gpus.length };
  },
  // Katalog „Teile“: Lager + Handel (Grafikkarten, Prozessoren, Mainboards, Netzteile)
  partsView(list) {
    const g = this.g, fac = g.s.current, more = g.has('rigs'), el = g.elecPrice(fac), multi = g.has('coins'); // Prozessoren, Mainboards, Netzteile erst mit „Mehr PCs“
    const tabsWithParts = (more ? ['gpu', 'cpu', 'mobo', 'psu'] : ['gpu']).filter(type => g.partList(type).length);
    const active = tabsWithParts.includes(this.partTab) ? this.partTab : tabsWithParts[0] || 'gpu';
    const NAMES = { gpu: 'Grafikkarten', cpu: 'Prozessoren', mobo: 'Mainboards', psu: 'Netzteile' };
    if (more) {
      const tabs = h(`<div class="pv-tabs seg">${tabsWithParts.map(type => `<button class="btn small ${type === active ? 'on' : ''}" data-t="${type}" aria-pressed="${type === active}">${icon(PART_ICON[type], 16)}${NAMES[type]}</button>`).join('')}</div>`);
      for (const button of tabs.querySelectorAll('button')) button.onclick = () => {
        this.partTab = button.dataset.t;
        this.build(true);
        $('#build .pv-tabs .on')?.focus({ preventScroll: true });
      };
      list.append(tabs);
    }
    const pm = g.parcelMode(), pend = g.pendingParts(), pn = Object.values(pend).reduce((a, n) => a + n, 0);
    const bag = g.bagList(), bc = g.bagCount();
    if (bag.length) { // Lager nur, wenn etwas drin ist (Unterwegs steht schon oben im Lieferstatus)
      const bx = h(`<div class="pv-bag"><div class="pv-h">Dein Lager${bag.length ? ` · ${bc} ${bc === 1 ? 'Teil' : 'Teile'} · Restwert ${this.money(g.bagValue())}` : ''}${pn ? ` · ${pn} unterwegs oder vor der Tür` : ''}</div></div>`);
      for (const b of bag) { const c = h(`<span class="pv-chip">${icon(PART_ICON[b.part.type], 16)}<b>${b.n}×</b> ${esc(b.part.name)}<button class="btn small" title="Ein Stück verkaufen">+${this.money(g.partResale(b.id))}</button></span>`); c.querySelector('button').onclick = (e) => { e.stopPropagation(); g.sellPart(b.id, 1); this.audio?.cash?.(); }; bx.append(c); }
      list.append(bx);
    }
    const kb = this.kitsBar(fac); if (kb) list.append(kb);
    const val = (it) => { const c = g.bestCoin(it.hash, it.vram); const r = c ? g.revenueNow(it.hash, c, it.vram) : 0; return { c, r, net: r - (it.watt / 1000) * 24 * el }; };
    let parts = g.partList(active);
    if (active === 'gpu') parts = [...parts].sort((a, b) => val(b).net / g.itemPrice(b) - val(a).net / g.itemPrice(a));
    if (active === 'psu') parts = [...parts].sort((a, b) => a.cap - b.cap);
    const bestId = active === 'gpu' && parts.length > 1 && val(parts[0]).net > 0 ? parts[0].id : null;
    const cards = parts.length === 4 ? h('<div class="shop-grid shop-grid-parts"></div>') : list;
    if (cards !== list) list.append(cards);
    for (const it of parts) {
      const price = g.itemPrice(it), n = g.bagN(it.id), isNew = g.s.day - it.releaseDay < 120;
      let spec = '', hint = '';
      if (active === 'gpu') {
        const v = val(it), algo = v.c && g.coinAlgo(v.c);
        spec = stat('strom', `${it.watt} W${multi ? ` · ${fmtNum(it.vram, it.vram < 1 ? 1 : 0)} GB` : ''}${algo ? ` · ${fmtHash(it.hash[algo] || 0, algo)}` : ''}`)
          + stat('geld', `schürft allein ≈ ${daily(v.net)}${v.c && multi ? ` mit ${COIN[v.c].name}` : ''}`);
        const rigs = g.facObjects(fac).filter(o => o.parts?.mobo && o.parts.psu && PLACEABLE[o.type]?.kind === 'rig' && o.parts.gpus.length < g.rigGpuCap(o));
        if (rigs.length && rigs.every(o => g.psuWhy(o, it.id))) {
          const need = Math.min(...rigs.map(o => g.wattAfter(o, it.id)));
          hint = `<div class="shop-hint rc-warn">${icon('warnung', 16)}<span>${T`Netzteil zu schwach (ab ${need} W)`}${more ? '' : ` <span class="pv-psu">${T`Ein stärkeres gibt’s beim Einbau dazu`}</span>`}</span></div>`;
        }
      }
      if (active === 'cpu') spec = stat('strom', `${it.watt}\u00a0W${it.hash.sha256 ? ` · ${fmtHash(it.hash.sha256, 'sha256').replace(' ', '\u00a0')}` : ''}`);
      if (active === 'mobo') spec = stat('platz', T`${it.slots} Grafikkarten-Plätze · ${it.watt} W`);
      if (active === 'psu') {
        const details = [it.name.includes(`${it.cap} W`) ? '' : `${it.cap} W`, it.cap >= 1600 ? T`Große Rahmen brauchen zwei` : ''].filter(Boolean).join(' · ');
        if (details) spec = stat('strom', details);
      }
      const pending = pend[it.id];
      if (n || pending) spec += stat('lager', [n ? `<b class="pv-n">${T`Im Lager: ${n}`}</b>` : '', pending ? `<b class="pv-n pv-pending">${T`Unterwegs: ${pending}`}</b>` : ''].filter(Boolean).join(' · '));
      const card = h(`<div class="item part ${price > g.s.cash ? 'dis' : ''}" data-price="${price}"><div class="t"><span lang="de">${esc(it.name)}${isNew ? newTag() : ''}</span><span class="p">${this.money(price)}</span></div><div class="s">${spec}${hint}${it.id === bestId ? `<b class="pv-best">${T`Bester Wert für dein Geld`}</b>` : ''}</div><div class="miss">${this.missText(price)}</div><div class="rc-row shop-actions"><button class="btn place" data-p="${price}" ${price > g.s.cash ? 'disabled' : ''}>${pm ? T`Bestellen` : T`Kaufen`} · ${this.money(price)}</button></div></div>`);
      this.shopPicture(card, null, PART_ICON[active]);
      const b1 = card.querySelector('.place');
      const buy = (k) => (e) => { e.stopPropagation(); if (g.parcelMode()) { const got = g.orderPart(it.id, k); if (!got) { this.toast('Nicht genug Geld.', 'bad'); return; } this.ordered(`${got}× ${it.name}`); return; } const got = g.buyPart(it.id, k); if (!got) { this.toast('Nicht genug Geld.', 'bad'); return; } this.audio?.buy?.(); this.toast(`${got}× ${esc(it.name)} im Lager`, 'good', 3000); };
      b1.onclick = buy(1); card.onclick = buy(1);
      cards.append(card);
    }
  },
};
