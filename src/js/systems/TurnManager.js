import { GS, TurnState, GameConfig } from './GameState.js';
import { Utils } from '../core/utils.js';
import { EffectResolver } from './EffectResolver.js';

export class TurnManager {
  static async startTurn() {
    if (GS.turnState === TurnState.GAME_OVER) return;

    let safety = 0;
    while (safety++ < GS.players.length) {
      const player = GS.currentPlayer();
      if (player.status.skipNextTurn) {
        player.status.skipNextTurn = false;
        GS.currentPlayerIndex = (GS.currentPlayerIndex + 1) % GS.players.length;
        continue;
      }
      break;
    }

    GS.players.forEach((p, i) => p.status.isActiveTurn = (i === GS.currentPlayerIndex));
    GS.extraDiceArmed = false;
    GS.effectChainCount = 0;
    GS.setState(TurnState.PRE_ROLL);

    if (window.UI) {
      window.UI.message(`Lượt: ${GS.currentPlayer().name}.`);
      GS.scene?.playTurnEffect();
    }
  }

  static async roll() {
    if (GS.turnState !== TurnState.PRE_ROLL) return;

    const player = GS.currentPlayer();
    const useExtra = GS.extraDiceArmed;
    GS.extraDiceArmed = false;

    GS.setState(TurnState.ROLLING);

    let move, a, b = null;

    if (useExtra) {
      const pair = await GS.scene?.rollTwoDice();
      a = pair[0];
      b = pair[1];
      move = Math.max(a, b);
      if (window.UI) window.UI.setDice(`Dice: ${a}&${b}->${move}`);
    } else {
      await GS.scene?.animateDice();
      a = Utils.randomInt(1, 6);
      move = a;
      if (window.UI) window.UI.setDice(`Dice: ${move}`);
    }

    window.UI?.setDeskDie(move);

    const dist = GameConfig.finishIndex - player.positionIndex;
    if (move > dist) {
      if (window.UI) window.UI.message(`Cần đúng ${dist}.`);
      await GS.scene?.showExactMiss(player, dist);
      await this.endTurn();
      return;
    }

    GS.setState(TurnState.MOVING);
    await GS.scene?.movePlayerSteps(player, move);

    if (await this.checkFinish(player)) return;

    GS.setState(TurnState.RESOLVING);

    if (await EffectResolver.checkBomb(player)) {
      await this.endTurn();
      return;
    }

    await EffectResolver.resolve(player);

    if (GS.turnState !== TurnState.GAME_OVER) {
      await this.endTurn();
    }
  }

  static async checkFinish(player) {
    if (player.positionIndex !== GameConfig.finishIndex) return false;

    player.status.isFinished = true;
    GS.setState(TurnState.GAME_OVER);
    GS.scene?.updateTokens();
    await GS.scene?.finishEffect(player);
    window.UI?.showWinner(player);
    return true;
  }

  static async endTurn() {
    if (GS.turnState === TurnState.GAME_OVER) return;

    GS.setState(TurnState.END_TURN);
    await Utils.wait(250);

    GS.currentPlayerIndex = (GS.currentPlayerIndex + 1) % GS.players.length;
    await this.startTurn();
  }

  static cancelBomb() {
    if (GS.turnState !== TurnState.PLACING_BOMB) return;
    GS.scene?.clearBombHighlights();
    GS.setState(TurnState.PRE_ROLL);
    if (window.UI) window.UI.message("Hủy đặt bom");
  }
}