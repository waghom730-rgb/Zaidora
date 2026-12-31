import { defineConfig } from 'vite';

export default defineConfig({
  build: { ssr: true, outDir: 'dist-match/tools', target: 'node22', minify: false, rollupOptions: { input: { balance: 'tests/online/tools/balance.ts', 'balance.worker': 'tests/online/tools/balance.worker.ts', load: 'tests/online/tools/load.ts' }, output: { entryFileNames: '[name].mjs' } } },
});
