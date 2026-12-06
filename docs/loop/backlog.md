# HASHWERK-Loop: Backlog

Gepflegt vom Skill `/hashwerk-loop` (Start: `/loop /hashwerk-loop`). Neueste Funde oben im jeweiligen Abschnitt.
Format: `- [P1] Bereich: Problem (Quelle) → Datei`. P0 Absturz/Datenverlust/Sackgasse · P1 kaputt/falsch/Logikfehler · P2 fühlt sich schlecht an/komischer Name · P3 Feinschliff · Idee.

**Leere Runden in Folge: 0**

## Rotation
| # | Bereich | zuletzt |
|---|---|---|
| 1 | Erste Stunde | Runde 1 |
| 2 | Bauen & Inspektor | nie |
| 3 | Shop, Pakete, Kontakte | nie |
| 4 | Börse & Kurse | nie |
| 5 | Fähigkeiten & Mini-Spiele | nie |
| 6 | Geld & Alltag | nie |
| 7 | Umzüge & Standorte | nie |
| 8 | Story & Ziele | Runde 1 |
| 9 | Welt-Logik | Runde 1 |
| 10 | Texte & Namen | Runde 1 |
| 11 | Menüs & Bedienung | Runde 1 |
| 12 | Leistung & Technik | nie |
| 13 | Spielgefühl | nie |
| 14 | Balance & Tempo | nie |
| 15 | Vergleich mit populären Spielen | nie |

## Offen
- [P2] Story & Ziele: Die Lektion „PC zusammenbauen“ zeigt sich nur in der Wohnung richtig. Im Keller bräuchte sie ein Standort-Signal, damit Ziel und Hinweis zusammenpassen (Quelle: Runde 1, Erste Stunde) → `src/ui/ui.js` `goals()`, `src/data/world.js`
- [P2] Balance & Tempo: Wer ohne Grafikkarte über Papas Grenze (5.000 $) kommt, hat außer dem PC kaum etwas zu verkaufen. Prüfen, ob dann noch ein Ausweg bleibt (Quelle: Runde 1, Logik-Fixer) → `src/sim/game.js` `papaHelpWhy`
- [P3] Story & Ziele: Endlosziel `allplus` zählt Wohnung und Keller mit, obwohl dort keine Miete im Sinn des Ziels anfällt (Quelle: Runde 1, Logik-Fixer) → `src/data/endless.js`
- [P3] Story & Ziele: Kapitel-6-Boni werden nach dem Sieg nicht mehr geprüft (Quelle: Runde 1, Logik-Fixer) → `src/sim/game.js` `checkGoals`
- [P3] Story & Ziele: Ereignis `ltcstart` kann schon in Kapitel 0 kommen, bevor man überhaupt schürft (Quelle: Runde 1, Story-Audit) → `src/data/events.js`
- [P3] Menüs & Bedienung: Ein angeklickter Knopf behält den Fokus, die Leertaste löst ihn dann noch einmal aus statt das Tempo zu ändern (Quelle: Runde 1, Menüs) → `src/main.js` `onKey`
- [P3] Menüs & Bedienung: Der Feedback-Knopf führt zu GitHub und braucht dort ein Konto (Quelle: Runde 1, Menüs) → `src/main.js` (Ersatz ohne Konto und ohne bezahlten Dienst nötig, daher geparkt)
- [P3] Menüs & Bedienung: Auswahllisten sind native Browser-Dropdowns und passen nicht zum Stil (Quelle: Runde 1, Menüs) → `src/ui/settings.js`
- [P3] Menüs & Bedienung: Tasten-Hinweise unten werden bei 1366×768 eng; die Tastenliste zeigt auch noch Gesperrtes (Quelle: Runde 1, Menüs) → `src/ui/ui.js` `keysHint`
- [P3] Texte & Namen: „Steckdosenleiste +2 % Hashrate“: ein Prozent-Bonus für eine Leiste ist unlogisch und widerspricht „keine Prozent-Boni ohne Handlung“ (Quelle: Runde 1, Menüs) → `src/data/world.js` UPGRADES
- [P3] Erste Stunde: Der Weg über die Kellertreppe ist umständlich (Quelle: Runde 1, Erste Stunde) → `src/world/rooms.js`
- [P3] Welt-Logik: Die NOC-Glastür im RZ hat keinen Türzug: wer 25 cm daneben läuft, bleibt an der Scheibe stehen (Quelle: Runde 1, Welt-Fixer) → `src/world/world.js` `doorAssist`
- [P3] Welt-Logik: Werkstatt: Das Mauerstück über der Tür zeigt die Ziegel in anderem Maßstab als die Wand (Quelle: Runde 1, Welt-Fixer) → `src/world/rooms.js` `shell`
- [P3] Technik: Raycast trifft auch ausgeblendete Pakete und lose Teile (Gruppe unsichtbar), bisher ohne beobachtete Folge (Quelle: Runde 1, Welt-Fixer) → `src/world/world.js`
- [P3] Technik: `creditPending`/`s.accr` merkt sich nur eine Coin pro Tag. Heute ruft es nur BTC auf, wer es für weitere Coins nutzt, muss das erst erweitern (Quelle: Runde 1, UI-Fixer) → `src/sim/game.js`

## Wartet auf Auftraggeber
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
- Desktop-Version: Knopf „Beenden“ im Hauptmenü und in der Pause (nur im Desktop-Build sichtbar, im Browser schließt man den Tab). Speichert vorher (v0.53.0).
- Laufgefühl mit echter Maus: Gleitet man an Kanten (Treppengeländer, Brüstung, Kellertür) jetzt angenehm vorbei, ohne dass es „rutschig“ wirkt? (v0.53.0)
- Licht bei hohem Tempo (5 und mehr): Tag und Nacht wechseln jetzt schneller mit. Flackert oder springt etwas? (v0.53.0)

## Erledigt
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
