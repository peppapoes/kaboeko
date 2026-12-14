/*
 * De Geschiedenis-game: speler 1 graaft voorwerpen op met de schep, speler 2 borstelt
 * ze schoon. Elk voorwerp komt op een bord, het laatste is het boek.
 * Verloop: titel -> uitleg en oefenen (geschiedenisTutorial.ts) -> aftellen -> graven -> boek.
 */

import { ActivityLoop, preloadGameSounds } from '../../shared/sounds';
import {
  PATH,
  DIG_AREA,
  MIN_DISTANCE_FROM_TROWEL,
  DIG_RADIUS,
  DIG_EFFORT,
  FAKE_DIG_EFFORT,
  BURIED_SIZE,
  CLEAN_SIZE,
  DUST_PER_FIND,
  DUST_SIZE,
  DUST_MIN_DISTANCE,
  BRUSH_EFFORT,
  DUST_MIN_ALPHA,
  PROGRESS_BAR,
  PROGRESS_COLOR,
  TITLE,
  TOOL_SPOTS,
  SIGN_X,
  SIGN_TOP_Y,
  SIGN_WIDTH,
  SIGN_BOARD,
  SIGN_BOARD_COLOR,
  SIGNS,
  INTRO_SIGN,
  TURN_MESSAGE,
  FONT,
  type FindDef,
  FINDS,
  QUOTE_LOOKS,
  QUOTE_SCALE,
  BOOK,
  BOOK_PAGES,
  SPARKLES,
  GEFOPT,
  DEPTH,
} from './geschiedenisConfig';
import { SOUND } from './geschiedenisSounds';
import { GameTitle } from '../../shared/gameTitle';
import { GeschiedenisTutorial } from './geschiedenisTutorial';
import { fillProgressBar, finishProgressBar, makeProgressBar, type ProgressBar } from './geschiedenisProgressBar';
import { addBackButton, pressBackButtonIfTouched, runCountdown } from '../../shared/minigameShared';
import { GameObjects, Input, Math as PMath, Scene, type Sound } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE, setupCamera } from '../../config';
import { dropIn, hop, popIn, riseIn, swing } from '../../shared/puppet';
import { inputManager } from '../../input/InputManager';
import { playEndSound, playMusic, preloadEndSound, preloadMusic } from '../../shared/music';
import { addEndButton, preloadBookPages, showBookPages } from '../../shared/bookRecommendations';
import { addPlayerLabel, playerLabelOffset } from '../../shared/playerLabel';
import { hideWhileCalibrating, PlayerPointers } from '../../shared/playerPointers';
import { preloadTutorial } from '../../shared/tutorialSteps';
import { introSignText, makeSignTexture } from '../../shared/signText';
import { TEXTS } from '../../shared/texts';
import { makeQuoteCard } from '../../shared/quoteCard';
import { ButtonHint, preloadButtonHint } from '../../shared/buttonHint';

/** Een voorwerp met zijn stofplekken. */
interface Find {
  def: FindDef;
  container: GameObjects.Container;
  item: GameObjects.Image;
  dust: { image: GameObjects.Image; dirt: number }[];
  effort: number;
}

interface Sign {
  container: GameObjects.Container;
  cover: GameObjects.Rectangle;
  boardX: number;
  boardY: number;
  boardW: number;
  boardH: number;
  filled: boolean;
}

type State = 'title' | 'titleReady' | 'intro' | 'tutorial' | 'busy' | 'dig' | 'pickUp' | 'clean' | 'place' | 'done';

function fitScale(image: GameObjects.Image, maxWidth: number, maxHeight: number): number {
  return Math.min(maxWidth / image.width, maxHeight / image.height);
}

export class GeschiedenisScene extends Scene {
  private state: State = 'intro';
  private queue: FindDef[] = [];
  private buried?: Find;
  private active?: Find;
  private quote?: GameObjects.Image;
  private sparkles: GameObjects.Image[] = [];
  private signs: Sign[] = [];
  private lastPointer = new PMath.Vector2();
  private player2TurnShown = false;

