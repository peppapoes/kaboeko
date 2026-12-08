import type { Scene, Sound } from 'phaser';

/*
 * Sounds used in more than one scene (the files are in public/assets/general/sounds/).
 * Load them with preloadSounds(this) in preload(), play them with playSound(this, 'click').
 * (Loaded once: the sound cache is shared by all scenes.)
 *
 * seek: start this far into the file (seconds), where the sound itself begins.
 * duration: only play this long (seconds) from seek (to play one part of a file).
 * volume: 0 = silent, 1 = the file itself (more than 1 = louder than the file). The volumes of all
 * sound effects are measured so they all sound about equally loud (quiet recordings get more than 1).
 */
const SOUNDS = {
  /**
   * Feedback when someone clicks a button: a book in the menu (every player's click), a back button,
   * "Terug naar start", a suspect in Detective. Not for the clicks while playing. The click is at 0.75 s.
   */
  click: { file: 'click2.m4a', seek: 0.73, duration: 0.2, volume: 1.1 },
  /** The book with the recommendations opens at the end of a game. */
  bookOpen: { file: 'book-open-pixabay.mp3', seek: 0.4, volume: 11 },
  /** The countdown before a game: countdown.mp3 has three short beeps (0, 1, 2 s) and a long one (3 s). */
  countdownBeep: { file: 'countdown.mp3', seek: 0, duration: 0.55, volume: 0.15 },
  countdownGo: { file: 'countdown.mp3', seek: 3, duration: 1.05, volume: 0.14 },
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
  if (!scene.cache.audio.exists(key(name))) return;
  const sound: { seek: number; volume: number; duration?: number } = SOUNDS[name];
  if (sound.duration === undefined) {
    scene.sound.play(key(name), { seek: sound.seek, volume: sound.volume });
    return;
  }
  const part = scene.sound.add(key(name));
  part.addMarker({ name: 'part', start: sound.seek, duration: sound.duration, config: { volume: sound.volume } });
  part.once('complete', () => part.destroy());
  part.play('part');
}

/**
 * A looping sound that plays while something keeps happening (e.g. digging): call poke() every
 * time it happens. When nothing happened for holdMs, it pauses; the next poke goes on where it was.
 */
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
