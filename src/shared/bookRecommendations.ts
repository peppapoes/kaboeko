import type { GameObjects, Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE } from '../config';
import { inputManager } from '../input/InputManager';
import { playSound, preloadSounds } from './sounds';
import { TEXTS } from './texts';

/*
 * The open book at the end of every minigame: four book recommendations, with
 * the stamp you can collect at Boektopia. Every game only gives its own texts
 * and covers (see BOOK_PAGES in the scene).
 *
 * All positions are game pixels, measured from the middle of the screen
 * (= the middle of the book).
 */

export interface RecommendedBook {
  /** Texture key of the cover (loaded by preloadBookPages). */
  key: string;
  file: string;
  title: string;
  /** Left out when empty or missing. */
  author?: string;
  text: string;
  /** Age shown in the little circle on the cover, e.g. '8+'. */
  age: string;
}

export interface BookPages {
  /** Big title top left, e.g. "Missie geslaagd, tovenaars!". */
  title: string;
  /** Small text below the title (may contain \n). */
  subtitle: string;
  /** The genre in "krijg jouw <genre>-stempel!". */
  stamp: string;
  /** Exactly four: top left, top right, bottom left, bottom right. */
  books: RecommendedBook[];
  /** The game's own open book drawing; the general one when left out. */
  book?: OpenBook;
}

/**
 * An open book drawing. All drawings use the same book shape at the same spot
 * (that of book-open.svg); some have extra bits around it (tabs, notes), so the
 * file can be bigger. offsetX/offsetY: where book-open.svg's top left is in this file.
 */
export interface OpenBook {
  file: string;
  fileWidth: number;
  fileHeight: number;
  offsetX?: number;
  offsetY?: number;
}

/** The general open book (drawing), for games without their own. */
const DEFAULT_BOOK: OpenBook = { file: 'assets/general/book-open.svg', fileWidth: 2086, fileHeight: 1427 };
/** How wide book-open.svg is on screen; the background stays visible around it. */
const BOOK_WIDTH = 1720;
const BOOK_SCALE = BOOK_WIDTH / DEFAULT_BOOK.fileWidth;
/** Every drawing gets its own texture key (they are all called book-open.svg). */
const bookKey = (book: OpenBook) => `book-open:${book.file}`;

const COLOR = { text: '#03314E', author: '#6E5A52', red: '#D23636', redNumber: 0xd23636 };
const FONT = 'Oswald';
const TEXT_FONT = 'Andika';

/** The texts and the stamp, at the top of the pages. */
const HEADER = {
  title: { x: -650, y: -450, fontSize: 56 },
  subtitle: { x: -650, y: -395, fontSize: 21, lineSpacing: 5 },
  stamp: { x: 335, y: -420, radius: 56, dashes: 16, fontSize: 17 },
  stampText: { x: 425, y: -458, fontSize: 21, lineSpacing: 4 },
};

/**
 * The four books: where the middle of each cover is, how big a cover may be, and
 * where the text column next to it starts and how wide it is.
 */
const BOOKS = {
  spots: [
    { x: -490, y: -120, angle: -2 },
    { x: 190, y: -125, angle: 2 },
    { x: -492, y: 268, angle: 1.5 },
    { x: 188, y: 268, angle: -1.5 },
  ],
  cover: { width: 225, height: 305 },
  /** White border around a cover. */
  border: 11,
  /** The text column starts this far right of the cover's middle. */
  textX: 150,
  textWidth: 255,
  titleSize: 21,
  authorSize: 17,
  textSize: 20,
  /** Space between the title/author and the text. */
  gap: 10,
  /** The age circle on the top right corner of the cover. */
  age: { radius: 30, fontSize: 24 },
};

/** Load the book and the four covers. Call in the scene's preload. */
export function preloadBookPages(scene: Scene, pages: BookPages) {
  const book = pages.book ?? DEFAULT_BOOK;
  scene.load.svg(bookKey(book), book.file, {
    width: book.fileWidth * BOOK_SCALE * RENDER_SCALE,
    height: book.fileHeight * BOOK_SCALE * RENDER_SCALE,
  });
  // encodeURI: file names may have spaces in them.
  for (const book of pages.books) scene.load.image(book.key, encodeURI(book.file));
  // The book's sound, and the click of the buttons.
  preloadSounds(scene);
}

