import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

// Zwei Arten zu bauen:
// - normal (npm run build, Playtests, Desktop): three.js (mit Addons) und die Spieldaten als eigene Dateien. Ändert sich nur der
//   Spielcode, bleibt three im Browser-Cache. Zum Start braucht das Spiel trotzdem alles, deshalb keine import()-Aufteilung.
// - --mode single (npm run build:single → scripts/build-single.mjs): EIN Modul, Schriften als data:-URL in der CSS,
//   damit play/HASHWERK.html und das Artifact als einzelne Datei laufen (relative Importe gäbe es dort nicht).
export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    base: './',
    define: { __HW_VERSION__: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version) }, // Versionsnummer fürs Hauptmenü
    build: {
      target: 'es2022', // main.js lädt die GLB-Modelle mit await auf oberster Ebene
      // Größter Teil im normalen Build: three ~630 kB, Spielcode ~800 kB. Im Ein-Datei-Build ist alles ein Modul (~1,8 MB), mit Absicht.
      chunkSizeWarningLimit: single ? 2500 : 900,
      assetsInlineLimit: single ? 1e8 : 4096,
      rollupOptions: {
        output: single ? {} : {
          manualChunks(id) {
            if (id.includes('/node_modules/three/')) return 'three';
            if (id.includes('/src/data/') || id.endsWith('/src/keys.js')) return 'data'; // Spieldaten (Kurse, Ereignisse, Hardware) und ihr einziger Import
            return undefined;
          },
        },
      },
    },
  };
});
