import type {
  Floor,
  FurnitureItem,
  HouseProject,
  Opening,
  Room,
  RoomCategory,
  UnitSystem,
  Wall,
} from '../types/house';
import { createId } from './geometry';
import { ROOM_CATEGORY_PRESETS } from './catalog';
import { parseHouseProject } from './parser';

export type AiProvider = 'gemini' | 'openrouter' | 'openai' | 'ollama';

export interface AiApiRequest {
  provider: AiProvider;
  apiKey: string;
  model: string;
  description: string;
  customBaseUrl?: string;
}

export const AI_PROVIDER_DEFAULTS: Record<
  AiProvider,
  { label: string; model: string; requiresKey: boolean; hint: string }
> = {
  gemini: {
    label: 'Google Gemini (Free tier available)',
    model: 'gemini-2.5-flash',
    requiresKey: true,
    hint: 'Get a free API key at aistudio.google.com — works directly in the browser.',
  },
  openrouter: {
    label: 'OpenRouter (Multi-model)',
    model: 'google/gemini-2.5-flash',
    requiresKey: true,
    hint: 'Works with Claude, GPT, Gemini, and free community models via openrouter.ai.',
  },
  openai: {
    label: 'OpenAI',
    model: 'gpt-4o-mini',
    requiresKey: true,
    hint: 'Uses your OpenAI API key directly from your browser.',
  },
  ollama: {
    label: 'Local Ollama (100% Free & Private)',
    model: 'qwen2.5:7b',
    requiresKey: false,
    hint: 'Connects to http://localhost:11434 (run with OLLAMA_ORIGINS=* for browser CORS).',
  },
};

/**
 * Generates a strict schema-guided prompt that works with any LLM
 * (ChatGPT, Claude, Gemini, Ollama, or Antigravity chat).
 */
export function buildAiPromptTemplate(description: string): string {
  const cleanDesc = description.trim() || 'A modern 3-bedroom 2-story family house with open kitchen, living room, garage, and backyard patio';
  return `You are an expert residential architect. Design a realistic, structurally coherent 2D/3D house floor plan matching the user's request and output ONLY valid JSON matching the exact HouseMap 3D Schema v1 below (no markdown commentary outside the JSON).

USER REQUEST:
${cleanDesc}

COORDINATE & DESIGN RULES:
- All coordinates & dimensions are in METERS, centered around (0, 0). North is -Y, South is +Y, East is +X, West is -X.
- Every room must have a closed rectangular or polygonal "points" array (in meters) that fits cleanly inside the perimeter walls without overlapping other rooms.
- Every wall needs a unique alphanumeric "id" (only letters, numbers, "_", "-"), finite x1,y1,x2,y2 (length >= 0.5m), thickness (0.22 exterior, 0.14 interior), and 6-digit hex color (e.g. "#f1f5f9").
- Every opening (door/window/arch) MUST reference an existing "wallId" on the SAME floor, with "offset" in [0.15, 0.85], realistic width/height, and sillHeight (0 for door/arch, 0.85 for window).
- Include realistic furniture items inside rooms using ONLY these kinds:
  "bed", "sofa", "table", "desk", "kitchen_counter", "toilet", "bathtub", "sink", "wardrobe", "tv_unit", "plant", "stairs", "stairs_u", "stairs_l", "stairs_spiral", "stairs_under_bath", "chair", "car", "fridge", "bbq_grill".
- Room "category" MUST be one of:
  "living", "bedroom", "kitchen", "bathroom", "dining", "office", "hallway", "outdoor", "garage", "storage", "other".
- All colors MUST be 6-digit hex codes like "#dfd3c3".
- For multi-story houses: Floor 0 has level: 0, elevation: 0, wallHeight: 2.9, slabThickness: 0.2; Floor 1 has level: 1, elevation: 3.1, wallHeight: 2.75, slabThickness: 0.2.

EXACT JSON SCHEMA:
{
  "schemaVersion": 1,
  "id": "ai_house_01",
  "name": "Short House Name",
  "description": "1-2 sentence architectural summary",
  "unit": "m",
  "floors": [
    {
      "id": "floor_0",
      "name": "Ground Floor",
      "level": 0,
      "elevation": 0,
      "wallHeight": 2.9,
      "slabThickness": 0.2,
      "walls": [
        { "id": "w1", "x1": -6, "y1": -4.5, "x2": 6, "y2": -4.5, "thickness": 0.22, "color": "#f1f5f9" }
      ],
      "rooms": [
        {
          "id": "r1",
          "name": "Living Room",
          "category": "living",
          "points": [{ "x": -6, "y": -4.5 }, { "x": 0, "y": -4.5 }, { "x": 0, "y": 4.5 }, { "x": -6, "y": 4.5 }],
          "floorColor": "#d6c3a5",
          "notes": "Brief room highlight"
        }
      ],
      "openings": [
        {
          "id": "o1",
          "wallId": "w1",
          "kind": "window",
          "offset": 0.5,
          "width": 1.8,
          "height": 1.35,
          "sillHeight": 0.85,
          "swing": "left",
          "flip": false,
          "color": "#38bdf8"
        }
      ],
      "furniture": [
        {
          "id": "f1",
          "kind": "sofa",
          "label": "Sofa",
          "x": -3,
          "y": 2,
          "width": 2.2,
          "depth": 0.9,
          "height": 0.82,
          "rotation": 0,
          "color": "#475569"
        }
      ]
    }
  ]
}

Output ONLY the raw valid JSON object now.`;
}

