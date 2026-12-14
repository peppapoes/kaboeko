/*
 * Alle getallen van de Humor-game: posities, groottes, tijden en moeilijkheid.
 * Posities zijn in spelcoördinaten (1920 x 1280), tijden in ms.
 */

import { GAME_HEIGHT, GAME_WIDTH } from '../../config';
import recommendations from '../../data/recommendations.json';
import type { BookPages } from '../../shared/bookRecommendations';
import type { StepContent } from '../../shared/tutorialSteps';
import { TEXTS } from '../../shared/texts';

export const PATH = 'assets/minigame-komedie/';

// Moeilijkheid en snelheid

export const CONFIG = {
  CHARACTERS_PER_ROUND: 4,
  /** Na zo lang zonder juiste worp wiebelt het juiste personage. */
  HINT_DELAY: 8000,
  THROW_COOLDOWN: 250,
  BALLOON_FLIGHT_TIME: 300,
  BALLOON_ARC_HEIGHT: 120,
  BALLOON_END_WIDTH: 70,
  /** Extra ruimte rond een personage die nog als raak telt. */
  HITBOX_PADDING: 100,
  /** Binnen deze tijd moeten beide spelers het juiste personage raken. */
  TEAM_HIT_WINDOW: 3000,
  SPLASH_BEFORE_SPOTLIGHT: 700,
  REVEAL_TIME: 2400,
  NEXT_QUOTE_DELAY: 1000,
  WRONG_TIME: 1000,
  SPEED: {
    /** Wandelsnelheid (pixels per seconde). Hieronder zijn tijden in seconden. */
    walk: 110,
    peekHidden: [1.2, 3] as [number, number],
    peekMove: 0.5,
    peekHold: 2.4,
    peekHiddenHint: 0.5,
    ball: 85,
    cannonFlightTime: 4.5,
    cannonPause: 1.2,
    swingTime: 18,
    swingAngle: 42,
    fallEvery: [4, 7] as [number, number],
  },
};

// Opmaak

export const TITLE_SVG_CENTER = { x: 512, y: 317 };
export const TITLE = { x: 918, y: 627, scale: 0.898 };

export const TOOL_SPOTS = {
  title: { blue: { x: 359, y: 462, width: 230 }, red: { x: 1292, y: 908, width: 230 } },
};
export const SIGN = { x: GAME_WIDTH / 2, y: -135, scale: 0.88, angle: -2.5 };
/** De oefening in de uitleg. */
export const PRACTICE = {
  targets: { 1: { x: 449, y: 681 }, 2: { x: 1461, y: 681 } } as const,
  width: 410,
  hitRadius: 185,
  heading: TEXTS.komedie.tutorial.heading,
  stepX: { 1: 449, 2: 1461 } as const,
  steps: {
    aim: { number: '1/2', text: TEXTS.komedie.tutorial.steps.aim, icon: 'aim' },
    throw: { number: '2/2', text: TEXTS.komedie.tutorial.steps.throw, icon: 'button' },
  } satisfies Record<string, StepContent>,
  launchY: GAME_HEIGHT + 150,
  doneDelay: 900,
};

/** Wandelaars: hoogte van hun voeten en waar ze omdraaien. */
export const FLOOR_Y = 1190;
export const WALK_RANGE = { min: 520, max: 1720 };
export const PODIUM = {
  x: 952, y: 970, width: 485, height: 360,
  hiddenFeetY: 1250, up: 270, sideX: 235, sideFeetY: 1136, sideLean: 14, cropY: 1142,
};
export const PODIUM_SVG = { width: 627, contentHeight: 255, height: 285 };
export const BALL = { width: 337, y: 1235, minX: 1480, maxX: 1720 };
export const TRAPEZE = { x: GAME_WIDTH / 2, y: -1300, rope: 1920 };
export const SWING_SVG = { width: 302, height: 1029, ropesX: 152, barY: 990, ropeXs: [25, 279], ropeWidth: 12, color: 0xead323, scale: 1.15 };
export const QUOTE_SIGN = { x: GAME_WIDTH / 2, y: -14, width: 700 };
export const SPOTLIGHT = {
  dim: 0.7,
  x: 960, y: 640, maxWidth: 800, maxHeight: 720,
  bubble: { dx: -400, dy: -235, width: 540, scale: 1.15, angle: -10 },
};
export const FOUT = { width: 230 };
export const TEAM_MARK = { width: 70, dx: 40 };
export const LAUNCH = { 1: { x: 700, y: 1250 }, 2: { x: 1213, y: 1250 } } as const;
export const LAUNCH_WIDTH = 190;
export const AIM_WIDTH = 110;
export const AIM_LABEL_OFFSET = { x: 130, y: 70 };
export const CANNON = { x: 205, y: 1090, width: 650, muzzle: { x: 0.84, y: 0.19 } };
export const CANNON_SHOT = { control: { x: 1100, y: 250 }, end: { x: GAME_WIDTH + 320, y: 480 } };
export const BOOK = { x: GAME_WIDTH / 2, y: 650, flyWidth: 150, closedWidth: 600 };
export const BOOK_PAGES: BookPages = {
  title: TEXTS.komedie.bookPages.title,
  subtitle: TEXTS.komedie.bookPages.subtitle,
  stamp: TEXTS.komedie.bookPages.stamp,
  book: { file: `${PATH}background/book-open.svg`, fileWidth: 2137, fileHeight: 1417 },
  books: recommendations.komedie,
};

/** Tekenvolgorde (hoger = bovenop). */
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
