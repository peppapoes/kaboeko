/*
 * Alle getallen van de Detective-game: posities, groottes en tijden.
 * Posities zijn in spelcoördinaten (1920 x 1280), tijden in ms.
 */

import { GAME_HEIGHT, GAME_WIDTH } from '../../config';
import recommendations from '../../data/recommendations.json';
import type { BookPages } from '../../shared/bookRecommendations';
import type { Player, StepContent } from '../../shared/tutorialSteps';
import { TEXTS } from '../../shared/texts';

export const PATH = 'assets/minigame-detective/';

// Opmaak

export const TITLE_SVG_CENTER = { x: 837, y: 371 };
export const TITLE_BIG = { x: 965, y: 588, scale: 0.89 };

/** Net en vergrootglas (width = breedte op het scherm). */
export const TOOL_SPOTS = {
  title: { net: { x: 234, y: 406, width: 370 }, glass: { x: 1444, y: 801, width: 268 } },
  intro: { net: { x: 1330, y: 930, width: 380 }, glass: { x: 650, y: 700, width: 268 } },
};

export const BOTTOM_Y = GAME_HEIGHT + 40;
export const INTRO_SIGN = { key: 'dt-intro-sign', file: 'tutorial/sign.svg', x: GAME_WIDTH / 2, y: -165, scale: 0.88, angle: -2.5 };
/** De oefening in de uitleg (feet = voeten van het mannetje, hole = plek op het bord). */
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
    aspect: 252 / 488,
    hole: { x: 191 / 488, y: 118 / 252 },
    figureHeight: 125,
  },
  heading: TEXTS.detective.tutorial.heading as Record<Player, string>,
  stepX: { 1: 445, 2: 1445 } as Record<Player, number>,
  steps: {
    search: { number: '1/2', text: TEXTS.detective.tutorial.steps.search, icon: 'move' },
    note: { number: '2/2', text: TEXTS.detective.tutorial.steps.note, icon: 'button' },
    goTo: { number: '1/2', text: TEXTS.detective.tutorial.steps.goTo, icon: 'move' },
    catch: { number: '2/2', text: TEXTS.detective.tutorial.steps.catch, icon: 'button' },
  } satisfies Record<string, StepContent>,
  /** Hint: licht de aanwijzing op als speler 1 ze niet vindt. */
  hint: { delay: 6000, every: 4500, time: 450, blinks: 2, glowSize: 130 },
  doneDelay: 900,
};
export const FONT = 'Oswald';

export const BOOK_PAGES: BookPages = {
  title: TEXTS.detective.bookPages.title,
  subtitle: TEXTS.detective.bookPages.subtitle,
  stamp: TEXTS.detective.bookPages.stamp,
  book: { file: `${PATH}background/book-open.svg`, fileWidth: 2086, fileHeight: 1508, offsetY: 43 },
  books: recommendations.detective,
};

