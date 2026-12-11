# Wunschprofil des Spielers (für Entwicklung und Vertreter-Agent)

Dieses Profil sammelt, was der Auftraggeber von HASHWERK will. Der Agent `spieler-vertreter` liest es vor jeder Entscheidung und ergänzt es, wenn er Neues lernt (mit Datum und Quelle).
Zitate sind wörtlich (Tippfehler bleiben stehen), damit der Ton erhalten bleibt.

## Grundregeln (nie brechen)
- **Keine Zusatzkosten:** „ich hab aber nur das abo ich will keine api kosten zusätzlich haben“. Keine bezahlten APIs, keine OpenAI-Keys.
- **Echte Kurse:** „die bitcoin rates sollen alle auch komplett realistisch sein“. Echte Tageskurse, Hashrate und Schwierigkeit (`src/data/history.js`, `btc_daily.js`) werden nie geschönt. Wenn sich etwas zu schnell anfühlt, wird das Spiel drumherum angepasst (Startteile, Tempo, Ziele), nie die Daten.
- **Fertig und fehlerfrei:** „arbeite solange bis ein komplettes spiel fertig ist“. Keine halben Features, keine Bugs, alles getestet.
- **Sprache:** Deutsch, locker und witzig. Deutsche Anführungszeichen „…“.

## Kern des Spiels
- **Minen steht im Mittelpunkt:** „Fokus soll wirklich auf dem minen liegen immer mehr pcs bauen schnell im Zimmer zu klein dann größer usw“
- **Selbst bauen:** „das bauen soll auch selbst gemacht werden so wie am anfang … man kann sich builds zusammenstellen aber auch so bauen … man kann im shop schon fertig pcs kaufen aber man kann auch bei jedem pc das ausbauen neues ein usw“
- **Fertige Geräte über Kontakte:** „dass man fertig pcs über einen kontakt freischaltet … und dann rigs“. Erledigt: Kemal liefert PCs, Jonas Rigs.

## Welt und Story
- **Kein Teleport:** „nicht einfach teleportieren das kommt komisch“. Wohnung → Flur → Treppe → Keller läuft man selbst und geht wieder hoch. „das soll so richtig story mässig sein“
- **Start in der eigenen Wohnung:** „man startet und ist schon in seiner eigenen wohnung die ist aber noch klein und kacke und davon upgraden“
- **Langsamer Anfang:** „früher viel langsamer gemined … nicht 800 bitcoins nach ner minute“. Deshalb die billigsten Teile am Anfang (erst nur CPU-Mining) und die erste Grafikkarte als spürbarer Sprung.
- **Shop und Pakete:** „separat in einen shop gehen“. Bestellungen kommen am Anfang „vor die Tür gelegt als paket“.

## Fähigkeiten (Stand 20.11.2026)
- **Keine Prozent-Boni:** „mining skill ist auch quatsch“. Kein „+2 % Ertrag pro Stufe“.
- **Freischaltungen im Menü:** „das sollen skills sein in so nem menü, dass man dann fpga bedienen kann betriebssysteme installieren kann usw“
- **Möglichst viele:** „so viel geben wie möglich“. Gewünscht sind z. B. Wasserkühlung, Betriebssystem installieren, Übertakten/Undervolten, FPGA und ASIC-Firmware, Löten und Reparieren, Builds direkt kaufen, mehrere PCs im Inventar.
- **(veraltet, ersetzt am 21.11.: nur Punkte)** **Lernen auf allen drei Wegen:** durch Tun (Punkte), über Kurse, Bücher und Forum, und von Leuten (Opa, Deniz, Jonas …). „einige sachen am anfang kriegt man über sein handy nachrichten“
- **Benutzen:** „teils echter handgriff aber bei zb irgendwie reperatur maybe so ein mini game mit löten oder stecken“

## Bedienung aus Spielersicht (der Vertreter prüft das immer)
- **Esc:** „wenn man in einem menü escape drückt dass sich dann das menü schliesst und nur beim nochmal drücken dann wirklich das pause menü kommt“. Allgemein heißt das: Eingaben verhalten sich so, wie ein Spieler sie erwartet. Kein Doppel-Effekt, kein Menü über einem Menü, nichts Unerwartetes.
- **Was zählt:** Texte müssen klar sein, Knöpfe dürfen nicht abgeschnitten sein, der nächste Schritt muss immer erkennbar sein, man darf nicht festhängen (keine Sackgassen) und es gibt keine stillen Fehler.

