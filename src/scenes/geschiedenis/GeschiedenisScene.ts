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
  CARDS,
  INTRO_SIGN,
  TURN_MESSAGE,
  FONT,
  CARD_LEAN,
  CARD_BOTTOM_Y,
  IDLE_HINT_TIME,
  HINT_CARD_TIME,
  IDLE_MOVE_THRESHOLD,
  HINT_CARD_X,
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
import { dropIn, hop, popIn, riseIn, setRestAngle, sinkOut, swing } from '../../shared/puppet';
import { inputManager } from '../../input/InputManager';
import { playEndSound, playMusic, preloadEndSound, preloadMusic } from '../../shared/music';
import { addEndButton, preloadBookPages, showBookPages } from '../../shared/bookRecommendations';
import { addPlayerLabel, playerLabelOffset } from '../../shared/playerLabel';
import { hideWhileCalibrating, PlayerPointers } from '../../shared/playerPointers';
import { preloadTutorial } from '../../shared/tutorialSteps';
import { introSignText, makeSignTexture } from '../../shared/signText';
import { TEXTS } from '../../shared/texts';
import { makeQuoteCard } from '../../shared/quoteCard';

/*
 * Minigame "geschiedenis".
 *
 * Flow:
 *  0. Title: "GESCHIEDENIS" with the letters falling in one by one. Goes on
 *     with a button press, or by itself after a few seconds.
 *  1. Intro: the screen splits in two (player 1 blue on the left, player 2 red on
 *     the right), the sign comes down and the step pills come up (see tutorialSteps.ts).
 *     Then a mini tutorial: the trowel and brush become the cursors.
 *     - Player 1 digs the sand off a coin (1/2), then presses the button to take it (2/2).
 *     - Player 2 brushes the dust off a coin (1/2), then presses the button to put it
 *       on its sign (2/2).
 *     (With only the mouse: first player 1's steps, then player 2's.) When both are
 *     done: "Hou je klaar!", 3, 2, 1, "Start!" and the game starts.
 *  2. Player 1 digs with the trowel until something comes up. Only one thing
 *     is in the sand at a time; the joke finds come in between the real ones.
 *     - Joke finds (sock, poop) hop and disappear.
 *     - A real find: player 1 presses the button to pick it up.
 *  3. Player 2 brushes the dust off, then presses the button to put it on its sign.
 *  4. When all four signs are filled, the book can be dug up. Cleaning it opens the book.
 *
 * Controls (for now): the tool follows the mouse; a mouse click is "the button".
 * Later the ESP32 controllers can call onPointerMove-like movement and pressButton().
 */

/** A find with its dust spots, grouped so they move and scale together. */
interface Find {
  def: FindDef;
  container: GameObjects.Container;
  item: GameObjects.Image;
  dust: { image: GameObjects.Image; dirt: number }[];
  effort: number;
}

interface Sign {
  container: GameObjects.Container;
  /** Board-colored patch that hides the silhouette. */
  cover: GameObjects.Rectangle;
  boardX: number;
  boardY: number;
  boardW: number;
  boardH: number;
  filled: boolean;
}

type State = 'title' | 'titleReady' | 'intro' | 'tutorial' | 'busy' | 'dig' | 'pickUp' | 'clean' | 'place' | 'done';

/** Scale that makes an image fit inside maxWidth x maxHeight. */
function fitScale(image: GameObjects.Image, maxWidth: number, maxHeight: number): number {
  return Math.min(maxWidth / image.width, maxHeight / image.height);
}

export class GeschiedenisScene extends Scene {
  private state: State = 'intro';
  /** Finds still to come, in order. */
  private queue: FindDef[] = [];
  /** The one find that is in the sand right now. */
  private buried?: Find;
  private active?: Find;
  /** The quote of the find that was just cleaned. */
  private quote?: GameObjects.Image;
  /** Stars sparkling where the book is buried. */
  private sparkles: GameObjects.Image[] = [];
  private signs: Sign[] = [];
  private lastPointer = new PMath.Vector2();
  /** The "pick up" and "place" cards show up by themselves only the first time. */
  private seenCard = { pickUp: false, place: false };
  /** Scene time of the last movement or click (for the idle hint). */
  private lastActivity = 0;
  /** Has "Speler 2, jouw beurt!" been shown yet (only the first time it is player 2's turn)? */
  private player2TurnShown = false;

