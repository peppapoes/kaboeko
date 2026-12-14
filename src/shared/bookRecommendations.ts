/*
 * Het open boek op het einde van elke game, met vier boekentips en de knop
 * "Terug naar start". De boeken staan in data/recommendations.json.
 */

import type { GameObjects, Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE } from '../config';
import { inputManager } from '../input/InputManager';
import { playSound, preloadSounds } from './sounds';
import { TEXTS } from './texts';

export interface RecommendedBook {
  key: string;
  file: string;
  title: string;
  author?: string;
  text: string;
  age: string;
}

export interface BookPages {
  title: string;
  subtitle: string;
  stamp: string;
  /** Precies vier: linksboven, rechtsboven, linksonder, rechtsonder. */
  books: RecommendedBook[];
  book?: OpenBook;
}

export interface OpenBook {
  file: string;
  fileWidth: number;
  fileHeight: number;
  offsetX?: number;
  offsetY?: number;
}

const DEFAULT_BOOK: OpenBook = { file: 'assets/general/book-open.svg', fileWidth: 2086, fileHeight: 1427 };
const BOOK_WIDTH = 1720;
const BOOK_SCALE = BOOK_WIDTH / DEFAULT_BOOK.fileWidth;
const bookKey = (book: OpenBook) => `book-open:${book.file}`;

const COLOR = { text: '#03314E', author: '#6E5A52', red: '#D23636', redNumber: 0xd23636 };
const FONT = 'Oswald';
const TEXT_FONT = 'Andika';

const HEADER = {
  title: { x: -650, y: -450, fontSize: 56 },
  subtitle: { x: -650, y: -395, fontSize: 21, lineSpacing: 5 },
  stamp: { x: 335, y: -420, radius: 56, dashes: 16, fontSize: 17 },
  stampText: { x: 425, y: -458, fontSize: 21, lineSpacing: 4 },
};

const BOOKS = {
  spots: [
    { x: -490, y: -120, angle: -2 },
    { x: 190, y: -125, angle: 2 },
    { x: -492, y: 268, angle: 1.5 },
    { x: 188, y: 268, angle: -1.5 },
  ],
  cover: { width: 225, height: 305 },
  border: 11,
  textX: 150,
  textWidth: 255,
  titleSize: 21,
  authorSize: 17,
  textSize: 20,
  gap: 10,
  age: { radius: 30, fontSize: 24 },
};

export function preloadBookPages(scene: Scene, pages: BookPages) {
  const book = pages.book ?? DEFAULT_BOOK;
  scene.load.svg(bookKey(book), book.file, {
    width: book.fileWidth * BOOK_SCALE * RENDER_SCALE,
    height: book.fileHeight * BOOK_SCALE * RENDER_SCALE,
  });
  for (const book of pages.books) scene.load.image(book.key, encodeURI(book.file));
  preloadSounds(scene);
}

/**
 * Het dichte boek groeit, klapt dicht, en het open boek met de knop "Terug naar start" komt in
 * de plaats. `to` verplaatst of draait het boek tijdens het groeien.
 */
export function openClosedBook(
  scene: Scene,
  book: GameObjects.Image,
  options: {
    pages: BookPages;
    closedWidth: number;
    depth: number;
    dimDepth: number;
    dim: number;
    backButton?: GameObjects.Image;
    to?: { x?: number; y?: number; angle?: number };
    onOpen: () => void;
  },
) {
  const overlay = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000).setOrigin(0).setDepth(options.dimDepth).setAlpha(0);
  scene.tweens.add({ targets: overlay, alpha: options.dim, duration: 500 });

  const open = () => {
    book.destroy();
    void showBookPages(scene, options.pages, options.depth);
    void addEndButton(scene, options.depth + 1, options.backButton);
    options.onOpen();
  };
  scene.tweens.add({
    targets: book,
    ...options.to,
    scale: options.closedWidth / book.width,
    duration: 600,
    ease: 'Back.Out',
    completeDelay: 250,
    onComplete: () => scene.tweens.add({ targets: book, scaleX: 0, duration: 180, ease: 'Quad.In', onComplete: open }),
  });
}

export async function showBookPages(scene: Scene, pages: BookPages, depth: number) {
  await Promise.all([
    document.fonts.load(`700 ${HEADER.title.fontSize}px ${FONT}`),
    document.fonts.load(`400 ${BOOKS.textSize}px ${TEXT_FONT}`),
    document.fonts.load(`700 ${BOOKS.titleSize}px ${TEXT_FONT}`),
  ]);
  if (!scene.sys.isActive()) return undefined;

  const book = scene.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setDepth(depth);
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

  playSound(scene, 'bookOpen');
  book.setScale(0.6).setAlpha(0);
  scene.tweens.add({ targets: book, alpha: 1, duration: 300 });
  scene.tweens.add({ targets: book, scale: 1, duration: 600, ease: 'Back.Out' });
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

function addBook(scene: Scene, recommended: RecommendedBook, spot: { x: number; y: number; angle: number }) {
  const { cover: size, border, age } = BOOKS;
  const image = scene.add.image(0, 0, recommended.key);
  image.setScale(Math.min(size.width / image.width, size.height / image.height));
  const width = image.displayWidth + border * 2;
  const height = image.displayHeight + border * 2;

  const back = scene.add
    .graphics()
    .fillStyle(0x000000, 0.12)
    .fillRoundedRect(-width / 2 + 4, -height / 2 + 7, width, height, 20)
    .fillStyle(0xffffff, 1)
    .fillRoundedRect(-width / 2, -height / 2, width, height, 20);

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

/** Niemand doet iets: na zo lang terug naar het menu (ms). */
const BOOK_IDLE_TIME = 30_000;
const BOOK_IDLE_MOVE = 30;

const END_BUTTON = {
  text: TEXTS.common.backToStart,
  x: GAME_WIDTH / 2 + 520,
  y: 1190,
  height: 84,
  paddingX: 48,
  border: 6,
  fontSize: 40,
  color: 0xd23636,
  delay: 900,
};

export async function addEndButton(scene: Scene, depth: number, backButton?: GameObjects.Image) {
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
    scene.cameras.main.once('camerafadeoutcomplete', () => scene.scene.start('MenuScene'));
  };

  button
    .setInteractive()
    .on('pointerover', () => scene.tweens.add({ targets: button, scale: 1.07, duration: 150, ease: 'Sine.Out' }))
    .on('pointerout', () => scene.tweens.add({ targets: button, scale: 1, duration: 150, ease: 'Sine.Out' }))
    .on('pointerup', (_pointer: unknown, _x: number, _y: number, event?: { stopPropagation(): void }) => {
      event?.stopPropagation();
      if (!left && scene.input.enabled) playSound(scene, 'click');
      leave();
    });

  button.setScale(0);
  scene.tweens.add({ targets: button, scale: 1, delay: B.delay, duration: 450, ease: 'Back.Out' });

  returnWhenIdle(scene, leave);
}

function returnWhenIdle(scene: Scene, leave: () => void) {
  let lastActivity = scene.time.now;
  const cursors = [inputManager.getPlayerCursor(1), inputManager.getPlayerCursor(2)];
  const touched = () => (lastActivity = scene.time.now);

  const update = () => {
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
