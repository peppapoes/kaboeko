import { GAME_WIDTH } from '../../config';
import recommendations from '../../data/recommendations.json';
import type { BookPages } from '../../shared/bookRecommendations';
import { TEXTS } from '../../shared/texts';

/*
 * All the numbers and texts of the fantasie minigame in one place: where things are, how big they
 * are, how long things take, and how hard the game is. Change them here to tweak the game.
 * (The game itself is in FantasyScene.ts.)
 *
 * Positions and sizes are in game coordinates: the game is drawn on 1920 x 1280 and scaled to fit
 * the screen, so they are not real screen pixels.
 */

export const PATH = 'assets/minigame-fantasie/';

// ---------------------------------------------------------------------------
// Layout (game coordinates) — tweak to move things around
// ---------------------------------------------------------------------------

/**
 * The title drawing (background/fantasie.svg): where its middle is on screen, and how big it is
 * drawn (1 = as big as in the file).
 */
export const TITLE = { x: GAME_WIDTH / 2, y: 640, scale: 1 };
/** The texts of the countdown ("Hou je klaar!", 3, 2, 1, "Start!") are a bit tilted, one after the other (degrees). */
export const TITLE_LETTER_ANGLES = [-4, 3, -2, 4, -3, 2, -4, 3];

/**
 * Where the wand and umbrella are on the title screen and in the intro.
 * height = how tall they are on screen (game pixels), whatever the size of the image file.
 */
export const PROP_SPOTS = {
  title: {
    umbrella: { x: 540, y: 340, height: 250, angle: -20 },
    wand: { x: 1400, y: 860, height: 300, angle: 25 },
  },
  // Each prop in its player's half: umbrella (player 1, closed) above the circle, wand (player 2) next to the spell.
  intro: {
    umbrella: { x: 430, y: 690, height: 335, angle: 0 },
    wand: { x: 1820, y: 900, height: 222, angle: 0 },
  },
};

/**
 * The end: the book that comes out of the "poef" cloud: the fantasy book,
 * closed and then open.
 */
export const BOOK = {
  closedKey: 'fantasy-book',
  closedFile: 'assets/minigame-fantasie/background/fantasie-boek.svg',
  /** Size of the closed book drawing (the SVG's own size) and its height on screen. */
  fileWidth: 1457,
  fileHeight: 1448,
  closedHeight: 420,
  /** The book opens by itself this long (ms) after it appeared (when the clouds are gone). */
  openDelay: 2200,
};
/** What is in the open book: four fantasy books to read next (see bookRecommendations.ts). */
export const BOOK_PAGES: BookPages = {
  title: TEXTS.fantasie.bookPages.title,
  subtitle: TEXTS.fantasie.bookPages.subtitle,
  stamp: TEXTS.fantasie.bookPages.stamp,
  book: { file: `${PATH}background/book-open.svg`, fileWidth: 2086, fileHeight: 1465 },
  books: recommendations.fantasie,
};
/**
 * The witch's disappearing act (ms): how long she holds her face, and how long
 * the cartoon "poef" cloud stays before it dissolves (and shows the book behind it).
 */
export const WITCH_END = { holdTime: 1300, cloudTime: 1300 };

// ---------------------------------------------------------------------------
// The game — tweak these to make it easier/harder or to move things around
// ---------------------------------------------------------------------------

/** The witch: where her feet are, her size, and how much she can take. */
export const WITCH = { x: 960, bottomY: 900, scale: 0.68, health: 100 };
/**
 * Her phases, from not hurt (1) to almost defeated (4). Each phase has the same
 * poses (all drawn at the same scale, so they can be swapped). `feet` is where
 * the middle of her feet is in each drawing (SVG pixels from the left): the
 * drawings differ in width, so this keeps her standing on the same spot.
 */
export const WITCH_PHASES = [
  { idle: 331, windUp: 381, attack: 380.5, hit: 240 },
  { idle: 332.5, windUp: 381, attack: 381, hit: 240 },
  { idle: 331.5, windUp: 380, attack: 380, hit: 241 },
  { idle: 325, windUp: 447.5, attack: 448, hit: 237 },
];
/** The file of each pose (in witch-poses/phase0X/). */
export const WITCH_POSE_FILES = { idle: 'default', windUp: 'attack02', attack: 'attack01', hit: 'aangevallen' };
export type WitchPose = keyof typeof WITCH_POSE_FILES;
/** Where her feet are on screen, right of WITCH.x (SVG pixels). */
export const WITCH_FEET_OFFSET = 42.5;
/** `phase` counts from 0. */
export const witchKey = (phase: number, pose: WitchPose) => `fantasy-witch-${phase + 1}-${pose}`;
/** How long (ms) a pose stays before she stands normally again. */
export const WITCH_POSE_TIME = { attack: 700, hit: 800 };
/** How much health the witch loses per hit. */
export const DAMAGE = { bounce: 10, spell: 12 };
/** How much health the witch gets back when an attack is not caught with the umbrella. */
export const HEAL_ON_MISS = 6;

