// Inviting a friend: a link that leads straight into the room. Whoever opens it is asked for nothing but, at most, to sign in
// or play as a guest first.
import { CODE_LETTERS, validCode } from '../online/protocol';

const KEY = 'room';

/** The room an address leads to, or null. A code that was typed small, or with a dot behind it, still counts. */
export function roomIn(search: string): string | null {
  const code = [...(new URLSearchParams(search).get(KEY) ?? '').toUpperCase()].filter((c) => CODE_LETTERS.includes(c)).join('');
  return validCode(code) ? code : null;
}

/** The address that leads into a room. Of what else is in this page's address, only the test server's is kept. */
export function inviteLink(code: string, at: { origin: string; pathname: string; search: string } = location, dev: boolean = import.meta.env.DEV): string {
  const to = new URL(at.pathname, at.origin);
  to.searchParams.set(KEY, code);
  const match = dev && new URLSearchParams(at.search).get('match');
  if (match) to.searchParams.set('match', match);
  return to.href;
}

let waiting = typeof location === 'undefined' ? null : roomIn(location.search);

/** This page was opened by an invitation that has not been followed yet. */
export const invited = (): boolean => waiting !== null;

/** The room to go to, once: loading the page again later must not go there a second time. */
export function takeInvite(): string | null {
  const code = waiting;
  waiting = null;
  if (code) {
    const url = new URL(location.href);
    url.searchParams.delete(KEY);
    history.replaceState(null, '', url);
  }
  return code;
}

/** Hands the invitation to the phone's own sharing, or copies it. */
export async function sendInvite(code: string, share: boolean): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const url = inviteLink(code);
  if (share && navigator.share) {
    try {
      await navigator.share({ title: 'ZAIKORA', text: `Fight me in ZAIKORA! Room ${code}`, url });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      // sharing refused: copying may still work
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}
