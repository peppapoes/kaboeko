import type { Scene } from 'phaser';
import { RENDER_SCALE } from '../config';
import { TEXTS } from './texts';

/*
 * The small labels with a word on them, drawn here instead of as pictures:
 *  - 'label-p1' / 'label-p2': the blue and red "speler" pill;
 *  - 'label-gefopt', 'label-fout-komedie', 'label-fout-detective': a tilted white paper label.
 * makeLabels() makes the textures right away, so a scene can use them at once; the drawing
 * itself follows as soon as the font is there.
 */

const PLAYER = { width: 936, height: 297, colors: ['#2B69B4', '#D23636'], textX: 464.5, baseline: 214, size: 143 };

/** Positions in pixels of the label itself: the paper (turned around its top left corner) and the word on it. */
const PAPER_LABELS = {
  'label-gefopt': {
    text: () => TEXTS.common.fooled,
    width: 280, height: 167, angle: 8,
    paper: { x: 19.7, y: 25.5, width: 251.5 },
    word: { x: 136.3, y: 101.5 },
  },
  'label-fout-komedie': {
    text: () => TEXTS.common.wrong,
    width: 251, height: 128, angle: -9.2,
    paper: { x: 1.34, y: 37.2, width: 229.3 },
    word: { x: 125.1, y: 76.5 },
  },
  'label-fout-detective': {
    text: () => TEXTS.common.wrong,
    width: 236, height: 152, angle: 8.1,
    paper: { x: 19.7, y: 21, width: 207.4 },
    word: { x: 118.8, y: 94.6 },
  },
};
const PAPER_HEIGHT = 81.6;
const WORD = { size: 40, color: '#03314E' };

const font = (size: number) => `600 ${size}px Oswald`;

/** Make all the labels (once: textures stay between scene visits). */
export function makeLabels(scene: Scene) {
  PLAYER.colors.forEach((color, i) => makePlayerLabel(scene, i + 1, color));
  for (const key of Object.keys(PAPER_LABELS) as (keyof typeof PAPER_LABELS)[]) void makePaperLabel(scene, key);
}

function makePlayerLabel(scene: Scene, player: number, color: string) {
  const key = `label-p${player}`;
  if (scene.textures.exists(key)) return;
  const { width, height, textX, baseline, size } = PLAYER;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;

  const draw = () => {
    const context = texture.getContext();
    context.clearRect(0, 0, width, height);
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(0, 0, width, height, height / 2);
    context.fill();
    context.fillStyle = '#ffffff';
    context.textAlign = 'center';
    context.font = font(size);
    context.fillText(`${TEXTS.common.player} ${player}`.toUpperCase(), textX, baseline);
    texture.refresh();
  };
  draw();
  // Again with the right font, if it was not there yet.
  void document.fonts.load(font(size)).then(draw);
}

async function makePaperLabel(scene: Scene, key: keyof typeof PAPER_LABELS) {
  if (scene.textures.exists(key)) return;
  const { text, width, height, angle, paper, word } = PAPER_LABELS[key];
  const texture = scene.textures.createCanvas(key, width * RENDER_SCALE, height * RENDER_SCALE);
  if (!texture) return;

  // A white paper with torn edges and a soft shadow (the same as the quote cards).
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width * RENDER_SCALE}" height="${height * RENDER_SCALE}" viewBox="0 0 ${width} ${height}">` +
    `<filter id="torn" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">` +
    `<feDropShadow dx="7.6" dy="7.6" stdDeviation="4.1" flood-opacity="0.25" result="base"/>` +
    `<feTurbulence type="fractalNoise" baseFrequency="0.0448" numOctaves="3" seed="3205" result="noise"/>` +
    `<feDisplacementMap in="base" in2="noise" scale="7.2" xChannelSelector="R" yChannelSelector="G"/></filter>` +
    `<g filter="url(#torn)"><rect x="${paper.x}" y="${paper.y}" width="${paper.width}" height="${PAPER_HEIGHT}" ` +
    `rx="${PAPER_HEIGHT / 2}" fill="#fff" transform="rotate(${angle} ${paper.x} ${paper.y})"/></g></svg>`;
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await Promise.all([image.decode(), document.fonts.load(font(WORD.size))]);

  const context = texture.getContext();
  context.drawImage(image, 0, 0);
  context.scale(RENDER_SCALE, RENDER_SCALE);
  context.translate(word.x, word.y);
  context.rotate((angle * Math.PI) / 180);
  context.textAlign = 'center';
  context.font = font(WORD.size);
  context.fillStyle = WORD.color;
  context.fillText(text(), 0, 0);
  texture.refresh();
}
