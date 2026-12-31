// Every message between a browser and the match server. A browser only ever asks and presses buttons: there is no message for
// damage, health, energy, time or a win, and one that carries anything it shouldn't is refused whole.
import { validButtons } from './buttons';
import type { Decision, Seat, Side, SideStats } from './OnlineMatch';
import type { MultiplayerInput } from './replay';
import { PROTOCOL_VERSION, isMode, type MatchSetup, type OnlineFighterId, type OnlineMode } from './rules';

export type RoomState = 'CREATED' | 'WAITING' | 'CONNECTED' | 'MODE_SELECT' | 'TEAM_SELECT' | 'READY_CHECK' | 'COUNTDOWN' | 'IN_MATCH' | 'PAUSED' | 'RESULTS' | 'CLOSED';

/** No letters or digits that look alike. */
export const CODE_LETTERS = 'ACDEFGHJKLMNPQRTUVWXY3479';
export const CODE_LENGTH = 5;
export const validCode = (v: unknown): v is string => typeof v === 'string' && v.length === CODE_LENGTH && [...v].every((c) => CODE_LETTERS.includes(c));

export const NAME_MAX = 16;
/** A name to show: letters, digits, space, _ and -. */
export const cleanName = (v: unknown): string => (typeof v === 'string' ? v.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, NAME_MAX) : '') || 'Guest';

/** Most inputs in one message. */
export const BUNDLE_MAX = 32;

export interface Versions {
  protocol: number;
  simulation: string;
  ruleset: string;
  data: string;
}

export type ClientMessage =
  | { t: 'hello'; versions: Versions; name: string }
  | { t: 'create' }
  /** `seat`: the session this browser last had. If it belongs to this room, the place is still theirs. */
  | { t: 'join'; code: string; seat?: string }
  /** Back after a lost connection. `have`: canonical frames already here; `at` and `hash`: the last check that was made. */
  | { t: 'resume'; token: string; have: number; at: number; hash: string }
  /** The one who runs the room only: at first its maker. */
  | { t: 'mode'; mode: OnlineMode }
  | { t: 'next' }
  /** With four: the others move round by one place, so everyone's partner can be anyone. */
  | { t: 'partners' }
  | { t: 'back' }
  | { t: 'team'; team: OnlineFighterId[] }
  | { t: 'unlock' }
  /** `config`: what this player saw and agrees to. */
  | { t: 'ready'; config: string }
  | { t: 'loaded' }
  | { t: 'in'; inputs: MultiplayerInput[] }
  | { t: 'hash'; frame: number; hash: string }
  /** `stop`: which stop this answers. An answer to an earlier one says nothing. */
  | { t: 'synced'; stop: number; frame: number; hash: string }
  | { t: 'rematch' }
  | { t: 'leave' }
  | { t: 'pong'; id: number };

export interface PlayerView {
  name: string;
  connected: boolean;
  /** Has a team, still secret until both have. */
  locked: boolean;
  ready: boolean;
  /** Wants to fight again. */
  again: boolean;
  /** Your own, or everyone's once all have chosen. */
  team: OnlineFighterId[] | null;
  /** Round trip in ms, or null before it is known. */
  ping: number | null;
}

export interface RoomView {
  code: string;
  state: RoomState;
  mode: OnlineMode;
  /** Your place, and that of whoever runs the room. */
  you: Seat;
  host: Seat;
  /** One entry per place: two, or four. */
  players: Array<PlayerView | null>;
  /** What "ready" agrees to. */
  config: string | null;
}

/** Why a match stands still. */
export type PauseReason = 'waiting' | 'disconnected' | 'mismatch';
export type EndReason = Decision | 'left' | 'timeout' | 'interrupted' | 'mismatch';

export interface MatchSummary {
  matchId: string;
  mode: OnlineMode;
  /** By seat. */
  names: string[];
  teams: [OnlineFighterId[], OnlineFighterId[]];
  winner: Side | null;
  by: EndReason;
  /** With four: the seats whose players left on the way, and the damage each did. */
  gone: Seat[];
  dealt: number[];
  /** The side that gave the match up, by leaving or not coming back. */
  forfeit: Side | null;
  seconds: number;
  rounds: [number, number];
  stats: [SideStats, SideStats];
  finalFrame: number;
  finalStateHash: string;
  /** Played again from its record on the server with the same result. */
  verified: boolean;
}

