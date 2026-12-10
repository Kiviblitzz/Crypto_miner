import { COIN, ALGO_LABEL } from '../data/coins.js';
import { PLACEABLE, PART, CATEGORIES, PLACEABLES } from '../data/hardware.js';
import { FACILITY } from '../data/world.js';
import { fmtUSD, fmtNum, fmtCoin, fmtHash, fmtWatt } from '../sim/game.js';
import { CONTACT } from '../data/contacts.js';
import { Market } from './market.js';
import { keyHtml as KH } from '../keys.js';
import { stockFrom } from './geraete.js';
import { stromCool, stromHydro } from './strom.js';
import { ekTop, ekCat, ekUsedOk, ekUsedView, ekDevRow, ekTplBox, ekCfgSave, ekLastBuild, ekStockCard } from './einkauf.js';
import { T } from '../i18n/index.js';
import { shopForecast } from './shopwarn.js';
import { partSvg } from './inspektor.js';

const $ = (s) => document.querySelector(s);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const circuitWarning = (c) => T`Kreis ${c.name} wäre überlastet. Anderer Platz oder Strom ausbauen.`;
const PKG_SVG = '<svg class="pkg-ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5 12 11.5l8.5-4M12 11.5v9M7.8 5.5l8.4 4"/></svg>'; // Paket

