import { GS, TurnState, TileType } from './GameState.js';
import { Utils } from '../core/utils.js';

export class InitiativeManager {
  static results = {};
  static candidates = [];
  static queue = [];
  static round = 1;
  static winner = null;
  static locked = false;

  static start() {
    this.results = {};
    this.candidates = [...GS.players.keys()];
    this.queue = this.candidates.slice();
    this.round = 1;
    this.winner = null;
    this.locked = false;
    GS.initiativeComplete = false;
    GS.setState(TurnState.INITIATIVE);

    const overlay = document.getElementById("initiativeOverlay");
    const rollBtn = document.getElementById("initiativeRollButton");
    const startBtn = document.getElementById("initiativeStartButton");

    overlay.style.display = "flex";
    rollBtn.style.display = "inline-block";
    rollBtn.disabled = false;
    startBtn.style.display = "none";

    this.render();
  }

  static render() {
    const rows = document.getElementById("initiativeRows");
    rows.innerHTML = "";
    const current = this.queue.length ? this.queue[0] : null;

    GS.players.forEach((player, i) => {
      const row = document.createElement("div");
      row.className = "initiative-row" +
        (i === current && this.winner === null ? " current" : "") +
        (i === this.winner ? " winner" : "");
      row.style.setProperty("--playerColor", player.color);

      let note = "";
      if (this.round > 1 && this.candidates.includes(i) && this.winner === null) {
        note = `<div class="tie-note">TIE · ROUND ${this.round}</div>`;
      }
      if (i === this.winner) {
        note = `<div class="tie-note" style="color:#64811b">FIRST!</div>`;
      }
      row.innerHTML = `
        <div class="initiative-token">${i + 1}</div>
        <div><b>${player.name}</b>${note}</div>
        <div class="initiative-score">${this.results[i] ?? "—"}</div>
      `;
      rows.appendChild(row);
    });
  }

  static async roll() {
    if (this.locked || this.winner !== null || !this.queue.length) return;
    this.locked = true;

    const btn = document.getElementById("initiativeRollButton");
    btn.disabled = true;

    const idx = this.queue[0];
    window.UI?.diceRolling(true);

    for (let i = 0; i < 8; i++) {
      window.UI?.setDeskDie(Utils.randomInt(1, 6));
      await Utils.wait(50);
    }

    const val = Utils.randomInt(1, 6);
    window.UI?.setDeskDie(val);
    window.UI?.diceRolling(false);

    this.results[idx] = val;
    this.queue.shift();
    this.render();
    await Utils.wait(300);

    if (this.queue.length) {
      this.locked = false;
      btn.disabled = false;
      this.render();
      return;
    }

    const max = Math.max(...Object.values(this.results));
    const tied = this.candidates.filter(i => this.results[i] === max);

    if (tied.length === 1) {
      this.winner = tied[0];
      GS.currentPlayerIndex = this.winner;
      GS.players.forEach((p, i) => p.status.isActiveTurn = (i === this.winner));
      this.render();
      btn.style.display = "none";
      document.getElementById("initiativeStartButton").style.display = "inline-block";
      this.locked = false;
      return;
    }

    this.round++;
    this.candidates = tied.slice();
    this.queue = tied.slice();
    this.candidates.forEach(i => delete this.results[i]);
    this.render();
    document.getElementById("initiativeMessage").textContent = "Tie! Reroll.";
    btn.disabled = false;
    this.locked = false;
  }

  static beginRace() {
    if (this.winner === null) return;
    document.getElementById("initiativeOverlay").style.display = "none";
    GS.initiativeComplete = true;
    if (window.UI) {
      window.UI.setDice("Dice: —");
      window.UI.message(`${GS.players[this.winner].name} đi đầu.`);
    }
    TurnManager.startTurn();
  }
}

// Import TurnManager here to avoid circular dependency
import { TurnManager } from './TurnManager.js';