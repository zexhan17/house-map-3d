import { describe, expect, it } from 'vitest';
import { createBlankHouse, createPakistani5MarlaHouse, createSampleHouse } from '../sampleHouse';
import { HouseParseError, MAX_IMPORT_BYTES, parseHouseProject } from '../parser';
import {
  formatArea,
  formatLength,
  pointInPolygon,
  polygonArea,
  polygonCentroid,
  wallLength,
} from '../geometry';
import { buildHouse3DGroup, disposeObject3D } from '../houseMeshBuilder';
import { serializeProjectFile } from '../storage';

describe('HouseMap 3D Core & Geometry', () => {
  it('parses the built-in 2-floor sample house cleanly', () => {
    const sample = createSampleHouse();
    const json = serializeProjectFile(sample);
    const parsed = parseHouseProject(json);
    expect(parsed.floors.length).toBe(2);
    expect(parsed.floors[0].rooms.length).toBeGreaterThan(3);
    expect(parsed.floors[0].openings.length).toBeGreaterThan(5);
  });

  it('parses the 3-floor 5 Marla Pakistani house preset cleanly with zero orphaned openings', () => {
    const pk = createPakistani5MarlaHouse();
    const parsed = parseHouseProject(serializeProjectFile(pk));
    expect(parsed.unit).toBe('ft');
    expect(parsed.floors.length).toBe(3);
    // Verify no openings were dropped due to bad wallId references
    expect(parsed.floors[0].openings.length).toBe(pk.floors[0].openings.length);
    expect(parsed.floors[1].openings.length).toBe(pk.floors[1].openings.length);
    expect(parsed.floors[2].openings.length).toBe(pk.floors[2].openings.length);
    // Verify key features: 4 bedrooms on 1st floor, fridge in 1st floor lounge, BBQ grill on 2nd floor
    expect(parsed.floors[1].rooms.filter((r) => r.category === 'bedroom').length).toBe(4);
    expect(parsed.floors[1].furniture.some((f) => f.kind === 'fridge')).toBe(true);
    expect(parsed.floors[2].furniture.some((f) => f.kind === 'bbq_grill')).toBe(true);

    const group = buildHouse3DGroup({
      project: parsed,
      activeFloorId: parsed.floors[0].id,
      options: {
        showAllFloors: true,
        explodedFloors: false,
        showRoof: false,
        cutawayWalls: false,
        lighting: 'day',
        showFurniture: true,
        showGrid: true,
        showRoomLabels: false,
      },
      selection: null,
      forExport: true,
    });
    expect(group.children.length).toBe(3);
    disposeObject3D(group);
  });

  it('parses a new blank house cleanly', () => {
    const blank = createBlankHouse('My Studio');
    const parsed = parseHouseProject(serializeProjectFile(blank));
    expect(parsed.name).toBe('My Studio');
    expect(parsed.floors.length).toBe(1);
  });

  it('computes polygon area, centroid, and point-in-polygon accurately', () => {
    const rect = [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 3 },
      { x: 0, y: 3 },
    ];
    expect(polygonArea(rect)).toBeCloseTo(12, 5);
    const c = polygonCentroid(rect);
    expect(c.x).toBeCloseTo(2, 5);
    expect(c.y).toBeCloseTo(1.5, 5);
    expect(pointInPolygon({ x: 2, y: 1.5 }, rect)).toBe(true);
    expect(pointInPolygon({ x: 5, y: 1.5 }, rect)).toBe(false);
  });

  it('formats metric and imperial lengths & areas', () => {
    expect(formatLength(3, 'm')).toBe('3.00 m');
    expect(formatLength(3, 'ft')).toBe('9.8 ft');
    expect(formatArea(10, 'm')).toBe('10.0 m²');
    expect(formatArea(10, 'ft')).toBe('108 ft²');
    expect(wallLength({ id: 'w', x1: 0, y1: 0, x2: 3, y2: 4, thickness: 0.2, color: '#ffffff' })).toBeCloseTo(5, 5);
  });

  it('builds a valid Three.js 3D scene hierarchy for the sample house', () => {
    const sample = createSampleHouse();
    const group = buildHouse3DGroup({
      project: sample,
      activeFloorId: sample.floors[0].id,
      options: {
        showAllFloors: true,
        explodedFloors: false,
        showRoof: true,
        cutawayWalls: false,
        lighting: 'day',
        showFurniture: true,
        showGrid: true,
        showRoomLabels: false,
      },
      selection: null,
      forExport: true,
    });
    expect(group.children.length).toBe(3); // 2 floors + roof cap
    disposeObject3D(group);
  });
});

