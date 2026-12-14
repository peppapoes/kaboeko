/*
 * Alle getallen van de Fantasie-game: posities, groottes, tijden en moeilijkheid.
 * Posities zijn in spelcoördinaten (1920 x 1280), tijden in ms.
 */

import { GAME_WIDTH } from '../../config';
import recommendations from '../../data/recommendations.json';
import type { BookPages } from '../../shared/bookRecommendations';
import { TEXTS } from '../../shared/texts';

export const PATH = 'assets/minigame-fantasie/';

// Opmaak

export const TITLE = { x: GAME_WIDTH / 2, y: 640, scale: 1 };
export const TITLE_LETTER_ANGLES = [-4, 3, -2, 4, -3, 2, -4, 3];

/** Toverstaf en paraplu op de titel en in de uitleg (height = hoogte op het scherm). */
export const PROP_SPOTS = {
  title: {
    umbrella: { x: 540, y: 340, height: 250, angle: -20 },
    wand: { x: 1400, y: 860, height: 300, angle: 25 },
  },
  intro: {
    umbrella: { x: 430, y: 690, height: 335, angle: 0 },
    wand: { x: 1820, y: 900, height: 222, angle: 0 },
  },
};

/** Het boek op het einde. */
export const BOOK = {
  closedKey: 'fantasy-book',
  closedFile: 'assets/minigame-fantasie/background/fantasie-boek.svg',
  fileWidth: 1457,
  fileHeight: 1448,
  closedHeight: 420,
  openDelay: 2200,
};
export const BOOK_PAGES: BookPages = {
  title: TEXTS.fantasie.bookPages.title,
  subtitle: TEXTS.fantasie.bookPages.subtitle,
  stamp: TEXTS.fantasie.bookPages.stamp,
  book: { file: `${PATH}background/book-open.svg`, fileWidth: 2086, fileHeight: 1465 },
  books: recommendations.fantasie,
};
/** Verdwijnen van de heks: gezicht vasthouden, dan de "poef"-wolk. */
export const WITCH_END = { holdTime: 1300, cloudTime: 1300 };

// Spel (hier aanpassen om het makkelijker of moeilijker te maken)

export const WITCH = { x: 960, bottomY: 900, scale: 0.68, health: 100 };
/** Fases van de heks, van niet geraakt tot bijna verslagen. De getallen zijn het midden
 * van haar voeten in elke tekening. */
export const WITCH_PHASES = [
  { idle: 331, windUp: 381, attack: 380.5, hit: 240 },
  { idle: 332.5, windUp: 381, attack: 381, hit: 240 },
  { idle: 331.5, windUp: 380, attack: 380, hit: 241 },
  { idle: 325, windUp: 447.5, attack: 448, hit: 237 },
];
export const WITCH_POSE_FILES = { idle: 'default', windUp: 'attack02', attack: 'attack01', hit: 'aangevallen' };
export type WitchPose = keyof typeof WITCH_POSE_FILES;
export const WITCH_FEET_OFFSET = 42.5;
export const witchKey = (phase: number, pose: WitchPose) => `fantasy-witch-${phase + 1}-${pose}`;
export const WITCH_POSE_TIME = { attack: 700, hit: 800 };
/** Levens die de heks verliest per treffer. */
export const DAMAGE = { bounce: 10, spell: 12 };
/** Levens die ze terugkrijgt als een aanval niet gevangen wordt. */
export const HEAL_ON_MISS = 6;

export const HEALTH_BAR = { x: 960 - 230 + 20, y: 165, width: 460, height: 28, border: 5, heartSize: 76 };

/** Wat de spelers vasthouden (badge = plek van het spelerlabel). */
export const PLAYER_PROPS = {
  umbrella: { openWidth: 315, closedHeight: 355, badge: { x: 68, y: 180 }, openBadgeY: 215 },
  wand: { height: 210, badge: { x: 190, y: 197 } },
};
/** Punt van de toverstaf in de afbeelding (0..1). */
export const WAND_TIP = { x: 0.15, y: 0.04 };

export const ATTACK = {
  firstDelay: 3500,
  minPause: 2500,
  maxPause: 4500,
  /** Langer = makkelijker. */
  flyTime: 3200,
  targetArea: { x: 200, y: 860, width: 1520, height: 260 },
  /** Zo dicht moet de open paraplu bij de cirkel zijn om terug te kaatsen. */
  blockRadius: 220,
  closeAfterBounce: 600,
  monkeySize: 230,
  potionSize: 140,
};

export const SPELL_AREA = {
  x: 1520,
  y: 680,
  size: 440,
  backdrop: 0.72,
};
export const SPELL = {
  firstDelay: 1500,
  nextDelay: 1200,
  dotSpacing: 42,
  /** Groter = makkelijker. */
  hitRadius: 70,
  /** Puntjes die overgeslagen mogen worden. */
  lookAhead: 2,
  /** Verder van de lijn = opnieuw beginnen. */
  strayRadius: 100,
  /** Oefenspreuk: makkelijker. */
  practiceHitRadius: 115,
};
export const PLAYER_COLOR = { p1: 0x2b69b4, p2: 0xd23636 };
export const SPELL_COLOR = PLAYER_COLOR.p2;
/** Kaartje boven de spreuk (posities in SVG-pixels). */
export const QUOTE = {
  key: 'fantasy-quote',
  svgWidth: 782,
  svgHeight: 358,
  width: 540,
  x: -20,
  overlap: 55,
  angle: -7.3,
  text: { x: 392, y: 179 },
};
export const PATRONUS = { size: 260, alpha: 0.85, runTime: 1100 };

export const PATRONUS_KEY = 'fantasy-hert';
/** De pen wordt halverwege de vlucht (changeAt, 0..1) een zwaard. */
export const PEN_SWORD = {
  penKey: 'fantasy-pen',
  swordKey: 'fantasy-sword',
  penSize: 130,
  swordSize: 260,
  flyTime: 1000,
  arc: 240,
  spins: 3,
  changeAt: 0.45,
};

/** Tekenvolgorde (hoger = bovenop). */
export const DEPTH = {
  background: 0,
  marker: 3,
  witch: 4,
  projectile: 5,
  spell: 2,
  hud: 8,
  smoke: 11,
  backdrop: 13,
  backButton: 14,
  card: 15,
  practice: 15.5,
  players: 16,
  introProp: 16,
  book: 18,
};
