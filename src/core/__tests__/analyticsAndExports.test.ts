import { describe, expect, it } from 'vitest';
import { createPakistani5MarlaHouse } from '../sampleHouse';
import {
  COST_PRESETS,
  buildRoomScheduleCsv,
  computeProjectMetrics,
  estimateConstructionCost,
} from '../analytics';
import { buildFloorSvg } from '../exportSvg';
import { buildHouse3DGroup, disposeObject3D } from '../houseMeshBuilder';

describe('Area Analytics, Cost Estimator & Exports', () => {
  it('computes accurate 5 Marla footprint, covered vs outdoor area, and cost estimate', () => {
    const pk = createPakistani5MarlaHouse();
    const metrics = computeProjectMetrics(pk);

    // 25 ft * 45 ft = 1125 sq ft => 5.00 Marla!
    expect(metrics.footprintMarla).toBeCloseTo(5.0, 1);
    expect(metrics.floors.length).toBe(3);
    expect(metrics.totalOutdoorSqFt).toBeGreaterThan(600); // Front BBQ roof + Back terrace
    expect(metrics.totalCoveredSqFt).toBeGreaterThan(2500);

    const cost = estimateConstructionCost(metrics, COST_PRESETS.pkr_standard.inputs);
    expect(cost.grandTotal).toBe(cost.greyCost + cost.finishingCost + cost.outdoorCost);
    expect(cost.grandTotal).toBeGreaterThan(0);
  });

  it('neutralizes CSV formula injection in room schedule exports', () => {
    const pk = createPakistani5MarlaHouse();
    pk.floors[0].rooms[0].name = '=CMD|" /C calc"!A0';
    pk.floors[0].rooms[0].notes = '+SUM(A1:A10)';

    const csv = buildRoomScheduleCsv(pk);
    expect(csv).toContain("'=CMD");
    expect(csv).toContain("'+SUM(A1:A10)");
  });

  it('generates valid XML-escaped 2D architectural SVG without XSS injection', () => {
    const pk = createPakistani5MarlaHouse();
    pk.name = 'House <script>alert(1)</script> & Co';
    const svg = buildFloorSvg(pk, pk.floors[0]);

    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; Co');
  });

  it('builds Smart Roof covering only enclosed indoor rooms and Exploded Floors vertically', () => {
    const pk = createPakistani5MarlaHouse();
    const group = buildHouse3DGroup({
      project: pk,
      activeFloorId: pk.floors[0].id,
      options: {
        showAllFloors: true,
        explodedFloors: true,
        showRoof: true,
        cutawayWalls: false,
        lighting: 'evening',
        showFurniture: true,
        showGrid: true,
        showRoomLabels: true,
      },
      selection: null,
      forExport: false,
    });

    // 3 floor groups + 1 Smart_Roof_Cap group
    expect(group.children.length).toBe(4);
    const roofGroup = group.children.find((c) => c.name === 'Smart_Roof_Cap');
    expect(roofGroup).toBeDefined();
    // 2nd floor has 4 enclosed indoor rooms (Bedroom, Mumty, Bath, Store) and 2 outdoor terraces excluded!
    expect(roofGroup!.children.length).toBe(4);

    // Exploded floors have extra vertical separation
    expect(group.children[1].position.y).toBeGreaterThan(pk.floors[1].elevation + 2.0);
    expect(group.children[2].position.y).toBeGreaterThan(pk.floors[2].elevation + 4.5);

    disposeObject3D(group);
  });
});
