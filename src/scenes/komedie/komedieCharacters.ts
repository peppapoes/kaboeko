/*
 * The characters and quotes of the komedie minigame "Wie zei dat?".
 * Edit freely: names, books, quotes, how they move, and their art.
 *
 * Paths are inside public/assets/minigame-komedie/ (characters/, signs/, quotes/).
 *  - image:     the character itself (sticker style).
 *  - sign:      wooden sign at the top: "Wie zegt deze quote?" + the quote, WITHOUT the name.
 *  - quoteCard: the big speech bubble shown after a hit: the quote WITH the name.
 *  - audio:     optional sound file (e.g. 'lambik.mp3'), played after a hit.
 *  - audioPart: optional, only play this part of the sound: from start to end (seconds in the file).
 *  - audioVolume: optional, how loud (1 = the file itself, more = louder; for a quiet recording).
 *
 * A character with `enabled: false` is never picked (e.g. while its art is missing).
 * If an image is missing anyway, the game shows a placeholder instead.
 */

/**
 * How a character moves around the circus tent (speeds: see CONFIG, places: see the layout, in KomedieScene.ts).
 *  - bounce:   hides behind the podium (the barrel) in the middle, and now and then peeks out, up or to the side
 *  - ball:     balances on the big ball on the right, rolling back and forth; now and then falls over
 *  - cannon:   is shot out of the cannon and flies off the screen on the right, again and again
 *  - walk:     walks back and forth over the floor
 *  - walkFall: walks, and now and then trips and falls over
 *  - fly:      flies a figure-eight through the air
 *  - swing:    swings on the trapeze, across the whole top of the screen
 * The podium, the ball, the cannon and the trapeze are there once: give each of those to one character only.
 */
export type Movement = 'bounce' | 'ball' | 'cannon' | 'walk' | 'walkFall' | 'fly' | 'swing';

export interface ComedyCharacter {
  id: string;
  name: string;
  book: string;
  quote: string;
  image: string;
  sign: string;
  quoteCard: string;
  audio?: string;
  audioPart?: { start: number; end: number };
  audioVolume?: number;
  movement: Movement;
  /** Height on screen, in game pixels (the screen is 1920 x 1280). */
  height: number;
  enabled: boolean;
}

export const COMEDY_CHARACTERS: ComedyCharacter[] = [
  {
    id: 'lambik',
    name: 'Lambik',
    book: 'Suske en Wiske',
    quote: 'MILJAAR!!!',
    image: 'characters/lambik.svg',
    sign: 'signs/sign-lambik.svg',
    quoteCard: 'quotes/quote-lambik.svg',
    audio: 'sounds/miljaar-lambik.mp3',
    audioVolume: 3.64,
    audioPart: { start: 0.15, end: 1.1 },
    movement: 'bounce',
    height: 430,
    enabled: true,
  },
  {
    id: 'theo',
    name: 'Theo',
    book: 'Het leven van een Loser',
    quote: 'Zoo wee mama!!',
    image: 'characters/theo.svg',
    sign: 'signs/sign-theo.svg',
    quoteCard: 'quotes/quote-theo.svg',
    audio: 'sounds/zoo-wee-mama.mp3',
    audioPart: { start: 0.85, end: 2.6 },
    audioVolume: 1.25,
    movement: 'ball',
    height: 330,
    enabled: true,
  },
  {
    id: 'kapitein',
    name: 'Kapitein Onderbroek',
    book: 'Kapitein Onderbroek',
    quote: 'Tra-la-laaaaa!',
    image: 'characters/kapitein-onderbroek.svg',
    sign: 'signs/sign-kapitein.svg',
    quoteCard: 'quotes/quote-kapitein.svg',
    audio: 'sounds/captain-underpants-tra-la-laaa-voice-line-made-with-Voicemod.mp3',
    // After 2.2 s only noise is left.
    audioPart: { start: 0, end: 2.25 },
    audioVolume: 2.32,
    movement: 'cannon',
    height: 250,
    enabled: true,
  },
  {
    id: 'timon',
    name: 'Timon Verbeeck',
    book: 'Project D.I.N.O.',
    quote: 'Ma stooobbe...',
    image: 'characters/timon.svg',
    sign: 'signs/sign-timon.svg',
    quoteCard: 'quotes/quote-timon.svg',
    audio: 'sounds/MaStobbe-timonVerbeeck.mp3',
    audioVolume: 1.21,
    movement: 'swing',
    height: 260,
    enabled: true,
  },
  // No art yet: switch on (enabled: true) once the three files exist.
  {
    id: 'pippi',
    name: 'Pippi Langkous',
    book: 'Pippi Langkous',
    quote: 'Tjolahopp, tjolahej, tjolahoppsansa!',
    image: 'characters/pippi.svg',
    sign: 'signs/sign-pippi.svg',
    quoteCard: 'quotes/quote-pippi.svg',
    // (bounce = the podium, which Lambik already uses: pick another movement if both play.)
    movement: 'walkFall',
    height: 300,
    enabled: false,
  },
  {
    id: 'dikkiedik',
    name: 'Dikkie Dik',
    book: 'Dikkie Dik',
    quote: 'Miauw!',
    image: 'characters/dikkiedik.svg',
    sign: 'signs/sign-dikkiedik.svg',
    quoteCard: 'quotes/quote-dikkiedik.svg',
    movement: 'walk',
    height: 200,
    enabled: false,
  },
];
