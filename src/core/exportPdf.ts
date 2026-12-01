import type { Floor, HouseProject, Opening, Wall } from '../types/house';
import {
  floorBounds,
  formatArea,
  formatLength,
  pointOnWall,
  polygonArea,
  polygonCentroid,
  totalFloorArea,
  wallAngle,
  wallLength,
} from './geometry';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [200, 210, 220];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function blendWithWhite(hex: string, alpha: number): [number, number, number] {
  const [r, g, b] = hexToRgb(hex);
  return [
    Math.round(255 * (1 - alpha) + r * alpha),
    Math.round(255 * (1 - alpha) + g * alpha),
    Math.round(255 * (1 - alpha) + b * alpha),
  ];
}

function slugifyFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'house-plan'
  );
}

/**
 * Generates a crisp multi-page architectural vector 2D floor plan PDF (A4 landscape).
 * Dynamically imports jsPDF on demand to keep initial app bundle tiny.
 */
export async function export2DBlueprintPdf(project: HouseProject): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 297;
  const pageH = 210;
  const margin = 12;
  const headerH = 18;
  const footerH = 14;
  const legendW = 54;

  const drawLeft = margin;
  const drawTop = margin + headerH;
  const drawW = pageW - margin * 2 - legendW - 6;
  const drawH = pageH - margin * 2 - headerH - footerH;

  const sortedFloors = [...project.floors].sort((a, b) => a.level - b.level);

  sortedFloors.forEach((floor, pageIdx) => {
    if (pageIdx > 0) doc.addPage();
    renderFloorPage(doc, project, floor, {
      pageIdx,
      totalPages: sortedFloors.length,
      pageW,
      pageH,
      margin,
      drawLeft,
      drawTop,
      drawW,
      drawH,
      legendX: drawLeft + drawW + 6,
      legendW,
    });
  });

  doc.save(`${slugifyFilename(project.name)}-2d-blueprint.pdf`);
}

