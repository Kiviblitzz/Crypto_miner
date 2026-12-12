# Für mich – Umbau am 10.12.2026

Start 11:37 Uhr am 10.12. Branch `umbau`. Seit dem 12.12. ist der Stand auf `main` gepusht. Der Stand vor dem Umbau hat den Git-Tag `vor-umbau` (Commit 35d1307), damit lässt sich alles zurückdrehen.

## Das brauche ich von dir

1. **Blender-Installation:** erledigt. Blender 5.3.1 liegt unter `C:\Program Files\Blender Foundation\Blender 5.3\`.
2. **Blender-MCP einschalten** (erst wenn Blender installiert ist), siehe Abschnitt „Werkzeuge“.
3. **Vier Fragen zum Umfang** stehen am Ende unter „Offene Fragen“. Ich habe für jede die empfohlene Antwort gebaut.
4. **Bildzeit sauber messen (Nacht 10./11.12.):** Mit offenem Chrome schwankt die Messung um 2 bis 4 ms, das ist mehr als der gesuchte Unterschied. Sag mir Bescheid, wenn Chrome und andere Grafik-Programme zu sind, dann messe ich Halle und Rechenzentrum bei 2560×1440 auf Ultra noch einmal. Liegt das Rechenzentrum dann über 16,7 ms, nehme ich dort Licht oder Effekte zurück.

## 3D-Neubau (12.12.), auf deinen Wunsch abgebrochen und auf `main` gepusht

**Modell:** Astra 6.3 gibt es für dein Konto nicht („not supported when using Codex with a ChatGPT account“). Alle 3D-Arbeiten hat Astra 6.2 gemacht.

**Drin (Commit 07c8cf1, auf `main`):**
- Blender-Grundlage: weiche Kanten und eingebackene Verschattung für jedes Modell, neuer Formen-Baukasten.
- Alle 107 Modelle neu gebaut (16,4 MB, Budget 25 MB). Vorschauen: `playtest-out/modelle-neu/`.
- Alle sechs Standorte, die Außenwelt und der Geräte-Aufbau (Kabel, Hände, Betriebseffekte) neu.
- Leistungskern: Laden hinter der Blende, teure Pässe auf einzelne Bilder verteilt, Messung über `world.perf()`.

**Geprüft:** 764 Node-Tests grün. Bildzeit auf der RX 6800 bei 2560×1440, Ultra (GPU-Median vorher → nachher): Wohnung 4,75 → 4,75 ms, Keller 4,03 → 4,13, Werkstatt 3,61 → 3,99, Halle 3,98 → 5,45, RZ 3,97 → 4,31, Fjord 4,01 → 4,39, Halle mit 600 S19 7,24 → 8,27, Fjord mit 3.000 S19 7,59 → 7,81. Draw-Calls: Wohnung 694 → 411, Keller 363 → 178.

**Offen (bekannte Fehler im gepushten Stand):**
1. Nahe Geräte in großen Farmen sind ab der zweiten Reihe grobe Klötze (Detailstufe hängt an der Stückzahl statt an der Entfernung).
2. Halle und Fjord haben einzelne langsame Bilder: Halle mit 600 S19 P95 19,2 ms (vorher 10,2), leere Halle 11,1 (vorher 5,3). Ursache nicht gefunden, die CPU ist es nicht.
3. Kleine Farmen über 400 Draw-Calls: Keller mit 16 S19 494, Werkstatt mit 40 S19 583, Halle mit 40 S19 523.
4. Szenarien rot: `raum-deko-budget`, `fjord-panorama`, `deniz-abstand`, `welt-nacht` (die letzten zwei brechen mit „Cannot read properties of null (reading 'children')“ ab). Vom Volllauf sind nur 165 von 278 Szenarien gelaufen.
5. Optik: RZ weiß in weiß, zu viele Deckenstangen in Fjord und RZ, Kellerwand geht rund in die Decke über, Monitor und Steckerleiste noch nicht aus den neuen Modellen.
6. Das gepackte Programm ist mit dem Neubau weder gebaut noch gemessen.

**Abgebrochene Nacharbeit:** Drei Worker waren an den Punkten 1 bis 5, als du gestoppt hast. Ihr halber Stand liegt lokal im Zweig `nacharbeit-unfertig` (13 Node-Tests rot, nicht gepusht, nicht benutzen). Die Briefe dazu: `70-leistung-nah.md`, `71-raeume-nach.md`, `72-modelle-nach.md` im Scratchpad-Ordner `harness`.

## Geführter Anfang (12.12.)

Auslöser: „Das ganze Spiel fühlt sich sehr planlos an … man checkt das mit dem Vorspulen nicht, man checkt das mit dem Brief nicht.“

**Vorbilder.** Egg Inc., Idle Miner Tycoon, AdVenture Capitalist: immer genau ein Auftrag, die eine Taste dazu, kleine Belohnung. Supermarket Simulator, PC Building Simulator, House Flipper: Auftragskarte mit Tätigkeit, Ort und Taste, das Ziel leuchtet in der Welt. Die Spielebeispiele stammen aus meinem Wissen; zwei Websuchen brachten nur allgemeine Tutorial-Ratschläge.

**Was jetzt anders ist.**
- Startkarte vor dem Aufwachen: zwei Sätze, worum es geht, dazu die Steuerung (W A S D, Maus, E, Auftrag oben links).
- „Erste Schritte“: 18 Aufträge vom Umsehen bis zum ersten Bitcoin-Verkauf, als Karte oben links mit Fortschritt (n/18). Zeile 1 sagt, was zu tun ist und wo, Zeile 2 die Taste oder den Klick. Ist ein Fenster offen, nennt Zeile 2 den Knopf darin, und genau dieser Knopf pulst.
- In der Welt steht am Ziel eine orange Lichtsäule mit Ring. Das Schild am Ziel zeigt Meter bis zum Ziel und einen Pfeil hoch/runter, wenn es auf einer anderen Etage liegt. Im Treppenhaus hängen Wegweiser („Keller ↓“, „Wohnung ↑“), an der Wohnungstür das Namensschild „Brandt“.
- Vorspulen: eine Taste (Leertaste). Der Auftrag sagt, worauf gewartet wird („bis das Paket kommt (morgen früh)“), oben läuft ein Band mit „Leertaste Stopp“, und das Spiel hält von selbst an, wenn das Ziel erreicht ist. Neben der Uhr sitzt dauerhaft Pause · Normal · Vorspulen.
- Das Paket steht aufrecht auf der Fußmatte vor der Wohnungstür statt flach bei den Briefkästen.
- Erste Fähigkeit: Der Auftrag nennt den Knoten beim Namen („Luftstrom und Fensterabluft“), im Baum ist er umrandet.
- Abschluss: eine Karte „Hallo Welt · Erste Schritte geschafft · +25 Erfahrung“, danach geht es mit „Zweiten PC bauen“ weiter.

**Wer hat was gemacht.** Astra (xhigh): Vorspulen, Ablauf der 18 Schritte, Auftragskarte, Marker, Zeitsteuerung, drei Runden Nachschliff. Sol: Lichtsäule, Zielhilfe, Paket auf der Fußmatte, Schilder, Türwegpunkte, Browser-Szenarien. Sonnet: drei Blindtests (einer vor dem Umbau, zwei danach). Ich: Plan, Briefs, Prüfung, sechs Einzeiler beim Zusammenführen.

**Geprüft.**
- Node-Tests: 609 bestanden, 0 fehlgeschlagen, 4 übersprungen (von mir gelaufen).
- Blindtest vor dem Umbau: Tester kam zum ersten Verkauf, verstand aber Vorspulen, Briefe und Wege nicht (rund 165 Schritte).
- Blindtest 2 (nach dem Umbau): ohne Abkürzung bis zum ersten Verkauf in rund 135 Schritten; rund 60 davon auf dem Rückweg aus dem Keller verloren.
- Blindtest 3 (nach dem Nachschliff): 109 Schritte, Rückweg aus dem Keller 11 bis 13 Schritte. Als gut bewertet: Startkarte, Bestellen, Fähigkeiten, Handgriff im Fenster, Abschlusskarte, Vorspulen.
- Selbst im Spiel gesehen (1920×1080 und 1366×768): Startkarte, Auftragskarte, Brief mit Lichtsäule, Wegweiser „↓ Keller 20 m“, Nachricht am PC, Vorspulen mit Band und einzeiliger Zeitsteuerung.
- Browser-Szenarien: 278 von 278 ohne Fehler (voller Lauf auf dem Endstand, von mir gelaufen). Zwei Läufe davor: 264, dann 275; die roten Prüfungen erwarteten alte Zieltexte oder waren echte Layoutfehler (Dock über der Datumstafel, Börsen-Rahmen 32 px zu tief), beides behoben.

**Nicht geprüft / offen.**
- Die Runde nach dem dritten Blindtest (Zeitsteuerung, Ortsangaben, Meter, Schildabstand) hat kein vierter Blindtester mehr gespielt. Zeitsteuerung und Warteauftrag habe ich selbst angesehen, die übrigen Punkte sind nur durch Node-Tests belegt.
- Brief und Papas Umschlag liegen nah beieinander; wer nicht genau zielt, erwischt zuerst den Umschlag. Das Spiel kommt damit klar (Reihenfolge egal), es sieht nur kurz verwirrend aus.
- Im Keller kann man in ein fremdes Abteil („1. OG re.“) laufen; der Marker führt wieder heraus.
- Die Treppe vom Wohnungsabsatz nach oben endet auf einem Podest (Sackgasse).
- Esc im Fähigkeitenbaum schließt zuerst die Knoten-Karte, dann den Baum. Das ist die Esc-Regel (ein Ding pro Druck), fühlt sich dort aber wie ein Hänger an.
- Desktop-Version: Im gebauten Programm starten Titelbild, Startkarte und der erste Auftrag ohne Fehler (per Skript geprüft, `playtest-out/desktop-anfang.mjs`); weiter habe ich dort nicht gespielt. Bildzeit im Zimmer bei 1600×900: Median 17,7 ms – gemessen, während dein Spiel nebenher lief, also keine saubere Messung.

**Programm.** Beim Bauen lief HASHWERK noch (seit 9:55 Uhr), der Ordner `release/HASHWERK-win32-x64` war gesperrt. Die neue Version liegt deshalb in `release/_neu/HASHWERK-win32-x64`, und die Desktop-Verknüpfung zeigt jetzt dorthin. Erst das alte Spiel schließen, dann über die Verknüpfung starten (sonst holt Windows nur das alte Fenster nach vorn). Beim nächsten Bau ohne laufendes Spiel kommt alles wieder nach `release/HASHWERK-win32-x64`, und `release/_neu` kann weg.

## Spiel als eigenes Programm (11.12., 23:10 Uhr)

Du wolltest das Spiel nicht im Browser, sondern als eigenes Programm wie bei Steam. Das gibt es jetzt:

- **Starten:** Verknüpfung „HASHWERK“ auf dem Desktop. Sie zeigt auf `release/HASHWERK-win32-x64/HASHWERK.exe` (Electron, 377 MB, startet im Vollbild, F11 wechselt ins Fenster).
- **Neu bauen nach Änderungen:** `npm run desktop:build:win`. Die Verknüpfung bleibt gültig.
- **Spielstände:** liegen in `%APPDATA%\HASHWERK`, getrennt von denen im Browser.
- **Geprüft:** Programm gestartet, Titelmenü mit „Neues Spiel | Einstellungen | Beenden“, keine Fehler im Protokoll, WebGL läuft auf der RX 6800. Bildzeit im Titelmenü bei 1600×900: 17,5 ms (Median). Ein Spiel habe ich darin nicht durchgespielt.
- **Dabei behoben:** In der Programm-Version fehlte das Logo in Pause und HUD, weil ein Inline-Skript in `index.html` dort gesperrt ist. Der Code steht jetzt in `src/main.js`.
- **Offen:** Das Startprotokoll meldet „Compositing disabled_software“, obwohl WebGL auf der Grafikkarte läuft. Vermutlich wird der Status zu früh abgefragt; nicht geklärt. Das ZIP neben dem Ordner entsteht unter Git Bash nicht (`tar` versteht `C:` nicht), der Ordner reicht.

## Nacht vom 10. auf den 11.12. (22:45 bis 03:50 Uhr)

Dein Auftrag: weiter bis morgen, alles komplett überarbeiten – auch die Chats, die ganze Ansicht und alle Grafiken. Steht wörtlich in `docs/wunschprofil.md`, Paket 27. „Grafiken“ habe ich als beides gelesen: die 3D-Welt und die Bilder der Oberfläche (Symbole, Fensterrahmen, Karten).

**Runde 1 – neue Mechanik (fertig, committet, geprüft).** Der Spieler-Vertreter hat entschieden: nur ergänzen, nichts streichen.

| Was | Worker | Commit |
|---|---|---|
| Baum: Zeile „Wo“ im Tooltip, neue Knoten „Feilschen“ und „Limit-Kauf“ | Sol | `eae5576` |
| Shop: Abwärme und Last des Stromkreises im Konfigurator, Lindqvist-Kachel, „Geld wieder drin“ | Sol | `9dc35fe` |
| Aufträge: elf neue; geplatzter Auftrag = 60 Tage Funkstille | Sol | `f055a03` |
| Gebrauchtmarkt: Zustand, Staub, Verkäufer, einmal handeln | Astra | `9dc576f` |
| Börse: Limit-Kauf | Astra | `6f502bc` |
| Welt: acht Funde aus Spielerbericht 3 | Sol | `227d3be` |
| Sechs neue Browser-Tests dazu | Sol | `2a09a28` |

Geprüft: 392 Node-Tests grün, die sechs neuen Browser-Tests grün auf der Grafikkarte. Langlauf bis Ende 2016 über fünf Startwerte: Endvermögen im Mittel 2 bis 3 % niedriger, das liegt innerhalb der Streuung (±7 %).

**Runde 2 – 3D-Grafik (fertig, committet, im Browser abgenommen).** Ein Gutachter hat alle sechs Standorte gesichtet (`docs/grafik-runde2.md`, Vorher-Bilder in `playtest-drive/gfxad/`). Sechs Pakete (`fe34cad`): Licht und Bild (Astra), Flächen und Räume (Astra), Geräte in Betrieb (Astra), Figuren und Hände (Sol), alte Modelle (Sol), Außenwelt (Sol). Danach drei Nacharbeiten aus der Abnahme:

| Was | Worker | Commit |
|---|---|---|
| Kabel mit Durchhang, Nachtstimmung, Bodenspiegel in Halle/RZ aus, Fassade, Ziegel, Kellerbeton | Astra | `2084961` |
| Lichthöfe der Lichterkette, Hoflaterne, Monitorschein, Kabel-Abgänge | Sol | `219d1d0` |
| Feste Lichtplätze gegen nachgeladene Shader, Rack-Zählung, Trassenhalter im RZ | Astra | `efda261` |

Abnahme-Bilder: `playtest-drive/nach/`, `playtest-drive/nach3/` (im Hauptordner) und `C:\Users\Desktop\Hashwerk-b\playtest-drive\abn\`. Bildzeit bei 2560×1440 auf Ultra vor → nach den sechs Paketen: Halle 13,2 → 13,3 ms, RZ 15,3 → 14,1–15,0, Werkstatt 17,1 → 13,6, Fjord 12,7 → 12,5. Die 16,7 ms des Gutachters haben sich nicht bestätigt.

**Bildzeit nach den drei Nacharbeiten: nicht sauber messbar.** Um 01:50 Uhr lagen Halle und Rechenzentrum bei 2560×1440 auf Ultra im Median zwischen 13,6 und 20,3 ms – bei gleichem Stand schwankten die Werte um 2 bis 4 ms. Ein direkter Vergleich vor und nach den festen Lichtplätzen (zweimal abwechselnd) zeigt keinen belegbaren Unterschied: Halle im Mittel 14,7 gegen 15,6 ms, Rechenzentrum 15,2 gegen 18,2 ms, die Reihenfolge dreht sich zwischen den Durchgängen. Während der Messung lief dein Chrome mit und belegte etwa 10 % der Grafikkarte. Fest steht nur: Halle und Rechenzentrum liegen auf Ultra nah an deiner Grenze von 16,7 ms. Siehe „Das brauche ich von dir“, Punkt 4.

Bekannte Reste: ein schräger Kabelzug in der Werkstatt, die Werkbank-Ecke ist nachts grenzwertig dunkel, der Brief auf der Tastatur leuchtet nachts im Monitorschein sehr hell.

**Runde 3 – Oberfläche und Chats (gebaut, committet, dreimal im Browser nachgeprüft).** Entwurf „Werkstatt-Etikett“ in `docs/ui-look.md`: warme, deckende Flächen, cremefarbene Tastenkappen, Orange nur für die eine Hauptaktion, eigener Symbolsatz, keine Emoji.

| Was | Worker | Commit |
|---|---|---|
| Zerlegung der zwei großen Oberflächen-Dateien, ohne am Aussehen etwas zu ändern (83 Zustände im Browser verglichen: 0 Abweichungen) | Astra | `5e95873` |
| Farbwelt, Basis-Bausteine, 85 Symbole | Astra | `5741f99` |
| HUD, Dock, Ziele, Meldungen | Sol | `a316c73` |
| Shop, Konfigurator, Gebrauchtmarkt | Sol | `7e1b99b` |
| PC-Rahmen, Börse, Konto | Sol | `38322c4` |
| **Chats:** Angebote, Aufträge, Bank und Familie als Gespräch mit Antwortknöpfen; nichts öffnet sich mehr von selbst, stattdessen wartet eine Zeile unter dem Ziel (Taste `G`) | Astra | `16f8f33` |
| Fähigkeiten-Baum mit 56 eigenen Symbolen | Astra | `40cb990` |
| Inspektor, Sicherungskasten, Wärmebild, Meine Bude, Logbuch | Sol | `a0107d2` |
| Hauptmenü, Pause, Einstellungen, Speicherstände, Hilfe, Tipps | Sol | `424b9f5` |
| Nacharbeit nach der ersten Sichtprüfung (Datum, Tempoleiste, Baumgröße, Esc-Stufen, Symbole auf dem 3D-Monitor, alte Vorrang-Regeln im Fundament von 206 auf 6) | Astra, Sol | `ac1b94a` |
| Chats: Mahnungen als Gespräch mit Herrn Krause, Zähler und Toasts | Astra | `9de336c` |
| Ereignisse: Kommt ein Datums-Ereignis, während schon eine Entscheidung wartet, wird es bis zu 14 Tage vorgemerkt statt verschluckt; Mahn-Meldungen ohne Amtston | Sol | `78e1ba6` |
| 102 Browser-Szenarien an die neue Oberfläche angepasst | Sol | `cdb21c6` |
| Nacharbeit nach der zweiten Sichtprüfung (am PC liegt das HUD über dem Monitor statt darauf, Sicherungskasten mit Kippschaltern, Auswahllisten bleiben im Fenster, Baum ohne Anschnitt) | Astra, Sol | `decc047` |
| 21 rote Browser-Szenarien: echte Fehler im Spiel behoben (Chat-Absturz bei leeren Einträgen, Inspektor bei 1366×768 zu hoch, Kaufknöpfe zweizeilig, Fristablauf im Chat), veraltete Prüfungen angepasst | Astra, Sol | `0cc9dae`, `7acb5cb` |
| Nacharbeit nach der dritten Sichtprüfung (kompakte Teile-Karten, Coin-Liste einzeilig, Dock-Abstand, ein Pause-Zeichen, gemeinsamer Ungelesen-Zähler) | Sol | `47c2466` |

Sichtprüfung 1 (Bilder in `playtest-drive/ui6/` und `C:\Users\Desktop\Hashwerk-b\playtest-drive\hwchat7\`): alle sieben Pakete „bestanden mit Mängeln“, kein Blocker. Sichtprüfung 2 nach der ersten Nacharbeit (Bilder in `playtest-drive/ui9/`, 1920×1080, Stichproben bei 1366×768 und 2560×1440): Shop und Chats bestanden, in den übrigen Bereichen 33 von 38 gemeldeten Mängeln behoben, dazu zwei neue deutliche (Auswahlliste der Einstellungen ragte aus dem Fenster, am PC lagen Alarm und Geldtafel über dem Monitor). Beide gingen in `decc047`. Sichtprüfung 3 (Bilder in `playtest-drive/ui10/`, drei Auflösungen): Die Korrekturen stimmen. Neu gefunden und behoben: Die Teile-Karten im Shop waren durch die zweite Nacharbeit riesig geworden (`47c2466`; Ergebnis in `playtest-drive/n3/` angesehen).

Voller Browser-Lauf um 02:25 Uhr (Stand `cdb21c6`, echte Grafikkarte): 257 von 278 Szenarien grün. **Schlusslauf um 03:36 Uhr (Stand `7acb5cb`): 278 von 278 grün.** Danach kam nur noch `47c2466`; die 64 davon berührten Szenarien (Shop, Inspektor, HUD, Chats) liefen um 03:44 Uhr auf diesem Stand grün, die übrigen 214 nicht noch einmal. Node-Tests: 568 bestanden, 4 übersprungen, 0 rot.

**Offen aus dieser Nacht (klein, nichts davon blockiert das Spielen):**
- Aus `47c2466` habe ich nur die Shop-Karten selbst angesehen. Coin-Liste, Inspektor-Kopf, Dock-Abstand, Pause-Pille und Ungelesen-Zähler sind durch Szenarien und Node-Tests gedeckt, aber nicht mit eigenen Augen geprüft.
- Esc: Ein zweiter, schneller Esc-Druck innerhalb von 0,35 s wird verschluckt (`src/main.js`, Zeile 204). Ich habe das nachts nicht angefasst, weil die Esc-Logik heikel ist.
- Am PC steht im Börsen-Reiter links ein kurzer oranger Strich (Rest der eingefrorenen Monitor-Textur, `src/world/monitor.js`, Zeile 192).
- Im Inspektor sind „Verschieben“ und „Drehen“ bei kleinem Fenster nur Symbole mit Tooltip. Im Gebrauchtmarkt stehen Zustand, Staub und Alter als Symbol mit Wert, das Wort kommt erst im Tooltip.
- Kühlung-Karte: Die zweite Zeile beginnt mit einem Punkt („· verbraucht 45 W“).
- Die Mahnung von Herrn Krause enthält noch den Satz „Die Monatsabrechnung … ist nicht gedeckt“ (`src/data/bills.js`, Zeile 42) – klingt nach Amt.
- Grafik: ein schräges Kabel in der Werkstatt, dunkle Werkbank-Ecke bei Nacht, heller Buchstabe auf der Tastatur bei Nacht.

Langlauf-Simulation bis Ende 2016 (neun Läufe, drei Spielweisen): keine Funde, keine Abstürze.

**Unterwegs gefunden und behoben.** Fünf Browser-Szenarien waren seit Runde 1 und 2 rot, weil ich nach Runde 1 nur die sechs neuen hatte laufen lassen: Deniz’ Auftrag „Prospekt“ enthielt ein Papierkram-Wort (jetzt „Fotos fürs RZ“), drei Aufträgen fehlten Angaben, drei Ziele waren zu lang (`80da5c7`); dazu die drei Grafik-Szenarien oben (`efda261`).

## Zusammenfassung zum Abschluss (20:00 Uhr)

**Das Spiel ist spielbar, läuft auf deinem Rechner flüssig und die Tests sind grün.** Alles liegt auf dem Branch `umbau`, nichts ist gepusht. Mit dem Tag `vor-umbau` kommst du jederzeit zum alten Stand zurück.

### Vorher und nachher

![Wohnung, Keller, Werkstatt](img/umbau/vorher-nachher-1.jpg)

![Halle, Rechenzentrum, Fjord](img/umbau/vorher-nachher-2.jpg)

Einzelbilder: `docs/img/umbau/vorher/` und `docs/img/umbau/nachher/` (dort auch die bestückte Halle, das Wärmebild und die Wohnung in 2560×1440).

### Was neu ist

- **Farm-Betrieb neu gebaut.** Stromkreise mit Sicherungen und Überlast, Wärme, die sich im Raum verteilt und träge reagiert, Staub und Wartung, Auto-Betrieb mit Hitze-Pause bei 38 °C, Vorfälle mit Alarm, Wärmebild, neue Progression mit Tipps. Kurse, Story, Fähigkeiten-Baum, Börse und Shop sind geblieben (siehe „Offene Fragen“, Punkt 1).
- **Steuerung, Ton, Anzeige.** Neuer Figuren-Controller, Ton-Rückmeldungen, HUD ohne Überlappung, Anzeige wächst mit der Auflösung (Regler unter Einstellungen → Grafik).
- **Optik.** Neue Render-Kette mit Schatten, Umgebungsverdeckung, Bloom, Farbstimmung je Standort und PBR-Oberflächen. 107 eigene Blender-Modelle (alle selbst erstellt, Liste in `docs/assets.md`). Alle sechs Standorte sind eingerichtet, mit Blick nach draußen. Figuren mit Gesicht und Animation.
- **Stufe „Ultra“ (dein Wunsch von 17:20 Uhr).** Weiche Schatten, Boden-Spiegelungen, Dunst mit Lichtstrahlen, Laufspuren und Schmutz, Lichtschein der Geräte, Hitzeflimmern. Auf deiner RX 6800 bei 2560×1440 braucht das langsamste Bild 8,8 ms im Mittel (rund 110 Bilder je Sekunde, gemessen unter Last im vollen Testlauf). „Automatisch“ wählt Ultra und fällt auf „Hoch“ zurück, falls die 60 nicht gehalten werden.
- **Große Farmen.** 3.000 Miner im Fjord brauchten vorher 40,9 ms je Bild, jetzt 2 bis 8 ms.

### Geprüft (19:20 Uhr)

- Voller Browser-Lauf auf der Grafikkarte: **alle 262 Szenarien grün.**
- **350 Node-Tests grün**, 4 bewusst übersprungen (gehören zur zurückgenommenen Tagesabrechnung, siehe unten).
- Balance-Langlauf bis 2016: Endvermögen exakt wie vor der Grafik-Runde (913.518 $ und 938.717 $), keine schweren Funde.
- Desktop-Fassung (Electron) startet ohne Fehler.

### Was installiert wurde

- `bpy` 5.3.1 (Blender als Python-Modul, PyPI) in `tools/blender/.venv`, dazu Python 3.13 über uv.
- `mcp-for-blender` 2.5.2 (PyPI), eingetragen in `.mcp.json`.
- Die Electron-Programmdatei wurde beim Desktop-Test nachgeladen (das Paket stand schon in `package.json`).
- Blender 5.3.1 über winget: installiert (`C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`, um 20:00 Uhr nachgesehen). Die Modelle dieses Tages sind trotzdem alle mit dem Python-Modul gebaut.
- Nach deiner Nachricht von 17:20 Uhr habe ich nichts Neues installiert: Ein „100-mal schnelleres“ Blender habe ich nicht gefunden, hier läuft schon die neueste Fassung.

### Was offen ist

1. Die vier Fragen zum Umfang unter „Offene Fragen“.
2. Das Blender-MCP-Add-on im Blender-Fenster einschalten (siehe „Das brauche ich von dir“). Blender selbst ist inzwischen installiert.
3. Zurückgenommene Korrektur der Tagesabrechnung: stillstehende Geräte bekommen am Ereignistag noch Ertrag. Die Korrektur verschiebt die Balance um 7 bis 17 %, deshalb entscheidest du.
4. Der Ton ist nur per Test geprüft, nicht angehört. Die Bildrate ist per Skript gemessen, nicht von Hand im Spiel.
5. Über dem Shop-Fenster bleibt ein Streifen frei (bei 2560×1440 rund 220 Pixel). Er ist für Alarm und Meldungen reserviert, damit das Fenster nicht springt. Dadurch ist die zweite Kartenreihe angeschnitten und man scrollt. Geschmackssache, nicht geändert. (Das durchsichtige Shop-Bild von vorhin war nur mitten in der Einblendung aufgenommen, danach ist das Fenster deckend.)
6. Die dritte Runde des kritischen Spielers (19:25–19:33 Uhr, Endstand) hat 14 Funde gemeldet, keiner schwer, keiner behoben. Die wichtigsten: Auf der Morgenkarte stehen „E weiter“ und „E Schlafen“ übereinander; die Karte schließt nach 14 Sekunden von selbst; in der Werkstatt ist das Rolltor auf Ultra dunkler als auf Hoch; in der Halle verdecken Träger und Kabelschienen zwei Schilder; im Keller und im Fjord enden Rohre offen. Ganzer Bericht: `playtest-out/vertreter-bericht-3.md`, Bilder in `playtest-drive/vertreter3/`.
7. Für die Desktop-Fassung habe ich die Sicherheitsregel für Inhalte (CSP) in `electron/main.cjs` um genau einen Eintrag erweitert: `'wasm-unsafe-eval'` bei `script-src`. Den braucht der Modell-Entpacker (WebAssembly). Fremde Skripte bleiben gesperrt. Commit `84aaea7`, bitte einmal durchsehen.
8. Der Keller ist auf Ultra bei Tag kühl und eher dunkel. Das ist Absicht (Stimmung), aber Geschmackssache.
9. Neben dem Projekt liegt seit 16:32 Uhr ein zweiter Arbeitsordner `C:\Users\Desktop\Hashwerk-b` (Branch `umbau-b`, Stand `84aaea7`, ohne Änderungen) und eine Datei `Hashwerk-b-npm.log`. Beides gehört zu einer zweiten Claude-Sitzung („Spielumbau: Optik und Mechaniken“), die sich um 20:00 Uhr bei mir gemeldet hat. Sie schreibt, du habest ihr um 16:29 Uhr aufgetragen, bis 21:00 Uhr weiterzumachen und alles zu überarbeiten, und sie nehme sich Fähigkeiten-Baum, Shop und PC-Bau, Börse sowie Jobs, Story und Ereignisse vor. Das ist ihre Angabe, ich kann sie nicht prüfen. Der Ordner hatte um 20:00 Uhr noch keine eigenen Commits und keine Änderungen. Ich habe ihn nicht angefasst.
10. Letzte Prüfung um 19:43 Uhr auf dem letzten Commit: 262 von 262 Browser-Szenarien, 350 Node-Tests, Langlauf unverändert.

## Nachtrag der zweiten Sitzung (20:00–21:00 Uhr)

Dieser Teil liegt **nur auf dem Branch `umbau-b`** (Ordner `C:\Users\Desktop\Hashwerk-b`), nicht auf `umbau`. Übernehmen geht mit einem Befehl im Projektordner:

```powershell
git merge --ff-only umbau-b
```

**Warum so wenig?** Du hast mir um 16:29 Uhr geschrieben, ich solle bis 21:00 Uhr weitermachen und alles überarbeiten. Um ca. 16:50 Uhr wurde meine Sitzung angehalten, weitergelaufen ist sie erst um 20:00 Uhr mit der Meldung der ersten Sitzung. Für Baum, Shop, Börse, Aufträge und Story blieb also eine Stunde statt viereinhalb. „Alles komplett überarbeitet“ ist das nicht.

**Was in der Stunde entstanden ist** (zwei Codex-Worker, von mir geprüft):

| Was | Worker | Geprüft |
|---|---|---|
| Börse: Handelsverlauf („Letzte Trades“ mit „seitdem ▲/▼“), eigene Käufe und Verkäufe als Marken im Chart, Halvings als Linie, Feld „Nächste Abrechnung“ mit Fehlbetrag | Astra | Diff gelesen, 13 Browser-Szenarien selbst laufen lassen, Bild angesehen |
| Morgenkarte: kein „E Schlafen“ mehr über „E weiter“; die Karte bleibt offen, bis du sie schließt | Sol | Diff gelesen, 11 Browser-Szenarien selbst laufen lassen |
| Tipp-Karte: Taste und Klammer brechen nicht mehr getrennt um | Sol | wie oben |
| Shop: drei Fehlmeldungen nennen jetzt den Grund statt „Bestellen ging nicht“ | Sol | wie oben, die Meldungen selbst nicht im Spiel ausgelöst |

![Börse mit Handelsverlauf, Halving-Linie und Abrechnungs-Feld](img/umbau/nachher/boerse-verlauf.png)

Das Bild ist nach unten gescrollt, damit der Verlauf zu sehen ist. Der Handelsverlauf schreibt nur mit. Bargeld, Gebühren und Erträge sind unverändert (eigener Node-Test `test/boerse-verlauf.test.mjs`). Der tägliche Auto-Verkauf steht nicht im Verlauf, sonst liefe er voll.

**Geprüft (21:03 Uhr, Commit `7a8991c`).** 354 Node-Tests grün, 4 übersprungen (dieselben wie vorher). Voller Browser-Lauf auf der Grafikkarte: 262 von 264 Szenarien grün. Rot waren `daten-r3-gruenderkredit` und `glb-budget` (Zeitüberschreitung); beide sind einzeln wiederholt grün. Während des vollen Laufs lief zeitweise der Balance-Langlauf mit und hat den Rechner ausgebremst, das ist die wahrscheinliche Ursache, belegt ist sie nicht. Den Langlauf habe ich abgebrochen, er ist für diesen Stand also **nicht** gelaufen. Im Spiel selbst angesehen habe ich nur das Bild oben.

**Sichtung für die große Überarbeitung.** Vier Helfer haben Shop, Baum, Börse und Aufträge im Code gesichtet. Die wichtigsten Schwächen, falls du das fortsetzen willst:

- **Shop und PC-Bau:** Der Konfigurator wählt schon das Beste vor, es gibt keine echte Entscheidung. Der Gebrauchtmarkt ist eine Liste ohne Ansehen oder Handeln. Herr Lindqvist ist als Großhändler angekündigt; ob seine Sammelangebote im Shop auftauchen, konnte der Helfer nicht finden.
- **Fähigkeiten-Baum:** Jeder Knoten ist eine reine Freischaltung, es gibt keine Wege, die sich ausschließen. Der Tooltip zeigt nur einen Satz, Zahlen und Beschreibung fehlen.
- **Börse:** Limit-Orders gehen nur zum Verkaufen, Beträge nur in 25/50/100 %.
- **Aufträge und Story:** 22 Aufträge für sechs Kapitel, Scheitern kostet nichts. In den Wartephasen zwischen den Kapiteln passiert wenig.

Das sind Befunde aus dem Code, nicht aus dem Spielen.

## Phase 0 – Bestandsaufnahme

**Was ist das Spiel?** HASHWERK ist ein 3D-Krypto-Mining-Tycoon in Ego-Perspektive. Man startet im Oktober 2010 in einer Einzimmerwohnung und baut mit echten Kursen und echter Netz-Schwierigkeit bis zur Fjordhalle (60 MW) auf. Version 0.59.0.

**Stack**

| Teil | Technik |
|---|---|
| Grafik | Three.js 0.170 (WebGL), Postprocessing mit EffectComposer (GTAO, Bloom, Outline, eigener Farb-Shader) |
| Sprache | JavaScript (ES-Module), kein Framework, UI ist DOM/CSS über dem Canvas |
| Build | Vite 6, Ein-Datei-Build `play/HASHWERK.html`, Desktop-Hülle Electron 45 |
| Simulation | eine Klasse `Game` (`src/sim/game.js`, 2.550 Zeilen) plus Mixins, läuft auch in Node |
| Ton | 100 % WebAudio-Synthese, keine Dateien |
| Assets | alles prozedural im Code, keine Modelle oder Texturen als Dateien |
| Tests | 188 Playwright-Szenarien (`scripts/playtest/`, Software-Rendering, 35–40 min), Balance-Langlauf in Node (`scripts/sim/`), kein `npm test` |

**Starten:** `npm run dev`, dann http://localhost:5173. Tests: `node scripts/playtest/playtest.mjs`.

**Größte Schwächen**

Spielmechanik:
- Der Kern-Loop ist passiv: kaufen, aufstellen, vorspulen. Während geschürft wird, gibt es nichts zu tun.
- Jede Spannung löst sich von selbst auf. `autoLimit` schaltet Geräte ab, bevor die Sicherung fliegt oder es zu heiß wird.
- Hitze ist eine einzige Zahl pro Standort (`Umgebung + 12 × Wärme / Kühlung`). Wo ein Gerät steht und wohin es bläst, ist egal.
- Strom ist eine einzige Sicherung pro Standort.
- Ausfälle sind ein Würfel (0,09 % pro Tag) ohne Vorwarnung und ohne Gegenmittel außer Prozentfaktoren.
- Die Simulation rechnet nur am Tagesende. Nichts passiert „jetzt“.
- Die Steuerung ist steif: feste Laufgeschwindigkeit ohne Beschleunigung, kein Springen, kein Ducken.

Optik:
- Keine PBR-Detailkarten. Alle Flächen haben nur eine Farbtextur (128–512 px) und feste Rauheit, das wirkt wie Plastik.
- Nur die Sonne wirft Schatten, mit einer einzigen Schattenkarte ohne Kaskaden. Raumlampen leuchten, ohne Schatten zu werfen.
- Kein indirektes Licht, eine generische Umgebungs-Reflexion für alle Räume.
- Modelle bestehen aus Quadern und Zylindern, Figuren aus Primitiven, Bäume sind Kugeln, der Himmel ist ein Farbverlauf.
- Die niedrige Grafikstufe hat gar keine Nachbearbeitung, der Sprung zu „hoch“ ist groß.

Technik:
- `game.js`, `ui.js` und `world.js` sind je 2.000–2.500 Zeilen lang und mischen viele Zuständigkeiten.
- Die Tests laufen auf Grafikstufe „niedrig“ ohne Grafikkarte. Schatten und Nachbearbeitung sieht kaum ein Test.

**Vorher-Bilder:** `docs/img/umbau/vorher/` (Wohnung, Keller, Werkstatt, Halle, RZ, Fjord).

## Phase 1 – Werkzeuge

| Was | Quelle | Stand |
|---|---|---|
| Blender 5.3.1 | winget `BlenderFoundation.Blender` | installiert (um 20:00 Uhr nachgesehen) |
| `bpy` 5.3.1 (Blender als Python-Modul) | PyPI, Blender Foundation | installiert in `tools/blender/.venv` (nicht im Git), GLB-Export geprüft |
| Python 3.13 | uv | für `bpy` |
| Electron-Programmdatei | npm-Paket `electron` (stand schon in `package.json`), lädt beim ersten Start von GitHub nach | nachgeladen beim Desktop-Test um 15:35 Uhr, liegt in `node_modules` |
| Blender-MCP: `mcp-for-blender` 2.5.2 | PyPI (Repo ahujasid/blender-mcp) | Server in `.mcp.json` eingetragen und Start geprüft; Add-on wartet auf Blender |

**So schaltest du Blender und den MCP-Server ein (nur du kannst das):**

1. Die Windows-Rückfrage der Blender-Installation mit „Ja“ bestätigen. Falls das Fenster weg ist, in PowerShell neu starten:

```powershell
winget install --id BlenderFoundation.Blender --exact
```

2. Das Add-on in den Blender-Ordner kopieren:

```powershell
uvx mcp-for-blender install-addon
```

3. Blender öffnen, `Edit > Preferences > Add-ons`, „MCP for Blender“ anhaken. Dann in der 3D-Ansicht `N` drücken, Reiter „MCP for Blender“, „Start MCP Server“ klicken.
4. Claude Code in diesem Ordner neu starten und den Server `blender` aus `.mcp.json` zulassen. Die Datei liegt schon im Projekt (Start über `uvx mcp-for-blender`, Telemetrie aus).

Die Modell-Skripte brauchen das alles nicht. Sie laufen ohne Fenster mit:

```powershell
tools\blender\.venv\Scripts\python.exe tools\blender\build.py --all
```

**Warum `mcp-for-blender`?** Es ist die meistgenutzte Variante (38.000 Sterne, 27 offene Issues), die letzte Version ist vom 8.12.2026, und sie kommt von PyPI. Die offizielle Blender-Lab-Variante konnte ich nicht prüfen, die Seite `projects.blender.org` hat Abrufe abgelehnt (403). Die Telemetrie von `mcp-for-blender` schalte ich in der Konfiguration ab (`DISABLE_TELEMETRY=true`).

## Stand der Etappen (wird laufend ergänzt)

**Tests vor dem Umbau.** Der alte Stand (Tag `vor-umbau`) hatte 187 von 188 Browser-Tests grün. Rot war `gefuehl-hud-aufleuchten`, schon vor meinen Änderungen.

**Schnellere Tests.** Mit `PLAYTEST_GPU=1` laufen die Browser-Tests auf der echten Grafikkarte statt auf Software-Rendering. Der volle Lauf dauert damit rund 8 Minuten statt über einer Stunde. Ohne die Variable bleibt alles wie vorher.

**Welle 1** (jeder Worker an eigenen Dateien, Stand 17:30 Uhr):

| Brief | Worker | Stand |
|---|---|---|
| 01 Sim-Kern (Wärmefeld, Stromkreise, Zustand, Vorfälle) | Astra | fertig, geprüft: Node-Tests grün, Langlauf ohne P0/P1 |
| 01b Balance nacheichen | Astra | fertig, geprüft (siehe unten) |
| 02 Rendering (AgX, Schatten, PBR-Materialien, Nachbearbeitung) | Astra | fertig, geprüft: 7 von 8 Technik-Tests grün, Bilder angesehen |
| 02b Rendering nachbessern (Tageslicht, Metall, Muster auf Blech, Shader-Vorwärmen) | Astra | fertig, geprüft: 10 Technik-Tests grün, Vergleichsbilder angesehen |
| 03 Ego-Controller (Beschleunigung, Sprint, Ducken) | Astra | fertig, geprüft: 14 Node-Tests, 4 Browser-Tests grün |
| 03b Hängenbleiben an der Türzarge | Astra | fertig, geprüft: `welt-ecken` wieder grün |
| 04 Blender-Pipeline und erste 3 Modelle | Sol | fertig, geprüft: Modelle selbst neu gebaut, Vorschauen angesehen |
| 05 Ton (räumliche Geräte, Raumklang, Alarme) | Sol | fertig, geprüft: 5 Node-Tests, 2 Browser-Tests grün |
| 06 HUD- und Menü-Stil | Sol | fertig, geprüft: 12 Browser-Tests grün |
| 07 Technik-Modelle (23 Stück, zwei Worker) | Sol | fertig, geprüft: alle neu gebaut, Vorschauen angesehen |
| 08 Möbel-Modelle (26 Stück, zwei Worker) | Sol | fertig, geprüft: alle neu gebaut, Vorschauen angesehen |
| 09 Betriebs-Oberfläche (Alarmzeile, Sicherungskasten, Zustand) | Sol | fertig, geprüft: 8 Browser-Tests grün (eine zu strenge Textprüfung habe ich korrigiert) |
| 10 Figur mit Skelett und vier Animationen | Sol | fertig, geprüft: Vorschauen angesehen |
| 11 Betrieb in der Welt (Halten-E, Kasten im Raum, Wärmebild, Tragen) | Astra | fertig, geprüft: 12 Browser-Tests grün, selbst durchgespielt |
| 11b Sechs Befunde aus dem Durchspielen (Hauptanschluss im Kasten-Fenster, Wärmebild-Skala u. a.) | Sol | fertig, geprüft: 12 Browser-Tests grün |
| 12 Einbau der Modelle ins Spiel | Sol | fertig, geprüft: 4 Browser-Tests grün |
| 13 Modell-Nachtrag (Tower mit 3 Karten, Hydro-Container, Arcade, Robi, Neon) | Sol | fertig, geprüft: 8 Browser-Tests grün, Vorschauen angesehen |
| 14 Tipps und Hilfe für den neuen Betrieb | Sol | fertig, geprüft: 8 Browser-Tests grün |
| 15 Progression (Ast „Betrieb“, Lastwächter, Kaltgang-Vorhang, drei Bonusziele) | Astra | fertig, geprüft: 7 Browser-Tests grün, Langlauf ohne P0/P1 |
| 16 Ausstattungs-Modelle (32 Stück, zwei Worker) | Sol | fertig, geprüft: alle neu gebaut, Vorschauen angesehen |
| 17 Räume einrichten (alle sechs Standorte) | Sol | fertig, geprüft: Bilder angesehen, Budget je Standort 432–588 Draw-Calls |
| 18 Animierte Figuren im Spiel | Sol | fertig, geprüft: 8 Browser-Tests grün |
| 19 Figur mit Gesicht, Händen, Kleidung | Sol | fertig, geprüft: im Spiel angesehen |
| 20 Thermik spürbarer (Aufstellen, Vorhang, Abluft) | Astra | fertig, geprüft: Warmgang bringt 6–10 K, vier Vorhänge 4,7 K; Langlauf ohne Befund |
| 21/22 Vier rote Szenarien nach dem Einrichten | Sol | fertig, geprüft: alle wieder grün |
| 23–26 Funde des kritischen Spielers (15 Stück: Strom-Anzeige, Alarm, Geräte-Fenster, Baum, Tipps, Fjord-Dach, Vorhang, Überlappungen, Hitze-Rand) | Sol | fertig, geprüft: 60 Browser-Tests grün, Bilder angesehen |
| 27 Wärme-Trägheit (Raum heizt über Minuten auf) | Astra | fertig, geprüft: 214 Node-Tests grün, Langlauf unverändert |
| 28 Ladeanzeige beim Start | Sol | fertig, geprüft: 4 Browser-Tests grün |
| 29/30 Kabel in großen Räumen, Fjord-Drähte, Startblick | Sol | fertig, geprüft: 13 Browser-Tests grün, Bilder angesehen |
| 31 Große Farmen flüssig (gleiche Geräte werden gemeinsam gezeichnet) | Astra | fertig, geprüft: 3.000 Miner im Fjord 2,3 ms je Bild statt 40,9 ms |
| 31b Shader der neuen Zeichenart vorwärmen | Astra | fertig, geprüft: 6 Technik-Tests grün |
| 32 Temperatur mit Richtung („28 °C ↑“) | Sol | fertig, geprüft: 13 Browser-Tests grün |
| 33 Fjord-Panorama vor den Fenstern (neues Modell) | Sol | fertig, geprüft: 7 Browser-Tests grün, Bild angesehen |
| 34 Börsen-Fenster springt nicht mehr | Sol | fertig, geprüft: 6 Browser-Tests grün |
| 35 Trassen hängen an Profilen statt an Fäden, Fjord-Boden | Sol | fertig, geprüft: 11 Browser-Tests grün |
| 36 Auto-Betrieb: Geräte laufen erst an, Pause erst bei echten 38 °C | Astra | fertig, geprüft: 239 Node-Tests grün, Langlauf unverändert |
| 37a Funde der zweiten Spielrunde (Überlast-Warnung beim Aufstellen, HUD oben links, Geräte-Fenster, Shop) | Sol | fertig, geprüft: 30 von 32 Browser-Tests grün, Rest in Brief 38 |
| 37b Anzeige wächst mit der Auflösung (1080p ×1,4, 1440p ×1,9, Regler in den Einstellungen) | Sol | fertig, geprüft: 4 Browser-Tests grün, Bilder angesehen |
| 38 Hitze-Pause melden, Wärmebild mit festen Farben, Abzeichen, große Auflösung | Sol | fertig, geprüft: 30 Browser-Tests grün |
| 39 Optik-Funde (Bodenkabel, Rack-Lichter, Regal zeigt acht Geräte, Kellertür, Deniz) | Sol | fertig, geprüft: 21 Browser-Tests grün, Bilder angesehen |
| 40 Sim-Fehlerjagd (49 neue Randfall-Tests, sieben Fehler behoben) | Astra | fertig, geprüft; eine Korrektur nehme ich zurück (40b) |
| 40b Tagesabschluss zurück auf die geeichte Abrechnung, Absturz beim Tageswechsel | Astra | fertig, geprüft: Langlauf exakt auf den Referenzwerten, 5 Browser-Tests grün |
| 41 Grafik-Runde: Stufe „Ultra“, Schatten, Spiegelungen, Dunst, Oberflächen (dein Wunsch von 17:20 Uhr) | Astra | fertig, geprüft: 60-fps-Messung und 19 Browser-Tests grün, Bilder angesehen; den Dunst habe ich danach von 16 % auf 7 % gesenkt (war milchig) |
| 42 Räume reicher einrichten (alle sechs Standorte) | Sol | fertig, geprüft: 20 Browser-Tests grün, Bilder angesehen |
| 42b Zehn neue Modelle in die Räume stellen | Sol | fertig, geprüft: 19 Browser-Tests grün, Bilder angesehen |
| 42c Sieben weitere Modelle in die Räume stellen (Hofblick, Poster, Ventilator, Automat) | Sol | fertig, geprüft: 20 Browser-Tests grün, Bilder angesehen |
| 43 Zehn neue Modelle (Gabelstapler, Palettenregal, Fässer, Hof-Fassade u. a.) | Sol | fertig, geprüft: Manifest 100 GLBs, Vorschauen angesehen |
| 44 Sieben weitere Modelle (Gewerbehof-Panorama, Poster, Deckenventilator u. a.) | Sol | fertig, geprüft: Manifest 107 GLBs, Vorschauen angesehen |
| 45 Morgenkarte zeigt den wirklich gutgeschriebenen Nacht-Ertrag | Sol | fertig, geprüft: 8 Browser-Tests grün |

**Balance.** Die erste Fassung der neuen Simulation war viel zu hart: Der vorsichtige Test-Spieler kam nie in die Halle und endete mit Schulden. Ursache: Die Planung pausierte PCs wegen Hitze, die das Wärmefeld gar nicht anzeigte. Nach der Korrektur (Brief 01b) liegt der Langlauf wieder auf dem alten Niveau:

| Test-Spieler | Stand | Keller | Werkstatt | Halle | Rechenzentrum | Vermögen Ende 2016 |
|---|---|---|---|---|---|---|
| vorsichtig | vor dem Umbau | 29.12.2010 | 16.05.2011 | 01.06.2015 | 14.08.2015 | 609.719 $ |
| vorsichtig | jetzt | 29.12.2010 | 24.05.2011 | 01.06.2015 | 11.08.2015 | 914.093 $ |
| Halter | vor dem Umbau | 29.12.2010 | 08.07.2011 | 01.06.2015 | – | 1.057.522 $ |
| Halter | jetzt | 29.12.2010 | 15.07.2011 | 01.06.2015 | – | 937.989 $ |

**Eigene Sichtung des Renderings (hohe Stufe, echte Grafikkarte).** Werkstatt, Halle und Keller sehen deutlich besser aus als vorher. Mängel, die gerade behoben werden (Brief 02b): Wohnung am Tag zu dunkel, Rauschmuster auf Blech und Alu der neuen Modelle, Metall zu dunkel.

**Modelle.** 107 GLB-Dateien, zusammen rund 15 MB (Budget 25 MB), jede mit drei Detailstufen. Liste mit Dreiecken und Lizenz: `docs/assets.md`. Bilder: `docs/img/umbau/modelle/`.

**Commits.** `ddcf75c` Zwischenstand Welle 1, `0980007` Welle 2, `caeb9d1` Feinschliff nach den Spieler-Funden, `84aaea7` Feinschliff 2, `3d33923` Backlog (große Farmen, Auto-Betrieb, Anzeige-Skalierung), dazu der Abschluss-Commit der Grafik-Runde (alle nicht gepusht).

**Kritischer Spieler (14:40–14:53 Uhr).** Ein eigener Test-Spieler hat den Stand durchgespielt und 15 Funde gemeldet (Bericht: `playtest-out/vertreter-bericht.md`). Zwei waren wichtig (Knopf „Verkaufen“ abgeschnitten, zwei Fähigkeiten ohne Symbol), der Rest mittel bis klein. Alle 15 sind vergeben, 14 sind behoben und geprüft, „Wärme springt“ läuft noch.

**Desktop-Fassung (Electron), 15:35 Uhr.** Startet auf der RX 6800 in 2560×1440, Titelbild mit den neuen Modellen, keine Konsolenfehler. Dabei gefunden und behoben: Die Sicherheitsrichtlinie in `electron/main.cjs` hat das Entpacken der neuen Modelle blockiert (WebAssembly). Ich habe `script-src` um `'wasm-unsafe-eval'` ergänzt. Das erlaubt nur WebAssembly, kein `eval` von JavaScript. Bitte einmal drüberschauen, weil es eine Sicherheitseinstellung ist. Neuer Rauchtest: `npx vite build`, dann `node scripts/playtest/electron-rauch.mjs`.

**Voller Testlauf 14:37 Uhr.** 214 von 218 Browser-Szenarien grün, 177 Node-Tests grün. Die vier roten sind inzwischen behoben. Balance auch auf „entspannt“ und „schwer“ mit vier Test-Spielern geprüft: Kapiteltermine wenige Tage neben dem alten Spiel.


**Voller Testlauf 16:00 Uhr.** 235 von 236 Browser-Szenarien grün. Das eine rote (Börsen-Fenster sprang) ist behoben.

**Große Farmen (16:35 Uhr, RX 6800, hohe Stufe).** Vorher brauchte der Fjord mit 3.000 Minern 40,9 ms je Bild (rund 22 Bilder je Sekunde) und 2.939 Draw-Calls. Jetzt 2,3 ms. In der Nähe bleibt jedes Gerät ein Einzelmodell mit Lüfter und Leuchten, in der Ferne zeichnet das Spiel gleiche Geräte gemeinsam. Eigene Messung um 16:55 Uhr mit 7.200 Minern (mehr, als der Standort fasst): 4–5 ms je Bild, rund 500 Draw-Calls, 0,6 Mio Dreiecke. Das Budget (1.000 Draw-Calls, 1,5 Mio Dreiecke) hält.

**Kritischer Spieler, Runde 2 (16:10 Uhr).** Die Funde der ersten Runde sind behoben. 12 neue Funde (Bericht: `playtest-out/vertreter-bericht-2.md`), zwei davon wichtig: Miner schliefen im kalten Keller sofort mit „zu heiß“ ein, und beim Aufstellen warnte nichts vor Überlast. Beide sind behoben (Briefs 36 und 37a). Noch offen aus dieser Runde: Regal zeigt zwei Geräte bei acht Inhalt, Kellertür halb durchsichtig, keine Lichter im Rack des Rechenzentrums, Deniz steht beim Ankommen direkt vor der Kamera.

**Deine Nachrichten von 17:20 Uhr.** „Schöner, aber mindestens 60 Bilder je Sekunde auf deinem Rechner“: Seitdem läuft die Grafik-Runde (Briefs 41–43). Maßstab ist jetzt die RX 6800 bei 2560×1440, nicht mehr die GTX 1060 aus dem ersten Budget. „Neue Technik laden, wenn sie hilft, zum Beispiel das 100-mal schnellere Blender“: Ich habe gesucht und keine Blender-Fassung mit so einer Beschleunigung gefunden. Hier läuft bereits Blender 5.3.1 als Python-Modul, die neueste Fassung, die ich kenne. Ich habe deshalb nichts Neues installiert.

**Zurückgenommene Korrektur (17:30 Uhr).** Die Sim-Prüfung hat gefunden, dass stillstehende Geräte am Tag eines Ereignisses trotzdem Ertrag bekommen (abgerechnet wird nach dem Plan des Folgetags). Die Korrektur senkt das Endvermögen der Test-Spieler um 7 bis 17 % und brach drei Browser-Tests. Das Spiel ist auf die alte Abrechnung geeicht, deshalb bleibt sie vorerst. Entscheide du, ob das mit einer neuen Eichung korrigiert werden soll.

**Grafik-Runde, Ergebnis (18:25 Uhr, RX 6800, 2560×1440, Stufe „Ultra“).** Gemessen mit `tech-fps-ultra`, je Ansicht 180 Bilder ohne Bildraten-Bremse. Dein Mindestwert sind 16,6 ms je Bild (60 Bilder je Sekunde).

| Ansicht | Bildabstand im Mittel | langsamste 5 % | entspricht rund |
|---|---:|---:|---:|
| Wohnung | 3,6 ms | 5,5 ms | 280 fps |
| Keller | 4,1 ms | 5,9 ms | 240 fps |
| Werkstatt | 2,7 ms | 4,3 ms | 370 fps |
| Halle leer | 6,3 ms | 8,3 ms | 160 fps |
| Halle nachts mit 600 Minern | 7,6 ms | 8,8 ms | 130 fps |
| Rechenzentrum | 3,8 ms | 5,8 ms | 260 fps |
| Fjord leer | 5,6 ms | 6,6 ms | 180 fps |
| Fjord mit 3.000 Minern | 7,2 ms | 8,7 ms | 140 fps |

Neu auf „Ultra“: weiche Schatten von vier Lampen, Spiegelungen auf den Böden, leichter Dunst mit Lichtstrahlen, Schmutz und Laufspuren auf den Flächen, Lichtschein laufender Geräte, Hitzeflimmern am Auslass, schärferes Bild. „Automatisch“ startet auf deiner Karte mit Ultra und fällt auf „Hoch“ zurück, wenn die 60 nicht gehalten werden. Die Räume haben 17 neue Modelle bekommen (Gabelstapler, Palettenregal, Hof vor dem Wohnungsfenster, Gewerbehof vor Werkstatt und Halle, Poster, Deckenventilator, Automat, Lichtschächte im Keller u. a.).

**Fehlalarm um 18:35 Uhr.** Zwei Start-Tests hingen. Ursache war mein eigener Aufruf (Testlauf ohne Build in einem leeren Ordner), kein Spielfehler.

**Kritischer Spieler, Runde 3.** Der erste Versuch um 17:10 Uhr wurde durch deine Nachricht abgebrochen. Nachgeholt um 19:25 Uhr auf dem Endstand: Nichts steht im Weg, Türen und Sicherungskästen sind frei, keine Fehler in der Konsole, 14 kleinere Funde (siehe Zusammenfassung oben, Punkt 6). Hitzeflimmern, flackernde Schatten und das Anrempeln der neuen Modelle hat er nicht geprüft. Sein Hinweis, die Runde sei ohne echte Grafikkarte gelaufen, stimmt nicht: Das Werkzeug schrieb nur einen festen Text „SwiftShader“ hinter die Bildrate. Der Text ist korrigiert, die 60-fps-Messung lief nachweislich auf der RX 6800.

**Morgenkarte (19:08 Uhr).** Die Karte nach dem Schlafen las den Ertrag, bevor die Betriebsstunden der Nacht nachgerechnet waren, und zeigte in einem überlasteten Keller rund das Vierfache an. Behoben (Brief 45), neues Szenario `morgenkarte-ertrag`.

**Wackelnder Test `erste-stunde-ui` (19:10 Uhr).** Ursache gefunden: In den ersten acht Sekunden nach dem Laden kam nie der Hinweis „Neue Nachricht am PC“ (die Sperrzeit rechnete ab Null). Im Spiel fiel das kaum auf, im Test je nach Ladezeit. Eine Zeile in `src/ui/ui.js` korrigiert.

## Offene Fragen

Der Spieler-Vertreter hat den Entwurf gegen dein Wunschprofil geprüft. Es bricht keine Grundregel. „Alle Spielmechaniken neu“ habe ich so gelesen: Der Betrieb der Farm (Kühlung, Strom, Wartung, Steuerung) wird neu, echte Kurse, Story, Fähigkeiten-Baum, Börse und Shop bleiben. Das ist meine Deutung, nicht dein Wort.

1. **Umfang:** Nur Farm-Betrieb neu (gebaut) / auch Baum und Shop neu / wirklich alles neu?
2. **Putzen:** Erst selbst, ab der Werkstatt Robi (gebaut) / Robi von Anfang an / kein Staub?
3. **Vorspulen bei Vorfällen:** Bremst nur, wenn du selbst ran musst (gebaut) / bremst immer / läuft weiter?
4. **Alte Spielstände:** Mitnehmen mit 14 Tagen Schonfrist (gebaut) / ohne Schonfrist / neu anfangen?
