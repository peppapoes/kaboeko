/*
 * De handjes van de spelers, in plaats van de gewone muiscursor.
 */

import { TintModes, type GameObjects, type Input, type Scene } from 'phaser';
import { RENDER_SCALE, clampCursor } from '../config';
import { popIn } from './puppet';
import { inputManager } from '../input/InputManager';

export type PlayerNumber = 1 | 2;

const HAND_FILES: Record<PlayerNumber, string> = {
  1: 'assets/general/pointer-player1.svg',
  2: 'assets/general/pointer-player2.svg',
};
const textureKey = (player: PlayerNumber) => `pointer-player${player}`;

const HAND = { width: 391, height: 452, tipX: 147, tipY: 2 };
const HAND_HEIGHT = 110;
export const MOUSE_PLAYER: PlayerNumber = 2;
const CONTROLLER_PLAYER: PlayerNumber = 1;
const DEPTH = 1000;
const SHADOW = { dx: 6, dy: 6, alpha: 0.25 };

function makeShadow(scene: Scene, hand: GameObjects.Image): GameObjects.Image {
  return scene.add
    .image(hand.x + SHADOW.dx, hand.y + SHADOW.dy, hand.texture.key)
    .setOrigin(hand.originX, hand.originY)
    .setScale(hand.scaleX, hand.scaleY)
    .setAngle(hand.angle)
    .setTint(0x000000)
    .setTintMode(TintModes.FILL)
    .setAlpha(SHADOW.alpha)
    .setDepth(hand.depth - 0.01)
    .setVisible(hand.visible);
}

export function addHandImage(scene: Scene, player: PlayerNumber, x: number, y: number, height: number, angle = 0) {
  const hand = scene.add.image(0, 0, textureKey(player)).setAngle(angle);
  hand.setScale(height / hand.height);
  const shadow = makeShadow(scene, hand).setPosition(SHADOW.dx, SHADOW.dy);
  return scene.add.container(x, y, [shadow, hand]);
}

/** Het handje van elke speler dat van boven wijst naar wat die speler gekozen heeft. */
export class ChoiceHands {
  private hands: Partial<Record<PlayerNumber, GameObjects.Container>> = {};

  constructor(private readonly scene: Scene) {}

  /** Toont het handje, of verplaatst het bij een andere keuze. */
  show(player: PlayerNumber, x: number, y: number, height: number, depth: number) {
    this.hands[player]?.destroy();
    const hand = addHandImage(this.scene, player, x, y, height, 180).setDepth(depth);
    popIn(this.scene, hand);
    this.scene.tweens.add({ targets: hand, y: hand.y + 12, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.hands[player] = hand;
  }

  /** Haalt de handjes weg. */
  clear() {
    for (const hand of Object.values(this.hands)) {
      this.scene.tweens.killTweensOf(hand);
      this.scene.tweens.add({ targets: hand, scale: 0, duration: 200, onComplete: () => hand.destroy() });
    }
    this.hands = {};
  }

  /** Bij het herstarten van de scene (de oude handjes bestaan niet meer). */
  forget() {
    this.hands = {};
  }
}

/** Eigen cursors van een game niet tonen tijdens het kalibreren. */
export function hideWhileCalibrating(...objects: GameObjects.GameObject[]) {
  for (const object of objects) {
    const willRender = object.willRender.bind(object);
    object.willRender = (camera) => !inputManager.cursorsHidden() && willRender(camera);
  }
}

export class PlayerPointers {
  static preload(scene: Scene) {
    const height = HAND_HEIGHT * RENDER_SCALE;
    const width = Math.round((height * HAND.width) / HAND.height);
    for (const player of [1, 2] as const) {
      scene.load.svg(textureKey(player), HAND_FILES[player], { width, height });
    }
  }

  private readonly hands: Record<PlayerNumber, GameObjects.Image>;
  private readonly shadows: Record<PlayerNumber, GameObjects.Image>;
  private visible = false;
  private pointerSeen = false;
  private pointer = { x: 0, y: 0 };

  constructor(private readonly scene: Scene) {
    const make = (player: PlayerNumber) =>
      scene.add
        .image(0, 0, textureKey(player))
        .setOrigin(HAND.tipX / HAND.width, HAND.tipY / HAND.height)
        .setScale(1 / RENDER_SCALE)
        .setDepth(DEPTH)
        .setVisible(false);
    this.hands = { 1: make(1), 2: make(2) };
    this.shadows = { 1: makeShadow(scene, this.hands[1]), 2: makeShadow(scene, this.hands[2]) };

    scene.input.on('pointermove', this.onPointerMove, this);
    scene.events.on('update', this.refresh, this);
    scene.events.once('shutdown', () => {
      scene.input.off('pointermove', this.onPointerMove, this);
      scene.events.off('update', this.refresh, this);
      scene.input.setDefaultCursor('default');
    });
  }

  show() {
    this.visible = true;
    this.scene.input.setDefaultCursor('none');
    const pointer = this.scene.input.activePointer;
    this.pointerSeen = pointer.x !== 0 || pointer.y !== 0;
    if (this.pointerSeen) this.movePointer(pointer);
    this.refresh();
  }

  hide() {
    this.visible = false;
    this.scene.input.setDefaultCursor('default');
    this.refresh();
  }

  private onPointerMove(pointer: Input.Pointer) {
    this.pointerSeen = true;
    this.movePointer(pointer);
    this.refresh();
  }

  private movePointer(pointer: Input.Pointer) {
    const { x, y } = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
    this.pointer = { x, y };
  }

  private refresh() {
    const controller = inputManager.getMode() === 'tilt';
    const split = inputManager.isSplit(this.scene);

    let show: Partial<Record<PlayerNumber, { x: number; y: number }>>;
    if (controller && split) {
      show = { [CONTROLLER_PLAYER]: inputManager.getPlayerCursor(CONTROLLER_PLAYER) };
      if (this.pointerSeen) show[MOUSE_PLAYER] = this.pointer;
    } else if (controller) {
      show = { [CONTROLLER_PLAYER]: inputManager.getPlayerCursor(CONTROLLER_PLAYER) };
    } else {
      show = this.pointerSeen ? { [MOUSE_PLAYER]: this.pointer } : {};
    }

    for (const player of [1, 2] as const) {
      const hand = this.hands[player];
      const shadow = this.shadows[player];
      const shown = inputManager.cursorsHidden() ? undefined : show[player];
      const at = shown && clampCursor(shown);
      hand.setVisible(this.visible && !!at);
      shadow.setVisible(hand.visible);
      if (at) {
        hand.setPosition(at.x, at.y);
        shadow.setPosition(at.x + SHADOW.dx, at.y + SHADOW.dy);
      }
    }
  }
}
