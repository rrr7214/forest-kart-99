export type GameMode = 'grandprix' | 'versus_cpu' | 'versus_2p' | 'timeattack';

export type ScreenState =
  | 'title'
  | 'entry'
  | 'records'
  | 'pre_round'
  | 'racing'
  | 'paused'
  | 'results'
  | 'podium';

export type CcClass = '50cc' | '80cc' | '100cc';

export type SurfaceType = 'asphalt' | 'dirt' | 'ice';

export type TrackTheme =
  | 'forest'
  | 's_curve'
  | 'seaside'
  | 'autumn'
  | 'toyblock'
  | 'snow';

export type ControlScheme = 'keyboard' | 'mouse';

export interface Vec2 {
  x: number;
  y: number;
}

export type ObstacleType =
  | 'tireStack'
  | 'drum'
  | 'tree'
  | 'autumnTree'
  | 'snowPine'
  | 'dirtMound'
  | 'guardBar';

export interface TrackObstacle {
  type: ObstacleType;
  x: number;
  y: number;
  radius: number;
  color?: string;
  angle?: number;
  length?: number;
}

export interface TrackDefinition {
  id: string;
  roundNumber: number;
  name: string;
  theme: TrackTheme;
  surface: SurfaceType;
  grip: number;
  clearRank: number;
  laps: number;
  trackWidth: number;
  centerLine: Vec2[];
  obstacles: TrackObstacle[];
}

export interface TrackGeometry {
  def: TrackDefinition;
  samples: Vec2[]; // Dense closed loop of centerline points
  tangents: Vec2[]; // Unit tangent at each sample
  normals: Vec2[]; // Unit outward normal at each sample
  leftEdge: Vec2[];
  rightEdge: Vec2[];
  cumulativeLengths: number[];
  totalLength: number;
  waypoints: Vec2[]; // Checkpoints for lap & rank calculation
}

export interface CharacterDef {
  id: string;
  name: string;
  species: string;
  kartColor: string;
  kartAccent: string;
  furColor: string;
  earColor: string;
  eyeColor: string;
  topSpeedMod: number;
  accelMod: number;
  gripMod: number;
}

export interface KartState {
  id: string;
  name: string;
  character: CharacterDef;
  isPlayer: boolean;
  playerIndex: 0 | 1 | -1; // 0 = 1P, 1 = 2P, -1 = CPU
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number; // Radians
  steerInput: number; // -1..1 smoothed steering
  speed: number;
  zOffset: number; // Vertical bounce (for dirt mound / drift hop)
  vz: number;
  wheelSpin: number; // Cumulative wheel rotation phase
  bodyRoll: number; // -1..1 visual lean
  throttleAmount: number; // -1..1 smoothed throttle/brake
  isDrifting: boolean;
  driftDir: -1 | 0 | 1;
  driftCharge: number; // Seconds charged for mini-turbo
  boostTimer: number; // Active turbo duration
  boostStrength: number; // Speed multiplier when boosting
  lap: number; // 1-based current lap
  nextWaypoint: number;
  passedHalfway: boolean;
  finished: boolean;
  finishTimeMs: number;
  currentLapStartMs: number;
  lapTimesMs: number[];
  bestLapMs: number | null;
  rank: number; // 1..5
  rankPopupTimer: number; // >0 shows rank popup above kart
  rankPopupValue: number;
  aiLateralOffset: number;
  aiTargetOffset: number;
  aiSkill: number;
  hitFlashTimer: number;
  skidIntensity: number;
}

export type ParticleShape = 'circle' | 'spark' | 'flame' | 'ring';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  shape?: ParticleShape;
  rotation?: number;
}

export interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
  color: string;
}

export interface LapRecordEntry {
  timeMs: number;
  name: string;
  characterId: string;
  isNewRecord?: boolean;
}

export interface PlayerSlot {
  id: string;
  name: string;
  characterId: string;
  ccClass: CcClass;
  wins: number;
  bestLaps: Record<string, number>; // trackId -> ms
}

export interface TrackBestRecord {
  timeMs: number;
  playerName: string;
  characterId: string;
  ccClass: CcClass;
}

export interface StorageData {
  players: PlayerSlot[];
  selectedPlayerId: string;
  trackBests: Record<string, TrackBestRecord>;
  controlScheme: ControlScheme;
  muted: boolean;
  timeAttackLaps: 5 | 10;
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
  p2Up: boolean;
  p2Down: boolean;
  p2Left: boolean;
  p2Right: boolean;
  p2Drift: boolean;
  mouseX: number;
  mouseY: number;
  mouseDown: boolean;
  mouseRightDown: boolean;
}
