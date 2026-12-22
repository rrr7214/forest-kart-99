import {
  CcClass,
  GameMode,
  KartState,
  LapRecordEntry,
  Particle,
  ScreenState,
  SkidMark,
  StorageData,
  TrackGeometry,
  TrackObstacle,
} from '../types';
import { CHARACTERS, getCharacterById } from './characters';
import { CLASS_SPECS } from './physics';
import { drawAnimalFace, drawKart, drawRoundRect, formatTimeMs } from './sprites';
import { CANVAS_HEIGHT, CANVAS_WIDTH, HUD_WIDTH, RACE_HEIGHT, RACE_WIDTH, TRACK_GEOMETRIES } from './tracks';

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
  roundIndex: number;
  ccClass: CcClass;
  p2CharacterId: string;
  entryTab: 'name' | 'char' | 'class';
  editingName: string;
  isTypingName: boolean;
  selectedTrackIdx: number;
  animTime: number;
  hoverButtonId: string | null;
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

    // 1. Rich Themed Terrain Background
    if (theme === 'seaside') {
      const grad = ctx.createRadialGradient(
        RACE_WIDTH * 0.45,
        RACE_HEIGHT * 0.45,
        40,
        RACE_WIDTH * 0.5,
        RACE_HEIGHT * 0.5,
        520,
      );
      grad.addColorStop(0, '#4dd0ff');
      grad.addColorStop(0.6, '#1ea1e8');
      grad.addColorStop(1, '#106eb4');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      // Pool mosaic tile grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      for (let x = 0; x < RACE_WIDTH; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, RACE_HEIGHT);
        ctx.stroke();
      }
      for (let y = 0; y < RACE_HEIGHT; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(RACE_WIDTH, y);
        ctx.stroke();
      }

      // Poolside red-white floating lifebuoys
      for (const [bx, by] of [
        [48, 665],
        [710, 665],
        [705, 80],
      ]) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.arc(bx + 3, by + 4, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, by, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.save();
        ctx.setLineDash([9, 10]);
        ctx.strokeStyle = '#eb2f06';
        ctx.beginPath();
        ctx.arc(bx, by, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    } else if (theme === 'snow') {
      const grad = ctx.createLinearGradient(0, 0, 0, RACE_HEIGHT);
      grad.addColorStop(0, '#f5faff');
      grad.addColorStop(1, '#cfe4f7');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      // Soft 3D snow mounds
      for (let i = 0; i < 28; i++) {
        const sx = (i * 137) % RACE_WIDTH;
        const sy = (i * 223) % RACE_HEIGHT;
        ctx.fillStyle = 'rgba(180, 210, 238, 0.38)';
        ctx.beginPath();
        ctx.ellipse(sx + 4, sy + 4, 52, 23, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 50, 22, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'autumn') {
      const grad = ctx.createLinearGradient(0, 0, 0, RACE_HEIGHT);
      grad.addColorStop(0, '#8d7244');
      grad.addColorStop(1, '#68522d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      // Brick / cobble texture & fallen autumn leaves
      ctx.fillStyle = 'rgba(55, 40, 18, 0.22)';
      for (let i = 0; i < 85; i++) {
        ctx.fillRect((i * 97) % RACE_WIDTH, (i * 151) % RACE_HEIGHT, 18, 9);
      }
      const leafPalette = ['#e67e22', '#f1c40f', '#d35400', '#e74c3c'];
      for (let i = 0; i < 95; i++) {
        ctx.fillStyle = leafPalette[i % leafPalette.length];
        const lx = (i * 79 + 17) % RACE_WIDTH;
        const ly = (i * 131 + 29) % RACE_HEIGHT;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 3.5, 2, i * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'toyblock') {
      const grad = ctx.createLinearGradient(0, 0, 0, RACE_HEIGHT);
      grad.addColorStop(0, '#72bf52');
      grad.addColorStop(1, '#539e36');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
      for (let x = 0; x < RACE_WIDTH; x += 38) {
        for (let y = 0; y < RACE_HEIGHT; y += 38) {
          if (Math.floor(x / 38 + y / 38) % 2 === 0) {
            ctx.fillRect(x, y, 38, 38);
          }
        }
      }
    } else {
      // Lush sunlit forest meadow
      const grad = ctx.createRadialGradient(
        RACE_WIDTH * 0.45,
        RACE_HEIGHT * 0.4,
        50,
        RACE_WIDTH * 0.5,
        RACE_HEIGHT * 0.5,
        540,
      );
      grad.addColorStop(0, '#62b848');
      grad.addColorStop(0.65, '#4b9b35');
      grad.addColorStop(1, '#377c25');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      // Grass tufts & wildflowers
      for (let i = 0; i < 110; i++) {
        const gx = (i * 113 + 21) % RACE_WIDTH;
        const gy = (i * 179 + 13) % RACE_HEIGHT;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(42, 102, 26, 0.32)' : 'rgba(128, 214, 92, 0.25)';
        ctx.beginPath();
        ctx.arc(gx, gy, 8 + (i % 7), 0, Math.PI * 2);
        ctx.fill();

        if (i % 5 === 0) {
          ctx.fillStyle = i % 10 === 0 ? '#fff200' : '#ffffff';
          ctx.beginPath();
          ctx.arc(gx + 3, gy - 2, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 2. 3D Extruded Track Embankment & Ambient Drop Shadow
    this.strokeClosedLoop(ctx, geom.samples, trackWidth + 28, 'rgba(0, 0, 0, 0.34)', 2, 10);
    const deckWallColor =
      theme === 'seaside'
        ? '#1f5f8b'
        : theme === 'snow'
          ? '#8ca6bd'
          : theme === 'toyblock'
            ? '#5c3c20'
            : '#3a4048';
    this.strokeClosedLoop(ctx, geom.samples, trackWidth + 20, deckWallColor, 0, 6);

    // 3. Detailed 3D Curbs / Toy-block Studded Borders
    if (theme === 'toyblock') {
      const blockColors = ['#eb2f06', '#f6b93b', '#1e90ff', '#2ed573'];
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

        // Toy block studs along outer & inner edges!
        const le = geom.leftEdge[i];
        const re = geom.rightEdge[i];
        for (const edgePt of [
          { x: le.x + geom.normals[i].x * 5, y: le.y + geom.normals[i].y * 5 },
          { x: re.x - geom.normals[i].x * 5, y: re.y - geom.normals[i].y * 5 },
        ]) {
          ctx.beginPath();
          ctx.arc(edgePt.x, edgePt.y, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.35)';
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
    } else if (theme === 'seaside') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 20, '#ffffff');
      ctx.save();
      ctx.setLineDash([12, 12]);
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 20, '#00a8ff');
      ctx.restore();
    } else if (theme === 'snow') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 20, '#dfe6e9');
      ctx.save();
      ctx.setLineDash([15, 15]);
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 20, '#74b9ff');
      ctx.restore();
    } else {
      // Crisp alternating red-white 3D curbs
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 18, '#f5f6fa');
      ctx.save();
      ctx.setLineDash([13, 13]);
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 18, '#e84118');
      ctx.restore();
    }

    // Thin dark curb seam
    this.strokeClosedLoop(ctx, geom.samples, trackWidth + 2, 'rgba(15, 20, 26, 0.55)');

    // 4. Multi-Layered Road Surface & Grain
    if (surface === 'asphalt') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth, '#444b55');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth - 8, '#4f5763');
      // Darker racing groove in the middle
      this.strokeClosedLoop(ctx, geom.samples, trackWidth * 0.48, 'rgba(34, 38, 44, 0.36)');
      // Crisp white edge lines
      this.strokeEdgeLoop(ctx, geom.leftEdge, -3, geom.normals, 1.5, 'rgba(255, 255, 255, 0.42)');
      this.strokeEdgeLoop(ctx, geom.rightEdge, 3, geom.normals, 1.5, 'rgba(255, 255, 255, 0.42)');
      // Center dashed guide line
      ctx.save();
      ctx.setLineDash([14, 18]);
      this.strokeClosedLoop(ctx, geom.samples, 2, 'rgba(255, 255, 255, 0.22)');
      ctx.restore();
    } else if (surface === 'dirt') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth, '#9c5a2e');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth - 10, '#b36b3b');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth * 0.56, '#c27846');
      ctx.save();
      ctx.setLineDash([9, 18]);
      this.strokeClosedLoop(ctx, geom.samples, trackWidth * 0.35, 'rgba(110, 58, 22, 0.28)');
      ctx.restore();
    } else if (surface === 'ice') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth, '#8fc3e6');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth - 10, '#aed8f2');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth * 0.5, '#cbe9fa');
      ctx.save();
      ctx.setLineDash([24, 16]);
      this.strokeClosedLoop(ctx, geom.samples, trackWidth * 0.65, 'rgba(255, 255, 255, 0.38)');
      ctx.restore();
    }

    // Subtle procedural road grain speckles along samples
    for (let i = 0; i < geom.samples.length; i++) {
      const s = geom.samples[i];
      const n = geom.normals[i];
      for (let g = 0; g < 3; g++) {
        const off = (((i * 37 + g * 19) % 100) / 100 - 0.5) * (trackWidth - 12);
        ctx.fillStyle =
          surface === 'ice'
            ? 'rgba(255, 255, 255, 0.45)'
            : surface === 'dirt'
              ? 'rgba(72, 38, 14, 0.3)'
              : 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(s.x + n.x * off, s.y + n.y * off, 2, 2);
      }
    }

    // 5. Start / Finish checkered line & starting grid boxes
    this.drawStartFinishLine(ctx, geom);

    // 6. Grandstand & Marshall box in top-left
    this.drawGrandstandStatic(ctx, theme);

    // 7. Obstacles (sorted by y for 3/4 depth)
    const sortedObs = [...geom.def.obstacles].sort((a, b) => a.y - b.y);
    for (const obs of sortedObs) {
      this.drawObstacle(ctx, obs);
    }

    // 8. Overhead Start/Finish Gantry Arch spanning across samples[0]
    this.drawStartGantry(ctx, geom);
  }

  private strokeEdgeLoop(
    ctx: CanvasRenderingContext2D,
    edgePts: { x: number; y: number }[],
    inset: number,
    normals: { x: number; y: number }[],
    width: number,
    color: string,
  ): void {
    if (edgePts.length === 0) return;
    ctx.beginPath();
    ctx.moveTo(edgePts[0].x + normals[0].x * inset, edgePts[0].y + normals[0].y * inset);
    for (let i = 1; i < edgePts.length; i++) {
      ctx.lineTo(edgePts[i].x + normals[i].x * inset, edgePts[i].y + normals[i].y * inset);
    }
    ctx.closePath();
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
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

  private drawStartFinishLine(ctx: CanvasRenderingContext2D, geom: TrackGeometry): void {
    const p = geom.samples[0];
    const t = geom.tangents[0];
    const n = geom.normals[0];
    const angle = Math.atan2(t.y, t.x);
    const halfW = geom.def.trackWidth * 0.5;
    const rows = 3;
    const cols = 12;
    const cellW = 5.5;
    const cellH = (halfW * 2) / cols;

    // Starting grid U-brackets behind start line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.6;
    for (let g = 0; g < 5; g++) {
      const row = Math.floor(g / 2);
      const col = g % 2 === 0 ? -1 : 1;
      const backDist = 26 + row * 28;
      const sideOffset = col * 18;
      const gx = p.x - t.x * backDist + n.x * sideOffset;
      const gy = p.y - t.y * backDist + n.y * sideOffset;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(4, -9);
      ctx.lineTo(12, -9);
      ctx.lineTo(12, 9);
      ctx.lineTo(4, 9);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#181d24';
        ctx.fillRect((r - 1.5) * cellW, -halfW + c * cellH, cellW, cellH);
      }
    }
    ctx.restore();
  }

  private drawStartGantry(ctx: CanvasRenderingContext2D, geom: TrackGeometry): void {
    const le = geom.leftEdge[0];
    const re = geom.rightEdge[0];
    const n = geom.normals[0];
    const p1 = { x: le.x + n.x * 7, y: le.y + n.y * 7 };
    const p2 = { x: re.x - n.x * 7, y: re.y - n.y * 7 };

    // Gantry pillar bases & vertical posts (3/4 lift -18px in Y)
    for (const pt of [p1, p2]) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(pt.x + 3, pt.y + 3, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#dfe6e9';
      ctx.strokeStyle = '#2d3436';
      ctx.lineWidth = 1.5;
      drawRoundRect(ctx, pt.x - 4, pt.y - 22, 8, 24, 2);
      ctx.fill();
      ctx.stroke();
    }

    // Overhead banner beam (semi-transparent so karts underneath stay visible)
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.strokeStyle = '#1e272e';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y - 20);
    ctx.lineTo(p2.x, p2.y - 20);
    ctx.stroke();

    ctx.strokeStyle = '#ffd32a';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y - 20);
    ctx.lineTo(p2.x, p2.y - 20);
    ctx.stroke();

    const midX = (p1.x + p2.x) * 0.5;
    const midY = (p1.y + p2.y) * 0.5 - 20;
    const beamAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    ctx.translate(midX, midY);
    ctx.rotate(beamAngle > Math.PI * 0.5 || beamAngle < -Math.PI * 0.5 ? beamAngle + Math.PI : beamAngle);
    ctx.fillStyle = '#1e272e';
    ctx.font = '900 8.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText("FOREST KART '99", 0, 0.5);
    ctx.restore();
  }

  private drawGrandstandStatic(ctx: CanvasRenderingContext2D, theme: string): void {
    const gx = 92;
    const gy = 14;
    const gw = 248;
    const gh = 70;

    // 3D Drop Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    drawRoundRect(ctx, gx + 6, gy + 8, gw, gh, 7);
    ctx.fill();

    // Stadium concrete base
    const standGrad = ctx.createLinearGradient(gx, gy, gx, gy + gh);
    standGrad.addColorStop(0, theme === 'snow' ? '#95afc0' : '#7f8fa6');
    standGrad.addColorStop(1, '#353b48');
    ctx.fillStyle = standGrad;
    drawRoundRect(ctx, gx, gy, gw, gh, 7);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1e272e';
    ctx.stroke();

    // Striped canopy awning at top edge
    const stripeCount = 12;
    const sw = (gw - 8) / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#eb2f06' : '#f5f6fa';
      ctx.fillRect(gx + 4 + i * sw, gy + 2, sw, 8);
    }

    // Stepped bleachers
    const rowColors = ['#ced6e0', '#a4b0be', '#747d8c'];
    for (let r = 0; r < 3; r++) {
      ctx.fillStyle = rowColors[r];
      ctx.fillRect(gx + 7, gy + 14 + r * 18, gw - 14, 14);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(gx + 7, gy + 26 + r * 18, gw - 14, 2);
    }

    // Front safety catch-rail
    ctx.strokeStyle = '#dfe4ea';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx + 5, gy + gh - 3);
    ctx.lineTo(gx + gw - 5, gy + gh - 3);
    ctx.stroke();

    // Marshall box next to grandstand
    const mx = 354;
    const my = 30;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    drawRoundRect(ctx, mx + 5, my + 6, 46, 44, 4);
    ctx.fill();

    ctx.fillStyle = '#f5f6fa';
    drawRoundRect(ctx, mx, my, 46, 44, 4);
    ctx.fill();
    ctx.strokeStyle = '#1e272e';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Striped roof
    ctx.fillStyle = '#eb2f06';
    drawRoundRect(ctx, mx - 3, my - 7, 52, 13, 3);
    ctx.fill();
    ctx.stroke();

    // Glass observation window with glare
    ctx.fillStyle = '#273c75';
    ctx.fillRect(mx + 7, my + 12, 32, 15);
    ctx.strokeStyle = '#7f8fa6';
    ctx.lineWidth = 1;
    ctx.strokeRect(mx + 7, my + 12, 32, 15);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(mx + 10, my + 24);
    ctx.lineTo(mx + 20, my + 14);
    ctx.stroke();
  }

  private drawSpectatorsAndFlags(ctx: CanvasRenderingContext2D, animTime: number): void {
    const shirtColors = ['#ff5252', '#ffb142', '#33d9b2', '#34ace0', '#ff793f', '#706fd3', '#f7f1e3'];
    const skinColors = ['#ffeaa7', '#fab1a0', '#f8c291'];
    const gx = 104;
    const gy = 21;

    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 15; col++) {
        const idx = row * 15 + col;
        const bounce = Math.sin(animTime * 6.5 + idx * 0.85) * 1.6;
        const sx = gx + col * 15.6;
        const sy = gy + row * 18 + bounce;

        // Shoulders / shirt
        ctx.beginPath();
        ctx.arc(sx, sy + 4.5, 4.6, Math.PI, 0);
        ctx.fillStyle = shirtColors[idx % shirtColors.length];
        ctx.fill();

        // Head
        ctx.beginPath();
        ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = skinColors[idx % skinColors.length];
        ctx.fill();
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = '#1e272e';
        ctx.stroke();
      }
    }

    // Animated waving checkered flag at Marshall Box
    const fx = 403;
    const fy = 52;
    const wave = Math.sin(animTime * 7) * 0.35;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(-0.4 + wave);
    ctx.strokeStyle = '#dfe6e9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, -14);
    ctx.stroke();

    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#1e272e';
        ctx.fillRect(1 + c * 4, -14 + r * 4, 4, 4);
      }
    }
    ctx.restore();
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, obs: TrackObstacle): void {
    if (obs.type === 'dirtMound') {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(obs.x + 2, obs.y + 4, obs.radius * 1.02, obs.radius * 0.74, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(72, 36, 12, 0.45)';
      ctx.fill();

      const grad = ctx.createRadialGradient(
        obs.x - 4,
        obs.y - 5,
        2,
        obs.x,
        obs.y,
        obs.radius,
      );
      grad.addColorStop(0, '#f0a868');
      grad.addColorStop(0.6, '#c97b42');
      grad.addColorStop(1, '#8c4f23');
      ctx.beginPath();
      ctx.ellipse(obs.x, obs.y, obs.radius * 0.9, obs.radius * 0.65, 0, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
      return;
    }

    if (obs.type === 'guardBar') {
      const len = obs.length ?? 56;
      const angle = obs.angle ?? 0;
      ctx.save();
      ctx.translate(obs.x, obs.y);
      ctx.rotate(angle);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      drawRoundRect(ctx, -len * 0.5 + 3, -5 + 5, len, 10, 4);
      ctx.fill();

      ctx.fillStyle = '#ffd32a';
      drawRoundRect(ctx, -len * 0.5, -5, len, 10, 4);
      ctx.fill();
      ctx.strokeStyle = '#1e272e';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.save();
      drawRoundRect(ctx, -len * 0.5, -5, len, 10, 4);
      ctx.clip();
      ctx.fillStyle = '#1e272e';
      for (let x = -len * 0.5; x < len * 0.5; x += 14) {
        ctx.beginPath();
        ctx.moveTo(x, -6);
        ctx.lineTo(x + 7, -6);
        ctx.lineTo(x + 3, 6);
        ctx.lineTo(x - 4, 6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
      return;
    }

    if (obs.type === 'tireStack') {
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(obs.x + 4, obs.y + 6, obs.radius, obs.radius * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stacked 2-tier 3D tire look
      for (const dy of [3, 0]) {
        ctx.beginPath();
        ctx.arc(obs.x, obs.y + dy, obs.radius, 0, Math.PI * 2);
        ctx.fillStyle = obs.color ?? '#f1c40f';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#1e272e';
        ctx.stroke();
      }

      // Highlight arc
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.radius * 0.78, Math.PI * 1.1, Math.PI * 1.75);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.radius * 0.44, 0, Math.PI * 2);
      ctx.fillStyle = '#222831';
      ctx.fill();
      return;
    }

    if (obs.type === 'drum') {
      const r = obs.radius;
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(obs.x + 4, obs.y + 6, r, r * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3D cylinder body with horizontal ribs
      ctx.fillStyle = obs.color ?? '#e74c3c';
      drawRoundRect(ctx, obs.x - r, obs.y - r * 0.85, r * 2, r * 1.55, 4);
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#1e272e';
      ctx.stroke();

      // Metallic specular stripe
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(obs.x - r * 0.55, obs.y - r * 0.6, r * 0.35, r * 1.2);

      // Top lid
      ctx.beginPath();
      ctx.ellipse(obs.x, obs.y - r * 0.6, r, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fillStyle = obs.color ?? '#e74c3c';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(obs.x, obs.y - r * 0.6, r * 0.72, r * 0.36, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      return;
    }

    // Lush 3-tier 3D Trees (tree, autumnTree, snowPine)
    const r = obs.radius;
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(obs.x + 6, obs.y + 8, r * 1.0, r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5d4037';
    drawRoundRect(ctx, obs.x - 4.5, obs.y - 3, 9, 13, 2);
    ctx.fill();
    ctx.strokeStyle = '#2d1e18';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const palettes: Record<string, [string, string, string, string]> = {
      autumnTree: ['#bf360c', '#e67e22', '#f39c12', '#ffeaa7'],
      snowPine: ['#1e4d3b', '#2e6b54', '#54997e', '#f5faff'],
      tree: ['#1b5e20', '#2e8b38', '#4cd137', '#a3f78b'],
    };
    const pal = palettes[obs.type] ?? palettes.tree;

    for (let layer = 0; layer < 3; layer++) {
      const ly = obs.y - 5 - layer * 7.5;
      const lr = r * (1 - layer * 0.21);
      const grad = ctx.createRadialGradient(obs.x - lr * 0.3, ly - lr * 0.3, 1, obs.x, ly, lr);
      grad.addColorStop(0, layer === 2 ? pal[3] : pal[layer + 1]);
      grad.addColorStop(1, pal[layer]);
      ctx.beginPath();
      ctx.arc(obs.x, ly, lr, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#182026';
      ctx.stroke();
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
    } else if (state.screen === 'results') {
      this.renderResultsOverlay(ctx, state);
    }
  }

  private renderRaceArea(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, RACE_WIDTH, RACE_HEIGHT);
    ctx.clip();

    // Draw HiDPI offscreen static track scaled to logical 760x720
    const bg = this.getTrackCanvas(state.geom);
    ctx.drawImage(bg, 0, 0, RACE_WIDTH, RACE_HEIGHT);

    // Animated water caustics for seaside
    if (state.geom.def.theme === 'seaside') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      for (let i = 0; i < 22; i++) {
        const sx = ((i * 117 + Math.floor(state.animTime * 24)) % (RACE_WIDTH - 40)) + 20;
        const sy = ((i * 193) % (RACE_HEIGHT - 40)) + 20;
        const pulse = Math.sin(state.animTime * 4.5 + i) * 0.5 + 0.5;
        ctx.globalAlpha = pulse * 0.45;
        drawRoundRect(ctx, sx, sy, 14, 2.5, 1);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Animated cheering spectators & marshall flag
    this.drawSpectatorsAndFlags(ctx, state.animTime);

    // Skid marks
    ctx.lineCap = 'round';
    for (const skid of state.skids) {
      ctx.strokeStyle = skid.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(skid.x1, skid.y1);
      ctx.lineTo(skid.x2, skid.y2);
      ctx.stroke();
    }

    // Mouse mode visual steering guide reticle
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
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(state.mouseX, state.mouseY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(state.mouseX, state.mouseY, 8, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 211, 42, 0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Particles (smoke, directional sparks, boost flames)
    for (const p of state.particles) {
      const t = 1 - p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha * t);
      ctx.fillStyle = p.color;
      if (p.shape === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.7;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
      } else if (p.shape === 'flame') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation ?? 0);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.6, p.size * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.2 - t * 0.2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Karts sorted by Y for 3/4 depth
    const sortedKarts = [...state.karts].sort((a, b) => a.y - b.y);
    for (const kart of sortedKarts) {
      drawKart(ctx, kart, true);
    }

    // Ambient weather overlay (snowflakes on Round 6, drifting leaves on Round 4)
    if (state.geom.def.theme === 'snow') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      for (let i = 0; i < 34; i++) {
        const sx = (i * 89 + state.animTime * (18 + (i % 4) * 5) + Math.sin(state.animTime * 2 + i) * 14) % RACE_WIDTH;
        const sy = (i * 67 + state.animTime * (42 + (i % 5) * 9)) % RACE_HEIGHT;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (state.geom.def.theme === 'autumn') {
      const leafCols = ['#f39c12', '#e67e22', '#e74c3c'];
      for (let i = 0; i < 16; i++) {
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
    }

    // Subtle boost speed-lines around edges when 1P is boosting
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

    // Starting 5-lamp signal
    if (state.countdownPhase >= 0 && state.countdownPhase <= 5) {
      this.drawStartSignal(ctx, state.countdownPhase);
    }

    // Banners (START, Final Lap!!, GOAL)
    if (state.bannerTimer > 0 && state.bannerText) {
      this.drawBanner(ctx, state.bannerText, state.bannerSpeedLines, state.animTime);
    }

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

    // Brushed metallic light-blue bevel background
    const grad = ctx.createLinearGradient(x0, 0, CANVAS_WIDTH, 0);
    grad.addColorStop(0, '#aee6ff');
    grad.addColorStop(0.25, '#83d0f5');
    grad.addColorStop(0.75, '#64bae8');
    grad.addColorStop(1, '#499ecc');
    ctx.fillStyle = grad;
    ctx.fillRect(x0, 0, HUD_WIDTH, RACE_HEIGHT);

    // Outer 3D metallic bevel
    ctx.strokeStyle = '#e8f8ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(x0 + 2, 2, HUD_WIDTH - 4, RACE_HEIGHT - 4);
    ctx.strokeStyle = '#20587a';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 5, 5, HUD_WIDTH - 10, RACE_HEIGHT - 10);

    // Decorative metallic corner rivets
    for (const [rx, ry] of [
      [x0 + 11, 11],
      [CANVAS_WIDTH - 11, 11],
      [x0 + 11, RACE_HEIGHT - 11],
      [CANVAS_WIDTH - 11, RACE_HEIGHT - 11],
    ]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#d6f2ff';
      ctx.fill();
      ctx.strokeStyle = '#20587a';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // 1. Top: Character face portrait monitor
    const fx = x0 + 16;
    const fy = 18;
    const fw = HUD_WIDTH - 32;
    const fh = 128;
    const monGrad = ctx.createRadialGradient(
      fx + fw * 0.5,
      fy + fh * 0.5,
      10,
      fx + fw * 0.5,
      fy + fh * 0.5,
      90,
    );
    monGrad.addColorStop(0, '#273c54');
    monGrad.addColorStop(1, '#121b26');
    ctx.fillStyle = monGrad;
    drawRoundRect(ctx, fx, fy, fw, fh, 8);
    ctx.fill();
    ctx.strokeStyle = '#e2f4ff';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    if (p1) {
      const blink = Math.sin(state.animTime * 1.9) > 0.97;
      drawAnimalFace(ctx, p1.character, fx + fw * 0.5, fy + fh * 0.55, 42, p1.steerInput, {
        blink,
        boosting: p1.boostTimer > 0,
        dizzy: p1.hitFlashTimer > 0,
      });
      ctx.fillStyle = '#ffd32a';
      ctx.font = '900 16px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${p1.rank}位`, fx + 9, fy + 21);

      if (p1.boostTimer > 0) {
        ctx.fillStyle = '#0be881';
        ctx.font = '900 11px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('TURBO!!', fx + fw - 8, fy + 20);
      }
    }

    // Glass screen reflection streak
    ctx.save();
    drawRoundRect(ctx, fx, fy, fw, fh, 8);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + fw * 0.65, fy);
    ctx.lineTo(fx + fw * 0.25, fy + fh);
    ctx.lineTo(fx, fy + fh);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 2. Middle: Black digital LED frame
    const mx = x0 + 14;
    const my = 158;
    const mw = HUD_WIDTH - 28;
    const mh = 254;
    ctx.fillStyle = '#0a0e14';
    drawRoundRect(ctx, mx, my, mw, mh, 7);
    ctx.fill();
    ctx.strokeStyle = '#386796';
    ctx.lineWidth = 2;
    ctx.stroke();

    const playerName = p1 ? p1.name : 'PLAYER 1';
    const totalLaps = state.geom.def.laps;
    const currentLap = p1 ? Math.min(totalLaps, p1.lap) : 1;
    const remaining = Math.max(1, totalLaps - currentLap + 1);
    const lapLabel = remaining === 1 ? 'Final Lap' : `${remaining} Lap`;
    const currentLapMs = p1 ? Math.max(0, state.raceElapsedMs - p1.currentLapStartMs) : 0;

    // Player Name
    ctx.fillStyle = '#7bed9f';
    ctx.font = 'bold 15px "Consolas", "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(playerName, mx + mw * 0.5, my + 23);

    // Remaining Lap
    ctx.fillStyle = remaining === 1 ? '#ff5e57' : '#ffd32a';
    ctx.font = '900 24px "Consolas", "Courier New", monospace';
    ctx.fillText(lapLabel, mx + mw * 0.5, my + 56);

    // Current Lap Time with authentic dim LED ghosting
    ctx.fillStyle = '#808e9b';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('LAP TIME', mx + mw * 0.5, my + 82);

    ctx.font = 'bold 23px "Consolas", "Courier New", monospace';
    ctx.fillStyle = 'rgba(11, 232, 129, 0.12)';
    ctx.fillText('88:88:88', mx + mw * 0.5, my + 108);
    ctx.fillStyle = '#0be881';
    ctx.fillText(formatTimeMs(currentLapMs), mx + mw * 0.5, my + 108);

    // Speed vertical segment bar gauge + Drift Turbo charge bar
    ctx.fillStyle = '#808e9b';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('SPEED', mx + mw * 0.36, my + 134);
    ctx.fillText('BOOST', mx + mw * 0.75, my + 134);

    const maxSpd = CLASS_SPECS[state.ccClass].baseTopSpeed * (p1?.character.topSpeedMod ?? 1);
    const speedRatio = p1 ? Math.min(1, p1.speed / maxSpd) : 0;
    const segments = 12;
    const litSegments = Math.round(speedRatio * segments);
    const barW = 56;
    const segH = 6.5;
    const barX = mx + mw * 0.36 - barW * 0.5;
    const barBottom = my + 238;

    for (let s = 0; s < segments; s++) {
      const sy = barBottom - (s + 1) * (segH + 1.6);
      let segColor = '#0be881';
      if (s >= 9) segColor = '#ff3f34';
      else if (s >= 6) segColor = '#ffa801';
      else if (s >= 3) segColor = '#ffd32a';

      ctx.fillStyle = s < litSegments ? segColor : '#1a222d';
      drawRoundRect(ctx, barX, sy, barW, segH, 1.5);
      ctx.fill();
    }

    // Drift / Boost vertical mini-gauge
    const chargeRatio = p1
      ? p1.boostTimer > 0
        ? 1
        : Math.min(1, p1.driftCharge / 1.1)
      : 0;
    const litBoost = Math.round(chargeRatio * segments);
    const bBarW = 24;
    const bBarX = mx + mw * 0.75 - bBarW * 0.5;
    for (let s = 0; s < segments; s++) {
      const sy = barBottom - (s + 1) * (segH + 1.6);
      const col = p1 && (p1.boostTimer > 0 || p1.driftCharge >= 1.1) ? '#ffa801' : '#00d8d6';
      ctx.fillStyle = s < litBoost ? col : '#1a222d';
      drawRoundRect(ctx, bBarX, sy, bBarW, segH, 1.5);
      ctx.fill();
    }

    // 3. Bottom: Best 8
    const bx = x0 + 14;
    const by = 424;
    const bw = HUD_WIDTH - 28;
    const bh = 236;
    ctx.fillStyle = '#0a0e14';
    drawRoundRect(ctx, bx, by, bw, bh, 7);
    ctx.fill();
    ctx.strokeStyle = '#386796';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#ffd32a';
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Best 8', bx + bw * 0.5, by + 18);

    ctx.textAlign = 'left';
    ctx.font = 'bold 12px "Consolas", "Courier New", monospace';
    for (let i = 0; i < 8; i++) {
      const ry = by + 40 + i * 24;
      const entry = state.best8[i];
      ctx.fillStyle = entry?.isNewRecord ? '#ffd32a' : '#d2dae2';
      ctx.fillText(`${i + 1}.`, bx + 10, ry);
      if (entry) {
        ctx.fillText(formatTimeMs(entry.timeMs), bx + 32, ry);
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText(entry.name.slice(0, 5), bx + 114, ry);
        ctx.font = 'bold 12px "Consolas", "Courier New", monospace';
      } else {
        ctx.fillStyle = '#3d4856';
        ctx.fillText('--:--:--', bx + 32, ry);
      }
    }

    // 4. Corner small Mute & Pause buttons
    const muteBtn: UiButton = { id: 'hud_mute', x: x0 + 14, y: 672, w: 80, h: 34 };
    const pauseBtn: UiButton = { id: 'hud_pause', x: x0 + 106, y: 672, w: 80, h: 34 };
    this.drawMetallicButton(ctx, muteBtn, state.storage.muted ? '音:OFF' : '音:ON', state.hoverButtonId, 13);
    this.drawMetallicButton(ctx, pauseBtn, 'ポーズ', state.hoverButtonId, 13);
  }

  private drawMetallicButton(
    ctx: CanvasRenderingContext2D,
    btn: UiButton,
    label: string,
    hoverId: string | null,
    fontSize = 18,
    accent = false,
  ): void {
    this.buttons.push(btn);
    const hovered = hoverId === btn.id;

    // Button drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    drawRoundRect(ctx, btn.x + 2, btn.y + 3, btn.w, btn.h, 8);
    ctx.fill();

    const grad = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
    if (accent) {
      grad.addColorStop(0, hovered ? '#fff6c4' : '#ffe45e');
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

    // Top specular gloss highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    drawRoundRect(ctx, btn.x + 4, btn.y + 2, btn.w - 8, btn.h * 0.36, 5);
    ctx.fill();

    ctx.lineWidth = hovered ? 2.8 : 2;
    ctx.strokeStyle = hovered ? '#ffffff' : '#1e2f42';
    drawRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.stroke();

    ctx.fillStyle = '#141a21';
    ctx.font = `900 ${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, btn.x + btn.w * 0.5, btn.y + btn.h * 0.5 + 0.5);
  }

  private renderTitleScreen(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    // Rich blue sky & sunbeams
    const sky = ctx.createLinearGradient(0, 0, 0, 390);
    sky.addColorStop(0, '#1e90ff');
    sky.addColorStop(0.65, '#70c5ff');
    sky.addColorStop(1, '#d4f1ff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CANVAS_WIDTH, 390);

    // Distant rolling hills
    ctx.fillStyle = '#68c456';
    ctx.beginPath();
    ctx.moveTo(0, 360);
    ctx.quadraticCurveTo(240, 285, 520, 355);
    ctx.quadraticCurveTo(760, 295, CANVAS_WIDTH, 350);
    ctx.lineTo(CANVAS_WIDTH, 420);
    ctx.lineTo(0, 420);
    ctx.closePath();
    ctx.fill();

    // Fluffy clouds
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

    // Foreground meadow & sweeping circuit road with red/white curbs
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
    ctx.strokeStyle = '#48505c';
    ctx.stroke();

    // 5 animal racers lined up in karts
    CHARACTERS.forEach((char, idx) => {
      const kx = 160 + idx * 160;
      const ky = 542 + Math.sin(state.animTime * 4 + idx) * 4;
      const mockKart: KartState = {
        id: char.id,
        name: char.name,
        character: char,
        isPlayer: false,
        playerIndex: -1,
        x: kx,
        y: ky,
        vx: 0,
        vy: 0,
        heading: -Math.PI * 0.5,
        steerInput: Math.sin(state.animTime * 2.2 + idx) * 0.38,
        speed: 180,
        zOffset: 0,
        vz: 0,
        wheelSpin: state.animTime * 6,
        bodyRoll: Math.sin(state.animTime * 2.2 + idx) * 0.25,
        throttleAmount: 0.85,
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
        aiSkill: 1,
        hitFlashTimer: 0,
        skidIntensity: 0,
      };
      ctx.save();
      ctx.translate(kx, ky);
      ctx.scale(2.15, 2.15);
      ctx.translate(-kx, -ky);
      drawKart(ctx, mockKart, false);
      ctx.restore();
    });

    // Title Logo with 3D Extrusion & Checkered Accent
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 64px sans-serif';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.fillText("フォレストカート'99", CANVAS_WIDTH * 0.5 + 4, 128 + 6);

    ctx.lineWidth = 12;
    ctx.strokeStyle = '#14181c';
    ctx.strokeText("フォレストカート'99", CANVAS_WIDTH * 0.5, 128);

    const logoGrad = ctx.createLinearGradient(0, 88, 0, 162);
    logoGrad.addColorStop(0, '#fff799');
    logoGrad.addColorStop(0.45, '#ffd32a');
    logoGrad.addColorStop(1, '#ff5e57');
    ctx.fillStyle = logoGrad;
    ctx.fillText("フォレストカート'99", CANVAS_WIDTH * 0.5, 128);

    ctx.font = '900 17px sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText('FOREST KART ’99 — 1画面爽快レトロカートレース', CANVAS_WIDTH * 0.5, 180);
    ctx.fillStyle = '#14181c';
    ctx.fillText('FOREST KART ’99 — 1画面爽快レトロカートレース', CANVAS_WIDTH * 0.5, 180);
    ctx.restore();

    // 4 Vertical Mode Buttons
    const btnW = 344;
    const btnH = 50;
    const btnX = CANVAS_WIDTH * 0.5 - btnW * 0.5;
    const modes: { id: string; label: string; accent?: boolean }[] = [
      { id: 'mode_gp', label: 'グランプリ', accent: true },
      { id: 'mode_vs', label: '対戦モード (1P vs CPU / 2P)' },
      { id: 'mode_ta', label: 'タイムアタック' },
      { id: 'mode_rec', label: '記録を見る' },
    ];
    modes.forEach((m, i) => {
      this.drawMetallicButton(
        ctx,
        { id: m.id, x: btnX, y: 222 + i * 61, w: btnW, h: btnH },
        m.label,
        state.hoverButtonId,
        20,
        Boolean(m.accent),
      );
    });

    // Controls helper pill
    ctx.save();
    ctx.fillStyle = 'rgba(15, 20, 28, 0.72)';
    drawRoundRect(ctx, 336, 662, 470, 36, 8);
    ctx.fill();
    ctx.fillStyle = '#f5f6fa';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const hint =
      state.storage.controlScheme === 'mouse'
        ? '左クリック: アクセル  |  右クリック / Space: ドリフト＆ミニターボ'
        : '↑↓←→ / WASD: 走行  |  Space / Shift: ドリフトホップ＆ミニターボ';
    ctx.fillText(hint, 571, 680);
    ctx.restore();

    const ctrlLabel =
      state.storage.controlScheme === 'mouse'
        ? '操作: マウス追従 (切替)'
        : '操作: キーボード / パッド (切替)';
    this.drawMetallicButton(
      ctx,
      { id: 'title_ctrl', x: 20, y: 660, w: 304, h: 40 },
      ctrlLabel,
      state.hoverButtonId,
      14,
    );
    this.drawMetallicButton(
      ctx,
      { id: 'title_mute', x: 818, y: 660, w: 122, h: 40 },
      state.storage.muted ? 'サウンド: OFF' : 'サウンド: ON',
      state.hoverButtonId,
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
      const btn: UiButton = { id: `slot_${slot.id}`, x: 74, y: 142 + idx * 42, w: 244, h: 34 };
      this.buttons.push(btn);
      ctx.fillStyle = isSel ? '#ffd32a' : '#26303d';
      drawRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 6);
      ctx.fill();
      ctx.strokeStyle = isSel ? '#ffffff' : '#576574';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = isSel ? '#14181c' : '#ffffff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${idx + 1}. ${slot.name}`, btn.x + 12, btn.y + 21);
    });

    if (state.storage.players.length < 8) {
      this.drawMetallicButton(
        ctx,
        { id: 'slot_new', x: 74, y: 486, w: 116, h: 36 },
        '新規作成',
        state.hoverButtonId,
        14,
      );
    }
    this.drawMetallicButton(
      ctx,
      { id: 'slot_rename', x: 202, y: 486, w: 116, h: 36 },
      state.isTypingName ? '確定' : '名前変更',
      state.hoverButtonId,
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
      const isSel = selectedPlayer.characterId === char.id;
      const btn: UiButton = { id: `char_${char.id}`, x: cx - 44, y: 142, w: 88, h: 144 };
      this.buttons.push(btn);

      ctx.fillStyle = isSel ? 'rgba(255, 211, 42, 0.25)' : 'rgba(255, 255, 255, 0.06)';
      drawRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
      ctx.fill();
      ctx.strokeStyle = isSel ? '#ffd32a' : '#485460';
      ctx.lineWidth = isSel ? 3 : 1.5;
      ctx.stroke();

      drawAnimalFace(ctx, char, cx, cy - 2, 30, isSel ? Math.sin(state.animTime * 4) * 0.45 : 0, {
        boosting: isSel,
      });
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(char.name, cx, cy + 52);
      ctx.fillStyle = '#b2bec3';
      ctx.font = '10px sans-serif';
      ctx.fillText(char.species, cx, cy + 68);
    });

    // Right Middle: Class & Mode Options
    ctx.fillStyle = 'rgba(11, 16, 24, 0.82)';
    drawRoundRect(ctx, 360, 326, 544, 212, 10);
    ctx.fill();
    ctx.strokeStyle = '#74b9ff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#ffd32a';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('クラス選択', 632, 352);

    const classes: { id: CcClass; label: string; desc: string }[] = [
      { id: '50cc', label: '50cc Class', desc: '遅め・初心者向け' },
      { id: '80cc', label: '80cc Class', desc: '標準バランス' },
      { id: '100cc', label: '100cc Class', desc: '高速・CPU強め' },
    ];
    classes.forEach((c, idx) => {
      const bx = 384 + idx * 170;
      const isSel = selectedPlayer.ccClass === c.id;
      this.drawMetallicButton(
        ctx,
        { id: `class_${c.id}`, x: bx, y: 372, w: 156, h: 46 },
        c.label,
        state.hoverButtonId,
        15,
        isSel,
      );
      ctx.fillStyle = '#d2dae2';
      ctx.font = '11px sans-serif';
      ctx.fillText(c.desc, bx + 78, 434);
    });

    if (state.mode === 'versus_cpu' || state.mode === 'versus_2p') {
      this.drawMetallicButton(
        ctx,
        { id: 'toggle_vs_type', x: 384, y: 466, w: 230, h: 42 },
        state.mode === 'versus_2p' ? '形式: ローカル2P対戦' : '形式: 1P vs CPU',
        state.hoverButtonId,
        14,
      );
      const trackName = TRACK_GEOMETRIES[state.selectedTrackIdx].def.name;
      this.drawMetallicButton(
        ctx,
        { id: 'cycle_track', x: 632, y: 466, w: 250, h: 42 },
        `コース: ${trackName}`,
        state.hoverButtonId,
        14,
      );
    } else if (state.mode === 'timeattack') {
      const trackName = TRACK_GEOMETRIES[state.selectedTrackIdx].def.name;
      this.drawMetallicButton(
        ctx,
        { id: 'cycle_track', x: 384, y: 466, w: 280, h: 42 },
        `コース: ${trackName}`,
        state.hoverButtonId,
        14,
      );
      this.drawMetallicButton(
        ctx,
        { id: 'toggle_ta_laps', x: 682, y: 466, w: 200, h: 42 },
        `周回数: ${state.storage.timeAttackLaps}周`,
        state.hoverButtonId,
        14,
      );
    } else {
      ctx.fillStyle = '#d2dae2';
      ctx.font = '13px sans-serif';
      ctx.fillText('全6ラウンドのグランプリに挑戦！ドリフトでミニターボを狙おう。', 632, 488);
    }

    this.drawMetallicButton(
      ctx,
      { id: 'entry_back', x: 56, y: 586, w: 180, h: 52 },
      'タイトルへ戻る',
      state.hoverButtonId,
      16,
    );
    this.drawMetallicButton(
      ctx,
      { id: 'entry_start', x: 644, y: 586, w: 260, h: 52 },
      'レーススタート！',
      state.hoverButtonId,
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
    ctx.font = '900 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('コース別 ベストラップ記録', CANVAS_WIDTH * 0.5, 58);

    TRACK_GEOMETRIES.forEach((tg, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 60 + col * 430;
      const y = 100 + row * 165;
      ctx.fillStyle = 'rgba(11, 15, 22, 0.86)';
      drawRoundRect(ctx, x, y, 410, 145, 10);
      ctx.fill();
      ctx.strokeStyle = '#74b9ff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#74b9ff';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`ROUND ${tg.def.roundNumber}: ${tg.def.name}`, x + 18, y + 32);

      const rec = state.storage.trackBests[tg.def.id];
      if (rec) {
        const ch = getCharacterById(rec.characterId);
        drawAnimalFace(ctx, ch, x + 52, y + 92, 26, 0);
        ctx.fillStyle = '#0be881';
        ctx.font = 'bold 26px "Consolas", "Courier New", monospace';
        ctx.fillText(formatTimeMs(rec.timeMs), x + 98, y + 86);
        ctx.fillStyle = '#ffffff';
        ctx.font = '14px sans-serif';
        ctx.fillText(`${rec.playerName} (${rec.ccClass})`, x + 98, y + 114);
      } else {
        ctx.fillStyle = '#636e72';
        ctx.font = 'bold 22px "Consolas", "Courier New", monospace';
        ctx.fillText('--:--:--  (記録なし)', x + 24, y + 92);
      }
    });

    this.drawMetallicButton(
      ctx,
      { id: 'records_back', x: CANVAS_WIDTH * 0.5 - 120, y: 625, w: 240, h: 50 },
      'タイトルへ戻る',
      state.hoverButtonId,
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
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd32a';
    ctx.font = '900 46px sans-serif';
    ctx.fillText(`ROUND ${def.roundNumber}`, CANVAS_WIDTH * 0.5, 96);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(def.name, CANVAS_WIDTH * 0.5, 148);

    const mapX = CANVAS_WIDTH * 0.5 - 175;
    const mapY = 188;
    const mapW = 350;
    const mapH = 296;
    ctx.fillStyle = '#111924';
    drawRoundRect(ctx, mapX, mapY, mapW, mapH, 12);
    ctx.fill();
    ctx.strokeStyle = '#74b9ff';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.save();
    ctx.translate(mapX + 24, mapY + 20);
    ctx.scale(0.39, 0.36);
    this.strokeClosedLoop(ctx, state.geom.samples, def.trackWidth + 14, '#74b9ff');
    this.strokeClosedLoop(ctx, state.geom.samples, def.trackWidth - 14, '#2d3436');
    const p0 = state.geom.samples[0];
    ctx.fillStyle = '#ffd32a';
    ctx.beginPath();
    ctx.arc(p0.x, p0.y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const best = state.storage.trackBests[def.id];
    ctx.fillStyle = '#0be881';
    ctx.font = 'bold 22px "Consolas", "Courier New", monospace';
    ctx.fillText(
      `Best Time: ${best ? formatTimeMs(best.timeMs) : '--:--:--'}`,
      CANVAS_WIDTH * 0.5,
      532,
    );

    ctx.fillStyle = '#ff9f43';
    ctx.font = 'bold 24px sans-serif';
    const condText =
      state.mode === 'grandprix'
        ? `クリア条件: ${def.clearRank}位以内`
        : state.mode === 'timeattack'
          ? `タイムアタック (${def.laps}周)`
          : '1位を目指せ！';
    ctx.fillText(condText, CANVAS_WIDTH * 0.5, 580);

    ctx.fillStyle = '#808e9b';
    ctx.font = '14px sans-serif';
    ctx.fillText('クリックまたはキー入力でスキップ (5灯消灯と同時にアクセルでロケットスタート！)', CANVAS_WIDTH * 0.5, 648);
  }

  private renderPauseOverlay(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.68)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.fillStyle = '#ffd32a';
    ctx.font = '900 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', CANVAS_WIDTH * 0.5, 220);

    this.drawMetallicButton(
      ctx,
      { id: 'pause_resume', x: CANVAS_WIDTH * 0.5 - 140, y: 290, w: 280, h: 52 },
      'レースに戻る (Esc / P)',
      state.hoverButtonId,
      18,
      true,
    );
    this.drawMetallicButton(
      ctx,
      { id: 'pause_retry', x: CANVAS_WIDTH * 0.5 - 140, y: 360, w: 280, h: 52 },
      'リトライ',
      state.hoverButtonId,
      18,
    );
    this.drawMetallicButton(
      ctx,
      { id: 'pause_title', x: CANVAS_WIDTH * 0.5 - 140, y: 430, w: 280, h: 52 },
      'タイトルへ戻る',
      state.hoverButtonId,
      18,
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
      ctx.font = 'bold 16px "Consolas", "Courier New", monospace';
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
      const isFinalRound = state.roundIndex >= TRACK_GEOMETRIES.length - 1;
      this.drawMetallicButton(
        ctx,
        { id: 'res_next', x: CANVAS_WIDTH * 0.5 - 130, y: 612, w: 260, h: 54 },
        isFinalRound ? '表彰台へ！' : '次のラウンドへ',
        state.hoverButtonId,
        20,
        true,
      );
    } else {
      this.drawMetallicButton(
        ctx,
        { id: 'res_retry', x: CANVAS_WIDTH * 0.5 - 260, y: 612, w: 230, h: 54 },
        'リトライ',
        state.hoverButtonId,
        18,
        true,
      );
      this.drawMetallicButton(
        ctx,
        { id: 'res_title', x: CANVAS_WIDTH * 0.5 + 30, y: 612, w: 230, h: 54 },
        'タイトルへ戻る',
        state.hoverButtonId,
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

    // Falling celebratory confetti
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

    // Left & Right Golden Trophies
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
      20,
      true,
    );
  }
}
