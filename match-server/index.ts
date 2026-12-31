import { readConfig } from './config';
import { startMatchServer } from './server';

const server = await startMatchServer(readConfig());
let once = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    if (once) return;
    once = true;
    void server.close().then(() => process.exit(0));
  });
}
