/*
 * The calibration screen: a full screen over the game (before a minigame starts) that tells both
 * players to click their controller onto the magnet on the side of the box. Every player has a
 * circle where the controller comes closer, gets pulled in and snaps onto the magnet; a white
 * ring around it fills up in the player's colour while the controller stays still. When it is full, a check mark comes and "Wachten..." becomes "Klaar!".
 *
 * HTML outside Phaser, like ControllerUI and ErrorScreen. The art is designed at 2160 x 1440
 * (the game's 3:2); the whole stage is scaled to the size of the canvas.
 * InputManager decides when it shows and how far the rings are (see startRecenter).
 */

import { calibrateSignText } from '../shared/signText';
import { TEXTS } from '../shared/texts';

const ASSETS = 'assets/general/calibrate/';
const MENU = 'assets/menu/';
const SOUNDS = 'assets/general/sounds/';

/** The design size of the screen (pixels of the art). */
const DESIGN = { width: 2160, height: 1440 };

/** Player circles: where the middle of the circle is (design pixels), and the colours. */
const CIRCLE_Y = 772;
const PLAYERS = [
  { n: 1, x: 585, color: '#2B69B4' },
  { n: 2, x: 1575, color: '#D23636' },
] as const;

/** Radii (design pixels): the picture, the dark ring around it and the white ring (outer edge). */
const PICTURE_R = 338;
const DARK_R = 354;
const WHITE_R = 387;
/** The ring that fills up sits in the middle of the white ring. */
const RING_R = (DARK_R + WHITE_R) / 2;
const RING_WIDTH = WHITE_R - DARK_R;
/** The coloured fill is thinner than the white ring, so a white rim stays on both sides. */
const FILL_WIDTH = RING_WIDTH - 14;
const RING_LENGTH = 2 * Math.PI * RING_R;

/** The picture of a player's circle, relative to the middle of the circle (design pixels). */
const ART = {
  background: { x: -338, y: -337.5, width: 676, height: 675 },
  /** Where the controller is when it sits on the magnet. */
  controller: { x: -187, y: -120, width: 390, height: 299 },
};

/** The magnet strip on the side of the box: the same shape as in bg-speler*.svg. */
const STRIP = 'M385.591 278.688C317.838 318.852 211.058 379.758 211.058 379.758C131.061 426.261 176.867 497.965 211.052 479.649C261.622 452.554 315.761 420.47 385.591 376.076C446.679 337.24 420.361 258.076 385.591 278.688Z';

/** One loop of "come closer, snap on" (seconds). */
const LOOP = 3.5;
/** How far from the magnet the controller starts (design pixels). */
const AWAY = { x: 145, y: 56 };

const TEXT = TEXTS.calibrate;

