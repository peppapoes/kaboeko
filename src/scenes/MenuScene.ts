/*
 * Het hoofdmenu: titelscherm -> controllers kalibreren -> een genre (boek) kiezen,
 * dat de bijbehorende game start.
 */

import { playSound, preloadSounds } from '../shared/sounds';
import { GameObjects, type Input, Scene, Time, Tweens } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE, setupCamera } from '../config';
import { dropIn, popIn, riseIn, stopSway, sway, swing } from '../shared/puppet';
import { inputManager } from '../input/InputManager';
import { addHandImage, PlayerPointers } from '../shared/playerPointers';
import { loadSvgParts } from '../shared/svgParts';
import { addPressButtonText, preloadPressButtonIcons } from '../shared/ui';
import { playMusic, preloadMusic } from '../shared/music';
import { genreNameText, genreSignText, makeSignTexture, type BookName } from '../shared/signText';
import { TEXTS } from '../shared/texts';

const PATH = 'assets/menu/';
const GENRE_PATH = 'keuzescherm/';

const DESIGN = GAME_WIDTH / 2160;

const CALIBRATION_FADE = 400;

const BACKGROUND_FADE = 1200;

const TITLE = { x: GAME_WIDTH / 2, y: 320, scale: 0.87 };
const TITLE_BOOK = { x: 1648, y: 800, scale: 0.87 };
const TITLE_RIBBON = { x: 288, y: 450, scale: 0.87 };
const BOOK_DRAWING = { width: 251, height: 257 };
const RIBBON_DRAWING = { width: 96 };
const PRESS_TEXT = { x: GAME_WIDTH / 2, y: 940 };

/** Niemand doet iets: na zo lang terug naar de titel (ms). */
const IDLE_TIME = 30_000;

const HOVER_COOLDOWN = 700;

interface Genre {
  key: string;
  book: BookName;
  label: string;
  file: string;
  scene?: string;
  x: number;
  holeY: number;
  svgStringX: number;
  svgHoleY: number;
  svgBookX: number;
  svgBookY: number;
}

const genre = (book: BookName, label: string, scene: string, svgStringX: number, svgHoleY: number, svgBookX: number, svgBookY: number): Genre => ({
  key: `menu-genre-${book}`,
  book,
  label,
  file: `${GENRE_PATH}${book}-boek.svg`,
  scene,
  x: 0,
  holeY: 0,
  svgStringX,
  svgHoleY,
  svgBookX,
  svgBookY,
});

const GENRE_SLOTS = [
  { x: 240, y: 645 },
  { x: 660, y: 1045 },
  { x: 1080, y: 745 },
  { x: 1500, y: 1045 },
  { x: 1920, y: 645 },
];

const GENRES: Genre[] = [
  genre('humor', TEXTS.komedie.genreName, 'KomedieScene', 193.5, 1050, 215, 1185),
  genre('geschiedenis', TEXTS.geschiedenis.genreName, 'GeschiedenisScene', 244.5, 1033, 219, 1170),
  genre('avontuur', TEXTS.avontuur.genreName, 'AdventureScene', 233.5, 1040, 213, 1180),
  genre('detective', TEXTS.detective.genreName, 'DetectiveScene', 200.5, 1007, 217, 1185),
  genre('fantasie', TEXTS.fantasie.genreName, 'FantasyScene', 251.5, 1015, 226, 1175),
];

const genreTop = (g: Genre) => (g.holeY - g.svgHoleY) * DESIGN;

const BOOK_SWAY = 0.6;
const HOVER_SWING = 1.4;
const CHOOSE_SWING = 6;

const HOVER_GROW = 1.05;

const CHOICE_HAND = { height: 130, dx: 50, aboveCenter: 230 };

const GENRE_SIGN = { x: 1082.5, topY: -120 };

const DEPTH = { background: 0, content: 5, paper: 10, sign: 11 };

type State = 'title' | 'titleReady' | 'busy' | 'genres';

export class MenuScene extends Scene {
  private state: State = 'title';
  private titleObjects: GameObjects.GameObject[] = [];
  private genreBooks: GameObjects.Image[] = [];
  private genreSign?: GameObjects.Image;
  private lightBackground!: GameObjects.Image;
  private idleTimer?: Time.TimerEvent;
  private pointers!: PlayerPointers;
  private choice: Partial<Record<1 | 2, Genre>> = {};
  private choiceHands: Partial<Record<1 | 2, GameObjects.Container>> = {};

  constructor() {
    super('MenuScene');
  }

