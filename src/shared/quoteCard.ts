import type { Scene } from 'phaser';
import { RENDER_SCALE } from '../config';

/*
 * One quote card for the whole game: a torn white paper with quotation marks. It is drawn
 * here, as big as the quote needs, with the text on it. So a new quote only needs its text
 * (see texts.ts), not a new drawing.
 */

export interface Quote {
  /** Every entry is one line on the card. */
  quote: string[];
  /** Who said it (the small line under the quote). */
  source: string;
}

export interface CardLook {
  /** How much the card is turned, in degrees (positive = clockwise). */
  angle?: number;
  /** A little figure in the bottom left corner: a loaded picture, and where it goes. */
  figure?: { key: string; x: number; y: number; width: number; height: number };
  /** A fixed size for the paper and the whole picture (otherwise it follows from the text). */
  paper?: { width: number; height: number };
  picture?: { width: number; height: number };
}

const FONT = 'Oswald';
const QUOTE = { size: 40, lineHeight: 56, color: '#03314E' };
const SOURCE = { size: 17.9, color: '#7DC0CC' };
const PAPER = { radius: 54, minWidth: 390, sidePadding: 55, firstLine: 82, height: 112 };
/** Room around the paper for the quotation marks and the shadow. */
const MARGIN = 35;

const font = (size: number) => `600 ${size}px ${FONT}`;

/** The paper and the marks, as a drawing of `w` x `h` with the paper (`pw` x `ph`) in the middle. */
function cardSvg(w: number, h: number, pw: number, ph: number, angle: number) {
  const left = (w - pw) / 2;
  const top = (h - ph) / 2;
  const torn = (id: string, grain: number, seed: number, scale: number, shadow: boolean) =>
    `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">` +
    (shadow ? `<feDropShadow dx="7.6" dy="7.6" stdDeviation="4.1" flood-opacity="0.25" result="base"/>` : '') +
    `<feTurbulence type="fractalNoise" baseFrequency="${grain}" numOctaves="3" seed="${seed}" result="noise"/>` +
    `<feDisplacementMap in="${shadow ? 'base' : 'SourceGraphic'}" in2="noise" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/>` +
    `</filter>`;
  // The marks are drawn for a paper with its corners at (45.7, 28.3) and (592.7, 194.4).
  const mark = (paths: string[], x: number, y: number) =>
    paths.map((d) => `<g filter="url(#mark)"><path transform="translate(${x} ${y})" d="${d}" fill="#63A4AF"/></g>`).join('');

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w * RENDER_SCALE}" height="${h * RENDER_SCALE}" viewBox="0 0 ${w} ${h}">` +
    `<defs>${torn('paper', 0.0448, 3205, 7.2, true)}${torn('mark', 0.167, 3668, 3.1, false)}</defs>` +
    `<g filter="url(#paper)"><rect x="${left}" y="${top}" width="${pw}" height="${ph}" rx="${PAPER.radius}" fill="#fff" ` +
    `transform="rotate(${angle} ${w / 2} ${h / 2})"/></g>` +
    `<g transform="rotate(${angle} ${w / 2} ${h / 2})">` +
    mark(OPENING_MARK, left - 45.7, top - 28.3) +
    mark(CLOSING_MARK, left + pw - 592.7, top + ph - 194.4) +
    `</g></svg>`
  );
}

/**
 * Make the picture `key`: a quote card with this quote. Pictures stay between scene visits,
 * so this is done once.
 */
