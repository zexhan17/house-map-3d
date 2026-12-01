import type { HouseProject } from '../types/house';
import { parseHouseProject } from './parser';

const ACTIVE_KEY = 'housemap3d:active_project:v1';
const LIBRARY_KEY = 'housemap3d:saved_projects:v1';

export interface SavedProjectSummary {
  id: string;
  name: string;
  updatedAt: string;
  floorCount: number;
}

export function saveActiveProject(project: HouseProject): void {
  try {
    const updated: HouseProject = {
      ...project,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(ACTIVE_KEY, JSON.stringify(updated));
    upsertProjectInLibrary(updated);
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadActiveProject(): HouseProject | null {
  try {
    const raw = localStorage.getItem(ACTIVE_KEY);
    if (!raw) return null;
    return parseHouseProject(raw);
  } catch {
    return null;
  }
}

function readLibraryMap(): Record<string, HouseProject> {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const valid: Record<string, HouseProject> = {};
    for (const [k, v] of Object.entries(parsed)) {
      try {
        valid[k] = parseHouseProject(v);
      } catch {
        // Skip corrupted entries
      }
    }
    return valid;
  } catch {
    return {};
  }
}

export function upsertProjectInLibrary(project: HouseProject): void {
  try {
    const lib = readLibraryMap();
    lib[project.id] = project;
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(lib));
  } catch {
    // Quota exceeded
  }
}

export function listSavedProjects(): SavedProjectSummary[] {
  const lib = readLibraryMap();
  return Object.values(lib)
    .map((p) => ({
      id: p.id,
      name: p.name,
      updatedAt: p.updatedAt,
      floorCount: p.floors.length,
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function loadProjectFromLibrary(id: string): HouseProject | null {
  const lib = readLibraryMap();
  return lib[id] ?? null;
}

export function deleteProjectFromLibrary(id: string): void {
  try {
    const lib = readLibraryMap();
    delete lib[id];
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(lib));
  } catch {
    // Ignore
  }
}

export function serializeProjectFile(project: HouseProject): string {
  return JSON.stringify(
    {
      ...project,
      updatedAt: new Date().toISOString(),
    },
    null,
    2,
  );
}
