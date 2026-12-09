import { ActivityLoop, playSound } from '../sounds';
import { GameObjects, Input, Math as PMath, Scene, type Sound, type Types } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE, setupCamera } from '../config';
import { dropIn, hop, popIn, riseIn, setRestAngle, sinkOut, slideIn, swing } from '../puppet';
import { inputManager } from '../input/InputManager';
import { playEndSound, playMusic, stopMusic, preloadEndSound, preloadMusic } from '../music';
import { addEndButton, preloadBookPages, showBookPages, type BookPages } from '../bookRecommendations';
import recommendations from '../data/recommendations.json';
import { addPlayerLabel, playerLabelOffset } from '../playerLabel';
import { hideWhileCalibrating, PlayerPointers } from '../playerPointers';
import { loadSvgParts } from '../svgParts';
import {
  addCheck,
  addSplitBackdrop,
  addTutorialHeader,
  loadTutorialFont,
  preloadTutorial,
  STEP_DONE,
  StepPill,
  type Player,
  type StepContent,
} from '../tutorialSteps';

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

const PATH = 'assets/minigame-geschiedenis/';

/**
 * Sounds (in sounds/). volume: 0 = silent, 1 = the file itself. seek: where the sound starts (s).
 * dig / brush play on a loop while the trowel digs or the brush brushes, and pause when it stops.
 * done: digging or brushing is finished. findBook: music while the book is still in the sand.
 */
const SOUND = {
  dig: { key: 'gs-sound-dig', file: 'sounds/digging.mp3', volume: 2, seek: 0.5 },
  brush: { key: 'gs-sound-brush', file: 'sounds/brushing.mp3', volume: 1.15, seek: 0.6 },
  done: { key: 'gs-sound-done', file: 'sounds/done.mp3', volume: 0.6 },
  findBook: { key: 'gs-sound-findbook', file: 'sounds/findthebook.mp3', volume: 1.75 },
};

// ---------------------------------------------------------------------------
// Tuning: change these to make the game easier/harder or to move things around
// ---------------------------------------------------------------------------

/** Area of the sandbox where finds can be buried (game coordinates). */
const DIG_AREA = { x: 280, y: 520, width: 1360, height: 620 };
/** A new find is never buried closer than this to where the trowel is. */
const MIN_DISTANCE_FROM_TROWEL = 350;
/** How close (px) the trowel has to be to a find to dig it up. */
const DIG_RADIUS = 180;
/** How far (px) the trowel has to move near a find before it is dug up. */
const DIG_EFFORT = 1750;
/** Same for the joke finds (sock, poop): much less, about three strokes, so they don't take much energy. */
const FAKE_DIG_EFFORT = 700;
/** Size of a find while it is in the sand. */
const BURIED_SIZE = 260;
/** Size of a find while it is being cleaned. */
const CLEAN_SIZE = 780;
/** Number of dust spots on a find. */
const DUST_PER_FIND = 4;
/** Size of one dust spot (at cleaning size). */
const DUST_SIZE = 210;
/** Dust spots stay at least this far apart (center to center), so they don't clump together. */
const DUST_MIN_DISTANCE = 190;
/** How far (px) the brush has to move over the object to clean it. All dust spots fade together. */
const BRUSH_EFFORT = 3000;
/** A dust spot never gets fainter than this while it is being brushed (so it stays visible), then it pops away. */
const DUST_MIN_ALPHA = 0.1;
/**
 * The little bar that shows how far digging or brushing is, so the players see when
 * it's almost done (like the witch's health bar in fantasy, but with a white rim).
 * Digging: above the spot (digOffsetY from the find). Brushing: under the find (cleanY).
 */
const PROGRESS_BAR = { digWidth: 220, cleanWidth: 360, height: 20, border: 5, digOffsetY: -175, cleanY: GAME_HEIGHT / 2 + 445 };
/** Fill: light blue for digging (player 1's trowel), red for brushing (player 2's brush). */
const PROGRESS_COLOR = { border: 0xffffff, track: 0x03314e, dig: 0xa8e4f0, clean: 0xd23636 };

// Title screen.
const TITLE = { x: GAME_WIDTH / 2, y: 645, scale: 0.87 };
/** Time between two letters falling in. */
const TITLE_LETTER_DELAY = 70;
/** The title goes on by itself after this many ms (a button press goes on sooner). */
const TITLE_TIME = 4500;

/**
 * Where the brush and trowel are on the title screen and in the intro.
 * width = how wide they are on screen (game pixels), whatever the size of the image file.
 */
const TOOL_SPOTS = {
  title: { brush: { x: 581, y: 419, width: 194 }, trowel: { x: 1459, y: 830, width: 204 } },
  // Each tool next to its player's card: trowel (player 1) left, brush (player 2) right.
  intro: { brush: { x: 1640, y: 628, width: 218 }, trowel: { x: 539, y: 951, width: 207 } },
};

