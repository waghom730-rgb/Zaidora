// The record of a match: how it was set up and every button of every player. Playing it again gives the same match, to the
// last bit, so a result can be checked long after the players have gone.
import { GONE, validButtons } from './buttons';
import { OnlineMatch, type Seat } from './OnlineMatch';
import { PROTOCOL_VERSION, RULESET_VERSION, SIMULATION_VERSION, MODES, dataVersion, isMode, setupProblem, type MatchSetup } from './rules';

/** One player's controls on one frame, as sent. */
export interface MultiplayerInput {
  matchId: string;
  playerId: string;
  /** The step this is for, counted from 1. */
  frame: number;
  /** Which message of this player's this is, counted from 1. */
  sequence: number;
  buttons: number;
  previousFrame: number;
  protocolVersion: number;
}

/** Inputs in a row that are the same, written once: [buttons, how many times]. */
export type PackedInputs = Array<[number, number]>;

export interface MatchReplay {
  matchId: string;
  protocolVersion: number;
  simulationVersion: string;
  rulesetVersion: string;
  randomSeed: number;
  fighterDataVersion: string;
  setup: MatchSetup;
  /** By seat, like the inputs. */
  playerIds: string[];
  inputs: PackedInputs[];
  finalFrame: number;
  finalStateHash: string;
  /** 'A', 'B', 'draw', 'forfeit:A' (A gave up or left), 'forfeit:B' or 'interrupted'. */
  result: string;
}

export function pack(buttons: readonly number[]): PackedInputs {
  const out: PackedInputs = [];
  for (const b of buttons) {
    const last = out[out.length - 1];
    if (last && last[0] === b) last[1]++;
    else out.push([b, 1]);
  }
  return out;
}

export const unpack = (p: PackedInputs): number[] => p.flatMap(([b, n]) => new Array<number>(n).fill(b));

/** A player's side of a replay as the messages it came in. */
export function messagesOf(r: MatchReplay, seat: Seat): MultiplayerInput[] {
  return unpack(r.inputs[seat]).map((buttons, i) => ({ matchId: r.matchId, playerId: r.playerIds[seat], frame: i + 1, sequence: i + 1, buttons, previousFrame: i, protocolVersion: r.protocolVersion }));
}

export function record(matchId: string, playerIds: string[], match: OnlineMatch, inputs: ReadonlyArray<readonly number[]>, result: string): MatchReplay {
  return {
    matchId, playerIds, result,
    protocolVersion: PROTOCOL_VERSION,
    simulationVersion: SIMULATION_VERSION,
    rulesetVersion: RULESET_VERSION,
    fighterDataVersion: dataVersion(),
    randomSeed: match.setup.seed,
    setup: match.setup,
    inputs: inputs.map((i) => pack(i.slice(0, match.frame))),
    finalFrame: match.frame,
    finalStateHash: match.hash(),
  };
}

export const resultOf = (m: OnlineMatch): string => (!m.result ? 'interrupted' : m.result.winner === null ? 'draw' : m.result.winner === 0 ? 'A' : 'B');

/** Plays a record again and says what is wrong with it, or null. */
export function replayProblem(r: MatchReplay): string | null {
  if (r.simulationVersion !== SIMULATION_VERSION || r.rulesetVersion !== RULESET_VERSION || r.fighterDataVersion !== dataVersion()) return 'made by another version of the game';
  if (!isMode(r.setup.mode) || setupProblem(r.setup)) return 'impossible teams';
  const { people } = MODES[r.setup.mode];
  const all = r.inputs.map(unpack);
  if (all.length !== people || all.some((i) => i.length !== r.finalFrame)) return 'inputs are missing';
  if (!all.every((l) => l.every((b) => validButtons(b) || (people === 4 && b === GONE)))) return 'impossible buttons';
  const m = new OnlineMatch(r.setup);
  for (let i = 0; i < r.finalFrame; i++) m.step(...all.map((l) => l[i]));
  if (m.frame !== r.finalFrame) return 'goes on after the match ended';
  if (m.hash() !== r.finalStateHash) return 'ends in another state';
  if (!r.result.startsWith('forfeit') && r.result !== 'interrupted' && resultOf(m) !== r.result) return 'another result';
  return null;
}
