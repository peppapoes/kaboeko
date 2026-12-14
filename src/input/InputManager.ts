/*
 * De centrale besturing van het spel: muis, toetsenbord en de controllers.
 * Speler 1 = controller (zonder controller: ZQSD/pijltjes + spatie),
 * speler 2 = de muis of de controller van speler 2.
 * Ook het kalibreren en het debugpaneel zitten hier.
 */

import { Events, Input, type Game, type GameObjects, type Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, clampCursor } from '../config';
import { CONTROLLER_CONFIG as CFG } from './controllerConfig';
import { ControllerUI, UI_ATTRIBUTE } from './ControllerUI';
import { SerialController, type ControllerMessage } from './SerialController';

export type InputMode = 'mouse' | 'tilt';

export interface Point {
  x: number;
  y: number;
}

/** Laatste gegevens van één controller. */
export type ControllerType = 'mpu' | 'nunchuk' | 'button';

export interface PlayerState {
  player: number;
  type: ControllerType;
  jx: number;
  jy: number;
  bc: boolean;
  bz: boolean;
  x: number;
  y: number;
  z: number;
  shake: boolean;
  btn: boolean;
  btnRun: number;
  neutralX: number;
  neutralY: number;
  neutralZ: number;
  lastSeen: number;
  glitches: number;
  zDrift: number;
  zCorrection: number;
}

/** De speler wiens controller de cursor stuurt. */
const TILT_PLAYER = 1;
/** Speler 2 is "de muis". */
const MOUSE_PLAYER = 2;

/** Toetsen van speler 1 (plek op het toetsenbord: KeyW = Z op AZERTY). */
const MOVE_KEYS: Record<string, Point> = {
  KeyW: { x: 0, y: -1 },
  KeyA: { x: -1, y: 0 },
  KeyS: { x: 0, y: 1 },
  KeyD: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowDown: { x: 0, y: 1 },
  ArrowRight: { x: 1, y: 0 },
};
const DONE_SHOWN_MS = 600;
const TEST_HOLD_MS = 1000;
const BUTTON_KEYS = ['Space', 'Enter', 'NumpadEnter'];
const KEYBOARD_SPEED = 900;

type ControllerPlayer = 1 | 2;
const CONTROLLER_PLAYERS: readonly ControllerPlayer[] = [1, 2];

interface Motion {
  cursor: Point;
  velocity: Point;
  held: { pitch: number; yaw: number };
  moving: boolean;
  calmFrom: { pitch: number; yaw: number };
  calmTime: number;
  prevZ?: number;
  creep: number;
  creepTime: number;
  tiltFilter: { x: OneEuroFilter; y: OneEuroFilter };
}

function newMotion(cursor: Point = { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2 }): Motion {
  return {
    cursor,
    velocity: { x: 0, y: 0 },
    held: { pitch: 0, yaw: 0 },
    moving: true,
    calmFrom: { pitch: 0, yaw: 0 },
    calmTime: 0,
    creep: 0,
    creepTime: 0,
    tiltFilter: { x: new OneEuroFilter(), y: new OneEuroFilter() },
  };
}

interface StillSample {
  time: number;
  pitch: number;
  yaw: number;
}

const DEBUG_REFRESH_MS = 250;
const HALVES_GAP = 20;
/** Testsnelkoppeling: beide knoppen zo lang = terug naar het startscherm. */
const RESET_HOLD_MS = 3000;
const STALL_MS = 200;

class InputManager extends Events.EventEmitter {
  private canvas?: HTMLCanvasElement;
  private ui?: ControllerUI;

  private mode: InputMode = 'mouse';
  private preferMouse = false;
  private splitScene?: Scene;
  private halvesScene?: Scene;
  private splitHover?: GameObjects.GameObject;
  private pointerOwner?: number;
  private keyboard = false;
  private readonly heldKeys = new Set<string>();
  private ownKeyboardScene?: Scene;

  private mouse: Point = { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2 };
  private readonly motion: Record<ControllerPlayer, Motion> = { 1: newMotion(), 2: newMotion() };
  private player2WasActive = false;
  private player2WasButtonOnly = false;

  private get cursor(): Point {
    return this.motion[1].cursor;
  }
  private set cursor(point: Point) {
    this.motion[1].cursor = point;
  }

  private range = emptyRange();
  private recentering = false;
  private recenterDoneAt?: number;
  private pausedScene?: Scene;
  private readonly heldSince = new Map<number, number>();
  private readonly heldButtonKeys = new Set<string>();
  private mouseHeld = false;
  private readonly waitingForCalibration: { scene: Scene; then: () => void }[] = [];
  private readonly stillSamples = new Map<number, StillSample[]>();
  private readonly stillSince = new Map<number, number>();
  private readonly centered = new Set<number>();
  private readonly resting = new Set<number>();
  private readonly holderPitch = new Map<number, number>();

  private readonly players = new Map<number, PlayerState>();
  private readonly controllers = new Set<SerialController>();

  private readonly synthetic = new WeakSet<Event>();

  private game?: Game;
  private bothButtonsSince?: number;

  private lastFrame = performance.now();
  private messageCount = 0;
  private messagesPerSecond = 0;
  private readonly playerMessages = new Map<number, number>();
  private readonly playerRates = new Map<number, number>();
  private lastError?: { text: string; time: number };
  private readonly playerPorts = new Map<ControllerPlayer, SerialController>();
  private rateStart = performance.now();
  private lastDebug = 0;
  private portBusy = false;
  private blocked = false;

  /** Eén keer oproepen, meteen na het aanmaken van het spel. */
  attach(game: Game) {
    const start = () => {
      this.game = game;
      this.canvas = game.canvas;
      this.ui = new ControllerUI(() => void this.requestController(), !!navigator.serial);

      for (const type of ['mousemove', 'mousedown', 'mouseup'] as const) {
        window.addEventListener(type, this.onRealMouse, true);
      }
      window.addEventListener('keydown', this.onKey);
      window.addEventListener('keyup', this.onKeyUp);
      window.addEventListener('blur', () => {
        this.heldKeys.clear();
        this.heldButtonKeys.clear();
        this.mouseHeld = false;
      });
      game.events.on('prestep', () => this.update());

      if (navigator.serial) {
        navigator.serial.addEventListener('connect', (event) => void this.openPort(event.target as SerialPort));
        navigator.serial.addEventListener('disconnect', (event) => this.closePort(event.target as SerialPort));
        void this.reconnectKnownPorts();
      }
    };

    if (game.isBooted) start();
    else game.events.once('ready', start);
  }

  // Functies voor de scenes

  getMode(): InputMode {
    return this.mode;
  }

  getCursor(): Point {
    return this.mode === 'tilt' && !this.splitScene ? { ...this.cursor } : { ...this.mouse };
  }

  getPlayerCursor(player: number): Point {
    return player === TILT_PLAYER ? { ...this.cursor } : { ...this.mouse };
  }

  isPlayerFresh(player: number): boolean {
    return this.isFresh(this.players.get(player));
  }

  getConnection(): { serial: boolean; ports: number; busy: boolean } {
    return { serial: !!navigator.serial, ports: this.controllers.size, busy: this.portBusy };
  }

