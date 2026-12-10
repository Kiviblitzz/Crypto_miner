# HASHWERK 2.0 – Game Design: Betrieb statt Tabelle

Stand 10.12.2026. Gilt für den Umbau auf dem Branch `umbau`. Ergänzt `docs/KONZEPT.md` (Story, Daten) und ersetzt dort die Abschnitte „Hitze & Strom“ und „3D & Steuerung“.

## 1. Leitidee

Die Farm ist ein echter Ort. Wärme, Strom, Staub und Ausfälle passieren räumlich und in Echtzeit, und man löst sie mit den Händen. Automatik muss man sich verdienen und hinstellen.

Der Leitsatz kommt aus dem Wunschprofil: „das komplizierte soll es sein eine funktionierende farm aufzubauen mit pcs in rigs und kühlern etc“.

## 2. Was bleibt, was ersetzt wird

**Bleibt unverändert**
- Story, Figuren, sechs Kapitel und sechs Standorte.
- Echte Kurse, echte Difficulty und die Ertragsformel (`Coins/Tag = eigene Hashrate / Netz × Emission`).
- Hardware-Katalog, Shop, Pakete tragen, Kontakte.
- Selbst bauen und Teile tauschen, Betriebssystem installieren, Mini-Spiele (Löten, Stecken, Lüfter).
- Fähigkeiten-Baum als Stern mit Punkten und Handgriffen, ohne Prozent-Boni.
- Börse „ganz simpel“, Rechnungen, Mahnungen, Kredit, Aufträge, Ereignisse.
- Esc-Regel („ein Druck, eine Handlung“), kurze Texte, Monitor zeigt dasselbe Bild wie der Browser.

**Wird ersetzt**

| Alt | Neu | Abschnitt |
|---|---|---|
| Eine Raumtemperatur je Standort | Luftstrom- und Wärmefeld im Raster, Ansaugtemperatur je Gerät | 4 |
| Eine Sicherung je Standort | Stromkreise mit träger Kennlinie, Schalter von Hand zurücklegen | 5 |
| Ausfall-Würfel | Staub und Zustand, Ausfälle kündigen sich an und sind vermeidbar | 6 |
| Simulation nur am Tagesende | Betriebssimulation im Stundentakt, Vorfälle „jetzt“ | 7 |
| Steifer Controller | Neuer Ego-Controller, Tragen, Halten-zum-Benutzen | 8 |
| Kapitelziele nur Menge und Geld | Betriebsziele und ein neuer Ast „Betrieb“ im Baum | 9 |

## 3. Kern-Loop

1. **Planen:** Geräte aufstellen. Die Vorschau zeigt Luftrichtung (Pfeil) und die Last des Stromkreises (Farbe).
2. **Betreiben:** Die Farm läuft. Wärmebild (Taste I) zeigt das echte Feld. Staub setzt sich ab.
3. **Reagieren:** Ein Kreis fliegt raus, ein Gerät wird zu heiß, ein Lüfter schleift. Alarm, Marker, hingehen, Handgriff.
4. **Verbessern:** Umstellen (Kaltgang/Warmgang), Abluft, drosseln, putzen, später Robi und Lastwächter.
5. **Wachsen:** Verkaufen oder halten, Rechnungen zahlen, nächster Standort.

Im Zeitraffer bremst das Spiel auf 1 h/s ab, wenn ein Vorfall Handarbeit braucht. Erledigt ihn Automatik, läuft die Zeit weiter.

## 4. Thermik 2.0 (`src/sim/thermik.js`)

**Modell.** Jede Zelle beschreibt die Übertemperatur ΔT über der Umgebung. Das Raster hat 0,5 m Zellweite, am Fjord 2 m. Bei gegebener Last gilt für das stationäre Feld:

`Σ k · (ΔT_Nachbar − ΔT) + Σ F_ein · ΔT_Quelle − Σ F_aus · ΔT + q − g · ΔT = 0`

