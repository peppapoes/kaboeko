import type { GameObjects, Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE } from '../config';
import { dropIn, popIn, riseIn } from './puppet';
import { playSound } from './sounds';
import { TEXTS } from './texts';
import { makeLabels } from './labels';

/*
 * The mini tutorial screen that the minigames share:
 *  - the screen split in two: player 1 on the left (blue), player 2 on the right (pink);
 *  - per player at the top: the "speler" label and a heading (what they do);
 *  - per player at the bottom: a step pill on a wooden stick ("1/2  Mik op de roos  [icon]").
 *    When the step changes, the pill sinks away and bounces back up with the new step.
 *
 * The assets are in assets/general/tutorial/ (drawn for a 2160 x 1440 screen).
 */

const PATH = 'assets/general/tutorial/';
/** The assets are drawn for a 2160 x 1440 screen. */
const DESIGN = GAME_WIDTH / 2160;

export type Player = 1 | 2;
/** The step icons; each has a blue (player 1) and a red (player 2) version. */
/**
 * turn = one way (only player 2 has it), twoWay = back and forth, move = arrows in four directions,
 * circle = go to the circle (only player 1), draw = draw a line (only player 2).
 */
export type StepIcon = 'button' | 'aim' | 'turn' | 'twoWay' | 'move' | 'circle' | 'draw';
export interface StepContent {
  number: string;
  text: string;
  icon?: StepIcon;
}

/** Shown when a player finished their steps. */
export const STEP_DONE: StepContent = { number: '✓', text: TEXTS.common.stepDone };

/** The text colour of the headings and steps, and the colour of each player. */
export const TUTORIAL_TEXT_COLOR = '#0b2a4a';
export const PLAYER_COLOR = { 1: 0x2b69b4, 2: 0xd23636 } as const;
export const TUTORIAL_FONT = 'Andika';

/** The two halves of the screen, with a white strip in between. Game coordinates. */
export const SPLIT = { left: 0xa9e5f0, right: 0xe8a3a3, strip: 0xffffff, stripX: 947, stripWidth: 26 };
/** Per player: where the label and heading are (x = their middle). */
/** headingY = the middle of the heading's first line (a heading can have more lines: \n). */
const HEADER = { x: { 1: 322, 2: 1595 }, labelY: 182, labelWidth: 242, headingY: 284, headingSize: 48, lineSpacing: -8 };

/** The step pill. y = its middle. */
const STEP = {
  y: 1163,
  /** Room around the content (the pill's height comes from the SVG). */
  pad: 46,
  badge: { width: 104, height: 70, fontSize: 40 },
  gap: 26,
  fontSize: 28,
  /** Icon widths on screen (game pixels). */
  iconWidth: { button: 70, aim: 54, turn: 50, twoWay: 72, move: 54, circle: 54, draw: 50 } as Record<StepIcon, number>,
  /** How much of the pill's drawn width is shadow and edge. */
  extraWidth: 22,
  /** The wobbly cap on each end of the pill (in the SVG, design pixels): these are not stretched. */
  cap: 90,
  /** The pill's shadow falls down and to the right: shift it so the pill itself is centred. */
  shadowShift: 7,
  /** The pill stays this far from the edge of the screen and from the white strip. */
  margin: 16,
  /** Changing step: the pill sinks this far (game pixels, off the screen), then comes back up. Times in ms. */
  swapDrop: 320,
  swapDownTime: 280,
  swapUpTime: 550,
};

const iconKey = (icon: StepIcon, player: Player) => `tut-icon-${icon}-${player}`;

/** Load what the tutorial screen needs. */
export function preloadTutorial(scene: Scene) {
  // The "speler" pills and the other small labels, for the tutorial and the game.
  makeLabels(scene);
  const svg = (key: string, file: string) => scene.load.svg(key, PATH + file, { scale: RENDER_SCALE });
  svg('tut-step-pill', 'white-pill.svg');
  svg('tut-step-stick', 'wooden-stick.svg');
  svg(iconKey('button', 1), 'button-speler1.svg');
  svg(iconKey('button', 2), 'button-speler2.svg');
  svg(iconKey('aim', 1), 'aim-speler1.svg');
  svg(iconKey('aim', 2), 'aim-speler2.svg');
  svg(iconKey('turn', 2), 'one-way-rotate-speler2.svg');
  svg(iconKey('twoWay', 1), 'two-way-rotate-speler1.svg');
  svg(iconKey('twoWay', 2), 'two-way-rotate-speler2.svg');
  svg(iconKey('move', 1), 'move-speler1.svg');
  svg(iconKey('move', 2), 'move-speler2.svg');
  svg(iconKey('circle', 1), 'circle-speler1.svg');
  svg(iconKey('draw', 2), 'draw-speler2.svg');
}

