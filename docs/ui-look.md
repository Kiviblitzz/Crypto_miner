# HASHWERK – UI-Look und Chats (Bau-Spezifikation)

Stand: 10.12.2026 · Zweig `umbau` · Grundlage: Wunschprofil Paket 27 („wirklich alles, auch Oberfläche, Chats und Grafik“).
Dieses Dokument ist die einzige Vorgabe für die Programmier-Worker. Jedes Paket in Abschnitt 8 ist so geschrieben, dass ein Worker es ohne Rückfrage bauen kann, wenn er zusätzlich die Abschnitte 2 bis 5 liest.

Bilder zum Ist-Zustand liegen in `playtest-drive/uiad/` (aufgenommen mit `scripts/playtest/drive.mjs`, Sitzung `uiad`, 1920×1080, 1366×768 und 2560×1440).

---

## 0. Drei Tatsachen, die alles andere bestimmen

**0.1 Die Entwurfsfläche ist immer etwa 1350×760.**
`src/ui/skala.js` zoomt nach der Fensterhöhe (Faktor = Höhe / 768, gerundet auf Zehntel, 1,0 bis 2,0). Bei 16:9 ergibt das:

| Bildschirm | Faktor | Entwurfsfläche (CSS-px vor dem Zoom) |
|---|---|---|
| 1366×768 | 1,0 | 1366×768 |
| 1920×1080 | 1,4 | 1371×771 |
| 2560×1440 | 1,9 | 1347×758 |
| 3440×1440 (21:9) | 1,9 | 1810×758 |
| 1280×1024 (5:4) | 1,3 | 985×788 |

Alle Maße in diesem Dokument sind **Entwurfs-px**. Gebaut und geprüft wird auf **1340×756** (kleinster 16:9-Fall). Breiter wird nur Luft, schmaler (bis 980) klappt das Dock ein (Abschnitt 7.1). Stellt der Spieler die Skala auf 200 %, schrumpft die Fläche auf etwa 960×540: deshalb scrollt jeder Fensterinhalt innen, Kopf und Aktionszeile bleiben stehen.

**0.2 Der 3D-Monitor malt die PC-Seite nach.**
`src/world/monitor.js` (`paint/box/text`) zeichnet die Seite `.mkb` (Reiter, Shop `#build`, Börse, Nachrichten, Konto) vom DOM auf eine Canvas-Textur. Der Maler kann: einfarbige Hintergründe (auch rgba), `linear-gradient` von oben nach unten, `border-radius`, **harte** `box-shadow` (Blur 0, auch `inset`-Ringe), rechteckige `border`, Textknoten, **inline** `<svg>` mit ausgeschriebenen Pfaden, `<canvas>`, `<img>`, `opacity`, `overflow`-Schnitt.
Er kann **nicht**: `::before`/`::after`, `background-image`, weiche Schatten, `mask`, `transform`, `<use href>`.

Daraus folgen die **Monitor-Regeln** für alles innerhalb von `.mkb` (also auch für `ChatView` und `#build`):
- Sichtbares nie in Pseudo-Elemente legen. Unterstreichung des aktiven Reiters, Punkt, Balken, Trenner sind echte Elemente (`<i>`).
- Rahmen an runden Elementen als `box-shadow: inset 0 0 0 1px …`, nicht als `border` (der Maler zeichnet `border` eckig).
- Symbole als inline-SVG mit Pfaden (Abschnitt 4), nie als Sprite mit `<use>`, nie als Hintergrundbild.
- Nichts darf nur durch `transform` oder weichen Schatten erkennbar sein.

Der neue Look ist so gewählt, dass er diese Regeln von Haus aus erfüllt (deckende Flächen, harte Kanten).

**0.3 Leistung.**
Ziel 60 fps bei 2560×1440. Kein `backdrop-filter` mehr, nirgends (heute 51 Stellen in `src/style.css`, 10 weitere in `src/ui/*.css`; der Shop legt einen Weichzeichner über die ganze Szene, Bild `004-03-shop.png`). Abdunkeln nur mit `--scrim`. Endlos-Animationen nur auf Elementen bis 48×48 px und nur mit `opacity`/`transform` (heute 17 `infinite`-Animationen, darunter `btnGlow`/`btnGlow2` auf großen Knöpfen: die entfallen).

---

## 1. Richtung

### 1.1 Was heute schwach ist (mit Bildbeleg)

| # | Befund | Beleg |
|---|---|---|
| 1 | **Vier Farbwelten nebeneinander.** HUD blau-schwarz mit flachem Orange; Shop/Börse warm-schwarz mit gelben Verlaufs-Pillen (`#ffb000`, eigener Token-Block `src/style.css` Zeile 72–114); Konfigurator bläulich mit System-`<select>`; Baum blau mit Raster. Drei Logo-Varianten (HUD, Pause, Titel). | `003-02-hud-2014`, `004-03-shop`, `009-09-konfigurator`, `012-12-baum`, `026-26-pause`, `045-31-titel` |
| 2 | **Kaltes Glas vor warmer Szene.** Die Welt ist cremefarben und holzig, das HUD ist kaltes Blau-Schwarz. Es wirkt wie ein fremdes Dashboard über dem Spiel. | `001-01-start-hud`, `031-k01-hud` |
| 3 | **Fenster nutzen den Bildschirm nicht.** Der Shop klebt unten und lässt das obere Drittel frei; bei 1366×768 ist die dritte Kartenreihe abgeschnitten, „Kaufen“ stößt an den Text darüber. Chat, Handy und Nachrichten am PC bestehen zum größten Teil aus leerem Schwarz. | `032-k02-shop-gebraucht`, `014-14-handy-chat`, `018-18-pc-chat-opa` |
| 4 | **Chat-Liste am Handy läuft aus dem Fenster.** Vorschau wird vom Fensterrand abgeschnitten, Datum und Ungelesen-Zähler sind nicht zu sehen. Zwei Kontakte heißen „H“ (Herr Lindqvist, Herr Krause). | `013-13-handy-liste`, `036-k06-handy` |
| 5 | **Chat und Entscheidung sind getrennt.** Opas Auftrag steht nicht im Chat. Dort steht nur ein Streifen „Entscheidung offen · [Antworten]“, der eine zweite, schmale Karte in anderem Stil öffnet (flaches Orange statt gelber Pille, „O“ statt Opas Gesicht). Eigene und fremde Blasen sind kaum zu unterscheiden. | `018-18-pc-chat-opa`, `016-15-ereignis-auftrag`, `014-14-handy-chat` |
| 6 | **Überlappungen.** Das Dock liegt über der Datums-Box (84 px bei 1366), verdeckt einen Baum-Knoten, Toasts liegen auf der Fensterkante, die Datums-Box liegt über der Monitor-Ecke. | `039-k09-inspektor`, `012-12-baum`, `008-07-shop-gebraucht`, `017-17-pc-nachrichten` |
| 7 | **Emoji als Symbole.** Der Baum nutzt etwa 60 Emoji (`SYM` in `src/ui/skills.js`): klein, je nach System anders, im Stil fremd. | `035-k05-baum` |
| 8 | **Falsche Gewichte.** Im Inspektor ist „Noch so einen bauen“ der größte Knopf, das eigentliche Gerät geht unter. Gebraucht-Karten haben sieben Zeilen grauen Fließtext. Der Geld-Block oben links besteht aus drei ungleich breiten Streifen. | `039-k09-inspektor`, `032-k02-shop-gebraucht`, `031-k01-hud` |
| 9 | **Meldungen ohne Form.** Toast-Arten unterscheiden sich nur durch einen farbigen Punkt, bis zu fünf stapeln sich zweizeilig. Der Meilenstein ist weiße Schrift direkt auf heller Wand. | `003-02-hud-2014`, `024-24-toasts-meilenstein` |
| 10 | **`src/style.css` ist nicht mehr wartbar.** 2.639 Zeilen, 550 `!important`, Überschreib-Blöcke „Runde N“. Jede Änderung trifft Unbeteiligtes. | – |

Was heute gut ist und bleibt: der Aufbau der Börse („Ganz simpel“: großer Kurs, Bestand, Chart, zwei große Knöpfe, 25 %/50 %/Alles), die Stern-Form des Baums mit Nebel, die Tipp-Karte, die Einstellungen in ihrer Gliederung, das Titelbild in seiner Aufteilung.

### 1.2 Maßstab (nur Aufbau und Lesbarkeit, nichts wird übernommen)

- **Two Point Hospital:** deckende, griffige Tafeln statt Glas; jede Leiste hat ein Symbol plus Wort; pro Fenster genau eine Hauptaktion. Das ist der Maßstab für Gewichtung.
- **PC Building Simulator:** Aufträge kommen als Post im Rechner im Spiel, angenommen wird dort, wo man liest. Das ist der Maßstab für „Angebot und Antwort an einem Ort“.
- **Supermarket Simulator:** Ego-Sicht mit fast leerem HUD; der Laden-Rechner ist ein bildschirmfüllendes Programm mit großen Karten. Das ist der Maßstab für „wenig HUD, volle Fenster“.

### 1.3 So sieht HASHWERK danach aus: „Werkstatt-Etikett“

1. **Warm, matt, deckend.** Flächen sind dunkles Kaffee-Braun statt Blau-Schwarz, ohne Glas und ohne Weichzeichner. Die Oberfläche gehört damit zur Welt (Holz, Putz, warmes Licht) und kostet keine Grafikleistung.
2. **Harte Kante statt Leuchten.** Knöpfe, Tasten und Karten haben einen 1-px-Rand und eine harte 2-px-Unterkante, wie lackiertes Blech oder eine Tastenkappe. Kein Verlauf, kein Glühen. Das ist das Wiedererkennungs-Merkmal, und der 3D-Monitor kann es exakt nachmalen.
3. **Das Etikett.** Kleine cremefarbene Schildchen mit dunkler Schrift (wie aus dem Beschriftungsgerät) für drei Dinge: Tastenkappen (`Esc`, `G`), Abschnitts-Schildchen („DU HAST“) und die Marker in der Welt. Creme ist die Farbe des Putzes aus der Art-Direction (`#E6DFD0`).
4. **Eine Farbe hat eine Aufgabe.** Orange `#ff8a1f` heißt immer „das hier tun“ (Hauptknopf, aktiver Reiter, Zielpunkt, Ungelesen). Bernstein `#ffb000` steht nur für Coins (₿-Beträge, Kurslinie). Grün und Rot nur für Geld-Plus/Minus und Zustand. Die gelben Verlaufs-Pillen und die zweite Palette entfallen.
5. **Ein eigener Symbolsatz.** Rund 130 selbst gezeichnete Linien-Symbole (24er-Raster, 2 px Strich) ersetzen alle Emoji. Etwa 20 inline-SVGs im Code folgen diesem Stil schon heute.
6. **Fenster füllen die Fläche, eine Hauptaktion pro Fenster.** Vier feste Fensterbreiten, Kopfzeile mit Titel und `Esc`-Kappe, Inhalt scrollt, Aktionszeile steht.
7. **Schreiben wie im Messenger.** Angebote, Aufträge, Bank und Familie stehen als Nachrichten im Gespräch der Person; geantwortet wird direkt darunter. Nichts springt mehr ungefragt auf (Abschnitt 5).

`docs/ART-DIRECTION.md` Abschnitt 8 („HUD = dunkles Glas, Blur 12 px“) wird in Paket 1 durch einen Verweis auf dieses Dokument ersetzt.

---

## 2. Design-System als Tokens

Alles in `:root` von `src/style.css`. **Vorhandene Namen bleiben** (damit die bestehenden Regeln sofort umfärben), neue Namen nur, wo unten „neu“ steht. Der zweite Token-Block für `.mkb, .mkp, body[data-modal="config"] #modal, body[data-modal="market"] #modal` (Zeile 72–114) wird **gelöscht**.

```css
:root {
  color-scheme: dark;

  /* Flächen – warm, matt, deckend */
  --glass:        rgba(30, 25, 21, .92);  /* HUD-Pillen direkt über der Szene. Kein Blur. */
  --glass-raised: #231d19;                /* Fenster, Panels */
  --glass-strong: #1b1613;                /* Kopfzeilen, Reiterleiste am PC, Tooltip */
  --scrim:        rgba(12, 9, 7, .55);    /* Abdunkeln hinter Fenstern */
  --surface-1:    #2c2520;                /* Karte auf Fenster */
  --surface-2:    #383029;                /* Hover, Zweitknopf, fremde Sprechblase */
  --surface-3:    #4a3f36;                /* gedrückt, gewählt */
  --well:         #16120f;                /* vertieft: Eingabe, Balkenspur, Chartgrund, Chat-Verlauf */

  /* Linien und Schrift */
  --line:        rgba(255, 236, 214, .12);
  --line-strong: rgba(255, 236, 214, .28);
  --hl:          inset 0 0 0 1px var(--line);
  --text:  #f6efe6;   /* 14,6:1 auf --glass-raised */
  --text2: #dcd2c6;   /* 11,2:1 */
  --dim:   #a99d90;   /* 6,3:1 auf --glass-raised, 4,9:1 auf --surface-2. Nie auf --surface-3 (3,8:1). */
  --ink:   #21150c;   /* Schrift auf Orange und auf Creme */

  /* Akzent: „das hier tun“ */
  --accent:        #ff8a1f;
  --accent-hover:  #ffa64f;
  --accent-active: #e87610;
  --accent-edge:   #a8550a;                 /* neu: harte Unterkante des Hauptknopfs */
  --acc-soft:      rgba(255, 138, 31, .14);
  --acc-line:      rgba(255, 138, 31, .55);

  /* Zustand */
  --status-good: #3ddc84;
  --status-warn: #ffc53d;
  --status-bad:  #ff4d4f;
  --good-soft: rgba(61, 220, 132, .14);
  --warn-soft: rgba(255, 197, 61, .14);
  --bad-soft:  rgba(255, 77, 79, .14);
  --bad-text:  #ff8f8a;

  /* neu: Geld, Coins, Etikett, Sprechblasen */
  --money-plus:  var(--status-good);
  --money-minus: #ff6b62;
  --coin:        #ffb000;                   /* nur ₿-Beträge und Kurslinie */
  --paper:       #efe6d6;                   /* Tastenkappe, Schildchen, Welt-Marker */
  --paper-edge:  #b9ad99;
  --paper-ink:   #2a1d12;
  --bubble-them: var(--surface-2);
  --bubble-me:   #6b3d14;                   /* eigene Antwort: deckendes Braun-Orange */
  --bubble-me-text: #fff1e0;

  /* neu: Kategorien im Baum (Ringe, Linien, Ast-Schilder) */
  --cat-sch:     #9bd36a;   /* Schrauben */
  --cat-sof:     #4db8ff;   /* Software */
  --cat-tun:     #ff7a59;   /* Tuning – Koralle, damit es nicht wie der Akzent aussieht */
  --cat-kst:     #45d1c3;   /* Kühlung & Strom */
  --cat-rep:     #e9c46a;   /* Reparatur – Messing, nicht Coin-Bernstein */
  --cat-betrieb: #f093b6;   /* Betrieb */
  --cat-ges:     #b794ff;   /* Geschäft */

  /* Radien: etwas kantiger als heute. Knöpfe sind abgerundete Rechtecke, keine Pillen. */
  --r-sm: 6px;  --r-md: 10px;  --r-lg: 14px;  --r-pill: 999px;

  /* Schatten */
  --sh-1: 0 2px 0 rgba(0, 0, 0, .40);       /* harte Unterkante: Knöpfe, Karten, Pillen */
  --sh-2: 0 14px 36px rgba(0, 0, 0, .42);   /* nur für schwebende Fenster über der Szene */
  --focus: 0 0 0 2px var(--glass-raised), 0 0 0 4px #fff;  /* neu: Fokus-Ring, hart */
  --blur: none;                             /* jede Regel mit var(--blur) wird damit wirkungslos */

  /* Bewegung */
  --fast: 120ms;  --normal: 200ms;  --slow: 320ms;      /* --slow neu */
  --ease: cubic-bezier(.2, .7, .2, 1);                   /* ankommen, schließen */
  --ease-back: cubic-bezier(.3, 1.4, .5, 1);             /* neu: aufploppen mit Überschwung */

  /* Schrift – nur lokal (src/fonts.css: Nunito 500–800, Fredoka 500–700) */
  --font-ui:  'Nunito', 'Segoe UI', system-ui, sans-serif;
  --font-num: 'Fredoka', 'Nunito', 'Segoe UI Rounded', 'Arial Rounded MT Bold', var(--font-ui);
  --fs-xs: 12px; --fs-sm: 13px; --fs-md: 15px; --fs-lg: 17px; --fs-xl: 20px; --fs-2xl: 24px;
  --fs-3xl: 32px;  --fs-hero: 44px;                      /* neu: großer Kurs, Kontostand */
  --track-eyebrow: .07em;

  /* neu: Abstände (4er-Raster) */
  --sp-1: 4px; --sp-2: 8px; --sp-3: 12px; --sp-4: 16px; --sp-5: 24px; --sp-6: 32px;

  /* neu: feste Zonen des HUD, damit Fenster nichts überdecken */
  --top-h: 76px;       /* Höhe der oberen Zone (Geld, Dock, Datum) */
  --edge-gap: 16px;    /* Abstand aller HUD-Teile zum Bildschirmrand */

  /* Aliase für bestehende Regeln – unverändert lassen */
  --bg: var(--glass-raised); --bg2: var(--well); --edge: var(--line); --stroke: var(--line);
  --acc: var(--accent); --acc2: var(--accent-hover);
  --good: var(--status-good); --warn: var(--status-warn); --bad: var(--status-bad);
  --r: var(--r-md); --r-xs: var(--r-sm); --r-xl: var(--r-lg);
  --soft: var(--sh-1); --sh-3: var(--sh-2); --acc-glow: none;
  --font: var(--font-ui); --font-c: var(--font-num); --font-fun: var(--font-num);
  --btn-a: var(--surface-2); --btn-b: var(--surface-2); --btn-edge: #120e0b;
}
```