export async function makeQuoteCard(scene: Scene, key: string, { quote, source }: Quote, look: CardLook = {}) {
  await Promise.all([document.fonts.load(font(QUOTE.size)), document.fonts.load(font(SOURCE.size))]);
  if (scene.textures.exists(key)) return;

  // How big the paper has to be for this text.
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = font(QUOTE.size);
  const textWidth = Math.max(0, ...quote.map((line) => measure.measureText(line).width));
  const padding = PAPER.sidePadding * 2 + (look.figure ? look.figure.width * 0.7 : 0);
  const pw = look.paper?.width ?? Math.max(PAPER.minWidth, textWidth + padding);
  const ph = look.paper?.height ?? PAPER.height + quote.length * QUOTE.lineHeight;

  // The picture: the turned paper, with room around it.
  const angle = look.angle ?? 0;
  const radians = (angle * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  const w = look.picture?.width ?? Math.ceil(pw * cos + ph * sin + MARGIN * 2);
  const h = look.picture?.height ?? Math.ceil(pw * sin + ph * cos + MARGIN * 2);

  const card = new Image();
  card.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(cardSvg(w, h, pw, ph, angle));
  await card.decode();
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, w * RENDER_SCALE, h * RENDER_SCALE);
  if (!texture) return;

  const context = texture.getContext();
  context.drawImage(card, 0, 0);
  context.scale(RENDER_SCALE, RENDER_SCALE);
  // From here on (0, 0) is the middle of the paper, turned like the paper.
  context.translate(w / 2, h / 2);
  context.rotate(radians);

  if (look.figure) {
    const { x, y, width, height } = look.figure;
    const image = scene.textures.get(look.figure.key).getSourceImage() as HTMLImageElement;
    // The bottom left corner of the paper; the figure stands upright and is cut off by the paper's edge.
    const bend = (angle * Math.PI) / 180;
    const cornerX = (-pw / 2) * Math.cos(bend) - (ph / 2) * Math.sin(bend);
    const cornerY = (-pw / 2) * Math.sin(bend) + (ph / 2) * Math.cos(bend);
    context.save();
    context.beginPath();
    context.roundRect(-pw / 2, -ph / 2, pw, ph, PAPER.radius);
    context.clip();
    context.rotate(-radians);
    context.drawImage(image, cornerX + x, cornerY + y, width, height);
    context.restore();
  }

  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.font = font(QUOTE.size);
  context.fillStyle = QUOTE.color;
  const firstLine = -ph / 2 + PAPER.firstLine;
  quote.forEach((line, i) => context.fillText(line, 0, firstLine + i * QUOTE.lineHeight));
  if (source) {
    context.font = font(SOURCE.size);
    context.fillStyle = SOURCE.color;
    context.fillText(source, 0, firstLine + (quote.length - 1) * QUOTE.lineHeight + 39);
  }
  texture.refresh();
}

/** The two commas of the opening and of the closing quotation mark. */
const OPENING_MARK = [
  'M65.7879 1.5582C51.906 9.18444 29.6517 27.2428 29.5031 63.0897C29.4036 87.1119 68.3653 85.9724 68.458 63.2487C68.5362 44.0959 53.9441 39.8162 47.7777 39.791C47.7777 39.791 54.2268 27.6664 59.8642 21.0118C65.7239 14.0947 70.6165 11.6414 70.6165 11.6414L65.7879 1.5582Z',
  'M111.888 1.74509C98.0056 9.37133 75.7513 27.4296 75.6028 63.2766C75.5032 87.2988 114.465 86.1593 114.558 63.4356C114.636 44.2828 100.044 40.003 93.8773 39.9779C93.8773 39.9779 100.326 27.8532 105.964 21.1987C111.824 14.2816 116.716 11.8283 116.716 11.8283L111.888 1.74509Z',
];
const CLOSING_MARK = [
  'M572.394 223.831C586.276 216.205 608.53 198.147 608.679 162.3C608.778 138.278 569.816 139.417 569.724 162.141C569.645 181.294 584.238 185.573 590.404 185.598C590.404 185.598 583.955 197.723 578.317 204.378C572.458 211.295 567.565 213.748 567.565 213.748L572.394 223.831Z',
  'M526.301 223.643C540.183 216.016 562.437 197.958 562.586 162.111C562.685 138.089 523.724 139.228 523.631 161.952C523.553 181.105 538.145 185.385 544.311 185.41C544.311 185.41 537.862 197.535 532.225 204.189C526.365 211.106 521.472 213.559 521.472 213.559L526.301 223.643Z',
];
