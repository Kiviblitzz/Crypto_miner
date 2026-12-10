# HASHWERK – Credits und Lizenzen

Spiel, keine Anlageberatung. Alle Namen, Firmen, Börsen und Geräte im Spiel sind erfunden; ausgenommen sind die unten genannten Datenquellen.

## Im Spiel enthalten

| Was | Lizenz | Urheber |
|---|---|---|
| [three.js](https://threejs.org) 0.170 (3D-Grafik) | MIT | © 2010–2024 three.js authors |
| Schrift Fredoka | SIL Open Font License 1.1 | © 2016 The Fredoka Project Authors |
| Schrift Nunito | SIL Open Font License 1.1 | © 2014 The Nunito Project Authors |
| Bitcoin-Kurse ab 01.01.2012 (`src/data/btc_daily.js`) | Bitstamp-API-Bedingungen: kommerzielle Nutzung und Weitergabe erlaubt („Bitstamp allows the incorporation and redistribution of our exchange data for commercial purposes.“) | [Bitstamp](https://www.bitstamp.net) (offizielle API, Tageskerzen BTC/USD) |
| Bitcoin-Kurse 18.07.2010–31.12.2011 (`src/data/btc_daily.js`) | keine Lizenz bekannt (**Restrisiko**, siehe unten) | Mt.Gox-Handelsdaten aus dem Archiv von bitcoincharts.com (`mtgoxUSD.csv.gz`, Kopie: [randypng/mtgox-history](https://github.com/randypng/mtgox-history)) |
| Netz-Hashrate und Difficulty bis 26.03.2026 (`src/data/btc_daily.js`) | CC0 1.0 (Zeitstempel); Werte selbst berechnet | [Bitcoin Block Arrival Time Dataset](https://github.com/bitcoin-data/block-arrival-times) |
| Netz-Hashrate und Difficulty ab 26.03.2026 (Periodenmittel, `src/data/btc_daily.js`) | MIT (Checkpoints); Werte selbst berechnet | © 2011–2024 The Electrum developers, [Electrum](https://github.com/spesmilo/electrum) `checkpoints.json` |

**Stand der Kursdaten (06.12.2026):** Die Coin-Metrics-Daten (CC BY-NC 4.0) sind ersetzt; `src/data/btc_daily.js` wird mit `scripts/kursdaten/build_btc_daily.py` neu gebaut.
- **2010-07-18 bis 2011-12-31 (Mt.Gox):** Für das bitcoincharts-Archiv ist keine Lizenz bekannt. Das Restrisiko ist bewusst in Kauf genommen; vor dem Release kurz anwaltlich prüfen lassen.
- **Ab 2012-01-01 (Bitstamp):** Die API-Seite erlaubt die kommerzielle Weitergabe, verweist aber zugleich auf ein „commercial use Data License Agreement“. Empfohlen: schriftliche Bestätigung per Mail an partners@bitstamp.net einholen und ablegen (Entwurf in [docs/kursdaten-plan.md](docs/kursdaten-plan.md)).
- Börsennamen stehen hier nur als Quellenangabe; keine Börse unterstützt oder empfiehlt das Spiel.

## Nur in der Desktop-Version

| Was | Lizenz |
|---|---|
| Electron 45 | MIT |
| steamworks.js (optional) | MIT |

## Nur im Store-Material (`steam/assets/`)

| Was | Lizenz | Urheber |
|---|---|---|
| Symbole der Steam-Erfolge (Emoji) | Apache License 2.0 | Noto Color Emoji, © Google LLC |

## Selbst gemacht

3D-Modelle, Texturen, Geräusche und Musik entstehen im Spiel per Code. Keine fremden Assets, keine Logos, keine Aufnahmen.