  setBlocked(blocked: boolean) {
    this.blocked = blocked;
  }

  getPlayer(player: number): Readonly<PlayerState> | undefined {
    return this.players.get(player);
  }

  /** Uitleg in twee helften: elke cursor blijft op zijn eigen kant. */
  setHalves(scene: Scene | null) {
    this.halvesScene = scene ?? undefined;
    scene?.events.once('shutdown', () => {
      if (this.halvesScene === scene) this.halvesScene = undefined;
    });
  }

  /** Twee cursors in deze scene: speler 1 en speler 2. */
  setSplit(scene: Scene | null) {
    this.setSplitHover(undefined);
    this.splitScene = scene ?? undefined;
    this.ui?.setSplit(!!scene);
    scene?.events.once('shutdown', () => {
      if (this.splitScene === scene) this.setSplit(null);
    });

    if (scene && this.mode === 'tilt') {
      if (this.player2Active()) this.mouse = { ...this.motion[2].cursor };
      this.sendMouseEvent('mousemove', 0, this.mouse);
    }
  }

  useOwnKeyboard(scene: Scene) {
    this.ownKeyboardScene = scene;
    this.stopKeyboard();
    scene.events.once('shutdown', () => {
      if (this.ownKeyboardScene === scene) this.ownKeyboardScene = undefined;
    });
  }

  setKeyboardCursor(point: Point) {
    if (this.isFresh(this.players.get(TILT_PLAYER))) return;
    this.cursor = this.clamp(point);
    if (this.keyboard) this.emit('cursormove', { player: TILT_PLAYER, ...this.cursor });
  }

  calibrate() {
    let count = 0;
    for (const state of this.players.values()) {
      if (!this.isFresh(state)) continue;
      setCenter(state, state.x, state.y, state.z);
      if (state.type !== 'button') this.cursorToMiddle(state.player as ControllerPlayer);
      count++;
    }
    this.stopRecenter();
    this.ui?.flash(count > 0 ? 'calibrated' : 'no controller data');
  }

  private middleFor(player: ControllerPlayer): Point {
    const spread = player === TILT_PLAYER ? -CFG.POINT.SPREAD_X : CFG.POINT.SPREAD_X;
    return { x: GAME_WIDTH / 2 + spread, y: GAME_HEIGHT / 2 };
  }

  private cursorToMiddle(player: ControllerPlayer) {
    const middle = this.middleFor(player);
    this.resetMotion(player, middle);
    if (player === TILT_PLAYER) {
      if (this.mode !== 'tilt' || this.keyboard) return;
      if (this.splitScene) this.setSplitHover(this.hitTest(this.splitScene, middle));
      else if (!this.mouseOwnsPointer()) this.sendMouseEvent('mousemove');
      this.emit('cursormove', { player: TILT_PLAYER, ...middle });
    } else if (this.player2DrivesPointer()) {
      this.mouse = { ...middle };
      this.sendMouseEvent('mousemove', 0, middle);
    }
  }

  /** Toont het kalibratiescherm (controllers in de houders). De scene wacht tot het klaar is. */
  startRecenter(scene?: Scene, options: { pause?: boolean } = {}) {
    if (CFG.CONTROL_MODE !== 'point') return;
    const known = [...this.players.values()];
    if (this.controllers.size > 0 && !known.some((state) => state.type === 'mpu')) return;
    this.recentering = true;
    this.recenterDoneAt = undefined;
    this.centered.clear();
    this.resting.clear();
    this.stillSamples.clear();
    this.stillSince.clear();
    this.heldSince.clear();
    this.heldButtonKeys.clear();
    this.mouseHeld = false;
    if (scene) {
      scene.events.once('shutdown', () => this.stopRecenter());
      if (options.pause === false) return;
      this.game?.events.once('poststep', () => {
        if (!this.recentering || !scene.sys.isActive()) return;
        this.pausedScene = scene;
        scene.scene.pause();
      });
    }
  }

  resetRange() {
    this.range = emptyRange();
    this.ui?.flash('range reset');
  }

  toggleMode() {
    if (this.keyboard) {
      this.stopKeyboard();
    } else if (this.mode === 'tilt') {
      this.preferMouse = true;
      this.setMode('mouse');
    } else if (this.isFresh(this.players.get(TILT_PLAYER))) {
      this.preferMouse = false;
      this.setMode('tilt');
    } else {
      this.ui?.flash('no controller data');
    }
  }

  pressPlayerButton(player = TILT_PLAYER) {
    if (this.blocked) return;
    if (player === MOUSE_PLAYER) {
      this.pressPlayer2Button();
      return;
    }
    if (this.mode !== 'tilt' || player !== TILT_PLAYER) return;
    if (!this.splitScene && this.mouseOwnsPointer()) return;

    if (this.splitScene) {
      this.pressAt(this.splitScene, this.cursor);
    } else {
      this.sendMouseEvent('mousedown');
      this.sendMouseEvent('mouseup');
    }
    this.emit('select', { ...this.cursor, player: TILT_PLAYER });
  }

  /** Knop van speler 2: een muisklik op de plek van zijn cursor. */
  private pressPlayer2Button() {
    if (this.player2DrivesPointer()) {
      this.clickAsPlayer2();
    } else if (this.player2ButtonOnly() && this.player2HasMouse()) {
      this.sendMouseEvent('mousedown', 0, this.mouse);
      this.sendMouseEvent('mouseup', 0, this.mouse);
      this.emit('select', { ...this.mouse, player: MOUSE_PLAYER });
    }
  }

  private clickAsPlayer2(button = 0) {
    const at = this.motion[2].cursor;
    this.sendMouseEvent('mousedown', button, at);
    this.sendMouseEvent('mouseup', button, at);
    this.emit('select', { ...at, player: MOUSE_PLAYER });
  }

  private player2Active(): boolean {
    const state = this.players.get(MOUSE_PLAYER);
    return !this.preferMouse && this.isFresh(state) && state.type !== 'button';
  }

  private player2ButtonOnly(): boolean {
    const state = this.players.get(MOUSE_PLAYER);
    return this.isFresh(state) && state.type === 'button';
  }

  private player2HasMouse(): boolean {
    return !!this.splitScene || this.mouseOwnsPointer() || this.mode === 'mouse';
  }

  private player2DrivesPointer(): boolean {
    return this.player2Active() && this.player2HasMouse();
  }

  // Muis

