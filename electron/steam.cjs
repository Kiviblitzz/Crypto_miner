'use strict';
// Steam (optional). steamworks.js wird nur geladen, wenn eine App-ID gesetzt ist:
// Umgebungsvariable HASHWERK_STEAM_APPID oder steam/steam_appid.txt (0 = aus). Ohne Steam läuft das Spiel genauso, alle Aufrufe liefern dann false/null.
const fs = require('fs');
const path = require('path');

const ACH_RE = /^[A-Za-z0-9_]{1,64}$/;

function readAppId(appRoot) {
  const env = process.env.HASHWERK_STEAM_APPID;
  let raw = env != null && env !== '' ? env : null;
  if (raw == null) { try { raw = fs.readFileSync(path.join(appRoot, 'steam', 'steam_appid.txt'), 'utf8'); } catch (e) { raw = '0'; } }
  const id = Number.parseInt(String(raw).trim(), 10);
  return Number.isInteger(id) && id > 0 ? id : 0;
}

function createSteam({ appRoot, log }) {
  const appId = readAppId(appRoot);
  let sw = null, client = null;
  // Erfolge, die Steam (noch) nicht angenommen hat – z. B. weil die Spielerdaten kurz nach dem Start noch nicht geladen sind.
  // Ein Zeitgeber versucht sie erneut; er hält die App nicht am Leben (unref).
  const pending = new Set();
  let timer = null, tries = 0;
  const RETRY_MS = 5000, MAX_TRIES = 24; // zwei Minuten lang, danach wieder beim nächsten Melden
  const activate = (id) => {
    if (client.achievement.isActivated(id)) return true;
    return !!client.achievement.activate(id); // steamworks.js speichert dabei gleich (StoreStats)
  };
  const retry = () => {
    timer = null;
    if (!client || !pending.size) return;
    for (const id of [...pending]) {
      try { if (activate(id)) { pending.delete(id); log(`Steam: Erfolg ${id} freigeschaltet (nachgereicht)`); } } catch (e) { /* später nochmal */ }
    }
    if (pending.size && ++tries < MAX_TRIES) schedule();
  };
  const schedule = () => { if (!timer) { timer = setTimeout(retry, RETRY_MS); if (timer.unref) timer.unref(); } };
  const steam = {
    appId,
    ok: () => !!client,
    pending: () => [...pending],
    // vor app.whenReady() aufrufen: verbindet sich mit dem laufenden Steam-Client und schaltet das Steam-Overlay ein
    start() {
      if (!appId) { log('Steam: aus (keine App-ID)'); return false; }
      try { sw = require('steamworks.js'); } catch (e) { log(`Steam: steamworks.js nicht ladbar: ${e.message}`); return false; }
      try { client = sw.init(appId); } catch (e) { client = null; log(`Steam: nicht verbunden (App-ID ${appId}): ${e.message}`); return false; }
      try { sw.electronEnableSteamOverlay(); } catch (e) { log(`Steam: Overlay nicht aktiv: ${e.message}`); }
      log(`Steam: verbunden (App-ID ${appId}, Spieler ${steam.name() || '?'})`);
      return true;
    },
    // id = API-Name aus Steamworks (ACH_…, siehe steam/achievements.json). true = bei Steam freigeschaltet (auch: war es schon).
    // false ohne Steam oder wenn Steam ablehnt; dann wird es im Hintergrund erneut versucht.
    unlock(id) {
      if (!client || typeof id !== 'string' || !ACH_RE.test(id)) return false;
      try {
        if (activate(id)) { if (pending.delete(id)) log(`Steam: Erfolg ${id} freigeschaltet`); else log(`Steam: Erfolg ${id} gemeldet`); return true; }
      } catch (e) { log(`Steam: Erfolg ${id}: ${e.message}`); }
      if (!pending.has(id)) { pending.add(id); log(`Steam: Erfolg ${id} noch nicht angenommen, versuche es erneut`); }
      tries = 0; schedule();
      return false;
    },
    name() {
      if (!client) return null;
      try { return client.localplayer.getName() || null; } catch (e) { return null; }
    },
  };
  return steam;
}

module.exports = { createSteam, readAppId };
