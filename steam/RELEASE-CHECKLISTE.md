# Release-Checkliste Steam (HASHWERK 1.0)

Alles mit Konto, Geld, Upload oder Store-Änderung machst **du** selbst. Hier im Repo ist nur vorbereitet; nichts wurde hochgeladen oder veröffentlicht.

## Schon erledigt (im Repo)

- [x] Store-Texte DE/EN, Sprachen, Systemanforderungen, Tags, Inhaltsangaben: `steam/STORE.md`
- [x] Bilder: 8 Screenshots 1920 × 1080, alle Capsules, Library-Grafiken, Seitenhintergrund, Icons: `steam/assets/` (neu erzeugen mit `node scripts/steam/assets.mjs`)
- [x] 38 Steam-Erfolge mit API-Namen, Texten DE/EN und „versteckt“-Kennzeichen: `steam/achievements.json` (aus den Spieldaten: `node scripts/steam/achievements.mjs`), Symbole farbig und grau in `steam/assets/achievements/`
- [x] Erfolge im Spiel angeschlossen: neuer Erfolg → `src/main.js` → `electron/preload.cjs` → `electron/steam.cjs` (steamworks.js). Beim Laden werden alle schon erreichten Erfolge noch einmal gemeldet. Ohne Steam oder ohne App-ID passiert nichts, das Spiel läuft normal.
- [x] Steam-Overlay wird beim Start eingeschaltet (`electron/steam.cjs`)
- [x] Desktop-Build für Windows: `node scripts/desktop.mjs win` → `release/HASHWERK-win32-x64/` (nimmt aus `steam/` nur `steam_appid.txt` mit)
- [x] „Early Access“ aus dem Hauptmenü entfernt (dort stehen Versionsnummer und Feedback-Knopf)
- [x] Trailer-Drehbuch und Aufnahmeweg: `steam/TRAILER.md`

## Vor dem Steamworks-Konto (kann sofort)

- [ ] Versionsnummer auf 1.0.0 setzen (`package.json`, steht noch auf 0.56.x – erscheint im Hauptmenü)
- [ ] Übersetzungen: Die Wörterbücher in `src/i18n/` sind leer. Im Store nur die Sprachen ankreuzen, die wirklich im Build sind. Englisch zuerst.
- [ ] Rechtliches aus `CREDITS.md` klären: Mt.-Gox-Kurse 2010/11 (keine Lizenz bekannt) kurz anwaltlich prüfen lassen; Bitstamp-Freigabe schriftlich holen (partners@bitstamp.net)
- [ ] Hinweis im Pausenmenü anpassen: Dort steht noch „Fan-Projekt“ und „Coin Metrics Community Data (CC BY-NC 4.0)“, obwohl die Daten ersetzt sind. Für ein Verkaufsprodukt raus damit (gleiches in den Credits am Spielende, `src/data/finale.js`).
- [ ] Systemanforderungen einmal echt prüfen: älterer Büro-Laptop (Grafik „Niedrig“) und Spiele-PC (Grafik „Hoch“); Werte in `steam/STORE.md` anpassen
- [ ] Trailer aufnehmen und schneiden (`steam/TRAILER.md`)

## Steamworks-Konto und App

- [ ] Konto bei Steamworks anlegen (partner.steamgames.com), Firmen- bzw. Personendaten, Bankverbindung, Steuer-Interview, Identitätsprüfung
- [ ] Steam-Direct-Gebühr bezahlen (100 US-Dollar je Spiel; kommt nach 1.000 $ Umsatz zurück). Ab Bezahlung gilt eine Wartezeit von 30 Tagen bis zum frühesten Release.
- [ ] App anlegen → **App-ID** notieren
- [ ] App-ID in `steam/steam_appid.txt` eintragen (statt 0)
- [ ] Feedback-Knopf auf die Steam-Diskussionen umstellen (`FEEDBACK_URL` in `src/main.js`, Adresse `https://steamcommunity.com/app/<App-ID>/discussions/`) – sag Bescheid, dann stelle ich es um

