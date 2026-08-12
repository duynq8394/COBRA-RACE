import { GS, TurnState, GameConfig } from '../systems/GameState.js';
import { InventorySystem } from '../systems/InventorySystem.js';
import { TurnManager } from '../systems/TurnManager.js';
import { InitiativeManager } from '../systems/InitiativeManager.js';
import { Utils } from '../core/utils.js';
import { DEBUG } from '../core/config.js';

export class UI {
  static pCount = 2;
  static mode = "CLASSIC";
  static logs = [];

  static initialize() {
    document.querySelectorAll("#playerChoices button").forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll("#playerChoices button").forEach(o => o.classList.remove("selected"));
        btn.classList.add("selected");
        this.pCount = Number(btn.dataset.value);
      };
    });

    document.querySelectorAll("#modeChoices button").forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll("#modeChoices button").forEach(o => o.classList.remove("selected"));
        btn.classList.add("selected");
        this.mode = btn.dataset.value;
      };
    });

    document.getElementById("startButton").onclick = () => startGame(this.pCount, this.mode);
    document.getElementById("rollButton").onclick = () => TurnManager.roll();
    document.getElementById("cancelBombButton").onclick = () => TurnManager.cancelBomb();
    document.getElementById("regenerateButton").onclick = () => regenerateMap();
    document.getElementById("newGameButton").onclick = () => returnToStart();
    document.getElementById("playAgainButton").onclick = () => startGame(GS.settings.players, GS.settings.mode);
    document.getElementById("gameOverNewButton").onclick = () => returnToStart();
    document.getElementById("initiativeRollButton").onclick = () => InitiativeManager.roll();
    document.getElementById("initiativeStartButton").onclick = () => InitiativeManager.beginRace();

    this.setDeskDie(1);
  }

  static update() {
    if (!GS.players.length) return;

    const player = GS.currentPlayer();
    document.getElementById("turnDot").style.background = player.color;
    document.getElementById("turnPlayerName").textContent =
      (GS.turnState === TurnState.INITIATIVE) ? "Roll First" : player.name;

    const card = document.getElementById("turnCard");
    card.style.setProperty("--turnColor", player.color);
    card.classList.toggle("active", [TurnState.PRE_ROLL, TurnState.PLACING_BOMB].includes(GS.turnState));

    const rb = document.getElementById("rollButton");
    rb.disabled = GS.turnState !== TurnState.PRE_ROLL;

    if (GS.extraDiceArmed) {
      rb.textContent = "🎲🎲 EXTRA DICE";
      rb.style.background = "#6b4ba0";
    } else {
      rb.textContent = "ROLL DICE";
      rb.style.background = "#397bb5";
    }

    document.getElementById("cancelBombButton").style.display =
      (GS.turnState === TurnState.PLACING_BOMB) ? "block" : "none";

    document.getElementById("regenerateButton").disabled = GS.turnState !== TurnState.PRE_ROLL;

    this.updatePlayers();
    this.updateInventory();
    this.updateDebug();
  }

  static updatePlayers() {
    const container = document.getElementById("playersBar");
    container.innerHTML = "";

    GS.players.forEach((player, i) => {
      const badge = document.createElement("div");
      badge.className = "player-badge" + (GS.initiativeComplete && i === GS.currentPlayerIndex ? " active" : "");
      badge.style.setProperty("--playerColor", player.color);
      badge.innerHTML = `<span style="font-size:15px;color:${player.color}">●</span><br>P${i + 1} · ${player.positionIndex}`;
      container.appendChild(badge);
    });
  }

  static updateInventory() {
    const container = document.getElementById("inventory");
    container.innerHTML = "";

    if (!GS.players.length) return;

    const player = GS.currentPlayer();

    for (let s = 0; s < GameConfig.inventoryMax; s++) {
      const item = player.inventory[s];
      const btn = document.createElement("button");
      btn.className = "game-btn inventory-button" + (item ? "" : " empty");
      btn.textContent = item || "EMPTY";
      btn.disabled = !item || GS.turnState !== TurnState.PRE_ROLL;

      if (item) {
        btn.onclick = () => InventorySystem.useItem(s);
      }

      container.appendChild(btn);
    }
  }

  static updateDebug() {
    const panel = document.getElementById("debugPanel");

    if (!DEBUG) {
      panel.style.display = "none";
      return;
    }

    panel.style.display = "block";

    if (!GS.players.length) return;

    const pl = GS.currentPlayer();
    panel.textContent = `STATE: ${GS.turnState}\nPLAYER: ${pl.id}\nPOS: ${pl.positionIndex}\nCHAIN: ${GS.effectChainCount}`;
  }

  static setDice(text) {
    document.getElementById("diceResult").textContent = text;
  }

  static message(text) {
    document.getElementById("message").textContent = text;
  }

  static log(text) {
    this.logs.unshift(text);
    this.logs = this.logs.slice(0, 5);
    document.getElementById("eventLog").textContent = this.logs.join("\n");
  }

  static setDeskDie(value) {
    value = Math.max(1, Math.min(6, value || 1));
    const patterns = {
      1: [4],
      2: [1, 7],
      3: [1, 4, 7],
      4: [1, 2, 6, 7],
      5: [1, 2, 4, 6, 7],
      6: [1, 2, 3, 5, 6, 7],
    };

    const die = document.getElementById("deskDie");
    die.innerHTML = "";

    for (const pos of patterns[value]) {
      const pip = document.createElement("span");
      pip.className = `pip p${pos}`;
      die.appendChild(pip);
    }
  }

  static diceRolling(active) {
    document.getElementById("deskDie").classList.toggle("rolling", active);
  }

  static showModal(title, text) {
    document.getElementById("modalTitle").textContent = title;
    document.getElementById("modalText").textContent = text;
    document.getElementById("modalActions").innerHTML = "";
    document.getElementById("modal").style.display = "flex";
  }

  static hideModal() {
    document.getElementById("modal").style.display = "none";
    document.getElementById("modalActions").innerHTML = "";
  }

  static chooseCard() {
    return new Promise((resolve) => {
      this.showModal("DRAW CARD", "Pick one.");
      const actions = document.getElementById("modalActions");

      for (let i = 0; i < 3; i++) {
        const btn = document.createElement("button");
        btn.className = "game-btn card-choice";
        btn.textContent = "?";

        btn.onclick = async () => {
          actions.childNodes.forEach(c => c.disabled = true);
          const item = InventorySystem.randomItem();
          btn.animate([{ scaleX: 1 }, { scaleX: .03 }, { scaleX: 1 }], { duration: 360 });
          await Utils.wait(180);
          btn.textContent = item;
          btn.style.fontSize = "13px";
          await Utils.wait(400);
          resolve(item);
        };

        actions.appendChild(btn);
      }
    });
  }

  static chooseDiscard(player, item) {
    return new Promise((resolve) => {
      this.showModal(`FULL - Got ${item}`, "Discard what?");
      const actions = document.getElementById("modalActions");

      player.inventory.forEach((old, i) => {
        const btn = document.createElement("button");
        btn.className = "game-btn discard-choice";
        btn.textContent = `Drop ${old}`;
        btn.onclick = () => resolve(i);
        actions.appendChild(btn);
      });
    });
  }

  static showWinner(player) {
    document.getElementById("winTitle").textContent = `${player.name.toUpperCase()} WINS!`;
    document.getElementById("gameOver").style.display = "flex";
  }
}