**Schrift-Regeln.**
- Fredoka (`--font-num`): Zahlen, Fenstertitel, Knopf-Beschriftung, Namen. Zahlen immer `font-variant-numeric: tabular-nums`.
- Nunito (`--font-ui`): Fließtext, Hinweise, Schildchen (800, Großbuchstaben, `--track-eyebrow`).
- Kleinste Lesegröße ist `--fs-sm` (13 px, das sind 18 px bei 1080p). `--fs-xs` (12 px) nur für Tastenkappen, Schildchen und Datumsangaben.
- Zeilenhöhe 1,35 für Text, 1,1 für Zahlen und Titel.

**Bewegungs-Regeln** (Skill `game-feel`: drei Stufen, alles kehrt in die Ruhelage zurück).

| Stufe | Wofür | Was passiert |
|---|---|---|
| klein | Hover, Reiterwechsel, Chip wählen | Farbwechsel in `--fast`. Kein Ton. |
| mittel | Kaufen, Verkaufen, Antwort wählen, Nachricht kommt, Fähigkeit gelernt | Knopf drückt 1 px nach unten (`--fast`); betroffene Zahl zählt in 300 ms auf den neuen Wert und blinkt einmal grün oder rot; Ton (vorhandene `audio.cash`/`audio.uhoh`). Im Baum: Knoten ploppt 1 → 1,18 → 1 in 240 ms mit `--ease-back`, ein Ring läuft einmal nach außen (400 ms), die Linie zum Knoten leuchtet auf. |
| groß | Meilenstein, Kapitel, Level | Banner fährt in `--slow` ein, steht 3,5 s, fährt aus. Kein Bildschirm-Wackeln, kein Blitzen. |

Fenster öffnen: `opacity` 0 → 1 und 8 px von unten in `--normal`. Schließen in `--fast` ohne Versatz. Bei `prefers-reduced-motion: reduce` und bei `body.lowfx`: alle Dauern 0, Tippen-Punkte stehen still.
Aufmerksamkeit (z. B. wartende Antwort): **drei** Pulse à 600 ms, dann Ruhe. Nie endlos.

---

## 3. Komponenten

Alle Basis-Komponenten stehen in `src/style.css` (Paket 1). Fenster-Dateien dürfen sie nutzen, aber nicht umfärben. Zustände immer in dieser Reihenfolge definieren: Ruhe, Hover, Fokus, gedrückt, gewählt, gesperrt.

**Grundregeln für alle.**
- **Fokus** ist immer `box-shadow: var(--focus)` (weißer harter Ring) und damit klar anders als Hover (hellere Fläche). `:focus-visible`, nicht `:focus`.
- **Jedes Fenster setzt beim Öffnen den Fokus** auf sein erstes sinnvolles Bedienelement und hält Tab innerhalb des Fensters. Nach dem Schließen geht der Fokus dorthin zurück, wo er war.
- **Gesperrt heißt in der Regel: nicht da** (Wunschprofil: ausblenden statt ausgrauen). Nur wenn der Spieler wissen muss, dass es das gibt (zu wenig Geld für einen sichtbaren Kauf): `opacity: .45`, keine Unterkante, und der Grund steht als Text daneben („Zu wenig Geld“).
- **Farbe ist nie das einzige Zeichen.** Plus/Minus tragen ein Vorzeichen, Toast-Arten ein Symbol, Zustände ein Wort.
- **Tastenhinweis** ist immer eine Tastenkappe (`<kbd>`), nie Text in Klammern.

### 3.1 Fensterrahmen und Kopf (`#modal .modal-card`, `.mkb`, `#settings`, `.sv-…`)

```
┌──────────────────────────────────────────────────────────────┐
│ [Symbol] Titel            [Status-Chips …]        [× Esc]    │  Kopf 56 px, --glass-strong
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  Inhalt (scrollt innen), Innenabstand 24                     │  --glass-raised
│                                                              │
├──────────────────────────────────────────────────────────────┤
│  Nebentext links                    [Zweitknopf] [Hauptknopf]│  Aktionszeile 64 px (nur wenn nötig)
└──────────────────────────────────────────────────────────────┘
```

- Fläche `--glass-raised`, Ring `inset 0 0 0 1px var(--line-strong)`, Radius `--r-lg`, Schatten `--sh-2`.
- Titel: Fredoka 600, `--fs-2xl` (22–24 px), davor das Symbol des Fensters (20 px, `--dim`).
- Schließen: Knopf 36×36 rechts mit Symbol `x`, daneben die Kappe `Esc`. `title="Schließen (Esc)"`. Die bestehende Klasse `.modal-x` bleibt.
- Vier Breiten als Klassen an der Karte: **S 440**, **M 640**, **L 920**, **XL 1180** (jeweils `max-width: calc(100vw - 2 * var(--edge-gap))`).
- Lage: waagrecht mittig, senkrecht mittig in der Zone unter `--top-h`. `max-height: calc(100vh - var(--top-h) - 2 * var(--edge-gap))` (wegen Zoom: die bestehende Rechnung in `fitModal()` bleibt zuständig, nur die Werte ändern sich).
- Hinter dem Fenster `--scrim`, **kein** Weichzeichner.

### 3.2 Reiter

- Zeile 44 px hoch. Reiter: Symbol 18 + Wort (Fredoka 600, `--fs-md`) + optional Tastenkappe + optional Zähler.
- Ruhe: Schrift `--text2`, keine Fläche. Hover: `--surface-1`. Gewählt: Schrift `--text`, Fläche `--surface-1`, darunter ein 3 px hoher oranger Strich als echtes Element `<i class="tab-line">` (Monitor-Regel).
- Zähler: Kreis 20 px, `--accent` mit `--ink`. Warnung (`.warn`): `--status-warn` mit `--ink` und Symbol `uhr`.
- Tasten: Links/Rechts wechseln, wenn die Reiterleiste den Fokus hat.
- **Umschalter** (2 bis 5 feste Möglichkeiten wie „30 Tage / 1 Jahr / Alles“ oder in den Einstellungen): Behälter `--well`, Radius `--r-md`, Innenabstand 3; Segment 32 hoch; gewählt = `--surface-3` mit `--text`.

### 3.3 Karten und Kacheln

- Fläche `--surface-1`, Ring `--hl`, Radius `--r-lg`, Innenabstand 16, Abstand zwischen Karten 16.
- Anklickbar: Hover = `--surface-2` und Ring `--line-strong`. Gewählt = Ring 2 px `--accent`.
- Aufbau einer Warenkarte von oben nach unten: Bild (Seitenverhältnis 16:10, Fläche `--well`), Name (Fredoka `--fs-lg`) mit Preis rechts (Fredoka `--fs-lg`), höchstens **drei** Kennzeilen (Symbol 16 + Wert + Wort), Hauptknopf über die ganze Breite. Der Knopf hat immer 12 px Abstand zum Text darüber.
- Wert-Kachel („DU HAST“): Schildchen oben, Wert Fredoka `--fs-xl`, eine Nebenzeile `--fs-sm` `--text2`.

### 3.4 Listenzeilen

- Höhe 56 (einzeilig) oder 64 (zweizeilig), Innenabstand 0/16, unten 1 px `--line`.
- Raster `auto minmax(0, 1fr) auto`. Das `minmax(0, 1fr)` ist Pflicht, damit lange Texte kürzen statt das Fenster zu sprengen (Fehler in Bild `036-k06-handy`).
- Hover `--surface-1`. Gewählt `--surface-2` plus 3 px oranger Balken links (echtes Element).
- Schlüssel/Wert-Zeilen (Meine Bude, Konto): Wort links `--text2`, Wert rechts Fredoka `--text`, 36 px hoch.

### 3.5 Knöpfe

| Art | Klasse | Maße | Ruhe | Hover | gedrückt |
|---|---|---|---|---|---|
| Hauptknopf | `.btn.primary` | 40 hoch, Innenabstand 0/18, Radius `--r-md`, Fredoka 600 `--fs-md` | `--accent`, Schrift `--ink`, Unterkante `0 2px 0 var(--accent-edge)` | `--accent-hover` | `--accent-active`, 1 px tiefer, Unterkante 1 px |
| Großer Hauptknopf | `.btn.primary.big` | 52 hoch, `--fs-lg` | wie oben | | |
| Zweitknopf | `.btn` | wie Hauptknopf | `--surface-2`, Ring `--line-strong`, Schrift `--text`, Unterkante `--sh-1` | `--surface-3` | 1 px tiefer |
| Gefahr | `.btn.danger` | wie Zweitknopf | durchsichtig, Ring `--status-bad`, Schrift `--bad-text` | Fläche `--bad-soft` | |
| Klein | `.btn.small` | 30 hoch, Innenabstand 0/12, `--fs-sm` | wie die jeweilige Art | | |
| Nur Symbol | `.btn.icon` | 36×36 | wie Zweitknopf | | |

- Pro Fenster genau **ein** Hauptknopf. Alles andere ist Zweitknopf.
- Preis im Knopf: „Kaufen · 572 $“ (wie heute, Mittelpunkt als Trenner).
- Tastenkappe im Knopf steht rechts vom Wort.
- Gefahr-Knöpfe, die etwas unwiderruflich tun (Verkaufen eines Geräts, Spielstand löschen), fragen einmal nach.
- Kein Verlauf, kein Glühen, keine Pillenform.

### 3.6 Zahlenfelder (Geld rot/grün)

- Fredoka, `tabular-nums`. Neutral `--text`.
- Zugang: `--money-plus` mit `+` („+35 $“). Abgang: `--money-minus` mit echtem Minus `−` („−9 $“). Das Vorzeichen ist Pflicht.
- Coin-Beträge: `--coin`, mit dem Symbol `btc` davor.
- Änderung: Zahl zählt in 300 ms, einmaliges Aufblitzen der Schriftfarbe (grün/rot) für 600 ms, dann zurück.
- Eingabe einer Menge: Behälter `--well`, 40 hoch, Radius `--r-md`, Ring `--line-strong`; Fokus = `--focus`. Daneben die Chips aus 3.12.
- System-`<select>` wird überall durch einen Umschalter (bis 5 Möglichkeiten) oder eine Auswahlliste im Stil 3.4 ersetzt.

### 3.7 Tooltip

- Fläche `--glass-strong`, Ring `--line-strong`, Radius `--r-md`, Innenabstand 12/14, `max-width: 320px`, Schatten `--sh-2`.
- Titel Fredoka `--fs-lg`; Text `--fs-sm`, Zeilenhöhe 1,4; höchstens drei Zeilen plus eine Zeile „Wo: …“.
- Erscheint 250 ms nach Hover oder sofort bei Fokus, verschwindet sofort. Verdeckt nie sein Ziel; am Rand klappt er auf die andere Seite.
- Im Baum bleibt er stehen, bis woanders geklickt oder `Esc` gedrückt wird (er trägt Knöpfe).

### 3.8 Toast

```
┌──────────────────────────────────────────┐
│▌ [Symbol] Eine kurze Zeile            [H]│   40 px hoch, höchstens 360 breit
└──────────────────────────────────────────┘
```

- Fläche `--glass-raised`, Ring `--line-strong`, Radius `--r-md`, Unterkante `--sh-1`.
- Links ein 4 px breiter Farbbalken (echtes Element) **und** ein Symbol: `info` (Balken `--dim`), `ok` (`--status-good`), `warnung`/`fehler` (`--status-bad`), Nachricht = Gesicht der Person 24 px (Balken `--accent`).
- **Eine Zeile**, Rest wird mit „…“ gekürzt. Höchstens **drei** gleichzeitig (heute fünf), der älteste weicht.
- Platz: rechts, unter der Datums-Box, nie über einem Fenster (ist ein Fenster offen, rutschen Toasts an dessen rechte Außenkante oder, wenn dort kein Platz ist, an den unteren Rand).
- Kommen: 12 px von rechts in `--normal`. Gehen: `opacity` in `--fast`.
- Klassen `.toast.info/.good/.bad/.msg` in `#toasts` bleiben.

### 3.9 HUD-Pille, Ziel-Zeile, Tastenkappe

- **Pille:** 36 hoch, Fläche `--glass`, Ring `--hl`, Radius `--r-pill`, Innenabstand 0/14, Schrift 700 `--fs-md`. Kein Blur.
- **Ziel-Zeile** (`#goals .goal`): Pille 40 hoch; links ein oranger Punkt 10 px; Text höchstens fünf bis sechs Wörter; rechts Tastenkappe, wenn eine Taste etwas tut. Erledigt: Punkt wird zum grünen Haken (Plopp, mittel), Zeile bleibt 1,2 s, dann weg.
- **Wartet-Zeile** (`#evwait`): gleiche Pille, statt Punkt das Gesicht der Person 24 px, Text „Opa Heinz wartet“, rechts Frist-Chip „noch 10 Tage“ und Kappe `G`.
- **Tastenkappe** (`kbd`, `.key`): mindestens 22×22, Radius 5, Fläche `--paper`, Schrift `--paper-ink` Nunito 800 `--fs-xs`, Unterkante `0 2px 0 var(--paper-edge)`. Überall gleich, auch im Knopf und am Reiter.
- **Schildchen** (`.eyebrow`, neu als gemeinsame Klasse): Nunito 800, `--fs-xs`, Großbuchstaben, `--track-eyebrow`, Schrift `--dim`. In der Variante `.eyebrow.tag`: Fläche `--paper`, Schrift `--paper-ink`, Innenabstand 2/6, Radius 3 (sparsam: Titel eines Angebots, „NEU“).

