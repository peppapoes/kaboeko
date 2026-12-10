import { playSound } from '../sounds';
import { GameObjects, Geom, Input, Math as PMath, Scene, Tweens, type Types } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE, setupCamera } from '../config';
import { playEndSound, playMusic, stopMusic, preloadEndSound, preloadMusic } from '../music';
import { addEndButton, preloadBookPages, showBookPages, type BookPages } from '../bookRecommendations';
import recommendations from '../data/recommendations.json';
import { inputManager } from '../input/InputManager';
import { addPlayerLabel, playerLabelOffset } from '../playerLabel';
import { addHandImage, hideWhileCalibrating, PlayerPointers } from '../playerPointers';
import { dropIn, popIn, riseIn, sinkOut, slideIn, sway, swing } from '../puppet';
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
 * Minigame "detective".
 *
 *  0. Title: "DETECTIVE" with the letters falling in one by one, then the
 *     net and the magnifying glass come in.
 *  1. Intro: the title goes, the screen splits in two (player 1 blue, player 2 pink),
 *     the sign comes down and the step pills come up (see tutorialSteps.ts). Then a
 *     mini tutorial: the glass and net become the cursors; player 1 finds a clue hidden
 *     on a door (glass on it + button), player 2 catches a stickman walking to and fro
 *     with the net (he goes onto the "suspect" sign). When both did it:
 *     "Hou je klaar!", 3, 2, 1, "Start!" and the game starts.
 *  2. Search (both at the same time):
 *     - Player 1 (magnifying glass) finds the 3 clues in and around the
 *       bookcases: the glass on a clue makes it grow a bit, a click takes it.
 *       The notebook in the corner then comes up and the clue goes in it.
 *     - Player 2 (net) catches the 4 suspects that walk past, behind or in
 *       front of the bookcases, or peek out next to one (click while the net
 *       is on them). Caught = to a row at the bottom.
 *  3. Accusation: the 4 suspects in a row and the notebook with the clues.
 *     Click on the one you think is the thief. Wrong = try again.
 *  4. The thief (Meneer Grondijs, the man with the bowler hat) drops the stolen book.
 *
 * Controls: player 1 = controller or keyboard, player 2 = mouse/trackpad.
 */

const PATH = 'assets/minigame-mysterie/';

type SoundDef = { key: string; file: string; volume: number; seek: number; duration?: number };

/**
 * Sounds (in sounds/). volume: 0 = silent, 1 = the file itself (more = louder). seek: where the
 * sound itself starts in the file (seconds). duration: only play this long from seek (seconds).
 */
const SOUND = {
  /** A found clue is picked up and goes to the notebook (not in the tutorial). A short bit of a long file. */
  writing: { key: 'dt-sound-writing', file: 'sounds/writing.mp3', volume: 3.5, seek: 0.45, duration: 1.15 },
  /** Player 2 catches a suspect with the net. */
  catch: { key: 'dt-sound-catch', file: 'sounds/catch.mp3', volume: 0.67, seek: 0.1 },
  /** The chosen suspect is not the thief (quiet recording). */
  wrong: { key: 'dt-sound-wrong', file: 'sounds/wrong.mp3', volume: 1.55, seek: 0 },
  /** The glass goes onto a clue: a sparkle (see playSparkle: a long file, only the first part is used). */
  sparkle: { key: 'dt-sound-sparkle', file: 'sounds/sparkle-clue.mp3', volume: 0.4, seek: 0 },
  /** The sound each suspect makes when player 2 catches him (see CAUGHT_SOUND). */
  wolfGrowl: { key: 'dt-sound-wolf-growl', file: 'sounds/wolf-growl.mp3', volume: 0.6, seek: 0.1 },
  maleSigh: { key: 'dt-sound-male-sigh', file: 'sounds/male-sigh.mp3', volume: 0.6, seek: 0.1 },
  maleScoff: { key: 'dt-sound-male-scoff', file: 'sounds/male-scoff.mp3', volume: 0.6, seek: 0 },
  pirateArr: { key: 'dt-sound-pirate-arr', file: 'sounds/pirate-arr.mp3', volume: 0.5, seek: 0 },
} satisfies Record<string, SoundDef>;

/** The sparkle when the glass goes onto a clue: how long it plays (ms) and how much of that is fade-out (ms). */
const SPARKLE_LENGTH = 2000;
const SPARKLE_FADE = 800;

/** Which sound each suspect makes when he is caught or wrongly accused (key of SUSPECTS -> name in SOUND). */
const CAUGHT_SOUND: Record<string, keyof typeof SOUND> = {
  'dt-wolf': 'wolfGrowl',
  'dt-bowler': 'maleSigh',
  'dt-moriarty': 'maleScoff',
  'dt-hook': 'pirateArr',
};

// ---------------------------------------------------------------------------
// Layout (game coordinates) — tweak to move things around
// ---------------------------------------------------------------------------

/** Center of the letters of "DETECTIVE" inside detective.svg (in SVG pixels). */
const TITLE_SVG_CENTER = { x: 837, y: 371 };
/** The title on the title screen (in the intro it goes away). */
const TITLE_BIG = { x: 965, y: 588, scale: 0.89 };
/** Time between two letters falling in. */
const TITLE_LETTER_DELAY = 70;
/** The title goes on to the intro by itself after this many ms (a button press goes on sooner). */
const TITLE_TIME = 4500;

/** Where the net (player 2) and the magnifying glass (player 1) are; width = size on screen. */
const TOOL_SPOTS = {
  title: { net: { x: 234, y: 406, width: 370 }, glass: { x: 1444, y: 801, width: 268 } },
  // Each in their player's half: glass (player 1) next to the door, net (player 2) near the stickman.
  intro: { net: { x: 1330, y: 930, width: 380 }, glass: { x: 650, y: 700, width: 268 } },
};

/** Search cards stand with the end of their stick below the screen. */
const BOTTOM_Y = GAME_HEIGHT + 40;
/** The "Help!" sign hangs from the top, a bit tilted (its post goes up off the screen). */
const INTRO_SIGN = { key: 'dt-intro-sign', file: 'tutorial/sign.svg', x: GAME_WIDTH / 2, y: -165, scale: 0.88, angle: -2.5 };
/**
 * The mini tutorial, on the split screen.
 * Player 1: a clue (a hand print) hidden on the door, found with the glass.
 * Player 2: a stickman walking to and fro (feet at y), caught with the net; he then goes onto
 * the sign on the right, over his silhouette (hole = its middle, fractions of the sign image).
 */
const PRACTICE = {
  door: { key: 'dt-tut-door', file: 'tutorial/door.svg', x: 445, y: 740, width: 330 },
  clue: { key: 'dt-tut-clue', file: 'tutorial/hand-print.svg', x: 462, y: 898, width: 135 },
  suspect: {
    key: 'dt-tut-stickman',
    file: 'tutorial/stickman-smiling.svg',
    caughtKey: 'dt-tut-stickman-caught',
    caughtFile: 'tutorial/stickman-caught.svg',
    minX: 1230,
    maxX: 1430,
    y: 905,
    height: 390,
    time: 2600,
  },
  suspectSign: {
    key: 'dt-tut-suspect-sign',
    file: 'tutorial/stickman-sign.svg',
    x: 1745,
    y: 945,
    width: 440,
    /** Height / width of the image. */
    aspect: 252 / 488,
    hole: { x: 191 / 488, y: 118 / 252 },
    /** How tall the stickman is on the sign. */
    figureHeight: 125,
  },
  heading: { 1: 'Zoek de aanwijzingen', 2: 'Vang de verdachten' } as Record<Player, string>,
  /** Where the middle of each step pill would like to be. */
  stepX: { 1: 445, 2: 1445 } as Record<Player, number>,
  steps: {
    search: { number: '1/2', text: 'Zoek de aanwijzing', icon: 'move' },
    note: { number: '2/2', text: 'Klik op de knop om de aanwijzing te noteren', icon: 'button' },
    goTo: { number: '1/2', text: 'Ga naar de verdachte', icon: 'move' },
    catch: { number: '2/2', text: 'Klik op de knop om de verdachte te vangen', icon: 'button' },
  } satisfies Record<string, StepContent>,
  /**
   * When player 1 doesn't find the clue: after `delay` ms it lights up (`blinks` times,
   * each `time` ms up and down, with a white glow of `glowSize` px), then again every `every` ms.
   */
  hint: { delay: 6000, every: 4500, time: 450, blinks: 2, glowSize: 130 },
  /** After both are done, this long (ms) before the intro goes and the countdown starts. */
  doneDelay: 900,
};
/**
 * After the tutorial: "Hou je klaar!", then 3, 2, 1 in the middle of the screen,
 * then "Start!" and the game starts. Times in ms.
 */
const COUNTDOWN = { text: 'Hou je klaar!', numbers: ['3', '2', '1'], go: 'Start!', y: 600, readyTime: 1300, numberTime: 850 };
const FONT = 'Oswald';

