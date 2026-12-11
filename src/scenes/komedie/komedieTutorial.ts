import type { GameObjects, Scene } from 'phaser';
import { RENDER_SCALE } from '../../config';
import { popIn, sinkOut } from '../../shared/puppet';
import { addCheck, addSplitBackdrop, addTutorialHeader, STEP_DONE, StepPill, type Player } from '../../shared/tutorialSteps';
import { CONFIG, DEPTH, PRACTICE, SIGN } from './komedieConfig';

/*
 * The intro and the mini tutorial of the komedie minigame (after the title screen):
 *  - the screen splits in two, the sign comes down, and each player gets a header and a step pill;
 *  - then each player throws one water balloon at the target of their colour.
 *
 * KomedieTutorial owns everything that is on screen for this (sign, backdrop, pills, targets and check
 * marks). The scene stays in charge of the game and of the aims (the players' cursors);
 * KomedieTutorial asks it through the `TutorialHost`.
 */

/** The mini tutorial in the intro. */
interface Practice {
  targets: Record<Player, GameObjects.Image>;
  pills: Record<Player, StepPill>;
  step: Record<Player, 'aim' | 'throw' | 'done'>;
  /** The check marks (removed with the rest of the tutorial). */
  checks: GameObjects.Container[];
}

/** What KomedieTutorial needs from the scene. */
export interface TutorialHost {
  /** Is the scene in this state? */
  inState(state: 'busy' | 'tutorial'): boolean;
  setState(state: 'busy'): void;
  /** The intro is in place: the scene hands the aims over to the players and starts the practice. */
  startTutorial(): void;
  /** Both players threw at their target: the scene starts the game. */
  startGame(): void;
  /** Is player 1 playing with a controller (then both players have to hit their target)? */
  bothPlayersNeeded(): boolean;
  /** A player's aim (the cursor): where it is, and is it shown? */
  aim(player: Player): { x: number; y: number; visible: boolean };
}

export class KomedieTutorial {
  /** The headers and step pills of the intro (they sink away when the game starts). */
  private objects: (GameObjects.Image | GameObjects.Container)[] = [];
  private sign?: GameObjects.Image;
  private backdrop?: GameObjects.Graphics;
  private pills?: Record<Player, StepPill>;
  private practice?: Practice;

  constructor(
    private readonly scene: Scene,
    private readonly host: TutorialHost,
  ) {}

  /** Forget everything (the scene object is reused when the scene restarts). */
  reset() {
    this.objects = [];
    this.sign = undefined;
    this.backdrop = undefined;
    this.pills = undefined;
    this.practice = undefined;
  }

  /** The intro: the screen splits in two, the sign comes down, and the headers and step pills come in. */
  show() {
    const { scene } = this;
    this.host.setState('busy');

    // The screen splits in two: player 1 on the blue half, player 2 on the pink half.
    this.backdrop = addSplitBackdrop(scene, DEPTH.content - 0.5);

    // The sign comes down from the top once and hangs still (its post stays off the screen).
    const sign = scene.add
      .image(SIGN.x, SIGN.y - 600, 'km-sign')
      .setOrigin(0.5, 0)
      .setScale(SIGN.scale / RENDER_SCALE)
      .setAngle(SIGN.angle)
      .setDepth(DEPTH.content + 0.1);
    scene.tweens.add({ targets: sign, y: SIGN.y, delay: 300, duration: 800, ease: 'Cubic.Out' });
    this.sign = sign;

    // Per player: the "speler" label with what they do at the top, and the step pill coming up at the bottom.
    const makePill = (player: Player) => {
      const delay = (player - 1) * 150;
      this.objects.push(addTutorialHeader(scene, player, PRACTICE.heading, DEPTH.content, 550 + delay));
      const pill = new StepPill(scene, player, PRACTICE.stepX[player], PRACTICE.steps.aim, DEPTH.content, 650 + delay);
      this.objects.push(pill.container);
      return pill;
    };
    this.pills = { 1: makePill(1), 2: makePill(2) };

    // When the headers are down: the mini tutorial.
    scene.time.delayedCall(1400, () => {
      if (this.host.inState('busy')) this.host.startTutorial();
    });
  }

  /** The two targets, one for each player. (The scene has already given the players their aims.) */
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

  /** A balloon landed in the tutorial: on the target of the player's own colour? */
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
      // The other player's target (or already done): it just wobbles.
      const other: Player = player === 1 ? 2 : 1;
      const wobble = onTarget(player) ? practice.targets[player] : onTarget(other) ? practice.targets[other] : undefined;
      if (wobble) scene.tweens.add({ targets: wobble, angle: { from: -8, to: 0 }, duration: 400, ease: 'Elastic.Out' });
    }
  }

  /**
   * Both hit their target: the intro goes and the countdown starts.
   * (With only the mouse, player 1 can't throw: then only the red target counts.)
   */
  private checkDone() {
    const practice = this.practice;
    const done = (player: Player) => practice?.step[player] === 'done';
    if (!practice || !done(2) || (this.host.bothPlayersNeeded() && !done(1))) return;
    this.scene.time.delayedCall(PRACTICE.doneDelay, () => {
      if (this.host.inState('tutorial')) this.host.startGame();
    });
  }

  /**
   * Tutorial, every frame. Step 1 of each player: is their aim on their target? Then on to step 2 (throw).
   * The blue target only while a controller is in use (only then player 1 can throw).
   */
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
    // A controller was switched off: maybe the red target was enough now.
    if (!show) this.checkDone();
  }

  /** The tutorial goes: the targets fade out, the sign goes back up, the headers and step pills down, the split screen fades. */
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