  preload() {
    const svg = (key: string, file: string, size: { width: number; height: number } | { scale: number }) =>
      this.load.svg(key, PATH + file, size);

    svg('menu-background', `${GENRE_PATH}achtergrond-keuzescherm.svg`, { width: 3840, height: 2560 });
    svg('menu-background-light', `${GENRE_PATH}achtergrond-intro.svg`, { width: 3840, height: 2560 });
    svg('menu-paper-top', 'paper-top.svg', { width: 3840, height: Math.round((3840 * 141) / 2160) });
    svg('menu-paper-bottom', 'paper-bottom.svg', { width: 3840, height: Math.round((3840 * 138) / 2160) });
    svg('menu-book', 'book.svg', { scale: RENDER_SCALE });
    svg('menu-ribbon', 'lint.svg', { scale: RENDER_SCALE });
    svg('menu-genre-sign-blank', `${GENRE_PATH}bord.svg`, { scale: RENDER_SCALE });
    GENRES.forEach((genre) => svg(`${genre.key}-blank`, genre.file, { scale: RENDER_SCALE }));
    this.load.text('menu-title', 'assets/general/kaboeko.svg');
    preloadPressButtonIcons(this);
    PlayerPointers.preload(this);
    preloadSounds(this);
    preloadMusic(this, 'menu');
    preloadMusic(this, 'tutorial');
  }

  create(data: { skipTitle?: boolean }) {
    setupCamera(this);
    playMusic(this, 'menu');
    this.cameras.main.fadeIn(600, 0, 0, 0);
    this.titleObjects = [];
    this.genreBooks = [];
    this.genreSign = undefined;
    this.idleTimer = undefined;
    this.choice = {};
    this.choiceHands = {};
    this.pointers = new PlayerPointers(this);
    this.pointers.show();
    inputManager.setSplit(this);

    const background = (key: string) =>
      this.add.image(0, 0, key).setOrigin(0).setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setDepth(DEPTH.background);
    background('menu-background');
    this.lightBackground = background('menu-background-light').setAlpha(data?.skipTitle ? 0 : 1);
    this.addPaperEdges();

    this.input.on('pointerup', this.pressButton, this);
    this.input.on('pointermove', this.onActivity, this);
    this.input.on('pointerdown', this.onActivity, this);
    inputManager.on('cursormove', this.onActivity, this);
    inputManager.on('select', this.onActivity, this);
    this.events.once('shutdown', () => {
      this.input.off('pointerup', this.pressButton, this);
      this.input.off('pointermove', this.onActivity, this);
      this.input.off('pointerdown', this.onActivity, this);
      inputManager.off('cursormove', this.onActivity, this);
      inputManager.off('select', this.onActivity, this);
    });

    if (data?.skipTitle) this.showGenres();
    else this.showTitle();
  }

  /** Wat de knop doet */
  private pressButton() {
    if (this.state !== 'titleReady') return;
    this.state = 'busy';
    playSound(this, 'click');
    // Eerst kalibreren (controllers in de houders), dan de genres.
    inputManager.startRecenter(this, { pause: false });
    if (!inputManager.cursorsHidden()) {
      this.leaveTitle();
      return;
    }
    this.time.delayedCall(CALIBRATION_FADE, () => this.clearTitle());
    inputManager.whenCalibrated(this, () => {
      this.clearTitle();
      this.showGenres();
    });
  }

  private addPaperEdges() {
    const top = this.add.image(0, 0, 'menu-paper-top').setOrigin(0, 0);
    const bottom = this.add.image(0, GAME_HEIGHT, 'menu-paper-bottom').setOrigin(0, 1);
    for (const paper of [top, bottom]) {
      paper.setScale(GAME_WIDTH / paper.width).setDepth(DEPTH.paper);
    }
  }

  private fadeBackground(to: 'light' | 'dark') {
    this.tweens.killTweensOf(this.lightBackground);
    this.tweens.add({
      targets: this.lightBackground,
      alpha: to === 'light' ? 1 : 0,
      duration: BACKGROUND_FADE,
      ease: 'Sine.InOut',
    });
  }

  // Titelscherm

