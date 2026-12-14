/*
 * De uitleg van de Avontuur-game.
 */

import type { GameObjects, Scene } from 'phaser';
import { RENDER_SCALE } from '../../config';
import { popIn, sinkOut, type Puppet } from '../../shared/puppet';
import { addCheck, addSplitBackdrop, addTutorialHeader, STEP_DONE, StepPill } from '../../shared/tutorialSteps';
import { DEPTH, DESIGN, PRACTICE, SIGN, TUTORIAL_SIDES } from './adventureConfig';

interface Practice {
  puddle: GameObjects.Image;
  wheel: GameObjects.Image;
  checks: GameObjects.Container[];
  grabbed: boolean;
  turnedLeft: boolean;
  turnedRight: boolean;
  p1Done: boolean;
  p2Done: boolean;
}

/** Wat de uitleg van de scene nodig heeft. */
export interface TutorialHost {
  inState(state: 'intro' | 'tutorial'): boolean;
  setState(state: 'intro'): void;
  startTutorial(): void;
  startGame(): void;
  wheelAngle(): number;
  wheelGrabbed(): boolean;
}

export class AdventureTutorial {
  private objects: Puppet[] = [];
  private sign?: GameObjects.Image;
  private backdrop?: GameObjects.Graphics;
  private pills: StepPill[] = [];
  private practice?: Practice;

  constructor(
    private readonly scene: Scene,
    private readonly host: TutorialHost,
  ) {}

  reset() {
    this.sign = undefined;
    this.objects = [];
    this.backdrop = undefined;
    this.pills = [];
    this.practice = undefined;
  }

  get player1Practising(): boolean {
    return !!this.practice && !this.practice.p1Done;
  }

  show() {
    const { scene } = this;
    this.host.setState('intro');

    const sign = scene.add
      .image(SIGN.x, SIGN.y - 600, 'av-sign')
      .setOrigin(0.5, 0)
      .setScale(DESIGN / RENDER_SCALE)
      .setDepth(DEPTH.intro);
    scene.tweens.add({ targets: sign, y: SIGN.y, delay: 300, duration: 800, ease: 'Cubic.Out' });
    this.sign = sign;

    this.backdrop = addSplitBackdrop(scene, DEPTH.intro - 1);

    this.objects = [];
    this.pills = TUTORIAL_SIDES.map((side, i) => {
      this.objects.push(addTutorialHeader(scene, side.player, side.heading, DEPTH.intro, 550 + i * 150));
      const first = side.player === 1 ? PRACTICE.steps.fill : PRACTICE.steps.grab;
      const pill = new StepPill(scene, side.player, side.stepX, first, DEPTH.intro, 650 + i * 150);
      this.objects.push(pill.container);
      return pill;
    });

    scene.time.delayedCall(1400, () => {
      if (this.host.inState('intro')) this.host.startTutorial();
    });
  }

  startPractice() {
    const { scene } = this;
    const puddle = scene.add
      .image(PRACTICE.puddle.x, PRACTICE.puddle.y, 'av-practice-puddle')
      .setScale(DESIGN / RENDER_SCALE)
      .setDepth(DEPTH.practice);
    popIn(scene, puddle, { delay: 200 });
    const wheel = scene.add
      .image(PRACTICE.wheel.x, PRACTICE.wheel.y, 'av-practice-wheel')
      .setScale((PRACTICE.wheel.size * DESIGN) / RENDER_SCALE)
      .setDepth(DEPTH.practice);
    popIn(scene, wheel, { delay: 350 });

    this.practice = {
      puddle,
      wheel,
      checks: [],
      grabbed: false,
      turnedLeft: false,
      turnedRight: false,
      p1Done: false,
      p2Done: false,
    };
  }

  updateWheel() {
    const { host } = this;
    const practice = this.practice;
    if (!practice) return;
    const angle = host.wheelAngle();
    practice.wheel.angle = angle;
    if (practice.p2Done) return;

    if (!practice.grabbed) {
      if (!host.wheelGrabbed()) return;
      practice.grabbed = true;
      this.pills[1].set(PRACTICE.steps.steer);
      return;
    }
    if (angle <= -PRACTICE.wheel.turn) practice.turnedLeft = true;
    if (angle >= PRACTICE.wheel.turn) practice.turnedRight = true;
    if (!practice.turnedLeft || !practice.turnedRight) return;

    practice.p2Done = true;
    this.pills[1].set(STEP_DONE);
    practice.checks.push(addCheck(this.scene, PRACTICE.wheel.x + 150, PRACTICE.wheel.y - 130, 2, DEPTH.practice + 1));
    this.checkDone();
  }

  bucketFilled() {
    const practice = this.practice;
    if (!practice) return;
    this.pills[0].set(PRACTICE.steps.throw);
    this.scene.tweens.killTweensOf(practice.puddle);
    this.scene.tweens.add({ targets: practice.puddle, scale: 0, duration: 300 });
  }

  bucketEmptied() {
    const practice = this.practice;
    if (!practice || practice.p1Done) return;
    practice.p1Done = true;
    this.pills[0].set(STEP_DONE);
    practice.checks.push(addCheck(this.scene, PRACTICE.puddle.x + 190, PRACTICE.puddle.y - 90, 1, DEPTH.practice + 1));
    this.checkDone();
  }

  private checkDone() {
    const practice = this.practice;
    if (!practice || !practice.p1Done || !practice.p2Done) return;
    this.scene.time.delayedCall(PRACTICE.doneDelay, () => {
      if (this.host.inState('tutorial')) this.host.startGame();
    });
  }

  dismiss() {
    const { scene } = this;
    const sign = this.sign;
    this.sign = undefined;
    if (sign) scene.tweens.add({ targets: sign, y: sign.y - 700, duration: 600, ease: 'Back.In', onComplete: () => sign.destroy() });
    const backdrop = this.backdrop;
    this.backdrop = undefined;
    if (backdrop) scene.tweens.add({ targets: backdrop, alpha: 0, duration: 500, onComplete: () => backdrop.destroy() });
    this.pills.forEach((pill) => pill.retire());
    this.pills = [];
    const intro = this.objects;
    this.objects = [];
    intro.forEach((object, i) => sinkOut(scene, object, { delay: i * 60, onComplete: () => object.destroy() }));
    this.removePractice();
  }

  private removePractice() {
    const practice = this.practice;
    this.practice = undefined;
    if (!practice) return;
    const { puddle, wheel, checks } = practice;
    for (const object of [puddle, wheel, ...checks]) {
      this.scene.tweens.killTweensOf(object);
      this.scene.tweens.add({ targets: object, alpha: 0, duration: 300, onComplete: () => object.destroy() });
    }
  }
}