- `q` [W]: Abwärme, die in die Zelle geblasen wird.
- `g` [W/K]: Ableitung nach draußen. Die alte Kühlleistung wird zum Leitwert: `g_gesamt = cool / 12`.
  - Raum (`baseCool`): je zur Hälfte gleichmäßig auf alle Zellen und auf die Zellen an den Wänden.
  - Klimageräte (`mobileac`, `splitac`, `evap`, `crac`): an ihrem Platz und zwei Zellen in Blasrichtung.
  - Abluft (`winvent`, `indfan`) wirkt in niedrigen Räumen am Gerät. Ab 5 m Deckenhöhe erfasst sie Luft auf offenen Rasterwegen bis 3 m um den Lüfter. Ihr Leitwert verteilt sich mit der Entfernung abnehmend auf diese Zellen. Vorhänge sperren den Weg, Gehäuse begrenzen ihn.
  - Standventilator (`fan`): 30 % seines Werts als Ableitung, der Rest als gerichtete Durchmischung über 3 m.
- `k` [W/K]: Durchmischung zwischen Nachbarzellen (Grundwert je Standort plus Luftströme).

Im Gleichgewicht gilt bei jeder Aufstellung `ΔT_Raum = 12 × Wärme / Kühlung`. Das Raster liefert die Zielwerte für Wärmebild, Einlässe und Platzwahl.

**Wärmeträgheit.** Bei 1× und 60× legt die Raumluft je Zeitschritt den Anteil `1 − exp(−dt/τ)` des verbleibenden Wegs zurück. Die Zeitkonstante beträgt in Wohnung, Keller und Werkstatt 8, 10 und 15 Spielminuten, in Halle, RZ und Fjord 20, 25 und 30 Minuten. Einlass und Chip folgen der Luft am Geräteplatz mit einer Zeitkonstante von 2 Spielminuten. Ein ausgeschalteter Miner kühlt am selben Platz weiter. Beim Versetzen behält er seine Temperatur. Eine Pause hält den Wärmeverlauf an.

Nach zwölf Raumzeitkonstanten gilt das Gleichgewicht exakt. Ab Stundentempo sowie bei einem übersprungenen Tagesrest gilt es schon im ersten Schritt. Läuft die Uhr bei 1× oder 60× über Mitternacht, bleibt die Wärme erhalten. Beim Laden und beim ersten Aufbau eines Standorts startet die Thermik am Gleichgewicht.

**Auto-Betrieb.** Bei 1× und 60× dürfen rentable Auto-Geräte die freie Anschlussleistung zum Anheizen nutzen. Erreicht die gemessene Standorttemperatur 38 °C, pausieren die vom Gleichgewichtsplan vorgesehenen Geräte. Ein so pausiertes Gerät läuft erst wieder an, wenn der Plan es freigibt und der Raum auf höchstens 35 °C abgekühlt ist. „Immer an“ bleibt von der Leistungsplanung ausgenommen. Ab Stundentempo und beim Tagesvorspulen gilt der Gleichgewichtsplan sofort.

Während des Anheizens kennzeichnet `per.get(uid).willPause` betroffene Geräte. `summary[id].heatPauseSoon` zählt die bevorstehenden Pausen, bei Regalen jeden Einschub einzeln. Der Standortvorfall `heatPause` meldet mit `fac` und `count`, wie viele laufende Geräte bei diesem Eingriff pausiert haben.

**Geräte.** Ein laufender Miner saugt vorn an und bläst hinten aus. Seine Front folgt `rot`. Der Luftstrom `F = Abwärme / 12 K` trägt die angesaugte Wärme vom Einlass zum Auslass. In niedrigen Räumen mischt der Auslass die nächsten zwei Zellen mit.

**Halle, RZ und Fjord.** Am Boden mischt sich die Luft schwächer. Der Abluftstrahl trägt Wärme in Blasrichtung bis zum nächsten Hindernis oder rund 1,5 m weit (auf Rasterzellen aufgerundet). Hat er freie Bahn, gehen drei Viertel seiner Abwärme in die durchmischte Luft über den Geräten. Trifft er vorher auf ein Hindernis, bleibt die Wärme im Gang. Durch Lücken an den Rackseiten kann sie zum Einlass zurückströmen. Jedes Vorhangsegment sperrt die Rasterkanten auf seinem Meter Reihenlänge.

