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

/*
 * The intro and the mini tutorial of the fantasie minigame (after the title screen):
 *  - the screen splits in two, the sign comes down, and each player gets a header and a step pill;
 *  - then each player tries their job once: player 1 opens the umbrella on the blue circle,
 *    player 2 draws a short spell.
 *
 * FantasyTutorial owns everything that is on screen for this (sign, backdrop, pills, the circle
 * and the line). The scene stays in charge of the game itself; FantasyTutorial asks it for what it
 * needs through the `TutorialHost` below.
 */

/** How long step 1 is shown at least before player 1 can complete it (ms). */
const PRACTICE_STEP1_TIME = 2500;

/**
 * The mini tutorial, on the split screen: player 1 goes to the blue circle and opens
 * the umbrella there; player 2 draws a short spell (size = its width).
 */
const PRACTICE = {
  circle: { x: 437, y: 900, scale: 1.7 },
  line: { x: 1480, y: 700, size: 420 },
  heading: TEXTS.fantasie.tutorial.heading as Record<Player, string>,
  /** Where the middle of each step pill would like to be. */
  stepX: { 1: 440, 2: 1470 } as Record<Player, number>,
  steps: {
    goTo: { number: '1/2', text: TEXTS.fantasie.tutorial.steps.goTo, icon: 'circle' },
    open: { number: '2/2', text: TEXTS.fantasie.tutorial.steps.open, icon: 'button' },
    draw: { number: '1/1', text: TEXTS.fantasie.tutorial.steps.draw, icon: 'draw' },
  } satisfies Record<string, StepContent>,
  /** After both are done, this long (ms) before the intro goes and the countdown starts. */
  doneDelay: 900,
};

/** The wooden sign with the goal of the game hangs from the top, a bit tilted (its post stays off the screen). */
export const INTRO_SIGN = { key: 'fantasy-intro-sign', file: 'tutorial/sign.svg', x: GAME_WIDTH / 2, y: -125, scale: 0.88, angle: 2.5 };

/** The mini tutorial in the intro: what each player has to try once. */
interface Practice {
  circle: GameObjects.Graphics;
  trace: SpellTrace;
  local: Point[];
  traced: GameObjects.Graphics;
  start: GameObjects.Arc;
  line: GameObjects.Container;
  checks: GameObjects.Container[];
  /** Player 1's closed umbrella is on the circle (step 2: open it). */
  p1OnCircle: boolean;
  /** Step 1 ("Ga naar de cirkel") has been on screen long enough; before that, being on the circle doesn't count. */
  p1Ready: boolean;
  p1Done: boolean;
  p2Done: boolean;
}

/** What FantasyTutorial needs from the scene. */
export interface TutorialHost {
  /** Is the scene in this state? */
  inState(state: 'intro' | 'tutorial'): boolean;
  setState(state: 'intro'): void;
  /** The intro is in place: the scene hands the props over to the players and starts the practice. */
  startTutorial(): void;
  /** Both players tried their job: the scene starts the game. */
  startGame(): void;
  /** Player 1's umbrella: where it is, whether it is open, and the picture of the open one. */
  umbrella(): { at: Point; isOpen: boolean; openImage: GameObjects.Image };
  toggleUmbrella(): void;
  drawLandingCircle(x: number, y: number, scale: number): GameObjects.Graphics;
  drawSpellDots(local: Point[]): { dots: GameObjects.Graphics; traced: GameObjects.Graphics; start: GameObjects.Arc };
  drawTraced(traced: GameObjects.Graphics, start: GameObjects.Arc, local: Point[], reached: number): void;
  /** A burst of stars. */
  burst(x: number, y: number): void;
}

/** Numbers from the scene that the tutorial uses (so they stay at one place). */
export interface TutorialOptions {
  /** Drawing order of the split screen, the cards (sign, headers, pills) and the circle and line. */
  depth: { backdrop: number; card: number; practice: number };
  /** How close (px) the umbrella has to be to the middle of a circle (at scale 1). */
  blockRadius: number;
  /** The umbrella closes by itself this long (ms) after it bounced something back. */
  closeAfterBounce: number;
  /** The distance between the dots of the spell, and how close (px) the wand has to stay to them. */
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

