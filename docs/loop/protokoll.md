# HASHWERK-Loop: Protokoll

Ein Block pro Runde, der neueste oben. Gepflegt vom Skill `/hashwerk-loop`.

## Runde 6.2 – 2026-12-07 04:00 – v0.58.0 (alle Menüs, kritische Prüfer)
Auftrag (zweiter Teil von Paket 24): „… und bitte in allen menüs uind überarbeite die mit kritischen subagents noch,al komplett“.
– **Geprüft:** drei kritische Prüfer im echten Chrome mit echter Tastatur, je ein Teil der Menüs (Pause/Speichern/Einstellungen/Hilfe · PC, Handy, Bude, Börse · Shop, Konfigurator, Inspektor, Aufstellen). Rund 40 Funde, kein Esc-Fehler mehr, Rest P2/P3. Behoben von vier Fixern in getrennten Arbeitskopien.
– **Pause, Speichern, Einstellungen, Hilfe:** „Laden“ des laufenden Spiels fragt nach („Zurück zum Stand von 01:45? Was seitdem passiert ist, ist weg.“); Spielstand-Listen verdecken die Pausenkarte; Reiter „Sprache“ erst ab zwei Sprachen; Tasten belegen ohne Springen (Hinweis in fester Fußzeile), nur Freigeschaltetes, „Standard wiederherstellen“ nur bei Änderungen; G heißt „Ziel erledigen“; Hilfe zeigt oben die Steuerung; „Autosave von Platz 1“, keine freien Plätze beim Laden; Pause-Schalter einheitlich; „Zurück“ bei der Schwierigkeit als echter Knopf; im Browser-Vollbild bleibt Esc eine Spieltaste (Keyboard Lock).
– **Grafik-Ausfall:** Geht die Grafik verloren (Treiber, Standby), hält das Spiel an und sagt es, mit „Grafik neu starten“ (lädt den Stand von eben). Ohne WebGL steht beim Start ein deutscher Hinweis statt einer englischen Fehlerzeile.
– **PC, Handy, Bude:** Der Monitor im Zimmer zeigt jetzt auch Shop und Konto so wie im Sitzen; Bude ohne graue „0 $ leihen“/„Tilgen (0 $)“; „Bisher“ eigener Abschnitt; Handy und Logbuch mit fester Höhe, ✕ bleibt beim Scrollen stehen; Konto an PC und Handy gleich (ein Block „Schulden“); bei der ersten Abrechnung nur eine Meldung, die Bank sagt „Konto“; Dock-Tasten passen bei 1366 px; Esc aus dem Handy führt zurück in die Bude; „Zeig mir wo“ nur, wenn es etwas zu zeigen gibt.
– **Shop, Konfigurator, Aufstellen:** Beim Aufstellen sagt die Leiste „Esc Abbrechen“, nach dem ersten Stück „Esc Fertig“; Konfigurator-Knöpfe einzeilig („Fertig · 355 $“), kein Shop-Rahmen darunter, Netzteil nicht doppelt („400 W · 400 W“); Teileauswahl ohne zweite Zeile fürs Eingebaute; B/M kurz nach dem Aufstehen gehen nicht mehr verloren; große Fenster rutschen unter den Kontostand statt darunter zu liegen.
– **Im echten Chrome nachgeprüft, dabei noch ein Fehler:** Stand man vom PC auf, drückte B und überlegte es sich mit Esc anders, kam der Shop trotzdem oder die Pause ging auf. Während die Kamera zurückfährt, fängt das Spiel die Maus schon wieder; das Esc kam dann als Maus-Freigabe an statt als Taste. Jetzt nimmt Esc auf beiden Wegen nur das gemerkte B/M zurück (ein Druck, eine Handlung). Fünfmal hintereinander grün, vorher jeder zweite Lauf rot.
– **Tests:** 20 neue Szenarien (jetzt 171), voller Playtest 171/171 grün; danach alle 26 Esc-, Pause-, Tipp- und Monitor-Szenarien noch mal grün. Im echten Chrome mit echter Tastatur grün: Esc-Matrix, esc-reihenfolge, bude-handy-esc, laden-rueckfrage, welt-tasten, baum-esc-hover, monitor-aufstehen-taste.
– **Offen (Backlog „Menüs – Rest“):** Doppel-Esc am PC uneinheitlich (regelkonform), Keyboard Lock nur nachgebildet geprüft, Touch-Hinweis beim Aufstellen, ▸/▾ auf dem Monitor.

