import type * as THREE from 'three';

export type TimeOfDayPreset = 'golden' | 'day' | 'night';

export type SportId = 'tennis' | 'soccer' | 'basketball' | 'badminton' | 'volleyball' | 'golf' | 'squash' | 'table_tennis';

export type DifficultyLevel = 'beginner' | 'amateur' | 'professional' | 'worldClass';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export interface DifficultyProfile {
  tier: DifficultyLevel;
  label: string;
  speedMult: number; // 0.62..1.05
  reactionDelay: number; // seconds
  errorRate: number; // 0.04..0.38
  shotAccuracy: number; // 0..1
  aggression: number; // 0..1
}

export function getDifficultyProfile(level: DifficultyLevel | string): DifficultyProfile {
  switch (level) {
    case 'beginner':
    case 'rookie':
      return {
        tier: 'beginner',
        label: 'Beginner',
        speedMult: 0.62,
        reactionDelay: 0.55,
        errorRate: 0.36,
        shotAccuracy: 0.52,
        aggression: 0.3,
      };
    case 'amateur':
      return {
        tier: 'amateur',
        label: 'Amateur',
        speedMult: 0.78,
        reactionDelay: 0.34,
        errorRate: 0.22,
        shotAccuracy: 0.68,
        aggression: 0.52,
      };
    case 'worldClass':
    case 'champion':
      return {
        tier: 'worldClass',
        label: 'World Class',
        speedMult: 1.02,
        reactionDelay: 0.1,
        errorRate: 0.06,
        shotAccuracy: 0.9,
        aggression: 0.88,
      };
    case 'professional':
    case 'pro':
    default:
      return {
        tier: 'professional',
        label: 'Professional',
        speedMult: 0.9,
        reactionDelay: 0.2,
        errorRate: 0.13,
        shotAccuracy: 0.8,
        aggression: 0.7,
      };
  }
}

export interface MatchStatRow {
  label: string;
  you: string;
  opp: string;
}

export interface MatchCompleteEvent {
  sport: SportId;
  won: boolean;
  playerScore: string;
  opponentScore: string;
  opponentName: string;
  xpEarned: number;
  coinsEarned: number;
}

export interface AabbCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  walkableTop: boolean;
}

export interface PrototypeTelemetry {
  fps: number;
  x: number;
  y: number;
  z: number;
  speed: number;
  grounded: boolean;
  movementState: KaiLocomotionState;
  cameraYawDeg: number;
  cameraPitchDeg: number;
  collidingWith: string | null;
  rendererBackend: 'GPU WebGL2' | 'Software WebGL';
}

export type KaiLocomotionState =
  | 'IDLE'
  | 'WALK'
  | 'JOG'
  | 'SPRINT'
  | 'JUMP'
  | 'FALL'
  | 'LAND';

export interface InputState {
  keys: Record<string, boolean>;
  joystickX: number;
  joystickY: number;
  jumpQueued: boolean;
  actionDown: boolean;
  actionPressed: boolean;
  actionReleased: boolean;
  secondaryPressed: boolean;
  tertiaryPressed: boolean;
  quaternaryPressed: boolean;
  quinaryPressed: boolean;
  sprintDown: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  zoomDelta: number;
}

export interface SportButtonDef {
  id: 'primary' | 'secondary' | 'tertiary' | 'quaternary' | 'quinary';
  label: string;
  subLabel?: string;
  hotkey: string;
  tone: 'amber' | 'sky' | 'emerald' | 'rose';
  holdable?: boolean;
}

export interface SportHudState {
  sport: SportId;
  primaryLabel: string;
  primaryScore: string;
  secondaryLabel: string;
  secondaryScore: string;
  metaLabel: string;
  metaValue: string;
  statusTag?: string | null;
  callout: string | null;
  calloutTone: 'gold' | 'green' | 'sky' | 'red';
  actionLabel: string;
  buttons: SportButtonDef[];
  hint: string;
  powerCharge: number | null; // 0..1 when charging
  sweetSpot?: [number, number] | null; // min..max sweet spot on power bar
  streak: number;
  roundOver?: boolean;
  matchClock?: string;
  periodLabel?: string;
  winner?: 'you' | 'opp' | 'draw' | null;
  matchStats?: MatchStatRow[];
}

export interface SportGameModule {
  id: SportId;
  group: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    input: InputState,
    camera: THREE.PerspectiveCamera,
    isSoftwareGl: boolean,
  ) => SportHudState;
  reset: () => void;
  setTimeOfDay?: (preset: TimeOfDayPreset) => void;
  setDifficulty?: (difficulty: DifficultyLevel) => void;
  setMatchMode?: (modeId: string, config?: { targetScore?: number; durationSec?: number; division?: string }) => void;
  setPlayerStyle?: (style: {
    jerseyColor: string;
    accentColor: string;
    shortsColor: string;
    shoeColor: string;
    skinColor: string;
    hairColor: string;
    jerseyNumber: string;
    hairstyle?: 'short' | 'fade' | 'curly' | 'ponytail' | 'buzz' | 'long';
    hasHeadband: boolean;
    hasWristbands: boolean;
    hasSunglasses: boolean;
    hasWatch: boolean;
    racketAccent: string;
    gloveColor: string;
    heightScale: number;
    dominantHand: 'right' | 'left';
  }) => void;
  dispose: () => void;
}
