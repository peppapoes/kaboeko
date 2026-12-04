import type { Scene } from 'phaser';

/**
 * Size of the game world. Always position things using these coordinates,
 * e.g. the center of the screen is (GAME_WIDTH / 2, GAME_HEIGHT / 2).
 */
export const GAME_WIDTH = 1920;
export const GAME_HEIGHT = 1280; // 3:2, same ratio as the final screen

/**
 * How far the players' hand (with its drop shadow) reaches from its fingertip, in game pixels:
 * the cursors stay at least this far from the edges, so the whole hand is always on screen.
 * The hand is 110 high with the fingertip at the top left (see HAND in playerPointers.ts),
 * plus the shadow 6 px to the bottom right.
 */
export const CURSOR_MARGIN = { left: 36, right: 66, top: 1, bottom: 116 };

/** Keep a cursor (the hand's fingertip) so far inside the screen that the whole hand stays visible. */
export function clampCursor(point: { x: number; y: number }): { x: number; y: number } {
  const m = CURSOR_MARGIN;
  return {
    x: Math.min(Math.max(point.x, m.left), GAME_WIDTH - m.right),
    y: Math.min(Math.max(point.y, m.top), GAME_HEIGHT - m.bottom),
  };
}

/**
 * The canvas is drawn at this multiple of the game size (3840x2560), so the
 * game stays sharp on high-DPI (Retina) screens and large monitors.
 */
export const RENDER_SCALE = 2;

/**
 * Call this at the start of every scene's create(). It zooms the main camera
 * so the scene can use GAME_WIDTH x GAME_HEIGHT coordinates on the larger canvas.
 *
 * Note: use pointer.worldX / pointer.worldY for mouse/touch positions;
 * pointer.x / pointer.y are in canvas pixels (RENDER_SCALE x larger).
 */
export function setupCamera(scene: Scene): void {
  scene.cameras.main.setOrigin(0, 0).setZoom(RENDER_SCALE);
}
