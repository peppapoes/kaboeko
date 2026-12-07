import type { Scene } from 'phaser';

/*
 * Sounds used in more than one scene (the files are in public/assets/general/sounds/).
 * Load them with preloadSounds(this) in preload(), play them with playSound(this, 'click').
 * (Loaded once: the sound cache is shared by all scenes.)
 *
 * seek: start this far into the file (seconds), where the sound itself begins.
 * volume: 0 = silent, 1 = the file itself.
 */
const SOUNDS = {
  /** Clicking a book in the menu, or a back button. */
  click: { file: 'Klick.mp3', seek: 0.11, volume: 0.8 },
  /** The book with the recommendations opens at the end of a game. */
  bookOpen: { file: 'book-open-pixabay.mp3', seek: 0.4, volume: 1 },
};

export type SoundName = keyof typeof SOUNDS;

const PATH = 'assets/general/sounds/';
const key = (name: SoundName) => `sound-${name}`;

export function preloadSounds(scene: Scene) {
  for (const name of Object.keys(SOUNDS) as SoundName[]) {
    if (!scene.cache.audio.exists(key(name))) scene.load.audio(key(name), PATH + SOUNDS[name].file);
  }
}

export function playSound(scene: Scene, name: SoundName) {
  if (!scene.cache.audio.exists(key(name))) return;
  const { seek, volume } = SOUNDS[name];
  scene.sound.play(key(name), { seek, volume });
}
