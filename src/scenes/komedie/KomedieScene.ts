/*
 * De Humor-game "Wie zei dat?" (in de code: komedie). De spelers gooien waterballonnen
 * naar het personage dat de quote zegt.
 * Verloop: titel -> uitleg en oefenen (komedieTutorial.ts) -> aftellen -> spel -> boek.
 */

import { GameTitle } from '../../shared/gameTitle';
import { KomedieTutorial } from './komedieTutorial';
import {
  PATH,
  CONFIG,
  TITLE_SVG_CENTER,
  TITLE,
  TOOL_SPOTS,
  PRACTICE,
  FLOOR_Y,
  WALK_RANGE,
  PODIUM,
  PODIUM_SVG,
  BALL,
  TRAPEZE,
  SWING_SVG,
  QUOTE_SIGN,
  SPOTLIGHT,
  FOUT,
  TEAM_MARK,
  LAUNCH,
  LAUNCH_WIDTH,
  AIM_WIDTH,
  AIM_LABEL_OFFSET,
  CANNON,
  CANNON_SHOT,
  BOOK,
  BOOK_PAGES,
  DEPTH,
  FONT,
  SIGN_FONT,
} from './komedieConfig';
import { CANNON_SOUND_VOLUME, POP_SOUND, SPLASH_SOUND } from './komedieSounds';
import { addBackButton, pressBackButtonIfTouched, runCountdown } from '../../shared/minigameShared';
import { GameObjects, Math as PMath, Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE, setupCamera } from '../../config';
import { inputManager } from '../../input/InputManager';
import { playEndSound, playMusic, preloadEndSound, preloadMusic } from '../../shared/music';
import { addEndButton, preloadBookPages, showBookPages } from '../../shared/bookRecommendations';
import { addPlayerLabel, playerLabelOffset } from '../../shared/playerLabel';
import { PlayerPointers } from '../../shared/playerPointers';
import { dropIn, popIn, riseIn, sinkOut, slideIn } from '../../shared/puppet';
import { COMEDY_CHARACTERS, type ComedyCharacter, type Movement } from './komedieCharacters';
import { preloadTutorial } from '../../shared/tutorialSteps';
import { introSignText, makeSignTexture, quoteSignText } from '../../shared/signText';
import { TEXTS } from '../../shared/texts';
import { ButtonHint, preloadButtonHint } from '../../shared/buttonHint';
import { makeQuoteCard } from '../../shared/quoteCard';

type State = 'title' | 'titleReady' | 'busy' | 'intro' | 'tutorial' | 'play' | 'ending' | 'done';
type Player = 1 | 2;
type Body = GameObjects.Image | GameObjects.Container;

type Trip = 'none' | 'falling' | 'lying' | 'rising';
const TRIP = { angle: 85, fallTime: 0.35, lieTime: 0.9, riseTime: 0.45 };

/** Eén personage op het podium. */
interface Actor {
  def: ComedyCharacter;
  movement: Movement;
  container: GameObjects.Container;
  body: Body;
  prop?: GameObjects.Image;
  state: 'free' | 'down';
  t: number;
  dir: 1 | -1;
  baseY: number;
  trip: Trip;
  tripTimer: number;
  tripAngle: number;
  peek: 'hidden' | 'out' | 'hold' | 'in';
  peekTimer: number;
  peekKind: 'up' | 'left' | 'right';
  lastShot: number;
  shakeUntil: number;
  teamHits: Partial<Record<Player, number>>;
  teamMarks: Partial<Record<Player, GameObjects.Image>>;
}

