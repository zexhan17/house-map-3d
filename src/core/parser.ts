import type {
  Floor,
  FurnitureItem,
  FurnitureKind,
  HouseProject,
  Opening,
  OpeningKind,
  Point2D,
  Room,
  RoomCategory,
  UnitSystem,
  Wall,
} from '../types/house';

/**
 * Strict Trust-Boundary Parser ("Parse, Don't Validate")
 * Every external payload (uploaded .json file, localStorage entry, URL share hash)
 * MUST pass through parseHouseProject() before touching app state or WebGL.
 */

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB hard cap
const MAX_FLOORS = 12;
const MAX_WALLS_PER_FLOOR = 800;
const MAX_ROOMS_PER_FLOOR = 200;
const MAX_OPENINGS_PER_FLOOR = 600;
const MAX_FURNITURE_PER_FLOOR = 500;
const MAX_POINTS_PER_ROOM = 64;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const VALID_UNITS = new Set<UnitSystem>(['m', 'ft']);
const VALID_OPENING_KINDS = new Set<OpeningKind>(['door', 'window', 'arch']);
const VALID_ROOM_CATEGORIES = new Set<RoomCategory>([
  'living',
  'bedroom',
  'kitchen',
  'bathroom',
  'dining',
  'office',
  'hallway',
  'outdoor',
  'garage',
  'storage',
  'other',
]);
const VALID_FURNITURE_KINDS = new Set<FurnitureKind>([
  'bed',
  'sofa',
  'table',
  'desk',
  'kitchen_counter',
  'toilet',
  'bathtub',
  'sink',
  'wardrobe',
  'tv_unit',
  'plant',
  'stairs',
  'stairs_l',
  'stairs_u',
  'stairs_spiral',
  'stairs_under_bath',
  'chair',
  'car',
  'fridge',
  'bbq_grill',
]);

export class HouseParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'HouseParseError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseFiniteNumber(
  value: unknown,
  field: string,
  min: number,
  max: number,
  fallback?: number,
): number {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new HouseParseError(`Field "${field}" must be a finite number.`);
  }
  if (value < min || value > max) {
    throw new HouseParseError(`Field "${field}" (${value}) is out of bounds [${min}, ${max}].`);
  }
  return value;
}

function parseString(
  value: unknown,
  field: string,
  maxLen: number,
  fallback?: string,
): string {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== 'string') {
    throw new HouseParseError(`Field "${field}" must be a string.`);
  }
  return value.trim().slice(0, maxLen);
}

function parseId(value: unknown, field: string): string {
  const s = parseString(value, field, 64);
  if (!s || !/^[a-zA-Z0-9_-]+$/.test(s)) {
    throw new HouseParseError(`Field "${field}" must be a valid alphanumeric ID.`);
  }
  return s;
}

function parseColor(value: unknown, field: string, fallback: string): string {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !HEX_COLOR_RE.test(value)) {
    throw new HouseParseError(`Field "${field}" must be a 6-digit hex color (e.g. #e2e8f0).`);
  }
  return value.toLowerCase();
}

function parsePoint2D(value: unknown, field: string): Point2D {
  if (!isRecord(value)) {
    throw new HouseParseError(`Point "${field}" must be an object.`);
  }
  return {
    x: parseFiniteNumber(value.x, `${field}.x`, -500, 500),
    y: parseFiniteNumber(value.y, `${field}.y`, -500, 500),
  };
}

function parseWall(raw: unknown, idx: number): Wall {
  if (!isRecord(raw)) throw new HouseParseError(`walls[${idx}] must be an object.`);
  const x1 = parseFiniteNumber(raw.x1, `walls[${idx}].x1`, -500, 500);
  const y1 = parseFiniteNumber(raw.y1, `walls[${idx}].y1`, -500, 500);
  const x2 = parseFiniteNumber(raw.x2, `walls[${idx}].x2`, -500, 500);
  const y2 = parseFiniteNumber(raw.y2, `walls[${idx}].y2`, -500, 500);
  if (Math.hypot(x2 - x1, y2 - y1) < 0.05) {
    throw new HouseParseError(`walls[${idx}] is too short (< 0.05m).`);
  }
  const height =
    raw.height !== undefined
      ? parseFiniteNumber(raw.height, `walls[${idx}].height`, 0.3, 12)
      : undefined;
  return {
    id: parseId(raw.id, `walls[${idx}].id`),
    x1,
    y1,
    x2,
    y2,
    thickness: parseFiniteNumber(raw.thickness, `walls[${idx}].thickness`, 0.05, 1.5, 0.16),
    ...(height !== undefined ? { height } : {}),
    color: parseColor(raw.color, `walls[${idx}].color`, '#f1f5f9'),
  };
}

