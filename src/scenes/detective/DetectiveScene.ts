import { playGameSound, playSound, preloadGameSounds } from '../../shared/sounds';
import { GameTitle } from '../../shared/gameTitle';
import { DetectiveTutorial } from './detectiveTutorial';
import { addBackButton, distanceToRect, pressBackButtonIfTouched, runCountdown } from '../../shared/minigameShared';
import { GameObjects, Geom, Math as PMath, Scene, Tweens } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE, setupCamera } from '../../config';
import { playEndSound, playMusic, preloadEndSound, preloadMusic } from '../../shared/music';
import { addEndButton, preloadBookPages, showBookPages } from '../../shared/bookRecommendations';
import { inputManager } from '../../input/InputManager';
import { addPlayerLabel, playerLabelOffset } from '../../shared/playerLabel';
import { addHandImage, hideWhileCalibrating, PlayerPointers } from '../../shared/playerPointers';
import { dropIn, popIn, riseIn, sinkOut, sway, swing } from '../../shared/puppet';
import {
  PATH,
  TITLE_SVG_CENTER,
  TITLE_BIG,
  TOOL_SPOTS,
  BOTTOM_Y,
  INTRO_SIGN,
  PRACTICE,
  BOOK_PAGES,
  DEPTH,
  BOOKCASES,
  CLUES,
  CLUE_HOVER,
  SUSPECTS,
  WRONG,
  CHOICE_HAND,
  ENDING,
  WALK,
  SUSPECT_SIGN,
  NOTEBOOK,
  SEARCH_CARDS,
  SEARCH_CARD_TIME,
  LINEUP,
  ACCUSE_SIGN,
  NOTEBOOK_ROW,
  GLASS_TOOL,
  NET_TOOL,
  TOOL_LABEL,
} from './detectiveConfig';
import { CAUGHT_SOUND, SOUND, SPARKLE_FADE, SPARKLE_LENGTH } from './detectiveSounds';
import { preloadTutorial } from '../../shared/tutorialSteps';
import { accuseSignText, introSignText, makeSignTexture, solvedSignText, suspectsSignText, notebookRowText, notebookTipText, notebookTitleText, type SignLine } from '../../shared/signText';
import { TEXTS } from '../../shared/texts';
import { makeQuoteCard } from '../../shared/quoteCard';
import { makeTutorialCard } from '../../shared/tutorialCard';

/*
 * Minigame "detective".
 *
 *  0. Title: "DETECTIVE" with the letters falling in one by one, then the
 *     net and the magnifying glass come in.
 *  1. Intro: the title goes, the screen splits in two (player 1 blue, player 2 pink),
 *     the sign comes down and the step pills come up (see tutorialSteps.ts). Then a
 *     mini tutorial: the glass and net become the cursors; player 1 finds a clue hidden
 *     on a door (glass on it + button), player 2 catches a stickman walking to and fro
 *     with the net (he goes onto the "suspect" sign). When both did it:
 *     "Hou je klaar!", 3, 2, 1, "Start!" and the game starts.
 *  2. Search (both at the same time):
 *     - Player 1 (magnifying glass) finds the 3 clues in and around the
 *       bookcases: the glass on a clue makes it grow a bit, a click takes it.
 *       The notebook in the corner then comes up and the clue goes in it.
 *     - Player 2 (net) catches the 4 suspects that walk past, behind or in
 *       front of the bookcases, or peek out next to one (click while the net
 *       is on them). Caught = to a row at the bottom.
 *  3. Accusation: the 4 suspects in a row and the notebook with the clues.
 *     Click on the one you think is the thief. Wrong = try again.
 *  4. The thief (Meneer Grondijs, the man with the bowler hat) drops the stolen book.
 *
 * Controls: player 1 = controller or keyboard, player 2 = mouse/trackpad.
 */

type State =
  | 'title'
  | 'titleReady'
  | 'busy'
  | 'intro'
  | 'tutorial'
  | 'search'
  | 'accuse'
  | 'done';

interface ClueState {
  def: (typeof CLUES)[number];
  image: GameObjects.Image;
  found: boolean;
}

interface SuspectState {
  def: (typeof SUSPECTS)[number];
  image: GameObjects.Image;
  caught: boolean;
  walk?: Tweens.Tween;
  /** Search: is he behind a bookcase right now (then a click on the bookcase doesn't catch him)? */
  behind?: boolean;
}

export class DetectiveScene extends Scene {
  /** The back button (top left), to press it when the end book is left alone. */
  private backButton?: GameObjects.Image;
  private state: State = 'title';
  /** The title screen (see shared/gameTitle.ts). The net and the magnifying glass are the two props. */
  private title = new GameTitle(
    this,
    {
      inState: (state) => this.state === state,
      setState: (state) => {
        this.state = state === 'leaving' ? 'busy' : state;
      },
      startIntro: () => this.tutorial.show(),
    },
    {
      textKey: 'dt-title',
      at: TITLE_BIG,
      center: TITLE_SVG_CENTER,
      letterDepth: DEPTH.content,
      // The signs get their text.
      prepare: () => this.makeSigns(),
      props: [
        {
          key: 'dt-net',
          side: 'left',
          title: TOOL_SPOTS.title.net,
          intro: TOOL_SPOTS.intro.net,
          depth: DEPTH.tools,
          idle: (net) => this.netSwish(net),
        },
        {
          key: 'dt-glass',
          side: 'right',
          title: TOOL_SPOTS.title.glass,
          intro: TOOL_SPOTS.intro.glass,
          depth: DEPTH.tools,
          idle: (glass) => {
            this.glassCircle(glass);
            return () => this.stopCircle(glass);
          },
        },
      ],
    },
  );
  private pointers!: PlayerPointers;

