import {
  CcClass,
  GameMode,
  GpCup,
  InputState,
  KartState,
  LapRecordEntry,
  Particle,
  ScreenState,
  SkidMark,
  StorageData,
  TrackGeometry,
} from '../types';
import { computeCpuInput } from './ai';
import { SoundEngine } from './audio';
import { CHARACTERS, getCharacterById } from './characters';
import {
  KartControlInput,
  resolveKartCollisions,
  spawnBoostBurst,
  stepKartPhysics,
  updateRaceRanks,
} from './physics';
import { GameRenderer, RenderContextState, UiButton } from './renderer';
import {
  createPlayerSlot,
  getSelectedPlayer,
  loadStorage,
  recordLapBest,
  saveStorage,
  setControlScheme,
  updatePlayerSlot,
} from './storage';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  RACE_WIDTH,
  TRACK_GEOMETRIES,
  getCupTrackIndices,
  screenToWorldY,
} from './tracks';

function normalizeAngle(a: number): number {
  let angle = a;
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new GameRenderer();
  private audio = new SoundEngine();
  private storage: StorageData;

  private pixelScale = 1;
  private screen: ScreenState = 'title';
  private mode: GameMode = 'grandprix';
  private gpCup: GpCup = 'forest_cup';
  private cupStepIndex = 0;
  private selectedTrackIdx = 0;
  private p2CharacterId = 'yellow_fox';
  private entryTab: 'name' | 'char' | 'class' = 'char';
  private editingName = '';
  private isTypingName = false;

  private karts: KartState[] = [];
  private particles: Particle[] = [];
  private skids: SkidMark[] = [];
  private best8: LapRecordEntry[] = [];

  private raceElapsedMs = 0;
  private countdownTimer = 0;
  private countdownPhase = 0;
  private preRoundTimer = 0;
  private bannerText = '';
  private bannerTimer = 0;
  private bannerSpeedLines = false;
  private finishDelayTimer = -1;
  private throttleHoldTimeInCountdown = 0;

  private animTime = 0;
  private lastFrameTime = 0;
  private rafId = 0;
  private hoverButtonId: string | null = null;
  private focusedButtonId: string | null = 'mode_gp';

  private padPrevA = false;
  private padPrevB = false;
  private padPrevStart = false;
  private padNavCooldown = 0;
  private padNavWasActive = false;

  private input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    brake: false,
    drift: false,
    p2Up: false,
    p2Down: false,
    p2Left: false,
    p2Right: false,
    p2Brake: false,
    p2Drift: false,
    mouseX: 380,
    mouseY: 360,
    mouseDown: false,
    mouseRightDown: false,
    mouseMiddleDown: false,
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context not available');
    this.ctx = context;
    this.storage = loadStorage();
    this.audio.setMuted(this.storage.muted);
    this.syncCanvasResolution();
    this.bindEvents();
  }

  private syncCanvasResolution(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const cssScale = (rect.width || CANVAS_WIDTH) / CANVAS_WIDTH;
    const targetScale = Math.min(2.5, Math.max(1.25, dpr * Math.max(1, cssScale)));
    this.pixelScale = targetScale;

    const targetW = Math.round(CANVAS_WIDTH * targetScale);
    const targetH = Math.round(CANVAS_HEIGHT * targetScale);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(targetScale, 0, 0, targetScale, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'high';
    this.renderer.setPixelScale(targetScale);
  }

  public start(): void {
    this.syncCanvasResolution();
    this.lastFrameTime = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.update(dt);
      this.render();
      this.ensureValidMenuFocus();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
  }

  private isMenuScreen(): boolean {
    return (
      this.screen === 'title' ||
      this.screen === 'entry' ||
      this.screen === 'records' ||
      this.screen === 'paused' ||
      this.screen === 'results' ||
      this.screen === 'podium'
    );
  }

  private stopRaceAudioContinuous(): void {
    this.audio.updateEngine(0, false);
    this.audio.updateDrift(0, false);
    this.audio.updateBrakeSqueal(0, false);
  }

  private setScreen(next: ScreenState): void {
    this.screen = next;
    const p = getSelectedPlayer(this.storage);
    if (next === 'title') {
      this.focusedButtonId = 'mode_gp';
    } else if (next === 'entry') {
      this.focusedButtonId = `char_${p.characterId}`;
    } else if (next === 'records') {
      this.focusedButtonId = 'records_back';
    } else if (next === 'paused') {
      this.focusedButtonId = 'pause_resume';
    } else if (next === 'results') {
      this.focusedButtonId = null;
    } else if (next === 'podium') {
      this.focusedButtonId = 'podium_title';
    } else {
      this.focusedButtonId = null;
    }
  }

  private ensureValidMenuFocus(): void {
    if (!this.isMenuScreen()) return;
    const btns = this.renderer.buttons;
    if (btns.length === 0) return;
    if (this.focusedButtonId && btns.some((b) => b.id === this.focusedButtonId)) {
      return;
    }
    const preferred = [
      'mode_gp',
      'entry_start',
      'pause_resume',
      'res_next',
      'res_retry',
      'podium_title',
      'records_back',
    ];
    for (const pid of preferred) {
      if (btns.some((b) => b.id === pid)) {
        this.focusedButtonId = pid;
        return;
      }
    }
    this.focusedButtonId = btns[0].id;
  }

  private moveMenuFocus(dx: number, dy: number): void {
    if (!this.isMenuScreen()) return;
    this.ensureValidMenuFocus();
    const btns = this.renderer.buttons;
    if (btns.length === 0) return;

    const cur = btns.find((b) => b.id === this.focusedButtonId) ?? btns[0];
    const cx = cur.x + cur.w * 0.5;
    const cy = cur.y + cur.h * 0.5;

    let best: UiButton | null = null;
    let bestScore = Infinity;

    for (const b of btns) {
      if (b.id === cur.id) continue;
      const bx = b.x + b.w * 0.5;
      const by = b.y + b.h * 0.5;
      const vx = bx - cx;
      const vy = by - cy;

      const along = vx * dx + vy * dy;
      if (along <= 6) continue;

      let perp = Math.abs(vx * dy - vy * dx);
      if (dy !== 0) {
        const overlapX = Math.min(cur.x + cur.w, b.x + b.w) - Math.max(cur.x, b.x);
        if (overlapX > 0) perp *= 0.25;
      } else if (dx !== 0) {
        const overlapY = Math.min(cur.y + cur.h, b.y + b.h) - Math.max(cur.y, b.y);
        if (overlapY > 0) perp *= 0.25;
      }

      const score = along + perp * 2.15;
      if (score < bestScore) {
        bestScore = score;
        best = b;
      }
    }

    if (!best) {
      let extreme = -Infinity;
      for (const b of btns) {
        if (b.id === cur.id) continue;
        const bx = b.x + b.w * 0.5;
        const by = b.y + b.h * 0.5;
        const vx = bx - cx;
        const vy = by - cy;
        const oppositeAlong = -(vx * dx + vy * dy);
        const perp = Math.abs(vx * dy - vy * dx);
        if (perp < 120 && oppositeAlong > extreme) {
          extreme = oppositeAlong;
          best = b;
        }
      }
    }

    if (best && best.id !== this.focusedButtonId) {
      this.focusedButtonId = best.id;
      this.audio.playHover();
    }
  }

  private confirmMenuSelection(): void {
    if (!this.isMenuScreen()) return;
    if (this.screen === 'entry' && this.isTypingName) {
      this.commitNameEdit();
      this.audio.playClick();
      return;
    }
    this.ensureValidMenuFocus();
    if (this.focusedButtonId) {
      this.activateButtonById(this.focusedButtonId, true);
    }
  }

  private cancelMenuScreen(): void {
    if (this.screen === 'entry') {
      if (this.isTypingName) {
        this.isTypingName = false;
        this.audio.playClick();
      } else {
        this.activateButtonById('entry_back', false);
      }
    } else if (this.screen === 'records') {
      this.activateButtonById('records_back', false);
    } else if (this.screen === 'paused') {
      this.activateButtonById('pause_resume', false);
    } else if (this.screen === 'podium') {
      this.activateButtonById('podium_title', false);
    } else if (this.screen === 'results') {
      if (this.renderer.buttons.some((b) => b.id === 'res_title')) {
        this.activateButtonById('res_title', false);
      }
    }
  }

  private getCurrentGeometry(): TrackGeometry {
    let idx = this.selectedTrackIdx;
    if (this.mode === 'grandprix') {
      const cupIndices = getCupTrackIndices(this.gpCup);
      idx = cupIndices[this.cupStepIndex] ?? cupIndices[0];
    }
    const baseGeom = TRACK_GEOMETRIES[idx] ?? TRACK_GEOMETRIES[0];
    if (this.mode === 'timeattack' && baseGeom.def.laps !== this.storage.timeAttackLaps) {
      return {
        ...baseGeom,
        def: { ...baseGeom.def, laps: this.storage.timeAttackLaps },
      };
    }
    return baseGeom;
  }

  private getCanvasCoords(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH / (rect.width || CANVAS_WIDTH);
    const scaleY = CANVAS_HEIGHT / (rect.height || CANVAS_HEIGHT);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  private togglePause(): void {
    if (this.screen === 'racing') {
      this.setScreen('paused');
      this.stopRaceAudioContinuous();
    } else if (this.screen === 'paused') {
      this.setScreen('racing');
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => {
      this.syncCanvasResolution();
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    window.addEventListener('keydown', (e) => {
      this.audio.unlock();

      if (this.screen === 'entry' && this.isTypingName) {
        if (e.key === 'Enter') {
          this.commitNameEdit();
          this.audio.playClick();
          e.preventDefault();
        } else if (e.key === 'Escape') {
          this.isTypingName = false;
          e.preventDefault();
        } else if (e.key === 'Backspace') {
          this.editingName = this.editingName.slice(0, -1);
          e.preventDefault();
        } else if (e.key.length === 1 && this.editingName.length < 10) {
          this.editingName += e.key;
        }
        return;
      }

      if (this.screen === 'pre_round') {
        this.startCountdownPhase();
        e.preventDefault();
        return;
      }

      if (this.isMenuScreen()) {
        if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          this.moveMenuFocus(0, -1);
          e.preventDefault();
          return;
        }
        if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          this.moveMenuFocus(0, 1);
          e.preventDefault();
          return;
        }
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          this.moveMenuFocus(-1, 0);
          e.preventDefault();
          return;
        }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          this.moveMenuFocus(1, 0);
          e.preventDefault();
          return;
        }
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyZ') {
          this.confirmMenuSelection();
          e.preventDefault();
          return;
        }
        if (
          e.key === 'Escape' ||
          e.key === 'Backspace' ||
          ((e.key === 'p' || e.key === 'P') && this.screen === 'paused')
        ) {
          this.cancelMenuScreen();
          e.preventDefault();
          return;
        }
        return;
      }

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        this.togglePause();
        return;
      }

      switch (e.code) {
        case 'ArrowUp':
          this.input.up = true;
          e.preventDefault();
          break;
        case 'ArrowDown':
          this.input.down = true;
          e.preventDefault();
          break;
        case 'ArrowLeft':
          this.input.left = true;
          e.preventDefault();
          break;
        case 'ArrowRight':
          this.input.right = true;
          e.preventDefault();
          break;
        // Dedicated Hard Brake keys!
        case 'KeyX':
        case 'KeyC':
        case 'ControlRight':
        case 'Slash':
          this.input.brake = true;
          e.preventDefault();
          break;
        case 'ControlLeft':
          if (this.mode === 'versus_2p') {
            this.input.p2Brake = true;
          } else {
            this.input.brake = true;
          }
          e.preventDefault();
          break;
        case 'Space':
        case 'ShiftRight':
        case 'KeyZ':
          this.input.drift = true;
          e.preventDefault();
          break;
        case 'ShiftLeft':
          if (this.mode === 'versus_2p') {
            this.input.p2Drift = true;
          } else {
            this.input.drift = true;
          }
          break;
        case 'KeyW':
          this.input.p2Up = true;
          break;
        case 'KeyS':
          this.input.p2Down = true;
          break;
        case 'KeyA':
          this.input.p2Left = true;
          break;
        case 'KeyD':
          this.input.p2Right = true;
          break;
        case 'KeyF':
        case 'AltLeft':
          this.input.p2Brake = true;
          e.preventDefault();
          break;
        case 'KeyQ':
        case 'KeyE':
          this.input.p2Drift = true;
          break;
      }
    });

    window.addEventListener('keyup', (e) => {
      switch (e.code) {
        case 'ArrowUp':
          this.input.up = false;
          break;
        case 'ArrowDown':
          this.input.down = false;
          break;
        case 'ArrowLeft':
          this.input.left = false;
          break;
        case 'ArrowRight':
          this.input.right = false;
          break;
        case 'KeyX':
        case 'KeyC':
        case 'ControlRight':
        case 'Slash':
          this.input.brake = false;
          break;
        case 'ControlLeft':
          this.input.brake = false;
          this.input.p2Brake = false;
          break;
        case 'Space':
        case 'ShiftRight':
        case 'KeyZ':
          this.input.drift = false;
          break;
        case 'ShiftLeft':
          this.input.drift = false;
          this.input.p2Drift = false;
          break;
        case 'KeyW':
          this.input.p2Up = false;
          break;
        case 'KeyS':
          this.input.p2Down = false;
          break;
        case 'KeyA':
          this.input.p2Left = false;
          break;
        case 'KeyD':
          this.input.p2Right = false;
          break;
        case 'KeyF':
        case 'AltLeft':
          this.input.p2Brake = false;
          break;
        case 'KeyQ':
        case 'KeyE':
          this.input.p2Drift = false;
          break;
      }
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const pos = this.getCanvasCoords(e.clientX, e.clientY);
      this.input.mouseX = pos.x;
      this.input.mouseY = pos.y;
      const hit = this.renderer.buttons.find(
        (b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h,
      );
      const nextHover = hit ? hit.id : null;
      if (nextHover !== this.hoverButtonId && nextHover !== null) {
        this.focusedButtonId = nextHover;
        this.audio.playHover();
      }
      this.hoverButtonId = nextHover;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      this.audio.unlock();
      if (e.button === 0) {
        this.input.mouseDown = true;
        const pos = this.getCanvasCoords(e.clientX, e.clientY);
        this.handleClick(pos.x, pos.y);
      } else if (e.button === 1) {
        this.input.mouseMiddleDown = true;
        e.preventDefault();
      } else if (e.button === 2) {
        this.input.mouseRightDown = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.input.mouseDown = false;
      } else if (e.button === 1) {
        this.input.mouseMiddleDown = false;
      } else if (e.button === 2) {
        this.input.mouseRightDown = false;
      }
    });
  }

  private handleClick(x: number, y: number): void {
    if (this.screen === 'pre_round') {
      this.startCountdownPhase();
      return;
    }

    const hit = this.renderer.buttons.find(
      (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h,
    );
    if (!hit) return;
    this.focusedButtonId = hit.id;
    this.activateButtonById(hit.id, false);
  }

  private activateButtonById(id: string, viaKeyboardOrPad: boolean): void {
    this.audio.playClick();

    if (id === 'mode_gp') {
      this.mode = 'grandprix';
      this.cupStepIndex = 0;
      this.setScreen('entry');
    } else if (id === 'mode_vs') {
      this.mode = 'versus_cpu';
      this.setScreen('entry');
    } else if (id === 'mode_ta') {
      this.mode = 'timeattack';
      this.setScreen('entry');
    } else if (id === 'mode_rec') {
      this.setScreen('records');
    } else if (id === 'title_ctrl') {
      setControlScheme(this.storage, this.storage.controlScheme === 'keyboard' ? 'mouse' : 'keyboard');
    } else if (id === 'title_mute' || id === 'hud_mute') {
      this.storage.muted = !this.storage.muted;
      this.audio.setMuted(this.storage.muted);
      saveStorage(this.storage);
    } else if (id === 'hud_pause') {
      this.togglePause();
    } else if (id === 'pause_resume') {
      this.setScreen('racing');
    } else if (id === 'pause_retry' || id === 'res_retry') {
      this.beginPreRound();
    } else if (
      id === 'pause_title' ||
      id === 'res_title' ||
      id === 'entry_back' ||
      id === 'records_back' ||
      id === 'podium_title'
    ) {
      this.stopRaceAudioContinuous();
      this.audio.startBgm('title');
      this.isTypingName = false;
      this.setScreen('title');
    } else if (id === 'entry_start') {
      if (this.isTypingName) this.commitNameEdit();
      this.cupStepIndex = 0;
      this.beginPreRound();
    } else if (id.startsWith('slot_')) {
      if (id === 'slot_new') {
        const cur = getSelectedPlayer(this.storage);
        createPlayerSlot(
          this.storage,
          `RACER ${this.storage.players.length + 1}`,
          cur.characterId,
          cur.ccClass,
        );
      } else if (id === 'slot_rename') {
        if (this.isTypingName) {
          this.commitNameEdit();
        } else {
          this.editingName = getSelectedPlayer(this.storage).name;
          this.isTypingName = true;
        }
      } else {
        this.storage.selectedPlayerId = id.slice(5);
        saveStorage(this.storage);
      }
    } else if (id.startsWith('char_')) {
      const charId = id.slice(5);
      const p = getSelectedPlayer(this.storage);
      updatePlayerSlot(this.storage, p.id, { characterId: charId });
      if (viaKeyboardOrPad) {
        this.focusedButtonId = `class_${p.ccClass}`;
      }
    } else if (id.startsWith('class_')) {
      const cc = id.slice(6) as CcClass;
      const p = getSelectedPlayer(this.storage);
      updatePlayerSlot(this.storage, p.id, { ccClass: cc });
      if (viaKeyboardOrPad) {
        this.focusedButtonId = this.mode === 'grandprix' ? 'toggle_gp_cup' : 'entry_start';
      }
    } else if (id === 'toggle_gp_cup') {
      this.gpCup =
        this.gpCup === 'forest_cup'
          ? 'starlight_cup'
          : this.gpCup === 'starlight_cup'
            ? 'all_cup'
            : 'forest_cup';
    } else if (id === 'toggle_vs_type') {
      this.mode = this.mode === 'versus_cpu' ? 'versus_2p' : 'versus_cpu';
    } else if (id === 'prev_track') {
      this.selectedTrackIdx =
        (this.selectedTrackIdx - 1 + TRACK_GEOMETRIES.length) % TRACK_GEOMETRIES.length;
    } else if (id === 'cycle_track') {
      this.selectedTrackIdx = (this.selectedTrackIdx + 1) % TRACK_GEOMETRIES.length;
    } else if (id === 'toggle_ta_laps') {
      this.storage.timeAttackLaps = this.storage.timeAttackLaps === 10 ? 5 : 10;
      saveStorage(this.storage);
    } else if (id === 'res_next') {
      const cupIndices = getCupTrackIndices(this.gpCup);
      if (this.cupStepIndex < cupIndices.length - 1) {
        this.cupStepIndex += 1;
        this.beginPreRound();
      } else {
        this.setScreen('podium');
        this.audio.startBgm('results');
        this.audio.playGoal();
      }
    }
  }

  private commitNameEdit(): void {
    const p = getSelectedPlayer(this.storage);
    updatePlayerSlot(this.storage, p.id, { name: this.editingName || p.name });
    this.isTypingName = false;
  }

  private beginPreRound(): void {
    this.setupRace();
    this.preRoundTimer = 2.6;
    this.setScreen('pre_round');
    this.stopRaceAudioContinuous();
    this.audio.setFinalLapMode(false);
    this.audio.startBgm('none');
  }

  private startCountdownPhase(): void {
    this.setScreen('racing');
    this.countdownPhase = 1;
    this.countdownTimer = 0.55;
    this.throttleHoldTimeInCountdown = 0;
    this.audio.playSignal(false);
    this.audio.setFinalLapMode(false);
    this.audio.startRaceBgm(this.getCurrentGeometry().def.theme);
  }

  private setupRace(): void {
    const geom = this.getCurrentGeometry();
    const playerSlot = getSelectedPlayer(this.storage);
    const p1Char = getCharacterById(playerSlot.characterId);

    this.particles = [];
    this.skids = [];
    this.best8 = [];
    this.raceElapsedMs = 0;
    this.bannerText = '';
    this.bannerTimer = 0;
    this.bannerSpeedLines = false;
    this.finishDelayTimer = -1;

    const otherChars = CHARACTERS.filter((c) => c.id !== p1Char.id);
    const p2Char = getCharacterById(
      this.p2CharacterId === p1Char.id ? otherChars[0].id : this.p2CharacterId,
    );

    const karts: KartState[] = [];
    const p0 = geom.samples[0];
    const t0 = geom.tangents[0];
    const n0 = geom.normals[0];
    const startHeading = Math.atan2(t0.y, t0.x);

    const cpuSkillTiers = [0.91, 0.94, 0.97, 0.99];

    const makeKart = (
      id: string,
      name: string,
      char: typeof p1Char,
      isPlayer: boolean,
      playerIndex: 0 | 1 | -1,
      gridIdx: number,
    ): KartState => {
      const row = Math.floor(gridIdx / 2);
      const col = gridIdx % 2 === 0 ? -1 : 1;
      const backDist = 28 + row * 42;
      const sideOffset = col * 22;
      const baseSkill = cpuSkillTiers[gridIdx % cpuSkillTiers.length];
      return {
        id,
        name,
        character: char,
        isPlayer,
        playerIndex,
        x: p0.x - t0.x * backDist + n0.x * sideOffset,
        y: p0.y - t0.y * backDist + n0.y * sideOffset,
        vx: 0,
        vy: 0,
        heading: startHeading,
        steerInput: 0,
        speed: 0,
        zOffset: 0,
        vz: 0,
        wheelSpin: 0,
        bodyRoll: 0,
        throttleAmount: 0,
        isBraking: false,
        brakeIntensity: 0,
        brakeStopHoldTimer: 0,
        isDrifting: false,
        driftDir: 0,
        driftCharge: 0,
        boostTimer: 0,
        boostStrength: 1.0,
        lap: 1,
        nextWaypoint: 1,
        passedHalfway: false,
        finished: false,
        finishTimeMs: 0,
        currentLapStartMs: 0,
        lapTimesMs: [],
        bestLapMs: null,
        rank: gridIdx + 1,
        rankPopupTimer: 0,
        rankPopupValue: gridIdx + 1,
        aiLateralOffset: sideOffset * 0.5,
        aiTargetOffset: sideOffset * 0.5,
        aiBaseSkill: baseSkill,
        aiSkill: baseSkill,
        hitFlashTimer: 0,
        skidIntensity: 0,
      };
    };

    if (this.mode === 'timeattack') {
      karts.push(makeKart('p1', playerSlot.name, p1Char, true, 0, 0));
    } else if (this.mode === 'versus_2p') {
      const cpuChars = CHARACTERS.filter((c) => c.id !== p1Char.id && c.id !== p2Char.id);
      cpuChars.forEach((c, idx) => {
        karts.push(makeKart(`cpu_${idx}`, c.name, c, false, -1, idx));
      });
      karts.push(makeKart('p2', 'PLAYER 2', p2Char, true, 1, 3));
      karts.push(makeKart('p1', playerSlot.name, p1Char, true, 0, 4));
    } else {
      otherChars.forEach((c, idx) => {
        karts.push(makeKart(`cpu_${idx}`, c.name, c, false, -1, idx));
      });
      karts.push(makeKart('p1', playerSlot.name, p1Char, true, 0, 4));
    }

    this.karts = karts;
  }

  private pollGamepadSystem(dt: number): void {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const pad = pads[0] ?? pads[1] ?? pads[2] ?? pads[3];
    if (!pad || !pad.connected) return;

    const btnA = Boolean(pad.buttons[0]?.pressed);
    const btnB = Boolean(pad.buttons[1]?.pressed);
    const btnStart = Boolean(pad.buttons[9]?.pressed);

    if (btnA || btnB || btnStart) {
      this.audio.unlock();
    }

    const justA = btnA && !this.padPrevA;
    const justB = btnB && !this.padPrevB;
    const justStart = btnStart && !this.padPrevStart;

    this.padPrevA = btnA;
    this.padPrevB = btnB;
    this.padPrevStart = btnStart;

    if (this.screen === 'pre_round') {
      if (justA || justStart) {
        this.startCountdownPhase();
      }
      return;
    }

    if (this.screen === 'racing') {
      if (justStart) {
        this.togglePause();
      }
      return;
    }

    if (this.isMenuScreen()) {
      const stickX = pad.axes[0] ?? 0;
      const stickY = pad.axes[1] ?? 0;
      const dUp = Boolean(pad.buttons[12]?.pressed) || stickY < -0.5;
      const dDown = Boolean(pad.buttons[13]?.pressed) || stickY > 0.5;
      const dLeft = Boolean(pad.buttons[14]?.pressed) || stickX < -0.5;
      const dRight = Boolean(pad.buttons[15]?.pressed) || stickX > 0.5;
      const anyDir = dUp || dDown || dLeft || dRight;

      if (!anyDir) {
        this.padNavWasActive = false;
        this.padNavCooldown = 0;
      } else {
        this.padNavCooldown -= dt;
        if (!this.padNavWasActive || this.padNavCooldown <= 0) {
          if (dUp) this.moveMenuFocus(0, -1);
          else if (dDown) this.moveMenuFocus(0, 1);
          else if (dLeft) this.moveMenuFocus(-1, 0);
          else if (dRight) this.moveMenuFocus(1, 0);

          this.padNavCooldown = this.padNavWasActive ? 0.17 : 0.32;
          this.padNavWasActive = true;
        }
      }

      if (justA) {
        this.confirmMenuSelection();
      } else if (justB) {
        this.cancelMenuScreen();
      } else if (justStart) {
        if (this.screen === 'paused') {
          this.togglePause();
        } else if (this.screen === 'entry') {
          this.activateButtonById('entry_start', true);
        } else {
          this.confirmMenuSelection();
        }
      }
    }
  }

  private pollGamepadDriving(padIndex = 0): KartControlInput | null {
    if (!navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    const pad =
      padIndex === 0
        ? pads[0] ?? pads[1] ?? pads[2] ?? pads[3]
        : pads[padIndex];
    if (!pad || !pad.connected) return null;

    const rawX = pad.axes[0] ?? 0;
    const dpadLeft = pad.buttons[14]?.pressed ? -1 : 0;
    const dpadRight = pad.buttons[15]?.pressed ? 1 : 0;
    const stickX = Math.abs(rawX) > 0.14 ? rawX : 0;
    const steer = Math.max(-1, Math.min(1, stickX + dpadLeft + dpadRight));

    const accelVal = Math.max(
      pad.buttons[0]?.pressed ? 1 : 0,
      pad.buttons[7]?.value ?? 0,
      pad.buttons[12]?.pressed ? 1 : 0,
    );
    const brakeBtn = Boolean(
      pad.buttons[1]?.pressed || (pad.buttons[6]?.value ?? 0) > 0.15,
    );
    const reverseDpad = Boolean(pad.buttons[13]?.pressed);
    const drift = Boolean(
      pad.buttons[2]?.pressed || pad.buttons[4]?.pressed || pad.buttons[5]?.pressed,
    );

    if (accelVal === 0 && !brakeBtn && !reverseDpad && steer === 0 && !drift) {
      return null;
    }

    // If holding B/L2 alongside A/R2, B/L2 acts as Dedicated Hard Brake; if holding B/L2 alone, brake + reverse after stop buffer!
    const dedicatedBrake = brakeBtn && accelVal > 0.1;
    const throttle = brakeBtn && accelVal <= 0.1 ? -1 : reverseDpad ? -1 : accelVal > 0.05 ? accelVal : 0;

    return {
      throttle,
      steer,
      brake: dedicatedBrake,
      drift,
    };
  }

  private getPlayer1Input(kart: KartState): KartControlInput {
    const padCtrl = this.pollGamepadDriving(0);
    if (padCtrl) return padCtrl;

    if (this.storage.controlScheme === 'mouse') {
      const mx = Math.min(RACE_WIDTH, this.input.mouseX);
      const myWorld = screenToWorldY(this.input.mouseY);
      const dx = mx - kart.x;
      const dy = myWorld - kart.y;
      const dist = Math.hypot(dx, dy);
      let steer = 0;
      if (dist > 16) {
        const desired = Math.atan2(dy, dx);
        const diff = normalizeAngle(desired - kart.heading);
        steer = Math.max(-1, Math.min(1, diff * 1.9));
      }
      const accel = this.input.mouseDown || this.input.up || this.input.p2Up;
      const reverseKey = this.input.down || this.input.p2Down;
      // Mouse mode: Right-click alone (or Middle-click / X / C / Ctrl) = Brake! Left + Right together (or Space/Shift) = Drift!
      const mouseBrakeOnly = this.input.mouseRightDown && !this.input.mouseDown;
      const bothMouseDrift = this.input.mouseDown && this.input.mouseRightDown;

      return {
        throttle: accel ? 1 : reverseKey ? -1 : 0,
        steer,
        brake: this.input.brake || this.input.mouseMiddleDown || mouseBrakeOnly,
        drift: this.input.drift || bothMouseDrift,
      };
    }

    const up = this.input.up || (this.mode !== 'versus_2p' && this.input.p2Up);
    const down = this.input.down || (this.mode !== 'versus_2p' && this.input.p2Down);
    const left = this.input.left || (this.mode !== 'versus_2p' && this.input.p2Left);
    const right = this.input.right || (this.mode !== 'versus_2p' && this.input.p2Right);

    return {
      throttle: up ? 1 : down ? -1 : 0,
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      brake: this.input.brake || (up && down), // Holding Up+Down together also triggers pure brake!
      drift: this.input.drift,
    };
  }

  private getPlayer2Input(): KartControlInput {
    const padCtrl = this.pollGamepadDriving(1);
    if (padCtrl) return padCtrl;

    return {
      throttle: this.input.p2Up ? 1 : this.input.p2Down ? -1 : 0,
      steer: (this.input.p2Right ? 1 : 0) - (this.input.p2Left ? 1 : 0),
      brake: this.input.p2Brake || (this.input.p2Up && this.input.p2Down),
      drift: this.input.p2Drift,
    };
  }

  private isP1HoldingThrottle(): boolean {
    if (this.input.up || (this.mode !== 'versus_2p' && this.input.p2Up)) return true;
    if (this.storage.controlScheme === 'mouse' && this.input.mouseDown) return true;
    const pad = this.pollGamepadDriving(0);
    return Boolean(pad && pad.throttle > 0.2);
  }

  private update(dt: number): void {
    this.animTime += dt;
    this.pollGamepadSystem(dt);

    if (this.screen === 'title') {
      this.audio.startBgm('title');
      return;
    }

    if (this.screen === 'pre_round') {
      this.preRoundTimer -= dt;
      if (this.preRoundTimer <= 0) {
        this.startCountdownPhase();
      }
      return;
    }

    if (this.screen !== 'racing') return;

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    }

    if (this.countdownPhase >= 0) {
      if (this.isP1HoldingThrottle()) {
        this.throttleHoldTimeInCountdown += dt;
        const p1 = this.karts.find((k) => k.isPlayer && k.playerIndex === 0);
        if (p1) {
          p1.throttleAmount = 0.9;
          this.audio.updateEngine(120, true, false);
        }
      } else {
        this.throttleHoldTimeInCountdown = 0;
        const p1 = this.karts.find((k) => k.isPlayer && k.playerIndex === 0);
        if (p1) p1.throttleAmount = 0;
        // Idle 2-stroke putt-putt on starting grid!
        this.audio.updateEngine(8, true, false);
      }

      this.countdownTimer -= dt;
      if (this.countdownTimer <= 0) {
        if (this.countdownPhase < 5) {
          this.countdownPhase += 1;
          this.countdownTimer = 0.55;
          this.audio.playSignal(false);
        } else {
          this.countdownPhase = -1;
          const rocketOk =
            this.throttleHoldTimeInCountdown >= 0.04 &&
            this.throttleHoldTimeInCountdown <= 0.65;

          if (rocketOk) {
            const p1 = this.karts.find((k) => k.isPlayer && k.playerIndex === 0);
            if (p1) {
              p1.boostTimer = 0.75;
              p1.boostStrength = 1.26;
              const fx = Math.cos(p1.heading);
              const fy = Math.sin(p1.heading);
              spawnBoostBurst(this.particles, p1.x - fx * 13, p1.y - fy * 13, fx, fy, '#ff9f1a');
            }
            this.bannerText = 'ROCKET START!!';
            this.audio.playBoost(2);
          } else {
            this.bannerText = 'START';
          }
          this.bannerTimer = 1.15;
          this.bannerSpeedLines = rocketOk;
          this.audio.playSignal(true);
        }
      }
      return;
    }

    this.raceElapsedMs += dt * 1000;
    const geom = this.getCurrentGeometry();
    const playerSlot = getSelectedPlayer(this.storage);
    const ccClass = playerSlot.ccClass;

    const callbacks = {
      onWallHit: (kart: KartState, intensity: number) => {
        if (kart.isPlayer) this.audio.playBump(intensity);
      },
      onTireHit: (kart: KartState, intensity: number) => {
        if (kart.isPlayer) this.audio.playTireBounce(intensity);
      },
      onKartHit: (a: KartState, b: KartState, intensity: number) => {
        if (a.isPlayer || b.isPlayer) this.audio.playKartHit(intensity);
      },
      onMoundBounce: (kart: KartState) => {
        if (kart.isPlayer) this.audio.playHop();
      },
      onHop: (kart: KartState) => {
        if (kart.isPlayer) this.audio.playHop();
      },
      onBoost: (kart: KartState, level: 1 | 2) => {
        if (kart.isPlayer) this.audio.playBoost(level);
      },
      onLapComplete: (kart: KartState, lapTimeMs: number) => {
        const isTrackBest =
          kart.isPlayer &&
          recordLapBest(this.storage, geom.def.id, lapTimeMs, playerSlot).isNewTrackBest;

        this.best8.push({
          timeMs: lapTimeMs,
          name: kart.name,
          characterId: kart.character.id,
          isNewRecord: isTrackBest,
        });
        this.best8.sort((a, b) => a.timeMs - b.timeMs);
        if (this.best8.length > 8) this.best8.length = 8;

        if (kart.isPlayer && kart.playerIndex === 0) {
          if (kart.lap > geom.def.laps) {
            kart.finished = true;
            kart.finishTimeMs = this.raceElapsedMs;
            this.bannerText = 'GOAL';
            this.bannerTimer = 2.2;
            this.bannerSpeedLines = true;
            this.finishDelayTimer = 1.9;
            this.audio.playGoal();
          } else if (kart.lap === geom.def.laps) {
            this.bannerText = 'Final Lap!!';
            this.bannerTimer = 1.6;
            this.bannerSpeedLines = false;
            this.audio.setFinalLapMode(true);
            this.audio.playFinalLap();
          } else {
            this.audio.playLap();
          }
        } else if (kart.lap > geom.def.laps) {
          kart.finished = true;
          kart.finishTimeMs = this.raceElapsedMs;
        }
      },
    };

    for (const kart of this.karts) {
      let ctrl: KartControlInput;
      if (kart.finished) {
        ctrl = computeCpuInput(kart, this.karts, geom, dt);
        ctrl.throttle *= 0.65;
      } else if (kart.isPlayer && kart.playerIndex === 0) {
        ctrl = this.getPlayer1Input(kart);
      } else if (kart.isPlayer && kart.playerIndex === 1) {
        ctrl = this.getPlayer2Input();
      } else {
        ctrl = computeCpuInput(kart, this.karts, geom, dt);
      }

      stepKartPhysics(
        kart,
        ctrl,
        geom,
        ccClass,
        dt,
        this.raceElapsedMs,
        this.particles,
        this.skids,
        callbacks,
      );
    }

    resolveKartCollisions(this.karts, this.particles, callbacks);
    updateRaceRanks(this.karts, geom);

    const p1 = this.karts.find((k) => k.isPlayer && k.playerIndex === 0);
    if (p1) {
      this.audio.updateEngine(p1.speed, !p1.finished, p1.boostTimer > 0);
      this.audio.updateDrift(p1.skidIntensity, !p1.finished && p1.speed > 80);
      this.audio.updateBrakeSqueal(p1.brakeIntensity, !p1.finished && p1.isBraking);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.vz) {
        p.z = (p.z ?? 0) + p.vz * dt;
      }
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
      }
    }

    if (this.finishDelayTimer > 0) {
      this.finishDelayTimer -= dt;
      if (this.finishDelayTimer <= 0) {
        this.stopRaceAudioContinuous();
        this.audio.startBgm('results');
        this.setScreen('results');
      }
    }
  }

  private render(): void {
    const playerSlot = getSelectedPlayer(this.storage);
    const state: RenderContextState = {
      screen: this.screen,
      mode: this.mode,
      gpCup: this.gpCup,
      geom: this.getCurrentGeometry(),
      karts: this.karts,
      particles: this.particles,
      skids: this.skids,
      storage: this.storage,
      raceElapsedMs: this.raceElapsedMs,
      countdownPhase: this.countdownPhase,
      bannerText: this.bannerText,
      bannerTimer: this.bannerTimer,
      bannerSpeedLines: this.bannerSpeedLines,
      best8: this.best8,
      preRoundTimer: this.preRoundTimer,
      cupStepIndex: this.cupStepIndex,
      ccClass: playerSlot.ccClass,
      p2CharacterId: this.p2CharacterId,
      entryTab: this.entryTab,
      editingName: this.editingName,
      isTypingName: this.isTypingName,
      selectedTrackIdx: this.selectedTrackIdx,
      animTime: this.animTime,
      hoverButtonId: this.hoverButtonId,
      focusedButtonId: this.focusedButtonId,
      mouseX: this.input.mouseX,
      mouseY: this.input.mouseY,
    };
    this.ctx.setTransform(this.pixelScale, 0, 0, this.pixelScale, 0, 0);
    this.renderer.render(this.ctx, state);
  }
}
