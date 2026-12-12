import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE } from '../../config';
import recommendations from '../../data/recommendations.json';
import type { BookPages } from '../../shared/bookRecommendations';
import type { StepContent } from '../../shared/tutorialSteps';
import { TEXTS } from '../../shared/texts';

/*
 * All the numbers and texts of the adventure minigame in one place: where things are, how big they
 * are and how long things take. Change them here to tweak the game.
 * (The game itself is in AdventureScene.ts.)
 *
 * Positions and sizes are in game coordinates: the game is drawn on 1920 x 1280 and scaled to fit
 * the screen, so they are not real screen pixels.
 */

export const PATH = 'assets/minigame-adventure/';

// ---------------------------------------------------------------------------
// Tuning: change these to make the game easier or harder
// ---------------------------------------------------------------------------

export const CONFIG = {
  /** How long (seconds) the players sail before the island shows up. */
  VOYAGE_TIME: 60,
  /** How fast the waves come closer (1 = from the horizon to off the screen in one second). */
  WAVE_SPEED: 0.09,

  OBSTACLES: {
    /** No obstacle during the first this many seconds. */
    firstAfter: 4,
    /** A new obstacle comes on every Nth new wave (random between these). */
    everyWaves: [3, 4] as [number, number],
    /** Chance that an obstacle is straight ahead (otherwise it is off to one side). */
    aheadChance: 0.75,
    /** Straight ahead: at most this far from the middle. Off to one side: between these. */
    aheadRange: 200,
    sideRange: [760, 950] as [number, number],
    /**
     * Half the width of the boat for hits: smaller = easier. An obstacle hits when it is closer to the
     * middle than this + its own halfWidth (590 to 660 pixels). Keep sideRange bigger than that.
     */
    boatHalfWidth: 470,
  },

  /** How fast the boat moves sideways with the wheel turned all the way (game pixels per second). */
  STEER_SPEED: 400,
  WHEEL: {
    /** The wheel can be turned this far (degrees) to each side... */
    maxAngle: 160,
    /** ...and steers at full strength from this angle on. */
    fullSteerAngle: 100,
    /** When let go, the wheel turns back this fast (degrees per second). */
    returnSpeed: 90,
    /** How close (px) to the middle of the wheel the hand has to be to grab it. */
    grabRadius: 310,
  },

  WATER: {
    /** First splash after this many seconds, then one every few seconds (random between these). */
    firstSplash: 3,
    splashEvery: [7, 11] as [number, number],
    /** This many buckets of water in the boat = as low as it sinks. */
    maxBuckets: 6,
    /** How far (px) a full boat sits lower. It never sinks further. */
    maxSink: 150,
    /** How high the splashes of water come into the boat: bigger number = higher. The puddles stay put. */
    splashLift: 100,
    /** Splashes stay at least this far (px) from the left and right side of the screen. */
    splashEdgeMargin: 420,
    /** How long (ms) the bucket has to be on a puddle to fill. */
    fillTime: 500,
  },
};

// ---------------------------------------------------------------------------
// Layout. The assets are drawn for a 2160 x 1440 screen: DESIGN turns those
// sizes and positions into game coordinates.
// ---------------------------------------------------------------------------

export const DESIGN = GAME_WIDTH / 2160;
export const d = (value: number) => value * DESIGN;

/** The boat tilts around this point (bottom middle of the screen). */
export const PIVOT = { x: GAME_WIDTH / 2, y: GAME_HEIGHT };
/** Top middle of boot.svg (the top of the mast), relative to the pivot. */
export const BOAT = { x: d(1083) - PIVOT.x, y: d(545) - PIVOT.y, originX: 1547.3 / 3103 };
/** The middle of the wheel, relative to the pivot, and where that is inside stuur.svg. */
export const WHEEL = { x: d(1078) - PIVOT.x, y: d(1118) - PIVOT.y, originX: 293.57 / 594, originY: 288.7 / 590 };

/** The clouds hang on their strings: x = the string, y = top of the image. */
export const CLOUDS = [
  { key: 'av-cloud1', x: d(529), y: d(-1034), originX: 254.45 / 514 },
  { key: 'av-cloud2', x: d(1724), y: d(-1070), originX: 226.5 / 424 },
];

/** Top of the railing (game coordinates, boat not sunk). Splashes come in over it. */
export const RAIL = [
  [0, 975], [267, 908], [756, 813], [960, 787], [1156, 809], [1644, 903], [1920, 975],
] as const;

