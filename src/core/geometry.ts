import type { Floor, Point2D, Room, UnitSystem, Wall } from '../types/house';

export function createId(prefix: string): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

export function distance(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function wallLength(wall: Wall): number {
  return Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1);
}

export function wallAngle(wall: Wall): number {
  return Math.atan2(wall.y2 - wall.y1, wall.x2 - wall.x1);
}

export function pointOnWall(wall: Wall, t: number): Point2D {
  return {
    x: wall.x1 + (wall.x2 - wall.x1) * t,
    y: wall.y1 + (wall.y2 - wall.y1) * t,
  };
}

/** Project point P onto segment AB, returning normalized t in [0..1] and perpendicular distance. */
export function projectPointToSegment(
  p: Point2D,
  a: Point2D,
  b: Point2D,
): { t: number; point: Point2D; dist: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) {
    return { t: 0, point: { x: a.x, y: a.y }, dist: distance(p, a) };
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const proj = { x: a.x + t * dx, y: a.y + t * dy };
  return { t, point: proj, dist: distance(p, proj) };
}

/** Polygon signed area using Shoelace formula (returns positive area in m²). */
export function polygonArea(points: Point2D[]): number {
  if (points.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

/** Centroid of a polygon (average of vertices fallback if degenerate). */
export function polygonCentroid(points: Point2D[]): Point2D {
  if (points.length === 0) return { x: 0, y: 0 };
  let area2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const cross = a.x * b.y - b.x * a.y;
    area2 += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  if (Math.abs(area2) < 1e-6) {
    const avgX = points.reduce((acc, p) => acc + p.x, 0) / points.length;
    const avgY = points.reduce((acc, p) => acc + p.y, 0) / points.length;
    return { x: avgX, y: avgY };
  }
  return { x: cx / (3 * area2), y: cy / (3 * area2) };
}

/** Ray-casting point-in-polygon check. */
export function pointInPolygon(p: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function roomBounds(room: Room): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of room.points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

export function floorBounds(floor: Floor): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  empty: boolean;
} {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const include = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const w of floor.walls) {
    include(w.x1, w.y1);
    include(w.x2, w.y2);
  }
  for (const r of floor.rooms) {
    for (const p of r.points) include(p.x, p.y);
  }
  for (const f of floor.furniture) {
    const r = Math.hypot(f.width, f.depth) / 2;
    include(f.x - r, f.y - r);
    include(f.x + r, f.y + r);
  }

  if (!Number.isFinite(minX)) {
    return { minX: -6, minY: -5, maxX: 6, maxY: 5, empty: true };
  }
  return { minX, minY, maxX, maxY, empty: false };
}

export function snapValue(val: number, gridSize: number): number {
  return Math.round(val / gridSize) * gridSize;
}

export function formatLength(meters: number, unit: UnitSystem): string {
  if (unit === 'ft') {
    const feet = meters * 3.28084;
    return `${feet.toFixed(1)} ft`;
  }
  return `${meters.toFixed(2)} m`;
}

export function formatArea(sqMeters: number, unit: UnitSystem): string {
  if (unit === 'ft') {
    const sqFt = sqMeters * 10.76391;
    return `${Math.round(sqFt)} ft²`;
  }
  return `${sqMeters.toFixed(1)} m²`;
}

export function totalFloorArea(floor: Floor): number {
  return floor.rooms.reduce((sum, r) => sum + polygonArea(r.points), 0);
}
