// Everything about the match server that can be set from outside, with its usual value. All times in milliseconds.

export interface Config {
  port: number;
  host: string;
  /** Pages allowed to connect, e.g. https://zaidora.vercel.app. Empty: any (refused in production). */
  origins: string[];
  /** Behind a host's proxy: the visitor's address is in x-forwarded-for. */
  trustProxy: boolean;
  /** Signs session tokens. Made up at every start when missing: rooms live in memory anyway. */
  secret: string;
  maxRooms: number;
  maxPerAddress: number;
  /** A room nobody joined, or where nothing happens. */
  waitExpiry: number;
  idleExpiry: number;
  /** In the lobby, how long a lost player's place is kept. */
  lobbyGrace: number;
  /** The same for whoever made the room, once a friend is there: they may still be in the app they sent the invitation with. */
  hostGrace: number;
  /** In a match. */
  reconnect: number;
  /** All the pauses one player may cause in a match. */
  pauseBudget: number;
  loadTimeout: number;
  heartbeat: number;
  /** No answer to the heartbeat for this long: the connection is gone, whatever it says. */
  heartbeatDead: number;
  /** A frame this late is shown as a poor connection, and this late stops the match. */
  unstable: number;
  stall: number;
  /** No match goes on longer than this. */
  matchTimeout: number;
  /** Messages per second, and how many may come at once. */
  rate: number;
  burst: number;
  /** Tries to join or come back, per address and minute. */
  joinsPerMinute: number;
  roomsPerMinute: number;
  /** Bad messages before a connection is closed. */
  strikes: number;
  keepReplays: number;
  /** Folder for match records. Empty: only the last few are kept, in memory. */
  replayDir: string;
  /** Needed to read /metrics. Empty: nobody can. */
  metricsToken: string;
  logLevel: 'debug' | 'info' | 'warn' | 'silent';
}

type Env = Record<string, string | undefined>;

export function readConfig(env: Env = process.env): Config {
  const n = (key: string, usual: number, least = 0): number => {
    const v = env[key];
    if (v === undefined || v === '') return usual;
    const x = Number(v);
    if (!Number.isFinite(x) || x < least) throw new Error(`${key} must be a number of at least ${least}, not "${v}"`);
    return x;
  };
  const c: Config = {
    port: n('PORT', 8790),
    host: env.HOST ?? '0.0.0.0',
    origins: (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean),
    trustProxy: env.TRUST_PROXY === '1',
    secret: env.SESSION_SECRET ?? '',
    maxRooms: n('MAX_ROOMS', 200, 1),
    maxPerAddress: n('MAX_CONNECTIONS_PER_ADDRESS', 8, 1),
    waitExpiry: n('ROOM_WAIT_MS', 10 * 60_000, 1000),
    idleExpiry: n('ROOM_IDLE_MS', 15 * 60_000, 1000),
    lobbyGrace: n('LOBBY_GRACE_MS', 30_000),
    hostGrace: n('HOST_GRACE_MS', 120_000),
    reconnect: n('RECONNECT_MS', 15_000),
    pauseBudget: n('PAUSE_BUDGET_MS', 45_000),
    loadTimeout: n('LOAD_TIMEOUT_MS', 45_000, 1000),
    heartbeat: n('HEARTBEAT_MS', 1000, 50),
    heartbeatDead: n('HEARTBEAT_DEAD_MS', 6000, 200),
    unstable: n('UNSTABLE_MS', 350, 50),
    stall: n('STALL_MS', 1500, 100),
    matchTimeout: n('MATCH_TIMEOUT_MS', 20 * 60_000, 1000),
    rate: n('RATE_PER_SECOND', 150, 60),
    burst: n('RATE_BURST', 300, 60),
    joinsPerMinute: n('JOINS_PER_MINUTE', 20, 1),
    roomsPerMinute: n('ROOMS_PER_MINUTE', 10, 1),
    strikes: n('STRIKES', 20, 1),
    keepReplays: n('KEEP_REPLAYS', 50),
    replayDir: env.REPLAY_DIR ?? '',
    metricsToken: env.METRICS_TOKEN ?? '',
    logLevel: (env.LOG_LEVEL as Config['logLevel']) || 'info',
  };
  if (env.NODE_ENV === 'production' && !c.origins.length) throw new Error('ALLOWED_ORIGINS must name the game\'s address in production');
  return c;
}
