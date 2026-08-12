import Phaser from 'phaser';
import { GS, TileType, TurnState, GameConfig } from '../systems/GameState.js';
import { Utils } from '../core/utils.js';
import { InventorySystem } from '../systems/InventorySystem.js';
import { CobraPathGenerator } from '../systems/CobraPathGenerator.js';
import { DrawStyle, GameConfig as DrawConfig } from '../core/config.js';

export class GameScene extends Phaser.Scene {
  constructor() {
    super("GameScene");
  }

  create() {
    GS.scene = this;

    // Enable Matter Physics for dice
    this.matter.world.setBounds(0, 0, GameConfig.MAP_WIDTH, GameConfig.MAP_HEIGHT);
    // Invisible walls để dice không rơi ra ngoài
    this.matter.add.rectangle(-10, GameConfig.MAP_HEIGHT / 2, 20, GameConfig.MAP_HEIGHT, { isStatic: true }); // Left
    this.matter.add.rectangle(GameConfig.MAP_WIDTH + 10, GameConfig.MAP_HEIGHT / 2, 20, GameConfig.MAP_HEIGHT, { isStatic: true }); // Right
    this.matter.add.rectangle(GameConfig.MAP_WIDTH / 2, -10, GameConfig.MAP_WIDTH, 20, { isStatic: true }); // Top
    this.matter.add.rectangle(GameConfig.MAP_WIDTH / 2, GameConfig.MAP_HEIGHT + 10, GameConfig.MAP_WIDTH, 20, { isStatic: true }); // Bottom

    // Generate path nodes (screen coordinates)
    this.pathNodes = CobraPathGenerator.generate(80);

    // Layers (back to front)
    this.gBody = this.add.graphics();    // Snake body background
    this.gConnectors = this.add.graphics(); // Snakes & Ladders connectors
    this.gRibs = this.add.graphics();    // Ribs (Tiles)
    this.gTop = this.add.graphics();     // Labels, bombs, highlights

    this.labels = [];
    this.tokenObjects = [];
    this.bombTargets = [];
    this.predictionDots = [];

    this.drawBackground();
    this.drawSnakeBody();
    this.drawConnectors();
    this.drawRibs();
    this.updateTokens();

    // Click handler for bomb placement
    this.input.on("pointerdown", (pointer) => {
      if (GS.turnState !== TurnState.PLACING_BOMB) return;
      const idx = this.getTileAt(pointer.x, pointer.y);
      if (idx !== null && this.bombTargets.includes(idx)) {
        InventorySystem.placeBomb(idx);
      }
    });
  }

  // ============================================================
  // BACKGROUND & BODY
  // ============================================================

  drawBackground() {
    this.cameras.main.setBackgroundColor(DrawStyle.PAPER_BG);

    // Paper grid pattern overlay
    const gfx = this.add.graphics();
    gfx.lineStyle(0.5, DrawStyle.INK_COLOR, 0.08);
    for (let x = 0; x < GameConfig.MAP_WIDTH; x += 25) {
      gfx.beginPath();
      gfx.moveTo(x, 0);
      gfx.lineTo(x, GameConfig.MAP_HEIGHT);
      gfx.strokePath();
    }
    for (let y = 0; y < GameConfig.MAP_HEIGHT; y += 25) {
      gfx.beginPath();
      gfx.moveTo(0, y);
      gfx.lineTo(GameConfig.MAP_WIDTH, y);
      gfx.strokePath();
    }
  }