## Runde 6.1 – 2026-12-06 22:30 – v0.57.1 (Sofort-Fix: Esc aus dem Video)
Auftrag mit Video: „das mit dem esc hat immer noch nicht geklappt wie kann das sein? es öffnet imer noch das pause menü fix das zuerst bis es klappt und bitte in allen menüs …“ (Esc am PC → aufgestanden **und** Pause).
– **Ursache:** Schloss ein Esc ein Fenster, fing das Spiel die Maus sofort wieder ein, noch während Esc unten war. Chrome gibt eine gefangene Maus auch beim **Loslassen** von Esc frei (und schluckt dieses Loslassen), das Spiel hielt das für ein zweites Esc → Pause. Im echten Chrome mit echter Tastatur nachgestellt: alter Stand Pause 107 ms nach dem Druck, neuer Stand keine.
– **Warum kein Test es fand:** Playwright-Tasten laufen an Chromes Esc-Behandlung vorbei, `press` lässt sofort los, und die Nachbildung des Mausfangs kannte das Loslassen nicht. Alle Esc-Tests waren grün, das Spiel trotzdem kaputt.
– **Fix:** Maus erst nach dem Loslassen von Esc wieder fangen; eine Freigabe, die noch zu einem gehaltenen Esc gehört, pausiert nicht; ein gehaltenes (wiederholtes) Esc zählt nur einmal – im Spiel, in den Einstellungen und in der Spielstand-Liste.
– **Tests:** Jedes Esc im Playtest wird jetzt ~0,1 s gehalten; die Nachbildung gibt die Maus auch beim Loslassen frei; `PLAYTEST_ECHT=1` spielt im echten Chrome-Fenster mit echter X-Tastatur (`scripts/playtest/xkey.py`). Die Esc-Matrix prüft zusätzlich Pause → Einstellungen/Hilfe und das Aufstellen. Gegenprobe: alter Stand 4 Esc-Szenarien rot, neuer Stand alle grün.
– **Im echten Chrome nachgeprüft, dabei ein zweiter Fehler:** Lag die Maus beim Öffnen des Fähigkeiten-Baums auf einem Knoten, schloss das erste Esc nur dessen Tooltip, der Baum blieb offen. Jetzt gilt nur eine selbst angeklickte Karte als eigene Ebene; neues Szenario `baum-esc-hover`.
– **Was das echte Chrome sonst lehrt:** Ein Klick wartet dort aufs nächste gemalte Bild (ohne Grafikkarte nach dem Spielstart ~10 s), und mit gefangener Maus erreicht kein Klick die HUD-Pille oder das ✕ der Tipp-Karte – das kann ein Spieler auch nicht, dort zählen Esc und die Taste G. Die Tests berücksichtigen beides.
– **Browser-Fenster schließt sofort:** „Weiterspielen“ (auch per Esc) räumte das Fenster „Shop | Börse“ erst im nächsten gemalten Bild weg; kam das spät, stand das Fenster im Spiel. Jetzt sofort.
– **Drei kritische Prüfer im echten Chrome** (alle Menüs, Esc kurz, 0,4 s und 1,5 s gehalten, doppelt): nirgends mehr Pause zusammen mit dem Schließen, nie zwei Ebenen auf einmal. Ihre übrigen Funde (u. a. 3D-Monitor zeigt andere Seite als im Sitzen, Laden ohne Rückfrage, kein Hinweis bei Grafik-Ausfall, „Esc Menü“ beim Aufstellen) kommen in die nächste Runde.
– **Ergebnis:** voller Playtest 152/152 grün; Esc-Matrix im echten Chrome grün.

