/*
 * Het knopicoontje onderaan als een speler moet klikken.
 */

import type { GameObjects, Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { inputManager } from '../input/InputManager';
import { preloadPressButtonIcons } from './ui';

export function preloadButtonHint(scene: Scene) {
  preloadPressButtonIcons(scene);
}

const HINT = {
  width: 92,
  bottom: 85,
  /** Pas na zo lang tonen (ms): wie meteen klikt, ziet niets. */
  delay: 1000,
  fade: 250,
  pulse: 1.12,
  pulseTime: 550,
  depth: 5000,
};

export interface ButtonHintOptions {
  x?: number;
  y?: number;
  delay?: number;
  /** Alleen de eerste keer tonen. */
  once?: boolean;
}

export class ButtonHint {
  private readonly image: GameObjects.Image;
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
