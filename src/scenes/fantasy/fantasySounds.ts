/*
 * De geluiden van de Fantasie-game (muziek staat in shared/music.ts).
 * volume: 0 = stil, 1 = zoals het bestand. seek: startpunt in seconden.
 */

import type { GameSoundDef } from '../../shared/sounds';

export const SOUND = {
  bounce: { key: 'fantasy-sound-bounce', file: 'sounds/bounce.mp3', volume: 0.52, seek: 0 },
  zoef: { key: 'fantasy-sound-zoef', file: 'sounds/zoef.mp3', volume: 0.72, seek: 0.3 },
  expelliarmus: { key: 'fantasy-sound-expelliarmus', file: 'sounds/expelliarmus.mp3', volume: 0.51, seek: 0.1 },
  expectoPatronum: { key: 'fantasy-sound-patronum', file: 'sounds/expectopatronum.mp3', volume: 0.32, seek: 0 },
  sword: { key: 'fantasy-sound-sword', file: 'sounds/sword.mp3', volume: 1.76, seek: 0.1 },
  potion: { key: 'fantasy-sound-potion', file: 'sounds/potion.mp3', volume: 0.72, seek: 0.05 },
  monkey: { key: 'fantasy-sound-monkey', file: 'sounds/monkey.mp3', volume: 0.6, seek: 0.4 },
} satisfies Record<string, GameSoundDef>;
