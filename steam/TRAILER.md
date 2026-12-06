# Trailer HASHWERK (Drehbuch, ca. 75 Sekunden)

Idee in einem Satz: **Von der Einzimmerbude zur Fjordhalle** – erst warm und klein, dann immer größer, kühler und schneller.
Der erste Trailer läuft auf der Store-Seite stumm los: Die Texteinblendungen müssen die Geschichte allein tragen.

Format: 1920 × 1080, 60 fps (oder 30), H.264 als MP4, hohe Bitrate. Grafik im Spiel auf „Hoch“. Nur echte Spielszenen, keine fremden Bilder.
Musik: am einfachsten die Musik aus dem Spiel selbst (entsteht per Code, keine Lizenzfrage). Fremde Musik nur mit schriftlicher Lizenz für Werbung auf Steam.

## Ablauf

| # | Zeit | Szene (so aufnehmen) | Was passiert | Text DE | Text EN | Musik |
|---|---|---|---|---|---|---|
| 1 | 0:00–0:06 | `--stage bude` (Fahrt 8 s) | Nacht, Lichterkette, alter PC brummt, Monitor leuchtet | Oktober 2010. | October 2010. | leise, ein Klavier, Lo-Fi-Knistern |
| 2 | 0:06–0:13 | `--stage inspektor`, dann selbst klicken | Netzteil „Einbauen“, Teil rastet ein, „PC einschalten“ | Bau deinen ersten Rechner. | Build your first rig. | Klavier + weicher Beat setzt ein |
| 3 | 0:13–0:19 | `--stage boerse` | Chart am Monitor, Bitcoin verkaufen | Echte Bitcoin-Kurse. Tag für Tag. | Real Bitcoin prices. Day by day. | Beat |
| 4 | 0:19–0:25 | `--stage keller` (Fahrt 8 s) | Milchkisten-Rigs, Kabel, Klimagerät | Mehr Rigs. Mehr Strom. Mehr Hitze. | More rigs. More power. More heat. | Bass kommt dazu |
| 5 | 0:25–0:31 | `--stage faehigkeiten`, danach im Spiel eine Reparatur mit Löten | Baum öffnet sich, kurzer Schnitt aufs Löten | Lerne Handgriffe statt Prozentzahlen. | Learn real skills, not percentages. | gleich |
| 6 | 0:31–0:39 | `--stage werkstatt` (Fahrt 8 s) | Regale voller ASICs, Leute, Robi | Stell Leute ein. Füll Regale mit ASICs. | Hire people. Fill shelves with ASICs. | voller, Hi-Hats |
| 7 | 0:39–0:46 | im Spiel: Tempo „8 Tage/s“ (Taste 6) | Datum rast, Chart steigt und fällt, Meldungen zu Halvings | 16 Jahre Krypto-Geschichte. | 16 years of crypto history. | kurzer Riser |
| 8 | 0:46–0:56 | `--stage rechenzentrum` (Fahrt 10 s) | langsam durch den Gang, grüne LEDs | Vom Kinderzimmer … | From your bedroom … | Höhepunkt, voller Beat |
| 9 | 0:56–1:06 | `--stage fjord` (Fahrt 10 s) | Nacht, Container, Schnee hinter der Glaswand | … bis an den Fjord. | … to a hall on the fjord. | Höhepunkt hält, dann Filter zu |
| 10 | 1:06–1:11 | `--stage bude --hud` (ohne Fahrt: `--secs 0`) | Zurück in die erste Bude, der alte PC läuft noch | Dein erster PC läuft immer noch. | Your first PC is still running. | nur noch Klavier |
| 11 | 1:11–1:17 | Logo (`steam/assets/library/library_logo_1280x720.png`) auf dunklem Bild | HASHWERK | Jetzt auf die Wunschliste. | Wishlist now on Steam. | letzter Akkord |

Länge: 77 s. Für 60 s die Szenen 5 und 10 weglassen und 7 auf 5 s kürzen.
Kein Preis, keine Wertungen, kein „Neu“ im Bild – das veraltet und Steam mag es nicht.
Beim Start (Release statt Wunschliste) nur die letzte Zeile tauschen: „Jetzt auf Steam.“ / „Out now on Steam.“

## Szenen aufnehmen

Die Szenen kommen aus `scripts/steam/scenes.mjs` (dieselben wie für die Screenshots). Der Aufbau ist eine Abkürzung im Spiel, kein echter Spielstand – er landet aber auf Speicherplatz 1 des Browsers und lässt sich danach normal weiterspielen.

1. Im Projektordner: `node scripts/steam/assets.mjs --stage rechenzentrum`
   Baut das Spiel, öffnet ein Browserfenster in 1920 × 1080 mit echter Grafikkarte und baut die Szene auf. Nach 1,5 Sekunden startet die Kamerafahrt.
2. In OBS: Quelle „Fensteraufnahme“ auf dieses Fenster, Ausgabe 1920 × 1080, 60 fps, hohe Qualität (z. B. CQP 16–18). Aufnahme starten, **dann** die Szene starten (Schritt 1), damit der Anfang der Fahrt drauf ist.
3. Fenster schließen beendet alles. `--no-build` nimmt beim nächsten Mal den schon gebauten Stand.

Optionen:
- `--secs 12` – Kamerafahrt langsamer (Standard 8–10 s je Szene, festgelegt in `TRAILER` in `scripts/steam/scenes.mjs`), `--secs 0` – Kamera steht still.
- `--hud` – Spieloberfläche zeigen (Geld, Datum, Tempo). Ohne: nur das Bild.
- `--lang en` – englische Oberfläche, sobald die Übersetzung im Spiel ist.

Szenen ohne feste Kamera (`inspektor`, `boerse`, `faehigkeiten`) sind normales Spiel: Maus und Tastatur funktionieren, also selbst klicken (Netzteil einbauen, Bitcoin verkaufen; das Lötspiel kommt bei einer Reparatur). Für Schnitt 7 (Zeitraffer) in einer beliebigen Szene das Tempo hochstellen.

Tipps: Mauszeiger vor der Aufnahme aus dem Bild schieben. Jede Einstellung zwei-, dreimal aufnehmen und die ruhigste nehmen. Texte erst im Schnittprogramm darüberlegen (Schrift Fredoka, liegt in `node_modules/@fontsource/fredoka`, SIL OFL), weiß mit dunklem Rand wie im Logo.
