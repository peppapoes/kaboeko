/*
 * The calibration screen: a full screen over the game (before a minigame starts) that tells both
 * players to put their controller in the holder. Every player has a circle with the controller
 * that moves into the holder; a white ring around it fills up in the player's colour while the
 * controller lies still. When it is full, a check mark comes and "Wachten..." becomes "Klaar!".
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
  arrow: { x: -37.5, y: -245, width: 76, height: 100 },
  controller: { x: -161.5, y: -134, width: 390, height: 299 },
  holder: { x: -183.5, y: 15, width: 365, height: 195 },
};

const TEXT = { waiting: 'Wachten...', done: 'Klaar!' };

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
  /* Like the mockup: the controller fades in above the holder, drops in, and fades out; then again. */
  .kc-controller, .kc-arrow { will-change: transform, opacity; animation: 1.6s ease-in-out infinite; }
  .kc-controller { animation-name: kc-into-holder; }
  .kc-arrow { animation-name: kc-arrow; }
  @keyframes kc-into-holder {
    0%   { transform: translateY(-70px); opacity: 0; }
    25%  { opacity: 1; }
    70%  { transform: translateY(0); opacity: 1; }
    100% { transform: translateY(0); opacity: 0; }
  }
  /* The arrow points down and keeps moving up and down, without stopping. */
  .kc-arrow { animation: kc-arrow 0.8s ease-in-out infinite alternate; }
  @keyframes kc-arrow {
    from { transform: translateY(-10px); }
    to   { transform: translateY(20px); }
  }
  /* Done: the controller drops into the holder and stays; the arrow goes away. */
  .kc-circle.done .kc-controller { animation: kc-settle 0.45s ease-in both; }
  .kc-circle.done .kc-arrow { animation: none; opacity: 0; transition: opacity 0.3s; }
  @keyframes kc-settle { from { transform: translateY(-30px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }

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
        ${img('kc-arrow', `${ASSETS}arrow-speler${player.n}.svg`, ART.arrow)}
        ${img('kc-controller', `${ASSETS}controller-speler${player.n}.svg`, ART.controller)}
        ${img('', `${ASSETS}holder.svg`, ART.holder)}
      </div>
      <div class="kc-check" style="background:${player.color}">${CHECK_SVG}</div>
      <div class="kc-pill" style="background:${player.color}">Speler ${player.n}</div>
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
