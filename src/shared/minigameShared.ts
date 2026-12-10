import type { GameObjects, Input, Scene, Types } from 'phaser';
import { GAME_WIDTH, RENDER_SCALE } from '../config';
import { stopMusic } from './music';
import { popIn } from './puppet';
import { playSound } from './sounds';

/*
 * Things that all the minigames do in the same way, so the code is only written once:
 *  - runCountdown: "Hou je klaar!  3  2  1  Start!" in big letters;
 *  - addBackButton: the round button at the top left that goes back to the genre choice in the menu.
 */

/** The title screen goes on by itself after this many ms (a button press goes on sooner). */
export const TITLE_TIME = 4500;

/** The texts and the timing (ms) of the countdown. */
const COUNTDOWN = { text: 'Hou je klaar!', numbers: ['3', '2', '1'], go: 'Start!', readyTime: 1300, numberTime: 850 };

export interface CountdownOptions {
  /** Height (game coordinates) of the countdown text. */
  y: number;
  /** Drawing order of the countdown text. */
  depth: number;
  /** The tilt (degrees) of the texts, one after the other (starts over at the end of the list). */
  angles: number[];
  /** A shadow under the text, as a CSS colour. Without it, no shadow. */
  shadow?: string;
  /** Return true to leave out a text, for example because the player already left the game. */
  skip?: () => boolean;
}

/**
 * Plays the countdown. `then` is called when "Start!" goes away.
 * The music is silenced during the countdown.
 */
export function runCountdown(scene: Scene, options: CountdownOptions, then: () => void) {
  stopMusic(scene, 400);
  const steps = [COUNTDOWN.text, ...COUNTDOWN.numbers, COUNTDOWN.go];
  let delay = 0;
  steps.forEach((step, i) => {
    const isNumber = i > 0 && i <= COUNTDOWN.numbers.length;
    const time = isNumber ? COUNTDOWN.numberTime : COUNTDOWN.readyTime;
    // The game starts when "Start!" goes away.
    if (step === COUNTDOWN.go) scene.time.delayedCall(delay + time - 250, then);
    scene.time.delayedCall(delay, () => {
      // A beep with every number, a long one with "Start!" (see sounds.ts).
      if (isNumber) playSound(scene, 'countdownBeep');
      else if (step === COUNTDOWN.go) playSound(scene, 'countdownGo');
      if (options.skip?.()) return;
      const text = scene.add
        .text(GAME_WIDTH / 2, options.y, step, {
          fontFamily: 'Oswald',
          fontStyle: '700',
          fontSize: isNumber ? '300px' : '150px',
          color: '#FFFFFF',
          resolution: RENDER_SCALE,
        })
        .setOrigin(0.5)
        .setDepth(options.depth)
        .setAngle(options.angles[i % options.angles.length]);
      if (options.shadow) text.setShadow(0, 6, options.shadow, 12);
      // Pops up, stays a moment, then grows a little and fades away.
      scene.tweens.add({ targets: text, scale: { from: 0.3, to: 1 }, duration: 350, ease: 'Back.Out' });
      scene.tweens.add({ targets: text, alpha: 0, scale: 1.3, delay: time - 250, duration: 250, onComplete: () => text.destroy() });
    });
    delay += time;
  });
}

export interface BackButtonOptions {
  /** The texture key of the button picture (loaded by the scene). */
  key: string;
  /** Drawing order of the button. */
  depth: number;
  /** Called when the button is clicked, before the fade-out (for example to stop the game). */
  onLeave?: () => void;
}

/**
 * The back button at the top left: a click fades to black and goes back to the genre choice in the menu
 * (without the title screen). Returns the button, so the scene can bring it to the front later.
 */
export function addBackButton(scene: Scene, options: BackButtonOptions): GameObjects.Image {
  const button = scene.add
    .image(110, 84, options.key)
    .setScale(95 / 335)
    .setDepth(options.depth)
    .setInteractive()
    .on('pointerup', (_pointer: Input.Pointer, _x: number, _y: number, event: Types.Input.EventData) => {
      // Don't let this click also count as "the button".
      event.stopPropagation();
      playSound(scene, 'click');
      scene.input.enabled = false;
      options.onLeave?.();
      scene.cameras.main.fadeOut(400, 0, 0, 0);
      scene.cameras.main.once('camerafadeoutcomplete', () => scene.scene.start('MenuScene', { skipTitle: true }));
    });
  popIn(scene, button, { delay: 300 });
  return button;
}
