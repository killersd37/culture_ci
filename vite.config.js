import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { existsSync, readdirSync } from 'node:fs';

// Voix enregistrées déposées dans public/voix (voir public/voix/LISEZMOI.md)
const voix = existsSync('public/voix') ? readdirSync('public/voix').filter(f => /\.(mp3|ogg|wav|m4a)$/i.test(f)) : [];

// Le jeu reste livré en un seul fichier (dist/index.html), jouable en double-clic.
// Quand des images seront ajoutées (dossier public/ ou assets/), retirer viteSingleFile
// pour servir des fichiers séparés.
export default defineConfig({
  define: { __VOIX__: JSON.stringify(voix) },
  plugins: [viteSingleFile()],
  build: { target: 'es2022', chunkSizeWarningLimit: 3000 },
  server: { port: 5173 },
});
