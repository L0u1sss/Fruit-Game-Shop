import MainMenuScene from "./scenes/MainMenuScene.js";
import GameScene from "./scenes/GameScene.js";
import GameOverScene from "./scenes/GameOverScene.js";

/**
 * ✅ ตั้งค่าเกมให้เป็น PC (1280x720) และ responsive
 */
const config = {
  type: Phaser.AUTO,
  parent: "game-wrap",
  width: 1280,
  height: 720,
  backgroundColor: "#F7EAF0",
  scale: {
    mode: Phaser.Scale.FIT,          // FIT = เหมาะกับเล่นคอม
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  scene: [MainMenuScene, GameScene, GameOverScene]
};

const game = new Phaser.Game(config);

// ✅ เตรียมค่าพื้นฐานใน registry (เหมือน global state)
game.registry.set("highScore", 0);