import { GpCup, TrackDefinition, TrackGeometry, Vec2 } from '../types';

export const RACE_WIDTH = 760;
export const RACE_HEIGHT = 720;
export const HUD_WIDTH = 200;
export const CANVAS_WIDTH = RACE_WIDTH + HUD_WIDTH; // 960
export const CANVAS_HEIGHT = RACE_HEIGHT; // 720

// Oblique 3/4 camera pitch (~41.4 deg elevation: ground Y foreshortened by 0.75)
export const CAMERA_PITCH_Y = 0.75;
export const WORLD_WIDTH = RACE_WIDTH; // 760
export const WORLD_HEIGHT = RACE_HEIGHT / CAMERA_PITCH_Y; // 960

export function worldToScreenY(wy: number, wz = 0): number {
  return wy * CAMERA_PITCH_Y - wz;
}

export function screenToWorldY(sy: number): number {
  return sy / CAMERA_PITCH_Y;
}

export function getCupTrackIndices(cup: GpCup): number[] {
  if (cup === 'forest_cup') return [0, 1, 2, 3, 4, 5];
  if (cup === 'starlight_cup') return [6, 7, 8, 9, 10, 11];
  return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
}

export const TRACK_DEFINITIONS: TrackDefinition[] = [
  // =========================================================================
  // FOREST CUP (ROUNDS 1 - 6)
  // =========================================================================
  {
    id: 'round1',
    roundNumber: 1,
    name: 'フォレストオーバル',
    theme: 'forest',
    surface: 'asphalt',
    grip: 0.92,
    clearRank: 3,
    laps: 10,
    trackWidth: 124,
    centerLine: [
      { x: 255, y: 235 },
      { x: 118, y: 375 },
      { x: 102, y: 585 },
      { x: 185, y: 795 },
      { x: 375, y: 835 },
      { x: 565, y: 705 },
      { x: 655, y: 505 },
      { x: 645, y: 285 },
      { x: 525, y: 155 },
      { x: 380, y: 155 },
    ],
    bannerWalls: [
      { startRatio: 0.75, endRatio: 0.95, side: 'outer' },
      { startRatio: 0.0, endRatio: 0.22, side: 'inner' },
      { startRatio: 0.42, endRatio: 0.68, side: 'inner' },
    ],
    obstacles: [
      { type: 'tree', x: 430, y: 335, radius: 22 },
      { type: 'tree', x: 375, y: 375, radius: 24 },
      { type: 'tree', x: 465, y: 395, radius: 23 },
      { type: 'tree', x: 325, y: 425, radius: 24 },
      { type: 'tree', x: 410, y: 445, radius: 25, visualOnly: true },
      { type: 'tree', x: 495, y: 460, radius: 23 },
      { type: 'tree', x: 280, y: 485, radius: 24 },
      { type: 'tree', x: 365, y: 505, radius: 26, visualOnly: true },
      { type: 'tree', x: 445, y: 525, radius: 24 },
      { type: 'tree', x: 250, y: 550, radius: 23 },
      { type: 'tree', x: 330, y: 575, radius: 25, visualOnly: true },
      { type: 'tree', x: 405, y: 590, radius: 23 },
      { type: 'tree', x: 305, y: 635, radius: 22 },
      { type: 'tireStack', x: 232, y: 628, radius: 16, color: '#f1c40f' },
      { type: 'tireStack', x: 256, y: 654, radius: 15, color: '#f1c40f' },
      { type: 'tireStack', x: 495, y: 308, radius: 16, color: '#f1c40f' },
      { type: 'tireStack', x: 522, y: 335, radius: 15, color: '#f1c40f' },
      { type: 'tree', x: 715, y: 865, radius: 26, visualOnly: true },
      { type: 'tree', x: 675, y: 905, radius: 25, visualOnly: true },
      { type: 'tireStack', x: 38, y: 865, radius: 15, color: '#ecf0f1', visualOnly: true },
      { type: 'tireStack', x: 66, y: 895, radius: 15, color: '#e74c3c', visualOnly: true },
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
    trackWidth: 112,
    centerLine: [
      { x: 255, y: 235 },
      { x: 120, y: 375 },
      { x: 125, y: 565 },
      { x: 115, y: 745 },
      { x: 225, y: 845 },
      { x: 455, y: 845 },
      { x: 635, y: 765 },
      { x: 640, y: 615 },
      { x: 500, y: 540 },
      { x: 500, y: 370 },
      { x: 630, y: 295 },
      { x: 640, y: 185 },
      { x: 500, y: 148 },
      { x: 375, y: 165 },
    ],
    bannerWalls: [
      { startRatio: 0.35, endRatio: 0.55, side: 'outer' },
      { startRatio: 0.0, endRatio: 0.18, side: 'inner' },
    ],
    obstacles: [
      { type: 'drum', x: 265, y: 405, radius: 14, color: '#e74c3c' },
      { type: 'drum', x: 295, y: 435, radius: 14, color: '#f1c40f' },
      { type: 'drum', x: 272, y: 472, radius: 14, color: '#2ecc71' },
      { type: 'tree', x: 250, y: 635, radius: 24 },
      { type: 'tree', x: 315, y: 605, radius: 25 },
      { type: 'tree', x: 340, y: 668, radius: 23 },
      { type: 'drum', x: 535, y: 685, radius: 14, color: '#e74c3c' },
      { type: 'drum', x: 502, y: 695, radius: 14, color: '#f1c40f' },
      { type: 'tree', x: 712, y: 880, radius: 25, visualOnly: true },
      { type: 'tree', x: 46, y: 885, radius: 25, visualOnly: true },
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
    trackWidth: 112,
    centerLine: [
      { x: 255, y: 235 },
      { x: 120, y: 380 },
      { x: 108, y: 615 },
      { x: 195, y: 820 },
      { x: 350, y: 800 },
      { x: 495, y: 845 },
      { x: 635, y: 785 },
      { x: 650, y: 645 },
      { x: 520, y: 555 },
      { x: 485, y: 395 },
      { x: 618, y: 310 },
      { x: 645, y: 190 },
      { x: 495, y: 148 },
      { x: 370, y: 165 },
    ],
    bannerWalls: [
      { startRatio: 0.25, endRatio: 0.45, side: 'outer' },
    ],
    obstacles: [
      { type: 'tireStack', x: 242, y: 445, radius: 16, color: '#00d2d3' },
      { type: 'tireStack', x: 245, y: 640, radius: 16, color: '#ff6b6b' },
      { type: 'tireStack', x: 522, y: 700, radius: 16, color: '#feca57' },
      { type: 'drum', x: 295, y: 380, radius: 13, color: '#ffffff' },
      { type: 'drum', x: 270, y: 410, radius: 13, color: '#0984e3' },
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
    trackWidth: 110,
    centerLine: [
      { x: 255, y: 235 },
      { x: 120, y: 380 },
      { x: 108, y: 630 },
      { x: 195, y: 820 },
      { x: 395, y: 840 },
      { x: 590, y: 815 },
      { x: 655, y: 695 },
      { x: 535, y: 595 },
      { x: 390, y: 595 },
      { x: 385, y: 435 },
      { x: 565, y: 390 },
      { x: 650, y: 290 },
      { x: 585, y: 175 },
      { x: 425, y: 155 },
    ],
    bannerWalls: [
      { startRatio: 0.22, endRatio: 0.42, side: 'outer' },
      { startRatio: 0.8, endRatio: 0.96, side: 'outer' },
    ],
    obstacles: [
      { type: 'autumnTree', x: 235, y: 460, radius: 24 },
      { type: 'autumnTree', x: 245, y: 685, radius: 24 },
      { type: 'autumnTree', x: 440, y: 720, radius: 22, visualOnly: true },
      { type: 'drum', x: 485, y: 495, radius: 14, color: '#2980b9', visualOnly: true },
      { type: 'drum', x: 520, y: 495, radius: 14, color: '#f1c40f', visualOnly: true },
      { type: 'drum', x: 555, y: 495, radius: 14, color: '#ecf0f1', visualOnly: true },
      { type: 'autumnTree', x: 435, y: 285, radius: 23 },
      { type: 'autumnTree', x: 710, y: 885, radius: 24, visualOnly: true },
      { type: 'autumnTree', x: 48, y: 885, radius: 24, visualOnly: true },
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
    trackWidth: 116,
    centerLine: [
      { x: 255, y: 235 },
      { x: 120, y: 380 },
      { x: 112, y: 640 },
      { x: 200, y: 820 },
      { x: 400, y: 835 },
      { x: 600, y: 795 },
      { x: 655, y: 615 },
      { x: 635, y: 320 },
      { x: 520, y: 160 },
      { x: 380, y: 160 },
    ],
    obstacles: [
      { type: 'dirtMound', x: 138, y: 510, radius: 24 },
      { type: 'dirtMound', x: 405, y: 808, radius: 26 },
      { type: 'dirtMound', x: 625, y: 470, radius: 24 },
      { type: 'guardBar', x: 255, y: 430, radius: 18, angle: -0.55, length: 62 },
      { type: 'guardBar', x: 505, y: 615, radius: 18, angle: 0.6, length: 62 },
      { type: 'tireStack', x: 380, y: 510, radius: 21, color: '#e74c3c' },
      { type: 'tireStack', x: 330, y: 560, radius: 17, color: '#3498db' },
      { type: 'tireStack', x: 435, y: 460, radius: 17, color: '#f1c40f' },
    ],
  },
  {
    id: 'round6',
    roundNumber: 6,
    name: 'スノー＆アイス',
    theme: 'snow',
    surface: 'ice',
    grip: 0.65,
    clearRank: 3,
    laps: 10,
    trackWidth: 118,
    centerLine: [
      { x: 255, y: 235 },
      { x: 120, y: 370 },
      { x: 150, y: 525 },
      { x: 110, y: 685 },
      { x: 190, y: 825 },
      { x: 385, y: 765 },
      { x: 585, y: 825 },
      { x: 655, y: 680 },
      { x: 618, y: 510 },
      { x: 655, y: 325 },
      { x: 575, y: 175 },
      { x: 410, y: 155 },
    ],
    bannerWalls: [
      { startRatio: 0.78, endRatio: 0.96, side: 'outer' },
      { startRatio: 0.0, endRatio: 0.2, side: 'inner' },
    ],
    obstacles: [
      { type: 'snowPine', x: 290, y: 425, radius: 24 },
      { type: 'snowPine', x: 390, y: 495, radius: 27 },
      { type: 'snowPine', x: 495, y: 425, radius: 24 },
      { type: 'snowPine', x: 300, y: 590, radius: 23 },
      { type: 'snowPine', x: 485, y: 590, radius: 23 },
      { type: 'snowPine', x: 420, y: 350, radius: 23 },
      { type: 'snowPine', x: 710, y: 880, radius: 25, visualOnly: true },
      { type: 'snowPine', x: 48, y: 880, radius: 25, visualOnly: true },
    ],
  },

  // =========================================================================
  // STARLIGHT CUP (ROUNDS 7 - 12: 6 NEW COURSES!)
  // =========================================================================
  {
    id: 'round7',
    roundNumber: 7,
    name: 'サンセット・ビーチ',
    theme: 'beach',
    surface: 'dirt',
    grip: 0.84,
    clearRank: 3,
    laps: 10,
    trackWidth: 116,
    centerLine: [
      { x: 255, y: 235 },
      { x: 120, y: 380 },
      { x: 108, y: 600 },
      { x: 170, y: 800 },
      { x: 325, y: 845 },
      { x: 475, y: 785 },
      { x: 615, y: 820 },
      { x: 658, y: 655 },
      { x: 605, y: 470 },
      { x: 648, y: 280 },
      { x: 545, y: 155 },
      { x: 390, y: 160 },
    ],
    bannerWalls: [
      { startRatio: 0.76, endRatio: 0.94, side: 'outer' },
    ],
    obstacles: [
      { type: 'palmTree', x: 345, y: 390, radius: 24 },
      { type: 'palmTree', x: 445, y: 350, radius: 25 },
      { type: 'palmTree', x: 395, y: 505, radius: 26 },
      { type: 'palmTree', x: 275, y: 575, radius: 24 },
      { type: 'palmTree', x: 470, y: 610, radius: 24 },
      { type: 'dirtMound', x: 132, y: 495, radius: 22 },
      { type: 'dirtMound', x: 618, y: 555, radius: 22 },
      { type: 'tireStack', x: 238, y: 660, radius: 16, color: '#ff6b6b' },
      { type: 'tireStack', x: 515, y: 290, radius: 16, color: '#00d2d3' },
      { type: 'palmTree', x: 710, y: 885, radius: 25, visualOnly: true },
      { type: 'palmTree', x: 48, y: 885, radius: 25, visualOnly: true },
    ],
  },
  {
    id: 'round8',
    roundNumber: 8,
    name: 'ミッドナイト・ハイウェイ',
    theme: 'night',
    surface: 'asphalt',
    grip: 0.93,
    clearRank: 3,
    laps: 10,
    trackWidth: 112,
    centerLine: [
      { x: 255, y: 235 },
      { x: 115, y: 385 },
      { x: 108, y: 645 },
      { x: 165, y: 825 },
      { x: 385, y: 840 },
      { x: 605, y: 820 },
      { x: 655, y: 675 },
      { x: 535, y: 590 },
      { x: 405, y: 565 },
      { x: 410, y: 415 },
      { x: 585, y: 365 },
      { x: 650, y: 245 },
      { x: 540, y: 150 },
      { x: 385, y: 160 },
    ],
    bannerWalls: [
      { startRatio: 0.0, endRatio: 0.3, side: 'outer' },
      { startRatio: 0.32, endRatio: 0.54, side: 'outer' },
      { startRatio: 0.78, endRatio: 0.96, side: 'outer' },
    ],
    obstacles: [
      { type: 'drum', x: 245, y: 470, radius: 14, color: '#00e5ff' },
      { type: 'drum', x: 245, y: 520, radius: 14, color: '#ff007f' },
      { type: 'drum', x: 245, y: 570, radius: 14, color: '#fff200' },
      { type: 'guardBar', x: 485, y: 490, radius: 18, angle: 0.0, length: 68, visualOnly: true },
      { type: 'tireStack', x: 265, y: 710, radius: 16, color: '#00e5ff' },
      { type: 'tireStack', x: 455, y: 280, radius: 16, color: '#ff007f' },
    ],
  },
  {
    id: 'round9',
    roundNumber: 9,
    name: 'サクラ・ガーデン',
    theme: 'sakura',
    surface: 'asphalt',
    grip: 0.91,
    clearRank: 2,
    laps: 10,
    trackWidth: 112,
    centerLine: [
      { x: 255, y: 235 },
      { x: 120, y: 375 },
      { x: 145, y: 555 },
      { x: 112, y: 735 },
      { x: 225, y: 845 },
      { x: 425, y: 795 },
      { x: 595, y: 830 },
      { x: 655, y: 675 },
      { x: 585, y: 500 },
      { x: 648, y: 320 },
      { x: 560, y: 165 },
      { x: 395, y: 155 },
    ],
    bannerWalls: [
      { startRatio: 0.0, endRatio: 0.22, side: 'inner' },
      { startRatio: 0.75, endRatio: 0.95, side: 'outer' },
    ],
    obstacles: [
      { type: 'sakuraTree', x: 380, y: 345, radius: 24 },
      { type: 'sakuraTree', x: 470, y: 375, radius: 25 },
      { type: 'sakuraTree', x: 310, y: 450, radius: 25 },
      { type: 'sakuraTree', x: 410, y: 485, radius: 27, visualOnly: true },
      { type: 'sakuraTree', x: 480, y: 535, radius: 24 },
      { type: 'sakuraTree', x: 295, y: 605, radius: 24 },
      { type: 'sakuraTree', x: 395, y: 635, radius: 25 },
      { type: 'sakuraTree', x: 710, y: 880, radius: 26, visualOnly: true },
      { type: 'sakuraTree', x: 48, y: 880, radius: 26, visualOnly: true },
    ],
  },
  {
    id: 'round10',
    roundNumber: 10,
    name: 'マグマ・クレーター',
    theme: 'volcano',
    surface: 'dirt',
    grip: 0.81,
    clearRank: 2,
    laps: 10,
    trackWidth: 110,
    centerLine: [
      { x: 255, y: 235 },
      { x: 118, y: 380 },
      { x: 108, y: 635 },
      { x: 195, y: 825 },
      { x: 375, y: 840 },
      { x: 565, y: 815 },
      { x: 650, y: 675 },
      { x: 535, y: 555 },
      { x: 490, y: 395 },
      { x: 625, y: 305 },
      { x: 642, y: 185 },
      { x: 495, y: 148 },
      { x: 375, y: 165 },
    ],
    obstacles: [
      { type: 'lavaRock', x: 315, y: 420, radius: 24 },
      { type: 'lavaRock', x: 380, y: 525, radius: 26 },
      { type: 'lavaRock', x: 295, y: 645, radius: 23 },
      { type: 'lavaRock', x: 420, y: 675, radius: 22 },
      { type: 'dirtMound', x: 132, y: 515, radius: 24 },
      { type: 'dirtMound', x: 465, y: 805, radius: 24 },
      { type: 'guardBar', x: 250, y: 365, radius: 18, angle: -0.6, length: 58 },
      { type: 'lavaRock', x: 710, y: 885, radius: 25, visualOnly: true },
      { type: 'lavaRock', x: 48, y: 885, radius: 25, visualOnly: true },
    ],
  },
  {
    id: 'round11',
    roundNumber: 11,
    name: 'キャンディ・パーク',
    theme: 'candy',
    surface: 'asphalt',
    grip: 0.90,
    clearRank: 2,
    laps: 10,
    trackWidth: 112,
    centerLine: [
      { x: 255, y: 235 },
      { x: 120, y: 375 },
      { x: 155, y: 545 },
      { x: 115, y: 725 },
      { x: 225, y: 840 },
      { x: 395, y: 765 },
      { x: 565, y: 835 },
      { x: 655, y: 705 },
      { x: 595, y: 525 },
      { x: 652, y: 345 },
      { x: 575, y: 175 },
      { x: 410, y: 155 },
    ],
    bannerWalls: [
      { startRatio: 0.76, endRatio: 0.95, side: 'outer' },
    ],
    obstacles: [
      { type: 'tireStack', x: 385, y: 495, radius: 24, color: '#ff9ff3' },
      { type: 'tireStack', x: 320, y: 420, radius: 18, color: '#48dbfb' },
      { type: 'tireStack', x: 465, y: 420, radius: 18, color: '#feca57' },
      { type: 'tireStack', x: 320, y: 580, radius: 18, color: '#1dd1a1' },
      { type: 'tireStack', x: 465, y: 580, radius: 18, color: '#ff6b6b' },
      { type: 'drum', x: 392, y: 345, radius: 15, color: '#ff9ff3' },
      { type: 'drum', x: 392, y: 635, radius: 15, color: '#48dbfb' },
    ],
  },
  {
    id: 'round12',
    roundNumber: 12,
    name: 'レインボー・スカイ',
    theme: 'rainbow',
    surface: 'ice',
    grip: 0.76,
    clearRank: 1,
    laps: 10,
    trackWidth: 112,
    centerLine: [
      { x: 255, y: 235 },
      { x: 118, y: 380 },
      { x: 108, y: 620 },
      { x: 195, y: 820 },
      { x: 395, y: 840 },
      { x: 595, y: 805 },
      { x: 655, y: 665 },
      { x: 525, y: 575 },
      { x: 425, y: 545 },
      { x: 435, y: 385 },
      { x: 605, y: 325 },
      { x: 645, y: 195 },
      { x: 495, y: 148 },
      { x: 370, y: 165 },
    ],
    obstacles: [
      { type: 'drum', x: 285, y: 440, radius: 16, color: '#fff200' },
      { type: 'drum', x: 270, y: 620, radius: 16, color: '#00e5ff' },
      { type: 'drum', x: 355, y: 685, radius: 16, color: '#ff9ff3' },
      { type: 'tireStack', x: 485, y: 275, radius: 17, color: '#7bed9f' },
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
  const subdivisions = 20;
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

  const numWaypoints = 28;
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
  signedOffset: number;
}

export function findNearestTrackPoint(
  geom: TrackGeometry,
  x: number,
  y: number,
  hintSampleIdx?: number,
): NearestTrackPoint {
  const samples = geom.samples;
  const len = samples.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintSampleIdx !== undefined) {
    const windowRadius = 36;
    for (let offset = -windowRadius; offset <= windowRadius; offset++) {
      const i = ((hintSampleIdx + offset) % len + len) % len;
      const dx = x - samples[i].x;
      const dy = y - samples[i].y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
  } else {
    for (let i = 0; i < len; i++) {
      const dx = x - samples[i].x;
      const dy = y - samples[i].y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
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