  drawSnakeBody() {
    const gfx = this.gBody;

    // 1. Outer outline (thick, sketchy)
    gfx.lineStyle(DrawStyle.STROKE_WIDTH_MAIN, DrawStyle.INK_COLOR, 0.85);
    gfx.beginPath();
    this.pathNodes.forEach((node, i) => {
      if (i === 0) gfx.moveTo(node.x, node.y);
      else gfx.lineTo(node.x, node.y);
    });
    gfx.strokePath();

    // Second pass for sketchy feel (offset)
    gfx.lineStyle(DrawStyle.STROKE_WIDTH_MAIN - 1, DrawStyle.INK_COLOR, 0.3);
    gfx.beginPath();
    this.pathNodes.forEach((node, i) => {
      if (i === 0) gfx.moveTo(node.x + 1, node.y + 1);
      else gfx.lineTo(node.x + 1, node.y + 1);
    });
    gfx.strokePath();

    // 2. Inner body fill (snake skin tone)
    gfx.lineStyle(DrawStyle.STROKE_WIDTH_MAIN * 2, DrawStyle.SNAKE_BODY, 0.4);
    gfx.beginPath();
    this.pathNodes.forEach((node, i) => {
      if (i === 0) gfx.moveTo(node.x, node.y);
      else gfx.lineTo(node.x, node.y);
    });
    gfx.strokePath();

    // 3. Head detail at FINISH
    const head = this.pathNodes[this.pathNodes.length - 1];
    this._drawSnakeHead(gfx, head.x, head.y, head.angle, DrawStyle.INK_COLOR, true);

    // 4. Tail detail at START
    const tail = this.pathNodes[0];
    this._drawSnakeTail(gfx, tail.x, tail.y, tail.angle);
  }

  _drawSnakeHead(gfx, x, y, angle, color, isFinish = false) {
    const size = DrawStyle.SNAKE_HEAD_SIZE;
    gfx.fillStyle(color, 1);

    // Triangular head pointing along path
    gfx.fillTriangle(
      x, y,
      x - Math.cos(angle - 0.6) * size, y - Math.sin(angle - 0.6) * size,
      x - Math.cos(angle + 0.6) * size, y - Math.sin(angle + 0.6) * size
    );

    // Eyes
    const eyeOffset = size * 0.5;
    const eyeX = x - Math.cos(angle) * eyeOffset;
    const eyeY = y - Math.sin(angle) * eyeOffset;
    gfx.fillStyle(0xffffff, 1);
    gfx.fillCircle(eyeX - 3, eyeY - 2, 3);
    gfx.fillCircle(eyeX + 3, eyeY - 2, 3);
    gfx.fillStyle(0x000000, 1);
    gfx.fillCircle(eyeX - 3, eyeY - 2, 1.2);
    gfx.fillCircle(eyeX + 3, eyeY - 2, 1.2);

    // Tongue (forked)
    gfx.lineStyle(2, 0xff4444, 1);
    gfx.beginPath();
    gfx.moveTo(eyeX, eyeY + 2);
    gfx.lineTo(eyeX - 4, eyeY + 8);
    gfx.moveTo(eyeX, eyeY + 2);
    gfx.lineTo(eyeX + 4, eyeY + 8);
    gfx.strokePath();
  }

  _drawSnakeTail(gfx, x, y, angle) {
    // Rattle or tapered tail
    gfx.lineStyle(2, DrawStyle.INK_COLOR, 0.6);
    for (let i = 0; i < 4; i++) {
      const offset = i * 6;
      const tx = x + Math.cos(angle) * offset;
      const ty = y + Math.sin(angle) * offset;
      const r = 6 - i;
      gfx.strokeCircle(tx, ty, r);
    }
  }

  // ============================================================
  // CONNECTORS (Snakes & Ladders) - Realistic Snake rendering
  // ============================================================

  drawConnectors() {
    this.gConnectors.clear();

    if (!GS.board) return;

    GS.board.forEach(tile => {
      if (!tile.connectionTarget) return;

      const start = this.pathNodes[tile.id];
      const end = this.pathNodes[tile.connectionTarget];
      const isLadder = tile.type === TileType.LADDER;

      if (isLadder) {
        this._drawLadder(start, end);
      } else {
        this._drawRealisticSnake(start, end);
      }
    });
  }

  _drawLadder(start, end) {
    const gfx = this.gConnectors;
    const color = 0x2980b9; // Blue ladder

    // Ladder rails (two parallel S-curves)
    const steps = 30;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    const nx = -dy / len; // Normal X
    const ny = dx / len;  // Normal Y
    const railOffset = 8;

    // Rail 1
    gfx.lineStyle(4, color, 0.9);
    gfx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      const wave = Math.sin(t * Math.PI * 2) * 15 * Math.sin(t * Math.PI);
      const px = start.x + dx * ease + nx * (railOffset + wave);
      const py = start.y + dy * ease + ny * (railOffset + wave);
      if (i === 0) gfx.moveTo(px, py);
      else gfx.lineTo(px, py);
    }
    gfx.strokePath();

