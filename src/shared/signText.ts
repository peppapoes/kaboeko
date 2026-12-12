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

/**
 * Make the picture `key` from the loaded picture `blankKey` with the lines on it.
 * Pictures stay between scene visits, so this is done once.
 */
export async function makeSignTexture(scene: Scene, key: string, blankKey: string, lines: SignLine[]) {
  // The font has to be there before the text is drawn.
  await Promise.all([document.fonts.load(`400 40px ${FONT}`), document.fonts.load(`700 40px ${FONT}`)]);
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
    context.font = `${line.bold ? 700 : 400} ${line.size}px ${FONT}`;
    context.fillStyle = line.color ?? '#ffffff';
    context.fillText(line.text, line.x, line.y);
  }
  texture.refresh();
}