**Ansaugtemperatur.** `tIn = Umgebung + ΔT der Zelle vor dem Gerät`. Unter niedrigen Decken mischt das Feld fünf Teile Raumluft mit einem Teil lokalem Rasterwert. In hohen Räumen bestimmt der lokal verbliebene Wärmeanteil die Temperaturunterschiede. Steigt das Raum-Mittel um mehr als 12 K, wächst auch bei freiem Einlass der Anteil warmer Raumluft. Staub erhöht `tDev` um `6 K × Staub²`, ein schleifender Lüfter um weitere 3 K.

**Folgen je Gerät** (bisher je Standort):
- Drosselung ab 38 °C: `max(0,35, 1 − 0,05 × (tDev − 38))`.
- Selbstabschaltung ab 46 °C. Bei 1× und 60× prüft der Schutz jede Spielsekunde. Das Gerät fährt nach frühestens 2 Stunden unter 40 °C von selbst wieder hoch. Jede Abschaltung kostet Zustand.
- Verschleiß hängt an `tDev` (Abschnitt 6).

**Standort-Temperatur.** Das HUD zeigt `summary[id].temp`. Ihr Ziel `tempTarget` ist das nach Leistung gewichtete Mittel der Chip-Zieltemperaturen der laufenden Geräte, bei Stillstand die Umgebung. `tMax` ist der wärmste aktive Einlass. Jeder `per`-Eintrag enthält `tIn` und `tDev` sowie die Ziele `tInTarget` und `tDevTarget`. Das Wärmebild liest das aktuelle Raster über `thermalField(id)`, die Platzwahl das stationäre `fieldTarget`.

**Umgebung.** Die Referenztemperatur für Raster und Standort ist `21 + Standort + Jahreszeit`. `devTemp(uid)` enthält zusätzlich den Tagesgang von ±2,5 °C mit der wärmsten Stunde um 15 Uhr. In Echtzeit bestimmt diese Gerätetemperatur Drosselung, Verschleiß und Selbstabschaltung. Die Tagesabrechnung nutzt weiterhin das Tagesmittel.

**Eichung (Tests).**
- R1: Das Feldmittel liegt für jede Aufstellung innerhalb ±10 % der alten Formel.
- R2: Ein einzelner PC in der Wohnung liegt innerhalb ±1,5 K der alten Formel.
- R3: 20 Rigs in der Werkstatt, zwei Reihen Rücken an Rücken (Warmgang) mit Abluft am Gangende: mittleres `tIn` nicht höher als die alte Formel. Dieselben Rigs hintereinander in Blasrichtung: das letzte mindestens 4 K wärmer.
- R4: Ein Gerät um 180° drehen ändert `tIn` des Nachbarn.
- R5: Volles RZ (200 Racks) löst in unter 30 ms, der Abruf aus dem Zwischenspeicher in unter 0,1 ms.
- R6: Die automatische Platzwahl (`freeSpot`) stellt so auf, dass typische Dichten höchstens 2 K über der alten Formel liegen.
- Halle am 1. August, 12 S9 mit 15,876 kW. Bläst eine Reihe in die nächste, liegt ihr betroffener Einlass im Mittel mindestens 6 K über dem wärmeren Reihenmittel im Warmgang. Vier geschlossene Racklücken bringen im Vorhangtest mindestens 3 K gegenüber offenen Lücken.
- Ein Industrie-Abluftlüfter senkt die Einlässe in seiner Nähe mindestens doppelt so stark wie am anderen Hallenende. Ein freier S9 und vier S19 mit je 5 m Abstand bleiben innerhalb 1 K ihrer bisherigen Einlasstemperaturen.
- Die frische Berechnung über `thermalField('halle')` mit 60 voll bestückten Racks soll im Mittel unter 2 ms dauern. Der Zeittest lässt auf geteilten Rechnern bis zu 5 ms zu.

**Sichtbar.** Das Wärmebild färbt den Boden nach dem echten Feld. Beim Aufstellen zeigt ein Pfeil die Blasrichtung.

## 5. Stromkreise (`src/sim/stromkreis.js`)

**Kreise.** Jede Ausbaustufe hat eine Zahl Stromkreise. Der Boden ist in gleich viele Zonen geteilt (A, B, C …). Ein Gerät hängt am Kreis seiner Zone.

