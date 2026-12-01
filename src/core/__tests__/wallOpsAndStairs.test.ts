import { describe, expect, it } from 'vitest';
import { createBlankHouse } from '../sampleHouse';
import {
  insertOpeningOnWall,
  moveWallConnected,
  moveWallEndpointConnected,
  resizeWallLength,
  splitWallAtMidpoint,
} from '../wallOps';
import { polygonArea, wallLength } from '../geometry';
import { buildHouse3DGroup, disposeObject3D } from '../houseMeshBuilder';
import { parseHouseProject } from '../parser';

describe('Connected Wall Operations (Smart Editing)', () => {
  it('stretches perpendicular walls and room floor automatically when dragging a linked wall', () => {
    const house = createBlankHouse();
    const fl = house.floors[0];
    // Original blank house is 10m x 8m (x: -5..5, y: -4..4 => area 80 m²)
    expect(polygonArea(fl.rooms[0].points)).toBeCloseTo(80, 4);

    // Move right wall (w_e at x=5) right by +2m
    const moved = moveWallConnected(fl, 'w_e', 2, 0, true);
    const wN = moved.walls.find((w) => w.id === 'w_n')!;
    const wE = moved.walls.find((w) => w.id === 'w_e')!;
    const wS = moved.walls.find((w) => w.id === 'w_s')!;

    expect(wE.x1).toBeCloseTo(7, 4);
    expect(wE.x2).toBeCloseTo(7, 4);
    // North & South perpendicular walls stretched seamlessly to x=7!
    expect(wN.x2).toBeCloseTo(7, 4);
    expect(wS.x2).toBeCloseTo(7, 4);
    // Room polygon stretched automatically from 80 m² to 96 m² (12m x 8m)!
    expect(polygonArea(moved.rooms[0].points)).toBeCloseTo(96, 4);
  });

  it('keeps connected corners intact when dragging a single wall endpoint', () => {
    const house = createBlankHouse();
    const fl = house.floors[0];
    // Pull top-right corner (5, -4) to (6, -5)
    const moved = moveWallEndpointConnected(fl, 'w_n', 2, { x: 6, y: -5 }, true);
    const wE = moved.walls.find((w) => w.id === 'w_e')!;
    expect(wE.x1).toBeCloseTo(6, 4);
    expect(wE.y1).toBeCloseTo(-5, 4);
  });

  it('splits a wall cleanly at midpoint and preserves existing openings', () => {
    const house = createBlankHouse();
    const fl = house.floors[0];
    // w_s has o_entry at offset 0.5
    const split = splitWallAtMidpoint(fl, 'w_s');
    expect(split).not.toBeNull();
    expect(split!.floor.walls.length).toBe(fl.walls.length + 1);
    expect(split!.floor.openings.length).toBe(1);
    expect(split!.newWallIds).toContain(split!.floor.openings[0].wallId);
  });

  it('resizes a wall to exact target length while pulling connected corners', () => {
    const house = createBlankHouse();
    const resized = resizeWallLength(house.floors[0], 'w_n', 14);
    const wN = resized.walls.find((w) => w.id === 'w_n')!;
    const wE = resized.walls.find((w) => w.id === 'w_e')!;
    expect(wallLength(wN)).toBeCloseTo(14, 3);
    // Top-right corner of perpendicular wall w_e stays connected at x=9
    expect(wE.x1).toBeCloseTo(9, 3);
    // Trapezoid area ((14 + 10) / 2) * 8 = 96 m²
    expect(polygonArea(resized.rooms[0].points)).toBeCloseTo(96, 2);
  });

  it('inserts doors and windows cleanly on a wall without colliding with existing openings', () => {
    const house = createBlankHouse();
    const first = insertOpeningOnWall(house.floors[0], 'w_n', 'window');
    expect(first).not.toBeNull();
    const second = insertOpeningOnWall(first!.floor, 'w_n', 'door');
    expect(second).not.toBeNull();
    const ops = second!.floor.openings.filter((o) => o.wallId === 'w_n');
    expect(ops.length).toBe(2);
    expect(Math.abs(ops[0].offset - ops[1].offset)).toBeGreaterThan(0.15);
  });
});

describe('All 5 Staircase Types & Under-Stair Washroom', () => {
  it('parses and builds 3D geometry cleanly for Straight, U, L, Spiral, and Stairs + Under-Bath', () => {
    const house = createBlankHouse('Stair Showcase');
    house.floors[0].furniture = [
      { id: 's1', kind: 'stairs', label: 'Straight', x: -3, y: -1, width: 1.05, depth: 3.0, height: 2.9, rotation: 0, color: '#a8a29e' },
      { id: 's2', kind: 'stairs_u', label: 'U-Shaped', x: -0.5, y: -1, width: 2.0, depth: 2.8, height: 2.9, rotation: 0, color: '#a8a29e' },
      { id: 's3', kind: 'stairs_l', label: 'L-Shaped', x: 2.5, y: -1, width: 2.2, depth: 2.6, height: 2.9, rotation: 0, color: '#a8a29e' },
      { id: 's4', kind: 'stairs_spiral', label: 'Spiral', x: -2.5, y: 2.2, width: 1.75, depth: 1.75, height: 2.9, rotation: 0, color: '#94a3b8' },
      { id: 's5', kind: 'stairs_under_bath', label: 'Stairs + Bath', x: 1.5, y: 2.0, width: 1.25, depth: 3.4, height: 2.95, rotation: 0, color: '#a8a29e' },
    ];

    const parsed = parseHouseProject(JSON.stringify(house));
    expect(parsed.floors[0].furniture.length).toBe(5);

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
    expect(group.children.length).toBe(1);
    disposeObject3D(group);
  });
});
