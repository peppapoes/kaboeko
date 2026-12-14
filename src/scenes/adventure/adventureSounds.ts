/*
 * De geluiden van de Avontuur-game (muziek staat in shared/music.ts).
 * volume: 0 = stil, 1 = zoals het bestand. seek: startpunt in seconden.
 */

import type { GameSoundDef } from '../../shared/sounds';

export const SOUND = {
  crash: { key: 'av-sound-crash', file: 'sounds/boatcrash.mp3', volume: 0.44, seek: 0 },
  waterIn: { key: 'av-sound-water-in', file: 'sounds/waterinboat.mp3', volume: 0.8, seek: 0.1 },
  scoop: { key: 'av-sound-scoop', file: 'sounds/waterinbucket.mp3', volume: 0.9, seek: 0.05 },
  whale: { key: 'av-sound-whale', file: 'sounds/whale.mp3', volume: 0.74, seek: 0.5 },
  clock: { key: 'av-sound-clock', file: 'sounds/clock.mp3', volume: 0.74, seek: 0 },
  chest: { key: 'av-sound-chest', file: 'sounds/chestopen.mp3', volume: 3.4, seek: 0 },
  seagulls: { key: 'av-sound-seagulls', file: 'sounds/seagulls-beach.mp3', volume: 0.5, seek: 0 },
} satisfies Record<string, GameSoundDef>;
/** Welk obstakel welk geluid maakt. */
export const OBSTACLE_SOUND: Record<string, keyof typeof SOUND> = { 'av-whale': 'whale', 'av-croc': 'clock' };
