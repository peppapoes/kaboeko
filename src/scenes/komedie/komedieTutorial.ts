/*
 * De uitleg van de Humor-game.
 */

import type { GameObjects, Scene } from 'phaser';
import { RENDER_SCALE } from '../../config';
import { popIn, sinkOut } from '../../shared/puppet';
import { addCheck, addSplitBackdrop, addTutorialHeader, STEP_DONE, StepPill, type Player } from '../../shared/tutorialSteps';
import { CONFIG, DEPTH, PRACTICE, SIGN } from './komedieConfig';

interface Practice {
  targets: Record<Player, GameObjects.Image>;
  pills: Record<Player, StepPill>;
  step: Record<Player, 'aim' | 'throw' | 'done'>;
  checks: GameObjects.Container[];
}

/** Wat de uitleg van de scene nodig heeft. */
export interface TutorialHost {
  inState(state: 'busy' | 'tutorial'): boolean;
  setState(state: 'busy'): void;
  startTutorial(): void;
  startGame(): void;
  bothPlayersNeeded(): boolean;
  aim(player: Player): { x: number; y: number; visible: boolean };
}

export class KomedieTutorial {
  private objects: (GameObjects.Image | GameObjects.Container)[] = [];
  private sign?: GameObjects.Image;
  private backdrop?: GameObjects.Graphics;
  private pills?: Record<Player, StepPill>;
  private practice?: Practice;

  constructor(
    private readonly scene: Scene,
    private readonly host: TutorialHost,
  ) {}

  reset() {
    this.objects = [];
    this.sign = undefined;
    this.backdrop = undefined;
    this.pills = undefined;
    this.practice = undefined;
  }

  show() {
    const { scene } = this;
    this.host.setState('busy');

    this.backdrop = addSplitBackdrop(scene, DEPTH.content - 0.5);

    const sign = scene.add
      .image(SIGN.x, SIGN.y - 600, 'km-sign')
      .setOrigin(0.5, 0)
      .setScale(SIGN.scale / RENDER_SCALE)
      .setAngle(SIGN.angle)
      .setDepth(DEPTH.content + 0.1);
    scene.tweens.add({ targets: sign, y: SIGN.y, delay: 300, duration: 800, ease: 'Cubic.Out' });
    this.sign = sign;

    const makePill = (player: Player) => {
      const delay = (player - 1) * 150;
      this.objects.push(addTutorialHeader(scene, player, PRACTICE.heading, DEPTH.content, 550 + delay));
      const pill = new StepPill(scene, player, PRACTICE.stepX[player], PRACTICE.steps.aim, DEPTH.content, 650 + delay);
      this.objects.push(pill.container);
      return pill;
    };
    this.pills = { 1: makePill(1), 2: makePill(2) };

    scene.time.delayedCall(1400, () => {
      if (this.host.inState('busy')) this.host.startTutorial();
    });
  }

  startPractice() {
    const { scene } = this;
    const makeTarget = (player: Player) => {
      const { x, y } = PRACTICE.targets[player];
      const target = scene.add.image(x, y, `km-target-${player}`).setDepth(DEPTH.content);
      target.setScale(PRACTICE.width / target.width);
      popIn(scene, target, { delay: player === 1 ? 100 : 250 });
      return target;
    };
    const pills = this.pills;
    if (!pills) return;
    this.practice = {
      targets: { 1: makeTarget(1), 2: makeTarget(2) },
      pills,
      step: { 1: 'aim', 2: 'aim' },
      checks: [],
    };
  }

  hit(x: number, y: number, player: Player) {
    const { scene } = this;
    const practice = this.practice;
    if (!practice) return;
    const onTarget = (p: Player) => {
      const target = practice.targets[p];
      return target.visible && Math.hypot(x - target.x, y - target.y) < PRACTICE.hitRadius + CONFIG.HITBOX_PADDING / 2;
    };

    if (onTarget(player) && practice.step[player] !== 'done') {
      practice.step[player] = 'done';
      practice.pills[player].set(STEP_DONE);
      const target = practice.targets[player];
      scene.tweens.killTweensOf(target);
      const scale = PRACTICE.width / target.width;
      scene.tweens.add({ targets: target, scale: { from: scale * 1.2, to: scale }, duration: 400, ease: 'Back.Out' });
      practice.checks.push(addCheck(scene, target.x + 150, target.y - 150, player, DEPTH.text));
      this.checkDone();
    } else {
      const other: Player = player === 1 ? 2 : 1;
      const wobble = onTarget(player) ? practice.targets[player] : onTarget(other) ? practice.targets[other] : undefined;
      if (wobble) scene.tweens.add({ targets: wobble, angle: { from: -8, to: 0 }, duration: 400, ease: 'Elastic.Out' });
    }
  }

  private checkDone() {
    const practice = this.practice;
    const done = (player: Player) => practice?.step[player] === 'done';
    if (!practice || !done(2) || (this.host.bothPlayersNeeded() && !done(1))) return;
    this.scene.time.delayedCall(PRACTICE.doneDelay, () => {
      if (this.host.inState('tutorial')) this.host.startGame();
    });
  }

  update() {
    const practice = this.practice;
    if (!practice || !this.host.inState('tutorial')) return;
    for (const player of [1, 2] as const) {
      const aim = this.host.aim(player);
      const target = practice.targets[player];
      if (practice.step[player] !== 'aim' || !aim.visible || !target.visible) continue;
      if (Math.hypot(aim.x - target.x, aim.y - target.y) > PRACTICE.hitRadius) continue;
      practice.step[player] = 'throw';
      practice.pills[player].set(PRACTICE.steps.throw);
    }
    const show = this.host.bothPlayersNeeded() || practice.step[1] === 'done';
    practice.targets[1].setVisible(show);
    if (!show) this.checkDone();
  }

  dismiss() {
    const { scene } = this;
    this.removePractice();

    const sign = this.sign;
    this.sign = undefined;
    if (sign) scene.tweens.add({ targets: sign, y: sign.y - 700, duration: 600, ease: 'Back.In', onComplete: () => sign.destroy() });
    const backdrop = this.backdrop;
    this.backdrop = undefined;
    if (backdrop) scene.tweens.add({ targets: backdrop, alpha: 0, duration: 500, onComplete: () => backdrop.destroy() });
    this.pills?.[1].retire();
    this.pills?.[2].retire();
    this.pills = undefined;
    const intro = this.objects;
    this.objects = [];
    intro.forEach((object, i) => sinkOut(scene, object, { delay: i * 60, onComplete: () => object.destroy() }));
  }

  private removePractice() {
    const practice = this.practice;
    this.practice = undefined;
    if (!practice) return;
    for (const object of [practice.targets[1], practice.targets[2], ...practice.checks]) {
      this.scene.tweens.killTweensOf(object);
      this.scene.tweens.add({ targets: object, alpha: 0, scale: object.scale * 0.6, duration: 300, onComplete: () => object.destroy() });
    }
  }
}
