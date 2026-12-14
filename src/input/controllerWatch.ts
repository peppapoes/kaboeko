/*
 * Houdt de controllers in de gaten en toont het foutscherm (ErrorScreen.ts).
 * Testen zonder iets stuk te maken: ?foutscherm=usb in de link.
 */

import type { Game } from 'phaser';
import { ErrorScreen, type Problem } from './ErrorScreen';
import { inputManager } from './InputManager';
import { TEXTS } from '../shared/texts';

const TICK_MS = 250;
/** Zo lang moet een probleem duren voor het scherm komt (ms). */
const SHOW_AFTER_MS = 3000;
/** Na het laden heeft de controllerdoos even nodig om op te starten. */
const START_GRACE_MS = 6000;
const BUTTON_STUCK_MS = 20000;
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
    // Geen opslag (privévenster): geldt dan alleen voor dit bezoek.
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
      if (game.isBooted) screen.show(make());
      else game.events.once('ready', () => screen.show(make()));
      return;
    }
  }

  const expected = loadExpected();
  const startedAt = performance.now();
  const buttonSince = new Map<ControllerPlayer, number>();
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

  // Esc: verdergaan zonder controllers (testen).
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape' || !screen.visible) return;
    expected.clear();
    saveExpected(expected);
    pending = undefined;
    screen.hide();
    resume();
  });
}
