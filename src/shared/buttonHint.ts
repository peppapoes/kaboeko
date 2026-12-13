import type { GameObjects, Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { inputManager } from '../input/InputManager';
import { preloadPressButtonIcons } from './ui';

/*
 * The button hint: the blue (player 1) or red (player 2) button icon of the main screen, at the
 * bottom of that player's half, gently pulsing. It shows when that player can click something but
 * hasn't done it for a moment (e.g. the magnifying glass is on a clue), so they know they have to
 * press their button. It goes as soon as there is nothing to click any more (they clicked, or moved away).
 *
 * The game only says WHEN, with a small function that is checked every frame:
 *   new ButtonHint(this, 1, () => this.state === 'pickUp');
 */

/** The icons are the ones of the main screen (see ui.ts). Call in preload(). */
export function preloadButtonHint(scene: Scene) {
  preloadPressButtonIcons(scene);
}

const HINT = {
  /** Width of the icon on screen (game pixels). */
  width: 92,
  /** Its middle, from the bottom of the screen. */
  bottom: 85,
  /** The player can click for this long (ms) before the hint comes: who clicks right away never sees it. */
  delay: 1000,
  /** Fade in / out (ms). */
  fade: 250,
  /** The gentle pulse: how much bigger, and how long one beat takes (ms). */
  pulse: 1.12,
  pulseTime: 550,
  depth: 5000,
};

export interface ButtonHintOptions {
  /** Where its middle goes. Default: the middle of the player's half, at the bottom. */
  x?: number;
  y?: number;
  /** ms before it comes (default HINT.delay). */
  delay?: number;
  /** Only the first time: once it has been shown and gone, it never comes back in this game. */
  once?: boolean;
}

export class ButtonHint {
  private readonly image: GameObjects.Image;
  /** Since when the player can click (scene time), or undefined. */
  private since?: number;
  private shown = false;
  private finished = false;

  constructor(
    private readonly scene: Scene,
    player: 1 | 2,
    private readonly wanted: () => boolean,
    private readonly options: ButtonHintOptions = {},
  ) {
    const x = options.x ?? (player === 1 ? GAME_WIDTH / 4 : (GAME_WIDTH * 3) / 4);
    const y = options.y ?? GAME_HEIGHT - HINT.bottom;
    this.image = scene.add.image(x, y, `ui-press-button-${player}`).setDepth(HINT.depth).setAlpha(0).setVisible(false);
    this.image.setScale(HINT.width / this.image.width);
    this.image.setData('scale', this.image.scale);

    scene.events.on('update', this.update, this);
    scene.events.once('shutdown', () => scene.events.off('update', this.update, this));
  }

  private update() {
    if (this.finished) return;
    // Not while the controllers are being calibrated (all cursors are hidden then).
    const wanted = this.wanted() && !inputManager.cursorsHidden();
    const now = this.scene.time.now;
    if (!wanted) {
      this.since = undefined;
      if (this.shown) this.hide();
      return;
    }
    this.since ??= now;
    if (!this.shown && now - this.since >= (this.options.delay ?? HINT.delay)) this.show();
  }

  private show() {
    this.shown = true;
    const { image, scene } = this;
    const scale = image.getData('scale') as number;
    scene.tweens.killTweensOf(image);
    image.setVisible(true).setScale(scale);
    scene.tweens.add({ targets: image, alpha: 1, duration: HINT.fade, ease: 'Sine.Out' });
    scene.tweens.add({
      targets: image,
      scale: scale * HINT.pulse,
      duration: HINT.pulseTime,
      ease: 'Sine.InOut',
      yoyo: true,
      repeat: -1,
    });
  }

  private hide() {
    this.shown = false;
    if (this.options.once) this.finished = true;
    const { image, scene } = this;
    scene.tweens.killTweensOf(image);
    scene.tweens.add({ targets: image, alpha: 0, duration: HINT.fade, onComplete: () => image.setVisible(false) });
  }
}