function parseRoom(raw: unknown, idx: number): Room {
  if (!isRecord(raw)) throw new HouseParseError(`rooms[${idx}] must be an object.`);
  if (!Array.isArray(raw.points) || raw.points.length < 3 || raw.points.length > MAX_POINTS_PER_ROOM) {
    throw new HouseParseError(`rooms[${idx}].points must contain 3 to ${MAX_POINTS_PER_ROOM} points.`);
  }
  const category = (raw.category ?? 'other') as RoomCategory;
  if (typeof category !== 'string' || !VALID_ROOM_CATEGORIES.has(category)) {
    throw new HouseParseError(`rooms[${idx}].category is invalid.`);
  }
  return {
    id: parseId(raw.id, `rooms[${idx}].id`),
    name: parseString(raw.name, `rooms[${idx}].name`, 80) || 'Room',
    category,
    points: raw.points.map((pt, j) => parsePoint2D(pt, `rooms[${idx}].points[${j}]`)),
    floorColor: parseColor(raw.floorColor, `rooms[${idx}].floorColor`, '#e2e8f0'),
    notes: parseString(raw.notes, `rooms[${idx}].notes`, 500, ''),
  };
}

function parseOpening(raw: unknown, idx: number, validWallIds: Set<string>): Opening | null {
  if (!isRecord(raw)) throw new HouseParseError(`openings[${idx}] must be an object.`);
  const wallId = parseId(raw.wallId, `openings[${idx}].wallId`);
  if (!validWallIds.has(wallId)) {
    // Drop orphaned openings pointing to deleted walls safely
    return null;
  }
  const kind = raw.kind as OpeningKind;
  if (typeof kind !== 'string' || !VALID_OPENING_KINDS.has(kind)) {
    throw new HouseParseError(`openings[${idx}].kind must be "door", "window", or "arch".`);
  }
  const swing = raw.swing === 'right' ? 'right' : 'left';
  return {
    id: parseId(raw.id, `openings[${idx}].id`),
    wallId,
    kind,
    offset: parseFiniteNumber(raw.offset, `openings[${idx}].offset`, 0.02, 0.98),
    width: parseFiniteNumber(raw.width, `openings[${idx}].width`, 0.3, 12),
    height: parseFiniteNumber(raw.height, `openings[${idx}].height`, 0.3, 6),
    sillHeight: parseFiniteNumber(raw.sillHeight, `openings[${idx}].sillHeight`, 0, 5, kind === 'window' ? 0.9 : 0),
    swing,
    flip: Boolean(raw.flip),
    color: parseColor(raw.color, `openings[${idx}].color`, kind === 'door' ? '#92400e' : '#38bdf8'),
  };
}

function parseFurniture(raw: unknown, idx: number): FurnitureItem {
  if (!isRecord(raw)) throw new HouseParseError(`furniture[${idx}] must be an object.`);
  const kind = raw.kind as FurnitureKind;
  if (typeof kind !== 'string' || !VALID_FURNITURE_KINDS.has(kind)) {
    throw new HouseParseError(`furniture[${idx}].kind is invalid.`);
  }
  return {
    id: parseId(raw.id, `furniture[${idx}].id`),
    kind,
    label: parseString(raw.label, `furniture[${idx}].label`, 60) || kind,
    x: parseFiniteNumber(raw.x, `furniture[${idx}].x`, -500, 500),
    y: parseFiniteNumber(raw.y, `furniture[${idx}].y`, -500, 500),
    width: parseFiniteNumber(raw.width, `furniture[${idx}].width`, 0.1, 20),
    depth: parseFiniteNumber(raw.depth, `furniture[${idx}].depth`, 0.1, 20),
    height: parseFiniteNumber(raw.height, `furniture[${idx}].height`, 0.05, 10),
    rotation: parseFiniteNumber(raw.rotation, `furniture[${idx}].rotation`, -Math.PI * 4, Math.PI * 4, 0),
    color: parseColor(raw.color, `furniture[${idx}].color`, '#94a3b8'),
  };
}

