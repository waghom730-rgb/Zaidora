// Bundles the match server with the fight it shares with the game into one file for Node.
import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: false,
  build: { ssr: 'match-server/index.ts', outDir: 'dist-match', target: 'node22', minify: false, rollupOptions: { output: { entryFileNames: 'server.mjs' } } },
});
