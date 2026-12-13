import { playGameSound, preloadGameSounds } from '../../shared/sounds';
import { GameTitle } from '../../shared/gameTitle';
import { AdventureTutorial } from './adventureTutorial';
import {
  PATH,
  CONFIG,
  DESIGN,
  PIVOT,
  BOAT,
  WHEEL,
  CLOUDS,
  RAIL,
  PUDDLE_SPOTS,
  PUDDLE_KEYS,
  PUDDLE_REACH,
  HAND_START,
  BUCKET_START,
  TOOL_SCALE,
  LABEL_OFFSET,
  TITLE,
  COUNTDOWN_ANGLES,
  TOOL_SPOTS,
  PRACTICE,
  BOAT_HIDDEN_DROP,
  START_TIME,
  type ObstacleDef,
  OBSTACLES,
  HIT_P,
  GONE_P,
  ISLAND,
  CHEST,
  CHEST_BOOK,
  ARRIVE_BOAT_DROP,
  ARRIVE_TIME,
  VOYAGE_BAR,
  VOYAGE_BAR_COLOR,
  SHORE_WAVE_P,
  BOOK,
  BOOK_PAGES,
  MOVE_KEYS,
  DEPTH,
  loadScale,
} from './adventureConfig';
import { SOUND, OBSTACLE_SOUND } from './adventureSounds';
import { addBackButton, pressBackButtonIfTouched, runCountdown } from '../../shared/minigameShared';
import { GameObjects, Input, Math as PMath, Scene, type Sound } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE, setupCamera } from '../../config';
import { inputManager } from '../../input/InputManager';
import { playEndSound, playMusic, preloadEndSound, preloadMusic } from '../../shared/music';
import { addEndButton, preloadBookPages, showBookPages } from '../../shared/bookRecommendations';
import { addPlayerLabel, playerLabelOffset } from '../../shared/playerLabel';
import { PlayerPointers } from '../../shared/playerPointers';
import { popIn } from '../../shared/puppet';
import { Sea, SEA, waveY } from './adventureSea';
import { preloadTutorial } from '../../shared/tutorialSteps';
import { introSignText, makeSignTexture } from '../../shared/signText';
import { TEXTS } from '../../shared/texts';
import { ButtonHint, preloadButtonHint } from '../../shared/buttonHint';

/*
 * Minigame "avontuur": sail to the treasure island together.
 *
 *  0. Title: "AVONTUUR" with the letters falling in one by one, then the
 *     bucket and the red hand come in. Goes on with a button press, or by
 *     itself after a few seconds.
 *  Intro (mini tutorial): the letters go, the bucket and the hand move next to
 *     the cards, the sign comes down and the cards come up. Then both players
 *     try their job once, with the bucket and the hand as their cursors:
 *     - player 1 fills the bucket on a puddle and presses the button to throw
 *       the water away;
 *     - player 2 clicks to grab a small wheel, then turns it to the left and to the right.
 *     When both did it, the intro goes, the boat comes up out of the sea,
 *     "Hou je klaar!" and 3, 2, 1, and the game starts.
 *  1. Sailing. Waves come towards the screen; new ones come up at the back,
 *     sometimes with a rock, the whale or the crocodile on them.
 *     - Player 1 (bucket): water splashes into the boat now and then. Hold the
 *       bucket on a puddle to fill it, then press the button to throw
 *       the water overboard, wherever the bucket is. More water = the boat sits
 *       lower.
 *     - Player 2 (red hand): grab the wheel and turn it to steer around the
 *       obstacles. Hold the mouse button and drag in a circle (or click once to
 *       grab and click again to let go).
 *     No game over: a hit shakes the boat and splashes extra water in.
 *  2. After VOYAGE_TIME the island comes closer; the bucket and the red hand go
 *     and the normal hands come back. A press or click (either player) opens the
 *     treasure chest; the book comes out and opens.
 *
 * Players: player 1 = controller, player 2 = mouse (or player 2's controller).
 * Testing without a controller: player 1 on the keyboard (ZQSD/arrows to move,
 * Space/Enter is the button).
 *
 * The water is drawn in code: see adventureSea.ts.
 */

type MenuState = 'title' | 'titleReady' | 'intro' | 'tutorial' | 'starting' | 'leaving';
const MENU_STATES: readonly string[] = ['title', 'titleReady', 'intro', 'tutorial', 'starting', 'leaving'];

type State = MenuState | 'sailing' | 'arriving' | 'chest' | 'opening' | 'done';

interface Obstacle {
  def: ObstacleDef;
  image: GameObjects.Image;
  /** The wave it rides on. */
  wave: number;
  /** Sideways position in the world (the boat is at boatX). */
  x: number;
  p: number;
  /** Has it reached the boat? (Then it can't hit any more.) */
  passed: boolean;
  /** Its sound while it is on screen (the whale, the crocodile's clock). */
  sound?: Sound.BaseSound;
}

interface Puddle {
  spot: number;
  image: GameObjects.Image;
  /** How many buckets of water are in it (1 or 2). */
  buckets: number;
}

/** The mini tutorial in the intro: what each player has to try once. */
/** Where a splash of water may be: not too close to the sides of the screen. */
function keepOffSides(x: number): number {
  const margin = CONFIG.WATER.splashEdgeMargin;
  return PMath.Clamp(x, margin, GAME_WIDTH - margin);
}

/** Height of the top of the railing at x. */
function railY(x: number): number {
  for (let i = 1; i < RAIL.length; i++) {
    const [x1, y1] = RAIL[i];
    const [x0, y0] = RAIL[i - 1];
    if (x <= x1) return PMath.Linear(y0, y1, PMath.Clamp((x - x0) / (x1 - x0), 0, 1));
  }
  return RAIL[RAIL.length - 1][1];
}

export class AdventureScene extends Scene {
  private state: State = 'title';
  /** The title screen (see shared/gameTitle.ts). The bucket and the hand are the two props. */
  private title: GameTitle<GameObjects.Container> = new GameTitle(
    this,
    {
      inState: (state) => this.state === state,
      setState: (state) => {
        this.state = state === 'leaving' ? 'intro' : state;
      },
      startIntro: () => this.tutorial.show(),
    },
    {
      textKey: 'av-title',
      at: TITLE,
      letterDepth: DEPTH.intro,
      // The sign of the intro gets its text.
      prepare: () =>
        makeSignTexture(this, 'av-sign', 'av-sign-blank', introSignText(TEXTS.avontuur.introSign, { x: 350, y: 355 })),
      props: [
        {
          side: 'left',
          create: () => this.bucket.setVisible(true),
          title: TOOL_SPOTS.title.bucket,
          intro: TOOL_SPOTS.intro.bucket,
          idle: () => this.scooping(),
        },
        {
          side: 'right',
          create: () => this.hand.setVisible(true),
          title: TOOL_SPOTS.title.hand,
          intro: TOOL_SPOTS.intro.hand,
          idle: () => this.steering(),
        },
      ],
    },
  );
  /** The intro and the mini tutorial (see adventureTutorial.ts). */
  private tutorial = new AdventureTutorial(this, {
    inState: (state) => this.state === state,
    setState: (state) => {
      this.state = state;
    },
    startTutorial: () => this.startTutorial(),
    startGame: () => this.startGame(),
    wheelAngle: () => this.wheelAngle,
    wheelGrabbed: () => !!this.grab,
  });
  /** The "speler 1 / 2" labels next to the bucket and the hand (shown from the mini tutorial on). */
  private toolLabels: GameObjects.Image[] = [];
  private sea!: Sea;
  private boat!: GameObjects.Container;
  private wheel!: GameObjects.Image;
  private clouds: GameObjects.Image[] = [];
  private pointers!: PlayerPointers;
  private backButton!: GameObjects.Image;

