/*
 * Het uitlegscherm dat de games delen: scherm in twee, hoofdingen en stappen.
 */

import type { GameObjects, Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE } from '../config';
import { dropIn, popIn, riseIn } from './puppet';
import { playSound } from './sounds';
import { TEXTS } from './texts';
import { makeLabels } from './labels';

const PATH = 'assets/general/tutorial/';
const DESIGN = GAME_WIDTH / 2160;

export type Player = 1 | 2;
export type StepIcon = 'button' | 'aim' | 'turn' | 'twoWay' | 'move' | 'circle' | 'draw';
export interface StepContent {
  number: string;
  text: string;
  icon?: StepIcon;
}

export const STEP_DONE: StepContent = { number: '✓', text: TEXTS.common.stepDone };

export const TUTORIAL_TEXT_COLOR = '#0b2a4a';
export const PLAYER_COLOR = { 1: 0x2b69b4, 2: 0xd23636 } as const;
export const TUTORIAL_FONT = 'Andika';

export const SPLIT = { left: 0xa9e5f0, right: 0xe8a3a3, strip: 0xffffff, stripX: 947, stripWidth: 26 };
const HEADER = { x: { 1: 322, 2: 1595 }, labelY: 182, labelWidth: 242, headingY: 284, headingSize: 48, lineSpacing: -8 };

const STEP = {
  y: 1163,
  pad: 46,
  badge: { width: 104, height: 70, fontSize: 40 },
  gap: 26,
  fontSize: 28,
  iconWidth: { button: 70, aim: 54, turn: 50, twoWay: 72, move: 54, circle: 54, draw: 50 } as Record<StepIcon, number>,
  extraWidth: 22,
  cap: 90,
  shadowShift: 7,
  margin: 16,
  swapDrop: 320,
  swapDownTime: 280,
  swapUpTime: 550,
};

const iconKey = (icon: StepIcon, player: Player) => `tut-icon-${icon}-${player}`;

export function preloadTutorial(scene: Scene) {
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

export function loadTutorialFont() {
  return document.fonts.load(`700 30px ${TUTORIAL_FONT}`);
}

export function addSplitBackdrop(scene: Scene, depth: number): GameObjects.Graphics {
  const backdrop = scene.add.graphics().setDepth(depth).setAlpha(0);
  const { stripX, stripWidth } = SPLIT;
  backdrop.fillStyle(SPLIT.left).fillRect(0, 0, stripX, GAME_HEIGHT);
  backdrop.fillStyle(SPLIT.strip).fillRect(stripX, 0, stripWidth, GAME_HEIGHT);
  backdrop.fillStyle(SPLIT.right).fillRect(stripX + stripWidth, 0, GAME_WIDTH - stripX - stripWidth, GAME_HEIGHT);
  scene.tweens.add({ targets: backdrop, alpha: 1, duration: 500 });
  return backdrop;
}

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
  const lines = heading.split('\n').length;
  text.setY(HEADER.headingY - (text.height - HEADER.lineSpacing * (lines - 1)) / lines / 2);
  const header = scene.add.container(HEADER.x[player], 0, [label, text]).setDepth(depth);
  dropIn(scene, header, { delay, distance: 500, gentle: true, sway: false });
  return header;
}

/** Een stap: wit pilletje op een houten stokje. */
export class StepPill {
  readonly container: GameObjects.Container;
  private pill: GameObjects.NineSlice;
  private badge: GameObjects.Graphics;
  private badgeText: GameObjects.Text;
  private label: GameObjects.Text;
  private icon: GameObjects.Image;
  private shown = false;
  private sinking = false;
  private next?: StepContent;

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

  set(content: StepContent) {
    if (!this.shown) return;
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
        if (!this.shown || !this.next) return;
        this.layout(this.next);
        this.next = undefined;
        scene.tweens.add({ targets: container, y: STEP.y, duration: STEP.swapUpTime, ease: 'Back.Out' });
      },
    });
  }

  retire() {
    this.shown = false;
    this.next = undefined;
    this.scene.tweens.killTweensOf(this.container);
  }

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

    const half = this.player === 1 ? { min: 0, max: SPLIT.stripX } : { min: SPLIT.stripX + SPLIT.stripWidth, max: GAME_WIDTH };
    const room = width / 2 + STEP.margin;
    this.container.x = half.max - half.min < room * 2 ? (half.min + half.max) / 2 : Math.min(Math.max(this.x, half.min + room), half.max - room);
  }
}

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
