import type { GameObjects, Scene } from 'phaser';
import { RENDER_SCALE } from '../config';
import { inputManager } from '../input/InputManager';
import { TITLE_TIME } from './minigameShared';
import { dropIn, sinkOut, slideIn } from './puppet';
import { loadSvgParts } from './svgParts';
import { loadTutorialFont, TUTORIAL_FONT } from './tutorialSteps';

/*
 * The title screen that all the minigames share: the title (a drawing, split into one image per
 * letter) falls in letter by letter, then the two things the players will use (the "props", for
 * example an umbrella and a wand) slide in from the left and the right and move a little.
 * When the title goes, the letters sink away and the props glide to their place in the intro.
 *
 * What differs per game is given in `GameTitleOptions`; the rest (timing, waiting for the controllers
 * to be calibrated, leaving) is the same for every game, so it is written once here.
 *
 * The scene stays in charge of the game state; GameTitle asks it through the `TitleHost`.
 * The scene has to load the title drawing in preload(): this.load.text(options.textKey, 'assets/.../title.svg').
 */

/** What GameTitle needs from the scene. */
export interface TitleHost {
  /** Is the scene in this state? */
  inState(state: 'title' | 'titleReady'): boolean;
  /** 'titleReady': the title is on screen and can go on. 'leaving': the title goes (the scene's own state for that). */
  setState(state: 'titleReady' | 'leaving'): void;
  /** The title is gone: the intro starts. */
  startIntro(): void;
}

/** A prop is a picture, or a few pictures together (a container). */
export type PropObject = GameObjects.Image | GameObjects.Container;

/**
 * Where a prop is and how big: give a width or a height (in game pixels); the other follows.
 * Give neither and the size stays as it is.
 */
export interface PropSpot {
  x: number;
  y: number;
  width?: number;
  height?: number;
  angle?: number;
}

export interface TitleProp<T extends PropObject = GameObjects.Image> {
  /** The picture's key (loaded by the scene). Not needed when `create` is given. */
  key?: string;
  /** Use an object the scene already has (for example a container), instead of making a picture from `key`. */
  create?: () => T;
  /** From which side it slides in. */
  side: 'left' | 'right';
  /** Where it is on the title screen, and where it goes in the intro (leave `intro` out: it sinks away). */
  title: PropSpot;
  intro?: PropSpot;
  /** Drawing order (leave it out to keep the object's own). */
  depth?: number;
  /** Its own movement (swishing, circling, ...). It can return a function that stops the movement. */
  idle: (object: T) => (() => void) | void;
  /** Called when the title goes, just before it glides to the intro (for example to swap the picture). */
  onLeave?: (object: T) => void;
}

export interface GameTitleOptions<T extends PropObject = GameObjects.Image> {
  /** The key the scene loaded the title drawing under (this.load.text). */
  textKey: string;
  /** The middle of the title on screen, and how big it is drawn (1 = as in the file). */
  at: { x: number; y: number; scale: number };
  /** The point in the drawing that is `at` (default: the middle of the drawing). */
  center?: { x: number; y: number };
  /** Drawing order of the letters. */
  letterDepth: number;
  /** Time (ms) between two letters falling in. */
  letterDelay?: number;
  /** How long (ms) after the title starts to go the intro starts (default 900: when the letters are gone; 0: at once). */
  introDelay?: number;
  /** The two props, the first one comes in first. */
  props: [TitleProp<T>, TitleProp<T>];
  /** Anything else to get ready before the title starts (for example more images). */
  prepare?: () => Promise<unknown>;
}

export class GameTitle<T extends PropObject = GameObjects.Image> {
  private letters: GameObjects.Image[] = [];
  private props: (T | undefined)[] = [undefined, undefined];
  /** Stops the own movement of each prop. */
  private stops: ((() => void) | void)[] = [undefined, undefined];

  constructor(
    private readonly scene: Scene,
    private readonly host: TitleHost,
    private readonly options: GameTitleOptions<T>,
  ) {}

  /** Forget everything (the scene object is reused when the scene restarts). */
  reset() {
    this.letters = [];
    this.props = [undefined, undefined];
    this.stops = [undefined, undefined];
  }

  /**
   * The two props, for the tutorial: they become the players' cursors right where they are.
   * After this, the title no longer owns them (the caller removes them). `first` and `second` are
   * in the same order as `options.props`.
   */
  takeProps(): { first?: T; second?: T } {
    const taken = { first: this.props[0], second: this.props[1] };
    this.props = [undefined, undefined];
    this.stops = [undefined, undefined];
    return taken;
  }

