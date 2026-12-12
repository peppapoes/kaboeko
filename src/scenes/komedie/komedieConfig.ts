import { GAME_HEIGHT, GAME_WIDTH } from '../../config';
import recommendations from '../../data/recommendations.json';
import type { BookPages } from '../../shared/bookRecommendations';
import type { StepContent } from '../../shared/tutorialSteps';
import { TEXTS } from '../../shared/texts';

/*
 * All the numbers and texts of the komedie minigame in one place: where things are, how big they
 * are and how long things take. Change them here to tweak the game.
 * (The game itself is in KomedieScene.ts.)
 *
 * Positions and sizes are in game coordinates: the game is drawn on 1920 x 1280 and scaled to fit
 * the screen, so they are not real screen pixels.
 */

export const PATH = 'assets/minigame-komedie/';

// ---------------------------------------------------------------------------
// Tuning — everything that changes how the game feels
// ---------------------------------------------------------------------------

export const CONFIG = {
  /** How many characters (and quotes) in one round. */
  CHARACTERS_PER_ROUND: 4,
  /** After this many ms without a correct hit, the right character starts to wiggle and glow. */
  HINT_DELAY: 8000,
  /** A player can throw again after this many ms. */
  THROW_COOLDOWN: 250,
  /** How long a balloon flies (ms), and how high its arc goes (game pixels). */
  BALLOON_FLIGHT_TIME: 300,
  BALLOON_ARC_HEIGHT: 120,
  /** Balloon size at the end of its flight (it starts at the size of the waiting balloon, and shrinks: further away). */
  BALLOON_END_WIDTH: 70,
  /** Extra room around each character that still counts as a hit (game pixels). */
  HITBOX_PADDING: 100,
  /**
   * Both players must hit the right character, not at the same moment but within this many ms of each other.
   * (Only while two players play: with just the mouse, one hit is enough.)
   */
  TEAM_HIT_WINDOW: 3000,
  /** After the right hit: first the balloon bursts on the character (it stands still) for this many ms, then the spotlight. */
  SPLASH_BEFORE_SPOTLIGHT: 700,
  /** How long the spotlight on the right character lasts (ms), then the pause before the next quote. */
  REVEAL_TIME: 2400,
  NEXT_QUOTE_DELAY: 1000,
  /** How long "FOUT!" shows next to a wrong character (ms). */
  WRONG_TIME: 1000,
  SPEED: {
    /** Walking, in game pixels per second. */
    walk: 110,
    /** Peeking out of the podium (bounce): seconds hidden (random between these), seconds to come out or go back, seconds out. */
    peekHidden: [1.2, 3] as [number, number],
    peekMove: 0.5,
    peekHold: 2.4,
    /** While the hint is on, the character hides for at most this many seconds. */
    peekHiddenHint: 0.5,
    /** Balancing on the ball: how fast the ball rolls, in game pixels per second. */
    ball: 85,
    /** Shot from the cannon: seconds from the cannon to off the screen, then seconds until the next shot. */
    cannonFlightTime: 4.5,
    cannonPause: 1.2,
    /** Flying: seconds for one whole figure-eight. */
    flyLoopTime: 15,
    /** Trapeze: seconds for one swing back and forth, and how far (degrees; about 36 or more swings out of the screen). */
    swingTime: 18,
    swingAngle: 42,
    /** walkFall and ball: seconds between two falls (random between these). */
    fallEvery: [4, 7] as [number, number],
  },
};

// ---------------------------------------------------------------------------
// Layout (game coordinates) — tweak to move things around
// ---------------------------------------------------------------------------

/** Center of the letters of "HUMOR" inside humor.svg (in SVG pixels). */
export const TITLE_SVG_CENTER = { x: 512, y: 317 };
/** Center of the title on screen, and its size. */
export const TITLE = { x: 918, y: 627, scale: 0.898 };

/** Title: a blue and a red balloon; width = size on screen (game pixels). */
export const TOOL_SPOTS = {
  title: { blue: { x: 359, y: 462, width: 230 }, red: { x: 1292, y: 908, width: 230 } },
};
/** The intro sign hangs from the top (its post goes up off the screen). */
/** angle: a little tilted (degrees, turning around the top of the post). */
export const SIGN = { x: GAME_WIDTH / 2, y: -135, scale: 0.88, angle: -2.5 };
/**
 * The mini tutorial: a target in the middle of each player's half. Aim at it (step 1),
 * then throw a balloon at it (step 2). width = size on screen (with its white edge and shadow);
 * hitRadius = how far from the middle an aim or a balloon counts as on the target.
 */
export const PRACTICE = {
  targets: { 1: { x: 449, y: 681 }, 2: { x: 1461, y: 681 } } as const,
  width: 410,
  hitRadius: 185,
  /** Per player: the heading at the top, and where the step pill would like to be. */
  heading: TEXTS.komedie.tutorial.heading,
  stepX: { 1: 449, 2: 1461 } as const,
  steps: {
    aim: { number: '1/2', text: TEXTS.komedie.tutorial.steps.aim, icon: 'aim' },
    throw: { number: '2/2', text: TEXTS.komedie.tutorial.steps.throw, icon: 'button' },
  } satisfies Record<string, StepContent>,
  /** In the tutorial the balloons come from below the screen (the step pills are at the bottom). */
  launchY: GAME_HEIGHT + 150,
  /** After both are hit, this long (ms) before the intro goes and the countdown starts. */
  doneDelay: 900,
};
/**
 * After the tutorial: "Hou je klaar!", then 3, 2, 1 in the middle of the screen,
 * then "Start!" and the game starts. Times in ms.
 */

