/*
 * Tuning for the tilt controller (ESP32 + MPU-6050).
 * Change these while testing; nothing else needs to change.
 */
export const CONTROLLER_CONFIG = {
  /** Must match Serial.begin(...) in the Arduino sketch. */
  BAUD_RATE: 115200,

  /**
   * How the controller moves the cursor:
   * - 'point': absolute, like a Wii remote. Where you point is where the cursor goes.
   * - 'rate':  like a joystick. Tilting sets the speed of the cursor.
   */
  CONTROL_MODE: 'point' as 'point' | 'rate',

  /**
   * A controller button press counts after this many "pressed" messages in a row (the box sends 50 per
   * second, so 3 = about 50 ms). Shaking the controller can make the button flicker for a message or two;
   * a real press is longer. Raise it if shaking still clicks, lower it if quick presses get lost.
   */
  BUTTON_MIN_MESSAGES: 3,

  /** Back to mouse mode when no controller data arrived for this long (ms). */
  TIMEOUT_MS: 500,

  /**
   * Fastest real turn (degrees per second). The MPU-6050 measures at most 500 °/s (the sketch's
   * default), so a bigger jump of the turning angle (z) between two messages is a bad reading
   * (e.g. a glitch on a long cable), not a movement: the middle moves along with it, so the
   * cursor stays where it was. Raise it if the sketch sets a bigger gyro range.
   */
  MAX_TURN_SPEED: 600,

  /**
   * Gyro drift: the turning angle z creeps by itself, even when the controller lies still (seen:
   * thousands of degrees after a while), so the cursor slides to one side. While the cursor is held
   * still (POINT_FEEL.HOLD), the game learns how fast z creeps and takes that off everywhere.
   * LEARN_TIME: how fast it learns (seconds; lower = quicker but more nervous).
   * MAX_RATE: creeping faster than this (degrees per second) is a real slow movement, not drift.
   * FOLLOW_RATE: while held still, creeping slower than this (degrees per second) also moves the
   * middle along, so drift from before it was learned doesn't stay behind as a shifted middle.
   */
  DRIFT: {
    LEARN_TIME: 3,
    MAX_RATE: 15,
    FOLLOW_RATE: 6,
  },

  /*
   * Wii Nunchuk (detected automatically: its messages have "jx").
   * Z = click, C = "back" (not used yet). CONTROL_MODE is only for the MPU-6050.
   */
  /**
   * How the Nunchuk moves the cursor:
   * - 'tilt':     the cursor follows the tilt of the Nunchuk (held straight = middle of the screen).
   * - 'joystick': the joystick sets the speed of the cursor.
   */
  NUNCHUK_CONTROL: 'joystick' as 'tilt' | 'joystick',

  /** NUNCHUK_CONTROL 'tilt': tilt from the middle (set when it connects, and with key C). */
  NUNCHUK_TILT: {
    /** Degrees of tilt left/right (y) from the middle to the left/right edge of the screen. */
    RANGE_X: 35,
    /** Degrees of tilt forward/back (x) from the middle to the top/bottom edge of the screen. */
    RANGE_Y: 30,
    /** Flip a direction if the cursor goes the wrong way. */
    INVERT_X: false,
    INVERT_Y: true,
    /**
     * Smoothing ("1-euro filter"): strong when held still (no shaking),
     * light when moving fast (follows quickly).
     * MIN_CUTOFF: lower = calmer when still (but a bit slower). Try 0.5 .. 2.
     * BETA: higher = less lag when moving fast. Try 0.01 .. 0.2.
     */
    MIN_CUTOFF: 1.0,
    BETA: 0.05,
  },

  /* NUNCHUK_CONTROL 'joystick': */
  /** Joystick values (-100..100) closer to the middle than this are ignored. */
  NUNCHUK_DEAD_ZONE: 10,
  /** Cursor speed with the joystick pushed all the way, in game pixels per second. */
  NUNCHUK_MAX_SPEED: 1200,
  /** Smoothing time in seconds: higher = smoother but slower to react, 0 = none. */
  NUNCHUK_SMOOTHING: 0.08,
  /** Flip up/down if pushing the joystick up moves the cursor down. */
  NUNCHUK_INVERT_Y: false,

  /** Settings for CONTROL_MODE 'point'. */
  POINT: {
    /**
     * Which tilt angle is up/down: 'x' or 'y'. Left/right always comes from z (the gyro).
     * 'y' for the official controllers: their sensor lies a quarter turn rotated, so 'x' measured
     * twisting the wrist instead of pointing up/down. (The first MPU-6050 test controller used 'x'.)
     */
    PITCH_AXIS: 'y' as 'x' | 'y',
    /** Flip up/down or left/right if the cursor goes the wrong way. */
    // true for the official controllers (with PITCH_AXIS 'y'): pointing up moved the cursor down.
    INVERT_PITCH: true,
    // true: z goes down when turning right (measured on the official controllers).
    INVERT_YAW: true,
    /**
     * Per-player exceptions to the settings above, for a controller whose sensor is built in
     * differently, e.g. { 2: { INVERT_YAW: false } }. Empty: both official controllers now have
     * their sensor built in the same way, so they use the same settings.
     */
    PLAYERS: {
    } as Partial<Record<1 | 2, { INVERT_PITCH?: boolean; INVERT_YAW?: boolean }>>,
    /**
     * Pointing at the middle puts player 1's hand this many game pixels left of the middle and
     * player 2's this many right, so the two hands never cover each other (e.g. right after
     * calibrating, when both point at the middle). Subtle: 30 of the 1920 pixels.
     */
    SPREAD_X: 30,
  },

  /**
   * How calm the pointing feels (CONTROL_MODE 'point'): tweak these while testing.
   * The angle from the center (set by calibrating) goes through, in this order:
   * dead zone -> curve -> position on screen -> smoothing -> speed limit.
   */
  POINT_FEEL: {
    /**
     * Degrees around the center where the cursor stays in the middle: small tilts do nothing.
     * X = left/right, Y = up/down. Up/down gets a smaller one: a wrist tilts up/down less far
     * than it turns left/right.
     */
    DEAD_ZONE_X: 8,
    DEAD_ZONE_Y: 4,
    /** Degrees from the center to the left/right (X) and top/bottom (Y) edge of the screen. */
    MAX_ANGLE_X: 55,
    MAX_ANGLE_Y: 40,
    /**
     * Response curve: 1 = straight (every degree moves the cursor the same), 2 = quadratic
     * (just past the dead zone the cursor moves little, towards MAX_ANGLE it moves a lot).
     * Higher = calmer in the middle, but faster towards the edge. 1 feels the most natural: the
     * cursor moves as much as the controller. Try 1 .. 2.
     */
    CURVE: 1,
    /** The cursor moves at most this fast, in game pixels per second (the game is 1920 x 1280). */
    MAX_SPEED: 1600,
    /** Smoothing time in seconds (exponential): higher = calmer but slower to follow, 0 = none. */
    SMOOTHING: 0.15,
    /**
     * Holding still on something: once the cursor has been calm for HOLD_TIME seconds, it stays
     * put; trembling smaller than HOLD degrees then does nothing at all. A bigger movement lets go,
     * and the cursor follows the hand again. Higher HOLD = harder to wobble off (but a bit more
     * effort to start moving). Try 2 .. 5.
     */
    HOLD: 3,
    HOLD_TIME: 0.25,
  },

  /**
   * Calibrating in the holder. A controller that lies still for STILL_TIME calibrates by itself:
   * its position in the holder becomes "pointing at the middle", at any moment (put the controllers
   * back in the holders and they are straight again). The holder always holds them the same way, so
   * that is a reliable reference (kids pointing at the screen are not).
   * On a minigame's title screen the game waits for this (message + ring under the title); meanwhile
   * all cursors are hidden, afterwards they come back, in the middle.
   */
  RECENTER: {
    /** Message under the title of a minigame. */
    TEXT: 'Leg de controllers in de houder tot de cirkel vol is!',
    /** How long a controller must lie still to calibrate (ms). */
    STILL_TIME: 3000,
    /**
     * Where a controller in the holder points, compared to the middle of the screen (degrees).
     * 0, 0 = in the holder it points at the middle. Example: the holder tilts the controllers
     * 20° up and the screen is straight ahead: HOLDER_PITCH 20. Turned 10° to the right: HOLDER_YAW 10.
     * (Positive = up / to the right, like the cursor. To measure: calibrate in the holder, then point
     * at the middle of the screen and read "from center" in the debug panel (Shift+D); use the opposite
     * numbers: up/down -20° there means HOLDER_PITCH 20.)
     */
    HOLDER_PITCH: 0,
    HOLDER_YAW: 0,
    /**
     * "Still" = pitch and yaw stay within this many degrees during STILL_TIME. Small: lying in a holder
     * is much stiller than a hand, and a kid holding very still must not count.
     */
    STILL_TOLERANCE: 0.8,
    /**
     * During the game a controller that lies still only calibrates when its tilt is within this many
     * degrees of how it lay in the holder the last time (so not when it lies on the table, or a kid
     * holds it very still while pointing up or down). On the title screen it always calibrates.
     */
    HOLDER_MATCH: 10,
  },

  /** Settings for CONTROL_MODE 'rate'. */
  RATE: {
    /** Tilt (degrees) around the neutral position that is ignored. */
    DEAD_ZONE: 4,
    /** Tilt (degrees) at which the cursor reaches MAX_SPEED. */
    MAX_ANGLE: 30,
    /** Cursor speed at full tilt, in game pixels per second (the game is 1920 x 1280). */
    MAX_SPEED: 1400,
    /** Smoothing time in seconds: higher = smoother but slower to react, 0 = no smoothing. */
    SMOOTHING: 0.12,
    /**
     * Axis mapping. Default: sensor y (tilt left/right) moves the cursor left/right,
     * sensor x (tilt forward/back) moves it up/down.
     * SWAP_AXES swaps them; INVERT_X / INVERT_Y flip a direction (applied after swapping).
     */
    SWAP_AXES: false,
    INVERT_X: false,
    INVERT_Y: false,
  },
};
