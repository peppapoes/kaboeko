/*
 * The sound effects of the komedie minigame that are the same for every round (the voices of the
 * characters are in komedieCharacters.ts, the music is in shared/music.ts).
 */

/**
 * The splash of a water balloon (also when the ball bursts). seek: start this far in (s), where the
 * splash itself begins (the file has a short click before it). volume: softer than the characters' voices.
 */
export const SPLASH_SOUND = { file: 'sounds/Splash-pixabay.mp3', seek: 0.12, volume: 0.95 };
/** Theo's ball bursting. seek: the pop itself starts at 0.21 s in the file. The file is very loud: softer. */
export const POP_SOUND = { file: 'sounds/balloon-pixabay.mp3', seek: 0.2, volume: 0.71 };
/** The cannon's bang (the same pop): how loud (0 = silent, 1 = the file itself). */
export const CANNON_SOUND_VOLUME = 0.71;