  // Game
  private glassTool?: GameObjects.Image;
  private netTool?: GameObjects.Image;
  private glassLabel?: GameObjects.Image;
  private netLabel?: GameObjects.Image;
  private overlay?: GameObjects.Rectangle;
  private searchObjects: GameObjects.GameObject[] = [];
  private clues: ClueState[] = [];
  private suspects: SuspectState[] = [];
  private walkQueue: SuspectState[] = [];
  private walking?: SuspectState;
  private notebook?: GameObjects.Container;
  /** The clue under the magnifying glass (search). */
  private hoverClue?: ClueState;
  /**
   * A found clue is going into the notebook: player 1 waits until it is in, but
   * player 2 can go on catching suspects in the meantime.
   */
  private notebookBusy = false;
  /** Search cards: shown once each; the one that is up now. */
  private seenSearchCard = { p1: false, p2: false };
  private searchCard: Partial<Record<'p1' | 'p2', GameObjects.Image>> = {};
  private notebookCount?: GameObjects.Text;
  private foundCount = 0;
  private caughtCount = 0;
  /** The "Verdachtes" sign (search) and the timer that folds it away again. */
  private suspectSign?: GameObjects.Container;
  private foldTimer?: Phaser.Time.TimerEvent;
  /** Accusation: the check/cross marks on the horizontal notebook (live, for the suspect under the glass). */
  /** Accusation: the sign and notebook, and the "FOUT!" + quote of a wrong suspect. */
  private accuseObjects: GameObjects.Image[] = [];
  private wrongObjects: GameObjects.Image[] = [];
  /** Accusation with two players: who chose which suspect, and their hand above it. */
  private accuseChoice: Partial<Record<1 | 2, SuspectState>> = {};
  private choiceHands: Partial<Record<1 | 2, GameObjects.Container>> = {};
  /** The tutorial: the split screen, the sign and the step pills. */
  /** The intro and the mini tutorial (see detectiveTutorial.ts). */
  private tutorial = new DetectiveTutorial(this, {
    inState: (state) => this.state === state,
    setState: (state) => {
      this.state = state;
    },
    startTutorial: () => this.startTutorial(),
    startGame: () => this.startGame(),
    playSparkle: () => this.playSparkle(),
    throwNet: () => this.throwNet(),
    netPoint: () => this.netPoint(),
  });

  constructor() {
    super('DetectiveScene');
  }

  preload() {
    preloadGameSounds(this, SOUND, PATH);
    this.load.image('dt-background', PATH + 'background/background.png');
    this.load.svg('dt-net', PATH + 'controllers/net.svg', { scale: RENDER_SCALE });
    this.load.svg('dt-glass', PATH + 'controllers/vergrootglas.svg', { scale: RENDER_SCALE });
    // The sign without its text: the text is added later (see signText.ts).
    this.load.svg(`${INTRO_SIGN.key}-blank`, PATH + INTRO_SIGN.file, { scale: RENDER_SCALE });
    const P = PRACTICE;
    for (const [key, file] of [
      [P.door.key, P.door.file],
      [P.clue.key, P.clue.file],
      [P.suspect.key, P.suspect.file],
      [P.suspect.caughtKey, P.suspect.caughtFile],
      [P.suspectSign.key, P.suspectSign.file],
    ]) {
      this.load.svg(key, PATH + file, { scale: RENDER_SCALE });
    }
    preloadTutorial(this);
    // Loaded as text: split into one image per letter (see svgParts.ts).
    this.load.text('dt-title', PATH + 'background/detective.svg');
    // Shared with the geschiedenis game.
    this.load.image('dt-back', 'assets/general/back-button.png');
    PlayerPointers.preload(this);
    preloadMusic(this, 'detective');
    preloadEndSound(this);

    // Game
    const svg = (key: string, file: string) => this.load.svg(key, PATH + file, { scale: RENDER_SCALE });
    BOOKCASES.forEach((c) => svg(c.key, c.file));
    CLUES.forEach((c) => {
      svg(c.key, c.file);
      svg(`${c.tipKey}-blank`, c.tipFile);
    });
    SUSPECTS.forEach((c) => svg(c.key, c.file));
    svg(`${NOTEBOOK.key}-blank`, NOTEBOOK.file);
    svg(`${SUSPECT_SIGN.key}-blank`, SUSPECT_SIGN.file);
    svg(`${NOTEBOOK_ROW.key}-blank`, NOTEBOOK_ROW.file);
    svg(`${ACCUSE_SIGN.key}-blank`, ACCUSE_SIGN.file);
    svg(`${ENDING.sign.key}-blank`, ENDING.sign.file);
    // The stolen book (the same as in the menu).
    this.load.svg('dt-stolen-book', PATH + 'background/detectieve-boek.svg', { width: 600 * RENDER_SCALE });
    // The open book at the end, with the recommendations.
    preloadBookPages(this, BOOK_PAGES);
  }

  /** The wooden signs, the notebook and the quote cards are drawn without text (see signText.ts). */
  private makeSigns() {
    const make = (key: string, lines: SignLine[]) => makeSignTexture(this, key, `${key}-blank`, lines);
    const T = TEXTS.detective;
    return Promise.all([
      ...Object.values(SEARCH_CARDS).map((c) => makeTutorialCard(this, c.key, c.card, T.cards[c.card])),
      make(INTRO_SIGN.key, introSignText(T.introSign, { x: 390, y: 376 })),
      make(SUSPECT_SIGN.key, suspectsSignText(T.suspectsSign)),
      make(ACCUSE_SIGN.key, accuseSignText(T.accuseSign)),
      make(ENDING.sign.key, solvedSignText(T.solvedSign)),
      make(NOTEBOOK.key, notebookTitleText(T.notebook.title)),
      make(NOTEBOOK_ROW.key, notebookRowText(T.notebook.clues)),
      ...CLUES.map((c) => make(c.tipKey, notebookTipText(c.id, T.notebook.clues[c.id]))),
      ...SUSPECTS.map((c) => (c.quote ? makeQuoteCard(this, quoteKey(c.key), T.quoteCards[c.quote]) : undefined)),
    ]);
  }

