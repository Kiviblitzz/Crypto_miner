// Bankgespräch: öffnet Game.dispoDay, sobald das Konto den Dispo-Rahmen überschreitet (Format wie events.js).
// chain: true – kommt nie nach Kalender, nur über Game.openEvent. Wird in game.js an EVENTS/EVENT angehängt.
// Ausnahme: der Gründerkredit (gruenderkredit) kommt über Datum und Bedingung wie die Ereignisse in events.js.
import { usd } from './events.js';
import { toDay } from './history.js';
import { FACILITY } from './world.js';

// Aufschub, obwohl nur noch die Insolvenz hilft: höchstens DEFER_MAX-mal je Krise (s.bankDefer = { n, d }; nach 45 Tagen ohne Gespräch zählt es neu)
const DEFER_MAX = 3;
const deferN = (g) => { const b = g.s.bankDefer; return b && (g.s.day || 0) - b.d <= 45 ? b.n || 0 : 0; };
// Pfändungsschutz (Game.bankKeep): die drei besten Miner bleiben – ohne Miner bleibt nur die Wohnung mit dem ersten PC
// Gründerkredit: Ausweg aus der Werkstatt für alle, die die 25.000 $ für die GmbH nicht zusammenbekommen (world.js gmbh, ohne orDate).
// Das eigene Geld bis auf die nächste Abrechnung geht mit hinein, den Rest leiht die Bank – normaler Bankkredit (s.loan: Zins Game.loanRate, Tilgung Game.loanPayment)
const GMBH = 25000;
const gkOwn = (g) => Math.max(0, Math.floor(g.s.cash - Math.max(0, g.billEstimate?.() || 0)));
const gkAmt = (g) => Math.max(100, Math.ceil((GMBH - gkOwn(g)) / 100) * 100);
const gkRate = (g) => { const L = (g.s.loan || 0) + gkAmt(g); return g.loanRate() - g.loanRisk() + Math.min(0.06, 0.06 * L / Math.max(1, g.hardwareValue() + g.walletValue())); }; // wie Game.loanRisk nach dem Kredit
const gkPay = (g) => { const L = (g.s.loan || 0) + gkAmt(g); return Math.min(L, Math.max(100, Math.ceil(L / 60))); };
const pct = (r) => `${(r * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`;
const keepHint = (g) => { const n = g.bankKeep?.().n || 0; return n ? `${g.keepText(n)} ${n === 1 ? 'bleibt' : 'bleiben'}` : 'die Wohnung bleibt'; };