const STYLE = `
  .kc {
    position: fixed; z-index: 40; overflow: hidden; background: #0D3A5C;
    opacity: 0; pointer-events: none; transition: opacity 0.3s ease; cursor: default;
  }
  .kc.show { opacity: 1; pointer-events: auto; }
  .kc-stage { position: absolute; left: 0; top: 0; width: ${DESIGN.width}px; height: ${DESIGN.height}px; transform-origin: 0 0; }
  .kc-stage > img, .kc-circle img { position: absolute; display: block; user-select: none; -webkit-user-drag: none; }
  .kc-bg { left: 0; top: 0; width: ${DESIGN.width}px; height: ${DESIGN.height}px; }
  .kc-paper-top { left: 0; top: 0; width: ${DESIGN.width}px; }
  .kc-paper-bottom { left: 0; bottom: 0; width: ${DESIGN.width}px; }

  /* The sign hangs from above the screen and sways a little. */
  .kc-sign { position: absolute; left: 790px; top: -140px; width: 597px; height: 505px; transform-origin: 50% 0; animation: kc-sway 4s ease-in-out infinite alternate; }
  .kc-sign img, .kc-sign svg { position: absolute; left: 0; top: 0; width: 597px; height: 505px; }
  @keyframes kc-sway { from { transform: rotate(-3.2deg); } to { transform: rotate(-1.8deg); } }


  .kc-circle { position: absolute; width: ${WHITE_R * 2}px; height: ${WHITE_R * 2}px; top: ${CIRCLE_Y - WHITE_R}px; }
  .kc-ring { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .kc-fill { transition: stroke-dashoffset 0.1s linear; }
  .kc-picture {
    position: absolute; left: ${WHITE_R - PICTURE_R}px; top: ${WHITE_R - PICTURE_R}px;
    width: ${PICTURE_R * 2}px; height: ${PICTURE_R * 2}px; border-radius: 50%; overflow: hidden;
  }
  /* Positions inside the picture are relative to its middle. */
  .kc-picture img { margin: 0; }
  .kc-magnet { position: absolute; left: 0; top: 0; width: 100%; height: 100%; overflow: visible; }

  /* One loop: the controller comes closer slowly, is pulled in fast, clicks on, and fades away. */
  .kc-controller { will-change: transform, opacity; animation: kc-snap ${LOOP}s infinite; }
  @keyframes kc-snap {
    0%   { transform: translate(${AWAY.x}px, ${AWAY.y}px); opacity: 0; }
    12%  { transform: translate(${AWAY.x}px, ${AWAY.y}px); opacity: 1; animation-timing-function: ease-out; }
    40%  { transform: translate(${AWAY.x * 0.55}px, ${AWAY.y * 0.55}px); animation-timing-function: cubic-bezier(.7, 0, 1, .6); }
    50%  { transform: translate(0, 0); animation-timing-function: ease-out; }
    54%  { transform: translate(12px, 7px); animation-timing-function: ease-in; }
    58%  { transform: translate(0, 0); }
    90%  { transform: translate(0, 0); opacity: 1; }
    100% { transform: translate(0, 0); opacity: 0; }
  }
  /* The pull of the magnet: curved lines at both ends of the strip that move inwards. */
  .kc-wave { opacity: 0; transform-origin: 0 0; animation: kc-wave ${LOOP}s ease-in infinite; }
  .kc-wave:nth-of-type(2) { animation-name: kc-wave-late; }
  @keyframes kc-wave {
    0%, 8%    { transform: scale(1.35); opacity: 0; }
    18%       { opacity: 1; }
    34%       { transform: scale(0.85); opacity: 0; }
    100%      { opacity: 0; }
  }
  @keyframes kc-wave-late {
    0%, 22%   { transform: scale(1.35); opacity: 0; }
    32%       { opacity: 1; }
    48%       { transform: scale(0.85); opacity: 0; }
    100%      { opacity: 0; }
  }
  /* The white edge around the strip fades in and out once, while the controller comes closer. */
  .kc-edge { opacity: 0; animation: kc-edge ${LOOP}s ease-in-out infinite; }
  @keyframes kc-edge {
    0%, 8%    { opacity: 0; }
    20%, 38%  { opacity: 1; }
    50%, 100% { opacity: 0; }
  }
  /* The click: short lines burst out around the controller. */
  .kc-click { opacity: 0; transform-origin: 0 0; animation: kc-click ${LOOP}s ease-out infinite; }
  @keyframes kc-click {
    0%, 49%   { transform: scale(0.85); opacity: 0; }
    51%       { opacity: 1; }
    66%       { transform: scale(1.12); opacity: 0; }
    100%      { opacity: 0; }
  }

  /* Done: the controller clicks on one more time and stays. */
  .kc-circle.done .kc-controller { animation: kc-settle 0.3s cubic-bezier(.7, 0, 1, .6) both; }
  @keyframes kc-settle { from { transform: translate(${AWAY.x * 0.55}px, ${AWAY.y * 0.55}px); } to { transform: translate(0, 0); } }
  .kc-circle.done .kc-wave { animation: none; }
  .kc-circle.done .kc-edge { animation: none; }
  .kc-circle.done .kc-click { animation: kc-click-once 0.4s 0.3s ease-out both; }
  @keyframes kc-click-once { from { transform: scale(0.85); opacity: 1; } to { transform: scale(1.12); opacity: 0; } }

  .kc-check {
    position: absolute; left: ${WHITE_R - 120}px; top: ${WHITE_R - 120}px; width: 240px; height: 240px; border-radius: 50%;
    display: grid; place-items: center; border: 12px solid #fff; box-sizing: border-box;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
    transform: scale(0); transition: transform 0.45s cubic-bezier(.2, 1.7, .4, 1);
  }
  .kc-circle.done .kc-check { transform: scale(1); }
  .kc-check svg { width: 62%; height: 62%; }

  .kc-pill {
    position: absolute; left: ${WHITE_R - 106}px; top: ${WHITE_R * 2 - 87}px; width: 212px; height: 68px; border-radius: 34px;
    display: grid; place-items: center; box-sizing: border-box;
    font: 600 32px/1 Oswald, sans-serif; letter-spacing: 0; text-transform: uppercase; color: #fff;
  }
  .kc-status {
    position: absolute; left: 0; width: ${WHITE_R * 2}px; top: ${WHITE_R * 2 + 24}px; text-align: center;
    font: 700 46px/1 Andika, sans-serif; letter-spacing: 0.06em; color: #fff;
  }
`;

