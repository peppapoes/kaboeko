/*
 * HTML-laagje voor de controllers: verbindknop (verborgen plek linksonder),
 * label, debugpaneel (Shift+D) en de pijl als cursor.
 */

import { CalibrateScreen } from './CalibrateScreen';
import type { InputMode } from './InputManager';

export const UI_ATTRIBUTE = 'data-kb-ui';

const ARROW = { src: 'assets/ui/cursor.svg', size: 44, tipX: 3, tipY: 3 };

const SECRET = { width: 0.22, height: 0.11 };

const STYLE = `
  body.kb-tilt canvas, body.kb-split canvas { cursor: none !important; }
  .kb-panel {
    position: fixed; top: 10px; right: 10px; z-index: 10;
    display: none; gap: 6px; align-items: center;
    font: 12px/1.2 system-ui, sans-serif; color: #fff;
  }
  .kb-panel.show { display: flex; }
  .kb-panel button, .kb-label {
    padding: 5px 9px; border-radius: 6px; border: 0;
    background: rgba(0, 0, 0, 0.55); color: #fff; font: inherit; cursor: pointer;
  }
  .kb-panel button:disabled { opacity: 0.5; cursor: default; }
  .kb-label { cursor: default; }
  .kb-debug {
    position: fixed; top: 44px; right: 10px; z-index: 10; margin: 0;
    padding: 8px 10px; border-radius: 6px; background: rgba(0, 0, 0, 0.75);
    color: #9f9; font: 12px/1.4 ui-monospace, monospace; white-space: pre; display: none;
  }
  .kb-secret { position: fixed; left: 0; top: 0; z-index: 9; display: none; }
  .kb-pointer {
    position: fixed; left: 0; top: 0; z-index: 20; pointer-events: none; display: none;
  }
`;

export class ControllerUI {
  private readonly panel: HTMLDivElement;
  private readonly label: HTMLSpanElement;
  private readonly button: HTMLButtonElement;
  private readonly debug: HTMLPreElement;
  private readonly secret: HTMLDivElement;
  private readonly arrow: HTMLImageElement;
  private readonly calibrateScreen: CalibrateScreen;
  private flashTimer?: number;
  private mode: InputMode = 'mouse';
  private split = false;
  private controllerName = 'controller';
  private player2Name?: string;

  constructor(onConnect: () => void, serialSupported: boolean) {
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.appendChild(style);

    const panel = (this.panel = document.createElement('div'));
    panel.className = 'kb-panel';
    panel.setAttribute(UI_ATTRIBUTE, '');

    this.button = document.createElement('button');
    this.button.textContent = 'Connect controller';
    if (serialSupported) {
      this.button.addEventListener('click', onConnect);
    } else {
      this.button.disabled = true;
      this.button.title = 'Web Serial only works in Chrome or Edge';
    }

    this.label = document.createElement('span');
    this.label.className = 'kb-label';
    panel.append(this.button, this.label);

    this.debug = document.createElement('pre');
    this.debug.className = 'kb-debug';
    this.debug.setAttribute(UI_ATTRIBUTE, '');

    this.arrow = this.makePointer(ARROW.src);
    this.arrow.style.width = this.arrow.style.height = `${ARROW.size}px`;

    this.secret = document.createElement('div');
    this.secret.className = 'kb-secret';
    this.secret.setAttribute(UI_ATTRIBUTE, '');
    if (serialSupported) this.secret.addEventListener('click', onConnect);

    this.calibrateScreen = new CalibrateScreen();

    document.body.append(panel, this.debug, this.secret);
    this.setMode('mouse');
  }

  setMode(mode: InputMode) {
    this.mode = mode;
    document.body.classList.toggle('kb-tilt', mode === 'tilt');
    this.showLabel();
  }

  setSplit(split: boolean) {
    this.split = split;
    document.body.classList.toggle('kb-split', split);
    this.showLabel();
  }

  setConnected(count: number) {
    this.button.style.display = count >= 2 ? 'none' : '';
    this.button.textContent = count === 1 ? 'Connect controller 2' : 'Connect controller';
  }

  flash(message: string) {
    this.showLabel(message);
    window.clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => this.showLabel(), 1500);
  }

  toggleDebug() {
    const show = !this.debugVisible;
    this.debug.style.display = show ? 'block' : 'none';
    this.panel.classList.toggle('show', show);
  }

  get debugVisible() {
    return this.debug.style.display === 'block';
  }

  setDebugText(text: string) {
    this.debug.textContent = text;
  }

  setCalibration(visible: boolean, canvas: DOMRect, progress: readonly [number, number]) {
    this.calibrateScreen.update(visible, canvas, progress);
    this.placeSecret(canvas);
  }

  private placeSecret(canvas: DOMRect) {
    const width = canvas.width * SECRET.width;
    const height = canvas.height * SECRET.height;
    this.secret.style.width = `${width}px`;
    this.secret.style.height = `${height}px`;
    this.place(this.secret, canvas.left, canvas.bottom - height, canvas.width > 0);
  }

  setArrow(clientX: number, clientY: number, visible: boolean) {
    this.place(this.arrow, clientX - ARROW.tipX, clientY - ARROW.tipY, visible);
  }

  private makePointer(src: string): HTMLImageElement {
    const image = document.createElement('img');
    image.className = 'kb-pointer';
    image.src = src;
    image.alt = '';
    document.body.append(image);
    return image;
  }

  private place(element: HTMLElement, left: number, top: number, visible: boolean) {
    element.style.display = visible ? 'block' : 'none';
    if (visible) element.style.transform = `translate(${left}px, ${top}px)`;
  }

  setControllerType(type: 'mpu' | 'nunchuk' | 'keyboard' | 'button' | undefined, player: number = 1) {
    const names = { mpu: 'MPU-6050', nunchuk: 'Nunchuk', keyboard: 'keyboard', button: 'button + mouse' };
    const name = type && names[type];
    if (player === 2) this.player2Name = name;
    else if (name) this.controllerName = name;
    this.showLabel();
  }

  private showLabel(extra?: string) {
    const name = this.controllerName;
    const p2 = this.player2Name ? `🎮 P2 ${this.player2Name}` : '🖱 P2 mouse';
    const icon = name === 'keyboard' ? '⌨️' : '🎮';
    let text = this.mode === 'tilt' ? `${icon} ${name}` : '🖱 mouse';
    if (this.split || this.player2Name) {
      text = this.mode === 'tilt' ? `${icon} P1 ${name} · ${p2}` : this.player2Name ? `P1 no controller · ${p2}` : '🖱 P2 mouse (no controller)';
    }
    this.label.textContent = extra ? `${text} · ${extra}` : text;
  }
}