### 3.10 Welt-Marker (`#objmark`, `#msgmark`)

- Cremefarbenes Schild: Fläche `--paper`, Schrift `--paper-ink` Fredoka 600 `--fs-sm`, Innenabstand 3/8, Radius 4, Unterkante `0 2px 0 var(--paper-edge)`; darunter eine kleine Spitze; links im Schild ein oranger Punkt 8 px.
- Ein bis zwei Wörter („Brief“, „Zum PC“). Abstand in Metern nur, wenn weiter als 8 m.
- Am Bildschirmrand eingeklemmt wird das Schild zum Pfeil mit Wort.
- Nachricht wartet am PC (`#msgmark`): gleiches Schild mit Symbol `nachrichten` und Zähler.

### 3.11 Fortschrittsbalken

- Spur `--well`, 8 hoch, Radius 4. Füllung neutral `--text2`; mit Schwellen: gut `--status-good`, knapp `--status-warn` (ab 80 %), voll oder kritisch `--status-bad`.
- Immer mit Wert daneben („1/6“, „0,0/1,8 kW“). Breite ändert sich in `--normal`.
- Füllung ist ein echtes Kind-Element.

### 3.12 Chips (25 % / 50 % / Alles)

- 36 hoch, mindestens 64 breit, Radius `--r-md`, Fläche `--surface-2`, Fredoka 600 `--fs-md`.
- Hover `--surface-3`. Gewählt: `--accent` mit `--ink`. Fokus `--focus`.
- Tasten `1`, `2`, `3` wählen, wenn die Mengen-Zeile offen ist.
- Klasse `.mkp-chips` bleibt.

### 3.13 Leerzustand

- Mittig im freien Bereich: Symbol 40 px `--dim`, darunter eine Zeile `--fs-md` `--text2`, darunter höchstens ein Zweitknopf.
- Texte: „Noch keine Nachrichten.“ · „Lager leer.“ · „Noch keine Abrechnung.“ · „Kein Auftrag offen.“

---

## 4. Symbole

**Entscheidung:** Ein eigener, einheitlicher Linien-Symbolsatz ersetzt **alle** Emoji (Baum, Toasts, Texte). Selbst gezeichnet, keine fremden Symbole, keine Schrift-Icons.

**Stil.**
- Raster 24×24, Zeichenfläche 20×20 (2 px Rand).
- Nur Linien: `fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`. Kleine gefüllte Punkte sind erlaubt (`fill="currentColor" stroke="none"`).
- Formen aus Geraden, Kreisbögen und Rechtecken mit Radius 2. Koordinaten auf halbe Pixel. Höchstens fünf Pfade pro Symbol.
- Ein Motiv, keine Perspektive, keine Schattierung. Muss bei 16 px noch erkennbar sein.
- Farbe kommt immer von `currentColor`.

**Einbindung.** Wegen der Monitor-Regel kein Sprite. Neue Datei `src/ui/icons.js`:

```js
// Innenleben je Symbol (Pfade), Raster 24
export const ICONS = { ok: '<path d="M5 12.5l4.2 4.2L19 7"/>', /* … */ };
// liefert fertiges inline-SVG; cls für Zusatzklassen
export const icon = (name, size = 20, cls = '') =>
  `<svg class="ic ${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
```

Die Baum-Symbole liegen getrennt in `src/ui/icons-baum.js` (gleiche Form, Export `BAUM_ICONS`), damit zwei Pakete nicht dieselbe Datei brauchen. Die vorhandenen Einzel-SVGs (`ICON` in `market.js`, `skills.js`, `gfxlost.js`, `IC` in `saves.js`, Sonne/Mond in `ui.js`) ziehen in den jeweiligen Paketen auf `icon()` um.

**Liste allgemein (`src/ui/icons.js`, 78 Stück).**

| Gruppe | Namen (Motiv, wo nicht selbsterklärend) |
|---|---|
| Programme | `shop` (Einkaufswagen), `boerse` (Kurslinie), `handy`, `nachrichten` (Sprechblase), `konto` (Geldschein), `bude` (Haus), `baum` (Stern mit drei Ästen), `logbuch` (Buch), `karte` (gefaltete Karte), `menue` (drei Striche) |
| HUD | `geld` (Münze), `btc` (B mit zwei Strichen im Kreis), `hash` (Raute #), `strom` (Blitz), `platz` (vier Felder), `temp` (Thermometer), `staub` (drei Punkte und Bogen), `zustand` (Schraubenschlüssel im Kreis), `sonne`, `mond`, `hitze` (Thermometer mit Welle), `pause`, `play`, `schnell` (zwei Dreiecke), `ziel` (Fähnchen), `pin` |
| Aktionen | `ok` (Haken), `x`, `zurueck`, `weiter`, `plus`, `minus`, `kauf` (Pfeil in Korb), `verkauf` (Geldschein mit Pfeil), `bauen` (Schraubenschlüssel), `suche`, `anrufen` (Hörer), `senden` (Papierflieger), `uhr` (Frist), `punkt` (Stern, Fähigkeitspunkt), `geschenk`, `zeigwo` (Fadenkreuz), `schloss`, `tausch` (zwei Pfeile) |
| Meldung | `info` (i im Kreis), `warnung` (Dreieck), `fehler` (Kreis mit x), `tipp` (Glühbirne) |
| Shop | `rigs` (Gestell), `teile` (Chip), `miner` (Spitzhacke), `kuehlung` (Lüfterrad), `deko` (Topfpflanze), `gebraucht` (zwei Kreispfeile), `paket` (Karton), `lager` (Regal) |
| Teile | `mainboard`, `cpu`, `gpu`, `netzteil`, `gehaeuse`, `luefter` |
| Betrieb | `sicherung` (Kippschalter), `kasten` (Sicherungskasten), `waermebild` (Wärmelinien), `kreis` (Leitung mit Punkt) |
| Absender | `amt` (Gebäude mit Säulen), `bank` (Giebel mit Münze), `stadtwerke` (Haus mit Blitz), `schule`, `brief` |
| System | `speichern` (Diskette), `laden` (Ordner), `einstellungen` (Zahnrad), `hilfe` (Fragezeichen im Kreis), `ton`, `grafik` (Monitor), `maus`, `tasten` (Tastatur), `spiel` (Würfel), `sprache` (Globus), `haus` (Hauptmenü), `neu` (Funke), `beenden` (Tür mit Pfeil), `tagesbilanz` (Sonnenaufgang) |

**Liste Baum (`src/ui/icons-baum.js`, ein Symbol je Schlüssel aus `SYM` in `src/ui/skills.js`, 58 Stück).**

| Schlüssel | Motiv | Schlüssel | Motiv |
|---|---|---|---|
| `start` | Stern, gefüllt | `bauen` | Schraubenschlüssel |
| `riser` | Flachkabel mit Stecker | `cpustart` | Chip mit Beinchen |
| `gpuminer` | Grafikkarte mit Lüfter | `windows` | Fenster mit vier Scheiben |
| `linux` | Eingabezeile `>_` | `image` | Speicherkarte |
| `fpga` | Chip mit Raster | `asic` | Spitzhacke |
| `firmware` | Chip mit Pfeil nach unten | `fernwartung` | Antenne mit Wellen |
| `skript` | Blatt mit geschweiften Klammern | `takt` | Stoppuhr |
| `biosmod` | Chip mit Schieberegler | `autotuning` | Drehknopf mit A |
| `luefter` | Lüfterrad | `asictakt` | Zahnrad |
| `wasser` | Tropfen | `immersion` | Wanne mit Wellenlinie |
| `lastman` | Balken mit Blitz | `abwaerme` | drei Hitzelinien |
| `wartung` | Pinsel | `loeten` | Lötkolben |
| `stecken` | Lupe | `hashboard` | Platine mit Punkten |
| `psumod` | Netzteil mit Blitz | `boerse` | zwei Pfeile gegenläufig |
| `limit` | Kurve mit Linie oben | `limitkauf` | Kurve mit Linie unten |
| `cold` | Tresor | `robo` | Roboterkopf |
| `pool` | drei verbundene Punkte | `vermieten` | Wolke |
| `dual` | Pfeil, der sich teilt | `heizung` | Haus mit Flamme |
| `abluft` | Fenster mit Luftstrom | `elektrik` | Sicherungskasten |
| `tarif` | Beleg | `sensoren` | Thermometer |
| `hydro` | Rohr mit Tropfen | `druckluft` | Dose mit Luftstoß |
| `lueftertausch` | Lüfter mit Schraubendreher | `lastwaechter` | Schild mit Blitz |
| `kaltgang` | Tür mit Schneeflocke | `robo_putzt` | Schwamm |
| `robo_schalter` | Kippschalter | `lager` | Karton |
| `vorbestellen` | Kalender | `gebraucht` | zwei Kreispfeile |
| `serie` | Klemmbrett mit Liste | `fpgakit` | Werkzeugkoffer |
| `feilschen` | Handschlag | `robo_usb` | USB-Stecker |
| `robo_steck` | Greifarm | `robo_loet` | Lötspitze mit Punkt |

`skSymbol(id)` (Export aus `skills.js`, wird auch außerhalb benutzt) liefert danach das inline-SVG statt eines Emoji-Zeichens. Aufrufer, die das Ergebnis mit `textContent` setzen, müssen auf `innerHTML` umstellen (Paket 6 prüft alle Aufrufer mit `grep skSymbol`).

---

## 5. Chats: „wie man mit Leuten schreibt“

### 5.1 Grundsatz

1. **Ein Ort.** Alles, was eine Person oder Stelle schreibt, steht in ihrem Gespräch: normale Nachrichten, Angebote, Aufträge mit Frist, Bank, Papa. Die getrennte Ereigniskarte (`.story.event`) entfällt.
2. **Antworten im Gespräch.** Die Antwortmöglichkeiten stehen als große Antwort-Knöpfe unten im Gespräch, dort wo man im Messenger tippen würde. Nach dem Klick erscheint die eigene Antwort als Blase rechts, dann schreibt die Person zurück.
3. **Nichts springt auf.** Eine neue Nachricht meldet sich mit Ton, Toast, Zähler und der Wartet-Zeile. Das Fenster öffnet nur der Spieler.
4. **Antworten geht immer.** Mit `G` (Wartet-Zeile) öffnet sich das Gespräch überall, auch ohne Handy und fern vom PC. Kein Angebot darf verfallen, weil gerade kein Gerät in der Nähe war.
5. **Ein Bauteil, drei Orte.** `ChatView` aus `src/ui/chat.js` zeigt dasselbe Gespräch im PC-Programm „Nachrichten“, im Handy (`H`) und im Antwort-Fenster (`G`).
6. **Paketdienst bleibt kein Chat** (wie heute: `SYSTEM` in `chat.js`).
7. **Gespräche von Angesicht zu Angesicht** (`story()`, `talk()`, Papas Brief `letterCard()`) bleiben Karten. Sie bekommen nur den neuen Look.

### 5.2 Gesichter

- Personen mit gezeichnetem Gesicht (Deniz, Papa, Mama, Opa Heinz, Kemal, Jonas): rund, wie heute über `UI.face`. **Überall dasselbe Gesicht** – auch im Toast, in der Wartet-Zeile und im Antwort-Fenster.
- Alle anderen Personen: runder Kreis mit **Anfangsbuchstaben des Namens ohne Anrede** („Herr Lindqvist“ → L, „Herr Krause“ → K, „Viktor Kral“ → V). Kreisfarbe fest aus acht Tönen, gewählt über die Zeichensumme des Namens: `#4db8ff #45d1c3 #9bd36a #e9c46a #ff7a59 #f093b6 #b794ff #a99d90`, Schrift `--ink`.
- Stellen (Stadtwerke Lindental, Netzbetreiber, Gemeinde Sogn, Gymnasium Lindental, Bank): **eckig** (Radius 8) mit Symbol (`stadtwerke`, `strom`, `amt`, `schule`, `bank`) auf `--surface-3`. Ihre Nachrichten sind keine Plauder-Blasen, sondern ein Schreiben (5.4).
- Größen: Liste 40, Gesprächskopf 32, an der Blase 28, Toast und Wartet-Zeile 24.

### 5.3 Liste

```
┌─ Nachrichten ───────────────────────────────┐
│ (Opa)  Opa Heinz                    Heute   │  64 px
│        Ordentlich Strom im Keller  [⏱ 10 T.]│  ← Antwort offen: Frist-Chip statt Zähler
├─────────────────────────────────────────────┤
│ (Den)  Deniz                      Gestern   │
│        Du: Ja, 200 kH/s!                    │
├─────────────────────────────────────────────┤
│ ( L )  Herr Lindqvist            vor 3 Tagen│
│        Sammelangebot: 10 Netzteile …    (2) │  ← ungelesen: Name und Vorschau hell, Zähler orange
└─────────────────────────────────────────────┘
```

- Zeile nach 3.4 mit Raster `40px minmax(0, 1fr) auto`. Rechte Spalte: oben Datum (`--fs-xs`, `--dim`), unten Zähler oder Frist-Chip.
- Vorschau: eine Zeile, gekürzt. Eigene letzte Nachricht beginnt mit „Du: “. Offene Antwort: Vorschau ist der Titel des Angebots in `--text`.
- Ungelesen: Name und Vorschau in `--text` und 700 statt `--text2`; Zähler (Kreis 20, `--accent`, `--ink`).
- Frist-Chip: Symbol `uhr` + „10 T.“; ab 3 Tagen `--status-warn` mit `--ink`.
- Datum: „Heute“, „Gestern“, „vor 3 Tagen“ (bis 6), danach „6. März“.
- Reihenfolge wie heute: offene Antwort zuerst, dann neueste.
- Klassen bleiben: `.ch-row`, `.unread`, `.ev`, `.ch-av`, `.ch-ini`, `.ch-mid`, `.ch-name`, `.ch-prev`, `.ch-side`, `.ch-date`, `.ch-n`, `.ch-empty`.

### 5.4 Gespräch

```
┌──────────────────────────────────────────────────────────┐
│ [←] (Opa) Opa Heinz                          [Anrufen]   │  Kopf 56
│           Elektromeister a. D.                           │
├──────────────────────────────────────────────────────────┤
│ ▌Auftrag läuft: Strom im Keller ausbauen · noch 52 Tage  │  nur bei laufendem Auftrag, 36 px
├──────────────────────────────────────────────────────────┤
│                    ── Gestern ──                         │  Verlauf, Fläche --well
│ (Opa) ┌───────────────────────────────┐                  │
│       │ Sicherungen fliegen nicht …   │                  │  fremd: links, --bubble-them
│       └───────────────────────────────┘                  │
│                    ── Heute ── NEU ──                    │
│       ┌───────────────────────────────┐                  │
│       │ Junge, dein Keller hängt noch │                  │
│       │ an der alten Leitung.         │                  │
│       └───────────────────────────────┘                  │
│ (Opa) ┌───────────────────────────────┐                  │
│       │ Lass die aufrüsten, bevor …   │                  │
│       └───────────────────────────────┘                  │
│       ┌ ORDENTLICH STROM IM KELLER ───┐                  │  Angebots-Zettel (nur Aufträge)
│       │ [ziel] Strom im Keller ausbauen│                 │
│       │ [uhr]  60 Tage Zeit            │                 │
│       └───────────────────────────────┘                  │
├──────────────────────────────────────────────────────────┤
│ DEINE ANTWORT                           [⏱ noch 10 Tage] │  Antwortleiste
│ ┌──────────────────────────────────────────────────────┐ │
│ │ [1] Machen                                           │ │  Antwort-Knopf 52+
│ │     Belohnung: 1 Punkt · Opa +1 · Geplatzt: 2 Monate …│ │
│ └──────────────────────────────────────────────────────┘ │
│ ┌──────────────────────────────────────────────────────┐ │
│ │ [2] Keine Zeit                                       │ │
│ │     Kostet nichts                                    │ │
│ └──────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────┘
```