/**
 * Walkers (walk / walkFall) stand with their feet here and turn around at these x positions.
 * (Also whoever falls off the ball when it bursts: it walks on over the floor.)
 */
export const FLOOR_Y = 1190;
export const WALK_RANGE = { min: 520, max: 1720 };
/**
 * The podium in the middle (opstapding.svg, stretched to the design's size).
 * bounce: hidden = feet so low that the head is just under the rim; peeking up = feet `up` higher;
 * peeking sideways = `sideX` to the left or right, feet on the floor at `sideFeetY`, leaning `sideLean` degrees.
 * Everything below `cropY` (the bottom of the podium) is cut off, so the legs never show under it
 * while hidden (sideFeetY is just above it, so the feet show when peeking sideways).
 */
export const PODIUM = {
  x: 952, y: 970, width: 485, height: 360,
  hiddenFeetY: 1250, up: 270, sideX: 235, sideFeetY: 1136, sideLean: 14, cropY: 1142,
};
/** opstapding.svg is 627 x 255 (content); shown 285 high so its bottom edge and shadow fit. */
export const PODIUM_SVG = { width: 627, contentHeight: 255, height: 285 };
/** The big ball on the right: rolls between these x positions; y = where it touches the floor. */
export const BALL = { width: 337, y: 1235, minX: 1480, maxX: 1720 };
/** Center and size of the flyers' figure-eight (over the left half, where the design has it). */
export const FLY = { x: 820, y: 640, rangeX: 420, rangeY: 130 };
/**
 * The trapeze hangs from (x, y), far above the screen, so it swings across the whole top.
 * rope = distance from there to the bar (game pixels). The bar passes the middle at y + rope.
 */
export const TRAPEZE = { x: GAME_WIDTH / 2, y: -1300, rope: 1920 };
/**
 * swing.svg (302 x 1029): the middle between the ropes, the top of the bar, and where the
 * ropes start at the top (their middles), their width and colour. scale = how big it is
 * shown, compared to its own size.
 */
export const SWING_SVG = { width: 302, height: 1029, ropesX: 152, barY: 990, ropeXs: [25, 279], ropeWidth: 12, color: 0xead323, scale: 1.15 };
/** The quote sign hangs from the top (its post goes up off the screen). */
export const QUOTE_SIGN = { x: GAME_WIDTH / 2, y: -14, width: 700 };
/** Quote bubble after a hit, next to the character (up and to the left, like in the design). */
export const SPOTLIGHT = {
  /** The rest of the scene goes this dark. */
  dim: 0.7,
  /** The character comes to the middle, as big as fits in maxWidth x maxHeight. */
  x: 960, y: 640, maxWidth: 800, maxHeight: 720,
  /** Its quote: up and to the left of the middle, tilted. */
  /** width = of the card without drawing; scale = of the drawn card (1 = one pixel is one game pixel). */
  bubble: { dx: -400, dy: -235, width: 540, scale: 1.15, angle: -10 },
};
/** "FOUT!" (fout.svg) next to a wrong character, on the side towards the middle of the screen. */
export const FOUT = { width: 230 };
/** Hit by one player (the other still has to): a small balloon of that player's colour above the character. */
export const TEAM_MARK = { width: 70, dx: 40 };
/** The waiting balloons at the bottom edge: thrown from here, and a new one comes up. */
export const LAUNCH = { 1: { x: 700, y: 1250 }, 2: { x: 1213, y: 1250 } } as const;
export const LAUNCH_WIDTH = 190;
export const AIM_WIDTH = 110;
/** Where a player's label is, from the middle of their aim (below it, to the right). */
export const AIM_LABEL_OFFSET = { x: 130, y: 70 };
/** The cannon (bottom left); muzzle = where things come out, as a fraction of the image. */
export const CANNON = { x: 205, y: 1090, width: 650, muzzle: { x: 0.84, y: 0.19 } };
/** Shot from the cannon: a curve from the muzzle, bent towards `control`, to `end` (off the screen on the right). */
export const CANNON_SHOT = { control: { x: 1100, y: 250 }, end: { x: GAME_WIDTH + 320, y: 480 } };
/** Ending: where the book lands, and how big it gets (closed); then it opens (see bookRecommendations.ts). */
export const BOOK = { x: GAME_WIDTH / 2, y: 650, flyWidth: 150, closedWidth: 600 };
/** What is in the open book: four funny books to read next. */
export const BOOK_PAGES: BookPages = {
  title: TEXTS.komedie.bookPages.title,
  subtitle: TEXTS.komedie.bookPages.subtitle,
  stamp: TEXTS.komedie.bookPages.stamp,
  // Wider than the others: the tabs on the right.
  book: { file: `${PATH}background/book-open.svg`, fileWidth: 2137, fileHeight: 1417 },
  books: recommendations.komedie,
};

/** Draw order (higher = on top). */
export const DEPTH = {
  background: 0,
  decor: 2,
  actors: 3,
  content: 5,
  lying: 6,
  tools: 6,
  effects: 7,
  balloon: 8,
  sign: 9,
  bubble: 10,
  text: 11,
  overlay: 12,
  book: 13,
  endText: 14,
  spotDim: 15,
  spotActor: 16,
  spotBubble: 17,
  backButton: 20,
  aim: 30,
};

export const FONT = 'Oswald';
export const SIGN_FONT = 'Andika';
