/*
 * De effecten van de Fantasie-game: sterren, spetters, de "poef"-wolk en de
 * beweging van de toverstaf en de paraplu. Roep eerst makeFantasyTextures() aan
 * in create(), anders bestaan de afbeeldingen nog niet.
 */

import { Math as PMath, type GameObjects, type Scene } from 'phaser';
import { RENDER_SCALE } from '../../config';

export const SPARK_KEY = 'fantasy-spark';
export const HEART_KEY = 'fantasy-heart';
const CLOUD_KEY = 'fantasy-cloud';

// De wolkjes van de "poef", geplaatst ten opzichte van het midden van de heks.
const POOF_CLOUDS = [
  { x: 0, y: 60, size: 520 },
  { x: -170, y: -110, size: 380 },
  { x: 170, y: -90, size: 400 },
  { x: 0, y: -280, size: 400 },
  { x: -150, y: 250, size: 360 },
  { x: 150, y: 270, size: 360 },
  { x: 10, y: -440, size: 300 },
];

/** Tekent de ster, de wolk en het hart met code */
export function makeFantasyTextures(scene: Scene, heartSize: number) {
  if (!scene.textures.exists(SPARK_KEY)) {
    const size = 64 * RENDER_SCALE;
    const texture = scene.textures.createCanvas(SPARK_KEY, size, size);
    const ctx = texture?.getContext();
    if (texture && ctx) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? size * 0.46 : size * 0.2;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        ctx.lineTo(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = '#FFD84A';
      ctx.fill();
      ctx.lineWidth = 3 * RENDER_SCALE;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      texture.refresh();
    }
  }
  if (!scene.textures.exists(CLOUD_KEY)) {
    const w = 300 * RENDER_SCALE;
    const h = 230 * RENDER_SCALE;
    const texture = scene.textures.createCanvas(CLOUD_KEY, w, h);
    const ctx = texture?.getContext();
    if (texture && ctx) {
      const bumps = [
        [0.27, 0.6, 0.19],
        [0.45, 0.4, 0.24],
        [0.68, 0.45, 0.2],
        [0.75, 0.66, 0.16],
        [0.5, 0.68, 0.2],
      ];
      const circles = (grow: number, dx = 0, dy = 0, shrink = 1) => {
        ctx.beginPath();
        for (const [x, y, r] of bumps) {
          const cx = (x + dx) * w;
          const cy = y * h + dy * w;
          const radius = r * shrink * w + grow;
          ctx.moveTo(cx + radius, cy);
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        }
      };
      const border = 9 * RENDER_SCALE;
      circles(border);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      circles(0);
      ctx.fillStyle = '#BFB2E6';
      ctx.fill();
      ctx.save();
      circles(0);
      ctx.clip();
      circles(0, -0.02, -0.05, 0.92);
      ctx.fillStyle = '#E9E3F8';
      ctx.fill();
      ctx.restore();
      texture.refresh();
    }
  }
  if (!scene.textures.exists(HEART_KEY)) {
    const size = heartSize * RENDER_SCALE;
    const texture = scene.textures.createCanvas(HEART_KEY, size, size);
    const ctx = texture?.getContext();
    if (texture && ctx) {
      const s = size / 100;
      ctx.beginPath();
      ctx.moveTo(50 * s, 92 * s);
      ctx.bezierCurveTo(10 * s, 62 * s, 2 * s, 40 * s, 6 * s, 26 * s);
      ctx.bezierCurveTo(12 * s, 6 * s, 40 * s, 2 * s, 50 * s, 24 * s);
      ctx.bezierCurveTo(60 * s, 2 * s, 88 * s, 6 * s, 94 * s, 26 * s);
      ctx.bezierCurveTo(98 * s, 40 * s, 90 * s, 62 * s, 50 * s, 92 * s);
      ctx.closePath();
      ctx.fillStyle = '#E05555';
      ctx.fill();
      texture.refresh();
    }
  }
}