export const SHOP_METHODS = {
  buildAfford() {
    if (!document.body.classList.contains('show-build')) return;
    const cash = this.g.s.cash, ex = this.g.has('market') ? this.g.exchangeValue() : 0; let again = false;
    for (const card of document.querySelectorAll('#build .item[data-price]')) {
      const p = +card.dataset.price, fp = +(card.dataset.fp || p), short = p > cash; const off = !!(card.dataset.hydro || card.dataset.sold || card.dataset.full); card.classList.toggle('dis', short || off); const pb = card.querySelector('.place'); if (pb) pb.disabled = short || off;
      const m = card.querySelector('.miss'); if (m) { const t = card.dataset.full ? (card.dataset.lager ? '' : 'Kein Platz mehr – Zeit für einen größeren Standort') : fp > cash ? (card.dataset.save ? this.saveText(fp, ex) : this.missText(fp, ex)) : ''; if (m.textContent !== t) m.textContent = t; } // fp: voller Rig („Dir fehlen …“), p: kleinster Einstieg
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
    this.lastBuildDay = g.s.day;
    el.innerHTML = '';
    const head = h(`<div class="bhead"><h2>Shop${pm ? '<span class="bsub">Online-Shop · Lieferung morgen vor deine Wohnungstür</span>' : ''}</h2><button class="modal-x" title="Schließen (${KH('build')})">✕</button></div>`); head.querySelector('button').onclick = () => this.resume(); const cs = this.capStrip(fac); if (cs) head.lastElementChild.before(cs); el.append(head);
    const cats = h('<div class="cats"></div>');
    const shopItems = (cat) => g.shopList(cat, fac).filter(it => !g.skillLock(it));
    const catOk = (c) => c.id === 'parts' ?
      (g.has('rigs') ? ['gpu', 'cpu', 'mobo', 'psu'] : g.s.flags.cpuStart ? ['gpu'] : []).some(type => g.partList(type).length) :
      (c.id !== 'rigs' || g.has('rigs')) && (c.id !== 'cool' || g.has('heat')) && (c.id !== 'decor' || this.decorOk()) && shopItems(c.id).length > 0;
    if (!(this.cat === 'used' && ekUsedOk(g)) && !CATEGORIES.some((c) => c.id === this.cat && catOk(c))) this.cat = (CATEGORIES.find((c) => c.id === this.catPick && catOk(c)) || CATEGORIES.find(catOk) || CATEGORIES[0]).id; // die zuletzt gewählte Rubrik bleibt gemerkt, auch wenn sie kurz fehlt
    for (const c of CATEGORIES.filter(catOk)) { const b = h(`<button class="${this.cat === c.id ? 'on' : ''}"><span class="ic">${c.icon}</span>${c.name}</button>`); b.onclick = () => { this.cat = this.catPick = c.id; this.build(true); }; cats.append(b); }
    ekCat(this, cats); // Reiter „Gebraucht“ (Gebrauchtmarkt, src/ui/einkauf.js)
    el.append(cats);
    const list = h('<div class="items"></div>');
    list.dataset.cat = this.cat;
    const showList = () => {
      el.append(list);
      if (previous?.dataset.cat === this.cat) list.scrollTop = scroll;
    };
    this.shopOffer(list);
    this.shopTop(list, fac); // Lieferstatus und Ausgepacktes – in allen Rubriken oben
    ekTop(this, list); // Lager und Vorbestellungen (src/ui/einkauf.js)
    this.mk?.shopExtra?.(list); // Handy (nach Deniz' Tipp, market.js)
    if (this.cat === 'used') { el.style.setProperty('--cols', 3); ekUsedView(this, list, fac); showList(); return; } // Gebrauchtmarkt (src/ui/einkauf.js)
    if (this.cat === 'parts') { el.style.setProperty('--cols', 3); this.partsView(list); showList(); return; }
    const items = shopItems(this.cat).sort((a, b) => b.releaseDay - a.releaseDay);
    if (this.cat === 'rigs') { const kb = this.kitsBar(fac); if (kb) list.append(kb); }
    if (this.cat === 'rigs' && g.s.lastBuild) { const lb = this.lastBuildCard(fac); if (lb) list.append(lb); }
    if (this.cat === 'rigs') { const tb = ekTplBox(this, fac); if (tb) list.append(tb); } // Vorlagen und Serie (src/ui/einkauf.js)
    el.style.setProperty('--cols', list.querySelector('.unpack, .shipbar, .ekbar, .ekbox') ? 3 : Math.max(1, Math.min(3, items.length)));
    if (!items.length) list.append(h('<div class="empty">Noch nichts da.</div>'));
    for (const it of items) {
      if (it.kind === 'rig') { list.append(this.rigCard(it, fac)); continue; }
      const price = g.itemPrice(it); const isNew = g.s.day - it.releaseDay < 120;
      const hy = stromHydro(g, it, fac), hyNo = hy.no; // Hydro-Miner: frei stehend mit Trockenkühler (Nr. 39), sonst Rack/Container
      let s = esc(it.desc || '');
      if (it.kind === 'device') { const of = g.devOffer(it, fac); s = `${fmtHash(it.hash, it.algo)} · ${fmtWatt(it.watt)} · ${ALGO_LABEL[it.algo]}<br/>≈ <b class="${of.net >= 0 ? 'pos' : 'neg'}">${of.net >= 0 ? '+' : ''}${fmtUSD(of.net)}/Tag</b> hier · ${this.roiText(of.roi)}${esc(hy.tag)}`; }
      if (it.kind === 'cooling') s = esc(stromCool(g, it, fac)) || `Kühlt ${fmtWatt(it.cool)} · verbraucht ${fmtWatt(it.watt)}`; // Fensterabluft, Trockenkühler
      if (it.kind === 'holder') s = `${esc(it.desc)}<br/><span class="rc-dim">${g.slotUnits(it, fac) > 1 ? g.slotUnits(it, fac) + ' Plätze' : '1 Stellplatz'} für ${it.slots} Geräte</span>`;
      if (it.kind === 'device' && g.facTier(fac) >= 1 && !it.hydro) s += `<br/><span class="rc-dim">Tipp: im Regal teilen sich 8 Miner einen Stellplatz</span>`;
      const left = g.stockLeft(it), sold = left === 0; if (left !== Infinity) s += `<br/><span class="stock ${sold ? 'neg' : ''}">${sold ? 'Kontingent: ' + esc(g.stockText(it)) : `Kontingent: noch ${left} Stück diesen Monat`}</span>`;
      if ((it.kind === 'device' || it.kind === 'holder') && g.slotOk(fac, it) && g.rentStart(fac) > 0) s += `<br/><b class="rc-warn">${this.rentNote(fac)}</b>`; // erstes Gerät am Miet-Standort
      const noSlot = pm ? !g.orderRoomOk(it) : !g.slotOk(fac, it); if (noSlot) s += `<br/><span class="stock neg">${pm && g.pendingSlots() ? 'Kein Platz mehr – Bestelltes belegt die letzten Plätze' : g.slotsUsed(fac) >= g.slotsMax(fac) ? `Alle ${g.slotsMax(fac)} Plätze belegt` : 'Zu wenig Platz frei'}</span>`;
      const card = h(`<div class="item ${price > g.s.cash || hyNo || noSlot ? 'dis' : ''}" data-price="${price}" data-id="${it.id}" ${hyNo ? 'data-hydro="1"' : ''} ${noSlot ? 'data-full="1"' : ''}><div class="t"><span>${esc(it.name)}${isNew ? '<span class="new">NEU</span>' : ''}</span><span class="p">${this.money(price)}</span></div><div class="s">${s}</div><div class="miss">${this.missText(price)}</div><button class="btn small primary place" ${price > g.s.cash || hyNo ? 'disabled' : ''}>${this.buyLabel(price)}</button></div>`);
      try { const url = this.w.thumbnail(it.id); if (url) card.prepend(h(`<div class="thumb"><img alt="" src="${url}"/></div>`)); } catch (e) { /* ohne Vorschau weiter */ }
      if (sold) { card.dataset.sold = '1'; card.classList.add('dis'); card.querySelector('.place').disabled = true; card.addEventListener('click', (e) => { e.stopImmediatePropagation(); this.toast(`${it.name}: ${g.stockText(it)}`, 'bad'); }); }
      card.onclick = () => {
        if (hyNo) { this.toast(hy.why, 'bad'); return; }
        if (g.parcelMode()) { this.orderItem(it); return; }
        if (!g.slotOk(fac, it)) { this.toast('Kein Platz mehr – Zeit für einen größeren Standort.', 'bad'); return; }
        if (g.itemPrice(it) > g.s.cash) { this.toast('Nicht genug Geld.', 'bad'); return; } // Preis von heute, nicht vom Öffnen
        this.resume(); this.w.startPlacement(it.id);
      };
      ekDevRow(this, card, it, fac, noSlot); // Vorbestellen, FPGA-Bausatz, „Ins Lager“ (src/ui/einkauf.js)
      list.append(card);
    }
    showList();
  },
  // Deko im Shop erst mit einem Grund (Mamas Nachricht), alte Stände ohne Anlernen wie bisher
  decorOk() { const s = this.g.s; return !s.flags?.tutor || s.chapter >= 2 || s.messages.some((m) => m.id === 'mDeko'); },
  // Kaufknopf: im Paket-Modus „Bestellen · X $“, sonst „Platzieren · X $“
  buyLabel(price, verb = null) { return `${verb || (this.g.parcelMode() ? 'Bestellen' : 'Platzieren')} · ${this.money(price)}`; },
  shopOffer(list) {
    if (!list) return;
    const g = this.g, offer = g.wsOffer(), card = list.querySelector('.shop-offer');
    if (!offer) { card?.remove(); return; }
    const event = g.s.ev.open, days = event.until - g.s.day;
    const left = days > 1 ? T`noch ${days} Tage` : days === 1 ? T`noch 1 Tag` : T`endet heute`;
    const label = T`Herr Lindqvist: ${offer.n}× ${PLACEABLE[offer.id].name} · ${this.money(offer.price)} statt ${this.money(offer.unit * offer.n)} · ${left}`;
    if (card) { if (card.firstElementChild.textContent !== label) card.firstElementChild.textContent = label; return; }
    const tile = h(`<div class="shop-offer"><span>${esc(label)}</span><button class="btn small primary">${T`Ansehen`}</button></div>`);
    tile.querySelector('button').onclick = () => {
      if (!g.wsOffer()) { this.shopOffer(list); return; }
      this.resume(); this.evSnooze = null; this.eventCard(); this.evPill();
    };
    list.prepend(tile);
  },
  // Shop oben: was unterwegs ist, was vor der Tür liegt, und der Bestand „Ausgepackt – zum Aufstellen“
  shopTop(list, fac) {
    const g = this.g, s = g.s, groups = g.stockGroups(), parcels = s.parcels || [], orders = s.orders || [];
    if (g.parcelMode() || parcels.length || orders.length) {
      const items = orders.flatMap(o => o.items), n = items.reduce((a, it) => a + (it.k === 'place' ? 1 : it.n || 1), 0);
      const noun = items.some(it => it.k !== 'part') ? 'Sachen' : 'Teilen', bits = [];
      if (orders.length) bits.push(`${orders.length === 1 ? 'Ein Paket' : `${orders.length} Pakete`}${n > orders.length ? ` mit ${n} ${noun}` : ''} unterwegs – kommt morgen früh`);
      if (parcels.length) bits.push(`<b>${parcels.length === 1 ? 'Ein Paket' : `${parcels.length} Pakete`} vor der Wohnungstür</b>${parcels.length === 1 ? ` · ${esc(this.parcelLabel(parcels[0]))}` : ''}`);
      const bar = h(`<div class="shipbar"${bits.length ? '' : ' hidden'}>${PKG_SVG}<span>${bits.map(bit => `<span>${bit}</span>`).join('')}</span></div>`);
      if (parcels.length && !this.w.syncParcels) { const b = h('<button class="btn small primary">Reinholen</button>'); b.onclick = (e) => { e.stopPropagation(); for (const p of [...parcels]) this.pickParcel(p.id); }; bar.append(b); } // Welt ohne Paket-Kartons: hier hereinholen
      list.append(bar);
    }
    if (!groups.length) return;
    const total = groups.reduce((a, x) => a + x.n, 0), box = h(`<div class="unpack"><div class="up-h">Ausgepackt <span>${total} Stück</span></div><div class="up-row"></div></div>`), row = box.querySelector('.up-row');
    for (const gr of groups) {
      const e = gr.e, def = PLACEABLE[e.type], ok = g.placeableAllowed(def, fac), full = !g.slotOk(fac, def);
      const w = def.kind === 'rig' ? (e.parts && g.partIds({ type: e.type, parts: e.parts }).length ? g.rigWatt({ type: e.type, parts: e.parts }) : 0) : def.watt || 0, warn = ok && !full ? this.rigWarn(fac, def, w) : '';
      const sub = !ok ? `Passt nicht in ${esc(FACILITY[fac].short)}` : full ? 'Hier ist kein Platz mehr' : e.moved ? stockFrom(e) || 'Umzugskiste aus der Wohnung' : e.kit ? 'Bausatz – Teile liegen im Lager' : e.ready ? `Fertig bestückt · ${e.parts?.gpus?.length || 0}× ${esc(PART[e.parts?.gpus?.[0]]?.name || 'ohne Karte')}` : def.kind === 'rig' ? 'Leeres Gehäuse' : def.kind === 'cooling' ? `Kühlt ${fmtWatt(def.cool)}` : def.kind === 'holder' ? `${e.items?.length || 0} / ${def.slots} Geräte` : def.kind === 'device' ? fmtHash(def.hash, def.algo) : 'Deko';
      const c = h(`<div class="up-card ${ok && !full ? '' : 'dis'}"><div class="up-th"></div><div class="up-t"><b>${esc(g.stockName(e))}${gr.n > 1 ? ` <em>×${gr.n}</em>` : ''}</b><span>${sub}</span>${warn ? `<span class="rc-warn">${esc(warn)}</span>` : ''}</div><button class="btn small primary" ${ok && !full ? '' : 'disabled'}>Aufstellen</button></div>`);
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
    const el = h(`<div class="bcap"><span class="bc-n">${esc(f.short)}</span>${sb.temp ? `<span class="bc-i ${tmp > 35 ? 'full' : ''}" title="${tmp > 35 ? 'Zu warm: Kühlung (Shop → Kühlung) hält die Geräte auf Tempo' : 'Raumtemperatur'}">${Math.round(tmp)} °C</span>` : ''}${sb.plc ? `<span class="bc-i ${ci.c.used >= ci.c.max ? 'full' : ''}" title="Stellplätze für Rigs, Miner und Regale – Kühlung und Deko brauchen keinen"><em>Platz</em> ${ci.plc}<i><b style="width:${ci.sp}%"></b></i></span>` : ''}${sb.pw ? `<span class="bc-i ${ci.pp >= 90 ? 'full' : ''}" title="Last am Stromanschluss"><em>Strom</em> ${ci.pw}<i><b style="width:${ci.pp}%"></b></i></span>` : ''}${nx && g.has('company') && ci.pp >= 60 ? '<button class="btn small bc-up">Strom ausbauen</button>' : ''}</div>`);
    const b = el.querySelector('.bc-up'); if (b) b.onclick = () => { this.resume(); this.company(); };
    return el;
  },
  // Rig-Karte: Vorschlag aus dem, was man sich gerade leisten kann (Bausatz bzw. fertig bestückt), selbst zusammenstellen, nur Gehäuse.
  // Klick kauft genau die gezeigte Zusammenstellung (Preis/Verfügbarkeit werden geprüft). Reicht das Geld für gar nichts: „Spar noch X $“.
  rigCard(it, fac) {
    const g = this.g, pm = g.parcelMode(), lock = !g.readyOk(it.id), rd = !lock, el = g.elecPrice(fac), cp = g.itemPrice(it), full = pm ? !g.orderRoomOk(it) : !g.slotOk(fac, it), isNew = g.s.day - it.releaseDay < 120;
    const r0 = g.readyRig(it.id, fac, g.s.cash, rd), r = r0 && r0.price <= g.s.cash ? g.buildStats(r0, fac, rd, g.s.day, el) : null; // Strom wie im Inspektor (Pauschale = 0)
    const entry = r ? null : this.rigEntry(it, fac, rd), price = r ? r.price : entry ? entry.price : cp;
    const cfg = r ? { type: r.type, mobo: r.mobo, cpu: r.cpu, psu: r.psu, gpu: r.gpu, n: r.n } : null;
    const per = (x) => `<b class="${x.net >= 0 ? 'pos' : 'neg'}">${x.net >= 0 ? '+' : ''}${fmtUSD(x.net)}/Tag</b>`;
    const spec = r ? `${lock ? 'Bausatz' : 'Fertig'}: ${r.n}× ${esc(PART[r.gpu].name)} · ${fmtWatt(r.watt)}<br/>schürft ≈ ${per(r)} · ${this.roiText(lock ? (r.net > 0 ? (r.price + this.kitLic(fac)) / r.net : Infinity) : r.roi)}` : entry ? `Einstieg: 1× ${esc(PART[entry.gpu].name)} · ${fmtWatt(entry.watt)}<br/>schürft ≈ ${per(entry)}` : esc(it.desc || '');
    const fd = full ? 'data-full="1"' : '', warn = r && !full ? this.rigWarn(fac, it, r.watt) : '', cid = g.readyBy(it.id), slots = this.rigSlots(it);
    const loss = !!r && !(r.net > 0), pc = loss ? '' : 'primary'; // Vorschlag macht Verlust: Knopf neutral, Klick auf die Karte öffnet den Konfigurator
    const main = !r ? '' : lock ? `<button class="btn small ${pc} wide rc-kit" data-p="${r.price}" ${fd} ${full ? 'disabled' : ''} title="${pm ? 'Gehäuse und Teile kommen morgen im Paket – auspacken, aufstellen, selbst einbauen' : 'Gehäuse wird aufgestellt, die Teile liegen im Lager – selbst einbauen'}">${pm ? 'Bausatz bestellen' : 'Als Bausatz'} · ${this.money(r.price)}</button>` : `<button class="btn small ${pc} wide rc-ready" data-p="${r.price}" ${fd} ${full ? 'disabled' : ''} title="${cid ? `Fertig montiert von ${esc(CONTACT[cid].name)} · ${Math.round(g.buildFee(it.id) * 100)} % Montage` : 'Fertig montiert'}">${pm ? 'Fertig bestellen' : 'Fertig bestückt'} · ${this.money(r.price)}</button>`;
    const save = !r && !full && entry; // nichts bezahlbar: statt eines leeren Kastens „Spar noch X $“
    const card = h(`<div class="item rigc ${full || price > g.s.cash ? 'dis' : ''}" data-rig="1" data-price="${price}" data-fp="${price}" data-id="${it.id}" ${save ? 'data-save="1"' : ''} ${fd}><div class="t"><span>${esc(it.name)}${isNew ? '<span class="new">NEU</span>' : ''}</span><span class="p">${save ? 'ab ' : ''}${this.money(price)}</span></div><div class="s">${spec}<br/><span class="rc-dim">bis ${slots} ${slots === 1 ? 'Grafikkarte' : 'Grafikkarten'}${full || !g.has('rigs') ? '' : ` · Platz ${g.slotsUsed(fac)}/${g.slotsMax(fac)}`}</span>${warn ? `<br/><b class="rc-warn">${esc(warn)}</b>` : ''}</div>${lock && cid ? this.lockLine(cid) : ''}<div class="miss ${save ? 'rc-save' : ''}">${full ? (pm && g.pendingSlots() ? 'Kein Platz mehr – Bestelltes belegt die letzten Plätze' : 'Kein Platz mehr – Zeit für einen größeren Standort') : save ? this.saveText(price) : ''}</div>${main}<div class="rc-row"><button class="btn small rc-cfg" data-p="0" ${fd} ${full ? 'disabled' : ''} title="Teile selbst wählen${lock ? '' : ': als Bausatz oder fertig montiert'}">Selbst bauen</button><button class="btn small rc-case" data-p="${cp}" ${fd} ${full || cp > g.s.cash ? 'disabled' : ''} title="Leeres Gehäuse – Teile einzeln einbauen">Gehäuse · ${this.money(cp)}</button></div></div>`);
    try { const url = this.w.thumbnail(it.id); if (url) card.prepend(h(`<div class="thumb"><img alt="" src="${url}"/></div>`)); } catch (e) { /* ohne Vorschau weiter */ }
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
    card.onclick = r && !loss ? (lock ? kit : ready) : r || save ? go(() => this.configurator(it.id, null, true)) : caseOnly;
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
    const el = h(`<div class="kitbar"><div class="kb-t">${partSvg('mobo', 18)}<b>${k.length} ${k.length === 1 ? 'Bausatz wartet' : 'Bausätze warten'}</b> aufs Einbauen · ${n} Teile im Lager</div><button class="btn small primary">${k.length === 1 ? 'Fertig schrauben' : 'Alle fertig schrauben'}</button></div>`);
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
    const card = h(`<div class="item rigc lastb ${full || st.price > g.s.cash ? 'dis' : ''}" data-rig="1" data-price="${st.price}" ${fd}><div class="t"><span>Wie zuletzt</span><span class="p">${this.money(st.price)}</span></div><div class="s">${esc(PLACEABLE[lb.type].name)} · ${st.n}× ${esc(PART[lb.gpu]?.name || 'ohne Grafikkarte')}<br/>${ready ? `fertig montiert${g.readyBy(lb.type) ? ` von ${esc(CONTACT[g.readyBy(lb.type)].name)}` : ''}` : 'als Bausatz zum Selbsteinbauen'}<br/>≈ <b class="${st.net >= 0 ? 'pos' : 'neg'}">${st.net >= 0 ? '+' : ''}${fmtUSD(st.net)}/Tag</b> · ${this.roiText(st.roi)}${!full && st.ok ? ((w) => (w ? `<br/><b class="rc-warn">${esc(w)}</b>` : ''))(this.rigWarn(fac, PLACEABLE[lb.type], st.watt)) : ''}</div>${lock ? this.lockLine(g.readyBy(lb.type)) : ''}<div class="miss">${full ? 'Kein Platz mehr – Zeit für einen größeren Standort' : ''}</div><button class="btn small primary wide lb-again" data-p="${st.price}" ${fd} ${full || st.price > g.s.cash ? 'disabled' : ''}>${lock ? (pm ? 'Nochmal als Bausatz bestellen' : 'Nochmal als Bausatz') : pm ? 'Nochmal bestellen' : 'Nochmal bauen'} · ${this.money(st.price)}</button><div class="rc-row"><button class="btn small lb-edit" data-p="0" ${fd}>Ändern</button></div></div>`);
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
  // Vorbelegt „wie dein PC“ (sonst das Bezahlbare); Felder mit nur einer Möglichkeit stehen als Text da. fromShop: Esc führt zurück in den Shop.
  configurator(type, cfg0 = null, fromShop = false) {
    const g = this.g, fac = g.s.current;
    const base = cfg0 || this.likeMyPc(type) || g.readyRig(type, fac, g.s.cash, false) || { type };
    const cfg = { type: base.type || type, mobo: base.mobo, cpu: base.cpu, psu: base.psu, gpu: base.gpu, n: Math.max(1, base.n ?? 1), psuWant: base.psuWant ?? base.psu }; // psuWant: das gewählte Netzteil – automatisch hochgestuft wird nur, solange es nicht reicht
    const body = h(`<div class="cfgr"><h2>PC zusammenstellen</h2><p class="cf-x"></p><div class="cf-grid"></div><div class="cf-sum"></div><div class="cf-go"></div></div>`);
    const grid = body.querySelector('.cf-grid'), sum = body.querySelector('.cf-sum'), goEl = body.querySelector('.cf-go'), el = g.elecPrice(fac), cfx = body.querySelector('.cf-x');
    const val = (it) => { const c = g.bestCoin(it.hash, it.vram); const r = c ? g.revenueNow(it.hash, c, it.vram) : 0; return r - (it.watt / 1000) * 24 * el; }; // Strom wie im Inspektor (Pauschale = 0)
    const render = () => {
      grid.innerHTML = ''; goEl.innerHTML = '';
      const cid = g.readyBy(cfg.type), lock = !g.readyOk(cfg.type), met = cid && g.contactMet(cid), fee = Math.round(g.buildFee(cfg.type) * 100);
      cfx.innerHTML = `Die Teile kommen ins Lager, du baust sie selbst ein${g.parcelMode() ? ' – Lieferung morgen früh' : ''}.${lock ? '' : ` Fertig montiert läuft er sofort (+${fee}&nbsp;%${cid ? ` bei ${esc(CONTACT[cid].name)}` : ''}).`}`;
      const rigs = PLACEABLES.filter((x) => x.kind === 'rig' && g.available(x) && g.placeableAllowed(x, fac));
      const np = g.psuCount({ type: cfg.type });
      // Auswahlfeld – oder bei nur einer Möglichkeit eine Textzeile
      const sel = (lab, list, cur, txt, key, num = false) => {
        if (list.length === 1) { cfg[key] = num ? +list[0].id : list[0].id; const r = h(`<div class="cf-r one"><span>${lab}</span><b>${esc(txt(list[0]))}</b></div>`); grid.append(r); return r; }
        const r = h(`<label class="cf-r"><span>${lab}</span><select>${list.map((it) => `<option value="${it.id}" ${String(it.id) === String(cur) ? 'selected' : ''}>${esc(txt(it))}</option>`).join('')}</select></label>`); r.querySelector('select').onchange = (e) => { cfg[key] = num ? +e.target.value : e.target.value; if (key === 'psu') cfg.psuWant = cfg.psu; if (key === 'type' || key === 'mobo') cfg.n = Math.max(cfg.n, 1); render(); }; grid.append(r); return r;
      };
      sel('Gehäuse', rigs, cfg.type, (it) => `${it.name} · ${this.money(g.itemPrice(it))}`, 'type');
      const mbl = g.partList('mobo'); if (!mbl.some((x) => x.id === cfg.mobo)) cfg.mobo = mbl[0]?.id;
      sel('Mainboard', mbl, cfg.mobo, (it) => `${it.name} · ${Math.min(it.slots, PLACEABLE[cfg.type].maxGpu)} Plätze · ${this.money(g.itemPrice(it))}`, 'mobo');
      const cpl = [...g.partList('cpu')].sort((a, b) => g.itemPrice(a) - g.itemPrice(b)); if (!cpl.some((x) => x.id === cfg.cpu)) cfg.cpu = cpl[0]?.id;
      sel('Prozessor', cpl, cfg.cpu, (it) => `${it.name} · ${it.watt} W · ${this.money(g.itemPrice(it))}`, 'cpu');
      const gl = [...g.partList('gpu')].sort((a, b) => val(b) / g.itemPrice(b) - val(a) / g.itemPrice(a));
      if (!gl.some((x) => x.id === cfg.gpu)) cfg.gpu = gl[0]?.id;
      const perDay = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v) >= 10 ? `${Math.round(Math.abs(v)).toLocaleString('de-DE')} $` : fmtUSD(Math.abs(v))}/Tag`; // kurz, sonst schneidet die Auswahl ab („+45,71 $/T…“)
      sel('Grafikkarte', gl, cfg.gpu, (it) => `${it.name} · ${this.money(g.itemPrice(it))} · ${perDay(val(it))}`, 'gpu');
      const cap = g.buildCap(cfg); cfg.n = Math.max(1, Math.min(cfg.n, cap));
      sel('Anzahl', Array.from({ length: Math.max(1, cap) }, (_, i) => ({ id: i + 1 })), cfg.n, (it) => `${it.id} ${it.id === 1 ? 'Grafikkarte' : 'Grafikkarten'}`, 'n', true); // mindestens eine Karte
      const w0 = 25 + [cfg.mobo, cfg.cpu].filter(Boolean).reduce((a, id) => a + (PART[id].watt || 0), 0) + (cfg.gpu ? PART[cfg.gpu].watt * cfg.n : 0);
      const psl = [...g.partList('psu')].sort((a, b) => a.cap - b.cap), fit = psl.find((x) => x.cap * np >= w0), want = psl.find((x) => x.id === cfg.psuWant);
      cfg.psu = want && want.cap * np >= w0 ? want.id : fit?.id || psl[psl.length - 1]?.id; // zu schwach: das kleinste passende; werden die Karten wieder kleiner, zurück zum gewählten – reicht keins: das größte
      sel(np > 1 ? 'Netzteile (2 Stück)' : 'Netzteil', psl.filter((x) => x.cap * np >= w0).length ? psl.filter((x) => x.cap * np >= w0) : psl, cfg.psu, (it) => `${it.name}${np > 1 || !it.name.includes(`${it.cap} W`) ? ` · ${it.cap * np} W` : ''} · ${this.money(g.itemPrice(it) * np)}`, 'psu'); // „Netzteil 400 W · 400 W“: die Watt nur, wenn sie nicht schon im Namen stehen
      const kit = g.buildStats(cfg, fac, false, g.s.day, el), rd = g.buildStats(cfg, fac, true, g.s.day, el), algo = kit.coin ? g.coinAlgo(kit.coin) : null;
      const osTxt = !g.skOn?.() || g.osAutoOk?.(fac) ? '' : g.knows?.('linux') ? 'Linux · gratis' : `Windows 7 · ${this.money(g.osPrice('win'))}`, lic = this.kitLic(fac); // Bausatz kommt ohne System: Lizenz gehört in die Rechnung
      const roiKit = kit.net > 0 ? (kit.price + lic) / kit.net : Infinity, noPsu = !fit && w0 > 0;
      const cn = kit.coin ? kit.rev / (g.price(kit.coin) || 1) : 0;
      const pausch = el === 0 && kit.watt > 0;
      const forecast = shopForecast(g, fac, PLACEABLE[cfg.type], kit.watt), circuit = forecast?.circuit;
      const heatRow = forecast ? `<div class="k">${T`Abwärme`}</div><div class="v ${forecast.hot ? 'neg' : ''}">${T`${fmtWatt(kit.watt)} · Raum danach ≈ ${Math.round(forecast.temp)} °C`}</div>` : '';
      const circuitRow = circuit ? `<div class="k">${T`Stromkreis`}</div><div class="v ${circuit.overload ? 'neg' : ''}">${T`Kreis ${circuit.name}: ${circuit.before} % → ${circuit.after} %`}${circuit.overload ? `<small class="cf-circuit-warn">${esc(circuitWarning(circuit))}</small>` : ''}</div>` : '';
      sum.innerHTML = `<div class="kv"><div class="k">Rechenleistung</div><div class="v">${algo ? fmtHash(kit.hash[algo] || 0, algo) : '–'}</div><div class="k">Verbrauch</div><div class="v ${kit.cap && kit.watt > kit.cap ? 'neg' : ''}">${fmtWatt(kit.watt)} von ${fmtWatt(kit.cap)}</div>${heatRow}${circuitRow}<div class="k">Ertrag / Tag</div><div class="v pos">${kit.coin ? `≈ ${cn >= 10 ? Math.round(cn).toLocaleString('de-DE') : fmtCoin(cn)} ${kit.coin} <span style="color:var(--dim)">(${fmtUSD(kit.rev)})</span>` : '–'}</div><div class="k">Strom</div><div class="v ${pausch ? 'pos' : 'neg'}">${pausch ? 'Pauschale in der Warmmiete' : `−${fmtUSD(kit.rev - kit.net)}/Tag`}</div>${pausch ? '' : `<div class="k">Gewinn / Tag</div><div class="v"><b class="${kit.net >= 0 ? 'pos' : 'neg'}">${fmtUSD(kit.net)}</b></div>`}${osTxt ? `<div class="k">System</div><div class="v">${osTxt}${lic ? `<small class="cf-os">${lock ? 'kommt beim Installieren dazu' : 'beim Bausatz extra · fertig schon drauf'}</small>` : ''}</div>` : ''}<div class="k">${T`Geld wieder drin`}</div><div class="v">${Number.isFinite(lock ? roiKit : rd.roi) ? T`nach ${Math.max(1, Math.round(lock ? roiKit : rd.roi)).toLocaleString('de-DE')} Tagen` : 'lohnt sich hier nicht'}</div></div>${noPsu ? '<div class="cf-why">Kein Netzteil schafft das – weniger Karten.</div>' : kit.why ? `<div class="cf-why">${esc(kit.why)}</div>` : ''}`;
      const pm = g.parcelMode(), full = pm ? !g.orderRoomOk(PLACEABLE[cfg.type]) : !g.slotOk(fac, PLACEABLE[cfg.type]);
      const bk = h(`<button class="btn big ${lock ? 'primary' : ''}" ${full || !kit.ok || kit.price > g.s.cash ? 'disabled' : ''} title="${pm ? 'Bestellen – ' : ''}Gehäuse wird aufgestellt, die Teile liegen im Lager – selbst einbauen">Bausatz · <span class="nw">${this.money(kit.price)}</span></button>`); // kurz, und der Preis bricht nie um („355 / $“)
      bk.onclick = () => this.startBuild(cfg, false); goEl.append(bk);
      if (!lock) { const br = h(`<button class="btn big primary" ${full || !rd.ok || rd.price > g.s.cash ? 'disabled' : ''} title="${pm ? 'Bestellen – fertig montiert, läuft sofort' : 'Fertig montiert, läuft sofort'}">Fertig · <span class="nw">${this.money(rd.price)}</span></button>`); br.onclick = () => this.startBuild(cfg, true); goEl.append(br); }
      else if (met) { const lt = this.lockText(cid); const br = h(`<button class="btn big cf-call" title="${esc(lt.long)} Danach geht’s fertig montiert.">${esc(CONTACT[cid].name)} anrufen</button>`); br.onclick = () => { this.callContact(cid); this.configurator(cfg.type, cfg, fromShop); }; goEl.append(br); } // fertig montiert erst über den Kontakt
      ekCfgSave(this, goEl, cfg); // „Als Vorlage speichern“ (Serienbau, src/ui/einkauf.js)
      if (full) goEl.append(h(`<div class="cf-why">${pm && g.pendingSlots() ? 'Kein Platz mehr – Bestelltes belegt die letzten Plätze.' : 'Kein Platz mehr – Zeit für einen größeren Standort.'}</div>`));
      else if (kit.price > g.s.cash) goEl.append(h(`<div class="cf-why">${this.saveText(kit.price)}.</div>`));
    };
    render();
    document.body.classList.remove('show-build'); // Katalog zu, sonst liegt er über dem Fenster
    this.openModal(body, 'narrow cfg', 'config');
    this.modalBack = fromShop ? 'shop' : null; // Esc: zurück in den Shop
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
    const T = tabsWithParts.includes(this.partTab) ? this.partTab : tabsWithParts[0] || 'gpu';
    const NAMES = { gpu: 'Grafikkarten', cpu: 'Prozessoren', mobo: 'Mainboards', psu: 'Netzteile' };
    if (more) { const tabs = h(`<div class="pv-tabs">${tabsWithParts.map((t) => `<button class="btn small ${t === T ? 'on' : ''}" data-t="${t}">${partSvg(t, 16)}${NAMES[t]}</button>`).join('')}</div>`); tabs.querySelectorAll('button').forEach((b) => { b.onclick = () => { this.partTab = b.dataset.t; this.build(true); }; }); list.append(tabs); }
    const pm = g.parcelMode(), pend = g.pendingParts(), pn = Object.values(pend).reduce((a, n) => a + n, 0);
    const bag = g.bagList(), bc = g.bagCount();
    if (bag.length) { // Lager nur, wenn etwas drin ist (Unterwegs steht schon oben im Lieferstatus)
      const bx = h(`<div class="pv-bag"><div class="pv-h">Dein Lager${bag.length ? ` · ${bc} ${bc === 1 ? 'Teil' : 'Teile'} · Restwert ${this.money(g.bagValue())}` : ''}${pn ? ` · ${pn} unterwegs oder vor der Tür` : ''}</div></div>`);
      for (const b of bag) { const c = h(`<span class="pv-chip">${partSvg(b.part.type, 14)}<b>${b.n}×</b> ${esc(b.part.name)}<button class="btn small" title="Ein Stück verkaufen">+${this.money(g.partResale(b.id))}</button></span>`); c.querySelector('button').onclick = (e) => { e.stopPropagation(); g.sellPart(b.id, 1); this.audio?.cash?.(); }; bx.append(c); }
      list.append(bx);
    }
    const kb = this.kitsBar(fac); if (kb) list.append(kb);
    const val = (it) => { const c = g.bestCoin(it.hash, it.vram); const r = c ? g.revenueNow(it.hash, c, it.vram) : 0; return { c, r, net: r - (it.watt / 1000) * 24 * el }; };
    let parts = g.partList(T); if (T === 'gpu') parts = [...parts].sort((a, b) => val(b).net / g.itemPrice(b) - val(a).net / g.itemPrice(a)); if (T === 'psu') parts = [...parts].sort((a, b) => a.cap - b.cap);
    const bestId = T === 'gpu' && parts.length > 1 && val(parts[0]).net > 0 ? parts[0]?.id : null; // „Bester Wert“ nur, wenn es mehr als eine Karte gibt – und nur mit Gewinn
    for (const it of parts) {
      const price = g.itemPrice(it), n = g.bagN(it.id), isNew = g.s.day - it.releaseDay < 120;
      let spec = '';
      let psuNeed = 0; // passt die Karte in keinen PC mit freiem Platz, weil das Netzteil zu schwach ist? Dann gleich beim Kauf sagen
      if (T === 'gpu') { const v = val(it); const rigs = g.facObjects(fac).filter((o2) => o2.parts?.mobo && o2.parts.psu && PLACEABLE[o2.type]?.kind === 'rig' && o2.parts.gpus.length < g.rigGpuCap(o2)); if (rigs.length && rigs.every((o2) => g.psuWhy(o2, it.id))) psuNeed = Math.min(...rigs.map((o2) => g.wattAfter(o2, it.id)));
        spec = `${it.watt} W${multi ? ` · ${fmtNum(it.vram, it.vram < 1 ? 1 : 0)} GB` : ''}${v.c ? ` · ${fmtHash(it.hash[g.coinAlgo(v.c)] || 0, g.coinAlgo(v.c))}` : ''}<br/>schürft allein ≈ <b class="${v.net >= 0 ? 'pos' : 'neg'}">${v.net >= 0 ? '+' : ''}${fmtUSD(v.net)}/Tag</b>${v.c && multi ? ` mit ${COIN[v.c].name}` : ''}${psuNeed ? `<br/><b class="neg">Netzteil zu schwach (ab ${psuNeed} W)</b>${more ? '' : '<br/><span class="pv-psu">Ein stärkeres gibt’s beim Einbau dazu</span>'}` : ''}`; } // vor „Mehr PCs“ gibt es Netzteile nicht einzeln im Shop, aber im PC-Fenster beim Einbau („Kaufen + Netzteil“) // VRAM und Coin erst, wenn es mehr als Bitcoin gibt
      if (T === 'cpu') spec = `${it.watt} W${it.hash.sha256 ? ` · schürft mit (${fmtHash(it.hash.sha256, 'sha256')})` : ''}`;
      if (T === 'mobo') spec = `${it.slots} Grafikkarten-Plätze · ${it.watt} W`;
      if (T === 'psu') spec = [it.name.includes(`${it.cap} W`) ? '' : `${it.cap} W`, it.cap >= 1600 ? 'Große Rahmen brauchen zwei' : ''].filter(Boolean).join(' · '); // die Watt stehen schon im Namen („Netzteil 400 W“)
      const card = h(`<div class="item part" data-price="${price}"><div class="t"><span>${esc(it.name)}${isNew ? '<span class="new">NEU</span>' : ''}</span><span class="p">${this.money(price)}</span></div><div class="s">${[it.id === bestId ? '<b class="pv-best">Bester Wert für dein Geld</b>' : '', spec, n ? `<b class="pv-n">Im Lager: ${n}</b>` : ''].filter(Boolean).join('<br/>')}${pm ? `<b class="pv-n pv-pending">${pend[it.id] ? `Unterwegs: ${pend[it.id]}` : ''}</b>` : ''}</div><div class="miss"></div><div class="rc-row"><button class="btn small primary place" data-p="${price}">${pm ? 'Bestellen' : 'Kaufen'} · ${this.money(price)}</button></div></div>`);
      const [b1] = card.querySelectorAll('button');
      const buy = (k) => (e) => { e.stopPropagation(); if (g.parcelMode()) { const got = g.orderPart(it.id, k); if (!got) { this.toast('Nicht genug Geld.', 'bad'); return; } this.ordered(`${got}× ${it.name}`); return; } const got = g.buyPart(it.id, k); if (!got) { this.toast('Nicht genug Geld.', 'bad'); return; } this.audio?.buy?.(); this.toast(`${got}× ${esc(it.name)} im Lager`, 'good', 3000); };
      b1.onclick = buy(1); card.onclick = buy(1);
      list.append(card);
    }
  },
};
