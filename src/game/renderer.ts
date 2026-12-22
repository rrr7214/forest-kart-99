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
  countdownPhase: number; // 0..5 red lamps, 6 = GO!, -1 = racing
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
}

export class GameRenderer {
  private trackCache = new Map<string, HTMLCanvasElement>();
  public buttons: UiButton[] = [];

  public getTrackCanvas(geom: TrackGeometry): HTMLCanvasElement {
    const cached = this.trackCache.get(geom.def.id);
    if (cached) return cached;
    const off = document.createElement('canvas');
    off.width = RACE_WIDTH;
    off.height = RACE_HEIGHT;
    const octx = off.getContext('2d')!;
    this.renderStaticTrack(octx, geom);
    this.trackCache.set(geom.def.id, off);
    return off;
  }

  private renderStaticTrack(ctx: CanvasRenderingContext2D, geom: TrackGeometry): void {
    const { theme, surface, trackWidth } = geom.def;

    // 1. Background terrain
    if (theme === 'seaside') {
      const grad = ctx.createLinearGradient(0, 0, 0, RACE_HEIGHT);
      grad.addColorStop(0, '#38b6ff');
      grad.addColorStop(1, '#1890d8');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);

      // Pool tile grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      for (let x = 0; x < RACE_WIDTH; x += 38) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, RACE_HEIGHT);
        ctx.stroke();
      }
      for (let y = 0; y < RACE_HEIGHT; y += 38) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(RACE_WIDTH, y);
        ctx.stroke();
      }
    } else if (theme === 'snow') {
      const grad = ctx.createLinearGradient(0, 0, 0, RACE_HEIGHT);
      grad.addColorStop(0, '#eef7ff');
      grad.addColorStop(1, '#d3e8f8');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);
      // Soft snow drifts
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      for (let i = 0; i < 24; i++) {
        const sx = (i * 137) % RACE_WIDTH;
        const sy = (i * 223) % RACE_HEIGHT;
        ctx.beginPath();
        ctx.ellipse(sx, sy, 48, 22, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'autumn') {
      ctx.fillStyle = '#7c6a3e';
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);
      ctx.fillStyle = '#6c5b33';
      for (let i = 0; i < 60; i++) {
        ctx.fillRect((i * 97) % RACE_WIDTH, (i * 151) % RACE_HEIGHT, 16, 8);
      }
    } else if (theme === 'toyblock') {
      ctx.fillStyle = '#6ab04c';
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);
      // Subtle checkerboard grass
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      for (let x = 0; x < RACE_WIDTH; x += 40) {
        for (let y = 0; y < RACE_HEIGHT; y += 40) {
          if (((x + y) / 40) % 2 === 0) {
            ctx.fillRect(x, y, 40, 40);
          }
        }
      }
    } else {
      // Forest / S-curve grass
      ctx.fillStyle = '#4f9d3a';
      ctx.fillRect(0, 0, RACE_WIDTH, RACE_HEIGHT);
      ctx.fillStyle = '#458e32';
      for (let i = 0; i < 90; i++) {
        const gx = (i * 113) % RACE_WIDTH;
        const gy = (i * 179) % RACE_HEIGHT;
        ctx.beginPath();
        ctx.arc(gx, gy, 10 + (i % 8), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Track outer drop shadow / raised deck
    this.strokeClosedLoop(ctx, geom.samples, trackWidth + 24, 'rgba(0, 0, 0, 0.28)', 0, 6);

    // 3. Curbs / Borders
    if (theme === 'toyblock') {
      // Colorful toy-block outer border
      const blockColors = ['#e74c3c', '#f1c40f', '#3498db', '#2ecc71'];
      for (let i = 0; i < geom.samples.length; i += 2) {
        const p1 = geom.samples[i];
        const p2 = geom.samples[(i + 2) % geom.samples.length];
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineWidth = trackWidth + 18;
        ctx.lineCap = 'butt';
        ctx.strokeStyle = blockColors[(i / 2) % blockColors.length];
        ctx.stroke();
      }
    } else if (theme === 'seaside') {
      // White-blue pool coping
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 18, '#ffffff');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 12, '#74b9ff');
    } else if (theme === 'snow') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 18, '#b2bec3');
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 12, '#ffffff');
    } else {
      // Red & white alternating racing curbs
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 16, '#ecf0f1');
      ctx.save();
      ctx.setLineDash([14, 14]);
      this.strokeClosedLoop(ctx, geom.samples, trackWidth + 16, '#e74c3c');
      ctx.restore();
    }

    // 4. Road surface
    let roadColor = '#4b525c';
    if (surface === 'dirt') roadColor = '#a66336';
    if (surface === 'ice') roadColor = '#9ecae8';

    this.strokeClosedLoop(ctx, geom.samples, trackWidth, roadColor);

    // Subtle surface texture
    if (surface === 'asphalt') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth - 10, '#555d68');
      ctx.save();
      ctx.setLineDash([16, 20]);
      this.strokeClosedLoop(ctx, geom.samples, 2, 'rgba(255, 255, 255, 0.16)');
      ctx.restore();
    } else if (surface === 'dirt') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth - 14, '#b56e3e');
      ctx.save();
      ctx.setLineDash([10, 22]);
      this.strokeClosedLoop(ctx, geom.samples, trackWidth * 0.45, 'rgba(120, 65, 28, 0.25)');
      ctx.restore();
    } else if (surface === 'ice') {
      this.strokeClosedLoop(ctx, geom.samples, trackWidth - 12, '#b8dcf2');
      ctx.save();
      ctx.setLineDash([22, 18]);
      this.strokeClosedLoop(ctx, geom.samples, trackWidth * 0.5, 'rgba(255, 255, 255, 0.35)');
      ctx.restore();
    }

    // 5. Start / Finish checkered line at samples[0]
    this.drawStartFinishLine(ctx, geom);

    // 6. Grandstand & Marshall box in top-left
    this.drawGrandstandStatic(ctx, theme);

    // 7. Obstacles (sorted by y for 3/4 depth)
    const sortedObs = [...geom.def.obstacles].sort((a, b) => a.y - b.y);
    for (const obs of sortedObs) {
      this.drawObstacle(ctx, obs);
    }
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
    const angle = Math.atan2(t.y, t.x);
    const halfW = geom.def.trackWidth * 0.5;
    const rows = 2;
    const cols = 10;
    const cellW = 7;
    const cellH = (halfW * 2) / cols;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#1e272e';
        ctx.fillRect((r - 1) * cellW, -halfW + c * cellH, cellW, cellH);
      }
    }
    ctx.restore();
  }

  private drawGrandstandStatic(ctx: CanvasRenderingContext2D, theme: string): void {
    // Grandstand along top-left straight (x: 92..340, y: 20..88)
    const gx = 92;
    const gy = 20;
    const gw = 248;
    const gh = 68;

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    drawRoundRect(ctx, gx + 5, gy + 7, gw, gh, 6);
    ctx.fill();

    // Stand structure
    ctx.fillStyle = theme === 'snow' ? '#7f8fa6' : '#636e72';
    drawRoundRect(ctx, gx, gy, gw, gh, 6);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#2d3436';
    ctx.stroke();

    // Stepped bleachers
    const rowColors = ['#b2bec3', '#95a5a6', '#7f8c8d'];
    for (let r = 0; r < 3; r++) {
      ctx.fillStyle = rowColors[r];
      ctx.fillRect(gx + 6, gy + 8 + r * 19, gw - 12, 16);
    }

    // Marshall box next to grandstand
    const mx = 354;
    const my = 34;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.fillRect(mx + 4, my + 5, 44, 42);
    ctx.fillStyle = '#ecf0f1';
    ctx.fillRect(mx, my, 44, 42);
    ctx.strokeStyle = '#2d3436';
    ctx.lineWidth = 2;
    ctx.strokeRect(mx, my, 44, 42);
    // Roof
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(mx - 3, my - 6, 50, 12);
    ctx.strokeRect(mx - 3, my - 6, 50, 12);
    // Window
    ctx.fillStyle = '#34495e';
    ctx.fillRect(mx + 8, my + 14, 28, 14);
  }

  private drawSpectators(ctx: CanvasRenderingContext2D, animTime: number): void {
    const colors = ['#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#1dd1a1', '#ffffff', '#ff9f43'];
    const gx = 104;
    const gy = 34;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 15; col++) {
        const idx = row * 15 + col;
        const bounce = Math.sin(animTime * 6 + idx * 0.9) * 1.4;
        const sx = gx + col * 15.5;
        const sy = gy + row * 19 + bounce;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.8, 0, Math.PI * 2);
        ctx.fillStyle = colors[idx % colors.length];
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#1e272e';
        ctx.stroke();
      }
    }
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, obs: TrackObstacle): void {
    if (obs.type === 'dirtMound') {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(obs.x, obs.y + 3, obs.radius, obs.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(85, 45, 18, 0.45)';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(obs.x, obs.y, obs.radius * 0.88, obs.radius * 0.62, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#c97b42';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(obs.x - 3, obs.y - 3, obs.radius * 0.45, obs.radius * 0.3, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#df945b';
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
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      drawRoundRect(ctx, -len * 0.5 + 3, -5 + 4, len, 10, 4);
      ctx.fill();
      ctx.fillStyle = '#f1c40f';
      drawRoundRect(ctx, -len * 0.5, -5, len, 10, 4);
      ctx.fill();
      ctx.strokeStyle = '#2d3436';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Diagonal stripes
      ctx.fillStyle = '#2d3436';
      for (let x = -len * 0.4; x < len * 0.4; x += 14) {
        ctx.fillRect(x, -4, 6, 8);
      }
      ctx.restore();
      return;
    }

    if (obs.type === 'tireStack') {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.arc(obs.x + 3, obs.y + 5, obs.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.radius, 0, Math.PI * 2);
      ctx.fillStyle = obs.color ?? '#f1c40f';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#1e272e';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.radius * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = '#2d3436';
      ctx.fill();
      return;
    }

    if (obs.type === 'drum') {
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(obs.x + 3, obs.y + 6, obs.radius, obs.radius * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cylinder side
      ctx.fillStyle = obs.color ?? '#e74c3c';
      drawRoundRect(ctx, obs.x - obs.radius, obs.y - obs.radius * 0.8, obs.radius * 2, obs.radius * 1.5, 4);
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#1e272e';
      ctx.stroke();

      // Top lid
      ctx.beginPath();
      ctx.ellipse(obs.x, obs.y - obs.radius * 0.55, obs.radius, obs.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.fillStyle = obs.color ?? '#e74c3c';
      ctx.fill();
      ctx.stroke();
      return;
    }

    // Trees (tree, autumnTree, snowPine)
    const r = obs.radius;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(obs.x + 5, obs.y + 7, r * 0.95, r * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trunk
    ctx.fillStyle = '#6d4c41';
    ctx.fillRect(obs.x - 4, obs.y - 2, 8, 12);

    const canopy1 =
      obs.type === 'autumnTree' ? '#d35400' : obs.type === 'snowPine' ? '#2c5e4f' : '#277a33';
    const canopy2 =
      obs.type === 'autumnTree' ? '#f39c12' : obs.type === 'snowPine' ? '#3d7a66' : '#38a846';
    const canopyTop =
      obs.type === 'autumnTree' ? '#f1c40f' : obs.type === 'snowPine' ? '#eef7ff' : '#58cc65';

    for (let layer = 0; layer < 3; layer++) {
      const ly = obs.y - 5 - layer * 7;
      const lr = r * (1 - layer * 0.22);
      ctx.beginPath();
      ctx.arc(obs.x, ly, lr, 0, Math.PI * 2);
      ctx.fillStyle = layer === 0 ? canopy1 : layer === 1 ? canopy2 : canopyTop;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#1e272e';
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

    // Race view (racing, paused, or results overlay)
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

    const bg = this.getTrackCanvas(state.geom);
    ctx.drawImage(bg, 0, 0);

    // Animated water sparkles for seaside
    if (state.geom.def.theme === 'seaside') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 117 + Math.floor(state.animTime * 22)) % (RACE_WIDTH - 40)) + 20;
        const sy = ((i * 193) % (RACE_HEIGHT - 40)) + 20;
        const pulse = Math.sin(state.animTime * 4 + i) * 0.5 + 0.5;
        ctx.globalAlpha = pulse * 0.5;
        ctx.fillRect(sx, sy, 12, 2);
      }
      ctx.globalAlpha = 1;
    }

    // Animated cheering spectators
    this.drawSpectators(ctx, state.animTime);

    // Skid marks
    for (const skid of state.skids) {
      ctx.strokeStyle = skid.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(skid.x1, skid.y1);
      ctx.lineTo(skid.x2, skid.y2);
      ctx.stroke();
    }

    // Particles
    for (const p of state.particles) {
      const t = 1 - p.life / p.maxLife;
      ctx.globalAlpha = Math.max(0, p.alpha * t);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Karts sorted by Y for 3/4 depth
    const sortedKarts = [...state.karts].sort((a, b) => a.y - b.y);
    for (const kart of sortedKarts) {
      drawKart(ctx, kart, true);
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
    const w = 230;
    const h = 58;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    drawRoundRect(ctx, cx - w * 0.5 + 4, cy - h * 0.5 + 6, w, h, 10);
    ctx.fill();

    ctx.fillStyle = '#2d3436';
    drawRoundRect(ctx, cx - w * 0.5, cy - h * 0.5, w, h, 10);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#b2bec3';
    ctx.stroke();

    for (let i = 0; i < 5; i++) {
      const lx = cx - 80 + i * 40;
      const isLit = i < litCount;
      ctx.beginPath();
      ctx.arc(lx, cy, 14, 0, Math.PI * 2);
      ctx.fillStyle = isLit ? '#ff3838' : '#4a1818';
      ctx.fill();
      if (isLit) {
        ctx.shadowColor = '#ff3838';
        ctx.shadowBlur = 14;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#1e272e';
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
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(0, cy - 52, RACE_WIDTH, 104);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const y = cy - 46 + i * 7;
        const offset = ((animTime * 900 + i * 95) % (RACE_WIDTH + 160)) - 160;
        ctx.beginPath();
        ctx.moveTo(offset, y);
        ctx.lineTo(offset + 120, y);
        ctx.stroke();
      }
    }

    ctx.font = 'italic 900 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#1e272e';
    ctx.strokeText(text, RACE_WIDTH * 0.5, cy);
    ctx.fillStyle = text.includes('GOAL') ? '#ffd32a' : text.includes('Final') ? '#ff5e57' : '#0be881';
    ctx.fillText(text, RACE_WIDTH * 0.5, cy);
    ctx.restore();
  }

  private renderHudPanel(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const x0 = RACE_WIDTH;
    const p1 = state.karts.find((k) => k.isPlayer && k.playerIndex === 0) ?? state.karts[0];

    // Metallic light-blue bevel background
    const grad = ctx.createLinearGradient(x0, 0, CANVAS_WIDTH, 0);
    grad.addColorStop(0, '#9be0ff');
    grad.addColorStop(0.5, '#72c5f0');
    grad.addColorStop(1, '#58aedc');
    ctx.fillStyle = grad;
    ctx.fillRect(x0, 0, HUD_WIDTH, HUD_WIDTH ? RACE_HEIGHT : 720);

    // Bevel border
    ctx.strokeStyle = '#daf4ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(x0 + 2, 2, HUD_WIDTH - 4, RACE_HEIGHT - 4);
    ctx.strokeStyle = '#256185';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 5, 5, HUD_WIDTH - 10, RACE_HEIGHT - 10);

    // 1. Top: Character face portrait frame
    const fx = x0 + 18;
    const fy = 18;
    const fw = HUD_WIDTH - 36;
    const fh = 128;
    ctx.fillStyle = '#1b2838';
    drawRoundRect(ctx, fx, fy, fw, fh, 8);
    ctx.fill();
    ctx.strokeStyle = '#e2f4ff';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    if (p1) {
      drawAnimalFace(ctx, p1.character, fx + fw * 0.5, fy + fh * 0.54, 42, p1.steerInput);
      // Rank badge in corner
      ctx.fillStyle = '#ffd32a';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${p1.rank}位`, fx + 8, fy + 20);
    }

    // 2. Middle: Black digital LED frame
    const mx = x0 + 14;
    const my = 160;
    const mw = HUD_WIDTH - 28;
    const mh = 250;
    ctx.fillStyle = '#0d1117';
    drawRoundRect(ctx, mx, my, mw, mh, 6);
    ctx.fill();
    ctx.strokeStyle = '#487eb0';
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
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(playerName, mx + mw * 0.5, my + 24);

    // Remaining Lap
    ctx.fillStyle = remaining === 1 ? '#ff5e57' : '#ffd32a';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(lapLabel, mx + mw * 0.5, my + 58);

    // Current Lap Time
    ctx.fillStyle = '#808e9b';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('LAP TIME', mx + mw * 0.5, my + 86);
    ctx.fillStyle = '#0be881';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(formatTimeMs(currentLapMs), mx + mw * 0.5, my + 110);

    // Speed vertical segment bar gauge
    ctx.fillStyle = '#808e9b';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('SPEED', mx + mw * 0.5, my + 138);

    const maxSpd = CLASS_SPECS[state.ccClass].baseTopSpeed * (p1?.character.topSpeedMod ?? 1);
    const speedRatio = p1 ? Math.min(1, p1.speed / maxSpd) : 0;
    const segments = 12;
    const litSegments = Math.round(speedRatio * segments);
    const barW = 54;
    const segH = 6.5;
    const barX = mx + mw * 0.5 - barW * 0.5;
    const barBottom = my + 236;

    for (let s = 0; s < segments; s++) {
      const sy = barBottom - (s + 1) * (segH + 1.5);
      let segColor = '#0be881';
      if (s >= 9) segColor = '#ff3f34';
      else if (s >= 6) segColor = '#ffa801';
      else if (s >= 3) segColor = '#ffd32a';

      ctx.fillStyle = s < litSegments ? segColor : '#1e272e';
      ctx.fillRect(barX, sy, barW, segH);
    }

    // 3. Bottom: Best 8
    const bx = x0 + 14;
    const by = 424;
    const bw = HUD_WIDTH - 28;
    const bh = 236;
    ctx.fillStyle = '#0d1117';
    drawRoundRect(ctx, bx, by, bw, bh, 6);
    ctx.fill();
    ctx.strokeStyle = '#487eb0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#ffd32a';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Best 8', bx + bw * 0.5, by + 18);

    ctx.textAlign = 'left';
    ctx.font = 'bold 12px monospace';
    for (let i = 0; i < 8; i++) {
      const ry = by + 40 + i * 24;
      const entry = state.best8[i];
      ctx.fillStyle = entry?.isNewRecord ? '#ffd32a' : '#d2dae2';
      const rankStr = `${i + 1}.`;
      ctx.fillText(rankStr, bx + 10, ry);
      if (entry) {
        ctx.fillText(formatTimeMs(entry.timeMs), bx + 34, ry);
        ctx.font = '10px sans-serif';
        ctx.fillText(entry.name.slice(0, 5), bx + 114, ry);
        ctx.font = 'bold 12px monospace';
      } else {
        ctx.fillStyle = '#485460';
        ctx.fillText('--:--:--', bx + 34, ry);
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
    const grad = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
    if (accent) {
      grad.addColorStop(0, hovered ? '#ffeaa7' : '#ffd32a');
      grad.addColorStop(1, hovered ? '#f6b93b' : '#e1b12c');
    } else {
      grad.addColorStop(0, hovered ? '#ffffff' : '#e6f2ff');
      grad.addColorStop(1, hovered ? '#b8dcf8' : '#96c5e8');
    }
    ctx.fillStyle = grad;
    drawRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();
    ctx.lineWidth = hovered ? 3 : 2;
    ctx.strokeStyle = hovered ? '#ffffff' : '#2c3e50';
    ctx.stroke();

    ctx.fillStyle = '#1e272e';
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, btn.x + btn.w * 0.5, btn.y + btn.h * 0.5);
  }

  private renderTitleScreen(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    // Blue sky & rolling green hills
    const sky = ctx.createLinearGradient(0, 0, 0, 380);
    sky.addColorStop(0, '#38b6ff');
    sky.addColorStop(1, '#bde8ff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CANVAS_WIDTH, 380);

    // Fluffy clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 250 + state.animTime * 16) % (CANVAS_WIDTH + 180)) - 90;
      const cy = 75 + (i % 2) * 45;
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.arc(cx + 28, cy - 8, 28, 0, Math.PI * 2);
      ctx.arc(cx - 26, cy + 4, 24, 0, Math.PI * 2);
      ctx.fill();
    }

    // Green grass & asphalt curve
    ctx.fillStyle = '#4fb348';
    ctx.fillRect(0, 340, CANVAS_WIDTH, CANVAS_HEIGHT - 340);

    ctx.beginPath();
    ctx.moveTo(-40, 680);
    ctx.quadraticCurveTo(CANVAS_WIDTH * 0.5, 420, CANVAS_WIDTH + 40, 640);
    ctx.lineWidth = 150;
    ctx.strokeStyle = '#4b525c';
    ctx.stroke();

    // 5 animal racers lined up in karts
    CHARACTERS.forEach((char, idx) => {
      const kx = 160 + idx * 160;
      const ky = 540 + Math.sin(state.animTime * 4 + idx) * 4;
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
        steerInput: Math.sin(state.animTime * 2 + idx) * 0.4,
        speed: 0,
        zOffset: 0,
        vz: 0,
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
      ctx.scale(2.1, 2.1);
      ctx.translate(-kx, -ky);
      drawKart(ctx, mockKart, false);
      ctx.restore();
    });

    // Title Logo
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 62px sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#1e272e';
    ctx.strokeText("フォレストカート'99", CANVAS_WIDTH * 0.5, 132);
    const logoGrad = ctx.createLinearGradient(0, 95, 0, 165);
    logoGrad.addColorStop(0, '#ffd32a');
    logoGrad.addColorStop(1, '#ff6b6b');
    ctx.fillStyle = logoGrad;
    ctx.fillText("フォレストカート'99", CANVAS_WIDTH * 0.5, 132);

    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = '#1e272e';
    ctx.fillText('FOREST KART ’99 — 1画面爽快レトロカートレース', CANVAS_WIDTH * 0.5, 184);
    ctx.restore();

    // 4 Vertical Mode Buttons
    const btnW = 340;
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
        { id: m.id, x: btnX, y: 230 + i * 62, w: btnW, h: btnH },
        m.label,
        state.hoverButtonId,
        20,
        Boolean(m.accent),
      );
    });

    // Control scheme toggle & mute at bottom-right
    const ctrlLabel =
      state.storage.controlScheme === 'mouse'
        ? '操作: マウス追従 (クリックで切替)'
        : '操作: キーボード (クリックで切替)';
    this.drawMetallicButton(
      ctx,
      { id: 'title_ctrl', x: 24, y: 660, w: 300, h: 40 },
      ctrlLabel,
      state.hoverButtonId,
      14,
    );
    this.drawMetallicButton(
      ctx,
      { id: 'title_mute', x: 820, y: 660, w: 116, h: 40 },
      state.storage.muted ? 'サウンド: OFF' : 'サウンド: ON',
      state.hoverButtonId,
      14,
    );
  }

  private renderEntryScreen(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    // Blue patterned background
    ctx.fillStyle = '#1e4d8c';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    for (let x = 0; x < CANVAS_WIDTH; x += 48) {
      for (let y = 0; y < CANVAS_HEIGHT; y += 48) {
        if (((x + y) / 48) % 2 === 0) ctx.fillRect(x, y, 48, 48);
      }
    }

    // Metallic outer frame
    ctx.strokeStyle = '#9be0ff';
    ctx.lineWidth = 6;
    drawRoundRect(ctx, 28, 24, CANVAS_WIDTH - 56, CANVAS_HEIGHT - 48, 14);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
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

    // Left Column: Player Name Slots (up to 8)
    ctx.fillStyle = 'rgba(13, 17, 23, 0.8)';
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
      ctx.fillStyle = isSel ? '#ffd32a' : '#2d3436';
      drawRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 6);
      ctx.fill();
      ctx.strokeStyle = isSel ? '#ffffff' : '#636e72';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = isSel ? '#1e272e' : '#ffffff';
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

    // Right Top: Character Selection (5 animals)
    ctx.fillStyle = 'rgba(13, 17, 23, 0.8)';
    drawRoundRect(ctx, 360, 98, 544, 210, 10);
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
      const cy = 205;
      const isSel = selectedPlayer.characterId === char.id;
      const btn: UiButton = { id: `char_${char.id}`, x: cx - 44, y: 144, w: 88, h: 136 };
      this.buttons.push(btn);

      ctx.fillStyle = isSel ? 'rgba(255, 211, 42, 0.25)' : 'rgba(255, 255, 255, 0.06)';
      drawRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
      ctx.fill();
      ctx.strokeStyle = isSel ? '#ffd32a' : '#485460';
      ctx.lineWidth = isSel ? 3 : 1.5;
      ctx.stroke();

      drawAnimalFace(ctx, char, cx, cy, 30, isSel ? Math.sin(state.animTime * 4) * 0.45 : 0);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(char.name, cx, cy + 52);
      ctx.fillStyle = '#b2bec3';
      ctx.font = '10px sans-serif';
      ctx.fillText(char.species, cx, cy + 68);
    });

    // Right Middle: Class & Mode Options
    ctx.fillStyle = 'rgba(13, 17, 23, 0.8)';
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

    // Extra option row: VS submode / Track / Laps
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
      ctx.fillText('全6ラウンドのグランプリに挑戦！各ラウンドのクリア順位を目指そう。', 632, 488);
    }

    // Bottom Navigation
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
    ctx.fillStyle = '#192a56';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.fillStyle = '#ffd32a';
    ctx.font = 'bold 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('コース別 ベストラップ記録', CANVAS_WIDTH * 0.5, 58);

    TRACK_GEOMETRIES.forEach((tg, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 60 + col * 430;
      const y = 100 + row * 165;
      ctx.fillStyle = 'rgba(13, 17, 23, 0.85)';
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
        ctx.font = 'bold 26px monospace';
        ctx.fillText(formatTimeMs(rec.timeMs), x + 98, y + 86);
        ctx.fillStyle = '#ffffff';
        ctx.font = '14px sans-serif';
        ctx.fillText(`${rec.playerName} (${rec.ccClass})`, x + 98, y + 114);
      } else {
        ctx.fillStyle = '#636e72';
        ctx.font = 'bold 22px monospace';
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
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const def = state.geom.def;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd32a';
    ctx.font = '900 44px sans-serif';
    ctx.fillText(`ROUND ${def.roundNumber}`, CANVAS_WIDTH * 0.5, 100);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(def.name, CANVAS_WIDTH * 0.5, 152);

    // Minimap
    const mapX = CANVAS_WIDTH * 0.5 - 170;
    const mapY = 195;
    const mapW = 340;
    const mapH = 290;
    ctx.fillStyle = '#182230';
    drawRoundRect(ctx, mapX, mapY, mapW, mapH, 12);
    ctx.fill();
    ctx.strokeStyle = '#74b9ff';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.save();
    ctx.translate(mapX + 20, mapY + 18);
    ctx.scale(0.39, 0.36);
    this.strokeClosedLoop(ctx, state.geom.samples, def.trackWidth, '#74b9ff');
    this.strokeClosedLoop(ctx, state.geom.samples, def.trackWidth - 18, '#2d3436');
    const p0 = state.geom.samples[0];
    ctx.fillStyle = '#ffd32a';
    ctx.beginPath();
    ctx.arc(p0.x, p0.y, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const best = state.storage.trackBests[def.id];
    ctx.fillStyle = '#0be881';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(
      `Best Time: ${best ? formatTimeMs(best.timeMs) : '--:--:--'}`,
      CANVAS_WIDTH * 0.5,
      535,
    );

    ctx.fillStyle = '#ff9f43';
    ctx.font = 'bold 24px sans-serif';
    const condText =
      state.mode === 'grandprix'
        ? `クリア条件: ${def.clearRank}位以内`
        : state.mode === 'timeattack'
          ? `タイムアタック (${def.laps}周)`
          : '1位を目指せ！';
    ctx.fillText(condText, CANVAS_WIDTH * 0.5, 582);

    ctx.fillStyle = '#808e9b';
    ctx.font = '14px sans-serif';
    ctx.fillText('クリックまたはキー入力でスキップ', CANVAS_WIDTH * 0.5, 650);
  }

  private renderPauseOverlay(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.fillStyle = '#ffd32a';
    ctx.font = 'bold 42px sans-serif';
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
    ctx.fillStyle = 'rgba(10, 16, 28, 0.82)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.fillStyle = '#ffd32a';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RACE RESULTS', CANVAS_WIDTH * 0.5, 58);

    const sorted = [...state.karts].sort((a, b) => a.rank - b.rank);
    const trackBest = state.storage.trackBests[state.geom.def.id];

    // 5 metallic silver cards: Left column 1-3, Right column 4-5
    sorted.forEach((k, idx) => {
      const isLeft = idx < 3;
      const cardX = isLeft ? 70 : 495;
      const cardY = isLeft ? 105 + idx * 145 : 105 + (idx - 3) * 145;
      const cardW = 395;
      const cardH = 126;

      const grad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      grad.addColorStop(0, '#f1f2f6');
      grad.addColorStop(0.5, '#dfe4ea');
      grad.addColorStop(1, '#ced6e0');
      ctx.fillStyle = grad;
      drawRoundRect(ctx, cardX, cardY, cardW, cardH, 10);
      ctx.fill();
      ctx.lineWidth = k.isPlayer ? 4 : 2;
      ctx.strokeStyle = k.isPlayer ? '#ffd32a' : '#57606f';
      ctx.stroke();

      // Rank badge
      ctx.fillStyle = idx === 0 ? '#ffd32a' : idx === 1 ? '#a4b0be' : idx === 2 ? '#cd6133' : '#2f3542';
      ctx.beginPath();
      ctx.arc(cardX + 42, cardY + 63, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = idx < 3 ? '#1e272e' : '#ffffff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${k.rank}位`, cardX + 42, cardY + 65);

      // Character face
      drawAnimalFace(ctx, k.character, cardX + 108, cardY + 63, 28, 0);

      // Name & Best Lap
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1e272e';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(k.name + (k.isPlayer ? ' ★' : ''), cardX + 154, cardY + 46);

      const bestLapStr = k.bestLapMs !== null ? formatTimeMs(k.bestLapMs) : '--:--:--';
      ctx.fillStyle = '#2f3542';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(`Best Lap: ${bestLapStr}`, cardX + 154, cardY + 80);

      if (k.bestLapMs !== null && trackBest && k.bestLapMs <= trackBest.timeMs && k.isPlayer) {
        ctx.fillStyle = '#e84118';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText('NEW RECORD!', cardX + 154, cardY + 105);
      }
    });

    const p1 = state.karts.find((k) => k.isPlayer && k.playerIndex === 0);
    const cleared =
      state.mode !== 'grandprix' || (p1 !== undefined && p1.rank <= state.geom.def.clearRank);

    ctx.textAlign = 'center';
    ctx.font = 'bold 22px sans-serif';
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

    // Congratulations!!
    ctx.textAlign = 'center';
    ctx.font = 'italic 900 54px sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#1e272e';
    ctx.strokeText('Congratulations!!', CANVAS_WIDTH * 0.5, 92);
    ctx.fillStyle = '#ffd32a';
    ctx.fillText('Congratulations!!', CANVAS_WIDTH * 0.5, 92);

    // Left & Right Trophies
    for (const tx of [125, CANVAS_WIDTH - 125]) {
      ctx.fillStyle = '#ffd32a';
      ctx.beginPath();
      ctx.arc(tx, 210, 42, 0, Math.PI, false);
      ctx.fill();
      ctx.fillRect(tx - 10, 250, 20, 42);
      ctx.fillRect(tx - 32, 290, 64, 16);
      ctx.strokeStyle = '#e1b12c';
      ctx.lineWidth = 4;
      ctx.strokeRect(tx - 54, 210, 108, 22);
    }

    // Center 1st-3rd Podium
    const sorted = [...state.karts].sort((a, b) => a.rank - b.rank).slice(0, 3);
    const slots = [
      { rankIdx: 1, x: 315, y: 420, h: 130, label: '2nd' },
      { rankIdx: 0, x: 480, y: 360, h: 190, label: '1st' },
      { rankIdx: 2, x: 645, y: 455, h: 95, label: '3rd' },
    ];

    for (const s of slots) {
      const k = sorted[s.rankIdx];
      ctx.fillStyle = s.rankIdx === 0 ? '#ffd32a' : s.rankIdx === 1 ? '#d2dae2' : '#cd6133';
      drawRoundRect(ctx, s.x - 65, s.y, 130, s.h, 8);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#1e272e';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(s.label, s.x, s.y + 44);

      if (k) {
        drawAnimalFace(ctx, k.character, s.x, s.y - 44, 34, Math.sin(state.animTime * 3) * 0.25);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText(k.name, s.x, s.y - 95);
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
