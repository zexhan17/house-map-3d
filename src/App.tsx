import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type {
  AppMode,
  EditorTool,
  Floor,
  FurnitureKind,
  HouseProject,
  SelectionTarget,
  UiTheme,
  View3DOptions,
  ViewLayout,
} from './types/house';
import { createBlankHouse, createPakistani5MarlaHouse, createSampleHouse } from './core/sampleHouse';
import {
  deleteProjectFromLibrary,
  listSavedProjects,
  loadActiveProject,
  loadProjectFromLibrary,
  saveActiveProject,
  type SavedProjectSummary,
} from './core/storage';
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
  type HistoryState,
} from './core/history';
import { HouseParseError, MAX_IMPORT_BYTES, parseHouseProject } from './core/parser';
import { createId, formatArea, polygonArea, polygonCentroid, totalFloorArea } from './core/geometry';
import { CATALOG_CATEGORIES, FURNITURE_CATALOG, type CatalogCategory } from './core/catalog';
import { export2DBlueprintPdf } from './core/exportPdf';
import { downloadFloorSvg } from './core/exportSvg';
import { downloadPngDataUrl, downloadProjectJson, exportHouseAsGlb } from './core/export3d';
import { createShareableUrl, loadProjectFromUrlHash } from './core/shareLink';
import { Canvas2D } from './components/Canvas2D';
import { Viewport3D, type Viewport3DHandle } from './components/Viewport3D';
import { Inspector } from './components/Inspector';
import { ProjectsModal } from './components/ProjectsModal';
import { AiGenerateModal } from './components/AiGenerateModal';
import { SummaryCostModal } from './components/SummaryCostModal';
import { ShortcutsModal } from './components/ShortcutsModal';

const THEME_STORAGE_KEY = 'housemap3d:theme';