/** What is in the open book at the end: four mystery books to read next (see bookRecommendations.ts). */
const BOOK_PAGES: BookPages = {
  title: 'Missie geslaagd, speurneuzen!',
  subtitle: 'Zin in nog meer mysteries?\nDeze boeken nemen jullie mee.',
  stamp: 'mysterie',
  // Taller than the others: the notes sticking out at the top.
  book: { file: `${PATH}background/book-open.svg`, fileWidth: 2086, fileHeight: 1508, offsetY: 43 },
  books: recommendations.mysterie,
};

/** Draw order (higher = on top). */
// The net and magnifying glass are in front of the cards.
const DEPTH = {
  background: 0,
  /** The split screen of the tutorial. */
  backdrop: 1,
  bookcase: 2,
  clue: 3,
  suspect: 4,
  content: 5,
  tools: 6,
  caught: 7,
  backButton: 10,
  overlay: 20,
  notebook: 21,
  message: 25,
  cursorTool: 30,
};

// ---------------------------------------------------------------------------
// The game
// ---------------------------------------------------------------------------

/** The two bookcases: center and height on screen. */
const BOOKCASES = [
  { key: 'dt-case-l', file: 'background/boekenkast-L.svg', x: 546, y: 612, height: 1063 },
  { key: 'dt-case-r', file: 'background/boekenkast-R.svg', x: 1388, y: 612, height: 1063 },
];

type ClueId = 'footprints' | 'cloth' | 'moustache';

/** The clues: where they are hidden (center, width on screen) and their line in the notebook. */
const CLUES: { id: ClueId; key: string; file: string; x: number; y: number; width: number; tipKey: string; tipFile: string }[] = [
  { id: 'cloth', key: 'dt-clue-cloth', file: 'clues/stukje-textiel.svg', x: 738, y: 160, width: 185, tipKey: 'dt-tip-cloth', tipFile: 'clues/stof-tip.svg' },
  { id: 'footprints', key: 'dt-clue-footprints', file: 'clues/voetstappen.svg', x: 1490, y: 1200, width: 430, tipKey: 'dt-tip-footprints', tipFile: 'clues/voetafdruk-tip.svg' },
  { id: 'moustache', key: 'dt-clue-moustache', file: 'clues/kamensnorwax.svg', x: 1580, y: 726, width: 165, tipKey: 'dt-tip-moustache', tipFile: 'clues/snor-tip.svg' },
];

/**
 * Clues are hidden: they only show under the magnifying glass.
 * reveal = how close (px from the clue's edge) it is fully visible / not visible at all.
 * distance = glass this close: it grows a little and a click finds it.
 */
const CLUE_HOVER = { distance: 20, grow: 1.15, reveal: { full: 30, none: 160 } };

/**
 * The suspects. `quote` = shown when he is pointed out (no quote yet = only "FOUT!").
 * `clues` = which clues fit him (for later); the thief fits all three.
 */
const SUSPECTS: {
  key: string;
  file: string;
  height: number;
  thief?: boolean;
  quote?: string;
  clues: Record<ClueId, boolean>;
}[] = [
  { key: 'dt-moriarty', file: 'characters/professor-moriarty.svg', height: 568, clues: { footprints: true, cloth: false, moustache: false } },
  { key: 'dt-wolf', file: 'characters/wolf.svg', height: 490, quote: 'quotes/quote-wolf.svg', clues: { footprints: false, cloth: false, moustache: false } },
  { key: 'dt-bowler', file: 'characters/man-bolhoed.svg', height: 545, thief: true, quote: 'quotes/quote-grondijs.svg', clues: { footprints: true, cloth: true, moustache: true } },
  { key: 'dt-hook', file: 'characters/kapitein-haak.svg', height: 545, quote: 'quotes/quote-haak.svg', clues: { footprints: true, cloth: false, moustache: true } },
];

/**
 * Wrong suspect: "FOUT!" next to his head and his quote over his legs.
 * Positions are fractions of the suspect's height, from his top / center.
 */
const WRONG = { foutWidth: 200, foutX: 0.18, foutY: 0.02, quoteWidth: 470, quoteY: 0.72, time: 3000 };

/**
 * Accusation with two players: both have to click the same suspect. A player's choice shows as
 * their hand (pointing down) above that suspect's head: height, how far left (player 1) or
 * right (player 2) of the middle, and how far above the head (game pixels).
 */
const CHOICE_HAND = { height: 90, dx: 34, aboveHead: 55 };

/** The end: the thief big on the left with his quote, the "Proficiat!" sign on the right. */
const ENDING = {
  thief: { x: 380, y: 1160, height: 930 },
  quote: { x: 840, y: 280, width: 610 },
  sign: { key: 'dt-sign-proficiat', file: 'signs/sign-proficiat.svg', x: 1410, bottomY: GAME_HEIGHT + 60, width: 780 },
  /** Time before the thief drops the book (ms): long enough to read his quote and the sign. */
  bookDelay: 5500,
};

/**
 * Suspects in the library (search). Each time one appears, he does one of these:
 * walk in front of the bookcases, walk behind them, walk diagonally from the
 * back to the front, or peek out next to a bookcase.
 * front/back = feet line and height on screen; time = to cross the screen (ms).
 */
const WALK = {
  front: { y: 1270, height: 680 },
  back: { y: 1150, height: 620 },
  time: 8000,
  /** Now and then one hurries past, to make it extra hard: chance (0..1) and its time (ms). */
  fastChance: 0.25,
  fastTime: 2600,
  peekTime: 1800,
  pause: 1300,
};
/**
 * Caught suspects go on the "Verdachten" sign on the right (player 2's side). It is folded
 * away (only the label sticks out) and folds out each time someone is caught.
 * Fractions are of the sign image (651 x 852).
 */
const SUSPECT_SIGN = {
  key: 'dt-sign-suspects',
  file: 'signs/verdachtes-sign.svg',
  width: 651,
  height: 852,
  /**
   * Left edge of the sign image on screen when open (its arm sticks out off the right edge
   * of the screen), its top, and its size.
   * foldedOffset = how far it slides further right when folded away (fraction of its width).
   */
  x: 1566,
  y: 110,
  scale: 0.84,
  foldedOffset: 0.54,
  /** How long it stays open after a catch (ms). */
  openTime: 1800,
  /** The silhouettes: center of each slot, its height, and the board colour behind them. */
  slots: {
    'dt-hook': { x: 0.343, y: 0.19 },
    'dt-wolf': { x: 0.343, y: 0.387 },
    'dt-moriarty': { x: 0.343, y: 0.594 },
    'dt-bowler': { x: 0.343, y: 0.81 },
  } as Record<string, { x: number; y: number }>,
  slotWidth: 0.29,
  slotHeight: 0.2,
  board: 0x743e21,
};

/** Notebook (search): small in the corner, or big in front. Fractions are of the notebook image. */
const NOTEBOOK = {
  key: 'dt-notebook',
  file: 'signs/notitieboekje.svg',
  width: 578,
  height: 860,
  /**
   * In the bottom left corner (player 1's side): only the top shows. When a clue is found
   * it comes up a bit, to the new line.
   */
  corner: { x: 292, y: 1356, scale: 0.83, angle: 3 },
  /** How much of the notebook shows below the new line when it comes up (px). */
  upMargin: 120,
  /** Centers of the three slots and the width of a clue line. */
  slots: [0.38, 0.61, 0.83].map((y) => ({ x: 0.56, y })),
  tipWidth: 0.62,
  /** The "0/3" in the image, covered and replaced by the real count. */
  counter: { x: 0.835, y: 0.19, width: 0.13, height: 0.05 },
  paper: 0xe8d5cc,
};

/** Explanation cards that show once during the search (on a stick, from the bottom). */
const SEARCH_CARDS = {
  p1: { key: 'dt-card-p1-clue', file: 'tutorial/speler1-stap2.svg', x: 300, scale: 0.85 },
  p2: { key: 'dt-card-p2-catch', file: 'tutorial/speler2-stap2.svg', x: 830, scale: 0.85 },
};
/** A search card goes away after this long (ms), or when the player does it. */
const SEARCH_CARD_TIME = 5000;

/** Accusation: the suspects in a row (x = center, feet at y). */
const LINEUP = { xs: [239, 632, 1133, 1604], y: 990 };
/** The sign hangs from the top: its post is partly above the screen. */
const ACCUSE_SIGN = { key: 'dt-sign2', file: 'signs/sign2.svg', y: -235, scale: 0.9 };
const NOTEBOOK_ROW = { key: 'dt-notebook-row', file: 'signs/notitieboek-horizontaal.svg', y: 1059, width: 1818 };

/** The tools as cursors: width on screen, and the point (fraction of the image) that is the cursor. */
const GLASS_TOOL = { width: 340, originX: 0.36, originY: 0.33 };
const NET_TOOL = { width: 380, originX: 0.55, originY: 0.28 };
/**
 * The "speler 1 / 2" labels next to the tools (see playerLabel.ts): where their middle
 * is from the tool's point. Glass: below the lens, left of the handle. Net: below the
 * hoop, right of the handle.
 */
const TOOL_LABEL = { glass: { x: -70, y: 160 }, net: { x: 110, y: 170 } };

type State =
  | 'title'
  | 'titleReady'
  | 'busy'
  | 'intro'
  | 'tutorial'
  | 'search'
  | 'accuse'
  | 'done';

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

