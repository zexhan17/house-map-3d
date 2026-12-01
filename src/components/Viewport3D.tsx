import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  AppMode,
  HouseProject,
  SelectionTarget,
  View3DOptions,
} from '../types/house';
import { buildHouse3DGroup, disposeObject3D } from '../core/houseMeshBuilder';
import { floorBounds, formatArea, polygonArea, polygonCentroid } from '../core/geometry';

export interface Viewport3DHandle {
  capturePng: () => string | null;
  setPreset: (preset: 'iso' | 'top' | 'front' | 'walk') => void;
  toggleTour: () => void;
}

export interface Viewport3DProps {
  project: HouseProject;
  activeFloorId: string;
  mode: AppMode;
  options: View3DOptions;
  selection: SelectionTarget;
  focusPoint?: { x: number; y: number; elevation: number; seq: number } | null;
  onSelect: (target: SelectionTarget, floorId?: string) => void;
  onOptionsChange: (patch: Partial<View3DOptions>) => void;
  handleRef?: { current: Viewport3DHandle | null };
}

interface TourStop {
  kind: 'overview' | 'room';
  title: string;
  subtitle: string;
  notes?: string;
  floorId: string;
  roomId?: string;
  target: THREE.Vector3;
  radius: number;
  heightOffset: number;
  durationSec: number;
}

