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
   * "Terug naar start", a suspect in Detective. Not for the clicks while playing.
   */
  click: { file: 'click.mp3', seek: 0, volume: 0.4 },
  /** The book with the recommendations opens at the end of a game. */
  bookOpen: { file: 'book-open-pixabay.mp3', seek: 0.4, volume: 8.32 },
  /** A player finished their task in a tutorial (the check mark pops in). */
  taskCompleted: { file: 'task-completed.mp3', seek: 0, volume: 0.6 },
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
  playClip(scene, key(name), SOUNDS[name]);
}

// ---------------------------------------------------------------------------
// The sounds of one minigame
// ---------------------------------------------------------------------------

/**
 * One sound of a minigame. key = its name in the sound cache, file = where it is (from the game's
 * asset folder), volume: 0 = silent, 1 = the file itself, seek = where the sound itself starts in
 * the file (seconds, 0 when left out), duration = only play this long (seconds) from seek (when it is omitted: all of it).
 */
export interface GameSoundDef {
  key: string;
  file: string;
  volume: number;
  seek?: number;
  duration?: number;
}

/** Loads all the sounds of a minigame (call it in preload()). `path` is the folder of the game's assets. */
export function preloadGameSounds(scene: Scene, table: Record<string, GameSoundDef>, path: string) {
  for (const sound of Object.values(table)) scene.load.audio(sound.key, path + sound.file);
}

/** Plays one sound of a minigame's table, for example `playGameSound(this, SOUND, 'bounce')`. */
export function playGameSound<T extends Record<string, GameSoundDef>>(scene: Scene, table: T, name: keyof T) {
  playClip(scene, table[name].key, table[name]);
}

/** Plays a loaded sound (the whole file, or only the part from `seek`, `duration` long). */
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
