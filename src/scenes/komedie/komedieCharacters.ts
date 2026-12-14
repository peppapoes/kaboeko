/*
 * De personages en quotes van "Wie zei dat?". Hier mag je vrij aanpassen.
 * image, sign en audio: bestanden in public/assets/minigame-komedie/.
 * audioPart: enkel dit stuk van het geluid (seconden). enabled: false = doet niet mee.
 */

/** Hoe een personage beweegt:
 *  - bounce:   gluurt uit het podium
 *  - ball:     balanceert op de grote bal
 *  - cannon:   wordt uit het kanon geschoten
 *  - walkFall: wandelt en struikelt soms
 *  - swing:    zwaait aan de trapeze
 * Podium, bal, kanon en trapeze zijn er maar één keer: geef elk aan één personage. */
export type Movement = 'bounce' | 'ball' | 'cannon' | 'walkFall' | 'swing';

export interface ComedyCharacter {
  id: string;
  name: string;
  book: string;
  quote: string;
  image: string;
  sign: string;
  audio?: string;
  audioPart?: { start: number; end: number };
  audioVolume?: number;
  movement: Movement;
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
    audio: 'sounds/captain-underpants-tra-la-laaa-voice-line-made-with-Voicemod.mp3',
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
    audio: 'sounds/MaStobbe-timonVerbeeck.mp3',
    audioVolume: 1.21,
    movement: 'swing',
    height: 260,
    enabled: true,
  },
];
