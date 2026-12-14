/*
 * Alle getallen van de Geschiedenis-game: posities, groottes en moeilijkheid.
 * Posities zijn in spelcoördinaten (1920 x 1280).
 */

import { GAME_HEIGHT, GAME_WIDTH } from '../../config';
import recommendations from '../../data/recommendations.json';
import type { BookPages } from '../../shared/bookRecommendations';
import type { StepContent } from '../../shared/tutorialSteps';
import type { CardLook } from '../../shared/quoteCard';
import { TEXTS } from '../../shared/texts';

export const PATH = 'assets/minigame-geschiedenis/';

// Moeilijkheid en groottes

/** Gebied in de zandbak waar voorwerpen verstopt kunnen worden. */
export const DIG_AREA = { x: 280, y: 520, width: 1360, height: 620 };
export const MIN_DISTANCE_FROM_TROWEL = 350;
/** Zo dicht moet de schep bij het voorwerp zijn om te graven. */
export const DIG_RADIUS = 180;
/** Zoveel moet de schep bewegen om op te graven: meer = moeilijker. */
export const DIG_EFFORT = 1750;
/** Hetzelfde voor de grapjes (korter). */
export const FAKE_DIG_EFFORT = 700;
export const BURIED_SIZE = 260;
export const CLEAN_SIZE = 780;
export const DUST_PER_FIND = 4;
export const DUST_SIZE = 210;
export const DUST_MIN_DISTANCE = 190;
/** Zoveel moet de borstel bewegen om proper te maken: meer = moeilijker. */
export const BRUSH_EFFORT = 3000;
export const DUST_MIN_ALPHA = 0.1;
export const PROGRESS_BAR = { digWidth: 220, cleanWidth: 360, height: 20, border: 5, digOffsetY: -175, cleanY: GAME_HEIGHT / 2 + 445 };
export const PROGRESS_COLOR = { border: 0xffffff, track: 0x03314e, dig: 0xa8e4f0, clean: 0xd23636 };

// Titelscherm
export const TITLE = { x: GAME_WIDTH / 2, y: 645, scale: 0.87 };

export const TOOL_SPOTS = {
  title: { brush: { x: 581, y: 419, width: 194 }, trowel: { x: 1459, y: 830, width: 204 } },
  intro: { brush: { x: 1640, y: 628, width: 218 }, trowel: { x: 539, y: 951, width: 207 } },
};

// Borden bovenaan
export const SIGN_X = [395, 766, 1140, 1512];
export const SIGN_TOP_Y = -45;
export const SIGN_WIDTH = 318;
export const SIGN_BOARD = { x: 142, y: 495, width: 830, height: 438 };
export const SIGN_BOARD_COLOR = 0x743e21;

export const SIGNS = [
  { key: 'gs-sign-trex', file: 'signs/trex-sign.png' },
  { key: 'gs-sign-sarcofaag', file: 'signs/sarcofaag-sign.png' },
  { key: 'gs-sign-helmet', file: 'signs/helmet-sign.png' },
  { key: 'gs-sign-sword', file: 'signs/sword-sign.png' },
];

export const INTRO_SIGN = { key: 'gs-intro-sign', file: 'tutorial/sign.svg', x: 955, y: -90, scale: 0.88, angle: 2.5 };
/** De oefening in de uitleg. */
export const PRACTICE = {
  coin: { 1: { x: 420, y: 685 }, 2: { x: 1440, y: 690 }, width: 310 },
  sand: { width: 350, radius: 175, effort: DIG_EFFORT, barOffsetY: -195 },
  dust: { count: 3, size: 115, radius: 80, effort: 1000, barOffsetY: -195 },
  objectSign: { x: 1705, y: 947, width: 437, angle: -3, hole: { x: 186 / 488, y: 121 / 252 }, coinWidth: 100 },
  heading: TEXTS.geschiedenis.tutorial.heading,
  stepX: { 1: 443, 2: 1436 },
  steps: {
    dig: { number: '1/2', text: TEXTS.geschiedenis.tutorial.steps.dig, icon: 'twoWay' },
    pickUp: { number: '2/2', text: TEXTS.geschiedenis.tutorial.steps.pickUp, icon: 'button' },
    brush: { number: '1/2', text: TEXTS.geschiedenis.tutorial.steps.brush, icon: 'twoWay' },
    place: { number: '2/2', text: TEXTS.geschiedenis.tutorial.steps.place, icon: 'button' },
  } satisfies Record<string, StepContent>,
  doneDelay: 900,
};
export const TURN_MESSAGE = {
  p1: { text: TEXTS.geschiedenis.turns.p1, y: 510 },
  p2: { text: TEXTS.geschiedenis.turns.p2, y: 160 },
  fontSize: 130,
  time: 2000,
};
export const FONT = 'Oswald';

export interface FindDef {
  key: string;
  file: string;
  /** real = op een bord, fake = grapje, book = laatste vondst */
  kind: 'real' | 'fake' | 'book';
  sign?: number;
  quote?: { card: keyof typeof TEXTS.geschiedenis.quoteCards; x: number; y: number };
}

/** Quotekaartjes */
export const QUOTE_SCALE = 0.84;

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
export const BOOK_PAGES: BookPages = {
  title: TEXTS.geschiedenis.bookPages.title,
  subtitle: TEXTS.geschiedenis.bookPages.subtitle,
  stamp: TEXTS.geschiedenis.bookPages.stamp,
  book: { file: `${PATH}background/book-open.svg`, fileWidth: 2086, fileHeight: 1545 },
  books: recommendations.geschiedenis,
};

export const SPARKLES = { count: 5, radius: 150, minSize: 100, maxSize: 160 };

export const GEFOPT = { width: 220, showTime: 1600 };

/** Tekenvolgorde (hoger = bovenop). */
export const DEPTH = {
  sandbox: 1,
  buried: 2,
  signs: 3,
  backButton: 6,
  overlay: 10,
  active: 11,
  quote: 12,
  backdrop: 5,
  card: 15,
  tool: 20,
};
