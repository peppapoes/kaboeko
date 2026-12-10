import { GAME_HEIGHT, GAME_WIDTH } from '../../config';
import recommendations from '../../data/recommendations.json';
import type { BookPages } from '../../shared/bookRecommendations';
import type { Player, StepContent } from '../../shared/tutorialSteps';

/*
 * All the numbers and texts of the detective minigame in one place: where things are, how big they
 * are and how long things take. Change them here to tweak the game.
 * (The game itself is in DetectiveScene.ts.)
 *
 * Positions and sizes are in game coordinates: the game is drawn on 1920 x 1280 and scaled to fit
 * the screen, so they are not real screen pixels.
 */

export const PATH = 'assets/minigame-mysterie/';

// ---------------------------------------------------------------------------
// Layout (game coordinates) — tweak to move things around
// ---------------------------------------------------------------------------

/** Center of the letters of "DETECTIVE" inside detective.svg (in SVG pixels). */
export const TITLE_SVG_CENTER = { x: 837, y: 371 };
/** The title on the title screen (in the intro it goes away). */
export const TITLE_BIG = { x: 965, y: 588, scale: 0.89 };
/** Time between two letters falling in. */
export const TITLE_LETTER_DELAY = 70;

/** Where the net (player 2) and the magnifying glass (player 1) are; width = size on screen. */
export const TOOL_SPOTS = {
  title: { net: { x: 234, y: 406, width: 370 }, glass: { x: 1444, y: 801, width: 268 } },
  // Each in their player's half: glass (player 1) next to the door, net (player 2) near the stickman.
  intro: { net: { x: 1330, y: 930, width: 380 }, glass: { x: 650, y: 700, width: 268 } },
};

/** Search cards stand with the end of their stick below the screen. */
export const BOTTOM_Y = GAME_HEIGHT + 40;
/** The "Help!" sign hangs from the top, a bit tilted (its post goes up off the screen). */
export const INTRO_SIGN = { key: 'dt-intro-sign', file: 'tutorial/sign.svg', x: GAME_WIDTH / 2, y: -165, scale: 0.88, angle: -2.5 };
/**
 * The mini tutorial, on the split screen.
 * Player 1: a clue (a hand print) hidden on the door, found with the glass.
 * Player 2: a stickman walking to and fro (feet at y), caught with the net; he then goes onto
 * the sign on the right, over his silhouette (hole = its middle, fractions of the sign image).
 */
export const PRACTICE = {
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
export const FONT = 'Oswald';

/** What is in the open book at the end: four mystery books to read next (see bookRecommendations.ts). */
export const BOOK_PAGES: BookPages = {
  title: 'Missie geslaagd, speurneuzen!',
  subtitle: 'Zin in nog meer mysteries?\nDeze boeken nemen jullie mee.',
  stamp: 'mysterie',
  // Taller than the others: the notes sticking out at the top.
  book: { file: `${PATH}background/book-open.svg`, fileWidth: 2086, fileHeight: 1508, offsetY: 43 },
  books: recommendations.mysterie,
};

/** Draw order (higher = on top). */
// The net and magnifying glass are in front of the cards.
export const DEPTH = {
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
export const BOOKCASES = [
  { key: 'dt-case-l', file: 'background/boekenkast-L.svg', x: 546, y: 612, height: 1063 },
  { key: 'dt-case-r', file: 'background/boekenkast-R.svg', x: 1388, y: 612, height: 1063 },
];

export type ClueId = 'footprints' | 'cloth' | 'moustache';

/** The clues: where they are hidden (center, width on screen) and their line in the notebook. */
export const CLUES: { id: ClueId; key: string; file: string; x: number; y: number; width: number; tipKey: string; tipFile: string }[] = [
  { id: 'cloth', key: 'dt-clue-cloth', file: 'clues/stukje-textiel.svg', x: 738, y: 160, width: 185, tipKey: 'dt-tip-cloth', tipFile: 'clues/stof-tip.svg' },
  { id: 'footprints', key: 'dt-clue-footprints', file: 'clues/voetstappen.svg', x: 1490, y: 1200, width: 430, tipKey: 'dt-tip-footprints', tipFile: 'clues/voetafdruk-tip.svg' },
  { id: 'moustache', key: 'dt-clue-moustache', file: 'clues/kamensnorwax.svg', x: 1580, y: 726, width: 165, tipKey: 'dt-tip-moustache', tipFile: 'clues/snor-tip.svg' },
];

/**
 * Clues are hidden: they only show under the magnifying glass.
 * reveal = how close (px from the clue's edge) it is fully visible / not visible at all.
 * distance = glass this close: it grows a little and a click finds it.
 */
export const CLUE_HOVER = { distance: 20, grow: 1.15, reveal: { full: 30, none: 160 } };

/**
 * The suspects. `quote` = shown when he is pointed out (no quote yet = only "FOUT!").
 * `clues` = which clues fit him (for later); the thief fits all three.
 */
export const SUSPECTS: {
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
export const WRONG = { foutWidth: 200, foutX: 0.18, foutY: 0.02, quoteWidth: 470, quoteY: 0.72, time: 3000 };

/**
 * Accusation with two players: both have to click the same suspect. A player's choice shows as
 * their hand (pointing down) above that suspect's head: height, how far left (player 1) or
 * right (player 2) of the middle, and how far above the head (game pixels).
 */
export const CHOICE_HAND = { height: 90, dx: 34, aboveHead: 55 };

/** The end: the thief big on the left with his quote, the "Proficiat!" sign on the right. */
export const ENDING = {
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
export const WALK = {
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
export const SUSPECT_SIGN = {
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
export const NOTEBOOK = {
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
export const SEARCH_CARDS = {
  p1: { key: 'dt-card-p1-clue', file: 'tutorial/speler1-stap2.svg', x: 300, scale: 0.85 },
  p2: { key: 'dt-card-p2-catch', file: 'tutorial/speler2-stap2.svg', x: 830, scale: 0.85 },
};
/** A search card goes away after this long (ms), or when the player does it. */
export const SEARCH_CARD_TIME = 5000;

/** Accusation: the suspects in a row (x = center, feet at y). */
export const LINEUP = { xs: [239, 632, 1133, 1604], y: 990 };
/** The sign hangs from the top: its post is partly above the screen. */
export const ACCUSE_SIGN = { key: 'dt-sign2', file: 'signs/sign2.svg', y: -235, scale: 0.9 };
export const NOTEBOOK_ROW = { key: 'dt-notebook-row', file: 'signs/notitieboek-horizontaal.svg', y: 1059, width: 1818 };

/** The tools as cursors: width on screen, and the point (fraction of the image) that is the cursor. */
export const GLASS_TOOL = { width: 340, originX: 0.36, originY: 0.33 };
export const NET_TOOL = { width: 380, originX: 0.55, originY: 0.28 };
/**
 * The "speler 1 / 2" labels next to the tools (see playerLabel.ts): where their middle
 * is from the tool's point. Glass: below the lens, left of the handle. Net: below the
 * hoop, right of the handle.
 */
export const TOOL_LABEL = { glass: { x: -70, y: 160 }, net: { x: 110, y: 170 } };
