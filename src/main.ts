/*
 * Het startpunt: maakt het spel aan met alle scenes en zet de controllers aan.
 */

import { AUTO, Game, Scale, type Types } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE } from './config';
import { startControllerWatch } from './input/controllerWatch';
import { inputManager } from './input/InputManager';
import { AdventureScene } from './scenes/adventure/AdventureScene';
import { DetectiveScene } from './scenes/detective/DetectiveScene';
import { KomedieScene } from './scenes/komedie/KomedieScene';
import { GeschiedenisScene } from './scenes/geschiedenis/GeschiedenisScene';
import { MenuScene } from './scenes/MenuScene';
import { FantasyScene } from './scenes/fantasy/FantasyScene';

const config: Types.Core.GameConfig = {
  type: AUTO,
  parent: 'game-container',
  backgroundColor: '#000000',
  scale: {
    mode: Scale.FIT,
    autoCenter: Scale.CENTER_BOTH,
    width: GAME_WIDTH * RENDER_SCALE,
    height: GAME_HEIGHT * RENDER_SCALE,
  },
  // De eerste scene in de lijst start eerst.
  scene: [MenuScene, GeschiedenisScene, DetectiveScene, KomedieScene, FantasyScene, AdventureScene],
};

const game = new Game(config);

inputManager.attach(game);
startControllerWatch(game);