  /** Titelscherm (shared/gameTitle.ts). */
  private title = new GameTitle(
    this,
    {
      inState: (state) => this.state === state,
      setState: (state) => {
        this.state = state === 'leaving' ? 'busy' : state;
      },
      startIntro: () => this.tutorial.show(),
    },
    {
      textKey: 'gs-title',
      at: TITLE,
      letterDepth: DEPTH.card,
      prepare: () => this.makeSigns(),
      props: [
        {
          create: () => (this.introBrush = this.add.image(0, 0, 'gs-brush')),
          side: 'left',
          title: TOOL_SPOTS.title.brush,
          intro: TOOL_SPOTS.intro.brush,
          depth: DEPTH.card,
          idle: (brush) => this.brushing(brush),
        },
        {
          create: () => (this.introTrowel = this.add.image(0, 0, 'gs-trowel')),
          side: 'right',
          title: TOOL_SPOTS.title.trowel,
          intro: TOOL_SPOTS.intro.trowel,
          depth: DEPTH.card,
          idle: (trowel) => this.scooping(trowel),
        },
      ],
    },
  );
  private tutorial = new GeschiedenisTutorial(this, {
    inState: (state) => this.state === state,
    setState: (state) => {
      this.state = state;
    },
    raiseTitleTools: () => {
      this.introBrush?.setDepth(DEPTH.card + 1);
      this.introTrowel?.setDepth(DEPTH.card + 1);
    },
    startTutorial: () => this.startTutorial(),
    startGame: () => this.startGame(),
    hasPlayer1: () => this.hasPlayer1(),
    digPoke: () => this.digSound.poke(),
    brushPoke: () => this.brushSound.poke(),
    playDone: () => this.playDone(),
    fadeDust: (spot, effort) => this.fadeDust(spot, effort),
  });
  private introBrush?: GameObjects.Image;
  private introTrowel?: GameObjects.Image;
  private progress?: ProgressBar;
  private splitTools = false;
  private pointers!: PlayerPointers;
  private overlay!: GameObjects.Rectangle;
  private backButton?: GameObjects.Image;
  private digSound!: ActivityLoop;
  private brushSound!: ActivityLoop;
  private findBookSound?: Sound.BaseSound;
  private trowel!: GameObjects.Container;
  private brush!: GameObjects.Container;

  constructor() {
    super('GeschiedenisScene');
  }

  preload() {
    const image = (key: string, file: string) =>
      file.endsWith('.svg') ? this.load.svg(key, PATH + file, { width: 600 * RENDER_SCALE }) : this.load.image(key, PATH + file);

    [...FINDS, BOOK].forEach((find) => image(find.key, find.file));
    SIGNS.forEach((sign) => image(sign.key, sign.file));
    preloadBookPages(this, BOOK_PAGES);
    image('gs-trowel', 'controllers/trowel.png');
    image('gs-brush', 'controllers/brush.png');
    this.load.image('gs-back', 'assets/general/back-button.png');
    preloadGameSounds(this, SOUND, PATH);
    image('gs-dust1', 'effects/dust1.png');
    image('gs-dust2', 'effects/dust2.png');
    image('gs-dust3', 'effects/dust3.png');
    image('gs-figure-asterix', 'quotes/figure-asterix.png');
    image('gs-figure-stilton', 'quotes/figure-stilton.png');
    this.load.svg('gs-star', PATH + 'effects/star.svg', { scale: RENDER_SCALE });
    this.load.text('gs-title', PATH + 'background/geschiedenis.svg');
    PlayerPointers.preload(this);
    preloadMusic(this, 'history');
    preloadEndSound(this);

    this.load.svg('gs-background', PATH + 'background/background.svg', { width: 3840, height: 2560 });
    this.load.svg('gs-sandbox', PATH + 'background/sandbox.svg', { width: 3840, height: 2110 });
    this.load.svg(`${INTRO_SIGN.key}-blank`, PATH + INTRO_SIGN.file, { scale: RENDER_SCALE });
    this.load.svg('gs-practice-coin', PATH + 'tutorial/coin.svg', { scale: RENDER_SCALE });
    this.load.svg('gs-object-sign', PATH + 'tutorial/object-sign.svg', { scale: RENDER_SCALE });
    preloadTutorial(this);
    preloadButtonHint(this);
  }

