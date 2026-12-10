import type { GameObjects, Scene } from 'phaser';
import { RENDER_SCALE } from '../../config';
import { inputManager } from '../../input/InputManager';
import { TITLE_TIME } from '../../shared/minigameShared';
import { dropIn, setRestAngle, sinkOut, slideIn } from '../../shared/puppet';
import { loadTutorialFont, TUTORIAL_FONT } from '../../shared/tutorialSteps';
import { DEPTH, PROP_SPOTS, TITLE, TITLE_LETTER_ANGLES, TITLE_LETTER_DELAY, TITLE_LETTER_OFFSETS } from './fantasyConfig';

/*
 * The title screen of the fantasie minigame: "FANTASIE" with the letters falling in one by one,
 * then the umbrella and the wand come in and move a little. When the title goes, the letters sink
 * away and the umbrella and wand glide to their place in the intro (the tutorial takes them over,
 * see takeProps).
 *
 * The scene stays in charge of the game state; FantasyTitle asks it through the `TitleHost` below.
 */

/** What FantasyTitle needs from the scene. */
export interface TitleHost {
  /** Is the scene in this state? */
  inState(state: 'title' | 'titleReady'): boolean;
  setState(state: 'titleReady' | 'busy'): void;
  /** The title is gone: the intro starts. */
  startIntro(): void;
}

type Spot = { x: number; y: number; height: number; angle: number };

export class FantasyTitle {
  private letters: GameObjects.Container[] = [];
  /** The wand and umbrella shown on the title and intro screens. */
  private wand?: GameObjects.Image;
  private umbrella?: GameObjects.Image;

  constructor(
    private readonly scene: Scene,
    private readonly host: TitleHost,
  ) {}

  /** Forget everything (the scene object is reused when the scene restarts). */
  reset() {
    this.letters = [];
    this.wand = undefined;
    this.umbrella = undefined;
  }

  /**
   * The wand and umbrella from the title, for the tutorial: they become the players' cursors right
   * where they are. After this, the title no longer owns them (the caller removes them).
   */
  takeProps(): { umbrella?: GameObjects.Image; wand?: GameObjects.Image } {
    const props = { umbrella: this.umbrella, wand: this.wand };
    this.umbrella = undefined;
    this.wand = undefined;
    return props;
  }

  async show() {
    const { scene, host } = this;
    // Also the sign's font now, so it is ready when the intro comes.
    await Promise.all([
      document.fonts.load(`700 ${TITLE.fontSize}px Oswald`),
      loadTutorialFont(),
      document.fonts.load(`400 24px ${TUTORIAL_FONT}`),
    ]);
    // The player may have left the scene while the font was loading.
    if ((!scene.sys.isActive() && !scene.sys.isPaused()) || !host.inState('title')) return;

    // Make the letters first, to know how wide the word is.
    const texts = Array.from(TITLE.text).map((character) =>
      scene.add
        .text(0, 0, character, {
          fontFamily: 'Oswald',
          fontSize: `${TITLE.fontSize}px`,
          fontStyle: '700',
          color: '#ffffff',
          resolution: RENDER_SCALE,
        })
        .setOrigin(0.5),
    );
    const totalWidth = texts.reduce((sum, text) => sum + text.width, 0) + TITLE.gap * (texts.length - 1);

    // Each letter in its own container, so it can be moved like a puppet.
    // Letters fall in one by one, like puppets on a string.
    let x = TITLE.x - totalWidth / 2;
    const letters = texts.map((text, i) => {
      const letter = scene.add
        .container(x + text.width / 2, TITLE.y + TITLE_LETTER_OFFSETS[i % TITLE_LETTER_OFFSETS.length], [text])
        .setDepth(DEPTH.card);
      x += text.width + TITLE.gap;
      setRestAngle(letter, TITLE_LETTER_ANGLES[i % TITLE_LETTER_ANGLES.length]);
      dropIn(scene, letter, { delay: 200 + i * TITLE_LETTER_DELAY, distance: 900 });
      return letter;
    });
    this.letters = letters;

    // Then the wand and umbrella come in and show what they do. They stay for the intro.
    const propsDelay = 400 + letters.length * TITLE_LETTER_DELAY;
    const { wand: w, umbrella: u } = PROP_SPOTS.title;
    const umbrella = scene.add.image(u.x, u.y, 'fantasy-umbrella-open').setDepth(DEPTH.introProp).setAngle(u.angle);
    umbrella.setScale(u.height / umbrella.height);
    const wand = scene.add.image(w.x, w.y, 'fantasy-wand').setDepth(DEPTH.introProp).setAngle(w.angle);
    wand.setScale(w.height / wand.height);
    this.umbrella = umbrella;
    this.wand = wand;
    slideIn(scene, umbrella, 'left', { delay: propsDelay, sway: false, onComplete: () => this.shielding(umbrella) });
    slideIn(scene, wand, 'right', { delay: propsDelay + 150, sway: false, onComplete: () => this.casting(wand) });

    scene.time.delayedCall(propsDelay + 600, () => {
      if (host.inState('title')) host.setState('titleReady');
    });
    // Only on to the explanation once the controllers are calibrated (in the holder, see startRecenter).
    scene.time.delayedCall(TITLE_TIME, () => {
      inputManager.whenCalibrated(scene, () => {
        if (host.inState('titleReady')) this.leave();
      });
    });
  }

  /** The title goes: the letters sink away, the props move on to their place in the intro, then the intro starts. */
  leave() {
    const { scene, host } = this;
    host.setState('busy');

    const letters = this.letters;
    this.letters = [];
    letters.forEach((letter, i) => sinkOut(scene, letter, { delay: i * 30 }));

    // The wand and umbrella don't leave: they move on to their place in the intro.
    this.moveProp(this.wand, PROP_SPOTS.intro.wand, (wand) => this.casting(wand));
    this.umbrella?.setTexture('fantasy-umbrella-closed');
    this.moveProp(this.umbrella, PROP_SPOTS.intro.umbrella, (umbrella) => this.shielding(umbrella));

    scene.time.delayedCall(900, () => {
      letters.forEach((letter) => letter.destroy());
      host.startIntro();
    });
  }

  /** Glide a prop to a new spot, then start its movement again. */
  private moveProp(prop: GameObjects.Image | undefined, spot: Spot, then: (prop: GameObjects.Image) => void) {
    if (!prop) return;
    this.scene.tweens.killTweensOf(prop);
    this.scene.tweens.add({
      targets: prop,
      x: spot.x,
      y: spot.y,
      scale: spot.height / prop.height,
      angle: spot.angle,
      duration: 900,
      ease: 'Back.InOut',
      onComplete: () => then(prop),
    });
  }

  /** The wand casts a spell: a quick flick, then a short rest. */
  private casting(wand: GameObjects.Image) {
    this.scene.tweens.add({
      targets: wand,
      angle: wand.angle + 22,
      y: wand.y - 20,
      duration: 260,
      yoyo: true,
      repeat: -1,
      repeatDelay: 350,
      ease: 'Sine.InOut',
    });
  }

  /** The umbrella bobs up and down and tilts a little, as if it catches something. */
  private shielding(umbrella: GameObjects.Image) {
    this.scene.tweens.add({
      targets: umbrella,
      y: umbrella.y - 22,
      angle: umbrella.angle - 10,
      duration: 500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut',
    });
  }
}