  /** Seconds since the scene started (drives the swaying and bobbing). */
  private time0 = 0;
  /** Seconds the players have been sailing. */
  private voyageTime = 0;
  /** Sideways position of the boat in the world. */
  private boatX = 0;
  /** How far the boat sits lower because of the water (smoothed). */
  private sink = 0;
  /** Extra downwards movement of the boat: when arriving at the island. */
  private boatDrop = 0;
  /** Shakes the boat after a hit (1 = just hit, fades out). */
  private jolt = 0;

  // Obstacles
  private obstacles: Obstacle[] = [];
  private wavesUntilObstacle = 0;
  /** Shuffled obstacles still to come, so every kind shows up. */
  private obstacleBag: ObstacleDef[] = [];

  // Water
  private puddles: Puddle[] = [];
  private splashTimer = 0;

  // Player 1: the bucket
  private bucket!: GameObjects.Container;
  private bucketImage!: GameObjects.Image;
  private bucketFull = false;
  /** How long (ms) the bucket has been on a puddle. */
  private filling = 0;
  private keyboardPos = { ...BUCKET_START };
  private heldKeys = new Set<string>();

  // Player 2: the hand on the wheel
  private hand!: GameObjects.Container;
  private handImage!: GameObjects.Image;
  /** Where the hand waits until the mouse moves. */
  private handRest: { x: number; y: number } = HAND_START;
  private handMoved = false;
  /** How far the wheel is turned (degrees, + = to the right). */
  private wheelAngle = 0;
  private grab?: {
    angle: number;
    sticky: boolean;
    startTime: number;
    startX: number;
    startY: number;
    /** Where on the wheel the hand holds it (angle in radians and distance from the middle), at wheelStart. */
    holdAngle: number;
    holdRadius: number;
    wheelStart: number;
  };

  // Ending
  private island?: GameObjects.Container;
  private chest?: GameObjects.Image;
  /** The seagulls at the island (they get quieter when the book opens). */
  private seagulls?: Sound.BaseSound;
  /** The voyage bar while sailing (see showVoyageBar). */
  private voyageBar?: { bar: GameObjects.Container; fill: GameObjects.Graphics; boat: GameObjects.Image };
  private arriveTime = 0;
  /** How close the island is, and where it will stop (see SHORE_WAVE_P). */
  private islandP = 0;
  private islandStopP = 0;

  constructor() {
    super('AdventureScene');
  }

  preload() {
    const svg = (key: string, file: string) => this.load.svg(key, PATH + file, { scale: loadScale(key) });
    preloadGameSounds(this, SOUND, PATH);
    svg('av-boat', 'controllers/boot.svg');
    svg('av-island', 'background/eiland.svg');
    svg('av-cloud1', 'background/wolk01.svg');
    svg('av-cloud2', 'background/wolk02.svg');
    svg('av-chest-closed', 'background/schatkist-dicht.svg');
    svg('av-chest-open', 'background/schatkist-open.svg');
    // bootje-klein.svg is 230 x 210.
    this.load.svg('av-boat-icon', PATH + 'controllers/bootje-klein.svg', {
      width: VOYAGE_BAR.boatWidth * RENDER_SCALE,
      height: ((VOYAGE_BAR.boatWidth * 210) / 230) * RENDER_SCALE,
    });
    // The title, in one image per letter (see shared/gameTitle.ts).
    this.load.text('av-title', PATH + 'background/avontuur.svg');
    this.load.svg('av-book', PATH + 'background/avontuur-boek.svg', { width: BOOK.closedWidth * RENDER_SCALE });
    svg('av-wheel', 'controllers/stuur.svg');
    svg('av-hand', 'controllers/hand.svg');
    svg('av-bucket', 'controllers/emmer.svg');
    svg('av-splash1', 'controllers/water-splash01.svg');
    svg('av-splash2', 'controllers/water-splash02.svg');
    PUDDLE_KEYS.forEach((key, i) => svg(key, `controllers/water0${i + 1}.svg`));
    // The sign without its text: the text is added later (see signText.ts).
    svg('av-sign-blank', 'tutorial/bord-uitleg.svg');
    svg('av-practice-puddle', 'tutorial/water.svg');
    svg('av-practice-wheel', 'tutorial/wheel.svg');
    OBSTACLES.forEach((o) => svg(o.key, o.file));
    // Also as text: recoloured into the full bucket (see makeFullBucket).
    this.load.text('av-bucket-svg', PATH + 'controllers/emmer.svg');

    // Shared with the geschiedenis game.
    this.load.image('av-back', 'assets/general/back-button.png');
    preloadBookPages(this, BOOK_PAGES);
    preloadTutorial(this);
    preloadButtonHint(this);
    PlayerPointers.preload(this);
    preloadMusic(this, 'adventure');
    preloadEndSound(this);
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

    // Reset state: the same scene object is reused when the scene restarts.
    this.state = 'title';
    this.title.reset();
    this.tutorial.reset();
    this.time0 = 0;
    this.voyageTime = 0;
    this.voyageBar = undefined;
    this.boatX = 0;
    this.sink = 0;
    this.boatDrop = BOAT_HIDDEN_DROP;
    this.jolt = 0;
    this.obstacles = [];
    this.wavesUntilObstacle = 1;
    this.obstacleBag = [];
    this.puddles = [];
    this.splashTimer = CONFIG.WATER.firstSplash;
    this.bucketFull = false;
    this.filling = 0;
    this.keyboardPos = { ...BUCKET_START };
    this.heldKeys.clear();
    this.handMoved = false;
    this.wheelAngle = 0;
    this.grab = undefined;
    this.island = undefined;
    this.chest = undefined;
    this.seagulls = undefined;
    this.arriveTime = 0;
    this.islandP = 0;

    this.sea = new Sea(this);

    this.clouds = CLOUDS.map((cloud) =>
      this.add
        .image(cloud.x, cloud.y, cloud.key)
        .setOrigin(cloud.originX, 0)
        .setScale(DESIGN / loadScale(cloud.key))
        .setDepth(DEPTH.clouds)
        // They come down when the game starts.
        .setVisible(false),
    );

    this.buildBoat();
    this.buildTools();
    this.addBackButton();

    // The button icon at the bottom when a player has to press (see buttonHint.ts): player 1 with a
    // full bucket, player 2 with the hand on the wheel (not holding it yet); at the island both, for the chest.
    new ButtonHint(this, 1, () => (this.state === 'sailing' && this.bucketFull) || this.state === 'chest');
    new ButtonHint(this, 2, () => (this.state === 'sailing' && !this.grab && this.handOnWheel()) || this.state === 'chest');

    // Both players have their own pointer (player 1 controller, player 2 mouse).
    // During the game they are the bucket and the red hand; before and after, the normal hands.
    this.pointers = new PlayerPointers(this);
    this.pointers.show();
    inputManager.setSplit(this);

    this.input.on('pointerdown', this.onPointerDown, this);
    this.input.on('pointerup', this.onPointerUp, this);
    this.input.on('pointerup', this.pressButton, this);
    this.input.on('pointerupoutside', this.onPointerUp, this);
    this.input.on('pointermove', this.onPointerMove, this);
    inputManager.on('select', this.onSelect, this);
    // This game has its own keyboard controls (onTestKey).
    inputManager.useOwnKeyboard(this);
    window.addEventListener('keydown', this.onTestKey, true);
    window.addEventListener('keyup', this.onTestKey, true);
    this.events.once('shutdown', () => {
      this.input.off('pointerdown', this.onPointerDown, this);
      this.input.off('pointerup', this.onPointerUp, this);
      this.input.off('pointerup', this.pressButton, this);
      this.input.off('pointerupoutside', this.onPointerUp, this);
      this.input.off('pointermove', this.onPointerMove, this);
      inputManager.off('select', this.onSelect, this);
      window.removeEventListener('keydown', this.onTestKey, true);
      window.removeEventListener('keyup', this.onTestKey, true);
      this.input.setDefaultCursor('default');
    });

    void this.title.show();
  }