/**
 * The open book with the recommendations, in the middle of the screen. It pops
 * open, then the covers come in one by one.
 */
export async function showBookPages(scene: Scene, pages: BookPages, depth: number) {
  // Wait for the fonts, or the texts are drawn in a fallback font.
  await Promise.all([
    document.fonts.load(`700 ${HEADER.title.fontSize}px ${FONT}`),
    document.fonts.load(`400 ${BOOKS.textSize}px ${TEXT_FONT}`),
    document.fonts.load(`700 ${BOOKS.titleSize}px ${TEXT_FONT}`),
  ]);
  if (!scene.sys.isActive()) return undefined;

  const book = scene.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setDepth(depth);
  // Placed so that the book shape is always at the same spot (the texts are positioned on it).
  const drawing = pages.book ?? DEFAULT_BOOK;
  const left = -(DEFAULT_BOOK.fileWidth / 2 + (drawing.offsetX ?? 0)) * BOOK_SCALE;
  const top = -(DEFAULT_BOOK.fileHeight / 2 + (drawing.offsetY ?? 0)) * BOOK_SCALE;
  book.add(scene.add.image(left, top, bookKey(drawing)).setOrigin(0).setScale(1 / RENDER_SCALE));
  book.add(addHeader(scene, pages));

  const cards = pages.books.slice(0, BOOKS.spots.length).map((recommended, i) => {
    const { card, texts } = addBook(scene, recommended, BOOKS.spots[i]);
    book.add([card, ...texts]);
    return card;
  });

  // The book pops open...
  playSound(scene, 'bookOpen');
  book.setScale(0.6).setAlpha(0);
  scene.tweens.add({ targets: book, alpha: 1, duration: 300 });
  scene.tweens.add({ targets: book, scale: 1, duration: 600, ease: 'Back.Out' });
  // ...then the books come in, one after the other.
  cards.forEach((card, i) => {
    card.setScale(0);
    scene.tweens.add({ targets: card, scale: 1, delay: 500 + i * 180, duration: 450, ease: 'Back.Out' });
  });
  return book;
}

function addHeader(scene: Scene, pages: BookPages) {
  const { title, subtitle, stamp, stampText } = HEADER;
  const titleText = scene.add
    .text(title.x, title.y, pages.title, {
      fontFamily: FONT,
      fontStyle: '700',
      fontSize: `${title.fontSize}px`,
      color: COLOR.text,
      resolution: RENDER_SCALE,
    })
    .setOrigin(0, 0.5);
  const subtitleText = scene.add.text(subtitle.x, subtitle.y, pages.subtitle, {
    fontFamily: TEXT_FONT,
    fontSize: `${subtitle.fontSize}px`,
    color: COLOR.text,
    lineSpacing: subtitle.lineSpacing,
    resolution: RENDER_SCALE,
  });

  // The stamp: a dashed red circle with "Jouw stempel" in it.
  const ring = scene.add.graphics();
  const dash = (Math.PI * 2) / stamp.dashes;
  ring.lineStyle(6, COLOR.redNumber, 1);
  for (let i = 0; i < stamp.dashes; i++) {
    ring.beginPath().arc(stamp.x, stamp.y, stamp.radius, i * dash, i * dash + dash * 0.5).strokePath();
  }
  const ringText = scene.add
    .text(stamp.x, stamp.y, TEXTS.common.stamp, {
      fontFamily: TEXT_FONT,
      fontStyle: '700',
      fontSize: `${stamp.fontSize}px`,
      color: COLOR.red,
      align: 'center',
      resolution: RENDER_SCALE,
    })
    .setOrigin(0.5)
    .setAngle(-10);
  const findText = scene.add.text(stampText.x, stampText.y, TEXTS.common.findBooks(pages.stamp), {
    fontFamily: TEXT_FONT,
    fontStyle: '700',
    fontSize: `${stampText.fontSize}px`,
    color: COLOR.red,
    lineSpacing: stampText.lineSpacing,
    resolution: RENDER_SCALE,
  });
  return [titleText, subtitleText, ring, ringText, findText];
}