/**
 * Extracts a JSON object from raw LLM output (handling markdown fences or prose)
 * and parses it strictly through our trust-boundary HouseProject parser.
 */
export function extractAndParseAiJson(rawOutput: string): HouseProject {
  const trimmed = rawOutput.trim();
  if (!trimmed) {
    throw new Error('Empty response — paste or generate a valid HouseMap JSON object.');
  }

  // Prefer fenced ```json ... ``` block if present
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  let candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  // Otherwise locate outermost { ... }
  if (!candidate.startsWith('{')) {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      candidate = candidate.slice(firstBrace, lastBrace + 1);
    }
  }

  return parseHouseProject(candidate);
}

/**
 * Automatic In-App AI Generation (BYOK — 100% client-side fetch directly to provider).
 */
export async function generateHouseWithApi(req: AiApiRequest): Promise<HouseProject> {
  const prompt = buildAiPromptTemplate(req.description);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 50_000);

  try {
    let rawText = '';

    if (req.provider === 'gemini') {
      const apiKey = req.apiKey.trim();
      if (!apiKey) throw new Error('Please enter your Google Gemini API key.');
      const model = encodeURIComponent(req.model.trim() || AI_PROVIDER_DEFAULTS.gemini.model);
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.4,
            responseMimeType: 'application/json',
          },
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`Gemini API error (${res.status}): ${errBody.slice(0, 180) || res.statusText}`);
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      rawText = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    } else {
      let endpoint: string;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };

      if (req.provider === 'openai') {
        if (!req.apiKey.trim()) throw new Error('Please enter your OpenAI API key.');
        endpoint = 'https://api.openai.com/v1/chat/completions';
        headers.Authorization = `Bearer ${req.apiKey.trim()}`;
      } else if (req.provider === 'openrouter') {
        if (!req.apiKey.trim()) throw new Error('Please enter your OpenRouter API key.');
        endpoint = 'https://openrouter.ai/api/v1/chat/completions';
        headers.Authorization = `Bearer ${req.apiKey.trim()}`;
        headers['HTTP-Referer'] = window.location.origin;
        headers['X-Title'] = 'HouseMap 3D';
      } else {
        const base = (req.customBaseUrl?.trim() || 'http://localhost:11434').replace(/\/$/, '');
        if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(base) && !base.startsWith('https://')) {
          throw new Error('Ollama URL must use http://localhost, http://127.0.0.1, or https://.');
        }
        endpoint = `${base}/v1/chat/completions`;
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: req.model.trim() || AI_PROVIDER_DEFAULTS[req.provider].model,
          temperature: 0.35,
          messages: [
            { role: 'system', content: 'You output strictly valid JSON conforming to HouseMap 3D Schema v1.' },
            { role: 'user', content: prompt },
          ],
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`AI API error (${res.status}): ${errBody.slice(0, 180) || res.statusText}`);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      rawText = data.choices?.[0]?.message?.content ?? '';
    }

    return extractAndParseAiJson(rawText);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('AI request timed out after 50 seconds. Try a faster model or simpler prompt.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

/* ==================== Offline Smart Procedural Layout Synthesizer ==================== */

interface ParsedSpec {
  title: string;
  bedrooms: number;
  bathrooms: number;
  floors: number;
  hasGarage: boolean;
  hasOffice: boolean;
  hasPatio: boolean;
  hasDining: boolean;
  widthM: number;
  depthM: number;
  unit: UnitSystem;
}

function parseNaturalDescription(desc: string): ParsedSpec {
  const lower = desc.toLowerCase();

  // Floors
  let floors = 1;
  const floorMatch = lower.match(/(\d)\s*(?:story|storey|stories|floor|floors|level|levels)/);
  if (floorMatch) {
    floors = Math.max(1, Math.min(3, Number(floorMatch[1])));
  } else if (/\b(two|2|double|duplex)\b/.test(lower) && /\b(story|storey|floor|duplex)\b/.test(lower)) {
    floors = 2;
  } else if (/\bthree\s*(?:story|storey|floor)/.test(lower)) {
    floors = 3;
  }

  // Bedrooms
  let bedrooms = 2;
  const bhkMatch = lower.match(/(\d)\s*bhk/);
  const bedMatch = lower.match(/(\d)\s*(?:bed|bedroom|bedrooms|br)\b/);
  if (bhkMatch) {
    bedrooms = Math.max(1, Math.min(6, Number(bhkMatch[1])));
  } else if (bedMatch) {
    bedrooms = Math.max(1, Math.min(6, Number(bedMatch[1])));
  } else if (/\bstudio\b/.test(lower)) {
    bedrooms = 1;
  } else if (/\b(villa|mansion|large|big)\b/.test(lower)) {
    bedrooms = 4;
    if (!floorMatch) floors = 2;
  }

  // Auto-upgrade to 2 floors if >= 4 bedrooms and user didn't specify single-story
  if (bedrooms >= 4 && !floorMatch && !/\b(single|one|1)\s*(?:story|storey|floor)\b/.test(lower)) {
    floors = 2;
  }

  // Bathrooms
  let bathrooms = Math.max(1, Math.min(4, Math.ceil(bedrooms / 1.8)));
  const bathMatch = lower.match(/(\d)\s*(?:bath|bathroom|bathrooms|ba)\b/);
  if (bathMatch) {
    bathrooms = Math.max(1, Math.min(4, Number(bathMatch[1])));
  }

  const hasGarage = /\b(garage|car\s*park|carport|parking)\b/.test(lower);
  const hasOffice = /\b(office|study|workspace|studio|library)\b/.test(lower);
  const hasPatio = /\b(patio|terrace|deck|garden|backyard|courtyard|balcony|lawn)\b/.test(lower);
  const hasDining = /\b(dining)\b/.test(lower) || bedrooms >= 3;
  const unit: UnitSystem = /\b(ft|feet|sqft|sq\s*ft|marla|kanal)\b/.test(lower) ? 'ft' : 'm';

  // Dimensions (explicit WxD or Marla/Kanal presets or smart default)
  let widthM = bedrooms >= 3 ? 13 : 10.5;
  let depthM = bedrooms >= 3 ? 9.5 : 8.5;

  const dimMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:x|by|×)\s*(\d+(?:\.\d+)?)\s*(ft|feet|m|meters?)?/);
  if (dimMatch) {
    const rawW = Number(dimMatch[1]);
    const rawD = Number(dimMatch[2]);
    const isFeet = dimMatch[3]?.startsWith('f');
    const factor = isFeet ? 0.3048 : 1;
    widthM = Math.max(6, Math.min(26, Number((rawW * factor).toFixed(1))));
    depthM = Math.max(6, Math.min(22, Number((rawD * factor).toFixed(1))));
  } else if (/\b5\s*marla\b/.test(lower)) {
    widthM = 7.6; // ~25 ft
    depthM = 13.7; // ~45 ft
    floors = Math.max(floors, 2);
  } else if (/\b10\s*marla\b/.test(lower)) {
    widthM = 10.7; // ~35 ft
    depthM = 19.8; // ~65 ft
    floors = Math.max(floors, 2);
  } else if (/\b1\s*kanal\b/.test(lower)) {
    widthM = 15.2; // ~50 ft
    depthM = 24.0; // ~80 ft
    floors = Math.max(floors, 2);
  }

  if (hasGarage) widthM = Math.min(24, widthM + 2.5);

  const title =
    desc.trim().length > 0 && desc.trim().length <= 42
      ? desc.trim()
      : `${bedrooms}BR ${floors > 1 ? `${floors}-Story ` : ''}${hasGarage ? 'Garage ' : ''}Residence`;

  return {
    title,
    bedrooms,
    bathrooms,
    floors,
    hasGarage,
    hasOffice,
    hasPatio,
    hasDining,
    widthM: Number(widthM.toFixed(1)),
    depthM: Number(depthM.toFixed(1)),
    unit,
  };
}