interface ClueState {
  def: (typeof CLUES)[number];
  image: GameObjects.Image;
  found: boolean;
}

interface SuspectState {
  def: (typeof SUSPECTS)[number];
  image: GameObjects.Image;
  caught: boolean;
  walk?: Tweens.Tween;
  /** Search: is he behind a bookcase right now (then a click on the bookcase doesn't catch him)? */
  behind?: boolean;
}

export class DetectiveScene extends Scene {
  /** The back button (top left), to press it when the end book is left alone. */
  private backButton?: GameObjects.Image;
  private state: State = 'title';
  private letters: { image: GameObjects.Image; svgX: number; svgY: number }[] = [];
  private net?: GameObjects.Image;
  private glass?: GameObjects.Image;
  private pointers!: PlayerPointers;
  /** Everything of the title and intro, to clear away when the game starts. */
  private introObjects: GameObjects.GameObject[] = [];

  // Game
  private glassTool?: GameObjects.Image;
  private netTool?: GameObjects.Image;
  private glassLabel?: GameObjects.Image;
  private netLabel?: GameObjects.Image;
  private overlay?: GameObjects.Rectangle;
  private searchObjects: GameObjects.GameObject[] = [];
  private clues: ClueState[] = [];
  private suspects: SuspectState[] = [];
  private walkQueue: SuspectState[] = [];
  private walking?: SuspectState;
  private notebook?: GameObjects.Container;
  /** The clue under the magnifying glass (search). */
  private hoverClue?: ClueState;
  /**
   * A found clue is going into the notebook: player 1 waits until it is in, but
   * player 2 can go on catching suspects in the meantime.
   */
  private notebookBusy = false;
  /** Search cards: shown once each; the one that is up now. */
  private seenSearchCard = { p1: false, p2: false };
  private searchCard: Partial<Record<'p1' | 'p2', GameObjects.Image>> = {};
  private notebookCount?: GameObjects.Text;
  private foundCount = 0;
  private caughtCount = 0;
  /** The "Verdachtes" sign (search) and the timer that folds it away again. */
  private suspectSign?: GameObjects.Container;
  private foldTimer?: Phaser.Time.TimerEvent;
  /** Accusation: the check/cross marks on the horizontal notebook (live, for the suspect under the glass). */
  /** Accusation: the sign and notebook, and the "FOUT!" + quote of a wrong suspect. */
  private accuseObjects: GameObjects.Image[] = [];
  private wrongObjects: GameObjects.Image[] = [];
  /** Accusation with two players: who chose which suspect, and their hand above it. */
  private accuseChoice: Partial<Record<1 | 2, SuspectState>> = {};
  private choiceHands: Partial<Record<1 | 2, GameObjects.Container>> = {};
  private practice?: Practice;
  /** The tutorial: the split screen, the sign and the step pills. */
  private introBackdrop?: GameObjects.Graphics;
  private introSign?: GameObjects.Image;
  private stepPills?: Record<Player, StepPill>;

  constructor() {
    super('DetectiveScene');
  }

  preload() {
    for (const sound of Object.values(SOUND)) this.load.audio(sound.key, PATH + sound.file);
    this.load.image('dt-background', PATH + 'background/background.png');
    this.load.svg('dt-net', PATH + 'controllers/net.svg', { scale: RENDER_SCALE });
    this.load.svg('dt-glass', PATH + 'controllers/vergrootglas.svg', { scale: RENDER_SCALE });
    this.load.image('dt-label-p1', 'assets/general/player1.png');
    this.load.image('dt-label-p2', 'assets/general/player2.png');
    this.load.svg(INTRO_SIGN.key, PATH + INTRO_SIGN.file, { scale: RENDER_SCALE });
    const P = PRACTICE;
    for (const [key, file] of [
      [P.door.key, P.door.file],
      [P.clue.key, P.clue.file],
      [P.suspect.key, P.suspect.file],
      [P.suspect.caughtKey, P.suspect.caughtFile],
      [P.suspectSign.key, P.suspectSign.file],
    ]) {
      this.load.svg(key, PATH + file, { scale: RENDER_SCALE });
    }
    preloadTutorial(this);
    // Loaded as text: split into one image per letter (see svgParts.ts).
    this.load.text('dt-title', PATH + 'background/detective.svg');
    // Shared with the geschiedenis game.
    this.load.image('dt-back', 'assets/general/back-button.png');
    PlayerPointers.preload(this);
    preloadMusic(this, 'detective');
    preloadEndSound(this);

    // Game
    const svg = (key: string, file: string) => this.load.svg(key, PATH + file, { scale: RENDER_SCALE });
    BOOKCASES.forEach((c) => svg(c.key, c.file));
    CLUES.forEach((c) => {
      svg(c.key, c.file);
      svg(c.tipKey, c.tipFile);
    });
    SUSPECTS.forEach((c) => svg(c.key, c.file));
    svg(NOTEBOOK.key, NOTEBOOK.file);
    svg(SUSPECT_SIGN.key, SUSPECT_SIGN.file);
    Object.values(SEARCH_CARDS).forEach((c) => svg(c.key, c.file));
    svg(NOTEBOOK_ROW.key, NOTEBOOK_ROW.file);
    svg(ACCUSE_SIGN.key, ACCUSE_SIGN.file);
    svg('dt-fout', 'signs/fout.svg');
    svg(ENDING.sign.key, ENDING.sign.file);
    SUSPECTS.forEach((c) => c.quote && svg(quoteKey(c.key), c.quote));
    // The stolen book (the same as in the menu).
    this.load.svg('dt-stolen-book', PATH + 'background/detectieve-boek.svg', { width: 600 * RENDER_SCALE });
    // The open book at the end, with the recommendations.
    preloadBookPages(this, BOOK_PAGES);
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

    this.state = 'title';
    this.letters = [];
    this.net = undefined;
    this.glass = undefined;
    this.introObjects = [];
    this.glassTool = undefined;
    this.netTool = undefined;
    this.glassLabel = undefined;
    this.netLabel = undefined;
    this.overlay = undefined;
    this.searchObjects = [];
    this.clues = [];
    this.suspects = [];
    this.walkQueue = [];
    this.walking = undefined;
    this.notebook = undefined;
    this.notebookCount = undefined;
    this.foundCount = 0;
    this.caughtCount = 0;
    this.suspectSign = undefined;
    this.foldTimer = undefined;
    this.accuseObjects = [];
    this.wrongObjects = [];
    this.accuseChoice = {};
    this.choiceHands = {};
    this.hoverClue = undefined;
    this.notebookBusy = false;
    this.seenSearchCard = { p1: false, p2: false };
    this.searchCard = {};
    this.practice = undefined;
    this.introBackdrop = undefined;
    this.introSign = undefined;
    this.stepPills = undefined;

    this.add.image(0, 0, 'dt-background').setOrigin(0).setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setDepth(DEPTH.background);

    // The players' hands as the cursor.
    this.pointers = new PlayerPointers(this);
    this.pointers.show();
    // Title and explanation: both players' hands (player 1 controller, player 2 mouse).
    inputManager.setSplit(this);

    this.addBackButton();

    this.input.on('pointerup', this.pressButton, this);
    // Clicks with player and position (net throws), from the input manager.
    inputManager.on('select', this.onSelect, this);
    this.events.once('shutdown', () => {
      this.input.off('pointerup', this.pressButton, this);
      inputManager.off('select', this.onSelect, this);
    });

    void this.showTitle();
  }

  /** "The button" (mouse click for now, ESP32 button later). */
  private pressButton() {
    // Not before the controllers are calibrated.
    if (this.state === 'titleReady' && !inputManager.cursorsHidden()) this.showIntro();
  }

  private addBackButton() {
    const button = this.add
      .image(110, 84, 'dt-back')
      .setScale(95 / 335)
      .setDepth(DEPTH.backButton)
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
    this.backButton = button;
    popIn(this, button, { delay: 300 });
  }

  // ---------------------------------------------------------------------------
  // Title
  // ---------------------------------------------------------------------------

  private async showTitle() {
    const [title] = await Promise.all([
      loadSvgParts(this, this.cache.text.get('dt-title'), 'dt-title', RENDER_SCALE),
      // The fonts of the tutorial text and the countdown, so they are ready in time.
      loadTutorialFont(),
      document.fonts.load(`700 150px ${FONT}`),
    ]);
    // The player may have left the scene while the letters were being prepared.
    if ((!this.sys.isActive() && !this.sys.isPaused()) || this.state !== 'title') return;

    // Letters fall in one by one, like puppets on a string.
    this.letters = title.parts.map((part, i) => {
      const image = this.add
        .image(this.titleX(part.x, TITLE_BIG), this.titleY(part.y, TITLE_BIG), part.key)
        .setScale(TITLE_BIG.scale / RENDER_SCALE)
        .setDepth(DEPTH.content);
      dropIn(this, image, { delay: 200 + i * TITLE_LETTER_DELAY, distance: 900 });
      return { image, svgX: part.x, svgY: part.y };
    });

    // Then the tools come in. They stay for the intro.
    const toolsDelay = 400 + this.letters.length * TITLE_LETTER_DELAY;
    const { net: n, glass: g } = TOOL_SPOTS.title;
    this.net = this.add.image(n.x, n.y, 'dt-net').setDepth(DEPTH.tools);
    this.net.setScale(n.width / this.net.width);
    this.glass = this.add.image(g.x, g.y, 'dt-glass').setDepth(DEPTH.tools);
    this.glass.setScale(g.width / this.glass.width);
    const net = this.net;
    const glass = this.glass;
    slideIn(this, net, 'left', { delay: toolsDelay, sway: false, onComplete: () => this.netSwish(net) });
    slideIn(this, glass, 'right', { delay: toolsDelay + 150, sway: false, onComplete: () => this.glassCircle(glass) });

    this.time.delayedCall(toolsDelay + 600, () => {
      if (this.state === 'title') this.state = 'titleReady';
    });
    // Only on to the explanation once the controllers are calibrated (in the holder, see startRecenter).
    this.time.delayedCall(TITLE_TIME, () => {
      inputManager.whenCalibrated(this, () => {
        if (this.state === 'titleReady') this.showIntro();
      });
    });
  }