**Kopf.** Zurück-Knopf nur in der schmalen Ansicht (`title="Zurück (Esc)"`, Klasse `.ch-back` bleibt). Gesicht 32, Name Fredoka `--fs-lg`, darunter die Rolle aus `PEOPLE[…].role` bzw. dem Kontakt (`--fs-sm`, `--dim`). Rechts „Anrufen“ als kleiner Zweitknopf, wenn `opt.onCall` es anbietet (wie heute).

**Verlauf.** Fläche `--well`, Innenabstand 16, scrollt, **neueste unten**, beim Öffnen ans Ende gescrollt (bei Ungelesenem so, dass der „NEU“-Trenner oben im Sichtfeld steht).
- Fremde Blase: links, `--bubble-them`, Schrift `--text`, Radius 14, die Ecke zum Gesicht hin 4. Breite höchstens 72 % (schmal: 84 %). Innenabstand 9/13. `--fs-md`, Zeilenhöhe 1,35.
- Eigene Blase: **rechts**, `--bubble-me`, Schrift `--bubble-me-text`, Ecke unten rechts 4, kein Gesicht. Rechts gegen links plus eigene Farbe macht „ich“ eindeutig.
- Blasen einer Person in Folge haben 4 px Abstand, das Gesicht steht nur an der letzten. Wechsel der Seite: 12 px.
- Tages-Trenner: mittig, `--fs-xs`, `--dim`, links und rechts eine 1-px-Linie (echte Elemente). „Heute“, „Gestern“, sonst „Mo., 6. März“. **Keine Uhrzeiten** – die Daten kennen nur den Tag (`m.day`), erfundene Zeiten gibt es nicht.
- „NEU“: über der ersten ungelesenen Blase ein Trenner mit Schildchen `.eyebrow.tag` „NEU“. Die Blasen selbst sehen normal aus (heutiger dünner Umriss `.ch-b.new` entfällt als Optik, die Klasse bleibt).
- **Tippen-Punkte:** eine fremde Blase mit drei Punkten (6 px, `--dim`, `opacity` versetzt). Sie stehen vor jeder neu erscheinenden fremden Blase: Dauer `500 ms + 25 ms × Zeichenzahl`, höchstens 1.400 ms. Beim Öffnen mit Ungelesenem werden höchstens die letzten drei Blasen so „getippt“, ältere stehen sofort da. Klick oder Taste zeigt alles sofort.
  **Wichtig:** Der Spielstand ist sofort fertig (gelesen, entschieden, protokolliert). Die Punkte sind reine Darstellung mit echten Timern. `ChatView.instant = true` schaltet sie ab; das setzen `src/testhooks.js`-Läufe über `window.__hw` und `prefers-reduced-motion`.
- **Schreiben einer Stelle** (eckiges Gesicht): statt Blasen ein Block über die volle Spaltenbreite, `--surface-1`, Ring `--hl`, Radius `--r-md`; oben Schildchen mit dem Namen der Stelle, darunter der Text am Stück. Keine Tippen-Punkte.
- **Angebots-Zettel** (nur Aufträge, `e.job` gesetzt): die Zeile „Auftrag: … · N Tage Zeit“ aus dem Ereignistext wird nicht als Blase gezeigt, sondern als Zettel: Schildchen `.eyebrow.tag` mit `e.title`, darunter zwei Zeilen mit Symbol (`ziel` + Ziel, `uhr` + „60 Tage Zeit“). Fläche `--surface-1`, linker Balken 3 px `--accent`.
- **Auftrags-Streifen:** läuft ein Auftrag dieser Person (`game.jobs()`), steht unter dem Kopf ein fester Streifen: Symbol `ziel`, „Auftrag läuft: <Ziel> · noch N Tage“, rechts ein Balken nach 3.11, wenn der Auftrag zählbar ist.

**Antwortleiste** (unten, fest; Klasse `.ch-foot` bleibt).
- Bei offener Entscheidung: Schildchen „DEINE ANTWORT“, rechts Frist-Chip („noch 10 Tage“; ab 3 Tagen „nur noch 2 Tage“ in `--status-warn`). Darunter die Antwort-Knöpfe **untereinander**, volle Breite, mindestens 52 hoch: Tastenkappe `1`/`2`/`3`, Beschriftung Fredoka `--fs-lg`, rechts Kosten als Zahlenfeld („−200 $“ in `--money-minus`), zweite Zeile der Hinweis (`--fs-sm`, `--text2`).
- Die Knöpfe behalten ihre Klassen `.btn.ev-c` (erster zusätzlich `.primary`), ihre Beschriftungen und Hinweise **wortgleich** aus `game.evChoices(e)` (`label`, `hint`, `cost`, `hide`, `needFail`, `needText`). Versteckte Möglichkeiten fehlen wie heute.
- Tasten: `1`–`3` wählen direkt. Beim Öffnen liegt der Fokus auf dem ersten Antwort-Knopf; Enter oder Leertaste löst ihn aus. Das ist vertretbar, weil sich das Fenster nie mehr von selbst öffnet.
- Die Antwortleiste steht **sofort** im DOM, sobald das Gespräch gezeichnet ist – die Tippen-Punkte verzögern nur Blasen, nie die Knöpfe (Szenarien wie `scenarios-boerse.mjs` lesen `#modal button` direkt nach `ui.eventCard()`).
- Ohne offene Entscheidung: die Leiste ist 0 px hoch (kein totes Eingabefeld, kein „Antworten“-Knopf).
- Der Streifen „Entscheidung offen · [Antworten]“ (`.ch-dec`, `.ch-go`) **entfällt**.

**Nach dem Klick auf eine Antwort.**
1. `game.chooseEvent(i)` läuft sofort; das Protokoll schreibt wie heute `eventChat()` (Frage, eigene Antwort, Reaktion über `g.chatLog`).
2. Antwortleiste klappt in `--normal` zu.
3. Eigene Blase erscheint rechts mit Plopp (Größe 0,9 → 1, 160 ms, `--ease-back`), Ton `audio.cash` nur wenn Geld floss.
4. Tippen-Punkte, dann die Reaktion der Person als Blase(n).
5. Bei „Machen“ erscheint der Auftrags-Streifen.
6. Der bisherige Toast mit der Reaktion entfällt (sie steht im Gespräch). Gewinne melden sich weiter über die vorhandenen Wege (`cashIn`, Punkt).

### 5.5 Am PC: Programm „Nachrichten“

- Reiter „Nachrichten“ in `.mkb` wie heute (Zähler `.mkb-n`, bei offener Antwort `.warn`).
- Die Seite ist breit, deshalb **zweispaltig**: links die Liste (320 px, eigener Scroll), rechts das Gespräch. Beim Öffnen ist das oberste Gespräch gewählt. Kein leeres Schwarz mehr (Bild `018-18-pc-chat-opa`).
- `ChatView` entscheidet das selbst nach der Breite seines Behälters (ab 760 px zweispaltig; `container-type: inline-size` auf `.ch` plus `this.wide = root.clientWidth >= 760` beim Zeichnen). `market.js` muss dafür nichts Neues übergeben.
- Der 3D-Monitor zeigt dieselbe Seite (Monitor-Regeln, Abschnitt 0.2).
- Vor dem Handy-Kauf ist das der Ort für Nachrichten: Monitor blinkt, Marker `#msgmark` am PC, Toast „Neue Nachricht am PC“ (wie heute `pcMsg`, höchstens alle 8 s).

### 5.6 Am Handy (`H`)

```
        ┌───────────────────────┐
        │ ▁▁▁                   │   Gerät: 400×680, Radius 28, Fläche --glass-strong,
        │ Nachrichten        [×]│   Ring 2 px --line-strong, oben ein kleiner Hörer-Schlitz
        ├───────────────────────┤
        │ Liste oder Gespräch   │   einspaltig
        │                       │
        ├───────────────────────┤
        │ [Nachr. 1] [Kontakte] [Konto] │  Reiter unten wie an einem Handy, 52 px
        └───────────────────────┘
```

- Das Fenster **ist** das Handy: hochkant, schmal, Reiter unten. Kein allgemeines Fenster mit Titel „Handy“ mehr, kein Kasten um die Reiter (Bild `036-k06-handy`).
- Bei kleiner Entwurfsfläche (Höhe unter 700): Gerät füllt die Höhe abzüglich `--top-h`, Inhalt scrollt.
- `.ph-tabs` mit `[data-t="msgs"|"contacts"|"konto"]` bleibt (Szenarien), wandert nur nach unten. `.phone` bleibt.
- Einspaltig: Liste → Gespräch → `Esc` oder Zurück-Knopf zur Liste.
- Kontakte und Konto behalten ihren Inhalt (Bilder `047-g02-kontakte-1440`, `048-g03-konto-1440`) und bekommen Listenzeilen und Karten nach Abschnitt 3. „Alles zurückzahlen“ ist dort der eine Hauptknopf.

### 5.7 Antwort-Fenster (`G` oder Klick auf die Wartet-Zeile)

- `ui.eventCard()` bleibt als Name und öffnet künftig dieses Fenster: `modalKind` bleibt `'event'`, Inhalt ist `ChatView` im Ein-Gespräch-Modus (nur das Gespräch der Person mit der offenen Antwort, kein Zurück-Knopf, keine Liste).
- Mit Handy sieht es aus wie das Handy (5.6) ohne Reiter. Ohne Handy ist es ein Fenster der Breite S mit Titel „Nachricht“.
- So bleiben `popupBusy()`, `evWaiting()`, die Esc-Logik und alle Aufrufer von `ui.eventCard()` gültig.

### 5.8 Wenn etwas ankommt

| Lage | Ton | Sichtbar | Bleibt, bis gelesen/beantwortet |
|---|---|---|---|
| Nachricht ohne Entscheidung, mit Handy | `audio.uhoh` (vorhanden; kein neuer Ton nötig) | Toast: Gesicht + „Deniz: Ey, meine alte …“ + Kappe `H`, 6 s | Zähler am Dock „Handy“ und am Reiter |
| Nachricht ohne Entscheidung, ohne Handy | `audio.uhoh` | Toast „Neue Nachricht am PC“, Monitor blinkt | Marker `#msgmark` am PC, Zähler am Reiter |
| Entscheidung (Angebot, Auftrag, Bank) | `audio.uhoh` | Toast wie oben, aber mit Kappe `G` | **Wartet-Zeile** unter dem Ziel: Gesicht, „Opa Heinz wartet“, Frist, Kappe `G`. Sie pulst dreimal (je 600 ms) und noch einmal dreimal, wenn die Frist unter 3 Tage fällt. |
| Spieler steckt in einem Fenster, im Inspektor, am PC | – | Toast wartet wie heute (`msgQ`/`flushMsgs`), bis frei | wie oben |

- **Kein Fenster öffnet sich von selbst.** `tryEvent()` öffnet nichts mehr.
- Die Wartet-Zeile erscheint **sofort** mit dem Ereignis, nicht erst nach einem weggedrückten Fenster. `evSnooze` entfällt als Bedingung.
- `ringCard()` („Bzzz … bzzz … Drück H“) wird derselbe Nachrichten-Toast mit Kappe `H`. Die Karte `.featcard.ring` entfällt.
- Läuft die Frist ab, gilt wie heute die Rückfall-Antwort des Ereignisses; im Gespräch steht dann eine graue Mittelzeile „Keine Antwort – Angebot verfallen.“

### 5.9 Esc-Regel (ein Druck = eine Sache)

| Wo | 1. Esc | 2. Esc | 3. Esc |
|---|---|---|---|
| Handy, im Gespräch | zurück zur Liste | Handy zu | Pause |
| Handy, Liste/Kontakte/Konto | Handy zu | Pause | |
| PC „Nachrichten“ (zweispaltig) | Programm verlassen wie heute (`Market.esc()`) | weiter wie heute | |
| PC, schmale Ansicht im Gespräch | zurück zur Liste | wie oben | |
| Antwort-Fenster (`G`) | Fenster zu, Entscheidung bleibt offen, Wartet-Zeile bleibt | Pause | |

- `ChatView.back()` bleibt die Schnittstelle (`escLocal()` in `ui.js` ruft sie schon). Zweispaltig und im Ein-Gespräch-Modus gibt sie `false` zurück.
- Gehaltenes Esc zählt einmal (bleibt in `src/main.js`).
- Tippen-Punkte: Esc überspringt sie **nicht** eigens, es schließt bzw. geht zurück wie in der Tabelle. Der Stand ist ohnehin fertig.
- Prüfung immer im echten Browser mit gehaltener Taste (Wunschprofil).

### 5.10 Beispiel 1: Deniz’ erste Nachricht (noch kein Handy)

Daten: `MESSAGES` in `src/data/world.js`, `m0`: „Ey, meine alte Grafikkarte schürft jetzt Bitcoin. Internetgeld, das der Rechner selbst macht!“ Sie kommt am PC, sobald er läuft.

1. `game.pushMsg(m0)` → Ereignis `'message'`. Kein Handy → `pcMsg(m)`.
2. Ton `audio.uhoh`. Toast (Art `msg`): Deniz’ Gesicht 24, „Neue Nachricht am PC“. Der Monitor blinkt, über dem PC steht das Schild `#msgmark` mit Symbol `nachrichten` und „1“.
3. Der Spieler setzt sich an den PC. Reiter „Nachrichten“ trägt den orangen Zähler 1.
4. Er klickt den Reiter. Links die Liste mit einer Zeile: Deniz’ Gesicht, „Deniz“ hell und fett, Vorschau „Ey, meine alte Grafikkarte schürft …“, rechts „Heute“ und Zähler 1. Rechts ist das Gespräch schon offen.
5. Im Gespräch: Trenner „Heute“, Schildchen „NEU“, dann Tippen-Punkte (etwa 1,2 s), dann Blase 1 „Ey, meine alte Grafikkarte schürft jetzt Bitcoin.“; Punkte; Blase 2 „Internetgeld, das der Rechner selbst macht!“ mit Deniz’ Gesicht daran (`bubbles()` teilt wie heute nach zwei Sätzen).
6. Die Nachricht ist ab Schritt 4 gelesen (`opt.onRead`): Zähler am Reiter und Schild am PC verschwinden.
7. Antwortleiste: nicht vorhanden, weil nichts zu entscheiden ist.
8. `Esc`: Programm verlassen wie heute.

### 5.11 Beispiel 2: Auftrag von Opa mit Frist (Handy vorhanden)

Daten: Auftrag `opa_leitung` in `src/data/auftraege.js` → Ereignis `auftrag_opa_leitung`, Absender „Opa Heinz“, Titel „Ordentlich Strom im Keller“, Annahmefrist 10 Tage (`JOB_EXPIRE`), Auftrag 60 Tage.