  private async showTitle() {
    this.state = 'title';

    const title = await loadSvgParts(this, this.cache.text.get('menu-title'), 'menu-title', RENDER_SCALE);
    if (!this.sys.isActive() || this.state !== 'title') return;

    title.parts.forEach((part, i) => {
      const letter = this.add
        .image(TITLE.x + (part.x - title.width / 2) * TITLE.scale, TITLE.y + part.y * TITLE.scale, part.key)
        .setScale(TITLE.scale / RENDER_SCALE)
        .setDepth(DEPTH.content);
      dropIn(this, letter, { delay: 100 + i * 70, distance: 900 });
      this.titleObjects.push(letter);
    });

    const done = 100 + title.parts.length * 70;

    const ribbon = this.add.image(TITLE_RIBBON.x, TITLE_RIBBON.y, 'menu-ribbon');
    ribbon
      .setOrigin(Math.min(0.5, (RIBBON_DRAWING.width / 2) * (RENDER_SCALE / ribbon.width)), 0)
      .setScale(TITLE_RIBBON.scale / RENDER_SCALE)
      .setDepth(DEPTH.content);
    dropIn(this, ribbon, { delay: done, distance: 700, onComplete: () => sway(this, ribbon, 6, 1600) });

    const book = this.add.image(TITLE_BOOK.x, TITLE_BOOK.y, 'menu-book');
    book
      .setOrigin(
        Math.min(0.5, (BOOK_DRAWING.width / 2) * (RENDER_SCALE / book.width)),
        Math.min(0.5, (BOOK_DRAWING.height / 2) * (RENDER_SCALE / book.height)),
      )
      .setScale(TITLE_BOOK.scale / RENDER_SCALE)
      .setDepth(DEPTH.content);
    riseIn(this, book, {
      delay: done + 150,
      onComplete: () => {
        sway(this, book, 4, 1800);
        this.tweens.add({ targets: book, y: book.y - 12, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      },
    });

    this.titleObjects.push(ribbon, book);
    addPressButtonText(this, PRESS_TEXT.x, PRESS_TEXT.y, { depth: DEPTH.content, delay: done + 600 }).then((press) => {
      if (!press) return;
      if (this.state === 'title' || this.state === 'titleReady') this.titleObjects.push(press);
      else press.destroy();
    });
    this.time.delayedCall(done + 400, () => {
      if (this.state === 'title') this.state = 'titleReady';
    });
  }

  private leaveTitle() {
    this.state = 'busy';
    this.fadeBackground('dark');

    const objects = this.titleObjects;
    this.titleObjects = [];
    this.tweens.killTweensOf(objects);
    this.tweens.add({
      targets: objects,
      alpha: 0,
      duration: 500,
      onComplete: () => objects.forEach((o) => o.destroy()),
    });
    this.showGenres();
  }

  private clearTitle() {
    const objects = this.titleObjects;
    this.titleObjects = [];
    this.tweens.killTweensOf(objects);
    objects.forEach((o) => o.destroy());
    this.tweens.killTweensOf(this.lightBackground);
    this.lightBackground.setAlpha(0);
  }

  // Genres

  private showGenres() {
    this.state = 'busy';

    // De boeken hangen elke keer in een andere volgorde.
    const slots = [...GENRE_SLOTS];
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    const placed = GENRES.map((g, i) => ({
      ...g,
      x: slots[i].x - (g.svgBookX - g.svgStringX),
      holeY: slots[i].y - (g.svgBookY - g.svgHoleY),
    }));

    placed.forEach((genre, i) => {
      const image = this.add.image(0, 0, `${genre.key}-blank`).setDepth(DEPTH.content);
      const svgWidth = image.width / RENDER_SCALE;
      image
        .setOrigin(genre.svgStringX / svgWidth, 0)
        .setScale(DESIGN / RENDER_SCALE)
        .setPosition(genre.x * DESIGN, genreTop(genre))
        .setAlpha(0);

      dropIn(this, image, { delay: 100 + i * 90, distance: 400, gentle: true });
      this.tweens.add({ targets: image, alpha: 1, delay: 100 + i * 90, duration: 400 });

      image
        .setInteractive({ pixelPerfect: true })
        .on('pointerover', () => this.hoverBook(image, genre, true))
        .on('pointerout', () => this.hoverBook(image, genre, false))
        .on('pointerup', (pointer: Input.Pointer) => this.clickBook(genre, image, pointer.id === 99 ? 1 : 2));
      this.genreBooks.push(image);
      void makeSignTexture(this, genre.key, `${genre.key}-blank`, genreNameText(genre.book, genre.label)).then(() => {
        if (image.active) image.setTexture(genre.key);
      });
    });

    const sign = this.add
      .image(GENRE_SIGN.x * DESIGN, GENRE_SIGN.topY * DESIGN, 'menu-genre-sign-blank')
      .setOrigin(0.5, 0)
      .setScale(DESIGN / RENDER_SCALE)
      .setRotation(0.03)
      .setDepth(DEPTH.sign);
    sign.y -= 500;
    this.tweens.add({ targets: sign, y: GENRE_SIGN.topY * DESIGN, delay: 400, duration: 900, ease: 'Cubic.Out' });
    this.genreSign = sign;
    void makeSignTexture(this, 'menu-genre-sign', 'menu-genre-sign-blank', genreSignText(TEXTS.menu.genreSign)).then(() => {
      if (sign.active) sign.setTexture('menu-genre-sign');
    });

    this.time.delayedCall(700, () => {
      this.state = 'genres';
      this.restartIdleTimer();
    });
  }

  private hoverBook(image: GameObjects.Image, genre: Genre, over: boolean) {
    if (this.state !== 'genres') return;

    const grow = over ? HOVER_GROW : 1;
    const now = this.time.now;
    const react = over && now - ((image.getData('hoveredAt') as number | undefined) ?? -Infinity) >= HOVER_COOLDOWN;
    if (react) image.setData('hoveredAt', now);
    const baseY = genreTop(genre);
    const bookCenter = genre.svgBookY * DESIGN;
    (image.getData('hoverTween') as Tweens.Tween | undefined)?.remove();
    image.setData(
      'hoverTween',
      this.tweens.add({
        targets: image,
        scale: (DESIGN / RENDER_SCALE) * grow,
        y: baseY - (grow - 1) * bookCenter,
        duration: 220,
        ease: 'Sine.Out',
        onComplete: react ? () => playSound(this, 'bookOpen') : undefined,
      }),
    );

    if (!react) return;
    swing(this, image, HOVER_SWING, BOOK_SWAY);
  }

  private restartIdleTimer() {
    this.idleTimer?.remove();
    this.idleTimer = this.time.delayedCall(IDLE_TIME, () => {
      if (this.state === 'genres') this.backToTitle();
    });
  }

  private onActivity() {
    if (this.state === 'genres') this.restartIdleTimer();
  }

  private backToTitle() {
    this.state = 'busy';
    this.idleTimer?.remove();
    this.clearChoices();

    this.fadeBackground('light');

    const books = this.genreBooks;
    this.genreBooks = [];
    books.forEach((book, i) => {
      stopSway(book);
      this.tweens.killTweensOf(book);
      this.tweens.add({
        targets: book,
        y: book.y - 1400,
        delay: i * 80,
        duration: 700,
        ease: 'Back.In',
        onComplete: () => book.destroy(),
      });
    });
    const sign = this.genreSign;
    this.genreSign = undefined;
    if (sign) {
      this.tweens.killTweensOf(sign);
      this.tweens.add({ targets: sign, y: sign.y - 700, duration: 600, ease: 'Back.In', onComplete: () => sign.destroy() });
    }

    this.time.delayedCall(900, () => this.showTitle());
  }

  /** Klik op een boek: met twee spelers moeten ze hetzelfde boek kiezen. */
  private clickBook(genre: Genre, image: GameObjects.Image, player: 1 | 2) {
    if (this.state !== 'genres') return;
    playSound(this, 'click');
    if (inputManager.getMode() !== 'tilt') {
      this.chooseGenre(genre, image);
      return;
    }

    swing(this, image, HOVER_SWING * 2, BOOK_SWAY);
    this.setChoice(player, genre);
    const other = player === 1 ? 2 : 1;
    if (this.choice[other] !== genre) return;
    this.time.delayedCall(250, () => {
      if (this.state !== 'genres') return;
      this.clearChoices();
      this.chooseGenre(genre, image);
    });
  }

  private setChoice(player: 1 | 2, genre: Genre) {
    if (this.choice[player] === genre) return;
    this.choice[player] = genre;
    this.choiceHands[player]?.destroy();

    const x = genre.x * DESIGN + (player === 1 ? -1 : 1) * CHOICE_HAND.dx;
    const y = genreTop(genre) + genre.svgBookY * DESIGN - CHOICE_HAND.aboveCenter;
    const hand = addHandImage(this, player, x, y, CHOICE_HAND.height, 180).setDepth(DEPTH.sign + 1);
    popIn(this, hand);
    this.tweens.add({ targets: hand, y: hand.y + 12, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.choiceHands[player] = hand;
  }

  private clearChoices() {
    this.choice = {};
    for (const hand of Object.values(this.choiceHands)) {
      this.tweens.killTweensOf(hand);
      this.tweens.add({ targets: hand, scale: 0, duration: 200, onComplete: () => hand.destroy() });
    }
    this.choiceHands = {};
  }

  private chooseGenre(genre: Genre, image: GameObjects.Image) {
    if (this.state !== 'genres') return;

    if (!genre.scene) {
      swing(this, image, CHOOSE_SWING, BOOK_SWAY);
      return;
    }

    this.state = 'busy';
    this.idleTimer?.remove();
    inputManager.setSplit(null);
    const scene = genre.scene;
    playMusic(this, 'tutorial');
    swing(this, image, CHOOSE_SWING, BOOK_SWAY);
    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(scene));
  }
}
