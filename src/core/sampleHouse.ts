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

/**
 * 5 Marla Pakistani House Map (25 ft × 45 ft = 7.62 m × 13.72 m, 3 Floors)
 * - Ground Floor: Car Porch/Garage, Unified Sitting & Dining Hall, Spacious Kitchen + Pantry,
 *   1 Ground Bedroom, Public Guest Washroom, and Staircase Lobby.
 * - First Floor: 4 Bedrooms paired with 2 Jack-and-Jill Shared Bathrooms,
 *   Central Living Lounge with Fridge, and aligned Staircase to 2nd Floor.
 * - Second Floor: Clean non-zigzag layout with large Front Open BBQ Party Roof (sofas + BBQ grill + table),
 *   straight middle covered block (1 Bedroom + Washroom + Stair Mumty + BBQ Pantry),
 *   and small straight Back Open Terrace on the other side.
 */
export function createPakistani5MarlaHouse(): HouseProject {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    id: 'sample_5marla_pk',
    name: '5 Marla Pakistani House (25×45 ft)',
    description:
      '3-story 5 Marla (25×45 ft) Pakistani residence: ground car porch, sitting+dining hall, spacious kitchen, guest bath & bedroom; 4 first-floor bedrooms with 2 shared Jack-and-Jill baths & living room with fridge; straight non-zigzag rooftop with penthouse room, washroom, back terrace & front BBQ party deck.',
    unit: 'ft',
    createdAt: now,
    updatedAt: now,
    floors: [
      /* ==================== FLOOR 0: GROUND FLOOR ==================== */
      {
        id: 'pk_floor_ground',
        name: 'Ground Floor',
        level: 0,
        elevation: 0,
        wallHeight: 3.1,
        slabThickness: 0.22,
        walls: [
          // Exterior perimeter (25ft x 45ft => x in [-3.81, 3.81], y in [-6.86, 6.86])
          { id: 'p0_n', x1: -3.81, y1: -6.86, x2: 3.81, y2: -6.86, thickness: 0.22, color: '#f8fafc' },
          { id: 'p0_w', x1: -3.81, y1: -6.86, x2: -3.81, y2: 6.86, thickness: 0.22, color: '#f8fafc' },
          { id: 'p0_e', x1: 3.81, y1: -6.86, x2: 3.81, y2: 6.86, thickness: 0.22, color: '#f8fafc' },
          { id: 'p0_s_left', x1: -3.81, y1: 6.86, x2: 0.3, y2: 6.86, thickness: 0.22, color: '#f8fafc' },
          { id: 'p0_s_gate', x1: 0.3, y1: 6.86, x2: 3.81, y2: 6.86, thickness: 0.22, color: '#e2e8f0' },

          // Main north-south spine wall (x = 0.3)
          { id: 'p0_v_top', x1: 0.3, y1: -6.86, x2: 0.3, y2: -1.4, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p0_v_mid', x1: 0.3, y1: -1.4, x2: 0.3, y2: 2.1, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p0_v_bot', x1: 0.3, y1: 2.1, x2: 0.3, y2: 6.86, thickness: 0.16, color: '#e2e8f0' },

          // Horizontal partitions
          { id: 'p0_h_back_l', x1: -3.81, y1: -1.4, x2: 0.3, y2: -1.4, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p0_h_back_r', x1: 0.3, y1: -1.4, x2: 2.2, y2: -1.4, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p0_h_pantry_top', x1: 2.2, y1: -1.4, x2: 3.81, y2: -1.4, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p0_h_porch', x1: 0.3, y1: 2.1, x2: 3.81, y2: 2.1, thickness: 0.18, color: '#e2e8f0' },

          // Stair lobby vs Pantry & Public Guest Washroom
          { id: 'p0_v_bath', x1: 2.2, y1: -1.4, x2: 2.2, y2: 2.1, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p0_h_bath_div', x1: 2.2, y1: 0.1, x2: 3.81, y2: 0.1, thickness: 0.14, color: '#e2e8f0' },
        ],
        rooms: [
          {
            id: 'p0r_living',
            name: 'Sitting & Dining Hall',
            category: 'living',
            points: [
              { x: -3.81, y: -1.4 },
              { x: 0.3, y: -1.4 },
              { x: 0.3, y: 6.86 },
              { x: -3.81, y: 6.86 },
            ],
            floorColor: '#dfd3c3',
            notes: 'Combined drawing/sitting lounge at front and formal 6-seater dining area near the kitchen.',
          },
          {
            id: 'p0r_garage',
            name: 'Car Porch / Garage',
            category: 'garage',
            points: [
              { x: 0.3, y: 2.1 },
              { x: 3.81, y: 2.1 },
              { x: 3.81, y: 6.86 },
              { x: 0.3, y: 6.86 },
            ],
            floorColor: '#94a3b8',
            notes: 'Covered front car porch (11.5×15.6 ft) with direct entry door into the stair lobby.',
          },
          {
            id: 'p0r_stairs',
            name: 'Stair Lobby',
            category: 'hallway',
            points: [
              { x: 0.3, y: -1.4 },
              { x: 2.2, y: -1.4 },
              { x: 2.2, y: 2.1 },
              { x: 0.3, y: 2.1 },
            ],
            floorColor: '#e2d9c8',
            notes: 'Central lobby connecting garage, sitting/dining, guest washroom, kitchen, and stairs to 1st floor.',
          },
          {
            id: 'p0r_guest_bath',
            name: 'Public Guest Washroom',
            category: 'bathroom',
            points: [
              { x: 2.2, y: 0.1 },
              { x: 3.81, y: 0.1 },
              { x: 3.81, y: 2.1 },
              { x: 2.2, y: 2.1 },
            ],
            floorColor: '#bae6fd',
            notes: 'Convenient public powder/washroom off the stair lobby for guests.',
          },
          {
            id: 'p0r_pantry',
            name: 'Kitchen Pantry',
            category: 'storage',
            points: [
              { x: 2.2, y: -1.4 },
              { x: 3.81, y: -1.4 },
              { x: 3.81, y: 0.1 },
              { x: 2.2, y: 0.1 },
            ],
            floorColor: '#cbd5e1',
            notes: 'Walk-in dry pantry and utility store directly attached to the kitchen.',
          },
          {
            id: 'p0r_kitchen',
            name: 'Spacious Kitchen',
            category: 'kitchen',
            points: [
              { x: 0.3, y: -6.86 },
              { x: 3.81, y: -6.86 },
              { x: 3.81, y: -1.4 },
              { x: 0.3, y: -1.4 },
            ],
            floorColor: '#d1d5db',
            notes: 'Extra-spacious 11.5×18 ft Pakistani kitchen with long counters, prep island, fridge, and attached pantry.',
          },
          {
            id: 'p0r_bed',
            name: 'Ground Bedroom',
            category: 'bedroom',
            points: [
              { x: -3.81, y: -6.86 },
              { x: 0.3, y: -6.86 },
              { x: 0.3, y: -1.4 },
              { x: -3.81, y: -1.4 },
            ],
            floorColor: '#e7dfd5',
            notes: 'Generous 13.5×18 ft ground-floor bedroom with king bed, full wardrobe, and quiet back window.',
          },
        ],
        openings: [
          // Main car porch gate opening
          { id: 'p0o_gate', wallId: 'p0_s_gate', kind: 'arch', offset: 0.5, width: 2.9, height: 2.45, sillHeight: 0, swing: 'left', flip: false, color: '#334155' },
          // Front sitting room panoramic window
          { id: 'p0o_win_front', wallId: 'p0_s_left', kind: 'window', offset: 0.5, width: 2.4, height: 1.5, sillHeight: 0.75, swing: 'left', flip: false, color: '#38bdf8' },
          // Main entry door from garage into stair lobby
          { id: 'p0o_entry', wallId: 'p0_h_porch', kind: 'door', offset: 0.28, width: 1.05, height: 2.2, sillHeight: 0, swing: 'left', flip: true, color: '#78350f' },
          // Wide archway between Sitting & Dining Hall and Stair Lobby
          { id: 'p0o_arch_hall', wallId: 'p0_v_mid', kind: 'arch', offset: 0.5, width: 2.1, height: 2.4, sillHeight: 0, swing: 'left', flip: false, color: '#94a3b8' },
          // Guest washroom door from Stair Lobby
          { id: 'p0o_bath_door', wallId: 'p0_v_bath', kind: 'door', offset: 0.72, width: 0.82, height: 2.1, sillHeight: 0, swing: 'right', flip: false, color: '#92400e' },
          // Wide kitchen entrance from Stair Lobby
          { id: 'p0o_kit_door', wallId: 'p0_h_back_r', kind: 'arch', offset: 0.5, width: 1.25, height: 2.3, sillHeight: 0, swing: 'left', flip: false, color: '#94a3b8' },
          // Pantry door from Kitchen
          { id: 'p0o_pantry_door', wallId: 'p0_h_pantry_top', kind: 'door', offset: 0.5, width: 0.85, height: 2.1, sillHeight: 0, swing: 'left', flip: false, color: '#92400e' },
          // Ground bedroom door from Sitting & Dining Hall
          { id: 'p0o_bed_door', wallId: 'p0_h_back_l', kind: 'door', offset: 0.82, width: 0.95, height: 2.15, sillHeight: 0, swing: 'right', flip: true, color: '#92400e' },
          // Back windows (Bedroom + Kitchen)
          { id: 'p0o_win_bed', wallId: 'p0_n', kind: 'window', offset: 0.26, width: 2.0, height: 1.4, sillHeight: 0.85, swing: 'left', flip: false, color: '#38bdf8' },
          { id: 'p0o_win_kit', wallId: 'p0_n', kind: 'window', offset: 0.78, width: 2.0, height: 1.25, sillHeight: 1.05, swing: 'left', flip: false, color: '#38bdf8' },
        ],
        furniture: [
          // Car in Porch
          { id: 'p0f_car', kind: 'car', label: 'Family Sedan', x: 2.05, y: 4.5, width: 1.85, depth: 4.2, height: 1.45, rotation: 0, color: '#3b82f6' },

          // Sitting & Dining Hall (Front Sitting + Back Dining together)
          { id: 'p0f_sofa1', kind: 'sofa', label: '3-Seater Sofa', x: -1.85, y: 5.75, width: 2.4, depth: 0.9, height: 0.82, rotation: Math.PI, color: '#475569' },
          { id: 'p0f_sofa2', kind: 'sofa', label: 'Lounge Sofa', x: -3.15, y: 3.7, width: 2.1, depth: 0.88, height: 0.82, rotation: Math.PI / 2, color: '#475569' },
          { id: 'p0f_tv', kind: 'tv_unit', label: 'Media Wall', x: -0.1, y: 3.7, width: 1.8, depth: 0.45, height: 0.55, rotation: -Math.PI / 2, color: '#1e293b' },
          { id: 'p0f_dining', kind: 'table', label: '6-Seater Dining Table', x: -1.8, y: 0.4, width: 2.1, depth: 1.05, height: 0.76, rotation: 0, color: '#92400e' },
          { id: 'p0f_plant', kind: 'plant', label: 'Corner Palm', x: -3.3, y: 6.25, width: 0.55, depth: 0.55, height: 1.45, rotation: 0, color: '#16a34a' },

          // Staircase to 1st Floor (U-Shaped Dog-Leg Stairs!)
          { id: 'p0f_stairs', kind: 'stairs_u', label: 'U-Shaped Stairs to 1st Floor', x: 1.25, y: 0.35, width: 1.68, depth: 2.8, height: 3.1, rotation: 0, color: '#a8a29e' },

          // Public Guest Washroom
          { id: 'p0f_g_sink', kind: 'sink', label: 'Guest Vanity', x: 3.1, y: 0.48, width: 0.85, depth: 0.48, height: 0.85, rotation: 0, color: '#e2e8f0' },
          { id: 'p0f_g_toilet', kind: 'toilet', label: 'WC', x: 3.2, y: 1.65, width: 0.44, depth: 0.66, height: 0.78, rotation: Math.PI, color: '#f8fafc' },

          // Spacious Kitchen (plenty of workspace!)
          { id: 'p0f_k_north', kind: 'kitchen_counter', label: 'Main Cooking Counter', x: 2.1, y: -6.38, width: 3.1, depth: 0.68, height: 0.9, rotation: 0, color: '#f1f5f9' },
          { id: 'p0f_k_east', kind: 'kitchen_counter', label: 'Prep & Sink Counter', x: 3.35, y: -3.7, width: 3.2, depth: 0.65, height: 0.9, rotation: Math.PI / 2, color: '#f1f5f9' },
          { id: 'p0f_k_island', kind: 'kitchen_counter', label: 'Center Island', x: 1.65, y: -3.9, width: 1.65, depth: 0.9, height: 0.9, rotation: 0, color: '#cbd5e1' },
          { id: 'p0f_k_fridge', kind: 'fridge', label: 'Double-Door Fridge', x: 0.82, y: -5.3, width: 0.82, depth: 0.76, height: 1.85, rotation: Math.PI / 2, color: '#cbd5e1' },

          // Ground Bedroom
          { id: 'p0f_bed', kind: 'bed', label: 'King Bed', x: -1.85, y: -4.4, width: 2.0, depth: 2.15, height: 0.6, rotation: 0, color: '#64748b' },
          { id: 'p0f_ward', kind: 'wardrobe', label: 'Full Wardrobe', x: -3.35, y: -4.1, width: 0.65, depth: 2.4, height: 2.25, rotation: 0, color: '#78716c' },
          { id: 'p0f_chair', kind: 'chair', label: 'Reading Chair', x: -0.5, y: -5.7, width: 0.8, depth: 0.8, height: 0.82, rotation: -Math.PI / 4, color: '#b45309' },
        ],
      },

      /* ==================== FLOOR 1: FIRST FLOOR (4 ROOMS + 2 SHARED BATHS + LIVING W/ FRIDGE) ==================== */
      {
        id: 'pk_floor_first',
        name: 'First Floor',
        level: 1,
        elevation: 3.32,
        wallHeight: 3.0,
        slabThickness: 0.2,
        walls: [
          // Exterior perimeter (25ft x 45ft)
          { id: 'p1_n', x1: -3.81, y1: -6.86, x2: 3.81, y2: -6.86, thickness: 0.2, color: '#f8fafc' },
          { id: 'p1_w', x1: -3.81, y1: -6.86, x2: -3.81, y2: 6.86, thickness: 0.2, color: '#f8fafc' },
          { id: 'p1_e', x1: 3.81, y1: -6.86, x2: 3.81, y2: 6.86, thickness: 0.2, color: '#f8fafc' },
          { id: 'p1_s', x1: -3.81, y1: 6.86, x2: 3.81, y2: 6.86, thickness: 0.2, color: '#f8fafc' },

          // Front Band (Y = 2.1 .. 6.86): Room 1 | Front Shared Bath | Room 2
          { id: 'p1_h_f_l', x1: -3.81, y1: 2.1, x2: -0.7, y2: 2.1, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p1_h_f_r', x1: 0.7, y1: 2.1, x2: 3.81, y2: 2.1, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p1_v_fb_l', x1: -0.7, y1: 2.1, x2: -0.7, y2: 6.86, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p1_v_fb_r', x1: 0.7, y1: 2.1, x2: 0.7, y2: 6.86, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p1_h_fb_in', x1: -0.7, y1: 3.8, x2: 0.7, y2: 3.8, thickness: 0.14, color: '#e2e8f0' },

          // Middle Band (Y = -2.1 .. 2.1): Living Lounge (w/ Fridge) | Stair Landing | Utility Nook
          { id: 'p1_v_mid_1', x1: 0.3, y1: -2.1, x2: 0.3, y2: 2.1, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p1_v_mid_2', x1: 2.2, y1: -2.1, x2: 2.2, y2: 2.1, thickness: 0.14, color: '#e2e8f0' },

          // Back Band (Y = -6.86 .. -2.1): Room 3 | Back Shared Bath | Room 4
          { id: 'p1_h_b_l', x1: -3.81, y1: -2.1, x2: -0.7, y2: -2.1, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p1_h_b_r', x1: 0.7, y1: -2.1, x2: 3.81, y2: -2.1, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p1_v_bb_l', x1: -0.7, y1: -6.86, x2: -0.7, y2: -2.1, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p1_v_bb_r', x1: 0.7, y1: -6.86, x2: 0.7, y2: -2.1, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p1_h_bb_in', x1: -0.7, y1: -3.8, x2: 0.7, y2: -3.8, thickness: 0.14, color: '#e2e8f0' },
        ],
        rooms: [
          {
            id: 'p1r_bed1',
            name: 'Bedroom 1 (Front-Left)',
            category: 'bedroom',
            points: [
              { x: -3.81, y: 2.1 },
              { x: -0.7, y: 2.1 },
              { x: -0.7, y: 6.86 },
              { x: -3.81, y: 6.86 },
            ],
            floorColor: '#dfd3c3',
            notes: 'Front-left bedroom (10.2×15.6 ft) with direct door into the shared Jack-and-Jill front bathroom.',
          },
          {
            id: 'p1r_bath_f',
            name: 'Front Shared Bath (R1 & R2)',
            category: 'bathroom',
            points: [
              { x: -0.7, y: 3.8 },
              { x: 0.7, y: 3.8 },
              { x: 0.7, y: 6.86 },
              { x: -0.7, y: 6.86 },
            ],
            floorColor: '#bae6fd',
            notes: 'Jack-and-Jill attached bathroom shared directly by Bedroom 1 and Bedroom 2.',
          },
          {
            id: 'p1r_bed2',
            name: 'Bedroom 2 (Front-Right)',
            category: 'bedroom',
            points: [
              { x: 0.7, y: 2.1 },
              { x: 3.81, y: 2.1 },
              { x: 3.81, y: 6.86 },
              { x: 0.7, y: 6.86 },
            ],
            floorColor: '#e7dfd5',
            notes: 'Front-right bedroom (10.2×15.6 ft) attached to the shared front bathroom.',
          },
          {
            id: 'p1r_living',
            name: '1st Floor Living Lounge',
            category: 'living',
            points: [
              { x: -3.81, y: -2.1 },
              { x: 0.3, y: -2.1 },
              { x: 0.3, y: 2.1 },
              { x: -3.81, y: 2.1 },
            ],
            floorColor: '#d6c3a5',
            notes: 'Cozy family TV lounge with sofa, media console, and refrigerator for upstairs convenience.',
          },
          {
            id: 'p1r_alcove_f',
            name: 'Front Refreshment Bay',
            category: 'hallway',
            points: [
              { x: -0.7, y: 2.1 },
              { x: 0.7, y: 2.1 },
              { x: 0.7, y: 3.8 },
              { x: -0.7, y: 3.8 },
            ],
            floorColor: '#d6c3a5',
            notes: 'Open alcove beside the lounge housing the upstairs fridge & tea bar.',
          },
          {
            id: 'p1r_alcove_b',
            name: 'Back Linen Store',
            category: 'storage',
            points: [
              { x: -0.7, y: -3.8 },
              { x: 0.7, y: -3.8 },
              { x: 0.7, y: -2.1 },
              { x: -0.7, y: -2.1 },
            ],
            floorColor: '#cbd5e1',
            notes: 'Built-in hallway linen & storage alcove.',
          },
          {
            id: 'p1r_stairs',
            name: 'Stair Landing (to 2nd Floor)',
            category: 'hallway',
            points: [
              { x: 0.3, y: -2.1 },
              { x: 2.2, y: -2.1 },
              { x: 2.2, y: 2.1 },
              { x: 0.3, y: 2.1 },
            ],
            floorColor: '#e2d9c8',
            notes: 'Aligned staircase ascending from Ground Floor up to the 2nd Floor & BBQ Roof.',
          },
          {
            id: 'p1r_nook',
            name: 'Study / Utility Nook',
            category: 'office',
            points: [
              { x: 2.2, y: -2.1 },
              { x: 3.81, y: -2.1 },
              { x: 3.81, y: 2.1 },
              { x: 2.2, y: 2.1 },
            ],
            floorColor: '#d6d3d1',
            notes: 'Quiet desk/prayer/ironing nook opening off the central stair landing.',
          },
          {
            id: 'p1r_bed3',
            name: 'Bedroom 3 (Back-Left)',
            category: 'bedroom',
            points: [
              { x: -3.81, y: -6.86 },
              { x: -0.7, y: -6.86 },
              { x: -0.7, y: -2.1 },
              { x: -3.81, y: -2.1 },
            ],
            floorColor: '#dfd3c3',
            notes: 'Back-left bedroom (10.2×15.6 ft) with direct access to the shared back bathroom.',
          },
          {
            id: 'p1r_bath_b',
            name: 'Back Shared Bath (R3 & R4)',
            category: 'bathroom',
            points: [
              { x: -0.7, y: -6.86 },
              { x: 0.7, y: -6.86 },
              { x: 0.7, y: -3.8 },
              { x: -0.7, y: -3.8 },
            ],
            floorColor: '#bae6fd',
            notes: 'Jack-and-Jill attached bathroom shared directly by Bedroom 3 and Bedroom 4.',
          },
          {
            id: 'p1r_bed4',
            name: 'Bedroom 4 (Back-Right)',
            category: 'bedroom',
            points: [
              { x: 0.7, y: -6.86 },
              { x: 3.81, y: -6.86 },
              { x: 3.81, y: -2.1 },
              { x: 0.7, y: -2.1 },
            ],
            floorColor: '#e7dfd5',
            notes: 'Back-right 4th bedroom (10.2×15.6 ft) attached to the shared back bathroom.',
          },
        ],
        openings: [
          // Bedroom entry doors
          { id: 'p1o_d_b1', wallId: 'p1_h_f_l', kind: 'door', offset: 0.76, width: 0.88, height: 2.1, sillHeight: 0, swing: 'left', flip: false, color: '#92400e' },
          { id: 'p1o_d_b2', wallId: 'p1_h_f_r', kind: 'door', offset: 0.24, width: 0.88, height: 2.1, sillHeight: 0, swing: 'right', flip: false, color: '#92400e' },
          { id: 'p1o_d_b3', wallId: 'p1_h_b_l', kind: 'door', offset: 0.76, width: 0.88, height: 2.1, sillHeight: 0, swing: 'left', flip: true, color: '#92400e' },
          { id: 'p1o_d_b4', wallId: 'p1_h_b_r', kind: 'door', offset: 0.24, width: 0.88, height: 2.1, sillHeight: 0, swing: 'right', flip: true, color: '#92400e' },

          // Shared Jack-and-Jill bathroom doors (2 doors per bathroom!)
          { id: 'p1o_fb_1', wallId: 'p1_v_fb_l', kind: 'door', offset: 0.62, width: 0.78, height: 2.05, sillHeight: 0, swing: 'left', flip: false, color: '#92400e' },
          { id: 'p1o_fb_2', wallId: 'p1_v_fb_r', kind: 'door', offset: 0.62, width: 0.78, height: 2.05, sillHeight: 0, swing: 'right', flip: true, color: '#92400e' },
          { id: 'p1o_bb_1', wallId: 'p1_v_bb_l', kind: 'door', offset: 0.38, width: 0.78, height: 2.05, sillHeight: 0, swing: 'right', flip: false, color: '#92400e' },
          { id: 'p1o_bb_2', wallId: 'p1_v_bb_r', kind: 'door', offset: 0.38, width: 0.78, height: 2.05, sillHeight: 0, swing: 'left', flip: true, color: '#92400e' },

          // Wide archways between Living Lounge, Stair Landing, and Study Nook
          { id: 'p1o_arch_liv', wallId: 'p1_v_mid_1', kind: 'arch', offset: 0.5, width: 2.2, height: 2.35, sillHeight: 0, swing: 'left', flip: false, color: '#94a3b8' },
          { id: 'p1o_arch_nook', wallId: 'p1_v_mid_2', kind: 'arch', offset: 0.5, width: 1.6, height: 2.3, sillHeight: 0, swing: 'left', flip: false, color: '#94a3b8' },

          // Front & Back exterior windows
          { id: 'p1o_w_b1', wallId: 'p1_s', kind: 'window', offset: 0.2, width: 1.7, height: 1.4, sillHeight: 0.85, swing: 'left', flip: false, color: '#38bdf8' },
          { id: 'p1o_w_fb', wallId: 'p1_s', kind: 'window', offset: 0.5, width: 0.75, height: 0.75, sillHeight: 1.5, swing: 'left', flip: false, color: '#38bdf8' },
          { id: 'p1o_w_b2', wallId: 'p1_s', kind: 'window', offset: 0.8, width: 1.7, height: 1.4, sillHeight: 0.85, swing: 'left', flip: false, color: '#38bdf8' },
          { id: 'p1o_w_b3', wallId: 'p1_n', kind: 'window', offset: 0.2, width: 1.7, height: 1.4, sillHeight: 0.85, swing: 'left', flip: false, color: '#38bdf8' },
          { id: 'p1o_w_bb', wallId: 'p1_n', kind: 'window', offset: 0.5, width: 0.75, height: 0.75, sillHeight: 1.5, swing: 'left', flip: false, color: '#38bdf8' },
          { id: 'p1o_w_b4', wallId: 'p1_n', kind: 'window', offset: 0.8, width: 1.7, height: 1.4, sillHeight: 0.85, swing: 'left', flip: false, color: '#38bdf8' },
        ],
        furniture: [
          // Bedroom 1 (Front-Left)
          { id: 'p1f_bed1', kind: 'bed', label: 'Queen Bed 1', x: -2.4, y: 4.9, width: 1.65, depth: 2.05, height: 0.58, rotation: Math.PI, color: '#64748b' },
          { id: 'p1f_w1', kind: 'wardrobe', label: 'Wardrobe 1', x: -3.4, y: 3.1, width: 0.58, depth: 1.4, height: 2.1, rotation: 0, color: '#78716c' },

          // Front Shared Bath
          { id: 'p1f_fb_sink', kind: 'sink', label: 'Vanity Sink', x: 0.0, y: 4.18, width: 0.82, depth: 0.45, height: 0.85, rotation: 0, color: '#e2e8f0' },
          { id: 'p1f_fb_wc', kind: 'toilet', label: 'WC', x: 0.0, y: 6.35, width: 0.44, depth: 0.65, height: 0.78, rotation: Math.PI, color: '#f8fafc' },

          // Bedroom 2 (Front-Right)
          { id: 'p1f_bed2', kind: 'bed', label: 'Queen Bed 2', x: 2.4, y: 4.9, width: 1.65, depth: 2.05, height: 0.58, rotation: Math.PI, color: '#475569' },
          { id: 'p1f_w2', kind: 'wardrobe', label: 'Wardrobe 2', x: 3.4, y: 3.1, width: 0.58, depth: 1.4, height: 2.1, rotation: 0, color: '#78716c' },

          // Living Lounge + Upstairs Fridge!
          { id: 'p1f_sofa', kind: 'sofa', label: 'Lounge Sofa', x: -2.95, y: 0.0, width: 2.3, depth: 0.88, height: 0.82, rotation: Math.PI / 2, color: '#475569' },
          { id: 'p1f_tv', kind: 'tv_unit', label: 'TV Console', x: -0.25, y: 0.0, width: 1.7, depth: 0.42, height: 0.52, rotation: -Math.PI / 2, color: '#1e293b' },
          { id: 'p1f_fridge', kind: 'fridge', label: 'Lounge Fridge', x: -0.15, y: 3.2, width: 0.8, depth: 0.74, height: 1.82, rotation: Math.PI, color: '#cbd5e1' },

          // Stairs up to 2nd Floor (U-Shaped Dog-Leg Stairs!)
          { id: 'p1f_stairs', kind: 'stairs_u', label: 'U-Shaped Stairs to 2nd Floor', x: 1.25, y: 0.0, width: 1.68, depth: 2.8, height: 3.0, rotation: 0, color: '#a8a29e' },

          // Study / Utility Nook
          { id: 'p1f_desk', kind: 'desk', label: 'Study Desk', x: 3.15, y: 0.0, width: 1.4, depth: 0.65, height: 0.75, rotation: -Math.PI / 2, color: '#92400e' },

          // Bedroom 3 (Back-Left)
          { id: 'p1f_bed3', kind: 'bed', label: 'Queen Bed 3', x: -2.4, y: -4.9, width: 1.65, depth: 2.05, height: 0.58, rotation: 0, color: '#64748b' },
          { id: 'p1f_w3', kind: 'wardrobe', label: 'Wardrobe 3', x: -3.4, y: -3.1, width: 0.58, depth: 1.4, height: 2.1, rotation: 0, color: '#78716c' },

          // Back Shared Bath
          { id: 'p1f_bb_sink', kind: 'sink', label: 'Vanity Sink', x: 0.0, y: -4.18, width: 0.82, depth: 0.45, height: 0.85, rotation: Math.PI, color: '#e2e8f0' },
          { id: 'p1f_bb_wc', kind: 'toilet', label: 'WC', x: 0.0, y: -6.35, width: 0.44, depth: 0.65, height: 0.78, rotation: 0, color: '#f8fafc' },

          // Bedroom 4 (Back-Right)
          { id: 'p1f_bed4', kind: 'bed', label: 'Queen Bed 4', x: 2.4, y: -4.9, width: 1.65, depth: 2.05, height: 0.58, rotation: 0, color: '#38bdf8' },
          { id: 'p1f_w4', kind: 'wardrobe', label: 'Wardrobe 4', x: 3.4, y: -3.1, width: 0.58, depth: 1.4, height: 2.1, rotation: 0, color: '#78716c' },
        ],
      },

      /* ==================== FLOOR 2: SECOND FLOOR & STRAIGHT BBQ PARTY ROOF ==================== */
      {
        id: 'pk_floor_second',
        name: '2nd Floor & BBQ Roof',
        level: 2,
        elevation: 6.52,
        wallHeight: 2.9,
        slabThickness: 0.2,
        walls: [
          // --- FRONT OPEN PARTY ROOF PARAPETS (Y = 1.0 .. 6.86, low 1.05m straight walls, NO zig-zag!) ---
          { id: 'p2_par_f_w', x1: -3.81, y1: 1.0, x2: -3.81, y2: 6.86, thickness: 0.2, height: 1.05, color: '#e2e8f0' },
          { id: 'p2_par_f_s', x1: -3.81, y1: 6.86, x2: 3.81, y2: 6.86, thickness: 0.2, height: 1.05, color: '#e2e8f0' },
          { id: 'p2_par_f_e', x1: 3.81, y1: 1.0, x2: 3.81, y2: 6.86, thickness: 0.2, height: 1.05, color: '#e2e8f0' },

          // --- STRAIGHT COVERED BLOCK (Y = -4.4 .. 1.0, full 25ft width, ZERO zig-zag!) ---
          { id: 'p2_blk_s', x1: -3.81, y1: 1.0, x2: 3.81, y2: 1.0, thickness: 0.2, color: '#f8fafc' },
          { id: 'p2_blk_n', x1: -3.81, y1: -4.4, x2: 3.81, y2: -4.4, thickness: 0.2, color: '#f8fafc' },
          { id: 'p2_blk_w', x1: -3.81, y1: -4.4, x2: -3.81, y2: 1.0, thickness: 0.2, color: '#f8fafc' },
          { id: 'p2_blk_e', x1: 3.81, y1: -4.4, x2: 3.81, y2: 1.0, thickness: 0.2, color: '#f8fafc' },

          // Interior partitions inside straight covered block
          { id: 'p2_v_room', x1: 0.3, y1: -4.4, x2: 0.3, y2: 1.0, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p2_v_bath', x1: 2.2, y1: -4.4, x2: 2.2, y2: 1.0, thickness: 0.14, color: '#e2e8f0' },
          { id: 'p2_h_bath', x1: 2.2, y1: -1.4, x2: 3.81, y2: -1.4, thickness: 0.14, color: '#e2e8f0' },

          // --- SMALL BACK OPEN TERRACE PARAPETS (Y = -6.86 .. -4.4, straight 1.05m parapet) ---
          { id: 'p2_par_b_w', x1: -3.81, y1: -6.86, x2: -3.81, y2: -4.4, thickness: 0.2, height: 1.05, color: '#e2e8f0' },
          { id: 'p2_par_b_n', x1: -3.81, y1: -6.86, x2: 3.81, y2: -6.86, thickness: 0.2, height: 1.05, color: '#e2e8f0' },
          { id: 'p2_par_b_e', x1: 3.81, y1: -6.86, x2: 3.81, y2: -4.4, thickness: 0.2, height: 1.05, color: '#e2e8f0' },
        ],
        rooms: [
          {
            id: 'p2r_party_roof',
            name: 'Open BBQ & Party Roof',
            category: 'outdoor',
            points: [
              { x: -3.81, y: 1.0 },
              { x: 3.81, y: 1.0 },
              { x: 3.81, y: 6.86 },
              { x: -3.81, y: 6.86 },
            ],
            floorColor: '#a8a29e',
            notes: 'Straight 25×19 ft open rooftop party deck with outdoor lounge seating, party table, and brick BBQ grill station.',
          },
          {
            id: 'p2r_room',
            name: '2nd Floor Bedroom',
            category: 'bedroom',
            points: [
              { x: -3.81, y: -4.4 },
              { x: 0.3, y: -4.4 },
              { x: 0.3, y: 1.0 },
              { x: -3.81, y: 1.0 },
            ],
            floorColor: '#dfd3c3',
            notes: 'Spacious 13.5×17.7 ft penthouse bedroom with wide window facing the BBQ party roof.',
          },
          {
            id: 'p2r_mumty',
            name: 'Stair Mumty & Hall',
            category: 'hallway',
            points: [
              { x: 0.3, y: -4.4 },
              { x: 2.2, y: -4.4 },
              { x: 2.2, y: 1.0 },
              { x: 0.3, y: 1.0 },
            ],
            floorColor: '#e2d9c8',
            notes: 'Straight stair corridor connecting 1st floor stairs to the Front BBQ Roof, 2nd Floor Room, Washroom, and Back Terrace.',
          },
          {
            id: 'p2r_bath',
            name: '2nd Floor Washroom',
            category: 'bathroom',
            points: [
              { x: 2.2, y: -4.4 },
              { x: 3.81, y: -4.4 },
              { x: 3.81, y: -1.4 },
              { x: 2.2, y: -1.4 },
            ],
            floorColor: '#bae6fd',
            notes: 'Full rooftop bathroom serving the 2nd floor bedroom and party guests.',
          },
          {
            id: 'p2r_bbq_store',
            name: 'BBQ & Roof Store',
            category: 'storage',
            points: [
              { x: 2.2, y: -1.4 },
              { x: 3.81, y: -1.4 },
              { x: 3.81, y: 1.0 },
              { x: 2.2, y: 1.0 },
            ],
            floorColor: '#cbd5e1',
            notes: 'Dedicated storage room for BBQ gear, outdoor cushions, and serving dishes.',
          },
          {
            id: 'p2r_back_terrace',
            name: 'Back Utility Terrace',
            category: 'outdoor',
            points: [
              { x: -3.81, y: -6.86 },
              { x: 3.81, y: -6.86 },
              { x: 3.81, y: -4.4 },
              { x: -3.81, y: -4.4 },
            ],
            floorColor: '#9ca3af',
            notes: 'Clean straight 25×8 ft back open space on the opposite side for laundry, solar/water tank, or quiet seating.',
          },
        ],
        openings: [
          // Wide sliding/terrace door from Stair Mumty straight onto Front BBQ Party Roof
          { id: 'p2o_roof_door', wallId: 'p2_blk_s', kind: 'door', offset: 0.66, width: 1.25, height: 2.2, sillHeight: 0, swing: 'left', flip: false, color: '#334155' },
          // Store door directly accessible from Party Roof
          { id: 'p2o_store_door', wallId: 'p2_blk_s', kind: 'door', offset: 0.89, width: 0.85, height: 2.1, sillHeight: 0, swing: 'right', flip: true, color: '#78350f' },
          // Big terrace window on 2nd Floor Bedroom overlooking BBQ Roof
          { id: 'p2o_room_win_s', wallId: 'p2_blk_s', kind: 'window', offset: 0.27, width: 2.2, height: 1.45, sillHeight: 0.8, swing: 'left', flip: false, color: '#38bdf8' },
          // Back door from Stair Mumty onto Small Back Terrace
          { id: 'p2o_back_door', wallId: 'p2_blk_n', kind: 'door', offset: 0.66, width: 0.95, height: 2.15, sillHeight: 0, swing: 'left', flip: true, color: '#334155' },
          // Back windows for Room & Washroom
          { id: 'p2o_room_win_n', wallId: 'p2_blk_n', kind: 'window', offset: 0.27, width: 1.8, height: 1.35, sillHeight: 0.85, swing: 'left', flip: false, color: '#38bdf8' },
          { id: 'p2o_bath_win_n', wallId: 'p2_blk_n', kind: 'window', offset: 0.89, width: 0.8, height: 0.75, sillHeight: 1.45, swing: 'left', flip: false, color: '#38bdf8' },
          // Interior doors (Bedroom + Washroom off Mumty Hall)
          { id: 'p2o_d_room', wallId: 'p2_v_room', kind: 'door', offset: 0.72, width: 0.92, height: 2.15, sillHeight: 0, swing: 'right', flip: false, color: '#92400e' },
          { id: 'p2o_d_bath', wallId: 'p2_v_bath', kind: 'door', offset: 0.28, width: 0.82, height: 2.1, sillHeight: 0, swing: 'left', flip: false, color: '#92400e' },
        ],
        furniture: [
          // --- FRONT OPEN PARTY ROOF: BBQ SETUP + PARTY SEATING ---
          { id: 'p2f_bbq', kind: 'bbq_grill', label: 'Brick BBQ Station', x: 3.15, y: 3.2, width: 1.8, depth: 0.78, height: 1.05, rotation: -Math.PI / 2, color: '#9a3412' },
          { id: 'p2f_bbq_prep', kind: 'kitchen_counter', label: 'BBQ Prep & Drinks Bar', x: 3.18, y: 5.35, width: 1.8, depth: 0.65, height: 0.92, rotation: -Math.PI / 2, color: '#78716c' },
          { id: 'p2f_party_sofa1', kind: 'sofa', label: 'Party Lounge Sofa', x: -1.4, y: 6.1, width: 2.6, depth: 0.9, height: 0.8, rotation: Math.PI, color: '#475569' },
          { id: 'p2f_party_sofa2', kind: 'sofa', label: 'Side Lounge Sofa', x: -3.1, y: 3.9, width: 2.4, depth: 0.9, height: 0.8, rotation: Math.PI / 2, color: '#475569' },
          { id: 'p2f_party_table', kind: 'table', label: 'BBQ Party Table', x: -0.9, y: 3.9, width: 2.0, depth: 1.0, height: 0.75, rotation: 0, color: '#92400e' },
          { id: 'p2f_party_chair1', kind: 'chair', label: 'Patio Chair', x: 0.7, y: 5.5, width: 0.8, depth: 0.8, height: 0.8, rotation: -Math.PI * 0.75, color: '#b45309' },
          { id: 'p2f_plant1', kind: 'plant', label: 'Terrace Planter', x: -3.25, y: 6.25, width: 0.65, depth: 0.65, height: 1.5, rotation: 0, color: '#16a34a' },
          { id: 'p2f_plant2', kind: 'plant', label: 'Terrace Planter', x: 3.2, y: 6.3, width: 0.6, depth: 0.6, height: 1.4, rotation: 0, color: '#15803d' },
          { id: 'p2f_plant3', kind: 'plant', label: 'Corner Olive', x: -3.25, y: 1.65, width: 0.6, depth: 0.6, height: 1.45, rotation: 0, color: '#16a34a' },

          // --- 2ND FLOOR BEDROOM ---
          { id: 'p2f_bed', kind: 'bed', label: 'Queen Bed', x: -1.8, y: -2.0, width: 1.8, depth: 2.1, height: 0.58, rotation: 0, color: '#64748b' },
          { id: 'p2f_ward', kind: 'wardrobe', label: 'Wardrobe', x: -3.35, y: -1.8, width: 0.62, depth: 2.0, height: 2.15, rotation: 0, color: '#78716c' },
          { id: 'p2f_desk', kind: 'desk', label: 'Desk', x: -1.8, y: 0.35, width: 1.4, depth: 0.65, height: 0.75, rotation: Math.PI, color: '#92400e' },

          // --- 2ND FLOOR WASHROOM ---
          { id: 'p2f_tub', kind: 'bathtub', label: 'Shower / Tub', x: 3.25, y: -3.1, width: 0.8, depth: 1.7, height: 0.56, rotation: 0, color: '#f8fafc' },
          { id: 'p2f_sink', kind: 'sink', label: 'Vanity Sink', x: 2.7, y: -1.8, width: 0.8, depth: 0.46, height: 0.85, rotation: Math.PI, color: '#e2e8f0' },
          { id: 'p2f_wc', kind: 'toilet', label: 'WC', x: 2.6, y: -3.95, width: 0.44, depth: 0.66, height: 0.78, rotation: 0, color: '#f8fafc' },

          // --- BACK TERRACE ---
          { id: 'p2f_b_plant', kind: 'plant', label: 'Back Planter', x: -3.25, y: -6.25, width: 0.6, depth: 0.6, height: 1.3, rotation: 0, color: '#15803d' },
        ],
      },
    ],
  };
}
