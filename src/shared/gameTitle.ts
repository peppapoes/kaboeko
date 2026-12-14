/*
 * Het titelscherm van elke game: de letters vallen binnen, dan twee voorwerpen.
 */

import type { GameObjects, Scene } from 'phaser';
import { RENDER_SCALE } from '../config';
import { inputManager } from '../input/InputManager';
import { TITLE_TIME } from './minigameShared';
import { dropIn, sinkOut, slideIn } from './puppet';
import { loadSvgParts } from './svgParts';
import { loadTutorialFont, TUTORIAL_FONT } from './tutorialSteps';

/** Wat het titelscherm van de scene nodig heeft. */
export interface TitleHost {
  inState(state: 'title' | 'titleReady'): boolean;
  setState(state: 'titleReady' | 'leaving'): void;
  startIntro(): void;
}

export type PropObject = GameObjects.Image | GameObjects.Container;

export interface PropSpot {
  x: number;
  y: number;
  width?: number;
  height?: number;
  angle?: number;
}

export interface TitleProp<T extends PropObject = GameObjects.Image> {
  key?: string;
  create?: () => T;
  side: 'left' | 'right';
  title: PropSpot;
  intro?: PropSpot;
  depth?: number;
  idle: (object: T) => (() => void) | void;
  onLeave?: (object: T) => void;
}

export interface GameTitleOptions<T extends PropObject = GameObjects.Image> {
  textKey: string;
  at: { x: number; y: number; scale: number };
  center?: { x: number; y: number };
  letterDepth: number;
  letterDelay?: number;
  props: [TitleProp<T>, TitleProp<T>];
  prepare?: () => Promise<unknown>;
}

export class GameTitle<T extends PropObject = GameObjects.Image> {
  private letters: GameObjects.Image[] = [];
  private props: (T | undefined)[] = [undefined, undefined];
  private stops: ((() => void) | void)[] = [undefined, undefined];

  constructor(
    private readonly scene: Scene,
    private readonly host: TitleHost,
    private readonly options: GameTitleOptions<T>,
  ) {}

  reset() {
    this.letters = [];
    this.props = [undefined, undefined];
    this.stops = [undefined, undefined];
  }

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
      loadTutorialFont(),
      document.fonts.load(`700 150px Oswald`),
      document.fonts.load(`400 24px ${TUTORIAL_FONT}`),
    ]);
    if ((!scene.sys.isActive() && !scene.sys.isPaused()) || !host.inState('title')) return;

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
    scene.time.delayedCall(TITLE_TIME, () => {
      inputManager.whenCalibrated(scene, () => {
        if (host.inState('titleReady')) this.leave();
      });
    });
  }

  leave() {
    const { scene, host, options } = this;
    host.setState('leaving');

    const letters = this.letters;
    this.letters = [];
    letters.forEach((letter, i) => sinkOut(scene, letter, { delay: i * 30 }));

    options.props.forEach((prop, i) => {
      const image = this.props[i];
      if (!image) return;
      prop.onLeave?.(image);
      if (prop.intro) {
        this.moveProp(image, i, prop.intro, prop);
        return;
      }
      scene.tweens.killTweensOf(image);
      this.stops[i]?.();
      this.props[i] = undefined;
      this.stops[i] = undefined;
      sinkOut(scene, image, { onComplete: () => image.destroy() });
    });

    scene.time.delayedCall(900, () => letters.forEach((letter) => letter.destroy()));
    host.startIntro();
  }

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
