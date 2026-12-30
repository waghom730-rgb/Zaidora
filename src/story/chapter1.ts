// Chapter 1, "The First Duel": every line of the story in one place, as data that StoryScene plays.
// Lines marked "draft" are the project owner's own, and the story facts are theirs (2026-12-28);
// the lines in between are proposals.
import type { StoryStep } from '../../shared/progression.js';
import type { PanelId } from './panels';

export type Speaker = 'kai' | 'instructor' | 'stranger' | 'messenger' | 'sovereign' | 'narrator';
/** Who stands opposite Kai. */
export type Guest = 'instructor' | 'stranger';
/** Something that happens on stage as a line appears. */
export type Cue = 'clash' | 'leave' | 'karate' | 'capoeira' | 'kalaripayattu' | 'pulse' | 'ready';

export interface Beat {
  who: Speaker;
  text: string;
  cue?: Cue;
}
/** A run of lines in one place. */
export interface Shot {
  place: 'village' | 'ruins' | PanelId;
  /** Kai stands in this shot. */
  kai?: boolean;
  guest?: Guest;
  /** Kai still has his fists up from what came before. Otherwise everyone stands at ease. */
  guard?: true;
  beats: readonly Beat[];
}
/** One act. It plays when the save is at `at`; finishing it saves `next`. */
export interface Act {
  at: StoryStep;
  title: string;
  shots: readonly Shot[];
  next: StoryStep;
  /** Leads into the duel instead of the next act. */
  fight?: true;
}

const say = (who: Speaker, text: string, cue?: Cue): Beat => ({ who, text, ...(cue && { cue }) });

export const CHAPTER = { title: 'THE FIRST DUEL', next: 'The Road Beyond the Mountains' };

