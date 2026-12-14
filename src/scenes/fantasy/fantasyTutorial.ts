/*
 * De uitleg van de Fantasie-game.
 */

import { Math as PMath, type GameObjects, type Scene } from 'phaser';
import { GAME_WIDTH, RENDER_SCALE } from '../../config';
import { popIn, sinkOut } from '../../shared/puppet';
import {
  addCheck,
  addSplitBackdrop,
  addTutorialHeader,
  STEP_DONE,
  StepPill,
  type Player,
  type StepContent,
} from '../../shared/tutorialSteps';
import { placeShape, PRACTICE_SHAPE, resample, SpellTrace, type Point } from './fantasySpells';
import { TEXTS } from '../../shared/texts';

const PRACTICE_STEP1_TIME = 2500;

const PRACTICE = {
  circle: { x: 437, y: 900, scale: 1.7 },
  line: { x: 1480, y: 700, size: 420 },
  heading: TEXTS.fantasie.tutorial.heading as Record<Player, string>,
  stepX: { 1: 440, 2: 1470 } as Record<Player, number>,
  steps: {
    goTo: { number: '1/2', text: TEXTS.fantasie.tutorial.steps.goTo, icon: 'circle' },
    open: { number: '2/2', text: TEXTS.fantasie.tutorial.steps.open, icon: 'button' },
    draw: { number: '1/1', text: TEXTS.fantasie.tutorial.steps.draw, icon: 'draw' },
  } satisfies Record<string, StepContent>,
  doneDelay: 900,
};

export const INTRO_SIGN = { key: 'fantasy-intro-sign', file: 'tutorial/sign.svg', x: GAME_WIDTH / 2, y: -125, scale: 0.88, angle: 2.5 };

interface Practice {
  circle: GameObjects.Graphics;
  trace: SpellTrace;
  local: Point[];
  traced: GameObjects.Graphics;
  start: GameObjects.Arc;
  line: GameObjects.Container;
  checks: GameObjects.Container[];
  p1OnCircle: boolean;
  p1Ready: boolean;
  p1Done: boolean;
  p2Done: boolean;
}

/** Wat de uitleg van de scene nodig heeft. */
export interface TutorialHost {
  inState(state: 'intro' | 'tutorial'): boolean;
  setState(state: 'intro'): void;
  startTutorial(): void;
  startGame(): void;
  umbrella(): { at: Point; isOpen: boolean; openImage: GameObjects.Image };
  toggleUmbrella(): void;
  drawLandingCircle(x: number, y: number, scale: number): GameObjects.Graphics;
  drawSpellDots(local: Point[]): { dots: GameObjects.Graphics; traced: GameObjects.Graphics; start: GameObjects.Arc };
  drawTraced(traced: GameObjects.Graphics, start: GameObjects.Arc, local: Point[], reached: number): void;
  burst(x: number, y: number): void;
}

export interface TutorialOptions {
  depth: { backdrop: number; card: number; practice: number };
  blockRadius: number;
  closeAfterBounce: number;
  dotSpacing: number;
  hitRadius: number;
}

export class FantasyTutorial {
  private objects: GameObjects.Container[] = [];
  private backdrop?: GameObjects.Graphics;
  private sign?: GameObjects.Image;
  private pills?: Record<Player, StepPill>;
  private practice?: Practice;

  constructor(
    private readonly scene: Scene,
    private readonly host: TutorialHost,
    private readonly options: TutorialOptions,
  ) {}

  reset() {
    this.objects = [];
    this.backdrop = undefined;
    this.sign = undefined;
    this.pills = undefined;
    this.practice = undefined;
  }

  show() {
    const { scene, options } = this;
    this.host.setState('intro');

    this.backdrop = addSplitBackdrop(scene, options.depth.backdrop);

    const sign = scene.add
      .image(INTRO_SIGN.x, INTRO_SIGN.y - 600, INTRO_SIGN.key)
      .setOrigin(0.5, 0)
      .setScale(INTRO_SIGN.scale / RENDER_SCALE)
      .setAngle(INTRO_SIGN.angle)
      .setDepth(options.depth.card);
    scene.tweens.add({ targets: sign, y: INTRO_SIGN.y, delay: 300, duration: 800, ease: 'Cubic.Out' });
    this.sign = sign;

    const makePill = (player: Player) => {
      const delay = (player - 1) * 150;
      this.objects.push(addTutorialHeader(scene, player, PRACTICE.heading[player], options.depth.card, 550 + delay));
      const first = player === 1 ? PRACTICE.steps.goTo : PRACTICE.steps.draw;
      const pill = new StepPill(scene, player, PRACTICE.stepX[player], first, options.depth.card, 650 + delay);
      this.objects.push(pill.container);
      return pill;
    };
    this.pills = { 1: makePill(1), 2: makePill(2) };

    scene.time.delayedCall(1400, () => {
      if (this.host.inState('intro')) this.host.startTutorial();
    });
  }

