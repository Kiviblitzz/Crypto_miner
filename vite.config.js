import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

export default defineConfig({
  base: './',
  define: { __HW_VERSION__: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version) }, // Versionsnummer fürs Hauptmenü
  build: { chunkSizeWarningLimit: 1500 },
});
