/*
 * Alle instellingen voor de controllers: richten, kalibreren en klikken.
 * Pas ze hier aan tijdens het testen.
 */

export const CONTROLLER_CONFIG = {
  /** Moet gelijk zijn aan Serial.begin(...) in de Arduino-sketch. */
  BAUD_RATE: 115200,

  /** Hoe de controller de cursor beweegt:
   * 'point' = waar je wijst, staat de cursor. 'rate' = zoals een joystick. */
  CONTROL_MODE: 'point' as 'point' | 'rate',

  /** Zoveel berichten na elkaar "ingedrukt" = een klik (50 per seconde, dus 3 = ongeveer 50 ms).
   * Schudden klikt toch: hoger. Snelle klikken gaan verloren: lager. */
  BUTTON_MIN_MESSAGES: 3,

  /** Zo lang geen data = terug naar de muis (ms). */
  TIMEOUT_MS: 500,

  /** Snelste echte draai (graden per seconde). Een grotere sprong van z is een foute meting
   * en wordt genegeerd. Hoger zetten als de sketch een groter gyrobereik instelt. */
  MAX_TURN_SPEED: 600,

  /** Gyrodrift: z kruipt vanzelf, ook als de controller stilligt. Het spel leert hoe snel
   * en trekt dat eraf. LEARN_TIME: leersnelheid (s). MAX_RATE: sneller is een echte beweging.
   * FOLLOW_RATE: trager dan dit verschuift het midden mee. */
  DRIFT: {
    LEARN_TIME: 3,
    MAX_RATE: 15,
    FOLLOW_RATE: 6,
  },

  /** Wii Nunchuk (backup, wordt automatisch herkend). Z = klik.
   * 'tilt' = cursor volgt de kanteling, 'joystick' = de joystick bepaalt de snelheid. */
  NUNCHUK_CONTROL: 'joystick' as 'tilt' | 'joystick',

  /** NUNCHUK_CONTROL 'tilt' */
  NUNCHUK_TILT: {
    /** Graden vanuit het midden tot de rand (links/rechts en boven/onder). */
    RANGE_X: 35,
    RANGE_Y: 30,
    /** Omdraaien als de cursor de verkeerde kant op gaat. */
    INVERT_X: false,
    INVERT_Y: true,
    /** Tegen trillen. MIN_CUTOFF: lager = rustiger bij stilhouden.
     * BETA: hoger = minder vertraging bij snel bewegen. */
    MIN_CUTOFF: 1.0,
    BETA: 0.05,
  },

  // NUNCHUK_CONTROL 'joystick'
  NUNCHUK_DEAD_ZONE: 10,
  NUNCHUK_MAX_SPEED: 1200,
  NUNCHUK_SMOOTHING: 0.08,
  NUNCHUK_INVERT_Y: false,

  /** CONTROL_MODE 'point' */
  POINT: {
    /** Welke hoek is boven/onder: 'x' of 'y' (links/rechts komt altijd van z).
     * 'y' voor de officiële controllers, want hun sensor ligt een kwartslag gedraaid. */
    PITCH_AXIS: 'y' as 'x' | 'y',
    /** Richting omdraaien als de cursor de verkeerde kant op gaat. */
    INVERT_PITCH: true,
    INVERT_YAW: true,
    /** Uitzondering per speler, bv. { 2: { INVERT_YAW: false } }, als een sensor
     * anders ingebouwd is. */
    PLAYERS: {
    } as Partial<Record<1 | 2, { INVERT_PITCH?: boolean; INVERT_YAW?: boolean }>>,
    /** Speler 1 wijst zoveel pixels links van het midden, speler 2 rechts,
     * zodat de handjes elkaar niet bedekken. */
    SPREAD_X: 30,
  },

  /** Hoe rustig het richten aanvoelt ('point').
   * Volgorde: dode zone -> curve -> plek op het scherm -> uitvlakken -> maximumsnelheid. */
  POINT_FEEL: {
    /** Graden rond het midden waar de cursor niet beweegt. */
    DEAD_ZONE_X: 8,
    DEAD_ZONE_Y: 4,
    /** Graden van het midden tot de rand van het scherm. */
    MAX_ANGLE_X: 55,
    MAX_ANGLE_Y: 40,
    /** 1 = elke graad even veel, 2 = rustiger in het midden en sneller aan de rand. */
    CURVE: 1,
    /** Maximumsnelheid van de cursor (pixels per seconde). */
    MAX_SPEED: 1600,
    /** Uitvlakken (s): hoger = rustiger maar trager, 0 = uit. */
    SMOOTHING: 0.15,
    /** Stilhouden: na HOLD_TIME (s) rust blijft de cursor staan. Trillingen kleiner dan
     * HOLD graden doen dan niets. */
    HOLD: 3,
    HOLD_TIME: 0.25,
  },

  /** Kalibreren in de houder: een controller die STILL_TIME stilligt, wijst daarna
   * naar het midden. */
  RECENTER: {
    /** Zo lang stilliggen om te kalibreren (ms). */
    STILL_TIME: 3000,
    /** Waar de controller in de houder heen wijst t.o.v. het midden van het scherm
     * (graden, + = omhoog / rechts). Meten: kalibreer in de houder, richt op het midden, lees
     * "from center" in het debugpaneel (Shift+D) en neem het omgekeerde getal. */
    HOLDER_PITCH: 0,
    HOLDER_YAW: 0,
    /** "Stil" = niet meer dan zoveel graden bewegen. */
    STILL_TOLERANCE: 0.8,
    /** Tijdens het spel kalibreert een stille controller alleen als hij ongeveer ligt zoals
     * de vorige keer in de houder (dus niet op tafel). */
    HOLDER_MATCH: 10,
  },

  /** CONTROL_MODE 'rate' */
  RATE: {
    /** Kanteling die genegeerd wordt (graden). */
    DEAD_ZONE: 4,
    /** Kanteling voor volle snelheid (graden). */
    MAX_ANGLE: 30,
    /** Snelheid bij volle kanteling (pixels per seconde). */
    MAX_SPEED: 1400,
    /** Uitvlakken (s), 0 = uit. */
    SMOOTHING: 0.12,
    /** Assen wisselen of omdraaien. */
    SWAP_AXES: false,
    INVERT_X: false,
    INVERT_Y: false,
  },
};