// Signs at the top of the screen (they hang from their post).
const SIGN_X = [395, 766, 1140, 1512];
const SIGN_TOP_Y = -45;
const SIGN_WIDTH = 318;
/** The dark inner board of a sign image, in pixels of the source image. */
// (Only the inner part: the wooden bars of the frame must stay visible.)
const SIGN_BOARD = { x: 142, y: 495, width: 830, height: 438 };
const SIGN_BOARD_COLOR = 0x743e21;

const SIGNS = [
  { key: 'gs-sign-trex', file: 'signs/trex-sign.png' },
  { key: 'gs-sign-sarcofaag', file: 'signs/sarcofaag-sign.png' },
  { key: 'gs-sign-helmet', file: 'signs/helmet-sign.png' },
  { key: 'gs-sign-sword', file: 'signs/sword-sign.png' },
];

/** Explanation cards on a stick: x = center, scale = size on screen. */
const CARDS = {
  // Player 1 is on the left, player 2 on the right.
  // lean = how much the drawing itself already leans, in degrees (+ = to the right).
  // The intro cards stand a bit higher (bottomY), like in the design; they are drawn already leaning.
  introP1: { key: 'gs-card-p1-dig', file: 'tutorial/speler1-stap1.svg', x: 395, scale: 0.885, lean: -5, bottomY: GAME_HEIGHT + 30 },
  introP2: { key: 'gs-card-p2-brush', file: 'tutorial/speler2-stap1.svg', x: 1525, scale: 0.885, lean: 5, bottomY: GAME_HEIGHT + 30 },
  pickUp: { key: 'gs-card-p1-pickup', file: 'tutorial/speler1-stap2.svg', x: 673, scale: 0.88, lean: -2.7, bottomY: undefined },
  place: { key: 'gs-card-p2-place', file: 'tutorial/speler2-stap2.svg', x: 1624, scale: 0.88, lean: 5.4, bottomY: undefined },
};
/** The intro sign hangs from the top (its post goes up off the screen). */
/** angle: a little tilted (degrees, turning around the top of the post). */
const INTRO_SIGN = { key: 'gs-intro-sign', file: 'tutorial/sign.svg', x: 955, y: -90, scale: 0.88, angle: 2.5 };
/**
 * The mini tutorial: a coin in the middle of each player's half (coin.svg; width = on screen).
 * Player 1: dig the sand off it, then take it. Player 2: brush the dust off, then put it on
 * the object sign (its origin is the hole, so the coin goes to (x, y)).
 * effort = how far (px) the tool has to move over the sand / over each dust spot.
 * barOffsetY = where the progress bar goes, from the middle of the coin.
 */
const PRACTICE = {
  coin: { 1: { x: 420, y: 685 }, 2: { x: 1440, y: 690 }, width: 310 },
  sand: { width: 350, radius: 175, effort: DIG_EFFORT, barOffsetY: -195 },
  dust: { count: 3, size: 115, radius: 80, effort: BRUSH_EFFORT, barOffsetY: -195 },
  objectSign: { x: 1705, y: 947, width: 437, angle: -3, hole: { x: 186 / 488, y: 121 / 252 }, coinWidth: 100 },
  heading: { 1: 'Graaf de schatten op', 2: 'Veeg de schatten af' },
  /** Where the step pills would like to be. */
  stepX: { 1: 443, 2: 1436 },
  steps: {
    dig: { number: '1/2', text: 'Graaf het zand weg', icon: 'twoWay' },
    pickUp: { number: '2/2', text: 'Druk op de knop en neem het object vast', icon: 'button' },
    brush: { number: '1/2', text: 'Veeg het object schoon', icon: 'twoWay' },
    place: { number: '2/2', text: 'Druk op de knop en leg het op zijn plaats', icon: 'button' },
  } satisfies Record<string, StepContent>,
  /** After both are done, this long (ms) before the intro goes and the countdown starts. */
  doneDelay: 900,
};
/**
 * After the tutorial: "Hou je klaar!", then 3, 2, 1 in the middle of the screen,
 * then "Start!" and the game starts. Times in ms.
 */
const COUNTDOWN = { text: 'Hou je klaar!', numbers: ['3', '2', '1'], go: 'Start!', y: 600, readyTime: 1300, numberTime: 850 };
/**
 * Whose turn it is, in the style of the countdown (white). When the game starts it
 * is player 1's turn (player 2's hand goes away), so say so; the first time it is player 2's turn,
 * say that too (only the first time: then they know how it goes). `time` = how long it stays (ms).
 */
