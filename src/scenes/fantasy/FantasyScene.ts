/*
 * De Fantasie-game: speler 1 kaatst de aanvallen van de heks terug met de paraplu,
 * speler 2 doet spreuken met de toverstaf.
 * Verloop: titel -> uitleg en oefenen (fantasyTutorial.ts) -> aftellen -> spel -> boek.
 */

import { GameTitle } from '../../shared/gameTitle';
import { addBackButton, pressBackButtonIfTouched, runCountdown } from '../../shared/minigameShared';
import { GameObjects, Input, Math as PMath, Scene, type Time, type Tweens } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE, setupCamera } from '../../config';
import { inputManager } from '../../input/InputManager';
import { popIn, riseIn } from '../../shared/puppet';
import { playEndSound, playMusic, preloadEndSound, preloadMusic } from '../../shared/music';
import { addEndButton, preloadBookPages, showBookPages } from '../../shared/bookRecommendations';
import { playGameSound, preloadGameSounds } from '../../shared/sounds';
import { addPlayerLabel, playerLabelOffset } from '../../shared/playerLabel';
import { hideWhileCalibrating, PlayerPointers } from '../../shared/playerPointers';
import {
  burst,
  HEART_KEY,
  makeFantasyTextures,
  poof,
  SPARK_KEY,
  sparkle,
  splash,
  umbrellaShielding,
  wandCasting,
} from './fantasyEffects';
import {
  PATH,
  TITLE_LETTER_ANGLES,
  PROP_SPOTS,
  TITLE,
  BOOK,
  BOOK_PAGES,
  WITCH_END,
  WITCH,
  WITCH_PHASES,
  WITCH_POSE_FILES,
  type WitchPose,
  WITCH_FEET_OFFSET,
  witchKey,
  WITCH_POSE_TIME,
  DAMAGE,
  HEAL_ON_MISS,
  HEALTH_BAR,
  PLAYER_PROPS,
  WAND_TIP,
  ATTACK,
  SPELL_AREA,
  SPELL,
  PLAYER_COLOR,
  SPELL_COLOR,
  QUOTE,
  PATRONUS,
  PATRONUS_KEY,
  PEN_SWORD,
  DEPTH,
} from './fantasyConfig';
import { SOUND } from './fantasySounds';
import { FantasyTutorial, INTRO_SIGN, type TutorialHost, type TutorialOptions } from './fantasyTutorial';
import { placeShape, resample, SPELLS, SpellTrace, type Point, type SpellDef } from './fantasySpells';
import { preloadTutorial, TUTORIAL_FONT } from '../../shared/tutorialSteps';
import { introSignText, makeSignTexture } from '../../shared/signText';
import { TEXTS } from '../../shared/texts';
import { ButtonHint, preloadButtonHint } from '../../shared/buttonHint';
import { makeQuoteCard } from '../../shared/quoteCard';

type State = 'title' | 'titleReady' | 'intro' | 'tutorial' | 'busy' | 'playing' | 'done';
type AttackKind = 'monkey' | 'potion';

interface Attack {
  kind: AttackKind;
  sprite: GameObjects.Image;
  marker: GameObjects.Graphics;
  tween?: Tweens.Tween;
}

interface ActiveSpell {
  def: SpellDef;
  trace: SpellTrace;
  view: GameObjects.Container;
  traced: GameObjects.Graphics;
  start: GameObjects.Arc;
  lock: GameObjects.Text;
  local: { x: number; y: number }[];
}

const TUTORIAL_OPTIONS: TutorialOptions = {
  depth: { backdrop: DEPTH.backdrop, card: DEPTH.card, practice: DEPTH.practice },
  blockRadius: ATTACK.blockRadius,
  closeAfterBounce: ATTACK.closeAfterBounce,
  dotSpacing: SPELL.dotSpacing,
  hitRadius: SPELL.practiceHitRadius,
};