export function Viewport3D({
  project,
  activeFloorId,
  mode,
  options,
  selection,
  focusPoint,
  onSelect,
  onOptionsChange,
  handleRef,
}: Viewport3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const houseGroupRef = useRef<THREE.Group | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const lightsRef = useRef<{
    hemi: THREE.HemisphereLight;
    sun: THREE.DirectionalLight;
    fill: THREE.DirectionalLight;
  } | null>(null);
  const flyTargetRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  // Auto 3D Tour state
  const [tourActive, setTourActive] = useState(false);
  const [tourPaused, setTourPaused] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);
  const [tourSpeed, setTourSpeed] = useState<1 | 1.5 | 2>(1);

  const tourStops = useMemo<TourStop[]>(() => {
    const sortedFloors = [...project.floors].sort((a, b) => a.level - b.level);
    const firstFloor = sortedFloors[0];
    if (!firstFloor) return [];

    const b = floorBounds(firstFloor);
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minY + b.maxY) / 2;
    const span = Math.max(8, Math.hypot(b.maxX - b.minX, b.maxY - b.minY));

    const stops: TourStop[] = [
      {
        kind: 'overview',
        title: project.name || 'Exterior Overview',
        subtitle: `${sortedFloors.length} Floor${sortedFloors.length === 1 ? '' : 's'} · 360° Showcase`,
        notes: project.description || 'Sweeping 3D overview of the full house.',
        floorId: firstFloor.id,
        target: new THREE.Vector3(cx, firstFloor.elevation + sortedFloors.length * 1.1, cz),
        radius: span * 1.18,
        heightOffset: span * 0.62,
        durationSec: 6.5,
      },
    ];

    for (const fl of sortedFloors) {
      for (const room of fl.rooms) {
        const c = polygonCentroid(room.points);
        const area = polygonArea(room.points);
        const roomSpan = Math.max(3.5, Math.sqrt(Math.max(4, area)));
        stops.push({
          kind: 'room',
          title: room.name,
          subtitle: `${fl.name} · ${formatArea(area, project.unit)}`,
          notes: room.notes,
          floorId: fl.id,
          roomId: room.id,
          target: new THREE.Vector3(c.x, fl.elevation + 0.85, c.y),
          radius: Math.min(9.5, Math.max(4.8, roomSpan * 1.35)),
          heightOffset: Math.min(7.5, Math.max(4.2, roomSpan * 1.05)),
          durationSec: 4.8,
        });
      }
    }

    return stops;
  }, [project]);

  // Refs for animation loop access without re-mounting WebGL
  const tourRuntimeRef = useRef({
    active: false,
    paused: false,
    index: 0,
    speed: 1 as number,
    elapsed: 0,
    angle: 0.65,
    stops: tourStops,
  });
  tourRuntimeRef.current.active = tourActive;
  tourRuntimeRef.current.paused = tourPaused;
  tourRuntimeRef.current.index = tourIndex;
  tourRuntimeRef.current.speed = tourSpeed;
  tourRuntimeRef.current.stops = tourStops;

  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onOptionsChangeRef = useRef(onOptionsChange);
  onOptionsChangeRef.current = onOptionsChange;

  const projectRef = useRef(project);
  projectRef.current = project;
  const activeFloorIdRef = useRef(activeFloorId);
  activeFloorIdRef.current = activeFloorId;

  const stopTour = () => {
    setTourActive(false);
    setTourPaused(false);
    tourRuntimeRef.current.elapsed = 0;
  };

  const jumpToTourStop = (nextIdx: number) => {
    const stops = tourRuntimeRef.current.stops;
    if (stops.length === 0) return;
    const wrapped = ((nextIdx % stops.length) + stops.length) % stops.length;
    tourRuntimeRef.current.index = wrapped;
    tourRuntimeRef.current.elapsed = 0;
    setTourIndex(wrapped);

    const stop = stops[wrapped];
    if (stop.kind === 'overview') {
      onOptionsChangeRef.current({ showAllFloors: true, cutawayWalls: false });
      onSelectRef.current(null, stop.floorId);
    } else {
      // Show single floor cleanly when touring upstairs/downstairs rooms so ceiling never blocks view
      const multiFloor = projectRef.current.floors.length > 1;
      onOptionsChangeRef.current({
        showAllFloors: !multiFloor,
        showRoof: false,
      });
      if (stop.roomId) {
        onSelectRef.current({ type: 'room', id: stop.roomId }, stop.floorId);
      }
    }
  };

  const startTour = () => {
    if (tourRuntimeRef.current.stops.length === 0) return;
    flyTargetRef.current = null;
    setTourActive(true);
    setTourPaused(false);
    jumpToTourStop(0);
  };

  const toggleTour = () => {
    if (tourRuntimeRef.current.active) {
      stopTour();
    } else {
      startTour();
    }
  };

  const applyCameraPreset = (preset: 'iso' | 'top' | 'front' | 'walk') => {
    stopTour();
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const curFloor =
      projectRef.current.floors.find((f) => f.id === activeFloorIdRef.current) ??
      projectRef.current.floors[0];
    const b = floorBounds(curFloor);
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minY + b.maxY) / 2;
    const span = Math.max(8, Math.hypot(b.maxX - b.minX, b.maxY - b.minY));
    const baseElev = curFloor.elevation;

    let pos: THREE.Vector3;
    let target: THREE.Vector3;

    if (preset === 'top') {
      pos = new THREE.Vector3(cx, baseElev + span * 1.45, cz + 0.01);
      target = new THREE.Vector3(cx, baseElev, cz);
    } else if (preset === 'front') {
      pos = new THREE.Vector3(cx, baseElev + span * 0.45, cz + span * 1.25);
      target = new THREE.Vector3(cx, baseElev + 1.4, cz);
    } else if (preset === 'walk') {
      pos = new THREE.Vector3(cx - span * 0.25, baseElev + 1.65, cz + span * 0.25);
      target = new THREE.Vector3(cx + 1.0, baseElev + 1.5, cz - 1.0);
    } else {
      pos = new THREE.Vector3(cx + span * 0.85, baseElev + span * 0.78, cz + span * 0.92);
      target = new THREE.Vector3(cx, baseElev + 1.0, cz);
    }

    flyTargetRef.current = { pos, target };
  };

  // Mount Three.js engine once
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0f172a');
    scene.fog = new THREE.Fog('#0f172a', 40, 120);
    sceneRef.current = scene;

    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 250);
    camera.position.set(13, 12, 14);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    host.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.minDistance = 1.5;
    controls.maxDistance = 85;
    controls.target.set(0, 1.2, 0);
    controlsRef.current = controls;

    // Pause tour or cancel fly-to if user manually grabs the 3D view
    controls.addEventListener('start', () => {
      flyTargetRef.current = null;
      if (tourRuntimeRef.current.active && !tourRuntimeRef.current.paused) {
        setTourPaused(true);
      }
    });

    // Lighting
    const hemi = new THREE.HemisphereLight('#f0f9ff', '#334155', 0.9);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fffbeb', 1.45);
    sun.position.set(16, 26, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 75;
    const d = 18;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0004;
    scene.add(sun);

    const fill = new THREE.DirectionalLight('#bae6fd', 0.45);
    fill.position.set(-14, 12, -12);
    scene.add(fill);
    lightsRef.current = { hemi, sun, fill };

    // Ground plane + architectural grid
    const groundGeo = new THREE.PlaneGeometry(160, 160);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.95,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -0.22;
    ground.receiveShadow = true;
    scene.add(ground);

    const grid = new THREE.GridHelper(60, 60, '#334155', '#1e293b');
    grid.position.y = -0.21;
    scene.add(grid);
    gridRef.current = grid;

    // Pointer picking (distinguish click vs orbit drag)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return;
      if (!houseGroupRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(houseGroupRef.current.children, true);
      for (const hit of hits) {
        const pick = hit.object.userData.pickTarget as
          | { type: 'wall' | 'room' | 'opening' | 'furniture'; id: string; floorId: string }
          | undefined;
        if (pick) {
          onSelectRef.current({ type: pick.type, id: pick.id }, pick.floorId);
          return;
        }
      }
      onSelectRef.current(null);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver
    const ro = new ResizeObserver(() => {
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(host);

    // Expose imperative handle
    if (handleRef) {
      handleRef.current = {
        capturePng: () => {
          renderer.render(scene, camera);
          return renderer.domElement.toDataURL('image/png');
        },
        setPreset: applyCameraPreset,
        toggleTour,
      };
    }

    // Animation loop with smooth cinematic Auto Tour
    let rafId = 0;
    let lastTime = performance.now();
    const desiredPos = new THREE.Vector3();

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const tour = tourRuntimeRef.current;
      if (tour.active && !tour.paused && tour.stops.length > 0) {
        const stop = tour.stops[tour.index % tour.stops.length];
        tour.elapsed += dt * tour.speed;
        tour.angle += dt * (stop.kind === 'overview' ? 0.38 : 0.24) * tour.speed;

        desiredPos.set(
          stop.target.x + Math.cos(tour.angle) * stop.radius,
          stop.target.y + stop.heightOffset,
          stop.target.z + Math.sin(tour.angle) * stop.radius,
        );

        const lerpAlpha = 1 - Math.exp(-2.6 * dt);
        camera.position.lerp(desiredPos, lerpAlpha);
        controls.target.lerp(stop.target, lerpAlpha);

        if (tour.elapsed >= stop.durationSec) {
          jumpToTourStop(tour.index + 1);
        }
      } else if (flyTargetRef.current) {
        camera.position.lerp(flyTargetRef.current.pos, 0.1);
        controls.target.lerp(flyTargetRef.current.target, 0.1);
        if (
          camera.position.distanceTo(flyTargetRef.current.pos) < 0.08 &&
          controls.target.distanceTo(flyTargetRef.current.target) < 0.08
        ) {
          flyTargetRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      if (houseGroupRef.current) {
        disposeObject3D(houseGroupRef.current);
      }
      controls.dispose();
      renderer.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      if (handleRef) handleRef.current = null;
    };
  }, []);

  // Rebuild house 3D geometry whenever project, floor, selection, or view options change
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (houseGroupRef.current) {
      scene.remove(houseGroupRef.current);
      disposeObject3D(houseGroupRef.current);
    }

    const nextGroup = buildHouse3DGroup({
      project,
      activeFloorId,
      options,
      selection,
    });
    scene.add(nextGroup);
    houseGroupRef.current = nextGroup;
  }, [project, activeFloorId, options, selection]);

  // Lighting & Grid updates
  useEffect(() => {
    const scene = sceneRef.current;
    const lights = lightsRef.current;
    if (!scene || !lights) return;

    if (gridRef.current) {
      gridRef.current.visible = options.showGrid;
    }

    if (options.lighting === 'day') {
      scene.background = new THREE.Color('#0f172a');
      scene.fog = new THREE.Fog('#0f172a', 45, 130);
      lights.hemi.intensity = 0.95;
      lights.hemi.color.set('#f0f9ff');
      lights.sun.intensity = 1.45;
      lights.sun.color.set('#fffbeb');
      lights.sun.position.set(16, 26, 14);
      lights.fill.intensity = 0.45;
    } else {
      scene.background = new THREE.Color('#060b16');
      scene.fog = new THREE.Fog('#060b16', 35, 100);
      lights.hemi.intensity = 0.42;
      lights.hemi.color.set('#60a5fa');
      lights.sun.intensity = 0.9;
      lights.sun.color.set('#fbbf24');
      lights.sun.position.set(-14, 14, 18);
      lights.fill.intensity = 0.65;
    }
  }, [options.lighting, options.showGrid]);

  // Smooth fly-to when user selects a room from the directory
  useEffect(() => {
    if (!focusPoint) return;
    stopTour();
    flyTargetRef.current = {
      pos: new THREE.Vector3(focusPoint.x + 6.5, focusPoint.elevation + 6.2, focusPoint.y + 6.8),
      target: new THREE.Vector3(focusPoint.x, focusPoint.elevation + 0.8, focusPoint.y),
    };
  }, [focusPoint?.seq]);

  const currentStop = tourStops[tourIndex % Math.max(1, tourStops.length)];

  return (
    <div class="viewport-canvas-wrap">
      <div ref={hostRef} class="viewport-canvas" />

      <div class="viewport-badge">
        <span>3D Interactive View</span>
        <span class="badge-hint">
          {mode === 'read' ? 'Orbit · Scroll zoom · Click rooms' : 'Drag to orbit · Click elements'}
        </span>
      </div>

      {/* Cinematic Auto 3D Tour Overlay Banner */}
      {tourActive && currentStop && (
        <div class="tour-hud">
          <div class="tour-hud-main">
            <div class="tour-hud-eyebrow">
              <span>
                AUTO 3D TOUR · STOP {tourIndex + 1} / {tourStops.length}
              </span>
              {tourPaused && <span class="tour-paused-pill">PAUSED</span>}
            </div>
            <div class="tour-hud-title">{currentStop.title}</div>
            <div class="tour-hud-sub">{currentStop.subtitle}</div>
            {currentStop.notes && <div class="tour-hud-notes">{currentStop.notes}</div>}
          </div>
          <div class="tour-hud-controls">
            <button
              class="pill-btn"
              title="Previous stop"
              onClick={() => jumpToTourStop(tourIndex - 1)}
            >
              ⏮
            </button>
            <button
              class="pill-btn active"
              title={tourPaused ? 'Resume tour' : 'Pause tour'}
              onClick={() => setTourPaused((p) => !p)}
            >
              {tourPaused ? '▶ Resume' : '⏸ Pause'}
            </button>
            <button
              class="pill-btn"
              title="Next stop"
              onClick={() => jumpToTourStop(tourIndex + 1)}
            >
              ⏭
            </button>
            <button
              class="pill-btn"
              title="Cycle tour speed"
              onClick={() =>
                setTourSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1))
              }
            >
              {tourSpeed}×
            </button>
            <button class="pill-btn" title="Exit Auto Tour" onClick={stopTour}>
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Floating 3D Controls Bar */}
      <div class="viewport-3d-controls">
        <div class="pill-group">
          <button
            class={`pill-btn ${tourActive ? 'active' : 'tour-cta'}`}
            title="Start or stop guided 3D Auto Tour across all floors and rooms"
            onClick={toggleTour}
          >
            {tourActive ? '⏹ Stop Tour' : '▶ Auto 3D Tour'}
          </button>
        </div>

        <div class="pill-group">
          <button class="pill-btn" title="Isometric view" onClick={() => applyCameraPreset('iso')}>
            Iso
          </button>
          <button class="pill-btn" title="Top-down view" onClick={() => applyCameraPreset('top')}>
            Top
          </button>
          <button class="pill-btn" title="Front elevation" onClick={() => applyCameraPreset('front')}>
            Front
          </button>
          <button class="pill-btn" title="Eye-level interior view" onClick={() => applyCameraPreset('walk')}>
            Eye
          </button>
        </div>

        <div class="pill-group">
          <button
            class={`pill-btn ${options.showAllFloors ? 'active' : ''}`}
            title="Show all floors stacked or active floor only"
            onClick={() => onOptionsChange({ showAllFloors: !options.showAllFloors })}
          >
            {options.showAllFloors ? 'All Floors' : '1 Floor'}
          </button>
          <button
            class={`pill-btn ${options.cutawayWalls ? 'active' : ''}`}
            title="Toggle cutaway wall height"
            onClick={() => onOptionsChange({ cutawayWalls: !options.cutawayWalls })}
          >
            Cutaway
          </button>
          <button
            class={`pill-btn ${options.showRoof ? 'active' : ''}`}
            title="Toggle roof cap"
            onClick={() => onOptionsChange({ showRoof: !options.showRoof })}
          >
            Roof
          </button>
          <button
            class={`pill-btn ${options.lighting === 'evening' ? 'active' : ''}`}
            title="Toggle Day / Evening lighting"
            onClick={() =>
              onOptionsChange({ lighting: options.lighting === 'day' ? 'evening' : 'day' })
            }
          >
            {options.lighting === 'day' ? '☀ Day' : '☾ Dusk'}
          </button>
        </div>
      </div>
    </div>
  );
}