const CHECK_SVG = `<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 25l9 9 19-20"/></svg>`;

const img = (className: string, src: string, box?: { x: number; y: number; width: number; height: number }) => {
  const style = box ? ` style="left:${box.x + PICTURE_R}px;top:${box.y + PICTURE_R}px;width:${box.width}px;height:${box.height}px"` : '';
  return `<img class="${className}" src="${src}" alt="" draggable="false"${style}>`;
};

/** Under the controller: a white edge around the strip, so you see where it has to go. */
const STRIP_EDGE_SVG = `
  <svg class="kc-magnet" viewBox="${-PICTURE_R} ${-PICTURE_R} ${PICTURE_R * 2} ${PICTURE_R * 2}" fill="none" stroke-linecap="round">
    <g transform="translate(${ART.background.x} ${ART.background.y})">
      <path class="kc-edge" d="${STRIP}" stroke="#fff" stroke-width="16" stroke-linejoin="round"/>
    </g>
  </svg>`;

/** Over the controller: the pull of the magnet, and the short lines at the moment of the click. */
const magnetSvg = (color: string) => `
  <svg class="kc-magnet" viewBox="${-PICTURE_R} ${-PICTURE_R} ${PICTURE_R * 2} ${PICTURE_R * 2}" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round">
    <g transform="translate(-40 42)">
      <g stroke="${color}" stroke-width="12">
        <path class="kc-wave" d="M100 -143A175 175 0 0 1 174 -15M-100 143A175 175 0 0 1 -174 15"/>
        <path class="kc-wave" d="M100 -143A175 175 0 0 1 174 -15M-100 143A175 175 0 0 1 -174 15"/>
      </g>
      <g transform="translate(20 14)">
      <g class="kc-click">
        <path d="M-150 25L-192 20M-138 75L-172 105M-100 105L-108 148"/>
        <path d="M112 -108L118 -150M148 -78L182 -105M162 -35L204 -30"/>
      </g>
      </g>
    </g>
  </svg>`;

/** The text on the wooden sign (the drawing itself is empty). */
const signText = () => {
  const lines = calibrateSignText(TEXTS.calibrate.sign).map(
    (line) => `<text x="${line.x}" y="${line.y}" font-size="${line.size}">${line.text}</text>`,
  );
  return `<svg viewBox="0 0 597 505" text-anchor="middle" fill="#fff" font-family="Andika" font-weight="700">${lines.join('')}</svg>`;
};

interface Circle {
  root: HTMLElement;
  fill: SVGCircleElement;
  status: HTMLElement;
}

export class CalibrateScreen {
  private readonly root: HTMLDivElement;
  private readonly stage: HTMLDivElement;
  private readonly circles: Circle[] = [];
  private visible = false;