  private buildBoat() {
    const hull = this.add.image(BOAT.x, BOAT.y, 'av-boat').setOrigin(BOAT.originX, 0).setScale(DESIGN / loadScale('av-boat'));
    this.wheel = this.add
      .image(WHEEL.x, WHEEL.y, 'av-wheel')
      .setOrigin(WHEEL.originX, WHEEL.originY)
      .setScale(DESIGN / RENDER_SCALE);
    // The puddles are added later, between the deck and the wheel.
    this.boat = this.add.container(PIVOT.x, PIVOT.y, [hull, this.wheel]).setDepth(DEPTH.boat);
  }

  private buildTools() {
    this.makeFullBucket();

    const label = (key: string, offset: { x: number; y: number }) => addPlayerLabel(this, key).setPosition(offset.x, offset.y);

    this.bucketImage = this.add.image(0, 0, 'av-bucket').setScale((DESIGN * TOOL_SCALE) / RENDER_SCALE);
    this.bucket = this.add
      .container(BUCKET_START.x, BUCKET_START.y, [this.bucketImage, label('label-p1', LABEL_OFFSET.bucket)])
      .setDepth(DEPTH.tools);

    this.handImage = this.add.image(0, 0, 'av-hand').setScale((DESIGN * TOOL_SCALE) / RENDER_SCALE);
    this.hand = this.add
      .container(HAND_START.x, HAND_START.y, [this.handImage, label('label-p2', LABEL_OFFSET.hand)])
      .setDepth(DEPTH.tools + 1);

    // No labels until the tools are the players' cursors (see startTutorial); the tools come in later.
    this.toolLabels = [this.bucket.getAt(1), this.hand.getAt(1)] as GameObjects.Image[];
    this.toolLabels.forEach((image) => image.setVisible(false));
    this.bucket.setVisible(false);
    this.hand.setVisible(false);
  }

