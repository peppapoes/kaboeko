import type { Scene } from 'phaser';

/**
 * Background music. The sound manager is shared by all scenes, so music keeps playing
 * while a scene changes. Each scene asks for its own track: a different track replaces
 * the current one, the same track just keeps going (e.g. the menu after the title).
 */

const SOUND = 'assets/sound/';

interface Track {
  file: string;
  /** 0 to 1. */
  volume: number;
}

/*
 * Volumes are measured per track (they are not recorded equally loud), so every track is just as
 * quiet: real background, well under the sound effects.
 */
export const MUSIC = {
  /** From choosing a genre until the tutorial is done. */
  tutorial: { file: `${SOUND}general/bg/menu/leberch-fun-kids-355584.mp3`, volume: 0.18 },
  menu: { file: `${SOUND}general/bg/menu/leberch-fun-time-355594.mp3`, volume: 0.18 },
  history: { file: `${SOUND}history/bg/whatssmooth-the-cheetah-under-orion-543082.mp3`, volume: 0.18 },
  detective: { file: `${SOUND}detective/bg/music_for_creators-comedy-detective-127185.mp3`, volume: 0.18 },
  humor: { file: `${SOUND}humor/bg/aberrantrealities-a-circus-purpose-303943.mp3`, volume: 0.18 },
  fantasy: { file: `${SOUND}fantasy/bg/noctryx-disappointing-dark-scary-418346.mp3`, volume: 0.18 },
  adventure: { file: `${SOUND}adventure/bg/ebunny-pirate-jolly-roger-loop-369969.mp3`, volume: 0.18 },
} satisfies Record<string, Track>;

/** The fanfare when the book is found: plays once, on its own. */
const END: Track = { file: `${SOUND}general/bg/end/pietix-cinematic-awards-fanfare-8-527249.mp3`, volume: 0.34 };

export type MusicName = keyof typeof MUSIC;

let current: { name: MusicName; sound: Phaser.Sound.BaseSound } | undefined;

/** Call in preload(). */
export function preloadMusic(scene: Scene, name: MusicName) {
  scene.load.audio(`music-${name}`, MUSIC[name].file);
}

/** Call in create(): loops until another track is started. */
export function playMusic(scene: Scene, name: MusicName) {
  // A missing file (it failed to load) means silence instead of a crash.
  if (!scene.cache.audio.exists(`music-${name}`)) return;
  if (current?.name === name && current.sound.isPlaying) return;
  current?.sound.destroy();
  const sound = scene.sound.add(`music-${name}`, { loop: true, volume: MUSIC[name].volume });
  sound.play();
  current = { name, sound };
}

/** Call in preload() of scenes that end with the book (also loads the menu music that follows). */
export function preloadEndSound(scene: Scene) {
  preloadMusic(scene, 'menu');
  scene.load.audio('music-end', END.file);
}

/** Fade the current music out and stop it (silence afterwards). */
export function stopMusic(scene: Scene, fade = 400) {
  const old = current;
  current = undefined;
  if (!old) return;
  scene.tweens.add({
    targets: old.sound,
    volume: 0,
    duration: fade,
    onComplete: () => old.sound.destroy(),
  });
}

/** The book is found: the background music fades out, the fanfare plays once, then the menu music takes over. */
export function playEndSound(scene: Scene) {
  const FADE_OUT = 900;
  stopMusic(scene, FADE_OUT);
  const fanfare = scene.sound.add('music-end', { volume: 0 });
  fanfare.once('complete', () => {
    fanfare.destroy();
    playMusic(scene, 'menu');
  });
  // The fanfare starts as the music dies away, and comes in softly.
  scene.time.delayedCall(FADE_OUT - 200, () => {
    fanfare.play();
    scene.tweens.add({ targets: fanfare, volume: END.volume, duration: 600 });
  });
}
