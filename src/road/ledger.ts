// What the player has found in Aethera, for its page in the Journey: worked out from the save, never stored again.
import { CHOICES, MEMORIES, gradeOf, viewOf, type SaveData } from '../../shared/progression.js';
import { AETHERA_FOES, UNBROKEN } from './aethera';
import { decided, decision } from './choices';
import { ECHO_MEMORIES } from './echoVision';
import { AETHERA_GROUND, AETHERA_SPOTS } from './grounds';
import { questsOf } from './quests';

/** `state`: found, waiting to be done now, or not known about yet. Nothing unknown gives its name away. */
export interface Entry {
  name: string;
  about: string;
  state: 'done' | 'open' | 'hidden';
  /** On the right: a grade or a count. */
  mark?: string;
}
export interface Ledger {
  memories: Entry[];
  fights: Entry[];
  choices: Entry[];
  quests: Entry[];
}

const placeName = (id: string): string => AETHERA_SPOTS.find((s) => s.id === id)?.name ?? '';

export function ledger(save: SaveData): Ledger {
  const v = viewOf(save);
  const beat = (id: string): boolean => save.aethera.includes(id);
  return {
    memories: MEMORIES.map((m) => {
      const { name, after, at } = ECHO_MEMORIES.find((e) => e.id === m.id)!;
      if (save.memories.includes(m.id)) return { name, about: after, state: 'done' };
      return m.open(v) ? { name: 'Something is left here', about: `Echo Vision: ${placeName(at)}`, state: 'open' } : { name: '?', about: 'Not heard yet', state: 'hidden' };
    }),
    fights: [
      ...AETHERA_FOES.map((f): Entry => {
        const best = save.grades[f.id];
        // A victory from before grades were kept has none: a rematch gives it one.
        return beat(f.id) ? { name: f.name, about: f.art, state: 'done', mark: best ? gradeOf(best) : '–' } : { name: '?', about: 'Not met yet', state: 'hidden' };
      }),
      v.echoes
        ? { name: UNBROKEN.name, about: 'Journey: Challenges', state: v.challenges.recordTrial ? 'done' : 'open', mark: v.challenges.recordTrial ? 'WON' : '' }
        : { name: '?', about: 'After the story', state: 'hidden' },
    ],
    choices: CHOICES.map((c): Entry => {
      const mine = decided(save, c.id);
      if (mine) return { name: mine.label, about: mine.about, state: 'done' };
      return c.open(v) ? { name: decision(c.id).title, about: 'Somebody is waiting for an answer', state: 'open' } : { name: '?', about: 'Nothing to decide yet', state: 'hidden' };
    }),
    quests: questsOf(save, AETHERA_GROUND.key).filter((q) => !q.main).map((q): Entry =>
      q.done ? { name: q.name, about: '', state: 'done', mark: '✓' } : q.step > 0 ? { name: q.name, about: q.text, state: 'open', mark: `${q.step}/${q.total}` } : { name: '?', about: '', state: 'hidden' }),
  };
}
