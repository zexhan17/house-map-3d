import * as THREE from 'three';
import type {
  Floor,
  FurnitureItem,
  HouseProject,
  Opening,
  Room,
  SelectionTarget,
  View3DOptions,
  Wall,
} from '../types/house';
import { floorBounds, wallAngle, wallLength } from './geometry';

export interface BuildHouse3DParams {
  project: HouseProject;
  activeFloorId: string;
  options: View3DOptions;
  selection: SelectionTarget;
  /** When true, exports all floors cleanly without selection highlight tint */
  forExport?: boolean;
}

export function buildHouse3DGroup({
  project,
  activeFloorId,
  options,
  selection,
  forExport = false,
}: BuildHouse3DParams): THREE.Group {
  const root = new THREE.Group();
  root.name = sanitizeNodeName(project.name || 'HouseProject');

  const sortedFloors = [...project.floors].sort((a, b) => a.level - b.level);
  const floorsToRender =
    forExport || options.showAllFloors
      ? sortedFloors
      : sortedFloors.filter((f) => f.id === activeFloorId);

  const highestFloor = floorsToRender[floorsToRender.length - 1];
  const explodeGap = !forExport && options.showAllFloors && options.explodedFloors ? 2.6 : 0;

  floorsToRender.forEach((floor, idx) => {
    const isActive = floor.id === activeFloorId;
    const floorGroup = buildFloorGroup(floor, {
      cutawayWalls: !forExport && options.cutawayWalls,
      showFurniture: forExport ? true : options.showFurniture,
      selection: !forExport && isActive ? selection : null,
      dimmed: !forExport && options.showAllFloors && !options.explodedFloors && !isActive && floorsToRender.length > 1,
      extraElevation: idx * explodeGap,
      warmGlow: !forExport && options.lighting === 'evening' && idx === floorsToRender.length - 1,
    });
    root.add(floorGroup);
  });

  // Smart architectural roof cap on top floor (leaves outdoor patios & BBQ roofs open to sky!)
  if (options.showRoof && highestFloor) {
    const topExtraElev = (floorsToRender.length - 1) * explodeGap;
    const roof = buildRoofCap(highestFloor, !forExport && options.cutawayWalls, topExtraElev);
    if (roof) root.add(roof);
  }

  return root;
}

function buildFloorGroup(
  floor: Floor,
  cfg: {
    cutawayWalls: boolean;
    showFurniture: boolean;
    selection: SelectionTarget;
    dimmed: boolean;
    extraElevation: number;
    warmGlow: boolean;
  },
): THREE.Group {
  const group = new THREE.Group();
  group.name = sanitizeNodeName(floor.name);
  group.position.y = floor.elevation + cfg.extraElevation;

  // 1. Rooms (Floor Slabs)
  for (const room of floor.rooms) {
    const isSelected = cfg.selection?.type === 'room' && cfg.selection.id === room.id;
    const mesh = buildRoomSlab(room, floor.slabThickness, isSelected, cfg.dimmed);
    if (mesh) {
      mesh.userData.pickTarget = { type: 'room', id: room.id, floorId: floor.id };
      group.add(mesh);
    }
  }

  // 2. Walls (with true opening cutouts!) + Opening meshes
  const openingsByWall = new Map<string, Opening[]>();
  for (const op of floor.openings) {
    const list = openingsByWall.get(op.wallId) ?? [];
    list.push(op);
    openingsByWall.set(op.wallId, list);
  }

  for (const wall of floor.walls) {
    const wallOpenings = openingsByWall.get(wall.id) ?? [];
    const baseHeight = wall.height ?? floor.wallHeight;
    const effectiveHeight = cfg.cutawayWalls ? Math.min(baseHeight, 1.15) : baseHeight;
    const isSelected = cfg.selection?.type === 'wall' && cfg.selection.id === wall.id;

    const wallMesh = buildWallWithOpenings(wall, wallOpenings, effectiveHeight, isSelected, cfg.dimmed);
    if (wallMesh) {
      wallMesh.userData.pickTarget = { type: 'wall', id: wall.id, floorId: floor.id };
      group.add(wallMesh);
    }

    for (const op of wallOpenings) {
      const opSelected = cfg.selection?.type === 'opening' && cfg.selection.id === op.id;
      const opGroup = buildOpening3D(op, wall, effectiveHeight, opSelected);
      if (opGroup) {
        tagSubtreePick(opGroup, { type: 'opening', id: op.id, floorId: floor.id });
        group.add(opGroup);
      }
    }
  }

  // 3. Furniture
  if (cfg.showFurniture) {
    for (const item of floor.furniture) {
      const isSelected = cfg.selection?.type === 'furniture' && cfg.selection.id === item.id;
      const fGroup = buildFurniture3D(item, isSelected);
      tagSubtreePick(fGroup, { type: 'furniture', id: item.id, floorId: floor.id });
      group.add(fGroup);
    }
  }

  // 4. Optional warm interior glow lights in Dusk/Evening mode
  if (cfg.warmGlow) {
    const litRooms = floor.rooms.slice(0, 3);
    for (const room of litRooms) {
      if (room.points.length < 3) continue;
      const cx = room.points.reduce((s, p) => s + p.x, 0) / room.points.length;
      const cy = room.points.reduce((s, p) => s + p.y, 0) / room.points.length;
      const glow = new THREE.PointLight('#fde68a', 2.2, 12, 1.8);
      glow.position.set(cx, Math.min(2.3, floor.wallHeight - 0.4), cy);
      group.add(glow);
    }
  }

  return group;
}

