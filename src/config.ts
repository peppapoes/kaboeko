/*
 * Basisinstellingen van het spelscherm: grootte, scherpte en de rand voor de cursor.
 */

import type { Scene } from 'phaser';

/** Grootte van de spelwereld: gebruik altijd deze coördinaten. */
export const GAME_WIDTH = 1920;
export const GAME_HEIGHT = 1280; // 3:2, same ratio as the final screen

export const CURSOR_MARGIN = { left: 36, right: 66, top: 1, bottom: 116 };

/** Houdt het handje helemaal binnen het scherm. */
export function clampCursor(point: { x: number; y: number }): { x: number; y: number } {
  const m = CURSOR_MARGIN;
  return {
    x: Math.min(Math.max(point.x, m.left), GAME_WIDTH - m.right),
    y: Math.min(Math.max(point.y, m.top), GAME_HEIGHT - m.bottom),
  };
}

export const RENDER_SCALE = 2;

/** Oproepen aan het begin van create() van elke scene. */
export function setupCamera(scene: Scene): void {
  scene.cameras.main.setOrigin(0, 0).setZoom(RENDER_SCALE);
}
