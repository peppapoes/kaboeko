/*
 * "Poppenkast"-animaties: dingen komen binnen en gaan weg als papieren poppen.
 */

import { GameObjects, Math as PMath, Scene, Tweens } from 'phaser';

export type Puppet = GameObjects.Image | GameObjects.Container;

export interface MoveOptions {
  delay?: number;
  duration?: number;
  distance?: number;
  sway?: boolean;
  overshoot?: boolean;
  gentle?: boolean;
  onComplete?: () => void;
}

const randomSide = () => (Math.random() < 0.5 ? -1 : 1);

export function setRestAngle(target: Puppet, angle: number) {
  target.setData('restAngle', angle);
  target.setAngle(angle);
}

const restAngle = (target: Puppet): number => (target.getData('restAngle') as number | undefined) ?? 0;

const ARRIVE = { ease: 'Back.Out', easeParams: [1.2] };

export function sway(scene: Scene, target: Puppet, amount = 1.2, duration = PMath.Between(2200, 3000)) {
  stopSway(target);
  stopSwing(target);
  const phase = Math.random() * Math.PI * 2;
  const base = restAngle(target);
  const tween = scene.tweens.addCounter({
    from: 0,
    to: Math.PI * 2,
    duration,
    repeat: -1,
    onUpdate: (t) => {
      target.angle = base + amount * Math.sin((t.getValue() ?? 0) + phase) - amount * Math.sin(phase);
    },
  });
  target.setData('sway', tween);
  target.once('destroy', () => tween.remove());
}

export function stopSway(target: Puppet) {
  (target.getData('sway') as Tweens.Tween | undefined)?.remove();
  target.setData('sway', undefined);
}

function wobbleIn(scene: Scene, target: Puppet, delay: number, duration: number, opts: MoveOptions) {
  const base = restAngle(target);
  scene.tweens.add({
    targets: target,
    angle: { from: base + randomSide() * (opts.gentle ? 3 : 7), to: base },
    delay,
    duration: duration * 1.8,
    ease: 'Elastic.Out',
    easeParams: [1, 0.35],
    onComplete: () => {
      if (opts.sway !== false) sway(scene, target, opts.gentle ? 0.4 : 1.2);
      opts.onComplete?.();
    },
  });
}

export function riseIn(scene: Scene, target: Puppet, opts: MoveOptions = {}) {
  const { delay = 0, duration = 900, distance = 700 } = opts;
  const y = target.y;
  target.y = y + distance;
  const ease = opts.overshoot === false ? { ease: 'Cubic.Out' } : ARRIVE;
  scene.tweens.add({ targets: target, y, delay, duration, ...ease });
  wobbleIn(scene, target, delay, duration, opts);
}

export function dropIn(scene: Scene, target: Puppet, opts: MoveOptions = {}) {
  const { delay = 0, duration = 900, distance = 500 } = opts;
  const y = target.y;
  target.y = y - distance;
  scene.tweens.add({ targets: target, y, delay, duration, ...ARRIVE });
  wobbleIn(scene, target, delay, duration, opts);
}

export function slideIn(scene: Scene, target: Puppet, from: 'left' | 'right', opts: MoveOptions = {}) {
  const { delay = 0, duration = 800, distance = 1200 } = opts;
  const x = target.x;
  target.x = x + (from === 'left' ? -distance : distance);
  scene.tweens.add({ targets: target, x, delay, duration, ease: 'Back.Out' });
  wobbleIn(scene, target, delay, duration, opts);
}

export function popIn(scene: Scene, target: Puppet, opts: MoveOptions = {}) {
  const { delay = 0, duration = 500 } = opts;
  const scale = target.scale;
  target.setScale(0);
  scene.tweens.add({ targets: target, scale, delay, duration, ease: 'Back.Out', onComplete: opts.onComplete });
}

export function sinkOut(scene: Scene, target: Puppet, opts: MoveOptions = {}) {
  const { delay = 0, duration = 500, distance = 900 } = opts;
  stopSway(target);
  stopSwing(target);
  scene.tweens.killTweensOf(target);
  scene.tweens.add({
    targets: target,
    y: target.y + distance,
    angle: randomSide() * 8,
    delay,
    duration,
    ease: 'Back.In',
    onComplete: opts.onComplete,
  });
}

export function slideOut(scene: Scene, target: Puppet, to: 'left' | 'right', opts: MoveOptions = {}) {
  const { delay = 0, duration = 500, distance = 1200 } = opts;
  stopSway(target);
  stopSwing(target);
  scene.tweens.killTweensOf(target);
  scene.tweens.add({
    targets: target,
    x: target.x + (to === 'left' ? -distance : distance),
    delay,
    duration,
    ease: 'Back.In',
    onComplete: opts.onComplete,
  });
}

export function swing(scene: Scene, target: Puppet, strength = 6, swayAmount?: number) {
  stopSway(target);
  stopSwing(target);

  const base = restAngle(target);
  const start = target.angle - base;
  const side = randomSide();
  const duration = 1800;
  const omega = 2 * Math.PI * 1.1;
  const damping = 2.5;

  const tween = scene.tweens.addCounter({
    from: 0,
    to: duration / 1000,
    duration,
    onUpdate: (t) => {
      const time = t.getValue() ?? 0;
      const decay = Math.exp(-time * damping);
      target.angle = base + decay * (start * Math.cos(omega * time) + side * strength * Math.sin(omega * time));
    },
    onComplete: () => {
      target.setData('swing', undefined);
      sway(scene, target, swayAmount);
    },
  });
  target.setData('swing', tween);
  target.once('destroy', () => tween.remove());
}

function stopSwing(target: Puppet) {
  (target.getData('swing') as Tweens.Tween | undefined)?.remove();
  target.setData('swing', undefined);
}

export function hop(scene: Scene, target: Puppet, onComplete?: () => void) {
  scene.tweens.add({ targets: target, y: target.y - 40, duration: 180, ease: 'Quad.Out', yoyo: true });
  scene.tweens.add({
    targets: target,
    angle: { from: target.angle - 10, to: target.angle },
    duration: 900,
    ease: 'Elastic.Out',
    easeParams: [1, 0.3],
    onComplete,
  });
}
