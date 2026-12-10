# Runde 7: Texte zentral (HASHWERK, i18n-Umstellung) – gemeinsamer Auftrag

HASHWERK ist ein deutsches 3D-Krypto-Mining-Tycoon (Three.js, Vite). Für Steam 1.0 sollen alle sichtbaren Texte durch die i18n-Funktionen laufen, damit sie danach übersetzt werden können (EN, FR, NL, ES, PT-BR, RU, ZH-Hans). Du stellst **nur deine Dateien** um (Liste unten). Andere Helfer arbeiten gleichzeitig an anderen Dateien: Fass keine andere Datei an.

**Arbeitskopie:** die vom Hauptagenten genannte (eigene Arbeitskopie oder git worktree je Helfer). Nicht committen – das macht der Hauptagent nach dem vollen Playtest.

**Lies zuerst:** `docs/i18n.md` (Regeln und Werkzeuge) und `src/i18n/index.js` (T, t, tn, num, money, monthYear, dateShort, LOC). Beispiele für schon umgestellten Code: `src/ui/geraete.js`, `src/sim/skills_geraete.js`, `src/data/einkauf.js`.

## Die wichtigste Regel
**Auf Deutsch muss jeder Text danach Zeichen für Zeichen genauso aussehen wie vorher.** Der Playtest (188 Szenarien) prüft deutsche Texte; jede Abweichung ist ein Fehler. `T` gibt auf Deutsch einfach den zusammengesetzten Text zurück, `tn(n, one, other)` setzt `{n}` ein: Schreib die Einzahl so, wie sie vorher dastand (stand da „1 Tag“, dann `tn(n, '{n} Tag', '{n} Tage')`, nicht „ein Tag“).

## Wie
- Sichtbare Texte (UI, Meldungen, Nachrichten, Ereignisse, Ziele, Tooltips, Knöpfe, Toasts, Namen von Gattungen wie „Grafikkarte“) mit `` T`…` ``, `t('…{name}…', { name })` oder `tn(…)` umschließen. Import aus `../i18n/index.js` (Pfad je nach Ordner).
- **Ganze Sätze.** Verkettungen (`'Du hast ' + n + ' Tage'`, `a + (x ? ' mehr' : '')`) zu einem Template je Satz bzw. je Zweig umbauen, so dass ein Übersetzer den ganzen Satz sieht. Bei mehr als zwei Platzhaltern oder unklarer Reihenfolge lieber `t()` mit Namen.
- **HTML im Satz bleibt im Text** (`` T`<b>${name}</b> ist da.` ``). Reines Markup ohne Wörter nicht umschließen; in HTML-Templates (`h(`…`)`) die sichtbaren Wörter umschließen, nicht Klassen oder Attribute (aber `title="…"`-Tooltips schon, mit `esc()` wie vorher).
- **Nicht umschließen:** IDs, Schlüssel, Event-Namen, CSS-Klassen, Tasten-Codes, Dateinamen, Spielstand-Felder, Log-/Konsolen-Texte für Entwickler, Texte, die zum Vergleichen dienen (`if (x === 'Grafikkarte')` – dann erst den Vergleich auf eine ID umstellen, wenn es einfach geht, sonst stehen lassen und im Bericht nennen). Eigennamen bleiben (Deniz, Papa, Opa Heinz, Kemal, Lindqvist, Jonas, Robi, Lindental, erfundene Firmen und Gerätemodelle), das Wort darum herum wird übersetzt.
- **Zahlen:** `toLocaleString('de-DE', …)` und eigene Tausenderpunkte durch `num(v, stellen)` ersetzen (auf Deutsch identisch). Geld- und Datums-Helfer, die es schon gibt (`fmtUSD`, `fmtDate`, `fmtNum` …), weiter benutzen; nur wer sie definiert, stellt sie innen um (siehe Datei-Liste).
- **Daten-Dateien** (`src/data/*`): Texte entstehen beim Laden – `T` auf Modulebene ist in Ordnung. Funktionen, die Texte bauen (`text: (s) => …`), stellen innen um.
- Texte, die als fertiger String im Spielstand landen (Logbuch, Chat), werden beim Entstehen übersetzt – das ist so gewollt.
- Ein Satz, der in mehreren Dateien vorkommt, darf gleich lauten (gleicher Schlüssel = eine Übersetzung). Kleine Unterschiede (Punkt am Ende) nicht angleichen – Deutsch bleibt identisch.

## Prüfen (ohne Browser)
1. `node --check <datei>` für jede geänderte Datei.
2. `node scripts/i18n/extract.mjs --raw <datei>` je Datei: Was übrig bleibt, sollte nur Fehlalarm sein (IDs, Vergleiche, Entwickler-Texte). Nenne die Zahl vorher/nachher.
3. **Deutsch identisch:** Für Daten-Dateien vorher (aus dem Basis-Commit: `git show HEAD:<pfad>` in eine Temp-Datei im selben Ordner kopieren ist unpraktisch wegen Importen – besser: `git stash` NICHT benutzen, andere arbeiten parallel!) so prüfen: Schreib ein kleines Node-Skript in einem Temp-Ordner außerhalb des Repos, das das Modul importiert und die exportierten Daten (Strings, auch Ergebnisse von Text-Funktionen mit einem Beispiel-Zustand, wo leicht möglich) als JSON ausgibt. Führe es einmal **vor** deiner ersten Änderung aus (Ausgabe speichern) und am Ende noch einmal; vergleiche mit `diff`. Für UI-Dateien: sorgfältig lesen, jede Änderung muss auf Deutsch dasselbe ergeben.
4. `node scripts/i18n/extract.mjs` (ohne Option) muss ohne Fehler laufen; nenne die Schlüsselzahl.

## Bericht (kurz, deutsch)
Dateien, Zahl der umgestellten Texte, `--raw` vorher/nachher je Datei, was absichtlich nicht umgestellt ist (mit Grund), Stellen mit Risiko (Vergleiche auf Texte, zusammengesetzte Sätze, die du umgebaut hast), Ergebnis des Deutsch-identisch-Vergleichs. Keine Commits, keine Änderungen außerhalb deiner Dateien.
