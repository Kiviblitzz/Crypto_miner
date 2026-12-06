# HASHWERK-Loop: Backlog

Gepflegt vom Skill `/hashwerk-loop` (Start: `/loop /hashwerk-loop`). Neueste Funde oben im jeweiligen Abschnitt.
Format: `- [P1] Bereich: Problem (Quelle) → Datei`. P0 Absturz/Datenverlust/Sackgasse · P1 kaputt/falsch/Logikfehler · P2 fühlt sich schlecht an/komischer Name · P3 Feinschliff · Idee.

**Leere Runden in Folge: 0**

## Rotation
| # | Bereich | zuletzt |
|---|---|---|
| 1 | Erste Stunde | Runde 4 |
| 2 | Bauen & Inspektor | Runde 2 |
| 3 | Shop, Pakete, Kontakte | Runde 2 |
| 4 | Börse & Kurse | Runde 2 |
| 5 | Fähigkeiten & Mini-Spiele | Runde 2 |
| 6 | Geld & Alltag | Runde 2 |
| 7 | Umzüge & Standorte | Runde 2 |
| 8 | Story & Ziele | Runde 4 |
| 9 | Welt-Logik | Runde 4 |
| 10 | Texte & Namen | Runde 4 |
| 11 | Menüs & Bedienung | Runde 4 |
| 12 | Leistung & Technik | Runde 3 |
| 13 | Spielgefühl | Runde 3 |
| 14 | Balance & Tempo | Runde 3 |
| 15 | Vergleich mit populären Spielen | Runde 3 |
| – | Feste Abgleiche (Wunsch, Ansichten, echter Browser) – jede Runde, nicht rotiert | Runde 5 |