  create() {
    setupCamera(this);
    playMusic(this, 'tutorial');
    // Fade in from black (the menu fades out to black).
    this.cameras.main.fadeIn(600, 0, 0, 0);
    // Input is switched off while leaving the scene; switch it back on.
    this.input.enabled = true;
    // Controller in 'point' mode: "point at the star" first, to set the center.
    inputManager.startRecenter(this);

    this.state = 'title';
    this.title.reset();
    this.tutorial.reset();
    this.glassTool = undefined;
    this.netTool = undefined;
    this.glassLabel = undefined;
    this.netLabel = undefined;
    this.overlay = undefined;
    this.searchObjects = [];
    this.clues = [];
    this.suspects = [];
    this.walkQueue = [];
    this.walking = undefined;
    this.notebook = undefined;
    this.notebookCount = undefined;
    this.foundCount = 0;
    this.caughtCount = 0;
    this.suspectSign = undefined;
    this.foldTimer = undefined;
    this.accuseObjects = [];
    this.wrongObjects = [];
    this.accuseChoice = {};
    this.choiceHands = {};
    this.hoverClue = undefined;
    this.notebookBusy = false;
    this.seenSearchCard = { p1: false, p2: false };
    this.searchCard = {};

    this.add.image(0, 0, 'dt-background').setOrigin(0).setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setDepth(DEPTH.background);

    // The players' hands as the cursor.
    this.pointers = new PlayerPointers(this);
    this.pointers.show();
    // Title and explanation: both players' hands (player 1 controller, player 2 mouse).
    inputManager.setSplit(this);

    this.addBackButton();

    this.input.on('pointerup', this.pressButton, this);
    // Clicks with player and position (net throws), from the input manager.
    inputManager.on('select', this.onSelect, this);
    this.events.once('shutdown', () => {
      this.input.off('pointerup', this.pressButton, this);
      inputManager.off('select', this.onSelect, this);
      this.input.setDefaultCursor('default');
    });

    void this.title.show();
  }

  /** "The button" (mouse click for now, ESP32 button later). */
  private pressButton() {
    // Not before the controllers are calibrated.
    if (this.state === 'titleReady' && !inputManager.cursorsHidden()) this.title.leave();
  }

  private addBackButton() {
    this.backButton = addBackButton(this, { key: 'dt-back', depth: DEPTH.backButton });
  }

  // ---------------------------------------------------------------------------
  // Title
  // ---------------------------------------------------------------------------

  // ---------------------------------------------------------------------------
  // Intro
  // ---------------------------------------------------------------------------