export const ACTS: readonly Act[] = [
  {
    at: 'new',
    title: 'A PEACEFUL MORNING',
    next: 'stranger',
    shots: [
      { place: 'seals', beats: [say('narrator', 'Long ago, one force ran through every martial tradition in the world: the First Pulse. Thirty seals kept it in balance.')] },
      { place: 'crack', beats: [say('narrator', 'For generations the many paths stood side by side. Then someone decided that the world needed only one.')] },
      {
        place: 'village',
        kai: true,
        guest: 'instructor',
        beats: [
          say('narrator', 'A village on an ancient mountain road, where travelling teachers have shared their martial arts for generations.'),
          // Draft
          say('instructor', 'Your fists are strong, Kai. But tell me, what happens when strength is not enough?'),
          say('kai', 'Then I become stronger.'),
          say('instructor', 'And when your opponent is faster?'),
          say('kai', 'I hit harder.'),
          say('instructor', 'Perhaps that is exactly what you need to learn.'),
          //
          say('instructor', 'I have taught you three ways to stand: Karate, Capoeira, Kalaripayattu. You use one, and visit the others.'),
          say('kai', 'One is enough, if you mean it.'),
        ],
      },
    ],
  },
  {
    at: 'stranger',
    title: 'THE STRANGER',
    next: 'duel',
    shots: [
      {
        place: 'village',
        kai: true,
        guest: 'stranger',
        beats: [
          say('narrator', 'That evening, a masked fighter walks in from the old road, alone.'),
          say('stranger', 'Under your shrine lies a fragment of a seal. It has been quiet for centuries. Who here has touched it?'),
          say('kai', 'Nobody touches it. And nobody walks in here behind a mask and asks about it.'),
          say('kai', 'If you want the shrine, you go through me!', 'clash'),
          // Draft
          say('stranger', 'Three paths. One fighter. Yet you understand none of them.'),
          say('kai', 'Who are you?'),
          say('stranger', 'Someone who has seen what happens when power is left in the wrong hands.'),
          //
          say('stranger', 'This village is no longer safe. Tell Devran I said so.', 'leave'),
          say('kai', 'They read every punch... No. This is not finished.'),
        ],
      },
    ],
  },
  {
    at: 'duel',
    title: 'THE FIRST DUEL',
    next: 'chamber',
    fight: true,
    shots: [
      {
        place: 'ruins',
        kai: true,
        guest: 'stranger',
        beats: [
          say('narrator', 'Kai follows them up the old road, to a training ground nobody has used for a hundred years.'),
          say('stranger', 'You followed me. Good. Down there you were defending your pride.'),
          say('kai', 'And up here?'),
          say('stranger', 'Up here nobody is watching. So stop showing me how hard you can hit, and show me what you know.', 'ready'),
        ],
      },
    ],
  },
  {
    at: 'chamber',
    title: 'THREE PATHS, ONE FIGHTER',
    next: 'warning',
    shots: [
      {
        place: 'ruins',
        kai: true,
        guest: 'stranger',
        guard: true,
        beats: [
          say('stranger', 'Enough. Did you feel that? It was not me you woke. It was what lies under us.', 'pulse'),
          say('kai', 'We are not done! Raise your hands!'),
          say('stranger', 'You changed, and it answered. I came to see whether that was still possible.'),
          say('stranger', 'Others will have felt it too. Learn quickly, Kai.', 'leave'),
          say('kai', 'I never told them my name.'),
        ],
      },
      {
        place: 'chamber',
        kai: true,
        guest: 'instructor',
        beats: [
          say('narrator', 'Where the stranger stood, the stones have opened. Below, three symbols wait in the dark.'),
          say('instructor', 'The old teachers spoke of this place. I never found the way in.'),
          say('narrator', 'Karate. Precision, and decisive force.', 'karate'),
          say('narrator', 'Capoeira. Rhythm, movement and adaptability.', 'capoeira'),
          say('narrator', 'Kalaripayattu. Agility, coordinated movement and flowing technique.', 'kalaripayattu'),
          // Draft
          say('kai', 'Why are there three paths?'),
          say('instructor', 'Because one answer cannot solve every challenge.'),
          say('kai', "Then I don't have to choose?"),
          say('instructor', 'You must learn to choose the right path at the right moment.'),
          //
          say('instructor', 'Look at them. Three paths, and one Pulse beneath all three. None is the perfect one. Each is needed at its own time.', 'pulse'),
        ],
      },
    ],
  },
  {
    at: 'warning',
    title: 'THE FIRST WARNING',
    next: 'done',
    shots: [
      {
        // The Sovereign is only a voice behind the sealed gate: sealed in, and wide awake. The Order hopes to let the Sovereign out.
        place: 'order',
        beats: [
          say('narrator', 'Far away, the Order of Shadows kneels before a sealed gate.'),
          // Draft
          say('messenger', 'The First Pulse has responded.'),
          say('sovereign', 'To whom?'),
          say('messenger', 'A young fighter. He carries three paths.'),
          say('sovereign', 'Then the old mistake is repeating itself.'),
        ],
      },
      {
        place: 'road',
        kai: true,
        beats: [
          say('kai', 'I used to think there was one strongest fighter somewhere out there, and I only had to beat them.'),
          say('kai', 'Now I think I have a lot to learn.'),
        ],
      },
    ],
  },
];

/** After losing: one line from each side, chosen by how far the duel had come. */
export const LOST: readonly (readonly [string, string])[] = [
  ['I rushed in... I see it now.', 'You throw every punch as if it were the last. Hit, move, and hit again.'],
  ['I need to stop walking into them.', 'Your arms are not only for hitting. Let me come to you, and guard.'],
  ['They just stand there behind that guard.', 'A guard stops fists. It does not stop hands. Take hold of me.'],
  ['They know what I am going to do.', 'You keep giving me one answer. You were taught three.'],
  ['So close.', 'You had it, and then you went back to hitting harder. Again.'],
];

/** The act that plays from a save point; none once the chapter is finished. */
export const actAt = (step: StoryStep): Act | undefined => ACTS.find((a) => a.at === step);
