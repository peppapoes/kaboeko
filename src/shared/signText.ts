import type { Scene } from 'phaser';
import { RENDER_SCALE } from '../config';

/*
 * Real text on a drawing: the drawing (a sign without text) and the text are put together into one
 * new picture, so the scene can move and turn it like any other picture.
 */

/** One line of text. Positions and size are in the pixels of the SVG file. */
export interface SignLine {
  text: string;
  /** The middle of the line. */
  x: number;
  /** The line the letters stand on. */
  y: number;
  size: number;
  bold?: boolean;
  color?: string;
  /** Turned around (x, y), in degrees (positive = clockwise). */
  angle?: number;
  /** Another font than the one of the wooden signs, and how thick it is. */
  font?: string;
  weight?: number;
}

/** The font of the wooden signs (see index.html). */
const FONT = 'Andika';

/**
 * The intro sign of a minigame: a title with a few lines of explanation under it.
 * `at` = the middle of the title and the line it stands on (every sign drawing is a bit different).
 */
export function introSignText({ title, body }: { title: string; body: string[] }, at: { x: number; y: number }): SignLine[] {
  return [
    { text: title, x: at.x, y: at.y, size: 41, bold: true },
    ...body.map((text, i) => ({ text, x: at.x + 1, y: at.y + 53 + i * 37, size: 28.2 })),
  ];
}

/** The sign of the calibration screen. */
export function calibrateSignText(lines: string[]): SignLine[] {
  return lines.map((text, i) => ({ text, x: 296.8, y: 339.8 + i * 47, size: 36, bold: true }));
}

/** The sign of the genre menu. */
export function genreSignText(lines: string[]): SignLine[] {
  return lines.map((text, i) => ({ text, x: 304.8, y: 334.7 + i * 47, size: 36, bold: true }));
}

/** Where the name stands on the label of each book in the menu (every label hangs a bit different). */
const GENRE_LABELS = {
  humor: { x: 198.4, y: 941.5, angle: 4.8 },
  geschiedenis: { x: 249.7, y: 920.9, angle: -2.1 },
  avontuur: { x: 236.8, y: 944, angle: -3.6 },
  detective: { x: 202.2, y: 928, angle: 4.4 },
  fantasie: { x: 254.6, y: 922, angle: -4 },
};
export type BookName = keyof typeof GENRE_LABELS;

/** The name of a genre on its book in the menu. */
export function genreNameText(book: BookName, name: string): SignLine[] {
  return [{ text: name, ...GENRE_LABELS[book], size: 25.1, color: '#03314E', font: 'Oswald', weight: 600 }];
}

/** Detective: "who is the thief?" (this sign hangs a bit crooked, so the text does too). */
export function accuseSignText({ title, body }: { title: string; body: string[] }): SignLine[] {
  return [
    { text: title, x: 445.7, y: 430.5, size: 46.7, bold: true, angle: -3 },
    ...body.map((text, i) => ({ text, x: 450.5 + i * 2, y: 492.1 + i * 42, size: 32, angle: -3 })),
  ];
}

/** Detective: the case is solved (crooked the other way). */
export function solvedSignText({ title, body }: { title: string; body: string[] }): SignLine[] {
  return [
    { text: title, x: 457.7, y: 182.2, size: 46.7, bold: true, angle: 5 },
    ...body.map((text, i) => ({ text, x: 450.9 - i * 3.6, y: 236.4 + i * 41.7, size: 32, angle: 5 })),
  ];
}

/** Detective: the name of the sign with the suspects, written from bottom to top on the white label. */
export function suspectsSignText(text: string): SignLine[] {
  return [{ text, x: 69.3, y: 132.1, size: 40, angle: -90, color: '#03314E', font: 'Oswald', weight: 400 }];
}

/** Detective: the handwriting in the notebook. */
const HANDWRITING = { font: 'Marck Script', weight: 400, color: '#03131E' };

/** The title of the notebook (small version, in the corner of the library). */
export function notebookTitleText(title: string): SignLine[] {
  return [{ text: title, x: 279.7, y: 201.5, size: 63.9, angle: -2.4, ...HANDWRITING }];
}

/** The three clues next to each other (notebook at the accusation). */
export function notebookRowText(clues: { cloth: string[]; footprints: string[]; moustache: string[] }): SignLine[] {
  const line = (text: string, x: number, y: number, angle: number) => ({ text, x, y, size: 47.2, angle, ...HANDWRITING });
  return [
    line(clues.footprints[0], 498.9, 131, -3.2),
    line(clues.footprints[1], 531.9, 188.2, -3.2),
    line(clues.cloth[0], 1161.7, 146.1, -3.5),
    line(clues.cloth[1], 1191, 191.7, -3.5),
    line(clues.moustache[0], 1878.9, 137.3, 2.4),
    line(clues.moustache[1], 1877.9, 184.2, 2.4),
  ];
}

/** Where the two lines of a found clue stand (every strip of paper is a bit different). */
const TIP_PLACES = {
  cloth: { angle: -3, at: [{ x: 255, y: 43.9 }, { x: 276.7, y: 77.6 }] },
  footprints: { angle: -3.2, at: [{ x: 260.8, y: 36.5 }, { x: 285.3, y: 79.1 }] },
  moustache: { angle: 2.3, at: [{ x: 306.8, y: 29.6 }, { x: 306.1, y: 64.6 }] },
};

/** A found clue, written in the notebook. */
export function notebookTipText(clue: keyof typeof TIP_PLACES, lines: string[]): SignLine[] {
  const { angle, at } = TIP_PLACES[clue];
  return lines.map((text, i) => ({ text, ...at[i], size: 35, angle, ...HANDWRITING }));
}

/** Komedie: the sign with a quote. The quotation marks are part of the drawing, around the quote. */
export function quoteSignText(question: string, quote: string, middle: number): SignLine[] {
  return [
    { text: question, x: middle, y: 247.3, size: 24, bold: true },
    { text: quote, x: middle, y: 315.3, size: 40, bold: true },
  ];
}

const fontOf = (line: SignLine) => `${line.weight ?? (line.bold ? 700 : 400)} ${line.size}px ${line.font ?? FONT}`;

/**
 * Make the picture `key` from the loaded picture `blankKey` with the lines on it.
 * Pictures stay between scene visits, so this is done once.
 */
export async function makeSignTexture(scene: Scene, key: string, blankKey: string, lines: SignLine[]) {
  // The font has to be there before the text is drawn.
  await Promise.all(
    lines.map((line) => document.fonts.load(fontOf(line))).concat(document.fonts.load(`400 40px ${FONT}`)),
  );
  if (scene.textures.exists(key)) return;

  const blank = scene.textures.get(blankKey).getSourceImage() as HTMLImageElement;
  const texture = scene.textures.createCanvas(key, blank.width, blank.height);
  if (!texture) return;

  const context = texture.getContext();
  context.drawImage(blank, 0, 0);
  context.scale(RENDER_SCALE, RENDER_SCALE);
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  for (const line of lines) {
    context.save();
    context.translate(line.x, line.y);
    context.rotate(((line.angle ?? 0) * Math.PI) / 180);
    context.font = fontOf(line);
    context.fillStyle = line.color ?? '#ffffff';
    context.fillText(line.text, 0, 0);
    context.restore();
  }
  texture.refresh();
}