/** Tekenvolgorde (hoger = bovenop). */
export const DEPTH = {
  background: 0,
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

// Spel

export const BOOKCASES = [
  { key: 'dt-case-l', file: 'background/boekenkast-L.svg', x: 546, y: 612, height: 1063 },
  { key: 'dt-case-r', file: 'background/boekenkast-R.svg', x: 1388, y: 612, height: 1063 },
];

export type ClueId = 'footprints' | 'cloth' | 'moustache';

/** Aanwijzingen: waar ze verstopt zijn en hun regel in het notitieboek. */
export const CLUES: { id: ClueId; key: string; file: string; x: number; y: number; width: number; tipKey: string; tipFile: string }[] = [
  { id: 'cloth', key: 'dt-clue-cloth', file: 'clues/stukje-textiel.svg', x: 738, y: 160, width: 185, tipKey: 'dt-tip-cloth', tipFile: 'clues/stof-tip.svg' },
  { id: 'footprints', key: 'dt-clue-footprints', file: 'clues/voetstappen.svg', x: 1490, y: 1200, width: 430, tipKey: 'dt-tip-footprints', tipFile: 'clues/voetafdruk-tip.svg' },
  { id: 'moustache', key: 'dt-clue-moustache', file: 'clues/kamensnorwax.svg', x: 1580, y: 726, width: 165, tipKey: 'dt-tip-moustache', tipFile: 'clues/snor-tip.svg' },
];

/** Aanwijzingen zijn alleen te zien onder het vergrootglas (distance = dichtbij genoeg om te klikken). */
export const CLUE_HOVER = { distance: 20, grow: 1.15, reveal: { full: 30, none: 160 } };

/** Verdachten (quote = tekst als je hem aanwijst, clues = welke aanwijzingen passen). */
export const SUSPECTS: {
  key: string;
  file: string;
  height: number;
  thief?: boolean;
  quote?: keyof typeof TEXTS.detective.quoteCards;
  clues: Record<ClueId, boolean>;
}[] = [
  { key: 'dt-moriarty', file: 'characters/professor-moriarty.svg', height: 568, quote: 'moriarty', clues: { footprints: true, cloth: false, moustache: false } },
  { key: 'dt-wolf', file: 'characters/wolf.svg', height: 490, quote: 'wolf', clues: { footprints: false, cloth: false, moustache: false } },
  { key: 'dt-bowler', file: 'characters/man-bolhoed.svg', height: 545, thief: true, quote: 'grondijs', clues: { footprints: true, cloth: true, moustache: true } },
  { key: 'dt-hook', file: 'characters/kapitein-haak.svg', height: 545, quote: 'haak', clues: { footprints: true, cloth: false, moustache: true } },
];

export const WRONG = { foutWidth: 200, foutX: 0.18, foutY: 0.02, quoteScale: 0.7, quoteY: 0.72, time: 3000 };

/** Handje van elke speler boven de gekozen verdachte. */
export const CHOICE_HAND = { height: 90, dx: 34, aboveHead: 55 };

export const ENDING = {
  thief: { x: 380, y: 1160, height: 930 },
  quote: { x: 840, y: 280, scale: 0.86 },
  sign: { key: 'dt-sign-proficiat', file: 'signs/sign-proficiat.svg', x: 1410, bottomY: GAME_HEIGHT + 60, width: 780 },
  bookDelay: 5500,
};

/** Hoe verdachten rondlopen (time = tijd om het scherm over te steken). */
export const WALK = {
  front: { y: 1270, height: 680 },
  back: { y: 1150, height: 620 },
  time: 8000,
  /** Soms haast er een voorbij: kans (0..1) en zijn tijd. */
  fastChance: 0.25,
  fastTime: 2600,
  peekTime: 1800,
  pause: 1300,
};
/** Bord "Verdachten" rechts (getallen zijn delen van de afbeelding). */
export const SUSPECT_SIGN = {
  key: 'dt-sign-suspects',
  file: 'signs/verdachtes-sign.svg',
  width: 651,
  height: 852,
  x: 1566,
  y: 110,
  scale: 0.84,
  foldedOffset: 0.49,
  openTime: 1800,
  slots: {
    'dt-hook': { x: 0.343, y: 0.19 },
    'dt-wolf': { x: 0.343, y: 0.387 },
    'dt-moriarty': { x: 0.343, y: 0.594 },
    'dt-bowler': { x: 0.343, y: 0.81 },
  } as Record<string, { x: number; y: number }>,
  cover: { x: 0.353, width: 0.28 },
  slotWidth: 0.29,
  slotHeight: 0.2,
  board: 0x743e21,
};

/** Notitieboek: klein in de hoek of groot vooraan. */
export const NOTEBOOK = {
  key: 'dt-notebook',
  file: 'signs/notitieboekje.svg',
  width: 578,
  height: 860,
  corner: { x: 292, y: 1356, scale: 0.83, angle: 3 },
  upMargin: 120,
  slots: [0.38, 0.61, 0.83].map((y) => ({ x: 0.56, y })),
  tipWidth: 0.62,
  counter: { x: 0.828, y: 0.191, size: 35, angle: -3.6 },
};

/** Rij verdachten bij het beschuldigen (feet = y). */
export const LINEUP = { xs: [239, 632, 1133, 1604], y: 990 };
export const ACCUSE_SIGN = { key: 'dt-sign2', file: 'signs/sign2.svg', y: -235, scale: 0.9 };
export const NOTEBOOK_ROW = { key: 'dt-notebook-row', file: 'signs/notitieboek-horizontaal.svg', y: 1059, width: 1818 };

/** Vergrootglas en net als cursor (origin = het klikpunt in de afbeelding). */
export const GLASS_TOOL = { width: 300, originX: 0.36, originY: 0.33 };
export const NET_TOOL = { width: 380, originX: 0.55, originY: 0.28 };
export const TOOL_LABEL = { glass: { x: -70, y: 160 }, net: { x: 110, y: 170 } };
