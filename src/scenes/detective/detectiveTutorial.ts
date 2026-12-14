/*
 * De uitleg van de Detective-game.
 */

import { Math as PMath, type GameObjects, type Geom, type Scene, type Tweens } from 'phaser';
import { GAME_WIDTH, RENDER_SCALE } from '../../config';
import { distanceToRect } from '../../shared/minigameShared';
import { popIn, sinkOut } from '../../shared/puppet';
import { addCheck, addSplitBackdrop, addTutorialHeader, STEP_DONE, StepPill, type Player } from '../../shared/tutorialSteps';
import { CLUE_HOVER, DEPTH, INTRO_SIGN, PRACTICE } from './detectiveConfig';

type Point = { x: number; y: number };

interface Practice {
  clue: GameObjects.Image;
  suspect: GameObjects.Image;
  walk: Tweens.Tween;
  bounce: Tweens.Tween;
  checks: GameObjects.Container[];
  found: { p1: boolean; p2: boolean };
  done: { p1: boolean; p2: boolean };
  hover: boolean;
  glow: GameObjects.Graphics;
  shine: number;
}

/** Wat de uitleg van de scene nodig heeft. */
export interface TutorialHost {
  inState(state: 'busy' | 'tutorial'): boolean;
  setState(state: 'busy'): void;
  startTutorial(): void;
  startGame(): void;
  playSparkle(): void;
  throwNet(): void;
  netPoint(): Point;
}

export class DetectiveTutorial {
  private objects: GameObjects.GameObject[] = [];
  private backdrop?: GameObjects.Graphics;
  private sign?: GameObjects.Image;
  private pills?: Record<Player, StepPill>;
  private practice?: Practice;

  constructor(
    private readonly scene: Scene,
    private readonly host: TutorialHost,
  ) {}

  reset() {
    this.objects = [];
    this.backdrop = undefined;
    this.sign = undefined;
    this.pills = undefined;
    this.practice = undefined;
  }

  get player1Practising(): boolean {
    return !!this.practice && !this.practice.done.p1;
  }

  show() {
    const { scene } = this;
    this.host.setState('busy');

    this.backdrop = addSplitBackdrop(scene, DEPTH.backdrop);

    const sign = scene.add
      .image(INTRO_SIGN.x, INTRO_SIGN.y - 600, INTRO_SIGN.key)
      .setOrigin(0.5, 0)
      .setScale(INTRO_SIGN.scale / RENDER_SCALE)
      .setAngle(INTRO_SIGN.angle)
      .setDepth(DEPTH.content);
    scene.tweens.add({ targets: sign, y: INTRO_SIGN.y, delay: 300, duration: 800, ease: 'Cubic.Out' });
    this.sign = sign;

    const makePill = (player: Player) => {
      const delay = (player - 1) * 150;
      this.objects.push(addTutorialHeader(scene, player, PRACTICE.heading[player], DEPTH.content, 550 + delay));
      const first = player === 1 ? PRACTICE.steps.search : PRACTICE.steps.goTo;
      const pill = new StepPill(scene, player, PRACTICE.stepX[player], first, DEPTH.content, 650 + delay);
      this.objects.push(pill.container);
      return pill;
    };
    this.pills = { 1: makePill(1), 2: makePill(2) };

    const D = PRACTICE.door;
    const door = scene.add.image(D.x, D.y, D.key).setDepth(DEPTH.content - 0.2);
    door.setScale(D.width / door.width);
    popIn(scene, door, { delay: 700 });
    const G = PRACTICE.suspectSign;
    const suspectSign = scene.add.image(G.x, G.y, G.key).setDepth(DEPTH.content);
    suspectSign.setScale(G.width / suspectSign.width);
    suspectSign.setX(GAME_WIDTH + suspectSign.displayWidth);
    scene.tweens.add({ targets: suspectSign, x: G.x, delay: 850, duration: 600, ease: 'Cubic.Out' });
    this.objects.push(door, suspectSign);

    scene.time.delayedCall(1400, () => {
      if (this.host.inState('busy')) this.host.startTutorial();
    });
  }

  startPractice() {
    const { scene } = this;

    const C = PRACTICE.clue;
    const clue = scene.add.image(C.x, C.y, C.key).setDepth(DEPTH.content - 0.1);
    clue.setScale(C.width / clue.width);
    clue.setData('scale', clue.scale).setData('bounds', clue.getBounds()).setAlpha(0);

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
    const practice = this.practice;
    scene.time.delayedCall(H.delay, () => this.flashClue(practice));
  }

  practiceClue(glass: Point) {
    const practice = this.practice;
    if (!practice || practice.done.p1) return;
    const { full, none } = CLUE_HOVER.reveal;
    const { clue } = practice;
    const distance = distanceToRect(glass, clue.getData('bounds') as Geom.Rectangle);
    clue.setAlpha(Math.max(PMath.Clamp((none - distance) / (none - full), 0, 1), practice.shine));
    practice.glow.setAlpha(practice.shine).setScale(0.8 + 0.3 * practice.shine);
    const hover = distance <= CLUE_HOVER.distance;
    if (hover === practice.hover) return;
    practice.hover = hover;
    if (hover && !practice.found.p1) {
      practice.found.p1 = true;
      this.pills?.[1].set(PRACTICE.steps.note);
    }
    const base = clue.getData('scale') as number;
    this.scene.tweens.killTweensOf(clue);
    this.scene.tweens.add({ targets: clue, scale: hover ? base * CLUE_HOVER.grow : base, duration: 180, ease: 'Sine.Out' });
  }

  practiceNet(net: Point) {
    const practice = this.practice;
    if (!practice || practice.found.p2 || !practice.suspect.getBounds().contains(net.x, net.y)) return;
    practice.found.p2 = true;
    this.pills?.[2].set(PRACTICE.steps.catch);
    practice.walk.stop();
    practice.bounce.stop();
    practice.suspect.setAngle(0).setTexture(PRACTICE.suspect.caughtKey);
    this.scene.tweens.add({ targets: practice.suspect, y: practice.suspect.y - 25, duration: 150, yoyo: true, ease: 'Quad.Out' });
  }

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
    practice.found.p2 = true;
    practice.walk.stop();
    practice.bounce.stop();
    this.pills?.[2].set(STEP_DONE);

    scene.tweens.killTweensOf(suspect);
    suspect.setAngle(0).setY(PRACTICE.suspect.y).setTexture(PRACTICE.suspect.caughtKey);
    const G = PRACTICE.suspectSign;
    const holeX = G.x + (G.hole.x - 0.5) * G.width;
    const holeY = G.y + (G.hole.y - 0.5) * G.width * G.aspect;
    scene.tweens.add({ targets: suspect, y: suspect.y - 40, duration: 180, yoyo: true, ease: 'Quad.Out' });
    scene.tweens.add({
      targets: suspect,
      x: holeX,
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

  private checkDone() {
    const practice = this.practice;
    if (!practice || !practice.done.p1 || !practice.done.p2) return;
    this.scene.time.delayedCall(PRACTICE.doneDelay, () => {
      if (this.host.inState('tutorial')) this.host.startGame();
    });
  }

  /** Hint: de verstopte aanwijzing licht af en toe op. */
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
