// The carved stone of each region: where it stands and what it says. Every line is a proposal for the owner to change.
// Read in order they tell how the seals began, and ask the question the road ends with.

export interface Stone {
  /** Which of the region's four places, and how far along it. */
  spot: number;
  x: number;
  text: string;
}

export const STONE_TEXTS: readonly Stone[] = [
  { spot: 1, x: 420, text: 'Before the seals there were only people who practised, and a road between their doors.' },
  { spot: 2, x: 520, text: 'A blade was borrowed and not returned. After that, every door had a bar.' },
  { spot: 0, x: 460, text: 'Thirty teachers met to decide who might learn. They could not agree, so they agreed to remember.' },
  { spot: 2, x: 400, text: 'Each put one thing they knew into a stone, so that no one person could ever hold it all.' },
  { spot: 1, x: 540, text: 'They chose a thirty-first to carry word between them. That one was given no seal, and was told it was an honour.' },
  { spot: 0, x: 380, text: 'The messenger learned a little at every door. It was the first person in the world to know all thirty.' },
  { spot: 1, x: 480, text: 'They asked the messenger to forget. You cannot ask a river to forget the hills.' },
  { spot: 2, x: 440, text: 'So they shut the doors again, with the messenger outside. This stone is as far as that person could see in.' },
  { spot: 0, x: 520, text: 'What is locked away does not die. It waits, and it listens for a step it knows.' },
  { spot: 1, x: 400, text: 'If you have read them all, you have walked as far as the first of us. Do better at the end of it.' },
];
