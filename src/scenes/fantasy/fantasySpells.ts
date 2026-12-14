/*
 * De spreuken van speler 2: de vorm van elke beweging, en de controle of de
 * toverstaf de puntjes in volgorde volgt.
 */

import { TEXTS } from '../../shared/texts';

export interface Point {
  x: number;
  y: number;
}

export interface SpellDef {
  name: string;
  source: string;
  effect: 'star' | 'potion' | 'deer' | 'sword';
  /** De beweging, in coördinaten van -1 tot 1. */
  shape: Point[];
}

function arc(fromDeg: number, toDeg: number, steps: number, rx = 0.85, ry = 0.85): Point[] {
  const points: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = ((fromDeg + ((toDeg - fromDeg) * i) / steps) * Math.PI) / 180;
    points.push({ x: Math.cos(a) * rx, y: Math.sin(a) * ry });
  }
  return points;
}

function wave(waves: number, height: number, steps: number): Point[] {
  const points: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = -0.9 + (1.8 * i) / steps;
    points.push({ x, y: -Math.sin(((x + 0.9) / 1.8) * waves * Math.PI * 2) * height });
  }
  return points;
}

function words({ quote, source }: { quote: string[]; source: string }) {
  return { name: quote.join('\n'), source };
}

const CARDS = TEXTS.fantasie.quoteCards;

export const SPELLS: SpellDef[] = [
  {
    ...words(CARDS.expelliarmus),
    effect: 'star',
    // Bliksemschicht
    shape: [
      { x: -0.5, y: -0.9 },
      { x: 0.35, y: -0.2 },
      { x: -0.35, y: 0.15 },
      { x: 0.5, y: 0.9 },
    ],
  },
  {
    ...words(CARDS.expectoPatronum),
    effect: 'deer',
    // Golf
    shape: wave(1.5, 0.45, 30),
  },
  {
    // Percy Jackson: pen die een zwaard wordt (omhoog en weer omlaag).
    ...words(CARDS.anaklusmos),
    effect: 'sword',
    shape: [
      { x: -0.65, y: 0.85 },
      { x: 0, y: -0.85 },
      { x: 0.65, y: 0.85 },
    ],
  },
  {
    ...words(CARDS.toverdrank),
    effect: 'potion',
    // Grote boog (drankje gooien)
    shape: arc(180, 360, 20, 0.85, 0.85).map((p) => ({ x: p.x, y: p.y + 0.4 })),
  },
];

export const PRACTICE_SHAPE: Point[] = wave(1, 0.35, 16);

export function placeShape(shape: Point[], cx: number, cy: number, size: number): Point[] {
  return shape.map((p) => ({ x: cx + (p.x * size) / 2, y: cy + (p.y * size) / 2 }));
}

/** Zet de puntjes gelijk verdeeld op de lijn, met altijd een puntje op elke hoek. */
export function resample(line: Point[], spacing: number): Point[] {
  const pieces: Point[][] = [[line[0]]];
  for (let i = 1; i < line.length; i++) {
    pieces[pieces.length - 1].push(line[i]);
    if (i < line.length - 1 && turn(line[i - 1], line[i], line[i + 1]) > CORNER) pieces.push([line[i]]);
  }

  const result: Point[] = [{ ...line[0] }];
  for (const piece of pieces) {
    const length = lengthOf(piece);
    const steps = Math.max(1, Math.round(length / spacing));
    for (let k = 1; k <= steps; k++) result.push(pointAt(piece, (length * k) / steps));
  }
  return result;
}

const CORNER = (35 * Math.PI) / 180;

function turn(a: Point, b: Point, c: Point): number {
  const d = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x);
  return Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
}

function pointAt(line: Point[], distance: number): Point {
  let left = distance;
  for (let i = 1; i < line.length; i++) {
    const step = Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y);
    if (left <= step || i === line.length - 1) {
      const t = step === 0 ? 0 : Math.min(left / step, 1);
      return { x: line[i - 1].x + (line[i].x - line[i - 1].x) * t, y: line[i - 1].y + (line[i].y - line[i - 1].y) * t };
    }
    left -= step;
  }
  return { ...line[line.length - 1] };
}

function lengthOf(line: Point[]): number {
  let length = 0;
  for (let i = 1; i < line.length; i++) length += Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y);
  return length;
}

/** Volgt de toverstaf langs de puntjes. Te ver van de lijn = opnieuw beginnen,
 * zodat wild zwaaien niet werkt. */
export class SpellTrace {
  reached = 0;
  private paused = false;

  constructor(
    readonly dots: Point[],
    private readonly radius: number,
    private readonly lookAhead = 3,
    private readonly strayLimit = Infinity,
  ) {}

  /** Wachten: wat al getekend is blijft staan. */
  pause() {
    this.paused = this.reached > 0;
  }

  get done(): boolean {
    return this.reached >= this.dots.length;
  }

  /** Controleert in kleine stapjes, zodat een snelle beweging geen puntjes overslaat. */
  feed(from: Point, to: Point): boolean {
    const before = this.reached;
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const steps = Math.max(1, Math.ceil(length / (this.radius / 2)));
    for (let s = 1; s <= steps && !this.done; s++) {
      const t = s / steps;
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t;
      if (this.paused) {
        const stopped = this.dots[this.reached - 1];
        if (Math.hypot(stopped.x - x, stopped.y - y) > this.radius) continue;
        this.paused = false;
      }
      if (this.reached > 0 && this.distanceTo(x, y) > this.strayLimit) this.reached = 0;
      const last = Math.min(this.reached + this.lookAhead, this.dots.length - 1);
      for (let i = last; i >= this.reached; i--) {
        const dot = this.dots[i];
        if (Math.hypot(dot.x - x, dot.y - y) <= this.radius) {
          this.reached = i + 1;
          break;
        }
      }
    }
    return this.reached !== before;
  }

  private distanceTo(x: number, y: number): number {
    let nearest = Infinity;
    for (let i = 1; i < this.dots.length; i++) {
      const a = this.dots[i - 1];
      const dx = this.dots[i].x - a.x;
      const dy = this.dots[i].y - a.y;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      nearest = Math.min(nearest, Math.hypot(x - a.x - dx * t, y - a.y - dy * t));
    }
    return nearest;
  }
}
