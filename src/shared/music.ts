/*
 * Achtergrondmuziek. Die blijft doorspelen als je van scene wisselt.
 */

import type { Scene } from 'phaser';

const SOUND = 'assets/sound/';

interface Track {
  file: string;
  volume: number;
}

// Volume per nummer, want ze zijn niet even luid opgenomen.
export const MUSIC = {
  tutorial: { file: `${SOUND}general/bg/menu/leberch-fun-kids-355584.mp3`, volume: 0.8 },
  menu: { file: `${SOUND}general/bg/menu/leberch-fun-time-355594.mp3`, volume: 0.6 },
  history: { file: `${SOUND}history/bg/whatssmooth-the-cheetah-under-orion-543082.mp3`, volume: 0.25 },
  detective: { file: `${SOUND}detective/bg/music_for_creators-comedy-detective-127185.mp3`, volume: 0.28 },
  humor: { file: `${SOUND}humor/bg/aberrantrealities-a-circus-purpose-303943.mp3`, volume: 0.16 },
  fantasy: { file: `${SOUND}fantasy/bg/noctryx-disappointing-dark-scary-418346.mp3`, volume: 0.28 },
  adventure: { file: `${SOUND}adventure/bg/ebunny-pirate-jolly-roger-loop-369969.mp3`, volume: 0.19 },
} satisfies Record<string, Track>;

const END: Track = { file: `${SOUND}general/bg/end/pietix-cinematic-awards-fanfare-8-527249.mp3`, volume: 0.34 };

export type MusicName = keyof typeof MUSIC;

let current: { name: MusicName; sound: Phaser.Sound.BaseSound } | undefined;

export function preloadMusic(scene: Scene, name: MusicName) {
  scene.load.audio(`music-${name}`, MUSIC[name].file);
}

export function playMusic(scene: Scene, name: MusicName) {
  if (!scene.cache.audio.exists(`music-${name}`)) return;
  if (current?.name === name && current.sound.isPlaying) return;
  current?.sound.destroy();
  const sound = scene.sound.add(`music-${name}`, { loop: true, volume: MUSIC[name].volume });
  sound.play();
  current = { name, sound };
}

export function preloadEndSound(scene: Scene) {
  preloadMusic(scene, 'menu');
  scene.load.audio('music-end', END.file);
}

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

export function playEndSound(scene: Scene) {
  const FADE_OUT = 900;
  stopMusic(scene, FADE_OUT);
  const fanfare = scene.sound.add('music-end', { volume: 0 });
  fanfare.once('complete', () => {
    fanfare.destroy();
    playMusic(scene, 'menu');
  });
  scene.time.delayedCall(FADE_OUT - 200, () => {
    fanfare.play();
    scene.tweens.add({ targets: fanfare, volume: END.volume, duration: 600 });
  });
}
