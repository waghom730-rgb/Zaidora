// Proof of who someone is in a room: a signed note only the server can write. The room code lets a friend in; it never lets
// anyone take a player's place.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export interface Session {
  room: string;
  player: string;
  /** When it stops working. */
  until: number;
}

export class Sessions {
  private readonly secret: Buffer;

  constructor(secret: string) {
    this.secret = secret ? Buffer.from(secret) : randomBytes(32);
  }

  private sign(body: string): Buffer {
    return createHmac('sha256', this.secret).update(body).digest();
  }

  issue(s: Session): string {
    const body = Buffer.from(JSON.stringify([s.room, s.player, s.until])).toString('base64url');
    return `${body}.${this.sign(body).toString('base64url')}`;
  }

  /** The session, or null if it was forged, damaged or is too old. */
  read(token: string, now: number): Session | null {
    const [body, mark, more] = token.split('.');
    if (!body || !mark || more !== undefined) return null;
    const given = Buffer.from(mark, 'base64url');
    const right = this.sign(body);
    if (given.length !== right.length || !timingSafeEqual(given, right)) return null;
    try {
      const [room, player, until] = JSON.parse(Buffer.from(body, 'base64url').toString()) as [string, string, number];
      return until > now ? { room, player, until } : null;
    } catch {
      return null;
    }
  }
}

export const newId = (): string => randomBytes(9).toString('base64url');