  private makeSigns() {
    const key = INTRO_SIGN.key;
    return Promise.all([
      makeSignTexture(this, key, `${key}-blank`, introSignText(TEXTS.geschiedenis.introSign, { x: 350, y: 362 })),
      ...FINDS.map((find) => {
        const card = find.quote?.card;
        return card ? makeQuoteCard(this, quoteKey(find), TEXTS.geschiedenis.quoteCards[card], QUOTE_LOOKS[card]) : undefined;
      }),
    ]);
  }

  create() {
    setupCamera(this);
    playMusic(this, 'tutorial');
    this.cameras.main.fadeIn(600, 0, 0, 0);
    this.input.enabled = true;
    inputManager.startRecenter(this);

    this.state = 'title';
    this.queue = this.makeQueue();
    this.buried = undefined;
    this.active = undefined;
    this.progress = undefined;
    this.signs = [];
    this.player2TurnShown = false;
    this.title.reset();
    this.tutorial.reset();
    this.introBrush = undefined;
    this.introTrowel = undefined;
    this.splitTools = false;
    this.quote = undefined;
    this.sparkles = [];
    this.backButton = undefined;
    this.digSound = new ActivityLoop(this, SOUND.dig.key, SOUND.dig);
    this.brushSound = new ActivityLoop(this, SOUND.brush.key, SOUND.brush);
    this.findBookSound = undefined;

    this.add.image(0, 0, 'gs-background').setOrigin(0).setDisplaySize(GAME_WIDTH, GAME_HEIGHT);

    this.overlay = this.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000)
      .setOrigin(0)
      .setDepth(DEPTH.overlay)
      .setAlpha(0);

    this.trowel = this.makeTool('gs-trowel', 0.12, 0.12, 233, 'label-p1', 285, 45);
    this.brush = this.makeTool('gs-brush', 0.2, 0.85, 208, 'label-p2', 260, -228);
    hideWhileCalibrating(this.trowel, this.brush);
    this.setTool('none');

    this.pointers = new PlayerPointers(this);
    this.pointers.show();
    inputManager.setSplit(this);
    this.events.once('shutdown', () => inputManager.setPointerOwner(undefined));

    this.input.on('pointermove', this.onPointerMove, this);
    this.input.on('pointerup', this.pressButton, this);
    inputManager.on('select', this.onSelect, this);
    this.events.once('shutdown', () => {
      this.input.off('pointermove', this.onPointerMove, this);
      this.input.off('pointerup', this.pressButton, this);
      inputManager.off('select', this.onSelect, this);
      this.input.setDefaultCursor('default');
    });

    this.backButton = addBackButton(this, { key: 'gs-back', depth: DEPTH.backButton });

    new ButtonHint(this, 1, () => this.state === 'pickUp');
    new ButtonHint(this, 2, () => this.state === 'place');

