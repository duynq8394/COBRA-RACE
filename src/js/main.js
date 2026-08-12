import { CobraPathGenerator } from './systems/CobraPathGenerator.js';
import { GS, TileType, TurnState, GameConfig } from './systems/GameState.js';
import { Utils } from './core/utils.js';
import { InventorySystem } from './systems/InventorySystem.js';
import { EffectResolver } from './systems/EffectResolver.js';
import { InitiativeManager } from './systems/InitiativeManager.js';
import { TurnManager } from './systems/TurnManager.js';
import { UI } from './ui/UI.js';
import { GameScene } from './scene/GameScene.js';
import { DrawStyle } from './core/config.js';

// Make UI globally accessible
window.UI = UI;
window.GS = GS;

// ============================================================
// BOARD PREPARATION
// ============================================================

function prepareBoard() {
  // Tạo bản đồ mới với PathGenerator dạng Cobra (returns screen coordinates)
  const pathNodes = CobraPathGenerator.generate(GameConfig.pathCount);

  const counts = {
    NORMAL: 43,
    POSITIVE: 10,
    NEGATIVE: 5,
    LADDER: 5,
    SNAKE: 3,
    CARD: 5,
    BOMB: 3,
    DIE: 4
  };

  const bag = [];
  for (const [type, count] of Object.entries(counts)) {
    for (let i = 0; i < count; i++) bag.push(type);
  }
  const shuffled = Utils.shuffle(bag);

  GS.board = [
    Object.assign(pathNodes[0], {
      id: 0,
      type: TileType.START,
      value: null,
      connectionTarget: null,
      state: {
        hasBomb: false,
        bombOwner: null,
        revealed: true,
        occupiedBy: []
      }
    })
  ];

  // Gán vị trí và thuộc tính cho 78 ô chơi
  for (let i = 1; i <= GameConfig.playableCount; i++) {
    GS.board.push({
      id: i,
      pos: pathNodes[i],
      type: shuffled[i - 1],
      value: shuffled[i - 1] === TileType.POSITIVE
        ? Utils.randomInt(1, 5)
        : (shuffled[i - 1] === TileType.NEGATIVE
          ? Utils.randomInt(1, 3)
          : null),
      connectionTarget: null,
      state: {
        hasBomb: false,
        bombOwner: null,
        revealed: [TileType.START, TileType.FINISH, TileType.CARD].includes(shuffled[i - 1]),
        occupiedBy: []
      }
    });
  }

  // Finish
  GS.board.push(Object.assign(pathNodes[GameConfig.finishIndex], {
    id: GameConfig.finishIndex,
    type: TileType.FINISH,
    value: null,
    connectionTarget: null,
    state: {
      hasBomb: false,
      bombOwner: null,
      revealed: true,
      occupiedBy: []
    }
  }));

  // Gán Teleport Targets (Ladder/Snake connections)
  for (const tile of GS.board) {
    if (tile.type === TileType.LADDER || tile.type === TileType.SNAKE) {
      const candidates = GS.board.filter((el, idx) =>
        (tile.type === TileType.LADDER ? (idx > tile.id + 4) : (idx < tile.id - 4 && idx > 0)) &&
        ![TileType.START, TileType.FINISH, TileType.LADDER, TileType.SNAKE].includes(el.type)
      );
      if (candidates.length) tile.connectionTarget = Utils.pick(candidates).id;
    }
  }

  // Cập nhật Revealed State cho Mode
  if (GS.settings.mode === "CLASSIC") {
    GS.board.forEach(t => t.state.revealed = true);
  }
}

// ============================================================
// GAME CONTROL
// ============================================================

let phaserGame = null;

function startGame(count, mode) {
  if (phaserGame) {
    phaserGame.destroy(true);
  }

  GS.settings = { players: count, mode };
  GS.createPlayers(count);
  GS.currentPlayerIndex = 0;
  GS.extraDiceArmed = false;
  GS.effectChainCount = 0;
  GS.initiativeComplete = false;

  prepareBoard();

  document.getElementById('startScreen').style.display = 'none';
  document.getElementById('app').style.display = 'flex';

  UI.logs = [];
  UI.setDeskDie(1);

  phaserGame = new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game",
    width: GameConfig.MAP_WIDTH,
    height: GameConfig.MAP_HEIGHT,
    backgroundColor: DrawStyle.PAPER_BG,
    scene: [GameScene],
    physics: {
      default: 'matter',
      matter: {
        debug: false,
        gravity: { y: 0.8 } // Slight gravity for dice
      }
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH
    }
  });

  waitForScene(() => InitiativeManager.start());
}

function regenerateMap() {
  if (GS.turnState !== TurnState.PRE_ROLL) return;

  prepareBoard();
  GS.players.forEach(p => {
    p.positionIndex = 0;
    p.status.isFinished = false;
  });
  GS.extraDiceArmed = false;

  if (GS.scene) {
    GS.scene.clearBombHighlights();
    GS.scene.drawRibs();
    GS.scene.updateTokens();
  }

  UI.setDeskDie(1);
  UI.message("Map Regenerated.");
}

function returnToStart() {
  UI.hideModal();
  document.getElementById('initiativeOverlay').style.display = 'none';
  document.getElementById('gameOver').style.display = 'none';
  document.getElementById('app').style.display = 'none';
  document.getElementById('startScreen').style.display = 'flex';

  if (phaserGame) {
    phaserGame.destroy(true);
    phaserGame = null;
  }

  GS.scene = null;
  GS.players = [];
  GS.board = [];
  GS.initiativeComplete = false;
}

function waitForScene(callback) {
  const timer = setInterval(() => {
    if (GS.scene && GS.scene.scene && GS.scene.scene.isActive()) {
      clearInterval(timer);
      callback();
    }
  }, 30);
}

// ============================================================
// INITIALIZATION
// ============================================================

window.onload = () => UI.initialize();

// Expose functions globally for HTML onclick handlers
window.startGame = startGame;
window.regenerateMap = regenerateMap;
window.returnToStart = returnToStart;