## Zusammenarbeit
- **Entscheidungen:** „Klein allein, groß fragen“. Kleines (Texte, Zahlen, Layout, Detail-Balance) entscheidet der Vertreter selbst. Bei Story-Richtung, neuen Systemen und großen Umbauten kommt ein Fragebogen zum Anklicken mit Freitext-Feld.
- **Wie der Auftraggeber schreibt:** kurz, umgangssprachlich und schnell. Er wechselt oft mitten in der Arbeit das Thema. Neue Wünsche werden sofort aufgenommen, ohne Bisheriges zu verwerfen.
- **Nachts entscheidet der Vertreter:** „Ab jetz gehe ich schlafen für die Nacht antworte jetzt für mich stell ganz ganz wichtige Sachen für morgen zurück sonst denk nach was ich sagen würde anhand meiner Antworten denk immer an den Spieler“. Ist er nicht da, entscheidet der Ideen-Typ auch Mittelgroßes nach diesem Profil. Nur „ganz ganz wichtige Sachen“ (nimmt bisherige Spielweise weg, neue Story-Richtung, berührt eine Grundregel) werden mit einer vorläufigen, leicht rückbaubaren Empfehlung zurückgestellt.
- **Was er sehen will:** das Spiel als eigenes Programm wie bei Steam, nicht im Browser (11.12.: „das soll aber so wie bei steam sein also dass soll sich nicht im browser eigentlich öffnen sondern als eigenes game“). Nach jeder Runde `npm run desktop:build:win`; er startet über die Desktop-Verknüpfung „HASHWERK“ (zeigt auf `release/HASHWERK-win32-x64/HASHWERK.exe`). Das Artifact https://claude.ai/artifact/RLtXTTQaYJExVNeNKcRBGq ist nur noch Nebensache.

