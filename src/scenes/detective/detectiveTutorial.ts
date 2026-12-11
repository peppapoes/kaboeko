import { Math as PMath, type GameObjects, type Geom, type Scene, type Tweens } from 'phaser';
import { GAME_WIDTH, RENDER_SCALE } from '../../config';
import { distanceToRect } from '../../shared/minigameShared';
import { popIn, sinkOut } from '../../shared/puppet';
import { playGameSound } from '../../shared/sounds';
import { addCheck, addSplitBackdrop, addTutorialHeader, STEP_DONE, StepPill, type Player } from '../../shared/tutorialSteps';
import { CLUE_HOVER, DEPTH, INTRO_SIGN, PRACTICE } from './detectiveConfig';
import { SOUND } from './detectiveSounds';

/*
 * The intro and the mini tutorial of the detective minigame (after the title screen):
 *  - the screen splits in two, the "Help!" sign comes down, the door and the suspect sign come in,
 *    and each player gets a header and a step pill;
 *  - then each player tries their job once: player 1 finds a hidden clue on the door with the glass
 *    (and presses the button), player 2 catches a stickman that walks to and fro with the net.
 *
 * DetectiveTutorial owns everything that is on screen for this. The scene stays in charge of the game
 * (and of the glass and the net, the players' cursors); DetectiveTutorial asks it through the `TutorialHost`.
 */

type Point = { x: number; y: number };

/** The mini tutorial in the intro. */
interface Practice {
  clue: GameObjects.Image;
  suspect: GameObjects.Image;
  walk: Tweens.Tween;
  bounce: Tweens.Tween;
  checks: GameObjects.Container[];
  /** On step 2: player 1's glass found the clue / player 2's net is on the stickman. */
  found: { p1: boolean; p2: boolean };
  done: { p1: boolean; p2: boolean };
  /** Is the glass on the clue? */
  hover: boolean;
  /** The white glow under the clue when it lights up, and how much it lights up now (0 to 1). */
  glow: GameObjects.Graphics;
  shine: number;
}

/** What DetectiveTutorial needs from the scene. */
export interface TutorialHost {
  /** Is the scene in this state? */
  inState(state: 'busy' | 'tutorial'): boolean;
  setState(state: 'busy'): void;
  /** The intro is in place: the scene hands the tools over to the players and starts the practice. */
  startTutorial(): void;
  /** Both players tried their job: the scene starts the game. */
  startGame(): void;
  /** The sparkle when the glass goes onto a clue. */
  playSparkle(): void;
  /** Player 2 throws the net (the little swing). */
  throwNet(): void;
  /** Where player 2's net is. */
  netPoint(): Point;
}

export class DetectiveTutorial {
  /** The headers, the step pills, the door and the suspect sign of the intro (they sink away when the game starts). */
  private objects: GameObjects.GameObject[] = [];
  private backdrop?: GameObjects.Graphics;
  private sign?: GameObjects.Image;
  private pills?: Record<Player, StepPill>;
  private practice?: Practice;

  constructor(
    private readonly scene: Scene,
    private readonly host: TutorialHost,
  ) {}

  /** Forget everything (the scene object is reused when the scene restarts). */
  reset() {
    this.objects = [];
    this.backdrop = undefined;
    this.sign = undefined;
    this.pills = undefined;
    this.practice = undefined;
  }

  /** Is player 1 still busy with the practice (so their tool has to be shown)? */
  get player1Practising(): boolean {
    return !!this.practice && !this.practice.done.p1;
  }

  /** The intro: the screen splits in two, the sign comes down, and the headers, step pills and cards come in. */
  show() {
    const { scene } = this;
    this.host.setState('busy');

    // The screen splits in two: player 1 on the blue half, player 2 on the pink half.
    this.backdrop = addSplitBackdrop(scene, DEPTH.backdrop);

    // The "Help!" sign comes down from the top once and hangs still (its post stays off the screen).
    const sign = scene.add
      .image(INTRO_SIGN.x, INTRO_SIGN.y - 600, INTRO_SIGN.key)
      .setOrigin(0.5, 0)
      .setScale(INTRO_SIGN.scale / RENDER_SCALE)
      .setAngle(INTRO_SIGN.angle)
      .setDepth(DEPTH.content);
    scene.tweens.add({ targets: sign, y: INTRO_SIGN.y, delay: 300, duration: 800, ease: 'Cubic.Out' });
    this.sign = sign;

    // Per player: the "speler" label with what they do at the top, and the step pill coming up at the bottom.
    const makePill = (player: Player) => {
      const delay = (player - 1) * 150;
      this.objects.push(addTutorialHeader(scene, player, PRACTICE.heading[player], DEPTH.content, 550 + delay));
      const first = player === 1 ? PRACTICE.steps.search : PRACTICE.steps.goTo;
      const pill = new StepPill(scene, player, PRACTICE.stepX[player], first, DEPTH.content, 650 + delay);
      this.objects.push(pill.container);
      return pill;
    };
    this.pills = { 1: makePill(1), 2: makePill(2) };

    // Player 1's door pops up; the suspect sign glides in calmly from the right (its stick off the screen).
    const D = PRACTICE.door;
    const door = scene.add.image(D.x, D.y, D.key).setDepth(DEPTH.content - 0.2);
    door.setScale(D.width / door.width);
    popIn(scene, door, { delay: 700 });
    const G = PRACTICE.suspectSign;
    const suspectSign = scene.add.image(G.x, G.y, G.key).setDepth(DEPTH.content);
    suspectSign.setScale(G.width / suspectSign.width);
    // Starts off the screen (not only once the tween starts, after its delay).
    suspectSign.setX(GAME_WIDTH + suspectSign.displayWidth);
    scene.tweens.add({ targets: suspectSign, x: G.x, delay: 850, duration: 600, ease: 'Cubic.Out' });
    this.objects.push(door, suspectSign);

    // When everything is in: the mini tutorial.
    scene.time.delayedCall(1400, () => {
      if (this.host.inState('busy')) this.host.startTutorial();
    });
  }

