import type { GameSoundDef } from '../../shared/sounds';

/*
 * The sound effects of the adventure minigame (the music is in shared/music.ts).
 */

/**
 * Sounds (in sounds/). volume: 0 = silent, 1 = the file itself (more = louder). seek: where the
 * sound itself starts in the file (seconds).
 */
export const SOUND = {
  /** The boat bumps into a rock, the whale or the crocodile. */
  crash: { key: 'av-sound-crash', file: 'sounds/boatcrash.mp3', volume: 0.44, seek: 0 },
  /** Water splashes into the boat. */
  waterIn: { key: 'av-sound-water-in', file: 'sounds/waterinboat.mp3', volume: 0.8, seek: 0.1 },
  /** Player 1 starts scooping water with the bucket. */
  scoop: { key: 'av-sound-scoop', file: 'sounds/waterinbucket.mp3', volume: 0.9, seek: 0.05 },
  /** The whale shows up (quiet recording, starts after 0.5 s). */
  whale: { key: 'av-sound-whale', file: 'sounds/whale.mp3', volume: 0.74, seek: 0.5 },
  /** The crocodile shows up: tick-tock (stops when it is gone). */
  clock: { key: 'av-sound-clock', file: 'sounds/clock.mp3', volume: 0.74, seek: 0 },
  /** The treasure chest opens (quiet recording). */
  chest: { key: 'av-sound-chest', file: 'sounds/chestopen.mp3', volume: 3.4, seek: 0 },
  /** Seagulls and waves on the beach: plays when the boat arrives at the island. */
  seagulls: { key: 'av-sound-seagulls', file: 'sounds/seagulls-beach.mp3', volume: 0.5, seek: 0 },
} satisfies Record<string, GameSoundDef>;
/** Which obstacle makes which sound when it shows up. */
export const OBSTACLE_SOUND: Record<string, keyof typeof SOUND> = { 'av-whale': 'whale', 'av-croc': 'clock' };
