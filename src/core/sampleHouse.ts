import type { HouseProject } from '../types/house';

/**
 * Built-in 2-Floor Modern Courtyard Villa sample so users immediately see
 * a crisp, furnished multi-story 2D + 3D house on first load.
 */
export function createSampleHouse(): HouseProject {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    id: 'sample_modern_villa',
    name: 'Modern Courtyard Villa',
    description: 'Two-story contemporary residence with open-plan living, kitchen, courtyard deck, and 3 bedrooms.',
    unit: 'm',
    createdAt: now,
    updatedAt: now,
    floors: [
      {
        id: 'floor_ground',
        name: 'Ground Floor',
        level: 0,
        elevation: 0,
        wallHeight: 2.9,
        slabThickness: 0.22,
        walls: [
          // Exterior perimeter (12m x 9m, centered around origin: x in [-6, 6], y in [-4.5, 4.5])
          { id: 'gw_n', x1: -6, y1: -4.5, x2: 6, y2: -4.5, thickness: 0.22, color: '#f1f5f9' },
          { id: 'gw_e', x1: 6, y1: -4.5, x2: 6, y2: 4.5, thickness: 0.22, color: '#f1f5f9' },
          { id: 'gw_s_w', x1: -6, y1: 4.5, x2: 1.5, y2: 4.5, thickness: 0.22, color: '#f1f5f9' },
          { id: 'gw_s_e', x1: 1.5, y1: 4.5, x2: 6, y2: 4.5, thickness: 0.22, color: '#f1f5f9' },
          { id: 'gw_w', x1: -6, y1: -4.5, x2: -6, y2: 4.5, thickness: 0.22, color: '#f1f5f9' },

          // Interior partitions
          // Vertical wall separating Living/Kitchen (left x=-6..1.5) from Guest/Bath/Hall (right x=1.5..6)
          { id: 'gw_mid_v1', x1: 1.5, y1: -4.5, x2: 1.5, y2: 0.5, thickness: 0.14, color: '#e2e8f0' },
          { id: 'gw_mid_v2', x1: 1.5, y1: 0.5, x2: 1.5, y2: 4.5, thickness: 0.14, color: '#e2e8f0' },

          // Horizontal divider between Kitchen (top-left) and Living (bottom-left) — partial open plan
          { id: 'gw_kit_div', x1: -6, y1: -0.5, x2: -2.0, y2: -0.5, thickness: 0.14, color: '#e2e8f0' },

          // Horizontal divider between Guest Bedroom (top-right) and Bathroom / Entry (bottom-right)
          { id: 'gw_r_h1', x1: 1.5, y1: 0.5, x2: 6, y2: 0.5, thickness: 0.14, color: '#e2e8f0' },

          // Divider between Bathroom (x=3.6..6, y=0.5..4.5) and Entry Hallway (x=1.5..3.6, y=0.5..4.5)
          { id: 'gw_bath_v', x1: 3.6, y1: 0.5, x2: 3.6, y2: 4.5, thickness: 0.14, color: '#e2e8f0' },
        ],
        rooms: [
          {
            id: 'gr_living',
            name: 'Living Room',
            category: 'living',
            points: [
              { x: -6, y: -0.5 },
              { x: 1.5, y: -0.5 },
              { x: 1.5, y: 4.5 },
              { x: -6, y: 4.5 },
            ],
            floorColor: '#d6c3a5',
            notes: 'Bright south-facing living room with panoramic windows and open access to dining.',
          },
          {
            id: 'gr_kitchen',
            name: 'Kitchen & Dining',
            category: 'kitchen',
            points: [
              { x: -6, y: -4.5 },
              { x: 1.5, y: -4.5 },
              { x: 1.5, y: -0.5 },
              { x: -6, y: -0.5 },
            ],
            floorColor: '#cbd5e1',
            notes: 'Open-plan kitchen with L-counter, dining table for 6, and garden view.',
          },
          {
            id: 'gr_guest',
            name: 'Guest Suite',
            category: 'bedroom',
            points: [
              { x: 1.5, y: -4.5 },
              { x: 6, y: -4.5 },
              { x: 6, y: 0.5 },
              { x: 1.5, y: 0.5 },
            ],
            floorColor: '#dfd3c3',
            notes: 'Quiet ground-floor bedroom with queen bed, wardrobe, and corner windows.',
          },
          {
            id: 'gr_hall',
            name: 'Entry Foyer',
            category: 'hallway',
            points: [
              { x: 1.5, y: 0.5 },
              { x: 3.6, y: 0.5 },
              { x: 3.6, y: 4.5 },
              { x: 1.5, y: 4.5 },
            ],
            floorColor: '#e2d9c8',
            notes: 'Main entrance foyer with staircase to first floor.',
          },
          {
            id: 'gr_bath',
            name: 'Ground Bath',
            category: 'bathroom',
            points: [
              { x: 3.6, y: 0.5 },
              { x: 6, y: 0.5 },
              { x: 6, y: 4.5 },
              { x: 3.6, y: 4.5 },
            ],
            floorColor: '#bae6fd',
            notes: 'Full bathroom with soaking tub, vanity sink, and ventilation window.',
          },
          {
            id: 'gr_patio',
            name: 'Garden Deck',
            category: 'outdoor',
            points: [
              { x: -6, y: -6.8 },
              { x: 1.5, y: -6.8 },
              { x: 1.5, y: -4.5 },
              { x: -6, y: -4.5 },
            ],
            floorColor: '#a89f91',
            notes: 'Outdoor timber terrace connected to kitchen & dining.',
          },
        ],
        openings: [
          // Main front entrance door on South-East wall (Entry foyer)
          {
            id: 'go_front',
            wallId: 'gw_s_e',
            kind: 'door',
            offset: 0.24,
            width: 1.1,
            height: 2.2,
            sillHeight: 0,
            swing: 'left',
            flip: false,
            color: '#78350f',
          },
          // Patio sliding/double door on North wall (Kitchen -> Deck)
          {
            id: 'go_patio',
            wallId: 'gw_n',
            kind: 'door',
            offset: 0.42,
            width: 1.8,
            height: 2.25,
            sillHeight: 0,
            swing: 'right',
            flip: true,
            color: '#334155',
          },
          // Interior doors
          {
            id: 'go_foyer_living',
            wallId: 'gw_mid_v2',
            kind: 'arch',
            offset: 0.45,
            width: 1.6,
            height: 2.35,
            sillHeight: 0,
            swing: 'left',
            flip: false,
            color: '#94a3b8',
          },
          {
            id: 'go_guest_door',
            wallId: 'gw_r_h1',
            kind: 'door',
            offset: 0.24,
            width: 0.9,
            height: 2.1,
            sillHeight: 0,
            swing: 'left',
            flip: false,
            color: '#92400e',
          },
          {
            id: 'go_bath_door',
            wallId: 'gw_bath_v',
            kind: 'door',
            offset: 0.32,
            width: 0.82,
            height: 2.1,
            sillHeight: 0,
            swing: 'right',
            flip: false,
            color: '#92400e',
          },
          // Windows
          {
            id: 'go_win_liv_s1',
            wallId: 'gw_s_w',
            kind: 'window',
            offset: 0.32,
            width: 2.2,
            height: 1.45,
            sillHeight: 0.8,
            swing: 'left',
            flip: false,
            color: '#38bdf8',
          },
          {
            id: 'go_win_liv_s2',
            wallId: 'gw_s_w',
            kind: 'window',
            offset: 0.76,
            width: 1.8,
            height: 1.45,
            sillHeight: 0.8,
            swing: 'left',
            flip: false,
            color: '#38bdf8',
          },
          {
            id: 'go_win_liv_w',
            wallId: 'gw_w',
            kind: 'window',
            offset: 0.72,
            width: 2.0,
            height: 1.45,
            sillHeight: 0.8,
            swing: 'left',
            flip: false,
            color: '#38bdf8',
          },
          {
            id: 'go_win_kit_n',
            wallId: 'gw_n',
            kind: 'window',
            offset: 0.16,
            width: 1.8,
            height: 1.2,
            sillHeight: 1.05,
            swing: 'left',
            flip: false,
            color: '#38bdf8',
          },
          {
            id: 'go_win_guest_n',
            wallId: 'gw_n',
            kind: 'window',
            offset: 0.8,
            width: 1.8,
            height: 1.35,
            sillHeight: 0.85,
            swing: 'left',
            flip: false,
            color: '#38bdf8',
          },
          {
            id: 'go_win_guest_e',
            wallId: 'gw_e',
            kind: 'window',
            offset: 0.28,
            width: 1.5,
            height: 1.35,
            sillHeight: 0.85,
            swing: 'left',
            flip: false,
            color: '#38bdf8',
          },
          {
            id: 'go_win_bath_e',
            wallId: 'gw_e',
            kind: 'window',
            offset: 0.78,
            width: 1.1,
            height: 0.85,
            sillHeight: 1.35,
            swing: 'left',
            flip: false,
            color: '#38bdf8',
          },
        ],
        furniture: [
          // Living room
          { id: 'gf_sofa', kind: 'sofa', label: 'Main Sofa', x: -3.2, y: 2.8, width: 2.6, depth: 0.95, height: 0.82, rotation: 0, color: '#475569' },
          { id: 'gf_chair', kind: 'chair', label: 'Lounge Chair', x: -0.9, y: 1.8, width: 0.85, depth: 0.85, height: 0.82, rotation: -Math.PI / 3, color: '#b45309' },
          { id: 'gf_tv', kind: 'tv_unit', label: 'Media Console', x: -3.6, y: 0.15, width: 2.2, depth: 0.45, height: 0.55, rotation: 0, color: '#1e293b' },
          { id: 'gf_plant1', kind: 'plant', label: 'Fiddle Fig', x: -5.3, y: 3.7, width: 0.6, depth: 0.6, height: 1.5, rotation: 0, color: '#16a34a' },

          // Kitchen & Dining
          { id: 'gf_counter1', kind: 'kitchen_counter', label: 'Kitchen Counter', x: -4.4, y: -4.0, width: 2.8, depth: 0.65, height: 0.9, rotation: 0, color: '#e2e8f0' },
          { id: 'gf_counter2', kind: 'kitchen_counter', label: 'Prep Island', x: -4.4, y: -2.2, width: 2.0, depth: 0.85, height: 0.9, rotation: 0, color: '#cbd5e1' },
          { id: 'gf_dining', kind: 'table', label: 'Dining Table', x: -0.6, y: -2.5, width: 2.0, depth: 1.0, height: 0.76, rotation: 0, color: '#92400e' },

          // Guest Suite
          { id: 'gf_bed1', kind: 'bed', label: 'Queen Bed', x: 4.3, y: -2.5, width: 1.7, depth: 2.1, height: 0.58, rotation: Math.PI / 2, color: '#94a3b8' },
          { id: 'gf_ward1', kind: 'wardrobe', label: 'Wardrobe', x: 2.05, y: -2.2, width: 0.65, depth: 1.8, height: 2.1, rotation: 0, color: '#78716c' },

          // Entry stairs
          { id: 'gf_stairs', kind: 'stairs', label: 'Main Staircase', x: 2.5, y: 2.1, width: 1.05, depth: 2.4, height: 2.9, rotation: 0, color: '#a8a29e' },

          // Bathroom
          { id: 'gf_tub', kind: 'bathtub', label: 'Soaking Tub', x: 5.3, y: 2.8, width: 0.82, depth: 1.75, height: 0.56, rotation: 0, color: '#f8fafc' },
          { id: 'gf_sink', kind: 'sink', label: 'Vanity Sink', x: 4.5, y: 0.95, width: 0.9, depth: 0.5, height: 0.85, rotation: 0, color: '#e2e8f0' },
          { id: 'gf_toilet', kind: 'toilet', label: 'Toilet', x: 4.2, y: 3.9, width: 0.45, depth: 0.68, height: 0.78, rotation: Math.PI, color: '#f8fafc' },

          // Patio
          { id: 'gf_plant2', kind: 'plant', label: 'Terrace Olive', x: -5.3, y: -6.1, width: 0.65, depth: 0.65, height: 1.4, rotation: 0, color: '#15803d' },
        ],
      },
      {
        id: 'floor_first',
        name: 'First Floor',
        level: 1,
        elevation: 3.12,
        wallHeight: 2.75,
        slabThickness: 0.2,
        walls: [
          // Perimeter (slightly inset on left for a balcony terrace)
          { id: 'fw_n', x1: -6, y1: -4.5, x2: 6, y2: -4.5, thickness: 0.2, color: '#f8fafc' },
          { id: 'fw_e', x1: 6, y1: -4.5, x2: 6, y2: 4.5, thickness: 0.2, color: '#f8fafc' },
          { id: 'fw_s', x1: -6, y1: 4.5, x2: 6, y2: 4.5, thickness: 0.2, color: '#f8fafc' },
          { id: 'fw_w', x1: -6, y1: -4.5, x2: -6, y2: 4.5, thickness: 0.2, color: '#f8fafc' },

          // Interior dividers
          { id: 'fw_v1', x1: 0.5, y1: -4.5, x2: 0.5, y2: 4.5, thickness: 0.14, color: '#e2e8f0' },
          { id: 'fw_h_left', x1: -6, y1: 0.5, x2: 0.5, y2: 0.5, thickness: 0.14, color: '#e2e8f0' },
          { id: 'fw_h_right', x1: 0.5, y1: 0.5, x2: 6, y2: 0.5, thickness: 0.14, color: '#e2e8f0' },
          { id: 'fw_bath_v', x1: 3.4, y1: 0.5, x2: 3.4, y2: 4.5, thickness: 0.14, color: '#e2e8f0' },
        ],
        rooms: [
          {
            id: 'fr_master',
            name: 'Master Bedroom',
            category: 'bedroom',
            points: [
              { x: -6, y: 0.5 },
              { x: 0.5, y: 0.5 },
              { x: 0.5, y: 4.5 },
              { x: -6, y: 4.5 },
            ],
            floorColor: '#dfd3c3',
            notes: 'Spacious primary suite with walk-in wardrobe area and south windows.',
          },
          {
            id: 'fr_office',
            name: 'Home Office',
            category: 'office',
            points: [
              { x: -6, y: -4.5 },
              { x: 0.5, y: -4.5 },
              { x: 0.5, y: 0.5 },
              { x: -6, y: 0.5 },
            ],
            floorColor: '#d6d3d1',
            notes: 'Quiet studio workspace with dual-monitor desk and reading corner.',
          },
          {
            id: 'fr_kids',
            name: 'Second Bedroom',
            category: 'bedroom',
            points: [
              { x: 0.5, y: -4.5 },
              { x: 6, y: -4.5 },
              { x: 6, y: 0.5 },
              { x: 0.5, y: 0.5 },
            ],
            floorColor: '#e7e0d6',
            notes: 'North-east bedroom with study desk and ample daylight.',
          },
          {
            id: 'fr_landing',
            name: 'Upper Landing',
            category: 'hallway',
            points: [
              { x: 0.5, y: 0.5 },
              { x: 3.4, y: 0.5 },
              { x: 3.4, y: 4.5 },
              { x: 0.5, y: 4.5 },
            ],
            floorColor: '#e2d9c8',
            notes: 'Central staircase landing connecting all upstairs rooms.',
          },
          {
            id: 'fr_bath',
            name: 'Master Bath',
            category: 'bathroom',
            points: [
              { x: 3.4, y: 0.5 },
              { x: 6, y: 0.5 },
              { x: 6, y: 4.5 },
              { x: 3.4, y: 4.5 },
            ],
            floorColor: '#bae6fd',
            notes: 'Upstairs family & master bath.',
          },
        ],
        openings: [
          { id: 'fo_d_master', wallId: 'fw_v1', kind: 'door', offset: 0.72, width: 0.9, height: 2.1, sillHeight: 0, swing: 'left', flip: false, color: '#92400e' },
          { id: 'fo_d_office', wallId: 'fw_v1', kind: 'door', offset: 0.42, width: 0.9, height: 2.1, sillHeight: 0, swing: 'right', flip: false, color: '#92400e' },
          { id: 'fo_d_kids', wallId: 'fw_h_right', kind: 'door', offset: 0.28, width: 0.9, height: 2.1, sillHeight: 0, swing: 'left', flip: false, color: '#92400e' },
          { id: 'fo_d_bath', wallId: 'fw_bath_v', kind: 'door', offset: 0.32, width: 0.82, height: 2.1, sillHeight: 0, swing: 'right', flip: false, color: '#92400e' },
          { id: 'fo_w_master_s', wallId: 'fw_s', kind: 'window', offset: 0.25, width: 2.4, height: 1.4, sillHeight: 0.85, swing: 'left', flip: false, color: '#38bdf8' },
          { id: 'fo_w_office_n', wallId: 'fw_n', kind: 'window', offset: 0.24, width: 2.2, height: 1.35, sillHeight: 0.9, swing: 'left', flip: false, color: '#38bdf8' },
          { id: 'fo_w_kids_n', wallId: 'fw_n', kind: 'window', offset: 0.76, width: 2.0, height: 1.35, sillHeight: 0.9, swing: 'left', flip: false, color: '#38bdf8' },
          { id: 'fo_w_bath_e', wallId: 'fw_e', kind: 'window', offset: 0.75, width: 1.1, height: 0.9, sillHeight: 1.35, swing: 'left', flip: false, color: '#38bdf8' },
        ],
        furniture: [
          { id: 'ff_bed_m', kind: 'bed', label: 'King Bed', x: -3.4, y: 2.7, width: 2.0, depth: 2.15, height: 0.6, rotation: 0, color: '#64748b' },
          { id: 'ff_ward_m', kind: 'wardrobe', label: 'Master Wardrobe', x: -5.45, y: 2.3, width: 0.65, depth: 2.4, height: 2.2, rotation: 0, color: '#78716c' },
          { id: 'ff_desk', kind: 'desk', label: 'Studio Desk', x: -3.2, y: -3.4, width: 1.8, depth: 0.8, height: 0.76, rotation: 0, color: '#92400e' },
          { id: 'ff_sofa_o', kind: 'sofa', label: 'Reading Sofa', x: -4.2, y: -0.9, width: 1.8, depth: 0.85, height: 0.8, rotation: 0, color: '#475569' },
          { id: 'ff_bed_k', kind: 'bed', label: 'Twin Bed', x: 4.2, y: -2.4, width: 1.3, depth: 2.0, height: 0.55, rotation: Math.PI / 2, color: '#38bdf8' },
          { id: 'ff_desk_k', kind: 'desk', label: 'Study Desk', x: 1.8, y: -3.6, width: 1.3, depth: 0.65, height: 0.75, rotation: 0, color: '#b45309' },
          { id: 'ff_tub', kind: 'bathtub', label: 'Master Tub', x: 5.25, y: 2.6, width: 0.85, depth: 1.8, height: 0.58, rotation: 0, color: '#f8fafc' },
          { id: 'ff_sink', kind: 'sink', label: 'Double Vanity', x: 4.5, y: 0.95, width: 1.3, depth: 0.52, height: 0.85, rotation: 0, color: '#e2e8f0' },
          { id: 'ff_toilet', kind: 'toilet', label: 'Toilet', x: 4.0, y: 3.9, width: 0.45, depth: 0.68, height: 0.78, rotation: Math.PI, color: '#f8fafc' },
        ],
      },
    ],
  };
}

