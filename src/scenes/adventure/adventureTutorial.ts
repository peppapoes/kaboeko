import type { GameObjects, Scene } from 'phaser';
import { RENDER_SCALE } from '../../config';
import { popIn, sinkOut, type Puppet } from '../../shared/puppet';
import { addCheck, addSplitBackdrop, addTutorialHeader, STEP_DONE, StepPill } from '../../shared/tutorialSteps';
import { DEPTH, DESIGN, PRACTICE, SIGN, TUTORIAL_SIDES } from './adventureConfig';

/*
 * The intro and the mini tutorial of the avontuur minigame (after the title screen):
 *  - the sign comes down, the screen splits in two, and each player gets a header and a step pill;
 *  - then each player tries their job once, with the real bucket and the real wheel: player 1 fills the
 *    bucket on a puddle and throws the water away, player 2 grabs a small wheel and turns it to both sides.
 *
 * AdventureTutorial owns everything that is on screen for this (sign, backdrop, pills, puddle, wheel and
 * check marks). The scene stays in charge of the game and of the bucket and the hand (it moves them, and
 * tells the tutorial when the bucket was filled or emptied); AdventureTutorial asks it through the `TutorialHost`.
 */

/** The mini tutorial in the intro. */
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

/** What AdventureTutorial needs from the scene. */
export interface TutorialHost {
  /** Is the scene in this state? */
  inState(state: 'intro' | 'tutorial'): boolean;
  setState(state: 'intro'): void;
  /** The intro is in place: the scene hands the bucket and the hand over to the players and starts the practice. */
  startTutorial(): void;
  /** Both players tried their job: the scene starts the game. */
  startGame(): void;
  /** How far the wheel is turned now (degrees), and has player 2 grabbed it? */
  wheelAngle(): number;
  wheelGrabbed(): boolean;
}

export class AdventureTutorial {
  /** The headers and step pills of the intro (they sink away when the game starts). */
  private objects: Puppet[] = [];
  private sign?: GameObjects.Image;
  private backdrop?: GameObjects.Graphics;
  private pills: StepPill[] = [];
  private practice?: Practice;

  constructor(
    private readonly scene: Scene,
    private readonly host: TutorialHost,
  ) {}

  /** Forget everything (the scene object is reused when the scene restarts). */
  reset() {
    this.sign = undefined;
    this.objects = [];
    this.backdrop = undefined;
    this.pills = [];
    this.practice = undefined;
  }

  /** Is player 1 still busy with the practice (the bucket is for the practice puddle)? */
  get player1Practising(): boolean {
    return !!this.practice && !this.practice.p1Done;
  }

  /** The intro: the sign comes down, the screen splits in two, and the headers and step pills come in. */
  show() {
    const { scene } = this;
    this.host.setState('intro');

    // The sign comes down from the top once and hangs still (its post stays off the screen).
    const sign = scene.add
      .image(SIGN.x, SIGN.y - 600, 'av-sign')
      .setOrigin(0.5, 0)
      .setScale(DESIGN / RENDER_SCALE)
      .setDepth(DEPTH.intro);
    scene.tweens.add({ targets: sign, y: SIGN.y, delay: 300, duration: 800, ease: 'Cubic.Out' });
    this.sign = sign;

    // The screen splits in two: player 1 on the blue half, player 2 on the pink half.
    this.backdrop = addSplitBackdrop(scene, DEPTH.intro - 1);

    // Per player: the "speler" label with what they do, and the step pill coming up at the bottom.
    this.objects = [];
    this.pills = TUTORIAL_SIDES.map((side, i) => {
      this.objects.push(addTutorialHeader(scene, side.player, side.heading, DEPTH.intro, 550 + i * 150));
      const first = side.player === 1 ? PRACTICE.steps.fill : PRACTICE.steps.grab;
      const pill = new StepPill(scene, side.player, side.stepX, first, DEPTH.intro, 650 + i * 150);
      this.objects.push(pill.container);
      return pill;
    });

    // When the pills are up: the mini tutorial.
    scene.time.delayedCall(1400, () => {
      if (this.host.inState('intro')) this.host.startTutorial();
    });
  }

  /** The puddle (player 1) and the small wheel (player 2). (The scene has already given the players their tools.) */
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

  /** Player 2, every frame: has the wheel been grabbed, and turned far enough to both sides? */
  updateWheel() {
    const { host } = this;
    const practice = this.practice;
    if (!practice) return;
    const angle = host.wheelAngle();
    practice.wheel.angle = angle;
    if (practice.p2Done) return;

    // Step 1: grab the wheel.
    if (!practice.grabbed) {
      if (!host.wheelGrabbed()) return;
      practice.grabbed = true;
      this.pills[1].set(PRACTICE.steps.steer);
      return;
    }
    // Step 2: turn it far enough to both sides (in any order).
    if (angle <= -PRACTICE.wheel.turn) practice.turnedLeft = true;
    if (angle >= PRACTICE.wheel.turn) practice.turnedRight = true;
    if (!practice.turnedLeft || !practice.turnedRight) return;

    practice.p2Done = true;
    this.pills[1].set(STEP_DONE);
    practice.checks.push(addCheck(this.scene, PRACTICE.wheel.x + 150, PRACTICE.wheel.y - 130, 2, DEPTH.practice + 1));
    this.checkDone();
  }

  /** Player 1: the bucket was filled from the practice puddle (step 2: throw the water away). */
  bucketFilled() {
    const practice = this.practice;
    if (!practice) return;
    this.pills[0].set(PRACTICE.steps.throw);
    this.scene.tweens.killTweensOf(practice.puddle);
    this.scene.tweens.add({ targets: practice.puddle, scale: 0, duration: 300 });
  }

  /** Player 1: the bucket was filled and emptied. */
  bucketEmptied() {
    const practice = this.practice;
    if (!practice || practice.p1Done) return;
    practice.p1Done = true;
    this.pills[0].set(STEP_DONE);
    practice.checks.push(addCheck(this.scene, PRACTICE.puddle.x + 190, PRACTICE.puddle.y - 90, 1, DEPTH.practice + 1));
    this.checkDone();
  }

  /** Both tried it: after a moment the intro goes and the game starts. */
  private checkDone() {
    const practice = this.practice;
    if (!practice || !practice.p1Done || !practice.p2Done) return;
    this.scene.time.delayedCall(PRACTICE.doneDelay, () => {
      if (this.host.inState('tutorial')) this.host.startGame();
    });
  }

  /** The intro goes: the sign back up, the split screen fades, the step pills and the rest down, the practice fades out. */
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