1. `game.openEvent(e, key)` → Ereignis `'event'` → `tryEvent()`.
2. Ton `audio.uhoh`. Toast: Opas Gesicht, „Opa Heinz: Ordentlich Strom im Keller“, Kappe `G`. Unter dem Ziel erscheint die Wartet-Zeile: Opas Gesicht, „Opa Heinz wartet“, Chip „noch 10 Tage“, Kappe `G`; sie pulst dreimal. Dock „Handy“ zeigt den Zähler.
3. Nichts öffnet sich. Der Spieler spielt weiter oder drückt `G` (oder `H` → Nachrichten → Opa Heinz, oder am PC „Nachrichten“).
4. Das Gespräch öffnet sich, ans Ende gescrollt. Ältere Nachrichten stehen oben. Trenner „Heute“, „NEU“.
5. Tippen-Punkte, dann Opas Blasen aus `e.ask`: „Junge, dein Keller hängt noch an der alten Leitung. Lass die aufrüsten, bevor dir was abfackelt.“ und „Wenn’s erledigt ist, zeig ich dir ein paar Kniffe.“ (Die Anführungszeichen des Datentexts werden in der Blase weggelassen.)
6. Darunter der Angebots-Zettel: Schildchen „ORDENTLICH STROM IM KELLER“, `ziel` „Strom im Keller ausbauen“, `uhr` „60 Tage Zeit“.
7. Antwortleiste: „DEINE ANTWORT“, Chip „noch 10 Tage“. Knopf `1` „Machen“ mit „Belohnung: 1 Punkt · Opa +1 · Geplatzt: 2 Monate Funkstille“. Knopf `2` „Keine Zeit“ mit „Kostet nichts“. Fokus liegt auf „Machen“.
8. **Fall A – Esc:** Fenster zu. Wartet-Zeile bleibt, die Frist zählt herunter („noch 9 Tage“ …). Unter 3 Tagen wird der Chip gelb und pulst erneut dreimal.
9. **Fall B – „Machen“:** Antwortleiste klappt zu; eigene Blase rechts „Machen“; Punkte; Opas Blase „Recht so. Und nicht am Querschnitt sparen.“ (`yes`). Unter dem Kopf erscheint der Streifen „Auftrag läuft: Strom im Keller ausbauen · noch 60 Tage“. Die Wartet-Zeile verschwindet, unter dem Ziel steht wie heute die Auftrags-Zeile (`jobRows`).
10. **Fall C – „Keine Zeit“:** eigene Blase „Keine Zeit“; Opas Blase „Sag Bescheid, bevor’s brennt. Nicht danach.“ (`no`). Keine Folgen, Wartet-Zeile weg.
11. **Fall D – Frist läuft ab:** Mittelzeile „Keine Antwort – Angebot verfallen.“, Wartet-Zeile weg.
12. Später, Auftrag erledigt oder geplatzt: Opas Meldung kommt wie heute über `pushMsg` (`jobFinish`) als normale Nachricht in dasselbe Gespräch, der Streifen verschwindet.

### 5.12 Was umgebaut wird

| Datei | Funktion | Umbau |
|---|---|---|
| `src/ui/chat.js` | `chatThreads(s)` | hängt das offene Ereignis als **vorläufige Blasen** an das Gespräch des Absenders (`t.pending = { e, o }`, Text aus `game.evText(e)`, Tag `o.day`); nichts davon wird gespeichert, nach der Entscheidung schreibt `eventChat` das Protokoll. Ungelesen, bis `s.ev.open.seen` gesetzt ist (neues, freiwilliges Feld im offenen Ereignis; alte Stände ohne das Feld gelten als ungelesen). |
| | `ChatView.list()` | Raster nach 5.3, Datum relativ, Frist-Chip, Anfangsbuchstabe ohne Anrede |
| | `ChatView.thread()` | Kopf, Verlauf, Trenner, „NEU“, Tippen-Punkte, Zettel, Streifen, Antwortleiste nach 5.4; `.ch-dec`/`.ch-go` raus |
| | `ChatView.avatar()` | Regeln aus 5.2, eine Stelle für alle Größen; als Export `chatAvatar(who, size)` auch für Toast und Wartet-Zeile |
| | neu `ChatView.choose(i)` | ruft `game.chooseEvent(i)`, dann die Protokoll-Funktion, dann die Darstellung aus 5.4 |
| | neu: Modi | `wide` (zweispaltig ab 760 px), `only` (Ein-Gespräch-Modus), `ChatView.instant` |
| | `back()` | unverändert als Schnittstelle; `false` in `wide` und `only` |
| `src/ui/chat.css` | alles | neu nach 5.3–5.6, Monitor-Regeln einhalten |
| `src/ui/nachrichten.js` (in Paket 1 aus `ui.js` ausgelagert) | `tryEvent()` | öffnet nichts mehr: Ton, Toast, `evPill()`, `dock()` |
| | `evWaiting()` | Bedingung `evSnooze === o.key` entfällt: wartet, sobald ein Ereignis offen ist und das Antwort-Fenster nicht |
| | `evPill()` | Gesicht, Text „<Name> wartet“, Frist-Chip, Kappe `G`, Puls dreimal; `#evwait` bleibt als ID |
| | `evReopen()` | ruft `eventCard()` |
| | `eventCard()` | baut kein `.story.event` mehr, sondern öffnet das Antwort-Fenster (5.7) |
| | `eventChat()` | bleibt (Protokoll), wird von `ChatView.choose` gerufen |
| | `ringCard()` | wird zum Nachrichten-Toast |
| | `pcMsg()`, neu `onMessage(m)` | Toast mit Gesicht; `onMessage` ist der Rumpf des bisherigen `'message'`-Hörers aus dem Konstruktor |
| | `phone()`, `phoneContacts()`, `phoneKonto()`, `billMsg()` | Handy-Gerät nach 5.6 |
| `src/ui/ui.js` | Konstruktor | nur in Paket 1: `'message'`-Hörer ruft `this.onMessage(m)`; `'event'`-Hörer bleibt `this.tryEvent()` |
| `src/ui/market.js` | `renderChat()` | **keine Änderung nötig.** Paket 4 sorgt nur in `market.css` dafür, dass `.mkb-msgs` die Seite füllt (kein `max-width`, kein Innenabstand). |
| `src/ui/jobs.js` | `jobRows()` | unverändert (Paket 2 färbt nur um) |
| `src/sim/game.js`, `src/sim/jobs.js`, `src/data/*` | – | **keine Änderung.** `pushMsg`, `chatLog`, `openEvent`, `chooseEvent`, `evChoices`, `evText` reichen aus. |
| `scripts/playtest/scenarios-ui.mjs`, `-nacht.mjs`, `-menue-c.mjs` | | siehe unten |

**Was sich für die Szenarien ändert (nur Paket 5 darf das):**

| Bisher | Neu |
|---|---|
| `#modal .story.event` (Dialog) | `#modal .ch-thread[data-ev]` (Gespräch mit offener Antwort); `data-ev` trägt die Ereignis-ID |
| Ereignis öffnet sich von selbst | öffnet sich nie von selbst; Szenarien rufen `ui.eventCard()` oder drücken `G` |
| `#evwait` erscheint erst nach Esc | `#evwait` ist da, sobald das Ereignis offen ist und kein Antwort-Fenster |
| `.ch-dec`, `.ch-go`, Text „Antworten“ | entfällt |
| `.featcard.ring`, Text „Drück H“ | entfällt (Toast `.toast.msg`) |
| Text in `#evwait`: „… wartet auf Antwort · noch N Tage“ | „<Name> wartet“ + Chip „noch N Tage“ |
| Toast mit der Reaktion nach der Wahl | entfällt |
| `.ev-c`, `.ev-l`, `.ev-cost`, Beschriftungen „Machen“/„Keine Zeit“, Hinweistexte, `ui.modalKind === 'event'`, `.ch-row`, `.ph-tabs [data-t]`, `ui.eventCard()`, `ui.phone('msgs')` | **bleiben** |

---

## 6. Fokus, Stapel, Zonen (gilt für jedes Fenster)

- **Stapel:** Es gibt höchstens ein Hauptfenster und darüber höchstens ein Unterfenster (Bestätigung, Teile-Auswahl, Konfigurator aus dem Shop). Esc schließt immer das oberste. Das vorhandene `modalBack` bleibt der Mechanismus.
- **Zonen des HUD**, damit nichts überlappt:

```
┌────────────────────────────────────────────────────────────────────────────┐
│ [Geld-Block]        [ Dock – nur im Fenster-Modus ]          [Datum/Tempo] │ oben, --top-h 76
│ [Ziel]                                                          [Toasts]   │
│ [Auftrag] [Wartet]                                              [Toasts]   │
│                                                                            │
│                         Fenster (mittig in dieser Zone)                    │
│                                                                            │
│ [Standort]            [Hinweis / Morgenkarte / Tipp-Zeile]       [Tasten]  │ unten
└────────────────────────────────────────────────────────────────────────────┘
```

- Ein offenes Hauptfenster blendet Ziel-, Auftrags- und Wartet-Zeile, Standort-Panel, Tastenleiste und Marker aus (`body[data-modal]`), damit nichts durchscheint oder überlappt. Geld-Block, Dock und Datum bleiben.
- **Sitzt der Spieler am PC**, rückt die Datums-Box nicht über den Monitor: sie zeigt dort nur Datum und Uhr einzeilig (kein Tempo-Balken), der Monitor-Ausschnitt beginnt unter `--top-h` (Bild `017-17-pc-nachrichten`).

---

## 7. Jedes Fenster einzeln

Maße in Entwurfs-px, gebaut für 1340×756. „Fällt weg“ heißt: aus dem Fenster entfernen, nicht ausgrauen.

### 7.1 HUD

**Ego-Sicht (kein Fenster offen):**

```
┌─────────────────────────────────────────────────────────────────────────┐
│ ┌──────────────┐                                  ┌───────────────────┐ │
│ │ 100.000 $    │                                  │ Mo., 6. März 2017 │ │
│ │ −9 $ / Tag   │                                  │ 07:12  [sonne]    │ │
│ │ [btc] 1,250  │                                  │ BTC 1.278 $ ▲6,9 %│ │
│ └──────────────┘                                  └───────────────────┘ │
│ (●) Ersten ASIC-Miner kaufen                                 [Toast]    │
│ (Opa) Opa Heinz wartet  [noch 10 Tage] [G]                              │
│                                                                         │
│                                   +                                     │
│                              [E] Benutzen                               │
│ ┌ Wohnung ───────┐                              [H] Handy  [B] Shop     │
│ │ Platz 1/6 ▬▬   │                              [M] Börse  [Esc] Menü   │
│ │ Strom 0/1,8 kW │                                                      │
│ └────────────────┘                                                      │
└─────────────────────────────────────────────────────────────────────────┘
```

- **Geld-Block** (`#st-cash`, `#st-profit`, `#st-btc`/`#st-wallet`): **eine** Tafel statt drei Streifen. Mindestbreite 184, Fläche `--glass`, Ring `--hl`, Radius `--r-md`, Innenabstand 10/14. Zeile 1: Kontostand Fredoka 30 px. Zeile 2: Tageswert als Zahlenfeld („−9 $ / Tag“ rot oder „+42 $ / Tag“ grün); der Zusatz „Miete + Strom“ wandert in den Tooltip (`#hudtip`). Zeile 3: Symbol `btc` + Bestand in `--coin` + „≈ 1.598 $“ in `--text2`. Zeilen 2 und 3 erscheinen erst, wenn es sie gibt. Rechenleistung (`#st-hash`) und Vermögen (`#st-nw`) stehen wie heute nur, wenn freigeschaltet, als Zeile 4 bzw. im Tooltip.
- **Datums-Box** (`#rbox`): gleiche Tafel. Zeile 1 Datum und Uhr (Fredoka `--fs-lg`) mit Symbol `sonne`/`mond`, Zeile 2 BTC-Kurs mit Veränderung (Dreieck plus Zahl, grün/rot). Tempo-Leiste (`#speed`) als dritte Zeile nur im Fenster-Modus, als Umschalter nach 3.2; „Pausiert“ (`#pausetag`) als Schildchen in der Box statt als eigenes Schild oben in der Mitte.
- **Ziel, Auftrag, Wartet:** Pillen nach 3.9 untereinander, 8 px Abstand, links bündig mit dem Geld-Block. Höchstens: 1 Ziel, 2 Aufträge, 1 Wartet-Zeile.
- **Standort-Panel** (`#sites`): Tafel unten links; Name als Titel, zwei Balken nach 3.11 mit Symbol `platz` und `strom`; Temperatur als Wert mit Symbol `temp`. Standort-Wechsel als Umschalter, sobald es mehr als einen gibt.
- **Tastenleiste** (`#keys`): unten rechts, nur Tastenkappe plus Wort, ohne Fläche dahinter (Schrift mit hartem 1-px-Schatten für Lesbarkeit). Höchstens vier Einträge.
- **Fadenkreuz, Halte-Ring, Hinweis** (`#crosshair`, `#holdring`, `#prompt`): Hinweis ist Tastenkappe plus ein bis zwei Wörter als Pille unter dem Fadenkreuz.
- **Logo** (`.brand`): im Spiel nicht zeigen (es steht im Titel und in der Pause). Das schafft Platz für den Geld-Block.

**Fenster-Modus (ein Fenster oder der Inspektor ist offen):** zusätzlich das **Dock**.

```
 ┌───────┬───────┬───────┬───────┬───────┬───────┬───────┬───────┐
 │[shop] │[börse]│[handy]│[bude] │[baum] │[buch] │[karte]│[menü] │   Kachel 72×52
 │ Shop  │ Börse │Handy ①│ Bude  │Baum ⑥ │Logbuch│ Karte │ Menü  │   Symbol 20 oben, Wort 12 unten
 │    [B]│    [M]│    [H]│    [C]│    [T]│    [L]│    [K]│  [Esc]│   Tastenkappe klein in der Ecke
 └───────┴───────┴───────┴───────┴───────┴───────┴───────┴───────┘
```

- Kacheln statt Textknöpfe: 8 × 72 + Abstände = etwa 600 breit. Sitzt **mittig im freien Raum zwischen Geld-Block und Datums-Box**, nicht mittig im Bildschirm (heute überlappt es die Datums-Box um 84 px, Bild `039-k09-inspektor`).
- Ist dieser Raum schmaler als 620 (schmale Bildschirme, 5:4): Kacheln werden 48 breit, das Wort entfällt (steht im Tooltip), Symbol und Tastenkappe bleiben.
- Gewählt: Fläche `--surface-3`, oranger Strich unten (echtes Element). Zähler: Kreis 18 oben rechts an der Kachel.
- Beschriftungen kürzen: „Meine Bude“ → „Bude“, „Fähigkeiten“ → „Baum“ nur **in der Kachel**; Fenstertitel und `title` bleiben „Meine Bude“, „Fähigkeiten“. Die Knöpfe behalten ihre heutigen Erkennungsmerkmale für die Szenarien: der volle Name bleibt als `aria-label` und `data-name` am Knopf. (Szenarien, die das Dock über den sichtbaren Text „Fähigkeiten“ anklicken, müssen auf `aria-label` umgestellt werden – Paket 2 meldet die betroffenen Szenarien, siehe 8.0.)
- Kein Fenster darf über `--top-h` hinausragen; damit kann das Dock nie wieder einen Baum-Knoten verdecken.

**Fällt weg:** Logo im Spiel, das einzelne „Pausiert“-Schild, der Zusatztext in der Tageszeile, die fünf gestapelten zweizeiligen Toasts.

### 7.2 Shop (Programm am PC, Taste `B`)