function buildRoomSlab(
  room: Room,
  thickness: number,
  isSelected: boolean,
  dimmed: boolean,
): THREE.Mesh | null {
  if (room.points.length < 3) return null;

  const shape = new THREE.Shape();
  shape.moveTo(room.points[0].x, -room.points[0].y);
  for (let i = 1; i < room.points.length; i++) {
    shape.lineTo(room.points[i].x, -room.points[i].y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  });
  // Rotate so shape lies in XZ plane and extrudes downward from y=0 to y=-thickness
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -thickness + 0.01, 0);

  const color = new THREE.Color(room.floorColor);
  if (isSelected) color.lerp(new THREE.Color('#38bdf8'), 0.35);
  if (dimmed) color.multiplyScalar(0.85);

  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: room.category === 'bathroom' || room.category === 'kitchen' ? 0.38 : 0.72,
    metalness: 0.04,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = sanitizeNodeName(`Room_${room.name}`);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

function buildWallWithOpenings(
  wall: Wall,
  openings: Opening[],
  height: number,
  isSelected: boolean,
  dimmed: boolean,
): THREE.Mesh | null {
  const len = wallLength(wall);
  if (len < 0.05 || height < 0.1) return null;

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(len, 0);
  shape.lineTo(len, height);
  shape.lineTo(0, height);
  shape.closePath();

  // Compute non-overlapping clamped opening intervals along [0..len]
  const intervals: Array<{ x0: number; x1: number; y0: number; y1: number }> = [];
  const sortedOps = [...openings].sort((a, b) => a.offset - b.offset);

  for (const op of sortedOps) {
    const cx = op.offset * len;
    const halfW = Math.min(op.width / 2, len * 0.45);
    const x0 = Math.max(0.06, cx - halfW);
    const x1 = Math.min(len - 0.06, cx + halfW);
    if (x1 - x0 < 0.15) continue;

    const y0 = Math.max(0.005, op.sillHeight);
    const y1 = Math.min(height - 0.06, op.sillHeight + op.height);
    if (y1 - y0 < 0.15) continue;

    // Avoid overlapping holes which break Earcut triangulation
    const overlaps = intervals.some((iv) => !(x1 <= iv.x0 + 0.04 || x0 >= iv.x1 - 0.04));
    if (overlaps) continue;
    intervals.push({ x0, x1, y0, y1 });
  }

  for (const iv of intervals) {
    const hole = new THREE.Path();
    hole.moveTo(iv.x0, iv.y0);
    hole.lineTo(iv.x1, iv.y0);
    hole.lineTo(iv.x1, iv.y1);
    hole.lineTo(iv.x0, iv.y1);
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: wall.thickness,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -wall.thickness / 2);

  const color = new THREE.Color(isSelected ? '#38bdf8' : wall.color);
  if (dimmed && !isSelected) color.multiplyScalar(0.88);

  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.78,
    metalness: 0.02,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = sanitizeNodeName(`Wall_${wall.id}`);
  mesh.position.set(wall.x1, 0, wall.y1);
  mesh.rotation.y = -wallAngle(wall);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildOpening3D(
  op: Opening,
  wall: Wall,
  wallHeight: number,
  isSelected: boolean,
): THREE.Group | null {
  const len = wallLength(wall);
  if (len < 0.1) return null;

  const w = Math.min(op.width, len - 0.12);
  const y0 = op.sillHeight;
  const h = Math.min(op.height, Math.max(0.1, wallHeight - y0 - 0.04));
  if (w < 0.15 || h < 0.15) return null;

  const group = new THREE.Group();
  group.name = sanitizeNodeName(`${op.kind}_${op.id}`);

  const distAlong = Math.max(w / 2 + 0.06, Math.min(len - w / 2 - 0.06, op.offset * len));
  const ang = wallAngle(wall);
  group.position.set(
    wall.x1 + Math.cos(ang) * distAlong,
    y0,
    wall.y1 + Math.sin(ang) * distAlong,
  );
  group.rotation.y = -ang;

  const frameThick = 0.055;
  const frameDepth = wall.thickness + 0.03;
  const frameMat = new THREE.MeshStandardMaterial({
    color: isSelected ? '#38bdf8' : op.kind === 'window' ? '#334155' : op.color,
    roughness: 0.5,
    metalness: 0.15,
  });

  // Left & Right Jambs + Top Header
  const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(frameThick, h, frameDepth), frameMat);
  leftJamb.position.set(-w / 2 + frameThick / 2, h / 2, 0);
  const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(frameThick, h, frameDepth), frameMat);
  rightJamb.position.set(w / 2 - frameThick / 2, h / 2, 0);
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(w, frameThick, frameDepth), frameMat);
  topBar.position.set(0, h - frameThick / 2, 0);
  group.add(leftJamb, rightJamb, topBar);

  if (op.kind === 'window') {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, frameThick, frameDepth + 0.04), frameMat);
    sill.position.set(0, frameThick / 2, 0);
    group.add(sill);

    // Center mullion for wider windows
    if (w >= 1.2) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.04, h - frameThick * 2, frameDepth * 0.55), frameMat);
      mullion.position.set(0, h / 2, 0);
      group.add(mullion);
    }

    // Translucent glass pane
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: isSelected ? '#7dd3fc' : '#bae6fd',
      transparent: true,
      opacity: 0.36,
      roughness: 0.08,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - frameThick * 2, h - frameThick * 2), glassMat);
    glass.position.set(0, h / 2, 0);
    group.add(glass);
  } else if (op.kind === 'door') {
    // Door panel slightly ajar (22 deg) for clear 3D readability
    const leafW = w - frameThick * 2;
    const leafH = h - frameThick;
    const leafPivot = new THREE.Group();
    const hingeX = op.swing === 'left' ? -leafW / 2 : leafW / 2;
    leafPivot.position.set(hingeX, 0, 0);
    const openSign = (op.swing === 'left' ? 1 : -1) * (op.flip ? -1 : 1);
    leafPivot.rotation.y = openSign * 0.38;

    const leafMat = new THREE.MeshStandardMaterial({
      color: isSelected ? '#38bdf8' : op.color,
      roughness: 0.55,
      metalness: 0.05,
    });
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.045), leafMat);
    leaf.position.set(op.swing === 'left' ? leafW / 2 : -leafW / 2, leafH / 2, 0);
    leaf.castShadow = true;
    leafPivot.add(leaf);

    // Door handle
    const handleMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.8, roughness: 0.25 });
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.09), handleMat);
    handle.position.set(op.swing === 'left' ? leafW - 0.12 : -leafW + 0.12, Math.min(1.0, leafH * 0.48), 0);
    leafPivot.add(handle);

    group.add(leafPivot);
  }

  return group;
}

