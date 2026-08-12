import { GS, TileType, TurnState } from './GameState.js';
import { GameConfig } from '../core/config.js';
import { Utils } from '../core/utils.js';

export class InventorySystem {
  static consume(player, item) {
    const i = player.inventory.indexOf(item);
    if (i < 0) return false;
    player.inventory.splice(i, 1);
    if (window.UI) window.UI.updateInventory();
    return true;
  }

  static consumeShield(player, reason) {
    const idx = player.inventory.indexOf("SHIELD");
    if (idx < 0) return false;
    player.inventory.splice(idx, 1);
    if (window.UI) {
      window.UI.message(`SHIELD chặn: ${reason}`);
      window.UI.log(`${player.name} dùng Shield chặn ${reason}`);
      window.UI.updateInventory();
    }
    return true;
  }

  static add(player, item) {
    if (player.inventory.length >= GameConfig.inventoryMax) return false;
    player.inventory.push(item);
    if (window.UI) window.UI.updateInventory();
    return true;
  }

  static randomItem() {
    return Utils.pick(["BOMB", "SHIELD", "EXTRA_DICE"]);
  }

  static async useItem(slot) {
    if (GS.turnState !== TurnState.PRE_ROLL) return;
    const player = GS.currentPlayer();
    const item = player.inventory[slot];
    if (!item) return;
    if (item === "SHIELD") {
      if (window.UI) window.UI.message("SHIELD tự kích hoạt khi cần.");
      return;
    }
    if (item === "EXTRA_DICE") {
      if (GS.extraDiceArmed) return window.UI?.message("Đã có sẵn Extra Dice.");
      player.inventory.splice(slot, 1);
      GS.extraDiceArmed = true;
      if (window.UI) {
        window.UI.message("EXTRA DICE SẴN SÀNG!");
        window.UI.log(`${player.name} vũ khí Extra Dice`);
      }
      return;
    }
    if (item === "BOMB") {
      const targets = [];
      const pos = player.positionIndex;
      for (let k = pos + 1; k <= Math.min(GameConfig.finishIndex, pos + 5); k++) {
        const tile = GS.board[k];
        if (![TileType.START, TileType.FINISH, TileType.LADDER, TileType.SNAKE].includes(tile.type) && !tile.state.hasBomb) {
          targets.push(k);
        }
      }
      if (!targets.length) return window.UI?.message("Không có chỗ đặt bom.");
      GS.setState(TurnState.PLACING_BOMB);
      GS.bombTargets = targets;
      GS.scene?.setBombTargets(targets);
      if (window.UI) window.UI.message("Chọn ô để đặt bom.");
    }
  }

  static async placeBomb(idx) {
    if (GS.turnState !== TurnState.PLACING_BOMB) return;
    const player = GS.currentPlayer();
    if (!GS.bombTargets.includes(idx)) return;
    const i = player.inventory.indexOf("BOMB");
    if (i < 0) return;
    player.inventory.splice(i, 1);
    GS.board[idx].state.hasBomb = true;
    GS.board[idx].state.bombOwner = player.id;
    GS.scene?.clearBombHighlights();
    GS.scene?.drawBoard();
    GS.setState(TurnState.PRE_ROLL);
    if (window.UI) window.UI.message(`Đặt bom tại ${idx}.`);
  }
}