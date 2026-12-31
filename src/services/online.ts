// The one connection to the match server that every online screen shares. Null when this build knows no server: then there is
// no ONLINE on the menu and nothing ever connects.
import { profile } from './profile';
import { OnlineClient } from '../online/OnlineClient';

function address(): string {
  if (import.meta.env.DEV) {
    const asked = new URLSearchParams(location.search).get('match');
    if (asked) return asked;
  }
  return (import.meta.env.VITE_MATCH_SERVER as string | undefined) ?? (import.meta.env.DEV ? `ws://${location.hostname}:8790/play` : '');
}

/** Kept for this tab only: a reload comes back to the match, another tab does not take it over. */
const KEY = 'zaikora.match';
const store = {
  get(): string | null {
    try {
      return sessionStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  set(token: string | null): void {
    try {
      if (token) sessionStorage.setItem(KEY, token);
      else sessionStorage.removeItem(KEY);
    } catch {
      // storage blocked: a reload loses the match
    }
  },
};

/** Kept for every tab: a friend's messenger opens the same link in a new one each time. */
const SEAT = 'zaikora.seat';
const lastSeat = {
  get(): string | null {
    try {
      return localStorage.getItem(SEAT);
    } catch {
      return null;
    }
  },
  set(token: string): void {
    try {
      localStorage.setItem(SEAT, token);
    } catch {
      // storage blocked: the link asks for a new place
    }
  },
};

const url = address();
export const online: OnlineClient | null = url ? new OnlineClient({ url, store, lastSeat }) : null;

const guest = `Guest ${100 + Math.floor(Math.random() * 900)}`;
/** What the other player sees. */
export const playerName = (): string => (profile.online ? profile.username : guest);
