# HASHWERK-Loop: Backlog

Gepflegt vom Skill `/hashwerk-loop` (Start: `/loop /hashwerk-loop`). Neueste Funde oben im jeweiligen Abschnitt.
Format: `- [P1] Bereich: Problem (Quelle) → Datei`. P0 Absturz/Datenverlust/Sackgasse · P1 kaputt/falsch/Logikfehler · P2 fühlt sich schlecht an/komischer Name · P3 Feinschliff · Idee.

**Leere Runden in Folge: 0**

## Rotation
| # | Bereich | zuletzt |
|---|---|---|
| 1 | Erste Stunde | Runde 4 |
| 2 | Bauen & Inspektor | Runde 2 |
| 3 | Shop, Pakete, Kontakte | Runde 6b |
| 4 | Börse & Kurse | Runde 2 |
| 5 | Fähigkeiten & Mini-Spiele | Runde 6b |
| 6 | Geld & Alltag | Runde 6 |
| 7 | Umzüge & Standorte | Runde 2 |
| 8 | Story & Ziele | Runde 4 |
| 9 | Welt-Logik | Runde 4 |
| 10 | Texte & Namen | Runde 4 |
| 11 | Menüs & Bedienung | Runde 6.2 |
| 12 | Leistung & Technik | Runde 3 |
| 13 | Spielgefühl | Runde 3 |
| 14 | Balance & Tempo | Runde 6 |
| 15 | Vergleich mit populären Spielen | Runde 3 |
| – | Feste Abgleiche (Wunsch, Ansichten, echter Browser) – jede Runde, nicht rotiert | Runde 5 |

## Offen
### Fähigkeiten – Rest nach Runde 6b (07.12.)
- [P3] Lager: Die Anzeige „noch N frei“ zählt freie Plätze aller Art zusammen (ein freier Regalplatz zählt auch für einen Rig) – nur Anzeige, die Platzprüfung rechnet richtig (Quelle: Code-Prüfer 6b) → `src/sim/skills_einkauf.js` `lagerUsed`
- [P3] Solo: Der Würfel hängt nur an Spielstand und Tag; wer vor dem Tageswechsel speichert, kann Pech-Tage per Neuladen umgehen (Quelle: Code-Prüfer 6b, unsicher) → `src/sim/skills_geraete.js`
- [P3] Dual-Mining: Von 11/2019 (Monero wechselt auf RandomX) bis 11/2021 (Kaspa startet) gibt es keinen Partner-Coin; die echten Zweit-Coins (Decred, Siacoin) fehlen in den Kursdaten. Abschnitt ist in der Zeit ausgeblendet (Quelle: Bauer Geräte) → `src/data/geraete.js`
- [P3] Vorbestellen: Listenpreis ohne Graumarkt-Aufschlag, der Wiederverkaufswert enthält ihn – kein Geld aus dem Nichts (bei Lieferung nie mehr wert als bezahlt, außer der Preis steigt), aber prüfen, ob sich Vorbestellen zu stark lohnt (Quelle: Code-Prüfer 6b) → `src/sim/skills_einkauf.js`
- Idee: Mietpreis-Kurve fürs Vermieten ist erfunden (0,30–1,60 $ je 8-GB-Karte und Tag, Spitze 2024) – mit echten Marktplatz-Preisen abgleichen, wenn es eine freie Quelle gibt (Quelle: Bauer Geräte) → `src/data/geraete.js` `RENT`

### Menüs – Rest nach der Überarbeitung vom 07.12. (Runde 6.2)
- [P3] Menüs: Doppel-Esc am PC mal Pause, mal nur „Klicken zum Spielen“ (regelkonform, aber uneinheitlich) – Esc-Logik bewusst nicht angefasst (Quelle: Prüfer r3) → `src/world/world.js`
- [P3] Menüs: Vollbild mit Keyboard Lock (Esc bleibt Spieltaste) nur nachgebildet geprüft – einmal im echten Chrome-Vollbild von Hand ausprobieren (Quelle: Fixer A) → `src/platform.js`
- [P3] Menüs: Touch-Hinweis beim Aufstellen sagt „Rechtsklick/Esc“; nach einer Tasten-Neubelegung mitten in einer Aufstell-Serie steht wieder „abbrechen“ statt „fertig“ (Quelle: Fixer D) → `src/ui/ui.js` `modeHint`
- [P3] Menüs: Monitor im Zimmer malt das ▸/▾ vor einer Monatsabrechnung nicht (CSS `::before`); ältere Spielstände ohne `mornSeen` zeigen den Tagesbilanz-Schalter in der Pause erst nach der nächsten Morgenkarte (Quelle: Fixer A, C) → `src/world/monitor.js`, `src/ui/ui.js`
- Idee: Tooltip im Fähigkeiten-Baum erst zeigen, wenn sich die Maus nach dem Öffnen bewegt hat (Quelle: Prüfer r2) → `src/ui/skills.js`