## Runde 6 – 2026-12-06 21:00 – v0.57.0 (Steam 1.0, Teil 1)
Auftrag: „bau das spiel fertig, das es einen anfang ein endde immer interressant bleibt und genau so bei steam veröffentlicht werden kann …“. Fragen am Anfang beantwortet (Wunschprofil Paket 23), dann 5 Bauer parallel (Kursdaten, Sim/Story, UI/Erklären, Welt/Pakete, Steam/Sprachen).
– **Kursdaten:** Coin Metrics (nicht kommerziell) raus. Mt.Gox-Archiv 2010-07-18 bis 2011-12-31, Bitstamp ab 2012-01-01, Difficulty aus der Blockchain; Bau-Skript mit Prüfsummen. Spitzen jetzt 1.132 $ (2013), 19.190 $ (2017), 67.560 $ (2021)
– **Ertrag nach echter Difficulty** statt der geschätzten Hashrate: 2011/2013 rund 20–25 % weniger, Ende 2017 rund 16 % weniger, 2021/2024 etwas mehr; ASIC-Preise folgen demselben Hashpreis
– ICO und Papierkram raus (alte Spielstände migriert), ASIC-Hinweis erst ab dem ersten ASIC im Handel, „Entspannt“ ohne Coin-Bonus (mehr Startgeld, Strom −25 %, Teile −10 %, weniger Pech)
– Neu: 23 Aufträge von Leuten für ruhige Phasen, Tipps beim ersten Mal (abschaltbar), Hilfe und HUD-Tooltips, Pakete tragen (E aufheben, Q abstellen), Fjordhalle nach Fläche
– Steam: EA-Hinweis raus, Store-Text 1.0 (9,99 €), Erfolge über Steamworks, Store-Bilder-Pipeline, Release-Checkliste, Trailer-Skript
– Sprachen: Grundlage `src/i18n/` mit 8 Sprachen, Regeln `docs/i18n.md`, Werkzeug `scripts/i18n/extract.mjs`; Texte folgen
Neue Prüfungen: 17 Szenarien (jetzt 151, alle grün). Offen für 1.0: 14 „Bald“-Fähigkeiten (Runde 6b), alle Texte übersetzen (Runde 7/8), Schriften für Kyrillisch und Chinesisch, Abschluss-Durchlauf.

## Runde 5 – 2026-12-06 10:16 – v0.56.1 (feste Abgleiche, zum ersten Mal)
Geprüft: nur die neuen festen Abgleiche aus Schritt 1b – Wunsch-Abgleich (56 wörtliche Sätze, 23 im Spiel) und Ansichten-Abgleich (alle Paare aus `vergleiche.md`, Werte im selben Moment abgeschrieben).
– Ertrag einer Grafikkarte: Shop, Inspektor und Sprung-Zahl zeigen jetzt dieselbe Zahl (eine Rechnung `Game.revenueNow`, wie die echte Gutschrift); die Gewinn-Zeile in HUD und Bude nimmt denselben Ertrag wie „+x BTC/Tag“
– Dock zählte „Handy 5“, Handy und PC „4“ – jetzt überall gleich; „Klicken zum Spielen“ steht nicht mehr über einem frisch geöffneten Fenster; ausgegrautes „English (bald)“ ausgeblendet
– Feste Wunsch-Liste `docs/loop/wunsch-liste.md` (der Skill verwies auf einen Abschnitt, den es nicht gab)
– Geparkt als Fragen: Shop-Angebote im Fähigkeiten-Baum, „Autotuning −10 % Strom“. Backlog: Englisch, vier Dollar-Formatierer, Kleinkram aus dem Abgleich
Neue Prüfungen: `ansicht-ertrag-gleich`, Hinweis-Fall in `echt-esc-matrix` (jetzt 134 Szenarien, alle grün).

