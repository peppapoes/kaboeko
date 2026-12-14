/*
 * Wat elke game op dezelfde manier doet: aftellen en de knop terug.
 */

import { Geom, type GameObjects, type Input, type Scene, type Types } from 'phaser';
import { GAME_WIDTH, RENDER_SCALE } from '../config';
import { stopMusic } from './music';
import { popIn } from './puppet';
import { playSound } from './sounds';
import { TEXTS } from './texts';

/** Na zo lang gaat de titel vanzelf verder (ms). */
export const TITLE_TIME = 4500;

const COUNTDOWN = { text: TEXTS.common.getReady, numbers: ['3', '2', '1'], go: TEXTS.common.go, readyTime: 1300, numberTime: 850 };

const COUNTDOWN_SOUNDS = ['countdownReady', 'countdown3', 'countdown2', 'countdown1', 'countdownGo'] as const;
const COUNTDOWN_SHADOW = 'rgba(3, 49, 78, 0.45)';

export interface CountdownOptions {
  y: number;
  depth: number;
  angles: number[];
  skip?: () => boolean;
}

export function runCountdown(scene: Scene, options: CountdownOptions, then: () => void) {
  stopMusic(scene, 400);
  const steps = [COUNTDOWN.text, ...COUNTDOWN.numbers, COUNTDOWN.go];
  let delay = 0;
  steps.forEach((step, i) => {
    const isNumber = i > 0 && i <= COUNTDOWN.numbers.length;
    const time = isNumber ? COUNTDOWN.numberTime : COUNTDOWN.readyTime;
    if (step === COUNTDOWN.go) scene.time.delayedCall(delay + time - 250, then);
    scene.time.delayedCall(delay, () => {
      playSound(scene, COUNTDOWN_SOUNDS[i]);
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
        .setAngle(options.angles[i % options.angles.length])
        .setShadow(0, 6, COUNTDOWN_SHADOW, 12);
      scene.tweens.add({ targets: text, scale: { from: 0.3, to: 1 }, duration: 350, ease: 'Back.Out' });
      scene.tweens.add({ targets: text, alpha: 0, scale: 1.3, delay: time - 250, duration: 250, onComplete: () => text.destroy() });
    });
    delay += time;
  });
}

export interface BackButtonOptions {
  key: string;
  depth: number;
  onLeave?: () => void;
}

export function addBackButton(scene: Scene, options: BackButtonOptions): GameObjects.Image {
  const button = scene.add
    .image(110, 84, options.key)
    .setScale(95 / 335)
    .setDepth(options.depth)
    .setInteractive()
    .on('pointerup', (_pointer: Input.Pointer, _x: number, _y: number, event: Types.Input.EventData) => {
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

/** Een voorwerp van een speler dat de terugknop raakt, drukt erop. */
export function pressBackButtonIfTouched(
  scene: Scene,
  backButton: GameObjects.Image | undefined,
  tool: GameObjects.Image | GameObjects.Container | undefined,
): boolean {
  if (!backButton?.input?.enabled || !scene.input.enabled || !tool?.visible) return false;
  const picture = 'list' in tool ? (tool.getAt(0) as GameObjects.Image | undefined) ?? tool : tool;
  if (!Geom.Intersects.RectangleToRectangle(picture.getBounds(), backButton.getBounds())) return false;
  backButton.emit('pointerup', undefined, 0, 0, { stopPropagation: () => {} });
  return true;
}

export function distanceToRect(point: { x: number; y: number }, rect: Geom.Rectangle): number {
  const dx = Math.max(rect.left - point.x, 0, point.x - rect.right);
  const dy = Math.max(rect.top - point.y, 0, point.y - rect.bottom);
  return Math.hypot(dx, dy);
}
