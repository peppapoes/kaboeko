/*
 * Alle getallen van de Avontuur-game: posities, groottes, tijden en moeilijkheid.
 * Posities zijn in spelcoördinaten (1920 x 1280).
 */

import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE } from '../../config';
import recommendations from '../../data/recommendations.json';
import type { BookPages } from '../../shared/bookRecommendations';
import type { StepContent } from '../../shared/tutorialSteps';
import { TEXTS } from '../../shared/texts';

export const PATH = 'assets/minigame-adventure/';

// Moeilijkheid en snelheid

export const CONFIG = {
  /** Hoe lang er gevaren wordt voor het eiland verschijnt (seconden). */
  VOYAGE_TIME: 60,
  /** Snelheid van de golven (1 = in één seconde van de horizon tot van het scherm). */
  WAVE_SPEED: 0.09,

  OBSTACLES: {
    firstAfter: 4,
    everyWaves: [3, 4] as [number, number],
    /** Kans dat een obstakel recht vooruit ligt. */
    aheadChance: 0.75,
    aheadRange: 200,
    sideRange: [760, 950] as [number, number],
    /** Halve breedte van de boot voor botsingen: kleiner = makkelijker. */
    boatHalfWidth: 470,
  },

  STEER_SPEED: 400,
  WHEEL: {
    /** Het roer */
    maxAngle: 160,
    fullSteerAngle: 100,
    returnSpeed: 90,
    grabRadius: 310,
  },

  WATER: {
    firstSplash: 3,
    splashEvery: [7, 11] as [number, number],
    /** Zoveel emmers water = de boot zakt niet dieper. */
    maxBuckets: 6,
    maxSink: 150,
    splashLift: 100,
    splashEdgeMargin: 420,
    /** Zo lang moet de emmer op een plas staan om te vullen (ms). */
    fillTime: 500,
  },
};

// Opmaak

export const DESIGN = GAME_WIDTH / 2160;
export const d = (value: number) => value * DESIGN;

export const PIVOT = { x: GAME_WIDTH / 2, y: GAME_HEIGHT };
export const BOAT = { x: d(1083) - PIVOT.x, y: d(545) - PIVOT.y, originX: 1547.3 / 3103 };
export const WHEEL = { x: d(1078) - PIVOT.x, y: d(1118) - PIVOT.y, originX: 293.57 / 594, originY: 288.7 / 590 };

export const CLOUDS = [
  { key: 'av-cloud1', x: d(529), y: d(-1034), originX: 254.45 / 514 },
  { key: 'av-cloud2', x: d(1724), y: d(-1070), originX: 226.5 / 424 },
];

/** Bovenkant van de reling: hier komt het water binnen. */
export const RAIL = [
  [0, 975], [267, 908], [756, 813], [960, 787], [1156, 809], [1644, 903], [1920, 975],
] as const;

/** Waar plassen op het dek kunnen liggen. */
export const PUDDLE_SPOTS = [
  { x: 480, y: 1170 }, { x: 650, y: 1095 }, { x: 270, y: 1215 },
  { x: 1450, y: 1170 }, { x: 1280, y: 1095 }, { x: 1660, y: 1215 },
];
export const PUDDLE_KEYS = ['av-puddle1', 'av-puddle2', 'av-puddle3'];
export const PUDDLE_REACH = { x: 200, y: 170 };

export const HAND_START = { x: d(1210), y: d(986) };
export const BUCKET_START = { x: d(565), y: d(1150) };
export const TOOL_SCALE = 0.85;
export const LABEL_OFFSET = {
  bucket: { x: d(200) * TOOL_SCALE, y: d(-182) * TOOL_SCALE },
  hand: { x: d(207) * TOOL_SCALE, y: d(-120) * TOOL_SCALE },
};

