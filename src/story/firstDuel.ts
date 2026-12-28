// Chapter 1, "The First Duel": every line of the story in one place. Lore: docs/ZAIKORA_Game_Design_Bible.md
// sections 3, 4 and 11; chapter flow: docs/COMBAT_VISUAL_PRODUCTION_BIBLE.md section 11.3a.
import type { BaseStyle, HeroId } from '../../shared/progression.js';
import type { PanelId } from './panels';

export type Speaker = 'hero' | 'master' | 'narrator';
export interface Beat {
  who: Speaker;
  text: string;
  /** Full-screen picture. Without one, the hero and the master stand in the dojo. */
  panel?: PanelId;
  /** Karate is learned as this line appears. */
  learn?: true;
}

const tell = (panel: PanelId, text: string): Beat => ({ who: 'narrator', panel, text });

export const OPENING: readonly Beat[] = [
  tell('seals', 'Long ago, thirty martial traditions each guarded a seal. Together the seals kept one ancient force in balance: the First Pulse.'),
  tell('crack', 'For centuries the circle held. Then, one night, a seal cracked.'),
  tell('order', 'The Order of Shadows has begun to hunt them. It wants one master, one style, one will. Everyone else would only have to obey.'),
  tell('pulse', 'Far apart, three young fighters felt the same pulse on the same night. One of them is about to answer it.'),
];

const WHY: Record<HeroId, readonly [string, string]> = {
  kai: ['To become the strongest there is. You are in the way, so I start with you.', 'Strength is a loud answer. Let us see if there is a quieter one underneath.'],
  mira: ['Because someone is hunting what you protect, and I will not watch another tradition vanish.', 'You guard the past well. But can you move when it asks you to?'],
  ren: ['Honestly? I follow questions, and everyone who could answer mine went quiet. Except you.', 'A curious mind and restless feet. Stand still for one breath, and you may hear an answer.'],
};

const FROM: Record<BaseStyle, string> = {
  capoeira: 'You walk as if there were music. Capoeira. It never stops, so it is hard to catch. It is also easy to hear coming.',
  kalaripayattu: 'You stand low and look far. Kalaripayattu. Patient, until it leaps. I will be watching for the leap.',
};

export const arrival = (hero: HeroId, base: BaseStyle): readonly Beat[] => [
  { who: 'narrator', text: 'Japan. A mountain dojo, at the end of the day.' },
  { who: 'master', text: 'The gate was open. You bowed to it anyway. Good.' },
  { who: 'master', text: FROM[base] },
  { who: 'master', text: 'The Karate seal rests under this floor. Before we speak of it, tell me: why do you fight?' },
  { who: 'hero', text: WHY[hero][0] },
  { who: 'master', text: WHY[hero][1] },
  { who: 'master', text: 'I will not chase you. Come carelessly, and I will answer. Begin when you are ready.' },
];

const LEARNED: Record<HeroId, string> = {
  kai: "I kept rushing in, and you were just... waiting. Strength means nothing if you can't control it.",
  mira: 'You never guarded to hide. You guarded to see. A strong guard protects more than the body.',
  ren: 'So the trick was to stop moving. I would never have found that one on my own.',
};

const OATH: Record<HeroId, string> = {
  kai: 'Let them send their best. I am not finished.',
  mira: 'Then I have more to protect. I will find the others.',
  ren: "Thirty masters, thirty secrets, one Order trying to bury them. Now I'm really curious.",
};

export const victory = (hero: HeroId): readonly Beat[] => [
  { who: 'master', text: 'Enough. That last one, I did not see coming.' },
  { who: 'hero', text: LEARNED[hero] },
  { who: 'master', text: 'Karate is the stillness before the strike. Plant your feet, choose one line, and mean it. Take this with you.' },
  { who: 'narrator', text: 'KARATE LEARNED', learn: true },
  { who: 'master', text: 'You did not defeat me today. You passed. Remember the difference when you meet someone who does not know it.' },
  tell('crack', 'The seal is safe, for now. But the crack in the circle has grown, and it is not the only one.'),
  { who: 'master', text: 'A man came before you. A giant, in armour like a temple gate. He did not want the seal. He wanted to know who would come for it.' },
  { who: 'hero', text: OATH[hero] },
  tell('order', 'Somewhere below, a gate closes. The Order of Shadows knows a name now.'),
];

const AGAIN: Record<HeroId, string> = { kai: 'I rushed in... I see it now.', mira: 'I need to understand what I missed.', ren: 'I misread you.' };

export const defeat = (hero: HeroId): readonly Beat[] => [
  { who: 'hero', text: AGAIN[hero] },
  { who: 'master', text: 'Then you learned something. Block first. When I have finished, answer. Again.' },
];