/** One book: the cover on a white card (with the age circle), and the title, author and text next to it. */
function addBook(scene: Scene, recommended: RecommendedBook, spot: { x: number; y: number; angle: number }) {
  const { cover: size, border, age } = BOOKS;
  const image = scene.add.image(0, 0, recommended.key);
  image.setScale(Math.min(size.width / image.width, size.height / image.height));
  const width = image.displayWidth + border * 2;
  const height = image.displayHeight + border * 2;

  // White card with a soft shadow, the cover on it.
  const back = scene.add
    .graphics()
    .fillStyle(0x000000, 0.12)
    .fillRoundedRect(-width / 2 + 4, -height / 2 + 7, width, height, 20)
    .fillStyle(0xffffff, 1)
    .fillRoundedRect(-width / 2, -height / 2, width, height, 20);

  // The age, in a small circle on the top right corner.
  const ageX = width / 2 - 12;
  const ageY = -height / 2 + 12;
  const circle = scene.add
    .graphics()
    .fillStyle(0xffffff, 1)
    .fillCircle(ageX, ageY, age.radius + 5)
    .fillStyle(COLOR.redNumber, 1)
    .fillCircle(ageX, ageY, age.radius);
  const ageText = scene.add
    .text(ageX, ageY, recommended.age, {
      fontFamily: FONT,
      fontStyle: '700',
      fontSize: `${age.fontSize}px`,
      color: '#FFFFFF',
      resolution: RENDER_SCALE,
    })
    .setOrigin(0.5);
  const card = scene.add.container(spot.x, spot.y, [back, image, circle, ageText]).setAngle(spot.angle);

  // Title (bold), author and text, together in the middle next to the cover.
  const textX = spot.x + BOOKS.textX;
  const style = (fontSize: number, color: string, bold = false) => ({
    fontFamily: TEXT_FONT,
    fontStyle: bold ? '700' : '400',
    fontSize: `${fontSize}px`,
    color,
    lineSpacing: 3,
    wordWrap: { width: BOOKS.textWidth },
    resolution: RENDER_SCALE,
  });
  const title = scene.add.text(textX, 0, recommended.title, style(BOOKS.titleSize, COLOR.text, true));
  const author = recommended.author ? scene.add.text(textX, 0, recommended.author, style(BOOKS.authorSize, COLOR.author)) : undefined;
  const text = scene.add.text(textX, 0, recommended.text, style(BOOKS.textSize, COLOR.text));
  const authorHeight = author ? author.height + 2 : 0;
  const total = title.height + authorHeight + BOOKS.gap + text.height;
  title.setY(spot.y - total / 2);
  author?.setY(title.y + title.height + 2);
  text.setY(title.y + title.height + authorHeight + BOOKS.gap);

  const texts: GameObjects.Text[] = author ? [title, author, text] : [title, text];
  return { card, texts };
}

/**
 * When nobody touches anything for this long (ms) while the book is open,
 * the game goes back to the start by itself.
 */
const BOOK_IDLE_TIME = 30_000;
/** A pointer has to move at least this far (px) to count as "touched" (not just a shaky controller). */
const BOOK_IDLE_MOVE = 30;

/**
 * The "Terug naar start" button at the end (bottom right, on the edge of the book):
 * a red pill with a white rim, like the "speler" labels. x/y = its middle.
 */
const END_BUTTON = {
  text: TEXTS.common.backToStart,
  x: GAME_WIDTH / 2 + 520,
  y: 1190,
  height: 84,
  paddingX: 48,
  border: 6,
  fontSize: 40,
  color: 0xd23636,
  /** It pops in this long (ms) after the book. */
  delay: 900,
};

/**
 * At the end, with the book: the "Terug naar start" button instead of the back
 * button. Pressing it (or leaving the book alone for BOOK_IDLE_TIME) fades out and
 * goes back to the start screen, ready for the next players.
 */