## Antworten vom 20.11.2026 (Fragebogen und Nachrichten)
- **(Start-Teil ersetzt am 21.11.: Brief statt Handy)** **Anlernen statt Menüflut:** „die menüs lernt man nicht das soll doch so angelernt sein … man wacht auf und dann steht da neue nachricht aufs handy und dann steht da drück H für handy“. Eingebaut: Lektionen, Handy auf H, Wärmebild auf I.
- **Geld im Alltag:** „sowieso muss man miete und strom zahlen das so machen“. Miete und Strom werden monatlich fällig, auch in der Wohnung.
- **Papas Laden:** „denk dir aber für das andere nochmal was aus“. Die Bankfrist mit 15.000 $ bis Ende 2013 wirkt sinnlos („15000 bis in 2 jahren ist ja garnichts“). Es braucht eine neue Idee.
- **Tempo:** „anpassbar aber 1x echtzeit“. 1× = echte Zeit, schnellere Stufen zum Vorspulen.
- **Betriebssystem:** Jeder selbst gebaute PC bzw. Rig braucht eines, bis Automatik. Am Anfang klickt man den Installer selbst durch (Windows-Lizenz oder Linux, wenn gelernt), später geht es per USB-Stick mit einem Klick, im Rechenzentrum automatisch.
- **Mini-Spiele:** „immer selber aber man kann das verbessern durch so skill points oder ganz weg machen vielleicht oder jemanden einstellen (roboter also zb einen roboter der aus seinem haus fährt und dann einen usb stick einsteckt oder so)“. Am Anfang immer selbst; durch Fähigkeiten besser oder ganz automatisch; Personal bzw. Roboter kann es übernehmen.
- **Veralten:** „alle fähigkeiten bleiben aber gpu übertakten geht nur für gpus“. Nichts geht verloren, wirkt aber nur auf passende Hardware.
- **Roadmap später:** „man kann ja maybe auch später zum ai center upgraden … da bräuchte man ja wieder gpus“ (KI-Rechenzentrum mit GPUs).
- **Technik-Menü (T):** „erklär mir das nochmal genauer“. Offen, muss einfacher erklärt und neu gefragt werden.
- **Technik-Menü (T), entschieden:** „So skills nicht also nicht einfach son skill 15% weniger Strom soll es nicht geben. Das soll alles in T aufgehen eine große skill Seite“. T wird die eine Fähigkeiten-Seite, die TECHS gehen darin auf, es gibt keine Klick-Boni mehr.
- **Papas Laden, entschieden:** „Erstmal weglassen alles mit Papa aber im Hinterkopf Ideen oder stell mir nochmal andere Ideen vor“. Bankfrist und Schulden-Drama fallen weg; die Werkstatt bleibt (Papa vermietet sie). Neue Laden-Ideen kommen später; die ersten vier Vorschläge (Laden wächst mit, Bitcoin-Dilemma, Übergabe, Kreditrate) hat er nicht genommen.
- **Startgeld, entschieden:** „Man muss wirklich erstmal damit verdienen aber man kann vielleicht bei Papa zurück zahlen oder so also so papa leiht einem Geld für den Auszug dass das so anfängt und dann macht man aber nichts und dann kommt die Nachricht vom Kumpel“. Papas Umzugsdarlehen ohne Frist und Zinsen; Miete und Strom bezahlt man nur aus dem Mining. Man wacht ohne Plan auf, erst Deniz' Nachricht bringt die Bitcoin-Idee.
- **Fähigkeiten-Seite T:** „Ein großer Baum“. Ein zusammenhängender Baum mit Linien wie in Strategiespielen, zeitlich von links nach rechts, verschiebbar und zoombar; Kategorien nur als Äste bzw. Farben.
- **Lieblings-Fähigkeiten:** „Löten & Reparieren, Undervolten/Übertakten, Betriebssystem & Firmware, Mehr noch“. Diese Äste bekommen die schönsten Handgriffe; „mehr noch“ heißt: noch mehr Fähigkeiten.
- **Automatik:** Mini-Spiele übernimmt später ein Roboter (keine Techniker, keine Familie), der sichtbar von seiner Ladestation zum Gerät fährt.
- **Papa:** „Papa will selbst minen, Ja das ist gut so helfen und Belohnungen und skills kriegen“. Neben-Quest: Papa baut im Laden einen schlechten Miner, man hilft ihm (zu Fuß hin) und lernt bei ihm Elektrik und Fehlersuche. Die übrigen Laden-Ideen sind raus. **Umgesetzt (v49):** Papas Miner steht auf der Werkbank in der Werkstatt hinterm Laden. Drei echte Handgriffe: Netzteil wählen (zu schwach piept weiter, das kleinste passende gibt mehr Punkte), Lüfter tauschen (Mini-Spiel: Staub raus, vier Schrauben), beim nächsten echten Kurssturz mit Papa reden (halten oder verkaufen). Am Ende Papa +1, Punkte, 150 $ und ein Schild „Papas Miner – nicht anfassen!“. Bis zu 6 Punkte, keine Knoten im Baum. Umzug: Angebot 3 Tage nach der Werkstatt, nach einem Nein noch einmal nach 150 Tagen. Ja: Miete läuft bis Monatsende, Kisten am Rolltor, Feldbett in Papas Ecke, Keller bleibt.
- **Menüs zu voll:** „Menüs unübersichtlich, Die Menüs sind zu voll und unübersichtlich dass soll man alles lernen durch einen Grund“. In jedem Fenster steht nur, was man gerade kann; Noch-nicht-Verfügbares wird ausgeblendet, nicht ausgegraut. Jede neue Funktion kommt mit einem Grund (Nachricht oder Fähigkeit), auch innerhalb der Fenster.
- **Börse:** „das Menü für die bitcoins ist kacke das sieht nicht gut aus das soll auf dem echten Monitor auch noch sein“. Die Börse braucht ein neues, schönes Design und soll auch auf dem PC-Monitor in der 3D-Welt laufen. Entschieden: „Kamera zoomt rein“ (E am PC, weiche Kamerafahrt, Esc zurück) und „Ganz simpel“: großer Kurs, Bestand, Chart, große Knöpfe Kaufen/Verkaufen, Betrag mit 25 %/50 %/Alles. Kein Zeitstil-Wandel. M öffnet dieselbe Seite als Fenster, wenn man nicht am PC steht.
- **„Mehr noch“ bei den Fähigkeiten:** „Einfach mehr Fähigkeiten“.
- **Entschlacken, entschieden vom Vertreter (21.11.2026, nachts):** In jedem Fenster steht nur, was man gerade kann. Tasten ohne Funktion tun nichts und stehen nicht in der Tastenleiste. Das Ziele-Panel zeigt nur eine Zeile, jedes Ziel erst nach seinem Grund. **Bonusziele bleiben Überraschungen** („Bonus geschafft: …“) und werden nicht vorher verraten. „Fülle deine Wohnung“ erscheint erst ab etwa 70 % Füllstand. Handy-Nachrichten sind Chats pro Person mit Ungelesen-Zähler. Die Firma heißt bis zur GmbH „Meine Bude“. Der Bausatz-Vorschlag im Shop ist immer bezahlbar, sonst steht dort „Spar noch X $“. Strom steht überall gleich da; Bitcoin-Ertrag ist klar als Coins gekennzeichnet.
- **Börse, Details (Vertreter):** ~~Die Mini-Ansicht auf dem Monitor ist aus 2–3 m lesbar.~~ Falsch gedeutet, korrigiert am 06.12.2026: Der Monitor zeigt den echten Bildschirm (siehe Paket 22). Kaufen kommt erst mit Deniz' Nachricht, damit man 2010 nicht billig Coins kauft und das Mining egal wird. Zeiträume: 30 Tage und Alles, nach einem Jahr Spielzeit auch „1 Jahr“.
- **Rechnungen, entschieden vom Vertreter (21.11.2026):** Mahnstufen bleiben (Erinnerung, zwei Mahnungen, nach 3 Wochen Strom aus); jede Mahnung ist eine klare Handy-Nachricht mit „Jetzt zahlen“ bzw. „Coins verkaufen“. Papa hilft immer (bis 5.000 $, alles aufs Darlehen), wird aber kühler, ab dem dritten Mal mit ehrlichem Satz. Die Strom-Nachzahlung bis März 2011 bleibt; ist sie für einen normalen Spieler nicht schaffbar, wird die Frist gestreckt, nie der Kurs. **Umziehen ist freiwillig, aber als Fortschritt angelegt:** Ab der Werkstatt bietet Papa das Zimmer über dem Laden an. Wer kündigt, zahlt keine Wohnungsmiete mehr; die PCs kommen mit Papas Lieferwagen als Kisten in die Werkstatt (nichts wird gelöscht). **Kein Job-Hinweis im Spiel**, denn „Man muss wirklich erstmal damit verdienen“. Der spätere Sieg (Juli 2021) ist okay, die Miete im Krypto-Winter gehört dazu.
- **Fähigkeiten, entschieden vom Vertreter (21.11.2026):** Kein Großhandels-Rabatt in Prozent, stattdessen meldet sich der Großhändler Herr Lindqvist per Handy mit befristeten Sammelangeboten zu sichtbaren Preisen. Alte Spielstände bekommen statt eines Prozent-Übergangs einmalig Geld von Deniz („Hab deinen alten Kram verkauft“). Noch nicht gebaute Fähigkeiten erscheinen nicht im Baum; fertige, aber gesperrte dürfen grau sichtbar sein. Phase 2 in dieser Reihenfolge: Löt-Spiele (Fehlersuche durch Stecken, Chip-Kette, Netzteil-Mod), dann Tuning (Leistungsregler, BIOS-Mod, Dual-Mining). Die Techniker heißen „Reparaturdienst (extern)“ und lassen sich zentral abschalten.
- **Techniker, entschieden vom Auftraggeber (21.11.2026, morgens):** „Nur noch Robi“. Es gibt keine Techniker und keinen externen Reparaturdienst mehr. Reparieren geht selbst (Mini-Spiel bzw. Routine) oder mit Robi; als Notknopf bleibt „Reparieren lassen“ zum vollen Preis beim Händler. Mehrere Robis mit Ladestation je Standort und Robi-Stufen (USB-Stick → Teile tauschen → Löten) sorgen dafür, dass große Hallen nicht nerven. Alte Stände: Die Techniker kündigen, Deniz besorgt einen Robi.
- **Baum-UI wie in Upgrade-Spielen (21.11.2026):** „Bei dem skill tree sollst du dich an Ähnlichen erfolgreichen Spielen orientieren wie potatoes pls moon sweeper needle in a haystack“. Nachgefragt: „ich meine du sollst davon klauen wie der baum aufgebaut ist nicht wie das spiel an sich komplett ist. ich meine die UI“. Der Baum hat den Start in der Mitte und sternförmige Äste mit Farben, Nebel (sichtbar sind nur Gelerntes und direkte Nachbarn), Knoten mit großem Symbol und Tooltip statt Textkästen, leuchtende Linien und ein saftiges Freischalt-Feedback. Die Inhalte bleiben Handgriffe ohne Prozent-Boni.
- **Shop auf dem PC (21.11.2026):** „Mach den shop auch auf den pc maybe“. Am PC-Monitor läuft ein Browser mit Reitern Shop | Börse (Kamera zoomt rein). B bzw. M öffnen dieselbe Seite als Fenster.
- **Bildschirm-Texte kurz und knapp (21.11.2026):** „diese nachrihcten auf dem bildschrim sind auch komisch, dass ergibt keinen sinn dass die so riesig sind es soll alles immer kurz und knapp sein. und nicht so ai mässig overexplained“. Regeln:
  - Die Ziel-Zeile hat höchstens 5–6 Wörter und keine Erklärung („Grafikkarte einbauen“, „Stärkeres Netzteil bestellen“). Ein Hindernis ersetzt die Zeile als nächstes Teilziel, statt angehängt zu werden.
  - Das Wie steht nur dort, wo man das Ding anschaut (Inspektor, ein kurzer Satz), oder einmal im Handy. Keine Tasten-Ketten im HUD.
  - Marker in der Welt haben 1–2 Wörter und sitzen nur am echten Ziel (Monitor, Tür, Paket), sonst steht ein schlichter Pfeil am Rand.
  - Toasts sind eine kurze Zeile.
  - Kein AI-Ton: nichts übererklären, keine Schachtelsätze. So schreiben, wie ein Kumpel kurz Bescheid sagt.
  - Negative Beträge sind rot, positive grün.
