import { useEffect, useRef, useState } from 'preact/hooks';
import type {
  AppMode,
  EditorTool,
  Floor,
  FurnitureItem,
  FurnitureKind,
  Opening,
  Point2D,
  Room,
  SelectionTarget,
  UiTheme,
  UnitSystem,
  Wall,
} from '../types/house';
import {
  createId,
  distance,
  floorBounds,
  formatArea,
  formatLength,
  pointInPolygon,
  pointOnWall,
  polygonArea,
  polygonCentroid,
  projectPointToSegment,
  snapValue,
  wallAngle,
  wallLength,
} from '../core/geometry';
import { getFurnitureTemplate } from '../core/catalog';
import {
  insertOpeningOnWall,
  moveWallConnected,
  moveWallEndpointConnected,
  splitWallAtMidpoint,
} from '../core/wallOps';

export interface Canvas2DProps {
  floor: Floor;
  belowFloor?: Floor | null;
  unit: UnitSystem;
  mode: AppMode;
  theme?: UiTheme;
  tool: EditorTool;
  activeFurnitureKind: FurnitureKind;
  selection: SelectionTarget;
  focusPoint?: { x: number; y: number; seq: number } | null;
  fitTrigger: number;
  onSelect: (target: SelectionTarget) => void;
  onChangeFloor: (updater: (floor: Floor) => Floor, recordHistory?: boolean) => void;
  onBeginTransaction?: () => void;
  onEndTransaction?: () => void;
  onDeleteSelected?: () => void;
  onDuplicateSelected?: () => void;
}

interface Camera2D {
  /** World X at center of canvas */
  cx: number;
  /** World Y at center of canvas */
  cy: number;
  /** Pixels per meter */
  scale: number;
}

type DragState =
  | { kind: 'pan'; startScreen: Point2D; startCam: Camera2D }
  | { kind: 'wall_end'; wallId: string; end: 1 | 2; origFloor: Floor }
  | { kind: 'wall_move'; wallId: string; startWorld: Point2D; origFloor: Floor }
  | { kind: 'furniture_move'; itemId: string; offset: Point2D }
  | { kind: 'furniture_rotate'; itemId: string }
  | { kind: 'opening_slide'; openingId: string; wallId: string }
  | { kind: 'room_vertex'; roomId: string; vertexIdx: number }
  | { kind: 'room_move'; roomId: string; startWorld: Point2D; origPoints: Point2D[] }
  | { kind: 'draw_room'; startWorld: Point2D; curWorld: Point2D }
  | { kind: 'measure'; startWorld: Point2D; curWorld: Point2D }
  | null;

const GRID_STEP = 0.25;

