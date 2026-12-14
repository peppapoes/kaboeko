/*
 * De uitleg van de Geschiedenis-game.
 */

import { Math as PMath, type GameObjects, type Scene } from 'phaser';
import { GAME_WIDTH, RENDER_SCALE } from '../../config';
import { hop, popIn, sinkOut } from '../../shared/puppet';
import { addCheck, addSplitBackdrop, addTutorialHeader, STEP_DONE, StepPill, type Player } from '../../shared/tutorialSteps';
import { DEPTH, INTRO_SIGN, PRACTICE, PROGRESS_BAR, PROGRESS_COLOR } from './geschiedenisConfig';
import { fillProgressBar, finishProgressBar, makeProgressBar, type ProgressBar } from './geschiedenisProgressBar';

type Point = { x: number; y: number };
type ToolAt = Point & { visible: boolean };

interface Practice {
  coin1: GameObjects.Image;
  sand: GameObjects.Container;
  dug: number;
  coin2: GameObjects.Container;
  dust: { image: GameObjects.Image; dirt: number }[];
  objectSign?: GameObjects.Image;
  checks: GameObjects.Container[];
  step: { 1: 'dig' | 'pickUp' | 'done'; 2: 'brush' | 'place' | 'done' };
  digBar?: ProgressBar;
  brushBar?: ProgressBar;
  last: { trowel?: PMath.Vector2; brush?: PMath.Vector2 };
}

/** Wat de uitleg van de scene nodig heeft. */
export interface TutorialHost {
  inState(state: 'intro' | 'tutorial'): boolean;
  setState(state: 'intro'): void;
  raiseTitleTools(): void;
  startTutorial(): void;
  startGame(): void;
  hasPlayer1(): boolean;
  digPoke(): void;
  brushPoke(): void;
  playDone(): void;
  fadeDust(spot: { image: GameObjects.Image; dirt: number }, effort: number): void;
}

export class GeschiedenisTutorial {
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

  get player1Digging(): boolean {
    return !!this.practice && this.practice.step[1] !== 'done';
  }

  show() {
    const { scene } = this;
    this.host.setState('intro');

    this.backdrop = addSplitBackdrop(scene, DEPTH.backdrop);

    const sign = scene.add
      .image(INTRO_SIGN.x, INTRO_SIGN.y - 600, INTRO_SIGN.key)
      .setOrigin(0.5, 0)
      .setScale(INTRO_SIGN.scale / RENDER_SCALE)
      .setAngle(INTRO_SIGN.angle)
      .setDepth(DEPTH.card);
    scene.tweens.add({ targets: sign, y: INTRO_SIGN.y, delay: 300, duration: 800, ease: 'Cubic.Out' });
    this.sign = sign;

    this.objects = [];
    const makePill = (player: Player) => {
      const delay = (player - 1) * 150;
      this.objects.push(addTutorialHeader(scene, player, PRACTICE.heading[player], DEPTH.card, 550 + delay));
      const first = player === 1 ? PRACTICE.steps.dig : PRACTICE.steps.brush;
      const pill = new StepPill(scene, player, PRACTICE.stepX[player], first, DEPTH.card, 650 + delay);
      this.objects.push(pill.container);
      return pill;
    };
    this.pills = { 1: makePill(1), 2: makePill(2) };

    this.host.raiseTitleTools();

    scene.time.delayedCall(1400, () => {
      if (this.host.inState('intro')) this.host.startTutorial();
    });
  }