```
┌ [shop] Shop [B] │ [börse] Börse [M] │ [nachr.] Nachrichten ② │ [konto] Konto          [× Esc] ┐
├──────────┬─────────────────────────────────────────────────────────────────────────────────────┤
│ [rigs]   │ Wohnung · 22 °C     [platz] 1/6 ▬▬▬      [strom] 0,0/1,8 kW ▬▬▬                    │ 44
│  Rigs    ├─────────────────────────────────────────────────────────────────────────────────────┤
│ [teile]  │ ┌───────────────┐ ┌───────────────┐ ┌───────────────┐ ┌───────────────┐             │
│  Teile   │ │    Bild       │ │    Bild       │ │    Bild       │ │    Bild       │             │
│ [miner]  │ │               │ │               │ │               │ │               │             │
│  Miner   │ │ Name    572 $ │ │ Name    964 $ │ │               │ │               │             │
│ [kühl.]  │ │ [hash] 25 MH/s│ │ …             │ │               │ │               │             │
│  Kühlung │ │ [strom] 863 W │ │               │ │               │ │               │             │
│ [deko]   │ │ [geld] −2,61 $/Tag             │ │               │ │               │             │
│  Deko    │ │ [ Kaufen · 572 $ ]│ │           │ │               │ │               │             │
│ [gebr.]  │ └───────────────┘ └───────────────┘ └───────────────┘ └───────────────┘             │
│ Gebraucht│  (scrollt)                                                                          │
└──────────┴─────────────────────────────────────────────────────────────────────────────────────┘
```

- Fenster `.mkb`: Breite XL (1180), Höhe = volle Zone unter `--top-h`, **mittig** (heute klebt es unten und lässt das obere Drittel frei). Am PC sitzend füllt die Seite den Monitor-Ausschnitt.
- Reiterleiste nach 3.2 auf `--glass-strong`. Klassen `.mkb-tabs`, `.mkb-tab`, `.on`, `.mkb-n`, `.mkb-x` bleiben.
- Kategorien links (`.cats`, `button[data-cat]`): Spalte 132 breit, Listenzeilen 44 hoch mit Symbol und Wort; gewählt mit orangem Balken links. Kein Pillen-Rahmen.
- Standort-Zeile oben: ein Satz Werte mit Balken nach 3.11.
- Karten nach 3.3: vier Spalten bei 1180 (`grid-template-columns: repeat(auto-fill, minmax(232px, 1fr))`), höchstens drei Kennzeilen, **ein** Hauptknopf. Bei Rigs heißt er „Selbst bauen“; „Gehäuse · 81 $“ wird ein kleiner Zweitknopf darunter.
- Hinweis-Kasten (Gebrauchtmarkt, Kreiswarnung aus `shopwarn.js`): Karte mit Symbol `info` bzw. `warnung`, höchstens zwei Zeilen, kein lila Rahmen.

**Gebraucht** (`ekUsedView` in `src/ui/einkauf.js`): die sieben grauen Zeilen (Bild `032-k02-shop-gebraucht`) werden zu:

```
 Mining-PC mit 3× Crimson R9 280X              572 $
 [B] läuft, Gebrauchsspuren                          ← Zustands-Chip: Buchstabe + Wort
 [zustand] 35 %   [staub] viel   [uhr] 2 Jahre       ← eine Zeile mit drei Werten
 [geld] 61 % vom Neupreis · −2,61 $/Tag hier
 (warnung) Lüfter schleift                           ← nur wenn es einen Mangel gibt
 von Dr. Blockzeit                    [Handeln]      ← Verkäufer klein, „Handeln“ als kleiner Zweitknopf
 [ Kaufen · 572 $ ]
```

Zustands-Chip: A grün, B gelb, C rot, jeweils mit Buchstabe **und** Wort.

**Konfigurator** (`configurator()`, Bild `033-k03-konfig`): Fenster L (920), zwei Spalten.

```
┌ [bauen] PC zusammenstellen                                   [× Esc] ┐
├───────────────────────────────────┬──────────────────────────────────┤
│ Gehäuse     [ Midi-Tower      ▾ ] │  (Vorschaubild)                  │
│ Mainboard   [ …               ▾ ] │  Rechenleistung      25 MH/s     │
│ Prozessor   [ …               ▾ ] │  Verbrauch           310 W       │
│ Grafikkarte [ …        ] [−] 2 [+]│  Ertrag / Tag        +3,10 $     │
│ Netzteil    [ …               ▾ ] │  Strom / Tag         −0,90 $     │
│                                   │  Gewinn / Tag        +2,20 $     │
│                                   │  Geld wieder drin    in 110 Tagen│
├───────────────────────────────────┴──────────────────────────────────┤
│ Passt nicht: Netzteil zu schwach        [Zurück]  [Bausatz · 241 $]  │
└──────────────────────────────────────────────────────────────────────┘
```

- Jede Auswahlzeile ist ein Knopf im Stil einer Listenzeile (Symbol des Teils, Name, Preis rechts), der eine Auswahlliste nach 3.4 aufklappt. Kein System-`<select>`.
- Rechts die Werte als Schlüssel/Wert-Zeilen, Geldwerte grün/rot, „Gewinn / Tag“ hervorgehoben (Fredoka `--fs-xl`). „Abwärme“ und „System“ wandern in den Tooltip der jeweiligen Zeile.
- Fehlermeldung links in der Aktionszeile; solange etwas nicht passt, ist der Hauptknopf nicht da.

**Fällt weg:** gelbe Verlaufs-Pillen, der zweite Token-Block, lila Hinweisrahmen, „Abwärme“ und „System“ als eigene Zeilen.

### 7.3 Börse (Taste `M`)

Aufbau bleibt („Ganz simpel“), Bilder `010-10-boerse`, `034-k04-boerse`.

```
┌ Reiterleiste wie 7.2 ─────────────────────────────────────────────────────────────┐
│ (BTC) (LTC) (DOGE) (XMR) (ETH) (ETC) (ZEC)                                        │ Coin-Chips 36
│                                                                                    │
│ 1.278 $   ▲ 6,9 % in 7 Tagen                 ┌ DU HAST ──────┐ ┌ DEIN PC SCHÜRFT ┐ │
│ (Fredoka 44)                                 │ 1,250 BTC     │ │ gerade nichts   │ │
│                                              │ ≈ 1.598 $     │ │ Läuft er?       │ │
│                                              └───────────────┘ └─────────────────┘ │
│ ┌ [30 Tage|1 Jahr|Alles] ────────────────────────────────────────────── 1.300 $ ┐ │
│ │                                   Kurslinie in --coin, Fläche darunter 8 %    │ │
│ │  - - - Limit-Marke gestrichelt                                                │ │
│ └───────────────────────────────────────────────────────────────────────────────┘ │
│ ┌────────────────────────────────────┐ ┌────────────────────────────────────────┐ │
│ │        [verkauf] Verkaufen         │ │           [kauf] Kaufen                │ │ je 56 hoch
│ └────────────────────────────────────┘ └────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────────────────┘
```

- Kurs: Fredoka `--fs-hero`. Veränderung: Dreieck plus Zahl, grün oder rot.
- Coin-Chips: Kreis mit Buchstabe in der Coin-Farbe plus Kürzel; gewählt = Ring 2 px `--accent`. Nur freigeschaltete Coins.
- Die zwei Knöpfe sind 56 hoch statt 100. **Beide sind Zweitknöpfe**, bis einer gewählt wird; erst im Mengen-Schritt gibt es den einen Hauptknopf. (Heute ist „Verkaufen“ gelb und „Kaufen“ grau: das sieht aus wie eine Empfehlung.)
- Mengen-Zeile (`renderAct`): „Wie viel verkaufen?“ – Chips nach 3.12 – rechts „≈ 1.574 $“ als Zahlenfeld, darunter klein „für 1,250 BTC · Gebühr 1,5 % (−23,96 $)“ – Hauptknopf „Verkaufen“ – Zweitknopf „Zurück“. Klassen `.mkp-big`, `.sell`, `.mkp-chips` bleiben.
- Chart: Fläche `--well`, Rasterlinien `--line`, Linie `--coin` 2 px, letzter Punkt als Kreis 8 px. Die `<canvas>`-Zeichnung in `chart()` liest die Farben aus den Tokens (`getComputedStyle`), nicht aus festen Werten.
- Handelsverlauf und Limit-Aufträge (`renderMore`): Listenzeilen nach 3.4 unter dem Chart, eingeklappt hinter „Verlauf“.

**Konto** (Reiter am PC, `renderBank`): zwei Wert-Kacheln („KONTOSTAND“, „NÄCHSTE ABRECHNUNG“), darunter „SCHULDEN“ als Karte mit Balken und einem Hauptknopf „Alles zurückzahlen · 1.000 $“ plus kleinem Zweitknopf „100 $ zurückzahlen“, darunter „MONATSKOSTEN“ als Schlüssel/Wert-Zeilen, darunter „ABRECHNUNGEN“ als Liste oder Leerzustand „Noch keine Abrechnung.“

### 7.4 Fähigkeiten-Baum (Taste `T`)

```
┌ [baum] Fähigkeiten    (★ 6 Punkte frei ▬▬▬ nächster Punkt)                    [× Esc] ┐
├──────────────────────────────────────────────────────────────────────────────────────────┤
│                              SOFTWARE                                                    │
│            REPARATUR            ○                    TUNING                              │
│                     ◎     ◎     │      ○                                                 │
│                        ◎   ╲    │    ╱        ◎   ◎   KÜHLUNG & STROM                    │
│         BETRIEB  ◎  ◎  ◎ ───── (★) ───── ◎                                               │
│                             ╱    │   ╲                 ┌─────────────────────────────┐   │
│                        ◎        ◎      ◎               │ (◎) Bitcoin verkaufen       │   │
│              GESCHÄFT     ◎         ◎   SCHRAUBEN      │ Du kannst Coins an der      │   │
│                                                        │ Börse verkaufen.            │   │
│                                                        │ Wo: Monitor oder M          │   │
│                                                        │ [ok] Gelernt   [Zeig mir wo]│   │
│                                                        └─────────────────────────────┘   │
├──────────────────────────────────────────────────────────────────────────────────────────┤
│ Ziehen: verschieben · Mausrad: zoomen · Klick: Details                                   │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

- Fenster XL, volle Zone. Fläche `--well`, **kein Raster** mehr; die farbigen Ast-Fächer bleiben mit 6 % Deckkraft. Der Stern steht beim Öffnen so, dass er die Fläche zu mindestens 70 % füllt (Start-Zoom aus der Ausdehnung der sichtbaren Knoten rechnen), statt klein in der Mitte zu sitzen.
- **Knoten:** Radius 30 statt 24 (`NR` in `skills.js`), Symbol 30 px aus `icons-baum.js` in `--text`.
  - offen (`.st-open`): Ring 3 px in der Ast-Farbe, Fläche `--surface-2`, sanfter Puls **dreimal** beim Öffnen des Fensters, wenn ein Punkt frei ist.
  - gelernt (`.st-known`): Fläche in der Ast-Farbe mit 28 % Deckkraft, Ring voll, kleiner Haken-Kreis unten rechts.
  - im Nebel (`.st-soon`, `.st-wip`, `.st-auto`): gestrichelter Ring `--line-strong`, Symbol `--dim`. Kein `filter: grayscale` (teuer und unnötig, die Symbole sind einfarbig).
  - Start (`.st-start`): Radius 36, Fläche `--accent`, Stern in `--ink`.
  - gewählt (`.sel`) und Fokus: weißer Ring 3 px außen.
- **Linien:** 3 px, `--line-strong`; zu gelernten Knoten in der Ast-Farbe. Beim Lernen läuft die Farbe einmal vom Elternknoten zum neuen (400 ms).
- **Ast-Schilder:** Schildchen in der Ast-Farbe am äußeren Ende des Astes; sie dürfen nie abgeschnitten sein („GESCHÄFT“ ist in Bild `035-k05-baum` halb unter dem Rand).
- **Tooltip** nach 3.7 neben dem Knoten: Symbol im Ast-Ring, Name, ein bis zwei Sätze, „Wo: …“. Unten: gelernt = Symbol `ok` + „Gelernt“ und Zweitknopf „Zeig mir wo“; lernbar = Hauptknopf „Freischalten · 1 Punkt“; nicht lernbar = eine Zeile, was fehlt. Texte „Zeig mir wo“ und „Freischalten · 1 Punkt“ bleiben wortgleich; „✓ Gelernt“ verliert nur das Zeichen (wird Symbol).
- Kopf: Punkte-Anzeige als Pille mit Symbol `punkt`, Balken zum nächsten Punkt. Der Kontostand im Kopf entfällt (steht im HUD).
- Farben der Äste kommen aus `--cat-*` (per `style="stroke: var(--cat-sof)"`, nicht als Attribut). `BRANCH` in `skills.js` behält nur die Winkel.

**Fällt weg:** Emoji, Raster, Kontostand im Kopf, Graustufen-Filter.

### 7.5 Chats

Siehe Abschnitt 5 (Liste 5.3, Gespräch 5.4, PC 5.5, Handy 5.6, Antwort-Fenster 5.7).

### 7.6 Ereignisse und Gespräche vor Ort

- **Ereigniskarte:** entfällt, siehe 5.7.
- **Gespräch vor Ort** (`talk()`, `story()`; Klasse `.story`): Fenster M am unteren Rand der Zone (nicht mittig, damit man die Person sieht). Links das Gesicht 56, daneben Name (Fredoka `--fs-lg`) und Rolle; darunter der Text `--fs-lg`, Zeilenhöhe 1,4, höchstens vier Zeilen pro Seite; rechts unten Hauptknopf „Weiter“ mit Kappe `E`. Auswahl in einem Gespräch: Antwort-Knöpfe wie in 5.4.
- **Papas Brief** (`letterCard()`, `.story.letter .lt-paper`): bleibt Papier. Fläche `--paper`, Schrift `--paper-ink`, leicht gedreht (1°), harte Unterkante. Geldumschlag als Hauptknopf „Einstecken · +1.000 $“.
- **Anruf-Hinweis** (`ringCard`): entfällt, siehe 5.8.

### 7.7 Inspektor (Klick auf ein Gerät)

```
┌ [gpu] Dein PC            (● Aus)   [× Esc] ┐  Panel rechts, 340 breit, volle Zone
├─────────────────────────────────────────────┤
│ [ Auto | Immer an | Aus ]                   │  Umschalter, oben: das ist die häufigste Handlung
├─────────────────────────────────────────────┤
│ [temp] Einlass   22 °C  ▬▬▬                 │
│ [staub] Staub     0 %   ▬▬▬                 │
│ [zustand] Zustand 100 % ▬▬▬                 │
├─────────────────────────────────────────────┤
│ SCHÜRFT                                     │
│ Coin  [ Auto (profitabelster)            ▾ ]│
│ System  Windows XP · läuft                  │
├─────────────────────────────────────────────┤
│ EINBAU                          Lager leer  │
│ [mainboard] Mainboard   frei     [Kaufen …] │
│ [netzteil]  Netzteil    frei     [Kaufen …] │
│ [cpu] Prozessor   erst Mainboard            │
│ [gpu] Grafikkarten erst Mainboard           │
├─────────────────────────────────────────────┤
│ [Noch so einen · 69 $]   [Verkaufen +35 $]  │  Fuß: zwei kleine Knöpfe, Verkaufen = Gefahr
└─────────────────────────────────────────────┘
```

- Reihenfolge nach Häufigkeit: Betriebsart, Messwerte, Coin, Einbau, ganz unten Nachkauf und Verkauf.
- „Noch so einen bauen“ ist **kein** Hauptknopf mehr (heute der größte Knopf im Panel, Bild `039-k09-inspektor`), sondern ein kleiner Zweitknopf im Fuß.
- Einbau-Zeilen: Listenzeilen 48 hoch; „Kaufen …“ ist ein kleiner Zweitknopf. Der **eine** Hauptknopf des Panels ist der nächste sinnvolle Schritt und steht in der betroffenen Zeile (z. B. „Einbauen“, wenn das Teil im Lager liegt).
- Zeilen, die noch nicht dran sind („erst Mainboard“), stehen ohne Knopf in `--dim`.
- Coin-Auswahl: Auswahlliste nach 3.4, kein System-`<select>`.
- Das Panel liegt in der Zone unter `--top-h`; Dock und Datums-Box überlappen es nicht mehr.

### 7.8 Betrieb: Sicherungskasten und Wärmebild

**Sicherungskasten** (`openBreakerBox`, `modalKind` `breakerbox`; Bild `020-20-sicherungskasten`): Fenster M, sieht aus wie ein Kasten.

```
┌ [kasten] Sicherungskasten · Wohnung                 [× Esc] ┐
├───────────────────────────────────────────────────────────────┤
│ HAUPTANSCHLUSS          0 / 1.800 W   ▬▬▬▬▬▬▬▬▬▬▬▬           │  großer Balken
├───────────────────────────────────────────────────────────────┤
│ ┌───────┐ ┌───────┐ ┌───────┐                                │
│ │  ▮    │ │  ▮    │ │  ▯    │   Kippschalter je Kreis, 72×112 │
│ │  an   │ │  an   │ │ raus  │   an: grüner Punkt + „an“       │
│ │ Kreis1│ │ Kreis2│ │ Kreis3│   raus: roter Punkt + „raus“    │
│ │ 0 W   │ │ 310 W │ │ 2,1kW │   Last als Zahl und Balken      │
│ └───────┘ └───────┘ └───────┘                                │
├───────────────────────────────────────────────────────────────┤
│ Kreis 3 ist überlastet. Geräte umstecken oder Strom ausbauen. │  nur bei Problem
└───────────────────────────────────────────────────────────────┘
```

Bei nur einer Sicherung: eine große Kachel, kein leeres Fenster.

**Wärmebild** (Bild `022-22-waermebild`): Legende als Tafel unten in der Mitte: Farbbalken Blau → Rot (`#2B6CFF` → `#FF3B1F` aus der Art-Direction, als `linear-gradient` – hier erlaubt, liegt nicht auf dem Monitor), darunter vier Zahlen, links „Min 20 °C“, rechts „Max 42 °C“. Titel „Bodentemperatur“ als Schildchen. Das An/Aus meldet ein Toast („Wärmebild an“) wie heute.

