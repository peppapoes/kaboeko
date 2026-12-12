import { GAME_HEIGHT, GAME_WIDTH } from '../../config';
import recommendations from '../../data/recommendations.json';
import type { BookPages } from '../../shared/bookRecommendations';
import type { StepContent } from '../../shared/tutorialSteps';
import type { CardLook } from '../../shared/quoteCard';
import { TEXTS } from '../../shared/texts';

/*
 * All the numbers and texts of the geschiedenis minigame in one place: where things are, how big they
 * are and how long things take. Change them here to tweak the game.
 * (The game itself is in GeschiedenisScene.ts.)
 *
 * Positions and sizes are in game coordinates: the game is drawn on 1920 x 1280 and scaled to fit
 * the screen, so they are not real screen pixels.
 */

export const PATH = 'assets/minigame-geschiedenis/';

// ---------------------------------------------------------------------------
// Tuning: change these to make the game easier/harder or to move things around
// ---------------------------------------------------------------------------

/** Area of the sandbox where finds can be buried (game coordinates). */
export const DIG_AREA = { x: 280, y: 520, width: 1360, height: 620 };
/** A new find is never buried closer than this to where the trowel is. */
export const MIN_DISTANCE_FROM_TROWEL = 350;
/** How close (px) the trowel has to be to a find to dig it up. */
export const DIG_RADIUS = 180;
/** How far (px) the trowel has to move near a find before it is dug up. */
export const DIG_EFFORT = 1750;
/** Same for the joke finds (sock, poop): much less, about three strokes, so they don't take much energy. */
export const FAKE_DIG_EFFORT = 700;
/** Size of a find while it is in the sand. */
export const BURIED_SIZE = 260;
/** Size of a find while it is being cleaned. */
export const CLEAN_SIZE = 780;
/** Number of dust spots on a find. */
export const DUST_PER_FIND = 4;
/** Size of one dust spot (at cleaning size). */
export const DUST_SIZE = 210;
/** Dust spots stay at least this far apart (center to center), so they don't clump together. */
export const DUST_MIN_DISTANCE = 190;
/** How far (px) the brush has to move over the object to clean it. All dust spots fade together. */
export const BRUSH_EFFORT = 3000;
/** A dust spot never gets fainter than this while it is being brushed (so it stays visible), then it pops away. */
export const DUST_MIN_ALPHA = 0.1;
/**
 * The little bar that shows how far digging or brushing is, so the players see when
 * it's almost done (like the witch's health bar in fantasy, but with a white rim).
 * Digging: above the spot (digOffsetY from the find). Brushing: under the find (cleanY).
 */
export const PROGRESS_BAR = { digWidth: 220, cleanWidth: 360, height: 20, border: 5, digOffsetY: -175, cleanY: GAME_HEIGHT / 2 + 445 };
/** Fill: light blue for digging (player 1's trowel), red for brushing (player 2's brush). */
export const PROGRESS_COLOR = { border: 0xffffff, track: 0x03314e, dig: 0xa8e4f0, clean: 0xd23636 };

// Title screen.
export const TITLE = { x: GAME_WIDTH / 2, y: 645, scale: 0.87 };

/**
 * Where the brush and trowel are on the title screen and in the intro.
 * width = how wide they are on screen (game pixels), whatever the size of the image file.
 */
export const TOOL_SPOTS = {
  title: { brush: { x: 581, y: 419, width: 194 }, trowel: { x: 1459, y: 830, width: 204 } },
  // Each tool next to its player's card: trowel (player 1) left, brush (player 2) right.
  intro: { brush: { x: 1640, y: 628, width: 218 }, trowel: { x: 539, y: 951, width: 207 } },
};

// Signs at the top of the screen (they hang from their post).
export const SIGN_X = [395, 766, 1140, 1512];
export const SIGN_TOP_Y = -45;
export const SIGN_WIDTH = 318;
/** The dark inner board of a sign image, in pixels of the source image. */
// (Only the inner part: the wooden bars of the frame must stay visible.)
export const SIGN_BOARD = { x: 142, y: 495, width: 830, height: 438 };
export const SIGN_BOARD_COLOR = 0x743e21;

export const SIGNS = [
  { key: 'gs-sign-trex', file: 'signs/trex-sign.png' },
  { key: 'gs-sign-sarcofaag', file: 'signs/sarcofaag-sign.png' },
  { key: 'gs-sign-helmet', file: 'signs/helmet-sign.png' },
  { key: 'gs-sign-sword', file: 'signs/sword-sign.png' },
];

