// A short fingerprint of a whole fight. Two machines that computed the same fight have the same one.

const number = new DataView(new ArrayBuffer(8));

export class StateHash {
  private a = 0x811c9dc5;
  private b = 0x9e3779b9;

  private word(n: number): void {
    this.a = Math.imul(this.a ^ n, 0x01000193);
    this.b = Math.imul((this.b << 13) | (this.b >>> 19), 5) + (Math.imul(n, 0xcc9e2d51) ^ 0xe6546b64);
    this.a ^= this.a >>> 15;
  }

  /** Adds a value and, for lists and plain objects, everything in it. An object with an `id` counts as that id. */
  add(v: unknown): this {
    if (typeof v === 'number') {
      // Every bit counts, so even the smallest difference shows. (There is more than one NaN; -0 is made 0.)
      number.setFloat64(0, Number.isNaN(v) ? NaN : v + 0);
      this.word(number.getInt32(0));
      this.word(number.getInt32(4));
    } else if (typeof v === 'string') {
      this.word(v.length + 0x5000);
      for (let i = 0; i < v.length; i++) this.word(v.charCodeAt(i));
    } else if (typeof v === 'boolean') this.word(v ? 0x71 : 0x70);
    else if (v === null || v === undefined) this.word(0x60);
    else if (Array.isArray(v)) {
      this.word(v.length + 0x6000);
      for (const x of v) this.add(x);
    } else if (typeof v === 'object') {
      const id = (v as { id?: unknown }).id;
      if (typeof id === 'string') return this.add(id);
      for (const x of Object.values(v)) this.add(x);
    }
    return this;
  }

  get hex(): string {
    const part = (n: number): string => (n >>> 0).toString(16).padStart(8, '0');
    return part(this.a) + part(this.b);
  }
}