  private onRealMouse = (event: MouseEvent) => {
    if (event.type === 'mousedown') this.mouseHeld = true;
    else if (event.type === 'mouseup') this.mouseHeld = false;
    if (this.synthetic.has(event)) return; // our own event: let Phaser handle it
    if (event.target instanceof Element && event.target.closest(`[${UI_ATTRIBUTE}]`)) return; // our buttons

    if (this.player2DrivesPointer()) {
      event.stopImmediatePropagation();
      if (event.type === 'mouseup' && event.target === this.canvas) this.clickAsPlayer2(event.button);
      return;
    }

    this.mouse = this.toGame(event.clientX, event.clientY);
    const onGame = event.target === this.canvas;

    if (this.halvesScene && this.splitScene && this.mode === 'tilt' && onGame) {
      const kept = this.clamp(this.mouse, MOUSE_PLAYER);
      if (kept.x !== this.mouse.x) {
        event.stopImmediatePropagation();
        this.mouse = kept;
        this.sendMouseEvent(event.type as 'mousemove' | 'mousedown' | 'mouseup', event.button, kept);
        if (event.type === 'mouseup') this.emit('select', { ...kept, player: MOUSE_PLAYER });
        return;
      }
    }

    if (this.mode === 'mouse' || this.splitScene || this.mouseOwnsPointer()) {
      if (event.type === 'mouseup' && onGame) {
        this.emit('select', { ...this.mouse, player: this.splitScene ? MOUSE_PLAYER : undefined });
      }
      return;
    }

    // Tilt met één cursor: de echte muis wordt genegeerd, klikken gebeuren bij de controller.
    event.stopImmediatePropagation();
    if (event.type === 'mousedown' || event.type === 'mouseup') {
      this.sendMouseEvent(event.type, event.button);
      if (event.type === 'mouseup') this.emit('select', { ...this.cursor, player: TILT_PLAYER });
    }
  };

