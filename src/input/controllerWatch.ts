import type { Game } from 'phaser';
import { ErrorScreen, type Problem } from './ErrorScreen';
import { inputManager } from './InputManager';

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

const UNPLUG_REPLUG = 'Trek de <b>USB-kabel</b> van de controllerbox uit de computer, wacht 5 seconden en steek hem er weer in.';
const RELOAD = 'Werkt het nog niet? Druk op <b>F5</b> om het spel opnieuw te laden.';

function connectAction(): Problem['action'] {
  return { label: 'Controllers verbinden', run: () => void inputManager.requestController() };
}

function problemFor(broken: ControllerPlayer[]): Problem {
  const both = broken.length === 2;
  const who = both ? 'beide controllers' : `de controller van speler ${broken[0]}`;
  return {
    key: `sensor-${broken.join('')}`,
    code: both ? 'KB-13' : `KB-1${broken[0]}`,
    icon: 'controller',
    title: both ? 'De controllers werken niet' : `De controller van speler ${broken[0]} werkt niet`,
    lead: 'Het spel voelt geen beweging. Meestal zit er een draad los.',
    steps: [
      `Volg de draad van ${who} naar de controllerbox. Zit de stekker <b>aan beide kanten</b> goed vast? Duw hem stevig aan.`,
      'Kijk of de draad nergens geknikt, geplet of kapot is.',
      'Leg de controller daarna <b>stil in de houder</b>. Na een paar seconden werkt hij weer.',
      `Nog niet? ${UNPLUG_REPLUG}`,
    ],
  };
}

function buttonProblem(player: ControllerPlayer): Problem {
  return {
    key: `button-${player}`,
    code: `KB-2${player}`,
    icon: 'button',
    title: `De knop van speler ${player} blijft ingedrukt`,
    lead: 'Het spel denkt dat iemand de knop de hele tijd indrukt.',
    steps: [
      'Kijk of er niets op de knop ligt en of hij niet klemt. Druk hem een paar keer in en laat hem los.',
      'Kijk of de draadjes van de knop elkaar nergens raken.',
      `Nog niet? ${UNPLUG_REPLUG}`,
    ],
  };
}

const PROBLEMS = {
  browser: (): Problem => ({
    key: 'browser',
    code: 'KB-04',
    icon: 'browser',
    title: 'Open het spel in Google Chrome',
    lead: 'Deze browser kan niet met de controllers praten.',
    steps: ['Sluit dit venster.', 'Open <b>Google Chrome</b> (of Microsoft Edge) en open het spel daarin.'],
  }),
  busy: (): Problem => ({
    key: 'busy',
    code: 'KB-03',
    icon: 'usb',
    title: 'De controllers zijn bezet',
    lead: 'Een ander venster of programma gebruikt de controllers al.',
    steps: [
      'Sluit de andere tabbladen of vensters met het spel, en de Arduino-app.',
      UNPLUG_REPLUG,
      RELOAD,
    ],
    action: connectAction(),
  }),
  usb: (): Problem => ({
    key: 'usb',
    code: 'KB-01',
    icon: 'usb',
    title: 'Het spel vindt de controllers niet',
    lead: 'De controllerbox is niet verbonden met de computer.',
    steps: [
      'Kijk of de <b>USB-kabel</b> van de controllerbox goed in de computer zit.',
      UNPLUG_REPLUG,
      'Nog niet? Klik hieronder op <b>Controllers verbinden</b>, kies de controller in de lijst en klik op <b>Verbinden</b>.',
    ],
    action: connectAction(),
  }),
  noData: (): Problem => ({
    key: 'nodata',
    code: 'KB-02',
    icon: 'usb',
    title: 'De controllers sturen niets',
    lead: 'De controllerbox is verbonden, maar het spel krijgt geen signaal.',
    steps: [
      'Leg beide controllers <b>stil in hun houder</b>.',
      `${UNPLUG_REPLUG} De box start dan opnieuw.`,
      RELOAD,
    ],
  }),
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
