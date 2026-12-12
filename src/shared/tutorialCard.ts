import type { Scene } from 'phaser';
import { RENDER_SCALE } from '../config';
import { TEXTS } from './texts';

/*
 * The explanation card on a wooden stick: a white paper with the "speler" pill, a title, a
 * little icon and a line in the player's colour. It is drawn here, so a new card only needs
 * its text (see texts.ts) and its sizes (CARDS below).
 */

export interface CardText {
  /** Every entry is one line. */
  title: string[];
  caption: string;
}

interface Layout {
  player: 1 | 2;
  /** The size of the whole picture, in pixels of the drawing. */
  width: number;
  height: number;
  /** The paper: its top left corner, how far it is turned around that corner, its size. */
  paper: { x: number; y: number; angle: number; width: number; height: number; radius: number };
  /** Where the stick is, and how big. */
  stick: { x: number; y: number; width: number; height: number };
  /** Bigger or smaller letters and pill. */
  size: 'large' | 'small';
  /** From here on: positions on the paper (from its top left corner, not turned). */
  pill: { x: number; y: number };
  /** The middle of the title and the caption. */
  middle: number;
  /** The line the letters stand on. */
  pillText: number;
  title: number;
  titleLine?: number;
  caption: number;
  /** The icon: the two-way arrow, or the button (with the y of its top). */
  icon: 'twoWay' | { button: number };
}

const CARDS = {
  dig: {
    player: 1, width: 598, height: 994, size: 'large', icon: 'twoWay',
    paper: { x: 0.26, y: 37.37, angle: -4, width: 532, height: 343.4, radius: 67.3 },
    stick: { x: 285.8, y: 353.4, width: 57.8, height: 620 },
    pill: { x: 146, y: 42.3 }, middle: 265.3, pillText: 97.1, title: 180.9, caption: 294.1,
  },
  pickUp: {
    player: 1, width: 533, height: 886, size: 'small', icon: { button: 201.5 },
    paper: { x: 0.23, y: 33.3, angle: -4, width: 474, height: 306, radius: 60 },
    stick: { x: 254.7, y: 314.8, width: 51.5, height: 552.5 },
    pill: { x: 130.9, y: 23.3 }, middle: 237.5, pillText: 71.9, title: 149.5, caption: 274.5,
  },
  brush: {
    player: 2, width: 593, height: 1012, size: 'large', icon: 'twoWay',
    paper: { x: 50.66, y: 0.58, angle: 6.39, width: 532, height: 355.7, radius: 67.3 },
    stick: { x: 187.7, y: 373.6, width: 97.4, height: 617.3 },
    pill: { x: 146.9, y: 42.5 }, middle: 266, pillText: 97.3, title: 181, caption: 294.3,
  },
  place: {
    player: 2, width: 586, height: 906, size: 'small', icon: { button: 198.1 },
    paper: { x: 104.14, y: 0, angle: 7, width: 474, height: 306, radius: 60 },
    stick: { x: 225.2, y: 327.7, width: 87.2, height: 549.9 },
    pill: { x: 129.5, y: 26.9 }, middle: 236.5, pillText: 75.5, title: 150.1, caption: 271.1,
  },
  clue: {
    player: 1, width: 592, height: 994, size: 'small', icon: { button: 261.7 },
    paper: { x: 0, y: 39.44, angle: -4.35, width: 520.6, height: 348.3, radius: 60 },
    stick: { x: 285.6, y: 353.1, width: 57.8, height: 620 },
    pill: { x: 148, y: 31.8 }, middle: 265, pillText: 80.4, title: 155.7, titleLine: 52, caption: 323.7,
  },
  catch: {
    player: 2, width: 523, height: 1003, size: 'small', icon: { button: 258 },
    paper: { x: 40.33, y: 0, angle: 6.62, width: 474, height: 350, radius: 60 },
    stick: { x: 147.1, y: 364.6, width: 97.5, height: 617.3 },
    pill: { x: 130, y: 25 }, middle: 237, pillText: 73.6, title: 142, titleLine: 45, caption: 325,
  },
} satisfies Record<string, Layout>;

export type CardName = keyof typeof CARDS;

const SIZES = {
  large: { pill: { width: 240.2, height: 76.6 }, pillText: 36.9, title: 35.9, caption: 22.5 },
  small: { pill: { width: 214, height: 68.2 }, pillText: 32.9, title: 32, caption: 20 },
};
const COLORS = {
  1: { main: '#2B69B4', light: '#A7E6F1', dome: '#41A1C5' },
  2: { main: '#D23636', light: '#FFB6B5', dome: '#D23636' },
};
const BUTTON = { width: 110, height: 30, domeX: 48, domeY: 25, domeDrop: 5 };
const TITLE_COLOR = '#03314E';

const pillFont = (size: number) => `600 ${size}px Oswald`;
const textFont = (size: number) => `700 ${size}px Andika`;

