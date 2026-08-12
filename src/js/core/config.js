export const DEBUG = true;

export const TileType = Object.freeze({
  START: "START",
  NORMAL: "NORMAL",
  POSITIVE: "MATH_POSITIVE",
  NEGATIVE: "MATH_NEGATIVE",
  LADDER: "TELEPORT_LADDER",
  SNAKE: "TELEPORT_SNAKE",
  CARD: "DRAW_CARD",
  BOMB: "BOMB_TILE",
  DIE: "DIE_TILE",
  FINISH: "FINISH",
});

export const TurnState = Object.freeze({
  WAITING: "WAITING",
  INITIATIVE: "INITIATIVE",
  PRE_ROLL: "PRE_ROLL",
  ROLLING: "ROLLING",
  MOVING: "MOVING",
  RESOLVING: "RESOLVING",
  CARD_MODAL: "CARD_MODAL",
  PLACING_BOMB: "PLACING_BOMB",
  END_TURN: "END_TURN",
  GAME_OVER: "GAME_OVER",
});

export const GameConfig = Object.freeze({
  pathCount: 80,
  playableCount: 78,
  finishIndex: 79,
  inventoryMax: 3,
  maxEffectChain: 10,
  movementMs: 135,
  playerColors: ["#d32f2f", "#1976d2", "#388e3c", "#f39c12"],

  // BẢN ĐỒ (PHYSICS & GENERATION)
  MAP_WIDTH: 1200,
  MAP_HEIGHT: 700,
  TILE_MIN_DISTANCE: 45, // Khoảng cách tối thiểu giữa 2 ô liên tiếp (tránh chồng)
  NODE_RADIUS: 8,        // Bán kính kiểm tra va chạm giữa các nhánh không liền kề

  // VẼ CON RẮN (CONNECTOR)
  SNAKE_SCALE_SIZE: 12,
  SNAKE_HEAD_SIZE: 18,

  // XÚC XẮC VẬT LÍ
  PHYSICS_DICE_SIZE: 50,
  DICE_BOUNCE: 0.7,      // Độ nảy
  DICE_FRICTION_AIR: 0.01, // Ma sát không khí (xoay lâu mới dừng)

  // GIAO DIỆN
  PREDICTION_COLOR: 'rgba(255, 235, 59, 0.6)', // Màu vàng nhạt chấm dự đoán
});

export const DrawStyle = {
  // Màu sắc
  INK_COLOR: '#2b2b2b',           // Mực đen tuyền (Carbon black)
  PAPER_BG: '#f9f7f1',            // Giấy Kraft nhạt
  RIB_FILL: '#ffffff',            // Màu trắng cho xương sườn
  SNAKE_BODY: '#e8e4d9',          // Màu da rắn nhạt

  // Thông số vẽ tay (Sketchy)
  STROKE_WIDTH_MAIN: 3.5,         // Viền thân rắn
  STROKE_WIDTH_RIB: 2.0,          // Viền xương sườn
  ROUGHNESS: 2.5,                 // Độ lung linh/vô định của điểm cuối
  RIB_LENGTH_MIN: 30,
  RIB_LENGTH_MAX: 45,             // Độ rộng không đều

  // Thông số Kết nối (Connector)
  CONNECTOR_AMPLITUDE: 25,        // Biên độ sóng S
  CONNECTOR_FREQUENCY: 3,         // Số sóng trên 1 đoạn
  SNAKE_HEAD_SIZE: 12             // kích thước đầu rắn ở cuối connector
};