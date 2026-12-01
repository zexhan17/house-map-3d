import type { Floor, HouseProject } from '../types/house';
import {
  floorBounds,
  formatArea,
  formatLength,
  pointOnWall,
  polygonArea,
  polygonCentroid,
  wallAngle,
  wallLength,
} from './geometry';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'floor-plan'
  );
}

/**
 * Generates an infinite-resolution vector 2D architectural SVG string for a single floor.
 */
export function buildFloorSvg(project: HouseProject, floor: Floor): string {
  const b = floorBounds(floor);
  const pad = 1.6;
  const worldW = Math.max(4, b.maxX - b.minX + pad * 2);
  const worldH = Math.max(4, b.maxY - b.minY + pad * 2);
  const pxPerMeter = 60;
  const width = Math.round(worldW * pxPerMeter);
  const height = Math.round(worldH * pxPerMeter) + 64;
  const ox = (b.minX - pad) * pxPerMeter;
  const oy = (b.minY - pad) * pxPerMeter - 54;

  const tx = (x: number) => Number((x * pxPerMeter - ox).toFixed(2));
  const ty = (y: number) => Number((y * pxPerMeter - oy).toFixed(2));

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
  );
  parts.push(`<rect width="100%" height="100%" fill="#f8fafc"/>`);

  // Header bar
  parts.push(`<rect x="0" y="0" width="${width}" height="46" fill="#0f172a"/>`);
  parts.push(
    `<text x="18" y="29" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="16" font-weight="700">${escapeXml(project.name)} — ${escapeXml(floor.name)}</text>`,
  );

  // Rooms
  for (const room of floor.rooms) {
    if (room.points.length < 3) continue;
    const pts = room.points.map((p) => `${tx(p.x)},${ty(p.y)}`).join(' ');
    parts.push(
      `<polygon points="${pts}" fill="${escapeXml(room.floorColor)}" fill-opacity="0.48" stroke="#94a3b8" stroke-width="1"/>`,
    );
  }

  // Furniture
  for (const f of floor.furniture) {
    const cx = tx(f.x);
    const cy = ty(f.y);
    const fw = Number((f.width * pxPerMeter).toFixed(2));
    const fd = Number((f.depth * pxPerMeter).toFixed(2));
    const deg = Number(((f.rotation * 180) / Math.PI).toFixed(2));
    if (f.kind === 'plant') {
      const r = Math.min(fw, fd) / 2;
      parts.push(
        `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(2)}" fill="${escapeXml(f.color)}" fill-opacity="0.72" stroke="#1e293b" stroke-width="1"/>`,
      );
    } else {
      parts.push(
        `<rect x="${(-fw / 2).toFixed(2)}" y="${(-fd / 2).toFixed(2)}" width="${fw}" height="${fd}" transform="translate(${cx} ${cy}) rotate(${deg})" fill="${escapeXml(f.color)}" fill-opacity="0.7" stroke="#334155" stroke-width="1"/>`,
      );
    }
  }

  // Walls
  const wallMap = new Map(floor.walls.map((w) => [w.id, w]));
  for (const w of floor.walls) {
    const sw = Math.max(3, Number((w.thickness * pxPerMeter).toFixed(2)));
    parts.push(
      `<line x1="${tx(w.x1)}" y1="${ty(w.y1)}" x2="${tx(w.x2)}" y2="${ty(w.y2)}" stroke="#1e293b" stroke-width="${sw}" stroke-linecap="square"/>`,
    );
    const len = wallLength(w);
    if (len >= 1.6) {
      const mx = tx((w.x1 + w.x2) / 2);
      const my = ty((w.y1 + w.y2) / 2) - 8;
      parts.push(
        `<text x="${mx}" y="${my}" text-anchor="middle" fill="#475569" font-family="ui-monospace, monospace" font-size="10">${escapeXml(formatLength(len, project.unit))}</text>`,
      );
    }
  }

  // Openings
  for (const op of floor.openings) {
    const w = wallMap.get(op.wallId);
    if (!w) continue;
    const c = pointOnWall(w, op.offset);
    const deg = Number(((wallAngle(w) * 180) / Math.PI).toFixed(2));
    const ow = Number((Math.min(op.width, wallLength(w) * 0.92) * pxPerMeter).toFixed(2));
    const ot = Math.max(4, Number((w.thickness * pxPerMeter + 2).toFixed(2)));
    const cx = tx(c.x);
    const cy = ty(c.y);

    parts.push(`<g transform="translate(${cx} ${cy}) rotate(${deg})">`);
    parts.push(`<rect x="${(-ow / 2).toFixed(2)}" y="${(-ot / 2).toFixed(2)}" width="${ow}" height="${ot}" fill="#f8fafc"/>`);
    if (op.kind === 'window') {
      parts.push(`<line x1="${(-ow / 2).toFixed(2)}" y1="0" x2="${(ow / 2).toFixed(2)}" y2="0" stroke="#0284c7" stroke-width="3"/>`);
    } else if (op.kind === 'door') {
      const dir = op.flip ? -1 : 1;
      const hx = op.swing === 'left' ? -ow / 2 : ow / 2;
      parts.push(`<line x1="${hx.toFixed(2)}" y1="0" x2="${hx.toFixed(2)}" y2="${(dir * ow).toFixed(2)}" stroke="#b45309" stroke-width="3"/>`);
    }
    parts.push(`</g>`);
  }

  // Room Labels
  for (const room of floor.rooms) {
    const c = polygonCentroid(room.points);
    const cx = tx(c.x);
    const cy = ty(c.y);
    parts.push(
      `<text x="${cx}" y="${(cy - 4).toFixed(2)}" text-anchor="middle" fill="#0f172a" font-family="system-ui, sans-serif" font-size="12" font-weight="700">${escapeXml(room.name)}</text>`,
    );
    parts.push(
      `<text x="${cx}" y="${(cy + 11).toFixed(2)}" text-anchor="middle" fill="#475569" font-family="ui-monospace, monospace" font-size="10">${escapeXml(formatArea(polygonArea(room.points), project.unit))}</text>`,
    );
  }

  parts.push(`</svg>`);
  return parts.join('\n');
}

export function downloadFloorSvg(project: HouseProject, floor: Floor): void {
  const svg = buildFloorSvg(project, floor);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugify(project.name)}-${slugify(floor.name)}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