export function App() {
  const params = new URLSearchParams(window.location.search);
  const initialMode: AppMode = params.get('mode') === 'read' ? 'read' : 'edit';
  const initialDemo = params.get('demo');

  // Single atomic Undo/Redo history state
  const [history, setHistory] = useState<HistoryState>(() =>
    createHistoryState(
      initialDemo === '5marla'
        ? createPakistani5MarlaHouse()
        : loadActiveProject() ?? createSampleHouse(),
    ),
  );
  const project = history.present;

  const [theme, setTheme] = useState<UiTheme>(() =>
    localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark',
  );
  const [activeFloorId, setActiveFloorId] = useState<string>(() => project.floors[0].id);
  const [mode, setMode] = useState<AppMode>(initialMode);
  const [viewLayout, setViewLayout] = useState<ViewLayout>(initialMode === 'read' ? '3d' : 'split');
  const [tool, setTool] = useState<EditorTool>('select');
  const [activeFurnitureKind, setActiveFurnitureKind] = useState<FurnitureKind>('sofa');
  const [catalogCategory, setCatalogCategory] = useState<CatalogCategory | 'all'>('all');
  const [selection, setSelection] = useState<SelectionTarget>(null);

  const [view3DOptions, setView3DOptions] = useState<View3DOptions>({
    showAllFloors: true,
    explodedFloors: false,
    showRoof: false,
    cutawayWalls: false,
    lighting: 'day',
    showFurniture: true,
    showGrid: true,
    showRoomLabels: false,
  });

  const [fit2DTrigger, setFit2DTrigger] = useState(0);
  const [focus2D, setFocus2D] = useState<{ x: number; y: number; seq: number } | null>(null);
  const [focus3D, setFocus3D] = useState<{ x: number; y: number; elevation: number; seq: number } | null>(null);

  const [roomSearch, setRoomSearch] = useState('');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState<'none' | 'left' | 'right'>('none');

  const [savedList, setSavedList] = useState<SavedProjectSummary[]>(() => listSavedProjects());
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState<{ text: string; kind: 'info' | 'success' | 'error' } | null>(null);
  const [sharedBanner, setSharedBanner] = useState(false);

  const viewport3DRef = useRef<Viewport3DHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (text: string, kind: 'info' | 'success' | 'error' = 'info') => {
    setToast({ text, kind });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  };

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Load shared project from URL hash if present
  useEffect(() => {
    if (!window.location.hash.startsWith('#plan=')) return;
    loadProjectFromUrlHash(window.location.hash)
      .then((shared) => {
        if (!shared) return;
        setHistory(createHistoryState(shared));
        setActiveFloorId(shared.floors[0].id);
        setMode('read');
        setViewLayout('3d');
        setSharedBanner(true);
        showToast(`Loaded shared house "${shared.name}"`, 'success');
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Invalid share link.', 'error');
      });
  }, []);

  // Auto-save to localStorage (debounced)
  useEffect(() => {
    if (sharedBanner && mode === 'read') return;
    const t = window.setTimeout(() => {
      saveActiveProject(project);
      setSavedList(listSavedProjects());
    }, 450);
    return () => window.clearTimeout(t);
  }, [project, sharedBanner, mode]);

  const activeFloor = project.floors.find((f) => f.id === activeFloorId) ?? project.floors[0];
  useEffect(() => {
    if (activeFloor && activeFloor.id !== activeFloorId) {
      setActiveFloorId(activeFloor.id);
    }
  }, [activeFloor, activeFloorId]);

  // Compute the floor directly beneath activeFloor for 2D Ghost Underlay alignment
  const belowFloor = useMemo(() => {
    const sorted = [...project.floors].sort((a, b) => a.level - b.level);
    const idx = sorted.findIndex((f) => f.id === activeFloor.id);
    return idx > 0 ? sorted[idx - 1] : null;
  }, [project.floors, activeFloor.id]);

  // History helpers
  const handleBeginTransaction = () => setHistory((h) => beginTransaction(h));
  const handleEndTransaction = () => setHistory((h) => endTransaction(h));

  const updateProject = (updater: (p: HouseProject) => HouseProject, recordHistory = true) => {
    setHistory((h) => (recordHistory ? commitEdit(h, updater) : updateInTransaction(h, updater)));
  };

  const activeFloorIdRef = useRef(activeFloor.id);
  activeFloorIdRef.current = activeFloor.id;

  const updateActiveFloor = (updater: (f: Floor) => Floor, recordHistory = true) => {
    const targetFloorId = activeFloorIdRef.current;
    updateProject(
      (p) => ({
        ...p,
        floors: p.floors.map((f) => (f.id === targetFloorId ? updater(f) : f)),
      }),
      recordHistory,
    );
  };

  const handleUndo = () => {
    setHistory((h) => undoHistory(h));
    setSelection(null);
  };

  const handleRedo = () => {
    setHistory((h) => redoHistory(h));
    setSelection(null);
  };

  const handleDeleteSelected = () => {
    if (!selection || mode !== 'edit') return;
    updateActiveFloor((fl) => {
      if (selection.type === 'wall') {
        return {
          ...fl,
          walls: fl.walls.filter((w) => w.id !== selection.id),
          openings: fl.openings.filter((o) => o.wallId !== selection.id),
        };
      }
      if (selection.type === 'room') {
        return { ...fl, rooms: fl.rooms.filter((r) => r.id !== selection.id) };
      }
      if (selection.type === 'opening') {
        return { ...fl, openings: fl.openings.filter((o) => o.id !== selection.id) };
      }
      if (selection.type === 'furniture') {
        return { ...fl, furniture: fl.furniture.filter((f) => f.id !== selection.id) };
      }
      return fl;
    }, true);
    setSelection(null);
  };

  const handleDuplicateSelected = () => {
    const sel = selectionRef.current;
    if (!sel || modeRef.current !== 'edit') return;
    if (sel.type === 'opening') return; // openings attach to a specific wall

    const newId = createId(sel.type);
    const shift = 0.5;

    updateActiveFloor((fl) => {
      if (sel.type === 'wall') {
        const orig = fl.walls.find((w) => w.id === sel.id);
        if (!orig) return fl;
        return {
          ...fl,
          walls: [
            ...fl.walls,
            {
              ...orig,
              id: newId,
              x1: orig.x1 + shift,
              y1: orig.y1 + shift,
              x2: orig.x2 + shift,
              y2: orig.y2 + shift,
            },
          ],
        };
      }
      if (sel.type === 'room') {
        const orig = fl.rooms.find((r) => r.id === sel.id);
        if (!orig) return fl;
        return {
          ...fl,
          rooms: [
            ...fl.rooms,
            {
              ...orig,
              id: newId,
              name: `${orig.name} Copy`,
              points: orig.points.map((pt) => ({ x: pt.x + shift, y: pt.y + shift })),
            },
          ],
        };
      }
      if (sel.type === 'furniture') {
        const orig = fl.furniture.find((f) => f.id === sel.id);
        if (!orig) return fl;
        return {
          ...fl,
          furniture: [
            ...fl.furniture,
            { ...orig, id: newId, x: orig.x + shift, y: orig.y + shift },
          ],
        };
      }
      return fl;
    }, true);

    setSelection({ type: sel.type, id: newId });
    showToast('Duplicated selected element', 'info');
  };

  const nudgeSelected = (dx: number, dy: number) => {
    const sel = selectionRef.current;
    if (!sel || modeRef.current !== 'edit' || sel.type === 'opening') return;
    updateActiveFloor((fl) => {
      if (sel.type === 'wall') {
        return {
          ...fl,
          walls: fl.walls.map((w) =>
            w.id === sel.id
              ? { ...w, x1: w.x1 + dx, y1: w.y1 + dy, x2: w.x2 + dx, y2: w.y2 + dy }
              : w,
          ),
        };
      }
      if (sel.type === 'room') {
        return {
          ...fl,
          rooms: fl.rooms.map((r) =>
            r.id === sel.id
              ? { ...r, points: r.points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })) }
              : r,
          ),
        };
      }
      if (sel.type === 'furniture') {
        return {
          ...fl,
          furniture: fl.furniture.map((f) =>
            f.id === sel.id ? { ...f, x: f.x + dx, y: f.y + dy } : f,
          ),
        };
      }
      return fl;
    }, true);
  };

  // Global keyboard shortcuts (Undo, Redo, Duplicate, Nudge, Tools, Help)
  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const inEditable =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement;
      if (inEditable) return;

      const lower = e.key.toLowerCase();

      if ((e.ctrlKey || e.metaKey) && lower === 'z') {
        e.preventDefault();
        if (e.shiftKey) setHistory((h) => redoHistory(h));
        else setHistory((h) => undoHistory(h));
        setSelection(null);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && lower === 'y') {
        e.preventDefault();
        setHistory((h) => redoHistory(h));
        setSelection(null);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && lower === 'd' && modeRef.current === 'edit') {
        e.preventDefault();
        handleDuplicateSelected();
        return;
      }
      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }

      if (modeRef.current !== 'edit') return;

      // Delete selected
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectionRef.current) {
        e.preventDefault();
        const sel = selectionRef.current;
        const targetFloorId = activeFloorIdRef.current;
        setHistory((h) =>
          commitEdit(h, (p) => ({
            ...p,
            floors: p.floors.map((fl) => {
              if (fl.id !== targetFloorId) return fl;
              if (sel.type === 'wall') {
                return {
                  ...fl,
                  walls: fl.walls.filter((w) => w.id !== sel.id),
                  openings: fl.openings.filter((o) => o.wallId !== sel.id),
                };
              }
              if (sel.type === 'room') {
                return { ...fl, rooms: fl.rooms.filter((r) => r.id !== sel.id) };
              }
              if (sel.type === 'opening') {
                return { ...fl, openings: fl.openings.filter((o) => o.id !== sel.id) };
              }
              if (sel.type === 'furniture') {
                return { ...fl, furniture: fl.furniture.filter((f) => f.id !== sel.id) };
              }
              return fl;
            }),
          })),
        );
        setSelection(null);
        return;
      }

      // Arrow-key precision nudging
      if (selectionRef.current && e.key.startsWith('Arrow')) {
        e.preventDefault();
        const step = e.shiftKey ? 0.05 : 0.25;
        if (e.key === 'ArrowUp') nudgeSelected(0, -step);
        else if (e.key === 'ArrowDown') nudgeSelected(0, step);
        else if (e.key === 'ArrowLeft') nudgeSelected(-step, 0);
        else if (e.key === 'ArrowRight') nudgeSelected(step, 0);
        return;
      }

      // Single-key tool shortcuts (when no modifier key is pressed)
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (lower === 'v') setTool('select');
        else if (lower === 'w') setTool('wall');
        else if (lower === 'b') setTool('room');
        else if (lower === 'd') setTool('door');
        else if (lower === 'n') setTool('window');
        else if (lower === 'f') setTool('furniture');
        else if (lower === 'm') setTool('measure');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Floor Management
  const handleAddFloor = () => {
    const highest = [...project.floors].sort((a, b) => b.level - a.level)[0];
    const nextLevel = (highest?.level ?? 0) + 1;
    const nextElevation = highest
      ? Number((highest.elevation + highest.wallHeight + highest.slabThickness).toFixed(2))
      : 0;
    const newFloor: Floor = {
      id: createId('floor'),
      name: nextLevel === 1 ? 'First Floor' : `Floor ${nextLevel}`,
      level: nextLevel,
      elevation: nextElevation,
      wallHeight: 2.8,
      slabThickness: 0.2,
      walls: activeFloor.walls.slice(0, 4).map((w) => ({ ...w, id: createId('wall') })),
      rooms: [],
      openings: [],
      furniture: [],
    };
    updateProject((p) => ({ ...p, floors: [...p.floors, newFloor] }), true);
    setActiveFloorId(newFloor.id);
    setSelection(null);
    showToast(`Added ${newFloor.name}`, 'success');
  };

  const handleDeleteFloor = (floorId: string) => {
    if (project.floors.length <= 1) {
      showToast('A house must have at least one floor.', 'error');
      return;
    }
    updateProject((p) => ({ ...p, floors: p.floors.filter((f) => f.id !== floorId) }), true);
    setSelection(null);
  };

  // File Upload (.json)
  const importJsonFile = async (file: File) => {
    if (file.size > MAX_IMPORT_BYTES) {
      showToast('File is too large (max 2 MB).', 'error');
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseHouseProject(text);
      setHistory(createHistoryState(parsed));
      setActiveFloorId(parsed.floors[0].id);
      setSelection(null);
      setSharedBanner(false);
      setFit2DTrigger((n) => n + 1);
      saveActiveProject(parsed);
      setSavedList(listSavedProjects());
      showToast(`Loaded "${parsed.name}"`, 'success');
    } catch (err) {
      const msg = err instanceof HouseParseError ? err.message : 'Could not parse project JSON.';
      showToast(msg, 'error');
    }
  };

  const handleApplyAiProject = (generated: HouseProject, sourceLabel: string) => {
    setHistory((h) => commitEdit(h, () => generated));
    setActiveFloorId(generated.floors[0].id);
    setSelection(null);
    setSharedBanner(false);
    setFit2DTrigger((n) => n + 1);
    showToast(`Generated "${generated.name}" via ${sourceLabel}!`, 'success');
  };

  const handleTrigger3DTour = () => {
    if (viewLayout === '2d') {
      setViewLayout('3d');
      window.setTimeout(() => viewport3DRef.current?.toggleTour(), 120);
    } else {
      viewport3DRef.current?.toggleTour();
    }
  };

  // Exports
  const handleExportPdf = async () => {
    setExportMenuOpen(false);
    setIsExporting(true);
    try {
      await export2DBlueprintPdf(project);
      showToast('Downloaded 2D Blueprint PDF!', 'success');
    } catch {
      showToast('Failed to generate PDF.', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportSvg = () => {
    setExportMenuOpen(false);
    downloadFloorSvg(project, activeFloor);
    showToast(`Downloaded ${activeFloor.name} 2D SVG!`, 'success');
  };

  const handleExportGlb = async () => {
    setExportMenuOpen(false);
    setIsExporting(true);
    try {
      await exportHouseAsGlb(project, view3DOptions);
      showToast('Downloaded 3D Model (.glb)!', 'success');
    } catch {
      showToast('Failed to export 3D GLB model.', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPng = () => {
    setExportMenuOpen(false);
    const dataUrl = viewport3DRef.current?.capturePng();
    if (!dataUrl) {
      showToast('Switch to 3D or Split view first to capture a 3D snapshot.', 'error');
      return;
    }
    downloadPngDataUrl(dataUrl, project.name);
    showToast('Downloaded 3D Snapshot PNG!', 'success');
  };

  const handleCopyShareLink = async () => {
    setExportMenuOpen(false);
    try {
      const url = await createShareableUrl(project);
      await navigator.clipboard.writeText(url);
      showToast('Copied interactive 3D Read-Only Share Link!', 'success');
    } catch {
      showToast('Could not copy share link to clipboard.', 'error');
    }
  };

  const handleFocusRoom = (floor: Floor, roomId: string) => {
    const room = floor.rooms.find((r) => r.id === roomId);
    if (!room) return;
    setActiveFloorId(floor.id);
    setSelection({ type: 'room', id: room.id });
    const c = polygonCentroid(room.points);
    const seq = Date.now();
    setFocus2D({ x: c.x, y: c.y, seq });
    setFocus3D({ x: c.x, y: c.y, elevation: floor.elevation, seq });
    setMobileDrawer('none');
  };

  const allRooms = project.floors.flatMap((fl) =>
    fl.rooms.map((rm) => ({ floor: fl, room: rm })),
  );
  const filteredRooms = allRooms.filter(({ room, floor }) => {
    const q = roomSearch.trim().toLowerCase();
    if (!q) return true;
    return room.name.toLowerCase().includes(q) || floor.name.toLowerCase().includes(q);
  });

  const undoAvailable = canUndo(history);
  const redoAvailable = canRedo(history);
  const undoCount = history.past.length + (history.transactionBase ? 1 : 0);
  const redoCount = history.future.length;

  return (
    <div
      class="studio-shell"
      data-theme={theme}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const file = e.dataTransfer?.files?.[0];
        if (file && file.name.endsWith('.json')) {
          void importJsonFile(file);
        }
      }}
    >
      {/* Hidden JSON Upload Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = (e.target as HTMLInputElement).files?.[0];
          if (file) void importJsonFile(file);
          (e.target as HTMLInputElement).value = '';
        }}
      />

      {/* TOP BAR */}
      <header class="topbar">
        <div class="topbar-left">
          <button
            class="icon-btn mobile-only"
            title="Toggle tools & floors sidebar"
            onClick={() => setMobileDrawer((d) => (d === 'left' ? 'none' : 'left'))}
          >
            ☰
          </button>

          <div class="brand">
            <span class="brand-mark">3D</span>
            <span>HouseMap</span>
          </div>

          {mode === 'edit' ? (
            <input
              class="project-name-input"
              value={project.name}
              maxLength={100}
              aria-label="Project Name"
              onFocus={handleBeginTransaction}
              onInput={(e) =>
                updateProject((p) => ({ ...p, name: (e.target as HTMLInputElement).value }), false)
              }
              onBlur={handleEndTransaction}
            />
          ) : (
            <span class="project-title-readonly">{project.name}</span>
          )}

          <span class="save-badge">
            {sharedBanner && mode === 'read' ? 'Shared View' : 'Saved Locally'}
          </span>
        </div>

        <div class="topbar-center">
          {/* Edit / Read Mode Toggle */}
          <div class="segmented" role="tablist" aria-label="App Mode">
            <button
              class={mode === 'edit' ? 'active' : ''}
              onClick={() => {
                setMode('edit');
                setSharedBanner(false);
              }}
            >
              ✎ Edit
            </button>
            <button
              class={mode === 'read' ? 'active' : ''}
              onClick={() => {
                setMode('read');
                setTool('select');
              }}
            >
              👁 Read
            </button>
          </div>

          {/* 2D / Split / 3D View Toggle */}
          <div class="segmented" role="tablist" aria-label="View Layout">
            <button class={viewLayout === '2d' ? 'active' : ''} onClick={() => setViewLayout('2d')}>
              2D
            </button>
            <button
              class={viewLayout === 'split' ? 'active' : ''}
              onClick={() => setViewLayout('split')}
            >
              Split
            </button>
            <button class={viewLayout === '3d' ? 'active' : ''} onClick={() => setViewLayout('3d')}>
              3D
            </button>
          </div>

          {/* Units Toggle */}
          <div class="segmented" role="group" aria-label="Measurement Unit">
            <button
              class={project.unit === 'm' ? 'active' : ''}
              onClick={() => updateProject((p) => ({ ...p, unit: 'm' }), true)}
            >
              m
            </button>
            <button
              class={project.unit === 'ft' ? 'active' : ''}
              onClick={() => updateProject((p) => ({ ...p, unit: 'ft' }), true)}
            >
              ft
            </button>
          </div>
        </div>

        <div class="topbar-right">
          {mode === 'edit' && (
            <>
              <button
                class="btn-secondary"
                disabled={!undoAvailable}
                onClick={handleUndo}
                title={`Undo (Ctrl+Z)${undoCount > 0 ? ` · ${undoCount} step${undoCount === 1 ? '' : 's'}` : ''}`}
              >
                ↶{undoCount > 0 ? ` ${undoCount}` : ''}
              </button>
              <button
                class="btn-secondary"
                disabled={!redoAvailable}
                onClick={handleRedo}
                title={`Redo (Ctrl+Y)${redoCount > 0 ? ` · ${redoCount} step${redoCount === 1 ? '' : 's'}` : ''}`}
              >
                ↷{redoCount > 0 ? ` ${redoCount}` : ''}
              </button>
            </>
          )}

          <button
            class="btn-secondary"
            onClick={() => setSummaryOpen(true)}
            title="View Area Breakdown (sq ft, m², Marla) & Construction Cost Estimator"
          >
            📊 Summary
          </button>

          <button
            class="btn-ai"
            onClick={() => setAiModalOpen(true)}
            title="Generate a 2D & 3D house plan with AI (offline, API, or copy/paste)"
          >
            ✨ AI Map
          </button>

          {mode === 'read' && (
            <button
              class="btn-secondary"
              onClick={handleTrigger3DTour}
              title="Start guided 3D Auto Tour"
            >
              ▶ 3D Tour
            </button>
          )}

          <button class="btn-secondary" onClick={() => setProjectsOpen(true)}>
            Projects
          </button>

          <div class="dropdown">
            <button
              class="btn-primary"
              disabled={isExporting}
              onClick={() => setExportMenuOpen((v) => !v)}
            >
              {isExporting ? 'Exporting…' : 'Export ▾'}
            </button>
            {exportMenuOpen && (
              <div class="dropdown-menu" onMouseLeave={() => setExportMenuOpen(false)}>
                <div class="dropdown-section">Continue Editing Later</div>
                <button
                  class="dropdown-item"
                  onClick={() => {
                    setExportMenuOpen(false);
                    downloadProjectJson(project);
                    showToast('Saved editable .housemap.json file!', 'success');
                  }}
                >
                  <span>Download Project (.json)</span>
                  <small>Save locally &amp; re-upload anytime to continue</small>
                </button>
                <button
                  class="dropdown-item"
                  onClick={() => {
                    setExportMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                >
                  <span>Upload Project (.json)</span>
                  <small>Load a previously downloaded house plan</small>
                </button>

                <div class="dropdown-section">2D Blueprint Exports</div>
                <button class="dropdown-item" onClick={() => void handleExportPdf()}>
                  <span>Download 2D Blueprint (.pdf)</span>
                  <small>Multi-floor vector PDF with dimensions &amp; schedule</small>
                </button>
                <button class="dropdown-item" onClick={handleExportSvg}>
                  <span>Download 2D Vector (.svg)</span>
                  <small>Scalable architectural vector for Figma / Illustrator</small>
                </button>

                <div class="dropdown-section">3D Sharing &amp; Models</div>
                <button class="dropdown-item" onClick={() => void handleExportGlb()}>
                  <span>Download 3D Model (.glb)</span>
                  <small>Universal 3D format (Windows, macOS, mobile, Blender)</small>
                </button>
                <button class="dropdown-item" onClick={handleExportPng}>
                  <span>Download 3D Image (.png)</span>
                  <small>High-resolution snapshot of current 3D view</small>
                </button>
                <button class="dropdown-item" onClick={() => void handleCopyShareLink()}>
                  <span>Copy Interactive 3D Link</span>
                  <small>Send a zero-server read-only 2D+3D link</small>
                </button>
              </div>
            )}
          </div>

          <button
            class="icon-btn"
            title={`Switch to ${theme === 'dark' ? 'Light Paper' : 'Dark Studio'} theme`}
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>

          <button
            class="icon-btn"
            title="Keyboard shortcuts & guide (?)"
            onClick={() => setShortcutsOpen(true)}
          >
            ?
          </button>

          <button
            class="icon-btn mobile-only"
            title="Toggle inspector panel"
            onClick={() => setMobileDrawer((d) => (d === 'right' ? 'none' : 'right'))}
          >
            ⚙
          </button>
        </div>
      </header>

      {/* MAIN STUDIO WORKSPACE */}
      <div class="workspace">
        {/* LEFT SIDEBAR */}
        <aside class={`left-sidebar ${mobileDrawer === 'left' ? 'drawer-open' : ''}`}>
          {mode === 'edit' ? (
            <>
              <div class="sidebar-section">
                <div class="section-header">
                  <span>Drawing Tools</span>
                  <button
                    class="icon-btn"
                    title="Fit 2D view to plan"
                    onClick={() => setFit2DTrigger((n) => n + 1)}
                  >
                    ⊡ Fit
                  </button>
                </div>
                <div class="tool-grid">
                  {(
                    [
                      ['select', '↖ Select', 'V'],
                      ['wall', '╱ Wall', 'W'],
                      ['room', '▢ Room', 'B'],
                      ['door', '🚪 Door', 'D'],
                      ['window', '🪟 Window', 'N'],
                      ['furniture', '🛋 Objects', 'F'],
                      ['measure', '📏 Measure', 'M'],
                    ] as Array<[EditorTool, string, string]>
                  ).map(([id, label, key]) => (
                    <button
                      key={id}
                      class={`tool-btn ${tool === id && !(id === 'furniture' && catalogCategory === 'stairs') ? 'active' : ''}`}
                      title={`Shortcut: ${key}`}
                      onClick={() => {
                        setTool(id);
                        if (id === 'furniture' && catalogCategory === 'stairs') setCatalogCategory('all');
                        setMobileDrawer('none');
                      }}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    class={`tool-btn ${tool === 'furniture' && catalogCategory === 'stairs' ? 'active' : ''}`}
                    title="Place Straight, U-Shaped, L-Shaped, Spiral Stairs, or Stairs + Under-Stair Washroom"
                    onClick={() => {
                      setTool('furniture');
                      setCatalogCategory('stairs');
                      setActiveFurnitureKind('stairs_u');
                    }}
                  >
                    🪜 Stairs
                  </button>
                </div>
              </div>

              {tool === 'furniture' && (
                <div class="sidebar-section">
                  <div class="section-header">
                    <span>{catalogCategory === 'stairs' ? 'Stairs & Under-Bath' : 'Object Catalog'}</span>
                    <span class="floor-item-meta">R = rotate</span>
                  </div>
                  <div class="cat-tabs">
                    {CATALOG_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        class={`cat-tab ${catalogCategory === cat.id ? 'active' : ''}`}
                        onClick={() => setCatalogCategory(cat.id)}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                  <div class="catalog-grid">
                    {FURNITURE_CATALOG.filter(
                      (item) => catalogCategory === 'all' || item.category === catalogCategory,
                    ).map((item) => (
                      <button
                        key={item.kind}
                        class={`catalog-btn ${activeFurnitureKind === item.kind ? 'active' : ''}`}
                        onClick={() => setActiveFurnitureKind(item.kind)}
                        title={`${item.label} (${item.width}×${item.depth}m)`}
                      >
                        <span>{item.icon}</span>
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div class="sidebar-section">
                <div class="section-header">
                  <span>Floors ({project.floors.length})</span>
                  <button class="icon-btn" onClick={handleAddFloor} title="Add new floor">
                    + Floor
                  </button>
                </div>
                <div class="floor-list">
                  {[...project.floors]
                    .sort((a, b) => b.level - a.level)
                    .map((fl) => (
                      <div
                        key={fl.id}
                        class={`floor-item ${fl.id === activeFloor.id ? 'active' : ''}`}
                        onClick={() => {
                          setActiveFloorId(fl.id);
                          setSelection(null);
                        }}
                      >
                        <div>
                          <div class="floor-item-name">{fl.name}</div>
                          <div class="floor-item-meta">
                            {formatArea(totalFloorArea(fl), project.unit)} · {fl.rooms.length} rooms
                          </div>
                        </div>
                        {project.floors.length > 1 && (
                          <button
                            class="icon-btn"
                            title="Delete floor"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteFloor(fl.id);
                            }}
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            </>
          ) : (
            /* READ MODE SIDEBAR */
            <>
              <div class="sidebar-section">
                <div class="section-header">
                  <span>Floors</span>
                </div>
                <div class="floor-list">
                  {[...project.floors]
                    .sort((a, b) => b.level - a.level)
                    .map((fl) => (
                      <div
                        key={fl.id}
                        class={`floor-item ${fl.id === activeFloor.id ? 'active' : ''}`}
                        onClick={() => {
                          setActiveFloorId(fl.id);
                          setView3DOptions((prev) => ({
                            ...prev,
                            showAllFloors: false,
                            explodedFloors: false,
                          }));
                        }}
                      >
                        <div>
                          <div class="floor-item-name">{fl.name}</div>
                          <div class="floor-item-meta">
                            {formatArea(totalFloorArea(fl), project.unit)}
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              <div class="sidebar-section" style={{ flex: 1, minHeight: 0 }}>
                <div class="section-header">
                  <span>Rooms ({allRooms.length})</span>
                </div>
                <input
                  class="room-search"
                  type="text"
                  placeholder="Filter rooms..."
                  value={roomSearch}
                  onInput={(e) => setRoomSearch((e.target as HTMLInputElement).value)}
                />
                <div class="room-directory" style={{ overflowY: 'auto' }}>
                  {filteredRooms.map(({ floor, room }) => {
                    const active = selection?.type === 'room' && selection.id === room.id;
                    return (
                      <button
                        key={room.id}
                        class={`room-dir-item ${active ? 'active' : ''}`}
                        onClick={() => handleFocusRoom(floor, room.id)}
                      >
                        <div class="room-dir-left">
                          <span class="color-dot" style={{ background: room.floorColor }} />
                          <div style={{ minWidth: 0 }}>
                            <div class="room-dir-name">{room.name}</div>
                            <div class="room-dir-sub">{floor.name}</div>
                          </div>
                        </div>
                        <span class="room-dir-sub">
                          {formatArea(polygonArea(room.points), project.unit)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </aside>

        {/* CENTER VIEWPORTS */}
        <main class="viewport-stage" onClick={() => mobileDrawer !== 'none' && setMobileDrawer('none')}>
          {(viewLayout === '2d' || viewLayout === 'split') && (
            <div class="viewport-pane">
              <Canvas2D
                floor={activeFloor}
                belowFloor={belowFloor}
                unit={project.unit}
                mode={mode}
                theme={theme}
                tool={tool}
                activeFurnitureKind={activeFurnitureKind}
                selection={selection}
                focusPoint={focus2D}
                fitTrigger={fit2DTrigger}
                onSelect={setSelection}
                onChangeFloor={updateActiveFloor}
                onBeginTransaction={handleBeginTransaction}
                onEndTransaction={handleEndTransaction}
                onDeleteSelected={handleDeleteSelected}
                onDuplicateSelected={handleDuplicateSelected}
              />
            </div>
          )}

          {(viewLayout === '3d' || viewLayout === 'split') && (
            <div class="viewport-pane">
              <Viewport3D
                project={project}
                activeFloorId={activeFloor.id}
                mode={mode}
                options={view3DOptions}
                selection={selection}
                focusPoint={focus3D}
                onSelect={(target, floorId) => {
                  if (floorId && floorId !== activeFloor.id) setActiveFloorId(floorId);
                  setSelection(target);
                }}
                onOptionsChange={(patch) => setView3DOptions((prev) => ({ ...prev, ...patch }))}
                handleRef={viewport3DRef}
              />
            </div>
          )}
        </main>

        {/* RIGHT INSPECTOR */}
        <div class={`inspector-wrap ${mobileDrawer === 'right' ? 'drawer-open' : ''}`}>
          <Inspector
            project={project}
            floor={activeFloor}
            mode={mode}
            selection={selection}
            onChangeFloor={updateActiveFloor}
            onChangeProject={(patch, record = true) =>
              updateProject((p) => ({ ...p, ...patch }), record)
            }
            onBeginTransaction={handleBeginTransaction}
            onEndTransaction={handleEndTransaction}
            onDeleteSelected={handleDeleteSelected}
            onDuplicateSelected={handleDuplicateSelected}
          />
        </div>
      </div>

      {/* MODALS */}
      {summaryOpen && <SummaryCostModal project={project} onClose={() => setSummaryOpen(false)} />}
      {shortcutsOpen && <ShortcutsModal onClose={() => setShortcutsOpen(false)} />}

      {aiModalOpen && (
        <AiGenerateModal
          onClose={() => setAiModalOpen(false)}
          onApplyProject={handleApplyAiProject}
        />
      )}

      {projectsOpen && (
        <ProjectsModal
          currentProjectId={project.id}
          savedProjects={savedList}
          onClose={() => setProjectsOpen(false)}
          onLoadSaved={(id) => {
            const loaded = loadProjectFromLibrary(id);
            if (loaded) {
              setHistory(createHistoryState(loaded));
              setActiveFloorId(loaded.floors[0].id);
              setSelection(null);
              setFit2DTrigger((n) => n + 1);
              setProjectsOpen(false);
              showToast(`Opened "${loaded.name}"`, 'success');
            }
          }}
          onDeleteSaved={(id) => {
            deleteProjectFromLibrary(id);
            setSavedList(listSavedProjects());
            showToast('Removed project from browser storage.', 'info');
          }}
          onNewBlank={() => {
            const blank = createBlankHouse();
            setHistory(createHistoryState(blank));
            setActiveFloorId(blank.floors[0].id);
            setSelection(null);
            setMode('edit');
            setViewLayout('split');
            setFit2DTrigger((n) => n + 1);
            setProjectsOpen(false);
            showToast('Created new blank house plan.', 'success');
          }}
          onLoadSample={() => {
            const sample = createSampleHouse();
            setHistory(createHistoryState(sample));
            setActiveFloorId(sample.floors[0].id);
            setSelection(null);
            setFit2DTrigger((n) => n + 1);
            setProjectsOpen(false);
            showToast('Loaded 2-Floor Modern Courtyard Villa sample.', 'success');
          }}
          onLoadPakistani5Marla={() => {
            const pk = createPakistani5MarlaHouse();
            setHistory(createHistoryState(pk));
            setActiveFloorId(pk.floors[0].id);
            setSelection(null);
            setFit2DTrigger((n) => n + 1);
            setProjectsOpen(false);
            showToast('Loaded 5 Marla Pakistani House (3 Floors · 25×45 ft)!', 'success');
          }}
          onTriggerUpload={() => {
            setProjectsOpen(false);
            fileInputRef.current?.click();
          }}
        />
      )}

      {/* TOAST */}
      {toast && <div class={`toast ${toast.kind}`}>{toast.text}</div>}
    </div>
  );
}