/** The stick and the paper with its icon (no text). */
function cardSvg(card: Layout) {
  const { width, height, paper, stick, size } = card;
  const color = COLORS[card.player];
  const { pill } = SIZES[size];
  // The stick leans left or right, like the paper.
  const shape = paper.angle < 0 ? LEFT_STICK : RIGHT_STICK;
  const source = shape.box;
  const onStick =
    `translate(${stick.x} ${stick.y}) scale(${stick.width / source.width} ${stick.height / source.height}) ` +
    `translate(${-source.x} ${-source.y})`;

  let icon: string;
  if (card.icon === 'twoWay') {
    // These two paths were drawn on the first card: bring them to the paper's own position.
    icon = ARROW.map(
      (d) =>
        `<path transform="rotate(4) translate(-0.26 -37.37)" d="${d}" stroke="${color.main}" stroke-width="6.7" stroke-linecap="round" fill="none"/>`,
    ).join('');
  } else {
    const top = card.icon.button;
    icon =
      `<ellipse cx="${card.middle}" cy="${top + BUTTON.domeDrop}" rx="${BUTTON.domeX}" ry="${BUTTON.domeY}" fill="${color.dome}"/>` +
      `<rect x="${card.middle - BUTTON.width / 2}" y="${top}" width="${BUTTON.width}" height="${BUTTON.height}" rx="4" fill="${color.light}"/>`;
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width * RENDER_SCALE}" height="${height * RENDER_SCALE}" viewBox="0 0 ${width} ${height}">` +
    `<defs><clipPath id="wood"><path d="${shape.outline}"/></clipPath>` +
    `<filter id="shadow" x="-60%" y="-10%" width="220%" height="120%" color-interpolation-filters="sRGB">` +
    `<feDropShadow dx="9.5" dy="9.5" stdDeviation="5.4" flood-opacity="0.25"/></filter>` +
    `<filter id="torn" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">` +
    `<feDropShadow dx="9.5" dy="9.5" stdDeviation="5.1" flood-opacity="0.25" result="base"/>` +
    `<feTurbulence type="fractalNoise" baseFrequency="0.0359" numOctaves="3" seed="3205" result="noise"/>` +
    `<feDisplacementMap in="base" in2="noise" scale="9" xChannelSelector="R" yChannelSelector="G"/></filter></defs>` +
    `<g filter="url(#shadow)"><g transform="${onStick}"><path d="${shape.outline}" fill="#7D4425"/>` +
    `<g clip-path="url(#wood)" fill="#965E3F">${shape.grain.map((d) => `<path d="${d}"/>`).join('')}</g></g></g>` +
    `<g filter="url(#torn)"><rect x="${paper.x}" y="${paper.y}" width="${paper.width}" height="${paper.height}" rx="${paper.radius}" ` +
    `fill="#fff" transform="rotate(${paper.angle} ${paper.x} ${paper.y})"/></g>` +
    `<g transform="translate(${paper.x} ${paper.y}) rotate(${paper.angle})">` +
    `<rect x="${card.pill.x}" y="${card.pill.y}" width="${pill.width}" height="${pill.height}" rx="${pill.height / 2}" fill="${color.main}"/>` +
    `${icon}</g></svg>`
  );
}

/**
 * Make the picture `key`: the explanation card `name` with its text. Pictures stay between
 * scene visits, so this is done once.
 */
export async function makeTutorialCard(scene: Scene, key: string, name: CardName, text: CardText) {
  const card: Layout = CARDS[name];
  const sizes = SIZES[card.size];
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(cardSvg(card));
  await Promise.all([
    image.decode(),
    document.fonts.load(pillFont(sizes.pillText)),
    document.fonts.load(textFont(sizes.title)),
  ]);
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, card.width * RENDER_SCALE, card.height * RENDER_SCALE);
  if (!texture) return;

  const context = texture.getContext();
  context.drawImage(image, 0, 0);
  context.scale(RENDER_SCALE, RENDER_SCALE);
  // From here on: positions on the paper, turned like the paper.
  context.translate(card.paper.x, card.paper.y);
  context.rotate((card.paper.angle * Math.PI) / 180);
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';

  context.font = pillFont(sizes.pillText);
  context.fillStyle = '#ffffff';
  context.fillText(`${TEXTS.common.player} ${card.player}`.toUpperCase(), card.pill.x + sizes.pill.width / 2, card.pillText);

  context.font = textFont(sizes.title);
  context.fillStyle = TITLE_COLOR;
  text.title.forEach((line, i) => context.fillText(line, card.middle, card.title + i * (card.titleLine ?? 0)));

  context.font = textFont(sizes.caption);
  context.fillStyle = COLORS[card.player].main;
  context.fillText(text.caption, card.middle, card.caption);
  texture.refresh();
}

/** The two halves of the arrow that goes left and right. */
const ARROW = [
  'M354.011 259.76L359.409 232.381L334.868 227.347M359.409 232.381C359.409 232.381 282.097 304.324 202.649 243.343',
  'M226.25 234.942L202.649 243.343L211.805 269.704',
];