  constructor() {
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.appendChild(style);

    this.root = document.createElement('div');
    this.root.className = 'kc';
    this.stage = document.createElement('div');
    this.stage.className = 'kc-stage';
    this.stage.innerHTML = `
      ${img('kc-bg', `${MENU}keuzescherm/achtergrond-keuzescherm.svg`)}
      ${img('kc-paper-top', `${MENU}paper-top.svg`)}
      ${img('kc-paper-bottom', `${MENU}paper-bottom.svg`)}
      <div class="kc-sign">${img('', `${ASSETS}sign.svg`)}${signText()}</div>
    `;
    for (const player of PLAYERS) this.stage.append(this.makeCircle(player));
    this.root.append(this.stage);
    document.body.append(this.root);
  }

  private makeCircle(player: (typeof PLAYERS)[number]): HTMLElement {
    const root = document.createElement('div');
    root.className = 'kc-circle';
    root.style.left = `${player.x - WHITE_R}px`;
    root.innerHTML = `
      <svg class="kc-ring" viewBox="${-WHITE_R} ${-WHITE_R} ${WHITE_R * 2} ${WHITE_R * 2}">
        <circle r="${WHITE_R - RING_WIDTH / 2}" fill="none" stroke="#fff" stroke-width="${RING_WIDTH}"/>
        <circle r="${DARK_R}" fill="#0F4264"/>
        <circle class="kc-fill" transform="rotate(-90)" r="${RING_R}" fill="none" stroke="${player.color}" stroke-width="${FILL_WIDTH}"
          stroke-dasharray="${RING_LENGTH}" stroke-dashoffset="${RING_LENGTH}"/>
      </svg>
      <div class="kc-picture">
        ${img('', `${ASSETS}bg-speler${player.n}.svg`, ART.background)}
        ${STRIP_EDGE_SVG}
        ${img('kc-controller', `${ASSETS}controller-speler${player.n}.svg`, ART.controller)}
        ${magnetSvg(player.color)}
      </div>
      <div class="kc-check" style="background:${player.color}">${CHECK_SVG}</div>
      <div class="kc-pill" style="background:${player.color}">${TEXTS.common.player} ${player.n}</div>
      <div class="kc-status">${TEXT.waiting}</div>
    `;
    this.circles.push({
      root,
      fill: root.querySelector<SVGCircleElement>('.kc-fill')!,
      status: root.querySelector<HTMLElement>('.kc-status')!,
    });
    return root;
  }

  private playDoneSound() {
    // A new Audio each time, so two players that finish close together both make a sound.
    const sound = new Audio(`${SOUNDS}task-completed.mp3`);
    sound.volume = 0.6;
    sound.play().catch(() => {});
  }

  /**
   * Show or hide the screen, over the canvas (`canvas` = its place on the page), and set how
   * far each player's ring is filled (0..1; 1 = done, with the check mark).
   */
  update(visible: boolean, canvas: DOMRect, progress: readonly [number, number]) {
    if (visible !== this.visible) {
      this.visible = visible;
      this.root.classList.toggle('show', visible);
    }
    if (!visible && !this.root.classList.contains('show')) return;

    const { left, top, width, height } = canvas;
    this.root.style.left = `${left}px`;
    this.root.style.top = `${top}px`;
    this.root.style.width = `${width}px`;
    this.root.style.height = `${height}px`;
    this.stage.style.transform = `scale(${width / DESIGN.width})`;

    this.circles.forEach((circle, i) => {
      const value = Math.min(Math.max(progress[i] ?? 0, 0), 1);
      const done = value >= 1;
      circle.fill.setAttribute('stroke-dashoffset', `${RING_LENGTH * (1 - value)}`);
      // The check mark of this player appears: play the sound (once per player, each time it becomes done).
      if (done && !circle.root.classList.contains('done')) this.playDoneSound();
      circle.root.classList.toggle('done', done);
      const text = done ? TEXT.done : TEXT.waiting;
      if (circle.status.textContent !== text) circle.status.textContent = text;
    });
  }
}
