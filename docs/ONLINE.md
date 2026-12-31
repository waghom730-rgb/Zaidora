# ZAIKORA Online

Two people, each with one fighter or a team of two or three, or four people two against two, meet in a private room: by an invitation link, or by its five-letter code. This page is for
whoever works on it or runs it: the rules, how it works, how to run and check it, and what to do before and after it goes live.

**State:** built and tested on one computer, and part of the live game's code. Without a match server's address the game shows no ONLINE entry at all,
so nothing changes for players until `VITE_MATCH_SERVER` is set.

## Rules

| | 1 VS 1 | 2 VS 2 | TAG 2 VS 2 | TAG 3 VS 3 |
| --- | --- | --- | --- | --- |
| In the code | `1v1` | `4p` | `2v2` | `3v3` |
| People | 2 | 4 | 2 | 2 |
| Fighters each | 1 | 1 | 2 | 3 |
| In the arena at once | 2 | 4 | 2 | 2 |
| Length | best of 3 rounds, 60 s | best of 3 rounds, 90 s | one round, 120 s | one round, 180 s |

- Kai, Mira, Ren, Kaen and Yoru. No fighter twice in a team; both players may pick the same one.
- Everyone starts the same: 100 health, no energy, all four abilities, no levels, items, mastery ranks, fusions or Dragon Tempest.
- **Swapping** (`G`, R3 or VIEW, or the SWAP button): only while free to act, then 4 seconds until the next. The new fighter runs
  in and can be hit on the way. Whoever waits wins back 1 health a second, at most half of what they lost while last fighting.
- **Knockout in a team:** 100 frames of pause with the clock stopped, then the next one runs in from well away.
- **Time up:** the most health left in the whole team wins. Level: sudden death, the first clean hit wins, a draw after 30 s.
- In 1v1 energy carries over between rounds, as in the rest of the game. A double knockout is fought again, up to 5 rounds.
- **Leaving** loses the match. **Losing the connection** gives 15 s to come back, 45 s in all per match. If both are gone, nobody
  wins. If it was already decided, the result stands.
- Nothing is earned, and nothing is written to a save.

**2 VS 2, with four people:**

- Partners can't hurt each other and can walk through each other. A blow meets one opponent.
- Each fighter faces the nearer opponent. The swap key or button turns to the other one, and that choice holds for a while.
- Partners share one combo, with the same limits as anybody's: 14 hits, then the opponent is let go.
- Whoever is knocked out stays out until the next round; the partner fights on. The round ends when both of a side are out.
- **Leaving, or not coming back in time,** takes only that player out of the match. The side loses when both have gone.
- The room's host can change the partners before the fighters are chosen. If the host leaves, the room passes to somebody else.
- Nobody can come in during a match. Afterwards a free place can be filled by a new invitation.

**Inviting:** INVITE A FRIEND opens the phone's sharing, or copies a link on a computer. The link (`?room=CODE`) leads straight
into the room; a new player signs in or plays as a guest first. While nobody has come, the room stays open for ten minutes even
if its maker is in another app. Once the friend is there, the maker has two minutes to be back.

All numbers are in [`src/online/rules.ts`](../src/online/rules.ts). Online balance is changed there, never in the campaign's numbers.

## How it works

Deterministic lockstep. Each browser sends only its buttons, 3 to 12 frames ahead of when they count (more on a slow connection).
The server puts all players' buttons in order, sends them to everyone, and computes the fight itself. All browsers compute the same
fight from the same buttons. Every 60 frames each says what its fight looks like (a hash), and the server compares it with its own.

- A missing button stops everyone at the same frame. Nothing is guessed, so nothing is ever taken back.
- States that differ stop the match; the wrong side computes it again from the first frame. If it still differs, nobody wins.
- A browser cannot say "I hit" or "I won": there is no such message.
- The page can be loaded again in the middle of a match: a signed note in the tab brings it back.

