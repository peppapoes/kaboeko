/*
 * Waar het label "speler 1 / 2" naast een voorwerp komt (altijd binnen het scherm).
 */

import type { GameObjects, Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';

const LABEL = { width: 193, height: 61 };
const MARGIN = 10;

type Point = { x: number; y: number };

export function addPlayerLabel(scene: Scene, key: string): GameObjects.Image {
  const label = scene.add.image(0, 0, key);
  return label.setScale(LABEL.width / label.width);
}

export function playerLabelOffset(tool: Point, offset: Point, flippedX = -offset.x): Point {
  const halfWidth = LABEL.width / 2;
  const halfHeight = LABEL.height / 2;
  const flip = tool.x + offset.x + halfWidth > GAME_WIDTH - MARGIN;
  const x = Math.min(Math.max(tool.x + (flip ? flippedX : offset.x), halfWidth + MARGIN), GAME_WIDTH - halfWidth - MARGIN);
  const y = Math.min(Math.max(tool.y + offset.y, halfHeight + MARGIN), GAME_HEIGHT - halfHeight - MARGIN);
  return { x: x - tool.x, y: y - tool.y };
}
