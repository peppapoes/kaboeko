/*
 * The texts that are shown in the game.
 */
export const TEXTS = {
  calibrate: {
    sign: ['Leg je controller', 'in de houder'],
  },
  menu: {
    genreSign: ['Kies een genre en druk', 'op de knop om te spelen!'],
  },
  geschiedenis: {
    introSign: {
      title: 'Word archeoloog!',
      body: ['Onder het zand liggen schatten', 'uit het verleden. Kunnen jullie ze', 'allemaal vinden?'],
    },
  },
  detective: {
    introSign: {
      title: 'Help! Een boek is gestolen!',
      body: ['Verzamel de aanwijzingen, vang', 'de verdachten en los de zaak op!'],
    },
    accuseSign: {
      title: 'Wie is de dief?',
      body: ['Duid allebei aan wie het boek heeft gestolen.'],
    },
    solvedSign: {
      title: 'Zaak opgelost!',
      body: ['Meneer Grondijs was de dief! Dankzij jullie', 'speurwerk is het boek weer terecht.'],
    },
    suspectsSign: 'Verdachten',
  },
  komedie: {
    introSign: {
      title: 'Wie zei dat?!',
      body: ['Lees de zin en gooi een', 'waterballon naar het personage', 'waarbij de zin hoort.'],
    },
    /** The signs above the characters: the question, and per character (see komedieCharacters.ts) the quote. */
    quoteSign: {
      question: 'Van wie is deze quote?',
      quotes: {
        lambik: 'MILJAAR !!',
        theo: 'ZOO WEE MAMA !!',
        kapitein: 'Tra-la-la-laaaa',
        timon: 'Ma stooobbe',
      } as Record<string, string>,
    },
  },
  fantasie: {
    introSign: {
      title: 'De heks heeft het boek gestolen!',
      body: ['Bescherm jezelf tegen haar aanvallen', 'en versla haar met jullie spreuken!'],
    },
  },
  avontuur: {
    introSign: {
      title: 'Schip ahoi!',
      body: [
        'Ergens op zee ligt een eiland met',
        'een schat. Hou de boot drijvend',
        'en vaar er samen naartoe!',
      ],
    },
  },
};