- **Erste Grafikkarte (21.11.2026):** „und vielleicht am anfang so machen, dass man nur eine schelchet gpu hat und nicht alle shcoin dass das passieren kann“. Am Anfang gibt es im Shop nur eine Einsteigerkarte (RHD 5770, läuft mit dem Startnetzteil). Drei Tage nach dem Einbau meldet sich Deniz, dann kommt die volle Auswahl. Die Daten der Karten bleiben echt; begrenzt wird nur das Angebot.
- **Tempo, Esc, Schlafen (21.11.2026):** „esc in menüs schließt das menü nicht sondern pausiert. und mach es so, dass man nach und nach mit space die geschwindigkeit freischalten kann … und schlafen soll besser sein dass man auch sieht man hat geschlafen oder nur nachts oder so“.
  - Die Leertaste schaltet das Tempo weiter. Die Stufen kommen nach und nach: erst 1×, mit der ersten Bestellung 60× und 1 h/s, mit der ersten Karte 6 h/s, später Tage pro Sekunde.
  - Schlafen geht nur ab 20 Uhr, mit Schlafszene (Blende, Uhr, Morgenlicht, Wecker, kurze Morgen-Zeile).
  - Esc schließt in jedem Fenster zuerst das Fenster; das ist automatisch getestet.
- **Start ohne Handy, alles am PC (21.11.2026, ersetzt den früheren „drück H“-Start):** „am echten pc sollen die menüs sein die man da hat also nachrichten vielleicht auch und man kauft ein handy erst später. und die erste nachricht ist vielleicht ein brief von deniz oder so dass ich meine teile aus dem keller suchen soll und mach es so, dass da regale stehen und die pc sachen da drin stehen und nicht random auf ner waschmaschine“.
  - Man wacht ohne Handy auf. Auf dem Tisch liegen ein Brief von Deniz (die Teile stehen im Keller im Regal) und Papas Umschlag mit 1.000 $.
  - Nachrichten, Shop und Börse laufen als Programme am echten PC. Neue Nachrichten zeigt der PC an, man muss hingehen.
  - Das Handy wird später gekauft (Deniz: „Hol dir mal ein Handy“), ab dann gilt H.
  - Im Keller stehen die PC-Teile ordentlich im Regal.