  startPractice() {
    const { scene } = this;
    const { coin: C, sand: S, dust: D } = PRACTICE;
    const makeCoin = () => {
      const coin = scene.add.image(0, 0, 'gs-practice-coin');
      return coin.setScale(C.width / coin.width);
    };

    const coin1 = makeCoin().setPosition(C[1].x, C[1].y).setDepth(DEPTH.card);
    popIn(scene, coin1, { delay: 100 });
    const blobs = [
      { key: 'gs-dust2', x: 0, y: 0, width: S.width, angle: 10 },
      { key: 'gs-dust1', x: -75, y: -32, width: S.width * 0.6, angle: -30 },
      { key: 'gs-dust3', x: 78, y: 25, width: S.width * 0.55, angle: 60 },
    ].map((b) => {
      const image = scene.add.image(b.x, b.y, b.key).setAngle(b.angle);
      return image.setScale(b.width / image.width);
    });
    const sand = scene.add.container(C[1].x, C[1].y, blobs).setDepth(DEPTH.card + 0.1);
    popIn(scene, sand, { delay: 250 });

    const coin2 = scene.add.container(C[2].x, C[2].y, [makeCoin()]).setDepth(DEPTH.card + 0.2);
    const dust: Practice['dust'] = [];
    for (let i = 0; i < D.count; i++) {
      const angle = (i / D.count) * Math.PI * 2 + PMath.FloatBetween(-0.3, 0.3);
      const image = scene.add
        .image(Math.cos(angle) * C.width * 0.25, Math.sin(angle) * C.width * 0.25, `gs-dust${(i % 3) + 1}`)
        .setAngle(PMath.Between(0, 359));
      image.setScale(D.size / image.width);
      coin2.add(image);
      dust.push({ image, dirt: D.effort });
    }
    popIn(scene, coin2, { delay: 250 });

    this.practice = { coin1, sand, dug: 0, coin2, dust, checks: [], step: { 1: 'dig', 2: 'brush' }, last: {} };
  }

  update(trowel: ToolAt, brush: ToolAt) {
    const practice = this.practice;
    if (!practice || !this.host.inState('tutorial')) return;
    if (trowel.visible) this.digPractice(practice, this.movedSince(practice, 'trowel', trowel), trowel);
    else practice.last.trowel = undefined;
    if (brush.visible) this.brushPractice(practice, this.movedSince(practice, 'brush', brush), brush);
    else practice.last.brush = undefined;
  }

  private movedSince(practice: Practice, tool: 'trowel' | 'brush', at: Point) {
    const last = practice.last[tool];
    practice.last[tool] = new PMath.Vector2(at.x, at.y);
    return last ? Math.min(PMath.Distance.Between(last.x, last.y, at.x, at.y), 100) : 0;
  }

  private digPractice(practice: Practice, moved: number, trowel: Point) {
    const { scene, host } = this;
    const { sand } = practice;
    if (practice.step[1] !== 'dig' || moved === 0) return;
    if (PMath.Distance.Between(trowel.x, trowel.y, sand.x, sand.y) > PRACTICE.sand.radius) return;
    host.digPoke();
    practice.dug += moved;
    const left = Math.max(1 - practice.dug / PRACTICE.sand.effort, 0);
    scene.tweens.killTweensOf(sand);
    sand.setAlpha(left).setScale(0.6 + 0.4 * left);
    practice.digBar ??= makeProgressBar(scene, sand.x, sand.y + PRACTICE.sand.barOffsetY, PROGRESS_BAR.digWidth, PROGRESS_COLOR.dig);
    fillProgressBar(practice.digBar, 1 - left);
    if (left > 0) return;

    practice.step[1] = 'pickUp';
    host.playDone();
    finishProgressBar(scene, practice.digBar);
    practice.digBar = undefined;
    sand.setVisible(false);
    scene.tweens.add({ targets: practice.coin1, scale: practice.coin1.scale * 1.1, duration: 150, yoyo: true });
    this.pills?.[1].set(PRACTICE.steps.pickUp);
  }