export function burst(scene: Scene, x: number, y: number, depth: number) {
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.random() * 0.4;
    const star = scene.add
      .image(x, y, SPARK_KEY)
      .setDepth(depth)
      .setScale((0.5 + Math.random() * 0.5) / RENDER_SCALE);
    scene.tweens.add({
      targets: star,
      x: x + Math.cos(a) * PMath.Between(110, 190),
      y: y + Math.sin(a) * PMath.Between(110, 190),
      angle: 180,
      alpha: 0,
      duration: 600,
      ease: 'Cubic.Out',
      onComplete: () => star.destroy(),
    });
  }
}

export function sparkle(scene: Scene, x: number, y: number, depth: number) {
  const star = scene.add
    .image(x + PMath.Between(-12, 12), y + PMath.Between(-12, 12), SPARK_KEY)
    .setDepth(depth)
    .setScale(0.5 / RENDER_SCALE);
  scene.tweens.add({ targets: star, scale: 0, alpha: 0, duration: 400, onComplete: () => star.destroy() });
}

export function splash(scene: Scene, x: number, y: number, color: number, depth: number) {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const drop = scene.add.circle(x, y, PMath.Between(14, 26), color).setDepth(depth);
    scene.tweens.add({
      targets: drop,
      x: x + Math.cos(a) * PMath.Between(80, 150),
      y: y + Math.sin(a) * PMath.Between(60, 120),
      scale: 0.3,
      alpha: 0,
      duration: 550,
      ease: 'Cubic.Out',
      onComplete: () => drop.destroy(),
    });
  }
}

export interface PoofOptions {
  depth: number;
  starDepth: number;
  /** Hoe lang de wolken blijven staan (ms). */
  cloudTime: number;
  /** Wordt uitgevoerd net voor de wolken verdwijnen, zodat er iets achter kan verschijnen. */
  onDissolve: () => void;
}

export function poof(scene: Scene, x: number, y: number, options: PoofOptions) {
  const clouds = POOF_CLOUDS.map((spot, i) => {
    const cloud = scene.add
      .image(x + spot.x, y + spot.y, CLOUD_KEY)
      .setDepth(options.depth)
      .setAngle(PMath.Between(-12, 12))
      .setFlipX(i % 2 === 1)
      .setScale(0);
    const scale = spot.size / cloud.width;
    scene.tweens.add({ targets: cloud, scale, delay: i * 45, duration: 320, ease: 'Back.Out', easeParams: [2.5] });
    scene.tweens.add({
      targets: cloud,
      scale: scale * 1.06,
      delay: 400 + i * 45,
      duration: 260,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut',
    });
    return cloud;
  });

  burst(scene, x, y, options.starDepth);

  scene.time.delayedCall(options.cloudTime - 500, options.onDissolve);
  scene.time.delayedCall(options.cloudTime, () => {
    clouds.forEach((cloud, i) => {
      scene.time.delayedCall(i * 90, () => {
        scene.tweens.killTweensOf(cloud);
        sparkle(scene, cloud.x, cloud.y, options.starDepth);
        scene.tweens.add({
          targets: cloud,
          scale: 0,
          angle: cloud.angle + PMath.Between(-40, 40),
          duration: 350,
          ease: 'Back.In',
          onComplete: () => cloud.destroy(),
        });
      });
    });
  });
}

export function wandCasting(scene: Scene, wand: GameObjects.Image) {
  scene.tweens.add({
    targets: wand,
    angle: wand.angle + 22,
    y: wand.y - 20,
    duration: 260,
    yoyo: true,
    repeat: -1,
    repeatDelay: 350,
    ease: 'Sine.InOut',
  });
}

export function umbrellaShielding(scene: Scene, umbrella: GameObjects.Image) {
  scene.tweens.add({
    targets: umbrella,
    y: umbrella.y - 22,
    angle: umbrella.angle - 10,
    duration: 500,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.InOut',
  });
}