## Offen
- [P1] Sprachen: „Auf Englisch und Deutsch erstmal“ (wunschprofil.md:104) ist nicht umgesetzt; im Spiel gibt es nur Deutsch. Groß: Texte zentral sammeln, dann übersetzen (Issue #2). Bis dahin ist der ausgegraute Eintrag „English (bald)“ ausgeblendet (Quelle: Runde 5, Wunsch-Abgleich) → `src/prefs.js`, alle Texte
- [P3] Bedienung: Im Sitzen ragt die HUD-Zeile „₿ … · +x BTC/Tag“ oben links in den Monitor-Rahmen (Quelle: Runde 5, Wunsch-Abgleich) → `src/style.css`
- [P2] Ansichten-Abgleich: Vier Dollar-Formatierer für dieselben Zahlen (`fmtUSD`, `UI.money` rundet auf, `usd0`, `market.money`): Bestand HUD „≈ 0,724 $“ / Börse „≈ 0,72 $“, Ertrag Inspektor „0,239 $“ / Börse „0,24 $“, Verkaufsknopf „+47,30 $“ / Toast „48 $“. Eine Regel für Beträge unter 1 $ und eine Funktion (Quelle: Runde 5, Ansichten-Abgleich) → `src/sim/game.js` `fmtUSD`, `src/ui/ui.js`, `src/ui/market.js`
- [P3] Ansichten-Abgleich: HUD rechnet Tageskosten mit 30,4 Tagen (8,55 $), abgebucht wird mit echten Monatstagen (8,39/8,67 $); Konto sagt „Wohnung“, Bude „Einzimmerwohnung“; Ungelesen-Pille im Handy orange, am PC grün; Tooltip am Kontostand nennt Reiter „Konto“, den es vor der ersten Abrechnung nicht gibt; Deniz schreibt „RHD 5770“ statt „Crimson RHD 5770“; Vermögenskurve in der Bude endet bei „1 $“ trotz −224 $ (Quelle: Runde 5, Ansichten-Abgleich) → `src/ui/ui.js`, `src/ui/market.js`, `src/data/world.js`
- Idee: Logbuch (L) zeigt das aktuelle Ziel nicht – Ziel-Zeile im HUD und Logbuch könnten dieselbe Liste zeigen (Quelle: Runde 5, Ansichten-Abgleich)
- Idee: Im Vollbild könnte das Spiel Esc für sich reservieren (Keyboard-Lock-API, Chrome/Edge, kostenlos), dann bliebe die Maus beim Schließen eines Fensters gefangen und „Klicken zum Spielen“ entfiele. Erst prüfen, ob Chrome dann Esc halten zum Verlassen verlangt und wie Electron sich verhält (Quelle: Runde 4, Esc-Analyse) → `src/main.js`, `src/world/world.js`
- [P2] Erste Stunde: Deniz’ Nachrichten liest in der ersten Stunde niemand (am Ende 12 ungelesen), obwohl seine Bitcoin-Idee die Story startet; die Ziele führen nie zum Lesen. Idee: nach dem Einschalten als Ziel „Nachricht am PC lesen“ mit Marker am Monitor (neues Ziel, Reihenfolge der Lektionen ändert sich, daher geparkt) (Quelle: Runde 4, Erste Stunde) → `src/data/world.js`, `src/ui/ui.js` `goals()`
- [P3] Erste Stunde: Karte (K) zeigt in der Wohnung den Keller mittig, die Wohnung ist links abgeschnitten; Shop-Kachel der ersten Grafikkarte ohne Vorschaubild (Quelle: Runde 4, Erste Stunde) → `src/ui/`
- [P3] Werkzeug: `klick Einbauen` lief bei pulsierendem Knopf in den Playwright-Timeout, `klickxy` ging (Quelle: Runde 4, Erste Stunde) → `scripts/playtest/drive.mjs`
- [P2] Welt-Logik: Beim Umziehen ins RZ (und bei Papas Kisten) stellt `freeSpot` Racks Kante an Kante ohne Gang; zwei Drittel der Halle bleiben leer. Gänge zwischen Rack-Reihen (Kalt-/Warmgang) wären echter, dürfen aber die Platz-Kapazität nicht senken (Quelle: Runde 4, Welt) → `src/sim/game.js` `freeSpot`
- [P3] Menüs & Bedienung: Nicht geprüft in Runde 4 (Zeit): Konfigurator, Mini-Spiele, Lektionskarte mit Esc, Esc beim Aufstellen, Jahresrückblick, Größen 1280×720/1920×1080/2560×1080, „Weiter“ im Hauptmenü, Neues Spiel mit Platzwahl (Quelle: Runde 4, Menüs)
- [P3] Welt-Logik: Wohnung, Keller (Treppe, Nische, Keller-Marker) und Paket-Etikett in Runde 4 nicht geprüft (Quelle: Runde 4, Welt)
- Idee: Vermögensstufen nw100/250/500 sind reines Warten; jede Stufe könnte einen Perk aus `endless.js` früher freischalten (z. B. Reparaturhalle ab 250 Mio.) (Quelle: Runde 4, Story)
- [P2] Balance & Tempo: Wer den ASIC-Einstieg 2013 verpasst, verdient ab 2015 in der Werkstatt kein Geld mehr (Strom um 0,25 $/kWh). Der neue Gründerkredit hilft nur, wer Gewinn macht; danach kostet die Halle noch 20.000 $ Einzug. Im Langlauf hängen vorsichtige Spieler (Normal und Schwer) bis 2021 in der Werkstatt. Hängt an der Frage „ASIC-Vorbestellung 2013“ (Quelle: Runde 3, Langlauf) → `src/data/world.js`, `src/sim/game.js`
- [P3] Leistung & Technik: Wohnung und Keller rechnen 17 Punktlichter (gleiche Zahl wegen der Treppe ohne Shader-Neubau) – teuerster leerer Raum; für schwache Grafikchips prüfen (Quelle: Runde 3, Technik) → `src/world/world.js`
- [P3] Leistung & Technik: Pro Spieltag werden etwa 87 DOM-Knoten neu gebaut und weggeworfen (kein Leck, aber Druck auf die Speicherbereinigung beim Vorspulen) (Quelle: Runde 3, Technik) → `src/ui/ui.js`
- [P3] Story & Ziele: Veraltete Anleitungs-Nachrichten lassen sich nicht gezielt verwerfen, weil `pushMsg` keine ID vergibt (Text von „Karte da?“ ist jetzt so formuliert, dass er immer stimmt) (Quelle: Runde 3, Daten-Fixer) → `src/sim/game.js`
- [P3] Technik: Langlauf-Bot „vorsicht“ nimmt den Gründerkredit nie (Standardantwort); `playtest.mjs` könnte `watchErrors()` aus `lib.mjs` nutzen; Schrift-Umleitung in `electron/main.cjs` und `_fonts`-Kopie in `scripts/desktop.mjs` sind überflüssig; Canvas-Texturen (Pinnwand) warten nicht auf `document.fonts.ready` (Quelle: Runde 3, Werkzeug-Fixer) → `scripts/sim/langlauf.mjs`, `scripts/playtest/playtest.mjs`, `electron/`, `src/world/rooms.js`
- [P2] Story & Ziele: Ein reiner Halter hängt nach dem Ausweg für „Bitcoin verkaufen“ an „Zweiten PC bauen“ (kein Ausweg-Datum). Bewusst gelassen, weil PCs bauen der Kern ist (Quelle: Runde 2, Daten-Fixer) → `src/data/world.js`
- [P3] Bauen & Inspektor: PC unter dem Schreibtisch aufstellen geht nicht; dafür müssten Leiste, Stecker und Kabel der Lichterkette neu verlegt werden (Quelle: Runde 2, Bauen/Welt-Fixer) → `src/world/rooms.js`, `world.js` `syncPcCable`
- [P3] Bauen & Inspektor: Konfigurator öffnet als Fenster über dem Shop (Wunschprofil: kein Menü über einem Menü) → als eigene Shop-Seite (Quelle: Runde 2, Bauen) → `src/ui/ui.js`
- [P3] Shop, Pakete, Kontakte: Eine große Lieferung (2013, „20 Teile“) kam um 00:00 statt morgens (Quelle: Runde 2, Bauen) → `src/sim/game.js`
- [P3] Fähigkeiten & Mini-Spiele: Löten: die Messphase hat kein Risiko und ist reine Klickarbeit. Idee: aufgeblähter Kondensator als sichtbarer Hinweis oder begrenzte Messungen (Quelle: Runde 2, Standorte) → `src/ui/minigame.js`
- Idee: Teile-Lager mit „Aufstellen“ und „Ausbauen“ an einem Ort statt über den Shop (wie der Kaufmodus bei den Sims); Strom-Anzeige direkt im Aufstellen-Modus („+620 W → 4,96/4,5 kW · Sicherung fliegt!“) (Quelle: Runde 2, Bauen)
- [P2] Story & Ziele: Die Lektion „PC zusammenbauen“ zeigt sich nur in der Wohnung richtig. Im Keller bräuchte sie ein Standort-Signal, damit Ziel und Hinweis zusammenpassen (Quelle: Runde 1, Erste Stunde) → `src/ui/ui.js` `goals()`, `src/data/world.js`
- [P3] Menüs & Bedienung: Der Feedback-Knopf führt zu GitHub und braucht dort ein Konto (Quelle: Runde 1, Menüs) → `src/main.js` (Ersatz ohne Konto und ohne bezahlten Dienst nötig, daher geparkt)
- [P3] Menüs & Bedienung: Auswahllisten sind native Browser-Dropdowns und passen nicht zum Stil (Quelle: Runde 1, Menüs) → `src/ui/settings.js`
- [P3] Menüs & Bedienung: Tasten-Hinweise unten werden bei 1366×768 eng; die Tastenliste zeigt auch noch Gesperrtes (Quelle: Runde 1, Menüs) → `src/ui/ui.js` `keysHint`
- [P3] Erste Stunde: Der Weg über die Kellertreppe ist umständlich (Quelle: Runde 1, Erste Stunde) → `src/world/rooms.js`
- [P3] Technik: `creditPending`/`s.accr` merkt sich nur eine Coin pro Tag. Heute ruft es nur BTC auf, wer es für weitere Coins nutzt, muss das erst erweitern (Quelle: Runde 1, UI-Fixer) → `src/sim/game.js`

## Wartet auf Auftraggeber
- **Shop-Angebote im Fähigkeiten-Baum** (Runde 5, Wunsch-Abgleich): Gebrauchtmarkt und Vorbestellen schaltet man mit Punkten im Ast „Geschäft“ frei, wörtlich sollten Shop-Angebote über Leute kommen und „nicht im baum auftauchen“ (wunschprofil.md:87). Knoten wegnehmen ist groß, darum gefragt. Fragebogen:
  ```json
  {"questions":[{"question":"Gebrauchtmarkt und Vorbestellen beim Hersteller schaltet man heute mit Punkten im Fähigkeiten-Baum frei. Du hattest gesagt, Shop-Angebote sollen über Leute kommen und nicht im Baum stehen. Wie soll es sein?","header":"Shop im Baum","multiSelect":false,"options":[{"label":"Über Leute (Empfohlen)","description":"Kemal bzw. ein Händler meldet sich per Nachricht, die Knoten verschwinden aus dem Baum. Wer sie schon hat, behält sie"},{"label":"Im Baum lassen","description":"Bleibt wie jetzt: mit Punkten freischalten"},{"label":"Beides","description":"Eine Person bietet es an, mit Punkten geht es früher"}]}]}
  ```
- **Autotuning ist ein Prozent-Skill** (Runde 5, Wunsch-Abgleich): „10 % weniger Strom bei gleicher Hashrate“ ohne Gegenpreis, wörtlich: „nicht einfach son skill 15% weniger Strom soll es nicht geben“ (wunschprofil.md:50). Fragebogen:
  ```json
  {"questions": [{"question": "Die Fähigkeit „Autotuning“ spart 10 % Strom bei gleicher Hashrate, ohne Nachteil. Du wolltest keine Skills wie „15 % weniger Strom“. Wie soll sie sein?", "header": "Autotuning", "multiSelect": false, "options": [{"label": "Handgriff mit Preis (Empfohlen)", "description": "Pro Gerät ein Tuning-Lauf: einen Tag offline, danach weniger Strom. Kostet Zeit statt einfach Prozente"}, {"label": "Rausnehmen", "description": "Knoten verschwindet, wer ihn hat, bekommt den Punkt zurück"}, {"label": "So lassen", "description": "Bleibt ein Schalter mit 10 % weniger Strom"}]}]}
  ```
- **ICO-Größe** (Runde 3, Langlauf): Der ICO bringt bis zu 30 Mio. $ in Ether für höchstens 400.000 $ Kosten und ohne Pflichten, die größte Gratis-Spitze im Spiel. Fragebogen:
  ```json
  {"questions":[{"question":"Der ICO bringt bis zu 30 Mio. $ in Ether für höchstens 400.000 $ Kosten und ohne Pflichten. Wie groß soll er sein?","header":"ICO","multiSelect":false,"options":[{"label":"Kleiner und mit Pflicht (Empfohlen)","description":"Höchstens 10 % des Vermögens bzw. 5 Mio. $; Token-Halter bekommen 3 Jahre 10 % der Mining-Erlöse"},{"label":"Nur kleiner","description":"Höchstens 5 Mio. $, sonst wie jetzt"},{"label":"So lassen","description":"Großer Gratis-Topf wie jetzt"}]}]}
  ```
- **ASIC-Vorbestellung 2013** (Runde 3, Langlauf): Ob man reich wird, entscheidet in allen 23 Testläufen fast nur der erste ASIC bis März 2013. Eingebaut ist jetzt nur Deniz’ Hinweis im Dezember 2012 (nicht auf Schwer). Fragebogen:
  ```json
  {"questions":[{"question":"Der erste ASIC bis März 2013 entscheidet fast alles. Deniz warnt jetzt im Dezember 2012 vor. Soll man ab Januar 2013 auch vorbestellen können?","header":"ASIC 2013","multiSelect":false,"options":[{"label":"Ja, Vorbestellung (Empfohlen)","description":"Wie die echten Avalon-Batches: ab Januar anzahlen, Lieferung im Februar/März"},{"label":"Nur der Hinweis","description":"Bleibt wie jetzt: Nachricht im Dezember, kaufen erst, wenn es sie gibt"},{"label":"Gar kein Hinweis","description":"Wer es verpasst, hat Pech – wie in echt"}]}]}
  ```
- **Pakete tragen** (Runde 3, Spielgefühl): Heute ist das Paket an der Tür mit einem Klick ausgepackt. Fragebogen:
  ```json
  {"questions":[{"question":"Sollen Pakete getragen werden? Du hebst den Karton an der Tür auf, trägst ihn zum PC und packst ihn dort aus.","header":"Pakete","multiSelect":false,"options":[{"label":"Ja, Karton tragen (Empfohlen)","description":"Karton in den Händen, auspacken am PC oder Tisch – fühlt sich echter an, kostet ein paar Sekunden Laufen"},{"label":"Nur am Anfang tragen","description":"Die ersten Pakete trägt man selbst, später packt man direkt an der Tür aus"},{"label":"So lassen wie jetzt","description":"Paket an der Tür anklicken, Teile sind sofort im Lager"}]}]}
  ```
- **Aufträge in Wartezeiten** (Runde 3, Vergleich): Zwischen zwei Kapiteln wartet man oft über ein Jahr nur auf ein Datum (z. B. „2019 mit Gewinn abschließen“). Neue Zwischenziele helfen etwas, ein eigenes System fehlt. Fragebogen:
  ```json
  {"questions":[{"question":"Zwischen zwei Kapiteln wartet man oft über ein Jahr nur auf ein Datum. Was soll es in solchen Phasen zu tun geben?","header":"Leerlauf","multiSelect":false,"options":[{"label":"Aufträge von Leuten (Empfohlen)","description":"Papa, Opa, Lindqvist & Co. melden sich mit kleinen Aufträgen mit Frist (z. B. „30 Tage ohne Sicherungsausfall“). Belohnung: Geld, Punkte, Beziehung"},{"label":"Herausforderungen mit Uhr","description":"Ab und zu eine sichtbare Herausforderung mit Zeitlimit und Belohnung, ohne Person dahinter"},{"label":"Bonusziele dann zeigen","description":"Die versteckten Bonusziele werden in Wartezeiten sichtbar"},{"label":"So lassen","description":"Wartezeiten bleiben, man spult vor"}]}]}
  ```
- **Verkaufs-Rückblick** (Runde 3, Vergleich): 124 BTC für 7,46 $ verkauft – das Spiel merkt es sich nicht sichtbar. Fragebogen:
  ```json
  {"questions":[{"question":"Sollen deine eigenen Bitcoin-Verkäufe später mit dem heutigen Kurs gezeigt werden (z. B. „124 BTC für 7,46 $ verkauft – heute 7,2 Mio. $ wert“)?","header":"Verkäufe","multiSelect":false,"options":[{"label":"Ja, mit Witz (Empfohlen)","description":"Kleiner Bereich im Logbuch plus eine Zeile in der Börse, Deniz kommentiert trocken"},{"label":"Ja, nur Zahlen","description":"Nüchterne Liste im Logbuch"},{"label":"Nur im Jahresrückblick","description":"Wie jetzt beim ersten Winter, aber für alle Verkäufe des Jahres"},{"label":"Nein","description":"Kein Vergleich, damit sich Verkaufen nicht schlecht anfühlt"}]}]}
  ```
- **Platz in der Fjordhalle** (Runde 3, Vergleich): Mit 48 Racks steht „Platz 48/48“, die Halle (64 × 40 m) sieht aber fast leer aus. Fragebogen:
  ```json
  {"questions":[{"question":"In der Fjordhalle zeigt das Spiel mit 48 Racks schon „Platz 48/48“, obwohl die Halle fast leer aussieht. Was soll gelten?","header":"Fjord-Platz","multiSelect":false,"options":[{"label":"Platz nach Fläche (Empfohlen)","description":"Kleine Racks belegen weniger Platz. Die Halle ist erst voll, wenn sie voll aussieht"},{"label":"Nur Container dort","description":"In der Fjordhalle stellt man nur Container auf"},{"label":"So lassen, mit Hinweis","description":"Bleibt bei 48 Plätzen, der Shop sagt: „Hier lohnen nur Container.“"}]}]}
  ```
- **Mining-Ertrag genau nach echter Difficulty** (Runde 2, Börse-Test): Das Spiel rechnet mit fest 144 Blöcken am Tag. In Boomjahren (2011, 2013, 2017) wurden real mehr gefunden, darum bringt Mining im Spiel 10–23 % weniger, als die echte Schwierigkeit ergibt. Kurse und Daten stimmen, nur die Formel. Korrektur verschiebt die Balance. Fragebogen:
  ```json
  {"questions":[{"question":"Bitcoin-Ertrag soll exakt zur echten Schwierigkeit passen. In Boomjahren (2011, 2013, 2017) bringt Mining dadurch bis zu 20 % mehr. Korrigieren?","header":"Ertrag","multiSelect":false,"options":[{"label":"Ja, korrigieren (Empfohlen)","description":"Ertrag wie in echt; falls es zu schnell wird, werden Ziele oder Preise drumherum angepasst, nie die Kurse"},{"label":"Nein, so lassen","description":"Etwas weniger Ertrag als in echt, Balance bleibt wie jetzt"}]}]}
  ```
- **Echte Tageskurse für Altcoins** (Runde 2, Börse-Test): Litecoin, Dogecoin, Ethereum und Co. laufen als glatte Kurven zwischen wenigen Punkten, neben der zackigen Bitcoin-Linie wirkt das künstlich. Fragebogen:
  ```json
  {"questions":[{"question":"Litecoin, Dogecoin, Ethereum und Co. laufen als glatte Kurven zwischen wenigen Punkten. Sollen sie echte Tageskurse wie Bitcoin bekommen?","header":"Altcoins","multiSelect":false,"options":[{"label":"Ja, echte Tageskurse (Empfohlen)","description":"Zackige echte Kurse aus derselben kostenlosen Quelle wie Bitcoin; Spiel wird etwas größer"},{"label":"Nur die großen Sprünge","description":"Mehr Stützpunkte an bekannten Tagen (z. B. Doge Jan. 2021), sonst wie jetzt"},{"label":"So lassen","description":"Glatte Kurven, keine neuen Daten"}]}]}
  ```
- **Zimmer über dem Laden** (Runde 2, Standorte-Test): Nach dem Umzug schläft man auf Papas Feldbett in der Werkstatt, ein Zimmer gibt es nicht. Die Texte sagen jetzt ehrlich „Werkstatt“. Fragebogen:
  ```json
  {"questions":[{"question":"Nach dem Umzug schläfst du auf Papas Feldbett in der Werkstatt. Soll das Zimmer über dem Laden später echt kommen?","header":"Zimmer","multiSelect":false,"options":[{"label":"Feldbett bleibt, Text anpassen (Empfohlen)","description":"Kein neuer Raum, nur die Texte sagen ehrlich ‚Werkstatt‘"},{"label":"Zimmer kommt nach 30 Tagen","description":"Kleiner Raum über dem Laden mit Bett und PC, Treppe aus der Werkstatt"},{"label":"Eigene Wohnung später","description":"Ab der Halle eine bessere Wohnung mieten, wie ein Haus-Upgrade"}]}]}
  ```
- **Leicht-Modus und echte Daten** (Runde 1, Spieler-Vertreter): Im Modus „Entspannt“ bekommst du gerade 10 % mehr Coins, als dein Rechner mit den echten Daten schaffen würde. Das berührt die Grundregel „echte Kurse“, darum nicht selbst entschieden. Fragebogen:
  ```json
  {"questions":[{"question":"Im Modus „Entspannt“ bekommst du gerade 10 % mehr Coins, als dein Rechner mit den echten Daten schaffen würde. Soll das so bleiben?","header":"Leicht-Modus","multiSelect":false,"options":[{"label":"Statt Bonus mehr Startgeld (Empfohlen)","description":"Mining bleibt echt; Entspannt hilft mit mehr Geld von Papa, billigeren Teilen und weniger Pech"},{"label":"10 % Bonus behalten","description":"Leichter Modus darf etwas mehr Coins geben als real möglich"},{"label":"Gar keine Ertrags-Hilfe","description":"Entspannt hilft nur über weniger Pech und billigeren Strom"}]}]}
  ```

## Für den Auftraggeber zum Testen
- Esc mit echter Maus (Browser): Fenster öffnen, lesen, Esc → das Fenster geht zu, dann steht „Klicken zum Spielen“, weil der Browser das Spiel die Maus erst nach einem Klick wieder fangen lässt. Fühlt sich das okay an? Und in der Desktop-Version genauso? (v0.56.0)
- 3D-Monitor im Zimmer: zeigt er jetzt wirklich dasselbe wie der Bildschirm beim Hinsetzen (Reiter, Seite, Zahlen)? Aus der Nähe und von der Tür aus ansehen (v0.56.0)
- Werkstatt und Halle: Kabel gehen jetzt hoch in Trassen unter der Decke statt über den Boden. Sieht das echt aus? Sicherung raus am Tag: dunkel mit grünem Notausgang-Schild (v0.56.0)
- Rote Verlustzeile im HUD: Sie steht schon kurz nach dem ersten Einschalten da (etwa −8 $/Tag, weil Bitcoin noch Cent kostet). Ehrlich oder zu entmutigend am Anfang? (v0.55.0)
- Erstes Einschalten („Fährt hoch …“ mit Lüfter und Piep) und erste Grafikkarte (schwebende Zahl, „41× so schnell!“): Fühlt sich der Sprung jetzt an? (v0.55.0)
- Morgenkarte nach dem Schlafen (abschaltbar in der Pause): zu viel oder genau richtig? (v0.55.0)
- „Schwer“ ist jetzt deutlich härter (Strom ×1,2, Börsengebühr 2 %, Kredit nur 15 % der Coins, Umzüge einen Monat später). In Testläufen schaffen vorsichtige Spieler auf Schwer die Werkstatt nicht mehr. Zu hart? (v0.55.0)
- Sicherung fliegt: Licht flackert, Notlicht, Monitor und Lüfter aus, „Klack“. Passt das? (v0.55.0)
- Börse: Der Chart zeigt jetzt die echten Spitzen, Jahres- und Monatsachse und die eigene Limit-Order als gestrichelte Linie. Liest er sich gut, ist er nicht zu voll? (v0.54.0)
- Wohnungstür und NOC-Glastür mit echter Maus: Zieht der Türzug angenehm, oder fühlt er sich an, als würde man geschoben? (v0.54.0)
- Werkstatt-Zeit 2012–2015: Die neuen Ziele „Drei Rigs in der Werkstatt“ und „2014 mit Gewinn abschließen“ – füllen sie die Wartezeit sinnvoll? (v0.54.0)
- Desktop-Version: Knopf „Beenden“ im Hauptmenü und in der Pause (nur im Desktop-Build sichtbar, im Browser schließt man den Tab). Speichert vorher (v0.53.0).
- Laufgefühl mit echter Maus: Gleitet man an Kanten (Treppengeländer, Brüstung, Kellertür) jetzt angenehm vorbei, ohne dass es „rutschig“ wirkt? (v0.53.0)
- Licht bei hohem Tempo (5 und mehr): Tag und Nacht wechseln jetzt schneller mit. Flackert oder springt etwas? (v0.53.0)

## Erledigt
- [P2] Menüs & Bedienung: „Klicken zum Spielen“ blieb mitten über einem Fenster stehen, wenn man es ohne Klick davor öffnete (z. B. nach Esc gleich E am PC); ausgegrautes „English (bald)“ jetzt ausgeblendet; feste Wunsch-Liste `docs/loop/wunsch-liste.md` (Quelle: Runde 5, Wunsch-Abgleich) (v0.56.1)
- [P2] Ansichten-Abgleich: Gewinn-Zeile (HUD, Bude) rechnete den Ertrag mit dem Netz von heute, „+x BTC/Tag“ mit dem von morgen (0,223 $ gegen 0,232 $); Dock zählte „Handy 5“, Handy und PC „4“ (offene Entscheidung doppelt, die hat ihre Pille). Jetzt eine Quelle; Prüfung in `ansicht-ertrag-gleich` (v0.56.1)
- [P2] Ansichten-Abgleich: Dieselbe Grafikkarte brachte im Shop 9,55 $/Tag, im PC-Fenster 9,95 $ und als Sprung 10,02 $ (Shop und Sprung rechneten mit dem Netz von heute, die Gutschrift mit dem von morgen). Jetzt eine Rechnung für alle Anzeigen (`Game.revenueNow`, Sprung aus Coins × Kurs); Prüfung `ansicht-ertrag-gleich` (v0.56.1)
- [P1] Börse & Monitor (Auftraggeber, 06.12.): Der 3D-Monitor zeigte eine eigene Mini-Ansicht und beim Einschalten eine Konsole statt des echten Bildschirms. Jetzt malt er dieselbe Seite wie im Sitzen (Reiterleiste mit Zählern, Börse bzw. Nachrichten, gleiche Zahlen); Prüfung `monitor-echter-bildschirm` vergleicht Textur und Sitzbild im selben Moment (v0.56.0)
- [P2] Welt-Logik: Kabel liefen in Werkstatt und Halle quer über den Laufweg – jetzt Kabeltrassen unter der Decke, im RZ Doppelboden; Tower, Rahmen, Lüfter und Klima haben Kabel; Sicherung macht fensterlose Räume auch tagsüber dunkel, Notausgang-Schild mit Notlicht; pausierte Geräte blinken gelb; RZ mit weniger Status-Symbolen; NOC-Bild über den Racks; Fjord-Schnee erst ab November (v0.56.0)
- [P1] Menüs & Bedienung (Auftraggeber, 06.12.): Esc im PC-Fenster (Inspektor) öffnete die Pause, statt das Fenster zu schließen. Ursache: Der Inspektor öffnete sich bei gefangener Maus; echtes Chrome schluckt dann das Esc. Jetzt gilt fest „Fenster offen ⇒ Maus frei“; Prüfung `echt-esc-matrix` unter echten Mausfang-Regeln für alle Fenster (v0.56.0)
- [P1] Prozess (Auftraggeber, 06.12.): Zwei Fehler hat kein Lauf gesehen. Der Playtest bildet jetzt Chromes Mausfang nach (statt ihn abzuschalten). Der Loop hat feste Abgleiche jede Runde (wörtliche Wünsche, dasselbe Ding an zwei Stellen, echter Browser) und eine Lücken-Regel; dazu `docs/loop/vergleiche.md` (v0.56.0)
- [P1] Geld & Alltag: Zwangsverkäufe (Rechnung, Minus-Ausgleich, Bank) zählten als „eigener Verkauf“ für Ziel, Erfolg und Toast – jetzt eigenes `stats.soldAuto` (v0.56.0)
- [P2] Story & Ziele: Schwer-Stichtage (z. B. „Winter 2014“) rutschten mit; Kapitel-6-Boni nach dem Sieg; Deniz zweimal Teilhaber; Kral doppelt (Karte und Nachricht am selben Tag); Deniz schreibt während MONOLITH aus der Ferne; Bank siezt, kürzere Hinweise (v0.56.0)
- [P2] Menüs & Bedienung: Mit Esc weggedrücktes Ereignis bleibt als Pille unter dem Ziel („wartet auf Antwort · noch 14 Tage“); Reiter „Spiel“ in den Einstellungen (Tagesbilanz, Jahresrückblick); Klassenkarte wartet hinter Pause und Tagesbilanz; laufender Speicherplatz zeigt Live-Werte; Rangliste mit neuen Namen und Länderkürzeln (v0.56.0)
- [P2] Erste Stunde: Toast „Neue Nachricht“ wartet auf den Jubel, „· Miete“ am Minus, Marker „Dein PC“ auch vom Flur, „Mainboard/Prozessor“, „Gleich geht’s los“, Tagesbilanz bremst die Zeit (v0.56.0)
- [P0] Geld & Alltag: Nach einer Pleite blieben 0 Geräte und kaum Geld, danach passierte jahrelang nichts. Jetzt bleiben die drei besten Miner samt billigstem Standort (Pfändungsschutz); rechnen sie sich gerade nicht, ruht die Miete, und Deniz meldet sich, wenn es sich wieder lohnt (Quelle: Runde 3, Langlauf) (v0.55.0)
- [P1] Geld & Alltag: Coins in Limit-Orders zählten bei Rechnungen nicht (Papas Notfallhilfe griff trotz Coins) und überstanden die Insolvenz; jetzt lösen Rechnung, Bank und Insolvenz Limit-Orders auf (Quelle: Runde 3, Langlauf) (v0.55.0)
- [P1] Story & Ziele: Falle in Kapitel 1 ohne Einkommen (Keller nur gegen 2.000 $) – ab Juni 2011 regelt Papa das; Sackgasse in Kapitel 3 ohne 25.000 $ für die GmbH – ab Sommer 2015 bietet die Bank einen Gründerkredit an (ablehnbar, mit Zinsen) (Quelle: Runde 3, Langlauf) (v0.55.0)
- [P1] Spielgefühl: Beim ersten Schürfen stand im PC-Fenster minutenlang „Miner startet …“ – jetzt kurzes Hochfahren mit Ton, danach läuft die Zahl sofort; die erste Grafikkarte wird mit schwebender Zahl, grünem Aufleuchten und „41× so schnell!“ gefeiert, neue Geräteklassen mit einer Karte (Quelle: Runde 3, Spielgefühl/Vergleich) (v0.55.0)
- [P2] Balance & Tempo: „Schwer“ traf nur Miner, nicht Halter – jetzt Strom ×1,2, Börsenpleiten ×1,5, Börsengebühr 2 %, Kredit nur 15 % der Coins, Umzüge einen Monat später; höchstens ein Kapitelwechsel in 30 Tagen; neue, aktivere Zwischenziele (FPGA, Cold-Wallet vor der GoxBank, erstes Rack, Firmware, Vermögensstufen 100/250/500 Mio., Bonus China-Bann); Deniz kündigt im Dezember 2012 die ASICs an (Quelle: Runde 3, Langlauf) (v0.55.0)
- [P2] Spielgefühl: Erfolge kamen bis zu 7 Tage zu spät; Jahresrückblick rechnete „−757 %“ und drängelte sich vor eine gedrückte Taste; Morgenkarte nach dem Schlafen; Tagesverlust immer als rote Zeile; BTC/Tag überall gleich; Geld-Aufleuchten überdeckt nichts mehr (Quelle: Runde 3, Spielgefühl) (v0.55.0)
- [P2] Leistung & Technik: Volles Rechenzentrum 3.610 → 701 Draw-Calls (mid/lo als ein Mesh, keine Schatten aus der Ferne), Wechsel ins volle RZ ohne Einfrieren (Geräte bauen sich über mehrere Bilder auf), erster Shop-Klick 718 → 12 ms (Vorschaubilder im Leerlauf), Zielstrahl 2,1 → 0,3 ms, kein GPU-Leck mehr bei Standortwechsel und Treppe (Quelle: Runde 3, Technik) (v0.55.0)
- [P2] Leistung & Technik: Spiel in drei Teile gebaut (keine Größenwarnung), Schriften lokal statt von Google (auch im Artifact), Langlauf-Simulation als Werkzeug mit Detektoren (`npm run sim`), Fahrer klickt die richtigen Knöpfe und zeigt frische Bilder (Quelle: Runde 3, Technik/Werkzeug) (v0.55.0)
- [P2] Welt-Logik: Sicherung fliegt → Licht flackert und fällt auf Notlicht, Monitor und Lüfter aus, mit Ton; Keller-Marker führt über den Nischeneingang; Paket-Etikett lesbar; Karten-Schild überdeckt das Geld nicht mehr (Quelle: Runde 3, Spielgefühl/Vergleich) (v0.55.0)
- [P3] Menüs & Bedienung: Toasts bei offenem Shop/Börse oben in der Reiterleiste; Fensterleiste mit nur „Menü“ ausgeblendet; Börse springt nicht mehr in der Höhe; Rangliste mit 5–10 erfundenen Konkurrenten pro Jahr; Shop zeigt Bankkredit bei „Dir fehlen …“; Paket-Pfeil nur weg, wenn das Paket im Bild ist; Vermögenskurve mit runden Zehnerpotenzen (Quelle: Runde 3, Spielgefühl/Vergleich) (v0.55.0)
- [P3] Geld & Alltag: Strom blieb wochenlang aus, obwohl Coins reichten; bis zu 38 Bankgespräche in Folge nach „Umschuldung“ (jetzt 60 Tage Ruhe); fork17 zahlte doppelt, wenn man nach der Nachricht in die Cold-Wallet schob; Vermögen stieg beim Einbau eigener Teile; Chronik doppelt beim Umzug (Quelle: Runde 3, Langlauf/Vergleich) (v0.55.0)
- [P0] Geld & Alltag: Sackgasse in Kapitel 1/2: Strom in der Wohnung gesperrt, Papa half nicht mehr (über 5.000 $), nichts verkaufbar, Bank erst ab Kapitel 3 – die Schulden wuchsen jahrelang. Jetzt hilft Papa in so einem Fall auch über seine Grenze, die Ziel-Zeile sagt „Papa um Hilfe bitten“ (Quelle: Runde 2, Langlauf) (v0.54.0)
- [P1] Geld & Alltag: Eine ignorierte Mahnung sperrte den Strom, obwohl genug Coins da waren – ohne Antwort wird jetzt mit Coins gezahlt (Quelle: Runde 2, Langlauf) (v0.54.0)
- [P1] Geld & Alltag: Endlosschleife beim Bankgespräch („Um Aufschub bitten“ ohne Grenze, 228 Gespräche); jetzt höchstens dreimal, wenn eine Insolvenz möglich ist. Der Notverkauf verkauft nur noch, bis man wieder im Dispo-Rahmen ist, unrentable Geräte zuerst (Quelle: Runde 2, Langlauf) (v0.54.0)
- [P1] Börse & Kurse: Eine Limit-Order ließ Vermögen und HUD fallen (reservierte Coins zählten nicht mit); Coins in Limit-Orders überstanden die Börsenpleiten (Quelle: Runde 2, Börse) (v0.54.0)
- [P1] Börse & Kurse: Chart „Alles“ verschluckte die echten Hochs (19.640 $ im Dezember 2017) – jetzt Min/Max je Bildspalte, Jahres- und Monatsachse, eigene Limit-Order als Linie, Gebühr in Prozent sichtbar, Optionen verständlich benannt (Quelle: Runde 2, Börse) (v0.54.0)
- [P1] Bauen & Inspektor: „Zwei PCs schürfen!“ kam schon ohne Betriebssystem; „Nicht genug Geld.“ statt „Kontingent ausverkauft“; Installer lief im leeren Gehäuse (Quelle: Runde 2, Bauen) (v0.54.0)
- [P2] Bauen & Inspektor: Sicherung raus: Inspektor und Fadenkreuz zeigen „Kein Strom“ statt Ertrag, die Ziel-Zeile nennt den nächsten Schritt; Reparatur-Knöpfe stehen bei defekten Geräten oben (Quelle: Runde 2, Bauen/Standorte) (v0.54.0)
- [P2] Bauen & Inspektor: Konfigurator zeigt die Windows-Lizenz und rechnet sie in die Amortisation; „Kein Netzteil schafft das“; Netzteil-Wahl bleibt gemerkt; Ziel „Gehäuse aufstellen“ mit eigenem Knopf; Steckplatz-Texte und Knöpfe („Kaufen…“, „Ändern…“) klarer (Quelle: Runde 2, Bauen) (v0.54.0)
- [P2] Shop, Pakete, Kontakte: „Bester Wert“ nur noch bei Gewinn, Verlust-Vorschläge nicht mehr auf dem Hauptknopf; „Noch so einen“ gesperrt mit Grund (Quelle: Runde 2, Bauen) (v0.54.0)
- [P2] Umzüge & Standorte: Tür-Dialog zeigt Miete und Platz in Geräten, Knopf „Mieten“; Story-Karte ohne irreführenden Stellplatz-Vergleich; Marker und Ziel-Zeile zeigen auf dieselbe Tür (Quelle: Runde 2, Standorte) (v0.54.0)
- [P2] Fähigkeiten & Mini-Spiele: Robi-Knoten kaufte beim Doppelklick zwei Stufen; gesperrte Knöpfe nennen jetzt immer den Grund; Abzeichen nur, wenn etwas lernbar ist (Quelle: Runde 2, Standorte) (v0.54.0)
- [P1] Umzüge & Standorte: Die Karte (K) teleportierte im Haus: Klick auf „Keller“ sprang von der Haustür direkt in den Keller. Jetzt geht man im Haus immer zu Fuß (auch aus Karte, Tür-Dialog und Freischalten), von woanders kommt man an der Haustür an (Quelle: Runde 2, Standorte) (v0.54.0)
- [P1] Bauen & Inspektor: Kellerteile ließen sich in der Wohnung greifen (unsichtbar, aber vom Zielstrahl getroffen) und verdeckten dort Raum-Props (Quelle: Runde 2, Bauen) (v0.54.0)
- [P2] Welt-Logik: Man blieb innen an der Wohnungstür hängen, wenn man schräg auf die Zarge zulief; die NOC-Glastür im RZ hat jetzt denselben Türzug (Quelle: zweiter Blick Runde 1, Backlog) (v0.54.0)
- [P2] Bauen & Inspektor: Rotes Platzier-Geistgehäuse ohne Grund – jetzt „Belegt“, „Zu nah am Schreibtisch“ usw. (Quelle: Runde 2, Bauen) (v0.54.0)
- [P2] Welt-Logik: Frei stehende Miner haben ein Kabel zur Wanddose statt einer losen Schlaufe; Pakete haben je nach Inhalt eine passende Größe (großer Karton für den Bausatz) (Quelle: Runde 2, Bauen) (v0.54.0)
- [P2] Welt-Logik: Karte zeigt die Räume ohne Decke und deutsche Zahlen; Ladenschild nicht mehr innen in der Werkstatt; Papa, Opa und Deniz nachts nicht mehr in der Werkstatt; alter Büro-PC unter Papas Monitor; RZ-Trasse, Nachttisch-Kabel, Kellerrohr und Ziegelmaßstab über Türen korrigiert (Quelle: Runde 2, Standorte; zweiter Blick Runde 1) (v0.54.0)
- [P2] Story & Ziele: Lange Phasen ohne Hauptziel gefüllt: Werkstatt „Drei Rigs in der Werkstatt“ und „2014 mit Gewinn abschließen“, RZ „Halving 2016 im Plus“, „Bitcoin über 10.000 $ verkaufen“, „2019 mit Gewinn“ (alle mit Ausweg-Datum); Robi-Ziel hakt sofort ab, ab Oktober 2017 bietet Deniz einen gebrauchten Robi an; Ziel „Bitcoin verkaufen“ hat einen Ausweg (Quelle: Runde 2, Langlauf und Standorte) (v0.54.0)
- [P2] Texte & Namen: Schlagzeilen mit Bitcoin-Beträgen passen jetzt zu den Tageskursen im Spiel (nur Texte geändert, Daten unangetastet); neue Prüfung `daten-schlagzeilen` (Quelle: Runde 2, Börse) (v0.54.0)
- [P2] Texte & Namen: Umzug „spart 260 $ Miete im Monat“ statt „−260 $ Miete“; Keller-Texte stimmen auch nach dem Umzug (Quelle: Runde 2, Standorte) (v0.54.0)
- [P3] Story & Ziele: `ltcstart` erst mit Grafikkarte oder ab Kapitel 2; `allplus` zählt Wohnung und Keller nicht mehr (Quelle: Runde 1) (v0.54.0)
- [P3] Texte & Namen: Steckdosenleiste ohne Prozent-Bonus: billiger, dafür weniger Ausfälle (Quelle: Runde 1) (v0.54.0)
- [P3] Menüs & Bedienung: Leertaste löst einen angeklickten Knopf nicht noch einmal aus (Quelle: Runde 1) (v0.54.0)
- [P0] Story & Ziele: Regression aus Runde 1: Opas „Perlenhochzeit“ (März 2019) kam schon am zweiten Spieltag, weil ihr Datum hinter einen Kommentar gerutscht war; Papas Lötkolben hatte so keinen Namen mehr. Neue Prüfung `quelltext-pruefung` findet verschluckten Code (Quelle: zweiter Blick Runde 1) (v0.53.1)
- [P1] Texte & Namen: Kleine Coin-Beträge standen als „7,68e-7“ im HUD, jetzt „0,000000768“ (Quelle: Runde 1, Screenshot hindernis-zeile) (v0.53.0)
- [P0] Story & Ziele: Papa-Sackgasse bei rund 2.300 $ Schulden behoben: Papa hilft, solange Darlehen und Offenes zusammen höchstens 5.000 $ sind; danach bietet das Spiel den Verkauf der Grafikkarte an (v0.53.0)
- [P1] Story & Ziele: Was das Spiel aufhält, ersetzt die Ziel-Zeile („Strom gesperrt · Rechnung zahlen“, „Miete bezahlen“, „Papas Umschlag einstecken“) mit rotem Punkt (v0.53.0)
- [P1] Story & Ziele: Ziel-Zeile ist nie mehr leer: Halle Juni–Sept. 2017, nach dem ersten Verkauf, nach dem zweiten PC; Wartezeilen mit richtigem Datum („RZ ab Oktober 2017“, „Erste ASICs ab Februar 2013“) (v0.53.0)
- [P1] Story & Ziele: „→ Fjord sofort“ nur noch, wenn das Kapitel es wirklich erlaubt (v0.53.0)
- [P1] Story & Ziele: Kral-Angebot kommt nicht mehr nach dem Sieg; freies Spiel zeigt „Halving 2028 abwarten“ statt „alle geschafft“ (v0.53.0)
- [P1] Story & Ziele: Papas Umschlag: Geld kommt erst beim Einstecken, mit Toast und blinkender Kasse (v0.53.0)
- [P1] Erste Stunde: Keine Schritt-Karte „Brief lesen E“ mehr, die auch beim Blick auf die Wand steht; Ziel-Zeile und Fadenkreuz führen (so machen es Subnautica und Firewatch) (v0.53.0)
- [P1] Erste Stunde: Bett um 20:24 Uhr verweigert: Bett und Sonne/Mond folgen jetzt der Spielzeit, nicht dem nachziehenden Licht (v0.53.0)
- [P1] Erste Stunde: Beim Einbau der Grafikkarte gab es Coins rückwirkend für den ganzen Tag; die Gutschrift läuft jetzt in Abschnitten (v0.53.0)
- [P1] Menüs & Bedienung: Esc und Tasten waren tot, wenn ein Regler oder eine Auswahlliste den Fokus hatte; nur echte Textfelder schlucken noch Tasten (v0.53.0)
- [P1] Menüs & Bedienung: Esc beim Aufstellen bricht nur das Aufstellen ab, das nächste Esc öffnet die Pause; in der Pause wirkt nur Esc (v0.53.0)
- [P1] Welt-Logik: Steckdosenleiste liegt flach an einer Wanddose statt mitten im Raum; Monitor, Lampe, Lichterkette und Start-PC haben Kabel zur Leiste (v0.53.0)
- [P1] Erste Stunde: Hängenbleiben an Treppengeländer, Brüstung und Kellertür behoben (Gleiten an Kanten, freikommen, nie durch Wände) (v0.53.0)
- [P2] Texte & Namen: Schwierigkeit „Entspannt / Normal / Schwer“ statt „Gemütlich / Normal / Historiker“, Beschreibung kurz, falsches „keine Tipps“ raus (so heißen sie in den meisten Spielen) (v0.53.0)
- [P2] Texte & Namen: „Hauptmenü“ statt „Zum Titelbild“, Untertitel „Von der Einzimmerbude zur Milliarde“, „Bildschärfe“ statt „Auflösung“, Tempo „2 Tage/s“, überall „Konto“, „Erfahrung“, Robi einheitlich, „Sechs Standorte“, kürzere Toasts und Boni (v0.53.0)
- [P2] Texte & Namen: Tasten in Texten folgen der Belegung statt fest „M“ oder „R“ (v0.53.0)
- [P2] Texte & Namen: Hochzeit 1989 → 2019 ist die Perlenhochzeit (30 Jahre); Halle „alt“ statt Neubau (v0.53.0)
- [P2] Story & Ziele: Tüftler-Erfolg erreichbar (fünf selbst gelernte Fähigkeiten); 1 EH/s erst als Bonus nach der Milliarde; Opas Zähler hängt an Bedingungen statt an einem Datum; GoxBank-Hack „Cold-Wallet“ schaltet sie wirklich frei (v0.53.0)
- [P2] Story & Ziele: „Bitcoin verkaufen“ erst, wenn sich ein Verkauf lohnt; Robi-Ziel sagt erst „Robi-Fähigkeit lernen“; Umzug ohne Geld: „Spar 20.000 $ für die Halle“ (v0.53.0)
- [P2] Menüs & Bedienung: Uhrzeit im Datumsfeld (wie Stardew Valley); Taste 0 tut vor dem Zeitraffer nichts, danach Schild „Pausiert“ (wie Cities: Skylines) (v0.53.0)
- [P2] Menüs & Bedienung: Knopf „Beenden“ in Hauptmenü und Pause (Desktop); Schwierigkeitswahl: Esc und „Zurück“ führen zurück (v0.53.0)
- [P2] Menüs & Bedienung: Am Monitor stehen Meldungen unten in der Mitte statt über Datum und Tempo; „Zum Monitor“ öffnet gleich den passenden Reiter; eine BTC/Tag-Zahl überall (v0.53.0)
- [P2] Menüs & Bedienung: Lektionskarte kommt nach „Neu“-Karte und Laden zurück; neu belegte Tasten erscheinen sofort in Karten und Hinweisen (v0.53.0)
- [P2] Menüs & Bedienung: Logbuch- und Brief-✕ verdecken nichts mehr; Fähigkeiten-Baum bei 1366 zentriert; Einstellungen springen nicht mehr in der Höhe (v0.53.0)
- [P2] Bauen: PC-Fenster „Grafikkarte · Platz 1 von 2 frei“, ein passendes Teil = ein Klick; Grafikkarte aus dem PC verkaufen (50 %); Shop merkt sich die Kategorie (v0.53.0)
- [P2] Börse: Liegt alles in der Cold-Wallet, sagt die Börse das und bietet „Auf die Börse holen“ an (v0.53.0)
- [P2] Welt-Logik: Heizkörper ist Sperrfläche (kein PC mehr im Heizkörper), Pakete stapeln sich ohne Überlappung, RZ-NOC mit Tischbeinen, Stühlen und Glastür, Hallen-Container mit Tür (v0.53.0)
- [P2] Welt-Logik: Fensterlicht nachts aus, Heizkörper mit Rohren, Wasserkocher neben der Kochplatte, Dartscheibe neben dem Sicherungskasten, Lochwand, Türgriffe und Zargen, Fjord-Lampen und Druckrohre mit Halt, Kabeltrassen an Gewindestangen, Wäscheständer und Fahrrad an der Wand (v0.53.0)
- [P2] Erste Stunde: Größere Trefferflächen für Brief, Paket und lose Teile; Werkbank-Hinweis „Fähigkeiten“, Sicherungskasten zeigt den Fensternamen (v0.53.0)
- [P2] Story & Ziele: Messfehler „leere Ziel-Zeile nach einem Jahr“ im Test-Haken behoben (Text wurde hinter Fenstern nicht gelesen) (v0.53.0)