| Standort | Stufe 1 | Stufe 2 | Stufe 3 |
|---|---|---|---|
| Wohnung | 1 | 1 | – |
| Keller | 2 | 3 | 6 |
| Werkstatt | 4 | 6 | 8 |
| Halle | 8 | 10 | 12 |
| RZ, Fjord | 12 | 12 | 12 |

Jeder Kreis trägt `Anschluss / Kreise × 1,25`. Die Summe der Kreise liegt also 25 % über dem Hauptanschluss. Beides zählt: der Hauptanschluss wie bisher, die Kreise räumlich.

**Umstecken.** Im Inspektor lässt sich ein Gerät mit einem Verlängerungskabel an den Kreis einer Nachbarzone hängen.

**Träge Kennlinie.** Je Kreis läuft ein Wärmespeicher `h` von 0 bis 1 mit, Auslastung `r = Last / Tragfähigkeit`:
- `r ≤ 1,0`: `h` fällt um 0,5 je Stunde.
- `1,0 < r ≤ 1,13`: hält dauerhaft (`h` höchstens 0,5).
- `1,13 < r ≤ 1,45`: `h` steigt um `(r − 1) × 1,2` je Stunde, der Schalter fällt nach 2–6 Stunden.
- `r > 1,45`: fällt innerhalb der Stunde. `r > 2`: sofort.

**Schalter raus.** Die Geräte am Kreis stehen, ohne Ertrag und ohne Abwärme. Zurücklegen: am Sicherungskasten des Standorts von Hand (`resetBreaker`). Ist der Kreis noch überlastet, fällt er schnell wieder (`h` startet bei 0,6).

**Andere Standorte.** Niemand muss wegen eines Schalters durch die Stadt laufen: An Standorten, an denen man gerade nicht ist, wird der Schalter nach 6 Stunden zurückgelegt (Hausmeister). Mit Lastwächter sofort.

**Lastwächter.** Ein Gerät zum Hinstellen (Fähigkeit im Ast „Betrieb“). Es schaltet an seinem Standort Geräte ab, bevor ein Kreis fällt, und legt Schalter selbst zurück. Kein Prozent-Bonus.

**Einstieg.** Die Wohnung hat einen Kreis, da ändert sich nichts. Kreise tauchen erst im Keller auf. Beim ersten gefallenen Schalter erklärt Papa den Kasten in einer Nachricht.

**Tuning wirkt.** Eco und Leistungsziel senken die Watt, also auch Ampere und Abwärme: Ein gedrosseltes Gerät mehr passt auf den Kreis.

## 6. Zustand statt Würfel (`src/sim/zustand.js`)

Jedes Gerät hat `dust` (0–1) und `hp` (0–100).

**Staub.** Wächst je Betriebstag um `0,004 × Standortfaktor` (Wohnung 1,0 · Keller 1,4 · Werkstatt 1,2 · Halle 0,8 · RZ 0,25 · Fjord 0,15). Wirkung: bis +6 K auf `tDev`, sichtbar am Modell, hörbar. Zum Putzen (`cleanDevice`) E halten. Von Hand wird der staubigste Einschub sauber, mit der Fähigkeit „Druckluft“ das ganze Rack. Ab der Werkstatt kann Robi das Putzen lernen.

**Zustand.** Sinkt je Tag um:
- 0,02 fürs Alter,
- `0,05 × (tDev − 32) / 6`, wenn `tDev` über 32 °C liegt,
- 1,5 je Selbstabschaltung und 0,3 je gefallenem Schalter unter Last.

Die alten Faktoren (`fx('fail')`, Turbo ×1,5, Wartung ×0,7, Staubfilter, Reparaturhalle ×0,5, Schwierigkeit) wirken auf diese Raten.

**Stufen.**
- unter 40: „Lüfter schleift“ (hörbar, +3 K). Lüftertausch (Mini-Spiel) hebt auf mindestens 70.
- unter 20: „instabil“ (Hashrate ×0,85).
- 0: defekt, weiter mit den bekannten Reparaturen. Nach der Reparatur 85.

Wartung gibt +40. Ein kleiner Rest-Zufall bleibt (0,0002 je Tag). In Kapitel 0 sinkt nichts.

