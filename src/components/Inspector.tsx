import type {
  AppMode,
  Floor,
  HouseProject,
  OpeningKind,
  RoomCategory,
  SelectionTarget,
} from '../types/house';
import { ROOM_CATEGORY_PRESETS } from '../core/catalog';
import { formatArea, formatLength, polygonArea, totalFloorArea, wallLength } from '../core/geometry';
import { insertOpeningOnWall, resizeWallLength, splitWallAtMidpoint } from '../core/wallOps';

export interface InspectorProps {
  project: HouseProject;
  floor: Floor;
  mode: AppMode;
  selection: SelectionTarget;
  onChangeFloor: (updater: (floor: Floor) => Floor, recordHistory?: boolean) => void;
  onChangeProject: (patch: Partial<HouseProject>, recordHistory?: boolean) => void;
  onBeginTransaction: () => void;
  onEndTransaction: () => void;
  onDeleteSelected: () => void;
  onDuplicateSelected?: () => void;
}

export function Inspector({
  project,
  floor,
  mode,
  selection,
  onChangeFloor,
  onChangeProject,
  onBeginTransaction,
  onEndTransaction,
  onDeleteSelected,
  onDuplicateSelected,
}: InspectorProps) {
  const unit = project.unit;

  // READ MODE INSPECTOR (Clean Info Card)
  if (mode === 'read') {
    if (selection?.type === 'room') {
      const room = floor.rooms.find((r) => r.id === selection.id);
      if (room) {
        const preset = ROOM_CATEGORY_PRESETS[room.category];
        return (
          <aside class="inspector-panel">
            <div class="panel-header">
              <span class="panel-title">Room Details</span>
              <span class="tag">{preset.label}</span>
            </div>
            <div class="info-card">
              <div class="info-title-row">
                <span class="color-dot" style={{ background: room.floorColor }} />
                <h3>{room.name}</h3>
              </div>
              <div class="stat-grid">
                <div class="stat-box">
                  <span class="stat-label">Floor</span>
                  <span class="stat-value">{floor.name}</span>
                </div>
                <div class="stat-box">
                  <span class="stat-label">Area</span>
                  <span class="stat-value">{formatArea(polygonArea(room.points), unit)}</span>
                </div>
                <div class="stat-box">
                  <span class="stat-label">Ceiling</span>
                  <span class="stat-value">{formatLength(floor.wallHeight, unit)}</span>
                </div>
                <div class="stat-box">
                  <span class="stat-label">Vertices</span>
                  <span class="stat-value">{room.points.length}</span>
                </div>
              </div>
              {room.notes && (
                <div class="info-notes">
                  <span class="stat-label">Notes</span>
                  <p>{room.notes}</p>
                </div>
              )}
            </div>
          </aside>
        );
      }
    }

    const totalArea = project.floors.reduce((acc, f) => acc + totalFloorArea(f), 0);
    const totalRooms = project.floors.reduce((acc, f) => acc + f.rooms.length, 0);

    return (
      <aside class="inspector-panel">
        <div class="panel-header">
          <span class="panel-title">Property Overview</span>
        </div>
        <div class="info-card">
          <h3>{project.name}</h3>
          {project.description && <p class="muted-text">{project.description}</p>}
          <div class="stat-grid">
            <div class="stat-box">
              <span class="stat-label">Total Area</span>
              <span class="stat-value">{formatArea(totalArea, unit)}</span>
            </div>
            <div class="stat-box">
              <span class="stat-label">Floors</span>
              <span class="stat-value">{project.floors.length}</span>
            </div>
            <div class="stat-box">
              <span class="stat-label">Rooms</span>
              <span class="stat-value">{totalRooms}</span>
            </div>
            <div class="stat-box">
              <span class="stat-label">Active Level</span>
              <span class="stat-value">{floor.name}</span>
            </div>
          </div>
          <p class="hint-box">Click any room in 2D, 3D, or the room list — or hit Auto 3D Tour!</p>
        </div>
      </aside>
    );
  }

  // EDIT MODE INSPECTOR (continuous sliders/text/colors use transactions so Undo/Redo never misses or floods)
  if (selection?.type === 'wall') {
    const wall = floor.walls.find((w) => w.id === selection.id);
    if (wall) {
      const lenM = wallLength(wall);
      const displayLen = unit === 'ft' ? Number((lenM * 3.28084).toFixed(2)) : Number(lenM.toFixed(2));
      return (
        <aside class="inspector-panel">
          <div class="panel-header">
            <span class="panel-title">Wall Properties</span>
            <div class="form-row">
              {onDuplicateSelected && (
                <button class="btn-secondary" title="Duplicate (Ctrl+D)" onClick={onDuplicateSelected}>
                  Copy
                </button>
              )}
              <button class="btn-danger-sm" onClick={onDeleteSelected}>
                Delete
              </button>
            </div>
          </div>
          <div class="form-group">
            <label>Exact Length ({unit}) — pulls connected corners</label>
            <input
              type="number"
              step={unit === 'ft' ? '0.5' : '0.1'}
              min={unit === 'ft' ? '1' : '0.3'}
              max={unit === 'ft' ? '150' : '50'}
              value={displayLen}
              onFocus={onBeginTransaction}
              onChange={(e) => {
                const raw = Number((e.target as HTMLInputElement).value);
                if (!Number.isFinite(raw) || raw <= 0) return;
                const meters = unit === 'ft' ? raw / 3.28084 : raw;
                onChangeFloor((fl) => resizeWallLength(fl, wall.id, meters), true);
              }}
              onBlur={onEndTransaction}
            />
          </div>
          <div class="form-row">
            <button
              class="btn-secondary"
              style={{ flex: 1 }}
              onClick={() => {
                const res = insertOpeningOnWall(floor, wall.id, 'door');
                if (res) onChangeFloor(() => res.floor, true);
              }}
            >
              + Door
            </button>
            <button
              class="btn-secondary"
              style={{ flex: 1 }}
              onClick={() => {
                const res = insertOpeningOnWall(floor, wall.id, 'window');
                if (res) onChangeFloor(() => res.floor, true);
              }}
            >
              + Window
            </button>
            <button
              class="btn-secondary"
              title="Split wall at midpoint"
              onClick={() => {
                const res = splitWallAtMidpoint(floor, wall.id);
                if (res) onChangeFloor(() => res.floor, true);
              }}
            >
              ✂
            </button>
          </div>
          <div class="form-group">
            <label>Thickness ({wall.thickness.toFixed(2)} m)</label>
            <input
              type="range"
              min="0.08"
              max="0.5"
              step="0.02"
              value={wall.thickness}
              onPointerDown={onBeginTransaction}
              onFocus={onBeginTransaction}
              onInput={(e) => {
                const val = Number((e.target as HTMLInputElement).value);
                onChangeFloor(
                  (fl) => ({
                    ...fl,
                    walls: fl.walls.map((w) => (w.id === wall.id ? { ...w, thickness: val } : w)),
                  }),
                  false,
                );
              }}
              onPointerUp={onEndTransaction}
              onChange={onEndTransaction}
              onBlur={onEndTransaction}
            />
          </div>
          <div class="form-group">
            <label>Wall Height ({(wall.height ?? floor.wallHeight).toFixed(2)} m)</label>
            <input
              type="range"
              min="1.0"
              max="5.0"
              step="0.1"
              value={wall.height ?? floor.wallHeight}
              onPointerDown={onBeginTransaction}
              onFocus={onBeginTransaction}
              onInput={(e) => {
                const val = Number((e.target as HTMLInputElement).value);
                onChangeFloor(
                  (fl) => ({
                    ...fl,
                    walls: fl.walls.map((w) => (w.id === wall.id ? { ...w, height: val } : w)),
                  }),
                  false,
                );
              }}
              onPointerUp={onEndTransaction}
              onChange={onEndTransaction}
              onBlur={onEndTransaction}
            />
          </div>
          <div class="form-group">
            <label>Wall Finish Color</label>
            <input
              type="color"
              value={wall.color}
              onFocus={onBeginTransaction}
              onInput={(e) => {
                const color = (e.target as HTMLInputElement).value;
                onChangeFloor(
                  (fl) => ({
                    ...fl,
                    walls: fl.walls.map((w) => (w.id === wall.id ? { ...w, color } : w)),
                  }),
                  false,
                );
              }}
              onChange={onEndTransaction}
              onBlur={onEndTransaction}
            />
          </div>
        </aside>
      );
    }
  }

  if (selection?.type === 'room') {
    const room = floor.rooms.find((r) => r.id === selection.id);
    if (room) {
      return (
        <aside class="inspector-panel">
          <div class="panel-header">
            <span class="panel-title">Room Properties</span>
            <div class="form-row">
              {onDuplicateSelected && (
                <button class="btn-secondary" title="Duplicate (Ctrl+D)" onClick={onDuplicateSelected}>
                  Copy
                </button>
              )}
              <button class="btn-danger-sm" onClick={onDeleteSelected}>
                Delete
              </button>
            </div>
          </div>
          <div class="form-group">
            <label>Room Name</label>
            <input
              type="text"
              maxLength={80}
              value={room.name}
              onFocus={onBeginTransaction}
              onInput={(e) => {
                const name = (e.target as HTMLInputElement).value;
                onChangeFloor(
                  (fl) => ({
                    ...fl,
                    rooms: fl.rooms.map((r) => (r.id === room.id ? { ...r, name } : r)),
                  }),
                  false,
                );
              }}
              onBlur={onEndTransaction}
            />
          </div>
          <div class="form-group">
            <label>Category</label>
            <select
              value={room.category}
              onChange={(e) => {
                const cat = (e.target as HTMLSelectElement).value as RoomCategory;
                const preset = ROOM_CATEGORY_PRESETS[cat];
                onChangeFloor(
                  (fl) => ({
                    ...fl,
                    rooms: fl.rooms.map((r) =>
                      r.id === room.id ? { ...r, category: cat, floorColor: preset.floorColor } : r,
                    ),
                  }),
                  true,
                );
              }}
            >
              {(Object.keys(ROOM_CATEGORY_PRESETS) as RoomCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {ROOM_CATEGORY_PRESETS[cat].label}
                </option>
              ))}
            </select>
          </div>
          <div class="form-group">
            <label>Computed Area</label>
            <div class="readonly-pill">{formatArea(polygonArea(room.points), unit)}</div>
          </div>
          <div class="form-group">
            <label>Floor Material Color</label>
            <input
              type="color"
              value={room.floorColor}
              onFocus={onBeginTransaction}
              onInput={(e) => {
                const floorColor = (e.target as HTMLInputElement).value;
                onChangeFloor(
                  (fl) => ({
                    ...fl,
                    rooms: fl.rooms.map((r) => (r.id === room.id ? { ...r, floorColor } : r)),
                  }),
                  false,
                );
              }}
              onChange={onEndTransaction}
              onBlur={onEndTransaction}
            />
          </div>
          <div class="form-group">
            <label>Room Notes (visible in Read Mode &amp; Auto Tour)</label>
            <textarea
              rows={3}
              maxLength={500}
              value={room.notes}
              placeholder="Add description, finishes, or highlights..."
              onFocus={onBeginTransaction}
              onInput={(e) => {
                const notes = (e.target as HTMLTextAreaElement).value;
                onChangeFloor(
                  (fl) => ({
                    ...fl,
                    rooms: fl.rooms.map((r) => (r.id === room.id ? { ...r, notes } : r)),
                  }),
                  false,
                );
              }}
              onBlur={onEndTransaction}
            />
          </div>
        </aside>
      );
    }
  }

  if (selection?.type === 'opening') {
    const op = floor.openings.find((o) => o.id === selection.id);
    if (op) {
      return (
        <aside class="inspector-panel">
          <div class="panel-header">
            <span class="panel-title">Opening Properties</span>
            <button class="btn-danger-sm" onClick={onDeleteSelected}>
              Delete
            </button>
          </div>
          <div class="form-group">
            <label>Type</label>
            <select
              value={op.kind}
              onChange={(e) => {
                const kind = (e.target as HTMLSelectElement).value as OpeningKind;
                onChangeFloor(
                  (fl) => ({
                    ...fl,
                    openings: fl.openings.map((o) =>
                      o.id === op.id
                        ? {
                            ...o,
                            kind,
                            sillHeight: kind === 'window' ? 0.9 : 0,
                            height: kind === 'window' ? 1.3 : 2.1,
                          }
                        : o,
                    ),
                  }),
                  true,
                );
              }}
            >
              <option value="door">Door</option>
              <option value="window">Window</option>
              <option value="arch">Archway / Open Passage</option>
            </select>
          </div>
          <div class="form-group">
            <label>Width ({op.width.toFixed(2)} m)</label>
            <input
              type="range"
              min="0.5"
              max="3.6"
              step="0.05"
              value={op.width}
              onPointerDown={onBeginTransaction}
              onFocus={onBeginTransaction}
              onInput={(e) => {
                const width = Number((e.target as HTMLInputElement).value);
                onChangeFloor(
                  (fl) => ({
                    ...fl,
                    openings: fl.openings.map((o) => (o.id === op.id ? { ...o, width } : o)),
                  }),
                  false,
                );
              }}
              onPointerUp={onEndTransaction}
              onChange={onEndTransaction}
              onBlur={onEndTransaction}
            />
          </div>
          <div class="form-group">
            <label>Height ({op.height.toFixed(2)} m)</label>
            <input
              type="range"
              min="0.5"
              max="2.7"
              step="0.05"
              value={op.height}
              onPointerDown={onBeginTransaction}
              onFocus={onBeginTransaction}
              onInput={(e) => {
                const height = Number((e.target as HTMLInputElement).value);
                onChangeFloor(
                  (fl) => ({
                    ...fl,
                    openings: fl.openings.map((o) => (o.id === op.id ? { ...o, height } : o)),
                  }),
                  false,
                );
              }}
              onPointerUp={onEndTransaction}
              onChange={onEndTransaction}
              onBlur={onEndTransaction}
            />
          </div>
          {op.kind === 'window' && (
            <div class="form-group">
              <label>Sill Height ({op.sillHeight.toFixed(2)} m)</label>
              <input
                type="range"
                min="0.2"
                max="1.8"
                step="0.05"
                value={op.sillHeight}
                onPointerDown={onBeginTransaction}
                onFocus={onBeginTransaction}
                onInput={(e) => {
                  const sillHeight = Number((e.target as HTMLInputElement).value);
                  onChangeFloor(
                    (fl) => ({
                      ...fl,
                      openings: fl.openings.map((o) => (o.id === op.id ? { ...o, sillHeight } : o)),
                    }),
                    false,
                  );
                }}
                onPointerUp={onEndTransaction}
                onChange={onEndTransaction}
                onBlur={onEndTransaction}
              />
            </div>
          )}
          {op.kind === 'door' && (
            <div class="form-row">
              <button
                class="btn-secondary"
                onClick={() =>
                  onChangeFloor(
                    (fl) => ({
                      ...fl,
                      openings: fl.openings.map((o) =>
                        o.id === op.id ? { ...o, swing: o.swing === 'left' ? 'right' : 'left' } : o,
                      ),
                    }),
                    true,
                  )
                }
              >
                Hinge: {op.swing}
              </button>
              <button
                class="btn-secondary"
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
                Flip Swing
              </button>
            </div>
          )}
          <div class="form-group">
            <label>Frame / Leaf Color</label>
            <input
              type="color"
              value={op.color}
              onFocus={onBeginTransaction}
              onInput={(e) => {
                const color = (e.target as HTMLInputElement).value;
                onChangeFloor(
                  (fl) => ({
                    ...fl,
                    openings: fl.openings.map((o) => (o.id === op.id ? { ...o, color } : o)),
                  }),
                  false,
                );
              }}
              onChange={onEndTransaction}
              onBlur={onEndTransaction}
            />
          </div>
        </aside>
      );
    }
  }

  if (selection?.type === 'furniture') {
    const item = floor.furniture.find((f) => f.id === selection.id);
    if (item) {
      const deg = Math.round(((item.rotation * 180) / Math.PI + 360) % 360);
      return (
        <aside class="inspector-panel">
          <div class="panel-header">
            <span class="panel-title">Furniture</span>
            <div class="form-row">
              {onDuplicateSelected && (
                <button class="btn-secondary" title="Duplicate (Ctrl+D)" onClick={onDuplicateSelected}>
                  Copy
                </button>
              )}
              <button class="btn-danger-sm" onClick={onDeleteSelected}>
                Delete
              </button>
            </div>
          </div>
          <div class="form-group">
            <label>Label</label>
            <input
              type="text"
              maxLength={60}
              value={item.label}
              onFocus={onBeginTransaction}
              onInput={(e) => {
                const label = (e.target as HTMLInputElement).value;
                onChangeFloor(
                  (fl) => ({
                    ...fl,
                    furniture: fl.furniture.map((f) => (f.id === item.id ? { ...f, label } : f)),
                  }),
                  false,
                );
              }}
              onBlur={onEndTransaction}
            />
          </div>
          <div class="form-group">
            <label>Width ({item.width.toFixed(2)} m)</label>
            <input
              type="range"
              min="0.3"
              max="5.0"
              step="0.05"
              value={item.width}
              onPointerDown={onBeginTransaction}
              onFocus={onBeginTransaction}
              onInput={(e) => {
                const width = Number((e.target as HTMLInputElement).value);
                onChangeFloor(
                  (fl) => ({
                    ...fl,
                    furniture: fl.furniture.map((f) => (f.id === item.id ? { ...f, width } : f)),
                  }),
                  false,
                );
              }}
              onPointerUp={onEndTransaction}
              onChange={onEndTransaction}
              onBlur={onEndTransaction}
            />
          </div>
          <div class="form-group">
            <label>Depth ({item.depth.toFixed(2)} m)</label>
            <input
              type="range"
              min="0.3"
              max="5.0"
              step="0.05"
              value={item.depth}
              onPointerDown={onBeginTransaction}
              onFocus={onBeginTransaction}
              onInput={(e) => {
                const depth = Number((e.target as HTMLInputElement).value);
                onChangeFloor(
                  (fl) => ({
                    ...fl,
                    furniture: fl.furniture.map((f) => (f.id === item.id ? { ...f, depth } : f)),
                  }),
                  false,
                );
              }}
              onPointerUp={onEndTransaction}
              onChange={onEndTransaction}
              onBlur={onEndTransaction}
            />
          </div>
          <div class="form-group">
            <label>Height ({item.height.toFixed(2)} m)</label>
            <input
              type="range"
              min="0.2"
              max="3.2"
              step="0.05"
              value={item.height}
              onPointerDown={onBeginTransaction}
              onFocus={onBeginTransaction}
              onInput={(e) => {
                const height = Number((e.target as HTMLInputElement).value);
                onChangeFloor(
                  (fl) => ({
                    ...fl,
                    furniture: fl.furniture.map((f) => (f.id === item.id ? { ...f, height } : f)),
                  }),
                  false,
                );
              }}
              onPointerUp={onEndTransaction}
              onChange={onEndTransaction}
              onBlur={onEndTransaction}
            />
          </div>
          <div class="form-group">
            <label>Rotation ({deg}°)</label>
            <div class="form-row">
              <input
                type="range"
                min="0"
                max="359"
                step="15"
                value={deg}
                onPointerDown={onBeginTransaction}
                onFocus={onBeginTransaction}
                onInput={(e) => {
                  const rad = (Number((e.target as HTMLInputElement).value) * Math.PI) / 180;
                  onChangeFloor(
                    (fl) => ({
                      ...fl,
                      furniture: fl.furniture.map((f) =>
                        f.id === item.id ? { ...f, rotation: rad } : f,
                      ),
                    }),
                    false,
                  );
                }}
                onPointerUp={onEndTransaction}
                onChange={onEndTransaction}
                onBlur={onEndTransaction}
              />
              <button
                class="btn-secondary"
                onClick={() =>
                  onChangeFloor(
                    (fl) => ({
                      ...fl,
                      furniture: fl.furniture.map((f) =>
                        f.id === item.id
                          ? { ...f, rotation: (f.rotation + Math.PI / 2) % (Math.PI * 2) }
                          : f,
                      ),
                    }),
                    true,
                  )
                }
              >
                +90°
              </button>
            </div>
          </div>
          <div class="form-group">
            <label>Color</label>
            <input
              type="color"
              value={item.color}
              onFocus={onBeginTransaction}
              onInput={(e) => {
                const color = (e.target as HTMLInputElement).value;
                onChangeFloor(
                  (fl) => ({
                    ...fl,
                    furniture: fl.furniture.map((f) => (f.id === item.id ? { ...f, color } : f)),
                  }),
                  false,
                );
              }}
              onChange={onEndTransaction}
              onBlur={onEndTransaction}
            />
          </div>
        </aside>
      );
    }
  }

  // Nothing selected -> Floor & Project Settings
  return (
    <aside class="inspector-panel">
      <div class="panel-header">
        <span class="panel-title">Floor &amp; House</span>
      </div>
      <div class="form-group">
        <label>Active Floor Name</label>
        <input
          type="text"
          maxLength={60}
          value={floor.name}
          onFocus={onBeginTransaction}
          onInput={(e) => {
            const name = (e.target as HTMLInputElement).value;
            onChangeFloor((fl) => ({ ...fl, name }), false);
          }}
          onBlur={onEndTransaction}
        />
      </div>
      <div class="form-group">
        <label>Wall Height ({floor.wallHeight.toFixed(2)} m)</label>
        <input
          type="range"
          min="2.0"
          max="4.5"
          step="0.05"
          value={floor.wallHeight}
          onPointerDown={onBeginTransaction}
          onFocus={onBeginTransaction}
          onInput={(e) => {
            const wallHeight = Number((e.target as HTMLInputElement).value);
            onChangeFloor((fl) => ({ ...fl, wallHeight }), false);
          }}
          onPointerUp={onEndTransaction}
          onChange={onEndTransaction}
          onBlur={onEndTransaction}
        />
      </div>
      <div class="form-group">
        <label>Floor Elevation ({floor.elevation.toFixed(2)} m)</label>
        <input
          type="number"
          step="0.2"
          min="-10"
          max="40"
          value={floor.elevation}
          onFocus={onBeginTransaction}
          onInput={(e) => {
            const elevation = Number((e.target as HTMLInputElement).value);
            if (Number.isFinite(elevation)) {
              onChangeFloor((fl) => ({ ...fl, elevation }), false);
            }
          }}
          onBlur={onEndTransaction}
        />
      </div>
      <div class="divider" />
      <div class="form-group">
        <label>Project Description</label>
        <textarea
          rows={3}
          maxLength={500}
          value={project.description}
          placeholder="Notes about this house plan..."
          onFocus={onBeginTransaction}
          onInput={(e) =>
            onChangeProject({ description: (e.target as HTMLTextAreaElement).value }, false)
          }
          onBlur={onEndTransaction}
        />
      </div>
      <div class="stat-grid">
        <div class="stat-box">
          <span class="stat-label">Floor Area</span>
          <span class="stat-value">{formatArea(totalFloorArea(floor), unit)}</span>
        </div>
        <div class="stat-box">
          <span class="stat-label">Elements</span>
          <span class="stat-value">
            {floor.walls.length}W · {floor.openings.length}O · {floor.furniture.length}F
          </span>
        </div>
      </div>
    </aside>
  );
}
