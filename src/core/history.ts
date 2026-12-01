import type { HouseProject } from '../types/house';

export const MAX_HISTORY_STEPS = 100;

export interface HistoryState {
  past: HouseProject[];
  present: HouseProject;
  future: HouseProject[];
  /** Snapshot captured at the start of a continuous drag/typing gesture */
  transactionBase: HouseProject | null;
}

export function cloneProject(project: HouseProject): HouseProject {
  if (typeof structuredClone === 'function') {
    return structuredClone(project);
  }
  return JSON.parse(JSON.stringify(project)) as HouseProject;
}

/** Structural comparison ignoring volatile updatedAt timestamp */
export function projectsEqualContent(a: HouseProject, b: HouseProject): boolean {
  if (a === b) return true;
  const strip = (p: HouseProject) => ({ ...p, updatedAt: '' });
  return JSON.stringify(strip(a)) === JSON.stringify(strip(b));
}

export function createHistoryState(initial: HouseProject): HistoryState {
  return {
    past: [],
    present: cloneProject(initial),
    future: [],
    transactionBase: null,
  };
}

/**
 * Commit a discrete edit immediately (e.g. add wall, delete item, add floor, toggle unit).
 * Automatically flushes any open transaction first so nothing is ever lost.
 */
export function commitEdit(
  state: HistoryState,
  updater: (p: HouseProject) => HouseProject,
): HistoryState {
  const base = state.transactionBase ?? state.present;
  const nextRaw = updater(cloneProject(state.present));
  const next: HouseProject = {
    ...nextRaw,
    updatedAt: new Date().toISOString(),
  };

  if (projectsEqualContent(base, next)) {
    return { ...state, present: next, transactionBase: null };
  }

  return {
    past: [...state.past.slice(-(MAX_HISTORY_STEPS - 1)), cloneProject(base)],
    present: next,
    future: [],
    transactionBase: null,
  };
}

/**
 * Begin a continuous edit transaction (e.g. pointer drag, range slider drag, text field edit).
 * Captures the exact pre-edit snapshot once.
 */
export function beginTransaction(state: HistoryState): HistoryState {
  if (state.transactionBase !== null) return state;
  return {
    ...state,
    transactionBase: cloneProject(state.present),
  };
}

/**
 * Apply an intermediate update during a drag or typing gesture without flooding history.
 * If no transaction was explicitly opened, automatically captures the pre-edit snapshot!
 */
export function updateInTransaction(
  state: HistoryState,
  updater: (p: HouseProject) => HouseProject,
): HistoryState {
  const base = state.transactionBase ?? cloneProject(state.present);
  const nextRaw = updater(cloneProject(state.present));
  const next: HouseProject = {
    ...nextRaw,
    updatedAt: new Date().toISOString(),
  };
  return {
    ...state,
    present: next,
    transactionBase: base,
  };
}

/**
 * Finalize a continuous edit transaction, pushing the captured pre-edit base snapshot
 * onto `past` if anything actually changed.
 */
export function endTransaction(state: HistoryState): HistoryState {
  if (state.transactionBase === null) return state;
  if (projectsEqualContent(state.transactionBase, state.present)) {
    return { ...state, transactionBase: null };
  }
  return {
    past: [...state.past.slice(-(MAX_HISTORY_STEPS - 1)), state.transactionBase],
    present: state.present,
    future: [],
    transactionBase: null,
  };
}

export function undoHistory(state: HistoryState): HistoryState {
  // If user hits Ctrl+Z while mid-transaction (e.g. typing in an input without blurring),
  // revert to the transaction base first!
  if (state.transactionBase !== null && !projectsEqualContent(state.transactionBase, state.present)) {
    return {
      past: state.past,
      present: state.transactionBase,
      future: [cloneProject(state.present), ...state.future.slice(0, MAX_HISTORY_STEPS - 1)],
      transactionBase: null,
    };
  }

  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  return {
    past: state.past.slice(0, -1),
    present: cloneProject(previous),
    future: [cloneProject(state.present), ...state.future.slice(0, MAX_HISTORY_STEPS - 1)],
    transactionBase: null,
  };
}

export function redoHistory(state: HistoryState): HistoryState {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  return {
    past: [...state.past.slice(-(MAX_HISTORY_STEPS - 1)), cloneProject(state.present)],
    present: cloneProject(next),
    future: state.future.slice(1),
    transactionBase: null,
  };
}

export function canUndo(state: HistoryState): boolean {
  if (state.transactionBase !== null && !projectsEqualContent(state.transactionBase, state.present)) {
    return true;
  }
  return state.past.length > 0;
}

export function canRedo(state: HistoryState): boolean {
  return state.future.length > 0;
}