  private addBackButton() {
    this.backButton = addBackButton(this, {
      key: 'av-back', depth: DEPTH.backButton,
      onLeave: () => {
        if (MENU_STATES.includes(this.state)) this.state = 'leaving';
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Title
  // ---------------------------------------------------------------------------

  /** Title and intro: the bucket goes from side to side, as if it scoops. */
  private scooping() {
    const { x } = this.bucket;
    this.tweens.add({
      targets: this.bucket,
      x: { from: x, to: x - 30 },
      angle: { from: 0, to: -12 },
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut',
    });
  }

  /** Title and intro: the hand moves in a bow, as if it turns the wheel. */
  private steering() {
    const { x, y } = this.hand;
    const timing = { duration: 800, yoyo: true, repeat: -1, ease: 'Sine.InOut' };
    this.tweens.add({ targets: this.hand, x: { from: x, to: x + 34 }, angle: { from: 0, to: 14 }, ...timing });
    this.tweens.add({ targets: this.hand, y: { from: y, to: y - 22 }, ...timing, ease: 'Quad.In' });
  }

  /** Glide the bucket or the hand to a new spot. */
  private moveTool(tool: GameObjects.Container, spot: { x: number; y: number }, duration: number, then?: () => void) {
    this.tweens.killTweensOf(tool);
    this.tweens.add({ targets: tool, x: spot.x, y: spot.y, angle: 0, duration, ease: 'Back.InOut', onComplete: then });
  }

  // ---------------------------------------------------------------------------
  // Intro
  // ---------------------------------------------------------------------------

  /** "The button": a click, or player 1's controller button / Space. */
  private pressButton() {
    // Not before the controllers are calibrated.
    if (this.state === 'titleReady' && !inputManager.cursorsHidden()) this.title.leave();
  }

  // ---------------------------------------------------------------------------
  // Mini tutorial
  // ---------------------------------------------------------------------------

  /** The bucket and the hand become the players' cursors, and each player tries their job once. */
  private startTutorial() {
    this.state = 'tutorial';
    // During the tutorial each player stays on their own half of the screen.
    inputManager.setHalves(this);

    // They take over from where they are now.
    for (const tool of [this.bucket, this.hand]) {
      this.tweens.killTweensOf(tool);
      tool.setAngle(0);
    }
    this.keyboardPos = { x: this.bucket.x, y: this.bucket.y };
    this.handRest = { x: this.hand.x, y: this.hand.y };
    this.handMoved = false;
    this.pointers.hide();
    this.input.setDefaultCursor('none');
    // Now the bucket and the hand are the players' cursors: show who has which.
    this.toolLabels.forEach((image) => {
      image.setVisible(true);
      popIn(this, image, { duration: 350 });
    });

    this.tutorial.startPractice();
  }

  private updateTutorial(dt: number) {
    this.updateWheel(dt);
    this.tutorial.updateWheel();
    this.updateBucket(dt);
    this.updateHand();
  }

  // ---------------------------------------------------------------------------
  // Start of the game
  // ---------------------------------------------------------------------------

  private startGame() {
    this.state = 'starting';
    // The tutorial is over: the whole screen for both again.
    inputManager.setHalves(null);

    // The wheel and the bucket start the game straight and empty.
    this.grab = undefined;
    this.wheelAngle = 0;
    this.wheel.angle = 0;
    this.filling = 0;
    this.emptyBucket();
    this.bucketImage.angle = 0;

    // The intro goes: the sign back up, the cards down.
    this.tutorial.dismiss();

    // The boat comes up and the clouds come down.
    this.tweens.add({ targets: this, boatDrop: 0, delay: 400, duration: START_TIME - 500, ease: 'Cubic.Out' });
    this.clouds.forEach((cloud, i) => {
      // Move it up first: the tween only moves it after its delay, so it would show in place for a moment.
      const restY = cloud.y;
      cloud.setY(restY - 600).setVisible(true);
      this.tweens.add({ targets: cloud, y: restY, delay: 500 + i * 150, duration: 800, ease: 'Cubic.Out' });
    });

    // The bucket and the hand go to where they start the game.
    this.moveTool(this.bucket, BUCKET_START, START_TIME - 300);
    this.moveTool(this.hand, HAND_START, START_TIME - 300);

    this.time.delayedCall(700, () =>
      this.countdown(() => {
        // The countdown is over: the tutorial music makes way for the main theme.
        playMusic(this, 'adventure');
        if (this.state !== 'starting') return;
        this.state = 'sailing';
        this.keyboardPos = { ...BUCKET_START };
        // Player 2's hand waits at the wheel until the mouse moves.
        this.handRest = HAND_START;
        this.handMoved = false;
        this.showVoyageBar();
      }),
    );
  }

  /** "Hou je klaar!", then 3, 2, 1 (big, in the middle), then "Start!", and when that goes: `then`. */
  private countdown(then: () => void) {
    runCountdown(this, { y: 300, depth: DEPTH.intro, angles: COUNTDOWN_ANGLES, skip: () => this.state === 'leaving' }, then);
  }

  // ---------------------------------------------------------------------------
  // Every frame
  // ---------------------------------------------------------------------------

  update(_time: number, delta: number) {
    // At most 50 ms per frame, so nothing jumps after a hiccup.
    const dt = Math.min(delta, 50) / 1000;
    this.time0 += dt;

    if (MENU_STATES.includes(this.state)) {
      this.updateIdle(dt);
      if (this.state === 'tutorial') this.updateTutorial(dt);
      return;
    }
    if (this.state === 'sailing') {
      this.voyageTime += dt;
      this.updateVoyageBar(this.voyageTime / CONFIG.VOYAGE_TIME);
    }

    this.updateWheel(dt);
    // How far the waves come closer this frame. At the island they stop (the boat has arrived).
    let waveStep = 0;
    if (this.state === 'sailing') waveStep = CONFIG.WAVE_SPEED * dt;
    else if (this.state === 'arriving') waveStep = this.updateArrival(dt);
    this.updateSea(dt, waveStep);
    this.updateObstacles();
    if (this.state === 'sailing') this.updateSplashes(dt);
    this.updateBoat(dt);
    this.updateBucket(dt);
    this.updateHand();

    if (this.state === 'sailing' && this.voyageTime >= CONFIG.VOYAGE_TIME && this.obstacles.every((o) => o.passed)) {
      this.startArrival();
    }
  }

  /** Title and intro: the sea only rocks gently from side to side. */
  private updateIdle(dt: number) {
    // Moved from where it is, so there is no jump when the sailing starts.
    this.boatX += Math.cos(this.time0 * 0.5) * 20 * dt;
    this.updateSea(dt, 0);
    this.updateBoat(dt);
  }

  private steer(): number {
    return PMath.Clamp(this.wheelAngle / CONFIG.WHEEL.fullSteerAngle, -1, 1);
  }

  private updateSea(dt: number, waveStep: number) {
    if (this.state === 'sailing') this.boatX += this.steer() * CONFIG.STEER_SPEED * dt;

    // A wave that went off the screen comes up again at the back: maybe with something on it.
    // At the island the waves keep rocking gently from side to side.
    const swell = Math.sin(this.time0 * 0.8) * 30 * Math.min(this.arriveTime / ARRIVE_TIME, 1);
    for (const wave of this.sea.update(waveStep, this.boatX + swell)) this.onNewWave(wave);

    // The clouds sway on their strings, and swing a bit the other way when steering.
    this.clouds.forEach((cloud, i) => {
      const target = this.steer() * 2.2 + Math.sin(this.time0 * 0.5 + i * 2.5) * 0.9;
      cloud.angle += (target - cloud.angle) * Math.min(dt * 1.5, 1);
    });
  }

  private updateBoat(dt: number) {
    const water = this.waterAmount() / CONFIG.WATER.maxBuckets;
    const targetSink = Math.min(water, 1) * CONFIG.WATER.maxSink;
    this.sink += (targetSink - this.sink) * Math.min(dt * 2, 1);
    this.jolt = Math.max(this.jolt - dt * 1.4, 0);

    const bob = Math.sin(this.time0 * 1.7) * 7;
    const roll = Math.sin(this.time0 * 1.1) * 0.5 + this.steer() * 1.8 + Math.sin(this.time0 * 18) * this.jolt * 1.2;
    this.boat.y = PIVOT.y + this.sink + this.boatDrop + bob;
    this.boat.angle = roll;
  }

  /** How far the boat is moved down right now (puddles and the railing move with it). */
  private boatOffset(): number {
    return this.boat.y - PIVOT.y;
  }

  // ---------------------------------------------------------------------------
  // Obstacles
  // ---------------------------------------------------------------------------

  private onNewWave(wave: number) {
    if (this.state !== 'sailing') return;
    // Only things that can still reach the boat before the island shows up.
    if (this.voyageTime < CONFIG.OBSTACLES.firstAfter || this.voyageTime > CONFIG.VOYAGE_TIME - HIT_P / CONFIG.WAVE_SPEED) return;
    if (--this.wavesUntilObstacle > 0) return;
    const [min, max] = CONFIG.OBSTACLES.everyWaves;
    this.wavesUntilObstacle = PMath.Between(min, max);
    this.spawnObstacle(wave);
  }

  private spawnObstacle(wave: number) {
    if (this.obstacleBag.length === 0) this.obstacleBag = PMath.RND.shuffle([...OBSTACLES]);
    const def = this.obstacleBag.pop()!;
    const O = CONFIG.OBSTACLES;
    const offset =
      Math.random() < O.aheadChance
        ? PMath.Between(-O.aheadRange, O.aheadRange)
        : (Math.random() < 0.5 ? -1 : 1) * PMath.Between(...O.sideRange);
    const image = this.add.image(0, -2000, def.key).setOrigin(def.originX, def.originY);
    const soundName = OBSTACLE_SOUND[def.key];
    const sound = soundName ? this.startSound(soundName) : undefined;
    this.obstacles.push({ def, image, wave, x: this.boatX + offset, p: this.sea.progress(wave), passed: false, sound });
  }

  private updateObstacles() {
    for (const obstacle of this.obstacles) {
      const { def, image } = obstacle;
      const p = this.sea.progress(obstacle.wave);
      // The wave started again at the back: this obstacle is long gone.
      const wrapped = p < obstacle.p;
      obstacle.p = wrapped ? GONE_P : p;

      if (!obstacle.passed && obstacle.p >= HIT_P) {
        obstacle.passed = true;
        const reach = def.halfWidth + CONFIG.OBSTACLES.boatHalfWidth;
        if (this.state === 'sailing' && Math.abs(obstacle.x - this.boatX) < reach) this.hit(obstacle);
      }

      // Further away = smaller, and closer to the middle (perspective).
      const near = obstacle.p / HIT_P;
      const size = 0.14 + 0.86 * Math.pow(near, 1.5);
      const spread = 0.25 + 0.75 * Math.pow(near, 1.3);
      // After the boat: it goes down into the water.
      const leaving = PMath.Clamp((obstacle.p - HIT_P) / (GONE_P - HIT_P), 0, 1);
      const wobble = Math.sin(this.time0 * 3);
      const bob = (def.keepBottomHidden ? (wobble + 1) / 2 : wobble) * def.bob * size;
      const dip = def.keepBottomHidden ? this.sea.waveDip(obstacle.wave) : 0;
      image
        .setScale((size * DESIGN) / RENDER_SCALE)
        .setPosition(
          GAME_WIDTH / 2 + (obstacle.x - this.boatX) * spread,
          this.sea.waveTop(obstacle.wave) + dip + def.sunk * size + bob + leaving * leaving * 700,
        )
        .setAlpha(1 - PMath.Clamp((leaving - 0.6) / 0.4, 0, 1))
        // Just behind its own wave, so that wave covers its bottom.
        .setDepth(SEA.depth + obstacle.p - 0.001);
    }

    this.obstacles = this.obstacles.filter((obstacle) => {
      if (obstacle.p < GONE_P) return true;
      obstacle.image.destroy();
      obstacle.sound?.destroy();
      return false;
    });
  }

  /** The boat bumps into something: it shakes, and extra water splashes in. */
  private hit(obstacle: Obstacle) {
    playGameSound(this, SOUND, 'crash');
    this.jolt = 1;
    this.cameras.main.shake(250, 0.004);
    const x = keepOffSides(GAME_WIDTH / 2 + (obstacle.x - this.boatX));
    this.burst(x, railY(x) + 60 - CONFIG.WATER.splashLift + this.boatOffset(), x < GAME_WIDTH / 2);
    this.splashIn(x < GAME_WIDTH / 2 ? 'left' : 'right');
  }

  /** A big burst of water against the boat (only to look at). */
  private burst(x: number, y: number, flip: boolean) {
    const splash = this.add
      .image(x, y, 'av-splash1')
      .setOrigin(0.5, 0.95)
      .setFlipX(flip)
      .setDepth(DEPTH.splash);
    const scale = (1.1 * DESIGN) / RENDER_SCALE;
    splash.setScale(scale * 0.2);
    this.tweens.add({ targets: splash, scale, duration: 260, ease: 'Back.Out' });
    this.tweens.add({ targets: splash, y: y + 180, alpha: 0, delay: 450, duration: 450, onComplete: () => splash.destroy() });
  }

  // ---------------------------------------------------------------------------
  // Water in the boat
  // ---------------------------------------------------------------------------

  /** Buckets of water in the boat (the water in the bucket is still in the boat). */
  private waterAmount(): number {
    return this.puddles.reduce((sum, puddle) => sum + puddle.buckets, 0) + (this.bucketFull ? 1 : 0);
  }

  private updateSplashes(dt: number) {
    this.splashTimer -= dt;
    if (this.splashTimer > 0) return;
    this.splashTimer = PMath.FloatBetween(...CONFIG.WATER.splashEvery);
    this.splashIn();
  }

  /** Water splashes over the railing and leaves a puddle on the deck. */
  /** Start a sound that can be stopped (destroy) earlier; it also stops when leaving the scene. */
  private startSound(name: keyof typeof SOUND): Sound.BaseSound | undefined {
    const { key, volume, seek } = SOUND[name];
    if (!this.cache.audio.exists(key)) return undefined;
    const sound = this.sound.add(key, { volume });
    sound.play({ seek });
    sound.once('complete', () => sound.destroy());
    this.events.once('shutdown', () => sound.destroy());
    return sound;
  }

  private splashIn(side?: 'left' | 'right') {
    if (this.waterAmount() >= CONFIG.WATER.maxBuckets) return;

    const taken = new Set(this.puddles.map((p) => p.spot));
    let free = PUDDLE_SPOTS.map((_, i) => i).filter((i) => !taken.has(i));
    if (side) {
      const onSide = free.filter((i) => PUDDLE_SPOTS[i].x < GAME_WIDTH / 2 === (side === 'left'));
      if (onSide.length > 0) free = onSide;
    }
    if (free.length === 0) return;
    const spotIndex = PMath.RND.pick(free);
    const spot = PUDDLE_SPOTS[spotIndex];
    const buckets = Math.min(PMath.Between(1, 2), CONFIG.WATER.maxBuckets - this.waterAmount());

    // The puddle is taken right away (so no second splash picks this spot), and shows when the water lands.
    const image = this.add.image(spot.x - PIVOT.x, spot.y - PIVOT.y, PMath.RND.pick(PUDDLE_KEYS)).setVisible(false);
    this.boat.addAt(image, 1);
    const puddle: Puddle = { spot: spotIndex, image, buckets: 0 };
    this.puddles.push(puddle);

    // The splash comes over the railing, from the outside, and lands on the spot.
    const fromLeft = spot.x < GAME_WIDTH / 2;
    const startX = keepOffSides(spot.x + (fromLeft ? -230 : 230));
    const landX = keepOffSides(spot.x);
    playGameSound(this, SOUND, 'waterIn');
    const splash = this.add
      .image(startX, railY(startX) + this.boatOffset() + 40 - CONFIG.WATER.splashLift, PMath.RND.pick(['av-splash1', 'av-splash2']))
      .setFlipX(fromLeft)
      .setDepth(DEPTH.splash)
      .setScale(0);
    const scale = (0.8 * DESIGN) / RENDER_SCALE;
    this.tweens.add({ targets: splash, scale, angle: fromLeft ? 15 : -15, duration: 350, ease: 'Back.Out' });
    this.tweens.add({ targets: splash, x: landX, y: spot.y + this.sink - CONFIG.WATER.splashLift, angle: fromLeft ? 110 : -110, delay: 450, duration: 400, ease: 'Quad.In' });
    this.tweens.add({
      targets: splash,
      alpha: 0,
      scale: scale * 0.4,
      delay: 750,
      duration: 150,
      onComplete: () => {
        splash.destroy();
        if (!this.puddles.includes(puddle)) return;
        puddle.buckets = buckets;
        image.setVisible(true).setScale(0);
        this.tweens.add({ targets: image, scale: this.puddleScale(buckets), duration: 350, ease: 'Back.Out' });
      },
    });
  }

  private puddleScale(buckets: number): number {
    return ((buckets > 1 ? 1 : 0.7) * DESIGN) / RENDER_SCALE;
  }

  /** The bucket with water in it: emmer.svg with the dark inside coloured like water. */
  private makeFullBucket() {
    if (this.textures.exists('av-bucket-full')) return;
    const source = this.cache.text.get('av-bucket-svg') as string;
    const svg = source
      // The opening of the bucket is the dark path that starts here.
      .replace(/(<path d="M127\.377 106\.927[^>]*fill=")#03314E"/, `$1${SEA.light}"`)
      .replace('width="310" height="311"', `width="${310 * RENDER_SCALE}" height="${311 * RENDER_SCALE}"`);
    const image = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    image.onload = () => {
      if (!this.textures.exists('av-bucket-full')) this.textures.addImage('av-bucket-full', image);
      URL.revokeObjectURL(url);
    };
    image.src = url;
  }

  /** Keep a player's label on screen (see playerLabel.ts). */
  private placeToolLabel(tool: GameObjects.Container, offset: { x: number; y: number }) {
    const at = playerLabelOffset(tool, offset);
    (tool.getAt(1) as GameObjects.Image).setPosition(at.x, at.y);
  }

  // ---------------------------------------------------------------------------
  // Player 1: the bucket
  // ---------------------------------------------------------------------------

  private bucketTarget(dt: number): { x: number; y: number } {
    if (inputManager.getMode() === 'tilt') return inputManager.getPlayerCursor(1);

    // No controller: the keyboard.
    const held = (...keys: string[]) => (keys.some((k) => this.heldKeys.has(k)) ? 1 : 0);
    const step = 900 * dt;
    this.keyboardPos.x = PMath.Clamp(this.keyboardPos.x + (held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')) * step, 0, GAME_WIDTH);
    this.keyboardPos.y = PMath.Clamp(this.keyboardPos.y + (held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp')) * step, 0, GAME_HEIGHT);
    return this.keyboardPos;
  }

  private updateBucket(dt: number) {
    if (this.state === 'done') return;
    const { x, y } = this.bucketTarget(dt);
    this.bucket.setPosition(x, y);
    this.placeToolLabel(this.bucket, LABEL_OFFSET.bucket);

    let angle = 0;
    const inTutorial = this.state === 'tutorial' && this.tutorial.player1Practising;
    const playing = this.state === 'sailing' || inTutorial;
    if (playing && !this.bucketFull) {
      // The puddle under the bucket: the practice puddle, or one on the deck.
      const isOn = (spotX: number, spotY: number) => ((x - spotX) / PUDDLE_REACH.x) ** 2 + ((y - spotY) / PUDDLE_REACH.y) ** 2 < 1;
      const puddle = inTutorial
        ? undefined
        : this.puddles.find((p) => p.buckets > 0 && isOn(PUDDLE_SPOTS[p.spot].x, PUDDLE_SPOTS[p.spot].y + this.boatOffset()));
      if (puddle || (inTutorial && isOn(PRACTICE.puddle.x, PRACTICE.puddle.y))) {
        // The scoop sound when they start scooping.
        if (this.filling === 0) playGameSound(this, SOUND, 'scoop');
        this.filling += dt * 1000;
        // Scooping.
        angle = Math.sin(this.time0 * 18) * 14;
        if (this.filling >= CONFIG.WATER.fillTime) this.fillBucket(puddle);
      } else {
        this.filling = 0;
      }
    } else if (playing) {
      // Full: the bucket starts to tip, "now press!".
      angle = (x < GAME_WIDTH / 2 ? -1 : 1) * (22 + Math.sin(this.time0 * 10) * 9);
    }
    this.bucketImage.angle = angle;
  }

  /** Fill the bucket from a puddle on the deck (no puddle = the practice puddle). */
  private fillBucket(puddle?: Puddle) {
    this.filling = 0;
    this.bucketFull = true;
    if (this.textures.exists('av-bucket-full')) this.bucketImage.setTexture('av-bucket-full');
    popIn(this, this.bucketImage, { duration: 300 });

    if (!puddle) {
      this.tutorial.bucketFilled();
      return;
    }
    puddle.buckets--;
    this.tweens.killTweensOf(puddle.image);
    if (puddle.buckets > 0) {
      this.tweens.add({ targets: puddle.image, scale: this.puddleScale(puddle.buckets), duration: 300 });
    } else {
      this.puddles = this.puddles.filter((p) => p !== puddle);
      this.tweens.add({ targets: puddle.image, scale: 0, duration: 300, onComplete: () => puddle.image.destroy() });
    }
  }

  private emptyBucket() {
    this.bucketFull = false;
    this.tweens.killTweensOf(this.bucketImage);
    this.bucketImage.setTexture('av-bucket').setScale((DESIGN * TOOL_SCALE) / RENDER_SCALE);
  }

  /** Player 1's button while sailing or practising: throw the water overboard, wherever the bucket is. */
  private throwWater() {
    if (!this.bucketFull) return;
    this.emptyBucket();
    if (this.state === 'tutorial') this.tutorial.bucketEmptied();

    // The water flies out, away from the boat.
    const side = this.bucket.x < GAME_WIDTH / 2 ? -1 : 1;
    const water = this.add
      .image(this.bucket.x + side * 40, this.bucket.y - 40, 'av-splash2')
      .setOrigin(0.35, 0.85)
      .setFlipX(side < 0)
      // In the tutorial it flies in front of the cards.
      .setDepth(this.state === 'tutorial' ? DEPTH.practice : DEPTH.splash);
    const scale = (0.75 * DESIGN) / RENDER_SCALE;
    water.setScale(scale * 0.3);
    this.tweens.add({ targets: water, scale, duration: 250, ease: 'Back.Out' });
    this.tweens.add({ targets: water, x: water.x + side * 180, angle: side * 45, duration: 700, ease: 'Sine.Out' });
    this.tweens.add({ targets: water, y: water.y - 90, duration: 300, ease: 'Quad.Out' });
    this.tweens.add({ targets: water, y: water.y + 130, alpha: 0, delay: 300, duration: 400, ease: 'Quad.In', onComplete: () => water.destroy() });
  }

  // ---------------------------------------------------------------------------
  // Player 2: the hand and the wheel
  // ---------------------------------------------------------------------------

  private handPosition() {
    return this.handMoved ? inputManager.getPlayerCursor(2) : this.handRest;
  }

  private wheelCenter() {
    if (this.state === 'tutorial') return PRACTICE.wheel;
    return { x: PIVOT.x + WHEEL.x, y: PIVOT.y + WHEEL.y + this.boatOffset() };
  }

  /** Is player 2's hand close enough to grab the wheel? */
  private handOnWheel() {
    const hand = this.handPosition();
    const center = this.wheelCenter();
    return PMath.Distance.Between(hand.x, hand.y, center.x, center.y) <= CONFIG.WHEEL.grabRadius;
  }

  private onPointerMove(pointer: Input.Pointer) {
    // Pointer 99 is player 1's "click" (see InputManager.pressAt).
    if (pointer.id !== 99) this.handMoved = true;
  }

  private onPointerDown(pointer: Input.Pointer) {
    if (pointer.id === 99 || (this.state !== 'sailing' && this.state !== 'tutorial')) return;
    this.handMoved = true;
    // Already holding it after a single click: this click lets go.
    if (this.grab?.sticky) {
      this.grab = undefined;
      return;
    }
    const { x, y } = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const center = this.wheelCenter();
    const radius = this.state === 'tutorial' ? PRACTICE.wheel.grabRadius : CONFIG.WHEEL.grabRadius;
    const distance = PMath.Distance.Between(x, y, center.x, center.y);
    if (distance > radius) return;
    const angle = Math.atan2(y - center.y, x - center.x);
    this.grab = {
      angle,
      sticky: false,
      startTime: this.time.now,
      startX: x,
      startY: y,
      holdAngle: angle,
      // Not right in the middle: there the hand wouldn't move when the wheel turns.
      holdRadius: Math.max(distance, radius * 0.5),
      wheelStart: this.wheelAngle,
    };
  }

  private onPointerUp(pointer: Input.Pointer) {
    const grab = this.grab;
    if (pointer.id === 99 || !grab || grab.sticky) return;
    const { x, y } = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    // A short click without moving keeps hold of the wheel (also for player 2's controller,
    // whose button can't be held down). Otherwise: let go.
    const click = this.time.now - grab.startTime < 300 && PMath.Distance.Between(x, y, grab.startX, grab.startY) < 25;
    if (click) grab.sticky = true;
    else this.grab = undefined;
  }

  private updateWheel(dt: number) {
    const W = CONFIG.WHEEL;
    const grab = this.grab;
    if (grab && (this.state === 'sailing' || this.state === 'tutorial')) {
      const hand = this.handPosition();
      const center = this.wheelCenter();
      const angle = Math.atan2(hand.y - center.y, hand.x - center.x);
      // Right at the middle the angle jumps around: don't turn then.
      if (PMath.Distance.Between(hand.x, hand.y, center.x, center.y) > 45) {
        const turned = PMath.RadToDeg(PMath.Angle.Wrap(angle - grab.angle));
        this.wheelAngle = PMath.Clamp(this.wheelAngle + turned, -W.maxAngle, W.maxAngle);
      }
      grab.angle = angle;
    } else {
      // Let go: the wheel turns back to straight ahead.
      const back = Math.min(Math.abs(this.wheelAngle), W.returnSpeed * dt);
      this.wheelAngle -= Math.sign(this.wheelAngle) * back;
    }
    this.wheel.angle = this.wheelAngle;
  }

  private updateHand() {
    if (this.state === 'done') return;
    const grab = this.grab;
    if (grab && (this.state === 'sailing' || this.state === 'tutorial')) {
      // Holding the wheel: the hand stays on its spot on the wheel and turns along with it.
      const center = this.wheelCenter();
      const angle = grab.holdAngle + PMath.DegToRad(this.wheelAngle - grab.wheelStart);
      this.hand.setPosition(center.x + Math.cos(angle) * grab.holdRadius, center.y + Math.sin(angle) * grab.holdRadius);
    } else {
      const { x, y } = this.handPosition();
      this.hand.setPosition(x, y);
    }
    this.placeToolLabel(this.hand, LABEL_OFFSET.hand);
    // A bit smaller while holding the wheel, like a closing hand.
    this.handImage.setScale(((this.grab ? 0.86 : 1) * DESIGN * TOOL_SCALE) / RENDER_SCALE);
  }

  // ---------------------------------------------------------------------------
  // Buttons
  // ---------------------------------------------------------------------------

  /** A click or button press of either player. */
  private onSelect(event: { player?: number }) {
    // The whole tool counts, not only its middle: touching the back button presses it.
    if (
      (this.state === 'tutorial' || this.state === 'sailing') &&
      pressBackButtonIfTouched(this, this.backButton, event.player === 1 ? this.bucket : this.hand)
    )
      return;
    // On the title and intro, mouse clicks arrive as 'pointerup' (see pressButton).
    if (this.state === 'tutorial') {
      if (event.player === 1) this.throwWater();
    } else if (MENU_STATES.includes(this.state)) {
      if (event.player === 1) this.pressButton();
    } else if (this.state === 'chest') this.openChest();
    else if (this.state === 'sailing' && event.player === 1) this.throwWater();
  }


  /**
   * Testing without a controller: player 1 on the keyboard (ZQSD/arrows + Space/Enter).
   * event.code is the position of a key: 'KeyW' is the key marked Z on AZERTY
   * (and W on QWERTY), so this works on both.
   */
  private onTestKey = (event: KeyboardEvent) => {
    if (inputManager.getMode() === 'tilt' || event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.code;
    if (MOVE_KEYS.includes(key)) {
      event.preventDefault();
      // So D doesn't also open the debug panel.
      event.stopImmediatePropagation();
      if (event.type === 'keydown') this.heldKeys.add(key);
      else this.heldKeys.delete(key);
    } else if (['Space', 'Enter', 'NumpadEnter'].includes(key)) {
      // While calibrating, InputManager needs to see Space being held (and released).
      if (inputManager.cursorsHidden()) return;
      if (event.type !== 'keydown') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) this.onSelect({ player: 1 });
    }
  };

  // ---------------------------------------------------------------------------
  // Arriving at the island
  // ---------------------------------------------------------------------------

  private startArrival() {
    this.state = 'arriving';
    this.arriveTime = 0;
    this.grab = undefined;
    this.seagulls = this.startSound('seagulls');

    this.finishVoyageBar();
    // No more water: the bucket empties and the puddles dry up.
    this.emptyBucket();
    // The bucket and the red hand are done: the normal hands come back (to open the chest).
    this.tweens.add({ targets: [this.bucket, this.hand], alpha: 0, duration: 400 });
    this.pointers.show();
    const puddles = this.puddles;
    this.puddles = [];
    puddles.forEach((puddle) => {
      this.tweens.killTweensOf(puddle.image);
      this.tweens.add({ targets: puddle.image, alpha: 0, duration: 800, onComplete: () => puddle.image.destroy() });
    });

    // The island with the chest on it comes closer, as one piece.
    const island = this.add.image(0, 0, 'av-island').setOrigin(0.5, 1268 / 1280).setScale(ISLAND.scale / loadScale('av-island'));
    this.chest = this.add
      .image(CHEST.x - ISLAND.x, CHEST.bottom - ISLAND.bottom, 'av-chest-closed')
      // The bottom middle of the chest (the same spot in the open and the closed image).
      .setOrigin(277 / 564, 314 / 325)
      .setScale(DESIGN / RENDER_SCALE);
    this.island = this.add.container(ISLAND.x, ISLAND.bottom, [island, this.chest]).setAlpha(0);
    this.tweens.add({ targets: this.island, alpha: 1, duration: 600 });
    // The waves travel as far as the island. Pick its stop so one wave ends exactly at SHORE_WAVE_P.
    const spacing = 1 / SEA.count;
    const gap = PMath.Wrap(SHORE_WAVE_P - this.sea.progress(0), 0, spacing);
    this.islandStopP = SHORE_WAVE_P - spacing + PMath.Wrap(gap - SHORE_WAVE_P, 0, spacing);
    this.placeIsland();
  }

  // ---------------------------------------------------------------------------
  // The voyage bar
  // ---------------------------------------------------------------------------

  /** The bar at the top pops in: water (empty for now), the boat at the start, the chest at the end. */
  private showVoyageBar() {
    const B = VOYAGE_BAR;
    const left = -B.width / 2;
    const frame = this.add
      .graphics()
      .fillStyle(VOYAGE_BAR_COLOR.border, 1)
      .fillRoundedRect(left - B.border, -B.height / 2 - B.border, B.width + B.border * 2, B.height + B.border * 2, B.height / 2 + B.border)
      .fillStyle(VOYAGE_BAR_COLOR.track, 1)
      .fillRoundedRect(left, -B.height / 2, B.width, B.height, B.height / 2);
    const fill = this.add.graphics();
    const chest = this.add.image(B.width / 2 + 18, 4, 'av-chest-closed').setOrigin(0.5, 0.75);
    chest.setScale(B.chestWidth / chest.width);
    // The boat sits on the bar, its hull on the water.
    const boat = this.add.image(left, B.height / 2 + 2, 'av-boat-icon').setOrigin(0.5, 1);
    boat.setScale(B.boatWidth / boat.width);
    const bar = this.add.container(B.x, B.y, [frame, fill, chest, boat]).setDepth(DEPTH.hud);
    this.voyageBar = { bar, fill, boat };
    popIn(this, bar, { duration: 400 });
    this.updateVoyageBar(0);
  }

  /** The water fills up to how far the voyage is (0 to 1), and the boat sails along, rocking on the waves. */
  private updateVoyageBar(fraction: number) {
    const voyage = this.voyageBar;
    if (!voyage) return;
    const B = VOYAGE_BAR;
    const width = B.width * PMath.Clamp(fraction, 0, 1);
    voyage.fill.clear();
    if (width > 0) {
      voyage.fill
        .fillStyle(VOYAGE_BAR_COLOR.water, 1)
        .fillRoundedRect(-B.width / 2, -B.height / 2, Math.max(width, B.height), B.height, B.height / 2);
    }
    voyage.boat
      .setX(-B.width / 2 + width)
      .setY(B.height / 2 + 2 + Math.sin(this.time0 * 3) * 3)
      .setAngle(Math.sin(this.time0 * 2.2) * 6);
  }

  /** Arrived: the water fills up, the boat hops at the chest, then the bar goes. */
  private finishVoyageBar() {
    const voyage = this.voyageBar;
    if (!voyage) return;
    this.voyageBar = undefined;
    const B = VOYAGE_BAR;
    voyage.fill
      .clear()
      .fillStyle(VOYAGE_BAR_COLOR.water, 1)
      .fillRoundedRect(-B.width / 2, -B.height / 2, B.width, B.height, B.height / 2);
    voyage.boat.setX(B.width / 2).setAngle(0);
    this.tweens.add({ targets: voyage.boat, y: voyage.boat.y - 24, duration: 200, yoyo: true, repeat: 1, ease: 'Quad.Out' });
    this.tweens.add({ targets: voyage.bar, alpha: 0, delay: 1000, duration: 500, onComplete: () => voyage.bar.destroy() });
  }

  /** The island comes closer, together with the waves. Returns how far the waves move this frame. */
  private updateArrival(dt: number): number {
    this.arriveTime += dt;
    const t = Math.min(this.arriveTime / ARRIVE_TIME, 1);

    // A smooth curve (cubic Hermite) that starts at the sailing speed, goes faster in the
    // middle and comes to a stop at islandStopP.
    const startSlope = CONFIG.WAVE_SPEED * ARRIVE_TIME;
    const p = this.islandStopP * t * t * (3 - 2 * t) + startSlope * t * (1 - t) * (1 - t);
    // The waves move exactly as far as the island, so it never passes a wave.
    const step = Math.max(p - this.islandP, 0);
    this.islandP += step;
    this.placeIsland();

    // In the second half the boat sinks out of view, to show the island.
    this.boatDrop = ARRIVE_BOAT_DROP * PMath.Easing.Sine.InOut(PMath.Clamp((t - 0.4) / 0.6, 0, 1));

    if (t >= 1) {
      this.state = 'chest';
      const chest = this.chest!;
      // "Open me!": the chest hops until someone presses.
      this.tweens.add({ targets: chest, angle: { from: -3, to: 3 }, duration: 110, yoyo: true, repeat: 3, loop: -1, loopDelay: 900 });
    }
    return step;
  }

  /** Put the island where it belongs for how close it is (islandP). */
  private placeIsland() {
    const island = this.island;
    if (!island) return;
    const near = this.islandP / this.islandStopP;
    // Its bottom stays below the top of the wave in front of it (at most one wave further).
    const frontWave = 1 / SEA.count;
    const hidden = PMath.Linear(60, ISLAND.bottom - waveY(this.islandStopP + frontWave), near);
    island
      .setScale(PMath.Linear(ISLAND.startScale, 1, Math.pow(near, 1.5)))
      .setPosition(ISLAND.x, waveY(this.islandP + frontWave) + hidden)
      .setDepth(SEA.depth + this.islandP);
  }

  // ---------------------------------------------------------------------------
  // The chest and the book
  // ---------------------------------------------------------------------------

  private openChest() {
    const chest = this.chest;
    const island = this.island;
    if (!chest || !island) return;
    this.state = 'opening';
    playGameSound(this, SOUND, 'chest');
    // The game is won: the celebration starts right away.
    playEndSound(this);

    this.tweens.killTweensOf(chest);
    chest.setAngle(0).setTexture('av-chest-open').setOrigin(280 / 571, 487 / 498);
    const scale = chest.scale;
    this.tweens.add({ targets: chest, scaleX: scale * 1.08, scaleY: scale * 0.94, duration: 120, yoyo: true });

    // The book comes up out of the chest.
    const book = this.add.image(CHEST.x, CHEST.bottom - 150, 'av-book').setDepth(DEPTH.book);
    // As wide as the old drawing (363 design pixels).
    const bookScale = (363 * DESIGN) / book.width;
    book.setScale(bookScale * 0.2);
    this.tweens.add({
      targets: book,
      x: CHEST_BOOK.x,
      y: CHEST_BOOK.y,
      scale: bookScale,
      angle: { from: -25, to: 0 },
      delay: 250,
      duration: 800,
      ease: 'Back.Out',
      completeDelay: 1400,
      onComplete: () => this.openBook(book),
    });
  }

  /** The book grows, then opens (squash shut, then the open book with the recommendations). */
  private openBook(book: GameObjects.Image) {
    const overlay = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000).setOrigin(0).setDepth(DEPTH.overlay).setAlpha(0);
    this.tweens.add({ targets: overlay, alpha: 0.55, duration: 500 });
    // The seagulls fade to a quiet background sound.
    if (this.seagulls) this.tweens.add({ targets: this.seagulls, volume: 0.15, duration: 600 });

    this.tweens.add({
      targets: book,
      x: GAME_WIDTH / 2,
      y: BOOK.y,
      scale: BOOK.closedWidth / book.width,
      duration: 600,
      ease: 'Back.Out',
      completeDelay: 250,
      onComplete: () => {
        this.tweens.add({
          targets: book,
          scaleX: 0,
          duration: 180,
          ease: 'Quad.In',
          onComplete: () => {
            // The open book with the recommendations takes over.
            book.destroy();
            void showBookPages(this, BOOK_PAGES, DEPTH.book);
            // The "Terug naar start" button instead of the back button (also by itself when nobody touches anything).
            void addEndButton(this, DEPTH.book + 1, this.backButton);
            this.finish();
          },
        });
      },
    });
  }

  private finish() {
    this.state = 'done';
    // (The normal hands are back since the arrival.)
    this.backButton.setDepth(DEPTH.backButton);
  }
}