  private sendMouseEvent(type: 'mousemove' | 'mousedown' | 'mouseup', button = 0, at: Point = this.cursor) {
    const canvas = this.canvas;
    if (!canvas) return;
    const { x, y } = this.toClient(at);
    const event = new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: x,
      clientY: y,
      screenX: x,
      screenY: y,
      button,
      buttons: type === 'mousedown' ? 1 : 0,
    });
    this.synthetic.add(event);
    canvas.dispatchEvent(event);
  }

  // Twee cursors (split)

  hitTest(scene: Scene, point: Point): GameObjects.GameObject | undefined {
    const manager = scene.input.manager;
    const camera = scene.cameras.main;
    const pointer = this.fakePointer(scene, point);

    const candidates = scene.children.list
      .map((object, index) => ({ object, index }))
      .filter(({ object }) => object.input?.enabled && object.active)
      .sort((a, b) => depthOf(b.object) - depthOf(a.object) || b.index - a.index);

    for (const { object } of candidates) {
      if (manager.hitTest(pointer, [object], camera).length > 0) return object;
    }
    return undefined;
  }

  pressAt(scene: Scene, point: Point): GameObjects.GameObject | undefined {
    const object = this.hitTest(scene, point);
    const pointer = this.fakePointer(scene, point);
    const eventData = {
      cancelled: false,
      stopPropagation() {
        this.cancelled = true;
      },
    };
    object?.emit('pointerdown', pointer, 0, 0, eventData);
    object?.emit('pointerup', pointer, 0, 0, eventData);
    if (!eventData.cancelled) {
      const over = object ? [object] : [];
      scene.input.emit('pointerdown', pointer, over);
      scene.input.emit('pointerup', pointer, over);
    }
    return object;
  }

  private fakePointer(scene: Scene, point: Point): Input.Pointer {
    const pointer = new Input.Pointer(scene.input.manager, 99);
    const zoom = scene.cameras.main.zoom;
    pointer.x = point.x * zoom;
    pointer.y = point.y * zoom;
    pointer.worldX = point.x;
    pointer.worldY = point.y;
    return pointer;
  }

  private setSplitHover(object: GameObjects.GameObject | undefined) {
    if (object === this.splitHover) return;
    const scene = this.splitScene;
    const alive = !!scene?.cameras?.main;
    if (this.splitHover && scene && alive) this.splitHover.emit('pointerout', this.fakePointer(scene, this.cursor));
    this.splitHover = object;
    if (object && scene && alive) object.emit('pointerover', this.fakePointer(scene, this.cursor), 0, 0, { stopPropagation() {} });
  }

  private toGame(clientX: number, clientY: number): Point {
    const rect = this.canvas?.getBoundingClientRect();
    if (!rect || rect.width === 0) return { ...this.mouse };
    return {
      x: ((clientX - rect.left) / rect.width) * GAME_WIDTH,
      y: ((clientY - rect.top) / rect.height) * GAME_HEIGHT,
    };
  }

  private toClient(point: Point): Point {
    const rect = this.canvas?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: rect.left + (point.x / GAME_WIDTH) * rect.width,
      y: rect.top + (point.y / GAME_HEIGHT) * rect.height,
    };
  }

  // Toetsenbord

  private onKey = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();

    if (event.shiftKey && key === 'd') {
      if (event.repeat) return;
      this.ui?.toggleDebug();
      this.lastDebug = 0;
    } else if (MOVE_KEYS[event.code]) {
      event.preventDefault(); // arrows: don't scroll the page
      if (this.keyboard || this.startKeyboard()) this.heldKeys.add(event.code);
    } else if (BUTTON_KEYS.includes(event.code)) {
      event.preventDefault(); // don't scroll the page
      if (!event.repeat) this.heldButtonKeys.add(event.code);
      if (this.recentering && this.controllers.size === 0) return;
      if (event.repeat) return;
      if (!this.keyboard) this.startKeyboard();
      this.pressPlayerButton(TILT_PLAYER);
    } else if (event.repeat) return;
    else if (key === 't') this.toggleMode();
    else if (key === 'c') this.calibrate();
    else if (key === 'r') this.resetRange();
  };

  private onKeyUp = (event: KeyboardEvent) => {
    this.heldKeys.delete(event.code);
    this.heldButtonKeys.delete(event.code);
  };

  private startKeyboard(): boolean {
    if (this.ownKeyboardScene || this.isFresh(this.players.get(TILT_PLAYER))) return false;
    this.keyboard = true;
    this.setMode('tilt');
    this.ui?.setControllerType('keyboard', TILT_PLAYER);
    return true;
  }

  private stopKeyboard() {
    if (!this.keyboard) return;
    this.keyboard = false;
    this.heldKeys.clear();
    this.setMode('mouse');
  }

  // Serial (verbinding met de controllers)

  async requestController() {
    try {
      const port = await navigator.serial!.requestPort();
      await this.openPort(port);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'NotFoundError')) {
        console.warn('[controller] could not connect:', error);
        this.ui?.flash('could not connect');
      }
    }
  }

  private async reconnectKnownPorts() {
    try {
      const ports = await navigator.serial!.getPorts();
      await Promise.all(ports.map((port) => this.openPort(port)));
    } catch (error) {
      console.warn('[controller] could not reconnect:', error);
    }
  }

  private async openPort(port: SerialPort) {
    if ([...this.controllers].some((c) => c.port === port)) return; // already open

    const controller = new SerialController(port, {
      onMessage: (message) => this.onMessage(message, controller),
      onClose: () => {
        this.controllers.delete(controller);
        for (const [player, port] of this.playerPorts) if (port === controller) this.playerPorts.delete(player);
        this.ui?.setConnected(this.controllers.size);
        const players = [...new Set(controller.players.values())].sort();
        this.ui?.flash(players.length ? `controller (${players.map((n) => `P${n}`).join(' + ')}) disconnected` : 'controller disconnected');
      },
    });
    this.controllers.add(controller);

    try {
      await controller.open(CFG.BAUD_RATE);
      this.portBusy = false;
      this.ui?.setConnected(this.controllers.size);
      this.ui?.flash(`controller ${this.controllers.size} connected`);
    } catch (error) {
      this.controllers.delete(controller);
      this.portBusy = true;
      console.warn('[controller] could not open port:', error);
      this.ui?.flash('port busy? close Serial Monitor');
    }
  }

  private closePort(port: SerialPort) {
    for (const controller of this.controllers) {
      if (controller.port === port) void controller.close();
    }
  }

  /** Van welke speler een bericht is ("p"). Eén poort kan beide spelers sturen. */
  private playerFor(controller: SerialController, wanted: unknown): ControllerPlayer | undefined {
    if (wanted !== 1 && wanted !== 2) return undefined;
    const known = controller.players.get(wanted);
    if (known) return known;

    const takenByOther = (player: ControllerPlayer) => {
      const port = this.playerPorts.get(player);
      return !!port && port !== controller && this.controllers.has(port);
    };
    const player: ControllerPlayer = takenByOther(wanted) ? (wanted === 1 ? 2 : 1) : wanted;
    if (takenByOther(player)) return undefined; // both players already come from other ports
    this.playerPorts.set(player, controller);
    controller.players.set(wanted, player);
    if (player !== wanted) console.info(`[controller] a second port says player ${wanted}: it is player ${player}`);
    this.ui?.flash(`P${player} connected`);
    return player;
  }

  private onMessage(message: ControllerMessage, controller: SerialController) {
    if (typeof message.info === 'string') {
      console.info('[controller]', message.info);
      return;
    }
    if (typeof message.error === 'string') {
      console.warn('[controller]', message.error);
      this.lastError = { text: message.error, time: performance.now() };
      return;
    }

    const { x, y } = message;
    const p = this.playerFor(controller, message.p);
    if (p === undefined || typeof x !== 'number' || typeof y !== 'number') return;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const zRaw = typeof message.z === 'number' && Number.isFinite(message.z) ? message.z : 0;
    const type: ControllerType = 'jx' in message ? 'nunchuk' : message.mpu === 0 ? 'button' : 'mpu';
    const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

    const now = performance.now();
    this.messageCount++;
    this.playerMessages.set(p, (this.playerMessages.get(p) ?? 0) + 1);

    let state = this.players.get(p);
    const freshStart = !state || now - state.lastSeen > CFG.TIMEOUT_MS;
    if (state && !freshStart && type === 'mpu') state.zCorrection += state.zDrift * Math.min((now - state.lastSeen) / 1000, 0.1);
    const z = zRaw - (state?.zCorrection ?? 0);
    if (!state) {
      state = {
        player: p, type, jx: 0, jy: 0, bc: false, bz: false,
        x, y, z, shake: false, btn: false, btnRun: 0, neutralX: x, neutralY: y, neutralZ: z, lastSeen: now, glitches: 0, zDrift: 0, zCorrection: 0,
      };
      this.players.set(p, state);
    }
    if (p === TILT_PLAYER && this.keyboard) {
      this.keyboard = false;
      this.heldKeys.clear();
      this.resetMotion(p);
      this.ui?.setControllerType(type, p);
    }
    if (state.type !== type) {
      state.type = type;
      this.resetMotion(p, p === MOUSE_PLAYER ? { ...this.mouse } : undefined);
      this.ui?.setControllerType(type, p);
      if (type === 'nunchuk' && this.recentering) this.finishRecenter(p);
    }
    if (freshStart) {
      setCenter(state, x, y, z);
      if (p === TILT_PLAYER) this.preferMouse = false;
      this.resetMotion(p, p === MOUSE_PLAYER ? { ...this.mouse } : undefined);
      this.ui?.setControllerType(type, p);
    } else if (type === 'mpu') {
      // Een sprong die sneller is dan de sensor kan meten is een foute meting.
      const jump = wrapDegrees(z - state.z);
      const seconds = Math.min(Math.max((now - state.lastSeen) / 1000, 0.02), 0.1);
      if (Math.abs(jump) > CFG.MAX_TURN_SPEED * seconds) {
        state.neutralZ = wrapDegrees(state.neutralZ + jump);
        state.glitches++;
        this.stillSamples.delete(p);
        console.info(`[controller] P${p}: z jumped ${jump.toFixed(1)}° in ${(seconds * 1000).toFixed(0)} ms: ignored`);
      }
    }

    const shake = message.shake === 1;
    const btn = message.btn === 1;
    const bc = message.bc === 1 || message.c === 1;
    const bz = message.bz === 1 || message.z === 1;
    // Schudden doet expres niets: de games gebruiken alleen de knoppen.
    const zDown = type === 'nunchuk' && bz && !state.bz;
    const btnRun = btn ? state.btnRun + 1 : 0;
    const click = type === 'nunchuk' ? zDown : btnRun === CFG.BUTTON_MIN_MESSAGES;
    if (zDown) this.ui?.flash('Z');
    if (type === 'nunchuk' && bc && !state.bc) this.emit('back', { player: p });
    if (click && !this.blocked) {
      this.emit('button', { player: p });
      this.pressPlayerButton(p);
    }

    state.jx = num(message.jx);
    state.jy = num(message.jy);
    state.bc = bc;
    state.bz = bz;
    state.x = x;
    state.y = y;
    state.z = z;
    state.shake = shake;
    state.btn = btn;
    state.btnRun = btnRun;
    state.lastSeen = now;
    if (freshStart && type === 'mpu') this.cursorToMiddle(p);

    if (p === TILT_PLAYER && type !== 'button' && this.mode === 'mouse' && !this.preferMouse) this.setMode('tilt');
    if (type === 'mpu' && this.controllerInUse(p)) this.checkStill(state, now);
  }

  private checkDevReset(now: number) {
    const held = CONTROLLER_PLAYERS.every((p) => {
      const state = this.players.get(p);
      return this.isFresh(state) && state.btn;
    });
    if (!held) {
      this.bothButtonsSince = undefined;
      return;
    }
    this.bothButtonsSince ??= now;
    if (now - this.bothButtonsSince < RESET_HOLD_MS || !this.game) return;
    this.bothButtonsSince = Infinity;
    const scenes = this.game.scene;
    for (const scene of scenes.getScenes(true)) scenes.stop(scene.scene.key);
    scenes.start('MenuScene');
    this.ui?.flash('back to start');
  }

  private controllerInUse(player: ControllerPlayer): boolean {
    return player === TILT_PLAYER ? this.mode === 'tilt' && !this.keyboard : this.player2Active();
  }

  // Kalibreren

  /** Ligt de controller STILL_TIME stil, dan kalibreert hij. */
  private checkStill(state: PlayerState, now: number) {
    const { STILL_TOLERANCE, STILL_TIME } = CFG.RECENTER;
    const player = state.player as ControllerPlayer;
    let samples = this.stillSamples.get(player) ?? [];
    const pitch = state[CFG.POINT.PITCH_AXIS];
    const first = samples[0];
    const yaw = first ? first.yaw + wrapDegrees(state.z - first.yaw) : state.z;
    samples.push({ time: now, pitch, yaw });

    const moved = samples.some((s) => Math.abs(s.pitch - pitch) > STILL_TOLERANCE || Math.abs(s.yaw - yaw) > STILL_TOLERANCE);
    if (moved || !this.stillSince.has(player)) {
      samples = [{ time: now, pitch, yaw }];
      this.stillSince.set(player, now);
      if (moved) this.resting.delete(player);
    }
    while (samples.length > 1 && samples[0].time < now - STILL_TIME) samples.shift();
    this.stillSamples.set(player, samples);

    if (this.resting.has(player) || this.stillProgress(player, now) < 1) return;
    const avgPitch = samples.reduce((sum, s) => sum + s.pitch, 0) / samples.length;
    const known = this.holderPitch.get(player);
    const inHolder = this.recentering || known === undefined || Math.abs(avgPitch - known) <= CFG.RECENTER.HOLDER_MATCH;
    this.resting.add(player);
    if (inHolder) this.calibrateResting(player, now);
  }

  private calibrateResting(player: ControllerPlayer, now: number) {
    const state = this.players.get(player);
    const samples = this.stillSamples.get(player);
    if (!state || !samples?.length) return;
    const avg = (key: 'pitch' | 'yaw') => samples.reduce((sum, s) => sum + s[key], 0) / samples.length;
    this.holderPitch.set(player, avg('pitch'));
    const { invertPitch, invertYaw } = this.inverts(player);
    const centerPitch = avg('pitch') - (invertPitch ? -1 : 1) * CFG.RECENTER.HOLDER_PITCH;
    const centerYaw = avg('yaw') - (invertYaw ? -1 : 1) * CFG.RECENTER.HOLDER_YAW;
    setCenter(
      state,
      CFG.POINT.PITCH_AXIS === 'x' ? centerPitch : state.x,
      CFG.POINT.PITCH_AXIS === 'y' ? centerPitch : state.y,
      wrapDegrees(centerYaw),
    );
    this.cursorToMiddle(player);
    this.ui?.flash(`P${player} calibrated`);
    if (this.recentering) {
      this.centered.add(player);
      this.recenterDone(now);
    }
  }

  private recenterPlayers(): ControllerPlayer[] {
    return CONTROLLER_PLAYERS.filter(
      (p) =>
        !this.centered.has(p) &&
        (this.controllers.size === 0 || (this.controllerInUse(p) && this.players.get(p)?.type === 'mpu')),
    );
  }

  private recenterProgress(player: ControllerPlayer, now: number): number {
    if (!this.recenterPlayers().includes(player)) return 1;
    if (this.controllers.size === 0) {
      const since = this.heldSince.get(player);
      return since === undefined ? 0 : Math.min((now - since) / TEST_HOLD_MS, 1);
    }
    return this.stillProgress(player, now);
  }

  private updateHeldInHolder(now: number) {
    if (!this.recentering || this.controllers.size > 0) return;
    const held: Record<ControllerPlayer, boolean> = { 1: this.heldButtonKeys.size > 0, 2: this.mouseHeld };
    for (const player of CONTROLLER_PLAYERS) {
      if (!held[player]) this.heldSince.delete(player);
      else if (!this.heldSince.has(player)) this.heldSince.set(player, now);
      if (!this.centered.has(player) && this.recenterProgress(player, now) >= 1) this.centered.add(player);
    }
    this.recenterDone(now);
  }

  private recenterDone(now: number) {
    if (this.recenterPlayers().length === 0 && this.recentering) this.recenterDoneAt ??= now;
  }

  cursorsHidden(): boolean {
    return this.recentering;
  }

  private finishRecenter(player: ControllerPlayer) {
    this.centered.add(player);
    this.recenterDone(performance.now());
  }

  whenCalibrated(scene: Scene, then: () => void) {
    if (!this.cursorsHidden()) {
      then();
      return;
    }
    const entry = { scene, then };
    this.waitingForCalibration.push(entry);
    scene.events.once('shutdown', () => {
      const i = this.waitingForCalibration.indexOf(entry);
      if (i >= 0) this.waitingForCalibration.splice(i, 1);
    });
  }

  private releaseWaiting() {
    if (this.waitingForCalibration.length === 0 || this.cursorsHidden()) return;
    for (const { then } of this.waitingForCalibration.splice(0)) then();
  }

  private stopRecenter() {
    this.recentering = false;
    this.recenterDoneAt = undefined;
    this.centered.clear();
    const scene = this.pausedScene;
    this.pausedScene = undefined;
    if (scene?.sys.isPaused()) scene.scene.resume();
  }

  private resetMotion(player?: ControllerPlayer, cursor?: Point) {
    for (const p of player ? [player] : CONTROLLER_PLAYERS) {
      this.motion[p] = newMotion(cursor ?? this.motion[p].cursor);
    }
  }

  private isFresh(state: PlayerState | undefined): state is PlayerState {
    return !!state && performance.now() - state.lastSeen <= CFG.TIMEOUT_MS;
  }

  // Modus en elk beeld

  private setMode(mode: InputMode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.resetMotion(TILT_PLAYER);
    if (mode === 'mouse') this.setSplitHover(undefined);
    if (mode === 'tilt' && !this.splitScene) this.sendMouseEvent('mousemove');

    this.ui?.setMode(mode);
    this.emit('modechange', mode);
  }

  private update() {
    const now = performance.now();
    const frame = now - this.lastFrame;
    this.lastFrame = now;
    const stalled = frame > STALL_MS;
    const dt = Math.min(frame, 100) / 1000;

    if (this.mode === 'tilt' && !this.keyboard && !stalled && !this.isFresh(this.players.get(TILT_PLAYER))) {
      this.setMode('mouse');
    }
    if (this.mode === 'tilt') this.moveCursor(dt);
    this.updateHeldInHolder(now);
    if (this.recentering) this.recenterDone(now);
    if (this.recentering && this.recenterDoneAt !== undefined && now - this.recenterDoneAt > DONE_SHOWN_MS) this.stopRecenter();
    this.releaseWaiting();
    this.checkDevReset(now);

    const player2 = this.player2Active() || (stalled && this.player2WasActive);
    if (player2 !== this.player2WasActive) {
      this.player2WasActive = player2;
      if (!player2) this.ui?.setControllerType(undefined, MOUSE_PLAYER);
    }
    if (player2) this.movePlayer2Cursor(dt);
    const buttonOnly = this.player2ButtonOnly() || (stalled && this.player2WasButtonOnly);
    if (buttonOnly !== this.player2WasButtonOnly) {
      this.player2WasButtonOnly = buttonOnly;
      if (!buttonOnly && !player2) this.ui?.setControllerType(undefined, MOUSE_PLAYER);
    }

    this.updatePointers();
    this.updateDebug(now);
  }

  private targetFor(state: PlayerState, m: Motion, dt: number): Point {
    if (state.type === 'nunchuk') {
      return CFG.NUNCHUK_CONTROL === 'tilt' ? this.nunchukTiltTarget(state, m, dt) : this.joystickTarget(state, m, dt);
    }
    return CFG.CONTROL_MODE === 'point' ? this.pointTarget(state, m, dt) : this.rateTarget(state, m, dt);
  }

  private moveCursor(dt: number) {
    const state = this.players.get(TILT_PLAYER);
    if (dt <= 0 || (!this.keyboard && !state)) return;

    const next = this.clamp(this.keyboard ? this.keyboardTarget(dt) : this.targetFor(state!, this.motion[1], dt));
    if (Math.abs(next.x - this.cursor.x) < 0.01 && Math.abs(next.y - this.cursor.y) < 0.01) return;
    this.cursor = next;

    if (this.splitScene) {
      this.setSplitHover(this.hitTest(this.splitScene, this.cursor));
    } else if (!this.mouseOwnsPointer()) {
      this.sendMouseEvent('mousemove');
    }
    this.emit('cursormove', { player: TILT_PLAYER, ...this.cursor });
  }

  private keyboardTarget(dt: number): Point {
    let dx = 0;
    let dy = 0;
    for (const code of this.heldKeys) {
      dx += MOVE_KEYS[code].x;
      dy += MOVE_KEYS[code].y;
    }
    const step = KEYBOARD_SPEED * dt;
    return { x: this.cursor.x + Math.sign(dx) * step, y: this.cursor.y + Math.sign(dy) * step };
  }

  private movePlayer2Cursor(dt: number) {
    const state = this.players.get(MOUSE_PLAYER);
    const m = this.motion[2];
    if (!state || dt <= 0) return;

    const next = this.clamp(this.targetFor(state, m, dt), MOUSE_PLAYER);
    if (Math.abs(next.x - m.cursor.x) < 0.01 && Math.abs(next.y - m.cursor.y) < 0.01) return;
    m.cursor = next;
    if (!this.player2DrivesPointer()) return;
    this.mouse = { ...next };
    this.sendMouseEvent('mousemove', 0, next);
  }

  /** Richten zoals een Wii-afstandsbediening: waar je wijst, staat de cursor. */
  private pointTarget(state: PlayerState, m: Motion, dt: number): Point {
    const F = CFG.POINT_FEEL;
    const { pitch, yaw } = state.player === TILT_PLAYER ? this.pointAngles(state) : this.relativeAngles(state);

    this.holdStill(m, pitch, yaw, dt);
    this.learnDrift(state, m, dt);

    const target = {
      x: this.middleFor(state.player as ControllerPlayer).x + pointCurve(m.held.yaw, F.DEAD_ZONE_X, F.MAX_ANGLE_X) * (GAME_WIDTH / 2),
      y: GAME_HEIGHT / 2 - pointCurve(m.held.pitch, F.DEAD_ZONE_Y, F.MAX_ANGLE_Y) * (GAME_HEIGHT / 2),
    };

    const follow = F.SMOOTHING > 0 ? 1 - Math.exp(-dt / F.SMOOTHING) : 1;
    let stepX = (target.x - m.cursor.x) * follow;
    let stepY = (target.y - m.cursor.y) * follow;
    const step = Math.hypot(stepX, stepY);
    const maxStep = F.MAX_SPEED * dt;
    if (step > maxStep) {
      stepX *= maxStep / step;
      stepY *= maxStep / step;
    }
    return { x: m.cursor.x + stepX, y: m.cursor.y + stepY };
  }

  /** Tegen trillen: bij een rustige hand blijft de cursor staan. */
  private holdStill(m: Motion, pitch: number, yaw: number, dt: number) {
    const { HOLD, HOLD_TIME } = CFG.POINT_FEEL;
    if (!m.moving) {
      if (Math.hypot(pitch - m.held.pitch, yaw - m.held.yaw) <= HOLD) return;
      m.moving = true;
      m.calmFrom = { pitch, yaw };
      m.calmTime = 0;
    }
    m.held = { pitch, yaw };
    if (Math.hypot(pitch - m.calmFrom.pitch, yaw - m.calmFrom.yaw) > HOLD / 2) {
      m.calmFrom = { pitch, yaw };
      m.calmTime = 0;
    } else if ((m.calmTime += dt) >= HOLD_TIME) {
      m.moving = false;
      m.held = { ...m.calmFrom };
    }
  }

  /** Gyrodrift leren terwijl de cursor stilgehouden wordt. */
  private learnDrift(state: PlayerState, m: Motion, dt: number) {
    const prev = m.prevZ;
    m.prevZ = state.z;
    if (m.moving || prev === undefined || dt <= 0) {
      m.creep = 0;
      m.creepTime = 0;
      return;
    }
    m.creep += wrapDegrees(state.z - prev);
    m.creepTime += dt;
    if (m.creepTime < 0.25) return;
    const change = m.creep;
    const rate = change / m.creepTime;
    const time = m.creepTime;
    m.creep = 0;
    m.creepTime = 0;
    if (Math.abs(rate) > CFG.DRIFT.MAX_RATE) return;
    state.zDrift += rate * Math.min(time / CFG.DRIFT.LEARN_TIME, 1);
    if (Math.abs(rate) <= CFG.DRIFT.FOLLOW_RATE) state.neutralZ = wrapDegrees(state.neutralZ + change);
  }

  private pointAngles(state: PlayerState): { pitch: number; yaw: number } {
    const { pitch, yaw } = this.relativeAngles(state);
    this.range.minPitch = Math.min(this.range.minPitch, pitch);
    this.range.maxPitch = Math.max(this.range.maxPitch, pitch);
    this.range.minYaw = Math.min(this.range.minYaw, yaw);
    this.range.maxYaw = Math.max(this.range.maxYaw, yaw);
    return { pitch, yaw };
  }

  private relativeAngles(state: PlayerState): { pitch: number; yaw: number } {
    const P = CFG.POINT;
    const axis = P.PITCH_AXIS;
    const pitch = state[axis] - (axis === 'x' ? state.neutralX : state.neutralY);
    const yaw = wrapDegrees(state.z - state.neutralZ);
    const { invertPitch, invertYaw } = this.inverts(state.player);
    return { pitch: invertPitch ? -pitch : pitch, yaw: invertYaw ? -yaw : yaw };
  }

  private inverts(player: number): { invertPitch: boolean; invertYaw: boolean } {
    const P = CFG.POINT;
    const own = P.PLAYERS[player as 1 | 2] ?? {};
    return { invertPitch: own.INVERT_PITCH ?? P.INVERT_PITCH, invertYaw: own.INVERT_YAW ?? P.INVERT_YAW };
  }

  private nunchukTiltTarget(state: PlayerState, m: Motion, dt: number): Point {
    const T = CFG.NUNCHUK_TILT;
    let { leftRight, forwardBack } = tiltFromCenter(state);
    if (T.INVERT_X) leftRight = -leftRight;
    if (T.INVERT_Y) forwardBack = -forwardBack;

    const lr = m.tiltFilter.x.filter(leftRight, dt, T.MIN_CUTOFF, T.BETA);
    const fb = m.tiltFilter.y.filter(forwardBack, dt, T.MIN_CUTOFF, T.BETA);

    return {
      x: GAME_WIDTH / 2 + (lr / T.RANGE_X) * (GAME_WIDTH / 2),
      y: GAME_HEIGHT / 2 - (fb / T.RANGE_Y) * (GAME_HEIGHT / 2),
    };
  }

  private joystickTarget(state: PlayerState, m: Motion, dt: number): Point {
    const speed = (value: number) => {
      const size = Math.abs(value);
      if (size <= CFG.NUNCHUK_DEAD_ZONE) return 0;
      const amount = Math.min((size - CFG.NUNCHUK_DEAD_ZONE) / (100 - CFG.NUNCHUK_DEAD_ZONE), 1);
      return Math.sign(value) * amount * CFG.NUNCHUK_MAX_SPEED;
    };
    const vy = -speed(state.jy) * (CFG.NUNCHUK_INVERT_Y ? -1 : 1);
    const follow = CFG.NUNCHUK_SMOOTHING > 0 ? 1 - Math.exp(-dt / CFG.NUNCHUK_SMOOTHING) : 1;
    m.velocity.x += (speed(state.jx) - m.velocity.x) * follow;
    m.velocity.y += (vy - m.velocity.y) * follow;
    return { x: m.cursor.x + m.velocity.x * dt, y: m.cursor.y + m.velocity.y * dt };
  }

  private rateTarget(state: PlayerState, m: Motion, dt: number): Point {
    const R = CFG.RATE;
    let tiltX = state.y - state.neutralY;
    let tiltY = state.x - state.neutralX;
    if (R.SWAP_AXES) [tiltX, tiltY] = [tiltY, tiltX];
    if (R.INVERT_X) tiltX = -tiltX;
    if (R.INVERT_Y) tiltY = -tiltY;

    const follow = R.SMOOTHING > 0 ? 1 - Math.exp(-dt / R.SMOOTHING) : 1;
    m.velocity.x += (speedFor(tiltX) - m.velocity.x) * follow;
    m.velocity.y += (speedFor(tiltY) - m.velocity.y) * follow;
    return { x: m.cursor.x + m.velocity.x * dt, y: m.cursor.y + m.velocity.y * dt };
  }

  private updatePointers() {
    const ui = this.ui;
    const canvas = this.canvas;
    if (!ui || !canvas) return;
    const tip = this.toClient(this.cursor);
    const sceneHasOwnCursor = canvas.style.cursor === 'none';
    ui.setArrow(
      tip.x,
      tip.y,
      this.mode === 'tilt' && !this.splitScene && !this.mouseOwnsPointer() && !sceneHasOwnCursor && !this.cursorsHidden(),
    );

    const now = performance.now();
    ui.setCalibration(this.cursorsHidden(), canvas.getBoundingClientRect(), [
      this.recenterProgress(1, now),
      this.recenterProgress(2, now),
    ]);
  }

  private stillProgress(player: ControllerPlayer, now: number): number {
    const since = this.stillSince.get(player);
    if (since === undefined) return 0;
    return Math.min(Math.max((now - since) / CFG.RECENTER.STILL_TIME, 0), 1);
  }

  setPointerOwner(player: number | undefined) {
    if (player === this.pointerOwner) return;
    this.pointerOwner = player;
    if (this.mode === 'tilt' && !this.splitScene && !this.mouseOwnsPointer()) this.sendMouseEvent('mousemove');
  }

  private mouseOwnsPointer(): boolean {
    return this.pointerOwner === MOUSE_PLAYER;
  }

  isSplit(scene: Scene): boolean {
    return this.splitScene === scene;
  }

  private clamp(point: Point, player: ControllerPlayer = TILT_PLAYER): Point {
    const inside = clampCursor(point);
    if (!this.halvesScene) return inside;
    const line = GAME_WIDTH / 2;
    const gap = HALVES_GAP;
    return player === TILT_PLAYER
      ? { x: Math.min(inside.x, line - gap), y: inside.y }
      : { x: Math.max(inside.x, line + gap), y: inside.y };
  }

  private updateDebug(now: number) {
    if (now - this.rateStart >= 1000) {
      const seconds = (now - this.rateStart) / 1000;
      this.messagesPerSecond = Math.round(this.messageCount / seconds);
      this.messageCount = 0;
      for (const player of CONTROLLER_PLAYERS) {
        this.playerRates.set(player, Math.round((this.playerMessages.get(player) ?? 0) / seconds));
        this.playerMessages.set(player, 0);
      }
      this.rateStart = now;
    }
    if (!this.ui?.debugVisible || now - this.lastDebug < DEBUG_REFRESH_MS) return;
    this.lastDebug = now;

    const p1 = this.players.get(TILT_PLAYER);
    const nunchuk = p1?.type === 'nunchuk';
    const lines = [
      `mode      P1 ${this.mode}${this.preferMouse ? ' (mouse chosen with T)' : ''}${this.splitScene ? '   two-player screen' : '   one-pointer screen'}`,
      `control   ${p1 ? (nunchuk ? `Nunchuk (${CFG.NUNCHUK_CONTROL})` : `MPU-6050 (${CFG.CONTROL_MODE})`) : CFG.CONTROL_MODE}` +
        (this.recentering ? '   waiting: point at the circle' : ''),
      ...(CFG.CONTROL_MODE === 'point'
        ? [
            `feel      dead zone ${CFG.POINT_FEEL.DEAD_ZONE_X}°/${CFG.POINT_FEEL.DEAD_ZONE_Y}°  edge ±${CFG.POINT_FEEL.MAX_ANGLE_X}°/±${CFG.POINT_FEEL.MAX_ANGLE_Y}°  ` +
              `curve ${CFG.POINT_FEEL.CURVE}  max speed ${CFG.POINT_FEEL.MAX_SPEED} px/s  smoothing ${CFG.POINT_FEEL.SMOOTHING} s  ` +
              `hold ${CFG.POINT_FEEL.HOLD}° after ${CFG.POINT_FEEL.HOLD_TIME} s   (POINT_FEEL in controllerConfig.ts)`,
          ]
        : []),
      `ports     ${this.controllers.size}   ${this.messagesPerSecond} msg/s in total`,
      `cursor    ${this.cursor.x.toFixed(0)}, ${this.cursor.y.toFixed(0)}` +
        (nunchuk || CFG.CONTROL_MODE === 'rate' ? `   speed ${this.motion[1].velocity.x.toFixed(0)}, ${this.motion[1].velocity.y.toFixed(0)}` : ''),
      `mouse     ${this.mouse.x.toFixed(0)}, ${this.mouse.y.toFixed(0)}` +
        (this.player2Active() ? `   (P2 controller${this.player2DrivesPointer() ? ' moves it' : ''})` : ''),
    ];

    if (p1 && !nunchuk && CFG.CONTROL_MODE === 'point') {
      const { pitch, yaw } = this.relativeAngles(p1);
      const r = this.range;
      const fmt = (v: number) => (Number.isFinite(v) ? v.toFixed(1).padStart(6) : '     -');
      lines.push(
        `pitch     ${fmt(pitch)}°  (axis ${CFG.POINT.PITCH_AXIS}, edge at ±${CFG.POINT_FEEL.MAX_ANGLE_Y})   min ${fmt(r.minPitch)}  max ${fmt(r.maxPitch)}`,
        `yaw       ${fmt(yaw)}°  (z, edge at ±${CFG.POINT_FEEL.MAX_ANGLE_X})        min ${fmt(r.minYaw)}  max ${fmt(r.maxYaw)}`,
      );
    }

    lines.push('');
    for (const player of CONTROLLER_PLAYERS) {
      const s = this.players.get(player);
      const tilt = this.controllerInUse(player);
      const mode = tilt ? 'tilt' : player === TILT_PLAYER ? 'mouse (no data)' : 'mouse (no data: the mouse is player 2)';
      const rate = `${this.playerRates.get(player) ?? 0} msg/s`;
      if (!s) {
        lines.push(`P${player}  ${mode.padEnd(16)}  ${rate}   no data yet`);
        continue;
      }
      const age = now - s.lastSeen;
      const seen = age > CFG.TIMEOUT_MS ? 'no data' : `${age.toFixed(0)} ms ago`;
      if (s.type === 'button') {
        lines.push(`P${player}  ${mode.padEnd(16)}  ${rate}   button only (no sensor: "mpu":0)  btn ${s.btn ? 1 : 0}   ${seen}`);
      } else if (s.type === 'nunchuk') {
        lines.push(
          `P${player}  ${mode.padEnd(16)}  ${rate}   nunchuk  joy ${String(s.jx).padStart(4)}, ${String(s.jy).padStart(4)}  C ${s.bc ? 1 : 0}  Z ${s.bz ? 1 : 0}  shake ${s.shake ? 1 : 0}   ${seen}`,
          `    tilt x ${s.x.toFixed(1)}  y ${s.y.toFixed(1)}   from middle: ` +
            `left/right ${tiltFromCenter(s).leftRight.toFixed(1)}  forward/back ${tiltFromCenter(s).forwardBack.toFixed(1)}`,
        );
      } else {
        lines.push(
          `P${player}  ${mode.padEnd(16)}  ${rate}   mpu  x ${s.x.toFixed(1)}  y ${s.y.toFixed(1)}  z ${s.z.toFixed(1)}  shake ${s.shake ? 1 : 0}  btn ${s.btn ? 1 : 0}   ${seen}` +
            `   drift ${s.zDrift.toFixed(2)}°/s` +
            (s.glitches ? `   z jumps ignored: ${s.glitches}` : ''),
          `    center ${s.neutralX.toFixed(1)}, ${s.neutralY.toFixed(1)}, ${s.neutralZ.toFixed(1)}` +
            (CFG.CONTROL_MODE === 'point'
              ? `   from center: up/down ${this.relativeAngles(s).pitch.toFixed(1)}°  left/right ${this.relativeAngles(s).yaw.toFixed(1)}°`
              : '') +
            (player === MOUSE_PLAYER ? `   cursor ${this.motion[2].cursor.x.toFixed(0)}, ${this.motion[2].cursor.y.toFixed(0)}` : ''),
        );
      }
    }
    const btnOf = (p: ControllerPlayer) => {
      const s = this.players.get(p);
      return !s ? 'no data' : !this.isFresh(s) ? 'no data (stopped)' : s.btn ? '1' : '0';
    };
    const since = this.bothButtonsSince;
    const heldFor = since === undefined ? '' : since === Infinity ? '   done, let go first' : `   both held ${((now - since) / 1000).toFixed(1)} s`;
    lines.push('', `reset     both buttons ${RESET_HOLD_MS / 1000} s = start screen:   P1 btn ${btnOf(1)}   P2 btn ${btnOf(2)}${heldFor}`);
    if (this.lastError) {
      const ago = Math.round((now - this.lastError.time) / 1000);
      lines.push('', `last error (${ago} s ago): ${this.lastError.text}`);
    }
    lines.push('', 'T mouse/controller  C center  R reset min/max  Space P1 button  Shift+D close');
    this.ui.setDebugText(lines.join('\n'));
  }
}