  startPractice() {
    const { scene, host, options } = this;

    const C = PRACTICE.circle;
    const circle = host.drawLandingCircle(C.x, C.y, C.scale).setDepth(options.depth.practice).setAlpha(0);
    scene.tweens.add({ targets: circle, alpha: 1, duration: 300, delay: 200 });

    const { x, y, size } = PRACTICE.line;
    const local = resample(placeShape(PRACTICE_SHAPE, 0, 0, size), options.dotSpacing);
    const { dots, traced, start } = host.drawSpellDots(local);
    const line = scene.add.container(x, y, [dots, traced, start]).setDepth(options.depth.practice);
    popIn(scene, line, { delay: 350 });
    const trace = new SpellTrace(
      local.map((d) => ({ x: d.x + x, y: d.y + y })),
      options.hitRadius,
    );

    this.practice = { circle, trace, local, traced, start, line, checks: [], p1OnCircle: false, p1Ready: false, p1Done: false, p2Done: false };
    scene.time.delayedCall(PRACTICE_STEP1_TIME, () => {
      if (this.practice) this.practice.p1Ready = true;
      this.checkUmbrella();
    });
  }

  checkUmbrella() {
    const { scene, host, options } = this;
    const practice = this.practice;
    if (!host.inState('tutorial') || !practice || !practice.p1Ready || practice.p1Done) return;
    const { x, y, scale } = PRACTICE.circle;
    const umbrella = host.umbrella();
    const onCircle = PMath.Distance.Between(x, y, umbrella.at.x, umbrella.at.y) < options.blockRadius * scale;
    if (onCircle && !practice.p1OnCircle) {
      practice.p1OnCircle = true;
      this.pills?.[1].set(PRACTICE.steps.open);
    }
    if (!onCircle || !umbrella.isOpen) return;

    practice.p1Done = true;
    scene.tweens.killTweensOf(practice.circle);
    practice.circle.setScale(1);
    host.burst(x, y);
    this.pills?.[1].set(STEP_DONE);
    practice.checks.push(addCheck(scene, x + 150, y - 90, 1, options.depth.practice));
    scene.tweens.add({ targets: umbrella.openImage, angle: { from: -12, to: 0 }, duration: 500, ease: 'Elastic.Out' });
    scene.time.delayedCall(options.closeAfterBounce, () => {
      if (host.umbrella().isOpen) host.toggleUmbrella();
    });
    this.checkDone();
  }

  trace(from: Point, to: Point) {
    const { scene, host, options } = this;
    const practice = this.practice;
    if (!host.inState('tutorial') || !practice || practice.p2Done || !practice.trace.feed(from, to)) return;
    host.drawTraced(practice.traced, practice.start, practice.local, practice.trace.reached);
    if (!practice.trace.done) return;

    practice.p2Done = true;
    const end = practice.local[practice.local.length - 1];
    const x = PRACTICE.line.x + end.x;
    const y = PRACTICE.line.y + end.y;
    host.burst(x, y);
    this.pills?.[2].set(STEP_DONE);
    practice.checks.push(addCheck(scene, x, y - 70, 2, options.depth.practice));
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
    if (backdrop) scene.tweens.add({ targets: backdrop, alpha: 0, duration: 500, delay: 200, onComplete: () => backdrop.destroy() });
    this.pills?.[1].retire();
    this.pills?.[2].retire();
    this.pills = undefined;
    this.objects.forEach((object, i) => sinkOut(scene, object, { delay: i * 60 }));

    const objects = this.objects;
    this.objects = [];
    this.removePractice();
    scene.time.delayedCall(800, () => objects.forEach((o) => o.destroy()));
  }

  private removePractice() {
    const practice = this.practice;
    this.practice = undefined;
    if (!practice) return;
    for (const object of [practice.circle, practice.line, ...practice.checks]) {
      this.scene.tweens.killTweensOf(object);
      this.scene.tweens.add({ targets: object, alpha: 0, duration: 300, onComplete: () => object.destroy() });
    }
  }
}