const TURN_MESSAGE = {
  p1: { text: 'Speler 1, jij start!', y: 510 },
  p2: { text: 'Speler 2, jouw beurt!', y: 160 },
  fontSize: 130,
  time: 2000,
};
const FONT = 'Oswald';
/** How far (degrees) the cards lean towards the outside of the screen. */
const CARD_LEAN = 5;
/** Cards and the intro sign stand with the end of their stick well below the screen. */
const CARD_BOTTOM_Y = GAME_HEIGHT + 110;
/**
 * When the player whose turn it is does nothing for this long (ms), their explanation card comes up
 * again (in case they forgot what to do). It goes away after HINT_CARD_TIME, or at their next press.
 */
const IDLE_HINT_TIME = 10_000;
const HINT_CARD_TIME = 4000;
/** Smaller pointer movements (game pixels per move) don't count as doing something (a controller always trembles a bit). */
const IDLE_MOVE_THRESHOLD = 4;
/** Where the hint card stands: player 1 on the left, player 2 on the right. */
const HINT_CARD_X = { p1: CARDS.introP1.x, p2: CARDS.introP2.x };

interface FindDef {
  key: string;
  file: string;
  /** real = goes on a sign, fake = joke find (no cleaning), book = final find */
  kind: 'real' | 'fake' | 'book';
  /** Index in SIGNS for real finds. */
  sign?: number;
  /**
   * Quote shown when the find is clean. x/y = center of the quote, relative to
   * the center of the find (game pixels); width = size on screen.
   */
  quote?: { file: string; x: number; y: number; width: number };
}

const FINDS: FindDef[] = [
  { key: 'gs-trex', file: 'finds/trex-skull.png', kind: 'real', sign: 0, quote: { file: 'quotes/quote-dino.svg', x: -346, y: -211, width: 664 } },
  { key: 'gs-sarcofaag', file: 'finds/sarcofaag.png', kind: 'real', sign: 1, quote: { file: 'quotes/quote-sarcofaag.svg', x: -199, y: 412, width: 654 } },
  { key: 'gs-helmet', file: 'finds/asterix-hat.png', kind: 'real', sign: 2, quote: { file: 'quotes/quote-asterix.svg', x: -150, y: 425, width: 690 } },
  { key: 'gs-sword', file: 'finds/sword.png', kind: 'real', sign: 3, quote: { file: 'quotes/quote-koningarthur.svg', x: -346, y: 346, width: 657 } },
  { key: 'gs-sock', file: 'finds/sock.png', kind: 'fake' },
  { key: 'gs-poop', file: 'finds/poop.png', kind: 'fake' },
];

const BOOK: FindDef = { key: 'gs-book', file: 'background/geschiedenis-boek.svg', kind: 'book' };
/** What is in the open book at the end: four history books to read next (see bookRecommendations.ts). */
const BOOK_PAGES: BookPages = {
  title: 'Missie geslaagd, tijdreizers!',
  subtitle: 'Zin in meer avontuur uit het verleden?\nDeze boeken nemen jullie mee.',
  stamp: 'geschiedenis',
  // Taller than the others: the bookmark hangs further down (2086 x 1545).
  book: { file: `${PATH}background/book-open.svg`, fileWidth: 2086, fileHeight: 1545 },
  books: recommendations.geschiedenis,
};

/**
 * Sparkling stars on the spot where the book is buried (the last task).
 * count = how many, radius = how far from the spot, size = height of a star on screen.
 */
const SPARKLES = { count: 5, radius: 150, minSize: 100, maxSize: 160 };

/** "GEFOPT!" label next to a joke find: width on screen, and how long the joke find stays (ms). */
const GEFOPT = { width: 220, showTime: 1600 };

/** Draw order (higher = on top). */
const DEPTH = {
  sandbox: 1,
  buried: 2,
  signs: 3,
  backButton: 6,
  overlay: 10,
  active: 11,
  quote: 12,
  /** The split screen of the intro (under the back button). */
  backdrop: 5,
  card: 15,
  tool: 20,
};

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

/** A progress bar (see makeBar). */
interface ProgressBar {
  bar: GameObjects.Container;
  fill: GameObjects.Graphics;
  width: number;
  color: number;
}