export const TITLE = { x: d(1070), y: d(725), scale: d(1) };
export const COUNTDOWN_ANGLES = [4, 0, 0, 4, 0, 3, -4, -3];
export const TOOL_SPOTS = {
  title: { bucket: { x: d(617), y: d(495) }, hand: { x: d(1666), y: d(928) } },
  intro: { bucket: { x: d(684), y: d(808) }, hand: { x: d(1749), y: d(753) } },
};
export const SIGN = { x: GAME_WIDTH / 2, y: -155 };
export const TUTORIAL_SIDES = [
  { player: 1, heading: TEXTS.avontuur.tutorial.heading[1], stepX: 478 },
  { player: 2, heading: TEXTS.avontuur.tutorial.heading[2], stepX: 1458 },
] as const;
/** De oefening in de uitleg. */
export const PRACTICE = {
  puddle: { x: 467, y: 873 },
  wheel: { x: 1461, y: 726, size: 0.9, grabRadius: 210, turn: 70 },
  steps: {
    fill: { number: '1/2', text: TEXTS.avontuur.tutorial.steps.fill },
    throw: { number: '2/2', text: TEXTS.avontuur.tutorial.steps.throw, icon: 'button' },
    grab: { number: '1/2', text: TEXTS.avontuur.tutorial.steps.grab, icon: 'button' },
    steer: { number: '2/2', text: TEXTS.avontuur.tutorial.steps.steer, icon: 'turn' },
  } satisfies Record<string, StepContent>,
  doneDelay: 900,
};
export const BOAT_HIDDEN_DROP = 900;
export const START_TIME = 1600;

export interface ObstacleDef {
  key: string;
  file: string;
  originX: number;
  originY: number;
  halfWidth: number;
  sunk: number;
  bob: number;
  keepBottomHidden?: boolean;
}

export const OBSTACLES: ObstacleDef[] = [
  { key: 'av-rock1', file: 'obstakels/steen01.svg', originX: 294 / 599, originY: 790 / 801, halfWidth: 170, sunk: 90, bob: 0 },
  { key: 'av-rock2', file: 'obstakels/steen02.svg', originX: 191.6 / 393, originY: 961 / 974, halfWidth: 110, sunk: 90, bob: 0 },
  { key: 'av-rock3', file: 'obstakels/steen03.svg', originX: 262 / 535, originY: 1011 / 1022, halfWidth: 140, sunk: 90, bob: 0 },
  { key: 'av-whale', file: 'obstakels/walvis.svg', originX: 335 / 679, originY: 549 / 676, halfWidth: 190, sunk: 20, bob: 22, keepBottomHidden: true },
  { key: 'av-croc', file: 'obstakels/tik-tok-krokodil.svg', originX: 252 / 512, originY: 616 / 641, halfWidth: 160, sunk: 50, bob: 22, keepBottomHidden: true },
];

/** Obstakels varen op een golf. p = hoe dichtbij (0 = horizon), bij HIT_P raken ze de boot. */
export const HIT_P = 0.62;
export const GONE_P = 0.84;

export const ISLAND_DOWN = 30;
export const ISLAND = { x: d(1080), bottom: d(1313) + ISLAND_DOWN, scale: DESIGN, startScale: 0.1 };
export const CHEST = { x: d(1080), bottom: d(1017) + ISLAND_DOWN };
export const CHEST_BOOK = { x: d(1083), y: d(575) + ISLAND_DOWN };
export const ARRIVE_BOAT_DROP = d(520);
export const ARRIVE_TIME = 5;

export const VOYAGE_BAR = { x: GAME_WIDTH / 2, y: 118, width: 560, height: 20, border: 5, boatWidth: 116, chestWidth: 78 };
export const VOYAGE_BAR_COLOR = { border: 0xffffff, track: 0x03314e, water: 0x3d9fd0 };
export const SHORE_WAVE_P = 0.74;
export const BOOK = { y: 650, closedWidth: 600 };
export const BOOK_PAGES: BookPages = {
  title: TEXTS.avontuur.bookPages.title,
  subtitle: TEXTS.avontuur.bookPages.subtitle,
  stamp: TEXTS.avontuur.bookPages.stamp,
  book: { file: `${PATH}background/book-open.svg`, fileWidth: 2086, fileHeight: 1547 },
  books: recommendations.avontuur,
};

export const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

/** Tekenvolgorde (hoger = bovenop). */
export const DEPTH = {
  clouds: 1,
  boat: 20,
  splash: 22,
  hud: 26,
  overlay: 30,
  book: 31,
  intro: 35,
  practice: 36,
  backButton: 38,
  tools: 40,
};

/** Te grote afbeeldingen worden wat kleiner geladen. */
export const LOAD_SCALE: Record<string, number> = { 'av-boat': 1.31, 'av-island': 1.59 };
export const loadScale = (key: string) => LOAD_SCALE[key] ?? RENDER_SCALE;

