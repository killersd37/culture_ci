import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Le jeu reste livré en un seul fichier (dist/index.html), jouable en double-clic.
// Quand des images seront ajoutées (dossier public/ ou assets/), retirer viteSingleFile
// pour servir des fichiers séparés.
export default defineConfig({
  plugins: [viteSingleFile()],
  build: { target: 'es2022', chunkSizeWarningLimit: 3000 },
  server: { port: 5173 },
});
