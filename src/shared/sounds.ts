/*
 * Geluiden: de gedeelde geluiden, en hulpfuncties om geluiden af te spelen.
 */

import type { Scene, Sound } from 'phaser';

const SOUNDS = {
  click: { file: 'click.mp3', seek: 0, volume: 0.4 },
  bookOpen: { file: 'book-open-pixabay.mp3', seek: 0.4, volume: 8.32 },
  taskCompleted: { file: 'task-completed.mp3', seek: 0, volume: 0.6 },
  // aftellen.mp3: één stukje per stap van het aftellen
  countdownReady: { file: 'aftellen.mp3', seek: 0, duration: 0.95, volume: 0.45 },
  countdown3: { file: 'aftellen.mp3', seek: 1, duration: 0.65, volume: 0.45 },
  countdown2: { file: 'aftellen.mp3', seek: 1.72, duration: 0.73, volume: 0.45 },
  countdown1: { file: 'aftellen.mp3', seek: 2.52, duration: 0.68, volume: 0.45 },
  countdownGo: { file: 'aftellen.mp3', seek: 3.28, duration: 0.77, volume: 0.45 },
} satisfies Record<string, { file: string; seek: number; volume: number; duration?: number }>;

export type SoundName = keyof typeof SOUNDS;

const PATH = 'assets/general/sounds/';
const key = (name: SoundName) => `sound-${name}`;

export function preloadSounds(scene: Scene) {
  for (const name of Object.keys(SOUNDS) as SoundName[]) {
    if (!scene.cache.audio.exists(key(name))) scene.load.audio(key(name), PATH + SOUNDS[name].file);
  }
}

export function playSound(scene: Scene, name: SoundName) {
  playClip(scene, key(name), SOUNDS[name]);
}

export interface GameSoundDef {
  key: string;
  file: string;
  volume: number;
  seek?: number;
  duration?: number;
}

export function preloadGameSounds(scene: Scene, table: Record<string, GameSoundDef>, path: string) {
  for (const sound of Object.values(table)) scene.load.audio(sound.key, path + sound.file);
}

export function playGameSound<T extends Record<string, GameSoundDef>>(scene: Scene, table: T, name: keyof T) {
  playClip(scene, table[name].key, table[name]);
}

function playClip(scene: Scene, soundKey: string, { seek, volume, duration }: { seek?: number; volume: number; duration?: number }) {
  if (!scene.cache.audio.exists(soundKey)) return;
  if (duration === undefined) {
    scene.sound.play(soundKey, { seek, volume });
    return;
  }
  const part = scene.sound.add(soundKey);
  part.addMarker({ name: 'part', start: seek, duration, config: { volume } });
  part.once('complete', () => part.destroy());
  part.play('part');
}

/** Geluid dat blijft lopen zolang er iets gebeurt (bv. graven): blijf poke() oproepen. */
export class ActivityLoop {
  private sound?: Sound.BaseSound;
  private lastPoke = -Infinity;

  constructor(
    private readonly scene: Scene,
    private readonly key: string,
    private readonly config: { volume: number; seek?: number; holdMs?: number },
  ) {
    scene.events.on('update', this.update, this);
    scene.events.once('shutdown', () => {
      scene.events.off('update', this.update, this);
      this.sound?.destroy();
      this.sound = undefined;
    });
  }

  poke() {
    this.lastPoke = this.scene.time.now;
  }

  private update() {
    const active = this.scene.time.now - this.lastPoke < (this.config.holdMs ?? 200);
    if (active) {
      if (!this.sound) {
        if (!this.scene.cache.audio.exists(this.key)) return;
        this.sound = this.scene.sound.add(this.key, { loop: true, volume: this.config.volume });
        this.sound.play({ seek: this.config.seek ?? 0 });
      } else if (this.sound.isPaused) {
        this.sound.resume();
      }
    } else if (this.sound?.isPlaying) {
      this.sound.pause();
    }
  }
}
