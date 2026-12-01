# HouseMap 3D

A lightweight, **100% client-side** 2D & 3D interactive house floor plan editor and viewer built with **Preact + TypeScript + Three.js + Vite**. Zero backend required.

## Live Demo
Deployed via GitHub Pages: `https://zexhan17.github.io/house-map-3d/`

## Features
- **Edit & Read Modes**
  - **Edit Mode:** Draw walls (with grid & endpoint snapping), drag rectangular rooms, snap doors/windows/archways onto walls, place & rotate 14 furniture types, measure distances, multi-floor management, and Undo/Redo.
  - **Read Mode:** Clean interactive 2D + 3D explorer with searchable room directory, smooth camera fly-to, and room detail cards.
- **2D, 3D & Split Views**
  - Live 2D architectural blueprint canvas synced instantaneously with a real-time 3D Three.js model featuring real wall cutouts for doors & windows, translucent glass, cutaway walls, roof toggle, and Day/Dusk lighting.
- **Zero-Server Persistence**
  - Automatic saving to browser `localStorage` with a multi-project library.
  - Download editable `.housemap.json` files and re-upload (or drag-and-drop) anytime to resume editing.
- **2D & 3D Exports & Sharing**
  - **2D Blueprint PDF (`.pdf`):** Multi-page vector architectural floor plans with walls, door swings, windows, room areas, dimensions, scale bar, North arrow, and room schedule.
  - **3D Model (`.glb`):** Universal binary glTF 2.0 export viewable in Windows 3D Viewer, macOS Quick Look, Android/iOS, Blender, and web viewers.
  - **3D Snapshot (`.png`):** High-resolution capture of the current 3D view.
  - **Interactive Read-Only Link:** Encodes the compressed house plan right into the URL hash for instant zero-server sharing.

## Local Development
```bash
npm install
npm run dev
npm test
npm run build
```
