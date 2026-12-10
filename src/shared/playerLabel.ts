import type { GameObjects, Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';

/*
 * The "speler 1 / 2" labels next to the tools the players move. They behave
 * the same in every minigame: when a label would leave the screen on the right,
 * it jumps to the other side of its tool; at the other edges it slides along,
 * so it always stays fully visible.
 */

/** Size of a label on screen, in game pixels. */
const LABEL = { width: 193, height: 61 };
/** The space a label keeps to the edge of the screen. */
const MARGIN = 10;

type Point = { x: number; y: number };

export function addPlayerLabel(scene: Scene, key: string): GameObjects.Image {
  const label = scene.add.image(0, 0, key);
  return label.setScale(LABEL.width / label.width);
}

/**
 * Where the middle of a label goes, relative to its tool.
 * tool: where the tool is on screen. offset: the label's usual spot, from the tool.
 * flippedX: its x when it is on the other side (default: mirrored).
 */
export function playerLabelOffset(tool: Point, offset: Point, flippedX = -offset.x): Point {
  const halfWidth = LABEL.width / 2;
  const halfHeight = LABEL.height / 2;
  const flip = tool.x + offset.x + halfWidth > GAME_WIDTH - MARGIN;
  const x = Math.min(Math.max(tool.x + (flip ? flippedX : offset.x), halfWidth + MARGIN), GAME_WIDTH - halfWidth - MARGIN);
  const y = Math.min(Math.max(tool.y + offset.y, halfHeight + MARGIN), GAME_HEIGHT - halfHeight - MARGIN);
  return { x: x - tool.x, y: y - tool.y };
}
