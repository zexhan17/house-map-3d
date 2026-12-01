import type { Floor, Opening, OpeningKind, Point2D, Wall } from '../types/house';
import { createId, distance, wallAngle, wallLength } from './geometry';

const CORNER_EPS = 0.06;

function nearPt(a: Point2D, b: Point2D): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) <= CORNER_EPS;
}

/**
 * Moves a wall by (dx, dy) relative to origFloor.
 * When `connected` is true, automatically stretches all touching perpendicular walls
 * AND attached room polygon corners so the floor plan stays watertight!
 */
export function moveWallConnected(
  origFloor: Floor,
  wallId: string,
  dx: number,
  dy: number,
  connected: boolean,
): Floor {
  const origWall = origFloor.walls.find((w) => w.id === wallId);
  if (!origWall) return origFloor;

  const p1: Point2D = { x: origWall.x1, y: origWall.y1 };
  const p2: Point2D = { x: origWall.x2, y: origWall.y2 };
  const np1: Point2D = { x: Number((p1.x + dx).toFixed(3)), y: Number((p1.y + dy).toFixed(3)) };
  const np2: Point2D = { x: Number((p2.x + dx).toFixed(3)), y: Number((p2.y + dy).toFixed(3)) };

  const walls = origFloor.walls.map((w) => {
    if (w.id === wallId) {
      return { ...w, x1: np1.x, y1: np1.y, x2: np2.x, y2: np2.y };
    }
    if (!connected) return w;

    let nx1 = w.x1;
    let ny1 = w.y1;
    let nx2 = w.x2;
    let ny2 = w.y2;
    let changed = false;

    if (nearPt({ x: w.x1, y: w.y1 }, p1)) {
      nx1 = np1.x;
      ny1 = np1.y;
      changed = true;
    } else if (nearPt({ x: w.x1, y: w.y1 }, p2)) {
      nx1 = np2.x;
      ny1 = np2.y;
      changed = true;
    }

    if (nearPt({ x: w.x2, y: w.y2 }, p1)) {
      nx2 = np1.x;
      ny2 = np1.y;
      changed = true;
    } else if (nearPt({ x: w.x2, y: w.y2 }, p2)) {
      nx2 = np2.x;
      ny2 = np2.y;
      changed = true;
    }

    if (!changed || Math.hypot(nx2 - nx1, ny2 - ny1) < 0.15) return w;
    return { ...w, x1: nx1, y1: ny1, x2: nx2, y2: ny2 };
  });

  const rooms = connected
    ? origFloor.rooms.map((r) => ({
        ...r,
        points: r.points.map((pt) => {
          if (nearPt(pt, p1)) return { ...np1 };
          if (nearPt(pt, p2)) return { ...np2 };
          return pt;
        }),
      }))
    : origFloor.rooms;

  return { ...origFloor, walls, rooms };
}

/**
 * Moves one endpoint of a wall to `targetPos`.
 * When `connected` is true, moves all touching wall corners & room vertices along with it!
 */
export function moveWallEndpointConnected(
  origFloor: Floor,
  wallId: string,
  end: 1 | 2,
  targetPos: Point2D,
  connected: boolean,
): Floor {
  const origWall = origFloor.walls.find((w) => w.id === wallId);
  if (!origWall) return origFloor;

  const anchor: Point2D = end === 1 ? { x: origWall.x2, y: origWall.y2 } : { x: origWall.x1, y: origWall.y1 };
  if (distance(anchor, targetPos) < 0.2) return origFloor;

  const origPt: Point2D = end === 1 ? { x: origWall.x1, y: origWall.y1 } : { x: origWall.x2, y: origWall.y2 };
  const nextPt: Point2D = {
    x: Number(targetPos.x.toFixed(3)),
    y: Number(targetPos.y.toFixed(3)),
  };

  const walls = origFloor.walls.map((w) => {
    if (w.id === wallId) {
      return end === 1
        ? { ...w, x1: nextPt.x, y1: nextPt.y }
        : { ...w, x2: nextPt.x, y2: nextPt.y };
    }
    if (!connected) return w;

    let nx1 = w.x1;
    let ny1 = w.y1;
    let nx2 = w.x2;
    let ny2 = w.y2;
    let changed = false;

    if (nearPt({ x: w.x1, y: w.y1 }, origPt)) {
      nx1 = nextPt.x;
      ny1 = nextPt.y;
      changed = true;
    }
    if (nearPt({ x: w.x2, y: w.y2 }, origPt)) {
      nx2 = nextPt.x;
      ny2 = nextPt.y;
      changed = true;
    }

    if (!changed || Math.hypot(nx2 - nx1, ny2 - ny1) < 0.15) return w;
    return { ...w, x1: nx1, y1: ny1, x2: nx2, y2: ny2 };
  });

  const rooms = connected
    ? origFloor.rooms.map((r) => ({
        ...r,
        points: r.points.map((pt) => (nearPt(pt, origPt) ? { ...nextPt } : pt)),
      }))
    : origFloor.rooms;

  return { ...origFloor, walls, rooms };
}