## Store-Seite ausfüllen

- [ ] Name, Kurzbeschreibung, „Über dieses Spiel“ (DE als Hauptsprache, EN dazu) aus `steam/STORE.md`
- [ ] Genre und Tags aus `steam/STORE.md` (Reihenfolge beachten)
- [ ] Sprachen-Tabelle (nur, was im Build übersetzt ist)
- [ ] Systemanforderungen Mindestens/Empfohlen
- [ ] Bilder hochladen (Liste mit Dateinamen in `steam/STORE.md`, Abschnitt „Bilder“): Screenshots, Header, Small, Main, Vertical, Seitenhintergrund
- [ ] Library-Grafiken: Capsule, Header, Hero, Logo (Logo-Position in der Vorschau über dem Hero setzen)
- [ ] Community-Icon (184 × 184) und Client-Icon (32 × 32 `.ico`) unter „Community Assets“ / „Client Images“
- [ ] Trailer hochladen (MP4, 1920 × 1080)
- [ ] Content Survey: keine Gewalt; Spielgeld-Handel; **keine** Blockchain, keine echten Kryptowährungen, keine NFTs; KI-Frage ehrlich beantworten (siehe `steam/STORE.md`)
- [ ] Rechtlicher Hinweis in die Beschreibung: „Spiel, keine Anlageberatung. Alle Namen sind erfunden.“
- [ ] Store-Seite zur Prüfung einreichen (Valve braucht einige Werktage)

## Erfolge, Cloud

- [ ] Stats & Achievements: 38 Erfolge anlegen, **API-Name genau wie in `steam/achievements.json`** (`ACH_FIRSTSALE` …), Name und Beschreibung DE/EN, „Hidden“ wo `hidden: true`, Symbole aus `steam/assets/achievements/` (`<id>.png` erreicht, `<id>_gray.png` nicht erreicht). Danach „Publish“.
- [ ] Steam Cloud (Auto-Cloud): Stamm `WinAppDataRoaming`, Unterordner `HASHWERK/saves`, Muster `*.json`. Kein Code nötig; die Spielstände liegen unter `%APPDATA%\HASHWERK\saves`.

## Coming Soon

- [ ] Seite als „Coming Soon“ freischalten, **mindestens 2 Wochen** vor dem Release (Steam verlangt das). Besser früher: Wunschlisten sammeln.
- [ ] Release-Datum eintragen (oder „Demnächst“)

## Build hochladen (selbst, mit steamcmd/SteamPipe)

- [ ] `node scripts/desktop.mjs win` → Ordner `release/HASHWERK-win32-x64/`
- [ ] Depot für Windows anlegen, Startoption: `HASHWERK.exe`
- [ ] Mit dem Steamworks-SDK (ContentBuilder/steamcmd) hochladen und den Build auf den Zweig `default` setzen – das machst du selbst, hier läuft kein steamcmd
- [ ] Über den Steam-Client installieren und testen: startet, Overlay (Umschalt+Tab) geht, ein Erfolg wird freigeschaltet (z. B. ersten Bitcoin verkaufen → „Hallo Welt“), Spielstand bleibt nach Neustart, Beenden speichert. Protokoll: `%APPDATA%\HASHWERK\logs\hashwerk.log` (Zeilen „Steam: …“)
- [ ] Build zur Prüfung einreichen

## Preis und Release

- [ ] Preis: 9,99 € (Basis in US-Dollar wählen, Regionalpreise prüfen; Euro muss 9,99 € sein). Optional Launch-Rabatt.
- [ ] Prüfung von Store-Seite und Build bestanden
- [ ] Release-Knopf drücken
- [ ] Nach dem Start: Steam-Diskussionen beobachten, Fehlerberichte aus dem Feedback-Knopf sammeln