- **Nachrichten als Chats (21.11.2026):** „das ist aufjedenfall mega unübersichtlich mach da einzelne chats raus“.
  - Es gibt eine Chat-Liste pro Person mit Ungelesen-Zahl; ein Klick öffnet den Verlauf (die neueste Nachricht unten).
  - Paketdienst ist kein Chat. Die Nachrichten sind kurz wie im echten Messenger.
- **Fähigkeiten nur mit Punkten (21.11.2026, ersetzt „Lernen auf allen drei Wegen“):** „fähigkeiten mit punkten das mit dem buch ist kacke“, „nur mit punkten also alles in dem menü nur mit punkten so sachen wie shop angebote über leute aber das soll auch nicht im baum auftauchen und der baum soll auch nicht wie ein zeitstrahl aufgebaut sein“.
  - Es gibt einen Punktetopf aus eigener Arbeit, jeder Knoten hat einen Knopf „Freischalten“.
  - Leute bringen Shop-Angebote außerhalb des Baums.
  - Der Baum ist sternförmig mit Nebel und ohne Jahreszahlen.
- **Arbeitsweise:** „der ideen typ soll mit dir quatschen und mit mir in einem andern chat so dass du nicht auf antworten warten musst“. Der Spieler-Vertreter läuft als eigener Chat, fragt den Auftraggeber dort und schickt die Ergebnisse an den Entwicklungs-Chat.

## Roadmap (später)
- KI-Rechenzentrum: Mining-Hallen zu KI-Rechenzentren umbauen; dafür braucht man wieder GPUs (passt zu „GPU-Übertakten geht nur für GPUs“).

## Offene Fragen (für den nächsten Fragebogen)
- **Widerspruch Umfang (10.12.2026):** „alles komplett überarbieten“ (16:29 Uhr) steht gegen seine früheren wörtlichen Wünsche zu einzelnen Teilen (Börse „Ganz simpel“, Baum nur Freischaltungen mit Punkten, „Im Baum lassen“). Nicht aufgelöst. Vorläufig gelten die Einzel-Sätze weiter, überarbeitet wird nur durch Dazubauen (siehe Paket 26).
- **Freie Betriebs-Funktionen hinter Knoten?** Wärmebild, Umstecken und Auto-Betrieb sind heute ohne Punkte da. Sie in den Baum zu legen, nähme Spielweise weg. Vorläufig: bleibt frei.
- **Aufträge mit echter Strafe?** Vorläufig kostet ein geplatzter Auftrag nur „Funkstille“ (siehe Paket 26), kein Geld, keine Beziehung.
- **Bauen auf Bestellung?** Jonas kauft selbst gebaute Rigs ab (neues System). Nicht gebaut, erst fragen.

## Paket 19 – Ziel: Steam Early Access (21.11.2026)
- **Zitat:** „Mach mit dem Entwickler das Spiel jetzt so fertig, das es unter einer early Access auf steam gehen könnte“
- **Neues Ziel:** Steam Early Access. Reihenfolge laut Vertreter: A Technik (Desktop-Build Windows x64 zuerst, Steamworks optional mit App-ID-Platzhalter, robuste Speicherstände mit mindestens 3 Plätzen und Autosave-Rotation als Dateien, komplette Einstellungen inkl. Tasten neu belegen, Absturzschutz mit Log, stabile 60 fps), B Inhalt und Politur (ganzes Spiel bleibt drin, Politur-Schwerpunkt auf den ersten 3–5 Stunden; großer Playtest bis Kapitel 3; Hauptmenü mit Early-Access-Hinweis, Feedback-Knopf und Versionsnummer; lizenzfreie Musik; 20–30 Erfolge), C Rechtliches (keine heiklen echten Markennamen, Herkunft der Kursdaten prüfen, Lizenzen in CREDITS, „Spiel, keine Anlageberatung.“), D Store-Material im Ordner `steam/`.
- **Vorläufig:** Texte so bauen, dass Englisch nachrüstbar ist (noch nicht übersetzen). Kein Controller/Steam Deck, keine Cloud-Speicher. „Schwer“ mit Umzug einen Monat später ist okay.

## Paket 20 – Sprachen und neues Ende (21.11.2026)
- **Zitat:** „Auf Englisch und Deutsch erstmal. Das soll ein anderes Ende oder Ziel haben denk weiter nach“
- **Early Access in Deutsch und Englisch.** Alle Texte zentral, Deutsch bleibt die Quelle. Englisch locker und witzig wie das Deutsche, kurz (Paket 13 gilt auch dort). Namen (Deniz, Papa, Opa Heinz) und Orte (Lindental) bleiben. Erste Sprache aus der Systemsprache, umschaltbar in den Einstellungen.
- **Das Ende muss neu.** „MONOLITH überholen“ bzw. Verkauf an Kral gefällt ihm nicht. Ideen in der Prüfung: KI-Rechenzentrum als letzte Phase, persönliches Lebensziel zum Start, eigener Solo-Block als großer Moment, offenes Ende in der Gegenwart. Bis zur Entscheidung nichts am Finale bauen.
- **Kursdaten:** noch nicht entschieden; Ersatzquelle nur als Plan vorbereiten.
- **Ende, entschieden (04.12.2026):** „mach das erstmal so bis zur 1. milliarden aber mit free play wenn man weitermachen will mit mehr perks dann danach usw“. Ziel des Spiels ist die erste Milliarde (Vermögen). Danach freies Spiel mit weiteren Zielen und Perks. **Umgesetzt (v0.52.0):** Kapitel 6 endet mit „Erste Milliarde“ statt „MONOLITH überholen“ (das ist jetzt ein Bonusziel). Im freien Spiel neu: Reparaturhalle (halb so viele Ausfälle), Hallen kaufen (keine Miete), zehn Milliarden. Krals Kaufangebot ist unverändert drin.