## Runde 4 – 2026-12-06 09:38 – v0.56.0
Geprüft: Erste Stunde, Story & Ziele, Welt-Logik, Texte & Namen, Menüs & Bedienung (5 Tester mit eigenem Spiel über `drive.mjs`) · dazu zwei Meldungen des Auftraggebers mit Bildern (3D-Monitor, Esc).
– **Auftraggeber 1, Monitor:** Der 3D-Monitor zeigt jetzt dasselbe wie der Browser im Sitzen (gleiche Reiter, Seite, Zahlen, Farben) statt einer Bastel-Ansicht mit Konsole
– **Auftraggeber 2, Esc:** Esc im PC-Fenster pausierte, statt zu schließen. Ursache: Fenster bei gefangener Maus, echtes Chrome schluckt dann das Esc. Jetzt fest: Fenster offen ⇒ Maus frei; Karten ohne Fenster (Morgenkarte) schließen beim Freigeben der Maus zuerst
– **Allgemein statt Einzelfall:** Der Playtest bildet Chromes Mausfang nach (statt ihn abzuschalten), `echt-esc-matrix` sammelt alle Fenster selbst ein (Tastenliste, Inspektor je Ding, alles im Raum) und hat einen Wächter gegen „Pause hinter offenem Fenster“. Gegenprobe: Ohne die Reparatur wird er rot. Feste Abgleiche jede Runde im Skill (wörtliche Wünsche, dasselbe Ding an zwei Stellen, echter Browser) und Lücken-Regel, `docs/loop/vergleiche.md`. Erster Fund danach: Morgenkarte (behoben), drei verschiedene Ertragszahlen für dieselbe Karte (Backlog)
– Story & Geld: Zwangsverkäufe zählen nicht mehr als „eigener Verkauf“, Schwer-Stichtage fest, Boni nach dem Sieg, Deniz nicht doppelt Teilhaber, Kral nicht doppelt, Bank siezt
– Menüs & erste Stunde: weggedrücktes Ereignis bleibt als Pille unterm Ziel, Reiter „Spiel“ in den Einstellungen, Klassenkarte wartet hinter Pause, Live-Werte beim laufenden Speicherplatz, „· Miete“ am Minus, Marker vom Flur
– Welt: Kabeltrassen unter der Decke (keine Kabel mehr über den Laufweg), Doppelboden im RZ, Kabel an Tower, Rahmen, Lüftern und Klima, Sicherung macht auch tagsüber dunkel, Notausgang-Schild mit Notlicht, gelbe LEDs bei pausierten Geräten, weniger Status-Symbole im RZ, Fjord-Schnee erst ab November
Neue Prüfungen: 12 Szenarien (jetzt 133, alle grün, Mausfang wie in echtem Chrome).

## Runde 3 – 2026-12-06 07:00 – v0.55.0
Geprüft: Leistung & Technik (Messungen im vollen RZ, Bundle, Speicher), Spielgefühl (erste Stunde, Erfolge, Rückmeldungen), Balance & Tempo (Langlauf: 28 Läufe 2010–2024, dazu Nachlauf nach den Fixes), Vergleich mit beliebten Tycoon-Spielen · Gefunden: rund 65 (P0 1, P1 etwa 8, P2 etwa 30, Rest P3/Ideen) · Verbessert (5 Fixer parallel, nach Dateien getrennt, dazu Nacharbeiten):
– P0 weg: Nach einer Pleite bleiben die drei besten Miner samt billigstem Standort (Pfändungsschutz), Limit-Orders lösen sich bei Rechnung, Bank und Insolvenz auf
– Sackgassen: Papa regelt den Keller ab Juni 2011, Gründerkredit der Bank ab Sommer 2015, wenn die 25.000 $ für die GmbH fehlen (ablehnbar, Zinsen offen genannt)
– Spielgefühl: kurzes Hochfahren statt „Miner startet …“, erste Grafikkarte wird gefeiert („41× so schnell!“), Erfolge sofort, Morgenkarte nach dem Schlafen, Sicherung mit Flackern, Notlicht und „Klack“
– „Schwer“ trifft jetzt auch Halter; neue Zwischenziele (FPGA, Cold-Wallet vor der GoxBank, erstes Rack, Firmware, Vermögensstufen, China-Bann)
– Leistung: volles RZ 3.610 → 701 Draw-Calls, Standortwechsel ohne Einfrieren, erster Shop-Klick 718 → 12 ms, kein GPU-Leck
– Technik: Build in drei Teilen, Schriften lokal, Langlauf als Werkzeug (`npm run sim`), Fahrer klickt die richtigen Knöpfe
Neue Prüfungen: 44 Szenarien (jetzt 121, alle grün). Offen geblieben: Spieler, die ASICs spät kaufen, kommen 2015 ohne Einkommen kaum an Halle und GmbH (Backlog „Offen“). Sechs Fragebögen an den Auftraggeber.

