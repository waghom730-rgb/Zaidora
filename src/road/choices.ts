// What the player decides in Aethera, and what comes of it. Which decisions there are is in shared/aethera.js.
// Every one can be lived with: none closes a part of the story or pays more than another. All the words are proposals.
import { CHOICES, type SaveData } from '../../shared/progression.js';
import type { Words } from './people';

export interface Option {
  id: string;
  label: string;
  /** One line under it: what it means, never what is "right". */
  about: string;
  words: Words;
}
export interface Decision {
  id: string;
  title: string;
  /** Said before the options are shown. */
  before: Words;
  options: readonly Option[];
}

export const DECISIONS: readonly Decision[] = [
  {
    id: 'bram', title: 'WHAT SHOULD BRAM HEAR?',
    before: [
      ['me', 'You have been standing over there with your eyes half shut. You saw it. The wall. The boy.'],
      ['me', 'I only ever get as far as the rain. There is something after it, is there not? Tell me straight. I was a soldier.'],
    ],
    options: [
      {
        id: 'tell', label: 'Tell him all of it', about: 'He taught a boy well, and then he left him standing in the rain',
        words: [
          ['kai', 'You promised to come back before the rain stopped. Somebody called you away. He waited.'],
          ['narrator', 'Bram says nothing for a long time. Then he takes his coat from its hook.'],
          ['me', 'Teren. Then I am nine years late. That is no reason to be nine years and a day.'],
        ],
      },
      {
        id: 'send', label: 'Send him to Teren', about: 'It is the boy who was left there. Let him be the one to say it',
        words: [
          ['mira', 'He has a name, and he lives in this city. Teren. Ask him about the rain.'],
          ['me', 'You are not going to tell me.'],
          ['mira', 'It is not ours to tell.'],
          ['me', 'Hm. No. That is how I would have done it, with a recruit. Four streets, you say?'],
        ],
      },
      {
        id: 'keep', label: 'Keep the end of it', about: 'He has one battle back. He need not know today what it cost',
        words: [
          ['ren', 'He learned it. The boy. He met the blow, and he was very proud.'],
          ['me', 'And after that?'],
          ['ren', 'After that it rained.'],
          ['narrator', 'Bram looks at Ren the way an old soldier looks at a young one, and decides not to ask twice.'],
        ],
      },
    ],
  },
  {
    id: 'elira', title: 'THE REPORT SHE WROTE',
    before: [
      ['me', 'You came up the stairs quieter than you went down them. In my experience that means somebody has read something.'],
      ['me', 'Was it mine?'],
    ],
    options: [
      {
        id: 'show', label: 'Show her what the room remembers', about: 'She said no, for half a candle. After it she will know the rest as well',
        words: [
          ['kai', 'You refused. It took them half a candle to change that. It is still in the room.'],
          ['narrator', 'She goes down alone. When she comes back, she is holding her own wrist as if it were somebody else\'s hand.'],
          ['me', 'There is a stair behind the third shelf. I had it walled up. I remember giving the order, and I remember hoping that somebody would ask me why.'],
          ['me', 'I am asking me why. Go and look. It is open.'],
        ],
      },
      {
        id: 'hide', label: 'Say that it can wait', about: 'She holds this palace together by believing that it is in order',
        words: [
          ['mira', 'It was. And it is not finished. Will you ask us again, when all of this is over?'],
          ['me', 'That is an unusual answer. I shall put it in the book. "Ask again."'],
          ['narrator', 'She writes it down, looks at it, and for the first time in nine years does not add that everything is in order.'],
        ],
      },
    ],
  },
  {
    id: 'record', title: 'WHAT SHOULD BECOME OF THE LAST RECORD?',
    before: [['soren', 'It has said what it had to say. Now it is only a cylinder, and it is in your hands. I have wanted it all my life, so please do not ask me.']],
    options: [
      {
        id: 'read', label: 'Play it in the market', about: 'Everybody will know that something was hidden, and nobody will know what',
        words: [
          ['narrator', 'They set it on Ilsa\'s bread table and let it speak. Nobody buys anything for an hour. Then everybody talks at once.'],
          ['ren', 'Whoever is still writing in that book has just lost the quiet.'],
          ['soren', 'They will be frightened. Good. I was frightened by myself for nine years. It is much worse.'],
        ],
      },
      {
        id: 'keep', label: 'Give it to Soren to keep', about: 'It will be safe and studied, and the city will go on not knowing',
        words: [
          ['narrator', 'Soren wraps it in the sleeve that he has cut from his own coat. The writing is on the inside.'],
          ['soren', 'I shall copy it four times and hide the copies from myself. When somebody comes who knows what to ask, it will be here.'],
          ['mira', 'And until then?'],
          ['soren', 'Until then I shall be a very poor liar. My wife will know by supper.'],
        ],
      },
    ],
  },
];
export const decision = (id: string): Decision => DECISIONS.find((d) => d.id === id)!;
/** The words that belong to what was decided, once it was. */
export const decided = (save: SaveData, id: string): Option | undefined => decision(id).options.find((o) => o.id === save.choices[id]);
export const choiceIds = CHOICES.map((c) => c.id);