    void this.title.show();
  }

  // Graven en borstelen volgen de beweging van de cursor

  private onPointerMove(pointer: Input.Pointer) {
    const { x, y } = this.cameras.main.getWorldPoint(pointer.x, pointer.y);

    const moved = Math.min(PMath.Distance.Between(this.lastPointer.x, this.lastPointer.y, x, y), 100);
    this.lastPointer.set(x, y);

    if (this.splitTools) return;
    this.trowel.setPosition(x, y);
    this.brush.setPosition(x, y);

    if (this.state === 'dig') this.dig(x, y, moved);
    else if (this.state === 'clean') this.brushAt(x, y, moved);
  }

  /** Wat de knop doet (titel: verder) */
  private pressButton() {
    if (this.state === 'titleReady' && !inputManager.cursorsHidden()) this.title.leave();
    else if (this.state === 'pickUp') this.pickUp();
    else if (this.state === 'place') this.placeOnSign();
  }

  /** Beweging van de borstel en de schep op de titel */
  private brushing(brush: GameObjects.Image) {
    this.tweens.add({ targets: brush, x: brush.x + 50, angle: 8, duration: 350, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  private scooping(trowel: GameObjects.Image) {
    this.tweens.add({
      targets: trowel,
      y: trowel.y - 25,
      angle: -25,
      duration: 450,
      yoyo: true,
      repeat: -1,
      repeatDelay: 200,
      ease: 'Sine.InOut',
    });
  }

  // Oefenen: schep en borstel worden de cursors

  private startTutorial() {
    this.state = 'tutorial';
    inputManager.setHalves(this);

    const trowelAt = { x: this.introTrowel?.x ?? TOOL_SPOTS.intro.trowel.x, y: this.introTrowel?.y ?? TOOL_SPOTS.intro.trowel.y };
    const brushAt = { x: this.introBrush?.x ?? TOOL_SPOTS.intro.brush.x, y: this.introBrush?.y ?? TOOL_SPOTS.intro.brush.y };
    for (const tool of [this.introTrowel, this.introBrush]) {
      if (!tool) continue;
      this.tweens.killTweensOf(tool);
      tool.destroy();
    }
    this.introTrowel = undefined;
    this.introBrush = undefined;
    this.pointers.hide();
    this.input.setDefaultCursor('none');
    this.trowel.setPosition(trowelAt.x, trowelAt.y);
    this.brush.setPosition(brushAt.x, brushAt.y);
    this.lastPointer.set(brushAt.x, brushAt.y);
    inputManager.setKeyboardCursor(trowelAt);
    this.splitTools = true;
    this.trowel.setVisible(true);
    this.brush.setVisible(true);
    for (const tool of [this.trowel, this.brush]) popIn(this, tool, { duration: 350 });

    this.tutorial.startPractice();
  }

  private hasPlayer1() {
    return inputManager.getMode() === 'tilt';
  }

  private updateSplitTools() {
    if (!this.splitTools) return;
    const both = this.hasPlayer1();
    const digging = this.tutorial.player1Digging;
    const mouse = { x: this.lastPointer.x, y: this.lastPointer.y };

    const trowelAt = both ? inputManager.getPlayerCursor(1) : mouse;
    this.trowel.setPosition(trowelAt.x, trowelAt.y).setVisible(both || digging);
    this.brush.setPosition(mouse.x, mouse.y).setVisible(both || !digging);

    if (this.state !== 'tutorial') return;
    this.tutorial.update({ ...trowelAt, visible: this.trowel.visible }, { ...mouse, visible: this.brush.visible });
  }

  private onSelect(event: { player?: number }) {
    const playing = this.state !== 'title' && this.state !== 'titleReady' && this.state !== 'intro' && this.state !== 'busy' && this.state !== 'done';
    if (playing && event.player && pressBackButtonIfTouched(this, this.backButton, event.player === 1 ? this.trowel : this.brush)) return;

    if (this.state === 'tutorial') this.tutorial.select(event.player);
  }

  private countdown(then: () => void) {
    runCountdown(this, { y: 600, depth: DEPTH.card, angles: [-4, 3, -2, 4, -3] }, then);
  }

  /** Van uitleg naar spel: aftellen en beginnen */
  private startGame() {
    this.state = 'busy';
    inputManager.setHalves(null);

    this.tutorial.dismiss();

    this.time.delayedCall(700, () =>
      this.countdown(() => {
        playMusic(this, 'history');
        this.splitTools = false;
        inputManager.setSplit(null);
        this.setTool('trowel');
        this.buildPlayfield();
      }),
    );
  }

  // Speelveld: borden, schep en borstel

  private buildPlayfield() {
    const sandbox = this.add
      .image(GAME_WIDTH / 2, 300, 'gs-sandbox')
      .setOrigin(0.5, 0)
      .setScale(2342 / 3840)
      .setDepth(DEPTH.sandbox);
    riseIn(this, sandbox, { distance: 1000, sway: false });

    SIGNS.forEach((def, i) => {
      const image = this.add.image(0, 0, def.key).setOrigin(0.5, 0);
      const s = SIGN_WIDTH / image.width;
      image.setScale(s);

      const boardX = (SIGN_BOARD.x + SIGN_BOARD.width / 2 - image.width / 2) * s;
      const boardY = (SIGN_BOARD.y + SIGN_BOARD.height / 2) * s;
      const boardW = SIGN_BOARD.width * s;
      const boardH = SIGN_BOARD.height * s;
      const cover = this.add.rectangle(boardX, boardY, boardW, boardH, SIGN_BOARD_COLOR).setAlpha(0);

      const container = this.add.container(SIGN_X[i], SIGN_TOP_Y, [image, cover]).setDepth(DEPTH.signs);
      dropIn(this, container, { delay: 300 + i * 120 });

      this.signs.push({ container, cover, boardX, boardY, boardW, boardH, filled: false });
    });

    this.buryNext();

    this.time.delayedCall(1100, () => {
      this.setTool('trowel');
      this.state = 'dig';
      this.showTurnMessage('p1');
    });
  }

  private showTurnMessage(player: 'p1' | 'p2') {
    const message = TURN_MESSAGE[player];
    const text = this.add
      .text(GAME_WIDTH / 2, message.y, message.text, {
        fontFamily: FONT,
        fontStyle: '700',
        fontSize: `${TURN_MESSAGE.fontSize}px`,
        color: '#FFFFFF',
        resolution: RENDER_SCALE,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.card)
      .setShadow(0, 6, 'rgba(3, 49, 78, 0.45)', 12)
      .setAngle(-3);
    this.tweens.add({ targets: text, scale: { from: 0.3, to: 1 }, duration: 350, ease: 'Back.Out' });
    this.tweens.add({
      targets: text,
      alpha: 0,
      scale: 1.15,
      delay: TURN_MESSAGE.time - 300,
      duration: 300,
      onComplete: () => text.destroy(),
    });
  }

  update() {
    this.updateSplitTools();
    this.placeToolLabels();
    // Wie is aan de beurt? Speler 1 graaft en raapt op, speler 2 borstelt en legt weg.
    const player =
      this.state === 'dig' || this.state === 'pickUp'
        ? 'p1'
        : this.state === 'clean' || this.state === 'place'
          ? 'p2'
          : undefined;

    inputManager.setPointerOwner(player === 'p2' ? 2 : undefined);
  }

  private makeTool(
    key: string,
    tipX: number,
    tipY: number,
    width: number,
    labelKey: string,
    labelX: number,
    labelY: number,
  ): GameObjects.Container {
    const tool = this.add.image(0, 0, key).setOrigin(tipX, tipY);
    tool.setScale(width / tool.width);

    const label = addPlayerLabel(this, labelKey).setPosition(labelX, labelY).setData('offset', { x: labelX, y: labelY });

    return this.add.container(0, 0, [tool, label]).setDepth(DEPTH.tool);
  }

  private placeToolLabels() {
    for (const tool of [this.trowel, this.brush]) {
      const label = tool.getAt(1) as GameObjects.Image;
      const at = playerLabelOffset(tool, label.getData('offset') as { x: number; y: number }, -136);
      label.setPosition(at.x, at.y);
    }
  }

  private setTool(tool: 'trowel' | 'brush' | 'none') {
    this.trowel.setVisible(tool === 'trowel');
    this.brush.setVisible(tool === 'brush');
  }

  // Graven

  /** Volgorde: echte vondsten door elkaar, grapjes ertussen, boek als laatste. */
  private makeQueue(): FindDef[] {
    const reals = PMath.RND.shuffle(FINDS.filter((f) => f.kind === 'real'));
    const fakes = PMath.RND.shuffle(FINDS.filter((f) => f.kind === 'fake'));

    const gaps = fakes
      .map(() => PMath.RND.between(1, reals.length - 1))
      .sort((a, b) => b - a);
    const queue = [...reals];
    gaps.forEach((gap, i) => queue.splice(gap, 0, fakes[i]));

    return [...queue, BOOK];
  }

  /** Het volgende voorwerp in het zand stoppen. */
  private buryNext() {
    const def = this.queue.shift();
    if (!def) return;

    const spot = this.randomSpot();
    const item = this.add.image(0, 0, def.key);
    item.setScale(fitScale(item, CLEAN_SIZE, CLEAN_SIZE));
    const container = this.add
      .container(spot.x, spot.y, [item])
      .setScale(BURIED_SIZE / CLEAN_SIZE)
      .setAngle(PMath.Between(-15, 15))
      .setAlpha(0)
      .setDepth(DEPTH.buried);
    this.buried = { def, container, item, dust: [], effort: 0 };

    if (def.kind !== 'fake') this.addDust(this.buried);

    if (def.kind === 'book') {
      this.addSparkles(spot.x, spot.y);
      this.startFindBookSound();
    }
  }

  private randomSpot(): PMath.Vector2 {
    const spot = new PMath.Vector2();
    for (let attempt = 0; attempt < 100; attempt++) {
      spot.set(
        PMath.Between(DIG_AREA.x, DIG_AREA.x + DIG_AREA.width),
        PMath.Between(DIG_AREA.y, DIG_AREA.y + DIG_AREA.height),
      );
      if (PMath.Distance.BetweenPoints(spot, this.lastPointer) >= MIN_DISTANCE_FROM_TROWEL) break;
    }
    return spot;
  }

  private dig(x: number, y: number, moved: number) {
    const find = this.buried;
    if (!find) return;
    const { container } = find;
    if (PMath.Distance.Between(x, y, container.x, container.y) > DIG_RADIUS) return;
    if (moved > 0) this.digSound.poke();

    find.effort += moved;
    const effort = find.def.kind === 'fake' ? FAKE_DIG_EFFORT : DIG_EFFORT;
    container.setAlpha(Math.min(find.effort / effort, 1));

    if (!this.progress && find.effort > 0) {
      this.showProgress(container.x, container.y + PROGRESS_BAR.digOffsetY, PROGRESS_BAR.digWidth, PROGRESS_COLOR.dig);
    }
    this.drawProgress(find.effort / effort);

    if (find.effort >= effort) {
      this.buried = undefined;
      if (find.def.kind === 'fake') this.sound.play(SOUND.fart.key, { volume: SOUND.fart.volume });
      else this.playDone();
      this.hideProgress();
      this.unearth(find);
    }
  }

  private unearth(find: Find) {
    const { container } = find;
    if (find.def.kind === 'book') {
      this.removeSparkles();
      this.stopFindBookSound();
    }

    // Grapje (sok, drol): "GEFOPT!" en weg.
    if (find.def.kind === 'fake') {
      const label = this.addGefopt(container);
      hop(this, container, () =>
        this.tweens.add({
          targets: container,
          alpha: 0,
          scale: container.scale * 0.5,
          delay: GEFOPT.showTime,
          duration: 300,
          onStart: () => this.tweens.add({ targets: label, alpha: 0, duration: 300 }),
          onComplete: () => {
            container.destroy();
            label.destroy();
            this.buryNext();
          },
        }),
      );
      return;
    }

    this.state = 'pickUp';
    this.active = find;
    hop(this, container);
  }

  private playDone() {
    this.sound.play(SOUND.done.key, { volume: SOUND.done.volume });
  }

  private startFindBookSound() {
    if (this.findBookSound || !this.cache.audio.exists(SOUND.findBook.key)) return;
    const sound = this.sound.add(SOUND.findBook.key, { loop: true, volume: SOUND.findBook.volume });
    sound.play();
    this.findBookSound = sound;
    this.events.once('shutdown', () => sound.destroy());
  }

  private stopFindBookSound() {
    const sound = this.findBookSound;
    this.findBookSound = undefined;
    if (!sound) return;
    this.tweens.add({ targets: sound, volume: 0, duration: 600, onComplete: () => sound.destroy() });
  }

  private addDust(find: Find) {
    const w = find.item.displayWidth * 0.3;
    const h = find.item.displayHeight * 0.3;
    const placed: PMath.Vector2[] = [];

    for (let i = 0; i < DUST_PER_FIND; i++) {
      const spot = this.spreadOutSpot(w, h, placed);
      placed.push(spot);
      const image = this.add
        .image(spot.x, spot.y, `gs-dust${PMath.Between(1, 3)}`)
        .setAngle(PMath.Between(0, 359));
      image.setScale(DUST_SIZE / image.width);
      find.container.add(image);
      find.dust.push({ image, dirt: BRUSH_EFFORT });
    }
  }

  private spreadOutSpot(w: number, h: number, others: PMath.Vector2[]): PMath.Vector2 {
    let best = new PMath.Vector2();
    let bestDistance = -1;
    for (let attempt = 0; attempt < 40; attempt++) {
      const spot = new PMath.Vector2(PMath.Between(-w, w), PMath.Between(-h, h));
      const nearest = others.reduce((min, o) => Math.min(min, spot.distance(o)), Infinity);
      if (nearest >= DUST_MIN_DISTANCE) return spot;
      if (nearest > bestDistance) {
        best = spot;
        bestDistance = nearest;
      }
    }
    return best;
  }

  private pickUp() {
    const find = this.active;
    if (!find) return;
    this.state = 'busy';
    this.setTool('none');
    this.showOnlyTargetSilhouette(find);

    const { container } = find;
    container.setDepth(DEPTH.active);
    this.tweens.killTweensOf(container);
    this.tweens.add({ targets: this.overlay, alpha: 0.6, duration: 400 });
    this.tweens.add({
      targets: container,
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT / 2,
      angle: 0,
      scale: 1,
      duration: 700,
      ease: 'Back.Out',
      onComplete: () => {
        this.state = 'clean';
        this.setTool('brush');
        if (!this.player2TurnShown) {
          this.player2TurnShown = true;
          this.showTurnMessage('p2');
        }
        this.showProgress(GAME_WIDTH / 2, PROGRESS_BAR.cleanY, PROGRESS_BAR.cleanWidth, PROGRESS_COLOR.clean);
      },
    });
  }

  // Borstelen

  private brushAt(x: number, y: number, moved: number) {
    const find = this.active;
    if (!find) return;

    if (find.dust.length === 0 || !find.item.getBounds().contains(x, y)) return;
    if (moved > 0) this.brushSound.poke();

    for (const spot of find.dust) {
      spot.dirt -= moved;
      this.fadeDust(spot, BRUSH_EFFORT);
    }
    find.dust = find.dust.filter((spot) => spot.dirt > 0);

    const dirtLeft = find.dust.reduce((sum, spot) => sum + spot.dirt, 0);
    this.drawProgress(1 - dirtLeft / (DUST_PER_FIND * BRUSH_EFFORT));

    if (find.dust.length === 0) this.finishCleaning(find);
  }

  private fadeDust(spot: { image: GameObjects.Image; dirt: number }, effort: number) {
    if (spot.dirt > 0) {
      spot.image.setAlpha(DUST_MIN_ALPHA + (1 - DUST_MIN_ALPHA) * (spot.dirt / effort));
      return;
    }
    const { image } = spot;
    this.tweens.add({ targets: image, alpha: 0, scale: image.scale * 0.8, duration: 200, onComplete: () => image.destroy() });
  }

  private finishCleaning(find: Find) {
    this.state = 'busy';
    this.playDone();
    if (find.def.kind === 'book') playEndSound(this);
    this.hideProgress();

    this.tweens.add({
      targets: find.container,
      scale: 1.08,
      duration: 150,
      yoyo: true,
      completeDelay: 200,
      onComplete: () => {
        if (find.def.kind === 'book') {
          this.openBook(find);
        } else {
          this.showQuote(find);
          this.state = 'place';
        }
      },
    });
  }

  // Voortgangsbalk, quote en sterretjes

  private showProgress(x: number, y: number, width: number, color: number) {
    this.progress?.bar.destroy();
    this.progress = makeProgressBar(this, x, y, width, color);
  }

  private drawProgress(fraction: number) {
    if (this.progress) fillProgressBar(this.progress, fraction);
  }

  private hideProgress() {
    if (!this.progress) return;
    finishProgressBar(this, this.progress);
    this.progress = undefined;
  }

  private showQuote(find: Find) {
    const q = find.def.quote;
    if (!q) return;
    this.hideQuote();
    const quote = this.add
      .image(find.container.x + q.x, find.container.y + q.y, quoteKey(find.def))
      .setDepth(DEPTH.quote);
    quote.setScale(QUOTE_SCALE / RENDER_SCALE).setAngle(-2);
    popIn(this, quote);
    this.quote = quote;
  }

  private hideQuote() {
    const quote = this.quote;
    if (!quote) return;
    this.quote = undefined;
    this.tweens.killTweensOf(quote);
    this.tweens.add({ targets: quote, alpha: 0, scale: quote.scale * 0.8, duration: 250, onComplete: () => quote.destroy() });
  }

  private addSparkles(x: number, y: number) {
    this.removeSparkles();
    const { count, radius, minSize, maxSize } = SPARKLES;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + PMath.FloatBetween(-0.4, 0.4);
      const distance = radius * PMath.FloatBetween(0.55, 1);
      const star = this.add
        .image(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance * 0.8, 'gs-star')
        .setDepth(DEPTH.buried + 1)
        .setAngle(PMath.Between(-20, 20))
        .setAlpha(0);
      const scale = PMath.Between(minSize, maxSize) / star.height;
      star.setScale(0);

      this.tweens.add({
        targets: star,
        scale: { from: scale * 0.3, to: scale },
        alpha: { from: 0.2, to: 1 },
        angle: star.angle + PMath.Between(-25, 25),
        duration: PMath.Between(500, 800),
        delay: i * 180,
        yoyo: true,
        repeat: -1,
        repeatDelay: PMath.Between(150, 500),
        ease: 'Sine.InOut',
      });
      this.sparkles.push(star);
    }
  }

  private removeSparkles() {
    const stars = this.sparkles;
    this.sparkles = [];
    for (const star of stars) {
      this.tweens.killTweensOf(star);
      this.tweens.add({ targets: star, alpha: 0, scale: 0, duration: 250, onComplete: () => star.destroy() });
    }
  }

  private addGefopt(container: GameObjects.Container): GameObjects.Image {
    const side = container.x > GAME_WIDTH / 2 ? -1 : 1;
    const label = this.add
      .image(container.x + side * BURIED_SIZE * 0.35, container.y - BURIED_SIZE * 0.3, 'label-gefopt')
      .setDepth(DEPTH.buried + 1)
      .setAngle(-side * 6);
    label.setScale(GEFOPT.width / label.width);
    popIn(this, label, { delay: 150 });
    return label;
  }

  // Voorwerp op het bord zetten

  private showOnlyTargetSilhouette(find: Find) {
    this.signs.forEach((sign, i) => {
      if (sign.filled || i === find.def.sign) return;
      this.tweens.add({ targets: sign.cover, alpha: 1, duration: 300 });
    });
  }

  private showAllSilhouettes() {
    this.signs.forEach((sign) => {
      if (!sign.filled) this.tweens.add({ targets: sign.cover, alpha: 0, duration: 300 });
    });
  }

  private placeOnSign() {
    const find = this.active;
    if (!find || find.def.sign === undefined) return;
    this.active = undefined;
    this.state = 'busy';
    this.hideQuote();
    this.setTool('none');

    const sign = this.signs[find.def.sign];
    const { container } = find;
    const scale = Math.min(
      (sign.boardW * 0.85) / find.item.displayWidth,
      (sign.boardH * 0.85) / find.item.displayHeight,
    );

    this.tweens.add({ targets: this.overlay, alpha: 0, duration: 600 });
    this.tweens.add({
      targets: container,
      x: sign.container.x + sign.boardX,
      y: sign.container.y + sign.boardY,
      scale,
      duration: 800,
      ease: 'Cubic.InOut',
      onComplete: () => {
        sign.filled = true;
        sign.cover.setAlpha(1);
        sign.container.add(container);
        container.setPosition(sign.boardX, sign.boardY);
        swing(this, sign.container);
        this.showAllSilhouettes();

        this.buryNext();
        this.state = 'dig';
        this.setTool('trowel');
      },
    });
  }

  // Einde

  /** Boek gaat open met boekentips */
  private openBook(book: Find) {
    this.state = 'done';
    this.setTool('none');
    this.active = undefined;

    this.tweens.add({ targets: book.container, alpha: 0, scale: 1.2, duration: 400 });
    this.tweens.add({ targets: this.overlay, alpha: 0.5, duration: 400 });

    void showBookPages(this, BOOK_PAGES, DEPTH.active + 1);
    void addEndButton(this, DEPTH.active + 2, this.backButton);

    inputManager.setPointerOwner(undefined);
    inputManager.setSplit(this);
    this.pointers.show();
    this.backButton?.setDepth(DEPTH.active + 2);
  }
}

function quoteKey(def: FindDef): string {
  return `${def.key}-quote`;
}
