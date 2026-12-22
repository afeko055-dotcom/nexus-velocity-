import type * as THREE from 'three';

export type TimeOfDayPreset = 'golden' | 'day' | 'night';

export type SportId = 'tennis' | 'soccer' | 'basketball' | 'badminton' | 'volleyball' | 'golf';

export type DifficultyLevel = 'rookie' | 'pro' | 'champion';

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