### Steam 1.0 – Entscheidungen vom 06.12.2026 (Wunschprofil Paket 23)
- [P0] Sprachen: alle Texte zentral, dann EN, FR, NL, ZH-Hans, RU, ES, PT-BR; Zahlen, Daten und Währung nach Sprache; Schrift-Fallback für Chinesisch und Kyrillisch (Issue #2). Grundlage steht (Runde 6: `src/i18n/`, `docs/i18n.md`, `scripts/i18n/extract.mjs`), Texte noch nicht umgestellt (etwa 2.500)
- [P2] Steam-Bilder: Fjordhalle (Abhängestangen wie Regenschlieren, Blick nach draußen schwach), Werkstatt (Deckenkabel in Totalen) → `src/world/`
- [P1] Anfang bis Ende: Das Ende ist die erste Milliarde. Im Langlauf (Runde 6, nach Difficulty-Umstellung) kommt „vorsicht“ 2020 in die Fjordhalle, steht dann aber bis Ende 2024 bei 46–69 Mio. $ (Entspannt 386 Mio. $) und gut 4 Jahre ohne neues Ziel; kein Lauf erreicht den Sieg. Prüfen, ob ein guter Spieler die Milliarde vor Datenende (2026-08) schafft (Strategien halter, zocker, hodler), sonst Kapitel 6 mit Zwischenzielen füllen oder das Ende anpassen. Dazu Spieler-Vertreter über alle Kapitel, Abspann beim Ziel → `src/data/world.js`, `scripts/sim/`

- [P1] Sprachen: „Auf Englisch und Deutsch erstmal“ (wunschprofil.md:104) ist nicht umgesetzt; im Spiel gibt es nur Deutsch. Groß: Texte zentral sammeln, dann übersetzen (Issue #2). Bis dahin ist der ausgegraute Eintrag „English (bald)“ ausgeblendet (Quelle: Runde 5, Wunsch-Abgleich) → `src/prefs.js`, alle Texte
- [P3] Bedienung: Im Sitzen ragt die HUD-Zeile „₿ … · +x BTC/Tag“ oben links in den Monitor-Rahmen (Quelle: Runde 5, Wunsch-Abgleich) → `src/style.css`
- [P2] Ansichten-Abgleich: Vier Dollar-Formatierer für dieselben Zahlen (`fmtUSD`, `UI.money` rundet auf, `usd0`, `market.money`): Bestand HUD „≈ 0,724 $“ / Börse „≈ 0,72 $“, Ertrag Inspektor „0,239 $“ / Börse „0,24 $“, Verkaufsknopf „+47,30 $“ / Toast „48 $“. Eine Regel für Beträge unter 1 $ und eine Funktion (Quelle: Runde 5, Ansichten-Abgleich) → `src/sim/game.js` `fmtUSD`, `src/ui/ui.js`, `src/ui/market.js`
- [P3] Ansichten-Abgleich: HUD rechnet Tageskosten mit 30,4 Tagen (8,55 $), abgebucht wird mit echten Monatstagen (8,39/8,67 $); Konto sagt „Wohnung“, Bude „Einzimmerwohnung“; Ungelesen-Pille im Handy orange, am PC grün; Tooltip am Kontostand nennt Reiter „Konto“, den es vor der ersten Abrechnung nicht gibt; Deniz schreibt „RHD 5770“ statt „Crimson RHD 5770“; Vermögenskurve in der Bude endet bei „1 $“ trotz −224 $ (Quelle: Runde 5, Ansichten-Abgleich) → `src/ui/ui.js`, `src/ui/market.js`, `src/data/world.js`
- Idee: Logbuch (L) zeigt das aktuelle Ziel nicht – Ziel-Zeile im HUD und Logbuch könnten dieselbe Liste zeigen (Quelle: Runde 5, Ansichten-Abgleich)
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
- [P3] Shop, Pakete, Kontakte: Eine große Lieferung (2013, „20 Teile“) kam um 00:00 statt morgens (Quelle: Runde 2, Bauen) → `src/sim/game.js`
- [P3] Fähigkeiten & Mini-Spiele: Löten: die Messphase hat kein Risiko und ist reine Klickarbeit. Idee: aufgeblähter Kondensator als sichtbarer Hinweis oder begrenzte Messungen (Quelle: Runde 2, Standorte) → `src/ui/minigame.js`
- Idee: Teile-Lager mit „Aufstellen“ und „Ausbauen“ an einem Ort statt über den Shop (wie der Kaufmodus bei den Sims); Strom-Anzeige direkt im Aufstellen-Modus („+620 W → 4,96/4,5 kW · Sicherung fliegt!“) (Quelle: Runde 2, Bauen)
- [P2] Story & Ziele: Die Lektion „PC zusammenbauen“ zeigt sich nur in der Wohnung richtig. Im Keller bräuchte sie ein Standort-Signal, damit Ziel und Hinweis zusammenpassen (Quelle: Runde 1, Erste Stunde) → `src/ui/ui.js` `goals()`, `src/data/world.js`
- [P3] Menüs & Bedienung: Der Feedback-Knopf führt zu GitHub und braucht dort ein Konto (Quelle: Runde 1, Menüs) → `src/main.js` (Ersatz ohne Konto und ohne bezahlten Dienst nötig, daher geparkt)
- [P3] Menüs & Bedienung: Auswahllisten sind native Browser-Dropdowns und passen nicht zum Stil (Quelle: Runde 1, Menüs) → `src/ui/settings.js`
- [P3] Erste Stunde: Der Weg über die Kellertreppe ist umständlich (Quelle: Runde 1, Erste Stunde) → `src/world/rooms.js`
- [P3] Technik: `creditPending`/`s.accr` merkt sich nur eine Coin pro Tag. Heute ruft es nur BTC auf, wer es für weitere Coins nutzt, muss das erst erweitern (Quelle: Runde 1, UI-Fixer) → `src/sim/game.js`

## Wartet auf Auftraggeber
- **Echte Tageskurse für Altcoins** (Runde 2, Börse-Test): Litecoin, Dogecoin, Ethereum und Co. laufen als glatte Kurven zwischen wenigen Punkten, neben der zackigen Bitcoin-Linie wirkt das künstlich. Fragebogen:
  ```json
  {"questions":[{"question":"Litecoin, Dogecoin, Ethereum und Co. laufen als glatte Kurven zwischen wenigen Punkten. Sollen sie echte Tageskurse wie Bitcoin bekommen?","header":"Altcoins","multiSelect":false,"options":[{"label":"Ja, echte Tageskurse (Empfohlen)","description":"Zackige echte Kurse aus derselben kostenlosen Quelle wie Bitcoin; Spiel wird etwas größer"},{"label":"Nur die großen Sprünge","description":"Mehr Stützpunkte an bekannten Tagen (z. B. Doge Jan. 2021), sonst wie jetzt"},{"label":"So lassen","description":"Glatte Kurven, keine neuen Daten"}]}]}
  ```

## Für den Auftraggeber zum Testen
- **Neue Fähigkeiten (v0.59.0):** Im Baum steht nichts mehr als „Bald“. Zum Ausprobieren (Fähigkeit lernen, dann ansehen): Gebrauchtmarkt im Shop (Reiter „Gebraucht“, ab 2014), Lager ab dem Keller, Serienbau im Konfigurator, Pool/Solo am Bitcoin-Gerät im Inspektor, Stromtarif und Elektrik mit Opa im Firmenfenster, Fensterabluft im Shop unter Kühlung. Lohnt sich jede? Fehlt ein Grund, sie zu lernen? Vermieten (ab Herbst 2022): Die Mietpreise sind geschätzt – passen sie ungefähr?
- **Menüs (v0.58.0):** Pause → Laden auf dein laufendes Spiel fragt jetzt nach. Am Monitor im Zimmer steht derselbe Reiter wie im Sitzen, auch Shop und Konto. Beim Aufstellen sagt die Leiste „Esc Abbrechen“. Konfigurator, Meine Bude, Handy und Logbuch einmal durchklicken: springt etwas, liegt etwas übereinander, steht irgendwo noch ein grauer Knopf?
- **Esc (dein Video):** Am PC sitzen, Esc → nur aufstehen, keine Pause. Dasselbe in jedem Fenster (Shop, Börse, Handy, Inspektor, Karte, Fähigkeiten) und in der Pause (Einstellungen, Hilfe → Esc zurück in die Pause). Auch mal Esc länger gedrückt halten. Danach steht kurz „Klicken zum Spielen“ oder die Maus ist gleich wieder gefangen – beides richtig (v0.57.1)
- Ertrag nach Difficulty: Bitcoin bringt jetzt so viel, wie es die echte Difficulty hergab (2013 und Ende 2017 etwa ein Fünftel weniger als vorher, Mitte 2021 etwas mehr). Fühlt sich das Tempo noch gut an? (v0.57.0)
- Aufträge: In ruhigen Phasen melden sich Leute (Nachbarn, Deniz, Firmen) mit kleinen Aufträgen. Zu viele, zu wenige, lohnen sie sich? (v0.57.0)
- Tipps beim ersten Mal (Tempo, Vorspulen, Bauen …): Helfen sie, oder nerven sie? Abschaltbar in den Einstellungen (v0.57.0)
- Pakete tragen: Karton an der Tür mit E aufheben, zum Tisch tragen, auspacken. Q stellt ab. Fühlt sich das gut an? (v0.57.0)
- Entspannt: kein Coin-Bonus mehr, dafür mehr Startgeld, billigere Teile und Strom, weniger Pech. Ist es noch entspannt? (v0.57.0)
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
- [P1] 1.0: 14 Fähigkeiten stehen als „Bald“ im Baum (abluft, tarif, elektrik, lager, pool, fpgakit, vorbestellen, gebraucht, serie, vermieten, sensoren, hydro, heizung, dual) – bauen statt zeigen; Gebrauchtmarkt und Vorbestellen bleiben im Baum („Im Baum lassen“) → `src/data/skills.js`, `src/sim/`, `src/ui/` – erledigt Runde 6b (v0.59.0): alle 14 gebaut (Einkauf: Lager, Vorbestellen, Gebrauchtmarkt, Serienbau, FPGA-Bausatz · Geräte: Pool/Solo, Vermieten, Dual-Mining, Heizungs-Miner · Strom: Tarif, Elektrik mit Opa, Sensoren, Fensterabluft, Hydro-Kühlkreislauf), kein „Bald“ mehr im Baum; danach kritischer Code-Prüfer, 12 von 14 Funden behoben (u. a. Gebrauchtware mit Gewinn weiterverkaufen); 17 neue Szenarien
- [P2] Menüs (Auftraggeber, 07.12., „überarbeite die mit kritischen subagents nochmal komplett“): drei Prüfer im echten Chrome, vier Fixer – erledigt Runde 6.2 (v0.58.0): 3D-Monitor zeigt auch Shop und Konto wie im Sitzen; „Laden“ des laufenden Spiels fragt nach; Grafik-Ausfall mit Meldung und „Grafik neu starten“, Startfehler ohne WebGL auf Deutsch; beim Aufstellen „Esc Abbrechen/Fertig“; Bude ohne graue „0 $ leihen“/„Tilgen (0 $)“, Bank-Nachricht sagt „Konto“; Listen verdecken die Pausenkarte, Reiter „Sprache“ erst ab zwei Sprachen, Tastenliste ohne Springen und ohne Gesperrtes, G heißt „Ziel erledigen“, Hilfe zeigt oben die Steuerung, „Autosave von Platz 1“; Handy und Logbuch mit fester Höhe, ✕ bleibt beim Scrollen, ein Schulden-Block in Konto, eine Meldung bei der ersten Abrechnung, Dock-Tasten bei 1366 px, Konfigurator einzeilig und ohne Shop-Rahmen darunter, Teileauswahl ohne doppelte Zeile, Netzteil-Hinweis vor „Mehr PCs“, B/M nach dem Aufstehen, Fenster rutschen unter den Kontostand; Esc aus dem Handy zurück in die Bude
- [P3] Menüs & Bedienung: Tasten-Hinweise bei 1366×768 eng, Tastenliste zeigte Gesperrtes (Runde 1); Konfigurator als Fenster über dem Shop (Runde 2); Idee Keyboard Lock im Vollbild (Runde 4) – erledigt Runde 6.2: Dock-Tasten passen bei 1366 px (fallen nur weg, wenn die Leiste sonst überläuft), Tastenliste nur mit Freigeschaltetem, Shop-Rahmen unter dem Konfigurator ausgeblendet, Keyboard Lock im Browser-Vollbild
- [P0] Kursdaten: Coin Metrics (CC BY-NC) ersetzen durch Bitstamp ab 2012 und Mt.Gox-Archiv für 2010–2011; CREDITS anpassen (Issue #1) → `src/data/btc_daily.js`, `scripts/` – erledigt Runde 6: Mt.Gox-Archiv 2010-07-18 bis 2011-12-31, Bitstamp ab 2012-01-01, Difficulty aus der Blockchain; Bau-Skript `scripts/kursdaten/build_btc_daily.py` mit Prüfsummen; CREDITS, Pause und Abspann angepasst. Offen beim Auftraggeber: schriftliches Okay von Bitstamp, Rechtsblick auf das Mt.Gox-Archiv
- [P1] ICO raus („ohne anwalt etc“); alle Papierkram-Ereignisse prüfen und vereinfachen, schwer ist der Farm-Aufbau → `src/data/events.js` – erledigt Runde 6: ICO samt Folge-Ereignissen raus, alte Spielstände bekommen offene ICO-Rechnungen gestrichen; Papierkram-Ereignisse gekürzt
- [P1] ASIC 2013: Deniz meldet sich erst, wenn es die ASICs wirklich gibt („hinweis dann wenn es sie gibt“) – erledigt Runde 6: Hinweis erst ab dem ersten ASIC im Handel (`FIRST_ASIC_DAY`), Ziel-Zeile „Noch keine ASICs im Handel“ davor
- [P1] Entspannt ohne Coin-Bonus, stattdessen mehr Startgeld, billigere Teile, weniger Pech → `src/sim/game.js` – erledigt Runde 6: kein Coin-Bonus mehr; Startgeld 1.500 $, Papa ×1,6, Teile −10 %, Strom −25 %, halb so viel Verschleiß und Pech. Langlauf: RZ etwa Mitte 2015
- [P1] Ertrag nach echter Difficulty statt fest 144 Blöcken; Ziele und Preise drumherum prüfen (Langlauf) – erledigt Runde 6: Bitcoin-Ertrag aus der echten Difficulty (Belohnung × 86400 / (D × 2³²)); die geschätzte Hashrate bleibt für Netzanteil, Rangliste und Nachrichten. ASIC-Preise folgen demselben Hashpreis
- [P1] Aufträge von Leuten in ruhigen Phasen (Frist, Belohnung Geld/Punkte/Beziehung) – erledigt Runde 6: 23 Aufträge (`src/data/auftraege.js`, `src/sim/jobs.js`) mit Frist und Belohnung, Zeile unter dem Ziel
- [P1] Besser erklären: Tempo/Vorspulen, Steuerung, Systeme, wie es beliebte Spiele machen (kontextuelle Tipps beim ersten Mal) – erledigt Runde 6: Tipps beim ersten Mal (`src/data/tipps.js`, abschaltbar), Hilfe-Seiten, Erklär-Tooltips im HUD
- [P2] Pakete tragen: Karton an der Tür aufheben, zum PC tragen, dort auspacken – erledigt Runde 6: Karton aufheben (E), tragen, am Tisch oder Platz auspacken, Q stellt ab
- [P2] Fjordhalle nach Fläche: kleine Racks brauchen weniger Platz – erledigt Runde 6: Fläche statt Stückzahl (7.200 Plätze à 0,5 m Raster: ASIC 1, Rack 6, Container 150)
- [P1] Steam 1.0: Early-Access-Hinweis raus, Store-Texte auf 1.0 und 9,99 €, Erfolge über Steamworks, Store-Grafiken aus dem Spiel (Capsules, Header, Library, 8 Screenshots, Trailer-Skript) → `steam/` – erledigt Runde 6: EA-Hinweis raus, `steam/STORE.md` auf 1.0 und 9,99 €, 30+ Erfolge in `steam/achievements.json` mit Brücke zu Steamworks, Bilder-Pipeline `scripts/steam/`, `steam/RELEASE-CHECKLISTE.md`, Trailer-Skript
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