export class FantasyScene extends Scene {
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
      textKey: 'fantasy-title',
      at: TITLE,
      letterDepth: DEPTH.card,
      prepare: () =>
        Promise.all([
          makeSignTexture(this, INTRO_SIGN.key, `${INTRO_SIGN.key}-blank`, introSignText(TEXTS.fantasie.introSign, { x: 421, y: 376 })),
          makeQuoteCard(this, QUOTE.key, { quote: [], source: '' }, {
            angle: QUOTE.angle,
            paper: { width: 735, height: 213 },
            picture: { width: QUOTE.svgWidth, height: QUOTE.svgHeight },
          }),
        ]),
      props: [
        {
          key: 'fantasy-umbrella-open',
          side: 'left',
          title: PROP_SPOTS.title.umbrella,
          intro: PROP_SPOTS.intro.umbrella,
          depth: DEPTH.introProp,
          idle: (umbrella) => umbrellaShielding(this, umbrella),
          onLeave: (umbrella) => umbrella.setTexture('fantasy-umbrella-closed'),
        },
        {
          key: 'fantasy-wand',
          side: 'right',
          title: PROP_SPOTS.title.wand,
          intro: PROP_SPOTS.intro.wand,
          depth: DEPTH.introProp,
          idle: (wand) => wandCasting(this, wand),
        },
      ],
    },
  );
  private tutorial = new FantasyTutorial(this, this.tutorialHost(), TUTORIAL_OPTIONS);
  private pointers!: PlayerPointers;
  private backButton?: GameObjects.Image;
  private closedBook?: GameObjects.Image;
  private closedBookScale = 1;
  private bookSparkles?: Time.TimerEvent;

  private umbrellaClosed!: GameObjects.Image;
  private umbrellaOpen!: GameObjects.Image;
  private umbrellaBadge!: GameObjects.Image;
  private wand!: GameObjects.Image;
  private wandBadge!: GameObjects.Image;
  private isUmbrellaOpen = false;
  /** Waar de paraplu en de punt van de toverstaf zijn. */
  private umbrellaAt = { x: 0, y: 0 };
  private wandAt = { x: 0, y: 0 };

  private witch!: GameObjects.Image;
  private witchHealth = WITCH.health;
  /** Huidige fase in WITCH_PHASES (vanaf 0). */
  private witchPhase = 0;
  private witchPose: WitchPose = 'idle';
  /** Telt houdingen, zodat een oude timer een nieuwere houding niet wist. */
  private poseId = 0;
  private healthBar!: GameObjects.Container;
  private healthFill!: GameObjects.Graphics;
  private healthShown = 1;
  private healthTween?: Tweens.Tween;
  private attack?: Attack;
  private spell?: ActiveSpell;
  private lastSpell?: SpellDef;

  constructor() {
    super('FantasyScene');
  }

  preload() {
    preloadGameSounds(this, SOUND, PATH);
    const svg = (key: string, file: string) => this.load.svg(key, PATH + file, { scale: RENDER_SCALE });

    this.load.image('fantasy-background-intro', PATH + 'background/fantasyBackground.png');
    this.load.svg('fantasy-background', PATH + 'background/background.svg', {
      width: GAME_WIDTH * RENDER_SCALE,
      height: GAME_HEIGHT * RENDER_SCALE,
    });
    WITCH_PHASES.forEach((_, phase) => {
      const nr = `0${phase + 1}`;
      for (const [pose, name] of Object.entries(WITCH_POSE_FILES)) {
        svg(witchKey(phase, pose as WitchPose), `characters/witch-poses/phase${nr}/heks-${name}-fase${nr}.svg`);
      }
    });
    svg('fantasy-monkey', 'spells/monkey.svg');
    svg('fantasy-potion', 'spells/potion1.svg');
    this.load.text('fantasy-title', PATH + 'background/fantasie.svg');
    svg('fantasy-wand', 'controllers/wand.svg');
    svg('fantasy-umbrella-open', 'controllers/umbrellaOpen.svg');
    svg('fantasy-umbrella-closed', 'controllers/umbrella-closed.svg');
    svg(`${INTRO_SIGN.key}-blank`, INTRO_SIGN.file);
    preloadTutorial(this);
    preloadButtonHint(this);
    svg(PATRONUS_KEY, 'spells/hert.svg');
    svg(PEN_SWORD.penKey, 'spells/pen.svg');
    svg(PEN_SWORD.swordKey, 'spells/sword.svg');
    this.load.svg(BOOK.closedKey, BOOK.closedFile, {
      width: (BOOK.closedHeight * RENDER_SCALE * BOOK.fileWidth) / BOOK.fileHeight,
      height: BOOK.closedHeight * RENDER_SCALE,
    });
    preloadBookPages(this, BOOK_PAGES);
    this.load.image('fantasy-back', 'assets/general/back-button.png');
    PlayerPointers.preload(this);
    preloadMusic(this, 'fantasy');
    preloadEndSound(this);
  }

  create() {
    setupCamera(this);
    playMusic(this, 'tutorial');
    this.cameras.main.setBackgroundColor('#03314E');
    this.cameras.main.fadeIn(600, 0, 0, 0);
    this.input.enabled = true;
    inputManager.startRecenter(this);

    this.state = 'title';
    this.title.reset();
    this.tutorial.reset();
    this.isUmbrellaOpen = false;
    this.witchHealth = WITCH.health;
    this.poseId = 0;
    this.attack = undefined;
    this.spell = undefined;
    this.lastSpell = undefined;
    this.closedBook = undefined;
    this.bookSparkles = undefined;
    makeFantasyTextures(this, HEALTH_BAR.heartSize);

    this.add
      .image(0, 0, 'fantasy-background-intro')
      .setOrigin(0)
      .setDisplaySize(GAME_WIDTH, GAME_HEIGHT)
      .setDepth(DEPTH.background);

    inputManager.setSplit(this);
    this.pointers = new PlayerPointers(this);
    this.pointers.show();

    this.addBackButton();

    new ButtonHint(this, 1, () => this.state === 'playing' && !!this.attack && !this.isUmbrellaOpen);

    this.input.on('pointerup', this.pressButton, this);
    inputManager.on('select', this.onPlayer1Button, this);
    this.events.once('shutdown', () => {
      this.input.off('pointerup', this.pressButton, this);
      inputManager.off('select', this.onPlayer1Button, this);
      this.input.setDefaultCursor('default');
      this.removeGameplayInput();
    });

    void this.title.show();
  }

  // Wat de knop doet (titel: verder, spel: paraplu open/dicht)

  private pressButton() {
    if (this.state === 'titleReady' && !inputManager.cursorsHidden()) this.title.leave();
  }

  private onPlayer1Button({ player }: { player?: number }) {
    const playing = this.state === 'playing' || this.state === 'tutorial';
    if (playing && pressBackButtonIfTouched(this, this.backButton, player === 1 ? this.shownUmbrella() : this.wand)) return;
    if (player !== 1) return;
    if (playing) this.toggleUmbrella();
    else this.pressButton();
  }

  private shownUmbrella() {
    return this.isUmbrellaOpen ? this.umbrellaOpen : this.umbrellaClosed;
  }

  private addBackButton() {
    this.backButton = addBackButton(this, { key: 'fantasy-back', depth: DEPTH.backButton });
  }

  // Van uitleg naar spel: oefenen en aftellen

  private tutorialHost(): TutorialHost {
    return {
      inState: (state) => this.state === state,
      setState: (state) => {
        this.state = state;
      },
      startTutorial: () => this.startTutorial(),
      startGame: () => this.startGame(),
      umbrella: () => ({ at: this.umbrellaAt, isOpen: this.isUmbrellaOpen, openImage: this.umbrellaOpen }),
      toggleUmbrella: () => this.toggleUmbrella(),
      drawLandingCircle: (x, y, scale) => this.drawLandingCircle(x, y, scale),
      drawSpellDots: (local) => this.drawSpellDots(local),
      drawTraced: (traced, start, local, reached) => this.drawTraced(traced, start, local, reached),
      burst: (x, y) => this.burst(x, y),
    };
  }

  private startTutorial() {
    this.state = 'tutorial';
    inputManager.setHalves(this);

    const { first: umbrella, second: wand } = this.title.takeProps();
    const wandHeight = PROP_SPOTS.intro.wand.height;
    const wandWidth = wand ? (wandHeight * wand.width) / wand.height : 0;
    const wandCenter = { x: wand?.x ?? PROP_SPOTS.intro.wand.x, y: wand?.y ?? PROP_SPOTS.intro.wand.y };
    this.createPlayers(
      { x: umbrella?.x ?? PROP_SPOTS.intro.umbrella.x, y: umbrella?.y ?? PROP_SPOTS.intro.umbrella.y },
      {
        x: wandCenter.x + (WAND_TIP.x - 0.5) * wandWidth,
        y: wandCenter.y + (WAND_TIP.y - 0.5) * wandHeight,
      },
    );
    for (const prop of [umbrella, wand]) {
      if (!prop) continue;
      this.tweens.killTweensOf(prop);
      prop.destroy();
    }

    this.tutorial.startPractice();
  }

  private startGame() {
    this.state = 'busy';
    inputManager.setHalves(null);

    this.tutorial.dismiss();

    const room = this.add
      .image(0, 0, 'fantasy-background')
      .setOrigin(0)
      .setDisplaySize(GAME_WIDTH, GAME_HEIGHT)
      .setDepth(DEPTH.background)
      .setAlpha(0);
    this.tweens.add({ targets: room, alpha: 1, duration: 700, delay: 300 });
    if (this.isUmbrellaOpen) this.toggleUmbrella();
    for (const [prop, scale] of [
      [this.umbrellaClosed, PLAYER_PROPS.umbrella.closedHeight / this.umbrellaClosed.height],
      [this.umbrellaOpen, PLAYER_PROPS.umbrella.openWidth / this.umbrellaOpen.width],
      [this.wand, PLAYER_PROPS.wand.height / this.wand.height],
    ] as const) {
      this.tweens.killTweensOf(prop);
      this.tweens.add({ targets: prop, scale, duration: 500, ease: 'Sine.InOut' });
    }

    this.time.delayedCall(700, () => this.countdown(() => {
      playMusic(this, 'fantasy');
      this.buildPlayfield();
      this.state = 'playing';
    }));
  }

  private countdown(then: () => void) {
    runCountdown(this, { y: 600, depth: DEPTH.card, angles: TITLE_LETTER_ANGLES }, then);
  }

  // De heks, haar levens en de spelers klaarzetten

  private buildPlayfield() {
    this.witch = this.add
      .image(WITCH.x, WITCH.bottomY, witchKey(0, 'idle'))
      .setScale(WITCH.scale / RENDER_SCALE)
      .setDepth(DEPTH.witch);
    this.witchPhase = 0;
    this.witchPose = 'idle';
    this.showWitchPose('idle');
    riseIn(this, this.witch, { distance: 900, overshoot: false });
    this.witchHealth = WITCH.health;
    this.buildHealthBar();

    this.time.delayedCall(SPELL.firstDelay, () => this.showNextSpell());
    this.time.delayedCall(ATTACK.firstDelay, () => this.witchAttack());
  }

  /** Vanaf nu zijn de paraplu (speler 1) en de toverstaf (speler 2) de cursors. */
  private createPlayers(umbrellaAt: Point, wandAt: Point) {
    this.umbrellaOpen = this.add.image(umbrellaAt.x, umbrellaAt.y, 'fantasy-umbrella-open').setOrigin(0.5, 0.33).setDepth(DEPTH.players);
    this.umbrellaOpen.setScale(PLAYER_PROPS.umbrella.openWidth / this.umbrellaOpen.width);
    this.umbrellaClosed = this.add.image(umbrellaAt.x, umbrellaAt.y, 'fantasy-umbrella-closed').setDepth(DEPTH.players);
    this.umbrellaClosed.setScale(PROP_SPOTS.intro.umbrella.height / this.umbrellaClosed.height);
    this.umbrellaBadge = addPlayerLabel(this, 'label-p1').setDepth(DEPTH.players);
    this.isUmbrellaOpen = false;
    this.umbrellaOpen.setVisible(false);
    this.moveUmbrella(umbrellaAt);

    this.wand = this.add.image(wandAt.x, wandAt.y, 'fantasy-wand').setOrigin(WAND_TIP.x, WAND_TIP.y).setDepth(DEPTH.players);
    this.wand.setScale(PROP_SPOTS.intro.wand.height / this.wand.height);
    this.wandBadge = addPlayerLabel(this, 'label-p2').setDepth(DEPTH.players);
    this.wandAt = { ...wandAt };
    hideWhileCalibrating(this.umbrellaOpen, this.umbrellaClosed, this.umbrellaBadge, this.wand, this.wandBadge);
    this.placeWand(wandAt.x, wandAt.y);

    for (const prop of [this.umbrellaOpen, this.umbrellaClosed, this.wand, this.umbrellaBadge, this.wandBadge]) {
      popIn(this, prop, { duration: 350 });
    }

    this.pointers.hide();
    this.input.setDefaultCursor('none');
    inputManager.on('cursormove', this.moveUmbrella, this);
    this.input.on('pointermove', this.moveWand, this);
    inputManager.setKeyboardCursor(umbrellaAt);
  }

  private removeGameplayInput() {
    inputManager.off('cursormove', this.moveUmbrella, this);
    this.input.off('pointermove', this.moveWand, this);
  }

  private positionBadge(badge: GameObjects.Image, prop: Point, offset: Point, flippedX?: number) {
    const at = playerLabelOffset(prop, offset, flippedX);
    badge.setPosition(prop.x + at.x, prop.y + at.y);
  }

  // Speler 1: de paraplu

  private moveUmbrella({ x, y }: { x: number; y: number }) {
    this.umbrellaAt = { x, y };
    this.umbrellaOpen.setPosition(x, y);
    this.umbrellaClosed.setPosition(x, y);
    this.positionUmbrellaBadge();
    this.tutorial.checkUmbrella();
  }

  private toggleUmbrella() {
    this.isUmbrellaOpen = !this.isUmbrellaOpen;
    this.umbrellaClosed.setVisible(!this.isUmbrellaOpen);
    this.umbrellaOpen.setVisible(this.isUmbrellaOpen);
    this.positionUmbrellaBadge();
    this.updateSpellLock();
    this.tutorial.checkUmbrella();
    const shown = this.isUmbrellaOpen ? this.umbrellaOpen : this.umbrellaClosed;
    const scale = shown.scale;
    this.tweens.add({ targets: shown, scale: { from: scale * 0.8, to: scale }, duration: 220, ease: 'Back.Out' });
  }

  private positionUmbrellaBadge() {
    const { badge, openBadgeY } = PLAYER_PROPS.umbrella;
    this.positionBadge(this.umbrellaBadge, this.umbrellaAt, { x: badge.x, y: this.isUmbrellaOpen ? openBadgeY : badge.y });
  }

  // Speler 2: de toverstaf en de spreuken

  private moveWand(pointer: Input.Pointer) {
    const from = this.wandAt;
    const to = { x: pointer.worldX, y: pointer.worldY };
    this.wandAt = to;
    this.placeWand(to.x, to.y);
    this.tutorial.trace(from, to);
    this.traceSpell(from, to);
  }

  private placeWand(x: number, y: number) {
    this.wand.setPosition(x, y);
    this.positionBadge(this.wandBadge, { x, y }, PLAYER_PROPS.wand.badge, -136);
  }

  /** Nieuwe spreuk tonen */
  private showNextSpell() {
    if (this.state !== 'playing' || this.spell) return;
    const options = SPELLS.filter((spell) => spell !== this.lastSpell);
    const spell = options[PMath.Between(0, options.length - 1)];
    this.lastSpell = spell;

    const local = resample(placeShape(spell.shape, 0, 0, SPELL_AREA.size), SPELL.dotSpacing);

    const backdrop = this.add.circle(0, 0, SPELL_AREA.size * SPELL_AREA.backdrop, 0x03314e, 0.75);
    const quote = this.makeQuoteCard(spell);
    const quoteHeight = (QUOTE.svgHeight * QUOTE.width) / QUOTE.svgWidth;
    quote.setPosition(QUOTE.x, -SPELL_AREA.size * SPELL_AREA.backdrop - quoteHeight / 2 + QUOTE.overlap);
    const { dots: dotsGraphics, traced, start } = this.drawSpellDots(local);

    const lock = this.add
      .text(0, 0, TEXTS.fantasie.wait, {
        fontFamily: TUTORIAL_FONT,
        fontStyle: '700',
        fontSize: '38px',
        color: '#FFFFFF',
        align: 'center',
        resolution: RENDER_SCALE,
      })
      .setOrigin(0.5);

    const view = this.add
      .container(SPELL_AREA.x, SPELL_AREA.y, [backdrop, quote, dotsGraphics, traced, start, lock])
      .setDepth(DEPTH.spell);
    const trace = new SpellTrace(
      local.map((d) => ({ x: d.x + SPELL_AREA.x, y: d.y + SPELL_AREA.y })),
      SPELL.hitRadius,
      SPELL.lookAhead,
      SPELL.strayRadius,
    );
    this.spell = { def: spell, trace, view, traced, start, local, lock };
    popIn(this, view);
    this.updateSpellLock();
  }

  /** Kijken of de toverstaf de puntjes volgt */
  private traceSpell(from: { x: number; y: number }, to: { x: number; y: number }) {
    const spell = this.spell;
    if (!spell || this.state !== 'playing' || this.isUmbrellaOpen || !spell.trace.feed(from, to)) return;

    this.drawTraced(spell.traced, spell.start, spell.local, spell.trace.reached);
    if (spell.trace.done) this.castSpell();
  }

  /** Paraplu open = speler 2 moet wachten, zodat de spelers om de beurt gaan. */
  private updateSpellLock() {
    const spell = this.spell;
    if (!spell) return;
    const locked = this.isUmbrellaOpen;
    if (locked) spell.trace.pause();
    spell.lock.setVisible(locked);
    for (const part of spell.view.list) {
      if (part === spell.lock || part === spell.start) continue;
      (part as GameObjects.Image).setAlpha(locked ? 0.3 : 1);
    }
    spell.start.setVisible(!locked && spell.trace.reached === 0);
  }

  private makeQuoteCard(spell: SpellDef): GameObjects.Container {
    const scale = QUOTE.width / QUOTE.svgWidth;
    const card = this.add.image(0, 0, QUOTE.key).setScale(scale / RENDER_SCALE);
    const at = (p: { x: number; y: number }) => ({
      x: (p.x - QUOTE.svgWidth / 2) * scale,
      y: (p.y - QUOTE.svgHeight / 2) * scale,
    });
    const lines = spell.name.split('\n').length;
    const words = this.add
      .text(0, 0, spell.name, {
        fontFamily: 'Oswald',
        fontStyle: '700',
        fontSize: lines >= 3 ? '30px' : lines === 2 ? '36px' : '44px',
        color: '#03314E',
        align: 'center',
        lineSpacing: -2,
        resolution: RENDER_SCALE,
      })
      .setOrigin(0.5);
    const source = this.add
      .text(0, 0, spell.source, {
        fontFamily: 'Oswald',
        fontStyle: '600',
        fontSize: '22px',
        color: '#63A4AF',
        resolution: RENDER_SCALE,
      })
      .setOrigin(0.5);
    const middle = at(QUOTE.text);
    const turn = (QUOTE.angle * Math.PI) / 180;
    const along = (d: number) => ({ x: middle.x - Math.sin(turn) * d, y: middle.y + Math.cos(turn) * d });
    const gap = 6;
    const total = words.height + gap + source.height;
    const wordsAt = along(-total / 2 + words.height / 2);
    const sourceAt = along(total / 2 - source.height / 2);
    words.setPosition(wordsAt.x, wordsAt.y).setAngle(QUOTE.angle);
    source.setPosition(sourceAt.x, sourceAt.y).setAngle(QUOTE.angle);

    return this.add.container(0, 0, [card, words, source]);
  }

  private drawSpellDots(local: Point[]) {
    const dots = this.add.graphics();
    local.forEach((d) => dots.fillStyle(0xffffff, 1).fillCircle(d.x, d.y, 7));
    this.drawArrowHead(dots, local[local.length - 2], local[local.length - 1]);
    const traced = this.add.graphics();
    const start = this.add.circle(local[0].x, local[0].y, 26, SPELL_COLOR, 0.9);
    this.tweens.add({ targets: start, scale: { from: 0.8, to: 1.3 }, alpha: { from: 1, to: 0.5 }, duration: 600, yoyo: true, repeat: -1 });
    return { dots, traced, start };
  }

  private drawTraced(traced: GameObjects.Graphics, start: GameObjects.Arc, local: Point[], reached: number) {
    const done = local.slice(0, reached);
    traced.clear();
    start.setVisible(done.length === 0);
    if (done.length === 0) return;
    traced.lineStyle(16, SPELL_COLOR, 1);
    if (done.length > 1) {
      traced.beginPath().moveTo(done[0].x, done[0].y);
      done.slice(1).forEach((d) => traced.lineTo(d.x, d.y));
      traced.strokePath();
    }
    traced.fillStyle(SPELL_COLOR, 1).fillCircle(done[done.length - 1].x, done[done.length - 1].y, 14);
  }

  private drawArrowHead(g: GameObjects.Graphics, from: { x: number; y: number }, to: { x: number; y: number }) {
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const size = 30;
    const point = (a: number, r: number) => ({ x: to.x + Math.cos(angle + a) * r, y: to.y + Math.sin(angle + a) * r });
    const tip = point(0, size * 0.6);
    const left = point(Math.PI * 0.8, size);
    const right = point(-Math.PI * 0.8, size);
    g.fillStyle(0xffffff, 0.9).fillTriangle(tip.x, tip.y, left.x, left.y, right.x, right.y);
  }

  /** Spreuk gelukt: op de heks afvuren */
  private castSpell() {
    const spell = this.spell;
    if (!spell) return;
    this.spell = undefined;
    this.tweens.add({ targets: spell.view, alpha: 0, scale: 1.15, duration: 350, onComplete: () => spell.view.destroy() });

    const from = { x: this.wandAt.x, y: this.wandAt.y };
    const target = this.witchChest();
    if (spell.def.effect === 'star') playGameSound(this, SOUND, 'expelliarmus');
    else if (spell.def.effect === 'deer') playGameSound(this, SOUND, 'expectoPatronum');
    const onHit = () => {
      this.burst(target.x, target.y);
      this.damageWitch(DAMAGE.spell);
      this.time.delayedCall(SPELL.nextDelay, () => this.showNextSpell());
    };

    if (spell.def.effect === 'deer') {
      this.patronus(from, target, onHit);
    } else if (spell.def.effect === 'sword') {
      this.penToSword(from, target, onHit);
    } else if (spell.def.effect === 'potion') {
      const potion = this.add.image(from.x, from.y, 'fantasy-potion').setDepth(DEPTH.projectile);
      potion.setScale(110 / potion.height);
      this.flyArc(potion, from, target, 260, 750, () => {
        potion.destroy();
        playGameSound(this, SOUND, 'potion');
        this.splash(target.x, target.y, 0xe84b4b);
        onHit();
      });
    } else {
      const star = this.add.image(from.x, from.y, SPARK_KEY).setDepth(DEPTH.projectile).setScale(1.4 / RENDER_SCALE);
      this.tweens.add({ targets: star, angle: 360, duration: 500, repeat: -1 });
      const trail = this.time.addEvent({ delay: 35, loop: true, callback: () => this.sparkle(star.x, star.y) });
      this.tweens.add({
        targets: star,
        x: target.x,
        y: target.y,
        duration: 600,
        ease: 'Quad.In',
        onComplete: () => {
          trail.remove();
          star.destroy();
          onHit();
        },
      });
    }
  }

  private patronus(from: { x: number; y: number }, target: { x: number; y: number }, onHit: () => void) {
    const deer = this.add
      .image(from.x, from.y - 80, PATRONUS_KEY)
      .setDepth(DEPTH.projectile)
      .setAlpha(0)
      .setScale(0.2 / RENDER_SCALE);
    const scale = PATRONUS.size / (deer.width / RENDER_SCALE) / RENDER_SCALE;
    this.tweens.add({ targets: deer, alpha: PATRONUS.alpha, scale, duration: 450, ease: 'Back.Out' });
    const trail = this.time.addEvent({ delay: 45, loop: true, callback: () => this.sparkle(deer.x, deer.y + 60) });
    this.tweens.add({
      targets: deer,
      x: target.x,
      y: target.y,
      delay: 350,
      duration: PATRONUS.runTime,
      ease: 'Sine.InOut',
      onComplete: () => {
        trail.remove();
        onHit();
        this.tweens.add({ targets: deer, alpha: 0, scale: scale * 1.4, duration: 400, onComplete: () => deer.destroy() });
      },
    });
  }

  private penToSword(from: { x: number; y: number }, target: { x: number; y: number }, onHit: () => void) {
    const ps = PEN_SWORD;
    const item = this.add.image(from.x, from.y, ps.penKey).setDepth(DEPTH.projectile);
    const penScale = ps.penSize / item.height;
    item.setScale(penScale);
    let sword = false;
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ps.flyTime,
      ease: 'Sine.InOut',
      onUpdate: (t) => {
        const p = t.getValue() ?? 0;
        item.x = from.x + (target.x - from.x) * p;
        item.y = from.y + (target.y - from.y) * p - Math.sin(p * Math.PI) * ps.arc;
        item.angle = p * 360 * ps.spins;
        if (!sword && p >= ps.changeAt) {
          sword = true;
          playGameSound(this, SOUND, 'sword');
          this.burst(item.x, item.y);
          item.setTexture(ps.swordKey);
          const swordScale = ps.swordSize / item.height;
          item.setScale(swordScale * 0.6);
          this.tweens.add({ targets: item, scale: swordScale, duration: 250, ease: 'Back.Out' });
        }
      },
      onComplete: () => {
        item.destroy();
        onHit();
      },
    });
  }

  // De heks

  private witchChest() {
    return { x: WITCH.x, y: WITCH.bottomY - 430 };
  }

  private buildHealthBar() {
    const bar = HEALTH_BAR;
    const frame = this.add
      .graphics()
      .fillStyle(0xd23636, 1)
      .fillRoundedRect(bar.x - bar.border, bar.y - bar.height / 2 - bar.border, bar.width + bar.border * 2, bar.height + bar.border * 2, (bar.height + bar.border * 2) / 2)
      .fillStyle(0x03314e, 1)
      .fillRoundedRect(bar.x, bar.y - bar.height / 2, bar.width, bar.height, bar.height / 2);
    this.healthFill = this.add.graphics();
    const heart = this.add.image(bar.x - 10, bar.y, HEART_KEY).setScale(1 / RENDER_SCALE);
    this.healthBar = this.add.container(0, 0, [frame, this.healthFill, heart]).setDepth(DEPTH.hud);
    this.healthShown = 1;
    this.healthTween = undefined;
    this.drawHealth(1);
    this.healthBar.setAlpha(0);
    this.tweens.add({ targets: this.healthBar, alpha: 1, duration: 400, delay: 300 });
  }

  private drawHealth(fraction: number) {
    const bar = HEALTH_BAR;
    const width = Math.max(0, bar.width * fraction);
    this.healthFill.clear();
    if (width <= 0) return;
    this.healthFill
      .fillStyle(0xa8e4f0, 1)
      .fillRoundedRect(bar.x, bar.y - bar.height / 2, Math.max(width, bar.height), bar.height, bar.height / 2);
  }

  private slideHealthBar() {
    this.healthTween?.remove();
    this.healthTween = this.tweens.addCounter({
      from: this.healthShown,
      to: this.witchHealth / WITCH.health,
      duration: 400,
      ease: 'Cubic.Out',
      onUpdate: (t) => {
        this.healthShown = t.getValue() ?? 0;
        this.drawHealth(this.healthShown);
      },
    });
  }

  private healWitch(amount: number) {
    if (this.state !== 'playing' || this.witchHealth >= WITCH.health) return;
    this.witchHealth = Math.min(WITCH.health, this.witchHealth + amount);
    this.slideHealthBar();
    this.updateWitchPhase();
    this.showWitchPose(this.witchPose);
    this.witch.setTint(0xa8f0a0);
    this.time.delayedCall(350, () => this.witch.clearTint());
    const chest = this.witchChest();
    for (let i = 0; i < 6; i++) {
      this.time.delayedCall(i * 70, () => this.sparkle(chest.x + PMath.Between(-120, 120), chest.y + PMath.Between(-150, 150)));
    }
  }

  private damageWitch(amount: number) {
    if (this.state !== 'playing') return;
    this.witchHealth = Math.max(0, this.witchHealth - amount);
    this.slideHealthBar();

    this.setWitchPose('hit', WITCH_POSE_TIME.hit);
    this.witch.setTint(0xff9999);
    this.time.delayedCall(200, () => this.witch.clearTint());
    this.tweens.add({ targets: this.witch, x: { from: WITCH.x - 14, to: WITCH.x }, duration: 300, ease: 'Elastic.Out' });

    if (this.witchHealth <= 0) this.winGame();
  }

  private setWitchPose(pose: WitchPose, time?: number) {
    if (pose !== 'hit') this.updateWitchPhase();
    this.showWitchPose(pose);
    const id = ++this.poseId;
    if (time) {
      this.time.delayedCall(time, () => {
        if (this.poseId === id && this.state === 'playing') this.setWitchPose('idle');
      });
    }
  }

  /** Minder levens = verdere fase. Geneest ze, dan gaat ze een fase terug. */
  private updateWitchPhase() {
    const lost = 1 - this.witchHealth / WITCH.health;
    this.witchPhase = PMath.Clamp(Math.floor(lost * WITCH_PHASES.length), 0, WITCH_PHASES.length - 1);
  }

  private showWitchPose(pose: WitchPose) {
    this.witchPose = pose;
    this.witch.setTexture(witchKey(this.witchPhase, pose));
    const feet = WITCH_PHASES[this.witchPhase][pose];
    this.witch.setOrigin((feet - WITCH_FEET_OFFSET) / (this.witch.width / RENDER_SCALE), 1);
  }

  /** De heks valt aan (aap of drankje) */
  private witchAttack() {
    if (this.state !== 'playing') return;

    this.setWitchPose('windUp');
    this.time.delayedCall(450, () => {
      if (this.state !== 'playing') return;
      this.setWitchPose('attack', WITCH_POSE_TIME.attack);

      const kind: AttackKind = Math.random() < 0.5 ? 'monkey' : 'potion';
      const side = Math.random() < 0.5 ? -1 : 1;
      const from = { x: WITCH.x + side * 190, y: WITCH.bottomY - 720 };
      const area = ATTACK.targetArea;
      const target = {
        x: PMath.Between(area.x, area.x + area.width),
        y: PMath.Between(area.y, area.y + area.height),
      };
      this.launchAttack(kind, from, target);
    });
  }

  private launchAttack(kind: AttackKind, from: { x: number; y: number }, target: { x: number; y: number }) {
    const marker = this.drawLandingCircle(target.x, target.y).setDepth(DEPTH.marker);

    const key = kind === 'monkey' ? 'fantasy-monkey' : 'fantasy-potion';
    if (kind === 'monkey') playGameSound(this, SOUND, 'monkey');
    const sprite = this.add.image(from.x, from.y, key).setDepth(DEPTH.projectile);
    const size = kind === 'monkey' ? ATTACK.monkeySize : ATTACK.potionSize;
    const fullScale = size / Math.max(sprite.width, sprite.height);
    // Meteen klein maken, anders flitst de afbeelding even op ware grootte.
    sprite.setScale(fullScale * 0.45);
    if (kind === 'monkey') sprite.setFlipX(target.x > from.x);

    const attack: Attack = { kind, sprite, marker, tween: undefined };
    this.attack = attack;

    attack.tween = this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ATTACK.flyTime,
      ease: 'Sine.In',
      onUpdate: (t) => {
        const p = t.getValue() ?? 0;
        sprite.x = from.x + (target.x - from.x) * p;
        sprite.y = from.y + (target.y - from.y) * p - Math.sin(p * Math.PI) * 160;
        const flap = kind === 'monkey' ? 1 + Math.sin(p * 40) * 0.08 : 1;
        sprite.setScale(fullScale * (0.45 + 0.55 * p), fullScale * (0.45 + 0.55 * p) * flap);
        if (kind === 'potion') sprite.angle = p * 540;
      },
      onComplete: () => {
        if (this.umbrellaBlocks(target.x, target.y)) this.bounceBack(attack);
        else this.attackLands(attack);
      },
    });
  }

  private drawLandingCircle(x: number, y: number, size = 1.05): GameObjects.Graphics {
    const [w, h] = [286 * size, 117 * size];
    const circle = this.add
      .graphics()
      .setPosition(x, y)
      .fillStyle(PLAYER_COLOR.p1, 0.45)
      .fillEllipse(0, 0, w, h)
      .lineStyle(16, 0xffffff, 1)
      .strokeEllipse(0, 0, w, h)
      .lineStyle(8, PLAYER_COLOR.p1, 1)
      .strokeEllipse(0, 0, w, h);
    this.tweens.add({ targets: circle, scale: { from: 0.85, to: 1.1 }, duration: 400, yoyo: true, repeat: -1 });
    return circle;
  }

  private umbrellaBlocks(x: number, y: number) {
    return this.isUmbrellaOpen && PMath.Distance.Between(x, y, this.umbrellaAt.x, this.umbrellaAt.y) < ATTACK.blockRadius;
  }

  /** Aanval gevangen: terugkaatsen */
  private bounceBack(attack: Attack) {
    playGameSound(this, SOUND, 'bounce');
    attack.tween?.remove();
    attack.marker.destroy();

    this.tweens.add({ targets: this.umbrellaOpen, angle: { from: -12, to: 0 }, duration: 500, ease: 'Elastic.Out' });
    this.time.delayedCall(ATTACK.closeAfterBounce, () => {
      if (this.state === 'playing' && this.isUmbrellaOpen) this.toggleUmbrella();
    });

    const target = this.witchChest();
    const sprite = attack.sprite;
    this.flyArc(sprite, { x: sprite.x, y: sprite.y }, target, 200, 650, () => {
      sprite.destroy();
      if (attack.kind === 'potion') {
        playGameSound(this, SOUND, 'potion');
        this.splash(target.x, target.y, 0x7bd44b);
      } else {
        this.burst(target.x, target.y);
      }
      this.damageWitch(DAMAGE.bounce);
      this.endAttack(attack);
    });
    this.tweens.add({ targets: sprite, angle: sprite.angle + 720, scale: sprite.scaleX * 0.7, duration: 650 });
  }

  /** Aanval gemist: de heks krijgt levens terug */
  private attackLands(attack: Attack) {
    attack.marker.destroy();
    const { sprite } = attack;
    this.cameras.main.shake(250, 0.004);
    if (attack.kind === 'potion') {
      playGameSound(this, SOUND, 'potion');
      this.splash(sprite.x, sprite.y, 0x7bd44b);
      sprite.destroy();
    } else {
      const away = sprite.flipX ? GAME_WIDTH + 300 : -300;
      this.tweens.add({ targets: sprite, x: away, y: sprite.y - 400, duration: 900, ease: 'Quad.In', onComplete: () => sprite.destroy() });
    }
    this.healWitch(HEAL_ON_MISS);
    this.endAttack(attack);
  }

  private endAttack(attack: Attack) {
    if (this.attack === attack) this.attack = undefined;
    this.time.delayedCall(PMath.Between(ATTACK.minPause, ATTACK.maxPause), () => this.witchAttack());
  }

  // Gewonnen: de heks verdwijnt en het boek verschijnt

  private winGame() {
    this.state = 'busy';
    playEndSound(this);

    if (this.attack) {
      this.attack.tween?.remove();
      this.attack.marker.destroy();
      this.attack.sprite.destroy();
      this.attack = undefined;
    }
    if (this.spell) {
      this.spell.view.destroy();
      this.spell = undefined;
    }
    this.removeGameplayInput();

    this.showWitchPose('hit');
    this.tweens.add({ targets: this.healthBar, alpha: 0, duration: 400 });

    this.time.delayedCall(WITCH_END.holdTime, () => {
      const chest = this.witchChest();
      playGameSound(this, SOUND, 'zoef');
      this.poof(chest.x, chest.y, () => this.showBook());
      this.time.delayedCall(250, () => {
        this.tweens.killTweensOf(this.witch);
        this.witch.setVisible(false);
      });
    });

    this.time.delayedCall(WITCH_END.holdTime + 500, () => {
      for (const prop of [this.umbrellaOpen, this.umbrellaClosed, this.wand, this.umbrellaBadge, this.wandBadge]) {
        this.tweens.add({ targets: prop, alpha: 0, duration: 300 });
      }
      this.pointers.show();
    });
  }

  private showBook() {
    const chest = this.witchChest();
    const closed = this.add.image(chest.x, chest.y, BOOK.closedKey).setDepth(DEPTH.smoke - 0.5);
    const scale = BOOK.closedHeight / closed.height;

    closed.setScale(0);
    this.tweens.add({ targets: closed, scale, duration: 600, ease: 'Back.Out' });
    this.tweens.add({ targets: closed, angle: { from: -12, to: 0 }, duration: 1200, ease: 'Elastic.Out' });
    this.tweens.add({ targets: closed, y: chest.y - 20, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut', delay: 600 });
    this.burst(chest.x, chest.y);
    this.bookSparkles = this.time.addEvent({
      delay: 90,
      loop: true,
      callback: () => this.sparkle(closed.x + PMath.Between(-150, 150), closed.y + PMath.Between(-180, 180)),
    });
    this.closedBook = closed;
    this.closedBookScale = scale;

    this.time.delayedCall(BOOK.openDelay, () => this.openBook());
  }

  /** Boek gaat open met boekentips */
  private openBook() {
    this.state = 'done';
    this.bookSparkles?.remove();
    const closed = this.closedBook;
    if (closed) {
      this.tweens.killTweensOf(closed);
      this.tweens.add({ targets: closed, alpha: 0, scale: this.closedBookScale * 1.2, duration: 400 });
    }

    const overlay = this.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000)
      .setOrigin(0)
      .setDepth(DEPTH.book - 1)
      .setAlpha(0);
    this.tweens.add({ targets: overlay, alpha: 0.5, duration: 400 });

    void showBookPages(this, BOOK_PAGES, DEPTH.book + 1);
    void addEndButton(this, DEPTH.book + 2, this.backButton);

    this.backButton?.setDepth(DEPTH.book + 2);
  }

  // Effecten (fantasyEffects.ts)

  private burst(x: number, y: number) {
    burst(this, x, y, DEPTH.projectile);
  }

  private sparkle(x: number, y: number) {
    sparkle(this, x, y, DEPTH.projectile);
  }

  private splash(x: number, y: number, color: number) {
    splash(this, x, y, color, DEPTH.projectile);
  }

  private poof(x: number, y: number, onDissolve: () => void) {
    poof(this, x, y, { depth: DEPTH.smoke, starDepth: DEPTH.projectile, cloudTime: WITCH_END.cloudTime, onDissolve });
  }

  private flyArc(
    target: GameObjects.Image,
    from: { x: number; y: number },
    to: { x: number; y: number },
    height: number,
    duration: number,
    onComplete: () => void,
  ) {
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration,
      ease: 'Sine.InOut',
      onUpdate: (t) => {
        const p = t.getValue() ?? 0;
        target.x = from.x + (to.x - from.x) * p;
        target.y = from.y + (to.y - from.y) * p - Math.sin(p * Math.PI) * height;
      },
      onComplete,
    });
  }
}