/**
 * Splits a wall cleanly at its midpoint, preserving and re-mapping all doors/windows!
 */
export function splitWallAtMidpoint(
  floor: Floor,
  wallId: string,
): { floor: Floor; newWallIds: [string, string] } | null {
  const wall = floor.walls.find((w) => w.id === wallId);
  if (!wall || wallLength(wall) < 0.6) return null;

  const mx = Number(((wall.x1 + wall.x2) / 2).toFixed(3));
  const my = Number(((wall.y1 + wall.y2) / 2).toFixed(3));
  const idA = createId('wall');
  const idB = createId('wall');

  const wallA: Wall = { ...wall, id: idA, x2: mx, y2: my };
  const wallB: Wall = { ...wall, id: idB, x1: mx, y1: my };

  const walls = floor.walls.flatMap((w) => (w.id === wallId ? [wallA, wallB] : [w]));
  const openings = floor.openings.map((op) => {
    if (op.wallId !== wallId) return op;
    if (op.offset <= 0.5) {
      return {
        ...op,
        wallId: idA,
        offset: Number(Math.max(0.1, Math.min(0.9, op.offset * 2)).toFixed(3)),
      };
    }
    return {
      ...op,
      wallId: idB,
      offset: Number(Math.max(0.1, Math.min(0.9, (op.offset - 0.5) * 2)).toFixed(3)),
    };
  });

  return { floor: { ...floor, walls, openings }, newWallIds: [idA, idB] };
}

/**
 * Resizes a wall along its direction to an exact target length (in meters),
 * pulling connected corners at endpoint 2 cleanly.
 */
export function resizeWallLength(floor: Floor, wallId: string, newLengthM: number): Floor {
  const wall = floor.walls.find((w) => w.id === wallId);
  if (!wall || !Number.isFinite(newLengthM) || newLengthM < 0.3 || newLengthM > 60) return floor;
  const ang = wallAngle(wall);
  const nextEnd: Point2D = {
    x: wall.x1 + Math.cos(ang) * newLengthM,
    y: wall.y1 + Math.sin(ang) * newLengthM,
  };
  return moveWallEndpointConnected(floor, wallId, 2, nextEnd, true);
}

/**
 * One-click smart placement of a Door or Window on a selected wall,
 * picking an unobstructed offset along the wall.
 */
export function insertOpeningOnWall(
  floor: Floor,
  wallId: string,
  kind: OpeningKind,
): { floor: Floor; openingId: string } | null {
  const wall = floor.walls.find((w) => w.id === wallId);
  if (!wall) return null;
  const len = wallLength(wall);
  if (len < 0.6) return null;

  const existing = floor.openings.filter((o) => o.wallId === wallId);
  const candidates = [0.5, 0.28, 0.72, 0.18, 0.82];
  let chosenOffset = 0.5;
  for (const t of candidates) {
    if (!existing.some((o) => Math.abs(o.offset - t) * len < Math.max(0.9, o.width))) {
      chosenOffset = t;
      break;
    }
  }

  const defaultW = kind === 'door' ? 0.92 : kind === 'window' ? 1.5 : 1.4;
  const width = Math.max(0.45, Math.min(defaultW, Number((len * 0.72).toFixed(2))));
  const openingId = createId(kind);
  const newOp: Opening = {
    id: openingId,
    wallId,
    kind,
    offset: chosenOffset,
    width,
    height: kind === 'window' ? 1.35 : 2.15,
    sillHeight: kind === 'window' ? 0.85 : 0,
    swing: 'left',
    flip: false,
    color: kind === 'door' ? '#92400e' : kind === 'window' ? '#38bdf8' : '#94a3b8',
  };

  return {
    floor: { ...floor, openings: [...floor.openings, newOp] },
    openingId,
  };
}