function pointCurve(angle: number, deadZone: number, maxAngle: number): number {
  const size = Math.abs(angle) - deadZone;
  if (size <= 0) return 0;
  const amount = Math.min(size / Math.max(maxAngle - deadZone, 1), 1);
  return Math.sign(angle) * Math.pow(amount, CFG.POINT_FEEL.CURVE);
}

function speedFor(tilt: number): number {
  const { DEAD_ZONE, MAX_ANGLE, MAX_SPEED } = CFG.RATE;
  const size = Math.abs(tilt);
  if (size <= DEAD_ZONE) return 0;
  const amount = Math.min((size - DEAD_ZONE) / (MAX_ANGLE - DEAD_ZONE), 1);
  return Math.sign(tilt) * amount * MAX_SPEED;
}

function wrapDegrees(angle: number): number {
  return ((((angle + 180) % 360) + 360) % 360) - 180;
}

function tiltFromCenter(state: PlayerState): { leftRight: number; forwardBack: number } {
  const g = gravity(state.x, state.y);
  const g0 = gravity(state.neutralX, state.neutralY);
  const lrAxis = normalize(cross([0, 1, 0], g0));
  if (!lrAxis) {
    return { leftRight: wrapDegrees(state.y - state.neutralY), forwardBack: wrapDegrees(state.x - state.neutralX) };
  }
  const fbAxis = cross(g0, lrAxis);
  const deg = (v: number) => (Math.asin(Math.max(-1, Math.min(1, v))) * 180) / Math.PI;
  return { leftRight: deg(dot(g, lrAxis)), forwardBack: deg(dot(g, fbAxis)) };
}

