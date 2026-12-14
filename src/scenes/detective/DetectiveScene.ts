/*
 * De Detective-game: speler 1 zoekt aanwijzingen met het vergrootglas, speler 2
 * vangt verdachten met het net. Daarna kiezen ze samen wie de dief is.
 * Verloop: titel -> uitleg en oefenen (detectiveTutorial.ts) -> aftellen -> zoeken -> beschuldigen -> boek.
 */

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
import { ButtonHint, preloadButtonHint } from '../../shared/buttonHint';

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
  /** Staat hij nu achter een boekenkast? */
  behind?: boolean;
}

export class DetectiveScene extends Scene {
  private backButton?: GameObjects.Image;
  private state: State = 'title';
  /** Titelscherm (shared/gameTitle.ts). */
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
  private hoverClue?: ClueState;
  /** Speler 1 wacht tot de aanwijzing in het notitieboek zit, speler 2 kan verder. */
  private notebookBusy = false;
  private notebookCount?: GameObjects.Text;
  private foundCount = 0;
  private caughtCount = 0;
  private suspectSign?: GameObjects.Container;
  private foldTimer?: Phaser.Time.TimerEvent;
  private accuseObjects: GameObjects.Image[] = [];
  private wrongObjects: GameObjects.Image[] = [];
  private accuseChoice: Partial<Record<1 | 2, SuspectState>> = {};
  private choiceHands: Partial<Record<1 | 2, GameObjects.Container>> = {};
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
    preloadButtonHint(this);
    this.load.text('dt-title', PATH + 'background/detective.svg');
    this.load.image('dt-back', 'assets/general/back-button.png');
    PlayerPointers.preload(this);
    preloadMusic(this, 'detective');
    preloadEndSound(this);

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
    this.load.svg('dt-stolen-book', PATH + 'background/detectieve-boek.svg', { width: 600 * RENDER_SCALE });
    preloadBookPages(this, BOOK_PAGES);
  }

  private makeSigns() {
    const make = (key: string, lines: SignLine[]) => makeSignTexture(this, key, `${key}-blank`, lines);
    const T = TEXTS.detective;
    return Promise.all([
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
    this.cameras.main.fadeIn(600, 0, 0, 0);
    this.input.enabled = true;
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

    this.add.image(0, 0, 'dt-background').setOrigin(0).setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setDepth(DEPTH.background);

    this.pointers = new PlayerPointers(this);
    this.pointers.show();
    inputManager.setSplit(this);

    this.addBackButton();

    new ButtonHint(this, 1, () => this.state === 'search' && !!this.hoverClue && !this.notebookBusy, { x: 760 });
    new ButtonHint(this, 2, () => this.state === 'search' && this.canCatch(this.netPoint()));

    this.input.on('pointerup', this.pressButton, this);
    inputManager.on('select', this.onSelect, this);
    this.events.once('shutdown', () => {
      this.input.off('pointerup', this.pressButton, this);
      inputManager.off('select', this.onSelect, this);
      this.input.setDefaultCursor('default');
    });

    void this.title.show();
  }

  /** Wat de knop doet (titel: verder) */
  private pressButton() {
    if (this.state === 'titleReady' && !inputManager.cursorsHidden()) this.title.leave();
  }

  private addBackButton() {
    this.backButton = addBackButton(this, { key: 'dt-back', depth: DEPTH.backButton });
  }

  // Beweging van het net en het vergrootglas op de titel en in de uitleg

  private netSwish(net: GameObjects.Image) {
    this.tweens.add({ targets: net, angle: { from: -12, to: 14 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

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

  // Oefenen: elke speler probeert zijn taak één keer

  private startTutorial() {
    this.state = 'tutorial';
    inputManager.setHalves(this);

    const { first: net, second: glass } = this.title.takeProps();
    const glassAt = { x: glass?.x ?? TOOL_SPOTS.intro.glass.x, y: glass?.y ?? TOOL_SPOTS.intro.glass.y };
    for (const tool of [glass, net]) {
      if (!tool) continue;
      this.stopCircle(tool);
      this.tweens.killTweensOf(tool);
      tool.destroy();
    }
    inputManager.setKeyboardCursor(glassAt);
    this.addCursorTools();
    for (const tool of [this.glassTool, this.netTool, this.glassLabel, this.netLabel]) if (tool) popIn(this, tool, { duration: 350 });

    this.tutorial.startPractice();
  }

  private countdown(then: () => void) {
    runCountdown(this, { y: 600, depth: DEPTH.message, angles: [-4, 3, -2, 4, -3] }, then);
  }

  // Van uitleg naar spel: aftellen en de bibliotheek opbouwen

  private startGame() {
    this.state = 'busy';
    inputManager.setHalves(null);

    this.tutorial.dismiss();

    this.time.delayedCall(700, () => this.countdown(() => {
      playMusic(this, 'detective');
      this.buildSearch();
    }));
  }

  private addCursorTools() {
    if (this.glassTool) return;
    this.glassTool = this.add.image(0, 0, 'dt-glass').setOrigin(GLASS_TOOL.originX, GLASS_TOOL.originY).setDepth(DEPTH.cursorTool);
    this.glassTool.setScale(GLASS_TOOL.width / this.glassTool.width);
    this.netTool = this.add.image(0, 0, 'dt-net').setOrigin(NET_TOOL.originX, NET_TOOL.originY).setDepth(DEPTH.cursorTool);
    this.netTool.setScale(NET_TOOL.width / this.netTool.width);
    this.glassLabel = addPlayerLabel(this, 'label-p1').setDepth(DEPTH.cursorTool);
    this.netLabel = addPlayerLabel(this, 'label-p2').setDepth(DEPTH.cursorTool);
    hideWhileCalibrating(this.glassTool, this.netTool, this.glassLabel, this.netLabel);

    this.pointers.hide();
    this.input.setDefaultCursor('none');
  }

  private glassPoint(): { x: number; y: number } {
    return inputManager.getPlayerCursor(1);
  }

  private netPoint(): { x: number; y: number } {
    return inputManager.getPlayerCursor(2);
  }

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

    this.clues = CLUES.map((def) => {
      const image = this.add.image(def.x, def.y, def.key).setDepth(DEPTH.clue);
      image.setScale(def.width / image.width);
      image.setData('scale', image.scale).setData('bounds', image.getBounds());
      image.setAlpha(0);
      this.searchObjects.push(image);
      return { def, image, found: false };
    });

    this.suspects = PMath.RND.shuffle(SUSPECTS.slice()).map((def) => {
      const image = this.add.image(-1000, WALK.front.y, def.key).setOrigin(0.5, 1).setDepth(DEPTH.suspect).setVisible(false);
      image.setScale(WALK.front.height / image.height);
      return { def, image, caught: false };
    });
    this.walkQueue = this.suspects.slice();

    this.addNotebook();
    this.addSuspectSign();
    this.addCursorTools();

    this.state = 'search';
    this.time.delayedCall(1800, () => this.walkNext());
  }

  // Elk beeld: de cursors en de aanwijzingen bijwerken

  update() {
    if (!this.glassTool || !this.netTool) return;
    const glass = this.glassPoint();
    const net = this.netPoint();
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

    if (this.state === 'search') this.searchClues(glass);
    else if (this.state === 'tutorial') {
      this.tutorial.practiceClue(glass);
      if (showNet) this.tutorial.practiceNet(net);
    }
  }

  // Zoeken: aanwijzingen (speler 1)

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
    for (const clue of [this.hoverClue, under]) {
      if (!clue || clue.found) continue;
      const base = clue.image.getData('scale') as number;
      this.tweens.killTweensOf(clue.image);
      this.tweens.add({ targets: clue.image, scale: clue === under ? base * CLUE_HOVER.grow : base, duration: 180, ease: 'Sine.Out' });
    }
    this.hoverClue = under;
  }

  /** Aanwijzing gevonden: ze schuift in het notitieboek. */
  private findClue(clue: ClueState) {
    clue.found = true;
    this.hoverClue = undefined;
    this.foundCount++;
    this.notebookBusy = true;

    const notebook = this.notebook!;
    const slot = NOTEBOOK.slots[this.foundCount - 1];
    const local = { x: (slot.x - 0.5) * NOTEBOOK.width, y: (slot.y - 0.5) * NOTEBOOK.height };
    const { scale } = NOTEBOOK.corner;
    const upY = Math.min(NOTEBOOK.corner.y, GAME_HEIGHT - NOTEBOOK.upMargin - local.y * scale);
    this.tweens.add({ targets: notebook, y: upY, angle: 0, duration: 500, ease: 'Back.Out' });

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
        this.tweens.add({ targets: clue.image, alpha: 0, duration: 200 });
        const tip = this.add.image(local.x, local.y, clue.def.tipKey);
        tip.setScale((NOTEBOOK.tipWidth * NOTEBOOK.width) / tip.width);
        notebook.add(tip);
        popIn(this, tip);
        this.notebookCount?.setText(`${this.foundCount}/3`);
      },
    });

    this.time.delayedCall(1500, () => {
      this.tweens.add({ targets: notebook, ...NOTEBOOK.corner, duration: 500, ease: 'Cubic.InOut' });
      this.time.delayedCall(500, () => {
        this.notebookBusy = false;
        this.checkSearchDone();
      });
    });
  }

  private addNotebook() {
    const image = this.add.image(0, 0, NOTEBOOK.key);
    image.setScale(NOTEBOOK.width / image.width);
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

  // Zoeken: verdachten (speler 2)

  /** De volgende verdachte verschijnt. */
  private walkNext() {
    if (this.state !== 'search') return;
    const suspect = this.walkQueue.shift();
    if (!suspect) return;
    this.walking = suspect;
    const { image } = suspect;
    this.tweens.killTweensOf(image);
    image.setVisible(true).setAngle(0).setAlpha(1);

    const kind = PMath.RND.pick(['front', 'behind', 'diagonal', 'peek'] as const);
    if (kind === 'peek') this.peek(suspect);
    else this.walkAcross(suspect, kind);
  }

  private walkAcross(suspect: SuspectState, kind: 'front' | 'behind' | 'diagonal') {
    const { image } = suspect;
    const fromLeft = Math.random() < 0.5;
    const margin = 300;
    const from = kind === 'front' ? WALK.front : WALK.back;
    const to = kind === 'behind' ? WALK.back : WALK.front;
    const scaleFor = (h: number) => h / image.height;

    image.setPosition(fromLeft ? -margin : GAME_WIDTH + margin, from.y).setScale(scaleFor(from.height));
    image.setFlipX(!fromLeft);
    this.setBehind(suspect, kind !== 'front');

    const fast = Math.random() < WALK.fastChance;
    this.tweens.add({ targets: image, angle: { from: -3, to: 3 }, duration: fast ? 120 : 260, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.tweens.add({
      targets: image,
      x: fromLeft ? GAME_WIDTH + margin : -margin,
      y: to.y,
      scale: scaleFor(to.height),
      duration: fast ? WALK.fastTime : WALK.time,
      ease: 'Linear',
      onUpdate: (tween) => {
        if (kind === 'diagonal') this.setBehind(suspect, tween.progress < 0.45);
      },
      onComplete: () => this.suspectGone(suspect),
    });
  }

  private peek(suspect: SuspectState) {
    const { image } = suspect;
    const caseDef = PMath.RND.pick(BOOKCASES);
    const caseWidth = (caseDef.height * 855) / 1284;
    const side = Math.random() < 0.5 ? -1 : 1;
    const edge = caseDef.x + side * (caseWidth / 2);
    image.setScale(WALK.back.height / image.height).setFlipX(side < 0);
    const width = image.displayWidth;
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

  private setBehind(suspect: SuspectState, behind: boolean) {
    if (suspect.behind === behind) return;
    suspect.behind = behind;
    suspect.image.setDepth(behind ? DEPTH.bookcase - 1 : DEPTH.suspect);
  }

  private suspectGone(suspect: SuspectState) {
    this.tweens.killTweensOf(suspect.image);
    suspect.image.setVisible(false);
    if (this.walking === suspect) this.walking = undefined;
    this.walkQueue.push(suspect);
    this.time.delayedCall(WALK.pause, () => this.walkNext());
  }

  /** Klik: speler 1 neemt de aanwijzing, speler 2 gooit het net. */
  private onSelect(event: { x: number; y: number; player?: number }) {
    const isPlayer1 = event.player === 1;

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
      this.tryAccuse(isPlayer1 ? this.glassPoint() : this.netPoint(), isPlayer1 ? 1 : 2);
    }
  }

  private throwNet() {
    if (!this.netTool) return;
    playGameSound(this, SOUND, 'catch');
    this.tweens.add({ targets: this.netTool, angle: { from: 0, to: -35 }, duration: 120, yoyo: true, ease: 'Quad.Out' });
  }

  private canCatch(point: { x: number; y: number }) {
    const suspect = this.walking;
    if (!suspect || !suspect.image.getBounds().contains(point.x, point.y)) return false;
    return !(suspect.behind && this.bookcaseImages().some((b) => b.getBounds().contains(point.x, point.y)));
  }

  private tryCatch(point: { x: number; y: number }) {
    this.throwNet();
    const suspect = this.walking;
    if (!suspect || !this.canCatch(point)) return;

    // Gevangen: hij gaat naar het bord "Verdachten".
    const caughtSound = CAUGHT_SOUND[suspect.def.key];
    if (caughtSound) playGameSound(this, SOUND, caughtSound);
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
      y: slot.y + height / 2,
      scale: height / image.height,
      angle: 0,
      duration: 750,
      delay: 200,
      ease: 'Cubic.InOut',
      onComplete: () => {
        image.setVisible(false);
        this.fillSlot(suspect.def.key);
        this.checkSearchDone();
      },
    });
    this.time.delayedCall(WALK.pause, () => this.walkNext());
  }

  /** Het bord "Verdachten": klapt even open bij elke vangst. */
  private addSuspectSign() {
    const S = SUSPECT_SIGN;
    const image = this.add.image(0, 0, S.key).setOrigin(0, 0);
    image.setScale(S.width / image.width);
    this.suspectSign = this.add
      .container(GAME_WIDTH, S.y, [image])
      .setScale(S.scale)
      .setDepth(DEPTH.caught);
    this.tweens.add({ targets: this.suspectSign, x: this.foldedX(), delay: 700, duration: 600, ease: 'Back.Out' });
    this.searchObjects.push(this.suspectSign);
  }

  private foldedX(): number {
    return SUSPECT_SIGN.x + SUSPECT_SIGN.foldedOffset * SUSPECT_SIGN.width * SUSPECT_SIGN.scale;
  }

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

  private suspectSlot(key: string): { x: number; y: number } {
    const S = SUSPECT_SIGN;
    const slot = S.slots[key];
    return { x: S.x + slot.x * S.width * S.scale, y: S.y + slot.y * S.height * S.scale };
  }

  private fillSlot(key: string) {
    const S = SUSPECT_SIGN;
    const sign = this.suspectSign;
    const slot = S.slots[key];
    if (!sign || !slot) return;
    const x = slot.x * S.width;
    const y = slot.y * S.height;
    const cover = this.add.rectangle(S.cover.x * S.width, y, S.cover.width * S.width, S.slotHeight * S.height, S.board);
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
    if (this.state !== 'search' || this.notebookBusy) return;
    if (this.foundCount < CLUES.length || this.caughtCount < SUSPECTS.length) return;
    this.state = 'busy';
    this.time.delayedCall(900, () => this.buildAccusation());
  }

  // Beschuldigen: wie is de dief? (beide spelers kiezen dezelfde)

  private buildAccusation() {
    const leaving = [...this.searchObjects, ...(this.notebook ? [this.notebook] : [])];
    this.searchObjects = [];
    this.tweens.add({ targets: leaving, alpha: 0, duration: 500, onComplete: () => leaving.forEach((o) => o.destroy()) });
    this.notebook = undefined;

    for (const tool of [this.glassTool, this.netTool, this.glassLabel, this.netLabel]) tool?.destroy();
    this.glassTool = undefined;
    this.netTool = undefined;
    this.glassLabel = undefined;
    this.netLabel = undefined;
    this.pointers.show();

    const sign = this.add.image(GAME_WIDTH / 2, ACCUSE_SIGN.y, ACCUSE_SIGN.key).setOrigin(0.5, 0).setDepth(DEPTH.content);
    sign.setScale(ACCUSE_SIGN.scale / RENDER_SCALE);
    dropIn(this, sign, { delay: 400, sway: false });

    const byKey = new Map(this.suspects.map((s) => [s.def.key, s]));
    SUSPECTS.forEach((def, i) => {
      const suspect = byKey.get(def.key)!;
      const { image } = suspect;
      this.tweens.killTweensOf(image);
      image.setVisible(true).setFlipX(false).setAngle(0).setDepth(DEPTH.suspect).setAlpha(1);
      image.setScale(def.height / image.height).setPosition(LINEUP.xs[i], LINEUP.y);
      riseIn(this, image, { delay: 600 + i * 150, distance: 900 });
    });

    const row = this.add.image(GAME_WIDTH / 2, NOTEBOOK_ROW.y, NOTEBOOK_ROW.key).setOrigin(0.5, 0).setDepth(DEPTH.content);
    row.setScale(NOTEBOOK_ROW.width / row.width);
    riseIn(this, row, { delay: 900, distance: 500, sway: false, overshoot: false });
    this.accuseObjects = [sign, row];

    this.time.delayedCall(1600, () => (this.state = 'accuse'));
  }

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

  private chooseSuspect(player: 1 | 2, suspect: SuspectState) {
    swing(this, suspect.image, 4);
    if (this.accuseChoice[player] === suspect) return;
    this.accuseChoice[player] = suspect;
    this.choiceHands[player]?.destroy();

    const { image } = suspect;
    const top = image.y - image.displayHeight;
    const hand = addHandImage(
      this,
      player,
      image.x + (player === 1 ? -1 : 1) * CHOICE_HAND.dx,
      top - CHOICE_HAND.aboveHead,
      CHOICE_HAND.height,
      180,
    ).setDepth(DEPTH.message);
    popIn(this, hand);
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

  /** Fout: "FOUT!" en zijn uitspraak, daarna mag je opnieuw kiezen. */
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

  // Gewonnen: de dief laat het boek vallen

  private catchThief(thief: SuspectState) {
    this.state = 'done';
    playEndSound(this);
    this.hideWrong();
    const { image } = thief;

    for (const s of this.suspects) {
      if (s !== thief) sinkOut(this, s.image, { delay: PMath.Between(0, 200), onComplete: () => s.image.setVisible(false) });
    }
    for (const o of this.accuseObjects) this.tweens.add({ targets: o, alpha: 0, duration: 400, onComplete: () => o.destroy() });
    this.accuseObjects = [];

    const thiefSound = CAUGHT_SOUND[thief.def.key];
    if (thiefSound) this.time.delayedCall(300, () => playGameSound(this, SOUND, thiefSound));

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

    const sign = this.add.image(e.sign.x, e.sign.bottomY, e.sign.key).setOrigin(0.5, 1).setDepth(DEPTH.content);
    sign.setScale(e.sign.width / sign.width);
    riseIn(this, sign, { delay: 1200, sway: false });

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

  /** Boek gaat open met boekentips */
  private openBook(book: GameObjects.Image) {
    this.tweens.killTweensOf(book);
    this.tweens.add({ targets: book, alpha: 0, scale: book.scale * 1.2, duration: 400 });
    if (this.overlay) this.tweens.add({ targets: this.overlay, alpha: 0.5, duration: 400 });

    void showBookPages(this, BOOK_PAGES, DEPTH.message + 1);
    void addEndButton(this, DEPTH.message + 2, this.backButton);

    this.children.list
      .filter((o): o is GameObjects.Image => o instanceof GameObjects.Image && o.texture.key === 'dt-back')
      .forEach((button) => button.setDepth(DEPTH.message + 2));
  }
}

function quoteKey(suspectKey: string): string {
  return `${suspectKey}-quote`;
}

/** Afstand van een punt tot een rechthoek (0 = erin). */
