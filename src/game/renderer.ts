import {
  CcClass,
  GameMode,
  GpCup,
  KartState,
  LapRecordEntry,
  Particle,
  RaceSessionPhase,
  ScreenState,
  SkidMark,
  StorageData,
  TrackGeometry,
  TrackObstacle,
} from '../types';
import { CHARACTERS, getCharacterById } from './characters';
import { CLASS_SPECS } from './physics';
import {
  drawAnimalFace,
  drawKart,
  drawRoundRect,
  drawSevenSegmentText,
  formatTimeMs,
} from './sprites';
import {
  CAMERA_PITCH_Y,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  HUD_WIDTH,
  RACE_HEIGHT,
  RACE_WIDTH,
  TRACK_GEOMETRIES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  getCupTrackIndices,
  screenToWorldY,
  worldToScreenY,
} from './tracks';

export interface UiButton {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RenderContextState {
  screen: ScreenState;
  mode: GameMode;
  gpCup: GpCup;
  sessionPhase: RaceSessionPhase;
  qualifyingDurationMs: number;
  qualifyingOrderIds: string[];
  geom: TrackGeometry;
  karts: KartState[];
  particles: Particle[];
  skids: SkidMark[];
  storage: StorageData;
  raceElapsedMs: number;
  countdownPhase: number;
  bannerText: string;
  bannerTimer: number;
  bannerSpeedLines: boolean;
  best8: LapRecordEntry[];
  preRoundTimer: number;
  cupStepIndex: number;
  ccClass: CcClass;
  p2CharacterId: string;
  entryTab: 'name' | 'char' | 'class';
  editingName: string;
  isTypingName: boolean;
  selectedTrackIdx: number;
  animTime: number;
  hoverButtonId: string | null;
  focusedButtonId: string | null;
  mouseX: number;
  mouseY: number;
}

export class GameRenderer {
  private trackCache = new Map<string, HTMLCanvasElement>();
  private cachedScale = 1;
  public buttons: UiButton[] = [];

  public setPixelScale(scale: number): void {
    if (Math.abs(scale - this.cachedScale) > 0.05) {
      this.cachedScale = scale;
      this.trackCache.clear();
    }
  }

  public getTrackCanvas(geom: TrackGeometry): HTMLCanvasElement {
    const cached = this.trackCache.get(geom.def.id);
    if (cached) return cached;
    const scale = this.cachedScale;
    const off = document.createElement('canvas');
    off.width = Math.round(RACE_WIDTH * scale);
    off.height = Math.round(RACE_HEIGHT * scale);
    const octx = off.getContext('2d')!;
    octx.setTransform(scale, 0, 0, scale, 0, 0);
    this.renderStaticTrack(octx, geom);
    this.trackCache.set(geom.def.id, off);
    return off;
  }

