/*
 * Gedeelde knoppen en tekst: "klik op één van de knoppen".
 */

import type { GameObjects, Scene } from 'phaser';
import { RENDER_SCALE } from '../config';
import { TEXTS } from './texts';

const PRESS_TEXT = TEXTS.common.pressButton;
const PRESS_FONT = 'Andika';

const PRESS_ICONS = [
  { key: 'ui-press-button-1', file: 'assets/menu/blue-button-icon.svg' },
  { key: 'ui-press-button-2', file: 'assets/menu/red-button-icon.svg' },
];
const PRESS_ICON_WIDTH = 100;
const PRESS_ICON_GAP = 6;
const PRESS_TEXT_GAP = 26;

export function preloadPressButtonIcons(scene: Scene) {
  for (const icon of PRESS_ICONS) scene.load.svg(icon.key, icon.file, { scale: RENDER_SCALE });
}

export async function addPressButtonText(
  scene: Scene,
  x: number,
  y: number,
  options: { depth?: number; delay?: number; fontSize?: number } = {},
): Promise<GameObjects.Container | undefined> {
  const { depth = 0, delay = 0, fontSize = 34 } = options;

  await document.fonts.load(`700 ${fontSize}px ${PRESS_FONT}`);
  if (!scene.sys.isActive()) return undefined;

  const text = scene.add
    .text(0, 0, PRESS_TEXT, {
      fontFamily: PRESS_FONT,
      fontStyle: '700',
      fontSize: `${fontSize}px`,
      color: '#FFFFFF',
      resolution: RENDER_SCALE,
    })
    .setOrigin(0.5, 0.5);
  const icons = PRESS_ICONS.map((icon) => {
    const image = scene.add.image(0, 0, icon.key);
    return image.setScale(PRESS_ICON_WIDTH / image.width);
  });

  const iconsY = text.height / 2 + PRESS_TEXT_GAP + (icons[0].displayHeight) / 2;
  const iconsWidth = icons.length * PRESS_ICON_WIDTH + (icons.length - 1) * PRESS_ICON_GAP;
  icons.forEach((icon, i) => {
    icon.setPosition(-iconsWidth / 2 + PRESS_ICON_WIDTH / 2 + i * (PRESS_ICON_WIDTH + PRESS_ICON_GAP), iconsY);
  });
  const line = scene.add.container(x, y, [text, ...icons]).setDepth(depth).setAlpha(0);

  scene.tweens.add({ targets: line, alpha: 1, delay, duration: 600, ease: 'Sine.Out' });
  return line;
}

const START_BUTTON = { key: 'ui-press-to-start', file: 'assets/general/drukomtestarten.svg' };

export function preloadStartButton(scene: Scene) {
  scene.load.svg(START_BUTTON.key, START_BUTTON.file, { scale: RENDER_SCALE });
}

export function addStartButton(
  scene: Scene,
  x: number,
  y: number,
  options: { width?: number; depth?: number; delay?: number } = {},
): GameObjects.Image {
  const { width = 760, depth = 0, delay = 0 } = options;
  const image = scene.add.image(x, y, START_BUTTON.key).setDepth(depth);
  const scale = width / image.width;
  image.setScale(0);
  scene.tweens.add({ targets: image, scale, delay, duration: 450, ease: 'Back.Out' });
  scene.tweens.add({
    targets: image,
    scale: scale * 1.05,
    delay: delay + 500,
    duration: 700,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.InOut',
  });
  return image;
}