function renderFloorPage(
  doc: import('jspdf').jsPDF,
  project: HouseProject,
  floor: Floor,
  layout: {
    pageIdx: number;
    totalPages: number;
    pageW: number;
    pageH: number;
    margin: number;
    drawLeft: number;
    drawTop: number;
    drawW: number;
    drawH: number;
    legendX: number;
    legendW: number;
  },
) {
  const { pageW, pageH, margin, drawLeft, drawTop, drawW, drawH, legendX, legendW } = layout;

  // Outer blueprint border
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.5);
  doc.rect(margin - 3, margin - 3, pageW - (margin - 3) * 2, pageH - (margin - 3) * 2);

  // Header bar
  doc.setFillColor(15, 23, 42);
  doc.rect(margin, margin, pageW - margin * 2, 14, 'F');
  doc.setTextColor(248, 250, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`${project.name} — ${floor.name}`, margin + 4, margin + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  const floorAreaText = formatArea(totalFloorArea(floor), project.unit);
  const wallHText = formatLength(floor.wallHeight, project.unit);
  doc.text(
    `Total Area: ${floorAreaText}   |   Ceiling Height: ${wallHText}   |   Level: ${floor.level}   |   Page ${layout.pageIdx + 1}/${layout.totalPages}`,
    margin + 4,
    margin + 11.8,
  );

  // Drawing frame
  doc.setFillColor(250, 252, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.rect(drawLeft, drawTop, drawW, drawH, 'FD');

  // Compute world-to-mm scale
  const b = floorBounds(floor);
  const padM = 1.6;
  const worldW = Math.max(4, b.maxX - b.minX + padM * 2);
  const worldH = Math.max(4, b.maxY - b.minY + padM * 2);
  const scale = Math.min(drawW / worldW, drawH / worldH); // mm per meter
  const worldCx = (b.minX + b.maxX) / 2;
  const worldCy = (b.minY + b.maxY) / 2;

  const toX = (wx: number) => drawLeft + drawW / 2 + (wx - worldCx) * scale;
  const toY = (wy: number) => drawTop + drawH / 2 + (wy - worldCy) * scale;

  // Subtle 1m grid inside drawing box
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.12);
  const minGridX = Math.ceil(worldCx - drawW / (2 * scale));
  const maxGridX = Math.floor(worldCx + drawW / (2 * scale));
  const minGridY = Math.ceil(worldCy - drawH / (2 * scale));
  const maxGridY = Math.floor(worldCy + drawH / (2 * scale));

  for (let gx = minGridX; gx <= maxGridX; gx++) {
    const px = toX(gx);
    if (px > drawLeft && px < drawLeft + drawW) doc.line(px, drawTop, px, drawTop + drawH);
  }
  for (let gy = minGridY; gy <= maxGridY; gy++) {
    const py = toY(gy);
    if (py > drawTop && py < drawTop + drawH) doc.line(drawLeft, py, drawLeft + drawW, py);
  }

  // 1. Rooms
  for (const room of floor.rooms) {
    if (room.points.length < 3) continue;
    const [r, g, bl] = blendWithWhite(room.floorColor, 0.35);
    doc.setFillColor(r, g, bl);
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.2);

    const startX = toX(room.points[0].x);
    const startY = toY(room.points[0].y);
    const segments: Array<[number, number]> = [];
    for (let i = 1; i < room.points.length; i++) {
      segments.push([
        toX(room.points[i].x) - toX(room.points[i - 1].x),
        toY(room.points[i].y) - toY(room.points[i - 1].y),
      ]);
    }
    doc.lines(segments, startX, startY, [1, 1], 'FD', true);
  }

  // 2. Furniture
  for (const item of floor.furniture) {
    const cx = toX(item.x);
    const cy = toY(item.y);
    const hw = (item.width / 2) * scale;
    const hd = (item.depth / 2) * scale;
    const cos = Math.cos(item.rotation);
    const sin = Math.sin(item.rotation);

    const [r, g, bl] = blendWithWhite(item.color, 0.45);
    doc.setFillColor(r, g, bl);
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.2);

    if (item.kind === 'plant') {
      doc.circle(cx, cy, Math.min(hw, hd), 'FD');
    } else {
      const corners: Array<[number, number]> = [
        [-hw, -hd],
        [hw, -hd],
        [hw, hd],
        [-hw, hd],
      ].map(([lx, ly]) => [cx + lx * cos - ly * sin, cy + lx * sin + ly * cos]);

      const segs: Array<[number, number]> = [];
      for (let i = 1; i < corners.length; i++) {
        segs.push([corners[i][0] - corners[i - 1][0], corners[i][1] - corners[i - 1][1]]);
      }
      doc.lines(segs, corners[0][0], corners[0][1], [1, 1], 'FD', true);
    }
  }

  // 3. Walls as true thickness polygons
  const wallMap = new Map<string, Wall>(floor.walls.map((w) => [w.id, w]));
  for (const wall of floor.walls) {
    const len = wallLength(wall);
    if (len < 0.05) continue;
    const ang = wallAngle(wall);
    const nx = -Math.sin(ang) * (wall.thickness / 2);
    const ny = Math.cos(ang) * (wall.thickness / 2);

    const pts = [
      [toX(wall.x1 + nx), toY(wall.y1 + ny)],
      [toX(wall.x2 + nx), toY(wall.y2 + ny)],
      [toX(wall.x2 - nx), toY(wall.y2 - ny)],
      [toX(wall.x1 - nx), toY(wall.y1 - ny)],
    ];

    doc.setFillColor(30, 41, 59);
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.2);
    const segs: Array<[number, number]> = [
      [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]],
      [pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]],
      [pts[3][0] - pts[2][0], pts[3][1] - pts[2][1]],
    ];
    doc.lines(segs, pts[0][0], pts[0][1], [1, 1], 'FD', true);

    // Wall length label for walls >= 1.5m
    if (len >= 1.5) {
      const mx = toX((wall.x1 + wall.x2) / 2 + nx * 2.8);
      const my = toY((wall.y1 + wall.y2) / 2 + ny * 2.8);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      doc.setTextColor(71, 85, 105);
      doc.text(formatLength(len, project.unit), mx, my, { align: 'center' });
    }
  }

  // 4. Openings
  for (const op of floor.openings) {
    const wall = wallMap.get(op.wallId);
    if (!wall) continue;
    drawPdfOpening(doc, op, wall, scale, toX, toY);
  }

  // 5. Room labels on top so they stay crisp & readable
  for (const room of floor.rooms) {
    const c = polygonCentroid(room.points);
    const cx = toX(c.x);
    const cy = toY(c.y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(15, 23, 42);
    doc.text(room.name, cx, cy - 0.8, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(71, 85, 105);
    doc.text(formatArea(polygonArea(room.points), project.unit), cx, cy + 2.4, { align: 'center' });
  }

  // 6. Right-hand Room Schedule / Legend Panel
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.rect(legendX, drawTop, legendW, drawH, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('ROOM SCHEDULE', legendX + 4, drawTop + 7);
  doc.setDrawColor(148, 163, 184);
  doc.line(legendX + 4, drawTop + 9, legendX + legendW - 4, drawTop + 9);

  let rowY = drawTop + 15;
  doc.setFontSize(7.5);
  for (const room of floor.rooms) {
    if (rowY > drawTop + drawH - 32) break;
    const [r, g, bl] = hexToRgb(room.floorColor);
    doc.setFillColor(r, g, bl);
    doc.setDrawColor(100, 116, 139);
    doc.rect(legendX + 4, rowY - 2.6, 3.2, 3.2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    const nameShort = room.name.length > 18 ? `${room.name.slice(0, 17)}…` : room.name;
    doc.text(nameShort, legendX + 9, rowY);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(formatArea(polygonArea(room.points), project.unit), legendX + legendW - 4, rowY, {
      align: 'right',
    });
    rowY += 6.2;
  }

  // Legend symbols & North arrow at bottom of sidebar
  const symY = drawTop + drawH - 25;
  doc.setDrawColor(203, 213, 225);
  doc.line(legendX + 4, symY - 3, legendX + legendW - 4, symY - 3);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text('SCALE & NORTH', legendX + 4, symY + 1.5);

  // Scale bar (2m or 5m)
  const barMeters = scale * 2 >= 18 ? 2 : 5;
  const barMm = barMeters * scale;
  const barX = legendX + 4;
  const barY = symY + 11;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.line(barX, barY, barX + Math.min(barMm, 30), barY);
  doc.line(barX, barY - 1.5, barX, barY + 1.5);
  doc.line(barX + Math.min(barMm, 30), barY - 1.5, barX + Math.min(barMm, 30), barY + 1.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.text(formatLength(barMeters, project.unit), barX, barY - 2.5);

  // North arrow
  const ncx = legendX + legendW - 10;
  const ncy = symY + 10;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.35);
  doc.circle(ncx, ncy, 5);
  doc.setFillColor(2, 132, 199);
  doc.triangle(ncx, ncy - 4, ncx + 1.8, ncy + 1, ncx - 1.8, ncy + 1, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.8);
  doc.text('N', ncx, ncy + 4, { align: 'center' });

  // Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  const dateStr = new Date().toLocaleDateString();
  doc.text(
    `Generated by HouseMap 3D (Client-Side)  •  ${dateStr}`,
    margin,
    pageH - margin + 2,
  );
  doc.text(
    `Walls: ${floor.walls.length}  |  Openings: ${floor.openings.length}  |  Furniture: ${floor.furniture.length}`,
    pageW - margin,
    pageH - margin + 2,
    { align: 'right' },
  );
}

function drawPdfOpening(
  doc: import('jspdf').jsPDF,
  op: Opening,
  wall: Wall,
  scale: number,
  toX: (x: number) => number,
  toY: (y: number) => number,
) {
  const len = wallLength(wall);
  if (len < 0.05) return;
  const ang = wallAngle(wall);
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  const nx = -sin;
  const ny = cos;
  const center = pointOnWall(wall, op.offset);
  const hw = Math.min(op.width, len * 0.9) / 2;
  const ht = wall.thickness / 2 + 0.03;

  const mapPt = (lx: number, ly: number): [number, number] => [
    toX(center.x + lx * cos + ly * nx),
    toY(center.y + lx * sin + ly * ny),
  ];

  // White-out wall gap
  const gapPts = [
    mapPt(-hw, -ht),
    mapPt(hw, -ht),
    mapPt(hw, ht),
    mapPt(-hw, ht),
  ];
  doc.setFillColor(250, 252, 255);
  doc.setDrawColor(250, 252, 255);
  doc.lines(
    [
      [gapPts[1][0] - gapPts[0][0], gapPts[1][1] - gapPts[0][1]],
      [gapPts[2][0] - gapPts[1][0], gapPts[2][1] - gapPts[1][1]],
      [gapPts[3][0] - gapPts[2][0], gapPts[3][1] - gapPts[2][1]],
    ],
    gapPts[0][0],
    gapPts[0][1],
    [1, 1],
    'F',
    true,
  );

  if (op.kind === 'window') {
    doc.setDrawColor(2, 132, 199);
    doc.setLineWidth(0.45);
    const a = mapPt(-hw, 0);
    const b = mapPt(hw, 0);
    doc.line(a[0], a[1], b[0], b[1]);
    doc.setLineWidth(0.2);
    const t1 = mapPt(-hw, -ht * 0.55);
    const t2 = mapPt(hw, -ht * 0.55);
    const b1 = mapPt(-hw, ht * 0.55);
    const b2 = mapPt(hw, ht * 0.55);
    doc.line(t1[0], t1[1], t2[0], t2[1]);
    doc.line(b1[0], b1[1], b2[0], b2[1]);
  } else if (op.kind === 'door') {
    const w = hw * 2;
    const dir = op.flip ? -1 : 1;
    const hingeLocalX = op.swing === 'left' ? -hw : hw;
    const hingePt = mapPt(hingeLocalX, 0);
    const tipPt = mapPt(hingeLocalX, dir * w);

    // Door leaf
    doc.setDrawColor(180, 83, 9);
    doc.setLineWidth(0.55);
    doc.line(hingePt[0], hingePt[1], tipPt[0], tipPt[1]);

    // Approximated quarter-circle swing arc using 10 crisp line segments
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.2);
    const startAngle = op.swing === 'left' ? 0 : Math.PI;
    const endAngle = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    const steps = 10;
    let prev = mapPt(hingeLocalX + Math.cos(startAngle) * w, Math.sin(startAngle) * w);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const a = startAngle + (endAngle - startAngle) * t;
      const cur = mapPt(hingeLocalX + Math.cos(a) * w, Math.sin(a) * w);
      doc.line(prev[0], prev[1], cur[0], cur[1]);
      prev = cur;
    }
  } else {
    // Archway
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.25);
    const a = mapPt(-hw, 0);
    const b = mapPt(hw, 0);
    doc.line(a[0], a[1], b[0], b[1]);
  }
  void scale;
}
