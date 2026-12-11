import type { GameSoundDef } from '../../shared/sounds';

/*
 * The sound effects of the geschiedenis minigame (the music is in shared/music.ts).
 */

/**
 * Sounds (in sounds/). volume: 0 = silent, 1 = the file itself. seek: where the sound starts (s).
 * dig / brush play on a loop while the trowel digs or the brush brushes, and pause when it stops.
 * done: digging or brushing is finished. fart: a joke find (sock, poop) is dug up. findBook: music while the book is still in the sand.
 */
export const SOUND = {
  dig: { key: 'gs-sound-dig', file: 'sounds/digging.mp3', volume: 2.2, seek: 0.5 },
  brush: { key: 'gs-sound-brush', file: 'sounds/brushing.mp3', volume: 4.0, seek: 0.6 },
  done: { key: 'gs-sound-done', file: 'sounds/done.mp3', volume: 0.89 },
  fart: { key: 'gs-sound-fart', file: 'sounds/fart.mp3', volume: 0.6 },
  findBook: { key: 'gs-sound-findbook', file: 'sounds/findthebook.mp3', volume: 0.97 },
} satisfies Record<string, GameSoundDef>;