**Alarm** (`#alarm`, `updateBetriebAlarm`): Tafel oben in der Mitte unter dem Dock, Fläche `--bad-soft` auf `--glass-raised`, Ring `--status-bad`, Symbol `warnung`, ein Satz, rechts ein kleiner Knopf zur Lösung. Pulst dreimal, dann steht er.

### 7.9 Meine Bude (Taste `C`) und Logbuch (Taste `L`)

**Meine Bude** (`company()`, Bild `021-21-meine-bude` / `040-k10-bude`): heute eine dichte zweispaltige Liste. Neu: Fenster L mit Reitern, je Reiter eine Sache.

| Reiter | Inhalt |
|---|---|
| Überblick | vier Wert-Kacheln (Standort, Gewinn/Tag, Kosten/Monat, Schulden) und die Tagesbilanz als Schlüssel/Wert-Zeilen mit grün/rot |
| Ausbauten | Karten nach 3.3 mit Symbol, einem Satz und einem Knopf „Ausbauen · 400 $“ (Hauptknopf nur am nächsten sinnvollen Ausbau) |
| Kosten | Monatskosten als Schlüssel/Wert-Zeilen, Kredit mit Balken, „Bisher“ als Zahlenreihe |

Abschnitte, die es im Spielstand noch nicht gibt, fehlen (kein leerer Reiter). Inhalte aus `betriebCompany`, `stromSec`, `geraeteSecs` hängen in „Ausbauten“ bzw. „Kosten“ wie heute, nur im neuen Kartenstil.

**Logbuch** (`ranking()`, Bild `025-25-logbuch`): Fenster L, Reiter nach 3.2 (Rangliste, Erfolge 0/38, Chronik, Aufträge). Rangliste als Listenzeilen mit Platz-Zahl, Name, Wert; die eigene Zeile gewählt. Erfolge als Kachel-Raster (Symbol, Name, ein Satz; nicht erreichte im Nebel-Stil, nicht ausgegraut). Aufträge (`jobsPane`, `.jobcard`): Karten mit Gesicht, Ziel, Balken, Frist-Chip.

### 7.10 Pause, Hauptmenü, Einstellungen, Speicherstände, Hilfe

**Ein Logo.** Überall dasselbe Wortbild: „HASH“ in `--text`, „WERK“ in `--accent`, Fredoka 700, davor die Münze mit H. Zwei Größen: groß (Titel, zweizeilig wie heute) und klein (Pause, einzeilig). Keine dritte Variante.

**Pause** (`#pause .pause-card`, Bild `041-k11-pause`):

```
┌──────────────────────────────┐   Tafel links, 340 breit, senkrecht mittig
│ (H) HASHWERK                 │
│ [play] Weiterspielen   [Esc] │   Hauptknopf groß (52)
│ [speichern] Speichern        │   alle weiteren: Zweitknöpfe 44, volle Breite,
│ [laden] Laden                │   eine Spalte (heute ungleiche Zweierreihen)
│ [einstellungen] Einstellungen│
│ [hilfe] Hilfe                │
│ [haus] Hauptmenü             │
│ ─────────────────────────────│
│ [tagesbilanz] Tagesbilanz  ◉ │   Schalter
│ Spielstand wird automatisch  │
│ gesichert.                   │   der Rechtstext wandert ins Hauptmenü
└──────────────────────────────┘
```

IDs bleiben: `#pause-resume`, `#pause-save`, `#pause-load`, `#pause-settings`, `#pause-help`, `#pause-menu`, `#pause-quit`, `#ps-morning`. Hintergrund `--scrim`, kein Weichzeichner. Fokus beim Öffnen auf „Weiterspielen“; Pfeil hoch/runter wandert.

**Hauptmenü** (`#splash`, Bild `045-31-titel`): Aufteilung bleibt (Logo und Knöpfe links, Szene rechts). Knöpfe im neuen Stil: „Weiterspielen“ als großer Hauptknopf mit zweiter Zeile „06.03.2017 · 100.000 $“; „Laden“, „Neues Spiel“, „Einstellungen“, „Beenden“ als Zweitknöpfe 52 hoch mit Symbol. Fußzeile: Version, „Feedback“, Rechtstext in `--dim`. Links ein Verlauf von `--glass-strong` nach durchsichtig über 520 px, damit die Schrift vor der Szene steht (`linear-gradient` ist hier erlaubt). IDs `#btn-continue`, `#btn-load`, `#btn-new`, `#btn-settings`, `#btn-quit`, `#btn-feedback`, `#ver` bleiben.

**Einstellungen** (`#settings`, Bild `042-k12-einstellungen`): Fenster L. Reiter links als Spalte (Grafik, Ton, Steuerung, Tasten, Spiel, Sprache) mit Symbol, rechts die Zeilen: Wort links, Bedienelement rechts (Umschalter, Schalter, Schieber mit Zahl, Auswahlliste). Kein System-`<select>`. Fuß: „Esc zurück“ als Tastenkappe plus Wort. Tasten-Belegung: Listenzeilen, rechts die Tastenkappe; beim Neubelegen pulst die Kappe (klein, erlaubt).

**Speicherstände** (`SavesUI`, Bild `029-28-speichern`): Fenster M. Je Platz eine Karte: links Platz-Nummer groß, Mitte Datum im Spiel, Kontostand, Schwierigkeit, rechts Chip „läuft gerade“ und der Knopf („Speichern“ bzw. „Laden“). Leere Plätze: gestrichelter Ring und „Frei“. Löschen: kleiner Gefahr-Knopf mit Nachfrage. `.sv-back` bleibt.

**Hilfe** (`#hilfe`, Bild `030-29-hilfe`): Fenster L, zwei Reiter: „Tasten“ (Tabelle aus Tastenkappe plus Wort, zwei Spalten) und „Tipps“ (Karten nach Thema, Schalter „Tipps zeigen“ oben).

**Absturz- und Grafik-Dialog** (`crash.js`, `gfxlost.js`): Fenster S mit Symbol `fehler`, ein Satz, ein Hauptknopf („Weiterspielen“).

### 7.11 Tipps, Toasts, Morgenkarte, Meilenstein

- **Tipp-Karte** (`#tipcard`): unten links über dem Standort-Panel, 360 breit. Schildchen „TIPP · GELD & ZAHLEN“ mit Symbol `tipp`, Text höchstens drei Zeilen, Fuß: Kappe `Enter` + „ok“ und klein „Alle Tipps: Pause → Hilfe“. Fläche `--glass-raised`, linker Balken 3 px `--status-warn`.
- **Erklärung an HUD-Zahlen** (`#hudtip`): Tooltip nach 3.7.
- **Toasts:** nach 3.8.
- **Morgenkarte** (`#morning.hcard`, Bild `023-23-morgenkarte`): unten in der Mitte, 420 breit.

```
┌──────────────────────────────────────────┐
│ [sonne] Guten Morgen · Mo., 6. März      │
│ Nachts geschürft   [btc] 0,0123  ≈ +15,72 $ │   grün, zählt hoch
│ Bitcoin            1.278 $  ▲ 6,9 %      │
│                              [E] weiter  │
└──────────────────────────────────────────┘
```

Klassen `.hc-k`, `.hc-l`, `.hc-x` bleiben.

- **Meilenstein** (`#milestone`): heute weiße Schrift direkt auf der Szene (Bild `024-24-toasts-meilenstein`). Neu: ein Banner oben in der Mitte unter dem Dock, Fläche `--glass-raised`, Ring 2 px `--accent`, 420 breit; Schildchen `.eyebrow.tag` („MEILENSTEIN“ / „ERFOLG“), Titel Fredoka `--fs-2xl`, eine Zeile darunter. Stufe „groß“.
- **Level und Punkt** (`#lvup`, `#xpbox`): gleiches Banner; der Punkt-Zähler am Dock ploppt.
- **Neue Funktion** (`#featcards .featcard`): Karte unten rechts über der Tastenleiste, Symbol der Funktion 28, Name, ein Satz, Tastenkappe.

---

## 8. Arbeitspakete

### 8.0 Regeln für alle Pakete

1. **Jede Datei hat genau einen Besitzer.** Paket 1 läuft zuerst und allein. Es legt die neuen Dateien durch reinen Umzug an und fasst sie danach nicht mehr an; ab dann gehören sie dem unten genannten Paket. `src/style.css`, `src/ui/ui.js` und `index.html` gehören nach Paket 1 niemandem mehr – wer dort etwas braucht, meldet es, statt es zu ändern.
2. **IDs, Klassen und sichtbare Texte bleiben**, außer wo dieses Dokument es ausdrücklich anders sagt (Abschnitt 5.12 und die Dock-Kacheln in 7.1). 268 Browser-Szenarien hängen daran.
3. **Szenario-Dateien** ändert nur das Paket, dem sie zugeteilt sind. Schlägt ein Szenario in einer fremden Datei wegen der eigenen Änderung fehl: nicht anpassen, sondern mit Name und Grund melden.
4. **Keine neuen Abhängigkeiten, keine Netz-Ressourcen, keine fremden Grafiken.** Schriften nur Nunito und Fredoka.
5. **Kein `backdrop-filter`, keine Endlos-Animation auf Flächen über 48×48, kein `!important` in neuen Regeln.** Braucht eine Regel `!important`, um zu gewinnen, wird die alte Regel entfernt.
6. **Neue Texte** deutsch, kurz, locker, über die vorhandene `T`-Schablone (`src/i18n`).
7. **Monitor-Regeln** (0.2) für alles in `.mkb`.
8. **Fertig** ist ein Paket erst, wenn (a) seine Prüfungen unten stimmen, (b) alle Szenarien laufen, die es nicht ausdrücklich ändern darf, (c) je ein Bild bei 1366×768, 1920×1080 und 2560×1440 mit `scripts/playtest/drive.mjs` gemacht und angesehen wurde, (d) Esc im echten Browser mit gehaltener Taste geprüft ist.

### 8.1 Reihenfolge

```
Paket 1 (allein)  ──►  Pakete 2, 3, 4, 5, 6, 7, 8 gleichzeitig  ──►  Abnahme durch den Auftraggeber-Vertreter
```

Einzige Querabhängigkeit danach: Paket 5 braucht aus Paket 4 nur, dass `.mkb-msgs` die Seite füllt. Fehlt das noch, sieht der PC-Chat schmal aus, funktioniert aber.

### Paket 1 – Fundament: zerlegen, Tokens, Basis-Komponenten, Symbole

**Ziel.** Die beiden zentralen Dateien so aufteilen, dass danach sieben Pakete gleichzeitig arbeiten können; die neue Farbwelt und die Basis-Komponenten einführen.

**Dateien.** `src/style.css`, `src/ui/ui.js`, `index.html`, `src/ui/skala.css`, `docs/ART-DIRECTION.md`. Neu (danach abgegeben): `src/ui/icons.js`, `src/ui/hud.js`, `src/ui/hud.css`, `src/ui/shop.js`, `src/ui/shop.css`, `src/ui/nachrichten.js`, `src/ui/nachrichten.css`, `src/ui/inspektor.js`, `src/ui/inspektor.css`, `src/ui/bude.js`, `src/ui/bude.css`, `src/ui/baum.css`, `src/ui/menue.css`.

**Schritt A – reiner Umzug, nichts sieht anders aus.**
- `src/ui/ui.js`: Methoden-Gruppen in eigene Dateien verschieben und als Mixin wieder anhängen (`Object.assign(UI.prototype, HUD_METHODS)`, wie `BETRIEB_METHODS` in `src/sim`). Aufrufe wie `this.top()` bleiben gültig. Kleine Helfer (`$`, `h`, `esc`) nach Hausbrauch je Datei lokal (so macht es `skills.js`).
  - `hud.js`: `top`, `speedBar`, `pauseTag`, `objMarker`, `msgMark`, `sites`, `goals`, `dock`, `keysHint`, `prompt`, `toast`, `tip`, `xpPop`, `levelUp`, `milestone`, `morningCard`, `flashCash`, `ticker`, `featureCard` und was sonst nur `#hud`-Teile zeichnet.
  - `shop.js`: `build`, `buildAfford`, `shopTop`, `shopOffer`, `toggleBuild`, `configurator`.
  - `nachrichten.js`: `tryEvent`, `evWaiting`, `evKeyFree`, `evPill`, `evReopen`, `eventCard`, `eventChat`, `ringCard`, `pcMsg`, `phone`, `phoneContacts`, `phoneKonto`, `billMsg`, dazu neu `onMessage(m)` mit dem Rumpf des `'message'`-Hörers (samt `showMsg`/`flushMsgs`).
  - `inspektor.js`: `inspect`, `openInspector`, `closeInspector`, `pcBuild`, `partPicker`, `rigCard`, `partsView`, `rigBuild`.
  - `bude.js`: `company`, `reCompany`, `ranking`.
  - In `ui.js` bleiben: Konstruktor, `openModal`, `fitModal`, `closeModal`, `escSoft`, `escLocal`, `menu`, `resume`, `toTitle`, `story`, `talk`, `letterCard`, `sleepScene`, `skills`, `market`, `useProp`, `onDay`, `refresh` und alles Übrige.