  async show() {
    const { scene, host, options } = this;
    const [title] = await Promise.all([
      loadSvgParts(scene, scene.cache.text.get(options.textKey), options.textKey, RENDER_SCALE),
      options.prepare?.(),
      // The fonts of the tutorial text and the countdown, so they are ready in time.
      loadTutorialFont(),
      document.fonts.load(`700 150px Oswald`),
      document.fonts.load(`400 24px ${TUTORIAL_FONT}`),
    ]);
    // The player may have left the scene while the letters were being prepared.
    if ((!scene.sys.isActive() && !scene.sys.isPaused()) || !host.inState('title')) return;

    // Letters fall in one by one, like puppets on a string.
    const { at, letterDepth } = options;
    const center = options.center ?? { x: title.width / 2, y: title.height / 2 };
    const letterDelay = options.letterDelay ?? 70;
    this.letters = title.parts.map((part, i) => {
      const letter = scene.add
        .image(at.x + (part.x - center.x) * at.scale, at.y + (part.y - center.y) * at.scale, part.key)
        .setScale(at.scale / RENDER_SCALE)
        .setDepth(letterDepth);
      dropIn(scene, letter, { delay: 200 + i * letterDelay, distance: 900 });
      return letter;
    });

    // Then the two props come in. They stay for the intro.
    const propsDelay = 400 + this.letters.length * letterDelay;
    options.props.forEach((prop, i) => {
      const image = prop.create ? prop.create() : (scene.add.image(0, 0, prop.key ?? '') as unknown as T);
      image.setPosition(prop.title.x, prop.title.y).setAngle(prop.title.angle ?? 0);
      if (prop.depth !== undefined) image.setDepth(prop.depth);
      this.setSize(image, prop.title);
      this.props[i] = image;
      slideIn(scene, image, prop.side, {
        delay: propsDelay + i * 150,
        sway: false,
        onComplete: () => {
          this.stops[i] = prop.idle(image);
        },
      });
    });

    scene.time.delayedCall(propsDelay + 600, () => {
      if (host.inState('title')) host.setState('titleReady');
    });
    // Only on to the explanation once the controllers are calibrated (in the holder, see startRecenter).
    scene.time.delayedCall(TITLE_TIME, () => {
      inputManager.whenCalibrated(scene, () => {
        if (host.inState('titleReady')) this.leave();
      });
    });
  }

  /** The title goes: the letters sink away, the props move on to their place in the intro, then the intro starts. */
  leave() {
    const { scene, host, options } = this;
    host.setState('leaving');

    const letters = this.letters;
    this.letters = [];
    letters.forEach((letter, i) => sinkOut(scene, letter, { delay: i * 30 }));

    // The props don't leave: they move on to their place in the intro.
    options.props.forEach((prop, i) => {
      const image = this.props[i];
      if (!image) return;
      prop.onLeave?.(image);
      if (prop.intro) {
        this.moveProp(image, i, prop.intro, prop);
        return;
      }
      // No place in the intro: it sinks away with the letters.
      scene.tweens.killTweensOf(image);
      this.stops[i]?.();
      this.props[i] = undefined;
      this.stops[i] = undefined;
      sinkOut(scene, image, { onComplete: () => image.destroy() });
    });

    scene.time.delayedCall(900, () => letters.forEach((letter) => letter.destroy()));
    const introDelay = options.introDelay ?? 900;
    if (introDelay <= 0) host.startIntro();
    else scene.time.delayedCall(introDelay, () => host.startIntro());
  }

  /** Glide a prop to its spot in the intro, then start its own movement again. */
  private moveProp(image: T, index: number, spot: PropSpot, prop: TitleProp<T>) {
    this.scene.tweens.killTweensOf(image);
    this.stops[index]?.();
    this.stops[index] = undefined;
    const scale = this.scaleFor(image, spot);
    this.scene.tweens.add({
      targets: image,
      x: spot.x,
      y: spot.y,
      ...(scale === undefined ? {} : { scale }),
      angle: spot.angle ?? 0,
      duration: 900,
      ease: 'Back.InOut',
      onComplete: () => {
        this.stops[index] = prop.idle(image);
      },
    });
  }

  /** The scale for a prop to get the width or height of `spot` (nothing if the spot gives no size). */
  private scaleFor(image: T, spot: PropSpot): number | undefined {
    if (spot.width !== undefined) return spot.width / image.width;
    if (spot.height !== undefined) return spot.height / image.height;
    return undefined;
  }

  private setSize(image: T, spot: PropSpot) {
    const scale = this.scaleFor(image, spot);
    if (scale !== undefined) image.setScale(scale);
  }
}