/** Explanation cards on a stick: x = center, scale = size on screen. */
export const CARDS = {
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
export const INTRO_SIGN = { key: 'gs-intro-sign', file: 'tutorial/sign.svg', x: 955, y: -90, scale: 0.88, angle: 2.5 };
/**
 * The mini tutorial: a coin in the middle of each player's half (coin.svg; width = on screen).
 * Player 1: dig the sand off it, then take it. Player 2: brush the dust off, then put it on
 * the object sign (its origin is the hole, so the coin goes to (x, y)).
 * effort = how far (px) the tool has to move over the sand / over each dust spot.
 * barOffsetY = where the progress bar goes, from the middle of the coin.
 */
export const PRACTICE = {
  coin: { 1: { x: 420, y: 685 }, 2: { x: 1440, y: 690 }, width: 310 },
  sand: { width: 350, radius: 175, effort: DIG_EFFORT, barOffsetY: -195 },
  dust: { count: 3, size: 115, radius: 80, effort: 1000, barOffsetY: -195 },
  objectSign: { x: 1705, y: 947, width: 437, angle: -3, hole: { x: 186 / 488, y: 121 / 252 }, coinWidth: 100 },
  heading: TEXTS.geschiedenis.tutorial.heading,
  /** Where the step pills would like to be. */
  stepX: { 1: 443, 2: 1436 },
  steps: {
    dig: { number: '1/2', text: TEXTS.geschiedenis.tutorial.steps.dig, icon: 'twoWay' },
    pickUp: { number: '2/2', text: TEXTS.geschiedenis.tutorial.steps.pickUp, icon: 'button' },
    brush: { number: '1/2', text: TEXTS.geschiedenis.tutorial.steps.brush, icon: 'twoWay' },
    place: { number: '2/2', text: TEXTS.geschiedenis.tutorial.steps.place, icon: 'button' },
  } satisfies Record<string, StepContent>,
  /** After both are done, this long (ms) before the intro goes and the countdown starts. */
  doneDelay: 900,
};
/**
 * After the tutorial: "Hou je klaar!", then 3, 2, 1 in the middle of the screen,
 * then "Start!" and the game starts. Times in ms.
 */
/**
 * Whose turn it is, in the style of the countdown (white). When the game starts it
 * is player 1's turn (player 2's hand goes away), so say so; the first time it is player 2's turn,
 * say that too (only the first time: then they know how it goes). `time` = how long it stays (ms).
 */
export const TURN_MESSAGE = {
  p1: { text: TEXTS.geschiedenis.turns.p1, y: 510 },
  p2: { text: TEXTS.geschiedenis.turns.p2, y: 160 },
  fontSize: 130,
  time: 2000,
};
export const FONT = 'Oswald';
/** How far (degrees) the cards lean towards the outside of the screen. */
export const CARD_LEAN = 5;
/** Cards and the intro sign stand with the end of their stick well below the screen. */
export const CARD_BOTTOM_Y = GAME_HEIGHT + 110;
/**
 * When the player whose turn it is does nothing for this long (ms), their explanation card comes up
 * again (in case they forgot what to do). It goes away after HINT_CARD_TIME, or at their next press.
 */
export const IDLE_HINT_TIME = 10_000;
export const HINT_CARD_TIME = 4000;
/** Smaller pointer movements (game pixels per move) don't count as doing something (a controller always trembles a bit). */
export const IDLE_MOVE_THRESHOLD = 4;
/** Where the hint card stands: player 1 on the left, player 2 on the right. */
export const HINT_CARD_X = { p1: CARDS.introP1.x, p2: CARDS.introP2.x };

export interface FindDef {
  key: string;
  file: string;
  /** real = goes on a sign, fake = joke find (no cleaning), book = final find */
  kind: 'real' | 'fake' | 'book';
  /** Index in SIGNS for real finds. */
  sign?: number;
  /**
   * Quote shown when the find is clean. x/y = center of the quote, relative to
   * the center of the find (game pixels); card = its text in texts.ts.
   */
  quote?: { card: keyof typeof TEXTS.geschiedenis.quoteCards; x: number; y: number };
}

/** How big the quote cards are on screen (1 = one pixel of the card is one game pixel). */
export const QUOTE_SCALE = 0.84;

/** How each card is turned, and who stands in the corner. */
export const QUOTE_LOOKS: Record<keyof typeof TEXTS.geschiedenis.quoteCards, CardLook> = {
  dino: { angle: -7.3 },
  sarcofaag: { angle: 6.2, figure: { key: 'gs-figure-stilton', x: 27, y: -120, width: 141, height: 141 } },
  asterix: { angle: 4.4, figure: { key: 'gs-figure-asterix', x: 26, y: -121, width: 108, height: 170 } },
  koningarthur: { angle: 5.6 },
};

export const FINDS: FindDef[] = [
  { key: 'gs-trex', file: 'finds/trex-skull.png', kind: 'real', sign: 0, quote: { card: 'dino', x: -346, y: -211 } },
  { key: 'gs-sarcofaag', file: 'finds/sarcofaag.png', kind: 'real', sign: 1, quote: { card: 'sarcofaag', x: -199, y: 412 } },
  { key: 'gs-helmet', file: 'finds/asterix-hat.png', kind: 'real', sign: 2, quote: { card: 'asterix', x: -150, y: 425 } },
  { key: 'gs-sword', file: 'finds/sword.png', kind: 'real', sign: 3, quote: { card: 'koningarthur', x: -346, y: 346 } },
  { key: 'gs-sock', file: 'finds/sock.png', kind: 'fake' },
  { key: 'gs-poop', file: 'finds/poop.png', kind: 'fake' },
];

export const BOOK: FindDef = { key: 'gs-book', file: 'background/geschiedenis-boek.svg', kind: 'book' };
/** What is in the open book at the end: four history books to read next (see bookRecommendations.ts). */
export const BOOK_PAGES: BookPages = {
  title: TEXTS.geschiedenis.bookPages.title,
  subtitle: TEXTS.geschiedenis.bookPages.subtitle,
  stamp: TEXTS.geschiedenis.bookPages.stamp,
  // Taller than the others: the bookmark hangs further down (2086 x 1545).
  book: { file: `${PATH}background/book-open.svg`, fileWidth: 2086, fileHeight: 1545 },
  books: recommendations.geschiedenis,
};

/**
 * Sparkling stars on the spot where the book is buried (the last task).
 * count = how many, radius = how far from the spot, size = height of a star on screen.
 */
export const SPARKLES = { count: 5, radius: 150, minSize: 100, maxSize: 160 };

/** "GEFOPT!" label next to a joke find: width on screen, and how long the joke find stays (ms). */
export const GEFOPT = { width: 220, showTime: 1600 };

/** Draw order (higher = on top). */
export const DEPTH = {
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
