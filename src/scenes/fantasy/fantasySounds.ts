import type { GameSoundDef } from '../../shared/sounds';

/*
 * The sound effects of the fantasie minigame (the music is in shared/music.ts).
 * Play them with playGameSound(this, SOUND, 'bounce').
 */

/**
 * Sounds (in sounds/). volume: 0 = silent, 1 = the file itself (more = louder). seek: where the
 * sound itself starts in the file (seconds).
 */
export const SOUND = {
  /** Player 1's umbrella bounces an attack back. */
  bounce: { key: 'fantasy-sound-bounce', file: 'sounds/bounce.mp3', volume: 0.27, seek: 0 },
  /** At the end: the clouds come and the witch is gone. */
  zoef: { key: 'fantasy-sound-zoef', file: 'sounds/zoef.mp3', volume: 0.53, seek: 0.3 },
  /** Player 2's spells, when they are cast (the sword when the pen turns into it). */
  expelliarmus: { key: 'fantasy-sound-expelliarmus', file: 'sounds/expelliarmus.mp3', volume: 1.15, seek: 0.1 },
  expectoPatronum: { key: 'fantasy-sound-patronum', file: 'sounds/expectopatronum.mp3', volume: 0.35, seek: 0 },
  sword: { key: 'fantasy-sound-sword', file: 'sounds/sword.mp3', volume: 1.35, seek: 0.1 },
  /** A potion lands: the "Toverdrank!" spell on the witch, or the witch's potion on the floor (or back on her). */
  potion: { key: 'fantasy-sound-potion', file: 'sounds/potion.mp3', volume: 1.05, seek: 0.05 },
  /** The witch throws a monkey. */
  monkey: { key: 'fantasy-sound-monkey', file: 'sounds/monkey.mp3', volume: 0.8, seek: 0.4 },
} satisfies Record<string, GameSoundDef>;