/** Start loading the font, so the texts are ready in time. */
export function loadTutorialFont() {
  return document.fonts.load(`700 30px ${TUTORIAL_FONT}`);
}

/** The screen split in two (fades in). */
export function addSplitBackdrop(scene: Scene, depth: number): GameObjects.Graphics {
  const backdrop = scene.add.graphics().setDepth(depth).setAlpha(0);
  const { stripX, stripWidth } = SPLIT;
  backdrop.fillStyle(SPLIT.left).fillRect(0, 0, stripX, GAME_HEIGHT);
  backdrop.fillStyle(SPLIT.strip).fillRect(stripX, 0, stripWidth, GAME_HEIGHT);
  backdrop.fillStyle(SPLIT.right).fillRect(stripX + stripWidth, 0, GAME_WIDTH - stripX - stripWidth, GAME_HEIGHT);
  scene.tweens.add({ targets: backdrop, alpha: 1, duration: 500 });
  return backdrop;
}

/** The "speler" label with a heading under it, at the top of the player's half. Drops in. */
export function addTutorialHeader(scene: Scene, player: Player, heading: string, depth: number, delay = 0) {
  const label = scene.add.image(0, HEADER.labelY, `label-p${player}`);
  label.setScale(HEADER.labelWidth / label.width);
  const text = scene.add
    .text(0, HEADER.headingY, heading, {
      fontFamily: TUTORIAL_FONT,
      fontStyle: '700',
      fontSize: `${HEADER.headingSize}px`,
      color: TUTORIAL_TEXT_COLOR,
      align: 'center',
      lineSpacing: HEADER.lineSpacing,
      resolution: RENDER_SCALE,
    })
    .setOrigin(0.5, 0);
  // More lines go down from the first one.
  const lines = heading.split('\n').length;
  text.setY(HEADER.headingY - (text.height - HEADER.lineSpacing * (lines - 1)) / lines / 2);
  const header = scene.add.container(HEADER.x[player], 0, [label, text]).setDepth(depth);
  dropIn(scene, header, { delay, distance: 500, gentle: true, sway: false });
  return header;
}

/**
 * A step pill: a white pill on a wooden stick (that goes off the screen on the player's side),
 * with a number badge, a text and maybe an icon. The pill is as wide as its content needs,
 * and stays within its player's half of the screen.
 */
export class StepPill {
  readonly container: GameObjects.Container;
  private pill: GameObjects.NineSlice;
  private badge: GameObjects.Graphics;
  private badgeText: GameObjects.Text;
  private label: GameObjects.Text;
  private icon: GameObjects.Image;
  private shown = false;
  /** Busy sinking down to change step. */
  private sinking = false;
  /** The step it shows when it comes back up. */
  private next?: StepContent;

  /** x = where the middle of the pill would like to be. Rises in (after `delay` ms). */
  constructor(
    private scene: Scene,
    private player: Player,
    private x: number,
    content: StepContent,
    depth: number,
    delay = 0,
  ) {
    const scale = DESIGN / RENDER_SCALE;
    const left = player === 1;
    // The stick runs from the middle of the pill off the screen, behind the pill.
    // The wood is at the top of wooden-stick.svg (y 1–25 of 46, the rest is shadow): its middle is the origin.
    const stick = scene.add.image(0, 0, 'tut-step-stick').setScale(scale).setOrigin(left ? 1 : 0, 13 / 46);
    if (left) stick.setFlipX(true);
    const cap = STEP.cap * RENDER_SCALE;
    this.pill = scene.add
      .nineslice(0, 0, 'tut-step-pill', undefined, 10, scene.textures.get('tut-step-pill').getSourceImage().height, cap, cap, 0, 0)
      .setScale(scale);
    this.badge = scene.add.graphics();
    const textStyle = { fontStyle: '700', color: TUTORIAL_TEXT_COLOR, resolution: RENDER_SCALE };
    this.badgeText = scene.add
      .text(0, 0, '', { ...textStyle, fontFamily: 'Oswald', fontSize: `${STEP.badge.fontSize}px`, color: '#ffffff' })
      .setOrigin(0.5);
    this.label = scene.add
      .text(0, 0, '', { ...textStyle, fontFamily: TUTORIAL_FONT, fontSize: `${STEP.fontSize}px` })
      .setOrigin(0, 0.5);
    this.icon = scene.add.image(0, 0, iconKey('button', player)).setVisible(false);
    this.container = scene.add
      .container(x, STEP.y, [stick, this.pill, this.badge, this.badgeText, this.label, this.icon])
      .setDepth(depth);

    this.shown = true;
    this.layout(content);
    riseIn(scene, this.container, { delay, distance: 400, gentle: true, sway: false });
  }

