import { GameConfig, DrawStyle } from '../core/config.js';

/**
 * COBRA PATH GENERATOR - Advanced Version
 * Tạo ra đường đi hình con rắn với:
 * - Khử chồng chéo (Anti-Collision)
 * - Nội suy Catmull-Rom mượt mà
 * - Góc quay tính toán chính xác cho Ribs
 * - Tọa độ màn hình thực (pixels)
 */
export class CobraPathGenerator {
  static generate(total = 80) {
    // 1. Các điểm điều khiển (Control Points) tạo hình dạng Cobra
    const controlPoints = this._getControlPoints();

    // 2. Nội suy Catmull-Rom để có đường cong mượt
    let rawPoints = this._catmullRomInterpolate(controlPoints, total);

    // 3. ANTI-COLLISION: Giải quyết chồng chéo khi uốn khúc
    rawPoints = this._resolveCollisions(rawPoints);

    // 4. Tính góc quay và độ rộng tại mỗi điểm
    return rawPoints.map((p, i) => ({
      index: i,
      x: p.x,
      y: p.y,
      angle: this._calculateAngle(rawPoints, i),
      width: DrawStyle.RIB_LENGTH_MIN + Math.random() * (DrawStyle.RIB_LENGTH_MAX - DrawStyle.RIB_LENGTH_MIN),
      // Scale cho đầu rắn (flare effect)
      widthScale: (i === total - 1) ? 1.5 : 1.0
    }));
  }

  static _getControlPoints() {
    // Hình dạng: Start dưới trái -> Vòng U to trái -> Ngang giữa -> Xuống phải -> Zigzag lên Finish
    return [
      { x: 100, y: 550 }, // Start (đuôi)
      { x: 250, y: 580 },
      { x: 400, y: 520 },
      { x: 350, y: 300 }, // Đỉnh vòng U lớn trái
      { x: 150, y: 200 },
      { x: 300, y: 180 }, // Ngang sang giữa
      { x: 600, y: 220 }, // Chéo xuống
      { x: 800, y: 400 }, // Vòng phải
      { x: 950, y: 500 }, // Đáy phải
      { x: 850, y: 450 }, // Cong vào trong
      { x: 950, y: 320 }, // Zigzag 1
      { x: 1050, y: 150 } // Finish (đầu)
    ];
  }

  /**
   * Nội suy Catmull-Rom - tạo đường cong mượt qua các control points
   * Mượt hơn linear interpolation nhiều
   */
  static _catmullRomInterpolate(controlPoints, totalPoints) {
    const result = [];

    // Mở rộng mảng để xử lý đầu/cuối
    const points = [
      controlPoints[0],           // Duplicate first
      ...controlPoints,
      controlPoints[controlPoints.length - 1] // Duplicate last
    ];

    const segments = controlPoints.length - 1;
    const pointsPerSegment = totalPoints / segments;

    for (let seg = 0; seg < segments; seg++) {
      const p0 = points[seg];
      const p1 = points[seg + 1];
      const p2 = points[seg + 2];
      const p3 = points[seg + 3];

      const count = (seg === segments - 1) ? Math.ceil(pointsPerSegment) : Math.floor(pointsPerSegment);

      for (let i = 0; i < count; i++) {
        const t = i / count;
        const point = this._catmullRom(t, p0, p1, p2, p3);
        result.push(point);
      }
    }

    // Đảm bảo đúng số lượng điểm
    return result.slice(0, totalPoints);
  }

  static _catmullRom(t, p0, p1, p2, p3) {
    const t2 = t * t;
    const t3 = t2 * t;

    // Catmull-Rom basis matrix
    const x = 0.5 * (
      (2 * p1.x) +
      (-p0.x + p2.x) * t +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3
    );

    const y = 0.5 * (
      (2 * p1.y) +
      (-p0.y + p2.y) * t +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3
    );

    return { x, y };
  }

  /**
   * ANTI-COLLISION: đẩy các điểm quá gần nhau ra xa
   * Quan trọng để tránhRibs chồng chéo khi rắn uốn nhiều
   */
  static _resolveCollisions(points) {
    const minDist = GameConfig.TILE_MIN_DISTANCE;
    const iterations = 8; // Lặp nhiều lần để ổn định

    for (let iter = 0; iter < iterations; iter++) {
      let moved = false;

      for (let i = 0; i < points.length; i++) {
        for (let j = 0; j < points.length; j++) {
          if (Math.abs(i - j) <= 3) continue; // Cho phép điểm liền kề (ribs sát nhau)

          const dx = points[i].x - points[j].x;
          const dy = points[i].y - points[j].y;
          const distSq = dx * dx + dy * dy;
          const minDistSq = minDist * minDist;

          if (distSq > 0 && distSq < minDistSq) {
            const dist = Math.sqrt(distSq);
            // Force-based repulsion: đẩy nhẹ theo vector
            const force = (minDist - dist) / minDist * 0.4;
            const pushX = (dx / dist) * force * minDist;
            const pushY = (dy / dist) * force * minDist;

            points[i].x += pushX;
            points[i].y += pushY;
            moved = true;
          }
        }
      }

      if (!moved) break; // Đã ổn định
    }

    return points;
  }

  /**
   * Tính góc tiếp tuyến tại index (để xoay Rib vuông góc với đường đi)
   * Sử dụng central difference để chính xác nhất
   */
  static _calculateAngle(points, index) {
    const len = points.length;
    const prev = points[Math.max(0, index - 1)];
    const next = points[Math.min(len - 1, index + 1)];

    // Góc radian (Phaser dùng radian)
    return Math.atan2(next.y - prev.y, next.x - prev.x);
  }
}