/** Where puddles can be on the deck (game coordinates, boat not sunk). */
export const PUDDLE_SPOTS = [
  { x: 480, y: 1170 }, { x: 650, y: 1095 }, { x: 270, y: 1215 },
  { x: 1450, y: 1170 }, { x: 1280, y: 1095 }, { x: 1660, y: 1215 },
];
/** The puddles that can lie on the deck: water01.svg, water02.svg and water03.svg. */
export const PUDDLE_KEYS = ['av-puddle1', 'av-puddle2', 'av-puddle3'];
/** How close the bucket has to be to a puddle (an oval: wider than high). */
export const PUDDLE_REACH = { x: 200, y: 170 };

/** Where player 2's hand and the bucket start. */
export const HAND_START = { x: d(1210), y: d(986) };
export const BUCKET_START = { x: d(565), y: d(1150) };
/** The player labels next to the bucket and the hand. */
/** The bucket and the hand are this much of their drawn size (a bit smaller, so they cover less). */
export const TOOL_SCALE = 0.85;
export const LABEL_OFFSET = {
  bucket: { x: d(200) * TOOL_SCALE, y: d(-182) * TOOL_SCALE },
  hand: { x: d(207) * TOOL_SCALE, y: d(-120) * TOOL_SCALE },
};

// Title and intro.

/**
 * The title drawing (background/avontuur.svg): where its middle is on screen, and how big it is
 * drawn (1 = as big as in the file).
 */
export const TITLE = { x: d(1070), y: d(725), scale: d(1) };
/** The texts of the countdown ("Hou je klaar!", 3, 2, 1, "Start!") are a bit tilted, one after the other (degrees). */
export const COUNTDOWN_ANGLES = [4, 0, 0, 4, 0, 3, -4, -3];
/** Where the bucket and the hand are on the title screen and in the intro. */
export const TOOL_SPOTS = {
  title: { bucket: { x: d(617), y: d(495) }, hand: { x: d(1666), y: d(928) } },
  intro: { bucket: { x: d(684), y: d(808) }, hand: { x: d(1749), y: d(753) } },
};
/** The intro sign hangs from the top (its post goes up off the screen). y = top of the image. */
export const SIGN = { x: GAME_WIDTH / 2, y: -155 };
/** Per player: the heading at the top and where the step pill would like to be (see tutorialSteps.ts). */
export const TUTORIAL_SIDES = [
  { player: 1, heading: TEXTS.avontuur.tutorial.heading[1], stepX: 478 },
  { player: 2, heading: TEXTS.avontuur.tutorial.heading[2], stepX: 1458 },
] as const;
/**
 * The mini tutorial. Player 1: hold the bucket above the puddle until it is full, then
 * press the button. Player 2: turn the small wheel to the left and then to the right.
 */
export const PRACTICE = {
  puddle: { x: 467, y: 873 },
  /** size = compared to wheel.svg. */
  wheel: { x: 1461, y: 726, size: 0.9, grabRadius: 210, turn: 70 },
  steps: {
    fill: { number: '1/2', text: TEXTS.avontuur.tutorial.steps.fill },
    throw: { number: '2/2', text: TEXTS.avontuur.tutorial.steps.throw, icon: 'button' },
    grab: { number: '1/2', text: TEXTS.avontuur.tutorial.steps.grab, icon: 'button' },
    steer: { number: '2/2', text: TEXTS.avontuur.tutorial.steps.steer, icon: 'turn' },
  } satisfies Record<string, StepContent>,
  /** After both are done, this long (ms) before the intro goes. */
  doneDelay: 900,
};
/** How far down the boat waits (out of view) during the title and intro. */
export const BOAT_HIDDEN_DROP = 900;
/** How long (ms) the boat and the tools take to get in place after the intro. */
export const START_TIME = 1600;

export interface ObstacleDef {
  key: string;
  file: string;
  /** Where the bottom middle of the drawing is in the image (fractions). */
  originX: number;
  originY: number;
  /** Half the width for hits (game pixels, at full size). */
  halfWidth: number;
  /** How deep it sits in its wave (game pixels, at full size). */
  sunk: number;
  /** Animals bob up and down. */
  bob: number;
  /**
   * The bottom must never show: it sits `sunk` below the deepest dip of its
   * wave (not just below the middle of the wave), and only bobs further down.
   */
  keepBottomHidden?: boolean;
}