export function createBlankHouse(name = 'New House Plan'): HouseProject {
  const now = new Date().toISOString();
  const id = `house_${Math.random().toString(36).slice(2, 10)}`;
  return {
    schemaVersion: 1,
    id,
    name,
    description: '',
    unit: 'm',
    createdAt: now,
    updatedAt: now,
    floors: [
      {
        id: 'floor_ground',
        name: 'Ground Floor',
        level: 0,
        elevation: 0,
        wallHeight: 2.8,
        slabThickness: 0.2,
        walls: [
          { id: 'w_n', x1: -5, y1: -4, x2: 5, y2: -4, thickness: 0.2, color: '#f1f5f9' },
          { id: 'w_e', x1: 5, y1: -4, x2: 5, y2: 4, thickness: 0.2, color: '#f1f5f9' },
          { id: 'w_s', x1: -5, y1: 4, x2: 5, y2: 4, thickness: 0.2, color: '#f1f5f9' },
          { id: 'w_w', x1: -5, y1: -4, x2: -5, y2: 4, thickness: 0.2, color: '#f1f5f9' },
        ],
        rooms: [
          {
            id: 'r_main',
            name: 'Main Space',
            category: 'living',
            points: [
              { x: -5, y: -4 },
              { x: 5, y: -4 },
              { x: 5, y: 4 },
              { x: -5, y: 4 },
            ],
            floorColor: '#dfd3c3',
            notes: '',
          },
        ],
        openings: [
          {
            id: 'o_entry',
            wallId: 'w_s',
            kind: 'door',
            offset: 0.5,
            width: 1.0,
            height: 2.15,
            sillHeight: 0,
            swing: 'left',
            flip: false,
            color: '#92400e',
          },
        ],
        furniture: [],
      },
    ],
  };
}