    // Rail 2 (opposite side)
    gfx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      const wave = Math.sin(t * Math.PI * 2) * 15 * Math.sin(t * Math.PI);
      const px = start.x + dx * ease - nx * (railOffset + wave);
      const py = start.y + dy * ease - ny * (railOffset + wave);
      if (i === 0) gfx.moveTo(px, py);
      else gfx.lineTo(px, py);
    }
    gfx.strokePath();

    // Rungs (ngang)
    gfx.lineStyle(2, color, 0.7);
    for (let i = 2; i < steps - 2; i += 3) {
      const t = i / steps;
      const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      const wave = Math.sin(t * Math.PI * 2) * 15 * Math.sin(t * Math.PI);
      const cx = start.x + dx * ease;
      const cy = start.y + dy * ease;
      gfx.beginPath();
      gfx.moveTo(cx + nx * (railOffset + wave), cy + ny * (railOffset + wave));
      gfx.lineTo(cx - nx * (railOffset + wave), cy - ny * (railOffset + wave));
      gfx.strokePath();
    }

    // Arrow at end
    const headAngle = Math.atan2(end.y - start.y, end.x - start.x);
    gfx.fillStyle(color, 1);
    gfx.fillTriangle(
      end.x, end.y,
      end.x - Math.cos(headAngle - 0.5) * 10, end.y - Math.sin(headAngle - 0.5) * 10,
      end.x - Math.cos(headAngle + 0.5) * 10, end.y - Math.sin(headAngle + 0.5) * 10
    );
  }

  _drawRealisticSnake(start, end) {
    const gfx = this.gConnectors;
    const steps = 40;
    const colorBody = 0xe74c3c;      // Body red
    const colorScale = 0xc0392b;     // Darker for scales
    const colorBelly = 0xfab1a0;     // Light belly

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    const nx = -dy / len;
    const ny = dx / len;

    // 1. Body outline (thick, wavy)
    gfx.lineStyle(14, colorBody, 0.95);
    gfx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      // EaseInOut for smooth entry/exit
      const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      // Sine wave for S/Z shape
      const waveAmp = 35 * Math.sin(t * Math.PI);
      const wave = Math.sin(t * Math.PI * 2.5) * waveAmp;
      const px = start.x + dx * ease + nx * wave;
      const py = start.y + dy * ease + ny * wave;
      if (i === 0) gfx.moveTo(px, py);
      else gfx.lineTo(px, py);
    }
    gfx.strokePath();

    // 2. Belly stripe (lighter center line)
    gfx.lineStyle(4, colorBelly, 0.6);
    gfx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      const waveAmp = 35 * Math.sin(t * Math.PI);
      const wave = Math.sin(t * Math.PI * 2.5) * waveAmp;
      const px = start.x + dx * ease + nx * wave;
      const py = start.y + dy * ease + ny * wave;
      if (i === 0) gfx.moveTo(px, py);
      else gfx.lineTo(px, py);
    }
    gfx.strokePath();

    // 3. Scales pattern (diamond shapes along body)
    gfx.lineStyle(1.5, colorScale, 0.5);
    for (let i = 4; i < steps - 4; i += 2) {
      const t = i / steps;
      const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      const waveAmp = 35 * Math.sin(t * Math.PI);
      const wave = Math.sin(t * Math.PI * 2.5) * waveAmp;
      const px = start.x + dx * ease + nx * wave;
      const py = start.y + dy * ease + ny * wave;

      // Tangent direction
      const nextT = (i + 1) / steps;
      const nextEase = nextT < 0.5 ? 2 * nextT * nextT : -1 + (4 - 2 * nextT) * nextT;
      const nextWave = Math.sin(nextT * Math.PI * 2.5) * 35 * Math.sin(nextT * Math.PI);
      const nx2 = start.x + dx * nextEase + nx * nextWave;
      const ny2 = start.y + dy * nextEase + ny * nextWave;
      const tangentAngle = Math.atan2(ny2 - py, nx2 - px);

      // Draw scale (small V shape perpendicular to body)
      const scaleSize = 4 + 2 * Math.sin(t * Math.PI);
      const perpAngle = tangentAngle + Math.PI / 2;
      gfx.beginPath();
      gfx.moveTo(px + Math.cos(perpAngle) * scaleSize, py + Math.sin(perpAngle) * scaleSize);
      gfx.lineTo(px, py);
      gfx.lineTo(px - Math.cos(perpAngle) * scaleSize, py - Math.sin(perpAngle) * scaleSize);
      gfx.strokePath();
    }

    // 4. Head at TARGET (end)
    const headAngle = Math.atan2(end.y - start.y, end.x - start.x);
    this._drawSnakeHead(gfx, end.x, end.y, headAngle, colorScale, false);
  }

  // ============================================================
  // RIBS (TILES) - Sketchy hand-drawn style
  // ============================================================

  drawRibs() {
    this.gRibs.clear();
    this.gTop.clear();
    this.labels.forEach(l => l.destroy());
    this.labels = [];

    if (!GS.board) return;

    GS.board.forEach((tile, index) => {
      const node = this.pathNodes[index];
      if (!node) return;

      const rad = node.angle + Math.PI / 2; // Vuông góc với tiếp tuyến
      const halfW = node.width / 2;

      // Hand-drawn noise on endpoints
      const noiseLeft = (Math.random() - 0.5) * DrawStyle.ROUGHNESS;
      const noiseRight = (Math.random() - 0.5) * DrawStyle.ROUGHNESS;

      const x1 = node.x + Math.cos(rad) * (halfW + noiseLeft);
      const y1 = node.y + Math.sin(rad) * (halfW + noiseLeft);
      const x2 = node.x - Math.cos(rad) * (halfW + noiseRight);
      const y2 = node.y - Math.sin(rad) * (halfW + noiseRight);

      // Vẽ Rib (xương sườn) - Sketchy double line
      this.gRibs.lineStyle(DrawStyle.STROKE_WIDTH_RIB, DrawStyle.INK_COLOR, 0.9);
      this._drawSketchyLine(this.gRibs, x1, y1, x2, y2);

      // Fill mild white for tile background
      this.gRibs.fillStyle(DrawStyle.RIB_FILL, 0.85);
      // Small triangle fill at center for visibility
      this.gRibs.fillTriangle(node.x, node.y, x1, y1, x2, y2);

      // ===== TILE CONTENT (Type-specific rendering) =====
      if (GS.settings.mode === "BLIND" && !tile.state.revealed &&
          ![TileType.START, TileType.FINISH, TileType.CARD].includes(tile.type)) {
        // Hidden tile
        this.gRibs.fillStyle(0xa29e91, 0.7);
        this.gRibs.fillTriangle(node.x, node.y, x1, y1, x2, y2);

        // Question mark
        const label = this.add.text(node.x, node.y, "?", {
          fontFamily: '"Comic Sans MS", Arial',
          fontSize: `${16 * node.widthScale}px`,
          fontStyle: 'bold',
          color: '#fff'
        }).setOrigin(0.5);
        label.setRotation(node.angle);
        this.labels.push(label);
      } else {
        // Visible tile - render by type
        this._renderTileContent(node, tile, index);
      }

      // Bomb indicator
      if (tile.state.hasBomb) {
        this.gTop.fillStyle(0xd32f2f, 1);
        this.gTop.fillCircle(node.x, node.y, 7);
        this.gTop.fillStyle(0xff0000, 1);
        this.gTop.fillCircle(node.x, node.y, 3);
      }

      // Bomb placement highlight
      if (this.bombTargets.includes(index)) {
        this.gTop.lineStyle(3, 0xff0000, 0.8);
        this.gTop.strokeCircle(node.x, node.y, 22);
      }
    });
  }

  _renderTileContent(node, tile, index) {
    let txt = "", txtCol = DrawStyle.INK_COLOR, bgCol = 0;

    switch (tile.type) {
      case TileType.START:
        bgCol = 0xe8ca65;
        txt = "START";
        txtCol = "#3e2723";
        break;
      case TileType.FINISH:
        bgCol = 0xf4c13b;
        txt = "FINISH";
        txtCol = "#3e2723";
        break;
      case TileType.NORMAL:
        bgCol = 0xfff7db;
        break;
      case TileType.POSITIVE:
        bgCol = 0x89cc8a;
        txt = `+${tile.value}`;
        txtCol = "#174329";
        break;
      case TileType.NEGATIVE:
        bgCol = 0xb4423b;
        txt = `-${tile.value}`;
        txtCol = "#fff";
        break;
      case TileType.LADDER:
        bgCol = 0x62b9ac;
        txt = "↗";
        break;
      case TileType.SNAKE:
        bgCol = 0xe47b49;
        txt = "↘";
        break;
      case TileType.CARD:
        bgCol = 0x9065ad;
        txt = "CARD";
        break;
      case TileType.BOMB:
        bgCol = 0xdb5344;
        txt = "✹";
        break;
      case TileType.DIE:
        bgCol = 0x568cbe;
        txt = "⚄";
        break;
    }

    // Fill tile indicator (small colored triangle at center)
    if (bgCol) {
      this.gRibs.fillStyle(bgCol, 0.6);
      // Get rib endpoints again
      const rad = node.angle + Math.PI / 2;
      const halfW = node.width / 2 * 0.5; // smaller
      const x1 = node.x + Math.cos(rad) * halfW;
      const y1 = node.y + Math.sin(rad) * halfW;
      const x2 = node.x - Math.cos(rad) * halfW;
      const y2 = node.y - Math.sin(rad) * halfW;
      this.gRibs.fillTriangle(node.x, node.y, x1, y1, x2, y2);
    }

    // Text label
    if (txt) {
      const label = this.add.text(node.x, node.y, txt, {
        fontFamily: '"Comic Sans MS", Arial',
        fontSize: `${11 * node.widthScale}px`,
        fontStyle: 'bold',
        color: txtCol,
        align: 'center'
      }).setOrigin(0.5);
      label.setRotation(node.angle);
      this.labels.push(label);
    }

    // Tile number (small, top-right of tile)
    const numLabel = this.add.text(node.x + 12, node.y - 12, `${index}`, {
      fontFamily: '"Comic Sans MS", Arial',
      fontSize: '9px',
      color: DrawStyle.INK_COLOR,
      alpha: 0.5
    }).setOrigin(0.5);
    numLabel.setRotation(node.angle);
    this.labels.push(numLabel);
  }

  _drawSketchyLine(gfx, x1, y1, x2, y2) {
    // Double offset lines for hand-drawn feel
    const offset = 0.8;
    gfx.beginPath();
    gfx.moveTo(x1 + offset, y1 + offset);
    gfx.lineTo(x2 + offset, y2 + offset);
    gfx.strokePath();

    gfx.beginPath();
    gfx.moveTo(x1 - offset, y1 - offset);
    gfx.lineTo(x2 - offset, y2 - offset);
    gfx.strokePath();
  }

  // ============================================================
  // PREDICTION SYSTEM (Ghost Trail)
  // ============================================================

  showPrediction(currentIndex, steps) {
    this.hidePrediction();

    for (let i = 1; i <= steps; i++) {
      const targetIdx = currentIndex + i;
      if (targetIdx >= this.pathNodes.length) break;

      const node = this.pathNodes[targetIdx];
      const dot = this.add.circle(node.x, node.y, 8, 0xffeb3b, 0.7);
      dot.setStrokeStyle(2, 0xf57f17, 0.9);

      // Pulse animation
      this.tweens.add({
        targets: dot,
        scale: { from: 0.8, to: 1.3 },
        alpha: { from: 0.4, to: 0.8 },
        duration: 500,
        yoyo: true,
        repeat: -1,
        delay: i * 60
      });

      this.predictionDots.push(dot);
    }
  }

  hidePrediction() {
    this.predictionDots.forEach(d => d.destroy());
    this.predictionDots = [];
  }

  // ============================================================
  // PHYSICS DICE (Matter.js)
  // ============================================================

  rollPhysicalDice(callback) {
    const diceSize = GameConfig.PHYSICS_DICE_SIZE;
    const startX = 300 + Math.random() * 500;
    const startY = -100;

    // Create Matter sprite
    const dice = this.matter.add.sprite(startX, startY, null, {
      shape: { type: 'rectangle', width: diceSize, height: diceSize },
      restitution: GameConfig.DICE_BOUNCE,
      friction: 0.05,
      frictionAir: GameConfig.DICE_FRICTION_AIR,
      density: 0.005,
      chamfer: { radius: 8 } // Rounded corners
    });

    dice.setScale(1);
    dice.setRotation(Math.random() * Math.PI * 2);

    // Custom render function
    dice.renderCallback = (ctx) => {
      ctx.save();
      ctx.translate(dice.x, dice.y);
      ctx.rotate(dice.rotation);

      // Sketchy square
      ctx.strokeStyle = DrawStyle.INK_COLOR;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.roundRect(-diceSize/2, -diceSize/2, diceSize, diceSize, 8);
      ctx.stroke();

      // White fill
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Dots for face "1" (will rotate in 3D visually)
      ctx.fillStyle = DrawStyle.INK_COLOR;
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    // Hook render
    const renderListener = () => {
      if (dice.active && dice.renderCallback) {
        const graphics = this.gTop; // Use existing graphics context
        // Actually render to canvas directly via scene's renderer
        // For Matter, we use the built-in debug draw or custom
      }
    };

    // Apply initial force
    const forceY = 0.015 + Math.random() * 0.025;
    const torque = (Math.random() - 0.5) * 0.15;
    dice.applyForce({ x: (Math.random() - 0.5) * 0.008, y: forceY });
    dice.setAngularVelocity(torque);

    // Wait for settle
    const checkSettle = () => {
      if (!dice.active) return;

      const speed = dice.body ? Math.abs(dice.body.speed) : 0;
      const angVel = dice.body ? Math.abs(dice.body.angularVelocity) : 0;

      if (speed < 0.06 && angVel < 0.04) {
        // Settled!
        this.time.delayedCall(300, () => {
          const face = this._readDiceFace(dice.angle);
          dice.destroy();
          if (callback) callback(face);
        });
      } else {
        this.time.delayedCall(50, checkSettle);
      }
    };

    this.time.delayedCall(500, checkSettle); // Start checking after initial bounce
  }

  _readDiceFace(angle) {
    // Normalize angle to 0-360 degrees
    let a = (angle * 180 / Math.PI) % 360;
    if (a < 0) a += 360;

    // 360/6 = 60 degrees per face
    // Standard die opposite faces sum to 7
    if (a >= 330 || a < 30) return 1;
    if (a >= 30 && a < 90) return 6;
    if (a >= 90 && a < 150) return 2;
    if (a >= 150 && a < 210) return 5;
    if (a >= 210 && a < 270) return 3;
    return 4;
  }

  // ============================================================
  // COORDINATE & TOKEN HELPERS
  // ============================================================

  center(index) {
    if (!this.pathNodes[index]) return { x: 0, y: 0 };
    return { x: this.pathNodes[index].x, y: this.pathNodes[index].y };
  }

  getTileAt(x, y) {
    let minDst = 9999, idx = null;
    for (let i = 0; i < this.pathNodes.length; i++) {
      const node = this.pathNodes[i];
      const dst = Phaser.Math.Distance.Between(x, y, node.x, node.y);
      if (dst < 30 && dst < minDst) {
        minDst = dst;
        idx = i;
      }
    }
    return idx;
  }

  revealTile(idx) {
    if (GS.board[idx] && !GS.board[idx].state.revealed) {
      GS.board[idx].state.revealed = true;
      this.drawRibs();
    }
  }

  // ============================================================
  // ANIMATIONS & EFFECTS (Legacy compatibility)
  // ============================================================

  updateTokens() {
    this.tokenObjects.forEach(o => o.destroy());
    this.tokenObjects = [];

    const groups = {};
    GS.players.forEach(p => {
      const pos = p.positionIndex;
      if (!groups[pos]) groups[pos] = [];
      groups[pos].push(p);
    });

    const offsets = [[-10, -10], [10, -10], [-10, 10], [10, 10]];

    for (const [idxStr, players] of Object.entries(groups)) {
      const idx = Number(idxStr);
      const baseCenter = this.center(idx);

      players.forEach((p, k) => {
        const off = players.length === 1 ? [0, 0] : offsets[k];
        const x = baseCenter.x + off[0];
        const y = baseCenter.y + off[1];

        const isActive = GS.initiativeComplete && p.id === GS.currentPlayer().id;

        if (isActive) {
          const aura = this.add.circle(x, y, 18, parseInt(p.color.replace('#', '0x')), 0.3);
          this.tweens.add({ targets: aura, scale: 1.8, alpha: 0, duration: 600, repeat: -1 });
          this.tokenObjects.push(aura);
        }

        const tk = this.add.circle(x, y, isActive ? 12 : 10, parseInt(p.color.replace('#', '0x')), 1)
          .setStrokeStyle(2, 0xffffff);
        const nm = this.add.text(x, y, p.id.charAt(1), {
          fontSize: '10px', font: 'bold', color: '#fff'
        }).setOrigin(0.5);

        this.tokenObjects.push(tk, nm);
      });
    }

    if (window.UI) window.UI.updatePlayers();
  }

  playTurnEffect() {
    const player = GS.currentPlayer();
    const c = this.center(player.positionIndex);
    const flash = this.add.circle(c.x, c.y, 22, 0xffeb3b, 0.6);
    this.tweens.add({ targets: flash, alpha: 0, scale: 2.5, duration: 500, onComplete: () => flash.destroy() });
  }

  async animateDice() {
    if (window.UI) window.UI.diceRolling(true);
    for (let i = 0; i < 8; i++) {
      if (window.UI) window.UI.setDeskDie(Utils.randomInt(1, 6));
      await Utils.wait(50);
    }
    if (window.UI) window.UI.diceRolling(false);
  }

  async rollTwoDice() {
    if (window.UI) window.UI.diceRolling(true);
    for (let i = 0; i < 6; i++) {
      if (window.UI) window.UI.setDeskDie(Utils.randomInt(1, 6));
      await Utils.wait(45);
    }
    const a = Utils.randomInt(1, 6);
    if (window.UI) window.UI.setDeskDie(a);
    await Utils.wait(200);
    for (let i = 0; i < 6; i++) {
      if (window.UI) window.UI.setDeskDie(Utils.randomInt(1, 6));
      await Utils.wait(45);
    }
    const b = Utils.randomInt(1, 6);
    if (window.UI) window.UI.setDeskDie(b);
    if (window.UI) window.UI.diceRolling(false);
    return [a, b];
  }

  async rollBonusDie() {
    if (window.UI) window.UI.diceRolling(true);
    for (let i = 0; i < 7; i++) {
      if (window.UI) window.UI.setDeskDie(Utils.randomInt(1, 6));
      await Utils.wait(48);
    }
    const r = Utils.randomInt(1, 6);
    if (window.UI) window.UI.setDeskDie(r);
    if (window.UI) window.UI.diceRolling(false);
    return r;
  }

  async movePlayerSteps(player, delta) {
    const dir = delta >= 0 ? 1 : -1;
    const count = Math.abs(delta);

    for (let s = 0; s < count; s++) {
      if (dir > 0 && player.positionIndex >= GameConfig.finishIndex) break;
      if (dir < 0 && player.positionIndex <= 0) break;

      player.positionIndex = Phaser.Math.Clamp(player.positionIndex + dir, 0, GameConfig.finishIndex);
      this.revealTile(player.positionIndex);

      // Hop animation
      const c = this.center(player.positionIndex);
      this.updateTokens();
      await Utils.wait(120);
    }
    this.updateTokens();
  }

  async teleportPlayer(player, targetIdx, isLadder) {
    const startC = this.center(player.positionIndex);
    const endC = this.center(targetIdx);

    // Visual trail
    const trail = this.add.graphics();
    trail.lineStyle(4, isLadder ? 0x00796b : 0xc62828, 0.7);
    trail.beginPath();
    trail.moveTo(startC.x, startC.y);
    trail.lineTo(endC.x, endC.y);
    trail.strokePath();
    this.time.delayedCall(400, () => trail.destroy());

    player.positionIndex = targetIdx;
    this.revealTile(targetIdx);
    this.drawRibs();
    this.updateTokens();

    const txt = this.add.text(endC.x, endC.y - 30, isLadder ? "UP!" : "DOWN!", {
      fontSize: "22px", fontStyle: "bold", color: "#fff", backgroundColor: "#000", padding: { x: 8, y: 4 }
    }).setOrigin(0.5);
    this.tweens.add({ targets: txt, y: endC.y - 60, alpha: 0, duration: 800, onComplete: () => txt.destroy() });
  }

  async mathEffect(idx, text, color) {
    const c = this.center(idx);
    const t = this.add.text(c.x, c.y, text, {
      fontSize: "32px", fontStyle: "bold", color,
      stroke: '#fff', strokeThickness: 5
    }).setOrigin(0.5);
    this.tweens.add({ targets: t, y: c.y - 50, alpha: 0, duration: 900, onComplete: () => t.destroy() });
  }

  async shieldEffect(player) {
    const c = this.center(player.positionIndex);
    const g = this.add.graphics();
    g.lineStyle(5, 0x00bcd4, 1);
    g.strokeCircle(c.x, c.y, 28);
    this.tweens.add({ targets: g, alpha: 0, scale: 1.8, duration: 600, onComplete: () => g.destroy() });
  }

  async explosion(idx) {
    const c = this.center(idx);
    this.cameras.main.shake(250, 0.012);

    for (let i = 0; i < 12; i++) {
      const ang = i * (Math.PI * 2) / 12;
      const p = this.add.circle(c.x, c.y, 6, 0xffeb3b);
      this.tweens.add({
        targets: p,
        x: c.x + Math.cos(ang) * 70,
        y: c.y + Math.sin(ang) * 70,
        alpha: 0,
        scale: 0.3,
        duration: 500
      });
    }

    // Smoke puff
    const smoke = this.add.graphics();
    smoke.fillStyle(0x555555, 0.6);
    smoke.fillCircle(c.x, c.y, 30);
    this.tweens.add({ targets: smoke, alpha: 0, scale: 2, duration: 500, onComplete: () => smoke.destroy() });
  }

  async showExactMiss(player, need) {
    const c = this.center(player.positionIndex);
    const t = this.add.text(c.x, c.y - 25, `NEED ${need}`, {
      fontSize: "18px", color: "#d32f2f", backgroundColor: "#fffef0", padding: { x: 8, y: 4 }
    }).setOrigin(0.5);
    this.tweens.add({ targets: t, y: c.y - 50, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  async itemBurst(player, text, color) {
    const c = this.center(player.positionIndex);
    const t = this.add.text(c.x, c.y, text, {
      fontSize: "16px", color, backgroundColor: "#fffef0", padding: { x: 6, y: 3 }
    }).setOrigin(0.5);
    this.tweens.add({ targets: t, y: c.y - 50, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  async finishEffect(player) {
    const c = this.center(player.positionIndex);

    // Confetti burst
    for (let i = 0; i < 30; i++) {
      const p = this.add.circle(c.x, c.y, 5, Phaser.Display.Color.RandomRGB().color);
      this.tweens.add({
        targets: p,
        x: c.x + (Math.random() - 0.5) * 300,
        y: c.y + (Math.random() - 0.5) * 300 - 100,
        alpha: 0,
        duration: 1200 + Math.random() * 800,
        ease: 'Cubic.easeOut'
      });
    }

    // Winner text
    const winText = this.add.text(c.x, c.y - 80, "🏆 WINNER! 🏆", {
      fontSize: "36px", fontStyle: "bold", color: "#99332c",
      stroke: "#fff9d5", strokeThickness: 6
    }).setOrigin(0.5);
    this.tweens.add({
      targets: winText,
      y: c.y - 140,
      alpha: { from: 1, to: 0 },
      duration: 2000,
      onComplete: () => winText.destroy()
    });
  }

  setBombTargets(indices) {
    this.bombTargets = indices;
    this.drawRibs();
  }

  clearBombHighlights() {
    this.bombTargets = [];
    this.drawRibs();
  }
}