**Eichung.** Eine gepflegte Farm (unter 30 °C, geputzt) hat weniger Ausfälle als früher, eine vernachlässigte (38 °C, verstaubt) deutlich mehr.

## 7. Betrieb in Echtzeit (`src/sim/betrieb.js`)

`opsStep(stunden)` läuft aus der Spielschleife mit dem Zeitfortschritt und füllt in `advanceDay` den Rest des Tages auf. Schrittweite höchstens eine Stunde.

**Offener Punkt zur Tagesabrechnung.** Für den letzten Tagesabschnitt gelten der Geräteplan und die Ereignisfaktoren des Folgetags, auf die das Spiel geeicht ist. Endet eine Anschlussbeschränkung um Mitternacht, können deshalb für Geräte, die am Ereignistag stillstanden, Ertrag und Stromverbrauch anfallen.

**Vorfälle** (`s.inc[]`, Ereignis `incident`): Schalter raus, Selbstabschaltung, Lüfter schleift, instabil, stark verstaubt. Jeder Vorfall hat eine Ursache aus der Simulation und einen Handgriff als Lösung.

**Rückmeldung.** Alarmton nach Art des Vorfalls, eine Zeile im HUD mit Ort, Marker am Gerät oder Kasten, Notlicht am Kreis.

**Zeitraffer.** Über 1 h/s bremst das Spiel auf 1 h/s, wenn der Vorfall Handarbeit am aktuellen Standort braucht. Abschaltbar in den Einstellungen.

**Alte Spielstände.** `dust = 0,2`, `hp = 90`, 14 Spieltage Schonfrist ohne Schalter, Abschaltungen und Zustandsverlust, dazu eine Nachricht von Deniz.

## 8. Steuerung und Spielgefühl (`src/world/player.js`)

- Geschwindigkeit mit Beschleunigung (28 m/s²) und Reibung statt An/Aus. Gehen 2,6 m/s, Sprint ×1,7 mit +6° Sichtfeld.
- Ducken (Augenhöhe 1,0 m, Taste V, weich) für den Blick unter Tische und in untere Rack-Fächer. Kein Springen: Die Leertaste bleibt das Tempo.
- Kopfwippen nach Tempo, weiches Abfedern auf Treppen, Stufen bis 0,25 m.
- **Halten-zum-Benutzen** mit Ring nur für lange Handgriffe (Putzen, Tragen, Schalter). Normales E bleibt ein Druck.
- **Tragen:** Geräte bis 25 kg (Tower, Rig, ASIC, Ventilator) aufheben, tragen, mit Vorschau absetzen. Schwer macht langsam.
- Rückmeldung zu jeder Aktion: Ton, kurzer Wackler bei Schalter und Abschaltung, Staubwolke beim Putzen.

## 9. Progression und Balancing

- **Neuer Ast „Betrieb“** im Fähigkeiten-Baum: Druckluft (ganzes Rack auf einmal), Lüftertausch, Lastwächter, Kaltgang-Einhausung (Vorhang zum Hinstellen, trennt Gänge), Robi putzt, Robi legt Schalter um. Regeln des Baums bleiben.
- **Betriebsziele** als freiwillige Bonusziele ab Kapitel 2. „Eine Woche ohne gefallenen Schalter“, „Kein Einlass über 32 °C bei mindestens 15 kW“ und „Alle Geräte über 80 % Zustand am Monatsende“ bringen einmalig Erfahrung.
- **Aufträge:** Die Arten `noTrip`, `cool`, `intact` rechnen mit den neuen Größen.
- **Schwierigkeit:** Entspannt = Staub und Verschleiß halb so schnell. Schwer = 1,3-fach.
- **Leitplanke:** Der Balance-Langlauf bleibt ohne P0/P1. Die Bots putzen monatlich und legen Schalter zurück. Kapitel-Daten liegen innerhalb ±15 % der Basis.

## 10. Tests

- Jede Mechanik hat Node-Tests in `test/` (`npm test`, ohne Browser).
- Playwright-Szenarien prüfen den Spielfluss (Schalter umlegen, Putzen, Wärmebild, Tragen).
- Nach jeder Etappe: `npm test`, Langlauf (`--quick`), voller Playtest.