interface BoxRoomSpec {
  name: string;
  category: RoomCategory;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  notes: string;
}

/**
 * Generates a complete, walled, doored, windowed, furnished HouseProject
 * directly in the browser from a natural-language prompt (zero API key needed).
 */
export function generateSmartHouseOffline(description: string): HouseProject {
  const spec = parseNaturalDescription(description);
  const now = new Date().toISOString();
  const floors: Floor[] = [];

  const groundBedrooms =
    spec.floors === 1 ? spec.bedrooms : spec.bedrooms >= 3 ? 1 : 0;
  let remainingBeds = spec.bedrooms - groundBedrooms;

  for (let level = 0; level < spec.floors; level++) {
    const isGround = level === 0;
    const isTop = level === spec.floors - 1;
    const bedsOnFloor = isGround
      ? groundBedrooms
      : isTop
        ? remainingBeds
        : Math.ceil(remainingBeds / (spec.floors - level));
    if (!isGround) remainingBeds -= bedsOnFloor;

    const floor = buildProceduralFloor({
      level,
      spec,
      bedsOnFloor: Math.max(0, bedsOnFloor),
      includeGarage: isGround && spec.hasGarage,
      includePatio: isGround && spec.hasPatio,
      includeOffice: (isGround && spec.floors === 1 && spec.hasOffice) || (level === 1 && spec.hasOffice),
      multiStory: spec.floors > 1,
    });
    floors.push(floor);
  }

  const project: HouseProject = {
    schemaVersion: 1,
    id: createId('smart'),
    name: spec.title,
    description: description.trim() || `Generated ${spec.bedrooms}-bedroom, ${spec.floors}-floor home layout.`,
    unit: spec.unit,
    createdAt: now,
    updatedAt: now,
    floors,
  };

  return parseHouseProject(project);
}