## Paket 21 – Dauer-Loop (05.12.2026)
- **Zitat:** „schreib einen prompt den ich mit "/" starten kann und mit loop und der arbeitet dann an dem game der soll das konstant verbessern testen nach sachen die kaputt sind oder sich nicht gut anfühlen“
- **Umgesetzt:** Skill `/hashwerk-loop` (Start: `/loop /hashwerk-loop`). Prüft jede Runde andere Bereiche, alles von Bugs bis Balance: „auf wirklich alles aber der soll nicht genau immer das gleiche angucken“.
- **Logikfehler und Namen:** „der soll auch so logik fehler finden wie das kabel auf dem boden oder die komischen namen der modis rausfinden und ändern: der soll sich immer an anderen populären games orientieren“
- **Freiheit:** Kleines und Mittleres selbst; Großes (Story, neue Systeme, etwas wegnehmen) mit Frage parken, „ausser er ist sich ganz sicher“, dann darf er auch neue Features, Events oder Fähigkeiten einbauen.
- **Menge und Abgabe:** viel pro Runde, Subagents erlaubt, Abo-Kontingent voll nutzen. Jede Runde Commit, Push und Artifact.
- **Stopp:** wenn er 2–3 Runden lang wirklich nichts mehr findet. „am ende der loop soll alles auf main sein“
- **Selbst spielen:** „kann man da nicht mit skills arbeiten dass du das spiel besser testen sehen und spielen kannst um fehler zu finden?“ → Skill `/hashwerk-spielen` mit dem Fahrer `scripts/playtest/drive.mjs`.
- **Werkzeuge:** „der soll sich die sachen die er braucht selber runterladen“. Nur kostenlos, ohne Konten und Keys, Lizenz geprüft.

## Paket 22 – Zwei Fehler, die der Loop nicht gesehen hat (06.12.2026)
- **Monitor, wörtlich:** „ich wollte da doch den echetn bildschirm hat also der bildschirm der ist wenn man sich setzt soll da auch so drauf sein“. Der 3D-Monitor zeigt also dasselbe Bild wie der Browser, wenn man am PC sitzt (gleiche Seite, gleicher Reiter, gleiche Farben). Keine eigene Mini-Ansicht und keine Konsole. Die alte Vertreter-Deutung „Mini-Ansicht, aus 2–3 m lesbar“ war falsch.
- **Esc, wörtlich:** „esc um aus menüs zu kommen ist auch mega schlecht man geht eiunfach ins pause menü anstatt das menü zu schliessen das geht so nicht dass soll alles bnesser werden“. Esc schließt immer zuerst das offene Fenster, auch wenn die Maus gefangen war und man lange gelesen hat. Erst ein weiteres Esc öffnet die Pause.
- **Allgemein, wörtlich:** „es geht mir nicht um diesesn einen spezifischen fall sondern dass man es hinkriegt dass so fälle im allgemeinen verglichen werden“. Der Loop prüft deshalb jede Runde fest: wörtliche Wünsche gegen das Gebaute, dasselbe Ding an zwei Stellen gegeneinander und echte Browser-Bedingungen. Jeder Fehler, den der Auftraggeber selbst findet, wird zu einer allgemeinen Prüfung (`docs/loop/vergleiche.md`, Skill `hashwerk-loop` Schritt 1b).
- **Regel für den Vertreter:** Wörtlich vor Auslegung. Widerspricht eine Deutung einem wörtlichen Satz, gilt der Satz.

