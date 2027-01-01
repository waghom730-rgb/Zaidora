// Makes tools/listen/zaikora-sounds.html: one file that opens anywhere, with the game's own sound code inside.
//   node tools/listen/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const out = await build({
  configFile: false, logLevel: 'error', publicDir: false,
  build: { write: false, minify: true, lib: { entry: here('listen.ts'), formats: ['iife'], name: 'listen' } },
});
const code = (Array.isArray(out) ? out[0] : out).output[0].code.replaceAll('</script', '<\\/script');
writeFileSync(here('zaikora-sounds.html'), readFileSync(here('page.html'), 'utf8').replace('/*LISTEN*/', () => code));
console.log('tools/listen/zaikora-sounds.html', Math.round(code.length / 1024), 'kB');