  private titleX(svgX: number, at: { x: number; scale: number }) {
    return at.x + (svgX - TITLE_SVG_CENTER.x) * at.scale;
  }

  private titleY(svgY: number, at: { y: number; scale: number }) {
    return at.y + (svgY - TITLE_SVG_CENTER.y) * at.scale;
  }

  // ---------------------------------------------------------------------------
  // Intro
  // ---------------------------------------------------------------------------

  private showIntro() {
    this.state = 'busy';

    // The title goes down, letter by letter.
    const letters = this.letters;
    this.letters = [];
    letters.forEach(({ image }, i) => sinkOut(this, image, { delay: i * 30, onComplete: () => image.destroy() }));

    // The tools don't leave: they move to their player's card.
    this.moveTool(this.net, TOOL_SPOTS.intro.net, (net) => this.netSwish(net));
    this.moveTool(this.glass, TOOL_SPOTS.intro.glass, (glass) => this.glassCircle(glass));

    // The screen splits in two: player 1 on the blue half, player 2 on the pink half.
    this.introBackdrop = addSplitBackdrop(this, DEPTH.backdrop);

    // The "Help!" sign comes down from the top once and hangs still (its post stays off the screen).
    const sign = this.add
      .image(INTRO_SIGN.x, INTRO_SIGN.y - 600, INTRO_SIGN.key)
      .setOrigin(0.5, 0)
      .setScale(INTRO_SIGN.scale / RENDER_SCALE)
      .setAngle(INTRO_SIGN.angle)
      .setDepth(DEPTH.content);
    this.tweens.add({ targets: sign, y: INTRO_SIGN.y, delay: 300, duration: 800, ease: 'Cubic.Out' });
    this.introSign = sign;

    // Per player: the "speler" label with what they do at the top, and the step pill coming up at the bottom.
    const makePill = (player: Player) => {
      const delay = (player - 1) * 150;
      this.introObjects.push(addTutorialHeader(this, player, PRACTICE.heading[player], DEPTH.content, 550 + delay));
      const first = player === 1 ? PRACTICE.steps.search : PRACTICE.steps.goTo;
      const pill = new StepPill(this, player, PRACTICE.stepX[player], first, DEPTH.content, 650 + delay);
      this.introObjects.push(pill.container);
      return pill;
    };
    this.stepPills = { 1: makePill(1), 2: makePill(2) };

    // Player 1's door pops up; the suspect sign glides in calmly from the right (its stick off the screen).
    const D = PRACTICE.door;
    const door = this.add.image(D.x, D.y, D.key).setDepth(DEPTH.content - 0.2);
    door.setScale(D.width / door.width);
    popIn(this, door, { delay: 700 });
    const G = PRACTICE.suspectSign;
    const suspectSign = this.add.image(G.x, G.y, G.key).setDepth(DEPTH.content);
    suspectSign.setScale(G.width / suspectSign.width);
    // Starts off the screen (not only once the tween starts, after its delay).
    suspectSign.setX(GAME_WIDTH + suspectSign.displayWidth);
    this.tweens.add({ targets: suspectSign, x: G.x, delay: 850, duration: 600, ease: 'Cubic.Out' });
    this.introObjects.push(door, suspectSign);

    // When everything is in: the mini tutorial.
    this.time.delayedCall(1400, () => {
      if (this.state === 'busy') this.startTutorial();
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
    this.stopCircle(tool);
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

  /** The net swishes back and forth, as if catching something. */
  private netSwish(net: GameObjects.Image) {
    this.tweens.add({ targets: net, angle: { from: -12, to: 14 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  /** The magnifying glass moves around in small circles, searching. */
  private glassCircle(glass: GameObjects.Image) {
    this.stopCircle(glass);
    const cx = glass.x;
    const cy = glass.y;
    const radius = 28;
    const circle = this.tweens.addCounter({
      from: 0,
      to: Math.PI * 2,
      duration: 1800,
      repeat: -1,
      onUpdate: (t) => {
        const a = t.getValue() ?? 0;
        // Starts at its spot (a = 0) and goes round from there.
        glass.setPosition(cx + Math.cos(a) * radius - radius, cy + Math.sin(a) * radius);
      },
    });
    glass.setData('circle', circle);
    glass.once('destroy', () => circle.remove());
  }

  private stopCircle(tool: GameObjects.Image) {
    (tool.getData('circle') as Tweens.Tween | undefined)?.remove();
    tool.setData('circle', undefined);
  }

  // ---------------------------------------------------------------------------
  // Mini tutorial
  // ---------------------------------------------------------------------------

  /**
   * The glass and net next to the cards become the cursors, and each player tries
   * their job once: player 1 finds a hidden clue with the glass (and presses the
   * button), player 2 catches a suspect that walks to and fro with the net.
   */
  private startTutorial() {
    this.state = 'tutorial';
    // During the tutorial each player stays on their own half of the screen.
    inputManager.setHalves(this);

    // The tools of the title take over from the hands, right where they are.
    const glassAt = { x: this.glass?.x ?? TOOL_SPOTS.intro.glass.x, y: this.glass?.y ?? TOOL_SPOTS.intro.glass.y };
    for (const tool of [this.glass, this.net]) {
      if (!tool) continue;
      this.stopCircle(tool);
      this.tweens.killTweensOf(tool);
      tool.destroy();
    }
    this.glass = undefined;
    this.net = undefined;
    // On the keyboard, player 1's pointer starts at the glass.
    inputManager.setKeyboardCursor(glassAt);
    this.addCursorTools();
    for (const tool of [this.glassTool, this.netTool, this.glassLabel, this.netLabel]) if (tool) popIn(this, tool, { duration: 350 });

    // Player 1: a hand print on the door, hidden until the glass comes near (like the clues in the game).
    const C = PRACTICE.clue;
    const clue = this.add.image(C.x, C.y, C.key).setDepth(DEPTH.content - 0.1);
    clue.setScale(C.width / clue.width);
    clue.setData('scale', clue.scale).setData('bounds', clue.getBounds()).setAlpha(0);

    // Player 2: a stickman that walks to and fro.
    const S = PRACTICE.suspect;
    const suspect = this.add.image(S.minX, S.y, S.key).setOrigin(0.5, 1).setDepth(DEPTH.content + 0.2);
    suspect.setScale(S.height / suspect.height);
    popIn(this, suspect, { delay: 300 });
    const walk = this.tweens.add({
      targets: suspect,
      x: S.maxX,
      duration: S.time,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut',
    });
    const bounce = this.tweens.add({ targets: suspect, angle: { from: -3, to: 3 }, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    // A soft white glow under the clue, for when it lights up (see flashClue).
    const H = PRACTICE.hint;
    const glow = this.add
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
    this.time.delayedCall(H.delay, () => this.flashClue(practice));
  }

  /** Tutorial, every frame: the clue shows as the glass comes near, and grows when the glass is on it. */
  private practiceClue(glass: { x: number; y: number }) {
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
    if (hover) this.playSparkle();
    // Found it: on to step 2 (press the button).
    if (hover && !practice.found.p1) {
      practice.found.p1 = true;
      this.stepPills?.[1].set(PRACTICE.steps.note);
    }
    const base = clue.getData('scale') as number;
    this.tweens.killTweensOf(clue);
    this.tweens.add({ targets: clue, scale: hover ? base * CLUE_HOVER.grow : base, duration: 180, ease: 'Sine.Out' });
  }

  /** Tutorial, every frame: player 2's net on the stickman is step 2 (press the button). */
  private practiceNet(net: { x: number; y: number }) {
    const practice = this.practice;
    if (!practice || practice.found.p2 || !practice.suspect.getBounds().contains(net.x, net.y)) return;
    practice.found.p2 = true;
    this.stepPills?.[2].set(PRACTICE.steps.catch);
    // Spotted: he stands still and looks shocked, waiting to be caught.
    practice.walk.stop();
    practice.bounce.stop();
    practice.suspect.setAngle(0).setTexture(PRACTICE.suspect.caughtKey);
    this.tweens.add({ targets: practice.suspect, y: practice.suspect.y - 25, duration: 150, yoyo: true, ease: 'Quad.Out' });
  }

  /**
   * A click in the tutorial. Player 1's button on the clue finds it; player 2's
   * net on the suspect catches him.
   */
  private practiceSelect(isPlayer1: boolean) {
    const practice = this.practice;
    if (!practice) return;

    if (isPlayer1 && practice.hover && !practice.done.p1) {
      practice.done.p1 = true;
      practice.found.p1 = true;
      practice.hover = false;
      practice.shine = 0;
      this.tweens.add({ targets: practice.glow, alpha: 0, duration: 200 });
      const { clue } = practice;
      this.tweens.killTweensOf(clue);
      clue.setAlpha(1);
      this.tweens.add({ targets: clue, scale: (clue.getData('scale') as number) * 1.3, duration: 200, yoyo: true, ease: 'Sine.Out' });
      this.stepPills?.[1].set(STEP_DONE);
      practice.checks.push(addCheck(this, clue.x + 100, clue.y - 100, 1, DEPTH.content + 0.5));
      this.checkPracticeDone();
      return;
    }
    if (isPlayer1) return;

    this.throwNet();
    const net = this.netPoint();
    const { suspect } = practice;
    if (practice.done.p2 || !suspect.getBounds().contains(net.x, net.y)) return;
    practice.done.p2 = true;
    this.playSound('catch');
    practice.found.p2 = true;
    practice.walk.stop();
    practice.bounce.stop();
    this.stepPills?.[2].set(STEP_DONE);

    // Caught: he looks surprised, jumps, and goes onto the sign, over his silhouette.
    // (Stop the little jump from being spotted, so he jumps from his feet.)
    this.tweens.killTweensOf(suspect);
    suspect.setAngle(0).setY(PRACTICE.suspect.y).setTexture(PRACTICE.suspect.caughtKey);
    const G = PRACTICE.suspectSign;
    const holeX = G.x + (G.hole.x - 0.5) * G.width;
    const holeY = G.y + (G.hole.y - 0.5) * G.width * G.aspect;
    this.tweens.add({ targets: suspect, y: suspect.y - 40, duration: 180, yoyo: true, ease: 'Quad.Out' });
    this.tweens.add({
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
        practice.checks.push(addCheck(this, holeX + 150, G.y - 110, 2, DEPTH.content + 0.5));
        this.checkPracticeDone();
      },
    });
  }

  /** Both tried it: after a moment the intro goes and the countdown starts. */
  private checkPracticeDone() {
    const practice = this.practice;
    if (!practice || !practice.done.p1 || !practice.done.p2) return;
    this.time.delayedCall(PRACTICE.doneDelay, () => {
      if (this.state === 'tutorial') this.startGame();
    });
  }

  /**
   * Hint for player 1: the hidden clue lights up a few times (with a white glow),
   * then again a while later, until it's found. practiceClue draws it.
   */
  private flashClue(practice: Practice) {
    if (this.practice !== practice || practice.done.p1) return;
    const H = PRACTICE.hint;
    this.tweens.addCounter({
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
        this.time.delayedCall(H.every, () => this.flashClue(practice));
      },
    });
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
          .setDepth(DEPTH.message)
          .setShadow(0, 6, 'rgba(3, 49, 78, 0.6)', 12)
          .setAngle([-4, 3, -2, 4, -3][i % 5]);
        // Pops up, stays a moment, then grows a little and fades away.
        this.tweens.add({ targets: text, scale: { from: 0.3, to: 1 }, duration: 350, ease: 'Back.Out' });
        this.tweens.add({ targets: text, alpha: 0, scale: 1.3, delay: time - 250, duration: 250, onComplete: () => text.destroy() });
      });
      delay += time;
    });
  }

  // ---------------------------------------------------------------------------
  // Start: clear the intro, build the library
  // ---------------------------------------------------------------------------

  private startGame() {
    this.state = 'busy';
    // The tutorial is over: the whole screen for both again.
    inputManager.setHalves(null);

    // The intro goes: the sign back up, the split screen fades, the step pills and the rest down, tools away.
    const sign = this.introSign;
    this.introSign = undefined;
    if (sign) this.tweens.add({ targets: sign, y: sign.y - 700, duration: 600, ease: 'Back.In', onComplete: () => sign.destroy() });
    const backdrop = this.introBackdrop;
    this.introBackdrop = undefined;
    if (backdrop) this.tweens.add({ targets: backdrop, alpha: 0, duration: 500, onComplete: () => backdrop.destroy() });
    this.stepPills?.[1].retire();
    this.stepPills?.[2].retire();
    this.stepPills = undefined;
    const leaving: GameObjects.GameObject[] = [...this.letters.map((l) => l.image), ...this.introObjects];
    leaving.forEach((o, i) => sinkOut(this, o as GameObjects.Image, { delay: i * 25, onComplete: () => o.destroy() }));
    for (const tool of [this.glass, this.net]) {
      if (!tool) continue;
      this.stopCircle(tool);
      this.tweens.killTweensOf(tool);
      this.tweens.add({ targets: tool, alpha: 0, scale: tool.scale * 0.6, duration: 300, onComplete: () => tool.destroy() });
    }
    this.letters = [];
    this.introObjects = [];
    this.removePractice();

    // Hou je klaar, 3, 2, 1, start: then the library.
    this.time.delayedCall(700, () => this.countdown(() => {
      // The countdown is over: the tutorial music makes way for the main theme.
      playMusic(this, 'detective');
      this.buildSearch();
    }));
  }

  /** The tools follow the players: glass = player 1 (controller), net = player 2 (mouse). */
  private addCursorTools() {
    // Already there since the tutorial.
    if (this.glassTool) return;
    this.glassTool = this.add.image(0, 0, 'dt-glass').setOrigin(GLASS_TOOL.originX, GLASS_TOOL.originY).setDepth(DEPTH.cursorTool);
    this.glassTool.setScale(GLASS_TOOL.width / this.glassTool.width);
    this.netTool = this.add.image(0, 0, 'dt-net').setOrigin(NET_TOOL.originX, NET_TOOL.originY).setDepth(DEPTH.cursorTool);
    this.netTool.setScale(NET_TOOL.width / this.netTool.width);
    this.glassLabel = addPlayerLabel(this, 'dt-label-p1').setDepth(DEPTH.cursorTool);
    this.netLabel = addPlayerLabel(this, 'dt-label-p2').setDepth(DEPTH.cursorTool);
    // Not drawn while the players point at the circle to calibrate.
    hideWhileCalibrating(this.glassTool, this.netTool, this.glassLabel, this.netLabel);

    // The tools are the cursors now, not the hands.
    this.pointers.hide();
    this.input.setDefaultCursor('none');
  }

  /**
   * Player 1's own pointer (controller or keyboard). Never the mouse: without a controller
   * the glass stays where it is until player 1 moves it (like the bucket in Avontuur).
   */
  private glassPoint(): { x: number; y: number } {
    return inputManager.getPlayerCursor(1);
  }

  private netPoint(): { x: number; y: number } {
    return inputManager.getPlayerCursor(2);
  }

  /** Put a "speler 1 / 2" label next to its tool (it stays on screen, see playerLabel.ts). */
  private placeLabel(label: GameObjects.Image | undefined, tool: { x: number; y: number }, offset: { x: number; y: number }) {
    if (!label) return;
    const at = playerLabelOffset(tool, offset);
    label.setPosition(tool.x + at.x, tool.y + at.y);
  }

  private buildSearch() {
    for (const c of BOOKCASES) {
      const image = this.add.image(c.x, c.y, c.key).setDepth(DEPTH.bookcase);
      image.setScale(c.height / image.height);
      riseIn(this, image, { distance: 900, sway: false, overshoot: false });
      this.searchObjects.push(image);
    }

    // Clues: hidden until the magnifying glass is on them.
    this.clues = CLUES.map((def) => {
      const image = this.add.image(def.x, def.y, def.key).setDepth(DEPTH.clue);
      image.setScale(def.width / image.width);
      // Remember the normal size and spot (the clue grows a bit under the glass).
      image.setData('scale', image.scale).setData('bounds', image.getBounds());
      // Hidden until the magnifying glass comes near.
      image.setAlpha(0);
      this.searchObjects.push(image);
      return { def, image, found: false };
    });

    // Suspects: walk through the library in a random order, one at a time.
    this.suspects = PMath.RND.shuffle(SUSPECTS.slice()).map((def) => {
      const image = this.add.image(-1000, WALK.front.y, def.key).setOrigin(0.5, 1).setDepth(DEPTH.suspect).setVisible(false);
      image.setScale(WALK.front.height / image.height);
      return { def, image, caught: false };
    });
    this.walkQueue = this.suspects.slice();

    this.addNotebook();
    this.addSuspectSign();
    this.addCursorTools();

    this.time.delayedCall(1000, () => {
      this.state = 'search';
      this.time.delayedCall(800, () => this.walkNext());
    });
  }

  // ---------------------------------------------------------------------------
  // Every frame
  // ---------------------------------------------------------------------------

  update() {
    if (!this.glassTool || !this.netTool) return;
    const glass = this.glassPoint();
    const net = this.netPoint();
    // In the tutorial, show each tool for its player's step until both players are active.
    const practiceGlass = this.state === 'tutorial' && !!this.practice && !this.practice.done.p1;
    const hasPlayer1 = inputManager.getMode() === 'tilt';
    const showGlass = hasPlayer1 || practiceGlass;
    const showNet = hasPlayer1 || !practiceGlass;
    this.glassTool.setPosition(glass.x, glass.y).setVisible(showGlass);
    this.netTool.setPosition(net.x, net.y).setVisible(showNet);
    this.placeLabel(this.glassLabel, glass, TOOL_LABEL.glass);
    this.placeLabel(this.netLabel, net, TOOL_LABEL.net);
    this.glassLabel?.setVisible(hasPlayer1);
    this.netLabel?.setVisible(showNet);

    if (this.state === 'search' && !this.notebookBusy) this.searchClues(glass);
    else if (this.state === 'tutorial') {
      this.practiceClue(glass);
      if (showNet) this.practiceNet(net);
    }
  }

  // ---------------------------------------------------------------------------
  // Search: clues (player 1)
  // ---------------------------------------------------------------------------

  /**
   * Clues only show under the glass (fading in as it comes near). The clue right
   * under it grows a little (a click by player 1 then finds it).
   */
  private searchClues(glass: { x: number; y: number }) {
    const { full, none } = CLUE_HOVER.reveal;
    let under: ClueState | undefined;
    for (const clue of this.clues) {
      if (clue.found) continue;
      const distance = distanceToRect(glass, clue.image.getData('bounds') as Geom.Rectangle);
      clue.image.setAlpha(PMath.Clamp((none - distance) / (none - full), 0, 1));
      if (distance <= CLUE_HOVER.distance && !under) under = clue;
    }
    if (under === this.hoverClue) return;
    if (under) {
      this.showSearchCard('p1');
      this.playSparkle();
    }
    for (const clue of [this.hoverClue, under]) {
      if (!clue || clue.found) continue;
      const base = clue.image.getData('scale') as number;
      this.tweens.killTweensOf(clue.image);
      this.tweens.add({ targets: clue.image, scale: clue === under ? base * CLUE_HOVER.grow : base, duration: 180, ease: 'Sine.Out' });
    }
    this.hoverClue = under;
  }

  /** Player 1 clicks on a clue: it slides into the notebook, which comes to the front. */
  private findClue(clue: ClueState) {
    clue.found = true;
    this.hoverClue = undefined;
    this.foundCount++;
    this.notebookBusy = true;

    this.hideSearchCard('p1');

    // The notebook comes up in its corner, to the next empty line.
    const notebook = this.notebook!;
    const slot = NOTEBOOK.slots[this.foundCount - 1];
    const local = { x: (slot.x - 0.5) * NOTEBOOK.width, y: (slot.y - 0.5) * NOTEBOOK.height };
    const { scale } = NOTEBOOK.corner;
    const upY = Math.min(NOTEBOOK.corner.y, GAME_HEIGHT - NOTEBOOK.upMargin - local.y * scale);
    this.tweens.add({ targets: notebook, y: upY, angle: 0, duration: 500, ease: 'Back.Out' });

    // The clue slides into that line (with a bit of writing)...
    this.playSound('writing');
    this.tweens.killTweensOf(clue.image);
    clue.image.setDepth(DEPTH.notebook + 1);
    this.tweens.add({
      targets: clue.image,
      x: NOTEBOOK.corner.x + local.x * scale + 90,
      y: upY + local.y * scale,
      scale: (clue.image.getData('scale') as number) * 0.6,
      angle: -6,
      duration: 750,
      ease: 'Cubic.InOut',
      onComplete: () => {
        // ...and becomes the line in the notebook; the count goes up.
        this.tweens.add({ targets: clue.image, alpha: 0, duration: 200 });
        const tip = this.add.image(local.x, local.y, clue.def.tipKey);
        tip.setScale((NOTEBOOK.tipWidth * NOTEBOOK.width) / tip.width);
        notebook.add(tip);
        popIn(this, tip);
        this.notebookCount?.setText(`${this.foundCount}/3`);
      },
    });

    // Back down, and on with the game.
    this.time.delayedCall(2300, () => {
      this.tweens.add({ targets: notebook, ...NOTEBOOK.corner, duration: 500, ease: 'Cubic.InOut' });
      this.time.delayedCall(500, () => {
        this.notebookBusy = false;
        this.checkSearchDone();
      });
    });
  }

  /** An explanation card for the search, the first time only. */
  private showSearchCard(player: 'p1' | 'p2') {
    if (this.seenSearchCard[player]) return;
    this.seenSearchCard[player] = true;
    const def = SEARCH_CARDS[player];
    const card = this.add
      .image(def.x, BOTTOM_Y, def.key)
      .setOrigin(0.5, 1)
      .setScale(def.scale / RENDER_SCALE)
      .setDepth(DEPTH.notebook - 1);
    riseIn(this, card, { gentle: true });
    this.searchCard[player] = card;
    this.time.delayedCall(SEARCH_CARD_TIME, () => this.hideSearchCard(player));
  }

  private hideSearchCard(player: 'p1' | 'p2') {
    const card = this.searchCard[player];
    if (!card) return;
    this.searchCard[player] = undefined;
    sinkOut(this, card, { onComplete: () => card.destroy() });
  }

  private addNotebook() {
    const image = this.add.image(0, 0, NOTEBOOK.key);
    image.setScale(NOTEBOOK.width / image.width);
    // Cover the "0/3" in the drawing and write the real count there.
    const c = NOTEBOOK.counter;
    const cover = this.add.rectangle(
      (c.x - 0.5) * NOTEBOOK.width,
      (c.y - 0.5) * NOTEBOOK.height,
      c.width * NOTEBOOK.width,
      c.height * NOTEBOOK.height,
      NOTEBOOK.paper,
    );
    this.notebookCount = this.add
      .text(cover.x, cover.y, '0/3', {
        fontFamily: 'Georgia, serif',
        fontStyle: 'italic',
        fontSize: '28px',
        color: '#111111',
        resolution: RENDER_SCALE * 2,
      })
      .setOrigin(0.5);
    const { x, y, scale, angle } = NOTEBOOK.corner;
    this.notebook = this.add
      .container(x, y + 400, [image, cover, this.notebookCount])
      .setScale(scale)
      .setAngle(angle)
      .setDepth(DEPTH.notebook);
    this.tweens.add({ targets: this.notebook, y, delay: 500, duration: 600, ease: 'Back.Out' });
  }

  // ---------------------------------------------------------------------------
  // Search: suspects (player 2)
  // ---------------------------------------------------------------------------

  /** The next suspect shows up somewhere in the library. */
  private walkNext() {
    if (this.state !== 'search') return;
    const suspect = this.walkQueue.shift();
    if (!suspect) return;
    this.walking = suspect;
    const { image } = suspect;
    this.tweens.killTweensOf(image);
    image.setVisible(true).setAngle(0).setAlpha(1);

    this.showSearchCard('p2');
    const kind = PMath.RND.pick(['front', 'behind', 'diagonal', 'peek'] as const);
    if (kind === 'peek') this.peek(suspect);
    else this.walkAcross(suspect, kind);
  }

  /** Walk across the library: in front of the bookcases, behind them, or from the back to the front. */
  private walkAcross(suspect: SuspectState, kind: 'front' | 'behind' | 'diagonal') {
    const { image } = suspect;
    const fromLeft = Math.random() < 0.5;
    const margin = 300;
    const from = kind === 'front' ? WALK.front : WALK.back;
    const to = kind === 'behind' ? WALK.back : WALK.front;
    const scaleFor = (h: number) => h / image.height;

    image.setPosition(fromLeft ? -margin : GAME_WIDTH + margin, from.y).setScale(scaleFor(from.height));
    // Look the way he walks (the drawings look to the right).
    image.setFlipX(!fromLeft);
    this.setBehind(suspect, kind !== 'front');

    // Sometimes he hurries past (faster steps too).
    const fast = Math.random() < WALK.fastChance;
    // A little bounce in each step.
    this.tweens.add({ targets: image, angle: { from: -3, to: 3 }, duration: fast ? 120 : 260, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.tweens.add({
      targets: image,
      x: fromLeft ? GAME_WIDTH + margin : -margin,
      y: to.y,
      scale: scaleFor(to.height),
      duration: fast ? WALK.fastTime : WALK.time,
      ease: 'Linear',
      onUpdate: (tween) => {
        // Diagonal: comes out from behind the bookcases halfway.
        if (kind === 'diagonal') this.setBehind(suspect, tween.progress < 0.45);
      },
      onComplete: () => this.suspectGone(suspect),
    });
  }

  /** Peek out next to a bookcase, leaning a bit, and duck back. */
  private peek(suspect: SuspectState) {
    const { image } = suspect;
    const caseDef = PMath.RND.pick(BOOKCASES);
    const caseWidth = (caseDef.height * 855) / 1284;
    const side = Math.random() < 0.5 ? -1 : 1;
    const edge = caseDef.x + side * (caseWidth / 2);
    image.setScale(WALK.back.height / image.height).setFlipX(side < 0);
    const width = image.displayWidth;
    // Starts hidden behind the bookcase, then leans out about half his width.
    image.setPosition(edge - side * (width / 2 + 20), WALK.back.y);
    this.setBehind(suspect, true);
    this.tweens.add({
      targets: image,
      x: edge + side * (width * 0.05),
      angle: side * 8,
      duration: 500,
      ease: 'Back.Out',
      hold: WALK.peekTime,
      yoyo: true,
      onComplete: () => this.suspectGone(suspect),
    });
  }

  /** Behind a bookcase or in front of it. */
  private setBehind(suspect: SuspectState, behind: boolean) {
    if (suspect.behind === behind) return;
    suspect.behind = behind;
    suspect.image.setDepth(behind ? DEPTH.bookcase - 1 : DEPTH.suspect);
  }

  /** Not caught: he goes, and comes back later. */
  private suspectGone(suspect: SuspectState) {
    this.tweens.killTweensOf(suspect.image);
    suspect.image.setVisible(false);
    if (this.walking === suspect) this.walking = undefined;
    this.walkQueue.push(suspect);
    this.time.delayedCall(WALK.pause, () => this.walkNext());
  }

  /** Stop / go on with the suspect's movement (while the notebook is open). */
  /**
   * A click. Player 1 (controller button) finds the clue under the glass;
   * player 2 (mouse) throws the net.
   */
  private onSelect(event: { x: number; y: number; player?: number }) {
    const isPlayer1 = event.player === 1;

    if (this.state === 'tutorial') {
      this.practiceSelect(isPlayer1);
    } else if (this.state === 'search') {
      if (isPlayer1 && this.hoverClue && !this.notebookBusy) {
        this.findClue(this.hoverClue);
        return;
      }
      if (!isPlayer1) this.tryCatch(this.netPoint());
    } else if (this.state === 'accuse') {
      // Either player: a click on the suspect, at their own hand.
      this.tryAccuse(isPlayer1 ? this.glassPoint() : this.netPoint(), isPlayer1 ? 1 : 2);
    }
  }

  private throwNet() {
    if (!this.netTool) return;
    this.tweens.add({ targets: this.netTool, angle: { from: 0, to: -35 }, duration: 120, yoyo: true, ease: 'Quad.Out' });
  }

  private tryCatch(point: { x: number; y: number }) {
    this.throwNet();
    const suspect = this.walking;
    if (!suspect || !suspect.image.getBounds().contains(point.x, point.y)) return;
    // Behind a bookcase: only the part next to it counts, not the bookcase itself.
    if (suspect.behind && this.bookcaseImages().some((b) => b.getBounds().contains(point.x, point.y))) return;

    // Caught! The sign folds out and he goes into his slot on it.
    this.playSound('catch');
    const caughtSound = CAUGHT_SOUND[suspect.def.key];
    if (caughtSound) this.playSound(caughtSound);
    this.hideSearchCard('p2');
    suspect.caught = true;
    this.tweens.killTweensOf(suspect.image);
    this.walking = undefined;
    this.caughtCount++;
    const { image } = suspect;
    image.setDepth(DEPTH.caught + 1).setFlipX(false);
    suspect.behind = false;

    this.openSuspectSign();
    const slot = this.suspectSlot(suspect.def.key);
    const height = SUSPECT_SIGN.slotHeight * SUSPECT_SIGN.height * SUSPECT_SIGN.scale;
    this.tweens.add({
      targets: image,
      x: slot.x,
      // The image's origin is at his feet.
      y: slot.y + height / 2,
      scale: height / image.height,
      angle: 0,
      duration: 750,
      delay: 200,
      ease: 'Cubic.InOut',
      onComplete: () => {
        // He becomes part of the sign (in colour, over his silhouette).
        image.setVisible(false);
        this.fillSlot(suspect.def.key);
        this.checkSearchDone();
      },
    });
    this.time.delayedCall(WALK.pause, () => this.walkNext());
  }

  /** The "Verdachten" sign on the right: folded away, only the label sticks out. */
  private addSuspectSign() {
    const S = SUSPECT_SIGN;
    const image = this.add.image(0, 0, S.key).setOrigin(0, 0);
    image.setScale(S.width / image.width);
    this.suspectSign = this.add
      .container(GAME_WIDTH, S.y, [image])
      .setScale(S.scale)
      .setDepth(DEPTH.caught);
    // Slides in, folded away.
    this.tweens.add({ targets: this.suspectSign, x: this.foldedX(), delay: 700, duration: 600, ease: 'Back.Out' });
    this.searchObjects.push(this.suspectSign);
  }

  private foldedX(): number {
    return SUSPECT_SIGN.x + SUSPECT_SIGN.foldedOffset * SUSPECT_SIGN.width * SUSPECT_SIGN.scale;
  }

  /** Fold the sign out, and fold it away again a moment after the last catch. */
  private openSuspectSign() {
    const sign = this.suspectSign;
    if (!sign) return;
    this.tweens.killTweensOf(sign);
    this.tweens.add({ targets: sign, x: SUSPECT_SIGN.x, duration: 400, ease: 'Back.Out' });
    this.foldTimer?.remove();
    this.foldTimer = this.time.delayedCall(SUSPECT_SIGN.openTime + 950, () => {
      this.tweens.add({ targets: sign, x: this.foldedX(), duration: 450, ease: 'Cubic.In' });
    });
  }

  /** Where a suspect's slot is on screen, with the sign open. */
  private suspectSlot(key: string): { x: number; y: number } {
    const S = SUSPECT_SIGN;
    const slot = S.slots[key];
    return { x: S.x + slot.x * S.width * S.scale, y: S.y + slot.y * S.height * S.scale };
  }

  /** Put the caught suspect, in colour, in his slot (over his silhouette). */
  private fillSlot(key: string) {
    const S = SUSPECT_SIGN;
    const sign = this.suspectSign;
    const slot = S.slots[key];
    if (!sign || !slot) return;
    const x = slot.x * S.width;
    const y = slot.y * S.height;
    const cover = this.add.rectangle(x, y, S.slotWidth * S.width, S.slotHeight * S.height, S.board);
    const figure = this.add.image(x, y, key);
    figure.setScale(Math.min((S.slotWidth * S.width * 0.95) / figure.width, (S.slotHeight * S.height * 0.95) / figure.height));
    sign.add([cover, figure]);
    popIn(this, figure);
  }

  private bookcaseImages(): GameObjects.Image[] {
    return this.searchObjects.filter(
      (o): o is GameObjects.Image => o instanceof GameObjects.Image && BOOKCASES.some((b) => b.key === o.texture.key),
    );
  }

  private checkSearchDone() {
    // Wait for the last clue to be in the notebook.
    if (this.state !== 'search' || this.notebookBusy) return;
    if (this.foundCount < CLUES.length || this.caughtCount < SUSPECTS.length) return;
    this.state = 'busy';
    this.time.delayedCall(900, () => this.buildAccusation());
  }

  // ---------------------------------------------------------------------------
  // Accusation
  // ---------------------------------------------------------------------------

  private buildAccusation() {
    // Clear the library.
    const leaving = [...this.searchObjects, ...(this.notebook ? [this.notebook] : [])];
    this.searchObjects = [];
    this.tweens.add({ targets: leaving, alpha: 0, duration: 500, onComplete: () => leaving.forEach((o) => o.destroy()) });
    this.notebook = undefined;

    // The tools go: the players point with their hands again.
    for (const tool of [this.glassTool, this.netTool, this.glassLabel, this.netLabel]) tool?.destroy();
    this.glassTool = undefined;
    this.netTool = undefined;
    this.glassLabel = undefined;
    this.netLabel = undefined;
    this.pointers.show();

    // "Wie is de dief?" hangs down from the top.
    const sign = this.add.image(GAME_WIDTH / 2, ACCUSE_SIGN.y, ACCUSE_SIGN.key).setOrigin(0.5, 0).setDepth(DEPTH.content);
    sign.setScale(ACCUSE_SIGN.scale / RENDER_SCALE);
    dropIn(this, sign, { delay: 400, sway: false });

    // The four suspects in a row, in the order of your design.
    const byKey = new Map(this.suspects.map((s) => [s.def.key, s]));
    SUSPECTS.forEach((def, i) => {
      const suspect = byKey.get(def.key)!;
      const { image } = suspect;
      this.tweens.killTweensOf(image);
      image.setVisible(true).setFlipX(false).setAngle(0).setDepth(DEPTH.suspect).setAlpha(1);
      image.setScale(def.height / image.height).setPosition(LINEUP.xs[i], LINEUP.y);
      riseIn(this, image, { delay: 600 + i * 150, distance: 900 });
    });

    // The notebook with the three clues, lying at the bottom.
    const row = this.add.image(GAME_WIDTH / 2, NOTEBOOK_ROW.y, NOTEBOOK_ROW.key).setOrigin(0.5, 0).setDepth(DEPTH.content);
    row.setScale(NOTEBOOK_ROW.width / row.width);
    riseIn(this, row, { delay: 900, distance: 500, sway: false, overshoot: false });
    this.accuseObjects = [sign, row];

    this.time.delayedCall(1600, () => (this.state = 'accuse'));
  }

  /**
   * A click on the suspect you think is the thief. With two players (a controller in use), both
   * have to choose the same one: each choice shows as that player's hand above the suspect, and
   * only when both hands are above the same suspect does it count. With just the mouse, one click.
   */
  /** The glass goes onto a clue: a sparkle, once per hover. Only the start of the file, fading out. */
  private playSparkle() {
    const { key, volume, seek }: SoundDef = SOUND.sparkle;
    if (!this.cache.audio.exists(key)) return;
    const sparkle = this.sound.add(key, { volume });
    sparkle.play({ seek });
    this.tweens.add({
      targets: sparkle,
      volume: 0,
      delay: SPARKLE_LENGTH - SPARKLE_FADE,
      duration: SPARKLE_FADE,
      onComplete: () => sparkle.destroy(),
    });
  }

  /** Play one of this game's sounds (see SOUND). */
  private playSound(name: keyof typeof SOUND) {
    const { key, volume, seek, duration }: SoundDef = SOUND[name];
    if (!this.cache.audio.exists(key)) return;
    if (duration === undefined) {
      this.sound.play(key, { volume, seek });
      return;
    }
    // Only a part of the file: a marker from seek, duration long.
    const part = this.sound.add(key);
    part.addMarker({ name: 'part', start: seek, duration, config: { volume } });
    part.once('complete', () => part.destroy());
    part.play('part');
  }

  private tryAccuse(point: { x: number; y: number }, player: 1 | 2) {
    const suspect = this.suspects.find((s) => s.image.getBounds().contains(point.x, point.y));
    if (!suspect) return;
    playSound(this, 'click');
    if (inputManager.getMode() !== 'tilt') {
      this.accuse(suspect);
      return;
    }

    this.chooseSuspect(player, suspect);
    const other = player === 1 ? 2 : 1;
    if (this.accuseChoice[other] !== suspect) return;
    // Both chose this one.
    this.time.delayedCall(250, () => {
      if (this.state !== 'accuse') return;
      this.clearChoices();
      this.accuse(suspect);
    });
  }

  private accuse(suspect: SuspectState) {
    if (suspect.def.thief) this.catchThief(suspect);
    else this.showWrong(suspect);
  }

  /** A player's choice: their hand (pointing down) above the suspect's head. Choosing another one moves it. */
  private chooseSuspect(player: 1 | 2, suspect: SuspectState) {
    swing(this, suspect.image, 4);
    if (this.accuseChoice[player] === suspect) return;
    this.accuseChoice[player] = suspect;
    this.choiceHands[player]?.destroy();

    const { image } = suspect;
    const top = image.y - image.displayHeight;
    // The player's hand turned upside down (pointing at the head), with its drop shadow.
    const hand = addHandImage(
      this,
      player,
      image.x + (player === 1 ? -1 : 1) * CHOICE_HAND.dx,
      top - CHOICE_HAND.aboveHead,
      CHOICE_HAND.height,
      180,
    ).setDepth(DEPTH.message);
    popIn(this, hand);
    // Pointing: a little bob up and down.
    this.tweens.add({ targets: hand, y: hand.y + 12, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.choiceHands[player] = hand;
  }

  private clearChoices() {
    this.accuseChoice = {};
    for (const hand of Object.values(this.choiceHands)) {
      this.tweens.killTweensOf(hand);
      this.tweens.add({ targets: hand, scale: 0, duration: 200, onComplete: () => hand.destroy() });
    }
    this.choiceHands = {};
  }

  /** Wrong: "FOUT!" next to his head and his quote over him; they can choose again. */
  private showWrong(suspect: SuspectState) {
    this.hideWrong();
    this.playSound('wrong');
    const suspectSound = CAUGHT_SOUND[suspect.def.key];
    if (suspectSound) this.playSound(suspectSound);
    swing(this, suspect.image, 10);
    const { image } = suspect;
    const height = image.displayHeight;
    const top = image.y - height;

    const fout = this.add.image(image.x + WRONG.foutX * height, top + WRONG.foutY * height, 'dt-fout').setDepth(DEPTH.message);
    fout.setScale(WRONG.foutWidth / fout.width).setAngle(6);
    popIn(this, fout);
    this.wrongObjects.push(fout);

    if (suspect.def.quote) {
      const quote = this.add.image(0, top + WRONG.quoteY * height, quoteKey(suspect.def.key)).setDepth(DEPTH.message);
      quote.setScale(WRONG.quoteWidth / quote.width);
      // Keep it on the screen.
      quote.setX(PMath.Clamp(image.x, quote.displayWidth / 2 + 20, GAME_WIDTH - quote.displayWidth / 2 - 20));
      popIn(this, quote, { delay: 150 });
      this.wrongObjects.push(quote);
    }

    const first = fout;
    this.time.delayedCall(WRONG.time, () => {
      if (this.wrongObjects[0] === first) this.hideWrong();
    });
  }

  private hideWrong() {
    const objects = this.wrongObjects;
    this.wrongObjects = [];
    for (const o of objects) {
      this.tweens.killTweensOf(o);
      this.tweens.add({ targets: o, alpha: 0, scale: o.scale * 0.8, duration: 250, onComplete: () => o.destroy() });
    }
  }

  // ---------------------------------------------------------------------------
  // The end: the thief drops the book
  // ---------------------------------------------------------------------------

  private catchThief(thief: SuspectState) {
    this.state = 'done';
    // The game is won: the celebration starts right away.
    playEndSound(this);
    this.hideWrong();
    const { image } = thief;

    // Everything else goes: the other suspects, the sign and the notebook.
    for (const s of this.suspects) {
      if (s !== thief) sinkOut(this, s.image, { delay: PMath.Between(0, 200), onComplete: () => s.image.setVisible(false) });
    }
    for (const o of this.accuseObjects) this.tweens.add({ targets: o, alpha: 0, duration: 400, onComplete: () => o.destroy() });
    this.accuseObjects = [];

    // The thief comes big to the left, with his quote.
    const e = ENDING;
    this.tweens.killTweensOf(image);
    image.setDepth(DEPTH.content).setAngle(0);
    this.tweens.add({
      targets: image,
      x: e.thief.x,
      y: e.thief.y,
      scale: e.thief.height / image.height,
      duration: 900,
      delay: 300,
      ease: 'Back.Out',
      onComplete: () => sway(this, image, 1.5),
    });
    if (thief.def.quote) {
      const quote = this.add.image(e.quote.x, e.quote.y, quoteKey(thief.def.key)).setDepth(DEPTH.message);
      quote.setScale(e.quote.width / quote.width);
      popIn(this, quote, { delay: 1100 });
    }

    // "Proficiat! Het boek is terecht!" comes up on the right.
    const sign = this.add.image(e.sign.x, e.sign.bottomY, e.sign.key).setOrigin(0.5, 1).setDepth(DEPTH.content);
    sign.setScale(e.sign.width / sign.width);
    riseIn(this, sign, { delay: 1200, sway: false });

    // Then he drops the stolen book, it comes to the front and opens.
    this.time.delayedCall(1200 + e.bookDelay, () => {
      const book = this.add
        .image(image.x + image.displayWidth * 0.2, image.y - image.displayHeight * 0.45, 'dt-stolen-book')
        .setDepth(DEPTH.message);
      book.setScale(150 / book.height);
      this.tweens.add({ targets: book, y: image.y - 60, angle: 200, duration: 700, ease: 'Bounce.Out' });
      this.time.delayedCall(900, () => {
        this.overlay = this.overlay ?? this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000).setOrigin(0).setAlpha(0);
        this.overlay.setDepth(DEPTH.message - 2);
        this.tweens.add({ targets: this.overlay, alpha: 0.6, duration: 600 });
        this.tweens.add({
          targets: book,
          x: GAME_WIDTH / 2,
          y: GAME_HEIGHT / 2,
          scale: 420 / book.height,
          angle: 360,
          duration: 800,
          ease: 'Back.Out',
          onComplete: () => this.time.delayedCall(500, () => this.openBook(book)),
        });
      });
    });
  }

  /** The closed book becomes the open book with the recommendations. */
  private openBook(book: GameObjects.Image) {
    this.tweens.killTweensOf(book);
    this.tweens.add({ targets: book, alpha: 0, scale: book.scale * 1.2, duration: 400 });
    // Lighter than before: the background stays visible around the book (like in the other games).
    if (this.overlay) this.tweens.add({ targets: this.overlay, alpha: 0.5, duration: 400 });

    void showBookPages(this, BOOK_PAGES, DEPTH.message + 1);
    // The "Terug naar start" button instead of the back button (also by itself when nobody touches anything).
    void addEndButton(this, DEPTH.message + 2, this.backButton);

    // The back button goes on top, so it can be seen and clicked.
    this.children.list
      .filter((o): o is GameObjects.Image => o instanceof GameObjects.Image && o.texture.key === 'dt-back')
      .forEach((button) => button.setDepth(DEPTH.message + 2));
  }
}

function quoteKey(suspectKey: string): string {
  return `${suspectKey}-quote`;
}

/** Distance from a point to a rectangle (0 when the point is inside). */
function distanceToRect(point: { x: number; y: number }, rect: Geom.Rectangle): number {
  const dx = Math.max(rect.left - point.x, 0, point.x - rect.right);
  const dy = Math.max(rect.top - point.y, 0, point.y - rect.bottom);
  return Math.hypot(dx, dy);
}