  /** Show another step: the pill sinks down, changes, and bounces back up with the new step. */
  set(content: StepContent) {
    if (!this.shown) return;
    // Already on its way down: it comes back up with the newest step.
    this.next = content;
    if (this.sinking) return;
    this.sinking = true;
    const { scene, container } = this;
    scene.tweens.killTweensOf(container);
    scene.tweens.add({
      targets: container,
      y: STEP.y + STEP.swapDrop,
      duration: STEP.swapDownTime,
      ease: 'Back.In',
      onComplete: () => {
        this.sinking = false;
        // Taken away in the meantime: leave it.
        if (!this.shown || !this.next) return;
        this.layout(this.next);
        this.next = undefined;
        scene.tweens.add({ targets: container, y: STEP.y, duration: STEP.swapUpTime, ease: 'Back.Out' });
      },
    });
  }

  /** It goes away (it no longer changes step). Use sinkOut or similar on `container` to move it. */
  retire() {
    this.shown = false;
    this.next = undefined;
    this.scene.tweens.killTweensOf(this.container);
  }

  /** Put the number, the text and maybe an icon in the pill. The pill grows to fit. */
  private layout(content: StepContent) {
    const { badge: size, pad, gap } = STEP;
    this.badgeText.setText(content.number);
    this.label.setText(content.text);

    const icon = this.icon;
    icon.setVisible(!!content.icon);
    let iconWidth = 0;
    if (content.icon) {
      icon.setTexture(iconKey(content.icon, this.player));
      iconWidth = STEP.iconWidth[content.icon];
      icon.setScale(iconWidth / icon.width);
    }

    const contentWidth = size.width + gap + this.label.width + (content.icon ? gap + iconWidth : 0);
    const width = contentWidth + pad * 2;
    const scale = DESIGN / RENDER_SCALE;
    this.pill.setSize((width + STEP.extraWidth) / scale, this.pill.height);
    this.pill.setPosition(STEP.shadowShift, STEP.shadowShift);

    const left = -width / 2;
    this.badge
      .clear()
      .fillStyle(PLAYER_COLOR[this.player], 1)
      .fillRoundedRect(left + pad, -size.height / 2, size.width, size.height, size.height / 2);
    this.badgeText.setPosition(left + pad + size.width / 2, 0);
    this.label.setPosition(left + pad + size.width + gap, 0);
    icon.setPosition(width / 2 - pad - iconWidth / 2, 0);

    // A long step: shift the pill so it stays within the player's half.
    const half = this.player === 1 ? { min: 0, max: SPLIT.stripX } : { min: SPLIT.stripX + SPLIT.stripWidth, max: GAME_WIDTH };
    const room = width / 2 + STEP.margin;
    this.container.x = half.max - half.min < room * 2 ? (half.min + half.max) / 2 : Math.min(Math.max(this.x, half.min + room), half.max - room);
  }
}

/** A check mark in a white circle, in the player's colour: this player did it. Pops in. */
export function addCheck(scene: Scene, x: number, y: number, player: Player, depth: number) {
  const color = PLAYER_COLOR[player];
  const mark = scene.add
    .graphics()
    .fillStyle(0xffffff, 1)
    .fillCircle(0, 0, 40)
    .lineStyle(6, color, 1)
    .strokeCircle(0, 0, 40)
    .lineStyle(10, color, 1)
    .beginPath()
    .moveTo(-18, 2)
    .lineTo(-5, 16)
    .lineTo(20, -14)
    .strokePath();
  const check = scene.add.container(x, y, [mark]).setDepth(depth);
  popIn(scene, check);
  playSound(scene, 'taskCompleted');
  return check;
}