  /** The net swishes back and forth, as if catching something. */
  private netSwish(net: GameObjects.Image) {
    this.tweens.add({ targets: net, angle: { from: -12, to: 14 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  /** The magnifying glass moves around in small circles, searching. */
  private glassCircle(glass: GameObjects.Image) {
    this.stopCircle(glass);
    const cx = glass.x;
    const cy = glass.y;
    const radius = 28;
    const circle = this.tweens.addCounter({
      from: 0,
      to: Math.PI * 2,
      duration: 1800,
      repeat: -1,
      onUpdate: (t) => {
        const a = t.getValue() ?? 0;
        // Starts at its spot (a = 0) and goes round from there.
        glass.setPosition(cx + Math.cos(a) * radius - radius, cy + Math.sin(a) * radius);
      },
    });
    glass.setData('circle', circle);
    glass.once('destroy', () => circle.remove());
  }

  private stopCircle(tool: GameObjects.Image) {
    (tool.getData('circle') as Tweens.Tween | undefined)?.remove();
    tool.setData('circle', undefined);
  }

  // ---------------------------------------------------------------------------
  // Mini tutorial
  // ---------------------------------------------------------------------------

  /**
   * The glass and net next to the cards become the cursors, and each player tries
   * their job once: player 1 finds a hidden clue with the glass (and presses the
   * button), player 2 catches a suspect that walks to and fro with the net.
   */
  private startTutorial() {
    this.state = 'tutorial';
    // During the tutorial each player stays on their own half of the screen.
    inputManager.setHalves(this);

    // The tools of the title take over from the hands, right where they are.
    const { first: net, second: glass } = this.title.takeProps();
    const glassAt = { x: glass?.x ?? TOOL_SPOTS.intro.glass.x, y: glass?.y ?? TOOL_SPOTS.intro.glass.y };
    for (const tool of [glass, net]) {
      if (!tool) continue;
      this.stopCircle(tool);
      this.tweens.killTweensOf(tool);
      tool.destroy();
    }
    // On the keyboard, player 1's pointer starts at the glass.
    inputManager.setKeyboardCursor(glassAt);
    this.addCursorTools();
    for (const tool of [this.glassTool, this.netTool, this.glassLabel, this.netLabel]) if (tool) popIn(this, tool, { duration: 350 });

    this.tutorial.startPractice();
  }

  /** "Hou je klaar!", then 3, 2, 1 (big, in the middle), then "Start!", and when that goes: `then`. */
  private countdown(then: () => void) {
    runCountdown(this, { y: 600, depth: DEPTH.message, angles: [-4, 3, -2, 4, -3] }, then);
  }

  // ---------------------------------------------------------------------------
  // Start: clear the intro, build the library
  // ---------------------------------------------------------------------------

  private startGame() {
    this.state = 'busy';
    // The tutorial is over: the whole screen for both again.
    inputManager.setHalves(null);

    // The intro goes: the sign back up, the split screen fades, the step pills and the rest down, tools away.
    this.tutorial.dismiss();

    // Hou je klaar, 3, 2, 1, start: then the library.
    this.time.delayedCall(700, () => this.countdown(() => {
      // The countdown is over: the tutorial music makes way for the main theme.
      playMusic(this, 'detective');
      this.buildSearch();
    }));
  }

  /** The tools follow the players: glass = player 1 (controller), net = player 2 (mouse). */
  private addCursorTools() {
    // Already there since the tutorial.
    if (this.glassTool) return;
    this.glassTool = this.add.image(0, 0, 'dt-glass').setOrigin(GLASS_TOOL.originX, GLASS_TOOL.originY).setDepth(DEPTH.cursorTool);
    this.glassTool.setScale(GLASS_TOOL.width / this.glassTool.width);
    this.netTool = this.add.image(0, 0, 'dt-net').setOrigin(NET_TOOL.originX, NET_TOOL.originY).setDepth(DEPTH.cursorTool);
    this.netTool.setScale(NET_TOOL.width / this.netTool.width);
    this.glassLabel = addPlayerLabel(this, 'label-p1').setDepth(DEPTH.cursorTool);
    this.netLabel = addPlayerLabel(this, 'label-p2').setDepth(DEPTH.cursorTool);
    // Not drawn while the players point at the circle to calibrate.
    hideWhileCalibrating(this.glassTool, this.netTool, this.glassLabel, this.netLabel);

    // The tools are the cursors now, not the hands.
    this.pointers.hide();
    this.input.setDefaultCursor('none');
  }

  /**
   * Player 1's own pointer (controller or keyboard). Never the mouse: without a controller
   * the glass stays where it is until player 1 moves it (like the bucket in Avontuur).
   */
  private glassPoint(): { x: number; y: number } {
    return inputManager.getPlayerCursor(1);
  }

  private netPoint(): { x: number; y: number } {
    return inputManager.getPlayerCursor(2);
  }

  /** Put a "speler 1 / 2" label next to its tool (it stays on screen, see playerLabel.ts). */
  private placeLabel(label: GameObjects.Image | undefined, tool: { x: number; y: number }, offset: { x: number; y: number }) {
    if (!label) return;
    const at = playerLabelOffset(tool, offset);
    label.setPosition(tool.x + at.x, tool.y + at.y);
  }

  private buildSearch() {
    for (const c of BOOKCASES) {
      const image = this.add.image(c.x, c.y, c.key).setDepth(DEPTH.bookcase);
      image.setScale(c.height / image.height);
      riseIn(this, image, { distance: 900, sway: false, overshoot: false });
      this.searchObjects.push(image);
    }

    // Clues: hidden until the magnifying glass is on them.
    this.clues = CLUES.map((def) => {
      const image = this.add.image(def.x, def.y, def.key).setDepth(DEPTH.clue);
      image.setScale(def.width / image.width);
      // Remember the normal size and spot (the clue grows a bit under the glass).
      image.setData('scale', image.scale).setData('bounds', image.getBounds());
      // Hidden until the magnifying glass comes near.
      image.setAlpha(0);
      this.searchObjects.push(image);
      return { def, image, found: false };
    });

    // Suspects: walk through the library in a random order, one at a time.
    this.suspects = PMath.RND.shuffle(SUSPECTS.slice()).map((def) => {
      const image = this.add.image(-1000, WALK.front.y, def.key).setOrigin(0.5, 1).setDepth(DEPTH.suspect).setVisible(false);
      image.setScale(WALK.front.height / image.height);
      return { def, image, caught: false };
    });
    this.walkQueue = this.suspects.slice();

    this.addNotebook();
    this.addSuspectSign();
    this.addCursorTools();

    // Search right away, so the glass already works while the library builds up.
    this.state = 'search';
    this.time.delayedCall(1800, () => this.walkNext());
  }

  // ---------------------------------------------------------------------------
  // Every frame
  // ---------------------------------------------------------------------------

  update() {
    if (!this.glassTool || !this.netTool) return;
    const glass = this.glassPoint();
    const net = this.netPoint();
    // In the tutorial, show each tool for its player's step until both players are active.
    const practiceGlass = this.state === 'tutorial' && this.tutorial.player1Practising;
    const hasPlayer1 = inputManager.getMode() === 'tilt';
    const showGlass = hasPlayer1 || practiceGlass;
    const showNet = hasPlayer1 || !practiceGlass;
    this.glassTool.setPosition(glass.x, glass.y).setVisible(showGlass);
    this.netTool.setPosition(net.x, net.y).setVisible(showNet);
    this.placeLabel(this.glassLabel, glass, TOOL_LABEL.glass);
    this.placeLabel(this.netLabel, net, TOOL_LABEL.net);
    this.glassLabel?.setVisible(hasPlayer1);
    this.netLabel?.setVisible(showNet);

    // Clues show under the glass even while the notebook is busy (clicking waits until it's done).
    if (this.state === 'search') this.searchClues(glass);
    else if (this.state === 'tutorial') {
      this.tutorial.practiceClue(glass);
      if (showNet) this.tutorial.practiceNet(net);
    }
  }

  // ---------------------------------------------------------------------------
  // Search: clues (player 1)
  // ---------------------------------------------------------------------------

  /**
   * Clues only show under the glass (fading in as it comes near). The clue right
   * under it grows a little (a click by player 1 then finds it).
   */
  private searchClues(glass: { x: number; y: number }) {
    const { full, none } = CLUE_HOVER.reveal;
    let under: ClueState | undefined;
    for (const clue of this.clues) {
      if (clue.found) continue;
      const distance = distanceToRect(glass, clue.image.getData('bounds') as Geom.Rectangle);
      clue.image.setAlpha(PMath.Clamp((none - distance) / (none - full), 0, 1));
      if (distance <= CLUE_HOVER.distance && !under) under = clue;
    }
    if (under === this.hoverClue) return;
    if (under) {
      this.showSearchCard('p1');
    }
    for (const clue of [this.hoverClue, under]) {
      if (!clue || clue.found) continue;
      const base = clue.image.getData('scale') as number;
      this.tweens.killTweensOf(clue.image);
      this.tweens.add({ targets: clue.image, scale: clue === under ? base * CLUE_HOVER.grow : base, duration: 180, ease: 'Sine.Out' });
    }
    this.hoverClue = under;
  }

  /** Player 1 clicks on a clue: it slides into the notebook, which comes to the front. */
  private findClue(clue: ClueState) {
    clue.found = true;
    this.hoverClue = undefined;
    this.foundCount++;
    this.notebookBusy = true;

    this.hideSearchCard('p1');

    // The notebook comes up in its corner, to the next empty line.
    const notebook = this.notebook!;
    const slot = NOTEBOOK.slots[this.foundCount - 1];
    const local = { x: (slot.x - 0.5) * NOTEBOOK.width, y: (slot.y - 0.5) * NOTEBOOK.height };
    const { scale } = NOTEBOOK.corner;
    const upY = Math.min(NOTEBOOK.corner.y, GAME_HEIGHT - NOTEBOOK.upMargin - local.y * scale);
    this.tweens.add({ targets: notebook, y: upY, angle: 0, duration: 500, ease: 'Back.Out' });

    // The clue slides into that line (with a bit of writing)...
    playGameSound(this, SOUND, 'writing');
    this.tweens.killTweensOf(clue.image);
    clue.image.setDepth(DEPTH.notebook + 1);
    this.tweens.add({
      targets: clue.image,
      x: NOTEBOOK.corner.x + local.x * scale + 90,
      y: upY + local.y * scale,
      scale: (clue.image.getData('scale') as number) * 0.6,
      angle: -6,
      duration: 750,
      ease: 'Cubic.InOut',
      onComplete: () => {
        // ...and becomes the line in the notebook; the count goes up.
        this.tweens.add({ targets: clue.image, alpha: 0, duration: 200 });
        const tip = this.add.image(local.x, local.y, clue.def.tipKey);
        tip.setScale((NOTEBOOK.tipWidth * NOTEBOOK.width) / tip.width);
        notebook.add(tip);
        popIn(this, tip);
        this.notebookCount?.setText(`${this.foundCount}/3`);
      },
    });

    // Back down, and on with the game.
    this.time.delayedCall(1500, () => {
      this.tweens.add({ targets: notebook, ...NOTEBOOK.corner, duration: 500, ease: 'Cubic.InOut' });
      this.time.delayedCall(500, () => {
        this.notebookBusy = false;
        this.checkSearchDone();
      });
    });
  }

  /** An explanation card for the search, the first time only. */
  private showSearchCard(player: 'p1' | 'p2') {
    if (this.seenSearchCard[player]) return;
    this.seenSearchCard[player] = true;
    const def = SEARCH_CARDS[player];
    const card = this.add
      .image(def.x, BOTTOM_Y, def.key)
      .setOrigin(0.5, 1)
      .setScale(def.scale / RENDER_SCALE)
      .setDepth(DEPTH.notebook - 1);
    riseIn(this, card, { gentle: true });
    this.searchCard[player] = card;
    this.time.delayedCall(SEARCH_CARD_TIME, () => this.hideSearchCard(player));
  }

  private hideSearchCard(player: 'p1' | 'p2') {
    const card = this.searchCard[player];
    if (!card) return;
    this.searchCard[player] = undefined;
    sinkOut(this, card, { onComplete: () => card.destroy() });
  }

  private addNotebook() {
    const image = this.add.image(0, 0, NOTEBOOK.key);
    image.setScale(NOTEBOOK.width / image.width);
    // The count of found clues, in the same handwriting as the rest of the notebook.
    const c = NOTEBOOK.counter;
    this.notebookCount = this.add
      .text((c.x - 0.5) * NOTEBOOK.width, (c.y - 0.5) * NOTEBOOK.height, '0/3', {
        fontFamily: '"Marck Script"',
        fontSize: `${c.size}px`,
        color: '#03131E',
        resolution: RENDER_SCALE * 2,
      })
      .setOrigin(0.5)
      .setAngle(c.angle);
    const { x, y, scale, angle } = NOTEBOOK.corner;
    this.notebook = this.add
      .container(x, y + 400, [image, this.notebookCount])
      .setScale(scale)
      .setAngle(angle)
      .setDepth(DEPTH.notebook);
    this.tweens.add({ targets: this.notebook, y, delay: 500, duration: 600, ease: 'Back.Out' });
  }

  // ---------------------------------------------------------------------------
  // Search: suspects (player 2)
  // ---------------------------------------------------------------------------

  /** The next suspect shows up somewhere in the library. */
  private walkNext() {
    if (this.state !== 'search') return;
    const suspect = this.walkQueue.shift();
    if (!suspect) return;
    this.walking = suspect;
    const { image } = suspect;
    this.tweens.killTweensOf(image);
    image.setVisible(true).setAngle(0).setAlpha(1);

    this.showSearchCard('p2');
    const kind = PMath.RND.pick(['front', 'behind', 'diagonal', 'peek'] as const);
    if (kind === 'peek') this.peek(suspect);
    else this.walkAcross(suspect, kind);
  }

  /** Walk across the library: in front of the bookcases, behind them, or from the back to the front. */
  private walkAcross(suspect: SuspectState, kind: 'front' | 'behind' | 'diagonal') {
    const { image } = suspect;
    const fromLeft = Math.random() < 0.5;
    const margin = 300;
    const from = kind === 'front' ? WALK.front : WALK.back;
    const to = kind === 'behind' ? WALK.back : WALK.front;
    const scaleFor = (h: number) => h / image.height;

    image.setPosition(fromLeft ? -margin : GAME_WIDTH + margin, from.y).setScale(scaleFor(from.height));
    // Look the way he walks (the drawings look to the right).
    image.setFlipX(!fromLeft);
    this.setBehind(suspect, kind !== 'front');

    // Sometimes he hurries past (faster steps too).
    const fast = Math.random() < WALK.fastChance;
    // A little bounce in each step.
    this.tweens.add({ targets: image, angle: { from: -3, to: 3 }, duration: fast ? 120 : 260, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.tweens.add({
      targets: image,
      x: fromLeft ? GAME_WIDTH + margin : -margin,
      y: to.y,
      scale: scaleFor(to.height),
      duration: fast ? WALK.fastTime : WALK.time,
      ease: 'Linear',
      onUpdate: (tween) => {
        // Diagonal: comes out from behind the bookcases halfway.
        if (kind === 'diagonal') this.setBehind(suspect, tween.progress < 0.45);
      },
      onComplete: () => this.suspectGone(suspect),
    });
  }

  /** Peek out next to a bookcase, leaning a bit, and duck back. */
  private peek(suspect: SuspectState) {
    const { image } = suspect;
    const caseDef = PMath.RND.pick(BOOKCASES);
    const caseWidth = (caseDef.height * 855) / 1284;
    const side = Math.random() < 0.5 ? -1 : 1;
    const edge = caseDef.x + side * (caseWidth / 2);
    image.setScale(WALK.back.height / image.height).setFlipX(side < 0);
    const width = image.displayWidth;
    // Starts hidden behind the bookcase, then leans out about half his width.
    image.setPosition(edge - side * (width / 2 + 20), WALK.back.y);
    this.setBehind(suspect, true);
    this.tweens.add({
      targets: image,
      x: edge + side * (width * 0.05),
      angle: side * 8,
      duration: 500,
      ease: 'Back.Out',
      hold: WALK.peekTime,
      yoyo: true,
      onComplete: () => this.suspectGone(suspect),
    });
  }

  /** Behind a bookcase or in front of it. */
  private setBehind(suspect: SuspectState, behind: boolean) {
    if (suspect.behind === behind) return;
    suspect.behind = behind;
    suspect.image.setDepth(behind ? DEPTH.bookcase - 1 : DEPTH.suspect);
  }

  /** Not caught: he goes, and comes back later. */
  private suspectGone(suspect: SuspectState) {
    this.tweens.killTweensOf(suspect.image);
    suspect.image.setVisible(false);
    if (this.walking === suspect) this.walking = undefined;
    this.walkQueue.push(suspect);
    this.time.delayedCall(WALK.pause, () => this.walkNext());
  }

  /** Stop / go on with the suspect's movement (while the notebook is open). */
  /**
   * A click. Player 1 (controller button) finds the clue under the glass;
   * player 2 (mouse) throws the net.
   */
  private onSelect(event: { x: number; y: number; player?: number }) {
    const isPlayer1 = event.player === 1;

    // The whole tool counts, not only its middle: touching the back button presses it.
    const playing = this.state === 'tutorial' || this.state === 'search' || this.state === 'accuse';
    if (playing && pressBackButtonIfTouched(this, this.backButton, isPlayer1 ? this.glassTool : this.netTool)) return;

    if (this.state === 'tutorial') {
      this.tutorial.select(isPlayer1);
    } else if (this.state === 'search') {
      if (isPlayer1 && this.hoverClue && !this.notebookBusy) {
        this.findClue(this.hoverClue);
        return;
      }
      if (!isPlayer1) this.tryCatch(this.netPoint());
    } else if (this.state === 'accuse') {
      // Either player: a click on the suspect, at their own hand.
      this.tryAccuse(isPlayer1 ? this.glassPoint() : this.netPoint(), isPlayer1 ? 1 : 2);
    }
  }

  private throwNet() {
    if (!this.netTool) return;
    this.tweens.add({ targets: this.netTool, angle: { from: 0, to: -35 }, duration: 120, yoyo: true, ease: 'Quad.Out' });
  }

  private tryCatch(point: { x: number; y: number }) {
    this.throwNet();
    const suspect = this.walking;
    if (!suspect || !suspect.image.getBounds().contains(point.x, point.y)) return;
    // Behind a bookcase: only the part next to it counts, not the bookcase itself.
    if (suspect.behind && this.bookcaseImages().some((b) => b.getBounds().contains(point.x, point.y))) return;

    // Caught! The sign folds out and he goes into his slot on it.
    playGameSound(this, SOUND, 'catch');
    const caughtSound = CAUGHT_SOUND[suspect.def.key];
    if (caughtSound) playGameSound(this, SOUND, caughtSound);
    this.hideSearchCard('p2');
    suspect.caught = true;
    this.tweens.killTweensOf(suspect.image);
    this.walking = undefined;
    this.caughtCount++;
    const { image } = suspect;
    image.setDepth(DEPTH.caught + 1).setFlipX(false);
    suspect.behind = false;

    this.openSuspectSign();
    const slot = this.suspectSlot(suspect.def.key);
    const height = SUSPECT_SIGN.slotHeight * SUSPECT_SIGN.height * SUSPECT_SIGN.scale;
    this.tweens.add({
      targets: image,
      x: slot.x,
      // The image's origin is at his feet.
      y: slot.y + height / 2,
      scale: height / image.height,
      angle: 0,
      duration: 750,
      delay: 200,
      ease: 'Cubic.InOut',
      onComplete: () => {
        // He becomes part of the sign (in colour, over his silhouette).
        image.setVisible(false);
        this.fillSlot(suspect.def.key);
        this.checkSearchDone();
      },
    });
    this.time.delayedCall(WALK.pause, () => this.walkNext());
  }

  /** The "Verdachten" sign on the right: folded away, only the label sticks out. */
  private addSuspectSign() {
    const S = SUSPECT_SIGN;
    const image = this.add.image(0, 0, S.key).setOrigin(0, 0);
    image.setScale(S.width / image.width);
    this.suspectSign = this.add
      .container(GAME_WIDTH, S.y, [image])
      .setScale(S.scale)
      .setDepth(DEPTH.caught);
    // Slides in, folded away.
    this.tweens.add({ targets: this.suspectSign, x: this.foldedX(), delay: 700, duration: 600, ease: 'Back.Out' });
    this.searchObjects.push(this.suspectSign);
  }

  private foldedX(): number {
    return SUSPECT_SIGN.x + SUSPECT_SIGN.foldedOffset * SUSPECT_SIGN.width * SUSPECT_SIGN.scale;
  }

  /** Fold the sign out, and fold it away again a moment after the last catch. */
  private openSuspectSign() {
    const sign = this.suspectSign;
    if (!sign) return;
    this.tweens.killTweensOf(sign);
    this.tweens.add({ targets: sign, x: SUSPECT_SIGN.x, duration: 400, ease: 'Back.Out' });
    this.foldTimer?.remove();
    this.foldTimer = this.time.delayedCall(SUSPECT_SIGN.openTime + 950, () => {
      this.tweens.add({ targets: sign, x: this.foldedX(), duration: 450, ease: 'Cubic.In' });
    });
  }

  /** Where a suspect's slot is on screen, with the sign open. */
  private suspectSlot(key: string): { x: number; y: number } {
    const S = SUSPECT_SIGN;
    const slot = S.slots[key];
    return { x: S.x + slot.x * S.width * S.scale, y: S.y + slot.y * S.height * S.scale };
  }

  /** Put the caught suspect, in colour, in his slot (over his silhouette). */
  private fillSlot(key: string) {
    const S = SUSPECT_SIGN;
    const sign = this.suspectSign;
    const slot = S.slots[key];
    if (!sign || !slot) return;
    const x = slot.x * S.width;
    const y = slot.y * S.height;
    const cover = this.add.rectangle(x, y, S.slotWidth * S.width, S.slotHeight * S.height, S.board);
    const figure = this.add.image(x, y, key);
    figure.setScale(Math.min((S.slotWidth * S.width * 0.95) / figure.width, (S.slotHeight * S.height * 0.95) / figure.height));
    sign.add([cover, figure]);
    popIn(this, figure);
  }

  private bookcaseImages(): GameObjects.Image[] {
    return this.searchObjects.filter(
      (o): o is GameObjects.Image => o instanceof GameObjects.Image && BOOKCASES.some((b) => b.key === o.texture.key),
    );
  }

  private checkSearchDone() {
    // Wait for the last clue to be in the notebook.
    if (this.state !== 'search' || this.notebookBusy) return;
    if (this.foundCount < CLUES.length || this.caughtCount < SUSPECTS.length) return;
    this.state = 'busy';
    this.time.delayedCall(900, () => this.buildAccusation());
  }

  // ---------------------------------------------------------------------------
  // Accusation
  // ---------------------------------------------------------------------------

  private buildAccusation() {
    // Clear the library.
    const leaving = [...this.searchObjects, ...(this.notebook ? [this.notebook] : [])];
    this.searchObjects = [];
    this.tweens.add({ targets: leaving, alpha: 0, duration: 500, onComplete: () => leaving.forEach((o) => o.destroy()) });
    this.notebook = undefined;

    // The tools go: the players point with their hands again.
    for (const tool of [this.glassTool, this.netTool, this.glassLabel, this.netLabel]) tool?.destroy();
    this.glassTool = undefined;
    this.netTool = undefined;
    this.glassLabel = undefined;
    this.netLabel = undefined;
    this.pointers.show();

    // "Wie is de dief?" hangs down from the top.
    const sign = this.add.image(GAME_WIDTH / 2, ACCUSE_SIGN.y, ACCUSE_SIGN.key).setOrigin(0.5, 0).setDepth(DEPTH.content);
    sign.setScale(ACCUSE_SIGN.scale / RENDER_SCALE);
    dropIn(this, sign, { delay: 400, sway: false });

    // The four suspects in a row, in the order of your design.
    const byKey = new Map(this.suspects.map((s) => [s.def.key, s]));
    SUSPECTS.forEach((def, i) => {
      const suspect = byKey.get(def.key)!;
      const { image } = suspect;
      this.tweens.killTweensOf(image);
      image.setVisible(true).setFlipX(false).setAngle(0).setDepth(DEPTH.suspect).setAlpha(1);
      image.setScale(def.height / image.height).setPosition(LINEUP.xs[i], LINEUP.y);
      riseIn(this, image, { delay: 600 + i * 150, distance: 900 });
    });

    // The notebook with the three clues, lying at the bottom.
    const row = this.add.image(GAME_WIDTH / 2, NOTEBOOK_ROW.y, NOTEBOOK_ROW.key).setOrigin(0.5, 0).setDepth(DEPTH.content);
    row.setScale(NOTEBOOK_ROW.width / row.width);
    riseIn(this, row, { delay: 900, distance: 500, sway: false, overshoot: false });
    this.accuseObjects = [sign, row];

    this.time.delayedCall(1600, () => (this.state = 'accuse'));
  }

  /**
   * A click on the suspect you think is the thief. With two players (a controller in use), both
   * have to choose the same one: each choice shows as that player's hand above the suspect, and
   * only when both hands are above the same suspect does it count. With just the mouse, one click.
   */
  /** The glass goes onto a clue: a sparkle, once per hover. Only the start of the file, fading out. */
  private playSparkle() {
    const { key, volume, seek } = SOUND.sparkle;
    if (!this.cache.audio.exists(key)) return;
    const sparkle = this.sound.add(key, { volume });
    sparkle.play({ seek });
    this.tweens.add({
      targets: sparkle,
      volume: 0,
      delay: SPARKLE_LENGTH - SPARKLE_FADE,
      duration: SPARKLE_FADE,
      onComplete: () => sparkle.destroy(),
    });
  }

  private tryAccuse(point: { x: number; y: number }, player: 1 | 2) {
    const suspect = this.suspects.find((s) => s.image.getBounds().contains(point.x, point.y));
    if (!suspect) return;
    playSound(this, 'click');
    if (inputManager.getMode() !== 'tilt') {
      this.accuse(suspect);
      return;
    }

    this.chooseSuspect(player, suspect);
    const other = player === 1 ? 2 : 1;
    if (this.accuseChoice[other] !== suspect) return;
    // Both chose this one.
    this.time.delayedCall(250, () => {
      if (this.state !== 'accuse') return;
      this.clearChoices();
      this.accuse(suspect);
    });
  }

  private accuse(suspect: SuspectState) {
    if (suspect.def.thief) this.catchThief(suspect);
    else this.showWrong(suspect);
  }

  /** A player's choice: their hand (pointing down) above the suspect's head. Choosing another one moves it. */
  private chooseSuspect(player: 1 | 2, suspect: SuspectState) {
    swing(this, suspect.image, 4);
    if (this.accuseChoice[player] === suspect) return;
    this.accuseChoice[player] = suspect;
    this.choiceHands[player]?.destroy();

    const { image } = suspect;
    const top = image.y - image.displayHeight;
    // The player's hand turned upside down (pointing at the head), with its drop shadow.
    const hand = addHandImage(
      this,
      player,
      image.x + (player === 1 ? -1 : 1) * CHOICE_HAND.dx,
      top - CHOICE_HAND.aboveHead,
      CHOICE_HAND.height,
      180,
    ).setDepth(DEPTH.message);
    popIn(this, hand);
    // Pointing: a little bob up and down.
    this.tweens.add({ targets: hand, y: hand.y + 12, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.choiceHands[player] = hand;
  }

  private clearChoices() {
    this.accuseChoice = {};
    for (const hand of Object.values(this.choiceHands)) {
      this.tweens.killTweensOf(hand);
      this.tweens.add({ targets: hand, scale: 0, duration: 200, onComplete: () => hand.destroy() });
    }
    this.choiceHands = {};
  }

  /** Wrong: "FOUT!" next to his head and his quote over him; they can choose again. */
  private showWrong(suspect: SuspectState) {
    this.hideWrong();
    playGameSound(this, SOUND, 'wrong');
    const suspectSound = CAUGHT_SOUND[suspect.def.key];
    if (suspectSound) playGameSound(this, SOUND, suspectSound);
    swing(this, suspect.image, 10);
    const { image } = suspect;
    const height = image.displayHeight;
    const top = image.y - height;

    const fout = this.add.image(image.x + WRONG.foutX * height, top + WRONG.foutY * height, 'label-fout-detective').setDepth(DEPTH.message);
    fout.setScale(WRONG.foutWidth / fout.width).setAngle(6);
    popIn(this, fout);
    this.wrongObjects.push(fout);

    if (suspect.def.quote) {
      const quote = this.add.image(0, top + WRONG.quoteY * height, quoteKey(suspect.def.key)).setDepth(DEPTH.message);
      quote.setScale(WRONG.quoteScale / RENDER_SCALE);
      // Keep it on the screen.
      quote.setX(PMath.Clamp(image.x, quote.displayWidth / 2 + 20, GAME_WIDTH - quote.displayWidth / 2 - 20));
      popIn(this, quote, { delay: 150 });
      this.wrongObjects.push(quote);
    }

    const first = fout;
    this.time.delayedCall(WRONG.time, () => {
      if (this.wrongObjects[0] === first) this.hideWrong();
    });
  }

  private hideWrong() {
    const objects = this.wrongObjects;
    this.wrongObjects = [];
    for (const o of objects) {
      this.tweens.killTweensOf(o);
      this.tweens.add({ targets: o, alpha: 0, scale: o.scale * 0.8, duration: 250, onComplete: () => o.destroy() });
    }
  }

  // ---------------------------------------------------------------------------
  // The end: the thief drops the book
  // ---------------------------------------------------------------------------

  private catchThief(thief: SuspectState) {
    this.state = 'done';
    // The game is won: the celebration starts right away.
    playEndSound(this);
    this.hideWrong();
    const { image } = thief;

    // Everything else goes: the other suspects, the sign and the notebook.
    for (const s of this.suspects) {
      if (s !== thief) sinkOut(this, s.image, { delay: PMath.Between(0, 200), onComplete: () => s.image.setVisible(false) });
    }
    for (const o of this.accuseObjects) this.tweens.add({ targets: o, alpha: 0, duration: 400, onComplete: () => o.destroy() });
    this.accuseObjects = [];

    // The thief makes his sound when he starts to come big to the left (not on top of the end sound).
    const thiefSound = CAUGHT_SOUND[thief.def.key];
    if (thiefSound) this.time.delayedCall(300, () => playGameSound(this, SOUND, thiefSound));

    // The thief comes big to the left, with his quote.
    const e = ENDING;
    this.tweens.killTweensOf(image);
    image.setDepth(DEPTH.content).setAngle(0);
    this.tweens.add({
      targets: image,
      x: e.thief.x,
      y: e.thief.y,
      scale: e.thief.height / image.height,
      duration: 900,
      delay: 300,
      ease: 'Back.Out',
      onComplete: () => sway(this, image, 1.5),
    });
    if (thief.def.quote) {
      const quote = this.add.image(e.quote.x, e.quote.y, quoteKey(thief.def.key)).setDepth(DEPTH.message);
      quote.setScale(e.quote.scale / RENDER_SCALE);
      popIn(this, quote, { delay: 1100 });
    }

    // "Proficiat! Het boek is terecht!" comes up on the right.
    const sign = this.add.image(e.sign.x, e.sign.bottomY, e.sign.key).setOrigin(0.5, 1).setDepth(DEPTH.content);
    sign.setScale(e.sign.width / sign.width);
    riseIn(this, sign, { delay: 1200, sway: false });

    // Then he drops the stolen book, it comes to the front and opens.
    this.time.delayedCall(1200 + e.bookDelay, () => {
      const book = this.add
        .image(image.x + image.displayWidth * 0.2, image.y - image.displayHeight * 0.45, 'dt-stolen-book')
        .setDepth(DEPTH.message);
      book.setScale(150 / book.height);
      playGameSound(this, SOUND, 'bookFall');
      this.tweens.add({ targets: book, y: image.y - 60, angle: 200, duration: 700, ease: 'Bounce.Out' });
      this.time.delayedCall(900, () => {
        this.overlay = this.overlay ?? this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000).setOrigin(0).setAlpha(0);
        this.overlay.setDepth(DEPTH.message - 2);
        this.tweens.add({ targets: this.overlay, alpha: 0.6, duration: 600 });
        this.tweens.add({
          targets: book,
          x: GAME_WIDTH / 2,
          y: GAME_HEIGHT / 2,
          scale: 420 / book.height,
          angle: 360,
          duration: 800,
          ease: 'Back.Out',
          onComplete: () => this.time.delayedCall(500, () => this.openBook(book)),
        });
      });
    });
  }

  /** The closed book becomes the open book with the recommendations. */
  private openBook(book: GameObjects.Image) {
    this.tweens.killTweensOf(book);
    this.tweens.add({ targets: book, alpha: 0, scale: book.scale * 1.2, duration: 400 });
    // Lighter than before: the background stays visible around the book (like in the other games).
    if (this.overlay) this.tweens.add({ targets: this.overlay, alpha: 0.5, duration: 400 });

    void showBookPages(this, BOOK_PAGES, DEPTH.message + 1);
    // The "Terug naar start" button instead of the back button (also by itself when nobody touches anything).
    void addEndButton(this, DEPTH.message + 2, this.backButton);

    // The back button goes on top, so it can be seen and clicked.
    this.children.list
      .filter((o): o is GameObjects.Image => o instanceof GameObjects.Image && o.texture.key === 'dt-back')
      .forEach((button) => button.setDepth(DEPTH.message + 2));
  }
}

function quoteKey(suspectKey: string): string {
  return `${suspectKey}-quote`;
}

/** Distance from a point to a rectangle (0 when the point is inside). */