export function Canvas2D(props: Canvas2DProps) {
  const {
    floor,
    belowFloor,
    unit,
    mode,
    theme = 'dark',
    tool,
    activeFurnitureKind,
    selection,
    focusPoint,
    fitTrigger,
    onSelect,
    onChangeFloor,
  } = props;

  const [showAllDims, setShowAllDims] = useState(false);
  const [showGhostFloor, setShowGhostFloor] = useState(true);
  const [connectedWalls, setConnectedWalls] = useState(true);
  const [snapStep, setSnapStep] = useState<0.25 | 0.1 | 0>(0.25);

  const optsRef = useRef({ showAllDims, showGhostFloor, connectedWalls, snapStep });
  optsRef.current = { showAllDims, showGhostFloor, connectedWalls, snapStep };

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const camRef = useRef<Camera2D>({ cx: 0, cy: 0, scale: 48 });
  const dragRef = useRef<DragState>(null);
  const wallDrawStartRef = useRef<Point2D | null>(null);
  const cursorWorldRef = useRef<Point2D | null>(null);
  const furnitureRotRef = useRef<number>(0);
  const hoveredRoomIdRef = useRef<string | null>(null);
  const spaceDownRef = useRef<boolean>(false);
  const measureResultRef = useRef<{ a: Point2D; b: Point2D } | null>(null);

  // Keep latest props in a ref for smooth event handlers
  const propsRef = useRef(props);
  propsRef.current = props;

  const screenToWorld = (sx: number, sy: number, w: number, h: number): Point2D => {
    const cam = camRef.current;
    return {
      x: (sx - w / 2) / cam.scale + cam.cx,
      y: (sy - h / 2) / cam.scale + cam.cy,
    };
  };

  const snapPoint = (p: Point2D, ignoreWallId?: string): Point2D => {
    const step = optsRef.current.snapStep;
    if (step === 0) return p;

    const curFloor = propsRef.current.floor;
    let best: Point2D | null = null;
    let bestDist = 0.28;
    const candidateWalls = [...curFloor.walls];
    if (optsRef.current.showGhostFloor && propsRef.current.belowFloor) {
      candidateWalls.push(...propsRef.current.belowFloor.walls);
    }
    for (const w of candidateWalls) {
      if (w.id === ignoreWallId) continue;
      const p1 = { x: w.x1, y: w.y1 };
      const p2 = { x: w.x2, y: w.y2 };
      const d1 = distance(p, p1);
      if (d1 < bestDist) {
        bestDist = d1;
        best = p1;
      }
      const d2 = distance(p, p2);
      if (d2 < bestDist) {
        bestDist = d2;
        best = p2;
      }
    }
    if (best) return best;
    return {
      x: snapValue(p.x, step),
      y: snapValue(p.y, step),
    };
  };

  const zoomBy = (factor: number) => {
    camRef.current = {
      ...camRef.current,
      scale: Math.max(12, Math.min(240, camRef.current.scale * factor)),
    };
    render();
  };

  const fitView = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const b = floorBounds(propsRef.current.floor);
    const pad = 2.4;
    const bw = Math.max(4, b.maxX - b.minX + pad * 2);
    const bh = Math.max(4, b.maxY - b.minY + pad * 2);
    const scale = Math.max(12, Math.min(140, Math.min(rect.width / bw, rect.height / bh)));
    camRef.current = {
      cx: (b.minX + b.maxX) / 2,
      cy: (b.minY + b.maxY) / 2,
      scale,
    };
    render();
  };

  const findNearestWall = (p: Point2D, maxDist = 0.45): { wall: Wall; t: number; dist: number } | null => {
    let best: { wall: Wall; t: number; dist: number } | null = null;
    for (const w of propsRef.current.floor.walls) {
      const proj = projectPointToSegment(p, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 });
      const threshold = Math.max(maxDist, w.thickness * 0.8 + 0.15);
      if (proj.dist <= threshold && (!best || proj.dist < best.dist)) {
        best = { wall: w, t: proj.t, dist: proj.dist };
      }
    }
    return best;
  };

  const hitTestFurniture = (p: Point2D): FurnitureItem | null => {
    const items = propsRef.current.floor.furniture;
    for (let i = items.length - 1; i >= 0; i--) {
      const f = items[i];
      const dx = p.x - f.x;
      const dy = p.y - f.y;
      const cos = Math.cos(-f.rotation);
      const sin = Math.sin(-f.rotation);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      if (Math.abs(lx) <= f.width / 2 + 0.08 && Math.abs(ly) <= f.depth / 2 + 0.08) {
        return f;
      }
    }
    return null;
  };

  const hitTestOpening = (p: Point2D): Opening | null => {
    const curFloor = propsRef.current.floor;
    const wallMap = new Map(curFloor.walls.map((w) => [w.id, w]));
    for (let i = curFloor.openings.length - 1; i >= 0; i--) {
      const o = curFloor.openings[i];
      const w = wallMap.get(o.wallId);
      if (!w) continue;
      const center = pointOnWall(w, o.offset);
      if (distance(p, center) <= Math.max(0.4, o.width * 0.55)) {
        return o;
      }
    }
    return null;
  };

  const hitTestRoom = (p: Point2D): Room | null => {
    const rooms = propsRef.current.floor.rooms;
    for (let i = rooms.length - 1; i >= 0; i--) {
      if (pointInPolygon(p, rooms[i].points)) {
        return rooms[i];
      }
    }
    return null;
  };

  const render = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));

    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const {
      floor: curFloor,
      belowFloor: curBelow,
      unit: curUnit,
      mode: curMode,
      theme: curTheme = 'dark',
      tool: curTool,
      selection: curSel,
    } = propsRef.current;
    const isLight = curTheme === 'light';
    const cam = camRef.current;

    // Background
    ctx.fillStyle = isLight ? '#f8fafc' : curMode === 'read' ? '#0b1220' : '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // Grid
    drawGrid(ctx, w, h, cam, curMode, isLight);

    // World transform
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-cam.cx, -cam.cy);

    // 0. Ghost Floor Underlay (for multi-floor alignment!)
    if (optsRef.current.showGhostFloor && curBelow) {
      drawGhostFloor2D(ctx, curBelow, cam.scale, isLight);
    }

    // 1. Rooms
    for (const room of curFloor.rooms) {
      const isSelected = curSel?.type === 'room' && curSel.id === room.id;
      const isHovered = curMode === 'read' && hoveredRoomIdRef.current === room.id;
      drawRoom2D(ctx, room, curUnit, cam.scale, isSelected, isHovered, curMode, isLight);
    }

    // 2. Furniture
    for (const item of curFloor.furniture) {
      const isSelected = curSel?.type === 'furniture' && curSel.id === item.id;
      drawFurniture2D(ctx, item, cam.scale, isSelected);
    }

    // 3. Walls
    const wallMap = new Map(curFloor.walls.map((wl) => [wl.id, wl]));
    for (const wall of curFloor.walls) {
      const isSelected = curSel?.type === 'wall' && curSel.id === wall.id;
      drawWall2D(ctx, wall, curUnit, cam.scale, isSelected, curMode, optsRef.current.showAllDims, isLight);
    }

    // 4. Openings (Doors, Windows, Arches)
    for (const op of curFloor.openings) {
      const wall = wallMap.get(op.wallId);
      if (!wall) continue;
      const isSelected = curSel?.type === 'opening' && curSel.id === op.id;
      drawOpening2D(ctx, op, wall, cam.scale, isSelected, isLight);
    }

    // 5. Selection handles in Edit mode (Wall endpoints, Room vertices, Furniture rotate knob, Opening distance readouts)
    if (curMode === 'edit' && curSel) {
      if (curSel.type === 'wall') {
        const wl = wallMap.get(curSel.id);
        if (wl) {
          drawHandle(ctx, wl.x1, wl.y1, cam.scale, '#38bdf8');
          drawHandle(ctx, wl.x2, wl.y2, cam.scale, '#38bdf8');
        }
      } else if (curSel.type === 'room') {
        const rm = curFloor.rooms.find((r) => r.id === curSel.id);
        if (rm) {
          for (const pt of rm.points) {
            drawHandle(ctx, pt.x, pt.y, cam.scale, '#f59e0b');
          }
        }
      } else if (curSel.type === 'furniture') {
        const item = curFloor.furniture.find((f) => f.id === curSel.id);
        if (item) {
          const knob = getFurnitureRotateHandle(item, cam.scale);
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.6 / cam.scale;
          ctx.beginPath();
          ctx.moveTo(item.x, item.y);
          ctx.lineTo(knob.x, knob.y);
          ctx.stroke();
          ctx.restore();
          drawHandle(ctx, knob.x, knob.y, cam.scale, '#a855f7');
          if (dragRef.current?.kind === 'furniture_rotate') {
            const deg = Math.round(((item.rotation * 180) / Math.PI + 360) % 360);
            drawDimensionPill(ctx, knob.x, knob.y - 0.4, `${deg}°`, cam.scale, '#7c3aed');
          }
        }
      } else if (curSel.type === 'opening') {
        const op = curFloor.openings.find((o) => o.id === curSel.id);
        const wl = op ? wallMap.get(op.wallId) : undefined;
        if (op && wl) {
          drawOpeningOffsets(ctx, op, wl, curUnit, cam.scale);
        }
      }
    }

    // 6. Live tool previews
    const cursor = cursorWorldRef.current;
    if (curMode === 'edit' && cursor) {
      if (curTool === 'wall') {
        const snapped = snapPoint(cursor);
        drawSnapDot(ctx, snapped, cam.scale);
        if (wallDrawStartRef.current) {
          const a = wallDrawStartRef.current;
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 0.16;
          ctx.lineCap = 'round';
          ctx.setLineDash([0.18, 0.12]);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(snapped.x, snapped.y);
          ctx.stroke();
          ctx.restore();
          const len = distance(a, snapped);
          if (len > 0.05) {
            drawDimensionPill(
              ctx,
              (a.x + snapped.x) / 2,
              (a.y + snapped.y) / 2 - 0.35,
              formatLength(len, curUnit),
              cam.scale,
              '#0284c7',
            );
          }
        }
      } else if (curTool === 'room' && dragRef.current?.kind === 'draw_room') {
        const { startWorld, curWorld } = dragRef.current;
        const minX = Math.min(startWorld.x, curWorld.x);
        const minY = Math.min(startWorld.y, curWorld.y);
        const rw = Math.abs(curWorld.x - startWorld.x);
        const rh = Math.abs(curWorld.y - startWorld.y);
        ctx.save();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2 / cam.scale;
        ctx.fillRect(minX, minY, rw, rh);
        ctx.strokeRect(minX, minY, rw, rh);
        ctx.restore();
        if (rw > 0.2 && rh > 0.2) {
          drawDimensionPill(
            ctx,
            minX + rw / 2,
            minY + rh / 2,
            `${formatLength(rw, curUnit)} × ${formatLength(rh, curUnit)} (${formatArea(rw * rh, curUnit)})`,
            cam.scale,
            '#0284c7',
          );
        }
      } else if (curTool === 'door' || curTool === 'window') {
        const near = findNearestWall(cursor, 0.65);
        if (near) {
          const preview: Opening = {
            id: '_preview',
            wallId: near.wall.id,
            kind: curTool,
            offset: Math.max(0.08, Math.min(0.92, near.t)),
            width: curTool === 'door' ? 0.9 : 1.4,
            height: curTool === 'door' ? 2.1 : 1.3,
            sillHeight: curTool === 'door' ? 0 : 0.9,
            swing: 'left',
            flip: false,
            color: curTool === 'door' ? '#f59e0b' : '#38bdf8',
          };
          ctx.save();
          ctx.globalAlpha = 0.75;
          drawOpening2D(ctx, preview, near.wall, cam.scale, true);
          ctx.restore();
        }
      } else if (curTool === 'furniture') {
        const tpl = getFurnitureTemplate(propsRef.current.activeFurnitureKind);
        const snapped = { x: snapValue(cursor.x, 0.1), y: snapValue(cursor.y, 0.1) };
        const ghost: FurnitureItem = {
          id: '_ghost',
          kind: tpl.kind,
          label: tpl.label,
          x: snapped.x,
          y: snapped.y,
          width: tpl.width,
          depth: tpl.depth,
          height: tpl.height,
          rotation: furnitureRotRef.current,
          color: tpl.color,
        };
        ctx.save();
        ctx.globalAlpha = 0.65;
        drawFurniture2D(ctx, ghost, cam.scale, true);
        ctx.restore();
      }
    }

    // 7. Measurement overlay
    const activeMeasure =
      dragRef.current?.kind === 'measure'
        ? { a: dragRef.current.startWorld, b: dragRef.current.curWorld }
        : measureResultRef.current;
    if (activeMeasure && (curTool === 'measure' || dragRef.current?.kind === 'measure')) {
      const { a, b } = activeMeasure;
      ctx.save();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.2 / cam.scale;
      ctx.setLineDash([0.15, 0.1]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      drawHandle(ctx, a.x, a.y, cam.scale, '#f59e0b');
      drawHandle(ctx, b.x, b.y, cam.scale, '#f59e0b');
      const d = distance(a, b);
      drawDimensionPill(
        ctx,
        (a.x + b.x) / 2,
        (a.y + b.y) / 2 - 0.35,
        formatLength(d, curUnit),
        cam.scale,
        '#b45309',
      );
      ctx.restore();
    }

    ctx.restore(); // end world transform

    // 8. HUD Scale Bar & North Arrow
    drawHudOverlays(ctx, w, h, cam.scale, curUnit);

    ctx.restore();
  };

  // Re-render on prop or local toggle changes
  useEffect(() => {
    render();
  }, [floor, belowFloor, unit, mode, theme, tool, activeFurnitureKind, selection, showAllDims, showGhostFloor, snapStep]);

  // Fit view on initial mount & explicit trigger
  useEffect(() => {
    fitView();
  }, [fitTrigger]);

  // Focus on specific room/point
  useEffect(() => {
    if (!focusPoint) return;
    camRef.current = {
      ...camRef.current,
      cx: focusPoint.x,
      cy: focusPoint.y,
      scale: Math.max(camRef.current.scale, 58),
    };
    render();
  }, [focusPoint?.seq]);

  // Reset tool transient state when tool or mode changes
  useEffect(() => {
    wallDrawStartRef.current = null;
    dragRef.current = null;
    if (tool !== 'measure') measureResultRef.current = null;
    render();
  }, [tool, mode]);

  // ResizeObserver & keyboard shortcuts (Space pan, Escape cancel, R rotate)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => render());
    ro.observe(container);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.code === 'Space') {
        spaceDownRef.current = true;
      } else if (e.key === 'Escape') {
        wallDrawStartRef.current = null;
        dragRef.current = null;
        measureResultRef.current = null;
        render();
      } else if ((e.key === 'r' || e.key === 'R') && propsRef.current.mode === 'edit') {
        if (propsRef.current.tool === 'furniture') {
          furnitureRotRef.current = (furnitureRotRef.current + Math.PI / 4) % (Math.PI * 2);
          render();
        } else if (propsRef.current.selection?.type === 'furniture') {
          const targetId = propsRef.current.selection.id;
          propsRef.current.onChangeFloor(
            (fl) => ({
              ...fl,
              furniture: fl.furniture.map((f) =>
                f.id === targetId ? { ...f, rotation: (f.rotation + Math.PI / 4) % (Math.PI * 2) } : f,
              ),
            }),
            true,
          );
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceDownRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Pointer handlers
  const getLocalCoords = (e: PointerEvent | WheelEvent): { sx: number; sy: number; w: number; h: number } => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      sx: e.clientX - rect.left,
      sy: e.clientY - rect.top,
      w: rect.width,
      h: rect.height,
    };
  };

  const handlePointerDown = (e: PointerEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const { sx, sy, w, h } = getLocalCoords(e);
    const world = screenToWorld(sx, sy, w, h);
    const { floor: curFloor, mode: curMode, tool: curTool, selection: curSel } = propsRef.current;

    // Right click cancels wall chain
    if (e.button === 2) {
      wallDrawStartRef.current = null;
      render();
      return;
    }

    // Middle click or Space+Left click -> Pan
    if (e.button === 1 || spaceDownRef.current) {
      dragRef.current = { kind: 'pan', startScreen: { x: sx, y: sy }, startCam: { ...camRef.current } };
      return;
    }

    // Read mode: click room to inspect, drag to pan
    if (curMode === 'read') {
      const rm = hitTestRoom(world);
      if (rm) {
        onSelect({ type: 'room', id: rm.id });
      } else {
        onSelect(null);
      }
      dragRef.current = { kind: 'pan', startScreen: { x: sx, y: sy }, startCam: { ...camRef.current } };
      return;
    }

    // Edit mode tools
    if (curTool === 'measure') {
      const pt = snapPoint(world);
      dragRef.current = { kind: 'measure', startWorld: pt, curWorld: pt };
      measureResultRef.current = null;
      render();
      return;
    }

    if (curTool === 'wall') {
      const snapped = snapPoint(world);
      if (!wallDrawStartRef.current) {
        wallDrawStartRef.current = snapped;
      } else {
        const start = wallDrawStartRef.current;
        if (distance(start, snapped) >= 0.2) {
          const newWall: Wall = {
            id: createId('wall'),
            x1: start.x,
            y1: start.y,
            x2: snapped.x,
            y2: snapped.y,
            thickness: 0.16,
            color: '#f1f5f9',
          };
          onChangeFloor((fl) => ({ ...fl, walls: [...fl.walls, newWall] }), true);
          onSelect({ type: 'wall', id: newWall.id });
          wallDrawStartRef.current = snapped; // continue chain
        }
      }
      render();
      return;
    }

    if (curTool === 'room') {
      const snapped = snapPoint(world);
      dragRef.current = { kind: 'draw_room', startWorld: snapped, curWorld: snapped };
      render();
      return;
    }

    if (curTool === 'door' || curTool === 'window') {
      const near = findNearestWall(world, 0.65);
      if (near) {
        const wLen = wallLength(near.wall);
        const defaultWidth = curTool === 'door' ? Math.min(0.9, wLen * 0.7) : Math.min(1.4, wLen * 0.7);
        const newOp: Opening = {
          id: createId(curTool),
          wallId: near.wall.id,
          kind: curTool,
          offset: Math.max(0.1, Math.min(0.9, near.t)),
          width: Math.max(0.45, Number(defaultWidth.toFixed(2))),
          height: curTool === 'door' ? 2.1 : 1.3,
          sillHeight: curTool === 'door' ? 0 : 0.9,
          swing: 'left',
          flip: false,
          color: curTool === 'door' ? '#92400e' : '#38bdf8',
        };
        onChangeFloor((fl) => ({ ...fl, openings: [...fl.openings, newOp] }), true);
        onSelect({ type: 'opening', id: newOp.id });
      }
      return;
    }

    if (curTool === 'furniture') {
      const tpl = getFurnitureTemplate(propsRef.current.activeFurnitureKind);
      const snapped = { x: snapValue(world.x, 0.1), y: snapValue(world.y, 0.1) };
      const item: FurnitureItem = {
        id: createId('furn'),
        kind: tpl.kind,
        label: tpl.label,
        x: snapped.x,
        y: snapped.y,
        width: tpl.width,
        depth: tpl.depth,
        height: tpl.height,
        rotation: furnitureRotRef.current,
        color: tpl.color,
      };
      onChangeFloor((fl) => ({ ...fl, furniture: [...fl.furniture, item] }), true);
      onSelect({ type: 'furniture', id: item.id });
      return;
    }

    // SELECT tool
    // 1. Check handles of currently selected wall, room, or furniture rotation knob first
    const handleRadius = 15 / camRef.current.scale;
    if (curSel?.type === 'wall') {
      const wl = curFloor.walls.find((x) => x.id === curSel.id);
      if (wl) {
        if (distance(world, { x: wl.x1, y: wl.y1 }) <= handleRadius) {
          propsRef.current.onBeginTransaction?.();
          dragRef.current = { kind: 'wall_end', wallId: wl.id, end: 1, origFloor: curFloor };
          return;
        }
        if (distance(world, { x: wl.x2, y: wl.y2 }) <= handleRadius) {
          propsRef.current.onBeginTransaction?.();
          dragRef.current = { kind: 'wall_end', wallId: wl.id, end: 2, origFloor: curFloor };
          return;
        }
      }
    } else if (curSel?.type === 'room') {
      const rm = curFloor.rooms.find((r) => r.id === curSel.id);
      if (rm) {
        for (let i = 0; i < rm.points.length; i++) {
          if (distance(world, rm.points[i]) <= handleRadius) {
            propsRef.current.onBeginTransaction?.();
            dragRef.current = { kind: 'room_vertex', roomId: rm.id, vertexIdx: i };
            return;
          }
        }
      }
    } else if (curSel?.type === 'furniture') {
      const item = curFloor.furniture.find((f) => f.id === curSel.id);
      if (item) {
        const knob = getFurnitureRotateHandle(item, camRef.current.scale);
        if (distance(world, knob) <= handleRadius * 1.2) {
          propsRef.current.onBeginTransaction?.();
          dragRef.current = { kind: 'furniture_rotate', itemId: item.id };
          return;
        }
      }
    }

    // 2. Openings
    const op = hitTestOpening(world);
    if (op) {
      onSelect({ type: 'opening', id: op.id });
      propsRef.current.onBeginTransaction?.();
      dragRef.current = { kind: 'opening_slide', openingId: op.id, wallId: op.wallId };
      return;
    }

    // 3. Furniture
    const furn = hitTestFurniture(world);
    if (furn) {
      onSelect({ type: 'furniture', id: furn.id });
      propsRef.current.onBeginTransaction?.();
      dragRef.current = {
        kind: 'furniture_move',
        itemId: furn.id,
        offset: { x: world.x - furn.x, y: world.y - furn.y },
      };
      return;
    }

    // 4. Walls
    const nearWall = findNearestWall(world, 0.25);
    if (nearWall) {
      onSelect({ type: 'wall', id: nearWall.wall.id });
      propsRef.current.onBeginTransaction?.();
      dragRef.current = {
        kind: 'wall_move',
        wallId: nearWall.wall.id,
        startWorld: world,
        origFloor: curFloor,
      };
      return;
    }

    // 5. Rooms
    const rm = hitTestRoom(world);
    if (rm) {
      onSelect({ type: 'room', id: rm.id });
      propsRef.current.onBeginTransaction?.();
      dragRef.current = {
        kind: 'room_move',
        roomId: rm.id,
        startWorld: world,
        origPoints: rm.points.map((pt) => ({ ...pt })),
      };
      return;
    }

    // Empty space -> clear selection & pan
    onSelect(null);
    dragRef.current = { kind: 'pan', startScreen: { x: sx, y: sy }, startCam: { ...camRef.current } };
  };

  const handlePointerMove = (e: PointerEvent) => {
    const { sx, sy, w, h } = getLocalCoords(e);
    const world = screenToWorld(sx, sy, w, h);
    cursorWorldRef.current = world;

    const drag = dragRef.current;
    if (!drag) {
      if (propsRef.current.mode === 'read') {
        const rm = hitTestRoom(world);
        const nextHover = rm?.id ?? null;
        if (nextHover !== hoveredRoomIdRef.current) {
          hoveredRoomIdRef.current = nextHover;
          render();
        }
      } else {
        render();
      }
      return;
    }

    if (drag.kind === 'pan') {
      const dx = (sx - drag.startScreen.x) / drag.startCam.scale;
      const dy = (sy - drag.startScreen.y) / drag.startCam.scale;
      camRef.current = {
        ...drag.startCam,
        cx: drag.startCam.cx - dx,
        cy: drag.startCam.cy - dy,
      };
      render();
      return;
    }

    if (drag.kind === 'draw_room') {
      drag.curWorld = snapPoint(world);
      render();
      return;
    }

    if (drag.kind === 'measure') {
      drag.curWorld = snapPoint(world);
      render();
      return;
    }

    if (drag.kind === 'wall_end') {
      const snapped = snapPoint(world, drag.wallId);
      const linked = optsRef.current.connectedWalls;
      onChangeFloor(
        () => moveWallEndpointConnected(drag.origFloor, drag.wallId, drag.end, snapped, linked),
        false,
      );
      return;
    }

    if (drag.kind === 'wall_move') {
      const step = optsRef.current.snapStep || 0.05;
      const dx = snapValue(world.x - drag.startWorld.x, step);
      const dy = snapValue(world.y - drag.startWorld.y, step);
      const linked = optsRef.current.connectedWalls;
      onChangeFloor(
        () => moveWallConnected(drag.origFloor, drag.wallId, dx, dy, linked),
        false,
      );
      return;
    }

    if (drag.kind === 'furniture_rotate') {
      const item = propsRef.current.floor.furniture.find((f) => f.id === drag.itemId);
      if (!item) return;
      // Angle relative to top (-Y) direction, snapped to 15-degree increments for effortless alignment
      const rawAngle = Math.atan2(world.y - item.y, world.x - item.x) + Math.PI / 2;
      const snapRad = Math.PI / 12; // 15°
      const snappedRot = Math.round(rawAngle / snapRad) * snapRad;
      onChangeFloor(
        (fl) => ({
          ...fl,
          furniture: fl.furniture.map((f) =>
            f.id === drag.itemId ? { ...f, rotation: snappedRot } : f,
          ),
        }),
        false,
      );
      return;
    }

    if (drag.kind === 'furniture_move') {
      const step = optsRef.current.snapStep === 0 ? 0.02 : 0.1;
      const nx = snapValue(world.x - drag.offset.x, step);
      const ny = snapValue(world.y - drag.offset.y, step);
      onChangeFloor(
        (fl) => ({
          ...fl,
          furniture: fl.furniture.map((f) => (f.id === drag.itemId ? { ...f, x: nx, y: ny } : f)),
        }),
        false,
      );
      return;
    }

    if (drag.kind === 'opening_slide') {
      const wl = propsRef.current.floor.walls.find((x) => x.id === drag.wallId);
      if (!wl) return;
      const proj = projectPointToSegment(world, { x: wl.x1, y: wl.y1 }, { x: wl.x2, y: wl.y2 });
      const clampedT = Math.max(0.06, Math.min(0.94, proj.t));
      onChangeFloor(
        (fl) => ({
          ...fl,
          openings: fl.openings.map((o) =>
            o.id === drag.openingId ? { ...o, offset: Number(clampedT.toFixed(3)) } : o,
          ),
        }),
        false,
      );
      return;
    }

    if (drag.kind === 'room_vertex') {
      const snapped = snapPoint(world);
      onChangeFloor(
        (fl) => ({
          ...fl,
          rooms: fl.rooms.map((r) =>
            r.id === drag.roomId
              ? {
                  ...r,
                  points: r.points.map((pt, idx) => (idx === drag.vertexIdx ? snapped : pt)),
                }
              : r,
          ),
        }),
        false,
      );
      return;
    }

    if (drag.kind === 'room_move') {
      const dx = snapValue(world.x - drag.startWorld.x, GRID_STEP);
      const dy = snapValue(world.y - drag.startWorld.y, GRID_STEP);
      onChangeFloor(
        (fl) => ({
          ...fl,
          rooms: fl.rooms.map((r) =>
            r.id === drag.roomId
              ? {
                  ...r,
                  points: drag.origPoints.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })),
                }
              : r,
          ),
        }),
        false,
      );
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;

    if (drag.kind === 'draw_room') {
      const minX = Math.min(drag.startWorld.x, drag.curWorld.x);
      const minY = Math.min(drag.startWorld.y, drag.curWorld.y);
      const maxX = Math.max(drag.startWorld.x, drag.curWorld.x);
      const maxY = Math.max(drag.startWorld.y, drag.curWorld.y);
      if (maxX - minX >= 0.5 && maxY - minY >= 0.5) {
        const roomId = createId('room');
        const newRoom: Room = {
          id: roomId,
          name: `Room ${propsRef.current.floor.rooms.length + 1}`,
          category: 'other',
          points: [
            { x: minX, y: minY },
            { x: maxX, y: minY },
            { x: maxX, y: maxY },
            { x: minX, y: maxY },
          ],
          floorColor: '#dfd3c3',
          notes: '',
        };
        const candidateEdges: Array<[Point2D, Point2D]> = [
          [{ x: minX, y: minY }, { x: maxX, y: minY }],
          [{ x: maxX, y: minY }, { x: maxX, y: maxY }],
          [{ x: maxX, y: maxY }, { x: minX, y: maxY }],
          [{ x: minX, y: maxY }, { x: minX, y: minY }],
        ];
        onChangeFloor((fl) => {
          const addedWalls: Wall[] = [];
          for (const [a, b] of candidateEdges) {
            const exists = fl.walls.some(
              (w) =>
                (distance({ x: w.x1, y: w.y1 }, a) < 0.05 && distance({ x: w.x2, y: w.y2 }, b) < 0.05) ||
                (distance({ x: w.x1, y: w.y1 }, b) < 0.05 && distance({ x: w.x2, y: w.y2 }, a) < 0.05),
            );
            if (!exists) {
              addedWalls.push({
                id: createId('wall'),
                x1: a.x,
                y1: a.y,
                x2: b.x,
                y2: b.y,
                thickness: 0.16,
                color: '#f1f5f9',
              });
            }
          }
          return {
            ...fl,
            walls: [...fl.walls, ...addedWalls],
            rooms: [...fl.rooms, newRoom],
          };
        }, true);
        onSelect({ type: 'room', id: roomId });
      }
      render();
      return;
    }

    if (drag.kind === 'measure') {
      if (distance(drag.startWorld, drag.curWorld) > 0.05) {
        measureResultRef.current = { a: drag.startWorld, b: drag.curWorld };
      }
      render();
      return;
    }

    // Commit pre-drag snapshot cleanly after drag-edits complete
    if (
      drag.kind === 'wall_end' ||
      drag.kind === 'wall_move' ||
      drag.kind === 'furniture_move' ||
      drag.kind === 'furniture_rotate' ||
      drag.kind === 'opening_slide' ||
      drag.kind === 'room_vertex' ||
      drag.kind === 'room_move'
    ) {
      propsRef.current.onEndTransaction?.();
    }
  };

  const handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    const { sx, sy, w, h } = getLocalCoords(e);
    const before = screenToWorld(sx, sy, w, h);
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    const nextScale = Math.max(12, Math.min(240, camRef.current.scale * factor));
    camRef.current = {
      ...camRef.current,
      scale: nextScale,
    };
    const after = screenToWorld(sx, sy, w, h);
    camRef.current.cx += before.x - after.x;
    camRef.current.cy += before.y - after.y;
    render();
  };

  const cursorStyle =
    mode === 'read'
      ? 'grab'
      : tool === 'select'
        ? 'default'
        : 'crosshair';

  return (
    <div ref={containerRef} class="viewport-canvas-wrap">
      <canvas
        ref={canvasRef}
        class="viewport-canvas"
        style={{ cursor: cursorStyle }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div class="viewport-badge">
        <span>2D Blueprint</span>
        {mode === 'edit' && tool === 'select' && (
          <span class="badge-hint">Drag walls (linked corners stretch!) · Drag purple knob to rotate objects</span>
        )}
        {mode === 'edit' && tool === 'wall' && <span class="badge-hint">Click to chain walls · Right-click/Esc to stop</span>}
        {mode === 'edit' && tool === 'room' && <span class="badge-hint">Drag rectangle to create room + walls</span>}
        {mode === 'edit' && (tool === 'door' || tool === 'window') && <span class="badge-hint">Click on any wall to insert</span>}
        {mode === 'edit' && tool === 'furniture' && <span class="badge-hint">Click to place · Press R to rotate</span>}
        {mode === 'edit' && tool === 'measure' && <span class="badge-hint">Drag between two points</span>}
      </div>

      {/* Floating On-Canvas Contextual Quick-Action Bar */}
      {mode === 'edit' && selection && (
        <div class="quick-action-bar">
          {selection.type === 'wall' && (
            <>
              <button
                class="pill-btn"
                title="Insert a door onto this wall"
                onClick={() => {
                  const res = insertOpeningOnWall(floor, selection.id, 'door');
                  if (res) {
                    onChangeFloor(() => res.floor, true);
                    onSelect({ type: 'opening', id: res.openingId });
                  }
                }}
              >
                + Door
              </button>
              <button
                class="pill-btn"
                title="Insert a window onto this wall"
                onClick={() => {
                  const res = insertOpeningOnWall(floor, selection.id, 'window');
                  if (res) {
                    onChangeFloor(() => res.floor, true);
                    onSelect({ type: 'opening', id: res.openingId });
                  }
                }}
              >
                + Window
              </button>
              <button
                class="pill-btn"
                title="Split wall into 2 segments at its midpoint"
                onClick={() => {
                  const res = splitWallAtMidpoint(floor, selection.id);
                  if (res) {
                    onChangeFloor(() => res.floor, true);
                    onSelect({ type: 'wall', id: res.newWallIds[0] });
                  }
                }}
              >
                ✂ Split
              </button>
            </>
          )}

          {selection.type === 'opening' &&
            (() => {
              const op = floor.openings.find((o) => o.id === selection.id);
              if (!op) return null;
              return (
                <>
                  {op.kind === 'door' && (
                    <>
                      <button
                        class="pill-btn"
                        title="Flip door swing side (inside/outside)"
                        onClick={() =>
                          onChangeFloor(
                            (fl) => ({
                              ...fl,
                              openings: fl.openings.map((o) =>
                                o.id === op.id ? { ...o, flip: !o.flip } : o,
                              ),
                            }),
                            true,
                          )
                        }
                      >
                        ⇄ Flip
                      </button>
                      <button
                        class="pill-btn"
                        title="Switch left/right hinge"
                        onClick={() =>
                          onChangeFloor(
                            (fl) => ({
                              ...fl,
                              openings: fl.openings.map((o) =>
                                o.id === op.id
                                  ? { ...o, swing: o.swing === 'left' ? 'right' : 'left' }
                                  : o,
                              ),
                            }),
                            true,
                          )
                        }
                      >
                        Hinge
                      </button>
                    </>
                  )}
                  <button
                    class="pill-btn"
                    title="Decrease width by 0.15m"
                    onClick={() =>
                      onChangeFloor(
                        (fl) => ({
                          ...fl,
                          openings: fl.openings.map((o) =>
                            o.id === op.id ? { ...o, width: Math.max(0.45, Number((o.width - 0.15).toFixed(2))) } : o,
                          ),
                        }),
                        true,
                      )
                    }
                  >
                    −W
                  </button>
                  <button
                    class="pill-btn"
                    title="Increase width by 0.15m"
                    onClick={() =>
                      onChangeFloor(
                        (fl) => ({
                          ...fl,
                          openings: fl.openings.map((o) =>
                            o.id === op.id ? { ...o, width: Math.min(3.6, Number((o.width + 0.15).toFixed(2))) } : o,
                          ),
                        }),
                        true,
                      )
                    }
                  >
                    +W
                  </button>
                </>
              );
            })()}

          {selection.type === 'furniture' && (
            <>
              <button
                class="pill-btn"
                title="Rotate 45° clockwise (R)"
                onClick={() =>
                  onChangeFloor(
                    (fl) => ({
                      ...fl,
                      furniture: fl.furniture.map((f) =>
                        f.id === selection.id
                          ? { ...f, rotation: (f.rotation + Math.PI / 4) % (Math.PI * 2) }
                          : f,
                      ),
                    }),
                    true,
                  )
                }
              >
                ↻ 45°
              </button>
              <button
                class="pill-btn"
                title="Rotate 90° clockwise"
                onClick={() =>
                  onChangeFloor(
                    (fl) => ({
                      ...fl,
                      furniture: fl.furniture.map((f) =>
                        f.id === selection.id
                          ? { ...f, rotation: (f.rotation + Math.PI / 2) % (Math.PI * 2) }
                          : f,
                      ),
                    }),
                    true,
                  )
                }
              >
                ↻ 90°
              </button>
            </>
          )}

          {selection.type !== 'opening' && props.onDuplicateSelected && (
            <button
              class="pill-btn"
              title="Duplicate (Ctrl+D)"
              onClick={props.onDuplicateSelected}
            >
              ⧉ Copy
            </button>
          )}
          {props.onDeleteSelected && (
            <button
              class="pill-btn danger-pill"
              title="Delete (Del)"
              onClick={props.onDeleteSelected}
            >
              🗑
            </button>
          )}
        </div>
      )}

      {/* Floating 2D Navigation & Precision Bar */}
      <div class="viewport-2d-controls">
        <div class="pill-group">
          <button class="pill-btn" title="Zoom in" onClick={() => zoomBy(1.2)}>
            ＋
          </button>
          <button class="pill-btn" title="Zoom out" onClick={() => zoomBy(1 / 1.2)}>
            −
          </button>
          <button class="pill-btn" title="Fit floor plan to view" onClick={fitView}>
            ⊡ Fit
          </button>
        </div>

        <div class="pill-group">
          <button
            class={`pill-btn ${showAllDims ? 'active' : ''}`}
            title="Show length dimensions on all walls"
            onClick={() => setShowAllDims((v) => !v)}
          >
            Dims
          </button>
          {belowFloor && (
            <button
              class={`pill-btn ${showGhostFloor ? 'active' : ''}`}
              title={`Show ghost outline of ${belowFloor.name} below for alignment`}
              onClick={() => setShowGhostFloor((v) => !v)}
            >
              Ghost
            </button>
          )}
          {mode === 'edit' && (
            <>
              <button
                class={`pill-btn ${connectedWalls ? 'active' : ''}`}
                title="Linked Wall Drag: moving a wall automatically stretches touching corners & rooms"
                onClick={() => setConnectedWalls((v) => !v)}
              >
                {connectedWalls ? '🔗 Linked' : '⛓ Free'}
              </button>
              <button
                class={`pill-btn ${snapStep > 0 ? 'active' : ''}`}
                title="Cycle snap precision (0.25m / 0.10m / Off)"
                onClick={() =>
                  setSnapStep((s) => (s === 0.25 ? 0.1 : s === 0.1 ? 0 : 0.25))
                }
              >
                {snapStep === 0 ? 'Snap: Off' : `Snap: ${snapStep}m`}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ==================== 2D Canvas Drawing Helpers ==================== */

function drawGhostFloor2D(
  ctx: CanvasRenderingContext2D,
  belowFloor: Floor,
  scale: number,
  isLight: boolean,
) {
  ctx.save();
  ctx.strokeStyle = isLight ? 'rgba(14, 165, 233, 0.35)' : 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = 1.6 / scale;
  ctx.setLineDash([0.16, 0.12]);
  for (const w of belowFloor.walls) {
    ctx.beginPath();
    ctx.moveTo(w.x1, w.y1);
    ctx.lineTo(w.x2, w.y2);
    ctx.stroke();
  }
  // Highlight staircase footprint from floor below for easy vertical alignment!
  for (const f of belowFloor.furniture) {
    if (!f.kind.startsWith('stairs')) continue;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rotation);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.strokeRect(-f.width / 2, -f.depth / 2, f.width, f.depth);
    ctx.restore();
  }
  ctx.restore();
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cam: Camera2D,
  mode: AppMode,
  isLight: boolean,
) {
  const minX = cam.cx - w / (2 * cam.scale);
  const maxX = cam.cx + w / (2 * cam.scale);
  const minY = cam.cy - h / (2 * cam.scale);
  const maxY = cam.cy + h / (2 * cam.scale);

  const showSubGrid = mode === 'edit' && cam.scale >= 28;
  const step = showSubGrid ? 0.5 : 1;

  const startX = Math.floor(minX / step) * step;
  const startY = Math.floor(minY / step) * step;

  const majorColor = isLight
    ? mode === 'read'
      ? 'rgba(15, 23, 42, 0.06)'
      : 'rgba(15, 23, 42, 0.12)'
    : mode === 'read'
      ? 'rgba(148, 163, 184, 0.08)'
      : 'rgba(148, 163, 184, 0.16)';
  const minorColor = isLight ? 'rgba(15, 23, 42, 0.04)' : 'rgba(148, 163, 184, 0.06)';

  for (let x = startX; x <= maxX; x += step) {
    const sx = (x - cam.cx) * cam.scale + w / 2;
    const isMajor = Math.abs(Math.round(x) - x) < 1e-4;
    ctx.strokeStyle = isMajor ? majorColor : minorColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, h);
    ctx.stroke();
  }

  for (let y = startY; y <= maxY; y += step) {
    const sy = (y - cam.cy) * cam.scale + h / 2;
    const isMajor = Math.abs(Math.round(y) - y) < 1e-4;
    ctx.strokeStyle = isMajor ? majorColor : minorColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.lineTo(w, sy);
    ctx.stroke();
  }
}

function drawRoom2D(
  ctx: CanvasRenderingContext2D,
  room: Room,
  unit: UnitSystem,
  scale: number,
  isSelected: boolean,
  isHovered: boolean,
  mode: AppMode,
  isLight: boolean,
) {
  if (room.points.length < 3) return;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(room.points[0].x, room.points[0].y);
  for (let i = 1; i < room.points.length; i++) {
    ctx.lineTo(room.points[i].x, room.points[i].y);
  }
  ctx.closePath();

  ctx.fillStyle = room.floorColor;
  ctx.globalAlpha = isSelected ? 0.62 : isHovered ? 0.52 : isLight ? 0.45 : 0.36;
  ctx.fill();

  ctx.globalAlpha = 1;
  if (isSelected) {
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2.4 / scale;
    ctx.stroke();
  } else if (isHovered) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
    ctx.lineWidth = 1.6 / scale;
    ctx.stroke();
  }

  // Room label & area
  const c = polygonCentroid(room.points);
  const area = polygonArea(room.points);
  const fontSize = Math.max(9, Math.min(14, scale * 0.26)) / scale;
  ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isLight ? '#0f172a' : '#f8fafc';
  ctx.fillText(room.name, c.x, c.y - fontSize * 0.48);

  const subSize = fontSize * 0.78;
  ctx.font = `500 ${subSize}px ui-monospace, SFMono-Regular, monospace`;
  ctx.fillStyle =
    mode === 'read' && isSelected
      ? isLight
        ? '#0284c7'
        : '#7dd3fc'
      : isLight
        ? '#475569'
        : '#cbd5e1';
  ctx.fillText(formatArea(area, unit), c.x, c.y + fontSize * 0.65);

  ctx.restore();
}

function drawWall2D(
  ctx: CanvasRenderingContext2D,
  wall: Wall,
  unit: UnitSystem,
  scale: number,
  isSelected: boolean,
  mode: AppMode,
  showAllDims: boolean,
  isLight: boolean,
) {
  ctx.save();
  ctx.strokeStyle = isSelected ? '#0ea5e9' : isLight ? '#1e293b' : wall.color;
  ctx.lineWidth = wall.thickness;
  ctx.lineCap = 'square';
  ctx.beginPath();
  ctx.moveTo(wall.x1, wall.y1);
  ctx.lineTo(wall.x2, wall.y2);
  ctx.stroke();

  // Subtle architectural outline for contrast
  ctx.strokeStyle = isSelected ? '#0284c7' : isLight ? '#0f172a' : '#334155';
  ctx.lineWidth = Math.max(0.015, 1 / scale);
  ctx.stroke();

  // Dimension label on selected wall OR all walls >= 1.2m when Dims is active
  const len = wallLength(wall);
  if ((isSelected && mode === 'edit') || (showAllDims && len >= 1.2)) {
    const mx = (wall.x1 + wall.x2) / 2;
    const my = (wall.y1 + wall.y2) / 2;
    const ang = wallAngle(wall);
    const nx = -Math.sin(ang) * (wall.thickness / 2 + 0.34);
    const ny = Math.cos(ang) * (wall.thickness / 2 + 0.34);
    drawDimensionPill(
      ctx,
      mx + nx,
      my + ny,
      formatLength(len, unit),
      scale,
      isSelected ? '#0284c7' : isLight ? 'rgba(15, 23, 42, 0.78)' : 'rgba(30, 41, 59, 0.88)',
    );
  }
  ctx.restore();
}

function drawOpening2D(
  ctx: CanvasRenderingContext2D,
  op: Opening,
  wall: Wall,
  scale: number,
  isSelected: boolean,
  isLight = false,
) {
  const len = wallLength(wall);
  if (len < 0.05) return;
  const ang = wallAngle(wall);
  const center = pointOnWall(wall, op.offset);
  const w = Math.min(op.width, len * 0.92);
  const thick = wall.thickness;

  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(ang);

  // Clear wall gap
  ctx.fillStyle = isLight ? '#f8fafc' : '#0f172a';
  ctx.fillRect(-w / 2, -thick / 2 - 0.02, w, thick + 0.04);

  if (op.kind === 'door') {
    const dir = op.flip ? -1 : 1;
    const hingeX = op.swing === 'left' ? -w / 2 : w / 2;
    const leafSign = op.swing === 'left' ? 1 : -1;

    // Swing arc
    ctx.strokeStyle = isSelected
      ? '#0284c7'
      : isLight
        ? 'rgba(15, 23, 42, 0.42)'
        : 'rgba(248, 250, 252, 0.45)';
    ctx.lineWidth = 1.3 / scale;
    ctx.setLineDash([0.08, 0.06]);
    ctx.beginPath();
    if (op.swing === 'left') {
      ctx.arc(hingeX, 0, w, dir > 0 ? 0 : -Math.PI / 2, dir > 0 ? Math.PI / 2 : 0);
    } else {
      ctx.arc(hingeX, 0, w, dir > 0 ? Math.PI / 2 : Math.PI, dir > 0 ? Math.PI : Math.PI * 1.5);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Door panel
    ctx.strokeStyle = isSelected ? '#38bdf8' : '#f59e0b';
    ctx.lineWidth = Math.max(0.05, 3 / scale);
    ctx.beginPath();
    ctx.moveTo(hingeX, 0);
    ctx.lineTo(hingeX, dir * w);
    ctx.stroke();

    // Door jambs
    ctx.fillStyle = isSelected ? '#38bdf8' : op.color;
    ctx.fillRect(-w / 2 - 0.03, -thick / 2, 0.06, thick);
    ctx.fillRect(w / 2 - 0.03, -thick / 2, 0.06, thick);
    void leafSign;
  } else if (op.kind === 'window') {
    // Window frame & double glass lines
    ctx.strokeStyle = isSelected ? '#7dd3fc' : '#38bdf8';
    ctx.lineWidth = 2.2 / scale;
    ctx.strokeRect(-w / 2, -thick * 0.36, w, thick * 0.72);

    ctx.beginPath();
    ctx.moveTo(-w / 2, 0);
    ctx.lineTo(w / 2, 0);
    ctx.stroke();
  } else {
    // Archway
    ctx.strokeStyle = isSelected ? '#38bdf8' : '#94a3b8';
    ctx.lineWidth = 1.4 / scale;
    ctx.setLineDash([0.1, 0.08]);
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0);
    ctx.lineTo(w / 2, 0);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

function drawFurniture2D(
  ctx: CanvasRenderingContext2D,
  item: FurnitureItem,
  scale: number,
  isSelected: boolean,
) {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate(item.rotation);

  const hw = item.width / 2;
  const hd = item.depth / 2;
  const strokeW = (isSelected ? 2.4 : 1.2) / scale;

  ctx.fillStyle = item.color;
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = isSelected ? '#38bdf8' : '#0f172a';
  ctx.lineWidth = strokeW;

  if (item.kind === 'plant') {
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(hw, hd), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(hw, hd) * 0.55, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(-hw, -hd, item.width, item.depth);
    ctx.strokeRect(-hw, -hd, item.width, item.depth);

    // Architectural furniture inner detail
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1 / scale;

    if (item.kind === 'bed') {
      // Pillows & blanket fold
      const pw = item.width * 0.38;
      const pd = item.depth * 0.18;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-hw + item.width * 0.08, -hd + 0.12, pw, pd);
      ctx.fillRect(hw - item.width * 0.08 - pw, -hd + 0.12, pw, pd);
      ctx.beginPath();
      ctx.moveTo(-hw, -hd + item.depth * 0.36);
      ctx.lineTo(hw, -hd + item.depth * 0.36);
      ctx.stroke();
    } else if (item.kind === 'sofa') {
      // Backrest & armrests
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.fillRect(-hw, -hd, item.width, item.depth * 0.24);
      ctx.fillRect(-hw, -hd, item.width * 0.1, item.depth);
      ctx.fillRect(hw - item.width * 0.1, -hd, item.width * 0.1, item.depth);
    } else if (item.kind === 'stairs') {
      const steps = Math.max(5, Math.round(item.depth / 0.28));
      for (let i = 1; i < steps; i++) {
        const sy = -hd + (i / steps) * item.depth;
        ctx.beginPath();
        ctx.moveTo(-hw, sy);
        ctx.lineTo(hw, sy);
        ctx.stroke();
      }
      ctx.strokeStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(0, hd * 0.72);
      ctx.lineTo(0, -hd * 0.72);
      ctx.lineTo(-hw * 0.35, -hd * 0.45);
      ctx.moveTo(0, -hd * 0.72);
      ctx.lineTo(hw * 0.35, -hd * 0.45);
      ctx.stroke();
    } else if (item.kind === 'stairs_u') {
      // U-Shaped (Dog-Leg) 2D symbol: center divider, mid-landing at top, treads on both flights + U-turn arrow
      const landD = Math.min(item.depth * 0.35, hw + 0.08);
      ctx.beginPath();
      ctx.moveTo(-hw, -hd + landD);
      ctx.lineTo(hw, -hd + landD);
      ctx.moveTo(0, -hd + landD);
      ctx.lineTo(0, hd);
      ctx.stroke();
      const steps = Math.max(4, Math.round((item.depth - landD) / 0.28));
      for (let i = 1; i < steps; i++) {
        const sy = -hd + landD + (i / steps) * (item.depth - landD);
        ctx.beginPath();
        ctx.moveTo(-hw, sy);
        ctx.lineTo(hw, sy);
        ctx.stroke();
      }
      // U-turn directional arrow
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.4 / scale;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.5, hd * 0.75);
      ctx.lineTo(-hw * 0.5, -hd + landD * 0.5);
      ctx.lineTo(hw * 0.5, -hd + landD * 0.5);
      ctx.lineTo(hw * 0.5, hd * 0.75);
      ctx.lineTo(hw * 0.26, hd * 0.52);
      ctx.moveTo(hw * 0.5, hd * 0.75);
      ctx.lineTo(hw * 0.74, hd * 0.52);
      ctx.stroke();
    } else if (item.kind === 'stairs_l') {
      // L-Shaped 2D symbol: left flight up -> corner landing -> top flight right
      const fw = Math.min(item.width * 0.45, item.depth * 0.45, 1.1);
      ctx.beginPath();
      ctx.moveTo(-hw + fw, -hd + fw);
      ctx.lineTo(-hw + fw, hd);
      ctx.moveTo(-hw + fw, -hd + fw);
      ctx.lineTo(hw, -hd + fw);
      ctx.stroke();
      const s1 = Math.max(3, Math.round((item.depth - fw) / 0.28));
      for (let i = 1; i < s1; i++) {
        const sy = -hd + fw + (i / s1) * (item.depth - fw);
        ctx.beginPath();
        ctx.moveTo(-hw, sy);
        ctx.lineTo(-hw + fw, sy);
        ctx.stroke();
      }
      const s2 = Math.max(3, Math.round((item.width - fw) / 0.28));
      for (let i = 1; i < s2; i++) {
        const sx = -hw + fw + (i / s2) * (item.width - fw);
        ctx.beginPath();
        ctx.moveTo(sx, -hd);
        ctx.lineTo(sx, -hd + fw);
        ctx.stroke();
      }
      ctx.strokeStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-hw + fw / 2, hd * 0.75);
      ctx.lineTo(-hw + fw / 2, -hd + fw / 2);
      ctx.lineTo(hw * 0.78, -hd + fw / 2);
      ctx.stroke();
    } else if (item.kind === 'stairs_spiral') {
      // Spiral circular staircase 2D symbol
      const r = Math.min(hw, hd);
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'stairs_under_bath') {
      // Stairs + Under-Stair Powder Washroom 2D symbol!
      const bathD = item.depth * 0.52;
      const steps = Math.max(6, Math.round(item.depth / 0.28));
      for (let i = 1; i < steps; i++) {
        const sy = -hd + (i / steps) * item.depth;
        ctx.beginPath();
        ctx.moveTo(-hw, sy);
        ctx.lineTo(hw, sy);
        ctx.stroke();
      }
      // Highlight tucked washroom zone under upper half in sky blue
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.fillRect(-hw + 0.05, -hd + 0.05, item.width - 0.1, bathD - 0.08);
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.6 / scale;
      ctx.strokeRect(-hw + 0.05, -hd + 0.05, item.width - 0.1, bathD - 0.08);
      // Mini WC & door indicator
      ctx.fillStyle = '#f8fafc';
      ctx.font = `700 ${Math.max(8, Math.min(11, scale * 0.2)) / scale}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('WC', 0, -hd + bathD * 0.5);
    } else if (item.kind === 'bathtub') {
      ctx.strokeRect(-hw + 0.1, -hd + 0.1, item.width - 0.2, item.depth - 0.2);
    } else if (item.kind === 'kitchen_counter') {
      // Sink basin & burner dots
      ctx.strokeRect(-hw + 0.15, -hd + 0.12, Math.min(0.55, item.width * 0.25), item.depth - 0.24);
    } else if (item.kind === 'fridge') {
      // Double-door split line
      ctx.beginPath();
      ctx.moveTo(0, -hd);
      ctx.lineTo(0, hd);
      ctx.stroke();
    } else if (item.kind === 'bbq_grill') {
      // Dark grill grate + embers
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-hw + 0.14, -hd + 0.12, item.width * 0.55, item.depth - 0.24);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(-hw + 0.14 + item.width * 0.275, 0, Math.min(hw, hd) * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Selection highlight frame
  if (isSelected) {
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2 / scale;
    ctx.strokeRect(-hw - 0.05, -hd - 0.05, item.width + 0.1, item.depth + 0.1);
  }

  ctx.restore();
}

function getFurnitureRotateHandle(item: FurnitureItem, scale: number): Point2D {
  const dist = item.depth / 2 + Math.max(0.45, 22 / scale);
  // Local (0, -dist) rotated by item.rotation
  const sin = Math.sin(item.rotation);
  const cos = Math.cos(item.rotation);
  return {
    x: item.x + dist * sin,
    y: item.y - dist * cos,
  };
}

function drawOpeningOffsets(
  ctx: CanvasRenderingContext2D,
  op: Opening,
  wall: Wall,
  unit: UnitSystem,
  scale: number,
) {
  const len = wallLength(wall);
  if (len < 0.8) return;
  const centerDist = op.offset * len;
  const halfW = Math.min(op.width, len * 0.9) / 2;
  const leftGap = Math.max(0, centerDist - halfW);
  const rightGap = Math.max(0, len - (centerDist + halfW));

  const ang = wallAngle(wall);
  const nx = -Math.sin(ang) * (wall.thickness / 2 + 0.34);
  const ny = Math.cos(ang) * (wall.thickness / 2 + 0.34);

  if (leftGap >= 0.25) {
    const p = pointOnWall(wall, (leftGap / 2) / len);
    drawDimensionPill(ctx, p.x + nx, p.y + ny, formatLength(leftGap, unit), scale, '#334155');
  }
  if (rightGap >= 0.25) {
    const p = pointOnWall(wall, (len - rightGap / 2) / len);
    drawDimensionPill(ctx, p.x + nx, p.y + ny, formatLength(rightGap, unit), scale, '#334155');
  }
}

function drawHandle(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6 / scale;
  ctx.beginPath();
  ctx.arc(x, y, 6 / scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSnapDot(ctx: CanvasRenderingContext2D, p: Point2D, scale: number) {
  ctx.save();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.8 / scale;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 5 / scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawDimensionPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  scale: number,
  bgColor: string,
) {
  ctx.save();
  const fontSize = 11 / scale;
  ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, monospace`;
  const metrics = ctx.measureText(text);
  const padX = 6 / scale;
  const padY = 3 / scale;
  const bw = metrics.width + padX * 2;
  const bh = fontSize + padY * 2;

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(x - bw / 2, y - bh / 2, bw, bh, 4 / scale);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawHudOverlays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scale: number,
  unit: UnitSystem,
) {
  // Scale bar (bottom-left)
  const targetPx = 90;
  const rawMeters = targetPx / scale;
  const niceSteps = [0.5, 1, 2, 5, 10, 20];
  let barMeters = niceSteps[0];
  for (const s of niceSteps) {
    if (s <= rawMeters * 1.4) barMeters = s;
  }
  const barPx = barMeters * scale;

  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.roundRect(14, h - 42, Math.max(96, barPx + 24), 28, 6);
  ctx.fill();

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, h - 22);
  ctx.lineTo(24 + barPx, h - 22);
  ctx.moveTo(24, h - 27);
  ctx.lineTo(24, h - 19);
  ctx.moveTo(24 + barPx, h - 27);
  ctx.lineTo(24 + barPx, h - 19);
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 11px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(formatLength(barMeters, unit), 24, h - 30);

  // North indicator (bottom-right)
  const nx = w - 34;
  const ny = h - 34;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.arc(nx, ny, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(nx, ny - 11);
  ctx.lineTo(nx + 4.5, ny + 3);
  ctx.lineTo(nx, ny);
  ctx.lineTo(nx - 4.5, ny + 3);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', nx, ny + 13);

  ctx.restore();
}
