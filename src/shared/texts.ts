/*
 * The texts that are shown in the game.
 */
/* Two steps that come back on several error screens. <b>...</b> = bold. */
const UNPLUG_REPLUG = 'Trek de <b>USB-kabel</b> van de controllerbox uit de computer, wacht 5 seconden en steek hem er weer in.';
const RELOAD = 'Werkt het nog niet? Druk op <b>F5</b> om het spel opnieuw te laden.';

/** The error screen for one controller that doesn't work. */
const sensor = (who: string, title: string) => ({
  title,
  lead: 'Het spel voelt geen beweging. Meestal zit er een draad los.',
  steps: [
    `Volg de draad van ${who} naar de controllerbox. Zit de stekker <b>aan beide kanten</b> goed vast? Duw hem stevig aan.`,
    'Kijk of de draad nergens geknikt, geplet of kapot is.',
    'Leg de controller daarna <b>stil in de houder</b>. Na een paar seconden werkt hij weer.',
    `Nog niet? ${UNPLUG_REPLUG}`,
  ],
});

export const TEXTS = {
  /** Used in several places. */
  common: {
    player: 'Speler',
    wrong: 'FOUT!',
    fooled: 'GEFOPT!',
    pressButton: 'Klik op één van de knoppen',
    getReady: 'Hou je klaar!',
    go: 'Start!',
    stepDone: 'Goed zo!',
    stamp: 'Jouw\nstempel',
    findBooks: (stamp: string) => `Zoek deze boeken op\nBoektopia en krijg jouw\n${stamp}-stempel!`,
    backToStart: 'Terug naar start',
  },
  calibrate: {
    sign: ['Leg je controller', 'in de houder'],
    waiting: 'Wachten...',
    done: 'Klaar!',
  },
  menu: {
    genreSign: ['Kies een genre en druk', 'op de knop om te spelen!'],
  },
  geschiedenis: {
    /** On the label of the book in the menu. */
    genreName: 'Geschiedenis',
    introSign: {
      title: 'Word archeoloog!',
      body: ['Onder het zand liggen schatten', 'uit het verleden. Kunnen jullie ze', 'allemaal vinden?'],
    },
    quoteCards: {
      dino: {
        quote: ['Wist je dat... de allerkleinste dino ooit', 'gewoon in je hand paste?'],
        source: 'Dino weetje',
      },
      sarcofaag: {
        quote: ['Alle gekheid op een stokje, hopelijk', 'wordt hij niet wakker!'],
        source: 'Geronimo Stilton',
      },
      asterix: {
        quote: ['Rare jongens, die Kaboeko lezertjes...'],
        source: 'Asterix en Obelix',
      },
      koningarthur: {
        quote: ['Wie dit zwaard uit deze steen en dit', 'aambeeld trekt, is de wettige, geboren', 'koning van heel Engeland.'],
        source: 'Koning Arthur',
      },
    },
    /** The intro with the practice: the heading per player and the steps. */
    tutorial: {
      heading: { 1: 'Graaf de schatten op', 2: 'Veeg de schatten af' },
      steps: {
        dig: 'Graaf het zand weg',
        pickUp: 'Druk op de knop en neem het object vast',
        brush: 'Veeg het object schoon',
        place: 'Druk op de knop en leg het op zijn plaats',
      },
    },
    /** The open book at the end. */
    bookPages: {
      title: 'Missie geslaagd, tijdreizers!',
      subtitle: 'Zin in meer avontuur uit het verleden?\nDeze boeken nemen jullie mee.',
      stamp: 'geschiedenis',
    },
    /** Whose turn it is. */
    turns: { p1: 'Speler 1, jij start!', p2: 'Speler 2, jouw beurt!' },
    /** The explanation cards on a stick (see tutorialCard.ts). */
    cards: {
      dig: {
        title: ['Jij graaft!'],
        caption: 'Schep het zand weg',
      },
      pickUp: {
        title: ['Schat gevonden!'],
        caption: 'Druk op je knop',
      },
      brush: {
        title: ['Jij poetst!'],
        caption: 'Veeg de schatten schoon',
      },
      place: {
        title: ['Berg de schat op!'],
        caption: 'Druk op je knop',
      },
    },
  },
  detective: {
    /** On the label of the book in the menu. */
    genreName: 'Detective',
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
    /** The handwriting in the notebook. A clue has two lines. */
    notebook: {
      title: 'Bewijs',
      clues: {
        cloth: ['Bruin', 'stoflapje'],
        footprints: ['Modderige', 'voetafdrukken'],
        moustache: ['Snorkam en', 'snorwas'],
      },
    },
    quoteCards: {
      moriarty: {
        quote: ['U hebt minder verstand dan ik dacht.'],
        source: 'Professor Moriarty',
      },
      wolf: {
        quote: ['Ik blaas en ik bries, tot er niets', 'meer overblijft!'],
        source: 'De grote boze wolf',
      },
      grondijs: {
        quote: ['Het lijken wel echte detectives!', 'Die verrekte snotapen!'],
        source: 'Meneer Grondijs',
      },
      haak: {
        quote: ['Aan de haak ermee!'],
        source: 'Kapitein Haak',
      },
    },
    /** The intro with the practice: the heading per player and the steps. */
    tutorial: {
      heading: { 1: 'Zoek de aanwijzingen', 2: 'Vang de verdachten' },
      steps: {
        search: 'Zoek de aanwijzing',
        note: 'Druk op de knop om de aanwijzing te noteren',
        goTo: 'Ga naar de verdachte',
        catch: 'Druk op de knop om de verdachte te vangen',
      },
    },
    /** The open book at the end. */
    bookPages: {
      title: 'Missie geslaagd, speurneuzen!',
      subtitle: 'Zin in nog meer mysteries?\nDeze boeken nemen jullie mee.',
      stamp: 'detective',
    },
    /** The explanation cards on a stick (see tutorialCard.ts). */
    cards: {
      clue: {
        title: ['Neem de aanwijzing op'],
        caption: 'druk op jouw knop',
      },
      catch: {
        title: ['Pak de verdachten door te', 'drukken op de knop'],
        caption: 'druk op jouw knop',
      },
    },
  },
  komedie: {
    /** On the label of the book in the menu. */
    genreName: 'Humor',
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
    quoteCards: {
      lambik: {
        quote: ['MILJAAR!!!'],
        source: 'Lambik',
      },
      theo: {
        quote: ['Zoo wee mama!!'],
        source: 'Theo',
      },
      kapitein: {
        quote: ['Tra-la-laaaaa!'],
        source: 'Kapitein Onderbroek',
      },
      timon: {
        quote: ['Ma stooobbe...'],
        source: 'Timon Verbeeck',
      },
    },
    /** The intro with the practice: the heading per player and the steps. */
    tutorial: {
      heading: 'Gooi waterballonnen',
      steps: {
        aim: 'Mik op de roos',
        throw: 'Druk op de knop om een waterballon te gooien',
      },
    },
    /** The open book at the end. */
    bookPages: {
      title: 'Missie geslaagd, grapjassen!',
      subtitle: 'Zin in nog meer lachen?\nDeze boeken nemen jullie mee.',
      stamp: 'humor',
    },
  },
  fantasie: {
    /** On the label of the book in the menu. */
    genreName: 'Fantasie',
    introSign: {
      title: 'De heks heeft het boek gestolen!',
      body: ['Bescherm jezelf tegen haar aanvallen', 'en versla haar met jullie spreuken!'],
    },
    /** Per spell (see fantasySpells.ts). */
    quoteCards: {
      expelliarmus: {
        quote: ['Expelliarmus'],
        source: 'Harry Potter',
      },
      expectoPatronum: {
        quote: ['Expecto Patronum'],
        source: 'Harry Potter',
      },
      anaklusmos: {
        quote: ['Anaklusmos', 'Doemtij'],
        source: 'Percy Jackson',
      },
      toverdrank: {
        quote: ['Toverdrank!'],
        source: 'Asterix en Obelix',
      },
    },
    /** The intro with the practice: the heading per player and the steps. */
    tutorial: {
      heading: { 1: 'Kaats haar\nspreuken terug', 2: 'Versla haar met\nspreuken' },
      steps: {
        goTo: 'Ga naar de cirkel',
        open: 'Druk op de knop om de paraplu te openen',
        draw: 'Teken de spreuk na',
      },
    },
    /** The open book at the end. */
    bookPages: {
      title: 'Missie geslaagd, tovenaars!',
      subtitle: 'Zin in nog meer toverkunst?\nDeze boeken nemen jullie mee.',
      stamp: 'fantasie',
    },
    /** Shown over the spell while the umbrella is open. */
    wait: 'Wacht!\nDe paraplu is open',
  },
  avontuur: {
    /** On the label of the book in the menu. */
    genreName: 'Avontuur',
    introSign: {
      title: 'Schip ahoi!',
      body: [
        'Ergens op zee ligt een eiland met',
        'een schat. Hou de boot drijvend',
        'en vaar er samen naartoe!',
      ],
    },
    /** The intro with the practice: the heading per player and the steps. */
    tutorial: {
      heading: { 1: 'Jij schept water', 2: 'Jij stuurt' },
      steps: {
        fill: 'Hou de emmer boven het water',
        throw: 'Druk op de knop om te gieten',
        grab: 'Druk op de knop om het stuur te pakken',
        steer: 'Draai het stuur heen en weer',
      },
    },
    /** The open book at the end. */
    bookPages: {
      title: 'Missie geslaagd, avonturiers!',
      subtitle: 'Zin in nog meer avontuur?\nDeze boeken nemen jullie mee.',
      stamp: 'avontuur',
    },
  },
  /** When the controllers don't work. The big title is for the players, the rest for the staff. */
  errorScreen: {
    playerTitle: 'Sorry, beste lezertjes!',
    playerLead: 'Er is iets misgelopen. Een medewerker van Boektopia komt er zo dadelijk aan.',
    forStaff: 'Voor de medewerker',
    searching: 'Het spel blijft zoeken. Dit scherm verdwijnt vanzelf zodra alles weer werkt.',
    giveCode: 'Lukt het niet? Geef deze code aan het Kaboeko-team:',
    testWithout: 'Testen zonder controllers? Druk op Esc.',
    solvedTitle: 'Alles werkt weer!',
    solvedLead: 'Jullie kunnen verder spelen.',
    connect: 'Controllers verbinden',
    sensorBoth: sensor('beide controllers', 'De controllers werken niet'),
    sensor: (player: number) => sensor(`de controller van speler ${player}`, `De controller van speler ${player} werkt niet`),
    button: (player: number) => ({
      title: `De knop van speler ${player} blijft ingedrukt`,
      lead: 'Het spel denkt dat iemand de knop de hele tijd indrukt.',
      steps: [
        'Kijk of er niets op de knop ligt en of hij niet klemt. Druk hem een paar keer in en laat hem los.',
        'Kijk of de draadjes van de knop elkaar nergens raken.',
        `Nog niet? ${UNPLUG_REPLUG}`,
      ],
    }),
    browser: {
      title: 'Open het spel in Google Chrome',
      lead: 'Deze browser kan niet met de controllers praten.',
      steps: ['Sluit dit venster.', 'Open <b>Google Chrome</b> (of Microsoft Edge) en open het spel daarin.'],
    },
    busy: {
      title: 'De controllers zijn bezet',
      lead: 'Een ander venster of programma gebruikt de controllers al.',
      steps: [
        'Sluit de andere tabbladen of vensters met het spel, en de Arduino-app.',
        UNPLUG_REPLUG,
        RELOAD,
      ],
    },
    usb: {
      title: 'Het spel vindt de controllers niet',
      lead: 'De controllerbox is niet verbonden met de computer.',
      steps: [
        'Kijk of de <b>USB-kabel</b> van de controllerbox goed in de computer zit.',
        UNPLUG_REPLUG,
        'Nog niet? Klik hieronder op <b>Controllers verbinden</b>, kies de controller in de lijst en klik op <b>Verbinden</b>.',
      ],
    },
    noData: {
      title: 'De controllers sturen niets',
      lead: 'De controllerbox is verbonden, maar het spel krijgt geen signaal.',
      steps: [
        'Leg beide controllers <b>stil in hun houder</b>.',
        `${UNPLUG_REPLUG} De box start dan opnieuw.`,
        RELOAD,
      ],
    },
  },
};