export const OBSTACLES: ObstacleDef[] = [
  { key: 'av-rock1', file: 'obstakels/steen01.svg', originX: 294 / 599, originY: 790 / 801, halfWidth: 170, sunk: 90, bob: 0 },
  { key: 'av-rock2', file: 'obstakels/steen02.svg', originX: 191.6 / 393, originY: 961 / 974, halfWidth: 110, sunk: 90, bob: 0 },
  { key: 'av-rock3', file: 'obstakels/steen03.svg', originX: 262 / 535, originY: 1011 / 1022, halfWidth: 140, sunk: 90, bob: 0 },
  { key: 'av-whale', file: 'obstakels/walvis.svg', originX: 335 / 679, originY: 549 / 676, halfWidth: 190, sunk: 20, bob: 22, keepBottomHidden: true },
  { key: 'av-croc', file: 'obstakels/tik-tok-krokodil.svg', originX: 252 / 512, originY: 616 / 641, halfWidth: 160, sunk: 50, bob: 22, keepBottomHidden: true },
];

/**
 * Obstacles ride on a wave. p = how close the wave is (0 = horizon).
 * At HIT_P it reaches the boat; between there and GONE_P it goes down and is gone.
 */
export const HIT_P = 0.62;
export const GONE_P = 0.84;

/** How much lower than in the design the island (with chest and book) is. */
export const ISLAND_DOWN = 30;
/** The island (with the chest on it): where its bottom middle ends up, and its size there. */
export const ISLAND = { x: d(1080), bottom: d(1313) + ISLAND_DOWN, scale: DESIGN, startScale: 0.1 };
/** The chest and the book, as positions in the design (bottom middle of the chest, middle of the book). */
export const CHEST = { x: d(1080), bottom: d(1017) + ISLAND_DOWN };
export const CHEST_BOOK = { x: d(1083), y: d(575) + ISLAND_DOWN };
/** How far down the boat goes when we arrive at the island. */
export const ARRIVE_BOAT_DROP = d(520);
/** How long (seconds) the island takes to come closer. */
export const ARRIVE_TIME = 5;

/**
 * The voyage bar at the top: how far it still is to the island. A small boat sails
 * along on the water (the fill) to the chest at the end. x/y = the middle of the bar.
 */
export const VOYAGE_BAR = { x: GAME_WIDTH / 2, y: 118, width: 560, height: 20, border: 5, boatWidth: 116, chestWidth: 78 };
/** The water is the blue of the sea (the light blue of the other bars would vanish against the sky). */
export const VOYAGE_BAR_COLOR = { border: 0xffffff, track: 0x03314e, water: 0x3d9fd0 };
/**
 * The island comes closer between the waves, like a wave itself (0 = horizon, 1 = off the screen).
 * When it stops, the wave in front of it is always here: below the chest, over the island's bottom
 * edge. Bigger = that wave ends up lower.
 */
export const SHORE_WAVE_P = 0.74;
/** The book at the end: it grows in the middle (closed), then opens (see bookRecommendations.ts). */
export const BOOK = { y: 650, closedWidth: 600 };
/** What is in the open book: four adventure books to read next. */
export const BOOK_PAGES: BookPages = {
  title: TEXTS.avontuur.bookPages.title,
  subtitle: TEXTS.avontuur.bookPages.subtitle,
  stamp: TEXTS.avontuur.bookPages.stamp,
  // Taller than the others: the bookmark hangs further down.
  book: { file: `${PATH}background/book-open.svg`, fileWidth: 2086, fileHeight: 1547 },
  books: recommendations.avontuur,
};

/** Player 1's keys for testing (positions: ZQSD on AZERTY) and the arrows. */
export const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

/** Draw order (higher = on top). The waves and obstacles are between SEA.depth and SEA.depth + 1. */
export const DEPTH = {
  clouds: 1,
  boat: 20,
  splash: 22,
  /** The voyage bar at the top. */
  hud: 26,
  overlay: 30,
  book: 31,
  intro: 35,
  practice: 36,
  /** Under the bucket and the hand, so they stay in front when they go over it. */
  backButton: 38,
  tools: 40,
};

/** The images that are bigger than the GPU allows at RENDER_SCALE are loaded a bit smaller. */
export const LOAD_SCALE: Record<string, number> = { 'av-boat': 1.31, 'av-island': 1.59 };
export const loadScale = (key: string) => LOAD_SCALE[key] ?? RENDER_SCALE;

/**
 * title/intro = busy animating; titleReady = waiting for a button press;
 * tutorial = both players try their job once;
 * starting = from the intro to the game; leaving = back to the menu.
 */