| Where | What |
| --- | --- |
| `src/online/OnlineMatch.ts` | The fight: teams, rounds, clock, hash. No drawing, no chance, no real time |
| `src/online/lockstep.ts`, `OnlineClient.ts`, `protocol.ts` | The browser's half, and every message |
| `src/scenes/Online*.ts` | Lobby, versus, fight, results |
| `match-server/` | Rooms, limits, the server's copy of the fight, records |

**When changing the fight:** anything in `src/combat`, `src/entities` or `OnlineMatch.ts` raises `SIMULATION_VERSION`; any message
raises `PROTOCOL_VERSION`. Browsers with other versions are told to reload. `Math.random`, `Math.pow`, `Math.sin` and clocks must
stay out of the fight: engines disagree about them. A test looks for them.

## Running it here

```
npm run match-server          the server on port 8790
npm run dev                   the game, which then finds it by itself
```

Open the game in two windows. A phone in the same network can join at `http://<this computer>:5173` after `npm run dev -- --host`.

## Checking it

| Command | What |
| --- | --- |
| `npm test` | The rules, 10,000 frames twice over, two players over real sockets, bad connections, dishonest messages |
| `node tests/browser/run.mjs online online-team online-lost online-touch online-pad online-invite online-four` | Two real pages, and four for 2 VS 2: 1v1, teams, reloads and lost connections, a phone, a controller, invitations. They need a free graphics chip |
| `node tests/browser/run.mjs engines` | Chrome, Firefox and Safari's engine compute the same fights |
| `npm run balance -- 300` | Bots on every pairing and on teams |
| `npm run load-test -- 150 4p` | That many matches at once on one server; without a mode, 3v3 |

Measured on 30 December 2026, on an Apple laptop:

- **Load:** 150 matches of 3v3 at once, every one at 60 frames a second: 34% of one core, 131 MB. A small hosted machine is
  several times slower, so run the load test there before raising `MAX_ROOMS`.
- **Load with four people,** 31 December 2026, same laptop: 100 matches of 2 VS 2 at once at 60 frames a second: 32% of one core,
  143 MB. 100 of 3v3 right after: 29%, 132 MB.
- **Balance** (1v1 only; 2 VS 2 has not been measured): 7,500 1v1 matches between bots: Kai 50%, Mira 41%, Ren 45%, Kaen 57%, Yoru 57%. Before the online-only
  adjustment (Mira deals 12% more, Ren 10% more) they were at 56, 34, 38, 61 and 60. Bots are no people: look again after real matches.

## Settings of the server

| Name | Usual | What |
| --- | --- | --- |
| `NODE_ENV` | | `production` when hosted |
| `ALLOWED_ORIGINS` | none | **Needed in production.** The game's address, e.g. `https://zaidora.vercel.app`; several with commas |
| `PORT` | 8790 | Most hosts set it |
| `LOBBY_GRACE_MS`, `HOST_GRACE_MS` | 30000, 120000 | How long a place in the lobby is kept, for the friend and for the room's maker |
| `TRUST_PROXY` | 0 | `1` behind a host's proxy, or every player seems to come from one address |
| `SESSION_SECRET` | made at start | Signs the notes for coming back. Any long random text |
| `METRICS_TOKEN` | none | Without it `/metrics` does not exist |
| `MAX_ROOMS` | 200 | |
| `REPLAY_DIR`, `KEEP_REPLAYS` | none, 50 | Where match records go, and how many are kept |
| `LOG_LEVEL` | info | `debug`, `info`, `warn`, `silent` |

Times and limits are in [`match-server/config.ts`](../match-server/config.ts).

## Going live

Nothing here has been done. Each step needs the owner's approval.

1. **Host:** one always-on process that accepts WebSockets, near the players. It must be **one** instance: rooms live in its
   memory. It needs no database and no disk. Not the save server, and not a free plan that falls asleep.
   Build `npm ci && npm run match-server:build`, start `node dist-match/server.mjs`, health check `/health`.
