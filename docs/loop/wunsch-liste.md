# Wunsch-Liste: wörtliche Sätze des Auftraggebers und ihr Stand

Feste Liste für den Wunsch-Abgleich (Skill `hashwerk-loop`, Schritt 1b, Punkt 1). Jede Runde geht sie durch: Macht das Spiel genau das, was der Satz sagt? Neue wörtliche Sätze kommen unten dazu. Deutungen des Vertreters stehen nicht hier, sie stehen im Wunschprofil und gelten nur, solange sie keinem Satz hier widersprechen.

Urteile: **E** erfüllt · **T** teilweise · **N** nicht erfüllt · **D** Deutung weicht vom Wortlaut ab · **–** nicht geprüft · **P** Arbeitsweise (kein Spielverhalten). Ort = Zeile in `docs/wunschprofil.md`, Stand 06.12.2026 (v0.56.0, Runde 5).

| # | Zitat (gekürzt) | Ort | Urteil | Beleg |
|---|---|---|---|---|
| 1 | „ich will keine api kosten zusätzlich haben“ | wunschprofil.md:7 | E | Kein `fetch`/XHR/API-Key in `src/`; `electron/main.cjs:188` lädt nur lokale Dateien |
| 2 | „die bitcoin rates sollen alle auch komplett realistisch sein“ | :8 | E (Stichprobe) | 01.10.2010: 0,0620 $ im Spiel = `history.js:41`; Chart 30 Tage plausibel (Bild 020) |
| 3 | „arbeite solange bis ein komplettes spiel fertig ist“ | :9 | T | Englisch fehlt (Fund 2); sonst in dieser Stichprobe nichts kaputt |
| 4 | „Fokus soll wirklich auf dem minen liegen … im Zimmer zu klein dann größer“ | :13 | – | Nicht gespielt (Zeit); Backlog nennt „Halter hängt an Zweiten PC bauen“ |
| 5 | „das bauen soll auch selbst gemacht werden … bei jedem pc das ausbauen neues ein“ | :14 | E (teils Code) | Inspektor mit Teile-Plätzen, Grafikkarte als leerer Platz (Bild 014) |
| 6 | „fertig pcs über einen kontakt freischaltet … und dann rigs“ | :15 | – | Nur Code (`contacts.js`), nicht gespielt |
| 7 | „nicht einfach teleportieren das kommt komisch“ / „so richtig story mässig“ | :18 | E | Zimmer → Tür → Treppenhaus gelaufen, Treppe nach unten sichtbar (Bilder 010, 011); Keller selbst nicht erreicht |
| 8 | „man startet und ist schon in seiner eigenen wohnung … klein und kacke“ | :19 | E | Bild 001 |
| 9 | „nicht 800 bitcoins nach ner minute“ | :20 | E | Nur CPU: ≈ 3,982 BTC/Tag = 0,25 $ bei 1× Echtzeit (Bild 014, 020) |
| 10 | „separat in einen shop gehen“ / „vor die Tür gelegt als paket“ | :21 | E | Shop-Reiter am PC, „Lieferung morgen vor deine Wohnungstür“ (Bild 021); Paket selbst nicht abgewartet |
| 11 | „mining skill ist auch quatsch“ | :24 | E | Knoten „Wartung“ ohne Prozent (Bild 027) |
| 12 | „das sollen skills sein in so nem menü … fpga … betriebssysteme“ | :25 | E | Baum mit Ästen Software/Tuning/Reparatur … (Bild 026) |
| 13 | „so viel geben wie möglich“ | :26 | E | 6 Äste, viele Knoten in `data/skills.js` |
| 14 | „einige sachen am anfang kriegt man über sein handy nachrichten“ | :27 | P | Ersetzt am 21.11. (Brief, Handy später) |
| 15 | „teils echter handgriff … mini game mit löten oder stecken“ | :28 | E (Code) | `REPAIR.loet/steck` mit Mini-Spielen (`data/skills.js:46`) |
| 16 | „wenn man in einem menü escape drückt dass sich dann das menü schliesst …“ | :31 | E | 4 Fälle mit gefangener Maus und > 5 s warten: Brief, Papas Umschlag, Inspektor per E, PC-Browser im Sitzen → jedes Mal Fenster zu, keine Pause; ohne Fenster → Pause (Bilder 006/007) |
| 17 | „Klein allein, groß fragen“ / „Ab jetz gehe ich schlafen …“ | :35, :37 | P | Arbeitsweise |
| 18 | „die menüs lernt man nicht … drück H für handy“ | :41 | P | Ersetzt durch Brief-Start (Zeile 79); Anlernen über Ziel-Zeile klappt |
| 19 | „sowieso muss man miete und strom zahlen“ | :42 | E | HUD ab Tag 1: „−8,31 $ / Tag · Miete“ in Rot (Bild 015) |
| 20 | „denk dir … was aus“ / „15000 bis in 2 jahren ist ja garnichts“ | :43 | P | Ersetzt durch Zeile 51 |
| 21 | „anpassbar aber 1x echtzeit“ | :44 | E | Start auf 1×, Tooltip „eine Sekunde ist eine Sekunde“ (`ui.js:26`) |
| 22 | „immer selber … roboter der … einen usb stick einsteckt“ | :46 | E (Code) | Robi in `sim/skills.js` |
| 23 | „alle fähigkeiten bleiben aber gpu übertakten geht nur für gpus“ | :47 | – | Nicht geprüft |
| 24 | „man kann ja maybe auch später zum ai center upgraden“ | :48 | P | Roadmap |
| 25 | „So skills nicht … nicht einfach son skill 15% weniger Strom soll es nicht geben … eine große skill Seite“ | :50 | **T** | Eine Seite: ja. Aber Knoten „Autotuning“ verspricht wörtlich „10 % weniger Strom bei gleicher Hashrate“ ohne Gegenpreis → Fund 3 |
| 26 | „Erstmal weglassen alles mit Papa …“ | :51 | E (Code) | Keine Bankfrist im Start; Umschlag „Kein Stress, keine Zinsen“ (Bild 008) |
| 27 | „Man muss wirklich erstmal damit verdienen … papa leiht einem Geld … dann kommt die Nachricht vom Kumpel“ | :52 | E | Umschlag 1.000 $ (Bild 008), Deniz’ Nachrichten erst nach dem Einschalten (Bild 019) |
| 28 | „Ein großer Baum“ | :53 | E | Bild 026 |
| 29 | „Löten & Reparieren, Undervolten/Übertakten, Betriebssystem & Firmware, Mehr noch“ | :54 | E | Äste Reparatur, Tuning, Software (Bild 026) |
| 30 | „Papa will selbst minen … helfen und Belohnungen und skills kriegen“ | :56 | – | Nur Code (`data/papa.js`) |
| 31 | „Die Menüs sind zu voll … dass soll man alles lernen durch einen Grund“ | :57 | E | Tag 1: T, B, M, H, K, I, L, J tun nichts; Tastenleiste nur „Esc Menü“; Shop-Reiter erst nach „Börse ansehen“; Shop zeigt nur eine Karte (Bilder 018, 020, 021) |
| 32 | „das Menü für die bitcoins ist kacke … soll auf dem echten Monitor auch noch sein“ + „Kamera zoomt rein“ + „Ganz simpel“ | :58 | E (Tag 1) | Großer Kurs, Bestand, Ertrag, Chart, 30 Tage/Alles (Bild 020). Kaufen/Verkaufen und 25/50/Alles am Tag 1 noch ausgeblendet („Komm in ein paar Tagen wieder“) – nicht weiter geprüft |
| 33 | „Einfach mehr Fähigkeiten“ | :59 | E | s. 13 |
| 34 | „Man muss wirklich erstmal damit verdienen“ (kein Job-Hinweis) | :62 | E | Kein Job-Text in `data/` und `ui.js` (grep) |
| 35 | „Nur noch Robi“ | :64 | E (Code) | „Techniker“ nur noch in der Übernahme-Nachricht und in Krals Spruch |
| 36 | „Bei dem skill tree … potatoes pls moon sweeper …“ / „ich meine die UI“ | :65 | E | Start in der Mitte, Sternäste mit Farben, Nebel, große Symbole, Tooltip mit Knopf (Bilder 026, 027) |
| 37 | „Mach den shop auch auf den pc maybe“ | :66 | E | Reiter Shop/Börse/Nachrichten am PC (Bild 021) |
| 38 | „… kurz und knapp … nicht so ai mässig overexplained“ | :67 | E | Ziel-Zeilen 2–4 Wörter, Marker 1–2 Wörter („Brief“, „Keller“, „Dein PC“), Toast „Noch nicht müde – ab 20 Uhr. Leertaste spult vor.“ |
| 39 | „nur eine schelchet gpu hat und nicht alle“ | :74 | E | Shop am Tag 1: nur Crimson RHD 5770 (Bild 021) |
| 40 | „esc in menüs schließt das menü nicht … mit space die geschwindigkeit freischalten … schlafen … nur nachts“ | :75 | E | Leertaste vor der Bestellung: nichts; danach 1× → 60× → 1 h/s → 1× (Bild 023). Schlafen um 07:18 abgelehnt („ab 20 Uhr“). Schlafszene nicht abgewartet |
| 41 | „am echten pc sollen die menüs sein … handy erst später … brief von deniz … regale …“ | :79 | E | Brief (Bild 003), H tut nichts, alles am PC (Bilder 018–021); Regal im Keller nicht angesehen (Abkürzung) |
| 42 | „mega unübersichtlich mach da einzelne chats raus“ | :84 | E | Chat-Liste je Person mit Zähler, Verlauf mit neuester unten (Bilder 018, 019); Paketdienst ist kein Chat (`chat.js:11`) |
| 43 | „fähigkeiten mit punkten das mit dem buch ist kacke“ | :87 | E | „Freischalten · 1 Punkt“ (Bild 027) |
| 44 | „… so sachen wie shop angebote über leute aber das soll auch nicht im baum auftauchen und der baum soll auch nicht wie ein zeitstrahl …“ | :87 | **D** | Kein Zeitstrahl: ja. Aber Shop-Freischaltungen stehen als Knoten im Baum (Gebrauchtmarkt = Shop-Reiter, Vorbestellen, Lager) → Fund 4 |
| 45 | „der ideen typ soll mit dir quatschen …“ | :91 | P | Arbeitsweise |
| 46 | „Mach mit dem Entwickler das Spiel jetzt so fertig, das es unter einer early Access auf steam gehen könnte“ | :99 | – | Nicht Gegenstand dieser Prüfung |
| 47 | „Auf Englisch und Deutsch erstmal.“ | :104 | **N** | Einstellungen → Sprache: „English (bald)“ ausgegraut (`src/prefs.js:12`) → Fund 2 |
| 48 | „mach das erstmal so bis zur 1. milliarden aber mit free play …“ | :108 | E (Code) | Ziel `bn1` „Erste Milliarde“ (`data/world.js:187`), danach `endless.js` |
| 49 | „schreib einen prompt … konstant verbessern testen …“ / „auf wirklich alles …“ / „am ende der loop soll alles auf main sein“ / „selber runterladen“ | :111–118 | P | Arbeitsweise |
| 50 | „logik fehler … wie das kabel auf dem boden oder die komischen namen der modis“ | :113 | E (Stichprobe) | Modi heißen Entspannt/Normal/Schwer; keine Kabel ins Nichts in den Bildern 001, 013, 014 |
| 51 | „kann man da nicht mit skills arbeiten dass du das spiel besser testen …“ | :117 | E | Fahrer läuft, Mausfang echt |
| 52 | „ich wollte da doch den echetn bildschirm … wenn man sich setzt soll da auch so drauf sein“ | :121 | E (Reiter Nachrichten) | Textur in voller Größe (Bild 017) und Bild im Sitzen (Bild 018): gleiche Reiter, gleiche Zähler (3), gleiche Zeile, gleiches Datum, gleiche Farben. Reiter Börse/Shop nicht verglichen |
| 53 | „esc um aus menüs zu kommen ist auch mega schlecht …“ | :122 | E | s. 16 |
| 54 | „es geht mir nicht um diesesn einen spezifischen fall sondern … im allgemeinen verglichen werden“ | :123 | **T** | Ansichten- und Esc-Abgleich sind automatisch; der Wunsch-Abgleich hat keine feste Liste: Skill verweist auf einen Abschnitt, den es nicht gibt → Fund 1 |
| 55 | Skill-Auftrag: „auf wirklich alles aber der soll nicht genau immer das gleiche angucken …“ | hashwerk-loop/SKILL.md:13 | P | Rotation in `backlog.md` vorhanden |
| 56 | Skill-Auftrag: „ausser er ist sich ganz sicher dann Darf er zusätzlich neue Features …“ / „viel also der soll viel machen dürfen …“ / „Hört auf, wenn …“ | SKILL.md:15–18 | P | Arbeitsweise |
| 57 | „bau das spiel fertig, das es einen anfang ein endde immer interressant bleibt und genau so bei steam veröffentlicht werden kann …“ | :127 | **T** | Runde 6: EA-Hinweis raus, Store-Text 1.0, Erfolge, Aufträge für ruhige Phasen. Runde 6b: alle 14 „Bald“-Fähigkeiten gebaut (Szenarien `einkauf-*`, `geraete-*`, `strom-*`, `pruefer-6b`). Offen: Sprachen, Abschluss-Durchlauf |
| 58 | „hinweis dann wenn es sie gibt“ (ASIC 2013) | :132 | E | `FIRST_ASIC_DAY` in `data/hardware.js`, Ziel-Zeile davor „Noch keine ASICs im Handel“ |
| 59 | „sachen besser erklären wie zb vorsdpulen etc orientier dich an anderen games“ | :133 | E (Code und Szenarien) | Tipps beim ersten Mal (`data/tipps.js`), Szenarien `tipp-*`, HUD-Tooltips |
| 60 | „mach das raus dass soll einfacher sein ohne anwalt etc … das komplizierte soll es sein eine funktionierende farm aufzubauen …“ | :135 | E | ICO und Folge-Ereignisse raus, alte Stände migriert (`migrateBills`) |
| 61 | „französisch niederländisch, Chinesisch (vereinfacht), Russisch, Spanisch, Portugiesisch (BR)“ | :130 | **N** | Grundlage `src/i18n/` steht, Texte noch nicht umgestellt (Runde 7/8) |
| 62 | „das mit dem esc hat immer noch nicht geklappt wie kann das sein? es öffnet imer noch das pause menü fix das zuerst bis es klappt und bitte in allen menüs …“ (Video) | :145 | E (Code, echtes Chrome) | Runde 6.1: Ursache Esc-Loslassen bei schon wieder gefangener Maus; Fix in `world/world.js`; jedes Test-Esc wird gehalten, `PLAYTEST_ECHT=1` mit echter Tastatur; Esc-Matrix über alle Fenster, Pause-Unterseiten, Aufstellen |
| 63 | „… und bitte in allen menüs uind überarbeite die mit kritischen subagents noch,al komplett“ | :145 | E (drei Prüfer im echten Chrome, vier Fixer) | Runde 6.2 (v0.58.0): rund 40 Funde in Pause, Speichern, Einstellungen, Hilfe, PC, Handy, Bude, Shop, Konfigurator, Aufstellen behoben; Rest (P3) im Backlog „Menüs – Rest“ |

**Zählung:** E 42 · T 4 · N 2 · D 1 · – 5 · P 9 (zusammen 63 Zeilen).