- `src/style.css`: alle Regeln, die nur ein Fenster betreffen, in der bisherigen Reihenfolge in dessen Datei verschieben: `#top`, `#rbox`, `#goals`, `#dock`, `#sites`, `#keys`, `#toasts`, `#prompt`, `#objmark`, `#msgmark`, `#morning`, `#milestone`, `#lvup`, `#xpbox`, `#featcards`, `#ticker`, `#notices` → `hud.css`; `#build`, Online-Shop, Konfigurator → `shop.css`; Ereignisse, Handy (`.phone`, `.ph-…`), `.featcard.ring` → `nachrichten.css`; `#inspector` → `inspektor.css`; Meine Bude, Logbuch, Wirtschaft, Monatsabrechnung → `bude.css`; Fähigkeiten-Baum und Stern-Baum (`.sk…`) → `baum.css`; `#splash`, `#pause`, Titel → `menue.css`. Einbinden per `import './x.css'` in der zugehörigen neuen JS-Datei (Hausbrauch). `baum.css` und `menue.css` haben keine neue JS-Datei und werden in `index.html` nach `style.css` verlinkt.
- Prüfung A: alle Szenarien grün, Bilder vorher/nachher gleich. Erst dann weiter.

**Schritt B – neuer Look in der Basis.**
- `:root` nach Abschnitt 2 ersetzen; zweiten Token-Block (Zeile 72–114) löschen; alle `backdrop-filter` in `style.css` entfernen; `infinite`-Animationen auf großen Flächen (`btnGlow`, `btnGlow2`, `learnpulse`, `evpulse`, `alarm-pulse`) auf drei Wiederholungen begrenzen.
- Basis-Komponenten nach Abschnitt 3 in `style.css`: `.btn` mit Varianten, `kbd`/`.key`, `.eyebrow`, `.pill`, Karte, Listenzeile, Reiter, Umschalter, Balken, Chips, Tooltip (`#tip`), Leerzustand, Fensterrahmen (`#modal .modal-card` mit Breiten `.w-s/.w-m/.w-l/.w-xl`, Kopf, `.modal-x` mit `Esc`-Kappe), `.story`, `.story.letter`, Fokus-Ring, `prefers-reduced-motion`.
- `src/ui/icons.js` mit den 78 Symbolen aus Abschnitt 4.
- `index.html`: ein Logo-Markup (`.hw-logo`) an allen drei Stellen, `.brand` im Spiel ausblenden; Links auf `baum.css` und `menue.css`.
- `src/ui/skala.css`: neue Elemente in die Zoom-Liste, falls nötig.
- `docs/ART-DIRECTION.md` Abschnitt 8: Verweis auf dieses Dokument.

**Der Spieler sieht danach:** dasselbe Spiel in warmem Braun statt Blau-Schwarz, ohne Weichzeichner, mit einheitlichen Knöpfen und Tastenkappen. Fenster sind noch gebaut wie vorher.

**Fertig, wenn:** Szenarien grün; `grep -c backdrop-filter src/style.css` = 0; `grep -c "!important" src/style.css` deutlich unter 550 und kein neues dazugekommen; `src/ui/ui.js` unter 1.500 Zeilen; kein Fenster zeigt mehr Gelb-Verlauf oder Blau-Schwarz (Bilder von Shop, Börse, Konfigurator, Baum, Pause); Bildrate bei 2560×1440 nicht schlechter als vorher (Messung mit offenem Shop vorher/nachher).

### Paket 2 – HUD und Meldungen

**Dateien.** `src/ui/hud.js`, `src/ui/hud.css`, `src/ui/jobs.js`.
**Ziel.** HUD nach 7.1 und 7.11, Zonen nach Abschnitt 6.
**Der Spieler sieht:** einen Geld-Block aus einem Guss, das Dock als Kacheln mit Symbolen, das nichts mehr überdeckt; Toasts einzeilig mit Symbol, höchstens drei; Meilenstein als lesbares Banner; cremefarbene Schilder als Marker.
**Hinweise.** `toast()` behält die Signatur `(html, kind, ms)` und die Klassen; neu ist ein optionales viertes Argument `who` für das Gesicht (Paket 5 nutzt es; ohne `chatAvatar` aus Paket 5 fällt es auf das Symbol `nachrichten` zurück – per `typeof`-Prüfung, kein fester Import). Dock: sichtbares Wort gekürzt, voller Name in `aria-label` und `data-name`.
**Fertig, wenn:** per `drive.mjs … js` gemessen überlappen sich `#dock`, der Geld-Block, `#rbox`, `#goals`, `#toasts` und ein offenes `#modal .modal-card` bei 1024, 1340 und 1810 Entwurfs-px Breite paarweise nicht (`getBoundingClientRect`); nie mehr als drei `.toast`; kein Toast höher als 44 px; Meilenstein-Text hat eine deckende Fläche dahinter; am PC sitzend liegt `#rbox` nicht über dem Monitor-Ausschnitt.
**Meldepflicht:** Szenarien, die Dock-Knöpfe über den sichtbaren Text „Meine Bude“ oder „Fähigkeiten“ anklicken, auflisten (Anpassung: `[data-name="…"]`).

### Paket 3 – Shop, Konfigurator, Gebrauchtmarkt

**Dateien.** `src/ui/shop.js`, `src/ui/shop.css`, `src/ui/einkauf.js`, `src/ui/einkauf.css`, `src/ui/shopwarn.js`, `scripts/playtest/scenarios-einkauf.mjs`.
**Ziel.** 7.2.
**Der Spieler sieht:** Warenkarten mit Bild, Name, Preis, drei Kennzeilen und einem Knopf; Gebraucht-Karten mit Zustands-Chip statt sieben Textzeilen; den Konfigurator zweispaltig ohne System-Auswahlfelder.
**Hinweise.** `#build`, `.cats button[data-cat="…"]`, die Knopftexte („Kaufen · 572 $“, „Selbst bauen“, „Bestellen · …“, „Bausatz · …“) bleiben. Der Konfigurator ersetzt `<select>`: Szenarien, die `select`-Werte setzen, in `scenarios-einkauf.mjs` anpassen; liegen solche in anderen Dateien, melden.
**Fertig, wenn:** bei 1340×756 keine Karte vom Fensterrand angeschnitten ist, ohne dass gescrollt werden kann; zwischen letzter Textzeile und Knopf mindestens 12 px liegen; keine Karte mehr als drei Kennzeilen hat; im Konfigurator kein `<select>` mehr steht; der 3D-Monitor den Shop gleich zeigt (Bild am PC sitzend gegen das Fenster vergleichen).

### Paket 4 – PC-Rahmen, Börse, Konto

**Dateien.** `src/ui/market.js`, `src/ui/market.css`, `scripts/playtest/scenarios-boerse.mjs`.
**Ziel.** Fenster `.mkb` nach 7.2 (Rahmen, Reiter, Größe, Lage), Börse und Konto nach 7.3.
**Der Spieler sieht:** das PC-Programm füllt die Fläche und sitzt mittig; Reiter mit Symbol und orangem Strich; die Börse im neuen Look mit Bernstein-Kurslinie; beide Handelsknöpfe gleich gewichtet.
**Hinweise.** `.mkb-msgs` füllt die Seite ohne `max-width` und ohne Innenabstand (für Paket 5). `renderChat()` bleibt unverändert. Reiter-Strich als echtes `<i>`. `chart()` liest Farben aus den Tokens.
**Fertig, wenn:** `.mkb` bei 1340×756 senkrecht mittig in der Zone unter `--top-h` steht und oben nicht mehr als 24 px frei lässt; kein `::before`/`::after` mit sichtbarem Inhalt innerhalb `.mkb` (`grep` in `market.css`); der Monitor Reiter, Kurs und Chart gleich zeigt; `scenarios-boerse.mjs` grün.

### Paket 5 – Nachrichten: Chats, Antworten, Handy

**Dateien.** `src/ui/chat.js`, `src/ui/chat.css`, `src/ui/nachrichten.js`, `src/ui/nachrichten.css`, `scripts/playtest/scenarios-ui.mjs`, `scripts/playtest/scenarios-nacht.mjs`, `scripts/playtest/scenarios-menue-c.mjs`.
**Ziel.** Abschnitt 5 vollständig.
**Der Spieler sieht:** Angebote und Aufträge als Nachrichten im Gespräch der Person, Antwort-Knöpfe direkt darunter, die eigene Antwort als Blase rechts, Tippen-Punkte, Tages-Trenner, überall dasselbe Gesicht; am PC Liste und Gespräch nebeneinander; das Handy als Handy; nichts springt mehr ungefragt auf.
**Hinweise.** Keine Änderung an `src/sim/*`, `src/data/*`, `market.js`, `ui.js`. Export `chatAvatar(who, size)` für Paket 2. Szenarien nach der Tabelle in 5.12 anpassen; zusätzlich je ein neues Szenario für: (1) Ereignis kommt → kein Fenster offen, `#evwait` da; (2) `G` → Gespräch mit Antwort-Knöpfen → „Machen“ → eigene Blase und Reaktion im Verlauf, Auftrag läuft; (3) Esc im Handy-Gespräch → Liste → zu, je ein Druck, auch gehalten; (4) Liste bei 1340×756 und 960×540: keine Zeile breiter als ihr Fenster.
**Fertig, wenn:** die vier neuen Szenarien und alle angepassten laufen; `document.querySelector('.story.event')` nirgends mehr entsteht; nach einer Antwort `ChatView.instant = true` und `false` denselben Spielstand ergeben; der 3D-Monitor die Nachrichten-Seite gleich zeigt; beide Beispiele (5.10, 5.11) Schritt für Schritt mit `drive.mjs` durchgespielt und bebildert sind.

### Paket 6 – Fähigkeiten-Baum und Baum-Symbole

**Dateien.** `src/ui/skills.js`, `src/ui/baum.css`, neu `src/ui/icons-baum.js`.
**Ziel.** 7.4 und die 58 Symbole aus Abschnitt 4.
**Der Spieler sieht:** einen Stern, der das Fenster füllt, mit großen einheitlichen Symbolen, farbigen Ästen, klaren Zuständen und sattem Lern-Effekt.
**Hinweise.** `g.skn` und die Zustandsklassen (`.st-start`, `.st-open`, `.st-known`, `.st-auto`, `.st-soon`, `.st-wip`, `.sel`), die Texte „Zeig mir wo“ und „Freischalten · 1 Punkt“ bleiben. `skSymbol(id)` liefert SVG-Markup; alle Aufrufer prüfen (`grep -rn skSymbol src`) – liegt einer in einer fremden Datei und setzt `textContent`, melden. Auch `osWizard`, `skillCard`, `pointCard`, `repairRow`, `deviceSecs` im neuen Kartenstil.
**Fertig, wenn:** in `src/ui/skills.js` kein Emoji-Zeichen mehr steht (`SYM` ist weg oder verweist auf `BAUM_ICONS`); jedes der 58 Symbole bei 16 px und bei 30 px auf einem Sammelbild angesehen wurde; beim Öffnen die sichtbaren Knoten mindestens 70 % der Fensterbreite oder -höhe einnehmen; kein Ast-Schild abgeschnitten ist; kein Knoten unter Dock oder Kopf liegt; der Lern-Effekt nach 600 ms vollständig in Ruhe ist.

### Paket 7 – Inspektor, Betrieb, Meine Bude, Logbuch

**Dateien.** `src/ui/inspektor.js`, `src/ui/inspektor.css`, `src/ui/bude.js`, `src/ui/bude.css`, `src/ui/betrieb.js`, `src/ui/betrieb.css`, `src/ui/geraete.js`, `src/ui/strom.js`, `scripts/playtest/scenarios-betrieb.mjs`, `scripts/playtest/scenarios-strom.mjs`, `scripts/playtest/scenarios-geraete.mjs`.
**Ziel.** 7.7, 7.8, 7.9.
**Der Spieler sieht:** einen aufgeräumten Inspektor mit der Betriebsart oben und dem Nachkauf klein im Fuß; einen Sicherungskasten, der wie einer aussieht; Meine Bude mit Reitern statt einer Zahlenwand.
**Hinweise.** Knopftexte bleiben („Verkaufen (+35,00 $)“ darf zu „Verkaufen +35 $“ nur werden, wenn kein Szenario den alten Text sucht – vorher `grep`). Meine Bude bekommt Reiter: Szenarien, die einen Abschnitt sofort erwarten, der jetzt hinter einem Reiter liegt, auflisten und melden bzw. in den eigenen Dateien anpassen.
**Fertig, wenn:** im Inspektor höchstens ein `.btn.primary` sichtbar ist; kein `<select>` mehr; das Panel bei 1340×756 weder Dock noch `#rbox` berührt; der Sicherungskasten bei einem und bei sechs Kreisen ohne Leerfläche und ohne Überlauf aussieht; jeder Reiter von Meine Bude bei 1340×756 ohne waagrechtes Scrollen passt.

### Paket 8 – Menüs, Einstellungen, Speicherstände, Hilfe, Tipps

**Dateien.** `src/ui/menue.css`, `src/ui/settings.js`, `src/ui/settings.css`, `src/ui/saves.js`, `src/ui/saves.css`, `src/ui/tipps.js`, `src/ui/tipps.css`, `src/ui/crash.js`, `src/ui/gfxlost.js`, `src/ui/gfxlost.css`, `scripts/playtest/scenarios-skala.mjs`, `scripts/playtest/scenarios-tipps-betrieb.mjs`.
**Ziel.** 7.10 und die Tipp-Karte aus 7.11.
**Der Spieler sieht:** ein Logo überall; eine Pause mit einer klaren Spalte; Einstellungen ohne System-Auswahlfelder; Speicherstände als Karten.
**Hinweise.** Pause und Titel nur per CSS (Markup liegt in `index.html`, das niemand mehr ändert). Alle IDs bleiben.
**Fertig, wenn:** jedes Menü ohne Maus bedienbar ist (Pfeile/Tab, Enter, Esc) und beim Öffnen einen sichtbaren Fokus hat; Esc in Einstellungen → Pause → Spiel je ein Druck; kein `<select>` in den Einstellungen; alle Pause-Knöpfe gleich breit sind; bei Skala 200 % (960×540) jedes Menü scrollt statt abzuschneiden.

---

## 9. Offene Punkte und Risiken

1. **Paket 1 Schritt A ist ein großer Umzug.** Die Reihenfolge der CSS-Regeln ändert sich zwischen Dateien; bei 550 `!important` kann das einzelne Stellen kippen. Deshalb Schritt A getrennt abschließen und mit Szenarien und Bildvergleich prüfen, bevor Schritt B beginnt.
2. **Nichts springt mehr auf.** Tutorial- und Anlern-Schritte, die heute darauf bauen, dass eine Ereigniskarte von selbst erscheint, müssen mit der Wartet-Zeile zurechtkommen. Paket 5 spielt Kapitel 1 einmal vollständig durch und meldet jede Stelle, an der der Spieler hängen bleibt.
3. **3D-Monitor.** Jede Abweichung von den Monitor-Regeln fällt erst auf, wenn man am PC sitzt. Pakete 3, 4 und 5 vergleichen ihr Fenster ausdrücklich mit dem Monitorbild.
4. **Dock-Wörter.** Gekürzte Kachel-Texte können Szenarien brechen, die über sichtbaren Text klicken (Meldepflicht Paket 2).
5. **Nicht angesehen wurden:** Karte (`K`), Mini-Spiel (`#mg`), Schlaf-Szene, Finale, Jahresrückblick, Papas Miner/Umzug, Touch-Bedienung, Englisch, die Standorte Werkstatt bis Fjord, Skala 80 % und 200 %. Sie erben Tokens und Basis-Komponenten aus Paket 1; ein eigener Entwurf fehlt.
6. **Erster Blick auf Leistung fehlt.** Die Bildrate wurde nicht gemessen (Bilder liefen mit niedriger Qualität). Der Verzicht auf `backdrop-filter` kann nur helfen; Paket 1 misst vorher und nachher.
