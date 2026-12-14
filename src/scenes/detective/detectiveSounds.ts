/*
 * De geluiden van de Detective-game (muziek staat in shared/music.ts).
 * volume: 0 = stil, 1 = zoals het bestand. seek en duration: startpunt en lengte in seconden.
 */

import type { GameSoundDef } from '../../shared/sounds';

export const SOUND = {
  writing: { key: 'dt-sound-writing', file: 'sounds/writing.mp3', volume: 1.35, seek: 0.45, duration: 1.15 },
  catch: { key: 'dt-sound-catch', file: 'sounds/catch.mp3', volume: 1.55, seek: 0.1 },
  wrong: { key: 'dt-sound-wrong', file: 'sounds/wrong.mp3', volume: 1.55, seek: 0 },
  sparkle: { key: 'dt-sound-sparkle', file: 'sounds/sparkle-clue.mp3', volume: 1.06, seek: 0 },
  wolfGrowl: { key: 'dt-sound-wolf-growl', file: 'sounds/wolf-growl.mp3', volume: 0.54, seek: 0.1 },
  maleSigh: { key: 'dt-sound-male-sigh', file: 'sounds/male-sigh.mp3', volume: 0.68, seek: 0.1 },
  maleScoff: { key: 'dt-sound-male-scoff', file: 'sounds/male-scoff.mp3', volume: 0.7, seek: 0 },
  pirateArr: { key: 'dt-sound-pirate-arr', file: 'sounds/pirate-arr.mp3', volume: 0.31, seek: 0 },
  bookFall: { key: 'dt-sound-book-fall', file: 'sounds/book-fall-thud.mp3', volume: 0.3, seek: 0 },
} satisfies Record<string, GameSoundDef>;

export const SPARKLE_LENGTH = 2000;
export const SPARKLE_FADE = 800;

/** Welk geluid elke verdachte maakt. */
export const CAUGHT_SOUND: Record<string, keyof typeof SOUND> = {
  'dt-wolf': 'wolfGrowl',
  'dt-bowler': 'maleSigh',
  'dt-moriarty': 'maleScoff',
  'dt-hook': 'pirateArr',
};
