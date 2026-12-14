/*
 * De geluiden van de Geschiedenis-game (muziek staat in shared/music.ts).
 * volume: 0 = stil, 1 = zoals het bestand. seek: startpunt in seconden.
 */

import type { GameSoundDef } from '../../shared/sounds';

export const SOUND = {
  dig: { key: 'gs-sound-dig', file: 'sounds/digging.mp3', volume: 2.2, seek: 0.5 },
  brush: { key: 'gs-sound-brush', file: 'sounds/brushing.mp3', volume: 4.0, seek: 0.6 },
  done: { key: 'gs-sound-done', file: 'sounds/done.mp3', volume: 0.89 },
  fart: { key: 'gs-sound-fart', file: 'sounds/fart.mp3', volume: 0.6 },
  findBook: { key: 'gs-sound-findbook', file: 'sounds/findthebook.mp3', volume: 0.97 },
} satisfies Record<string, GameSoundDef>;
