import type { Floor, HouseProject } from '../types/house';
import { polygonArea, wallLength } from './geometry';

export const SQM_TO_SQFT = 10.7639104;
export const SQFT_PER_MARLA = 225; // Standard modern housing society marla (25x45 = 1125 = 5 Marla)

export interface FloorMetrics {
  floorId: string;
  floorName: string;
  level: number;
  coveredSqM: number;
  outdoorSqM: number;
  totalSqM: number;
  coveredSqFt: number;
  outdoorSqFt: number;
  totalSqFt: number;
  roomCount: number;
  wallLengthM: number;
  doorCount: number;
  windowCount: number;
  furnitureCount: number;
}

export interface ProjectMetrics {
  floors: FloorMetrics[];
  totalCoveredSqM: number;
  totalOutdoorSqM: number;
  totalSqM: number;
  totalCoveredSqFt: number;
  totalOutdoorSqFt: number;
  totalSqFt: number;
  footprintMarla: number;
  totalRooms: number;
  totalDoors: number;
  totalWindows: number;
  totalWallLengthM: number;
}

export interface CostInputs {
  currency: string;
  greyRatePerSqFt: number;
  finishingRatePerSqFt: number;
  outdoorRateRatio: number; // e.g., 0.35 of grey+finishing for terrace tiling/parapet
}

export interface CostEstimate {
  greyCost: number;
  finishingCost: number;
  outdoorCost: number;
  grandTotal: number;
}

export const COST_PRESETS: Record<string, { label: string; inputs: CostInputs }> = {
  pkr_standard: {
    label: 'PKR · Standard Finish',
    inputs: { currency: 'PKR', greyRatePerSqFt: 2600, finishingRatePerSqFt: 2900, outdoorRateRatio: 0.25 },
  },
  pkr_luxury: {
    label: 'PKR · A+ Luxury',
    inputs: { currency: 'PKR', greyRatePerSqFt: 3000, finishingRatePerSqFt: 4500, outdoorRateRatio: 0.3 },
  },
  usd_standard: {
    label: 'USD · Standard',
    inputs: { currency: 'USD', greyRatePerSqFt: 95, finishingRatePerSqFt: 110, outdoorRateRatio: 0.28 },
  },
  gbp_standard: {
    label: 'GBP · Standard',
    inputs: { currency: 'GBP', greyRatePerSqFt: 115, finishingRatePerSqFt: 130, outdoorRateRatio: 0.25 },
  },
  aed_standard: {
    label: 'AED · Standard',
    inputs: { currency: 'AED', greyRatePerSqFt: 240, finishingRatePerSqFt: 280, outdoorRateRatio: 0.28 },
  },
  inr_standard: {
    label: 'INR · Standard',
    inputs: { currency: 'INR', greyRatePerSqFt: 1100, finishingRatePerSqFt: 1150, outdoorRateRatio: 0.25 },
  },
};

export function computeFloorMetrics(floor: Floor): FloorMetrics {
  let coveredSqM = 0;
  let outdoorSqM = 0;
  for (const r of floor.rooms) {
    const area = polygonArea(r.points);
    if (r.category === 'outdoor') outdoorSqM += area;
    else coveredSqM += area;
  }
  const totalSqM = coveredSqM + outdoorSqM;
  const wallLengthM = floor.walls.reduce((sum, w) => sum + wallLength(w), 0);
  const doorCount = floor.openings.filter((o) => o.kind === 'door').length;
  const windowCount = floor.openings.filter((o) => o.kind === 'window').length;

  return {
    floorId: floor.id,
    floorName: floor.name,
    level: floor.level,
    coveredSqM,
    outdoorSqM,
    totalSqM,
    coveredSqFt: coveredSqM * SQM_TO_SQFT,
    outdoorSqFt: outdoorSqM * SQM_TO_SQFT,
    totalSqFt: totalSqM * SQM_TO_SQFT,
    roomCount: floor.rooms.length,
    wallLengthM,
    doorCount,
    windowCount,
    furnitureCount: floor.furniture.length,
  };
}

export function computeProjectMetrics(project: HouseProject): ProjectMetrics {
  const sorted = [...project.floors].sort((a, b) => a.level - b.level);
  const floors = sorted.map(computeFloorMetrics);

  const totalCoveredSqM = floors.reduce((s, f) => s + f.coveredSqM, 0);
  const totalOutdoorSqM = floors.reduce((s, f) => s + f.outdoorSqM, 0);
  const totalSqM = totalCoveredSqM + totalOutdoorSqM;
  const groundFootprintSqFt = floors[0]?.totalSqFt ?? 0;

  return {
    floors,
    totalCoveredSqM,
    totalOutdoorSqM,
    totalSqM,
    totalCoveredSqFt: totalCoveredSqM * SQM_TO_SQFT,
    totalOutdoorSqFt: totalOutdoorSqM * SQM_TO_SQFT,
    totalSqFt: totalSqM * SQM_TO_SQFT,
    footprintMarla: groundFootprintSqFt / SQFT_PER_MARLA,
    totalRooms: floors.reduce((s, f) => s + f.roomCount, 0),
    totalDoors: floors.reduce((s, f) => s + f.doorCount, 0),
    totalWindows: floors.reduce((s, f) => s + f.windowCount, 0),
    totalWallLengthM: floors.reduce((s, f) => s + f.wallLengthM, 0),
  };
}

export function estimateConstructionCost(metrics: ProjectMetrics, inputs: CostInputs): CostEstimate {
  const greyRate = Math.max(0, Number.isFinite(inputs.greyRatePerSqFt) ? inputs.greyRatePerSqFt : 0);
  const finishRate = Math.max(
    0,
    Number.isFinite(inputs.finishingRatePerSqFt) ? inputs.finishingRatePerSqFt : 0,
  );
  const outRatio = Math.max(0, Math.min(1, Number.isFinite(inputs.outdoorRateRatio) ? inputs.outdoorRateRatio : 0.25));

  const greyCost = Math.round(metrics.totalCoveredSqFt * greyRate);
  const finishingCost = Math.round(metrics.totalCoveredSqFt * finishRate);
  const outdoorCost = Math.round(metrics.totalOutdoorSqFt * (greyRate + finishRate) * outRatio);
  return {
    greyCost,
    finishingCost,
    outdoorCost,
    grandTotal: greyCost + finishingCost + outdoorCost,
  };
}

/** Escape CSV field and neutralize spreadsheet formula injection (=, +, -, @). */
function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildRoomScheduleCsv(project: HouseProject): string {
  const rows: string[][] = [
    ['Floor', 'Level', 'Room Name', 'Category', 'Area (sq ft)', 'Area (m2)', 'Notes'],
  ];
  const sorted = [...project.floors].sort((a, b) => a.level - b.level);
  for (const fl of sorted) {
    for (const room of fl.rooms) {
      const sqm = polygonArea(room.points);
      const sqft = sqm * SQM_TO_SQFT;
      rows.push([
        fl.name,
        String(fl.level),
        room.name,
        room.category,
        sqft.toFixed(1),
        sqm.toFixed(2),
        room.notes,
      ]);
    }
  }
  return rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n');
}

export function formatMoney(amount: number, currency: string): string {
  const abs = Math.round(amount);
  return `${currency} ${abs.toLocaleString('en-US')}`;
}