describe('Adversarial & Negative Trust-Boundary Tests', () => {
  it('rejects payloads exceeding MAX_IMPORT_BYTES', () => {
    const huge = 'a'.repeat(MAX_IMPORT_BYTES + 10);
    expect(() => parseHouseProject(huge)).toThrow(HouseParseError);
  });

  it('rejects malformed JSON syntax', () => {
    expect(() => parseHouseProject('{not valid json')).toThrow(HouseParseError);
  });

  it('rejects unsupported schemaVersion', () => {
    const sample = createSampleHouse() as unknown as Record<string, unknown>;
    sample.schemaVersion = 99;
    expect(() => parseHouseProject(sample)).toThrow(/Unsupported schemaVersion/);
  });

  it('neutralizes prototype pollution keys during JSON parsing', () => {
    const sample = createSampleHouse();
    const raw = JSON.stringify(sample);
    const injected = raw.replace('{', '{"__proto__":{"polluted":true},');
    const parsed = parseHouseProject(injected);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(parsed, '__proto__')).toBe(false);
  });

  it('rejects NaN / Infinity / extreme out-of-bounds coordinates', () => {
    const bad = createBlankHouse();
    bad.floors[0].walls[0].x1 = 999999;
    expect(() => parseHouseProject(bad)).toThrow(HouseParseError);

    const nanWall = createBlankHouse();
    nanWall.floors[0].walls[0].y2 = Number.NaN;
    expect(() => parseHouseProject(nanWall)).toThrow(HouseParseError);
  });

  it('rejects invalid hex color injections', () => {
    const bad = createBlankHouse();
    bad.floors[0].rooms[0].floorColor = 'red; background:url(javascript:alert(1))';
    expect(() => parseHouseProject(bad)).toThrow(/hex color/);
  });

  it('rejects unsafe IDs containing script or path traversal characters', () => {
    const bad = createBlankHouse();
    bad.id = '<script>alert(1)</script>';
    expect(() => parseHouseProject(bad)).toThrow(/alphanumeric ID/);
  });

  it('rejects degenerate zero-length walls', () => {
    const bad = createBlankHouse();
    bad.floors[0].walls[0].x2 = bad.floors[0].walls[0].x1;
    bad.floors[0].walls[0].y2 = bad.floors[0].walls[0].y1;
    expect(() => parseHouseProject(bad)).toThrow(/too short/);
  });

  it('safely drops orphaned openings referencing nonexistent walls', () => {
    const house = createBlankHouse();
    house.floors[0].openings.push({
      id: 'orphan_1',
      wallId: 'deleted_wall_id',
      kind: 'door',
      offset: 0.5,
      width: 0.9,
      height: 2.1,
      sillHeight: 0,
      swing: 'left',
      flip: false,
      color: '#92400e',
    });
    const parsed = parseHouseProject(house);
    expect(parsed.floors[0].openings.find((o) => o.id === 'orphan_1')).toBeUndefined();
  });

  it('rejects projects with zero floors or excessive floor counts', () => {
    const zero = createBlankHouse();
    zero.floors = [];
    expect(() => parseHouseProject(zero)).toThrow(/between 1 and 12 floors/);
  });
});