  /** Forget everything (the scene object is reused when the scene restarts). */
  reset() {
    this.objects = [];
    this.backdrop = undefined;
    this.sign = undefined;
    this.pills = undefined;
    this.practice = undefined;
  }

  /** The intro: the screen splits in two, the sign comes down, and the headers and step pills come in. */
  show() {
    const { scene, options } = this;
    this.host.setState('intro');

    // The screen splits in two: player 1 on the blue half, player 2 on the pink half.
    this.backdrop = addSplitBackdrop(scene, options.depth.backdrop);

    // The sign comes down from the top once and hangs still (its post stays off the screen).
    const sign = scene.add
      .image(INTRO_SIGN.x, INTRO_SIGN.y - 600, INTRO_SIGN.key)
      .setOrigin(0.5, 0)
      .setScale(INTRO_SIGN.scale / RENDER_SCALE)
      .setAngle(INTRO_SIGN.angle)
      .setDepth(options.depth.card);
    scene.tweens.add({ targets: sign, y: INTRO_SIGN.y, delay: 300, duration: 800, ease: 'Cubic.Out' });
    this.sign = sign;

    // Per player: the "speler" label with what they do at the top, and the step pill coming up at the bottom.
    const makePill = (player: Player) => {
      const delay = (player - 1) * 150;
      this.objects.push(addTutorialHeader(scene, player, PRACTICE.heading[player], options.depth.card, 550 + delay));
      const first = player === 1 ? PRACTICE.steps.goTo : PRACTICE.steps.draw;
      const pill = new StepPill(scene, player, PRACTICE.stepX[player], first, options.depth.card, 650 + delay);
      this.objects.push(pill.container);
      return pill;
    };
    this.pills = { 1: makePill(1), 2: makePill(2) };

    // When everything is in: the mini tutorial.
    scene.time.delayedCall(1400, () => {
      if (this.host.inState('intro')) this.host.startTutorial();
    });
  }

  /**
   * Player 1 gets the blue circle, player 2 a short spell to draw. (The scene has already
   * given the players their umbrella and wand.)
   */
  startPractice() {
    const { scene, host, options } = this;

    // Player 1: the blue circle where the witch's attacks land (as in the game, but bigger).
    const C = PRACTICE.circle;
    const circle = host.drawLandingCircle(C.x, C.y, C.scale).setDepth(options.depth.practice).setAlpha(0);
    scene.tweens.add({ targets: circle, alpha: 1, duration: 300, delay: 200 });

    // Player 2: a short spell to draw, with dots like the spells in the game (without their dark circle).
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
    // The umbrella may already be on the circle (the cursor starts somewhere): show step 1 for a
    // moment first, then check.
    scene.time.delayedCall(PRACTICE_STEP1_TIME, () => {
      if (this.practice) this.practice.p1Ready = true;
      this.checkUmbrella();
    });
  }

  /** Player 1 in the tutorial: is the open umbrella on the circle? */
  checkUmbrella() {
    const { scene, host, options } = this;
    const practice = this.practice;
    if (!host.inState('tutorial') || !practice || !practice.p1Ready || practice.p1Done) return;
    const { x, y, scale } = PRACTICE.circle;
    const umbrella = host.umbrella();
    const onCircle = PMath.Distance.Between(x, y, umbrella.at.x, umbrella.at.y) < options.blockRadius * scale;
    // On the circle: step 2, open the umbrella.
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
    // Like in the game: the umbrella closes by itself.
    scene.tweens.add({ targets: umbrella.openImage, angle: { from: -12, to: 0 }, duration: 500, ease: 'Elastic.Out' });
    scene.time.delayedCall(options.closeAfterBounce, () => {
      if (host.umbrella().isOpen) host.toggleUmbrella();
    });
    this.checkDone();
  }

  /** Player 2 in the tutorial: the wand moved, does it follow the line? */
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

  /** Both tried it: after a moment the intro goes and the countdown starts. */
  private checkDone() {
    const practice = this.practice;
    if (!practice || !practice.p1Done || !practice.p2Done) return;

    this.scene.time.delayedCall(PRACTICE.doneDelay, () => {
      if (this.host.inState('tutorial')) this.host.startGame();
    });
  }

  /** The intro goes: the sign goes back up, the headers and step pills down, the split screen fades, the practice fades out. */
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