  /**
   * The clue on the door (hidden until the glass comes near) and the stickman that walks to and fro.
   * (The scene has already given the players their tools.)
   */
  startPractice() {
    const { scene } = this;

    // Player 1: a hand print on the door, hidden until the glass comes near (like the clues in the game).
    const C = PRACTICE.clue;
    const clue = scene.add.image(C.x, C.y, C.key).setDepth(DEPTH.content - 0.1);
    clue.setScale(C.width / clue.width);
    clue.setData('scale', clue.scale).setData('bounds', clue.getBounds()).setAlpha(0);

    // Player 2: a stickman that walks to and fro.
    const S = PRACTICE.suspect;
    const suspect = scene.add.image(S.minX, S.y, S.key).setOrigin(0.5, 1).setDepth(DEPTH.content + 0.2);
    suspect.setScale(S.height / suspect.height);
    popIn(scene, suspect, { delay: 300 });
    const walk = scene.tweens.add({
      targets: suspect,
      x: S.maxX,
      duration: S.time,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut',
    });
    const bounce = scene.tweens.add({ targets: suspect, angle: { from: -3, to: 3 }, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    // A soft white glow under the clue, for when it lights up (see flashClue).
    const H = PRACTICE.hint;
    const glow = scene.add
      .graphics({ x: C.x, y: C.y })
      .fillStyle(0xffffff, 0.25)
      .fillCircle(0, 0, H.glowSize / 2)
      .fillStyle(0xffffff, 0.45)
      .fillCircle(0, 0, H.glowSize / 3)
      .setDepth(DEPTH.content - 0.15)
      .setAlpha(0);

    this.practice = {
      clue,
      suspect,
      walk,
      bounce,
      checks: [],
      found: { p1: false, p2: false },
      done: { p1: false, p2: false },
      hover: false,
      glow,
      shine: 0,
    };
    // Player 1 doesn't find the clue: after a while it lights up.
    const practice = this.practice;
    scene.time.delayedCall(H.delay, () => this.flashClue(practice));
  }

  /** Tutorial, every frame: the clue shows as the glass comes near, and grows when the glass is on it. */
  practiceClue(glass: Point) {
    const practice = this.practice;
    if (!practice || practice.done.p1) return;
    const { full, none } = CLUE_HOVER.reveal;
    const { clue } = practice;
    const distance = distanceToRect(glass, clue.getData('bounds') as Geom.Rectangle);
    // Shows as the glass comes near, or while it lights up as a hint.
    clue.setAlpha(Math.max(PMath.Clamp((none - distance) / (none - full), 0, 1), practice.shine));
    practice.glow.setAlpha(practice.shine).setScale(0.8 + 0.3 * practice.shine);
    const hover = distance <= CLUE_HOVER.distance;
    if (hover === practice.hover) return;
    practice.hover = hover;
    if (hover) this.host.playSparkle();
    // Found it: on to step 2 (press the button).
    if (hover && !practice.found.p1) {
      practice.found.p1 = true;
      this.pills?.[1].set(PRACTICE.steps.note);
    }
    const base = clue.getData('scale') as number;
    this.scene.tweens.killTweensOf(clue);
    this.scene.tweens.add({ targets: clue, scale: hover ? base * CLUE_HOVER.grow : base, duration: 180, ease: 'Sine.Out' });
  }

  /** Tutorial, every frame: player 2's net on the stickman is step 2 (press the button). */
  practiceNet(net: Point) {
    const practice = this.practice;
    if (!practice || practice.found.p2 || !practice.suspect.getBounds().contains(net.x, net.y)) return;
    practice.found.p2 = true;
    this.pills?.[2].set(PRACTICE.steps.catch);
    // Spotted: he stands still and looks shocked, waiting to be caught.
    practice.walk.stop();
    practice.bounce.stop();
    practice.suspect.setAngle(0).setTexture(PRACTICE.suspect.caughtKey);
    this.scene.tweens.add({ targets: practice.suspect, y: practice.suspect.y - 25, duration: 150, yoyo: true, ease: 'Quad.Out' });
  }

  /**
   * A click in the tutorial. Player 1's button on the clue finds it; player 2's
   * net on the suspect catches him.
   */
  select(isPlayer1: boolean) {
    const { scene, host } = this;
    const practice = this.practice;
    if (!practice) return;

    if (isPlayer1 && practice.hover && !practice.done.p1) {
      practice.done.p1 = true;
      practice.found.p1 = true;
      practice.hover = false;
      practice.shine = 0;
      scene.tweens.add({ targets: practice.glow, alpha: 0, duration: 200 });
      const { clue } = practice;
      scene.tweens.killTweensOf(clue);
      clue.setAlpha(1);
      scene.tweens.add({ targets: clue, scale: (clue.getData('scale') as number) * 1.3, duration: 200, yoyo: true, ease: 'Sine.Out' });
      this.pills?.[1].set(STEP_DONE);
      practice.checks.push(addCheck(scene, clue.x + 100, clue.y - 100, 1, DEPTH.content + 0.5));
      this.checkDone();
      return;
    }
    if (isPlayer1) return;

    host.throwNet();
    const net = host.netPoint();
    const { suspect } = practice;
    if (practice.done.p2 || !suspect.getBounds().contains(net.x, net.y)) return;
    practice.done.p2 = true;
    playGameSound(scene, SOUND, 'catch');
    practice.found.p2 = true;
    practice.walk.stop();
    practice.bounce.stop();
    this.pills?.[2].set(STEP_DONE);

    // Caught: he looks surprised, jumps, and goes onto the sign, over his silhouette.
    // (Stop the little jump from being spotted, so he jumps from his feet.)
    scene.tweens.killTweensOf(suspect);
    suspect.setAngle(0).setY(PRACTICE.suspect.y).setTexture(PRACTICE.suspect.caughtKey);
    const G = PRACTICE.suspectSign;
    const holeX = G.x + (G.hole.x - 0.5) * G.width;
    const holeY = G.y + (G.hole.y - 0.5) * G.width * G.aspect;
    scene.tweens.add({ targets: suspect, y: suspect.y - 40, duration: 180, yoyo: true, ease: 'Quad.Out' });
    scene.tweens.add({
      targets: suspect,
      x: holeX,
      // His origin is at his feet.
      y: holeY + G.figureHeight / 2,
      scale: G.figureHeight / suspect.height,
      delay: 550,
      duration: 700,
      ease: 'Cubic.InOut',
      onComplete: () => {
        if (this.practice !== practice) return;
        practice.checks.push(addCheck(scene, holeX + 150, G.y - 110, 2, DEPTH.content + 0.5));
        this.checkDone();
      },
    });
  }

  /** Both tried it: after a moment the intro goes and the countdown starts. */
  private checkDone() {
    const practice = this.practice;
    if (!practice || !practice.done.p1 || !practice.done.p2) return;
    this.scene.time.delayedCall(PRACTICE.doneDelay, () => {
      if (this.host.inState('tutorial')) this.host.startGame();
    });
  }

  /**
   * Hint for player 1: the hidden clue lights up a few times (with a white glow),
   * then again a while later, until it's found. practiceClue draws it.
   */
  private flashClue(practice: Practice) {
    if (this.practice !== practice || practice.done.p1) return;
    const H = PRACTICE.hint;
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: H.time,
      yoyo: true,
      repeat: H.blinks - 1,
      ease: 'Sine.InOut',
      onUpdate: (tween) => {
        if (!practice.done.p1) practice.shine = tween.getValue() ?? 0;
      },
      onComplete: () => {
        practice.shine = 0;
        this.scene.time.delayedCall(H.every, () => this.flashClue(practice));
      },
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
    this.pills?.[1].retire();
    this.pills?.[2].retire();
    this.pills = undefined;
    this.objects.forEach((o, i) => sinkOut(scene, o as GameObjects.Image, { delay: i * 60, onComplete: () => o.destroy() }));
    this.objects = [];
    this.removePractice();
  }

  private removePractice() {
    const practice = this.practice;
    this.practice = undefined;
    if (!practice) return;
    practice.walk.stop();
    practice.bounce.stop();
    practice.shine = 0;
    practice.glow.destroy();
    for (const object of [practice.clue, practice.suspect, ...practice.checks]) {
      this.scene.tweens.killTweensOf(object);
      this.scene.tweens.add({ targets: object, alpha: 0, scale: object.scale * 0.6, duration: 300, onComplete: () => object.destroy() });
    }
  }
}