function parseFloor(raw: unknown, idx: number): Floor {
  if (!isRecord(raw)) throw new HouseParseError(`floors[${idx}] must be an object.`);
  if (!Array.isArray(raw.walls) || raw.walls.length > MAX_WALLS_PER_FLOOR) {
    throw new HouseParseError(`floors[${idx}].walls must be an array (max ${MAX_WALLS_PER_FLOOR}).`);
  }
  if (!Array.isArray(raw.rooms) || raw.rooms.length > MAX_ROOMS_PER_FLOOR) {
    throw new HouseParseError(`floors[${idx}].rooms must be an array (max ${MAX_ROOMS_PER_FLOOR}).`);
  }
  if (!Array.isArray(raw.openings) || raw.openings.length > MAX_OPENINGS_PER_FLOOR) {
    throw new HouseParseError(`floors[${idx}].openings must be an array (max ${MAX_OPENINGS_PER_FLOOR}).`);
  }
  if (!Array.isArray(raw.furniture) || raw.furniture.length > MAX_FURNITURE_PER_FLOOR) {
    throw new HouseParseError(`floors[${idx}].furniture must be an array (max ${MAX_FURNITURE_PER_FLOOR}).`);
  }

  const walls = raw.walls.map((w, i) => parseWall(w, i));
  const wallIds = new Set(walls.map((w) => w.id));
  const rooms = raw.rooms.map((r, i) => parseRoom(r, i));
  const openings: Opening[] = [];
  for (let i = 0; i < raw.openings.length; i++) {
    const parsed = parseOpening(raw.openings[i], i, wallIds);
    if (parsed) openings.push(parsed);
  }
  const furniture = raw.furniture.map((f, i) => parseFurniture(f, i));

  return {
    id: parseId(raw.id, `floors[${idx}].id`),
    name: parseString(raw.name, `floors[${idx}].name`, 60) || `Floor ${idx + 1}`,
    level: parseFiniteNumber(raw.level, `floors[${idx}].level`, -5, 20, idx),
    elevation: parseFiniteNumber(raw.elevation, `floors[${idx}].elevation`, -20, 100, idx * 3),
    wallHeight: parseFiniteNumber(raw.wallHeight, `floors[${idx}].wallHeight`, 1.5, 10, 2.8),
    slabThickness: parseFiniteNumber(raw.slabThickness, `floors[${idx}].slabThickness`, 0.05, 1, 0.2),
    walls,
    rooms,
    openings,
    furniture,
  };
}

/** Reject dangerous prototype-pollution keys anywhere in raw JSON text or parsed objects. */
function safeJsonParse(rawText: string): unknown {
  if (rawText.length > MAX_IMPORT_BYTES) {
    throw new HouseParseError(`Project file exceeds maximum allowed size (${MAX_IMPORT_BYTES / (1024 * 1024)} MB).`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText, (key, value) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        return undefined;
      }
      return value;
    });
  } catch {
    throw new HouseParseError('Invalid JSON syntax in project file.');
  }
  return parsed;
}

export function parseHouseProject(input: unknown): HouseProject {
  const raw = typeof input === 'string' ? safeJsonParse(input) : input;

  if (!isRecord(raw)) {
    throw new HouseParseError('Project root must be a JSON object.');
  }
  if (raw.schemaVersion !== 1) {
    throw new HouseParseError(`Unsupported schemaVersion "${String(raw.schemaVersion)}". Expected 1.`);
  }
  const unit = (raw.unit ?? 'm') as UnitSystem;
  if (typeof unit !== 'string' || !VALID_UNITS.has(unit)) {
    throw new HouseParseError(`Invalid unit "${String(unit)}". Expected "m" or "ft".`);
  }
  if (!Array.isArray(raw.floors) || raw.floors.length < 1 || raw.floors.length > MAX_FLOORS) {
    throw new HouseParseError(`Project must have between 1 and ${MAX_FLOORS} floors.`);
  }

  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    id: parseId(raw.id, 'id'),
    name: parseString(raw.name, 'name', 100) || 'Untitled House',
    description: parseString(raw.description, 'description', 500, ''),
    unit,
    createdAt: parseString(raw.createdAt, 'createdAt', 40, now),
    updatedAt: parseString(raw.updatedAt, 'updatedAt', 40, now),
    floors: raw.floors.map((f, i) => parseFloor(f, i)),
  };
}
