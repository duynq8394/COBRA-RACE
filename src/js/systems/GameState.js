import { TileType, TurnState, GameConfig } from '../core/config.js';
import { Utils } from '../core/utils.js';

export class GameState {
  constructor() {
    this.settings = { players: 2, mode: "CLASSIC" };
    this.board = [];
    this.players = [];
    this.currentPlayerIndex = 0;
    this.turnState = TurnState.WAITING;
    this.extraDiceArmed = false;
    this.effectChainCount = 0;
    this.scene = null;
    this.initiativeComplete = false;
    this.bombTargets = [];
  }

  createPlayers(count) {
    this.players = Array.from({ length: count }, (_, i) => ({
      id: `p${i + 1}`,
      name: `Player ${i + 1}`,
      color: GameConfig.playerColors[i],
      avatar: "●",
      positionIndex: 0,
      inventory: [],
      status: {
        isActiveTurn: false,
        skipNextTurn: false,
        shieldActive: false,
        isFinished: false,
      },
    }));
  }

  currentPlayer() {
    return this.players[this.currentPlayerIndex];
  }

  setState(newState) {
    this.turnState = newState;
    if (window.UI) {
      window.UI.update();
    }
  }
}

export const GS = new GameState();