## Paket 23 – Spiel fertig für Steam 1.0 (06.12.2026, Fragen am Anfang der Runde)
- **Auftrag, wörtlich:** „bau das spiel fertig, das es einen anfang ein endde immer interressant bleibt und genau so bei steam veröffentlicht werden kann und richtig gut verkauft wird. stell mir die fragen am anfang“
- **Start:** „Gleich Vollversion 1.0“ statt Early Access. Preis: „9,99 €“.
- **Kursdaten:** „Gleich ersetzen“: Bitstamp ab 2012, für 2010–2011 das Mt.Gox-Archiv (Restrisiko, weil es dafür keine saubere Lizenz gibt). Es bleiben echte Kurse, nur die Quelle wechselt.
- **Sprachen:** Deutsch, Englisch und weitere: „französisch niederländisch, Chinesisch (vereinfacht), Russisch, Spanisch, Portugiesisch (BR)“. Übersetzt wird ohne Muttersprachler-Prüfung.
- **Ruhige Phasen:** „Aufträge von Leuten“: Papa, Opa, Lindqvist und Co. melden sich mit kleinen Aufträgen mit Frist. Belohnung: Geld, Punkte, Beziehung.
- **ASIC 2013, wörtlich:** „hinweis dann wenn es sie gibt“. Deniz meldet sich, wenn die ersten ASICs wirklich zu haben sind. Keine Vorbestellung und keine Vorwarnung im Dezember.
- **Erklären, wörtlich:** „sachen besser erklären wie zb vorsdpulen etc orientier dich an anderen games“
- **Einbauen:** Pakete tragen (Karton an der Tür aufheben, zum PC tragen, dort auspacken) und Fjordhalle nach Fläche (kleine Racks brauchen weniger Platz). **Nicht gewählt:** Verkaufs-Rückblick, Zimmer über dem Laden.
- **ICO, wörtlich:** „mach das raus dass soll einfacher sein ohne anwalt etc so sachen sind zu kompliziert. das komplizierte soll es sein eine funktionierende farm aufzubauen mit pcs in rigs und kühlern etc“
  - **Regel daraus:** Schwer sein soll der Aufbau der Farm (PCs, Rigs, Kühlung, Strom, Platz). Papierkram wie Anwälte, Aufsicht oder Prospekte bleibt draußen oder wird ganz einfach.
- **Balance:**
  - Entspannt gibt keinen Coin-Bonus mehr, das Mining bleibt echt. Entspannt hilft dafür mit mehr Startgeld, billigeren Teilen und weniger Pech.
  - Der Ertrag richtet sich nach der echten Difficulty statt nach fest 144 Blöcken am Tag.
  - Autotuning bleibt, wie es ist (nicht gewählt).
- **Shop im Baum:** „Im Baum lassen“. Gebrauchtmarkt und Vorbestellen bleiben Knoten im Fähigkeiten-Baum.
- **Store-Grafiken:** „Ich, aus dem Spiel“. Capsules, Header, Screenshots und das Trailer-Skript entstehen aus dem Spiel selbst.
- **Umgesetzt (Runde 6b, v0.59.0):** Alle 14 Fähigkeiten, die als „Bald“ im Baum standen, sind gebaut. Gebrauchtmarkt und Vorbestellen bleiben, wie gewünscht, Knoten im Baum. Leitsatz dabei: Jede Fähigkeit wirkt an einer Stelle, die man im Spiel sieht, und lohnt sich in ihrer Zeit; Gebrauchtware ist billiger als neu, aber nie billiger, als der Händler fürs Gerät zahlt.

## Paket 24 – Esc, zum dritten Mal (06.12.2026, mit Video)
- **Wörtlich:** „das mit dem esc hat immer noch nicht geklappt wie kann das sein? es öffnet imer noch das pause menü fix das zuerst bis es klappt und bitte in allen menüs uind überarbeite die mit kritischen subagents noch,al komplett“
- **Im Video:** Am PC sitzen, Esc: Die Kamera fährt zurück, und im selben Moment geht die Pause auf. Zweimal hintereinander, in der Desktop-App von Claude (Chromium).
- **Regel daraus:** Ein Druck, eine Handlung. Esc gilt erst beim Loslassen als fertig: Was ein Esc schließt, darf nicht durch dasselbe Esc (Halten, Loslassen, Wiederholung) noch etwas anderes auslösen. Geprüft wird Esc nur noch so, wie ein Mensch es drückt: gehalten, im echten Browser, mit echter Tastatur.
- **Danach:** Alle Menüs werden von kritischen Prüfern komplett durchgegangen und überarbeitet, nicht nur Esc.
- **Umgesetzt (Runde 6.2, v0.58.0):** Drei Prüfer haben alle Menüs im echten Chrome durchgespielt, vier Fixer haben die Funde behoben. Leitsätze dabei: nichts springt unter der Maus, nichts liegt übereinander, kein grauer Knopf, der nichts tut, dieselbe Sache heißt überall gleich, Laden fragt nach, bevor Fortschritt weg ist.

## Paket 25 – Kompletter Umbau (10.12.2026)
- **Wortlaut:** „Kompletter Umbau dieses Spiels: deutlich schönere, aufwendigere und etwas realistischere Optik und komplett neue, bessere Spielmechaniken.“ Dazu: „Alle Spielmechaniken werden neu entworfen und neu gebaut: mehr Tiefe und ein besseres Spielgefühl (Steuerung, Feedback, Balancing, Progression).“
- **Vertreter:** (Deutung, nicht sein Wort) Neu wird der Betrieb der Farm: Wärme im Raum, Stromkreise, Staub und Zustand, Vorfälle in Echtzeit, Steuerung. Echte Kurse, Story, Fähigkeiten-Baum, Börse, Shop, Selbst-Bauen und Mini-Spiele bleiben. Grund: Sie stehen in den Grundregeln oder wurden ausdrücklich gewünscht.
- **Vertreter:** Abgeleitete Leitplanken für den Umbau: Putzen je Rack, nicht je Karte. Robi putzt ab der Werkstatt. Niemand muss wegen eines Schalters zu einem anderen Standort laufen. Vorspulen bremst nur, wenn Handarbeit am aktuellen Standort nötig ist. Alte Spielstände bekommen 14 Tage Schonfrist. Kein Springen, die Leertaste bleibt das Tempo.
- **Offen:** Ist der Umfang so gemeint, oder sollen auch Baum, Shop und Börse neu? Die vier Fragen stehen in `docs/fuer-mich.md`.

