export type UnitSystem = 'm' | 'ft';

export type AppMode = 'edit' | 'read';
export type ViewLayout = '2d' | 'split' | '3d';

export type EditorTool =
  | 'select'
  | 'wall'
  | 'room'
  | 'door'
  | 'window'
  | 'furniture'
  | 'measure';

export interface Point2D {
  x: number;
  y: number;
}

export type RoomCategory =
  | 'living'
  | 'bedroom'
  | 'kitchen'
  | 'bathroom'
  | 'dining'
  | 'office'
  | 'hallway'
  | 'outdoor'
  | 'garage'
  | 'storage'
  | 'other';

export interface Wall {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness: number;
  height?: number;
  color: string;
}

export interface Room {
  id: string;
  name: string;
  category: RoomCategory;
  points: Point2D[];
  floorColor: string;
  notes: string;
}

export type OpeningKind = 'door' | 'window' | 'arch';

export interface Opening {
  id: string;
  wallId: string;
  kind: OpeningKind;
  /** Normalized position [0..1] along wall from (x1,y1) to (x2,y2) */
  offset: number;
  width: number;
  height: number;
  sillHeight: number;
  swing: 'left' | 'right';
  flip: boolean;
  color: string;
}

export type FurnitureKind =
  | 'bed'
  | 'sofa'
  | 'table'
  | 'desk'
  | 'kitchen_counter'
  | 'toilet'
  | 'bathtub'
  | 'sink'
  | 'wardrobe'
  | 'tv_unit'
  | 'plant'
  | 'stairs'
  | 'stairs_l'
  | 'stairs_u'
  | 'stairs_spiral'
  | 'stairs_under_bath'
  | 'chair'
  | 'car'
  | 'fridge'
  | 'bbq_grill';

export interface FurnitureItem {
  id: string;
  kind: FurnitureKind;
  label: string;
  x: number;
  y: number;
  width: number;
  depth: number;
  height: number;
  /** Rotation in radians */
  rotation: number;
  color: string;
}

export interface Floor {
  id: string;
  name: string;
  level: number;
  elevation: number;
  wallHeight: number;
  slabThickness: number;
  walls: Wall[];
  rooms: Room[];
  openings: Opening[];
  furniture: FurnitureItem[];
}

export interface HouseProject {
  schemaVersion: 1;
  id: string;
  name: string;
  description: string;
  unit: UnitSystem;
  createdAt: string;
  updatedAt: string;
  floors: Floor[];
}

export type SelectionTarget =
  | { type: 'wall'; id: string }
  | { type: 'room'; id: string }
  | { type: 'opening'; id: string }
  | { type: 'furniture'; id: string }
  | null;

export interface View3DOptions {
  showAllFloors: boolean;
  explodedFloors: boolean;
  showRoof: boolean;
  cutawayWalls: boolean;
  lighting: 'day' | 'evening';
  showFurniture: boolean;
  showGrid: boolean;
  showRoomLabels: boolean;
}

export type UiTheme = 'dark' | 'light';
