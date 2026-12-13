import type { Game } from 'phaser';
import { ErrorScreen, type Problem } from './ErrorScreen';
import { inputManager } from './InputManager';
import { TEXTS } from '../shared/texts';

/*
 * Watches the controllers and shows the error screen (ErrorScreen.ts) when something is wrong:
 *
 *   KB-01  no connection with the controller box (USB cable out, or never connected)
 *   KB-02  connected, but the box sends nothing
 *   KB-03  the port is busy (another tab or the Arduino Serial Monitor has it)
 *   KB-04  this browser can't use controllers (not Chrome / Edge)
 *   KB-11 / KB-12 / KB-13  the sensor of player 1 / player 2 / both is not found ("mpu":0, the
 *          wire to the controller is loose) or that player sends nothing
 *   KB-21 / KB-22  the button of player 1 / 2 stays pressed (stuck, or a short in its wire)
 *
 * What to do for each code is in README.md ("Foutcodes"); the screen itself only says what is wrong.
 *
 * Only on a computer that had working controllers before (remembered in localStorage), so
 * working with only the mouse and keyboard never shows it. Esc on the error screen forgets
 * them again ("verder zonder controllers"). While it is shown, the game is paused.
 *
 * A broken wire of a button can't be seen: the button then just never sends "pressed".
 */

const TICK_MS = 250;
/** A problem must last this long before the screen comes (short hiccups don't count). */
const SHOW_AFTER_MS = 3000;
/** After loading the page: the box restarts when the port opens and needs a few seconds. */
const START_GRACE_MS = 6000;
/** A button pressed this long without letting go is stuck. */
const BUTTON_STUCK_MS = 20000;
/** Which players had a working controller on this computer (e.g. "[1,2]"). */
const STORAGE_KEY = 'kaboeko-controllers';

type ControllerPlayer = 1 | 2;
const PLAYERS: readonly ControllerPlayer[] = [1, 2];

function loadExpected(): Set<ControllerPlayer> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return new Set(Array.isArray(saved) ? saved.filter((p): p is ControllerPlayer => p === 1 || p === 2) : []);
  } catch {
    return new Set();
  }
}

function saveExpected(players: Set<ControllerPlayer>) {
  try {
    if (players.size) localStorage.setItem(STORAGE_KEY, JSON.stringify([...players].sort()));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // No storage (private window): then it only counts for this visit.
  }
}

const T = TEXTS.errorScreen;

function connectAction(): Problem['action'] {
  return { label: T.connect, run: () => void inputManager.requestController() };
}

function problemFor(broken: ControllerPlayer[]): Problem {
  const both = broken.length === 2;
  return {
    key: `sensor-${broken.join('')}`,
    code: both ? 'KB-13' : `KB-1${broken[0]}`,
    what: both ? T.controllers : T.controller(broken[0]),
  };
}

function buttonProblem(player: ControllerPlayer): Problem {
  return { key: `button-${player}`, code: `KB-2${player}`, what: T.button(player) };
}

const PROBLEMS = {
  browser: (): Problem => ({ key: 'browser', code: 'KB-04', what: T.controllers }),
  busy: (): Problem => ({ key: 'busy', code: 'KB-03', what: T.controllers, action: connectAction() }),
  usb: (): Problem => ({ key: 'usb', code: 'KB-01', what: T.controllers, action: connectAction() }),
  noData: (): Problem => ({ key: 'nodata', code: 'KB-02', what: T.controllers }),
};

export function startControllerWatch(game: Game) {
  const screen = new ErrorScreen();

  // Preview a screen without breaking anything: ?foutscherm=usb (or nodata, busy, browser, sensor1, sensor2, sensor12, button1).
  const preview = new URLSearchParams(location.search).get('foutscherm');
  if (preview) {
    const previews: Record<string, () => Problem> = {
      ...PROBLEMS,
      nodata: PROBLEMS.noData,
      sensor1: () => problemFor([1]),
      sensor2: () => problemFor([2]),
      sensor12: () => problemFor([1, 2]),
      button1: () => buttonProblem(1),
      button2: () => buttonProblem(2),
    };
    const make = previews[preview];
    if (make) {
      // Only the screen: the game keeps running and nothing is watched.
      if (game.isBooted) screen.show(make());
      else game.events.once('ready', () => screen.show(make()));
      return;
    }
  }

  const expected = loadExpected();
  const startedAt = performance.now();
  const buttonSince = new Map<ControllerPlayer, number>();
  /** The problem seen now, and since when (it is shown once it lasted SHOW_AFTER_MS). */
  let pending: { key: string; since: number } | undefined;
  let paused = false;

  const pause = () => {
    if (paused) return;
    paused = true;
    game.pause();
    game.sound.pauseAll();
    inputManager.setBlocked(true);
  };
  const resume = () => {
    if (!paused) return;
    paused = false;
    game.resume();
    game.sound.resumeAll();
    inputManager.setBlocked(false);
  };

  const findProblem = (now: number): Problem | undefined => {
    // Remember every player that has a working controller here.
    for (const p of PLAYERS) {
      if (inputManager.isPlayerFresh(p) && inputManager.getPlayer(p)?.type !== 'button' && !expected.has(p)) {
        expected.add(p);
        saveExpected(expected);
      }
    }
    if (expected.size === 0) return undefined;

    const connection = inputManager.getConnection();
    if (!connection.serial) return PROBLEMS.browser();
    if (connection.ports === 0) return connection.busy ? PROBLEMS.busy() : PROBLEMS.usb();
    const fresh = PLAYERS.filter((p) => inputManager.isPlayerFresh(p));
    if (fresh.length === 0) return PROBLEMS.noData();

    // A missing sensor: the box says "mpu":0 for that player, or sends nothing for it.
    const broken = [...expected].sort().filter((p) => !fresh.includes(p) || inputManager.getPlayer(p)?.type === 'button');
    if (broken.length) return problemFor(broken);

    for (const p of PLAYERS) {
      const pressed = fresh.includes(p) && !!inputManager.getPlayer(p)?.btn;
      if (!pressed) buttonSince.delete(p);
      else if (!buttonSince.has(p)) buttonSince.set(p, now);
      else if (now - buttonSince.get(p)! > BUTTON_STUCK_MS) return buttonProblem(p);
    }
    return undefined;
  };

  window.setInterval(() => {
    const now = performance.now();
    const problem = findProblem(now);

    if (!problem) {
      pending = undefined;
      if (screen.visible) screen.solved(resume);
      return;
    }
    if (pending?.key !== problem.key) pending = { key: problem.key, since: now };
    if (now - pending.since < SHOW_AFTER_MS || now - startedAt < START_GRACE_MS) return;
    screen.show(problem);
    pause();
  }, TICK_MS);

  // Esc: go on without controllers (testing); they are forgotten until they work again.
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape' || !screen.visible) return;
    expected.clear();
    saveExpected(expected);
    pending = undefined;
    screen.hide();
    resume();
  });
}