## Runde 2 – 2026-12-06 04:40 – v0.54.0
Geprüft: Bauen & Inspektor, Shop & Pakete, Umzüge & Standorte, Fähigkeiten & Mini-Spiele, Börse & Kurse (3 Tester mit eigenem Spiel über `drive.mjs`), Geld & Alltag (Langlauf-Simulation in Node: 28 Läufe, 7 Strategien × 4 Schwierigkeiten, 2010–2024) · Gefunden: rund 90 (P0 1, P1 etwa 12, P2 etwa 40, Rest P3/Ideen) · Verbessert (4 Fixer parallel, nach Dateien getrennt, dazu eigene Fixes):
– P0-Sackgasse in Kapitel 1/2 weg (Papa hilft, wenn sonst nichts mehr geht); ignorierte Mahnung zahlt mit Coins statt Strom zu sperren; keine Aufschub-Schleife bei der Bank; Notverkauf nur so viel wie nötig
– kein Teleport im Haus über Karte und Tür-Dialog; Türzug an Wohnungstür und NOC-Glastür; unsichtbare Kellerteile nicht mehr greifbar
– Börse: Limit-Orders zählen zum Vermögen und gehen in der Pleite mit unter, Chart mit echten Spitzen, Achsen, Limit-Linie, Gebühr in Prozent, verständliche Optionen
– Bauen: Ziel zählt PCs erst mit System, Kontingent-Meldung, Installer erst mit Board, „Kein Strom“ im Inspektor, Platzier-Grund am roten Geist, Lizenz im Konfigurator, Miner mit Kabel, Paketgröße nach Inhalt
– Standorte und Ziele: Miete im Tür-Dialog, Marker passt zur Ziel-Zeile, neue Zwischenziele für Werkstatt- und RZ-Wartezeiten, gebrauchter Robi von Deniz, Schlagzeilen passend zu den Tageskursen
Neue Prüfungen: 36 Szenarien (jetzt 77, alle grün). Langlauf-Skript liegt als Entwurf in `scripts/sim/`. Drei Fragen an den Auftraggeber (Ertrag nach Difficulty, Altcoin-Tageskurse, Zimmer über dem Laden).

## Runde 1b – 2026-12-06 02:15 – v0.53.1 (Sofort-Fix)
Zweiter Blick auf Runde 1 fand eine Regression (P0): „Perlenhochzeit“ am zweiten Spieltag, Lötkolben ohne Namen – Code war hinter Kommentare gerutscht. Behoben, neue Quelltext-Prüfung im Playtest. Übrige Funde des zweiten Blicks (Notverkauf der Grafikkarte, Ziel „Zweiten PC bauen“ verschwindet, Hängen an der Wohnungstür u. a.) gehen in Runde 2.

## Runde 1 – 2026-12-06 02:02 – v0.53.0
Geprüft: Erste Stunde, Story & Ziele, Welt-Logik, Texte & Namen, Menüs & Bedienung (5 Tester, je mit eigenem Spiel über `drive.mjs`) · Gefunden: rund 130 (P0 1, P1 etwa 20, P2 etwa 60, Rest P3/Ideen) · Verbessert (4 Fixer parallel, nach Dateien getrennt):
– Papa-Sackgasse weg, Hindernisse ersetzen die Ziel-Zeile, Ziel-Zeile nie leer, Wartezeilen mit richtigem Datum, kein Kral-Angebot nach dem Sieg
– Schwierigkeit „Entspannt / Normal / Schwer“, viele Namen und Texte kürzer und einheitlich, Tasten in Texten nach Belegung
– Steckdosenleiste an der Wanddose mit Kabeln, Heizkörper als Sperrfläche, 15 weitere Welt-Logik-Fehler, kein Hängenbleiben an Kanten
– Uhr im HUD, „Pausiert“-Schild, Esc und Tasten bei Fokus auf Reglern, Esc beim Aufstellen, Beenden-Knopf, Lektionskarten nur mit echter Taste, Monitor-Meldungen verdecken nichts
– Kleine Coin-Beträge im HUD als „0,000000768“ statt „7,68e-7“
– Playtest: 21 → 38 Szenarien (neu: `scenarios-welt.mjs`, `scenarios-ui.mjs`); Werkzeug-Fehler behoben (Mausfang nach Neuladen, Platzwahl bei „Neues Spiel“, Messfehler „leere Ziel-Zeile“)
Offen/geparkt: 15 Punkte unter „Offen“ (meist P3), 1 Frage unter „Wartet auf Auftraggeber“ (10 % Coin-Bonus im Leicht-Modus vs. echte Daten).

## Runde 0 – 2026-12-05 – Einrichtung (v0.52.1)
Eingerichtet: Skills `/hashwerk-loop` und `/hashwerk-spielen`, Playtest (`scripts/playtest/playtest.mjs`, 8 Szenarien), Fahrer zum freien Spielen (`scripts/playtest/drive.mjs`), Test-Haken (`src/testhooks.js`), Game-Dev-Skills (siehe `.claude/skills/QUELLEN.md`). Erste Funde stehen im Backlog unter „Offen“.