/** The wooden stick, once leaning left and once leaning right. `box` = where it is in its drawing. */
const LEFT_STICK = {
  box: { x: 285.8, y: 353.4, width: 57.8, height: 620 },
    outline: 'M285.837 359.045L322.186 969.155C322.335 971.657 324.484 973.564 326.986 973.415L339.417 972.675C341.913 972.526 343.819 970.386 343.678 967.89L309.35 357.659C309.209 355.15 307.057 353.234 304.549 353.384L290.097 354.244C287.595 354.393 285.688 356.543 285.837 359.045Z',
    grain: [
      'M319.287 606.613C313.275 498.511 300.015 256.819 304.764 330.166C308.867 393.537 311.488 428.893 315.367 492.371C320.385 574.479 322.375 620.493 327.059 702.626C334.463 832.451 339.501 912.799 344.59 1008.42C349.188 1094.81 334.704 868.405 328.13 760.86C324.448 700.644 322.636 666.831 319.287 606.613Z',
      'M287.999 415.895C298.085 504.408 306.411 676.125 300.123 578.691C296.428 521.437 292.209 487.86 290.108 463.876C285.706 413.615 283.991 418.185 276.875 313.001C268.963 196.059 269.088 121.569 267.073 38.5556C265.253 -36.4461 272.255 150.585 275.394 245.536C277.152 298.701 282.403 366.789 287.999 415.895Z',
      'M319.965 694.453C316.952 639.671 310.362 517.193 312.942 554.367C315.172 586.486 316.681 604.408 318.729 636.579C321.379 678.192 322.206 701.505 324.589 743.128C328.354 808.919 331.049 849.641 333.531 898.095C335.773 941.872 327.948 827.125 324.476 772.621C322.532 742.103 321.644 724.969 319.965 694.453Z',
      'M316.534 882.834C310.926 798.698 305.53 747.885 305.227 671.365C305.019 618.908 306.202 588.777 311.896 629.986C317.591 671.195 334.985 978.621 338.873 1052.66C352.25 1307.4 324.241 827.083 318.321 737.846C305.687 547.376 304.871 677.499 311.666 779.463C318.462 881.428 343.544 1278.99 333.67 1138.38C323.795 997.768 323.399 985.83 316.534 882.834Z',
      'M299.886 303.559C305.494 387.695 308.448 426.336 309.56 489.17C310.672 552.004 307.584 588.943 299.929 521.899C294.797 476.952 278.974 209.076 275.085 135.033C261.708 -119.706 288.285 336.575 294.205 425.813C306.839 616.283 311.55 508.894 304.754 406.93C297.958 304.965 272.876 -92.6001 282.751 48.0124C292.625 188.625 293.022 200.562 299.886 303.559Z',
    ],
  };
const RIGHT_STICK = {
  box: { x: 187.7, y: 373.6, width: 97.4, height: 617.3 },
    outline: 'M211.103 986.863L285.125 380.169C285.429 377.681 283.658 375.418 281.17 375.115L268.809 373.607C266.327 373.304 264.067 375.066 263.756 377.547L187.725 983.995C187.412 986.488 189.184 988.76 191.678 989.064L206.049 990.818C208.537 991.121 210.8 989.351 211.103 986.863Z',
    grain: [
      'M222.749 737.317C209.212 844.736 178.768 1084.87 187.294 1011.87C194.66 948.79 198.443 913.54 206.049 850.4C215.887 768.729 222.208 723.108 232.379 641.473C248.455 512.435 257.957 432.491 270.156 337.517C281.178 251.71 254.688 477.024 241.804 583.996C234.591 643.892 230.29 677.479 222.749 737.317Z',
      'M219.208 930.551C225.213 841.668 247.92 671.256 236.574 768.23C229.907 825.215 228.016 859.003 225.767 882.974C221.054 933.206 223.563 929.02 211.637 1033.77C198.378 1150.22 184.852 1223.48 171.897 1305.5C160.193 1379.6 186.958 1194.36 200.954 1100.4C208.791 1047.78 215.877 979.862 219.208 930.551Z',
      'M237.883 650.788C230.99 705.217 215.436 826.882 219.586 789.85C223.172 757.855 224.912 739.954 228.686 707.939C233.567 666.529 236.948 643.447 242.094 602.075C250.228 536.68 254.904 496.138 261.181 448.028C266.852 404.562 253.903 518.844 247.511 573.083C243.933 603.453 241.723 620.468 237.883 650.788Z',
      'M275.155 466.098C265.532 549.87 261.698 600.825 248.227 676.151C238.993 727.789 232.408 757.216 234.221 715.654C236.035 674.093 274.24 368.554 283.738 295.02C316.414 42.0325 257.542 519.553 247.308 608.399C225.465 798.033 249.681 670.181 261.343 568.658C273.005 467.135 319.867 71.545 304.279 211.639C288.692 351.734 286.934 363.548 275.155 466.098Z',
      'M187.304 1038.92C196.926 955.144 200.974 916.602 211.186 854.593C221.397 792.584 231.082 756.804 226.549 824.131C223.509 869.268 190.875 1135.62 181.377 1209.15C148.701 1462.14 204.656 1008.53 214.89 919.679C236.733 730.045 212.777 834.833 201.115 936.356C189.453 1037.88 142.592 1433.47 158.179 1293.37C173.767 1153.28 175.524 1141.47 187.304 1038.92Z',
    ],
  };