  private brushPractice(practice: Practice, moved: number, brush: Point) {
    const { scene, host } = this;
    const { coin2 } = practice;
    if (practice.step[2] !== 'brush' || moved === 0) return;
    if (PMath.Distance.Between(brush.x, brush.y, coin2.x, coin2.y) > PRACTICE.coin.width / 2) return;
    host.brushPoke();
    for (const spot of practice.dust) {
      spot.dirt -= moved;
      host.fadeDust(spot, PRACTICE.dust.effort);
    }
    practice.dust = practice.dust.filter((spot) => spot.dirt > 0);

    const dirtLeft = practice.dust.reduce((sum, spot) => sum + spot.dirt, 0);
    const total = PRACTICE.dust.count * PRACTICE.dust.effort;
    if (!practice.brushBar && dirtLeft < total) {
      practice.brushBar = makeProgressBar(scene, coin2.x, coin2.y + PRACTICE.dust.barOffsetY, PROGRESS_BAR.digWidth, PROGRESS_COLOR.clean);
    }
    if (practice.brushBar) fillProgressBar(practice.brushBar, 1 - dirtLeft / total);
    if (practice.dust.length > 0) return;

    practice.step[2] = 'place';
    host.playDone();
    if (practice.brushBar) finishProgressBar(scene, practice.brushBar);
    practice.brushBar = undefined;
    scene.tweens.add({ targets: coin2, scale: 1.1, duration: 150, yoyo: true });
    const O = PRACTICE.objectSign;
    const objectSign = scene.add.image(O.x, O.y, 'gs-object-sign').setOrigin(O.hole.x, O.hole.y).setAngle(O.angle).setDepth(DEPTH.card);
    objectSign.setScale(O.width / objectSign.width);
    scene.tweens.add({ targets: objectSign, x: { from: GAME_WIDTH + objectSign.displayWidth, to: O.x }, duration: 600, ease: 'Cubic.Out' });
    practice.objectSign = objectSign;
    this.pills?.[2].set(PRACTICE.steps.place);
  }

  select(eventPlayer: number | undefined) {
    const practice = this.practice;
    if (!practice || !this.host.inState('tutorial')) return;
    const player: Player = this.host.hasPlayer1() ? (eventPlayer === 1 ? 1 : 2) : practice.step[1] !== 'done' ? 1 : 2;
    if (player === 1 && practice.step[1] === 'pickUp') this.pickUpPractice(practice);
    else if (player === 2 && practice.step[2] === 'place') this.placePractice(practice);
  }

  private pickUpPractice(practice: Practice) {
    practice.step[1] = 'done';
    this.pills?.[1].set(STEP_DONE);
    const coin = practice.coin1;
    hop(this.scene, coin);
    practice.checks.push(addCheck(this.scene, coin.x + 120, coin.y - 120, 1, DEPTH.card + 0.5));
    this.checkDone();
  }

  private placePractice(practice: Practice) {
    const { scene } = this;
    const sign = practice.objectSign;
    if (!sign) return;
    practice.step[2] = 'done';
    this.pills?.[2].set(STEP_DONE);
    const coin = practice.coin2;
    scene.tweens.killTweensOf(coin);
    scene.tweens.add({
      targets: coin,
      x: sign.x,
      y: sign.y,
      scale: PRACTICE.objectSign.coinWidth / PRACTICE.coin.width,
      duration: 600,
      ease: 'Back.InOut',
      onComplete: () => {
        if (this.practice !== practice) return;
        practice.checks.push(addCheck(scene, sign.x + 120, sign.y - 110, 2, DEPTH.card + 0.5));
        this.checkDone();
      },
    });
  }

  private checkDone() {
    const practice = this.practice;
    if (!practice || practice.step[1] !== 'done' || practice.step[2] !== 'done') return;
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
    this.pills?.[1].retire();
    this.pills?.[2].retire();
    this.pills = undefined;
    const intro = this.objects;
    this.objects = [];
    intro.forEach((object, i) => sinkOut(scene, object, { delay: i * 60, onComplete: () => object.destroy() }));
    this.removePractice();
  }

  private removePractice() {
    const practice = this.practice;
    this.practice = undefined;
    if (!practice) return;
    practice.digBar?.bar.destroy();
    practice.brushBar?.bar.destroy();
    const objects = [practice.coin1, practice.sand, practice.coin2, ...(practice.objectSign ? [practice.objectSign] : []), ...practice.checks];
    for (const object of objects) {
      this.scene.tweens.killTweensOf(object);
      this.scene.tweens.add({ targets: object, alpha: 0, scale: object.scale * 0.6, duration: 300, onComplete: () => object.destroy() });
    }
  }
}