function buildFurniture3D(item: FurnitureItem, isSelected: boolean): THREE.Group {
  const g = new THREE.Group();
  g.name = sanitizeNodeName(`Furniture_${item.label}`);
  g.position.set(item.x, 0, item.y);
  g.rotation.y = -item.rotation;

  const baseColor = new THREE.Color(isSelected ? '#38bdf8' : item.color);
  const mainMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.65, metalness: 0.05 });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6, metalness: 0.02 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.2 });

  const { width: w, depth: d, height: h } = item;

  const addBox = (
    bw: number,
    bh: number,
    bd: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material = mainMat,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  };

  switch (item.kind) {
    case 'bed': {
      // Frame
      addBox(w, h * 0.35, d, 0, h * 0.175, 0, darkMat);
      // Mattress
      addBox(w * 0.96, h * 0.45, d * 0.96, 0, h * 0.56, 0, accentMat);
      // Blanket throw
      addBox(w * 0.97, h * 0.47, d * 0.62, 0, h * 0.58, d * 0.18, mainMat);
      // Headboard
      addBox(w, h * 1.45, 0.1, 0, h * 0.725, -d / 2 + 0.05, darkMat);
      // Pillows
      addBox(w * 0.38, 0.12, d * 0.18, -w * 0.23, h * 0.86, -d / 2 + d * 0.18, accentMat);
      addBox(w * 0.38, 0.12, d * 0.18, w * 0.23, h * 0.86, -d / 2 + d * 0.18, accentMat);
      break;
    }
    case 'sofa': {
      // Base seat
      addBox(w, h * 0.48, d, 0, h * 0.24, 0, mainMat);
      // Backrest
      addBox(w, h * 0.55, d * 0.26, 0, h * 0.72, -d / 2 + d * 0.13, mainMat);
      // Armrests
      addBox(w * 0.1, h * 0.68, d, -w / 2 + w * 0.05, h * 0.34, 0, mainMat);
      addBox(w * 0.1, h * 0.68, d, w / 2 - w * 0.05, h * 0.34, 0, mainMat);
      break;
    }
    case 'table':
    case 'desk': {
      const topH = 0.06;
      addBox(w, topH, d, 0, h - topH / 2, 0, mainMat);
      const legW = 0.06;
      const legH = h - topH;
      const ox = w / 2 - 0.08;
      const oz = d / 2 - 0.08;
      addBox(legW, legH, legW, -ox, legH / 2, -oz, darkMat);
      addBox(legW, legH, legW, ox, legH / 2, -oz, darkMat);
      addBox(legW, legH, legW, -ox, legH / 2, oz, darkMat);
      addBox(legW, legH, legW, ox, legH / 2, oz, darkMat);
      break;
    }
    case 'kitchen_counter': {
      addBox(w, h - 0.06, d * 0.94, 0, (h - 0.06) / 2, 0, mainMat);
      addBox(w + 0.03, 0.06, d, 0, h - 0.03, 0, darkMat);
      break;
    }
    case 'tv_unit': {
      addBox(w, h * 0.75, d, 0, h * 0.375, 0, mainMat);
      // Flatscreen TV panel
      addBox(w * 0.72, 0.72, 0.05, 0, h * 0.75 + 0.42, 0, darkMat);
      addBox(0.28, 0.12, 0.15, 0, h * 0.75 + 0.06, 0, darkMat);
      break;
    }
    case 'bathtub': {
      addBox(w, h, d, 0, h / 2, 0, mainMat);
      const waterMat = new THREE.MeshStandardMaterial({
        color: '#7dd3fc',
        roughness: 0.12,
        metalness: 0.1,
      });
      addBox(w * 0.8, 0.04, d * 0.84, 0, h - 0.03, 0, waterMat);
      break;
    }
    case 'toilet': {
      addBox(w * 0.85, h * 0.52, d * 0.65, 0, h * 0.26, d * 0.12, mainMat);
      addBox(w * 0.92, h, d * 0.34, 0, h / 2, -d / 2 + d * 0.17, mainMat);
      break;
    }
    case 'plant': {
      const potMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.8 });
      const r = Math.min(w, d) * 0.36;
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.72, h * 0.34, 12), potMat);
      pot.position.set(0, h * 0.17, 0);
      pot.castShadow = true;
      g.add(pot);

      const leafMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.75 });
      const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(Math.min(w, d) * 0.52, 1), leafMat);
      foliage.position.set(0, h * 0.66, 0);
      foliage.castShadow = true;
      g.add(foliage);
      break;
    }
    case 'stairs': {
      // Straight staircase with realistic open underside (space beneath upper steps!) + handrail
      const steps = Math.max(8, Math.round(d / 0.27));
      const stepD = d / steps;
      const stepH = h / steps;
      const treadThick = Math.max(0.14, stepH * 0.95);
      for (let i = 0; i < steps; i++) {
        const yTop = stepH * (i + 1);
        const sz = d / 2 - stepD * (i + 0.5);
        addBox(w, treadThick, stepD * 1.02, 0, yTop - treadThick / 2, sz, mainMat);
      }
      // Subtle side rail posts
      const railMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.45, roughness: 0.35 });
      addBox(0.05, h * 0.32, 0.05, -w / 2 + 0.04, h * 0.16, d / 2 - 0.06, railMat);
      addBox(0.05, h * 0.32, 0.05, -w / 2 + 0.04, h + 0.45 - h * 0.16, -d / 2 + 0.06, railMat);
      break;
    }
    case 'stairs_u': {
      // U-Shaped (Dog-Leg) staircase — most popular Pakistani house stairs!
      // Left half climbs back -> mid landing at rear -> Right half climbs forward (open underside!)
      const gap = Math.min(0.12, w * 0.06);
      const flightW = (w - gap) / 2;
      const landingD = Math.min(d * 0.36, flightW + 0.08);
      const runD = Math.max(0.6, d - landingD);
      const halfSteps = Math.max(5, Math.round(runD / 0.27));
      const totalSteps = halfSteps * 2 + 1;
      const stepH = h / totalSteps;
      const stepD = runD / halfSteps;
      const treadThick = Math.max(0.14, stepH * 0.95);

      // Flight 1 (left side, going from front +d/2 toward back -d/2 + landingD)
      for (let i = 0; i < halfSteps; i++) {
        const yTop = stepH * (i + 1);
        const sz = d / 2 - stepD * (i + 0.5);
        addBox(flightW, treadThick, stepD * 1.02, -w / 2 + flightW / 2, yTop - treadThick / 2, sz, mainMat);
      }
      // Mid-landing across full width at rear (-d/2 .. -d/2 + landingD) — open space underneath!
      const landY = stepH * (halfSteps + 1);
      addBox(w, 0.16, landingD, 0, landY - 0.08, -d / 2 + landingD / 2, mainMat);
      // Support columns under rear corners of landing
      addBox(0.12, landY - 0.16, 0.12, -w / 2 + 0.06, (landY - 0.16) / 2, -d / 2 + 0.06, darkMat);
      addBox(0.12, landY - 0.16, 0.12, w / 2 - 0.06, (landY - 0.16) / 2, -d / 2 + 0.06, darkMat);

      // Flight 2 (right side, climbing forward from landing toward +d/2 — tall open headspace underneath!)
      for (let i = 0; i < halfSteps; i++) {
        const yTop = landY + stepH * (i + 1);
        const sz = -d / 2 + landingD + stepD * (i + 0.5);
        addBox(flightW, treadThick, stepD * 1.02, w / 2 - flightW / 2, yTop - treadThick / 2, sz, mainMat);
      }
      break;
    }
    case 'stairs_l': {
      // L-Shaped (Quarter-Turn) staircase: Flight 1 climbs back -> corner landing -> Flight 2 turns right!
      const flightW = Math.min(w * 0.45, d * 0.45, 1.1);
      const run1 = Math.max(0.6, d - flightW);
      const run2 = Math.max(0.6, w - flightW);
      const s1 = Math.max(4, Math.round(run1 / 0.27));
      const s2 = Math.max(4, Math.round(run2 / 0.27));
      const totalSteps = s1 + s2 + 1;
      const stepH = h / totalSteps;
      const treadThick = Math.max(0.14, stepH * 0.95);

      // Flight 1 on left edge climbing from +d/2 toward back
      const stepD1 = run1 / s1;
      for (let i = 0; i < s1; i++) {
        const yTop = stepH * (i + 1);
        const sz = d / 2 - stepD1 * (i + 0.5);
        addBox(flightW, treadThick, stepD1 * 1.02, -w / 2 + flightW / 2, yTop - treadThick / 2, sz, mainMat);
      }
      // Corner landing at back-left
      const landY = stepH * (s1 + 1);
      addBox(flightW, 0.16, flightW, -w / 2 + flightW / 2, landY - 0.08, -d / 2 + flightW / 2, mainMat);
      addBox(0.12, landY - 0.16, 0.12, -w / 2 + 0.06, (landY - 0.16) / 2, -d / 2 + 0.06, darkMat);

      // Flight 2 along back edge turning right (+X) — completely open underneath!
      const stepW2 = run2 / s2;
      for (let i = 0; i < s2; i++) {
        const yTop = landY + stepH * (i + 1);
        const sx = -w / 2 + flightW + stepW2 * (i + 0.5);
        addBox(stepW2 * 1.02, treadThick, flightW, sx, yTop - treadThick / 2, -d / 2 + flightW / 2, mainMat);
      }
      break;
    }
    case 'stairs_spiral': {
      // Compact spiral staircase around central steel pole
      const radius = Math.min(w, d) / 2;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, h + 0.3, 14), darkMat);
      pole.position.set(0, (h + 0.3) / 2, 0);
      pole.castShadow = true;
      g.add(pole);

      const steps = 14;
      const stepH = h / steps;
      const treadW = radius * 0.92;
      const treadD = Math.max(0.26, (2 * Math.PI * radius * 0.6) / steps);
      for (let i = 0; i < steps; i++) {
        const angle = (i / steps) * Math.PI * 1.85;
        const pivot = new THREE.Group();
        pivot.position.y = stepH * (i + 1);
        pivot.rotation.y = angle;
        const tread = new THREE.Mesh(new THREE.BoxGeometry(treadW, 0.07, treadD), mainMat);
        tread.position.set(treadW / 2, 0, 0);
        tread.castShadow = true;
        tread.receiveShadow = true;
        pivot.add(tread);
        g.add(pivot);
      }
      break;
    }
    case 'stairs_under_bath': {
      // Complete Architectural Combo: Rising Staircase + Enclosed Powder Washroom Tucked Underneath!
      const steps = Math.max(10, Math.round(d / 0.27));
      const stepD = d / steps;
      const stepH = h / steps;
      const treadThick = Math.max(0.14, stepH * 0.95);

      for (let i = 0; i < steps; i++) {
        const yTop = stepH * (i + 1);
        const sz = d / 2 - stepD * (i + 0.5);
        addBox(w, treadThick, stepD * 1.02, 0, yTop - treadThick / 2, sz, mainMat);
      }

      // Enclosed powder room box tucked neatly under the tall back half of the staircase
      const bathDepth = d * 0.52;
      const bathHeight = Math.min(2.15, h * 0.72);
      const bathCenterZ = -d / 2 + bathDepth / 2;
      const wallT = 0.08;
      const bathWallMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.75 });
      const tileMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.35 });
      const doorMat = new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.55 });

      // Tiled bathroom floor pad under stairs
      addBox(w - 0.04, 0.04, bathDepth, 0, 0.02, bathCenterZ, tileMat);
      // Back wall & right wall enclosing the washroom
      addBox(w, bathHeight, wallT, 0, bathHeight / 2, -d / 2 + wallT / 2, bathWallMat);
      addBox(wallT, bathHeight, bathDepth, w / 2 - wallT / 2, bathHeight / 2, bathCenterZ, bathWallMat);
      // Front partition wall separating low stair void from powder room
      addBox(w, bathHeight * 0.72, wallT, 0, (bathHeight * 0.72) / 2, bathCenterZ + bathDepth / 2, bathWallMat);
      // Side wall with mini washroom door (slightly open) on the left side!
      const doorW = Math.min(0.72, bathDepth * 0.48);
      const doorH = Math.min(1.9, bathHeight - 0.1);
      addBox(wallT, bathHeight, bathDepth - doorW, -w / 2 + wallT / 2, bathHeight / 2, -d / 2 + (bathDepth - doorW) / 2, bathWallMat);
      const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.04, doorH, doorW), doorMat);
      doorLeaf.position.set(-w / 2 - 0.14, doorH / 2, bathCenterZ + bathDepth / 2 - doorW / 2);
      doorLeaf.rotation.y = 0.4;
      g.add(doorLeaf);

      // Compact WC Toilet & Corner Vanity Sink inside the under-stair washroom!
      addBox(0.38, 0.42, 0.56, 0.08, 0.21, -d / 2 + 0.42, accentMat);
      addBox(0.4, 0.76, 0.22, 0.08, 0.38, -d / 2 + 0.2, accentMat);
      addBox(0.38, 0.78, 0.42, w / 2 - 0.28, 0.39, bathCenterZ + bathDepth * 0.18, accentMat);
      break;
    }
    case 'car': {
      // Lower body
      addBox(w, h * 0.44, d, 0, h * 0.34, 0, mainMat);
      // Cabin
      addBox(w * 0.86, h * 0.38, d * 0.52, 0, h * 0.74, -d * 0.04, darkMat);
      // Wheels
      const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14);
      wheelGeo.rotateZ(Math.PI / 2);
      for (const sx of [-w / 2 + 0.08, w / 2 - 0.08]) {
        for (const sz of [-d * 0.3, d * 0.3]) {
          const wh = new THREE.Mesh(wheelGeo, darkMat);
          wh.position.set(sx, 0.32, sz);
          wh.castShadow = true;
          g.add(wh);
        }
      }
      break;
    }
    case 'fridge': {
      // Sleek double-door refrigerator with metallic handles
      addBox(w, h, d, 0, h / 2, 0, mainMat);
      addBox(w * 0.96, 0.02, 0.02, 0, h * 0.36, d / 2 + 0.01, darkMat);
      addBox(0.02, h * 0.62, 0.02, 0, h * 0.68, d / 2 + 0.01, darkMat);
      const handleMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.75, roughness: 0.25 });
      addBox(0.03, h * 0.28, 0.04, -0.06, h * 0.64, d / 2 + 0.03, handleMat);
      addBox(0.03, h * 0.28, 0.04, 0.06, h * 0.64, d / 2 + 0.03, handleMat);
      break;
    }
    case 'bbq_grill': {
      // Masonry / stone BBQ party station with charcoal grate, embers & prep slab
      addBox(w, h * 0.78, d, 0, h * 0.39, 0, mainMat);
      addBox(w + 0.06, 0.06, d + 0.06, 0, h * 0.81, 0, darkMat);
      // Charcoal firebox & glowing coals on left half
      addBox(w * 0.52, 0.18, d * 0.76, -w * 0.18, h * 0.92, 0, darkMat);
      const emberMat = new THREE.MeshStandardMaterial({
        color: '#f97316',
        emissive: '#ea580c',
        emissiveIntensity: 0.85,
        roughness: 0.6,
      });
      addBox(w * 0.42, 0.05, d * 0.56, -w * 0.18, h * 0.99, 0, emberMat);
      // Back splash / hood shield
      addBox(w * 0.54, 0.34, 0.05, -w * 0.18, h * 1.12, -d * 0.36, darkMat);
      break;
    }
    default: {
      addBox(w, h, d, 0, h / 2, 0, mainMat);
      break;
    }
  }

  return g;
}

