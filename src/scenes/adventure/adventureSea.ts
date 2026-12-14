/*
 * De zee van de Avontuur-game: lagen "papieren" golven die naar je toe komen.
 */

import { GameObjects, Math as PMath, Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../../config';

export const SEA = {
  sky: '#A7E6F1',
  dark: '#41A1C5',
  light: '#5EC2E7',
  horizon: 470,
  end: 1440,
  count: 8,
  depth: 10,
};

const PERIOD = 960;
const TEXTURE = {
  width: GAME_WIDTH + PERIOD,
  height: 560,
  top: 70,
  resolution: 1.4,
};

const SHAPES: [number, number, number][][] = [
  [[30, 1, 0], [9, 2, 1.3]],
  [[24, 1, 2.6], [12, 2, 4.1]],
];

const DEEPEST_DIP = Math.max(...SHAPES.map((shape) => shape.reduce((sum, [amount]) => sum + amount, 0)));

const waveHeight = (p: number) => 0.45 + p * 0.75;

/** Hoogte van een golf op het scherm (perspectief: sneller als ze dichtbij is). */
export function waveY(p: number): number {
  return SEA.horizon + (SEA.end - SEA.horizon) * Math.pow(p, 1.6);
}

interface Wave {
  image: GameObjects.Image;
  p: number;
  phase: number;
}

export class Sea {
  private waves: Wave[] = [];

  constructor(scene: Scene) {
    scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, Number.parseInt(SEA.sky.slice(1), 16)).setOrigin(0).setDepth(0);

    for (let i = 0; i < SEA.count; i++) {
      const key = makeWaveTexture(scene, i % 2 === 0 ? SEA.dark : SEA.light, Math.floor(i / 2) % SHAPES.length);
      const image = scene.add.image(0, 0, key).setOrigin(0, TEXTURE.top / TEXTURE.height);
      this.waves.push({ image, p: i / SEA.count, phase: (i * 347) % PERIOD });
    }
    this.update(0, 0);
  }

  update(step: number, boatX: number): number[] {
    const restarted: number[] = [];
    this.waves.forEach((wave, i) => {
      wave.p += step;
      if (wave.p >= 1) {
        wave.p -= 1;
        restarted.push(i);
      }
      const slide = boatX * (0.15 + wave.p) + wave.phase;
      const left = -(((slide % PERIOD) + PERIOD) % PERIOD);
      wave.image
        .setPosition(left, this.waveTop(i))
        .setScale(1 / TEXTURE.resolution, waveHeight(wave.p) / TEXTURE.resolution)
        .setDepth(SEA.depth + wave.p);
    });
    return restarted;
  }

  progress(index: number): number {
    return this.waves[index].p;
  }

  waveDip(index: number): number {
    return DEEPEST_DIP * waveHeight(this.waves[index].p);
  }

  waveTop(index: number): number {
    const { p } = this.waves[index];
    const rising = 1 - PMath.Clamp(p * SEA.count, 0, 1);
    return waveY(p) + rising * 55;
  }
}

/** Tekent één golf met een zachte schaduw. */
function makeWaveTexture(scene: Scene, color: string, shape: number): string {
  const key = `av-wave-${color.slice(1)}-${shape}`;
  if (scene.textures.exists(key)) return key;

  const { width, height, top, resolution } = TEXTURE;
  const texture = scene.textures.createCanvas(key, Math.round(width * resolution), Math.round(height * resolution));
  if (!texture) return key;
  const ctx = texture.getContext();
  ctx.scale(resolution, resolution);

  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 8) {
    const y = SHAPES[shape].reduce(
      (sum, [amount, repeats, shift]) => sum + amount * Math.sin((x / PERIOD) * Math.PI * 2 * repeats + shift),
      top,
    );
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, height);
  ctx.closePath();

  ctx.shadowColor = 'rgba(10, 60, 85, 0.45)';
  ctx.shadowBlur = 9 * resolution;
  ctx.shadowOffsetY = -2 * resolution;
  ctx.fillStyle = color;
  ctx.fill();
  texture.refresh();
  return key;
}