export const BANK_EVENTS = [
  {
    id: 'bank', chain: true, from: 'Lindentaler Bank', title: 'Bankgespräch', expire: 7, fallback: 1,
    text: (s, h, g) => `Herr Albers von der Lindentaler Bank bittet zum Gespräch. Dein Konto steht bei <b>${usd(s.cash)}</b>, `
      + `${g.owed() > 0 ? `dazu kommen <b>${usd(g.owed())}</b> offene Rechnungen, ` : ''}der Dispo-Rahmen liegt bei <b>${usd(g.dispoLimit())}</b>. „So geht das nicht weiter, Herr Brandt. Was schlagen Sie vor?“`,
    choices: [
      {
        label: 'Coins aus der Cold-Wallet verkaufen',
        hint: (g) => { const v = g.coldValue(); return v > 0 ? `Bis das Konto wieder im Plus ist · in der Cold-Wallet liegen ${usd(v)}` : 'Die Cold-Wallet ist leer'; },
        need: (s, h, g) => g.coldValue() > 1,
        fx: (g) => ({ do: () => g.bankColdSale(), log: 'Bankgespräch: Cold-Wallet angezapft' }),
        reply: '<b>Herr Albers:</b> Sehen Sie, geht doch. Wer so viel auf der hohen Kante hat, braucht keinen Dispo.',
      },
      {
        label: 'Notverkauf: schwächste Geräte', // verkauft erst, was nichts bringt (Game.bankSaleList), nicht nach Alter
        hint: (g) => { const v = g.bankSalePreview(); return v > 0 ? `Bringt etwa ${usd(v)} · ${keepHint(g)}` : 'Es gibt nichts mehr zu verkaufen'; },
        need: (s, h, g) => g.bankSalePreview() > 0,
        fx: (g) => { const t = g.bankAuto(); return { log: `Bankgespräch: ${t}`, autoText: t }; },
        reply: '<b>Herr Albers:</b> Schade um die Maschinen. Aber so bleibt das Konto sauber.',
      },
      {
        label: 'Sparprogramm: einmotten, Personal entlassen',
        hint: (g) => { const s = g.s, n = s.staff?.list?.length || 0, m = s.unlocked.filter((id) => g.canMothball(id) && !s.fac[id].mothball && (s.fac[id].objects.length || FACILITY[id].rent)).length, z = s.mods.some((md) => md.key === 'monthly' && md.mult > 0 && md.until > s.day); return g.savingPossible() ? [m && `${m} ${m === 1 ? 'Standort' : 'Standorte'} einmotten`, n && `${n} ${n === 1 ? 'Person' : 'Leute'} entlassen`, z && 'Zusagen streichen'].filter(Boolean).join(', ') : 'Es gibt nichts mehr zu sparen'; }, // wie Game.bankSaving zählt
        need: (s, h, g) => g.savingPossible(),
        fx: (g) => ({ do: () => g.bankSaving(), log: 'Bankgespräch: Sparprogramm' }),
        reply: '<b>Herr Albers:</b> Harte Schnitte. Aber die Zahlen werden es Ihnen danken.',
      },
      {
        label: 'Umschuldung: Kredit zu 13 %',
        hint: (g) => (g.reschedOk() ? `${g.owed() > 0 ? 'Minus und offene Rechnungen werden' : 'Das Minus wird'} zum Bankkredit (${usd(Math.max(0, g.owed() - g.s.cash) + 1000)}), teurer als der normale Kredit` : 'Die Bank will erst mehr Sicherheiten sehen'),
        need: (s, h, g) => g.reschedOk(),
        fx: (g) => ({ do: () => g.bankReschedule(), log: 'Bankgespräch: Umschuldung zu 13 %' }),
        reply: '<b>Herr Albers:</b> Unterschreiben Sie hier. Und hier. Und hier.',
      },
      {
        label: 'Opa Heinz um Hilfe bitten',
        hint: 'Einmalig 5.000 $ – Opa fragt nicht nach',
        need: (s) => !s.flags.opaBank,
        fx: { cash: 5000, flag: 'opaBank', rel: { opa: 1 }, log: 'Bankgespräch: Opa Heinz hilft mit 5.000 $' },
        reply: '<b>Opa Heinz:</b> Hier, 5.000. Zurückzahlen kannst du, wenn du Millionär bist. Mit Zinsen!',
      },
      {
        label: 'Insolvenz anmelden',
        hint: (g) => `Letzter Ausweg: Schulden weg, Konto auf null · ${keepHint(g)}`, // dass die Miete ruht, sagt danach die Bank-Nachricht (Game.bankKeepMsg)
        need: (s, h, g) => g.insolvencyOk(),
        fx: (g) => ({ do: () => g.bankInsolvency(), rel: { papa: -1 }, log: 'Bankgespräch: Insolvenz und Neuanfang' }),
        reply: '<b>Papa:</b> Ich kenn das. Man steht wieder auf. Komm, wir fangen klein an.',
      },
      {
        label: 'Um Aufschub bitten',
        hint: (g) => { const n = deferN(g); return `Die Bank meldet sich in zwei Wochen wieder · Zinsen laufen weiter${g.insolvencyOk() ? ` · noch ${DEFER_MAX - n}× möglich` : ''}`; },
        show: (s, h, g) => !g.insolvencyOk() || deferN(g) < DEFER_MAX, // nichts anderes geht mehr: höchstens DEFER_MAX-mal vertrösten, dann nur noch echte Wege
        fx: (g) => ({ do: () => { const s = g.s, n = deferN(g); s.bankDefer = { n: g.insolvencyOk() ? n + 1 : n, d: s.day || 1 }; }, log: 'Bankgespräch: Aufschub erbeten' }),
        reply: (g) => (g.insolvencyOk() && deferN(g) >= DEFER_MAX ? '<b>Herr Albers:</b> Zwei Wochen. Das war das letzte Mal, Herr Brandt.' : '<b>Herr Albers:</b> Zwei Wochen. Dann reden wir noch einmal.'),
      },
    ],
  },
  {
    // Ab dem Wartedatum der Halle (Schwer: 30 Tage später), solange Konto und Coins nicht für die GmbH reichen. „Lieber selbst sparen“: nach 90 Tagen fragt die Bank wieder
    id: 'gruenderkredit', from: 'Lindentaler Bank', title: 'Gründerkredit', expire: 14, fallback: 1,
    when: { from: '2015-06-01', repeat: 30, chance: 1 },
    cond: (s, h, g) => s.chapter === 2 && !s.goals.gmbh && !s.flags.gmbh && s.day >= toDay('2015-06-01') + (g.diffAdd?.('moveDays') || 0) && !(s.flags.gkNo && s.day - s.flags.gkNo < 90) && s.cash + g.coinFunds() < GMBH,
    text: (s, h, g) => `Herr Albers von der Lindentaler Bank ruft an: „Herr Brandt, für Ihre GmbH fehlen noch <b>${usd(gkAmt(g))}</b>. Die würden wir Ihnen als Gründerkredit geben. Umsonst ist der natürlich nicht.“`,
    choices: [
      {
        label: 'Annehmen',
        hint: (g) => { const own = GMBH - gkAmt(g); return `${usd(gkAmt(g))} Kredit · ~${pct(gkRate(g))} Zinsen · Tilgung ${usd(gkPay(g))} im Monat${own > 0 ? ` · ${usd(own)} vom Konto` : ''}`; },
        fx: (g, s) => { const amt = gkAmt(g); return { do: () => { s.loan = (s.loan || 0) + amt; s.cash += amt - GMBH; }, flag: 'gmbh', log: `Hashwerk GmbH gegründet – mit ${usd(amt)} Gründerkredit` }; },
        reply: '<b>Herr Albers:</b> Herzlichen Glückwunsch zur GmbH. Die erste Rate geht am Monatsersten ab.',
      },
      {
        label: 'Lieber selbst sparen',
        hint: 'Kostet nichts · die Bank fragt in drei Monaten wieder',
        fx: { flag: 'gkNo', log: 'Gründerkredit abgelehnt – lieber selbst sparen' },
        reply: '<b>Herr Albers:</b> Wie Sie meinen. Ich melde mich.',
      },
    ],
  },
];