export class KomedieScene extends Scene {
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
      textKey: 'km-title',
      at: TITLE,
      center: TITLE_SVG_CENTER,
      letterDepth: DEPTH.content,
      prepare: () =>
        Promise.all([
          this.makeBlueBalloon(),
          this.makePodium(),
          makeSignTexture(this, 'km-sign', 'km-sign-blank', introSignText(TEXTS.komedie.introSign, { x: 350, y: 362 })),
          this.makeQuoteSigns(),
          ...COMEDY_CHARACTERS.map((def) => {
            const card = TEXTS.komedie.quoteCards[def.id as keyof typeof TEXTS.komedie.quoteCards];
            return card ? makeQuoteCard(this, quoteKey(def), card) : undefined;
          }),
        ]),
      props: [
        {
          create: () => this.add.image(0, 0, this.balloonKey(1)),
          side: 'left',
          title: TOOL_SPOTS.title.blue,
          depth: DEPTH.tools,
          idle: (balloon) => this.float(balloon),
        },
        {
          key: 'km-balloon',
          side: 'right',
          title: TOOL_SPOTS.title.red,
          depth: DEPTH.tools,
          idle: (balloon) => this.float(balloon),
        },
      ],
    },
  );
  private pointers!: PlayerPointers;
  private tutorial = new KomedieTutorial(this, {
    inState: (state) => this.state === state,
    setState: (state) => {
      this.state = state;
    },
    startTutorial: () => this.startTutorial(),
    startGame: () => this.startGame(),
    bothPlayersNeeded: () => this.bothPlayersNeeded(),
    aim: (player) => this.aims[player],
  });
  private waiting: Record<Player, GameObjects.Image | undefined> = { 1: undefined, 2: undefined };

  private actors: Actor[] = [];
  private round: Actor[] = [];
  private current = 0;
  private phase: 'ask' | 'reveal' = 'ask';
  private askedAt = 0;
  private hintActor?: Actor;
  private quoteSign?: Body;
  private aims!: Record<Player, GameObjects.Image>;
  private aimLabels!: Record<Player, GameObjects.Image>;
  private lastThrow: Record<Player, number> = { 1: -Infinity, 2: -Infinity };
  private cannon?: GameObjects.Image;
  private aiming = false;

  constructor() {
    super('KomedieScene');
  }

  preload() {
    this.load.image('km-tent', PATH + 'background/background-color.png');
    this.load.svg('km-balloon', PATH + 'controllers/ballon.svg', { scale: RENDER_SCALE });
    this.load.text('km-balloon-svg', PATH + 'controllers/ballon.svg');
    this.load.svg('km-sign-blank', PATH + 'tutorial/sign.svg', { scale: RENDER_SCALE });
    this.load.svg('km-target-1', PATH + 'tutorial/target-speler1.svg', { scale: RENDER_SCALE });
    this.load.svg('km-target-2', PATH + 'tutorial/target-speler2.svg', { scale: RENDER_SCALE });
    this.load.text('km-podium-svg', PATH + 'props/opstapding.svg');
    preloadTutorial(this);
    preloadButtonHint(this);
    this.load.text('km-title', PATH + 'background/humor.svg');

    const svg = (key: string, file: string) => this.load.svg(key, PATH + file, { scale: RENDER_SCALE });
    svg('km-aim-1', 'controllers/aim-blue.svg');
    svg('km-aim-2', 'controllers/aim-red.svg');
    svg('km-splash', 'effects/splash.svg');
    this.load.audio('km-splash-sound', PATH + SPLASH_SOUND.file);
    this.load.audio('km-pop-sound', PATH + POP_SOUND.file);
    svg('km-ball', 'props/bal.svg');
    svg('km-swing', 'props/swing.svg');
    svg('km-cannon', 'props/canon.svg');
    svg('km-smoke', 'effects/wolk.svg');
    for (const def of COMEDY_CHARACTERS.filter((c) => c.enabled)) {
      svg(charKey(def), def.image);
      svg(`${signKey(def)}-blank`, def.sign);
      if (def.audio) this.load.audio(audioKey(def), PATH + def.audio);
    }

    this.load.image('km-back', 'assets/general/back-button.png');
    this.load.svg('km-book', PATH + 'background/komedie-boek.svg', { width: BOOK.closedWidth * RENDER_SCALE });
    preloadBookPages(this, BOOK_PAGES);
    PlayerPointers.preload(this);
    preloadMusic(this, 'humor');
    preloadEndSound(this);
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
    this.actors = [];
    this.round = [];
    this.current = 0;
    this.phase = 'ask';
    this.hintActor = undefined;
    this.quoteSign = undefined;
    this.lastThrow = { 1: -Infinity, 2: -Infinity };
    this.cannon = undefined;
    this.waiting = { 1: undefined, 2: undefined };
    this.aiming = false;

    this.add.image(0, 0, 'km-tent').setOrigin(0).setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setDepth(DEPTH.background);

    this.pointers = new PlayerPointers(this);
    this.pointers.show();
    inputManager.setSplit(this);

    const makeAim = (player: Player) => {
      const aim = this.add.image(0, 0, `km-aim-${player}`).setDepth(DEPTH.aim).setVisible(false);
      return aim.setScale(AIM_WIDTH / aim.width);
    };
    this.aims = { 1: makeAim(1), 2: makeAim(2) };
    const makeAimLabel = (player: Player) => addPlayerLabel(this, `label-p${player}`).setDepth(DEPTH.aim - 1).setVisible(false);
    this.aimLabels = { 1: makeAimLabel(1), 2: makeAimLabel(2) };

    this.addBackButton();

    for (const player of [1, 2] as const) {
      new ButtonHint(this, player, () => this.aimsAtCharacter(player), { once: true, delay: 500 });
    }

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

  /** Klik of knop: een ballon gooien. */
  private onSelect(event: { player?: number }) {
    const player = event.player === 1 ? 1 : 2;
    if ((this.state === 'tutorial' || this.state === 'play') && pressBackButtonIfTouched(this, this.backButton, this.aims[player])) return;
    if (this.canThrow()) this.throwBalloon(player);
  }

  private canThrow() {
    return this.state === 'play' || this.state === 'tutorial';
  }

  private addBackButton() {
    this.backButton = addBackButton(this, {
      key: 'km-back', depth: DEPTH.backButton,
      onLeave: () => {
        this.state = 'busy';
      },
    });
  }

  // Oefenen: elke speler gooit op zijn eigen doelwit

  private startTutorial() {
    this.state = 'tutorial';
    inputManager.setHalves(this);
    this.aiming = true;
    this.pointers.hide();
    this.input.setDefaultCursor('none');
    inputManager.setKeyboardCursor(TOOL_SPOTS.title.blue);

    this.waiting = { 1: undefined, 2: undefined };

    this.tutorial.startPractice();
  }

  private countdown(then: () => void) {
    runCountdown(this, { y: 600, depth: DEPTH.text, angles: [-4, 3, -2, 4, -3] }, then);
  }

  private float(balloon: GameObjects.Image) {
    this.tweens.add({ targets: balloon, y: balloon.y - 24, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.tweens.add({ targets: balloon, angle: { from: -5, to: 5 }, duration: 1900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  // Van uitleg naar spel: aftellen en het podium

  private startGame() {
    this.state = 'busy';
    inputManager.setHalves(null);
    this.tutorial.dismiss();
    this.reload(1, 600);
    this.reload(2, 750);

    this.cannon = this.add.image(CANNON.x, CANNON.y, 'km-cannon').setDepth(DEPTH.decor);
    this.cannon.setScale(CANNON.width / this.cannon.width);
    slideIn(this, this.cannon, 'left', { delay: 600, sway: false });

    const podium = this.add.image(PODIUM.x, PODIUM.y, 'km-podium').setDepth(DEPTH.actors + 0.05);
    podium.setOrigin(0.5, PODIUM_SVG.contentHeight / 2 / PODIUM_SVG.height);
    podium.setDisplaySize(PODIUM.width, (PODIUM.height * PODIUM_SVG.height) / PODIUM_SVG.contentHeight);
    riseIn(this, podium, { delay: 600, sway: false, distance: 500 });

    this.time.delayedCall(900, () => this.countdown(() => {
      playMusic(this, 'humor');
      this.startRound();
    }));
  }

  /** De personages komen tevoorschijn en de eerste quote verschijnt. */
  private startRound() {
    if (this.state !== 'busy') return;
    const defs = shuffle(COMEDY_CHARACTERS.filter((c) => c.enabled)).slice(0, CONFIG.CHARACTERS_PER_ROUND);
    this.actors = defs.map((def, i) => this.createActor(def, i));
    this.actors
      .filter((actor) => actor.movement !== 'cannon')
      .forEach((actor, i) => popIn(this, actor.container, { delay: i * 150 }));
    this.round = shuffle(this.actors);
    this.current = 0;

    this.time.delayedCall(800, () => {
      if (this.state !== 'busy') return;
      this.state = 'play';
      this.nextQuote();
    });
  }

  // Personages en hun bewegingen

  private createActor(def: ComedyCharacter, index: number): Actor {
    const depth = DEPTH.actors + (def.movement === 'bounce' ? 0 : 0.1 + index * 0.01);
    const container = this.add.container(0, 0).setDepth(depth);
    const body = this.makeBody(def);
    const height = def.height;
    let prop: GameObjects.Image | undefined;
    let ropes: GameObjects.Graphics | undefined;
    let baseY = 0;
    const startX = PMath.Between(WALK_RANGE.min, WALK_RANGE.max);

    let t = Math.random() * 20;
    switch (def.movement) {
      case 'bounce':
        container.setPosition(PODIUM.x, PODIUM.hiddenFeetY);
        break;
      case 'cannon':
        baseY = height / 2;
        container.setPosition(this.muzzle().x, this.muzzle().y).setVisible(false);
        t = -1.5;
        break;
      case 'ball': {
        prop = this.add.image(0, 0, 'km-ball');
        prop.setScale(BALL.width / prop.width).setY(-prop.displayHeight / 2);
        baseY = -prop.displayHeight * 0.92;
        container.setPosition(PMath.Between(BALL.minX, BALL.maxX), BALL.y);
        break;
      }
      case 'walkFall':
        container.setPosition(startX, FLOOR_Y);
        break;
      case 'swing': {
        const S = SWING_SVG;
        const top = TRAPEZE.rope - S.barY * S.scale;
        prop = this.add.image(0, top, 'km-swing').setOrigin(S.ropesX / S.width, 0);
        prop.setScale((S.height * S.scale) / prop.height);
        ropes = this.add.graphics().fillStyle(S.color, 1);
        const ropeWidth = S.ropeWidth * S.scale;
        for (const ropeX of S.ropeXs) {
          ropes.fillRect((ropeX - S.ropesX) * S.scale - ropeWidth / 2, 0, ropeWidth, top + 4);
        }
        baseY = TRAPEZE.rope + height * 0.25;
        container.setPosition(TRAPEZE.x, TRAPEZE.y);
        break;
      }
    }
    body.y = baseY;

    container.add([ropes, prop, body].filter((o) => o !== undefined));

    const [minFall, maxFall] = CONFIG.SPEED.fallEvery;
    return {
      def,
      movement: def.movement,
      container,
      body,
      prop,
      state: 'free',
      t,
      dir: Math.random() < 0.5 ? 1 : -1,
      baseY,
      trip: 'none',
      tripTimer: PMath.FloatBetween(minFall, maxFall),
      tripAngle: 0,
      peek: 'hidden',
      peekTimer: PMath.FloatBetween(...CONFIG.SPEED.peekHidden),
      peekKind: 'up',
      lastShot: -1,
      shakeUntil: 0,
      teamHits: {},
      teamMarks: {},
    };
  }

  private makeBody(def: ComedyCharacter): Body {
    if (this.textures.exists(charKey(def))) {
      const image = this.add.image(0, 0, charKey(def)).setOrigin(0.5, 1);
      return image.setScale(def.height / image.height);
    }
    const w = def.height * 0.6;
    const h = def.height;
    const box = this.add.graphics();
    box.fillStyle(0xffffff, 1).fillRoundedRect(-w / 2 - 8, -h - 8, w + 16, h + 16, 28);
    box.fillStyle(0x7b5ea7, 1).fillRoundedRect(-w / 2, -h, w, h, 22);
    const name = this.add
      .text(0, -h / 2, def.name, { fontFamily: FONT, fontSize: '30px', color: '#FFFFFF', align: 'center', wordWrap: { width: w - 16 }, resolution: RENDER_SCALE })
      .setOrigin(0.5);
    return this.add.container(0, 0, [box, name]);
  }

  update(_time: number, delta: number) {
    const dt = Math.min(delta, 50) / 1000;
    for (const actor of this.actors) this.moveActor(actor, dt);
    this.updateAims();
    this.tutorial.update();

    if (this.state === 'play' && this.phase === 'ask' && !this.hintActor && this.time.now - this.askedAt > CONFIG.HINT_DELAY) {
      this.startHint(this.round[this.current]);
    }
  }

  private moveActor(actor: Actor, dt: number) {
    const S = CONFIG.SPEED;
    const { container, body } = actor;
    if (actor.movement === 'swing' && actor.state === 'down' && body.parentContainer === container) return;
    actor.t += dt;

    if (actor.movement === 'swing') {
      container.angle = S.swingAngle * Math.sin((2 * Math.PI * actor.t) / S.swingTime);
    }
    if (actor.state !== 'free') return;

    let bob = 0;
    let wobble = 0;
    switch (actor.movement) {
      case 'walkFall':
        this.updateTrip(actor, dt);
        if (actor.trip === 'none') {
          container.x += actor.dir * S.walk * dt;
          this.turnAtEdges(actor);
          bob = Math.abs(Math.sin(actor.t * 9)) * 14;
          wobble = Math.sin(actor.t * 9) * 4;
        }
        break;
      case 'bounce':
        wobble = this.updatePeek(actor, dt);
        break;
      case 'cannon': {
        if (actor.t < 0) {
          container.setVisible(false);
          return;
        }
        const cycle = S.cannonFlightTime + S.cannonPause;
        const shot = Math.floor(actor.t / cycle);
        if (shot !== actor.lastShot) {
          actor.lastShot = shot;
          this.cannonPuff();
        }
        const u = (actor.t % cycle) / S.cannonFlightTime;
        container.setVisible(u < 1);
        if (u >= 1) return;
        const from = this.muzzle();
        const { control: c, end } = CANNON_SHOT;
        const a = (1 - u) * (1 - u);
        const b = 2 * u * (1 - u);
        container.setPosition(a * from.x + b * c.x + u * u * end.x, a * from.y + b * c.y + u * u * end.y);
        container.setScale(Math.min(1, 0.3 + u * 6));
        const dx = 2 * (1 - u) * (c.x - from.x) + 2 * u * (end.x - c.x);
        const dy = 2 * (1 - u) * (c.y - from.y) + 2 * u * (end.y - c.y);
        wobble = PMath.RadToDeg(Math.atan2(dy, dx)) * 0.5;
        break;
      }
      case 'ball': {
        this.updateTrip(actor, dt);
        if (actor.trip === 'none') {
          const step = actor.dir * S.ball * dt;
          container.x += step;
          if (container.x < BALL.minX) actor.dir = 1;
          if (container.x > BALL.maxX) actor.dir = -1;
          container.x = PMath.Clamp(container.x, BALL.minX, BALL.maxX);
          if (actor.prop) actor.prop.angle += PMath.RadToDeg(step / (actor.prop.displayWidth / 2));
          bob = Math.abs(Math.sin(actor.t * 8)) * 6;
          wobble = Math.sin(actor.t * 3) * 6 - actor.dir * 4;
        }
        break;
      }
      case 'swing':
        break;
    }

    const shake = this.time.now < actor.shakeUntil ? Math.sin(actor.t * 70) * 12 : 0;
    const hint = this.hintActor === actor ? Math.sin(actor.t * 14) * 8 : 0;
    body.angle = wobble + actor.tripAngle + shake + hint;
    body.y = actor.baseY - bob;
    const turns = actor.movement === 'walkFall';
    const facing = turns ? actor.dir : 1;
    body.scaleX = Math.abs(body.scaleX) * facing;

    if (actor.movement === 'bounce') this.cropBelow(actor, PODIUM.cropY);
  }

  /** Uit het podium gluren (omhoog of opzij). */
  private updatePeek(actor: Actor, dt: number): number {
    const S = CONFIG.SPEED;
    actor.peekTimer -= dt;
    if (this.hintActor === actor && actor.peek === 'hidden') actor.peekTimer = Math.min(actor.peekTimer, S.peekHiddenHint);

    let out = 0;
    switch (actor.peek) {
      case 'hidden':
        if (actor.peekTimer <= 0) {
          actor.peek = 'out';
          actor.peekTimer = S.peekMove;
          actor.peekKind = (['up', 'left', 'right'] as const)[PMath.Between(0, 2)];
        }
        break;
      case 'out':
        out = PMath.Easing.Back.Out(1 - Math.max(actor.peekTimer, 0) / S.peekMove);
        if (actor.peekTimer <= 0) {
          actor.peek = 'hold';
          actor.peekTimer = S.peekHold;
        }
        break;
      case 'hold':
        out = 1;
        if (actor.peekTimer <= 0) {
          actor.peek = 'in';
          actor.peekTimer = S.peekMove;
        }
        break;
      case 'in':
        out = PMath.Easing.Quadratic.In(Math.max(actor.peekTimer, 0) / S.peekMove);
        if (actor.peekTimer <= 0) {
          actor.peek = 'hidden';
          actor.peekTimer = PMath.FloatBetween(...S.peekHidden);
        }
        break;
    }

    const side = actor.peekKind === 'left' ? -1 : actor.peekKind === 'right' ? 1 : 0;
    const feetY = side === 0 ? PODIUM.hiddenFeetY - PODIUM.up : PODIUM.sideFeetY;
    actor.container.setPosition(PODIUM.x + side * PODIUM.sideX * out, PMath.Linear(PODIUM.hiddenFeetY, feetY, out));
    const wiggle = actor.peek === 'hold' ? Math.sin(actor.t * 5) * 3 : 0;
    return side * PODIUM.sideLean * out + wiggle;
  }

  private cropBelow(actor: Actor, limitY: number) {
    const body = actor.body;
    if (!(body instanceof GameObjects.Image)) return;
    const feet = actor.container.y + body.y;
    const top = feet - body.displayHeight;
    const visible = PMath.Clamp(limitY - top, 0, body.displayHeight);
    body.setCrop(0, 0, body.frame.width, visible / body.scaleY);
  }

  private turnAtEdges(actor: Actor) {
    const c = actor.container;
    if (c.x < WALK_RANGE.min) {
      c.x = WALK_RANGE.min;
      actor.dir = 1;
    } else if (c.x > WALK_RANGE.max) {
      c.x = WALK_RANGE.max;
      actor.dir = -1;
    }
  }

  /** Af en toe struikelen en weer opstaan. */
  private updateTrip(actor: Actor, dt: number) {
    actor.tripTimer -= dt;
    const fallen = TRIP.angle * actor.dir;
    switch (actor.trip) {
      case 'none':
        if (actor.tripTimer <= 0) {
          actor.trip = 'falling';
          actor.tripTimer = TRIP.fallTime;
        }
        break;
      case 'falling':
        actor.tripAngle = fallen * PMath.Easing.Quadratic.In(1 - Math.max(actor.tripTimer, 0) / TRIP.fallTime);
        if (actor.tripTimer <= 0) {
          actor.trip = 'lying';
          actor.tripTimer = TRIP.lieTime;
        }
        break;
      case 'lying':
        actor.tripAngle = fallen;
        if (actor.tripTimer <= 0) {
          actor.trip = 'rising';
          actor.tripTimer = TRIP.riseTime;
        }
        break;
      case 'rising':
        actor.tripAngle = fallen * (Math.max(actor.tripTimer, 0) / TRIP.riseTime);
        if (actor.tripTimer <= 0) {
          actor.trip = 'none';
          actor.tripAngle = 0;
          actor.tripTimer = PMath.FloatBetween(...CONFIG.SPEED.fallEvery);
        }
        break;
    }
  }

  /** Hint: het juiste personage wiebelt. */
  private startHint(actor: Actor | undefined) {
    this.hintActor = actor;
  }

  private stopHint() {
    this.hintActor = undefined;
  }

  /** Raakt een ballon op (x, y) dit personage? */
  private aimsAtCharacter(player: Player) {
    if (this.state !== 'play' || this.phase !== 'ask') return false;
    if (player === 1 && inputManager.getMode() !== 'tilt') return false;
    const { x, y } = this.aimOf(player);
    return this.actors.some((actor) => this.isHit(actor, x, y));
  }

  private isHit(actor: Actor, x: number, y: number) {
    if (actor.state !== 'free' || !actor.container.visible) return false;
    const b = actor.body.getBounds();
    const p = CONFIG.HITBOX_PADDING;
    if (x < b.x - p || x > b.right + p || y < b.y - p || y > b.bottom + p) return false;
    if (actor.movement === 'bounce') {
      const podiumTop = PODIUM.y - PODIUM.height / 2 + 25;
      const inPodium = Math.abs(x - PODIUM.x) < PODIUM.width / 2 - 20 && y > podiumTop;
      if (inPodium || y > PODIUM.cropY) return false;
    }
    return true;
  }

  // Quotes

  private nextQuote() {
    if (this.state !== 'play') return;
    const actor = this.round[this.current];
    if (!actor) {
      this.showEnding();
      return;
    }

    this.phase = 'ask';
    this.stopHint();
    const sign = this.makeSign(actor.def);
    dropIn(this, sign, { distance: 500 });
    this.quoteSign = sign;
    this.askedAt = this.time.now + 700;
  }

  private makeSign(def: ComedyCharacter): Body {
    const { x, y, width } = QUOTE_SIGN;
    if (this.textures.exists(signKey(def))) {
      const sign = this.add.image(x, y, signKey(def)).setOrigin(0.5, 0).setDepth(DEPTH.sign);
      return sign.setScale(width / sign.width);
    }
    const h = 260;
    const board = this.add.graphics();
    board.fillStyle(0xffffff, 1).fillRoundedRect(-width / 2 - 8, 70, width + 16, h - 50, 16);
    board.fillStyle(0x7a4a2a, 1).fillRect(-18, 0, 36, 90).fillRoundedRect(-width / 2, 78, width, h - 66, 12);
    const label = this.add
      .text(0, 120, 'Wie zegt deze quote?', { fontFamily: SIGN_FONT, fontStyle: '700', fontSize: '28px', color: '#FFFFFF', resolution: RENDER_SCALE })
      .setOrigin(0.5);
    const quote = this.add
      .text(0, 185, `“ ${def.quote} ”`, {
        fontFamily: SIGN_FONT, fontStyle: '700', fontSize: '42px', color: '#FFFFFF', align: 'center',
        wordWrap: { width: width - 60 }, resolution: RENDER_SCALE,
      })
      .setOrigin(0.5);
    return this.add.container(x, y, [board, label, quote]).setDepth(DEPTH.sign);
  }

  private makeQuoteBubble(def: ComedyCharacter, x: number, y: number): Body {
    if (this.textures.exists(quoteKey(def))) {
      const bubble = this.add.image(x, y, quoteKey(def)).setDepth(DEPTH.bubble).setAngle(-2);
      return bubble.setScale(SPOTLIGHT.bubble.scale / RENDER_SCALE);
    }
    const w = SPOTLIGHT.bubble.width;
    const h = 220;
    const card = this.add.graphics();
    card.fillStyle(0xffffff, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 30);
    const quote = this.add
      .text(0, -22, def.quote, {
        fontFamily: FONT, fontStyle: '700', fontSize: '50px', color: '#0F3550', align: 'center',
        wordWrap: { width: w - 60 }, resolution: RENDER_SCALE,
      })
      .setOrigin(0.5);
    const name = this.add
      .text(0, 58, def.name, { fontFamily: FONT, fontSize: '28px', color: '#4FA3B8', resolution: RENDER_SCALE })
      .setOrigin(0.5);
    return this.add.container(x, y, [card, quote, name]).setDepth(DEPTH.bubble).setAngle(-2);
  }

  // Gooien

  private aimOf(player: Player) {
    const p = inputManager.getPlayerCursor(player);
    return { x: PMath.Clamp(p.x, 0, GAME_WIDTH), y: PMath.Clamp(p.y, 0, GAME_HEIGHT) };
  }

  private updateAims() {
    const playing = this.aiming && this.state !== 'ending' && this.state !== 'done';
    for (const player of [1, 2] as const) {
      const show = playing && (player === 2 || inputManager.getMode() === 'tilt') && !inputManager.cursorsHidden();
      const aim = this.aims[player];
      const label = this.aimLabels[player];
      aim.setVisible(show);
      label.setVisible(show);
      if (show) {
        const { x, y } = this.aimOf(player);
        aim.setPosition(x, y);
        const at = playerLabelOffset({ x, y }, AIM_LABEL_OFFSET);
        label.setPosition(x + at.x, y + at.y);
      }
    }
  }

  private throwBalloon(player: Player) {
    const now = this.time.now;
    if (now - this.lastThrow[player] < CONFIG.THROW_COOLDOWN) return;
    this.lastThrow[player] = now;

    let balloon = this.waiting[player];
    this.waiting[player] = undefined;
    if (balloon) {
      this.tweens.killTweensOf(balloon);
    } else {
      const y = this.state === 'tutorial' ? PRACTICE.launchY : LAUNCH[player].y;
      balloon = this.add.image(LAUNCH[player].x, y, this.balloonKey(player)).setDepth(DEPTH.balloon);
      balloon.setScale(LAUNCH_WIDTH / balloon.width);
    }
    if (this.state !== 'tutorial') this.reload(player, 150);

    const from = { x: balloon.x, y: balloon.y };
    const to = this.aimOf(player);
    const startScale = balloon.scale;
    const endScale = CONFIG.BALLOON_END_WIDTH / balloon.width;
    const spin = (player === 1 ? 1 : -1) * PMath.Between(180, 360);
    const flying = balloon;

    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: CONFIG.BALLOON_FLIGHT_TIME,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;
        flying.setPosition(
          PMath.Linear(from.x, to.x, t),
          PMath.Linear(from.y, to.y, t) - CONFIG.BALLOON_ARC_HEIGHT * 4 * t * (1 - t),
        );
        flying.setScale(PMath.Linear(startScale, endScale, t)).setAngle(spin * t);
      },
      onComplete: () => {
        flying.destroy();
        this.balloonLands(to.x, to.y, player);
      },
    });
  }

  private reload(player: Player, delay: number) {
    const { x, y } = LAUNCH[player];
    const balloon = this.add.image(x, y + 260, this.balloonKey(player)).setDepth(DEPTH.balloon);
    balloon.setScale(LAUNCH_WIDTH / balloon.width);
    this.tweens.add({
      targets: balloon,
      y,
      delay,
      duration: Math.max(CONFIG.THROW_COOLDOWN - delay, 150),
      ease: 'Back.Out',
      onComplete: () => {
        if (this.waiting[player] || this.state === 'ending' || this.state === 'done') balloon.destroy();
        else this.waiting[player] = balloon;
      },
    });
  }

  private balloonKey(player: Player) {
    return player === 1 && this.textures.exists('km-balloon-blue') ? 'km-balloon-blue' : 'km-balloon';
  }

  /** De ballon komt aan: spetter en kijken wat geraakt is. */
  private balloonLands(x: number, y: number, player: Player) {
    this.splash(x, y);
    if (this.state === 'tutorial') this.tutorial.hit(x, y, player);
    if (this.state !== 'play') return;

    const hits = this.phase === 'ask' ? this.actors.filter((actor) => this.isHit(actor, x, y)) : [];
    if (hits.length === 0) {
      const ball = this.actors.find((actor) => actor.movement === 'ball' && this.ballHit(actor, x, y));
      if (ball) this.popBall(ball);
      return;
    }

    const target = this.round[this.current];
    if (hits.includes(target)) this.rightHit(target, player);
    else this.wrongHit(hits.sort((a, b) => b.container.depth - a.container.depth)[0]);
  }

  private ballHit(actor: Actor, x: number, y: number) {
    const ball = actor.prop;
    if (!ball) return false;
    const center = { x: actor.container.x + ball.x, y: actor.container.y + ball.y };
    return Math.hypot(x - center.x, y - center.y) < (ball.displayWidth / 2) * 0.95 + CONFIG.HITBOX_PADDING / 2;
  }

  /** De bal knapt, het personage valt op de grond en loopt verder. */
  private popBall(actor: Actor) {
    const ball = actor.prop;
    if (!ball) return;
    actor.prop = undefined;
    const center = { x: actor.container.x + ball.x, y: actor.container.y + ball.y };

    this.tweens.add({
      targets: ball,
      scale: ball.scale * 1.25,
      alpha: 0,
      duration: 140,
      ease: 'Quad.Out',
      onComplete: () => ball.destroy(),
    });
    const puff = this.add.image(center.x, center.y, 'km-smoke').setDepth(DEPTH.effects).setAngle(PMath.Between(-20, 20));
    const puffScale = (BALL.width * 1.3) / puff.width;
    puff.setScale(puffScale * 0.4);
    this.tweens.add({ targets: puff, scale: puffScale, duration: 220, ease: 'Back.Out' });
    this.tweens.add({ targets: puff, alpha: 0, scale: puffScale * 1.15, delay: 450, duration: 500, onComplete: () => puff.destroy() });
    this.sound.play('km-pop-sound', { seek: POP_SOUND.seek, volume: POP_SOUND.volume });
    this.splash(center.x, center.y, false);

    if (actor.state !== 'free') return;

    const feetY = actor.container.y + actor.body.y;
    actor.container.y = feetY;
    actor.baseY = 0;
    actor.body.y = 0;
    actor.movement = 'walkFall';
    actor.trip = 'falling';
    actor.tripTimer = TRIP.fallTime;
    actor.container.x = PMath.Clamp(actor.container.x, WALK_RANGE.min, WALK_RANGE.max);
    this.tweens.add({ targets: actor.container, y: FLOOR_Y, duration: 550, ease: 'Bounce.Out' });
  }

  private bothPlayersNeeded() {
    return inputManager.getMode() === 'tilt';
  }

  /** Juiste personage geraakt. Met twee spelers moeten ze het allebei raken. */
  private rightHit(actor: Actor, player: Player) {
    if (!this.bothPlayersNeeded()) {
      this.correctHit(actor);
      return;
    }
    const now = this.time.now;
    const other: Player = player === 1 ? 2 : 1;
    const otherHit = actor.teamHits[other];
    if (otherHit !== undefined && now - otherHit <= CONFIG.TEAM_HIT_WINDOW) {
      this.correctHit(actor);
      return;
    }

    actor.teamHits[player] = now;
    actor.teamMarks[player]?.destroy();
    const mark = this.add.image(0, 0, this.balloonKey(player));
    mark.setScale(TEAM_MARK.width / mark.width);
    mark.setPosition((player === 1 ? -1 : 1) * TEAM_MARK.dx, actor.baseY - actor.def.height - mark.displayHeight / 2);
    actor.container.add(mark);
    popIn(this, mark);
    actor.teamMarks[player] = mark;

    this.time.delayedCall(CONFIG.TEAM_HIT_WINDOW, () => {
      if (actor.teamHits[player] !== now) return;
      delete actor.teamHits[player];
      this.removeTeamMark(actor, player);
    });
  }

  private removeTeamMark(actor: Actor, player: Player) {
    const mark = actor.teamMarks[player];
    delete actor.teamMarks[player];
    if (mark) this.tweens.add({ targets: mark, scale: 0, duration: 200, onComplete: () => mark.destroy() });
  }

  private splash(x: number, y: number, sound = true) {
    if (sound) this.sound.play('km-splash-sound', { seek: SPLASH_SOUND.seek, volume: SPLASH_SOUND.volume, rate: PMath.FloatBetween(0.9, 1.1) });
    const splash = this.add.image(x, y, 'km-splash').setDepth(DEPTH.effects).setAngle(PMath.Between(0, 360));
    const scale = 170 / splash.width;
    splash.setScale(scale * 0.3);
    this.tweens.add({ targets: splash, scale, duration: 160, ease: 'Back.Out' });
    this.tweens.add({ targets: splash, alpha: 0, delay: 450, duration: 450, onComplete: () => splash.destroy() });
  }

  /** Fout: "FOUT!" naast het personage. */
  private wrongHit(actor: Actor) {
    actor.shakeUntil = this.time.now + 500;
    const box = actor.body.getBounds();
    const side = box.centerX > GAME_WIDTH / 2 ? -1 : 1;
    const label = this.add.image(0, 0, 'label-fout-komedie').setDepth(DEPTH.text).setAngle(-side * 6);
    label.setScale(FOUT.width / label.width);
    label.setPosition(
      PMath.Clamp(box.centerX + side * box.width * 0.45, FOUT.width / 2 + 20, GAME_WIDTH - FOUT.width / 2 - 20),
      PMath.Clamp(box.y + box.height * 0.25, 120, GAME_HEIGHT - 120),
    );
    popIn(this, label);
    this.tweens.add({ targets: label, alpha: 0, delay: CONFIG.WRONG_TIME, duration: 250, onComplete: () => label.destroy() });
  }

  private correctHit(actor: Actor) {
    this.phase = 'reveal';
    this.stopHint();
    actor.state = 'down';
    this.current++;
    for (const player of [1, 2] as const) this.removeTeamMark(actor, player);
    this.time.delayedCall(CONFIG.SPLASH_BEFORE_SPOTLIGHT, () => this.spotlight(actor));
  }

  /** Juist: het personage komt groot in het midden met zijn quote. */
  private spotlight(actor: Actor) {
    const sign = this.quoteSign;
    this.quoteSign = undefined;
    if (sign) {
      this.tweens.killTweensOf(sign);
      this.tweens.add({ targets: sign, y: sign.y - 600, duration: 500, ease: 'Back.In', onComplete: () => sign.destroy() });
    }

    const dim = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000).setOrigin(0).setDepth(DEPTH.spotDim).setAlpha(0);
    this.tweens.add({ targets: dim, alpha: SPOTLIGHT.dim, duration: 300 });

    const box = actor.body.getBounds();
    const body = this.detachBody(actor, DEPTH.spotActor);
    const grow = Math.min(SPOTLIGHT.maxWidth / box.width, SPOTLIGHT.maxHeight / box.height);
    this.tweens.add({
      targets: body,
      x: SPOTLIGHT.x,
      y: SPOTLIGHT.y,
      angle: 0,
      scaleX: body.scaleX * grow,
      scaleY: body.scaleY * grow,
      duration: 500,
      ease: 'Back.Out',
    });

    const b = SPOTLIGHT.bubble;
    const bubble = this.makeQuoteBubble(actor.def, SPOTLIGHT.x + b.dx, SPOTLIGHT.y + b.dy);
    bubble.setDepth(DEPTH.spotBubble).setAngle(b.angle);
    popIn(this, bubble, { delay: 300 });
    this.playVoice(actor.def);

    this.time.delayedCall(CONFIG.REVEAL_TIME, () => {
      this.tweens.add({ targets: bubble, alpha: 0, scale: bubble.scale * 0.8, duration: 300, onComplete: () => bubble.destroy() });
      this.fallOut(body);
      this.tweens.add({ targets: dim, alpha: 0, delay: 300, duration: 400, onComplete: () => dim.destroy() });
    });
    this.time.delayedCall(CONFIG.REVEAL_TIME + CONFIG.NEXT_QUOTE_DELAY, () => this.nextQuote());
  }

  private playVoice(def: ComedyCharacter) {
    const key = audioKey(def);
    if (!this.cache.audio.exists(key)) return;
    const volume = def.audioVolume ?? 1;
    if (!def.audioPart) {
      this.sound.play(key, { volume });
      return;
    }
    const { start, end } = def.audioPart;
    const sound = this.sound.add(key);
    sound.addMarker({ name: 'part', start, duration: end - start, config: { volume } });
    sound.once('complete', () => sound.destroy());
    sound.play('part');
  }

  private detachBody(actor: Actor, depth: number): Body {
    const { body, container } = actor;
    if (body instanceof GameObjects.Image) body.setCrop();
    const box = body.getBounds();
    const angle = container.angle + body.angle;
    const scale = container.scale;
    container.remove(body);
    this.add.existing(body);
    if (body instanceof GameObjects.Image) body.setOrigin(0.5);
    body.setPosition(box.centerX, box.centerY).setAngle(angle).setDepth(depth);
    body.setScale(body.scaleX * scale, body.scaleY * scale);
    return body;
  }

  private fallOut(body: Body) {
    if (!this.sys.isActive()) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    this.tweens.add({ targets: body, y: body.y - 60, duration: 200, ease: 'Quad.Out' });
    this.tweens.add({ targets: body, x: body.x + side * 260, angle: body.angle + side * 200, duration: 900, ease: 'Sine.In' });
    this.tweens.add({
      targets: body,
      y: GAME_HEIGHT + Math.max(body.displayHeight, 400),
      delay: 200,
      duration: 750,
      ease: 'Quad.In',
      onComplete: () => body.destroy(),
    });
  }

  // Einde: het kanon schiet het boek af

  private showEnding() {
    this.state = 'ending';
    playEndSound(this);
    this.stopHint();
    for (const player of [1, 2] as const) {
      const balloon = this.waiting[player];
      this.waiting[player] = undefined;
      if (balloon) sinkOut(this, balloon, { distance: 400, onComplete: () => balloon.destroy() });
    }

    this.time.delayedCall(800, () => this.fireCannon());
  }

  private muzzle() {
    const height = this.cannon?.displayHeight ?? (CANNON.width * 508) / 533;
    return {
      x: CANNON.x + (CANNON.muzzle.x - 0.5) * CANNON.width,
      y: CANNON.y + (CANNON.muzzle.y - 0.5) * height,
    };
  }

  private cannonPuff() {
    const cannon = this.cannon;
    if (!cannon) return;
    this.tweens.add({ targets: cannon, x: { from: CANNON.x - 30, to: CANNON.x }, angle: { from: -6, to: 0 }, duration: 350, ease: 'Quad.Out' });
    this.sound.play('km-pop-sound', { seek: POP_SOUND.seek, volume: CANNON_SOUND_VOLUME });
    const muzzle = this.muzzle();
    const smoke = this.add.image(muzzle.x + 40, muzzle.y - 30, 'km-smoke').setDepth(DEPTH.effects);
    const smokeScale = 260 / smoke.width;
    smoke.setScale(smokeScale * 0.3);
    this.tweens.add({ targets: smoke, scale: smokeScale, duration: 250, ease: 'Back.Out' });
    this.tweens.add({ targets: smoke, alpha: 0, y: smoke.y - 80, delay: 500, duration: 700, onComplete: () => smoke.destroy() });
  }

  private fireCannon() {
    if (!this.cannon || !this.sys.isActive()) return;
    this.cannonPuff();
    const muzzle = this.muzzle();

    const book = this.add.image(muzzle.x, muzzle.y, 'km-book').setDepth(DEPTH.book);
    const flyScale = BOOK.flyWidth / book.width;
    book.setScale(flyScale);
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 1000,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;
        book.setPosition(PMath.Linear(muzzle.x, BOOK.x, t), PMath.Linear(muzzle.y, BOOK.y, t) - 520 * 4 * t * (1 - t));
        book.setAngle(720 * t);
      },
      onComplete: () => this.openBook(book),
    });
  }

  /** Boek gaat open met boekentips */
  private openBook(book: GameObjects.Image) {
    const overlay = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000).setOrigin(0).setDepth(DEPTH.overlay).setAlpha(0);
    this.tweens.add({ targets: overlay, alpha: 0.45, duration: 500 });

    const closedScale = BOOK.closedWidth / book.width;
    this.tweens.add({
      targets: book,
      scale: closedScale,
      angle: 0,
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
            book.destroy();
            void showBookPages(this, BOOK_PAGES, DEPTH.book);
            void addEndButton(this, DEPTH.book + 1, this.backButton);
            this.finish();
          },
        });
      },
    });
  }

  private finish() {
    this.state = 'done';
    this.pointers.show();
  }

  // Hulpfuncties (tekeningen die met code gemaakt worden)

  private makeQuoteSigns() {
    const { question, quotes } = TEXTS.komedie.quoteSign;
    return Promise.all(
      COMEDY_CHARACTERS.filter((def) => this.textures.exists(`${signKey(def)}-blank`) && quotes[def.id]).map((def) =>
        makeSignTexture(this, signKey(def), `${signKey(def)}-blank`, quoteSignText(question, quotes[def.id], 402)),
      ),
    );
  }

  private makeBlueBalloon(): Promise<void> {
    const source = this.cache.text.get('km-balloon-svg') as string | undefined;
    if (!source) return Promise.resolve();
    const svg = source
      .replace(/#D23636/gi, '#2F6FC0')
      .replace(/#E95656/gi, '#6FA8E8')
      .replace('width="259" height="281"', 'width="518" height="562"');
    return this.svgTexture('km-balloon-blue', svg);
  }

  private makePodium(): Promise<void> {
    const source = this.cache.text.get('km-podium-svg') as string | undefined;
    if (!source) return Promise.resolve();
    const svg = source.replace(
      'width="627" height="255" viewBox="0 0 627 255"',
      `width="${627 * RENDER_SCALE}" height="${PODIUM_SVG.height * RENDER_SCALE}" viewBox="0 0 627 ${PODIUM_SVG.height}"`,
    );
    return this.svgTexture('km-podium', svg);
  }

  private svgTexture(key: string, svg: string): Promise<void> {
    if (this.textures.exists(key)) return Promise.resolve();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const image = new Image();
    return new Promise((resolve) => {
      image.onload = () => {
        if (!this.textures.exists(key)) this.textures.addImage(key, image);
        URL.revokeObjectURL(url);
        resolve();
      };
      image.onerror = () => resolve();
      image.src = url;
    });
  }
}

const charKey = (def: ComedyCharacter) => `km-char-${def.id}`;
const signKey = (def: ComedyCharacter) => `km-sign-${def.id}`;
const quoteKey = (def: ComedyCharacter) => `km-quote-${def.id}`;
const audioKey = (def: ComedyCharacter) => `km-audio-${def.id}`;

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