export async function addEndButton(scene: Scene, depth: number, backButton?: GameObjects.Image) {
  // The back button goes away: this button takes over.
  if (backButton) {
    backButton.disableInteractive();
    scene.tweens.add({ targets: backButton, alpha: 0, duration: 300 });
  }

  await document.fonts.load(`700 ${END_BUTTON.fontSize}px ${FONT}`);
  if (!scene.sys.isActive()) return;

  const B = END_BUTTON;
  const text = scene.add
    .text(0, 0, B.text, {
      fontFamily: FONT,
      fontStyle: '700',
      fontSize: `${B.fontSize}px`,
      color: '#FFFFFF',
      resolution: RENDER_SCALE,
    })
    .setOrigin(0.5);
  const width = text.width + B.paddingX * 2;
  const outer = { w: width + B.border * 2, h: B.height + B.border * 2 };
  const pill = scene.add
    .graphics()
    // A soft shadow, the white rim, then the red pill.
    .fillStyle(0x000000, 0.15)
    .fillRoundedRect(-outer.w / 2 + 3, -outer.h / 2 + 6, outer.w, outer.h, outer.h / 2)
    .fillStyle(0xffffff, 1)
    .fillRoundedRect(-outer.w / 2, -outer.h / 2, outer.w, outer.h, outer.h / 2)
    .fillStyle(B.color, 1)
    .fillRoundedRect(-width / 2, -B.height / 2, width, B.height, B.height / 2);
  const button = scene.add.container(B.x, B.y, [pill, text]).setDepth(depth).setSize(outer.w, outer.h);

  let left = false;
  const leave = () => {
    if (left || !scene.input.enabled) return;
    left = true;
    scene.input.enabled = false;
    scene.cameras.main.fadeOut(400, 0, 0, 0);
    // No skipTitle: the start screen of the menu.
    scene.cameras.main.once('camerafadeoutcomplete', () => scene.scene.start('MenuScene'));
  };

  button
    .setInteractive()
    .on('pointerover', () => scene.tweens.add({ targets: button, scale: 1.07, duration: 150, ease: 'Sine.Out' }))
    .on('pointerout', () => scene.tweens.add({ targets: button, scale: 1, duration: 150, ease: 'Sine.Out' }))
    .on('pointerup', (_pointer: unknown, _x: number, _y: number, event?: { stopPropagation(): void }) => {
      // Don't let this click also count as a click in the game.
      event?.stopPropagation();
      if (!left && scene.input.enabled) playSound(scene, 'click');
      leave();
    });

  button.setScale(0);
  scene.tweens.add({ targets: button, scale: 1, delay: B.delay, duration: 450, ease: 'Back.Out' });

  returnWhenIdle(scene, leave);
}

/**
 * Calls `leave` when the book has been left alone for BOOK_IDLE_TIME.
 * Any movement of a pointer, click, button or key starts the wait again.
 */
function returnWhenIdle(scene: Scene, leave: () => void) {
  let lastActivity = scene.time.now;
  const cursors = [inputManager.getPlayerCursor(1), inputManager.getPlayerCursor(2)];
  const touched = () => (lastActivity = scene.time.now);

  const update = () => {
    // A pointer that moved far enough counts as touching.
    [1, 2].forEach((player, i) => {
      const at = inputManager.getPlayerCursor(player);
      if (Math.hypot(at.x - cursors[i].x, at.y - cursors[i].y) >= BOOK_IDLE_MOVE) {
        cursors[i] = at;
        touched();
      }
    });
    if (scene.time.now - lastActivity < BOOK_IDLE_TIME) return;
    stop();
    leave();
  };

  const stop = () => {
    scene.events.off('update', update);
    inputManager.off('select', touched);
    inputManager.off('button', touched);
    scene.input.keyboard?.off('keydown', touched);
  };
  scene.events.on('update', update);
  inputManager.on('select', touched);
  inputManager.on('button', touched);
  scene.input.keyboard?.on('keydown', touched);
  scene.events.once('shutdown', stop);
}
