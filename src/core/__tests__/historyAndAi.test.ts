import { describe, expect, it } from 'vitest';
import { createBlankHouse } from '../sampleHouse';
import {
  beginTransaction,
  canRedo,
  canUndo,
  commitEdit,
  createHistoryState,
  endTransaction,
  redoHistory,
  undoHistory,
  updateInTransaction,
} from '../history';
import {
  buildAiPromptTemplate,
  extractAndParseAiJson,
  generateSmartHouseOffline,
} from '../aiGenerator';
import { buildHouse3DGroup, disposeObject3D } from '../houseMeshBuilder';
import { HouseParseError } from '../parser';

describe('Atomic Undo / Redo History Engine', () => {
  it('supports multi-step discrete edits, undo, and redo without missing any step', () => {
    let h = createHistoryState(createBlankHouse('Step 0'));
    expect(canUndo(h)).toBe(false);
    expect(canRedo(h)).toBe(false);

    h = commitEdit(h, (p) => ({ ...p, name: 'Step 1' }));
    h = commitEdit(h, (p) => ({ ...p, name: 'Step 2', unit: 'ft' }));
    h = commitEdit(h, (p) => ({
      ...p,
      floors: p.floors.map((fl) => ({
        ...fl,
        walls: [
          ...fl.walls,
          { id: 'w_extra', x1: 0, y1: -4, x2: 0, y2: 4, thickness: 0.14, color: '#e2e8f0' },
        ],
      })),
    }));

    expect(h.past.length).toBe(3);
    expect(h.present.floors[0].walls.length).toBe(5);

    // Undo step 3 (extra wall)
    h = undoHistory(h);
    expect(h.present.floors[0].walls.length).toBe(4);
    expect(h.present.name).toBe('Step 2');
    expect(h.present.unit).toBe('ft');

    // Undo step 2 (name + unit)
    h = undoHistory(h);
    expect(h.present.name).toBe('Step 1');
    expect(h.present.unit).toBe('m');

    // Undo step 1
    h = undoHistory(h);
    expect(h.present.name).toBe('Step 0');
    expect(canUndo(h)).toBe(false);
    expect(canRedo(h)).toBe(true);

    // Redo all 3 steps back
    h = redoHistory(h);
    expect(h.present.name).toBe('Step 1');
    h = redoHistory(h);
    expect(h.present.name).toBe('Step 2');
    expect(h.present.unit).toBe('ft');
    h = redoHistory(h);
    expect(h.present.floors[0].walls.length).toBe(5);
    expect(canRedo(h)).toBe(false);
  });

  it('collapses a continuous drag/slider transaction into exactly 1 clean undo step', () => {
    let h = createHistoryState(createBlankHouse('Drag Test'));
    const origX1 = h.present.floors[0].walls[0].x1;

    h = beginTransaction(h);
    for (let i = 1; i <= 20; i++) {
      h = updateInTransaction(h, (p) => ({
        ...p,
        floors: p.floors.map((fl) => ({
          ...fl,
          walls: fl.walls.map((w, idx) => (idx === 0 ? { ...w, x1: origX1 + i * 0.1 } : w)),
        })),
      }));
    }
    h = endTransaction(h);

    expect(h.past.length).toBe(1);
    expect(h.present.floors[0].walls[0].x1).toBeCloseTo(origX1 + 2.0, 5);

    // Single Undo returns straight to the pre-drag coordinate
    h = undoHistory(h);
    expect(h.present.floors[0].walls[0].x1).toBeCloseTo(origX1, 5);

    // Single Redo returns straight to the final dragged coordinate
    h = redoHistory(h);
    expect(h.present.floors[0].walls[0].x1).toBeCloseTo(origX1 + 2.0, 5);
  });

  it('handles undo triggered mid-transaction before blur/pointerup', () => {
    let h = createHistoryState(createBlankHouse('Original'));
    h = beginTransaction(h);
    h = updateInTransaction(h, (p) => ({ ...p, name: 'Half Typed' }));

    expect(canUndo(h)).toBe(true);
    h = undoHistory(h);
    expect(h.present.name).toBe('Original');
    expect(canRedo(h)).toBe(true);

    h = redoHistory(h);
    expect(h.present.name).toBe('Half Typed');
  });

  it('ignores no-op transactions and clears redo branch on new edits', () => {
    let h = createHistoryState(createBlankHouse('Base'));
    h = beginTransaction(h);
    h = endTransaction(h);
    expect(h.past.length).toBe(0);

    h = commitEdit(h, (p) => ({ ...p, name: 'Branch A' }));
    h = undoHistory(h);
    expect(canRedo(h)).toBe(true);

    h = commitEdit(h, (p) => ({ ...p, name: 'Branch B' }));
    expect(canRedo(h)).toBe(false);
    expect(h.present.name).toBe('Branch B');
  });
});

describe('AI House Map Generator & Untrusted LLM Output Parsing', () => {
  it('synthesizes valid multi-floor 2D/3D house plans offline from natural language', () => {
    const villa = generateSmartHouseOffline(
      '3 bedroom 2-story modern house with garage, home office, and backyard patio',
    );
    expect(villa.floors.length).toBe(2);
    expect(villa.floors[0].rooms.some((r) => r.category === 'garage')).toBe(true);
    expect(villa.floors[0].rooms.some((r) => r.category === 'outdoor')).toBe(true);
    expect(villa.floors[0].walls.length).toBeGreaterThan(6);
    expect(villa.floors[0].openings.length).toBeGreaterThan(3);

    // Confirm 3D geometry builds cleanly without error
    const group = buildHouse3DGroup({
      project: villa,
      activeFloorId: villa.floors[0].id,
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
    expect(group.children.length).toBe(3);
    disposeObject3D(group);

    // Also test regional plot size (10 marla) & compact studio
    const marla = generateSmartHouseOffline('10 marla 4 bedroom family home');
    expect(marla.floors.length).toBe(2);
    expect(marla.unit).toBe('ft');

    const studio = generateSmartHouseOffline('Compact studio 8x7m');
    expect(studio.floors.length).toBe(1);
  });

  it('extracts and validates JSON wrapped in markdown code fences', () => {
    const blank = createBlankHouse('AI Dream Home');
    const llmReply = `Sure! Here is your floor plan:\n\`\`\`json\n${JSON.stringify(blank, null, 2)}\n\`\`\`\nEnjoy!`;
    const parsed = extractAndParseAiJson(llmReply);
    expect(parsed.name).toBe('AI Dream Home');
  });

  it('builds a schema prompt containing user description', () => {
    const prompt = buildAiPromptTemplate('2 bedroom beach villa with big deck');
    expect(prompt).toContain('2 bedroom beach villa with big deck');
    expect(prompt).toContain('"schemaVersion": 1');
  });

  it('rejects hostile or malformed LLM responses at trust boundary', () => {
    expect(() => extractAndParseAiJson('Sorry, I cannot build that.')).toThrow(HouseParseError);

    const hostile = createBlankHouse();
    hostile.floors[0].rooms[0].floorColor = 'javascript:alert(1)';
    const wrapped = `\`\`\`json\n${JSON.stringify(hostile)}\n\`\`\``;
    expect(() => extractAndParseAiJson(wrapped)).toThrow(HouseParseError);
  });
});