type Vec3 = [number, number, number];

function gravity(pitchDeg: number, rollDeg: number): Vec3 {
  const p = (pitchDeg * Math.PI) / 180;
  const r = (rollDeg * Math.PI) / 180;
  return [Math.cos(p) * Math.sin(r), Math.sin(p), Math.cos(p) * Math.cos(r)];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function normalize(v: Vec3): Vec3 | undefined {
  const length = Math.hypot(v[0], v[1], v[2]);
  return length < 0.1 ? undefined : [v[0] / length, v[1] / length, v[2] / length];
}

/** "1-euro filter": vlakt trillen uit bij traag bewegen, volgt snel bij snel bewegen. */
class OneEuroFilter {
  private value?: number;
  private speed = 0;

  filter(input: number, dt: number, minCutoff: number, beta: number, speedCutoff = 1): number {
    if (this.value === undefined || dt <= 0) {
      this.value = input;
      return input;
    }
    const alpha = (cutoff: number) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
    this.speed += alpha(speedCutoff) * ((input - this.value) / dt - this.speed);
    this.value += alpha(minCutoff + beta * Math.abs(this.speed)) * (input - this.value);
    return this.value;
  }
}

function setCenter(state: PlayerState, x: number, y: number, z: number) {
  state.neutralX = x;
  state.neutralY = y;
  state.neutralZ = z;
}

function emptyRange() {
  return { minPitch: Infinity, maxPitch: -Infinity, minYaw: Infinity, maxYaw: -Infinity };
}

function depthOf(object: GameObjects.GameObject): number {
  return (object as GameObjects.GameObject & { depth?: number }).depth ?? 0;
}

/** De ene InputManager voor het hele spel. */
export const inputManager = new InputManager();