  private renderStaticTrack(ctx: CanvasRenderingContext2D, geom: TrackGeometry): void {
    const { theme, surface, trackWidth } = geom.def;

    // 1. Rich Screen-Space Background Terrain for all 12 themes!
    if (theme === 'seaside') {
      const grad = ctx.createRadialGradient(
        RACE_WIDTH * 0.48,
        RACE_HEIGHT * 0.48,
        40,
        RACE_WIDTH * 0.5,
        RACE_HEIGHT * 0.5,
        520,
      );
      grad.addColorStop(0, '#45d4ff');
      grad.addColorStop(0.6, '#1798e0');
      grad.addColorStop(1, '#105ca3');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      for (let x = 0; x < RACE_WIDTH; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, RACE_HEIGHT);
        ctx.stroke();
      }
      for (let y = 0; y < RACE_HEIGHT; y += 27) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(RACE_WIDTH, y);
        ctx.stroke();
      }
    } else if (theme === 'beach') {
      // Sunset turquoise ocean perimeter + warm golden sand island!
      const ocean = ctx.createLinearGradient(0, 0, 0, RACE_HEIGHT);
      ocean.addColorStop(0, '#ff9f43');
      ocean.addColorStop(0.18, '#2bcbba');
      ocean.addColorStop(1, '#0fb9b1');
      ctx.fillStyle = ocean;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      // Sandy island base under track
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.ellipse(385, 415, 345, 275, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f7d794';
      ctx.beginPath();
      ctx.ellipse(385, 415, 330, 262, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (theme === 'night') {
      const grad = ctx.createRadialGradient(380, 360, 40, 380, 360, 540);
      grad.addColorStop(0, '#1e2749');
      grad.addColorStop(1, '#0b0f1d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      // City light grid
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < RACE_WIDTH; x += 44) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, RACE_HEIGHT);
        ctx.stroke();
      }
      for (let y = 0; y < RACE_HEIGHT; y += 33) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(RACE_WIDTH, y);
        ctx.stroke();
      }
    } else if (theme === 'sakura') {
      const grad = ctx.createRadialGradient(380, 360, 50, 380, 360, 540);
      grad.addColorStop(0, '#78e08f');
      grad.addColorStop(1, '#38ada9');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      // Fallen cherry blossom petals on grass
      for (let i = 0; i < 130; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#ffb8d1' : '#ffe0ec';
        ctx.beginPath();
        ctx.ellipse((i * 83 + 19) % RACE_WIDTH, (i * 149 + 23) % RACE_HEIGHT, 3.5, 2, i, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'volcano') {
      const grad = ctx.createRadialGradient(380, 380, 30, 380, 380, 540);
      grad.addColorStop(0, '#4a1c14');
      grad.addColorStop(1, '#1e0d0a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      // Glowing magma pools & cracks
      ctx.strokeStyle = 'rgba(255, 107, 26, 0.45)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 14; i++) {
        const lx = (i * 127 + 40) % RACE_WIDTH;
        const ly = (i * 191 + 50) % RACE_HEIGHT;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + 28, ly + 12);
        ctx.lineTo(lx + 46, ly - 6);
        ctx.stroke();
      }
    } else if (theme === 'candy') {
      const grad = ctx.createLinearGradient(0, 0, 0, RACE_HEIGHT);
      grad.addColorStop(0, '#ffe6f2');
      grad.addColorStop(1, '#d4f5e9');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      // Pastel candy tiles & sprinkles
      ctx.fillStyle = 'rgba(255, 159, 243, 0.16)';
      for (let x = 0; x < RACE_WIDTH; x += 42) {
        for (let y = 0; y < RACE_HEIGHT; y += 32) {
          if ((Math.floor(x / 42) + Math.floor(y / 32)) % 2 === 0) {
            ctx.fillRect(x, y, 42, 32);
          }
        }
      }
    } else if (theme === 'rainbow') {
      // Deep starry cosmos!
      const grad = ctx.createRadialGradient(380, 360, 20, 380, 360, 560);
      grad.addColorStop(0, '#191645');
      grad.addColorStop(0.65, '#0b0926');
      grad.addColorStop(1, '#040312');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      // Starfield & nebula glow
      const starCols = ['#ffffff', '#ffeaa7', '#74b9ff', '#ff9ff3'];
      for (let i = 0; i < 140; i++) {
        ctx.fillStyle = starCols[i % starCols.length];
        const sx = (i * 97 + 13) % RACE_WIDTH;
        const sy = (i * 163 + 29) % RACE_HEIGHT;
        const sr = i % 7 === 0 ? 2.1 : 1.1;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'snow') {
      const grad = ctx.createLinearGradient(0, 0, 0, RACE_HEIGHT);
      grad.addColorStop(0, '#f5faff');
      grad.addColorStop(1, '#cbe2f6');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      for (let i = 0; i < 28; i++) {
        const sx = (i * 137) % RACE_WIDTH;
        const sy = (i * 223) % RACE_HEIGHT;
        ctx.fillStyle = 'rgba(175, 208, 238, 0.4)';
        ctx.beginPath();
        ctx.ellipse(sx + 4, sy + 3, 52, 18, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 50, 17, 0.15, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'autumn') {
      const grad = ctx.createLinearGradient(0, 0, 0, RACE_HEIGHT);
      grad.addColorStop(0, '#8d7244');
      grad.addColorStop(1, '#654f2b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      ctx.fillStyle = 'rgba(55, 40, 18, 0.22)';
      for (let i = 0; i < 90; i++) {
        ctx.fillRect((i * 97) % RACE_WIDTH, (i * 151) % RACE_HEIGHT, 20, 7);
      }
      const leafPalette = ['#e67e22', '#f1c40f', '#d35400', '#e74c3c'];
      for (let i = 0; i < 95; i++) {
        ctx.fillStyle = leafPalette[i % leafPalette.length];
        const lx = (i * 79 + 17) % RACE_WIDTH;
        const ly = (i * 131 + 29) % RACE_HEIGHT;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 3.8, 1.8, i * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'toyblock') {
      const grad = ctx.createLinearGradient(0, 0, 0, RACE_HEIGHT);
      grad.addColorStop(0, '#6dc24b');
      grad.addColorStop(1, '#4d9c30');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
      for (let x = 0; x < RACE_WIDTH; x += 40) {
        for (let y = 0; y < RACE_HEIGHT; y += 30) {
          if ((Math.floor(x / 40) + Math.floor(y / 30)) % 2 === 0) {
            ctx.fillRect(x, y, 40, 30);
          }
        }
      }
    } else {
      const grad = ctx.createRadialGradient(
        RACE_WIDTH * 0.45,
        RACE_HEIGHT * 0.45,
        50,
        RACE_WIDTH * 0.5,
        RACE_HEIGHT * 0.5,
        540,
      );
      grad.addColorStop(0, '#58c934');
      grad.addColorStop(0.65, '#43ad24');
      grad.addColorStop(1, '#318c17');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      for (let i = 0; i < 120; i++) {
        const gx = (i * 113 + 21) % RACE_WIDTH;
        const gy = (i * 179 + 13) % RACE_HEIGHT;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(32, 96, 14, 0.28)' : 'rgba(138, 235, 92, 0.26)';
        ctx.beginPath();
        ctx.ellipse(gx, gy, 11 + (i % 7), 7 + (i % 5), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Oblique Ground-Plane Projection (`scale(1, CAMERA_PITCH_Y)`)
    ctx.save();
    ctx.scale(1, CAMERA_PITCH_Y);

    // 3D Track Embankment & Shadow
    this.strokeClosedLoop(ctx, geom.samples, trackWidth + 28, 'rgba(0, 0, 0, 0.36)', 2, 11);
    const deckWallColor =
      theme === 'seaside' || theme === 'beach'
        ? '#1d5b87'
        : theme === 'snow'
          ? '#8ca6bd'
          : theme === 'volcano'
            ? '#ff5200'
            : theme === 'rainbow'
              ? '#5f27cd'
              : '#373d45';
    this.strokeClosedLoop(ctx, geom.samples, trackWidth + 18, deckWallColor, 0, 7);

    // Curbs / Borders
    if (theme === 'toyblock' || theme === 'rainbow') {
      const blockColors =
        theme === 'rainbow'
          ? ['#ff3838', '#ff9f1a', '#fff200', '#32ff7e', '#18dcff', '#7d5fff', '#ff9ff3']
          : ['#eb2f06', '#f6b93b', '#1e90ff', '#2ed573'];
      for (let i = 0; i < geom.samples.length; i += 3) {
        const p1 = geom.samples[i];
        const p2 = geom.samples[(i + 3) % geom.samples.length];
        const col = blockColors[Math.floor(i / 3) % blockColors.length];
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineWidth = trackWidth + 20;
        ctx.lineCap = 'butt';
        ctx.strokeStyle = col;
        ctx.stroke();

        if (theme === 'toyblock') {
          const le = geom.leftEdge[i];
          const re = geom.rightEdge[i];
          for (const edgePt of [
            { x: le.x + geom.normals[i].x * 5, y: le.y + geom.normals[i].y * 5 },
            { x: re.x - geom.normals[i].x * 5, y: re.y - geom.normals[i].y * 5 },
          ]) {
            ctx.beginPath();
            ctx.arc(edgePt.x, edgePt.y, 3.3, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.fill();
          }
        }
      }
    } else if (theme === 'night') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 18, '#00e5ff');
      ctx.save();
      ctx.setLineDash([18, 18]);
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 18, '#ff007f');
      ctx.restore();
    } else if (theme === 'candy' || theme === 'sakura') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 18, '#ffffff');
      ctx.save();
      ctx.setLineDash([16, 16]);
      this.strokeClosedLoop(
        ctx,
        geom.samples,
        trackWidth + 18,
        theme === 'candy' ? '#ff6bcb' : '#ff4d6d',
      );
      ctx.restore();
    } else if (theme === 'volcano') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 18, '#2d3436');
      ctx.save();
      ctx.setLineDash([16, 16]);
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 18, '#ffa801');
      ctx.restore();
    } else if (theme === 'seaside' || theme === 'beach') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 18, '#ffffff');
      ctx.save();
      ctx.setLineDash([16, 16]);
      this.strokeClosedLoop(
        ctx,
        geom.samples,
        trackWidth + 18,
        theme === 'beach' ? '#ff6b6b' : '#00a8ff',
      );
      ctx.restore();
    } else if (theme === 'snow') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 18, '#f5f6fa');
      ctx.save();
      ctx.setLineDash([18, 18]);
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 18, '#54a0ff');
      ctx.restore();
    } else {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 18, '#ffffff');
      ctx.save();
      ctx.setLineDash([18, 18]);
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 18, '#ee2b18');
      ctx.restore();
    }

    // Road Surface
    if (theme === 'rainbow') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth, '#2d246b');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth - 12, '#3d328c');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth * 0.45, 'rgba(116, 185, 255, 0.25)');
    } else if (theme === 'night') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth, '#2c3342');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth - 10, '#353d4f');
      ctx.save();
      ctx.setLineDash([16, 18]);
      this.strokeClosedLoop(ctx, geom.samples, 2.5, 'rgba(255, 242, 0, 0.45)');
      ctx.restore();
    } else if (theme === 'beach') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth, '#e1b168');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth - 10, '#edc37e');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth * 0.5, '#f5d193');
    } else if (theme === 'volcano') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth, '#473632');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth - 10, '#59443e');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth * 0.5, '#695049');
    } else if (theme === 'candy') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth, '#8a7ca8');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth - 10, '#9b8cb8');
    } else if (surface === 'asphalt') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth, '#838992');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth - 10, '#8d939c');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth * 0.46, 'rgba(95, 100, 108, 0.45)');
    } else if (surface === 'dirt') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth, '#9c5a2e');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth - 10, '#b56e3e');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth * 0.52, '#c57b49');
    } else if (surface === 'ice') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth, '#96c9eb');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth - 10, '#b4ddf7');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth * 0.5, '#d0edff');
    }

    // Road grain speckles
    for (let i = 0; i < geom.samples.length; i++) {
      const s = geom.samples[i];
      const n = geom.normals[i];
      for (let g = 0; g < 4; g++) {
        const off = (((i * 37 + g * 23) % 100) / 100 - 0.5) * (trackWidth - 12);
        ctx.fillStyle =
          theme === 'rainbow'
            ? 'rgba(255, 255, 255, 0.35)'
            : surface === 'ice'
              ? 'rgba(255, 255, 255, 0.5)'
              : surface === 'dirt'
                ? 'rgba(78, 40, 14, 0.28)'
                : g % 2 === 0
                  ? 'rgba(255, 255, 255, 0.14)'
                  : 'rgba(50, 54, 60, 0.16)';
        ctx.fillRect(s.x + n.x * off, s.y + n.y * off, 2.2, 2.2);
      }
    }

    this.drawStartFinishLineWorld(ctx, geom);
    ctx.restore();

    this.drawUprightBannerWalls(ctx, geom);
    this.drawDiagonalGrandstandStatic(ctx, theme);
  }

  private strokeClosedLoop(
    ctx: CanvasRenderingContext2D,
    pts: { x: number; y: number }[],
    width: number,
    color: string,
    dx = 0,
    dy = 0,
  ): void {
    if (pts.length === 0) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x + dx, pts[0].y + dy);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x + dx, pts[i].y + dy);
    }
    ctx.closePath();
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  private drawStartFinishLineWorld(ctx: CanvasRenderingContext2D, geom: TrackGeometry): void {
    const p = geom.samples[0];
    const t = geom.tangents[0];
    const angle = Math.atan2(t.y, t.x);
    const halfW = geom.def.trackWidth * 0.5;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-4.5, -halfW, 9, halfW * 2);
    ctx.fillStyle = '#1e272e';
    for (let c = 0; c < 10; c += 2) {
      const seg = (halfW * 2) / 10;
      ctx.fillRect(2.5, -halfW + c * seg, 2.5, seg);
    }
    ctx.restore();
  }

  private drawUprightBannerWalls(ctx: CanvasRenderingContext2D, geom: TrackGeometry): void {
    const walls = geom.def.bannerWalls;
    if (!walls || walls.length === 0) return;

    const m = geom.samples.length;
    const wallHeight = 14;
    const panelColors =
      geom.def.theme === 'night'
        ? ['#00e5ff', '#7d5fff', '#ff007f', '#00e5ff']
        : ['#e84118', '#1e90ff', '#fbc531', '#e84118'];

    for (const w of walls) {
      const edge = w.side === 'inner' ? geom.leftEdge : geom.rightEdge;
      const sign = w.side === 'inner' ? 1 : -1;
      const iStart = Math.floor(w.startRatio * m);
      const iEnd = Math.floor(w.endRatio * m);
      const step = 3;

      for (let idx = iStart; idx < iEnd; idx += step) {
        const i1 = idx % m;
        const i2 = (idx + step) % m;
        const n1 = geom.normals[i1];
        const n2 = geom.normals[i2];

        const x1 = edge[i1].x + n1.x * sign * 9;
        const y1 = worldToScreenY(edge[i1].y + n1.y * sign * 9);
        const x2 = edge[i2].x + n2.x * sign * 9;
        const y2 = worldToScreenY(edge[i2].y + n2.y * sign * 9);

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x2, y2 - wallHeight);
        ctx.lineTo(x1, y1 - wallHeight);
        ctx.closePath();
        ctx.fillStyle = panelColors[Math.floor(idx / (step * 3)) % panelColors.length];
        ctx.fill();
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = '#1e272e';
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x1, y1 - wallHeight);
        ctx.lineTo(x2, y2 - wallHeight);
        ctx.stroke();
      }
    }
  }

  private drawDiagonalGrandstandStatic(ctx: CanvasRenderingContext2D, theme: string): void {
    const Ax = 0;
    const Ay = 188;
    const Bx = 255;
    const By = 0;
    const wallH = 22;

    ctx.beginPath();
    ctx.moveTo(Ax, Ay);
    ctx.lineTo(Bx, By);
    ctx.lineTo(Bx + 14, By + 12);
    ctx.lineTo(Ax, Ay + 16);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Bx, 0);
    ctx.lineTo(0, Ay - wallH);
    ctx.closePath();
    ctx.fillStyle = theme === 'night' || theme === 'rainbow' ? '#2c3e50' : '#f1f2f6';
    ctx.fill();

    ctx.strokeStyle = theme === 'night' || theme === 'rainbow' ? '#576574' : '#b2bec3';
    ctx.lineWidth = 2;
    for (let r = 1; r <= 7; r++) {
      const frac = r / 8;
      ctx.beginPath();
      ctx.moveTo(0, (Ay - wallH) * frac);
      ctx.lineTo(Bx * frac, 0);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(Ax, Ay);
    ctx.lineTo(Bx, By);
    ctx.lineTo(Bx, By - wallH);
    ctx.lineTo(Ax, Ay - wallH);
    ctx.closePath();
    ctx.fillStyle = '#ced6e0';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#2d3436';
    ctx.stroke();

    const segs = 5;
    for (let s = 0; s < segs; s++) {
      const t1 = (s + 0.08) / segs;
      const t2 = (s + 0.92) / segs;
      const x1 = Ax + (Bx - Ax) * t1;
      const y1 = Ay + (By - Ay) * t1;
      const x2 = Ax + (Bx - Ax) * t2;
      const y2 = Ay + (By - Ay) * t2;

      ctx.beginPath();
      ctx.moveTo(x1, y1 - 4);
      ctx.lineTo(x2, y2 - 4);
      ctx.lineTo(x2, y2 - wallH + 4);
      ctx.lineTo(x1, y1 - wallH + 4);
      ctx.closePath();
      ctx.fillStyle = s % 2 === 0 ? '#1e5aa8' : '#e84118';
      ctx.fill();
      ctx.strokeStyle = '#ffd32a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    const mx = 142;
    const my = 122;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(mx + 6, my + 4, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#95a5a6';
    ctx.strokeStyle = '#2d3436';
    ctx.lineWidth = 1.6;
    ctx.fillRect(mx - 6, my - 26, 12, 28);
    ctx.strokeRect(mx - 6, my - 26, 12, 28);

    ctx.beginPath();
    ctx.moveTo(mx - 20, my - 34);
    ctx.lineTo(mx, my - 22);
    ctx.lineTo(mx + 20, my - 34);
    ctx.lineTo(mx, my - 46);
    ctx.closePath();
    ctx.fillStyle = '#dfe4ea';
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(mx - 20, my - 34);
    ctx.lineTo(mx, my - 22);
    ctx.lineTo(mx, my - 10);
    ctx.lineTo(mx - 20, my - 22);
    ctx.closePath();
    ctx.fillStyle = '#e84118';
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(mx + 20, my - 34);
    ctx.lineTo(mx, my - 22);
    ctx.lineTo(mx, my - 10);
    ctx.lineTo(mx + 20, my - 22);
    ctx.closePath();
    ctx.fillStyle = '#c23616';
    ctx.fill();
    ctx.stroke();
  }

  private drawDiagonalSpectatorsAndMarshall(ctx: CanvasRenderingContext2D, animTime: number): void {
    const bodyColors = [
      '#ff5252',
      '#ffb142',
      '#34ace0',
      '#ff793f',
      '#ff9ff3',
      '#33d9b2',
      '#706fd3',
      '#f7f1e3',
    ];
    const headColors = ['#ffeaa7', '#fab1a0', '#74b9ff', '#f8c291', '#ffffff'];

    let idx = 0;
    for (let row = 0; row < 7; row++) {
      const rowFrac = (row + 1.1) / 8.2;
      const xEnd = 244 * rowFrac;
      const yStart = 160 * rowFrac;
      const count = Math.max(4, Math.floor(row * 3 + 4));
      for (let c = 0; c <= count; c++) {
        const t = c / Math.max(1, count);
        const sx = xEnd * t + 6;
        const sy = yStart * (1 - t) + 4;
        if (sx > 242 || sy > 162) continue;

        const hop = Math.sin(animTime * 6.5 + idx * 1.1) * 1.5;
        ctx.fillStyle = bodyColors[idx % bodyColors.length];
        drawRoundRect(ctx, sx - 3.4, sy - 2 + hop, 6.8, 7.5, 2.5);
        ctx.fill();
        ctx.lineWidth = 0.7;
        ctx.strokeStyle = '#1e272e';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(sx, sy - 4.5 + hop, 3.3, 0, Math.PI * 2);
        ctx.fillStyle = headColors[idx % headColors.length];
        ctx.fill();
        ctx.stroke();
        idx++;
      }
    }

    const mx = 142;
    const my = 86 + Math.sin(animTime * 5) * 1.2;
    ctx.fillStyle = '#2ecc71';
    drawRoundRect(ctx, mx - 4.5, my - 4, 9, 9, 3);
    ctx.fill();
    ctx.strokeStyle = '#182026';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(mx, my - 8, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = '#2ecc71';
    ctx.fill();
    ctx.stroke();
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(mx + s * 4, my - 11);
      ctx.lineTo(mx + s * 5.5, my - 16);
      ctx.lineTo(mx + s * 1.2, my - 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    const wave = Math.sin(animTime * 7.5) * 0.32;
    ctx.save();
    ctx.translate(mx + 6, my - 5);
    ctx.rotate(0.45 + wave);
    ctx.strokeStyle = '#1e272e';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(14, -8);
    ctx.stroke();

    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#182026';
        ctx.fillRect(8 + c * 3.5, -13 + r * 3.5, 3.5, 3.5);
      }
    }
    ctx.restore();
  }

  private drawObstacle3D(ctx: CanvasRenderingContext2D, obs: TrackObstacle): void {
    const sx = obs.x;
    const sy = worldToScreenY(obs.y, 0);

    if (obs.type === 'dirtMound') {
      const rx = obs.radius;
      const ry = obs.radius * CAMERA_PITCH_Y;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(sx + 2, sy + 2, rx * 1.04, ry * 0.95, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(72, 36, 12, 0.42)';
      ctx.fill();

      const grad = ctx.createRadialGradient(sx - 4, sy - 6, 2, sx, sy - 2, rx);
      grad.addColorStop(0, '#f5b378');
      grad.addColorStop(0.6, '#c97b42');
      grad.addColorStop(1, '#82461c');
      ctx.beginPath();
      ctx.ellipse(sx, sy - 2, rx * 0.92, ry * 0.85, 0, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
      return;
    }

    if (obs.type === 'guardBar') {
      const len = obs.length ?? 60;
      const angle = obs.angle ?? 0;
      const ax = obs.x - Math.cos(angle) * len * 0.5;
      const ay = worldToScreenY(obs.y - Math.sin(angle) * len * 0.5);
      const bx = obs.x + Math.cos(angle) * len * 0.5;
      const by = worldToScreenY(obs.y + Math.sin(angle) * len * 0.5);
      const barH = 11;

      ctx.strokeStyle = 'rgba(0,0,0,0.32)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ax + 3, ay + 3);
      ctx.lineTo(bx + 3, by + 3);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx, by - barH);
      ctx.lineTo(ax, ay - barH);
      ctx.closePath();
      ctx.fillStyle = '#ffd32a';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#182026';
      ctx.stroke();
      return;
    }

    if (obs.type === 'tireStack') {
      const rx = obs.radius * 0.92;
      const ry = rx * 0.66;
      const baseColor = obs.color ?? '#f1c40f';

      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(sx + 4, sy + 3, rx * 1.05, ry * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let tier = 0; tier < 3; tier++) {
        const ty = sy - tier * 5.2;
        ctx.fillStyle = baseColor;
        ctx.strokeStyle = '#182026';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(sx, ty, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(sx, ty - 2.4, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = baseColor;
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(sx, ty - 2.4, rx * 0.46, ry * 0.46, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#222831';
        ctx.fill();
      }
      return;
    }

    if (obs.type === 'drum') {
      const rx = obs.radius * 0.95;
      const ry = rx * 0.62;
      const h = 18;
      const col = obs.color ?? '#e74c3c';

      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(sx + 4, sy + 3, rx * 1.05, ry * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(sx - rx, sy);
      ctx.lineTo(sx - rx, sy - h);
      ctx.ellipse(sx, sy - h, rx, ry, 0, Math.PI, 0, false);
      ctx.lineTo(sx + rx, sy);
      ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI, false);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#182026';
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(sx - rx * 0.55, sy - h, rx * 0.34, h);

      ctx.beginPath();
      ctx.ellipse(sx, sy - h, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.stroke();
      return;
    }

    if (obs.type === 'palmTree') {
      const r = obs.radius;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(sx + 8, sy + 2, r * 0.9, r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Curved tropical palm trunk
      ctx.strokeStyle = '#a66838';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + 7, sy - 22, sx + 4, sy - 44);
      ctx.stroke();

      // 6 arching green palm fronds + coconuts!
      const topX = sx + 4;
      const topY = sy - 44;
      for (let f = 0; f < 6; f++) {
        const ang = (f / 6) * Math.PI * 2 + 0.3;
        const ex = topX + Math.cos(ang) * r * 1.1;
        const ey = topY + Math.sin(ang) * r * 0.55 + 6;
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.quadraticCurveTo((topX + ex) * 0.5, topY - 7, ex, ey);
        ctx.lineWidth = 5;
        ctx.strokeStyle = f % 2 === 0 ? '#2ed573' : '#20bf6b';
        ctx.stroke();
      }
      ctx.fillStyle = '#5c3c20';
      ctx.beginPath();
      ctx.arc(topX - 2, topY + 2, 3.2, 0, Math.PI * 2);
      ctx.arc(topX + 3, topY + 3, 3.2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (obs.type === 'sakuraTree') {
      const r = obs.radius;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(sx + 5, sy + 2, r * 0.9, r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#5d4037';
      drawRoundRect(ctx, sx - 4, sy - 18, 8, 19, 2);
      ctx.fill();

      // Fluffy 3D pink cherry blossom clouds!
      const puffs: [number, number, number, string][] = [
        [-r * 0.45, -24, r * 0.58, '#ff85a2'],
        [r * 0.45, -23, r * 0.56, '#ff85a2'],
        [0, -21, r * 0.65, '#ff9ebb'],
        [-r * 0.25, -33, r * 0.55, '#ffb8d1'],
        [r * 0.28, -32, r * 0.52, '#ffb8d1'],
        [0, -38, r * 0.52, '#ffd6e5'],
      ];
      for (const [px, py, pr, col] of puffs) {
        ctx.beginPath();
        ctx.arc(sx + px, sy + py, pr, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = 'rgba(130, 35, 65, 0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      return;
    }

    if (obs.type === 'lavaRock') {
      const r = obs.radius;
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(sx + 4, sy + 2, r, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      // Jagged basalt spire with glowing magma crack!
      ctx.beginPath();
      ctx.moveTo(sx - r * 0.9, sy);
      ctx.lineTo(sx - r * 0.55, sy - 26);
      ctx.lineTo(sx - r * 0.1, sy - 38);
      ctx.lineTo(sx + r * 0.45, sy - 28);
      ctx.lineTo(sx + r * 0.9, sy);
      ctx.closePath();
      ctx.fillStyle = '#2f3542';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#14181c';
      ctx.stroke();

      ctx.strokeStyle = '#ff6b1a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx - 2, sy - 30);
      ctx.lineTo(sx + 3, sy - 16);
      ctx.lineTo(sx - 4, sy - 5);
      ctx.stroke();
      return;
    }

    // Tall Upright Conical Evergreen / Autumn / Snow Pine Trees!
    const r = obs.radius;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(sx + 5, sy + 2, r * 0.85, r * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8c3b16';
    ctx.strokeStyle = '#3d1908';
    ctx.lineWidth = 1.2;
    drawRoundRect(ctx, sx - 3.6, sy - 14, 7.2, 15, 2);
    ctx.fill();
    ctx.stroke();

    const palettes: Record<string, [string, string, string, string]> = {
      autumnTree: ['#b33900', '#e67e22', '#f39c12', '#ffeaa7'],
      snowPine: ['#1b4d3e', '#2d735c', '#56a388', '#f5faff'],
      tree: ['#145a1d', '#1f822b', '#2eb83d', '#6be86b'],
    };
    const pal = palettes[obs.type] ?? palettes.tree;

    const tiers = 4;
    for (let t = 0; t < tiers; t++) {
      const baseY = sy - 9 - t * 11;
      const tipY = baseY - 20 + t * 1.8;
      const halfW = r * (0.95 - t * 0.17);

      ctx.beginPath();
      ctx.moveTo(sx, tipY);
      ctx.quadraticCurveTo(sx + halfW * 0.55, baseY - 6, sx + halfW, baseY);
      ctx.quadraticCurveTo(sx + halfW * 0.45, baseY + 4, sx, baseY + 2);
      ctx.quadraticCurveTo(sx - halfW * 0.45, baseY + 4, sx - halfW, baseY);
      ctx.quadraticCurveTo(sx - halfW * 0.55, baseY - 6, sx, tipY);
      ctx.closePath();

      const coneGrad = ctx.createLinearGradient(sx - halfW, tipY, sx + halfW, baseY);
      coneGrad.addColorStop(0, t === tiers - 1 && obs.type === 'snowPine' ? '#ffffff' : pal[2]);
      coneGrad.addColorStop(0.55, pal[1]);
      coneGrad.addColorStop(1, pal[0]);
      ctx.fillStyle = coneGrad;
      ctx.fill();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = 'rgba(15, 35, 18, 0.75)';
      ctx.stroke();

      if (obs.type === 'snowPine') {
        ctx.beginPath();
        ctx.moveTo(sx, tipY);
        ctx.lineTo(sx + halfW * 0.48, tipY + 7);
        ctx.quadraticCurveTo(sx, tipY + 9, sx - halfW * 0.48, tipY + 7);
        ctx.closePath();
        ctx.fillStyle = '#f5faff';
        ctx.fill();
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    this.buttons = [];
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    if (state.screen === 'title') {
      this.renderTitleScreen(ctx, state);
      return;
    }
    if (state.screen === 'entry') {
      this.renderEntryScreen(ctx, state);
      return;
    }
    if (state.screen === 'records') {
      this.renderRecordsScreen(ctx, state);
      return;
    }
    if (state.screen === 'pre_round') {
      this.renderPreRoundScreen(ctx, state);
      return;
    }
    if (state.screen === 'podium') {
      this.renderPodiumScreen(ctx, state);
      return;
    }

    this.renderRaceArea(ctx, state);
    this.renderHudPanel(ctx, state);

    if (state.screen === 'paused') {
      this.renderPauseOverlay(ctx, state);
    } else if (state.screen === 'qual_results') {
      this.renderQualifyingResultsOverlay(ctx, state);
    } else if (state.screen === 'results') {
      this.renderResultsOverlay(ctx, state);
    }
  }

  private renderRaceArea(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, RACE_WIDTH, RACE_HEIGHT);
    ctx.clip();

    const bg = this.getTrackCanvas(state.geom);
    ctx.drawImage(bg, 0, 0, RACE_WIDTH, RACE_HEIGHT);

    const theme = state.geom.def.theme;
    if (theme === 'seaside' || theme === 'beach') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      for (let i = 0; i < 20; i++) {
        const sx = ((i * 117 + Math.floor(state.animTime * 24)) % (RACE_WIDTH - 40)) + 20;
        const sy = ((i * 193) % (RACE_HEIGHT - 40)) + 20;
        const pulse = Math.sin(state.animTime * 4.5 + i) * 0.5 + 0.5;
        ctx.globalAlpha = pulse * 0.4;
        drawRoundRect(ctx, sx, sy, 14, 2.2, 1);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    this.drawDiagonalSpectatorsAndMarshall(ctx, state.animTime);

    ctx.lineCap = 'round';
    for (const skid of state.skids) {
      ctx.strokeStyle = skid.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(skid.x1, worldToScreenY(skid.y1));
      ctx.lineTo(skid.x2, worldToScreenY(skid.y2));
      ctx.stroke();
    }

    const p1 = state.karts.find((k) => k.isPlayer && k.playerIndex === 0);
    if (
      state.screen === 'racing' &&
      state.storage.controlScheme === 'mouse' &&
      p1 &&
      state.mouseX <= RACE_WIDTH
    ) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 211, 42, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(p1.x, worldToScreenY(p1.y));
      ctx.lineTo(state.mouseX, state.mouseY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.ellipse(state.mouseX, state.mouseY, 9, 9 * CAMERA_PITCH_Y, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 211, 42, 0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    for (const p of state.particles) {
      const t = 1 - p.life / p.maxLife;
      const sx = p.x;
      const sy = worldToScreenY(p.y, p.z ?? 0);
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha * t);
      ctx.fillStyle = p.color;
      if (p.shape === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.7;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - p.vx * 0.03, sy - p.vy * CAMERA_PITCH_Y * 0.03);
        ctx.stroke();
      } else if (p.shape === 'flame') {
        ctx.translate(sx, sy);
        ctx.rotate(Math.atan2(Math.sin(p.rotation ?? 0) * CAMERA_PITCH_Y, Math.cos(p.rotation ?? 0)));
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.6, p.size * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, p.size * (1.2 - t * 0.2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    type DepthItem =
      | { kind: 'obs'; y: number; obs: TrackObstacle }
      | { kind: 'kart'; y: number; kart: KartState };

    const depthList: DepthItem[] = [];
    for (const obs of state.geom.def.obstacles) {
      depthList.push({ kind: 'obs', y: obs.y, obs });
    }
    for (const kart of state.karts) {
      depthList.push({ kind: 'kart', y: kart.y, kart });
    }
    depthList.sort((a, b) => a.y - b.y);

    for (const item of depthList) {
      if (item.kind === 'obs') {
        this.drawObstacle3D(ctx, item.obs);
      } else {
        if (state.sessionPhase === 'qualifying' && !item.kart.isPlayer) {
          ctx.save();
          ctx.globalAlpha = 0.62;
          drawKart(ctx, item.kart, true);
          ctx.restore();
        } else {
          drawKart(ctx, item.kart, true);
        }
      }
    }

    // Dynamic ambient atmosphere per theme!
    if (theme === 'snow') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      for (let i = 0; i < 34; i++) {
        const sx = (i * 89 + state.animTime * (18 + (i % 4) * 5) + Math.sin(state.animTime * 2 + i) * 14) % RACE_WIDTH;
        const sy = (i * 67 + state.animTime * (42 + (i % 5) * 9)) % RACE_HEIGHT;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'autumn' || theme === 'sakura') {
      const leafCols =
        theme === 'sakura'
          ? ['#ffb8d1', '#ff85a2', '#ffe0ec']
          : ['#f39c12', '#e67e22', '#e74c3c'];
      for (let i = 0; i < 20; i++) {
        const lx = (i * 131 + state.animTime * 28 + Math.sin(state.animTime * 2.5 + i) * 20) % RACE_WIDTH;
        const ly = (i * 97 + state.animTime * 34) % RACE_HEIGHT;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(state.animTime * 2 + i);
        ctx.fillStyle = leafCols[i % leafCols.length];
        ctx.beginPath();
        ctx.ellipse(0, 0, 4, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (theme === 'volcano') {
      // Rising glowing lava embers!
      for (let i = 0; i < 22; i++) {
        const ex = (i * 97 + Math.sin(state.animTime * 3 + i) * 16 + RACE_WIDTH) % RACE_WIDTH;
        const ey = RACE_HEIGHT - ((i * 73 + state.animTime * 48) % RACE_HEIGHT);
        ctx.fillStyle = i % 2 === 0 ? '#ff9f1a' : '#ff3838';
        ctx.beginPath();
        ctx.arc(ex, ey, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (p1 && p1.boostTimer > 0 && state.screen === 'racing') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2 + state.animTime * 3;
        const r1 = 290 + (i % 3) * 25;
        const r2 = 390;
        ctx.beginPath();
        ctx.moveTo(RACE_WIDTH * 0.5 + Math.cos(angle) * r1, RACE_HEIGHT * 0.5 + Math.sin(angle) * r1);
        ctx.lineTo(RACE_WIDTH * 0.5 + Math.cos(angle) * r2, RACE_HEIGHT * 0.5 + Math.sin(angle) * r2);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (state.sessionPhase === 'qualifying') {
      this.drawQualifyingRaceOverlay(ctx, state);
    }

    if (state.countdownPhase >= 0 && state.countdownPhase <= 5) {
      this.drawStartSignal(ctx, state.countdownPhase);
    }

    if (state.bannerTimer > 0 && state.bannerText) {
      this.drawBanner(ctx, state.bannerText, state.bannerSpeedLines, state.animTime);
    }

    ctx.restore();
  }

  private drawQualifyingRaceOverlay(
    ctx: CanvasRenderingContext2D,
    state: RenderContextState,
  ): void {
    const remMs = Math.max(0, state.qualifyingDurationMs - state.raceElapsedMs);
    const remSec = remMs / 1000;
    const leader = [...state.karts].sort((a, b) => a.rank - b.rank)[0];

    const bx = RACE_WIDTH - 268;
    const by = 10;
    const bw = 256;
    const bh = 52;

    ctx.save();
    ctx.fillStyle = 'rgba(8, 14, 24, 0.84)';
    drawRoundRect(ctx, bx, by, bw, bh, 8);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = remSec <= 5 ? '#ff3838' : '#00e5ff';
    ctx.stroke();

    ctx.fillStyle = '#00e5ff';
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('予選アタック残り', bx + 12, by + 20);

    ctx.fillStyle = remSec <= 5 ? '#ff4d4d' : remSec <= 10 ? '#fff200' : '#18ff6d';
    ctx.font = '900 20px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${remSec.toFixed(1)}s`, bx + bw - 12, by + 22);

    ctx.fillStyle = '#ffd32a';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    const poleStr =
      leader && leader.bestLapMs !== null
        ? `暫定トップ: ${leader.name} (${formatTimeMs(leader.bestLapMs)})`
        : 'ライン通過でタイム計測スタート！';
    ctx.fillText(poleStr, bx + 12, by + 42);
    ctx.restore();
  }

  private drawStartSignal(ctx: CanvasRenderingContext2D, litCount: number): void {
    const cx = RACE_WIDTH * 0.5;
    const cy = 220;
    const w = 236;
    const h = 62;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    drawRoundRect(ctx, cx - w * 0.5 + 4, cy - h * 0.5 + 7, w, h, 12);
    ctx.fill();

    const housingGrad = ctx.createLinearGradient(0, cy - h * 0.5, 0, cy + h * 0.5);
    housingGrad.addColorStop(0, '#485460');
    housingGrad.addColorStop(1, '#1e272e');
    ctx.fillStyle = housingGrad;
    drawRoundRect(ctx, cx - w * 0.5, cy - h * 0.5, w, h, 12);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#d2dae2';
    ctx.stroke();

    for (let i = 0; i < 5; i++) {
      const lx = cx - 80 + i * 40;
      const isLit = i < litCount;
      ctx.beginPath();
      ctx.arc(lx, cy, 14.5, 0, Math.PI * 2);
      ctx.fillStyle = isLit ? '#ff3838' : '#3b1414';
      ctx.fill();
      if (isLit) {
        ctx.shadowColor = '#ff3838';
        ctx.shadowBlur = 16;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(lx - 4, cy - 4, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffcccc';
        ctx.fill();
      }
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#14181c';
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBanner(
    ctx: CanvasRenderingContext2D,
    text: string,
    speedLines: boolean,
    animTime: number,
  ): void {
    ctx.save();
    const cy = RACE_HEIGHT * 0.44;
    if (speedLines) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(0, cy - 54, RACE_WIDTH, 108);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 14; i++) {
        const y = cy - 46 + i * 7;
        const offset = ((animTime * 950 + i * 95) % (RACE_WIDTH + 160)) - 160;
        ctx.beginPath();
        ctx.moveTo(offset, y);
        ctx.lineTo(offset + 125, y);
        ctx.stroke();
      }
    }

    ctx.font = 'italic 900 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#14181c';
    ctx.strokeText(text, RACE_WIDTH * 0.5, cy);
    const grad = ctx.createLinearGradient(0, cy - 28, 0, cy + 28);
    if (text.includes('GOAL')) {
      grad.addColorStop(0, '#fff200');
      grad.addColorStop(1, '#ff9f1a');
    } else if (text.includes('Final')) {
      grad.addColorStop(0, '#ff9ff3');
      grad.addColorStop(1, '#ff3838');
    } else {
      grad.addColorStop(0, '#7bed9f');
      grad.addColorStop(1, '#0be881');
    }
    ctx.fillStyle = grad;
    ctx.fillText(text, RACE_WIDTH * 0.5, cy);
    ctx.restore();
  }

  private renderHudPanel(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const x0 = RACE_WIDTH;
    const p1 = state.karts.find((k) => k.isPlayer && k.playerIndex === 0) ?? state.karts[0];

    const grad = ctx.createLinearGradient(x0, 0, CANVAS_WIDTH, 0);
    grad.addColorStop(0, '#54d2ff');
    grad.addColorStop(0.2, '#2bb8f5');
    grad.addColorStop(0.85, '#179cd9');
    grad.addColorStop(1, '#0e78ad');
    ctx.fillStyle = grad;
    ctx.fillRect(x0, 0, HUD_WIDTH, RACE_HEIGHT);

    ctx.strokeStyle = '#b5eeff';
    ctx.lineWidth = 3;
    ctx.strokeRect(x0 + 2, 2, HUD_WIDTH - 4, RACE_HEIGHT - 4);
    ctx.strokeStyle = '#0a5278';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 5, 5, HUD_WIDTH - 10, RACE_HEIGHT - 10);

    // 1. Top: Front-camera Character Bust Portrait
    const fx = x0 + 20;
    const fy = 16;
    const fw = HUD_WIDTH - 40;
    const fh = 126;
    const portGrad = ctx.createLinearGradient(fx, fy, fx, fy + fh);
    portGrad.addColorStop(0, '#9beeff');
    portGrad.addColorStop(1, '#5cd6f5');
    ctx.fillStyle = portGrad;
    ctx.fillRect(fx, fy, fw, fh);

    ctx.strokeStyle = '#0a5278';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(fx, fy, fw, fh);

    if (p1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(fx + 2, fy + 2, fw - 4, fh - 4);
      ctx.clip();
      const blink = Math.sin(state.animTime * 1.9) > 0.97;
      drawAnimalFace(ctx, p1.character, fx + fw * 0.5, fy + fh * 0.52, 40, -p1.steerInput, {
        blink,
        boosting: p1.boostTimer > 0,
        dizzy: p1.hitFlashTimer > 0,
        withSteeringWheel: true,
      });
      ctx.restore();
    }

    // 2. Middle: Black Digital LED Frame
    const mx = x0 + 14;
    const my = 154;
    const mw = HUD_WIDTH - 28;
    const mh = 228;
    ctx.fillStyle = '#05080c';
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = '#0a5278';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(mx, my, mw, mh);

    const playerName = p1 ? p1.name : 'PLAYER 1';
    const isQual = state.sessionPhase === 'qualifying';
    const totalLaps = state.geom.def.laps;
    const currentLap = p1 ? Math.min(totalLaps, Math.max(1, p1.lap)) : 1;
    const remaining = Math.max(1, totalLaps - currentLap + 1);
    const currentLapMs =
      p1 && (!isQual || p1.lap >= 1)
        ? Math.max(0, state.raceElapsedMs - p1.currentLapStartMs)
        : 0;

    ctx.fillStyle = '#ffee33';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(playerName, mx + mw * 0.5, my + 28);

    if (isQual) {
      const remSec = Math.max(0, (state.qualifyingDurationMs - state.raceElapsedMs) / 1000);
      const secWhole = String(Math.floor(remSec)).padStart(2, '0');
      const timerCol = remSec <= 5 ? '#ff3838' : remSec <= 10 ? '#fff200' : '#00e5ff';
      ctx.fillStyle = '#00e5ff';
      ctx.font = '900 15px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('予選', mx + 16, my + 63);
      drawSevenSegmentText(ctx, secWhole, mx + 60, my + 42, 16, 26, timerCol);
      ctx.fillStyle = timerCol;
      ctx.font = '900 16px sans-serif';
      ctx.fillText('sec', mx + 106, my + 64);
    } else if (remaining === 1) {
      ctx.fillStyle = '#ff4d4d';
      ctx.font = 'italic 900 23px sans-serif';
      ctx.fillText('Final Lap', mx + mw * 0.5, my + 62);
    } else {
      const lapNumStr = String(remaining).padStart(2, '0');
      drawSevenSegmentText(ctx, lapNumStr, mx + 36, my + 42, 16, 26, '#18ff6d');
      ctx.fillStyle = '#18ff6d';
      ctx.font = '900 20px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Lap', mx + 82, my + 65);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 17px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(isQual && p1 && p1.lap === 0 ? 'Out Lap (計測前)' : 'Lap Time', mx + 12, my + 95);

    drawSevenSegmentText(ctx, formatTimeMs(currentLapMs), mx + 12, my + 104, 15, 25, '#18ff6d');

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 17px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Speed', mx + 12, my + 152);

    // BRAKE / TURBO LED Status Lamps!
    if (p1 && p1.isBraking) {
      ctx.fillStyle = '#ff2e2e';
      ctx.font = '900 12px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('BRAKE', mx + mw - 10, my + 152);
    } else if (p1 && p1.boostTimer > 0) {
      ctx.fillStyle = '#ffa801';
      ctx.font = '900 12px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('TURBO!', mx + mw - 10, my + 152);
    }

    const maxSpd = CLASS_SPECS[state.ccClass].baseTopSpeed * (p1?.character.topSpeedMod ?? 1);
    const speedRatio = p1 ? Math.min(1.15, p1.speed / maxSpd) : 0;
    const segments = 16;
    const litSegments = Math.round(Math.min(1, speedRatio) * segments);
    const segW = 7.2;
    const segH = 30;
    const segGap = 2.4;
    const startBarX = mx + 12;
    const barY = my + 162;

    for (let s = 0; s < segments; s++) {
      const sx = startBarX + s * (segW + segGap);
      let segColor = '#26de81';
      if (s >= 13) segColor = '#ff3838';
      else if (s >= 9) segColor = '#ff9f1a';
      else if (s >= 4) segColor = '#fff200';

      ctx.fillStyle = s < litSegments ? segColor : '#19222c';
      ctx.fillRect(sx, barY, segW, segH);
    }

    const chargeRatio = p1
      ? p1.boostTimer > 0
        ? 1
        : Math.min(1, p1.driftCharge / 1.1)
      : 0;
    ctx.fillStyle = '#19222c';
    ctx.fillRect(startBarX, my + 200, mw - 24, 7);
    if (chargeRatio > 0) {
      ctx.fillStyle =
        p1 && (p1.boostTimer > 0 || p1.driftCharge >= 1.1) ? '#ff9f1a' : '#00e5ff';
      ctx.fillRect(startBarX, my + 200, (mw - 24) * chargeRatio, 7);
    }

    // 3. Bottom: Best 8 (or Live Qualifying Grid Standings!)
    const bx = x0 + 14;
    const by = 394;
    const bw = HUD_WIDTH - 28;
    const bh = 268;
    ctx.fillStyle = '#05080c';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#0a5278';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bx, by, bw, bh);

    if (isQual) {
      ctx.fillStyle = '#00e5ff';
      ctx.font = '900 16px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('予選グリッド順', bx + 10, by + 23);
      if (p1) {
        ctx.fillStyle = '#ffee33';
        ctx.font = '900 15px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`${p1.rank}位`, bx + bw - 10, by + 22);
      }

      const qualSorted = [...state.karts].sort((a, b) => a.rank - b.rank);
      qualSorted.forEach((k, idx) => {
        const ry = by + 36 + idx * 44;
        ctx.fillStyle = k.isPlayer ? 'rgba(255, 242, 0, 0.16)' : 'rgba(255, 255, 255, 0.04)';
        drawRoundRect(ctx, bx + 6, ry, bw - 12, 38, 5);
        ctx.fill();

        ctx.fillStyle = idx === 0 ? '#ffd32a' : k.isPlayer ? '#fff200' : '#d2dae2';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${idx + 1}位 ${k.name.slice(0, 7)}`, bx + 12, ry + 14);

        if (k.bestLapMs !== null) {
          drawSevenSegmentText(
            ctx,
            formatTimeMs(k.bestLapMs),
            bx + 14,
            ry + 19,
            11.5,
            15,
            k.isPlayer ? '#fff200' : '#18ff6d',
          );
        } else {
          ctx.fillStyle = '#636e72';
          ctx.font = 'bold 12px monospace';
          ctx.fillText('計測中...', bx + 14, ry + 32);
        }
      });
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Best 8', bx + 12, by + 23);
      if (p1) {
        ctx.fillStyle = '#ffee33';
        ctx.font = '900 15px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`${p1.rank}位`, bx + bw - 10, by + 22);
      }

      for (let i = 0; i < 8; i++) {
        const ry = by + 33 + i * 28;
        const entry = state.best8[i];
        if (entry) {
          const col = entry.isNewRecord ? '#fff200' : '#18ff6d';
          drawSevenSegmentText(ctx, formatTimeMs(entry.timeMs), bx + 12, ry, 14.2, 21, col);
        } else {
          drawSevenSegmentText(
            ctx,
            '00:00:00',
            bx + 12,
            ry,
            14.2,
            21,
            'rgba(24, 255, 109, 0.12)',
            'rgba(24, 255, 109, 0.08)',
          );
        }
      }
    }

    const muteBtn: UiButton = { id: 'hud_mute', x: x0 + 14, y: 674, w: 80, h: 34 };
    const pauseBtn: UiButton = { id: 'hud_pause', x: x0 + 106, y: 674, w: 80, h: 34 };
    this.drawMetallicButton(
      ctx,
      muteBtn,
      state.storage.muted ? '音:OFF' : '音:ON',
      state.hoverButtonId,
      state.focusedButtonId,
      13,
    );
    this.drawMetallicButton(
      ctx,
      pauseBtn,
      'ポーズ',
      state.hoverButtonId,
      state.focusedButtonId,
      13,
    );
  }

  private drawMetallicButton(
    ctx: CanvasRenderingContext2D,
    btn: UiButton,
    label: string,
    hoverId: string | null,
    focusId: string | null,
    fontSize = 18,
    accent = false,
  ): void {
    this.buttons.push(btn);
    const focused = focusId === btn.id;
    const hovered = hoverId === btn.id || focused;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    drawRoundRect(ctx, btn.x + 2, btn.y + 3, btn.w, btn.h, 8);
    ctx.fill();

    const grad = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
    if (accent) {
      grad.addColorStop(0, hovered ? '#fff8cc' : '#ffe45e');
      grad.addColorStop(0.5, hovered ? '#ffd32a' : '#f6b93b');
      grad.addColorStop(1, hovered ? '#e58e26' : '#d68910');
    } else {
      grad.addColorStop(0, hovered ? '#ffffff' : '#f0f8ff');
      grad.addColorStop(0.5, hovered ? '#d6eeff' : '#b8def8');
      grad.addColorStop(1, hovered ? '#96c8eb' : '#7eb3dc');
    }
    ctx.fillStyle = grad;
    drawRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    drawRoundRect(ctx, btn.x + 4, btn.y + 2, btn.w - 8, btn.h * 0.36, 5);
    ctx.fill();

    ctx.lineWidth = focused ? 3.5 : hovered ? 2.6 : 2;
    ctx.strokeStyle = focused ? '#fff200' : hovered ? '#ffffff' : '#1e2f42';
    drawRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.stroke();

    if (focused) {
      ctx.save();
      ctx.shadowColor = '#fff200';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = '#fff200';
      ctx.lineWidth = 2.5;
      drawRoundRect(ctx, btn.x - 3, btn.y - 3, btn.w + 6, btn.h + 6, 10);
      ctx.stroke();
      ctx.shadowBlur = 0;

      if (btn.w >= 64) {
        ctx.fillStyle = '#fff200';
        ctx.strokeStyle = '#14181c';
        ctx.lineWidth = 2;
        const cx = btn.x + 12;
        const cy = btn.y + btn.h * 0.5;
        ctx.beginPath();
        ctx.moveTo(cx - 4, cy - 5);
        ctx.lineTo(cx + 5, cy);
        ctx.lineTo(cx - 4, cy + 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.fillStyle = '#141a21';
    ctx.font = `900 ${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, btn.x + btn.w * 0.5, btn.y + btn.h * 0.5 + 0.5);
  }

  private renderTitleScreen(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const sky = ctx.createLinearGradient(0, 0, 0, 390);
    sky.addColorStop(0, '#1e90ff');
    sky.addColorStop(0.65, '#70c5ff');
    sky.addColorStop(1, '#d4f1ff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CANVAS_WIDTH, 390);

    ctx.fillStyle = '#68c456';
    ctx.beginPath();
    ctx.moveTo(0, 360);
    ctx.quadraticCurveTo(240, 285, 520, 355);
    ctx.quadraticCurveTo(760, 295, CANVAS_WIDTH, 350);
    ctx.lineTo(CANVAS_WIDTH, 420);
    ctx.lineTo(0, 420);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 250 + state.animTime * 18) % (CANVAS_WIDTH + 180)) - 90;
      const cy = 72 + (i % 2) * 44;
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.arc(cx + 28, cy - 8, 28, 0, Math.PI * 2);
      ctx.arc(cx - 26, cy + 4, 24, 0, Math.PI * 2);
      ctx.fill();
    }

    const grassGrad = ctx.createLinearGradient(0, 350, 0, CANVAS_HEIGHT);
    grassGrad.addColorStop(0, '#54b948');
    grassGrad.addColorStop(1, '#36892d');
    ctx.fillStyle = grassGrad;
    ctx.fillRect(0, 350, CANVAS_WIDTH, CANVAS_HEIGHT - 350);

    ctx.beginPath();
    ctx.moveTo(-40, 680);
    ctx.quadraticCurveTo(CANVAS_WIDTH * 0.5, 420, CANVAS_WIDTH + 40, 640);
    ctx.lineWidth = 172;
    ctx.strokeStyle = '#e84118';
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([22, 22]);
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(-40, 680);
    ctx.quadraticCurveTo(CANVAS_WIDTH * 0.5, 420, CANVAS_WIDTH + 40, 640);
    ctx.lineWidth = 152;
    ctx.strokeStyle = '#7f8791';
    ctx.stroke();

    CHARACTERS.forEach((char, idx) => {
      const kx = 148 + idx * 166;
      const screenKy = 566 + Math.sin(state.animTime * 4 + idx) * 4;
      const mockKart: KartState = {
        id: char.id,
        name: char.name,
        character: char,
        isPlayer: false,
        playerIndex: -1,
        x: kx,
        y: screenToWorldY(screenKy),
        vx: 0,
        vy: 0,
        heading: 0.42 + Math.sin(state.animTime * 1.8 + idx) * 0.22,
        steerInput: Math.sin(state.animTime * 2.2 + idx) * 0.35,
        speed: 180,
        zOffset: 0,
        vz: 0,
        wheelSpin: state.animTime * 6,
        bodyRoll: 0,
        throttleAmount: 0.85,
        isBraking: false,
        brakeIntensity: 0,
        brakeStopHoldTimer: 0,
        isDrifting: false,
        driftDir: 0,
        driftCharge: 0,
        boostTimer: 0,
        boostStrength: 1,
        lap: 1,
        nextWaypoint: 1,
        passedHalfway: false,
        finished: false,
        finishTimeMs: 0,
        currentLapStartMs: 0,
        lapTimesMs: [],
        bestLapMs: null,
        rank: idx + 1,
        rankPopupTimer: 0,
        rankPopupValue: 1,
        aiLateralOffset: 0,
        aiTargetOffset: 0,
        aiBaseSkill: 0.96,
        aiSkill: 0.96,
        hitFlashTimer: 0,
        skidIntensity: 0,
      };
      drawKart(ctx, mockKart, false, 2.05);
    });

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 64px sans-serif';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.fillText("フォレストカート'99", CANVAS_WIDTH * 0.5 + 4, 124 + 6);

    ctx.lineWidth = 12;
    ctx.strokeStyle = '#14181c';
    ctx.strokeText("フォレストカート'99", CANVAS_WIDTH * 0.5, 124);

    const logoGrad = ctx.createLinearGradient(0, 84, 0, 158);
    logoGrad.addColorStop(0, '#fff799');
    logoGrad.addColorStop(0.45, '#ffd32a');
    logoGrad.addColorStop(1, '#ff5e57');
    ctx.fillStyle = logoGrad;
    ctx.fillText("フォレストカート'99", CANVAS_WIDTH * 0.5, 124);

    ctx.font = '900 17px sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText('FOREST KART ’99 — 全12コース収録！斜め俯瞰レトロカート', CANVAS_WIDTH * 0.5, 176);
    ctx.fillStyle = '#14181c';
    ctx.fillText('FOREST KART ’99 — 全12コース収録！斜め俯瞰レトロカート', CANVAS_WIDTH * 0.5, 176);
    ctx.restore();

    const btnW = 344;
    const btnH = 50;
    const btnX = CANVAS_WIDTH * 0.5 - btnW * 0.5;
    const modes: { id: string; label: string; accent?: boolean }[] = [
      { id: 'mode_gp', label: 'グランプリ (全12コース)', accent: true },
      { id: 'mode_vs', label: '対戦モード (1P vs CPU / 2P)' },
      { id: 'mode_ta', label: 'タイムアタック' },
      { id: 'mode_rec', label: '記録を見る' },
    ];
    modes.forEach((m, i) => {
      this.drawMetallicButton(
        ctx,
        { id: m.id, x: btnX, y: 218 + i * 60, w: btnW, h: btnH },
        m.label,
        state.hoverButtonId,
        state.focusedButtonId,
        20,
        Boolean(m.accent),
      );
    });

    ctx.save();
    ctx.fillStyle = 'rgba(15, 20, 28, 0.78)';
    drawRoundRect(ctx, 326, 658, 488, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#f5f6fa';
    ctx.font = 'bold 11.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      'アクセル: ↑/W/Aボタン/左クリック  |  ブレーキ: X/C/Ctrl/↓/Bボタン/右クリック',
      570,
      672,
    );
    ctx.fillStyle = '#ffd32a';
    ctx.fillText(
      'ドリフト＆ターボ: Space / Shift / Z / R1 / 左右同時クリック',
      570,
      689,
    );
    ctx.restore();

    const ctrlLabel =
      state.storage.controlScheme === 'mouse'
        ? '操作: マウス追従 (切替)'
        : '操作: キーボード / パッド (切替)';
    this.drawMetallicButton(
      ctx,
      { id: 'title_ctrl', x: 18, y: 660, w: 300, h: 40 },
      ctrlLabel,
      state.hoverButtonId,
      state.focusedButtonId,
      14,
    );
    this.drawMetallicButton(
      ctx,
      { id: 'title_mute', x: 822, y: 660, w: 120, h: 40 },
      state.storage.muted ? 'サウンド: OFF' : 'サウンド: ON',
      state.hoverButtonId,
      state.focusedButtonId,
      14,
    );
  }

  private renderEntryScreen(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    bgGrad.addColorStop(0, '#2258a0');
    bgGrad.addColorStop(1, '#14386b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    for (let x = 0; x < CANVAS_WIDTH; x += 48) {
      for (let y = 0; y < CANVAS_HEIGHT; y += 48) {
        if (((x + y) / 48) % 2 === 0) ctx.fillRect(x, y, 48, 48);
      }
    }

    ctx.strokeStyle = '#9be0ff';
    ctx.lineWidth = 5;
    drawRoundRect(ctx, 28, 24, CANVAS_WIDTH - 56, CANVAS_HEIGHT - 48, 14);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px sans-serif';
    ctx.textAlign = 'center';
    const modeTitle =
      state.mode === 'grandprix'
        ? 'グランプリ — エントリー'
        : state.mode === 'versus_2p'
          ? '対戦モード (ローカル2P) — エントリー'
          : state.mode === 'versus_cpu'
            ? '対戦モード (1P vs CPU) — エントリー'
            : 'タイムアタック — エントリー';
    ctx.fillText(modeTitle, CANVAS_WIDTH * 0.5, 64);

    const selectedPlayer =
      state.storage.players.find((p) => p.id === state.storage.selectedPlayerId) ??
      state.storage.players[0];

    // Left Column: Player Name Slots
    ctx.fillStyle = 'rgba(11, 16, 24, 0.82)';
    drawRoundRect(ctx, 56, 98, 280, 440, 10);
    ctx.fill();
    ctx.strokeStyle = '#74b9ff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#ffd32a';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('プレイヤー名 (最大8スロット)', 196, 124);

    state.storage.players.forEach((slot, idx) => {
      const isSel = slot.id === selectedPlayer.id;
      const btnId = `slot_${slot.id}`;
      const isFoc = state.focusedButtonId === btnId;
      const btn: UiButton = { id: btnId, x: 74, y: 142 + idx * 42, w: 244, h: 34 };
      this.buttons.push(btn);
      ctx.fillStyle = isSel ? '#ffd32a' : '#26303d';
      drawRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 6);
      ctx.fill();
      ctx.strokeStyle = isFoc ? '#fff200' : isSel ? '#ffffff' : '#576574';
      ctx.lineWidth = isFoc ? 3 : 1.5;
      ctx.stroke();

      ctx.fillStyle = isSel ? '#14181c' : '#ffffff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${isFoc ? '▶ ' : ''}${idx + 1}. ${slot.name}`, btn.x + 12, btn.y + 21);
    });

    if (state.storage.players.length < 8) {
      this.drawMetallicButton(
        ctx,
        { id: 'slot_new', x: 74, y: 486, w: 116, h: 36 },
        '新規作成',
        state.hoverButtonId,
        state.focusedButtonId,
        14,
      );
    }
    this.drawMetallicButton(
      ctx,
      { id: 'slot_rename', x: 202, y: 486, w: 116, h: 36 },
      state.isTypingName ? '確定' : '名前変更',
      state.hoverButtonId,
      state.focusedButtonId,
      14,
      state.isTypingName,
    );

    if (state.isTypingName) {
      ctx.fillStyle = '#0be881';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`入力中: ${state.editingName}_`, 196, 532);
    }

    // Right Top: Character Selection
    ctx.fillStyle = 'rgba(11, 16, 24, 0.82)';
    drawRoundRect(ctx, 360, 98, 544, 212, 10);
    ctx.fill();
    ctx.strokeStyle = '#74b9ff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#ffd32a';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('キャラクター選択 (1P)', 632, 124);

    CHARACTERS.forEach((char, idx) => {
      const cx = 424 + idx * 104;
      const cy = 204;
      const btnId = `char_${char.id}`;
      const isSel = selectedPlayer.characterId === char.id;
      const isFoc = state.focusedButtonId === btnId;
      const btn: UiButton = { id: btnId, x: cx - 44, y: 142, w: 88, h: 144 };
      this.buttons.push(btn);

      ctx.fillStyle = isSel ? 'rgba(255, 211, 42, 0.28)' : 'rgba(255, 255, 255, 0.06)';
      drawRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
      ctx.fill();
      ctx.strokeStyle = isFoc ? '#fff200' : isSel ? '#ffd32a' : '#485460';
      ctx.lineWidth = isFoc ? 3.5 : isSel ? 2.8 : 1.5;
      ctx.stroke();

      if (isFoc) {
        ctx.fillStyle = '#fff200';
        ctx.font = '900 13px sans-serif';
        ctx.fillText('▼', cx, btn.y + 13);
      }

      drawAnimalFace(ctx, char, cx, cy - 2, 29, isSel || isFoc ? Math.sin(state.animTime * 4) * 0.45 : 0, {
        boosting: isSel,
      });
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(char.name, cx, cy + 52);
      ctx.fillStyle = '#b2bec3';
      ctx.font = '10px sans-serif';
      ctx.fillText(char.species, cx, cy + 68);
    });

    // Right Middle: Class, Cup/Track, Laps & Qualifying Options
    ctx.fillStyle = 'rgba(11, 16, 24, 0.82)';
    drawRoundRect(ctx, 360, 326, 544, 216, 10);
    ctx.fill();
    ctx.strokeStyle = '#74b9ff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#ffd32a';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('クラス・周回数・予選モード設定', 632, 349);

    const classes: { id: CcClass; label: string; desc: string }[] = [
      { id: '50cc', label: '50cc Class', desc: '遅め・初心者向け' },
      { id: '80cc', label: '80cc Class', desc: '標準バランス' },
      { id: '100cc', label: '100cc Class', desc: '高速・歯ごたえあり' },
    ];
    classes.forEach((c, idx) => {
      const bx = 384 + idx * 170;
      const isSel = selectedPlayer.ccClass === c.id;
      this.drawMetallicButton(
        ctx,
        { id: `class_${c.id}`, x: bx, y: 364, w: 156, h: 42 },
        c.label,
        state.hoverButtonId,
        state.focusedButtonId,
        15,
        isSel,
      );
      ctx.fillStyle = '#d2dae2';
      ctx.font = '10.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.desc, bx + 78, 419);
    });

    if (state.mode === 'versus_cpu' || state.mode === 'versus_2p') {
      this.drawMetallicButton(
        ctx,
        { id: 'toggle_vs_type', x: 384, y: 436, w: 196, h: 38 },
        state.mode === 'versus_2p' ? '形式: ローカル2P' : '形式: 1P vs CPU',
        state.hoverButtonId,
        state.focusedButtonId,
        13.5,
      );
      const tDef = TRACK_GEOMETRIES[state.selectedTrackIdx].def;
      this.drawMetallicButton(
        ctx,
        { id: 'prev_track', x: 590, y: 436, w: 40, h: 38 },
        '◀',
        state.hoverButtonId,
        state.focusedButtonId,
        14,
      );
      this.drawMetallicButton(
        ctx,
        { id: 'cycle_track', x: 636, y: 436, w: 246, h: 38 },
        `R${tDef.roundNumber}: ${tDef.name} ▶`,
        state.hoverButtonId,
        state.focusedButtonId,
        13.5,
      );

      this.drawMetallicButton(
        ctx,
        { id: 'prev_gp_laps', x: 384, y: 486, w: 38, h: 38 },
        '◀',
        state.hoverButtonId,
        state.focusedButtonId,
        13,
      );
      this.drawMetallicButton(
        ctx,
        { id: 'toggle_gp_laps', x: 428, y: 486, w: 184, h: 38 },
        `周回数: ${state.storage.gpLaps}周 ▶`,
        state.hoverButtonId,
        state.focusedButtonId,
        14,
      );
      this.drawMetallicButton(
        ctx,
        { id: 'toggle_qualifying', x: 624, y: 486, w: 258, h: 38 },
        state.storage.qualifyingEnabled ? '予選モード: ON (最速順グリッド)' : '予選モード: OFF',
        state.hoverButtonId,
        state.focusedButtonId,
        13.5,
        state.storage.qualifyingEnabled,
      );
    } else if (state.mode === 'timeattack') {
      const tDef = TRACK_GEOMETRIES[state.selectedTrackIdx].def;
      this.drawMetallicButton(
        ctx,
        { id: 'prev_track', x: 384, y: 458, w: 42, h: 44 },
        '◀',
        state.hoverButtonId,
        state.focusedButtonId,
        14,
      );
      this.drawMetallicButton(
        ctx,
        { id: 'cycle_track', x: 432, y: 458, w: 268, h: 44 },
        `R${tDef.roundNumber}: ${tDef.name} ▶`,
        state.hoverButtonId,
        state.focusedButtonId,
        14,
      );
      this.drawMetallicButton(
        ctx,
        { id: 'toggle_ta_laps', x: 712, y: 458, w: 170, h: 44 },
        `周回数: ${state.storage.timeAttackLaps}周`,
        state.hoverButtonId,
        state.focusedButtonId,
        14,
      );
    } else {
      const cupLabel =
        state.gpCup === 'forest_cup'
          ? 'カップ選択: フォレストカップ (ROUND 1〜6)'
          : state.gpCup === 'starlight_cup'
            ? 'カップ選択: スターライトカップ (ROUND 7〜12 ★新コース)'
            : 'カップ選択: オールツアーGP (全12ラウンド制覇！)';
      this.drawMetallicButton(
        ctx,
        { id: 'toggle_gp_cup', x: 384, y: 436, w: 498, h: 38 },
        cupLabel,
        state.hoverButtonId,
        state.focusedButtonId,
        14.5,
      );

      this.drawMetallicButton(
        ctx,
        { id: 'prev_gp_laps', x: 384, y: 486, w: 38, h: 38 },
        '◀',
        state.hoverButtonId,
        state.focusedButtonId,
        13,
      );
      this.drawMetallicButton(
        ctx,
        { id: 'toggle_gp_laps', x: 428, y: 486, w: 184, h: 38 },
        `周回数: ${state.storage.gpLaps}周 ▶`,
        state.hoverButtonId,
        state.focusedButtonId,
        14,
      );
      this.drawMetallicButton(
        ctx,
        { id: 'toggle_qualifying', x: 624, y: 486, w: 258, h: 38 },
        state.storage.qualifyingEnabled ? '予選モード: ON (最速順グリッド)' : '予選モード: OFF',
        state.hoverButtonId,
        state.focusedButtonId,
        13.5,
        state.storage.qualifyingEnabled,
      );
    }

    this.drawMetallicButton(
      ctx,
      { id: 'entry_back', x: 56, y: 586, w: 180, h: 52 },
      'タイトルへ戻る',
      state.hoverButtonId,
      state.focusedButtonId,
      16,
    );
    this.drawMetallicButton(
      ctx,
      { id: 'entry_start', x: 644, y: 586, w: 260, h: 52 },
      'レーススタート！',
      state.hoverButtonId,
      state.focusedButtonId,
      20,
      true,
    );
  }

  private renderRecordsScreen(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    grad.addColorStop(0, '#1e3799');
    grad.addColorStop(1, '#0c2461');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.fillStyle = '#ffd32a';
    ctx.font = '900 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('全12コース ベストラップ記録', CANVAS_WIDTH * 0.5, 46);

    // Clean 3 columns × 4 rows grid displaying all 12 courses on 1 screen!
    TRACK_GEOMETRIES.forEach((tg, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = 28 + col * 306;
      const y = 78 + row * 134;
      ctx.fillStyle = 'rgba(11, 15, 22, 0.86)';
      drawRoundRect(ctx, x, y, 292, 120, 9);
      ctx.fill();
      ctx.strokeStyle = idx >= 6 ? '#ff9ff3' : '#74b9ff';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.fillStyle = idx >= 6 ? '#ff9ff3' : '#74b9ff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`R${tg.def.roundNumber}: ${tg.def.name}`, x + 12, y + 23);

      const rec = state.storage.trackBests[tg.def.id];
      if (rec) {
        const ch = getCharacterById(rec.characterId);
        drawAnimalFace(ctx, ch, x + 38, y + 74, 21, 0);
        drawSevenSegmentText(ctx, formatTimeMs(rec.timeMs), x + 72, y + 50, 12.5, 20, '#18ff6d');
        ctx.fillStyle = '#ffffff';
        ctx.font = '12px sans-serif';
        ctx.fillText(`${rec.playerName} (${rec.ccClass})`, x + 72, y + 96);
      } else {
        ctx.fillStyle = '#636e72';
        ctx.font = 'bold 16px monospace';
        ctx.fillText('--:--:-- (記録なし)', x + 18, y + 74);
      }
    });

    this.drawMetallicButton(
      ctx,
      { id: 'records_back', x: CANVAS_WIDTH * 0.5 - 120, y: 632, w: 240, h: 48 },
      'タイトルへ戻る',
      state.hoverButtonId,
      state.focusedButtonId,
      18,
    );
  }

  private renderPreRoundScreen(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const grad = ctx.createRadialGradient(
      CANVAS_WIDTH * 0.5,
      CANVAS_HEIGHT * 0.45,
      40,
      CANVAS_WIDTH * 0.5,
      CANVAS_HEIGHT * 0.5,
      560,
    );
    grad.addColorStop(0, '#182436');
    grad.addColorStop(1, '#090c12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const def = state.geom.def;
    const isQual = state.sessionPhase === 'qualifying';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd32a';
    ctx.font = '900 44px sans-serif';
    ctx.fillText(`ROUND ${def.roundNumber}`, CANVAS_WIDTH * 0.5, 80);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(def.name, CANVAS_WIDTH * 0.5, 126);

    if (isQual) {
      ctx.fillStyle = '#00e5ff';
      ctx.font = '900 20px sans-serif';
      ctx.fillText('【 予選タイムアタック / QUALIFYING 】', CANVAS_WIDTH * 0.5, 162);
    } else if (state.mode !== 'timeattack') {
      const p1GridIdx = state.qualifyingOrderIds.indexOf('p1');
      const gridNote =
        p1GridIdx >= 0
          ? `【 決勝レース (${def.laps}周) — 予選 ${p1GridIdx + 1}番グリッド発進！ 】`
          : `【 決勝レース (${def.laps}周) 】`;
      ctx.fillStyle = p1GridIdx === 0 ? '#ffd32a' : '#7bed9f';
      ctx.font = '900 19px sans-serif';
      ctx.fillText(gridNote, CANVAS_WIDTH * 0.5, 162);
    }

    const mapX = CANVAS_WIDTH * 0.5 - 175;
    const mapY = 184;
    const mapW = 350;
    const mapH = 292;
    ctx.fillStyle = '#111924';
    drawRoundRect(ctx, mapX, mapY, mapW, mapH, 12);
    ctx.fill();
    ctx.strokeStyle = isQual ? '#00e5ff' : '#74b9ff';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.save();
    ctx.translate(mapX + 24, mapY + 18);
    ctx.scale(302 / WORLD_WIDTH, 256 / WORLD_HEIGHT);
    this.strokeClosedLoop(ctx, state.geom.samples, def.trackWidth + 16, isQual ? '#00e5ff' : '#74b9ff');
    this.strokeClosedLoop(ctx, state.geom.samples, def.trackWidth - 14, '#2d3436');
    const p0 = state.geom.samples[0];
    ctx.fillStyle = '#ffd32a';
    ctx.beginPath();
    ctx.arc(p0.x, p0.y, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const best = state.storage.trackBests[def.id];
    ctx.fillStyle = '#0be881';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(
      `Best Time: ${best ? formatTimeMs(best.timeMs) : '--:--:--'}`,
      CANVAS_WIDTH * 0.5,
      524,
    );

    ctx.fillStyle = isQual ? '#00e5ff' : '#ff9f43';
    ctx.font = 'bold 23px sans-serif';
    const condText = isQual
      ? `制限時間 ${Math.round(state.qualifyingDurationMs / 1000)}秒 — 最速ラップで決勝スタート順を決定！`
      : state.mode === 'grandprix'
        ? `クリア条件: ${def.clearRank}位以内 (${def.laps}周)`
        : state.mode === 'timeattack'
          ? `タイムアタック (${def.laps}周)`
          : `1位を目指せ！ (${def.laps}周)`;
    ctx.fillText(condText, CANVAS_WIDTH * 0.5, 574);

    ctx.fillStyle = '#808e9b';
    ctx.font = '14px sans-serif';
    ctx.fillText('ボタン・キー・クリックでスキップ (急カーブ手前はブレーキ X / Ctrl / ↓ で鋭く曲がれる！)', CANVAS_WIDTH * 0.5, 648);
  }

  private renderPauseOverlay(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.68)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const isQual = state.sessionPhase === 'qualifying';
    ctx.fillStyle = '#ffd32a';
    ctx.font = '900 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isQual ? 'PAUSED (予選)' : 'PAUSED', CANVAS_WIDTH * 0.5, 200);

    const startY = isQual ? 256 : 290;
    this.drawMetallicButton(
      ctx,
      { id: 'pause_resume', x: CANVAS_WIDTH * 0.5 - 150, y: startY, w: 300, h: 50 },
      'レースに戻る (Esc / P)',
      state.hoverButtonId,
      state.focusedButtonId,
      18,
      true,
    );
    if (isQual) {
      this.drawMetallicButton(
        ctx,
        { id: 'pause_finish_qual', x: CANVAS_WIDTH * 0.5 - 150, y: startY + 64, w: 300, h: 50 },
        '予選を切り上げて決勝へ',
        state.hoverButtonId,
        state.focusedButtonId,
        17,
      );
    }
    this.drawMetallicButton(
      ctx,
      {
        id: 'pause_retry',
        x: CANVAS_WIDTH * 0.5 - 150,
        y: startY + (isQual ? 128 : 68),
        w: 300,
        h: 50,
      },
      isQual ? '予選をやり直す' : 'リトライ',
      state.hoverButtonId,
      state.focusedButtonId,
      18,
    );
    this.drawMetallicButton(
      ctx,
      {
        id: 'pause_title',
        x: CANVAS_WIDTH * 0.5 - 150,
        y: startY + (isQual ? 192 : 136),
        w: 300,
        h: 50,
      },
      'タイトルへ戻る',
      state.hoverButtonId,
      state.focusedButtonId,
      18,
    );
  }

  private renderQualifyingResultsOverlay(
    ctx: CanvasRenderingContext2D,
    state: RenderContextState,
  ): void {
    ctx.fillStyle = 'rgba(6, 12, 24, 0.88)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#00e5ff';
    ctx.font = '900 34px sans-serif';
    ctx.fillText('QUALIFYING RESULTS — 予選結果', CANVAS_WIDTH * 0.5, 50);

    ctx.fillStyle = '#ffd32a';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(
      `最速ラップ順で決勝レース (${state.geom.def.laps}周) のスタートグリッドが決定しました！`,
      CANVAS_WIDTH * 0.5,
      82,
    );

    const sorted = [...state.karts].sort((a, b) => a.rank - b.rank);
    sorted.forEach((k, idx) => {
      const isLeft = idx < 3;
      const cardX = isLeft ? 70 : 495;
      const cardY = isLeft ? 108 + idx * 142 : 108 + (idx - 3) * 142;
      const cardW = 395;
      const cardH = 122;

      const grad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, '#e6f0f8');
      grad.addColorStop(1, '#c4d4e4');
      ctx.fillStyle = grad;
      drawRoundRect(ctx, cardX, cardY, cardW, cardH, 10);
      ctx.fill();
      ctx.lineWidth = k.isPlayer ? 4 : 2;
      ctx.strokeStyle = k.isPlayer ? '#ffd32a' : '#57606f';
      ctx.stroke();

      ctx.fillStyle =
        idx === 0 ? '#ffd32a' : idx === 1 ? '#a4b0be' : idx === 2 ? '#cd6133' : '#2f3542';
      ctx.beginPath();
      ctx.arc(cardX + 42, cardY + 61, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = idx < 3 ? '#1e272e' : '#ffffff';
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${idx + 1}番`, cardX + 42, cardY + 63);

      drawAnimalFace(ctx, k.character, cardX + 106, cardY + 61, 27, 0, {
        boosting: idx === 0,
      });

      ctx.textAlign = 'left';
      ctx.fillStyle = '#1e272e';
      ctx.font = '900 19px sans-serif';
      ctx.fillText(k.name + (k.isPlayer ? ' ★' : ''), cardX + 150, cardY + 42);

      const bestLapStr = k.bestLapMs !== null ? formatTimeMs(k.bestLapMs) : 'NO TIME (未計測)';
      ctx.fillStyle = '#2f3542';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(`Best Lap: ${bestLapStr}`, cardX + 150, cardY + 74);

      if (idx === 0) {
        ctx.fillStyle = '#d35400';
        ctx.font = '900 14px sans-serif';
        ctx.fillText('★ POLE POSITION! (最前列スタート)', cardX + 150, cardY + 102);
      } else {
        ctx.fillStyle = '#576574';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(`決勝 ${idx + 1}番グリッドから発進`, cardX + 150, cardY + 102);
      }
    });

    this.drawMetallicButton(
      ctx,
      { id: 'qual_to_final', x: CANVAS_WIDTH * 0.5 - 290, y: 604, w: 260, h: 54 },
      '決勝レースへ進む！',
      state.hoverButtonId,
      state.focusedButtonId,
      19,
      true,
    );
    this.drawMetallicButton(
      ctx,
      { id: 'qual_retry', x: CANVAS_WIDTH * 0.5 - 10, y: 604, w: 165, h: 54 },
      '予選やり直し',
      state.hoverButtonId,
      state.focusedButtonId,
      16,
    );
    this.drawMetallicButton(
      ctx,
      { id: 'res_title', x: CANVAS_WIDTH * 0.5 + 170, y: 604, w: 150, h: 54 },
      'タイトルへ',
      state.hoverButtonId,
      state.focusedButtonId,
      16,
    );
  }

  private renderResultsOverlay(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    ctx.fillStyle = 'rgba(8, 14, 24, 0.84)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.fillStyle = '#ffd32a';
    ctx.font = '900 38px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RACE RESULTS', CANVAS_WIDTH * 0.5, 58);

    const sorted = [...state.karts].sort((a, b) => a.rank - b.rank);
    const trackBest = state.storage.trackBests[state.geom.def.id];

    sorted.forEach((k, idx) => {
      const isLeft = idx < 3;
      const cardX = isLeft ? 70 : 495;
      const cardY = isLeft ? 105 + idx * 145 : 105 + (idx - 3) * 145;
      const cardW = 395;
      const cardH = 126;

      const grad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, '#e6ecf2');
      grad.addColorStop(1, '#c8d2de');
      ctx.fillStyle = grad;
      drawRoundRect(ctx, cardX, cardY, cardW, cardH, 10);
      ctx.fill();
      ctx.lineWidth = k.isPlayer ? 4 : 2;
      ctx.strokeStyle = k.isPlayer ? '#ffd32a' : '#57606f';
      ctx.stroke();

      ctx.fillStyle = idx === 0 ? '#ffd32a' : idx === 1 ? '#a4b0be' : idx === 2 ? '#cd6133' : '#2f3542';
      ctx.beginPath();
      ctx.arc(cardX + 42, cardY + 63, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = idx < 3 ? '#1e272e' : '#ffffff';
      ctx.font = '900 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${k.rank}位`, cardX + 42, cardY + 65);

      drawAnimalFace(ctx, k.character, cardX + 108, cardY + 63, 28, 0, {
        boosting: idx === 0,
      });

      ctx.textAlign = 'left';
      ctx.fillStyle = '#1e272e';
      ctx.font = '900 20px sans-serif';
      ctx.fillText(k.name + (k.isPlayer ? ' ★' : ''), cardX + 154, cardY + 46);

      const bestLapStr = k.bestLapMs !== null ? formatTimeMs(k.bestLapMs) : '--:--:--';
      ctx.fillStyle = '#2f3542';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(`Best Lap: ${bestLapStr}`, cardX + 154, cardY + 80);

      if (k.bestLapMs !== null && trackBest && k.bestLapMs <= trackBest.timeMs && k.isPlayer) {
        ctx.fillStyle = '#e84118';
        ctx.font = '900 14px sans-serif';
        ctx.fillText('NEW RECORD!', cardX + 154, cardY + 105);
      }
    });

    const p1 = state.karts.find((k) => k.isPlayer && k.playerIndex === 0);
    const cleared =
      state.mode !== 'grandprix' || (p1 !== undefined && p1.rank <= state.geom.def.clearRank);

    ctx.textAlign = 'center';
    ctx.font = '900 22px sans-serif';
    ctx.fillStyle = cleared ? '#0be881' : '#ff5e57';
    const statusMsg =
      state.mode === 'grandprix'
        ? cleared
          ? `CLEAR! (条件: ${state.geom.def.clearRank}位以内)`
          : `FAILED... (${state.geom.def.clearRank}位以内が必要)`
        : 'FINISH!';
    ctx.fillText(statusMsg, CANVAS_WIDTH * 0.5, 575);

    if (state.mode === 'grandprix' && cleared) {
      const cupIndices = getCupTrackIndices(state.gpCup);
      const isFinalRound = state.cupStepIndex >= cupIndices.length - 1;
      this.drawMetallicButton(
        ctx,
        { id: 'res_next', x: CANVAS_WIDTH * 0.5 - 130, y: 612, w: 260, h: 54 },
        isFinalRound ? '表彰台へ！' : '次のラウンドへ',
        state.hoverButtonId,
        state.focusedButtonId,
        20,
        true,
      );
    } else {
      this.drawMetallicButton(
        ctx,
        { id: 'res_retry', x: CANVAS_WIDTH * 0.5 - 260, y: 612, w: 230, h: 54 },
        'リトライ',
        state.hoverButtonId,
        state.focusedButtonId,
        18,
        true,
      );
      this.drawMetallicButton(
        ctx,
        { id: 'res_title', x: CANVAS_WIDTH * 0.5 + 30, y: 612, w: 230, h: 54 },
        'タイトルへ戻る',
        state.hoverButtonId,
        state.focusedButtonId,
        18,
      );
    }
  }

  private renderPodiumScreen(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    grad.addColorStop(0, '#1e3799');
    grad.addColorStop(1, '#0c2461');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const confettiColors = ['#ffd32a', '#ff5e57', '#0be881', '#48dbfb', '#ff9ff3'];
    for (let i = 0; i < 45; i++) {
      const cx = (i * 73 + Math.sin(state.animTime * 2 + i) * 30) % CANVAS_WIDTH;
      const cy = (i * 59 + state.animTime * (45 + (i % 4) * 12)) % CANVAS_HEIGHT;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(state.animTime * 3 + i);
      ctx.fillStyle = confettiColors[i % confettiColors.length];
      ctx.fillRect(-4, -2.5, 8, 5);
      ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.font = 'italic 900 56px sans-serif';
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#14181c';
    ctx.strokeText('Congratulations!!', CANVAS_WIDTH * 0.5, 92);
    ctx.fillStyle = '#ffd32a';
    ctx.fillText('Congratulations!!', CANVAS_WIDTH * 0.5, 92);

    for (const tx of [125, CANVAS_WIDTH - 125]) {
      const tGrad = ctx.createLinearGradient(tx - 40, 180, tx + 40, 290);
      tGrad.addColorStop(0, '#fff799');
      tGrad.addColorStop(0.5, '#ffd32a');
      tGrad.addColorStop(1, '#d68910');
      ctx.fillStyle = tGrad;
      ctx.beginPath();
      ctx.arc(tx, 210, 42, 0, Math.PI, false);
      ctx.fill();
      ctx.fillRect(tx - 10, 250, 20, 42);
      drawRoundRect(ctx, tx - 34, 290, 68, 18, 4);
      ctx.fill();
      ctx.strokeStyle = '#fff200';
      ctx.lineWidth = 4;
      ctx.strokeRect(tx - 54, 210, 108, 22);
    }

    const sorted = [...state.karts].sort((a, b) => a.rank - b.rank).slice(0, 3);
    const slots = [
      { rankIdx: 1, x: 315, y: 420, h: 130, label: '2nd' },
      { rankIdx: 0, x: 480, y: 360, h: 190, label: '1st' },
      { rankIdx: 2, x: 645, y: 455, h: 95, label: '3rd' },
    ];

    for (const s of slots) {
      const k = sorted[s.rankIdx];
      ctx.fillStyle = s.rankIdx === 0 ? '#ffd32a' : s.rankIdx === 1 ? '#dfe4ea' : '#cd6133';
      drawRoundRect(ctx, s.x - 65, s.y, 130, s.h, 8);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#1e272e';
      ctx.font = '900 28px sans-serif';
      ctx.fillText(s.label, s.x, s.y + 44);

      if (k) {
        drawAnimalFace(ctx, k.character, s.x, s.y - 44, 36, Math.sin(state.animTime * 3) * 0.25, {
          boosting: s.rankIdx === 0,
        });
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 18px sans-serif';
        ctx.fillText(k.name, s.x, s.y - 98);
      }
    }

    this.drawMetallicButton(
      ctx,
      { id: 'podium_title', x: CANVAS_WIDTH * 0.5 - 140, y: 615, w: 280, h: 52 },
      'タイトルへ戻る',
      state.hoverButtonId,
      state.focusedButtonId,
      20,
      true,
    );
  }
}
