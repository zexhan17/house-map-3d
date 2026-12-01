import type { FurnitureKind, RoomCategory } from '../types/house';

export interface FurnitureTemplate {
  kind: FurnitureKind;
  label: string;
  width: number;
  depth: number;
  height: number;
  color: string;
  icon: string;
}

export const FURNITURE_CATALOG: FurnitureTemplate[] = [
  { kind: 'bed', label: 'Queen Bed', width: 1.7, depth: 2.1, height: 0.58, color: '#cbd5e1', icon: '🛏' },
  { kind: 'sofa', label: 'Sofa', width: 2.2, depth: 0.92, height: 0.82, color: '#64748b', icon: '🛋' },
  { kind: 'table', label: 'Dining Table', width: 1.8, depth: 0.95, height: 0.76, color: '#b45309', icon: '🍽' },
  { kind: 'desk', label: 'Work Desk', width: 1.4, depth: 0.7, height: 0.75, color: '#92400e', icon: '💻' },
  { kind: 'kitchen_counter', label: 'Kitchen Counter', width: 2.4, depth: 0.65, height: 0.9, color: '#e2e8f0', icon: '🍳' },
  { kind: 'wardrobe', label: 'Wardrobe', width: 1.5, depth: 0.6, height: 2.1, color: '#78716c', icon: '🚪' },
  { kind: 'tv_unit', label: 'TV Console', width: 1.8, depth: 0.45, height: 0.52, color: '#334155', icon: '📺' },
  { kind: 'toilet', label: 'Toilet', width: 0.44, depth: 0.68, height: 0.78, color: '#f8fafc', icon: '🚽' },
  { kind: 'bathtub', label: 'Bathtub', width: 0.82, depth: 1.7, height: 0.56, color: '#f1f5f9', icon: '🛁' },
  { kind: 'sink', label: 'Vanity Sink', width: 0.85, depth: 0.5, height: 0.85, color: '#e2e8f0', icon: '🚰' },
  { kind: 'chair', label: 'Armchair', width: 0.8, depth: 0.8, height: 0.82, color: '#475569', icon: '🪑' },
  { kind: 'plant', label: 'Indoor Plant', width: 0.55, depth: 0.55, height: 1.25, color: '#22c55e', icon: '🪴' },
  { kind: 'stairs', label: 'Staircase', width: 1.1, depth: 2.8, height: 2.8, color: '#a8a29e', icon: '🪜' },
  { kind: 'car', label: 'Car (Garage)', width: 1.85, depth: 4.3, height: 1.45, color: '#3b82f6', icon: '🚗' },
  { kind: 'fridge', label: 'Fridge', width: 0.78, depth: 0.72, height: 1.82, color: '#cbd5e1', icon: '🧊' },
  { kind: 'bbq_grill', label: 'BBQ Grill', width: 1.6, depth: 0.72, height: 1.05, color: '#9a3412', icon: '🔥' },
];

export const ROOM_CATEGORY_PRESETS: Record<
  RoomCategory,
  { label: string; floorColor: string }
> = {
  living: { label: 'Living Room', floorColor: '#d6c3a5' },
  bedroom: { label: 'Bedroom', floorColor: '#dfd3c3' },
  kitchen: { label: 'Kitchen', floorColor: '#cbd5e1' },
  bathroom: { label: 'Bathroom', floorColor: '#bae6fd' },
  dining: { label: 'Dining Room', floorColor: '#d4be9e' },
  office: { label: 'Home Office', floorColor: '#d6d3d1' },
  hallway: { label: 'Hallway', floorColor: '#e2d9c8' },
  outdoor: { label: 'Patio / Balcony', floorColor: '#9ca3af' },
  garage: { label: 'Garage', floorColor: '#94a3b8' },
  storage: { label: 'Closet / Storage', floorColor: '#cbd5e1' },
  other: { label: 'Room', floorColor: '#e2e8f0' },
};

export function getFurnitureTemplate(kind: FurnitureKind): FurnitureTemplate {
  return FURNITURE_CATALOG.find((item) => item.kind === kind) ?? FURNITURE_CATALOG[0];
}
