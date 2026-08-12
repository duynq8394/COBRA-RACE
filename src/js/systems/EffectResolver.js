import { GS, TileType, TurnState, GameConfig } from './GameState.js';
import { Utils } from '../core/utils.js';
import { InventorySystem } from './InventorySystem.js';
import { TurnManager } from './TurnManager.js';

export class EffectResolver {
  static async resolve(player) {
    GS.effectChainCount = 0;
    await this.resolveTile(player);
  }

  static async resolveTile(player) {
    if (GS.turnState === TurnState.GAME_OVER || player.positionIndex === GameConfig.finishIndex) return;
    if (++GS.effectChainCount > GameConfig.maxEffectChain) return;

    const tile = GS.board[player.positionIndex];
    if ([TileType.NORMAL, TileType.START].includes(tile.type)) return;
    GS.setState(TurnState.RESOLVING);

    if (tile.type === TileType.POSITIVE) {
      if (window.UI) {
        window.UI.message(`+${tile.value}`);
        await GS.scene?.mathEffect(player.positionIndex, `+${tile.value}`, "#25813a");
      }
      await GS.scene?.movePlayerSteps(player, tile.value);
      if (await TurnManager.checkFinish(player)) return;
      if (await this.checkBomb(player)) return;
      return await this.resolveTile(player);
    }

    if (tile.type === TileType.NEGATIVE) {
      if (InventorySystem.consumeShield(player, "Damage")) {
        await GS.scene?.shieldEffect(player);
        return;
      }
      if (window.UI) {
        window.UI.message(`-${tile.value}`);
        await GS.scene?.mathEffect(player.positionIndex, `-${tile.value}`, "#a32620");
      }
      await GS.scene?.movePlayerSteps(player, -tile.value);
      if (await this.checkBomb(player)) return;
      return await this.resolveTile(player);
    }

    if (tile.type === TileType.LADDER || tile.type === TileType.SNAKE) {
      const isLadder = tile.type === TileType.LADDER;
      if (isLadder || !InventorySystem.consumeShield(player, "Snare")) {
        if (window.UI) window.UI.message(isLadder ? "Thang máy!" : "Rắn cắn!");
        await GS.scene?.teleportPlayer(player, tile.connectionTarget, isLadder);
        await this.checkBomb(player);
        return;
      } else {
        await GS.scene?.shieldEffect(player);
        return;
      }
    }

    if (tile.type === TileType.CARD) {
      GS.setState(TurnState.CARD_MODAL);
      const item = await window.UI?.chooseCard();
      if (player.inventory.length < GameConfig.inventoryMax) {
        InventorySystem.add(player, item);
      } else {
        const discardIdx = await window.UI?.chooseDiscard(player, item);
        player.inventory[discardIdx] = item;
      }
      window.UI?.hideModal();
      window.UI?.updateInventory();
      await GS.scene?.itemBurst(player, item, "#704d91");
      GS.setState(TurnState.RESOLVING);
    }

    if (tile.type === TileType.BOMB) {
      if (InventorySystem.consumeShield(player, "Bom")) {
        await GS.scene?.shieldEffect(player);
        return;
      }
      if (window.UI) window.UI.message("Dẫm phải Bom!");
      await GS.scene?.explosion(player.positionIndex);
      player.positionIndex = 0;
      GS.scene?.revealTile(0);
      GS.scene?.updateTokens();
    }

    if (tile.type === TileType.DIE) {
      if (window.UI) window.UI.message("Bonus Dice!");
      await GS.scene?.itemBurst(player, "DIE", "#327db0");
      const bonus = await GS.scene?.rollBonusDie();
      const dist = GameConfig.finishIndex - player.positionIndex;
      if (bonus > dist) {
        if (window.UI) window.UI.message(`Cần đúng ${dist}.`);
        await GS.scene?.showExactMiss(player, dist);
        return;
      }
      await GS.scene?.movePlayerSteps(player, bonus);
      if (await TurnManager.checkFinish(player)) return;
      if (await this.checkBomb(player)) return;
      return await this.resolveTile(player);
    }
  }

  static async checkBomb(player) {
    if (!player.positionIndex || player.positionIndex === GameConfig.finishIndex) return false;
    const tile = GS.board[player.positionIndex];
    if (!tile.state.hasBomb || tile.state.bombOwner === player.id) return false;
    tile.state.hasBomb = false;
    tile.state.bombOwner = null;
    GS.scene?.drawBoard();
    if (InventorySystem.consumeShield(player, "Enemy Bomb")) {
      await GS.scene?.shieldEffect(player);
      return true;
    }
    if (window.UI) window.UI.message("NỔ BOM!");
    await GS.scene?.explosion(player.positionIndex);
    player.positionIndex = 0;
    GS.scene?.revealTile(0);
    GS.scene?.updateTokens();
    return true;
  }
}