function buildRoofCap(topFloor: Floor, cutaway: boolean, extraElevation = 0): THREE.Object3D | null {
  const roofY = topFloor.elevation + extraElevation + (cutaway ? 1.15 : topFloor.wallHeight) + 0.01;
  const mat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.72,
    metalness: 0.12,
    transparent: true,
    opacity: 0.92,
  });

  // Smart roof: cover only enclosed indoor rooms (leave outdoor terraces, patios & BBQ roofs open!)
  const indoorRooms = topFloor.rooms.filter((r) => r.category !== 'outdoor' && r.points.length >= 3);
  if (indoorRooms.length > 0) {
    const roofGroup = new THREE.Group();
    roofGroup.name = 'Smart_Roof_Cap';
    for (const room of indoorRooms) {
      const shape = new THREE.Shape();
      shape.moveTo(room.points[0].x, -room.points[0].y);
      for (let i = 1; i < room.points.length; i++) {
        shape.lineTo(room.points[i].x, -room.points[i].y);
      }
      shape.closePath();

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.2,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.12,
        bevelSegments: 1,
      });
      geo.rotateX(-Math.PI / 2);
      const slab = new THREE.Mesh(geo, mat);
      slab.position.y = roofY;
      slab.castShadow = true;
      slab.receiveShadow = true;
      roofGroup.add(slab);
    }
    return roofGroup;
  }

  const b = floorBounds(topFloor);
  if (b.empty) return null;
  const overhang = 0.35;
  const rw = b.maxX - b.minX + overhang * 2;
  const rd = b.maxY - b.minY + overhang * 2;

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.22, rd), mat);
  mesh.name = 'Roof_Cap';
  mesh.position.set((b.minX + b.maxX) / 2, roofY + 0.11, (b.minY + b.maxY) / 2);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function tagSubtreePick(obj: THREE.Object3D, target: { type: string; id: string; floorId: string }) {
  obj.traverse((child) => {
    child.userData.pickTarget = target;
  });
}

function sanitizeNodeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'Node';
}

export function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material.dispose();
      }
    }
  });
}
