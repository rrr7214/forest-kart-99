export type GameMode = 'grandprix' | 'versus_cpu' | 'versus_2p' | 'timeattack';

export type GpCup = 'forest_cup' | 'starlight_cup' | 'all_cup';

export type RaceSessionPhase = 'qualifying' | 'final';

export type RaceLapOption = 3 | 5 | 7 | 10 | 15;

export type ScreenState =
  | 'title'
  | 'entry'
  | 'records'
  | 'pre_round'
  | 'racing'
  | 'paused'
  | 'qual_results'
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
  | 'snow'
  | 'beach'
  | 'night'
  | 'sakura'
  | 'volcano'
  | 'candy'
  | 'rainbow';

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
  | 'palmTree'
  | 'sakuraTree'
  | 'lavaRock'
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
  visualOnly?: boolean;
}

export interface BannerWallSegment {
  startRatio: number;
  endRatio: number;
  side: 'outer' | 'inner';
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
  bannerWalls?: BannerWallSegment[];
}

export interface TrackGeometry {
  def: TrackDefinition;
  samples: Vec2[];
  tangents: Vec2[];
  normals: Vec2[];
  leftEdge: Vec2[];
  rightEdge: Vec2[];
  cumulativeLengths: number[];
  totalLength: number;
  waypoints: Vec2[];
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
  playerIndex: 0 | 1 | -1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number;
  steerInput: number;
  speed: number;
  zOffset: number;
  vz: number;
  wheelSpin: number;
  bodyRoll: number;
  throttleAmount: number;
  isBraking: boolean;
  brakeIntensity: number;
  brakeStopHoldTimer: number;
  isDrifting: boolean;
  driftDir: -1 | 0 | 1;
  driftCharge: number;
  boostTimer: number;
  boostStrength: number;
  lap: number;
  nextWaypoint: number;
  passedHalfway: boolean;
  finished: boolean;
  finishTimeMs: number;
  currentLapStartMs: number;
  lapTimesMs: number[];
  bestLapMs: number | null;
  rank: number;
  rankPopupTimer: number;
  rankPopupValue: number;
  aiLateralOffset: number;
  aiTargetOffset: number;
  aiBaseSkill: number;
  aiSkill: number;
  hitFlashTimer: number;
  skidIntensity: number;
  lastSampleIndex?: number;
}

export type ParticleShape = 'circle' | 'spark' | 'flame' | 'ring';

export interface Particle {
  x: number;
  y: number;
  z?: number;
  vx: number;
  vy: number;
  vz?: number;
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
  bestLaps: Record<string, number>;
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
  gpLaps: RaceLapOption;
  qualifyingEnabled: boolean;
  timeAttackLaps: RaceLapOption;
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  brake: boolean;
  drift: boolean;
  p2Up: boolean;
  p2Down: boolean;
  p2Left: boolean;
  p2Right: boolean;
  p2Brake: boolean;
  p2Drift: boolean;
  mouseX: number;
  mouseY: number;
  mouseDown: boolean;
  mouseRightDown: boolean;
  mouseMiddleDown: boolean;
}