/** The mini tutorial in the intro. */
interface Practice {
  /** Player 1: the coin, the sand on it (a few sand blobs together) and how much is dug away. */
  coin1: GameObjects.Image;
  sand: GameObjects.Container;
  dug: number;
  /** Player 2: the coin with its dust spots, and the sign it goes on (from step 2 on). */
  coin2: GameObjects.Container;
  dust: { image: GameObjects.Image; dirt: number }[];
  objectSign?: GameObjects.Image;
  checks: GameObjects.Container[];
  step: { 1: 'dig' | 'pickUp' | 'done'; 2: 'brush' | 'place' | 'done' };
  /** The progress bars of player 1 (digging) and player 2 (brushing), once they have started. */
  digBar?: ProgressBar;
  brushBar?: ProgressBar;
  /** Where each tool was last frame (to know how far it moved). */
  last: { trowel?: PMath.Vector2; brush?: PMath.Vector2 };
}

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

  private titleObjects: GameObjects.Image[] = [];
  /** The headers and step pills of the intro (they sink away when the game starts). */
  private introObjects: (GameObjects.Image | GameObjects.Container)[] = [];
  private introSign?: GameObjects.Image;
  private introBackdrop?: GameObjects.Graphics;
  private stepPills?: Record<Player, StepPill>;
  /** Brush and trowel shown on the title and intro screens. */
  private introBrush?: GameObjects.Image;
  private introTrowel?: GameObjects.Image;
  private practice?: Practice;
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
    for (const sound of Object.values(SOUND)) this.load.audio(sound.key, PATH + sound.file);
    image('gs-dust1', 'effects/dust1.png');
    image('gs-dust2', 'effects/dust2.png');
    image('gs-dust3', 'effects/dust3.png');
    // Quotes (shown when a find is clean) and the "GEFOPT!" label.
    for (const find of FINDS) {
      if (find.quote) this.load.svg(quoteKey(find), PATH + find.quote.file, { scale: RENDER_SCALE });
    }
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
    this.load.svg(INTRO_SIGN.key, PATH + INTRO_SIGN.file, { scale: RENDER_SCALE });
    this.load.svg('gs-practice-coin', PATH + 'tutorial/coin.svg', { scale: RENDER_SCALE });
    this.load.svg('gs-object-sign', PATH + 'tutorial/object-sign.svg', { scale: RENDER_SCALE });
    preloadTutorial(this);
    Object.values(CARDS).forEach((card) => this.load.svg(card.key, PATH + card.file, { scale: RENDER_SCALE }));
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
    this.titleObjects = [];
    this.introObjects = [];
    this.introSign = undefined;
    this.introBackdrop = undefined;
    this.stepPills = undefined;
    this.introBrush = undefined;
    this.introTrowel = undefined;
    this.practice = undefined;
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
    this.backButton = this.add
      .image(110, 84, 'gs-back')
      .setScale(95 / 335)
      .setDepth(DEPTH.backButton)
      // No system hand cursor: the players' own hands are shown instead.
      .setInteractive()
      .on('pointerup', (_p: Input.Pointer, _x: number, _y: number, event: Types.Input.EventData) => {
        // Don't let this click also count as "the button".
        event.stopPropagation();
        playSound(this, 'click');
        // Fade to black, then back to the genre choice in the menu (without the title screen).
        this.input.enabled = false;
        this.cameras.main.fadeOut(400, 0, 0, 0);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('MenuScene', { skipTitle: true }));
      });
    popIn(this, this.backButton, { delay: 300 });

    this.showTitle();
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
    if (this.state === 'titleReady' && !inputManager.cursorsHidden()) this.leaveTitle();
    else if (this.state === 'pickUp') this.pickUp();
    else if (this.state === 'place') this.placeOnSign();
  }

  // ---------------------------------------------------------------------------
  // Title
  // ---------------------------------------------------------------------------

  private async showTitle() {
    const [title] = await Promise.all([
      loadSvgParts(this, this.cache.text.get('gs-title'), 'gs-title', RENDER_SCALE),
      // The fonts of the tutorial text and the countdown, so they are ready in time.
      loadTutorialFont(),
      document.fonts.load(`700 150px ${FONT}`),
    ]);
    // The player may have left the scene while the letters were being prepared.
    if ((!this.sys.isActive() && !this.sys.isPaused()) || this.state !== 'title') return;

    // Letters fall in one by one, like puppets on a string.
    const letters = title.parts.map((part, i) => {
      const letter = this.add
        .image(
          TITLE.x + (part.x - title.width / 2) * TITLE.scale,
          TITLE.y + (part.y - title.height / 2) * TITLE.scale,
          part.key,
        )
        .setScale(TITLE.scale / RENDER_SCALE)
        .setDepth(DEPTH.card);
      dropIn(this, letter, { delay: 200 + i * TITLE_LETTER_DELAY, distance: 900 });
      return letter;
    });

    // Then the tools come in and show what they do. They stay for the intro.
    const toolsDelay = 400 + letters.length * TITLE_LETTER_DELAY;
    const { brush: b, trowel: t } = TOOL_SPOTS.title;
    this.introBrush = this.add.image(b.x, b.y, 'gs-brush').setDepth(DEPTH.card);
    this.introBrush.setScale(b.width / this.introBrush.width);
    this.introTrowel = this.add.image(t.x, t.y, 'gs-trowel').setDepth(DEPTH.card);
    this.introTrowel.setScale(t.width / this.introTrowel.width);
    const brush = this.introBrush;
    const trowel = this.introTrowel;
    slideIn(this, brush, 'left', { delay: toolsDelay, sway: false, onComplete: () => this.brushing(brush) });
    slideIn(this, trowel, 'right', { delay: toolsDelay + 150, sway: false, onComplete: () => this.scooping(trowel) });

    this.titleObjects = letters;
    this.time.delayedCall(toolsDelay + 600, () => {
      if (this.state === 'title') this.state = 'titleReady';
    });
    // Only on to the explanation once the controllers are calibrated (in the holder, see startRecenter).
    this.time.delayedCall(TITLE_TIME, () => {
      inputManager.whenCalibrated(this, () => {
        if (this.state === 'titleReady') this.leaveTitle();
      });
    });
  }

  private leaveTitle() {
    this.state = 'busy';

    const letters = this.titleObjects;
    letters.forEach((letter, i) => sinkOut(this, letter, { delay: i * 30 }));

    // The tools don't leave: they move on to their place in the intro.
    this.moveTool(this.introBrush, TOOL_SPOTS.intro.brush, (brush) => this.brushing(brush));
    this.moveTool(this.introTrowel, TOOL_SPOTS.intro.trowel, (trowel) => this.scooping(trowel));

    this.time.delayedCall(900, () => {
      letters.forEach((o) => o.destroy());
      this.showIntro();
    });
  }

  /** Glide a tool to a new spot, then start its movement again. */
  private moveTool(
    tool: GameObjects.Image | undefined,
    spot: { x: number; y: number; width: number },
    then: (tool: GameObjects.Image) => void,
  ) {
    if (!tool) return;
    this.tweens.killTweensOf(tool);
    this.tweens.add({
      targets: tool,
      x: spot.x,
      y: spot.y,
      scale: spot.width / tool.width,
      angle: 0,
      duration: 900,
      ease: 'Back.InOut',
      onComplete: () => then(tool),
    });
  }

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

  private showIntro() {
    this.state = 'intro';

    // The screen splits in two: player 1 on the blue half, player 2 on the pink half.
    this.introBackdrop = addSplitBackdrop(this, DEPTH.backdrop);

    // The sign comes down from the top once and hangs still (its post stays off the screen).
    const sign = this.add
      .image(INTRO_SIGN.x, INTRO_SIGN.y - 600, INTRO_SIGN.key)
      .setOrigin(0.5, 0)
      .setScale(INTRO_SIGN.scale / RENDER_SCALE)
      .setAngle(INTRO_SIGN.angle)
      .setDepth(DEPTH.card);
    this.tweens.add({ targets: sign, y: INTRO_SIGN.y, delay: 300, duration: 800, ease: 'Cubic.Out' });
    this.introSign = sign;

    // Per player: the "speler" label with what they do at the top, and the step pill coming up at the bottom.
    this.introObjects = [];
    const makePill = (player: Player) => {
      const delay = (player - 1) * 150;
      this.introObjects.push(addTutorialHeader(this, player, PRACTICE.heading[player], DEPTH.card, 550 + delay));
      const first = player === 1 ? PRACTICE.steps.dig : PRACTICE.steps.brush;
      const pill = new StepPill(this, player, PRACTICE.stepX[player], first, DEPTH.card, 650 + delay);
      this.introObjects.push(pill.container);
      return pill;
    };
    this.stepPills = { 1: makePill(1), 2: makePill(2) };

    // The brush and trowel are already here (they came along from the title), in front of everything.
    this.introBrush?.setDepth(DEPTH.card + 1);
    this.introTrowel?.setDepth(DEPTH.card + 1);

    // When the pills are up: the mini tutorial.
    this.time.delayedCall(1400, () => {
      if (this.state === 'intro') this.startTutorial();
    });
  }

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

    const { coin: C, sand: S, dust: D } = PRACTICE;
    const makeCoin = () => {
      const coin = this.add.image(0, 0, 'gs-practice-coin');
      return coin.setScale(C.width / coin.width);
    };

    // Player 1: a coin under a sand spot (a few sand blobs on top of each other).
    const coin1 = makeCoin().setPosition(C[1].x, C[1].y).setDepth(DEPTH.card);
    popIn(this, coin1, { delay: 100 });
    const blobs = [
      { key: 'gs-dust2', x: 0, y: 0, width: S.width, angle: 10 },
      { key: 'gs-dust1', x: -75, y: -32, width: S.width * 0.6, angle: -30 },
      { key: 'gs-dust3', x: 78, y: 25, width: S.width * 0.55, angle: 60 },
    ].map((b) => {
      const image = this.add.image(b.x, b.y, b.key).setAngle(b.angle);
      return image.setScale(b.width / image.width);
    });
    const sand = this.add.container(C[1].x, C[1].y, blobs).setDepth(DEPTH.card + 0.1);
    popIn(this, sand, { delay: 250 });

    // Player 2: a coin with dust spots on it, like the finds in the game.
    const coin2 = this.add.container(C[2].x, C[2].y, [makeCoin()]).setDepth(DEPTH.card + 0.2);
    const dust: Practice['dust'] = [];
    for (let i = 0; i < D.count; i++) {
      const angle = (i / D.count) * Math.PI * 2 + PMath.FloatBetween(-0.3, 0.3);
      const image = this.add
        .image(Math.cos(angle) * C.width * 0.25, Math.sin(angle) * C.width * 0.25, `gs-dust${(i % 3) + 1}`)
        .setAngle(PMath.Between(0, 359));
      image.setScale(D.size / image.width);
      coin2.add(image);
      dust.push({ image, dirt: D.effort });
    }
    popIn(this, coin2, { delay: 250 });

    this.practice = { coin1, sand, dug: 0, coin2, dust, checks: [], step: { 1: 'dig', 2: 'brush' }, last: {} };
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
    const practice = this.practice;
    const digging = !!practice && practice.step[1] !== 'done';
    const mouse = { x: this.lastPointer.x, y: this.lastPointer.y };

    const trowelAt = both ? inputManager.getPlayerCursor(1) : mouse;
    this.trowel.setPosition(trowelAt.x, trowelAt.y).setVisible(both || digging);
    this.brush.setPosition(mouse.x, mouse.y).setVisible(both || !digging);

    if (!practice || this.state !== 'tutorial') return;
    if (this.trowel.visible) this.digPractice(practice, this.movedSince(practice, 'trowel', trowelAt));
    else practice.last.trowel = undefined;
    if (this.brush.visible) this.brushPractice(practice, this.movedSince(practice, 'brush', mouse));
    else practice.last.brush = undefined;
  }

  /** How far a tool moved since last frame (capped, so jumping around doesn't count). */
  private movedSince(practice: Practice, tool: 'trowel' | 'brush', at: { x: number; y: number }) {
    const last = practice.last[tool];
    practice.last[tool] = new PMath.Vector2(at.x, at.y);
    return last ? Math.min(PMath.Distance.Between(last.x, last.y, at.x, at.y), 100) : 0;
  }

  /** Player 1, step 1: the trowel moves over the sand spot, which gets smaller and fades until it is gone. */
  private digPractice(practice: Practice, moved: number) {
    const { sand } = practice;
    if (practice.step[1] !== 'dig' || moved === 0) return;
    if (PMath.Distance.Between(this.trowel.x, this.trowel.y, sand.x, sand.y) > PRACTICE.sand.radius) return;
    this.digSound.poke();
    practice.dug += moved;
    const left = Math.max(1 - practice.dug / PRACTICE.sand.effort, 0);
    this.tweens.killTweensOf(sand);
    sand.setAlpha(left).setScale(0.6 + 0.4 * left);
    // The bar above the coin, like in the game.
    practice.digBar ??= this.makeBar(sand.x, sand.y + PRACTICE.sand.barOffsetY, PROGRESS_BAR.digWidth, PROGRESS_COLOR.dig);
    this.fillBar(practice.digBar, 1 - left);
    if (left > 0) return;

    practice.step[1] = 'pickUp';
    this.playDone();
    this.finishBar(practice.digBar);
    practice.digBar = undefined;
    sand.setVisible(false);
    this.tweens.add({ targets: practice.coin1, scale: practice.coin1.scale * 1.1, duration: 150, yoyo: true });
    this.stepPills?.[1].set(PRACTICE.steps.pickUp);
  }

  /** Player 2, step 1: the brush moves over the dust spots, which fade until the coin is clean. */
  private brushPractice(practice: Practice, moved: number) {
    const { coin2 } = practice;
    if (practice.step[2] !== 'brush' || moved === 0) return;
    // Brushing anywhere over the coin makes all the dust spots fade together.
    if (PMath.Distance.Between(this.brush.x, this.brush.y, coin2.x, coin2.y) > PRACTICE.coin.width / 2) return;
    this.brushSound.poke();
    for (const spot of practice.dust) {
      spot.dirt -= moved;
      this.fadeDust(spot, PRACTICE.dust.effort);
    }
    practice.dust = practice.dust.filter((spot) => spot.dirt > 0);

    // The bar above the coin, like in the game (once they start brushing).
    const dirtLeft = practice.dust.reduce((sum, spot) => sum + spot.dirt, 0);
    const total = PRACTICE.dust.count * PRACTICE.dust.effort;
    if (!practice.brushBar && dirtLeft < total) {
      practice.brushBar = this.makeBar(coin2.x, coin2.y + PRACTICE.dust.barOffsetY, PROGRESS_BAR.digWidth, PROGRESS_COLOR.clean);
    }
    if (practice.brushBar) this.fillBar(practice.brushBar, 1 - dirtLeft / total);
    if (practice.dust.length > 0) return;

    practice.step[2] = 'place';
    this.playDone();
    if (practice.brushBar) this.finishBar(practice.brushBar);
    practice.brushBar = undefined;
    // A small "clean!" pop, like in the game.
    this.tweens.add({ targets: coin2, scale: 1.1, duration: 150, yoyo: true });
    // The sign it goes on comes in.
    const O = PRACTICE.objectSign;
    const objectSign = this.add.image(O.x, O.y, 'gs-object-sign').setOrigin(O.hole.x, O.hole.y).setAngle(O.angle).setDepth(DEPTH.card);
    objectSign.setScale(O.width / objectSign.width);
    // Glides in calmly from the right (no bounce).
    this.tweens.add({ targets: objectSign, x: { from: GAME_WIDTH + objectSign.displayWidth, to: O.x }, duration: 600, ease: 'Cubic.Out' });
    practice.objectSign = objectSign;
    this.stepPills?.[2].set(PRACTICE.steps.place);
  }

  /**
   * A button press in the tutorial: player 1 takes their coin, player 2 puts theirs on the sign.
   * (With only the mouse, the press is for whoever's turn it is.)
   */
  private onSelect(event: { player?: number }) {
    const practice = this.practice;
    if (!practice || this.state !== 'tutorial') return;
    const player: Player = this.hasPlayer1() ? (event.player === 1 ? 1 : 2) : practice.step[1] !== 'done' ? 1 : 2;
    if (player === 1 && practice.step[1] === 'pickUp') this.pickUpPractice(practice);
    else if (player === 2 && practice.step[2] === 'place') this.placePractice(practice);
  }

  /** Player 1, step 2: the coin jumps up: taken. */
  private pickUpPractice(practice: Practice) {
    practice.step[1] = 'done';
    this.stepPills?.[1].set(STEP_DONE);
    const coin = practice.coin1;
    hop(this, coin);
    practice.checks.push(addCheck(this, coin.x + 120, coin.y - 120, 1, DEPTH.card + 0.5));
    this.checkPracticeDone();
  }

  /** Player 2, step 2: the coin flies into the hole of the object sign. */
  private placePractice(practice: Practice) {
    const sign = practice.objectSign;
    if (!sign) return;
    practice.step[2] = 'done';
    this.stepPills?.[2].set(STEP_DONE);
    const coin = practice.coin2;
    this.tweens.killTweensOf(coin);
    this.tweens.add({
      targets: coin,
      x: sign.x,
      y: sign.y,
      scale: PRACTICE.objectSign.coinWidth / PRACTICE.coin.width,
      duration: 600,
      ease: 'Back.InOut',
      onComplete: () => {
        if (this.practice !== practice) return;
        practice.checks.push(addCheck(this, sign.x + 120, sign.y - 110, 2, DEPTH.card + 0.5));
        this.checkPracticeDone();
      },
    });
  }

  /** Both tried it: after a moment the intro goes and the countdown starts. */
  private checkPracticeDone() {
    const practice = this.practice;
    if (!practice || practice.step[1] !== 'done' || practice.step[2] !== 'done') return;
    this.time.delayedCall(PRACTICE.doneDelay, () => {
      if (this.state === 'tutorial') this.startGame();
    });
  }

  private removePractice() {
    const practice = this.practice;
    this.practice = undefined;
    if (!practice) return;
    practice.digBar?.bar.destroy();
    practice.brushBar?.bar.destroy();
    const objects = [practice.coin1, practice.sand, practice.coin2, ...(practice.objectSign ? [practice.objectSign] : []), ...practice.checks];
    for (const object of objects) {
      this.tweens.killTweensOf(object);
      this.tweens.add({ targets: object, alpha: 0, scale: object.scale * 0.6, duration: 300, onComplete: () => object.destroy() });
    }
  }

  /** "Hou je klaar!", then 3, 2, 1 (big, in the middle), then "Start!", and when that goes: `then`. */
  private countdown(then: () => void) {
    // Silence during the countdown.
    stopMusic(this, 400);
    const steps = [COUNTDOWN.text, ...COUNTDOWN.numbers, COUNTDOWN.go];
    let delay = 0;
    steps.forEach((step, i) => {
      const isNumber = i > 0 && i <= COUNTDOWN.numbers.length;
      const time = isNumber ? COUNTDOWN.numberTime : COUNTDOWN.readyTime;
      if (step === COUNTDOWN.go) this.time.delayedCall(delay + time - 250, then);
      this.time.delayedCall(delay, () => {
        // A beep with every number, a long one with "Start!" (see sounds.ts).
        if (isNumber) playSound(this, 'countdownBeep');
        else if (step === COUNTDOWN.go) playSound(this, 'countdownGo');
        const text = this.add
          .text(GAME_WIDTH / 2, COUNTDOWN.y, step, {
            fontFamily: FONT,
            fontStyle: '700',
            fontSize: isNumber ? '300px' : '150px',
            color: '#FFFFFF',
            resolution: RENDER_SCALE,
          })
          .setOrigin(0.5)
          .setDepth(DEPTH.card)
          .setShadow(0, 6, 'rgba(3, 49, 78, 0.45)', 12)
          .setAngle([-4, 3, -2, 4, -3][i % 5]);
        // Pops up, stays a moment, then grows a little and fades away.
        this.tweens.add({ targets: text, scale: { from: 0.3, to: 1 }, duration: 350, ease: 'Back.Out' });
        this.tweens.add({ targets: text, alpha: 0, scale: 1.3, delay: time - 250, duration: 250, onComplete: () => text.destroy() });
      });
      delay += time;
    });
  }

  /** The intro goes (sign, cards, tutorial), then the countdown, then the game. */
  private startGame() {
    this.state = 'busy';
    // The tutorial is over: the whole screen for both again.
    inputManager.setHalves(null);

    // The intro goes: the sign back up, the headers and the step pills down, the split screen fades.
    const sign = this.introSign;
    this.introSign = undefined;
    if (sign) this.tweens.add({ targets: sign, y: sign.y - 700, duration: 600, ease: 'Back.In', onComplete: () => sign.destroy() });
    const backdrop = this.introBackdrop;
    this.introBackdrop = undefined;
    if (backdrop) this.tweens.add({ targets: backdrop, alpha: 0, duration: 500, onComplete: () => backdrop.destroy() });
    this.stepPills?.[1].retire();
    this.stepPills?.[2].retire();
    this.stepPills = undefined;
    const intro = this.introObjects;
    this.introObjects = [];
    intro.forEach((object, i) => sinkOut(this, object, { delay: i * 60, onComplete: () => object.destroy() }));
    this.removePractice();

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

    // Gaps between real finds (1 = after the first one), from back to front
    // so inserting doesn't shift the gaps that are still to come.
    const gaps = PMath.RND.shuffle(Array.from({ length: reals.length - 1 }, (_, i) => i + 1))
      .slice(0, fakes.length)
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
      this.playDone();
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

  /** A new, empty progress bar pops up, centered on (x, y); color = its fill. */
  private makeBar(x: number, y: number, width: number, color: number): ProgressBar {
    const { height, border } = PROGRESS_BAR;
    const left = -width / 2;
    const frame = this.add
      .graphics()
      .fillStyle(PROGRESS_COLOR.border, 1)
      .fillRoundedRect(left - border, -height / 2 - border, width + border * 2, height + border * 2, height / 2 + border)
      .fillStyle(PROGRESS_COLOR.track, 1)
      .fillRoundedRect(left, -height / 2, width, height, height / 2);
    const fill = this.add.graphics();
    // Keep the whole bar on screen.
    const margin = width / 2 + border + 20;
    const bar = this.add
      .container(PMath.Clamp(x, margin, GAME_WIDTH - margin), y, [frame, fill])
      .setDepth(DEPTH.quote);
    popIn(this, bar, { duration: 250 });
    return { bar, fill, width, color };
  }

  /** Fill a bar to fraction (0 = empty, 1 = full). */
  private fillBar(progress: ProgressBar, fraction: number) {
    const { height } = PROGRESS_BAR;
    const width = progress.width * PMath.Clamp(fraction, 0, 1);
    progress.fill.clear();
    if (width <= 0) return;
    progress.fill
      .fillStyle(progress.color, 1)
      .fillRoundedRect(-progress.width / 2, -height / 2, Math.max(width, height), height, height / 2);
  }

  /** Done: the bar fills up, gives a little bounce and fades away. */
  private finishBar(progress: ProgressBar) {
    this.fillBar(progress, 1);
    const { bar } = progress;
    // It may still be popping in.
    this.tweens.killTweensOf(bar);
    bar.setScale(1);
    this.tweens.add({
      targets: bar,
      scale: 1.15,
      duration: 120,
      yoyo: true,
      onComplete: () =>
        this.tweens.add({ targets: bar, alpha: 0, delay: 150, duration: 250, onComplete: () => bar.destroy() }),
    });
  }

  /** The game's one bar (digging or brushing). */
  private showProgress(x: number, y: number, width: number, color: number) {
    this.progress?.bar.destroy();
    this.progress = this.makeBar(x, y, width, color);
  }

  private drawProgress(fraction: number) {
    if (this.progress) this.fillBar(this.progress, fraction);
  }

  private hideProgress() {
    if (!this.progress) return;
    this.finishBar(this.progress);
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
    quote.setScale(q.width / quote.width).setAngle(-2);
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