function buildProceduralFloor(params: {
  level: number;
  spec: ParsedSpec;
  bedsOnFloor: number;
  includeGarage: boolean;
  includePatio: boolean;
  includeOffice: boolean;
  multiStory: boolean;
}): Floor {
  const { level, spec, bedsOnFloor, includeGarage, includePatio, includeOffice, multiStory } = params;
  const W = spec.widthM;
  const D = spec.depthM;
  const xL = -W / 2;
  const xR = W / 2;
  const yT = -D / 2;
  const yB = D / 2;

  const boxRooms: BoxRoomSpec[] = [];

  if (level === 0) {
    // Ground floor zoning:
    // Optional Garage on right wing; Main living zone on left/center; Kitchen/Dining top; Guest/Bath right-back
    const garageW = includeGarage ? Math.min(3.8, W * 0.3) : 0;
    const mainRight = xR - garageW;
    const mainW = mainRight - xL;
    const splitX = Number((xL + mainW * 0.56).toFixed(2));
    const splitY = Number((yT + D * 0.46).toFixed(2));

    // Left-Bottom: Living Room
    boxRooms.push({
      name: 'Living Room',
      category: 'living',
      x1: xL,
      y1: splitY,
      x2: splitX,
      y2: yB,
      notes: 'Primary south-facing living lounge with wide windows.',
    });

    // Left-Top: Kitchen & Dining
    boxRooms.push({
      name: spec.hasDining ? 'Kitchen & Dining' : 'Kitchen',
      category: 'kitchen',
      x1: xL,
      y1: yT,
      x2: splitX,
      y2: splitY,
      notes: 'Open-plan kitchen with prep counter and dining area.',
    });

    // Right-Bottom: Entry Hall + Bathroom
    const hallSplitX = Number((splitX + (mainRight - splitX) * 0.5).toFixed(2));
    boxRooms.push({
      name: multiStory ? 'Entry & Stairs' : 'Entry Foyer',
      category: 'hallway',
      x1: splitX,
      y1: splitY,
      x2: hallSplitX,
      y2: yB,
      notes: multiStory ? 'Main entry foyer with staircase to upper level.' : 'Main front entrance foyer.',
    });
    boxRooms.push({
      name: 'Ground Bath',
      category: 'bathroom',
      x1: hallSplitX,
      y1: splitY,
      x2: mainRight,
      y2: yB,
      notes: 'Full bathroom with vanity, toilet, and tub.',
    });

    // Right-Top: Bedroom(s) or Office / Dining
    const topRightZones: Array<{ name: string; category: RoomCategory; notes: string }> = [];
    for (let i = 0; i < bedsOnFloor; i++) {
      topRightZones.push({
        name: i === 0 ? (spec.floors === 1 ? 'Master Bedroom' : 'Guest Bedroom') : `Bedroom ${i + 1}`,
        category: 'bedroom',
        notes: 'Ground-floor bedroom with natural light and wardrobe.',
      });
    }
    if (includeOffice) {
      topRightZones.push({
        name: 'Home Office',
        category: 'office',
        notes: 'Dedicated quiet study and workstation.',
      });
    }
    if (topRightZones.length === 0) {
      topRightZones.push({
        name: 'Dining / Family Room',
        category: 'dining',
        notes: 'Spacious dining and family gathering area.',
      });
    }

    const sliceH = (splitY - yT) / topRightZones.length;
    topRightZones.forEach((z, idx) => {
      boxRooms.push({
        name: z.name,
        category: z.category,
        x1: splitX,
        y1: Number((yT + idx * sliceH).toFixed(2)),
        x2: mainRight,
        y2: Number((yT + (idx + 1) * sliceH).toFixed(2)),
        notes: z.notes,
      });
    });

    if (includeGarage) {
      boxRooms.push({
        name: 'Garage',
        category: 'garage',
        x1: mainRight,
        y1: yT,
        x2: xR,
        y2: yB,
        notes: 'Attached covered parking garage.',
      });
    }
  } else {
    // Upper Floor: Central landing + bedrooms + bathroom + optional office
    const upperRooms: Array<{ name: string; category: RoomCategory; notes: string }> = [];
    for (let i = 0; i < Math.max(1, bedsOnFloor); i++) {
      upperRooms.push({
        name: level === 1 && i === 0 ? 'Master Bedroom' : `Bedroom ${level * 2 + i}`,
        category: 'bedroom',
        notes: i === 0 ? 'Spacious primary suite with king bed and wardrobe.' : 'Bright upper-level bedroom.',
      });
    }
    if (includeOffice) {
      upperRooms.push({
        name: 'Home Office',
        category: 'office',
        notes: 'Upstairs studio workspace.',
      });
    }
    upperRooms.push({
      name: `Level ${level} Bath`,
      category: 'bathroom',
      notes: 'Upper-level full bathroom.',
    });

    const splitY = Number((yT + D * 0.5).toFixed(2));
    const topCount = Math.ceil(upperRooms.length / 2);
    const topRooms = upperRooms.slice(0, topCount);
    const botRooms = upperRooms.slice(topCount);

    const topW = W / topRooms.length;
    topRooms.forEach((r, i) => {
      boxRooms.push({
        ...r,
        x1: Number((xL + i * topW).toFixed(2)),
        y1: yT,
        x2: Number((xL + (i + 1) * topW).toFixed(2)),
        y2: splitY,
      });
    });

    const botSlots = [{ name: 'Upper Landing', category: 'hallway' as RoomCategory, notes: 'Central staircase landing.' }, ...botRooms];
    const botW = W / botSlots.length;
    botSlots.forEach((r, i) => {
      boxRooms.push({
        ...r,
        x1: Number((xL + i * botW).toFixed(2)),
        y1: splitY,
        x2: Number((xL + (i + 1) * botW).toFixed(2)),
        y2: yB,
      });
    });
  }

  // Deduplicated wall segment builder from room rectangles
  const walls: Wall[] = [];
  const edgeKeys = new Map<string, { wall: Wall; count: number; isExterior: boolean }>();

  const addSegment = (x1: number, y1: number, x2: number, y2: number) => {
    // Normalize direction so identical shared edges collapse cleanly
    const forward = x1 < x2 || (x1 === x2 && y1 < y2);
    const ax = forward ? x1 : x2;
    const ay = forward ? y1 : y2;
    const bx = forward ? x2 : x1;
    const by = forward ? y2 : y1;
    if (Math.hypot(bx - ax, by - ay) < 0.2) return;

    const key = `${ax.toFixed(2)},${ay.toFixed(2)}|${bx.toFixed(2)},${by.toFixed(2)}`;
    const existing = edgeKeys.get(key);
    if (existing) {
      existing.count += 1;
      existing.isExterior = false;
      existing.wall.thickness = 0.14;
      existing.wall.color = '#e2e8f0';
    } else {
      const isExt =
        Math.abs(ax - xL) < 0.05 && Math.abs(bx - xL) < 0.05 ||
        Math.abs(ax - xR) < 0.05 && Math.abs(bx - xR) < 0.05 ||
        Math.abs(ay - yT) < 0.05 && Math.abs(by - yT) < 0.05 ||
        Math.abs(ay - yB) < 0.05 && Math.abs(by - yB) < 0.05;
      const wall: Wall = {
        id: createId(`w${level}`),
        x1: ax,
        y1: ay,
        x2: bx,
        y2: by,
        thickness: isExt ? 0.22 : 0.14,
        color: isExt ? '#f1f5f9' : '#e2e8f0',
      };
      edgeKeys.set(key, { wall, count: 1, isExterior: isExt });
      walls.push(wall);
    }
  };

  const rooms: Room[] = [];
  const furniture: FurnitureItem[] = [];

  for (const br of boxRooms) {
    addSegment(br.x1, br.y1, br.x2, br.y1);
    addSegment(br.x2, br.y1, br.x2, br.y2);
    addSegment(br.x2, br.y2, br.x1, br.y2);
    addSegment(br.x1, br.y2, br.x1, br.y1);

    rooms.push({
      id: createId(`r${level}`),
      name: br.name,
      category: br.category,
      points: [
        { x: br.x1, y: br.y1 },
        { x: br.x2, y: br.y1 },
        { x: br.x2, y: br.y2 },
        { x: br.x1, y: br.y2 },
      ],
      floorColor: ROOM_CATEGORY_PRESETS[br.category].floorColor,
      notes: br.notes,
    });

    furniture.push(...furnishBoxRoom(br, multiStory && level === 0));
  }

  // Optional outdoor patio deck (no walls, just floor slab + plants)
  if (includePatio) {
    rooms.push({
      id: createId(`r${level}`),
      name: 'Garden Patio',
      category: 'outdoor',
      points: [
        { x: xL, y: Number((yT - 2.4).toFixed(2)) },
        { x: Number((xL + Math.min(W * 0.65, 7.5)).toFixed(2)), y: Number((yT - 2.4).toFixed(2)) },
        { x: Number((xL + Math.min(W * 0.65, 7.5)).toFixed(2)), y: yT },
        { x: xL, y: yT },
      ],
      floorColor: ROOM_CATEGORY_PRESETS.outdoor.floorColor,
      notes: 'Outdoor terrace deck.',
    });
    furniture.push({
      id: createId('f'),
      kind: 'plant',
      label: 'Patio Plant',
      x: Number((xL + 0.7).toFixed(2)),
      y: Number((yT - 1.7).toFixed(2)),
      width: 0.6,
      depth: 0.6,
      height: 1.35,
      rotation: 0,
      color: '#16a34a',
    });
  }

  // Place doors on interior walls & front entrance, windows on exterior walls
  const openings: Opening[] = [];
  let placedFrontDoor = false;

  for (const entry of edgeKeys.values()) {
    const w = entry.wall;
    const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
    if (len < 1.2) continue;

    if (!entry.isExterior) {
      // Interior connecting door
      openings.push({
        id: createId('op'),
        wallId: w.id,
        kind: 'door',
        offset: 0.5,
        width: Math.min(0.9, Number((len * 0.45).toFixed(2))),
        height: 2.1,
        sillHeight: 0,
        swing: 'left',
        flip: false,
        color: '#92400e',
      });
    } else if (level === 0 && !placedFrontDoor && Math.abs(w.y1 - yB) < 0.05 && Math.abs(w.y2 - yB) < 0.05) {
      // Main entrance door on South wall
      placedFrontDoor = true;
      openings.push({
        id: createId('op'),
        wallId: w.id,
        kind: 'door',
        offset: 0.5,
        width: Math.min(1.1, Number((len * 0.45).toFixed(2))),
        height: 2.2,
        sillHeight: 0,
        swing: 'left',
        flip: false,
        color: '#78350f',
      });
    } else if (len >= 1.8) {
      // Exterior window
      openings.push({
        id: createId('op'),
        wallId: w.id,
        kind: 'window',
        offset: 0.5,
        width: Math.min(2.0, Number((len * 0.5).toFixed(2))),
        height: 1.35,
        sillHeight: 0.85,
        swing: 'left',
        flip: false,
        color: '#38bdf8',
      });
    }
  }

  return {
    id: createId(`floor${level}`),
    name: level === 0 ? 'Ground Floor' : level === 1 ? 'First Floor' : `Floor ${level}`,
    level,
    elevation: Number((level * 3.1).toFixed(2)),
    wallHeight: level === 0 ? 2.9 : 2.75,
    slabThickness: 0.2,
    walls,
    rooms,
    openings,
    furniture,
  };
}

