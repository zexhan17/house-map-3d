export interface ShortcutsModalProps {
  onClose: () => void;
}

const SHORTCUT_GROUPS: Array<{ title: string; items: Array<[string, string]> }> = [
  {
    title: 'Editing Tools (Edit Mode)',
    items: [
      ['V', 'Select / Move tool'],
      ['W', 'Draw Wall tool (click to chain, Right-click/Esc to stop)'],
      ['B', 'Draw Room rectangle tool'],
      ['D', 'Insert Door on any wall'],
      ['N', 'Insert Window on any wall'],
      ['F', 'Place Furniture catalog item'],
      ['M', 'Measure distance tool'],
    ],
  },
  {
    title: 'Selection, Precision & History',
    items: [
      ['Ctrl/Cmd + Z', 'Undo (up to 100 steps)'],
      ['Ctrl/Cmd + Y', 'Redo (or Ctrl/Cmd + Shift + Z)'],
      ['Ctrl/Cmd + D', 'Duplicate selected wall, room, or furniture'],
      ['Arrow Keys', 'Nudge selected item by 0.25m (hold Shift for 0.05m)'],
      ['R', 'Rotate furniture by 45°'],
      ['Delete / Backspace', 'Delete selected element'],
      ['Space + Drag / Wheel', 'Pan & zoom 2D blueprint'],
    ],
  },
  {
    title: '3D View, Walkthrough & Tour',
    items: [
      ['Left Drag / Scroll', 'Orbit & zoom around the 3D house'],
      ['▶ Auto Tour', 'Guided floor-by-floor & room-by-room 3D showcase'],
      ['🚶 Walk + W/A/S/D', 'Walk through the house at eye level'],
      ['Explode', 'Separate multi-story floors vertically to inspect all levels'],
      ['Labels', 'Toggle floating clickable 3D room tags'],
      ['Roof', 'Smart roof (covers indoor rooms, keeps BBQ/patios open)'],
    ],
  },
];

export function ShortcutsModal({ onClose }: ShortcutsModalProps) {
  return (
    <div class="modal-backdrop" onClick={onClose}>
      <div class="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
        <div class="modal-header">
          <h2>⌨ Keyboard Shortcuts &amp; Quick Guide</h2>
          <button class="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div class="shortcuts-grid">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} class="shortcut-group">
              <div class="modal-section-title">{group.title}</div>
              {group.items.map(([key, desc]) => (
                <div key={key} class="shortcut-row">
                  <kbd class="kbd">{key}</kbd>
                  <span>{desc}</span>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div class="modal-footer-row">
          <button class="btn-primary" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