export type ErrorCode = 'outdated' | 'noRoom' | 'full' | 'notHost' | 'badTeam' | 'badState' | 'badMessage' | 'tooFast' | 'busy' | 'session' | 'changed';

export type ServerMessage =
  | { t: 'welcome'; versions: Versions }
  | { t: 'error'; code: ErrorCode; message: string }
  /** `again`: the place they had before, not a new one. */
  | { t: 'session'; token: string; again?: true }
  | { t: 'room'; room: RoomView }
  | { t: 'start'; matchId: string; playerId: string; seat: Seat; setup: MatchSetup; names: string[]; delay: number }
  | { t: 'loading'; ready: boolean[] }
  | { t: 'go' }
  /** Canonical frames, the same for everyone: the buttons of every seat, from frame `from` on. */
  | { t: 'f'; from: number; i: number[][] }
  | { t: 'quality'; seat: Seat; ok: boolean }
  /** This seat's player is out of the match for good. The partner fights on. */
  | { t: 'gone'; seat: Seat }
  /** All stop at `frame`. `left`: ms until the match is given up. */
  | { t: 'paused'; stop: number; why: PauseReason; frame: number; missing: boolean[]; left: number }
  /** Everything needed to carry on. `rebuild`: compute the match again from its first frame. */
  | { t: 'sync'; stop: number; rebuild: boolean; frame: number }
  | { t: 'resume'; delay: number; next: number; wait: number }
  | { t: 'end'; summary: MatchSummary }
  | { t: 'ping'; id: number; rtt: number | null }
  | { t: 'closed'; why: string };

// ------------------------------------------------------------------ checking what a browser sent

type Raw = Record<string, unknown>;
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const whole = (v: unknown, max = 1e7): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;
const hash = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{16}$/.test(v);
const only = (o: Raw, ...keys: string[]): boolean => Object.keys(o).every((k) => k === 't' || keys.includes(k));
const plain = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

const INPUT_KEYS = ['matchId', 'playerId', 'frame', 'sequence', 'buttons', 'previousFrame', 'protocolVersion'];
const isInput = (v: unknown): v is MultiplayerInput =>
  plain(v) && Object.keys(v).length === INPUT_KEYS.length && INPUT_KEYS.every((k) => k in v) &&
  text(v.matchId, 32) && text(v.playerId, 32) && whole(v.frame) && whole(v.sequence) && whole(v.previousFrame) && v.protocolVersion === PROTOCOL_VERSION && validButtons(v.buttons);

const CHECK: Record<ClientMessage['t'], (m: Raw) => boolean> = {
  hello: (m) => only(m, 'versions', 'name') && text(m.name, 64) && plain(m.versions) && whole(m.versions.protocol) && ['simulation', 'ruleset', 'data'].every((k) => text((m.versions as Raw)[k], 32)),
  create: (m) => only(m),
  join: (m) => only(m, 'code', 'seat') && text(m.code, 16) && (m.seat === undefined || text(m.seat, 400)),
  resume: (m) => only(m, 'token', 'have', 'at', 'hash') && text(m.token, 400) && whole(m.have) && whole(m.at) && (m.hash === '' || hash(m.hash)),
  mode: (m) => only(m, 'mode') && isMode(m.mode),
  next: (m) => only(m),
  partners: (m) => only(m),
  back: (m) => only(m),
  team: (m) => only(m, 'team') && Array.isArray(m.team) && m.team.length <= 3 && m.team.every((x) => text(x, 16)),
  unlock: (m) => only(m),
  ready: (m) => only(m, 'config') && text(m.config, 120),
  loaded: (m) => only(m),
  in: (m) => only(m, 'inputs') && Array.isArray(m.inputs) && m.inputs.length > 0 && m.inputs.length <= BUNDLE_MAX && m.inputs.every(isInput),
  hash: (m) => only(m, 'frame', 'hash') && whole(m.frame) && hash(m.hash),
  synced: (m) => only(m, 'stop', 'frame', 'hash') && whole(m.stop) && whole(m.frame) && hash(m.hash),
  rematch: (m) => only(m),
  leave: (m) => only(m),
  pong: (m) => only(m, 'id') && whole(m.id),
};

/** The message, or null if it isn't one, to the letter. */
export function parseClient(raw: string): ClientMessage | null {
  let m: unknown;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!plain(m) || typeof m.t !== 'string' || !Object.hasOwn(CHECK, m.t)) return null;
  return CHECK[m.t as ClientMessage['t']](m) ? (m as unknown as ClientMessage) : null;
}
