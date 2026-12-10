import type { GameObjects, Scene } from 'phaser';
import { RENDER_SCALE } from '../config';

/*
 * Shared bits of interface used on several screens.
 */

const PRESS_TEXT = 'Klik op één van de knoppen';
const PRESS_FONT = 'Andika';

/** The two button icons after the text: blue (player 1) and red (player 2), the same as in the tutorial. */
const PRESS_ICONS = [
  { key: 'ui-press-button-1', file: 'assets/general/tutorial/button-speler1.svg' },
  { key: 'ui-press-button-2', file: 'assets/general/tutorial/button-speler2.svg' },
];
const PRESS_ICON_WIDTH = 64;
const PRESS_ICON_GAP = 22;

/** Load the button icons for addPressButtonText. Call in preload(). */
export function preloadPressButtonIcons(scene: Scene) {
  for (const icon of PRESS_ICONS) scene.load.svg(icon.key, icon.file, { scale: RENDER_SCALE });
}

/**
 * "klik op één van de knoppen" text, in Andika, followed by the blue and the red button icon. Fades in
 * once after the delay and then stays still (no blinking). x, y = the middle of the whole line.
 * Waits for the font to be loaded, otherwise the text is drawn in a fallback font.
 * (Load the icons with preloadPressButtonIcons.)
 */
export async function addPressButtonText(
  scene: Scene,
  x: number,
  y: number,
  options: { depth?: number; delay?: number; fontSize?: number } = {},
): Promise<GameObjects.Container | undefined> {
  const { depth = 0, delay = 0, fontSize = 34 } = options;

  await document.fonts.load(`700 ${fontSize}px ${PRESS_FONT}`);
  // The scene may have been left while the font was loading.
  if (!scene.sys.isActive()) return undefined;

  const text = scene.add
    .text(0, 0, PRESS_TEXT, {
      fontFamily: PRESS_FONT,
      fontStyle: '700',
      fontSize: `${fontSize}px`,
      color: '#FFFFFF',
      resolution: RENDER_SCALE,
    })
    .setOrigin(0, 0.5);
  const icons = PRESS_ICONS.map((icon) => {
    const image = scene.add.image(0, 0, icon.key);
    return image.setScale(PRESS_ICON_WIDTH / image.width);
  });

  // Lay the line out from the left, then centre it on x.
  let left = 0;
  text.setX(left);
  left += text.width;
  for (const icon of icons) {
    left += PRESS_ICON_GAP;
    icon.setX(left + PRESS_ICON_WIDTH / 2);
    left += PRESS_ICON_WIDTH;
  }
  const line = scene.add.container(x - left / 2, y, [text, ...icons]).setDepth(depth).setAlpha(0);

  scene.tweens.add({ targets: line, alpha: 1, delay, duration: 600, ease: 'Sine.Out' });
  return line;
}

const START_BUTTON = { key: 'ui-press-to-start', file: 'assets/general/drukomtestarten.svg' };

/** Load the "Druk op een knop om te starten" button image. Call in preload(). */
export function preloadStartButton(scene: Scene) {
  scene.load.svg(START_BUTTON.key, START_BUTTON.file, { scale: RENDER_SCALE });
}

/**
 * The brown "Druk op een knop om te starten" button (an image, not clickable),
 * gently pulsing so it draws attention.
 */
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
