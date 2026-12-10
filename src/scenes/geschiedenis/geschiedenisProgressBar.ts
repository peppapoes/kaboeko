import { Math as PMath, type GameObjects, type Scene } from 'phaser';
import { GAME_WIDTH } from '../../config';
import { popIn } from '../../shared/puppet';
import { DEPTH, PROGRESS_BAR, PROGRESS_COLOR } from './geschiedenisConfig';

/*
 * The little bar that shows how far digging or brushing is (in the tutorial and in the game).
 * Make one with makeProgressBar, fill it with fillProgressBar, and finish it with finishProgressBar.
 */

/** A progress bar (see makeProgressBar). */
export interface ProgressBar {
  bar: GameObjects.Container;
  fill: GameObjects.Graphics;
  width: number;
  color: number;
}

/** A new, empty progress bar pops up, centered on (x, y); color = its fill. */
export function makeProgressBar(scene: Scene, x: number, y: number, width: number, color: number): ProgressBar {
  const { height, border } = PROGRESS_BAR;
  const left = -width / 2;
  const frame = scene.add
    .graphics()
    .fillStyle(PROGRESS_COLOR.border, 1)
    .fillRoundedRect(left - border, -height / 2 - border, width + border * 2, height + border * 2, height / 2 + border)
    .fillStyle(PROGRESS_COLOR.track, 1)
    .fillRoundedRect(left, -height / 2, width, height, height / 2);
  const fill = scene.add.graphics();
  // Keep the whole bar on screen.
  const margin = width / 2 + border + 20;
  const bar = scene.add
    .container(PMath.Clamp(x, margin, GAME_WIDTH - margin), y, [frame, fill])
    .setDepth(DEPTH.quote);
  popIn(scene, bar, { duration: 250 });
  return { bar, fill, width, color };
}

/** Fill a bar to fraction (0 = empty, 1 = full). */
export function fillProgressBar(progress: ProgressBar, fraction: number) {
  const { height } = PROGRESS_BAR;
  const width = progress.width * PMath.Clamp(fraction, 0, 1);
  progress.fill.clear();
  if (width <= 0) return;
  progress.fill
    .fillStyle(progress.color, 1)
    .fillRoundedRect(-progress.width / 2, -height / 2, Math.max(width, height), height, height / 2);
}

/** Done: the bar fills up, gives a little bounce and fades away. */
export function finishProgressBar(scene: Scene, progress: ProgressBar) {
  fillProgressBar(progress, 1);
  const { bar } = progress;
  // It may still be popping in.
  scene.tweens.killTweensOf(bar);
  bar.setScale(1);
  scene.tweens.add({
    targets: bar,
    scale: 1.15,
    duration: 120,
    yoyo: true,
    onComplete: () =>
      scene.tweens.add({ targets: bar, alpha: 0, delay: 150, duration: 250, onComplete: () => bar.destroy() }),
  });
}
