// Match records: the last few in memory, and in a folder if one is set, where the oldest are removed. They hold buttons and
// made-up ids, no names or addresses.
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { MatchReplay } from '../src/online/replay';
import type { Log } from './log';
import type { Diagnostics } from './MatchHost';

export class Replays {
  readonly recent: MatchReplay[] = [];
  private writing: Promise<void> = Promise.resolve();

  constructor(private readonly keep: number, private readonly dir: string, private readonly log: Log) {}

  add(r: MatchReplay, diagnostics: readonly Diagnostics[]): void {
    this.recent.push(r);
    while (this.recent.length > this.keep) this.recent.shift();
    if (!this.dir) return;
    const name = `${Date.now()}-${r.matchId}${diagnostics.length ? '-differs' : ''}.json`;
    this.writing = this.writing.then(async () => {
      await mkdir(this.dir, { recursive: true });
      await writeFile(path.join(this.dir, name), JSON.stringify({ ...r, diagnostics }));
      const mine = (await readdir(this.dir)).filter((f) => /^\d+-[\w-]+\.json$/.test(f)).sort();
      for (const f of mine.slice(0, Math.max(0, mine.length - this.keep))) await rm(path.join(this.dir, f));
    }).catch((e: unknown) => this.log.warn('replay not saved', { error: String(e) }));
  }

  /** When everything asked for so far is written. */
  get settled(): Promise<void> {
    return this.writing;
  }
}