2. Set `NODE_ENV=production`, `ALLOWED_ORIGINS`, `TRUST_PROXY=1` (behind a proxy), `SESSION_SECRET` and `METRICS_TOKEN`.
3. Check `https://<host>/health`, then run `MATCH_URL=wss://<host>/play ORIGIN=<the game> npm run load-test -- 5`.
4. **Try it before players see it:** a Vercel preview with `VITE_MATCH_SERVER=wss://<host>/play` (and the preview's address in
   `ALLOWED_ORIGINS`). Two people, two homes, one of them on a phone.
5. Set `VITE_MATCH_SERVER` for production and deploy the game. Only now does ONLINE show on the menu.

**Every update of the fight's rules** needs both: first the match server, then the game. In between, pages with the other version
are told to reload. Restarting the server ends the matches on it without a winner, so do it at a quiet hour.

### On a VPS with Coolify

The repository holds two servers. Coolify's automatic choice starts the save server, so the build has to be named:

| In Coolify | Value |
| --- | --- |
| New resource | this repository, branch `main` |
| Build pack | Dockerfile |
| Base directory | `/` |
| Dockerfile location | `/match-server/Dockerfile` |
| Ports exposes | `8790` |
| Domain | `https://` and a name of its own, such as `https://match.example.com`, with a DNS A record to the VPS |
| Health check path | `/health` |

The game's page is on `https`, so browsers refuse a match server without `https`: Coolify gets the certificate once the DNS
record points to the VPS. If the name goes through Cloudflare, use "DNS only", or all players seem to share an address.

Environment variables, for running only (not for the build):

```
ALLOWED_ORIGINS=https://zaidora.vercel.app
TRUST_PROXY=1
SESSION_SECRET=<long random text, from: openssl rand -hex 32>
METRICS_TOKEN=<another one>
```

`NODE_ENV` and `PORT` are already set. One instance only. A deployment ends the matches that are on, so turn automatic
deployment off or push at a quiet hour. To see that it works: `https://<name>/health` answers `{"ok":true,…}`.

### Going back

- **Online off, at once:** remove `VITE_MATCH_SERVER` and redeploy the game, or stop the match server (players then read "cannot be
  reached"). The rest of the game never talks to it.
- **An older version:** redeploy the last good commit of both. There is no data to move back.

### Watching it

- `/health` every minute, from any uptime service. It answers 503 while stopping.
- `/metrics` (header `Authorization: Bearer <METRICS_TOKEN>`): connections, rooms by state, matches, forfeits, interrupted
  matches, `differences`, bad messages, slow ticks, memory.
- `differences` above zero means a browser computed another fight. Look at once: the log line `states differ` has the frame, and
  the record in `REPLAY_DIR` ending in `-differs.json` holds every button of the match.
- `slowTicks` going up means the machine is too small.

## Security review

| Risk | What stands against it |
| --- | --- |
| Claiming hits, health or wins | No such messages. The server computes the fight |
| Altered or invented messages | Every message is checked key by key; one with anything extra is refused whole; 20 bad ones close the connection |
| Wrong, repeated or future frames | Refused or dropped, tested one by one |
| Taking someone's place | Signed token (HMAC-SHA256), never the room code. The other player never receives it |
| Guessing codes | 9.7 million codes, 20 tries a minute per address, rooms expire |
| Floods | Limits per connection and per address, at most 8 open rooms per address, 16 KB per message, a cap on rooms |
| Other websites | `ALLOWED_ORIGINS` is compulsory in production |
| Private data | Names, codes and addresses are not logged. Records hold buttons and made-up ids. No accounts, no database |
| One broken match | Closes that room only |

**What stays open**

- A bot can press buttons for a player, as in any game where the buttons decide. It gains nothing: there are no ranks or rewards.
- Player names are free text of up to 16 letters. Fine among friends with a code; public matchmaking would need a filter.
- A large attack on the host's network is the host's to stop.
- `Origin` keeps other websites out, not programs. The limits are for those.

## Not in this version

Ranks, leaderboards, spectators, chat, matchmaking with strangers, masters and weapons, co-op, more than two people, rewards.