/**
 * The witch's health bar, with a heart in front, right above her head.
 * x = left end of the bar (the heart sits on it).
 */
export const HEALTH_BAR = { x: 960 - 230 + 20, y: 165, width: 460, height: 28, border: 5, heartSize: 76 };

/**
 * The props the players hold while playing. Sizes in game pixels (of the whole
 * drawing, white edge included), based on the design, a little smaller.
 * badge: where the player label's middle is, from the umbrella's middle or the
 * wand's tip. The open umbrella reaches lower, so its label does too.
 */
export const PLAYER_PROPS = {
  umbrella: { openWidth: 315, closedHeight: 355, badge: { x: 68, y: 180 }, openBadgeY: 215 },
  wand: { height: 210, badge: { x: 190, y: 197 } },
};
/** Where the tip of the wand is in its image (0..1). */
export const WAND_TIP = { x: 0.15, y: 0.04 };

/** The witch's attacks. */
export const ATTACK = {
  /** First attack this many ms after the game starts; then a pause between minPause and maxPause. */
  firstDelay: 3500,
  minPause: 2500,
  maxPause: 4500,
  /** How long an attack takes to reach the players (ms): longer = easier. */
  flyTime: 3200,
  /** Where attacks can land (the floor in front of the witch). */
  targetArea: { x: 200, y: 860, width: 1520, height: 260 },
  /**
   * When the attack arrives, the open umbrella has to be on the circle: at most
   * this far (px) from its middle. Only then it bounces back (not earlier in the air).
   */
  blockRadius: 220,
  /** After bouncing an attack back, the umbrella closes by itself after this many ms. */
  closeAfterBounce: 600,
  monkeySize: 230,
  potionSize: 140,
};

/** Where the movement for a spell is shown: the wand has to follow its dots. */
export const SPELL_AREA = {
  /** Middle of the movement on screen, and its size (game pixels). */
  x: 1520,
  y: 680,
  size: 440,
  /** The dark circle behind the movement, as a part of `size`. */
  backdrop: 0.72,
};
export const SPELL = {
  /** First spell this many ms after the game starts; the next one this long after casting. */
  firstDelay: 1500,
  nextDelay: 1200,
  /** Distance between the dots of the movement. */
  dotSpacing: 42,
  /** How close (px) the tip of the wand has to come to a dot: bigger = easier. */
  hitRadius: 70,
  /** How many dots may be skipped: more = easier. */
  lookAhead: 2,
  /** Further than this (px) from the movement = start over at the red dot: bigger = easier. */
  strayRadius: 100,
  /** The same for the practice spell in the tutorial: easier, so everyone can learn it first. */
  practiceHitRadius: 115,
};
/** The players' colours: player 1 (umbrella) blue, player 2 (wand, spells) red. */
export const PLAYER_COLOR = { p1: 0x2b69b4, p2: 0xd23636 };
/** The spell movement (start dot, the part already done) is in player 2's colour. */
export const SPELL_COLOR = PLAYER_COLOR.p2;
/**
 * Above the spell's movement, a quote card (like in geschiedenis) shows the
 * spell's words and where they come from. It is the same card as everywhere
 * (shared/quoteCard.ts); the text is added by the scene. Positions in SVG pixels.
 */
export const QUOTE = {
  key: 'fantasy-quote',
  svgWidth: 782,
  svgHeight: 358,
  /** Width on screen. */
  width: 540,
  /** Left/right of the middle of the movement, and how far it overlaps the dark circle (px). */
  x: -20,
  overlap: 55,
  /** The paper in the drawing is turned this much (degrees): the text turns with it. */
  angle: -7.3,
  text: { x: 392, y: 179 },
};
/** Expecto Patronum: the deer (size = width on screen, alpha = how see-through, runTime = ms to reach the witch). */
export const PATRONUS = { size: 260, alpha: 0.85, runTime: 1100 };

export const PATRONUS_KEY = 'fantasy-hert';
/**
 * Anaklusmos (Percy Jackson): the pen is thrown, spinning, and halfway
 * (`changeAt`, 0..1 of the flight) it turns into the sword. Sizes = height on screen.
 */
export const PEN_SWORD = {
  penKey: 'fantasy-pen',
  swordKey: 'fantasy-sword',
  penSize: 130,
  swordSize: 260,
  flyTime: 1000,
  /** How high the throw goes (px above the straight line). */
  arc: 240,
  /** Turns per throw. */
  spins: 3,
  changeAt: 0.45,
};

/** Draw order (higher = on top). */
export const DEPTH = {
  background: 0,
  marker: 3,
  witch: 4,
  projectile: 5,
  /** Below the landing circles, so player 1 always sees those. */
  spell: 2,
  hud: 8,
  smoke: 11,
  /** The split screen of the tutorial (below the back button). */
  backdrop: 13,
  backButton: 14,
  card: 15,
  /** The tutorial's circle and line (below the cards, above the floor). */
  practice: 15.5,
  /** The umbrella and wand: above the cards, because they are already used in the intro. */
  players: 16,
  introProp: 16,
  book: 18,
};
