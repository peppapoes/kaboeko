import type { GameSoundDef } from '../../shared/sounds';

/*
 * The sound effects of the detective minigame (the music is in shared/music.ts).
 * Play them with playGameSound(this, SOUND, 'catch').
 */

/**
 * Sounds (in sounds/). volume: 0 = silent, 1 = the file itself (more = louder). seek: where the
 * sound itself starts in the file (seconds). duration: only play this long from seek (seconds).
 */
export const SOUND = {
  /** A found clue is picked up and goes to the notebook (not in the tutorial). A short bit of a long file. */
  writing: { key: 'dt-sound-writing', file: 'sounds/writing.mp3', volume: 1.35, seek: 0.45, duration: 1.15 },
  /** Player 2 swings the net (every click, hit or miss). */
  catch: { key: 'dt-sound-catch', file: 'sounds/catch.mp3', volume: 1.43, seek: 0.1 },
  /** The chosen suspect is not the thief (quiet recording). */
  wrong: { key: 'dt-sound-wrong', file: 'sounds/wrong.mp3', volume: 1.55, seek: 0 },
  /** The glass goes onto a clue: a sparkle (see playSparkle: a long file, only the first part is used). */
  sparkle: { key: 'dt-sound-sparkle', file: 'sounds/sparkle-clue.mp3', volume: 1.06, seek: 0 },
  /** The sound each suspect makes when player 2 catches him (see CAUGHT_SOUND). */
  wolfGrowl: { key: 'dt-sound-wolf-growl', file: 'sounds/wolf-growl.mp3', volume: 0.54, seek: 0.1 },
  maleSigh: { key: 'dt-sound-male-sigh', file: 'sounds/male-sigh.mp3', volume: 0.68, seek: 0.1 },
  maleScoff: { key: 'dt-sound-male-scoff', file: 'sounds/male-scoff.mp3', volume: 0.54, seek: 0 },
  pirateArr: { key: 'dt-sound-pirate-arr', file: 'sounds/pirate-arr.mp3', volume: 0.31, seek: 0 },
  /** The stolen book falls out of Meneer Grondijs' coat at the end (a loud file, so a low volume). */
  bookFall: { key: 'dt-sound-book-fall', file: 'sounds/book-fall-thud.mp3', volume: 0.3, seek: 0 },
} satisfies Record<string, GameSoundDef>;

/** The sparkle when the glass goes onto a clue: how long it plays (ms) and how much of that is fade-out (ms). */
export const SPARKLE_LENGTH = 2000;
export const SPARKLE_FADE = 800;

/** Which sound each suspect makes when he is caught or wrongly accused (key of SUSPECTS -> name in SOUND). */
export const CAUGHT_SOUND: Record<string, keyof typeof SOUND> = {
  'dt-wolf': 'wolfGrowl',
  'dt-bowler': 'maleSigh',
  'dt-moriarty': 'maleScoff',
  'dt-hook': 'pirateArr',
};