  /** The title screen (see shared/gameTitle.ts). The brush (player 2) and the trowel (player 1) are the two props. */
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
      // The sign of the intro and the quote cards get their text.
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
  /** The intro and the mini tutorial (see geschiedenisTutorial.ts). */
  private tutorial = new GeschiedenisTutorial(this, {
    inState: (state) => this.state === state,
    setState: (state) => {
      this.state = state;
    },
    raiseTitleTools: () => {
      // The brush and the trowel from the title are in front of everything.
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
  /** Brush and trowel shown on the title and intro screens. */
  private introBrush?: GameObjects.Image;
  private introTrowel?: GameObjects.Image;
  /** The progress bar while digging or brushing (undefined when there is none). */
  private progress?: ProgressBar;
  /**
   * From the tutorial until the countdown is over: two players at the same time,
   * the trowel on player 1's pointer and the brush on the mouse (see updateSplitTools).
   */
  private splitTools = false;
  /** The players' hands, on the title, intro and end screens (while playing, the tools are the cursor). */
  private pointers!: PlayerPointers;
  private card?: GameObjects.Image;
  private overlay!: GameObjects.Rectangle;
  private backButton?: GameObjects.Image;
  /** Sounds: digging and brushing play while it happens; the music while the book is still in the sand. */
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
    this.load.image('gs-player1', 'assets/general/player1.png');
    this.load.image('gs-player2', 'assets/general/player2.png');
    this.load.image('gs-back', 'assets/general/back-button.png');
    preloadGameSounds(this, SOUND, PATH);
    image('gs-dust1', 'effects/dust1.png');
    image('gs-dust2', 'effects/dust2.png');
    image('gs-dust3', 'effects/dust3.png');
    // The figures on two of the quote cards, and the "GEFOPT!" label.
    image('gs-figure-asterix', 'quotes/figure-asterix.png');
    image('gs-figure-stilton', 'quotes/figure-stilton.png');
    this.load.svg('gs-gefopt', PATH + 'effects/gefopt.svg', { scale: RENDER_SCALE });
    this.load.svg('gs-star', PATH + 'effects/star.svg', { scale: RENDER_SCALE });
    // Loaded as text: it is split into one image per letter (see svgParts.ts).
    this.load.text('gs-title', PATH + 'background/geschiedenis.svg');
    PlayerPointers.preload(this);
    preloadMusic(this, 'history');
    preloadEndSound(this);

    // SVGs are turned into an image when loading (max 4096 px for GPU support).
    this.load.svg('gs-background', PATH + 'background/background.svg', { width: 3840, height: 2560 });
    this.load.svg('gs-sandbox', PATH + 'background/sandbox.svg', { width: 3840, height: 2110 });
    // The sign without its text: the text is added later (see signText.ts).
    this.load.svg(`${INTRO_SIGN.key}-blank`, PATH + INTRO_SIGN.file, { scale: RENDER_SCALE });
    this.load.svg('gs-practice-coin', PATH + 'tutorial/coin.svg', { scale: RENDER_SCALE });
    this.load.svg('gs-object-sign', PATH + 'tutorial/object-sign.svg', { scale: RENDER_SCALE });
    preloadTutorial(this);
    Object.values(CARDS).forEach((card) => this.load.svg(card.key, PATH + card.file, { scale: RENDER_SCALE }));
  }

  /** The sign and the quote cards are drawn without text (see signText.ts). */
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
    // Fade in from black (the menu fades out to black).
    this.cameras.main.fadeIn(600, 0, 0, 0);
    // Input is switched off while leaving the scene; switch it back on.
    this.input.enabled = true;
    // Controller in 'point' mode: "point at the star" first, to set the center.
    inputManager.startRecenter(this);

    // Reset state: the same scene object is reused when the scene restarts.
    this.state = 'title';
    this.queue = this.makeQueue();
    this.buried = undefined;
    this.active = undefined;
    this.progress = undefined;
    this.signs = [];
    this.seenCard = { pickUp: false, place: false };
    this.player2TurnShown = false;
    this.lastActivity = this.time.now;
    this.title.reset();
    this.tutorial.reset();
    this.introBrush = undefined;
    this.introTrowel = undefined;
    this.splitTools = false;
    this.quote = undefined;
    this.sparkles = [];
    this.card = undefined;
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

    // Tip = the point of the tool that digs/brushes (as a fraction of the image), then the width on screen.
    this.trowel = this.makeTool('gs-trowel', 0.12, 0.12, 233, 'gs-player1', 285, 45);
    this.brush = this.makeTool('gs-brush', 0.2, 0.85, 208, 'gs-player2', 260, -228);
    // Not drawn while the players point at the circle to calibrate.
    hideWhileCalibrating(this.trowel, this.brush);
    this.setTool('none');

    // Hands as the cursor until the game starts (then the trowel and brush take over).
    this.pointers = new PlayerPointers(this);
    this.pointers.show();
    // Title and explanation: both players' hands (player 1 controller, player 2 mouse).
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

    // The back button is there from the start (title and intro too).
    this.backButton = addBackButton(this, { key: 'gs-back', depth: DEPTH.backButton });

    void this.title.show();
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  private onPointerMove(pointer: Input.Pointer) {
    const { x, y } = this.cameras.main.getWorldPoint(pointer.x, pointer.y);

    // Cap the distance so jumping the pointer around doesn't count as digging.
    const moved = Math.min(PMath.Distance.Between(this.lastPointer.x, this.lastPointer.y, x, y), 100);
    this.lastPointer.set(x, y);
    if (moved >= IDLE_MOVE_THRESHOLD) this.lastActivity = this.time.now;

    // Tutorial: each tool has its own player (see updateSplitTools).
    if (this.splitTools) return;
    this.trowel.setPosition(x, y);
    this.brush.setPosition(x, y);

    if (this.state === 'dig') this.dig(x, y, moved);
    else if (this.state === 'clean') this.brushAt(x, y, moved);
  }

  /** "The button" (mouse click for now, ESP32 button later). */
  private pressButton() {
    this.lastActivity = this.time.now;
    // Any button press puts away an explanation card that is still up.
    this.hideCard();

    // Not before the controllers are calibrated.
    if (this.state === 'titleReady' && !inputManager.cursorsHidden()) this.title.leave();
    else if (this.state === 'pickUp') this.pickUp();
    else if (this.state === 'place') this.placeOnSign();
  }

  // ---------------------------------------------------------------------------
  // Title
  // ---------------------------------------------------------------------------

  /** Brushing back and forth. */
  private brushing(brush: GameObjects.Image) {
    this.tweens.add({ targets: brush, x: brush.x + 50, angle: 8, duration: 350, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  /** Scooping. */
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

  // ---------------------------------------------------------------------------
  // Intro
  // ---------------------------------------------------------------------------

  // ---------------------------------------------------------------------------
  // Mini tutorial
  // ---------------------------------------------------------------------------

  /**
   * The trowel and brush next to the cards become the cursors, and each player
   * tries their job once: player 1 digs away a sand spot, player 2 brushes the dust off a find.
   */
  private startTutorial() {
    this.state = 'tutorial';
    // During the tutorial each player stays on their own half of the screen.
    inputManager.setHalves(this);

    // The tools of the title take over from the hands, right where they are.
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
    // On the keyboard, player 1's pointer starts at the trowel.
    inputManager.setKeyboardCursor(trowelAt);
    this.splitTools = true;
    this.trowel.setVisible(true);
    this.brush.setVisible(true);
    for (const tool of [this.trowel, this.brush]) popIn(this, tool, { duration: 350 });

    this.tutorial.startPractice();
  }

  /** Is player 1 playing (a controller, or the keyboard)? Without: the mouse does both jobs, one after the other. */
  private hasPlayer1() {
    return inputManager.getMode() === 'tilt';
  }

  /**
   * Tutorial and countdown, every frame: the trowel follows player 1, the brush the mouse.
   * With only the mouse: the trowel until the sand is dug away, then the brush.
   */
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

  /**
   * A button press in the tutorial: player 1 takes their coin, player 2 puts theirs on the sign.
   * (With only the mouse, the press is for whoever's turn it is.)
   */
  private onSelect(event: { player?: number }) {
    // The whole tool counts, not only its middle: touching the back button presses it.
    const playing = this.state !== 'title' && this.state !== 'titleReady' && this.state !== 'intro' && this.state !== 'busy' && this.state !== 'done';
    if (playing && event.player && pressBackButtonIfTouched(this, this.backButton, event.player === 1 ? this.trowel : this.brush)) return;

    if (this.state === 'tutorial') this.tutorial.select(event.player);
  }

  /** "Hou je klaar!", then 3, 2, 1 (big, in the middle), then "Start!", and when that goes: `then`. */
  private countdown(then: () => void) {
    runCountdown(this, { y: 600, depth: DEPTH.card, angles: [-4, 3, -2, 4, -3] }, then);
  }

  /** The intro goes (sign, cards, tutorial), then the countdown, then the game. */
  private startGame() {
    this.state = 'busy';
    // The tutorial is over: the whole screen for both again.
    inputManager.setHalves(null);

    // The intro goes: the sign back up, the headers and the step pills down, the split screen fades.
    this.tutorial.dismiss();

    this.time.delayedCall(700, () =>
      this.countdown(() => {
        // The countdown is over: the tutorial music makes way for the main theme.
        playMusic(this, 'history');
        // The game itself: back to one pointer (the trowel and brush follow it, one at a time).
        this.splitTools = false;
        inputManager.setSplit(null);
        this.setTool('trowel');
        this.buildPlayfield();
      }),
    );
  }

  // ---------------------------------------------------------------------------
  // Playfield
  // ---------------------------------------------------------------------------

  private buildPlayfield() {
    const sandbox = this.add
      .image(GAME_WIDTH / 2, 300, 'gs-sandbox')
      .setOrigin(0.5, 0)
      .setScale(2342 / 3840)
      .setDepth(DEPTH.sandbox);
    riseIn(this, sandbox, { distance: 1000, sway: false });

    SIGNS.forEach((def, i) => {
      // Origin at the top of the post, so the sign swings from where it hangs.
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
      // The trowel is already the cursor (since the tutorial): the game has started.
      this.setTool('trowel');
      this.state = 'dig';
      this.lastActivity = this.time.now;
      this.showTurnMessage('p1');
    });
  }

  /** "Speler 1, jij start!" / "Speler 2, jouw beurt!": pops up like the countdown, stays a moment, then fades away. */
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
      // The same shadow as the countdown.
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

  /** Every frame: bring the explanation back when the players seem stuck. */
  update() {
    this.updateSplitTools();
    this.placeToolLabels();
    // Whose turn is it? Player 1 digs and picks up, player 2 brushes and places.
    const player =
      this.state === 'dig' || this.state === 'pickUp'
        ? 'p1'
        : this.state === 'clean' || this.state === 'place'
          ? 'p2'
          : undefined;

    // Player 2's turn: player 2 moves the brush (the mouse, or player 2's controller).
    // Player 1's turn: player 1's controller, if connected.
    inputManager.setPointerOwner(player === 'p2' ? 2 : undefined);
    if (!player) return;

    const now = this.time.now;
    if (now - this.lastActivity < IDLE_HINT_TIME) return;
    this.lastActivity = now; // next hint after another IDLE_HINT_TIME of nothing
    if (!this.card) this.showHint(player);
  }

  /** A card on a stick that rises from below and sways. */
  private addCard(card: (typeof CARDS)[keyof typeof CARDS], x = card.x): GameObjects.Image {
    const image = this.add
      .image(x, card.bottomY ?? CARD_BOTTOM_Y, card.key)
      .setOrigin(0.5, 1)
      .setScale(card.scale / RENDER_SCALE)
      .setDepth(DEPTH.card);

    // Cards lean towards the outside of the screen: left cards to the left, right cards to the right.
    // `card.lean` is how much the drawing itself already leans (+ = to the right).
    const side = x < GAME_WIDTH / 2 ? -1 : 1;
    setRestAngle(image, side * CARD_LEAN - card.lean);
    return image;
  }

  private showCard(card: (typeof CARDS)[keyof typeof CARDS], x = card.x) {
    this.hideCard();
    this.card = this.addCard(card, x);
    riseIn(this, this.card, { gentle: true });
  }

  /** The explanation card for what that player has to do right now (when they seem to have forgotten). */
  private showHint(player: 'p1' | 'p2') {
    if (this.state === 'done') return;

    const card =
      player === 'p1'
        ? this.state === 'pickUp' ? CARDS.pickUp : CARDS.introP1
        : this.state === 'place' ? CARDS.place : CARDS.introP2;
    this.showCard(card, HINT_CARD_X[player]);

    const shown = this.card;
    this.time.delayedCall(HINT_CARD_TIME, () => {
      if (this.card === shown) this.hideCard();
    });
  }

  private hideCard() {
    const card = this.card;
    if (!card) return;
    this.card = undefined;
    sinkOut(this, card, { onComplete: () => card.destroy() });
  }

  /** A tool that follows the pointer, with a player label next to it. */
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

  /** Every frame: keep the players' labels on screen. */
  private placeToolLabels() {
    for (const tool of [this.trowel, this.brush]) {
      const label = tool.getAt(1) as GameObjects.Image;
      // On the other side the label sits close to the tool: its right end 40 left of the tip.
      const at = playerLabelOffset(tool, label.getData('offset') as { x: number; y: number }, -136);
      label.setPosition(at.x, at.y);
    }
  }

  private setTool(tool: 'trowel' | 'brush' | 'none') {
    this.trowel.setVisible(tool === 'trowel');
    this.brush.setVisible(tool === 'brush');
  }

  // ---------------------------------------------------------------------------
  // Digging (player 1)
  // ---------------------------------------------------------------------------

  /**
   * Order of the finds: the real ones shuffled, the joke finds in between
   * (never first or last), and the book at the end.
   */
  private makeQueue(): FindDef[] {
    const reals = PMath.RND.shuffle(FINDS.filter((f) => f.kind === 'real'));
    const fakes = PMath.RND.shuffle(FINDS.filter((f) => f.kind === 'fake'));

    // Every joke find picks its own gap between the real finds (1 = after the
    // first one). Several may pick the same gap. Insert from back to front so
    // inserting doesn't shift the gaps that are still to come.
    const gaps = fakes
      .map(() => PMath.RND.between(1, reals.length - 1))
      .sort((a, b) => b - a);
    const queue = [...reals];
    gaps.forEach((gap, i) => queue.splice(gap, 0, fakes[i]));

    return [...queue, BOOK];
  }

  /** Put the next find from the queue in the sand. */
  private buryNext() {
    const def = this.queue.shift();
    if (!def) return;

    const spot = this.randomSpot();
    // The item is sized for cleaning; the container shrinks it while it is in the sand.
    const item = this.add.image(0, 0, def.key);
    item.setScale(fitScale(item, CLEAN_SIZE, CLEAN_SIZE));
    const container = this.add
      .container(spot.x, spot.y, [item])
      .setScale(BURIED_SIZE / CLEAN_SIZE)
      .setAngle(PMath.Between(-15, 15))
      .setAlpha(0)
      .setDepth(DEPTH.buried);
    this.buried = { def, container, item, dust: [], effort: 0 };

    // Real finds (and the book) are dusty from the start, so the dust shows up
    // while digging. Joke finds get no dust: they don't need cleaning.
    if (def.kind !== 'fake') this.addDust(this.buried);

    // The book is the last task: stars sparkle on its spot, so the players know where to dig.
    if (def.kind === 'book') {
      this.addSparkles(spot.x, spot.y);
      this.startFindBookSound();
    }
  }

  /** Random spot in the dig area, not right under the trowel. */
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

    // The bar comes up above the spot as soon as they dig there.
    if (!this.progress && find.effort > 0) {
      this.showProgress(container.x, container.y + PROGRESS_BAR.digOffsetY, PROGRESS_BAR.digWidth, PROGRESS_COLOR.dig);
    }
    this.drawProgress(find.effort / effort);

    if (find.effort >= effort) {
      this.buried = undefined;
      // Joke finds (sock, poop) make a fart instead of the "done" sound.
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

    // Joke find: hop, "GEFOPT!", wiggle and disappear. Then the next find goes in the sand.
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

    // Real find (or the book): it comes up dusty; player 1 has to pick it up.
    this.state = 'pickUp';
    this.active = find;
    hop(this, container);

    // Explain the first time only; after that the card comes back when they do nothing for a while (update).
    if (!this.seenCard.pickUp) {
      this.seenCard.pickUp = true;
      // Put the card on the other side of the screen so it doesn't cover the find.
      this.showCard(CARDS.pickUp, container.x > GAME_WIDTH / 2 ? CARDS.pickUp.x : GAME_WIDTH - CARDS.pickUp.x);
    }
  }

  /** The short "done!" sound: digging or brushing is finished. */
  private playDone() {
    this.sound.play(SOUND.done.key, { volume: SOUND.done.volume });
  }

  /** The book is in the sand: music until it is dug up (also stops when leaving the scene). */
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
    // Fades out instead of stopping at once.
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

  /**
   * A random spot within ±w, ±h that is at least DUST_MIN_DISTANCE from the
   * other dust spots. If there is no room for that (small find), it takes the
   * spot furthest away from the others.
   */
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
    this.hideCard();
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
        // The first time it is player 2's turn: say so.
        if (!this.player2TurnShown) {
          this.player2TurnShown = true;
          this.showTurnMessage('p2');
        }
        this.showProgress(GAME_WIDTH / 2, PROGRESS_BAR.cleanY, PROGRESS_BAR.cleanWidth, PROGRESS_COLOR.clean);
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Cleaning (player 2)
  // ---------------------------------------------------------------------------

  private brushAt(x: number, y: number, moved: number) {
    const find = this.active;
    if (!find) return;

    // Brushing anywhere over the object makes all its dust spots fade together.
    if (find.dust.length === 0 || !find.item.getBounds().contains(x, y)) return;
    if (moved > 0) this.brushSound.poke();

    for (const spot of find.dust) {
      spot.dirt -= moved;
      this.fadeDust(spot, BRUSH_EFFORT);
    }
    find.dust = find.dust.filter((spot) => spot.dirt > 0);

    // How much dust is gone, of all the dust the find had.
    const dirtLeft = find.dust.reduce((sum, spot) => sum + spot.dirt, 0);
    this.drawProgress(1 - dirtLeft / (DUST_PER_FIND * BRUSH_EFFORT));

    if (find.dust.length === 0) this.finishCleaning(find);
  }

  /** A dust spot fades to DUST_MIN_ALPHA while it is brushed, then quickly fades out and is removed. */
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
    // The game is won: the celebration starts right away.
    if (find.def.kind === 'book') playEndSound(this);
    this.hideProgress();

    // Small "clean!" pop.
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
          if (!this.seenCard.place) {
            this.seenCard.place = true;
            this.showCard(CARDS.place);
          }
        }
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Progress bar (digging and brushing)
  // ---------------------------------------------------------------------------

  /** The game's one bar (digging or brushing). */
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

  /** The quote of a clean find pops up next to it (e.g. "Rare jongens, die Kaboeko lezertjes..."). */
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

  /** A few stars twinkling around a spot, each on its own rhythm. */
  private addSparkles(x: number, y: number) {
    this.removeSparkles();
    const { count, radius, minSize, maxSize } = SPARKLES;
    for (let i = 0; i < count; i++) {
      // Spread around the spot, a bit randomly.
      const angle = (i / count) * Math.PI * 2 + PMath.FloatBetween(-0.4, 0.4);
      const distance = radius * PMath.FloatBetween(0.55, 1);
      const star = this.add
        .image(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance * 0.8, 'gs-star')
        .setDepth(DEPTH.buried + 1)
        .setAngle(PMath.Between(-20, 20))
        .setAlpha(0);
      const scale = PMath.Between(minSize, maxSize) / star.height;
      star.setScale(0);

      // Twinkle: grow and flash, shrink and fade, with a pause; each star out of step.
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

  /** "GEFOPT!" next to a joke find, on the side towards the middle of the screen. */
  private addGefopt(container: GameObjects.Container): GameObjects.Image {
    const side = container.x > GAME_WIDTH / 2 ? -1 : 1;
    const label = this.add
      .image(container.x + side * BURIED_SIZE * 0.35, container.y - BURIED_SIZE * 0.3, 'gs-gefopt')
      .setDepth(DEPTH.buried + 1)
      .setAngle(-side * 6);
    label.setScale(GEFOPT.width / label.width);
    popIn(this, label, { delay: 150 });
    return label;
  }

  // ---------------------------------------------------------------------------
  // Placing on the sign
  // ---------------------------------------------------------------------------

  /** While a find is out, only its own sign keeps its silhouette. */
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
    this.hideCard();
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
        // Hang the find on the sign so it swings along, and give the sign a push.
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

  // ---------------------------------------------------------------------------
  // End
  // ---------------------------------------------------------------------------

  /** End of the minigame: the book opens, with the book recommendations. */
  private openBook(book: Find) {
    this.state = 'done';
    this.setTool('none');
    this.active = undefined;

    // No more explanation needed: an open card goes away.
    this.hideCard();

    this.tweens.add({ targets: book.container, alpha: 0, scale: 1.2, duration: 400 });
    this.tweens.add({ targets: this.overlay, alpha: 0.5, duration: 400 });

    // The book opens with four history books to read next.
    void showBookPages(this, BOOK_PAGES, DEPTH.active + 1);
    // The "Terug naar start" button instead of the back button (also by itself when nobody touches anything).
    void addEndButton(this, DEPTH.active + 2, this.backButton);

    // Both players' hands come back (to click the back button; the game itself had one pointer),
    // and the back button goes on top.
    inputManager.setPointerOwner(undefined);
    inputManager.setSplit(this);
    this.pointers.show();
    this.backButton?.setDepth(DEPTH.active + 2);
  }
}

function quoteKey(def: FindDef): string {
  return `${def.key}-quote`;
}