function furnishBoxRoom(br: BoxRoomSpec, includeStairsInHall: boolean): FurnitureItem[] {
  const cx = Number(((br.x1 + br.x2) / 2).toFixed(2));
  const cy = Number(((br.y1 + br.y2) / 2).toFixed(2));
  const rw = br.x2 - br.x1;
  const rd = br.y2 - br.y1;
  const items: FurnitureItem[] = [];

  if (br.category === 'living' && rw >= 2.6 && rd >= 2.4) {
    items.push({
      id: createId('f'),
      kind: 'sofa',
      label: 'Sofa',
      x: cx,
      y: Number((br.y2 - Math.min(1.1, rd * 0.28)).toFixed(2)),
      width: Math.min(2.4, rw * 0.55),
      depth: 0.9,
      height: 0.82,
      rotation: 0,
      color: '#475569',
    });
    items.push({
      id: createId('f'),
      kind: 'tv_unit',
      label: 'TV Console',
      x: cx,
      y: Number((br.y1 + 0.5).toFixed(2)),
      width: Math.min(1.8, rw * 0.45),
      depth: 0.45,
      height: 0.52,
      rotation: 0,
      color: '#1e293b',
    });
  } else if (br.category === 'kitchen' && rw >= 2.2 && rd >= 2.2) {
    items.push({
      id: createId('f'),
      kind: 'kitchen_counter',
      label: 'Kitchen Counter',
      x: cx,
      y: Number((br.y1 + 0.55).toFixed(2)),
      width: Math.min(2.6, rw * 0.65),
      depth: 0.65,
      height: 0.9,
      rotation: 0,
      color: '#e2e8f0',
    });
    if (rd >= 3.2) {
      items.push({
        id: createId('f'),
        kind: 'table',
        label: 'Dining Table',
        x: cx,
        y: Number((br.y2 - 1.2).toFixed(2)),
        width: Math.min(1.8, rw * 0.5),
        depth: 0.95,
        height: 0.76,
        rotation: 0,
        color: '#92400e',
      });
    }
  } else if (br.category === 'bedroom' && rw >= 2.2 && rd >= 2.2) {
    items.push({
      id: createId('f'),
      kind: 'bed',
      label: 'Bed',
      x: cx,
      y: cy,
      width: Math.min(1.8, rw * 0.52),
      depth: Math.min(2.1, rd * 0.58),
      height: 0.58,
      rotation: 0,
      color: '#94a3b8',
    });
  } else if (br.category === 'bathroom' && rw >= 1.5 && rd >= 1.8) {
    items.push({
      id: createId('f'),
      kind: 'bathtub',
      label: 'Bathtub',
      x: Number((br.x2 - 0.55).toFixed(2)),
      y: cy,
      width: 0.78,
      depth: Math.min(1.65, rd * 0.65),
      height: 0.55,
      rotation: 0,
      color: '#f8fafc',
    });
    items.push({
      id: createId('f'),
      kind: 'toilet',
      label: 'Toilet',
      x: Number((br.x1 + 0.5).toFixed(2)),
      y: Number((br.y2 - 0.55).toFixed(2)),
      width: 0.44,
      depth: 0.65,
      height: 0.78,
      rotation: Math.PI,
      color: '#f8fafc',
    });
  } else if (br.category === 'office' && rw >= 1.8 && rd >= 1.8) {
    items.push({
      id: createId('f'),
      kind: 'desk',
      label: 'Work Desk',
      x: cx,
      y: Number((br.y1 + 0.75).toFixed(2)),
      width: Math.min(1.5, rw * 0.58),
      depth: 0.7,
      height: 0.75,
      rotation: 0,
      color: '#92400e',
    });
  } else if (br.category === 'dining' && rw >= 2.2 && rd >= 2.2) {
    items.push({
      id: createId('f'),
      kind: 'table',
      label: 'Dining Table',
      x: cx,
      y: cy,
      width: Math.min(2.0, rw * 0.55),
      depth: Math.min(1.05, rd * 0.45),
      height: 0.76,
      rotation: 0,
      color: '#92400e',
    });
  } else if (br.category === 'garage' && rw >= 2.3 && rd >= 4.6) {
    items.push({
      id: createId('f'),
      kind: 'car',
      label: 'Car',
      x: cx,
      y: cy,
      width: 1.85,
      depth: Math.min(4.2, rd * 0.75),
      height: 1.45,
      rotation: 0,
      color: '#3b82f6',
    });
  } else if (br.category === 'hallway' && includeStairsInHall && rw >= 1.4 && rd >= 2.6) {
    items.push({
      id: createId('f'),
      kind: 'stairs',
      label: 'Staircase',
      x: cx,
      y: cy,
      width: Math.min(1.05, rw * 0.6),
      depth: Math.min(2.4, rd * 0.65),
      height: 2.9,
      rotation: 0,
      color: '#a8a29e',
    });
  }

  return items;
}