## Paket 26 – Umbau, Teil 2 (10.12.2026, nachts)
- **Wörtlich, 16:29 Uhr:** „mach weitwer an dem original prompt bis 21 uhr alles komplett überarbieten /harness“
- **Wörtlich, 22:44 Uhr:** „ja übernimm das und mach dann weiter bis morgen“
- **Deutung des Planers (nicht sein Wort):** Auch Shop und PC-Bau, Fähigkeiten-Baum, Börse und Aufträge werden überarbeitet, innerhalb der Grundregeln und der wörtlichen Wünsche in diesem Profil.
- **Vertreter:** (Deutung, nicht sein Wort) Worauf sich „das“ um 22:44 Uhr bezieht, weiß ich nicht sicher. Ich lese es als: Nachtrag der zweiten Sitzung übernehmen, dann am ersten Auftrag weiterarbeiten.
- **Vertreter:** Meine Deutung in Paket 25 („Baum, Börse, Shop bleiben“) ist durch den Satz von 16:29 Uhr überholt: Auch diese Teile werden angefasst. Seine wörtlichen Einzel-Wünsche gelten aber weiter. Der Widerspruch steht unter „Offene Fragen“.
- **Vertreter:** Nachts wird nur dazugebaut, nichts weggenommen. Jedes Paket ist ein eigener Commit und einzeln rückbaubar.
- **Vertreter:** Befunde der Helfer, im Code nachgesehen: Es sind 23 Aufträge, nicht 22. Sechs davon rechnen schon mit Schaltern, Temperatur und Defekten; Staub und Zustand nutzt keiner. Der Ast „Betrieb“ hat schon sechs Knoten. Der Konfigurator zeigt schon Rechenleistung, Verbrauch, Ertrag, Gewinn und Amortisation; es fehlen Abwärme und Stromkreis. Lindqvists Angebote kommen als Nachricht, im Shop steht nichts. Gebrauchtware hat nur A/B/C, kommt aber mit 100 % Zustand und ohne Staub an.
- **Vertreter, Aufträge:** Elf neue Aufträge mit Staub, Zustand und Kreis-Last. Geplatzt heißt: Die Person fragt 60 Tage nicht mehr. Keine Beziehung −1, weil an der Beziehung Vorteile hängen und der Auftrag freiwillig ist. „Keine Zeit“ kostet weiter nichts.
- **Vertreter, Gebrauchtmarkt:** A/B/C bekommt echten Zustand und Staub, dazu einen Verkäufer. Kein eigener „Ansehen“-Knopf, die Werte stehen gleich auf der Karte („kurz und knapp“). Handeln ist ein neuer Knoten „Feilschen“, einmal je Angebot. Die Preis-Untergrenze bleibt.
- **Vertreter, Shop:** Die Vorauswahl im Konfigurator und der bezahlbare Bausatz-Vorschlag bleiben. Neu sind die Zeilen Abwärme und Stromkreis mit Warnung. Lindqvists offenes Angebot steht zusätzlich als Kachel oben im Shop.
- **Vertreter, Baum:** Der Tooltip bekommt eine zweite Zeile „Wo: …“. Zwei neue Knoten (Feilschen, Limit-Kauf). Weitere Betriebs-Knoten erst, wenn es dafür neue Handgriffe gibt: „Noch nicht gebaute Fähigkeiten erscheinen nicht im Baum“.
- **Vertreter, Börse:** Bleibt „Ganz simpel“. Dazu nur Limit-Kauf als Knoten, erst nach Deniz' Nachricht zum Kaufen. Kein Kurs-Wecker: Die Limit-Order erledigt dasselbe mit weniger Knöpfen.
- **Vertreter, verworfen:** „Lindqvist braucht 5 Rigs“ (er ist Großhändler und verkauft selbst Miner, das wäre ein Logikfehler).

## Paket 27 – Wirklich alles, auch Oberfläche, Chats und Grafik (10.12.2026, 23:15 Uhr)
- **Wörtlich:** „es soll alles komplett überarbeitet werden, also auch so wie man mit leuten schreibt, die ganze ansicht etc und mit look updaten meinte ich du sollst alle graphiken nochmal anpassen“
- **Damit beantwortet:** die offene Frage „Umfang“ aus Paket 26. Es wird nicht nur dazugebaut: Auch die ganze Oberfläche (alle Fenster, HUD), die Art, wie man mit Leuten schreibt (Nachrichten/Chats), und alle Grafiken werden neu angepasst.
- **Deutung des Planers (nicht sein Wort):** „Grafiken“ meint beides, die 3D-Welt (Licht, Material, Modelle) und die Bilder der Oberfläche (Symbole, Fensterrahmen, Karten). Die Grundregeln und wörtlichen Einzel-Wünsche (echte Kurse, keine Prozent-Boni, kurze Texte, Esc-Regel, Ausblenden statt Ausgrauen) gelten weiter.
