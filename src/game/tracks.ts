import { TrackDefinition, TrackGeometry, Vec2 } from '../types';

export const RACE_WIDTH = 760;
export const RACE_HEIGHT = 720;
export const HUD_WIDTH = 200;
export const CANVAS_WIDTH = RACE_WIDTH + HUD_WIDTH; // 960
export const CANVAS_HEIGHT = RACE_HEIGHT; // 720

export const TRACK_DEFINITIONS: TrackDefinition[] = [
  {
    id: 'round1',
    roundNumber: 1,
    name: 'フォレストオーバル',
    theme: 'forest',
    surface: 'asphalt',
    grip: 0.92,
    clearRank: 3,
    laps: 10,
    trackWidth: 112,
    centerLine: [
      { x: 300, y: 155 },
      { x: 165, y: 165 },
      { x: 105, y: 255 },
      { x: 105, y: 470 },
      { x: 170, y: 590 },
      { x: 380, y: 615 },
      { x: 595, y: 580 },
      { x: 655, y: 455 },
      { x: 645, y: 255 },
      { x: 560, y: 160 },
      { x: 420, y: 155 },
    ],
    obstacles: [
      { type: 'tree', x: 250, y: 310, radius: 22 },
      { type: 'tree', x: 360, y: 290, radius: 25 },
      { type: 'tree', x: 470, y: 325, radius: 22 },
      { type: 'tree', x: 320, y: 425, radius: 24 },
      { type: 'tree', x: 440, y: 445, radius: 21 },
      { type: 'tireStack', x: 220, y: 470, radius: 16, color: '#f1c40f' },
      { type: 'tireStack', x: 525, y: 465, radius: 16, color: '#f1c40f' },
      { type: 'tireStack', x: 520, y: 250, radius: 15, color: '#f1c40f' },
      { type: 'tree', x: 48, y: 655, radius: 24 },
      { type: 'tree', x: 710, y: 655, radius: 24 },
      { type: 'tree', x: 705, y: 95, radius: 24 },
    ],
  },
  {
    id: 'round2',
    roundNumber: 2,
    name: '林道S字サーキット',
    theme: 's_curve',
    surface: 'asphalt',
    grip: 0.91,
    clearRank: 3,
    laps: 10,
    trackWidth: 96,
    centerLine: [
      { x: 330, y: 155 },
      { x: 165, y: 160 },
      { x: 100, y: 245 },
      { x: 120, y: 380 },
      { x: 100, y: 515 },
      { x: 170, y: 615 },
      { x: 350, y: 615 },
      { x: 560, y: 610 },
      { x: 655, y: 530 },
      { x: 625, y: 420 },
      { x: 455, y: 405 },
      { x: 435, y: 280 },
      { x: 605, y: 255 },
      { x: 650, y: 175 },
      { x: 510, y: 150 },
    ],
    obstacles: [
      { type: 'drum', x: 255, y: 300, radius: 13, color: '#e74c3c' },
      { type: 'drum', x: 285, y: 325, radius: 13, color: '#f1c40f' },
      { type: 'drum', x: 265, y: 355, radius: 13, color: '#2ecc71' },
      { type: 'tree', x: 240, y: 485, radius: 22 },
      { type: 'tree', x: 315, y: 495, radius: 20 },
      { type: 'drum', x: 530, y: 515, radius: 13, color: '#e74c3c' },
      { type: 'drum', x: 500, y: 525, radius: 13, color: '#f1c40f' },
      { type: 'tree', x: 705, y: 660, radius: 22 },
      { type: 'tree', x: 50, y: 660, radius: 22 },
    ],
  },
  {
    id: 'round3',
    roundNumber: 3,
    name: 'シーサイドプール',
    theme: 'seaside',
    surface: 'asphalt',
    grip: 0.90,
    clearRank: 3,
    laps: 10,
    trackWidth: 92,
    centerLine: [
      { x: 325, y: 155 },
      { x: 160, y: 165 },
      { x: 105, y: 260 },
      { x: 110, y: 470 },
      { x: 175, y: 605 },
      { x: 380, y: 620 },
      { x: 595, y: 595 },
      { x: 655, y: 485 },
      { x: 635, y: 385 },
      { x: 525, y: 385 },
      { x: 470, y: 465 },
      { x: 365, y: 430 },
      { x: 395, y: 275 },
      { x: 580, y: 245 },
      { x: 645, y: 170 },
      { x: 495, y: 148 },
    ],
    obstacles: [
      { type: 'tireStack', x: 240, y: 320, radius: 15, color: '#00d2d3' },
      { type: 'tireStack', x: 240, y: 470, radius: 15, color: '#ff6b6b' },
      { type: 'tireStack', x: 555, y: 510, radius: 15, color: '#feca57' },
      { type: 'drum', x: 300, y: 280, radius: 12, color: '#ffffff' },
      { type: 'drum', x: 275, y: 305, radius: 12, color: '#0984e3' },
    ],
  },
  {
    id: 'round4',
    roundNumber: 4,
    name: 'オータムファクトリー',
    theme: 'autumn',
    surface: 'asphalt',
    grip: 0.89,
    clearRank: 2,
    laps: 10,
    trackWidth: 90,
    centerLine: [
      { x: 325, y: 155 },
      { x: 160, y: 160 },
      { x: 105, y: 245 },
      { x: 110, y: 520 },
      { x: 185, y: 620 },
      { x: 315, y: 615 },
      { x: 335, y: 485 },
      { x: 245, y: 390 },
      { x: 325, y: 280 },
      { x: 495, y: 315 },
      { x: 490, y: 495 },
      { x: 555, y: 615 },
      { x: 650, y: 565 },
      { x: 655, y: 295 },
      { x: 585, y: 160 },
      { x: 445, y: 155 },
    ],
    obstacles: [
      { type: 'autumnTree', x: 195, y: 265, radius: 21 },
      { type: 'autumnTree', x: 195, y: 505, radius: 21 },
      { type: 'drum', x: 412, y: 395, radius: 13, color: '#2980b9' },
      { type: 'drum', x: 412, y: 425, radius: 13, color: '#f1c40f' },
      { type: 'drum', x: 412, y: 455, radius: 13, color: '#ecf0f1' },
      { type: 'autumnTree', x: 575, y: 420, radius: 20 },
      { type: 'autumnTree', x: 705, y: 660, radius: 22 },
      { type: 'autumnTree', x: 48, y: 660, radius: 22 },
    ],
  },
  {
    id: 'round5',
    roundNumber: 5,
    name: 'トイブロック・ダート',
    theme: 'toyblock',
    surface: 'dirt',
    grip: 0.80,
    clearRank: 1,
    laps: 10,
    trackWidth: 102,
    centerLine: [
      { x: 335, y: 155 },
      { x: 165, y: 165 },
      { x: 105, y: 265 },
      { x: 115, y: 495 },
      { x: 195, y: 610 },
      { x: 390, y: 615 },
      { x: 595, y: 595 },
      { x: 655, y: 465 },
      { x: 635, y: 245 },
      { x: 535, y: 155 },
    ],
    obstacles: [
      // Central dirt mounds on track edges/inner zones for small bounce & slowdown
      { type: 'dirtMound', x: 135, y: 380, radius: 22 },
      { type: 'dirtMound', x: 400, y: 595, radius: 24 },
      { type: 'dirtMound', x: 625, y: 355, radius: 22 },
      // Angled guard bars
      { type: 'guardBar', x: 245, y: 315, radius: 18, angle: -0.55, length: 58 },
      { type: 'guardBar', x: 505, y: 465, radius: 18, angle: 0.6, length: 58 },
      { type: 'tireStack', x: 375, y: 385, radius: 20, color: '#e74c3c' },
      { type: 'tireStack', x: 325, y: 425, radius: 16, color: '#3498db' },
      { type: 'tireStack', x: 430, y: 345, radius: 16, color: '#f1c40f' },
    ],
  },
  {
    id: 'round6',
    roundNumber: 6,
    name: 'スノー＆アイス',
    theme: 'snow',
    surface: 'ice',
    grip: 0.64,
    clearRank: 3,
    laps: 10,
    trackWidth: 104,
    centerLine: [
      { x: 340, y: 155 },
      { x: 165, y: 160 },
      { x: 105, y: 250 },
      { x: 140, y: 375 },
      { x: 105, y: 505 },
      { x: 180, y: 610 },
      { x: 380, y: 570 },
      { x: 580, y: 610 },
      { x: 655, y: 505 },
      { x: 620, y: 375 },
      { x: 655, y: 250 },
      { x: 585, y: 160 },
    ],
    obstacles: [
      { type: 'snowPine', x: 270, y: 325, radius: 23 },
      { type: 'snowPine', x: 380, y: 380, radius: 26 },
      { type: 'snowPine', x: 490, y: 325, radius: 23 },
      { type: 'snowPine', x: 280, y: 445, radius: 21 },
      { type: 'snowPine', x: 485, y: 445, radius: 21 },
      { type: 'snowPine', x: 48, y: 655, radius: 23 },
      { type: 'snowPine', x: 710, y: 655, radius: 23 },
      { type: 'snowPine', x: 705, y: 95, radius: 23 },
    ],
  },
];

function catmullRom(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

export function buildTrackGeometry(def: TrackDefinition): TrackGeometry {
  const pts = def.centerLine;
  const n = pts.length;
  const subdivisions = 18;
  const samples: Vec2[] = [];

  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < subdivisions; s++) {
      samples.push(catmullRom(p0, p1, p2, p3, s / subdivisions));
    }
  }

  const m = samples.length;
  const tangents: Vec2[] = [];
  const normals: Vec2[] = [];
  const leftEdge: Vec2[] = [];
  const rightEdge: Vec2[] = [];
  const cumulativeLengths: number[] = [0];
  let totalLength = 0;
  const halfW = def.trackWidth * 0.5;

  for (let i = 0; i < m; i++) {
    const prev = samples[(i - 1 + m) % m];
    const next = samples[(i + 1) % m];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    // Outward normal (to the right of tangent in screen space = -ty, tx; left = ty, -tx)
    const nx = -ty;
    const ny = tx;
    tangents.push({ x: tx, y: ty });
    normals.push({ x: nx, y: ny });
    leftEdge.push({ x: samples[i].x + nx * halfW, y: samples[i].y + ny * halfW });
    rightEdge.push({ x: samples[i].x - nx * halfW, y: samples[i].y - ny * halfW });

    if (i > 0) {
      totalLength += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y);
      cumulativeLengths.push(totalLength);
    }
  }
  totalLength += Math.hypot(samples[0].x - samples[m - 1].x, samples[0].y - samples[m - 1].y);

  // Create 16 evenly spaced waypoints around the loop
  const numWaypoints = 16;
  const waypoints: Vec2[] = [];
  for (let w = 0; w < numWaypoints; w++) {
    const idx = Math.floor((w / numWaypoints) * m) % m;
    waypoints.push(samples[idx]);
  }

  return {
    def,
    samples,
    tangents,
    normals,
    leftEdge,
    rightEdge,
    cumulativeLengths,
    totalLength,
    waypoints,
  };
}

export const TRACK_GEOMETRIES: TrackGeometry[] = TRACK_DEFINITIONS.map(buildTrackGeometry);

export function getTrackGeometry(trackId: string): TrackGeometry {
  return TRACK_GEOMETRIES.find((t) => t.def.id === trackId) ?? TRACK_GEOMETRIES[0];
}

export interface NearestTrackPoint {
  sampleIndex: number;
  point: Vec2;
  tangent: Vec2;
  normal: Vec2;
  distance: number;
  signedOffset: number; // positive along normal
}

export function findNearestTrackPoint(geom: TrackGeometry, x: number, y: number): NearestTrackPoint {
  const samples = geom.samples;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  for (let i = 0; i < samples.length; i++) {
    const dx = x - samples[i].x;
    const dy = y - samples[i].y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestIdx = i;
    }
  }

  const p = samples[bestIdx];
  const n = geom.normals[bestIdx];
  const dx = x - p.x;
  const dy = y - p.y;
  const signedOffset = dx * n.x + dy * n.y;

  return {
    sampleIndex: bestIdx,
    point: p,
    tangent: geom.tangents[bestIdx],
    normal: n,
    distance: Math.sqrt(bestDistSq),
    signedOffset,
  };
}
