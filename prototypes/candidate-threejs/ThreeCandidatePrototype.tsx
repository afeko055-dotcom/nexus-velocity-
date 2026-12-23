import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Coins,
  Globe,
  HelpCircle,
  Home,
  LayoutGrid,
  Moon,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Sliders,
  Smartphone,
  Sun,
  Sunrise,
  Trophy,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { nexusAudio } from './audio';
import { createBadmintonGame } from './sports/badmintonGame';
import { createBasketballGame } from './sports/basketballGame';
import { createGolfGame } from './sports/golfGame';
import { createSoccerGame } from './sports/soccerGame';
import { createTennisGame } from './sports/tennisGame';
import { createVolleyballGame } from './sports/volleyballGame';
import { createSquashGame } from './sports/squashGame';
import { createTableTennisGame } from './sports/tableTennisGame';
import {
  AI_OPPONENT_NAMES,
  applyEquippedItemToAppearance,
  createDefaultProfile,
  PlayerCareerData,
  StoreItem,
} from './sportsCatalog';
import { AFK_TIMEOUT_MS, driveAfkAutopilot } from './afkAutopilot';
import { CoachAssistant } from './CoachAssistant';
import { HomeScreen } from './HomeScreen';
import { LaunchScreen } from './LaunchScreen';
import { HubTab, PlatformHubModal } from './PlatformHubModal';
import { SignInScreen } from './SignInScreen';
import { DrawerTab, SportsHubDrawers } from './SportsHubDrawers';
import { UsernameModal } from './UsernameModal';
import { createSportsTextures } from './sportsTextures';
import { createSharedStadiumEnvironment, STADIUM_PRESETS, StadiumLightingConfig } from './sportsWorld';
import {
  DifficultyLevel,
  GraphicsQuality,
  InputState,
  SportButtonDef,
  SportGameModule,
  SportHudState,
  SportId,
  TimeOfDayPreset,
} from './types';
import { appleProvider, auth, googleProvider, testConnection } from '../../src/firebase/config';
import {
  createMultiplayerRoom,
  createTournament,
  getSavedAccountUsername,
  InventoryRecord,
  joinRoomByCodeOrId,
  LeaderboardRecord,
  listOpenMultiplayerRooms,
  loadLeaderboard,
  loadMatchHistory,
  loadOrCreatePlayerProfile,
  loadPlayerInventory,
  loadTournamentEntries,
  loadTournaments,
  MatchResultRecord,
  MultiplayerRoomRecord,
  purchaseInventoryItem,
  pushRoomShotEvent,
  registerForTournament,
  savePlayerProfile,
  saveUsernameToAccountProfile,
  subscribeToRoom,
  TournamentEntryRecord,
  TournamentRecord,
  validateUsernameFormat,
} from '../../src/firebase/service';

const SPORTS_LIST: Array<{ id: SportId; label: string; badge: string; desc: string }> = [
  { id: 'soccer', label: 'Football', badge: '11v11', desc: 'Full-pitch match, offside, cards, corners & stats' },
  { id: 'basketball', label: 'Basketball', badge: '5v5', desc: 'Full-court 4 quarters, shot clock, fouls & overtime' },
  { id: 'tennis', label: 'Tennis', badge: 'Singles', desc: 'Official serving, Love-15-30-40, deuce, lets & tie-breaks' },
  { id: 'squash', label: 'Squash', badge: 'Enclosed', desc: 'Pro glass court, tin/out lines, boasts, drops & lets' },
  { id: 'table_tennis', label: 'Table Tennis', badge: 'ITTF', desc: 'Own-side serve bounce, net lets, spin & 2-pt rotation' },
  { id: 'badminton', label: 'Badminton', badge: '21-pt', desc: 'Aerodynamic shuttlecock drag, clears, smashes & drops' },
  { id: 'volleyball', label: 'Volleyball', badge: '2v2', desc: '3-touch rallies, spikes, blocks, digs & rotation' },
  { id: 'golf', label: 'Golf', badge: 'Course', desc: 'Wind physics, club selection, loft & putting' },
];

const INITIAL_HUD: SportHudState = {
  sport: 'soccer',
  primaryLabel: 'HOME',
  primaryScore: '0',
  secondaryLabel: 'AWAY',
  secondaryScore: '0',
  metaLabel: '1H',
  metaValue: '00:00',
  statusTag: '11v11 • FWD • Diff: Professional',
  callout: '1ST HALF KICK-OFF! 11v11 MATCH',
  calloutTone: 'sky',
  actionLabel: 'SHOOT',
  buttons: [
    { id: 'primary', label: 'SHOOT', subLabel: 'Power', hotkey: 'Space', tone: 'amber', holdable: true },
    { id: 'secondary', label: 'PASS', subLabel: 'Short', hotkey: 'E', tone: 'emerald' },
    { id: 'tertiary', label: 'THROUGH', subLabel: 'Lead', hotkey: 'F', tone: 'sky' },
    { id: 'quinary', label: 'SWITCH', subLabel: 'Player', hotkey: 'Q', tone: 'rose' },
  ],
  hint: 'Move: WASD / Stick  •  Sprint: Shift  •  SHOOT/TACKLE: Space  •  PASS: E  •  THROUGH: F  •  SLIDE: C  •  SWITCH: Q',
  powerCharge: null,
  sweetSpot: [0.58, 0.86],
  streak: 0,
};

function buttonToneClass(tone: SportButtonDef['tone'], active: boolean): string {
  if (active) return 'scale-95 border-white bg-emerald-400 text-slate-950';
  if (tone === 'amber') return 'border-amber-300 bg-slate-950/92 text-amber-200 hover:bg-slate-900';
  if (tone === 'emerald') return 'border-emerald-300 bg-slate-950/92 text-emerald-200 hover:bg-slate-900';
  if (tone === 'sky') return 'border-sky-300 bg-slate-950/92 text-sky-200 hover:bg-slate-900';
  return 'border-rose-300 bg-slate-950/92 text-rose-200 hover:bg-slate-900';
}

const SportsGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSaturation: { value: 1.12 },
    uContrast: { value: 1.05 },
    uWarmth: { value: new THREE.Vector3(1.03, 1.0, 0.96) },
    uVignette: { value: 0.2 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uSaturation;
    uniform float uContrast;
    uniform vec3 uWarmth;
    uniform float uVignette;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb * uWarmth;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col = (col - 0.5) * uContrast + 0.5;
      float vig = 1.0 - smoothstep(0.35, 0.9, length(vUv - 0.5) * 1.12) * uVignette;
      gl_FragColor = vec4(clamp(col * vig, 0.0, 1.0), tex.a);
    }
  `,
};

function bakeSkyEnv(pmrem: THREE.PMREMGenerator, cfg: StadiumLightingConfig): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(20, 20, 14);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      topColor: { value: new THREE.Color(cfg.topColor) },
      midColor: { value: new THREE.Color(cfg.midColor) },
      horizonColor: { value: new THREE.Color(cfg.horizonColor) },
      groundColor: { value: new THREE.Color(cfg.hemiGround) },
      sunGlowColor: { value: new THREE.Color(cfg.sunGlowColor) },
      sunDir: { value: cfg.sunDir.clone() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 groundColor;
      uniform vec3 sunGlowColor;
      uniform vec3 sunDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = d.y >= 0.0
          ? mix(mix(horizonColor, midColor, smoothstep(0.0, 0.35, d.y)), topColor, smoothstep(0.28, 0.9, d.y)) + sunGlowColor * pow(max(dot(d, normalize(sunDir)), 0.0), 12.0)
          : mix(horizonColor * 0.72, groundColor * 0.65, smoothstep(0.0, -0.45, d.y));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  envScene.add(mesh);
  const rt = pmrem.fromScene(envScene, 0.04);
  geo.dispose();
  mat.dispose();
  return rt;
}

const LOCAL_PROFILE_KEY = 'umsw_local_profile_v1';
const LOCAL_INV_KEY = 'umsw_local_inventory_v1';

export function ThreeCandidatePrototype() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const joyPadRef = useRef<HTMLDivElement | null>(null);

  const inputRef = useRef<InputState>({
    keys: {},
    joystickX: 0,
    joystickY: 0,
    jumpQueued: false,
    actionDown: false,
    actionPressed: false,
    actionReleased: false,
    secondaryPressed: false,
    tertiaryPressed: false,
    quaternaryPressed: false,
    quinaryPressed: false,
    sprintDown: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
    zoomDelta: 0,
  });

  const gamesRef = useRef<Record<SportId, SportGameModule> | null>(null);
  const switchSportRef = useRef<((sport: SportId) => void) | null>(null);
  const resetFnRef = useRef<(() => void) | null>(null);
  const setTodFnRef = useRef<((preset: TimeOfDayPreset) => void) | null>(null);
  const setQualityFnRef = useRef<((q: GraphicsQuality) => void) | null>(null);
  const pausedRef = useRef(false);
  const activeJoyPointerId = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const [activeSport, setActiveSport] = useState<SportId>('soccer');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayPreset>('day');
  const [hud, setHud] = useState<SportHudState>(INITIAL_HUD);
  const [fps, setFps] = useState(0);
  const [backend, setBackend] = useState<'GPU WebGL2' | 'Software WebGL'>('GPU WebGL2');
  const [muted, setMuted] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [actionBtnDown, setActionBtnDown] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [dismissRotatePrompt, setDismissRotatePrompt] = useState(false);

  // Pause -> Sports Selection -> Pre-Match Setup & Main Platform Hub flow
  const [pauseMenuOpen, setPauseMenuOpen] = useState(false);
  const [sportPickerOpen, setSportPickerOpen] = useState(false);
  const [setupSport, setSetupSport] = useState<SportId | null>(null);
  const [selectedOpponent, setSelectedOpponent] = useState<string>(AI_OPPONENT_NAMES.soccer[0]);
  const [hubOpen, setHubOpen] = useState(false);
  const [hubInitialTab, setHubInitialTab] = useState<HubTab>('sports');

  // Drawers & persistent player / store / tournament / multiplayer state
  const [openDrawer, setOpenDrawer] = useState<DrawerTab>(null);
  const [showLaunchScreen, setShowLaunchScreen] = useState(true);
  const [showHomeScreen, setShowHomeScreen] = useState(true);
  const [showSignInScreen, setShowSignInScreen] = useState(false);
  const [showUsernameModal, setShowUsernameModal] = useState(false);
  const [usernameModalRequired, setUsernameModalRequired] = useState(false);
  const [usernameModalReason, setUsernameModalReason] = useState<string | null>(null);
  const [coachOpen, setCoachOpen] = useState(false);
  const [afkAiActive, setAfkAiActive] = useState(false);
  const afkAiActiveRef = useRef(false);
  const lastActivityRef = useRef<number>(performance.now());
  const roundOverRef = useRef(false);
  const [camMenuOpen, setCamMenuOpen] = useState(false);
  const [camSettings, setCamSettings] = useState<{
    preset: 'default' | 'broadcast' | 'close' | 'high' | 'behind' | 'side';
    zoom: number;
    heightOffset: number;
    yawDeg: number;
    fov: number;
  }>({
    preset: 'default',
    zoom: 1.0,
    heightOffset: 0,
    yawDeg: 0,
    fov: 52,
  });
  const camSettingsRef = useRef(camSettings);
  const [username, setUsername] = useState<string | null>(null);
  const [deviceToken] = useState<string>(() => {
    try {
      const existing = localStorage.getItem('umsw_device_id_v1');
      if (existing) return existing;
      const created = `dev_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem('umsw_device_id_v1', created);
      return created;
    } catch {
      return 'dev_local';
    }
  });
  const pendingAfterUsernameRef = useRef<(() => void) | null>(null);
  const authSeqRef = useRef(0);
  const handlingPopupSignInRef = useRef(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const pendingMultiplayerRef = useRef(false);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<PlayerCareerData>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
      if (raw) return { ...createDefaultProfile(), ...JSON.parse(raw) };
    } catch {}
    return createDefaultProfile();
  });
  const [inventory, setInventory] = useState<InventoryRecord[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_INV_KEY);
      if (raw) return JSON.parse(raw) as InventoryRecord[];
    } catch {}
    return [];
  });
  const [tournaments, setTournaments] = useState<TournamentRecord[]>([]);
  const [tournamentEntries, setTournamentEntries] = useState<Record<string, TournamentEntryRecord[]>>({});
  const [openRooms, setOpenRooms] = useState<MultiplayerRoomRecord[]>([]);
  const [activeRoom, setActiveRoom] = useState<MultiplayerRoomRecord | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRecord[]>([]);
  const [matchHistory, setMatchHistory] = useState<MatchResultRecord[]>([]);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('professional');
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() => {
    try {
      const saved = localStorage.getItem('umsw_graphics_q_v1') as GraphicsQuality | null;
      if (saved === 'low' || saved === 'medium' || saved === 'high' || saved === 'ultra') return saved;
    } catch {}
    return 'medium'; // Free Fire-style crisp, locked high FPS by default
  });
  const [fpsMode, setFpsMode] = useState<'normal' | 'high' | 'max'>(() => {
    try {
      const saved = localStorage.getItem('umsw_fps_mode_v1');
      if (saved === 'normal' || saved === 'high' || saved === 'max') return saved;
    } catch {}
    return 'high';
  });
  const [frameMs, setFrameMs] = useState(0);
  const fpsModeRef = useRef<'normal' | 'high' | 'max'>(fpsMode);
  const [touchSensitivity, setTouchSensitivity] = useState(1.0);
  const [layoutPreset, setLayoutPreset] = useState<'standard' | 'compact' | 'lefty'>('standard');

  const flashMsg = useCallback((msg: string) => {
    setBusyMsg(msg);
    window.setTimeout(() => setBusyMsg((prev) => (prev === msg ? null : prev)), 2600);
  }, []);

  // Push live athlete customization / equipped items onto all 3D sports modules
  const applyStyleToAllSports = useCallback((p: PlayerCareerData) => {
    const games = gamesRef.current;
    if (!games) return;
    const style = {
      jerseyColor: p.appearance.jerseyColor,
      accentColor: p.appearance.accentColor,
      shortsColor: p.appearance.shortsColor,
      shoeColor: p.appearance.shoeColor,
      skinColor: p.appearance.skinHex,
      hairColor: p.appearance.hairHex,
      jerseyNumber: p.appearance.jerseyNumber,
      hairstyle: p.appearance.hairstyle,
      hasHeadband: p.appearance.hasHeadband,
      hasWristbands: p.appearance.hasWristbands,
      hasSunglasses: p.appearance.hasSunglasses,
      hasWatch: p.appearance.hasWatch,
      racketAccent: p.appearance.racketAccent,
      gloveColor: p.appearance.gloveColor,
      heightScale: p.appearance.heightScale,
      dominantHand: p.dominantHand,
    };
    (Object.keys(games) as SportId[]).forEach((id) => {
      games[id].setPlayerStyle?.(style);
    });
  }, []);

  useEffect(() => {
    applyStyleToAllSports(profile);
  }, [applyStyleToAllSports, profile]);

  useEffect(() => {
    const games = gamesRef.current;
    if (!games) return;
    (Object.keys(games) as SportId[]).forEach((id) => {
      games[id].setDifficulty?.(difficulty);
    });
  }, [difficulty]);

  useEffect(() => {
    setQualityFnRef.current?.(graphicsQuality);
    try {
      localStorage.setItem('umsw_graphics_q_v1', graphicsQuality);
    } catch {}
  }, [graphicsQuality]);

  useEffect(() => {
    fpsModeRef.current = fpsMode;
    try {
      localStorage.setItem('umsw_fps_mode_v1', fpsMode);
    } catch {}
  }, [fpsMode]);

  useEffect(() => {
    camSettingsRef.current = camSettings;
  }, [camSettings]);

  useEffect(() => {
    const isPaused =
      showLaunchScreen ||
      showHomeScreen ||
      showSignInScreen ||
      showUsernameModal ||
      pauseMenuOpen ||
      sportPickerOpen ||
      setupSport !== null ||
      Boolean(openDrawer) ||
      hubOpen;
    pausedRef.current = isPaused;
    if (!isPaused) {
      lastActivityRef.current = performance.now();
    } else if (afkAiActiveRef.current) {
      afkAiActiveRef.current = false;
      setAfkAiActive(false);
    }
  }, [
    hubOpen,
    openDrawer,
    pauseMenuOpen,
    setupSport,
    showHomeScreen,
    showLaunchScreen,
    showSignInScreen,
    showUsernameModal,
    sportPickerOpen,
  ]);

  // Startup connection check & Auth state listener
  useEffect(() => {
    // Clear legacy global username key so usernames stay strictly bound to each account
    try {
      localStorage.removeItem('umsw_username_v1');
    } catch {}
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      const seq = ++authSeqRef.current;
      if (user) {
        setUserEmail(user.email || user.displayName || 'Player');
        // Clear previous account's username immediately while loading this account's data
        setUsername(getSavedAccountUsername(user.uid));
        if (handlingPopupSignInRef.current) {
          return;
        }
        try {
          const loaded = await loadOrCreatePlayerProfile(user.uid, user.displayName || 'Pro Athlete');
          if (seq !== authSeqRef.current) return;
          const cloudValid =
            typeof loaded.username === 'string' && validateUsernameFormat(loaded.username).valid
              ? validateUsernameFormat(loaded.username).clean
              : null;
          const resolvedUsername = cloudValid ?? getSavedAccountUsername(user.uid);
          if (resolvedUsername && !cloudValid) {
            void saveUsernameToAccountProfile(user.uid, resolvedUsername);
          }
          setProfile(resolvedUsername ? { ...loaded, username: resolvedUsername, displayName: resolvedUsername } : loaded);
          setUsername(resolvedUsername);
          const inv = await loadPlayerInventory(user.uid);
          if (seq !== authSeqRef.current) return;
          setInventory(inv);
          // If this verified account has no username yet (and popup handler isn't already prompting), pop up Username modal
          if (!resolvedUsername && !handlingPopupSignInRef.current) {
            setUsernameModalRequired(true);
            setUsernameModalReason(
              `Signed in as ${user.email || user.displayName || 'verified account'}. Choose a unique username for this account.`,
            );
            setShowUsernameModal(true);
          }
        } catch {
          if (seq !== authSeqRef.current) return;
          const fallbackUsername = getSavedAccountUsername(user.uid);
          setUsername(fallbackUsername);
          if (!fallbackUsername && !handlingPopupSignInRef.current) {
            setUsernameModalRequired(true);
            setUsernameModalReason(
              `Signed in as ${user.email || user.displayName || 'verified account'}. Choose a unique username for this account.`,
            );
            setShowUsernameModal(true);
          }
          flashMsg('Cloud profile sync unavailable — using local save.');
        }
      } else {
        setUserEmail(null);
        setUsername(null);
        setProfile(createDefaultProfile());
        setInventory([]);
        setActiveRoom(null);
        setOpenDrawer((prev) => (prev === 'multiplayer' ? null : prev));
        setShowUsernameModal(false);
        setUsernameModalRequired(false);
        setUsernameModalReason(null);
        pendingAfterUsernameRef.current = null;
      }
    });
    return unsub;
  }, [flashMsg]);

  // Subscribe to live multiplayer room updates
  const activeRoomId = activeRoom?.id;
  useEffect(() => {
    if (!activeRoomId) return;
    const unsub = subscribeToRoom(activeRoomId, (updated) => {
      if (updated) setActiveRoom(updated);
    });
    return unsub;
  }, [activeRoomId]);

  const handleUpdateProfile = useCallback(
    (next: PlayerCareerData) => {
      setProfile(next);
      try {
        localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(next));
      } catch {}
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (auth.currentUser) {
        saveTimerRef.current = window.setTimeout(() => {
          void savePlayerProfile(next).catch(() => {});
        }, 900);
      }
    },
    [],
  );

  const promptMultiplayerSignIn = useCallback(() => {
    pendingMultiplayerRef.current = true;
    setOpenDrawer(null);
    setHubOpen(false);
    setAuthError(null);
    setShowSignInScreen(true);
  }, []);

  const handleSignInError = useCallback(
    (err: unknown, providerName: 'Google' | 'Apple') => {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code?: unknown }).code) : '';
      let msg = `${providerName} sign-in was cancelled or blocked by popup policy. Please try again.`;
      if (code === 'auth/operation-not-allowed') {
        msg = `${providerName} Sign-In is not enabled yet in Firebase Console (Authentication → Sign-in method → ${providerName}). Please use Google Sign-In or enable ${providerName} first.`;
      } else if (code === 'auth/account-exists-with-different-credential') {
        msg = 'An account already exists with this email using a different sign-in provider.';
      } else if (code === 'auth/popup-blocked') {
        msg = 'Browser blocked the sign-in popup. Allow popups for this site and try again.';
      }
      setAuthError(msg);
      flashMsg(msg);
    },
    [flashMsg],
  );

  const completeVerifiedSignIn = useCallback(
    async (providerName: 'Google' | 'Apple', user: { uid: string; email: string | null; displayName: string | null }) => {
      setShowSignInScreen(false);
      setUserEmail(user.email || user.displayName || 'Player');
      const wantsMultiplayer = pendingMultiplayerRef.current;
      pendingMultiplayerRef.current = false;

      let resolvedUsername = getSavedAccountUsername(user.uid);
      try {
        const loaded = await loadOrCreatePlayerProfile(user.uid, user.displayName || 'Pro Athlete');
        const cloudValid =
          typeof loaded.username === 'string' && validateUsernameFormat(loaded.username).valid
            ? validateUsernameFormat(loaded.username).clean
            : null;
        resolvedUsername = cloudValid ?? getSavedAccountUsername(user.uid);
        if (resolvedUsername && !cloudValid) {
          void saveUsernameToAccountProfile(user.uid, resolvedUsername);
        }
        setProfile(resolvedUsername ? { ...loaded, username: resolvedUsername, displayName: resolvedUsername } : loaded);
        const inv = await loadPlayerInventory(user.uid);
        if (auth.currentUser?.uid === user.uid) {
          setInventory(inv);
        }
      } catch {
        // Keep per-account local backup lookup if cloud load fails
      }

      setUsername(resolvedUsername);
      if (!resolvedUsername) {
        if (wantsMultiplayer) {
          pendingAfterUsernameRef.current = () => {
            setShowHomeScreen(false);
            setOpenDrawer('multiplayer');
          };
        } else {
          pendingAfterUsernameRef.current = null;
        }
        setUsernameModalRequired(true);
        setUsernameModalReason(
          `${providerName} account verified (${user.email || user.displayName || 'Account'}). Enter a unique username to link to this account.`,
        );
        setShowUsernameModal(true);
        flashMsg(`${providerName} account verified! Please choose your username.`);
      } else {
        setShowUsernameModal(false);
        setUsernameModalRequired(false);
        setUsernameModalReason(null);
        flashMsg(`Welcome back, @${resolvedUsername}!`);
        if (wantsMultiplayer) {
          setShowHomeScreen(false);
          setOpenDrawer('multiplayer');
        }
      }
    },
    [flashMsg],
  );

  const handleSignIn = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    handlingPopupSignInRef.current = true;
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await completeVerifiedSignIn('Google', cred.user);
    } catch (err) {
      handleSignInError(err, 'Google');
    } finally {
      handlingPopupSignInRef.current = false;
      setAuthBusy(false);
    }
  }, [completeVerifiedSignIn, handleSignInError]);

  const handleSignInApple = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    handlingPopupSignInRef.current = true;
    try {
      const cred = await signInWithPopup(auth, appleProvider);
      await completeVerifiedSignIn('Apple', cred.user);
    } catch (err) {
      handleSignInError(err, 'Apple');
    } finally {
      handlingPopupSignInRef.current = false;
      setAuthBusy(false);
    }
  }, [completeVerifiedSignIn, handleSignInError]);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    try {
      localStorage.removeItem('umsw_username_v1');
    } catch {}
    setUsername(null);
    setUserEmail(null);
    setProfile(createDefaultProfile());
    setInventory([]);
    setActiveRoom(null);
    setOpenDrawer((prev) => (prev === 'multiplayer' ? null : prev));
    setShowUsernameModal(false);
    setUsernameModalRequired(false);
    setUsernameModalReason(null);
    pendingAfterUsernameRef.current = null;
    pendingMultiplayerRef.current = false;
    flashMsg('Signed out.');
  }, [flashMsg]);

  const handlePurchaseItem = useCallback(
    async (item: StoreItem, color: string) => {
      if (profile.coins < item.price) {
        flashMsg('Not enough coins.');
        return;
      }
      try {
        let updatedProfile = { ...profile, coins: profile.coins - item.price };
        if (auth.currentUser) {
          updatedProfile = await purchaseInventoryItem(profile, item.id, color);
        }
        const nextInv = [...inventory.filter((i) => i.itemId !== item.id), { itemId: item.id, selectedColor: color }];
        setInventory(nextInv);
        try {
          localStorage.setItem(LOCAL_INV_KEY, JSON.stringify(nextInv));
        } catch {}
        handleUpdateProfile({
          ...updatedProfile,
          equipped: { ...updatedProfile.equipped, [item.slot]: item.id },
          appearance: applyEquippedItemToAppearance(updatedProfile.appearance, item, color),
        });
        flashMsg(`Purchased & equipped ${item.name}!`);
      } catch (err) {
        flashMsg(err instanceof Error ? err.message : 'Purchase failed.');
      }
    },
    [flashMsg, handleUpdateProfile, inventory, profile],
  );

  const handleEquipItem = useCallback(
    (item: StoreItem, color: string) => {
      handleUpdateProfile({
        ...profile,
        equipped: { ...profile.equipped, [item.slot]: item.id },
        appearance: applyEquippedItemToAppearance(profile.appearance, item, color),
      });
      flashMsg(`Equipped ${item.name}!`);
    },
    [flashMsg, handleUpdateProfile, profile],
  );

  const handleRefreshTournaments = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const list = await loadTournaments();
      setTournaments(list);
    } catch {
      flashMsg('Could not load tournaments.');
    }
  }, [flashMsg]);

  const handleRefreshOnline = useCallback(async () => {
    try {
      const lb = await loadLeaderboard();
      setLeaderboard(lb);
      if (auth.currentUser) {
        const [rooms, hist] = await Promise.all([
          listOpenMultiplayerRooms(),
          loadMatchHistory(auth.currentUser.uid),
        ]);
        setOpenRooms(rooms);
        setMatchHistory(hist);
      }
    } catch {
      flashMsg('Could not refresh online data.');
    }
  }, [flashMsg]);

  const openDrawerTab = useCallback(
    (tab: DrawerTab) => {
      if (tab === 'multiplayer' && !auth.currentUser) {
        promptMultiplayerSignIn();
        return;
      }
      setOpenDrawer((prev) => {
        const next = prev === tab ? null : tab;
        if (next === 'tournaments') void handleRefreshTournaments();
        if (next === 'multiplayer') void handleRefreshOnline();
        return next;
      });
    },
    [handleRefreshOnline, handleRefreshTournaments, promptMultiplayerSignIn],
  );

  const updateJoystickVisual = useCallback((nx: number, ny: number) => {
    const knob = knobRef.current;
    if (!knob) return;
    knob.style.transform = `translate3d(${nx * 34}px, ${ny * 34}px, 0)`;
  }, []);

  const handleSelectSport = useCallback((sport: SportId) => {
    // Only allow switching via pause menu -> sport picker -> setup flow
    setPauseMenuOpen(false);
    setSportPickerOpen(false);
    setSelectedOpponent(AI_OPPONENT_NAMES[sport][0]);
    setSetupSport(sport);
  }, []);

  const handleConfirmStartSport = useCallback(() => {
    if (!setupSport) return;
    setActiveSport(setupSport);
    switchSportRef.current?.(setupSport);
    setSetupSport(null);
    setPauseMenuOpen(false);
    setSportPickerOpen(false);
    pausedRef.current = false;
  }, [setupSport]);

  const handleOpenHub = useCallback((initial: HubTab = 'sports') => {
    setOpenDrawer(null);
    setPauseMenuOpen(false);
    setSportPickerOpen(false);
    setSetupSport(null);
    setHubInitialTab(initial);
    setHubOpen(true);
  }, []);

  const handleLaunchSportMode = useCallback(
    (
      sport: SportId,
      modeId: string,
      config?: { targetScore?: number; durationSec?: number; division?: string; opponentName?: string },
    ) => {
      if (config?.opponentName) setSelectedOpponent(config.opponentName);
      setActiveSport(sport);
      switchSportRef.current?.(sport);
      gamesRef.current?.[sport]?.setMatchMode?.(modeId, {
        targetScore: config?.targetScore,
        durationSec: config?.durationSec,
        division: config?.division,
      });
      setHubOpen(false);
      setSetupSport(null);
      setPauseMenuOpen(false);
      setSportPickerOpen(false);
      pausedRef.current = false;
      flashMsg(`${sport === 'soccer' ? 'Football' : sport.toUpperCase()} • ${modeId.replace(/_/g, ' ').toUpperCase()}`);
    },
    [flashMsg],
  );

  const handleSpendCoins = useCallback(
    (amount: number, reason: string): boolean => {
      if (profile.coins < amount) return false;
      handleUpdateProfile({ ...profile, coins: profile.coins - amount });
      flashMsg(`Unlocked ${reason} (-${amount} coins)`);
      return true;
    },
    [flashMsg, handleUpdateProfile, profile],
  );

  const handleRewardCoins = useCallback(
    (amount: number) => {
      handleUpdateProfile({ ...profile, coins: profile.coins + amount });
      flashMsg(`+${amount} virtual coins earned!`);
    },
    [flashMsg, handleUpdateProfile, profile],
  );

  const handleOpenPause = useCallback(() => {
    setOpenDrawer(null);
    setSportPickerOpen(false);
    setHubOpen(false);
    setPauseMenuOpen(true);
  }, []);

  const handleTimeOfDay = useCallback((preset: TimeOfDayPreset) => {
    setTimeOfDay(preset);
    setTodFnRef.current?.(preset);
  }, []);

  const handleReset = useCallback(() => {
    const inp = inputRef.current;
    inp.actionDown = false;
    inp.actionPressed = false;
    inp.actionReleased = false;
    inp.secondaryPressed = false;
    inp.tertiaryPressed = false;
    inp.quaternaryPressed = false;
    inp.quinaryPressed = false;
    inp.jumpQueued = false;
    resetFnRef.current?.();
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialW = container.clientWidth || 800;
    const initialH = container.clientHeight || 500;

    // Create WebGLRenderer once with progressive fallbacks (no leaked probe WebGL context)
    let renderer: THREE.WebGLRenderer | null = null;
    const rendererAttempts: THREE.WebGLRendererParameters[] = [
      { antialias: true, powerPreference: 'default' },
      { antialias: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: false },
      { antialias: false, failIfMajorPerformanceCaveat: false },
    ];
    for (const opts of rendererAttempts) {
      try {
        renderer = new THREE.WebGLRenderer(opts);
        break;
      } catch {
        renderer = null;
      }
    }

    if (!renderer) {
      setBackend('Software WebGL');
      setWebglError('3D graphics could not start in this browser tab. Try reloading the page or enabling hardware acceleration. You can still use Home, Board Games, Sign In, and Coach AI.');
      return;
    }

    setWebglError(null);
    let isSoftwareGl = false;
    try {
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const unmasked = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '') : '';
      const str = unmasked || String(gl.getParameter(gl.RENDERER) ?? '');
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(str);
    } catch {}
    setBackend(isSoftwareGl ? 'Software WebGL' : 'GPU WebGL2');

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(initialW, initialH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = STADIUM_PRESETS.day.exposure;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const startCfg = STADIUM_PRESETS.day;
    scene.background = new THREE.Color(startCfg.fogColor);
    scene.fog = new THREE.FogExp2(startCfg.fogColor, startCfg.fogDensity);

    const pmrem = new THREE.PMREMGenerator(renderer);
    let envRT = bakeSkyEnv(pmrem, startCfg);
    scene.environment = envRT.texture;

    const camera = new THREE.PerspectiveCamera(56, initialW / Math.max(1, initialH), 0.1, 400);
    camera.position.set(0, 7.2, 19.6);
    camera.lookAt(0, 0.6, -2);

    const textures = createSportsTextures(renderer.capabilities.getMaxAnisotropy());
    const stadium = createSharedStadiumEnvironment(textures, isSoftwareGl);
    scene.add(stadium.group);

    // Mount all 6 realistic 3D sports arenas
    const games: Record<SportId, SportGameModule> = {
      tennis: createTennisGame(textures),
      soccer: createSoccerGame(textures),
      basketball: createBasketballGame(textures),
      badminton: createBadmintonGame(textures),
      volleyball: createVolleyballGame(textures),
      golf: createGolfGame(textures),
      squash: createSquashGame(textures),
      table_tennis: createTableTennisGame(textures),
    };
    gamesRef.current = games;
    (Object.keys(games) as SportId[]).forEach((id) => {
      games[id].group.visible = id === 'soccer';
      scene.add(games[id].group);
    });

    let currentSportId: SportId = 'soccer';

    switchSportRef.current = (sport: SportId) => {
      currentSportId = sport;
      (Object.keys(games) as SportId[]).forEach((id) => {
        games[id].group.visible = id === sport;
      });
      inputRef.current.actionDown = false;
      inputRef.current.actionPressed = false;
      inputRef.current.actionReleased = false;
      inputRef.current.secondaryPressed = false;
      inputRef.current.tertiaryPressed = false;
      inputRef.current.quaternaryPressed = false;
      inputRef.current.quinaryPressed = false;
      games[sport].reset();
    };

    resetFnRef.current = () => {
      games[currentSportId].reset();
    };

    let composer: EffectComposer | null = null;
    let renderPass: RenderPass | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let gradePass: ShaderPass | null = null;
    let outputPass: OutputPass | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(initialW, initialH);
      renderPass = new RenderPass(scene, camera);
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(initialW * 0.5)), Math.max(1, Math.floor(initialH * 0.5))),
        startCfg.bloomStrength,
        0.4,
        startCfg.bloomThreshold,
      );
      gradePass = new ShaderPass(SportsGradeShader);
      outputPass = new OutputPass();
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(gradePass);
      composer.addPass(outputPass);
      renderer.compile(scene, camera);
    }

    setTodFnRef.current = (preset: TimeOfDayPreset) => {
      const cfg = stadium.setTimeOfDay(preset);
      scene.background = new THREE.Color(cfg.fogColor);
      scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
      renderer.toneMappingExposure = cfg.exposure;
      if (bloomPass) {
        bloomPass.strength = cfg.bloomStrength;
        bloomPass.threshold = cfg.bloomThreshold;
      }
      if (gradePass) {
        const w = gradePass.uniforms.uWarmth.value as THREE.Vector3;
        if (preset === 'golden') w.set(1.04, 1.0, 0.94);
        else if (preset === 'day') w.set(1.0, 1.01, 1.0);
        else w.set(0.95, 0.98, 1.06);
      }
      const nextEnv = bakeSkyEnv(pmrem, cfg);
      scene.environment = nextEnv.texture;
      envRT.dispose();
      envRT = nextEnv;
    };

    let activeQuality: GraphicsQuality = graphicsQuality;
    setQualityFnRef.current = (q: GraphicsQuality) => {
      activeQuality = q;
      const dpr = window.devicePixelRatio || 1;
      const targetRatio = isSoftwareGl
        ? q === 'low'
          ? 0.75
          : 1
        : q === 'low'
          ? 0.75
          : q === 'medium'
            ? 1.0
            : q === 'high'
              ? Math.min(dpr, 1.35)
              : Math.min(dpr, 1.75);
      renderer.setPixelRatio(targetRatio);
      renderer.shadowMap.enabled = !isSoftwareGl && q !== 'low';
      renderer.shadowMap.type = q === 'ultra' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
      if (composer) composer.setPixelRatio(targetRatio);
      if (bloomPass) {
        bloomPass.enabled = !isSoftwareGl && q === 'ultra';
        bloomPass.strength = 0.28;
      }
      renderer.setSize(container.clientWidth || 800, container.clientHeight || 500);
      if (composer) composer.setSize(container.clientWidth || 800, container.clientHeight || 500);
    };
    setQualityFnRef.current(graphicsQuality);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === 'Escape' || (e.code === 'KeyP' && !e.repeat)) {
        e.preventDefault();
        setPauseMenuOpen((prev) => {
          const next = !prev;
          if (!next) setSportPickerOpen(false);
          return next;
        });
        return;
      }
      if (pausedRef.current) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      inputRef.current.keys[e.code] = true;
      inputRef.current.sprintDown = Boolean(
        inputRef.current.keys['ShiftLeft'] || inputRef.current.keys['ShiftRight'],
      );
      if (e.code === 'Space' && !e.repeat) {
        inputRef.current.actionDown = true;
        inputRef.current.actionPressed = true;
        setActionBtnDown(true);
      }
      if (e.code === 'KeyE' && !e.repeat) inputRef.current.secondaryPressed = true;
      if (e.code === 'KeyF' && !e.repeat) inputRef.current.tertiaryPressed = true;
      if (e.code === 'KeyC' && !e.repeat) inputRef.current.quaternaryPressed = true;
      if (e.code === 'KeyQ' && !e.repeat) inputRef.current.quinaryPressed = true;
      if (e.code === 'KeyR' && !e.repeat) handleReset();
      if (e.code === 'KeyH' && !e.repeat) setDockOpen((prev) => !prev);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      inputRef.current.keys[e.code] = false;
      inputRef.current.sprintDown = Boolean(
        inputRef.current.keys['ShiftLeft'] || inputRef.current.keys['ShiftRight'],
      );
      if (e.code === 'Space') {
        inputRef.current.actionDown = false;
        inputRef.current.actionReleased = true;
        setActionBtnDown(false);
      }
    };

    const onBlur = () => {
      inputRef.current.keys = {};
      inputRef.current.actionDown = false;
      inputRef.current.sprintDown = false;
      inputRef.current.joystickX = 0;
      inputRef.current.joystickY = 0;
      updateJoystickVisual(0, 0);
      setActionBtnDown(false);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);

    const markUserActive = () => {
      lastActivityRef.current = performance.now();
      if (afkAiActiveRef.current) {
        afkAiActiveRef.current = false;
        setAfkAiActive(false);
        inputRef.current.joystickX = 0;
        inputRef.current.joystickY = 0;
        inputRef.current.actionDown = false;
        inputRef.current.sprintDown = false;
      }
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('keydown', markUserActive, { passive: true });
    window.addEventListener('pointerdown', markUserActive, { passive: true });
    window.addEventListener('pointermove', markUserActive, { passive: true });
    window.addEventListener('touchstart', markUserActive, { passive: true });
    window.addEventListener('wheel', markUserActive, { passive: true });
    window.addEventListener('blur', onBlur);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) composer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const glCtx = renderer.getContext() as WebGL2RenderingContext;
    const canFence = typeof glCtx.fenceSync === 'function';
    let disposed = false;
    let rafId = 0;
    let timerId = 0;

    const afterDraw = (cb: () => void) => {
      const mode = fpsModeRef.current;
      if (mode === 'normal') {
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(cb);
        }, 28);
        return;
      }
      if (!isSoftwareGl || !canFence) {
        rafId = requestAnimationFrame(cb);
        return;
      }
      // Fast fence sync with tight 16ms cadence instead of 80ms throttle cap
      const sync = glCtx.fenceSync(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
      glCtx.flush();
      const started = performance.now();
      const poll = () => {
        if (disposed) {
          if (sync) glCtx.deleteSync(sync);
          return;
        }
        const status = sync ? glCtx.getSyncParameter(sync, glCtx.SYNC_STATUS) : glCtx.SIGNALED;
        if (status === glCtx.SIGNALED || performance.now() - started > 24) {
          if (sync) glCtx.deleteSync(sync);
          rafId = requestAnimationFrame(cb);
        } else {
          timerId = window.setTimeout(poll, 4);
        }
      };
      timerId = window.setTimeout(poll, 4);
    };

    let lastTime = performance.now();
    let elapsed = 0;
    let frames = 0;
    let fpsAccum = 0;
    let currentFps = 60;
    let currentFrameMs = 16.6;
    let hudAccum = 0;
    const baseCamPos = new THREE.Vector3();
    const baseCamQuat = new THREE.Quaternion();
    let hasBaseCam = false;
    let lastCamSport: SportId = currentSportId;
    const _camFwd = new THREE.Vector3();
    const _camPivot = new THREE.Vector3();
    const _camOff = new THREE.Vector3();
    const _camUp = new THREE.Vector3(0, 1, 0);

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = now - lastTime;
      const dt = Math.min(0.05, Math.max(0.001, rawDt / 1000));
      lastTime = now;
      elapsed += dt;

      frames += 1;
      fpsAccum += dt;
      if (fpsAccum >= 0.28) {
        currentFps = Math.max(1, Math.round(frames / fpsAccum));
        currentFrameMs = Math.round((fpsAccum / Math.max(1, frames)) * 10000) / 10;
        frames = 0;
        fpsAccum = 0;
      }

      if (!pausedRef.current) {
        // Trigger AI Autopilot after 1 minute (60s) of user inactivity during active match
        if (!roundOverRef.current && now - lastActivityRef.current >= AFK_TIMEOUT_MS) {
          if (!afkAiActiveRef.current) {
            afkAiActiveRef.current = true;
            setAfkAiActive(true);
          }
          driveAfkAutopilot(currentSportId, elapsed, inputRef.current);
        }

        if (lastCamSport !== currentSportId) {
          lastCamSport = currentSportId;
          hasBaseCam = false;
        }
        if (hasBaseCam) {
          camera.position.copy(baseCamPos);
          camera.quaternion.copy(baseCamQuat);
        }

        stadium.update(elapsed);
        const nextHud = games[currentSportId].update(dt, elapsed, inputRef.current, camera, isSoftwareGl);
        roundOverRef.current = Boolean(nextHud.roundOver);

        // Save the sport's true damped camera pose before applying non-destructive user adjustments
        baseCamPos.copy(camera.position);
        baseCamQuat.copy(camera.quaternion);
        hasBaseCam = true;

        // Apply live user camera adjustments cleanly on top of any sport's camera
        const cs = camSettingsRef.current;
        if (Math.abs(camera.fov - cs.fov) > 0.1) {
          camera.fov = cs.fov;
          camera.updateProjectionMatrix();
        }
        const hasCamOffset =
          cs.preset !== 'default' ||
          Math.abs(cs.zoom - 1) > 0.01 ||
          Math.abs(cs.heightOffset) > 0.05 ||
          Math.abs(cs.yawDeg) > 0.5;
        if (hasCamOffset) {
          _camFwd.set(0, 0, -1).applyQuaternion(baseCamQuat).normalize();
          _camPivot.copy(baseCamPos).addScaledVector(_camFwd, 14);
          _camOff.copy(baseCamPos).sub(_camPivot);

          if (Math.abs(cs.yawDeg) > 0.5) {
            _camOff.applyAxisAngle(_camUp, THREE.MathUtils.degToRad(cs.yawDeg));
          }
          _camOff.multiplyScalar(cs.zoom);
          _camOff.y += cs.heightOffset;
          camera.position.copy(_camPivot).add(_camOff);
          if (camera.position.y < 1.2) camera.position.y = 1.2;
          camera.lookAt(_camPivot);
        }

        // Clear single-frame edge triggers
        inputRef.current.actionPressed = false;
        inputRef.current.actionReleased = false;
        inputRef.current.secondaryPressed = false;
        inputRef.current.tertiaryPressed = false;
        inputRef.current.quaternaryPressed = false;
        inputRef.current.quinaryPressed = false;

        hudAccum += dt;
        if (hudAccum >= 0.08 || nextHud.powerCharge !== null) {
          hudAccum = 0;
          setHud(nextHud);
          setFps(currentFps);
          setFrameMs(currentFrameMs);
        }
      }

      // Single-pass direct rendering for Smooth/Standard/High FPS (Free Fire-style speed);
      // only Ultra runs full multi-pass post-processing bloom & color grade.
      if (composer && activeQuality === 'ultra' && !isSoftwareGl) composer.render();
      else renderer.render(scene, camera);

      afterDraw(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('keydown', markUserActive);
      window.removeEventListener('pointerdown', markUserActive);
      window.removeEventListener('pointermove', markUserActive);
      window.removeEventListener('touchstart', markUserActive);
      window.removeEventListener('wheel', markUserActive);
      window.removeEventListener('blur', onBlur);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      gamesRef.current = null;
      switchSportRef.current = null;
      resetFnRef.current = null;
      setTodFnRef.current = null;
      setQualityFnRef.current = null;
      renderPass?.dispose();
      bloomPass?.dispose();
      gradePass?.dispose();
      outputPass?.dispose();
      composer?.dispose();
      (Object.keys(games) as SportId[]).forEach((id) => games[id].dispose());
      stadium.dispose();
      textures.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [handleReset, updateJoystickVisual]);

  const updateJoystickFromPointer = (clientX: number, clientY: number) => {
    const pad = joyPadRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const maxR = rect.width * 0.36;
    let dx = clientX - (rect.left + rect.width / 2);
    let dy = clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    const nx = dx / maxR;
    const ny = dy / maxR;
    const s = touchSensitivity;
    inputRef.current.joystickX = Math.abs(nx) < 0.08 ? 0 : THREE.MathUtils.clamp(nx * s, -1, 1);
    inputRef.current.joystickY = Math.abs(ny) < 0.08 ? 0 : THREE.MathUtils.clamp(ny * s, -1, 1);
    updateJoystickVisual(nx, ny);
  };

  const handleActionDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (hud.roundOver) {
      handleReset();
      return;
    }
    inputRef.current.actionDown = true;
    inputRef.current.actionPressed = true;
    setActionBtnDown(true);
  };

  const handleActionUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (inputRef.current.actionDown) {
      inputRef.current.actionDown = false;
      inputRef.current.actionReleased = true;
    }
    setActionBtnDown(false);
  };

  const calloutClass =
    hud.calloutTone === 'gold'
      ? 'border-amber-300 bg-amber-950/92 text-amber-200'
      : hud.calloutTone === 'green'
        ? 'border-emerald-300 bg-emerald-950/92 text-emerald-200'
        : hud.calloutTone === 'red'
          ? 'border-rose-300 bg-rose-950/92 text-rose-200'
          : 'border-sky-300 bg-slate-950/92 text-sky-200';

  const isLefty = layoutPreset === 'lefty';
  const btnScale = layoutPreset === 'compact' ? 'scale-90' : '';

  return (
    <div
      className="relative w-full h-full select-none overflow-hidden bg-[#1d5494]"
      data-testid="three-prototype-viewport"
    >
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {webglError && (
        <div
          data-testid="webgl-fallback"
          className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/90 p-6 text-center"
        >
          <div className="max-w-md space-y-3 rounded-xl border border-amber-400/50 bg-slate-900 p-5 shadow-2xl">
            <h2 className="text-sm font-black text-amber-300">3D Graphics Unavailable</h2>
            <p className="text-xs leading-relaxed text-slate-300">{webglError}</p>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-black text-slate-950 hover:bg-emerald-400 cursor-pointer"
              >
                Reload Page
              </button>
              <button
                type="button"
                onClick={() => setShowHomeScreen(true)}
                className="rounded-lg border border-slate-600 bg-slate-800 px-3.5 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Back to Home
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top-Left Minimal Spec, Pause Trigger & Player Badge */}
      <div
        data-ui-control="true"
        className="pointer-events-auto absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5 rounded-md border border-slate-200/35 bg-slate-950/88 px-2 py-1 text-[11px] font-mono text-slate-200 shadow-lg"
      >
        <button
          type="button"
          data-testid="home-btn"
          onClick={() => {
            setOpenDrawer(null);
            setPauseMenuOpen(false);
            setHubOpen(false);
            setShowHomeScreen(true);
          }}
          className="flex items-center gap-1 rounded bg-sky-500 px-1.5 py-0.5 text-[10px] font-black text-slate-950 hover:bg-sky-400"
          title="Return to Home Screen"
        >
          <Home className="h-3 w-3" />
          <span className="hidden sm:inline">HOME</span>
        </button>
        <button
          type="button"
          data-testid="pause-btn"
          onClick={handleOpenPause}
          className="flex items-center gap-1 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 hover:bg-slate-700"
          title="Pause Match (Esc / P)"
        >
          <Pause className="h-3 w-3" />
          <span className="hidden sm:inline">PAUSE</span>
        </button>
        <button
          type="button"
          data-testid="hub-btn"
          onClick={() => handleOpenHub('sports')}
          className="flex items-center gap-1 rounded bg-amber-500/90 px-1.5 py-0.5 text-[10px] font-black text-slate-950 hover:bg-amber-400"
          title="Open Main Hub (Sports, Modes, Board Games, Tournaments, Social)"
        >
          <LayoutGrid className="h-3 w-3" />
          <span className="hidden sm:inline">HUB</span>
        </button>
        <button
          type="button"
          data-testid="camera-menu-btn"
          onClick={() => setCamMenuOpen((v) => !v)}
          className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-black cursor-pointer ${
            camMenuOpen ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-cyan-300 hover:bg-slate-700'
          }`}
          title="Adjust Camera Angle, Zoom & Height"
        >
          <Camera className="h-3 w-3" />
          <span className="hidden sm:inline">CAM</span>
        </button>
        <span className="font-semibold text-amber-300 tracking-wider uppercase">{activeSport === 'soccer' ? 'Football' : activeSport === 'table_tennis' ? 'Table Tennis' : activeSport}</span>
        <span
          data-testid="hud-fps"
          className={`tabular-nums font-bold px-1.5 py-0.5 rounded ${
            fps >= 50
              ? 'bg-emerald-950/90 text-emerald-300'
              : fps >= 30
                ? 'bg-amber-950/90 text-amber-300'
                : 'bg-rose-950/90 text-rose-300'
          }`}
        >
          {fps} FPS
          <span className="hidden xl:inline text-[9px] font-normal opacity-80 ml-1">{frameMs.toFixed(1)}ms</span>
        </span>
        <span className="hidden md:flex items-center gap-1 text-amber-200">
          <Coins className="h-3 w-3" />
          {profile.coins}
        </span>
        <span data-testid="hud-backend" className="hidden lg:inline text-[10px] text-slate-400">
          {backend}
        </span>
        <span data-testid="hud-pos" className="sr-only">0, 0, 0</span>
        <span data-testid="hud-speed" className="sr-only">0 m/s</span>
        <span data-testid="hud-cam" className="sr-only">0 / 0</span>
        <span data-testid="hud-collision" className="sr-only">Clear</span>
      </div>

      {/* Top-Center Broadcast Sports Scoreboard */}
      <div
        data-ui-control="true"
        className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-0 overflow-hidden rounded-md border border-slate-200/45 bg-slate-950/90 font-mono text-xs shadow-xl"
      >
        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-sky-900/90 text-white">
          <span className="text-[9px] font-semibold tracking-wider text-sky-200">{hud.primaryLabel}</span>
          <span className="text-sm sm:text-base font-black tabular-nums">{hud.primaryScore}</span>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-900/95 text-slate-100 border-x border-slate-700">
          <span className="text-[9px] font-semibold tracking-wider text-slate-400">{hud.secondaryLabel}</span>
          <span className="text-sm sm:text-base font-black tabular-nums">{hud.secondaryScore}</span>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-950 text-amber-300">
          <span className="rounded bg-emerald-500/20 px-1 py-0.5 text-[9px] font-bold tracking-wider text-emerald-300">{hud.metaLabel}</span>
          <span className="text-[11px] font-bold tabular-nums whitespace-nowrap">{hud.metaValue}</span>
        </div>
      </div>

      {/* Top-Right Direct In-Game Hub Buttons */}
      <div
        data-ui-control="true"
        className="pointer-events-auto absolute top-2.5 right-2.5 z-20 flex items-center gap-1"
      >
        {[
          { id: 'store' as DrawerTab, icon: ShoppingBag, label: 'Store', color: 'text-amber-300' },
          { id: 'studio' as DrawerTab, icon: User, label: 'Athlete', color: 'text-sky-300' },
          { id: 'tournaments' as DrawerTab, icon: Trophy, label: 'Tourney', color: 'text-emerald-300' },
          { id: 'multiplayer' as DrawerTab, icon: Globe, label: 'Online', color: 'text-cyan-300' },
          { id: 'settings' as DrawerTab, icon: Sliders, label: 'Setup', color: 'text-slate-200' },
        ].map((item) => {
          const Icon = item.icon;
          const active = openDrawer === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => openDrawerTab(item.id)}
              title={item.label}
              className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold shadow-lg transition-colors ${
                active
                  ? 'border-white bg-slate-100 text-slate-950'
                  : 'border-slate-300/35 bg-slate-950/88 text-slate-200 hover:bg-slate-900'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? 'text-slate-950' : item.color}`} />
              <span className="hidden xl:inline">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Broadcast Callout Banner & Static Rule/Mode Tag */}
      <div className="pointer-events-none absolute top-12 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1 max-w-[90vw]">
        {hud.callout && (
          <div
            className={`rounded-md border px-3.5 py-0.5 text-[11px] font-mono font-extrabold tracking-widest uppercase shadow-lg ${calloutClass}`}
          >
            {hud.callout}
          </div>
        )}
        {hud.statusTag && (
          <div className="rounded border border-slate-300/35 bg-slate-950/88 px-2.5 py-0.5 text-[10px] font-mono font-semibold tracking-wide text-slate-200 shadow">
            {hud.statusTag}
          </div>
        )}
      </div>

      {/* Integrated Store / Studio / Tournaments / Multiplayer / Settings Drawer */}
      <SportsHubDrawers
        openTab={openDrawer}
        onClose={() => setOpenDrawer(null)}
        activeSport={activeSport}
        onSelectSport={handleSelectSport}
        profile={profile}
        inventory={inventory}
        userEmail={userEmail}
        onSignIn={handleSignIn}
        onSignInApple={handleSignInApple}
        onSignOut={handleSignOut}
        onUpdateProfile={handleUpdateProfile}
        onPurchaseItem={handlePurchaseItem}
        onEquipItem={handleEquipItem}
        tournaments={tournaments}
        tournamentEntries={tournamentEntries}
        onRefreshTournaments={handleRefreshTournaments}
        onCreateTournament={async (input) => {
          try {
            const created = await createTournament(profile, input);
            setTournaments((prev) => [created, ...prev]);
            flashMsg(`Tournament "${created.title}" created!`);
          } catch (e) {
            flashMsg(e instanceof Error ? e.message : 'Failed to create tournament.');
          }
        }}
        onRegisterTournament={async (t) => {
          try {
            await registerForTournament(profile, t);
            flashMsg(`Entered ${t.title}!`);
            void handleRefreshTournaments();
          } catch (e) {
            flashMsg(e instanceof Error ? e.message : 'Registration failed.');
          }
        }}
        onLoadEntries={async (tid) => {
          try {
            const rows = await loadTournamentEntries(tid);
            setTournamentEntries((prev) => ({ ...prev, [tid]: rows }));
          } catch {
            flashMsg('Could not load tournament bracket.');
          }
        }}
        openRooms={openRooms}
        activeRoom={activeRoom}
        leaderboard={leaderboard}
        matchHistory={matchHistory}
        onRefreshOnline={handleRefreshOnline}
        onCreateRoom={async (sp, mode) => {
          if (!auth.currentUser) {
            promptMultiplayerSignIn();
            return;
          }
          try {
            const room = await createMultiplayerRoom(profile, sp, mode);
            setActiveRoom(room);
            flashMsg(`Created room ${room.roomCode}`);
          } catch (e) {
            flashMsg(e instanceof Error ? e.message : 'Could not create room.');
          }
        }}
        onJoinRoom={async (codeOrId) => {
          if (!auth.currentUser) {
            promptMultiplayerSignIn();
            return;
          }
          try {
            const room = await joinRoomByCodeOrId(profile, codeOrId);
            setActiveRoom(room);
            handleSelectSport(room.sport);
            flashMsg(`Joined room ${room.roomCode}`);
          } catch (e) {
            flashMsg(e instanceof Error ? e.message : 'Could not join room.');
          }
        }}
        onSendRoomPoint={async (dh, dg, label) => {
          if (!auth.currentUser) {
            promptMultiplayerSignIn();
            return;
          }
          if (!activeRoom) return;
          try {
            await pushRoomShotEvent(activeRoom, {
              hostScore: activeRoom.hostScore + dh,
              guestScore: activeRoom.guestScore + dg,
              turn: activeRoom.turn === 'host' ? 'guest' : 'host',
              lastAction: label,
            });
          } catch (e) {
            flashMsg(e instanceof Error ? e.message : 'Sync failed.');
          }
        }}
        onLeaveRoom={() => setActiveRoom(null)}
        difficulty={difficulty}
        onChangeDifficulty={setDifficulty}
        graphicsQuality={graphicsQuality}
        onChangeGraphicsQuality={setGraphicsQuality}
        fpsMode={fpsMode}
        onChangeFpsMode={setFpsMode}
        touchSensitivity={touchSensitivity}
        onChangeSensitivity={setTouchSensitivity}
        layoutPreset={layoutPreset}
        onChangeLayoutPreset={setLayoutPreset}
        busyMsg={busyMsg}
      />

      {/* Pause Menu Overlay (gates Sport Switching!) */}
      {pauseMenuOpen && !sportPickerOpen && !setupSport && (
        <div
          data-ui-control="true"
          className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-slate-950/82 p-4"
        >
          <div className="w-full max-w-xs space-y-2.5 rounded-lg border border-slate-500/60 bg-slate-900 p-5 text-center shadow-2xl">
            <div className="text-sm font-black uppercase tracking-widest text-amber-300">Match Paused</div>
            <div className="text-[11px] font-mono text-slate-300">
              {activeSport === 'soccer' ? 'Football 11v11' : activeSport.toUpperCase()} • {hud.primaryScore} - {hud.secondaryScore}
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPauseMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded bg-emerald-400 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300"
              >
                <Play className="h-3.5 w-3.5" />
                Resume Match
              </button>
              <button
                type="button"
                onClick={() => {
                  handleReset();
                  setPauseMenuOpen(false);
                }}
                className="flex items-center justify-center gap-1.5 rounded border border-amber-400/50 bg-slate-950 py-2 text-xs font-bold text-amber-300 hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restart Match
              </button>
              <button
                type="button"
                onClick={() => {
                  setPauseMenuOpen(false);
                  openDrawerTab('settings');
                }}
                className="flex items-center justify-center gap-1.5 rounded border border-slate-600 bg-slate-950 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                <Sliders className="h-3.5 w-3.5" />
                Match Settings
              </button>
              <button
                type="button"
                data-testid="open-sport-picker-btn"
                onClick={() => handleOpenHub('sports')}
                className="rounded border border-sky-400/60 bg-sky-950/60 py-2 text-xs font-bold text-sky-200 hover:bg-sky-900"
              >
                Change Sport &amp; Modes
              </button>
              <button
                type="button"
                onClick={() => handleOpenHub('boardgames')}
                className="rounded border border-amber-400/50 bg-slate-950 py-2 text-xs font-bold text-amber-300 hover:bg-slate-800"
              >
                Main Hub / Board Games / Social
              </button>
              <button
                type="button"
                onClick={() => {
                  setPauseMenuOpen(false);
                  setShowHomeScreen(true);
                }}
                className="flex items-center justify-center gap-1.5 rounded border border-sky-400/50 bg-sky-600 py-2 text-xs font-black text-slate-950 hover:bg-sky-500"
              >
                <Home className="h-3.5 w-3.5" />
                Back to Home Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sports Selection Menu (only accessible from Pause / Results) */}
      {sportPickerOpen && (
        <div
          data-ui-control="true"
          className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-slate-950/88 p-4"
        >
          <div className="w-full max-w-xl space-y-3 rounded-lg border border-slate-500/60 bg-slate-900 p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="text-sm font-black uppercase tracking-widest text-white">Select Sport</div>
              <button
                type="button"
                onClick={() => setSportPickerOpen(false)}
                className="rounded border border-slate-600 px-2.5 py-1 text-[10px] font-semibold text-slate-300 hover:text-white"
              >
                Back to Pause
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {SPORTS_LIST.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  data-testid={`sport-tab-${sp.id}`}
                  onClick={() => handleSelectSport(sp.id)}
                  className={`flex flex-col items-start gap-1 rounded-md border p-3 text-left transition-colors ${
                    activeSport === sp.id
                      ? 'border-emerald-400 bg-emerald-950/40'
                      : 'border-slate-700 bg-slate-950 hover:border-sky-400'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-xs font-bold text-white">{sp.label}</span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] text-amber-300">{sp.badge}</span>
                  </div>
                  <span className="text-[10px] leading-snug text-slate-400">{sp.desc}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Pre-Match Setup Screen (when switching sports) */}
      {setupSport && (
        <div
          data-ui-control="true"
          className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-slate-950/88 p-4"
        >
          <div className="w-full max-w-sm space-y-3 rounded-lg border border-sky-400/50 bg-slate-900 p-5 shadow-2xl">
            <div className="text-sm font-black uppercase tracking-widest text-sky-300">
              {setupSport === 'soccer' ? 'Football' : setupSport} Match Setup
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>Your Athlete / Club</span>
                <strong className="text-white">{profile.displayName}</strong>
              </div>
              <label className="block space-y-1">
                <span className="text-[10px] uppercase text-slate-400">Opponent</span>
                <select
                  value={selectedOpponent}
                  onChange={(e) => setSelectedOpponent(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                >
                  {AI_OPPONENT_NAMES[setupSport].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </label>
              <div>
                <div className="mb-1 text-[10px] uppercase text-slate-400">AI Difficulty</div>
                <div className="grid grid-cols-2 gap-1">
                  {(['beginner', 'amateur', 'professional', 'worldClass'] as DifficultyLevel[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`rounded py-1 text-[10px] font-bold uppercase ${
                        difficulty === d ? 'bg-emerald-400 text-slate-950' : 'border border-slate-700 bg-slate-950 text-slate-300'
                      }`}
                    >
                      {d === 'worldClass' ? 'World Class' : d}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1 text-[10px] uppercase text-slate-400">Graphics Quality</div>
                <div className="grid grid-cols-4 gap-1">
                  {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setGraphicsQuality(q)}
                      className={`rounded py-1 text-[10px] font-bold uppercase ${
                        graphicsQuality === q ? 'bg-amber-400 text-slate-950' : 'border border-slate-700 bg-slate-950 text-slate-300'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSetupSport(null)}
                className="flex-1 rounded border border-slate-600 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="start-match-btn"
                onClick={handleConfirmStartSport}
                className="flex-1 rounded bg-emerald-400 py-2 text-xs font-black text-slate-950 hover:bg-emerald-300"
              >
                Start Match
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post-Match Results & Stats Modal */}
      {hud.roundOver && !pauseMenuOpen && !sportPickerOpen && !setupSport && (
        <div
          data-ui-control="true"
          className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-950/78 p-4"
        >
          <div className="w-full max-w-sm space-y-3 rounded-lg border border-amber-400/60 bg-slate-900 p-5 shadow-2xl">
            <div className="text-center">
              <div className="text-sm font-black uppercase tracking-widest text-amber-300">
                {hud.winner === 'you' ? 'Victory!' : hud.winner === 'opp' ? 'Full-Time — Defeat' : 'Match Complete'}
              </div>
              <div className="mt-1 font-mono text-2xl font-black text-white">
                {hud.primaryScore} — {hud.secondaryScore}
              </div>
            </div>
            {hud.matchStats && hud.matchStats.length > 0 && (
              <div className="divide-y divide-slate-800 rounded border border-slate-800 bg-slate-950/90 text-[11px]">
                {hud.matchStats.map((st) => (
                  <div key={st.label} className="grid grid-cols-3 px-2.5 py-1.5 font-mono">
                    <span className="text-sky-300 font-bold">{st.you}</span>
                    <span className="text-center text-slate-400 text-[10px]">{st.label}</span>
                    <span className="text-right text-rose-300 font-bold">{st.opp}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="flex-1 rounded bg-emerald-400 py-2 text-xs font-bold text-slate-950"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={() => setSportPickerOpen(true)}
                className="flex-1 rounded border border-sky-400/60 bg-slate-950 py-2 text-xs font-bold text-sky-200"
              >
                Change Sport
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Optional Controls Guide Popover */}
      {showHelp && (
        <div
          data-ui-control="true"
          className="pointer-events-auto absolute bottom-24 left-1/2 -translate-x-1/2 z-30 w-80 rounded-md border border-slate-500 bg-slate-950/95 p-3 text-xs text-slate-200 shadow-xl space-y-1.5"
        >
          <div className="font-semibold text-amber-300">Sport-Specific Controls</div>
          <div>{hud.hint}</div>
          <div className="text-slate-400 pt-1 border-t border-slate-800">
            <strong className="text-white">Esc / P</strong>: Pause &amp; Change Sport &nbsp;•&nbsp; <strong className="text-white">R</strong>: Restart &nbsp;•&nbsp; <strong className="text-white">H</strong>: Dock
          </div>
        </div>
      )}

      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/90">
          <div className="rounded-md border border-amber-500/50 bg-slate-900 px-5 py-4 text-center space-y-1">
            <p className="text-sm font-semibold text-amber-300">WebGL Context Paused</p>
            <p className="text-xs text-slate-300">Waiting for graphics context restoration.</p>
          </div>
        </div>
      )}

      {/* Portrait Mobile Rotate-to-Landscape Prompt */}
      {!dismissRotatePrompt && (
        <div
          data-ui-control="true"
          className="portrait:flex landscape:hidden md:hidden absolute inset-0 z-40 items-center justify-center bg-slate-950/95 p-6 text-center"
        >
          <div className="flex max-w-xs flex-col items-center gap-3 rounded-lg border border-amber-400/50 bg-slate-900 p-5 shadow-2xl">
            <Smartphone className="h-10 w-10 rotate-90 text-amber-300" />
            <div className="text-sm font-bold text-white">Rotate to Landscape</div>
            <p className="text-xs text-slate-300">
              Ultimate Multi-Sports World is designed for wide landscape play and full sport-specific touch controls.
            </p>
            <button
              type="button"
              onClick={() => setDismissRotatePrompt(true)}
              className="rounded border border-emerald-400/60 bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-slate-950"
            >
              Play Anyway
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Unified Bottom Sports Dock */}
      <div
        data-ui-control="true"
        className="pointer-events-auto absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96vw]"
      >
        <button
          type="button"
          onClick={() => setDockOpen((p) => !p)}
          className="flex items-center gap-1 rounded-t-md border border-b-0 border-slate-400/45 bg-slate-950/90 px-3 py-0.5 text-[10px] font-mono uppercase tracking-wider text-slate-300 hover:text-white transition-colors"
        >
          {dockOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          {dockOpen ? 'Hide Sports' : 'Sports Dock'}
        </button>

        {dockOpen && (
          <div className="flex flex-wrap items-center justify-center gap-1 rounded-md rounded-t-none border border-slate-400/45 bg-slate-950/92 px-2 py-1.5 shadow-xl">
            <div className="flex items-center gap-1.5 border-r border-slate-700 pr-2">
              <button
                type="button"
                onClick={handleOpenPause}
                className="flex items-center gap-1 rounded bg-emerald-400 px-2.5 py-1 text-[10px] font-bold text-slate-950 hover:bg-emerald-300"
              >
                <Pause className="h-3 w-3" />
                Pause / Sports
              </button>
              <span className="hidden md:inline text-[10px] font-mono text-slate-300 uppercase">
                {graphicsQuality} • {difficulty}
              </span>
            </div>

            <div className="flex items-center gap-1 border-r border-slate-700 pr-1.5">
              <button
                type="button"
                title="Golden Hour"
                onClick={() => handleTimeOfDay('golden')}
                className={`rounded p-1 transition-colors ${
                  timeOfDay === 'golden' ? 'bg-amber-400 text-slate-950' : 'border border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                <Sunrise className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Daylight"
                onClick={() => handleTimeOfDay('day')}
                className={`rounded p-1 transition-colors ${
                  timeOfDay === 'day' ? 'bg-sky-300 text-slate-950' : 'border border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Night Lights"
                onClick={() => handleTimeOfDay('night')}
                className={`rounded p-1 transition-colors ${
                  timeOfDay === 'night' ? 'bg-indigo-400 text-slate-950' : 'border border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMuted(nexusAudio.toggleMute())}
              className="flex items-center rounded border border-slate-700 bg-slate-900 p-1 text-slate-200 hover:text-white"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 text-amber-400" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-400" />}
            </button>
            <button
              type="button"
              data-testid="controls-toggle-btn"
              onClick={() => setShowHelp((p) => !p)}
              className="flex items-center rounded border border-slate-700 bg-slate-900 p-1 text-slate-200 hover:text-white"
            >
              <HelpCircle className="h-3.5 w-3.5 text-sky-300" />
            </button>
            <button
              type="button"
              data-testid="reset-btn"
              onClick={handleReset}
              className="flex items-center gap-1 rounded border border-amber-500/50 bg-slate-900 px-2 py-1 text-[10px] font-semibold text-amber-300 hover:bg-amber-950/60"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>
        )}
      </div>

      {/* Virtual Movement Joystick (supports Lefty swap!) */}
      <div
        data-ui-control="true"
        className={`pointer-events-auto absolute bottom-4 ${isLefty ? 'right-4' : 'left-4'} z-20 flex flex-col items-center gap-1 ${btnScale}`}
      >
        <div
          ref={joyPadRef}
          data-testid="touch-joystick"
          onPointerDown={(e) => {
            e.stopPropagation();
            activeJoyPointerId.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateJoystickFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (activeJoyPointerId.current !== e.pointerId) return;
            e.stopPropagation();
            updateJoystickFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (activeJoyPointerId.current !== e.pointerId) return;
            e.stopPropagation();
            activeJoyPointerId.current = null;
            inputRef.current.joystickX = 0;
            inputRef.current.joystickY = 0;
            updateJoystickVisual(0, 0);
            if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
          }}
          onPointerCancel={(e) => {
            if (activeJoyPointerId.current !== e.pointerId) return;
            activeJoyPointerId.current = null;
            inputRef.current.joystickX = 0;
            inputRef.current.joystickY = 0;
            updateJoystickVisual(0, 0);
          }}
          className="relative h-24 w-24 touch-none rounded-full border-2 border-slate-200/45 bg-slate-950/78 shadow-lg flex items-center justify-center cursor-pointer"
        >
          <div className="pointer-events-none absolute inset-3 rounded-full border border-slate-600/70" />
          <div
            ref={knobRef}
            data-testid="touch-joystick-knob"
            className="pointer-events-none h-9 w-9 rounded-full border-2 border-emerald-200 bg-emerald-400/80 shadow-md transition-none"
          />
        </div>
        <span className="text-[9px] font-mono uppercase tracking-widest text-slate-200 bg-slate-950/80 px-2 py-0.5 rounded border border-slate-700">
          Move / Aim
        </span>
      </div>

      {/* Dynamic Sport-Specific Action Controls Cluster */}
      <div
        data-ui-control="true"
        className={`pointer-events-auto absolute bottom-4 ${isLefty ? 'left-4 items-start' : 'right-4 items-end'} z-20 flex flex-col gap-2 ${btnScale}`}
      >
        {hud.powerCharge !== null && (
          <div className="relative h-3.5 w-32 overflow-hidden rounded border border-slate-200/70 bg-slate-950/90 shadow-lg">
            {hud.sweetSpot && (
              <div
                className="absolute top-0 bottom-0 bg-emerald-400/65"
                style={{
                  left: `${hud.sweetSpot[0] * 100}%`,
                  width: `${(hud.sweetSpot[1] - hud.sweetSpot[0]) * 100}%`,
                }}
              />
            )}
            <div
              className="absolute top-0 bottom-0 left-0 bg-amber-300"
              style={{ width: `${Math.round(hud.powerCharge * 100)}%` }}
            />
          </div>
        )}

        <div className={`flex items-end gap-2 ${isLefty ? 'flex-row-reverse' : ''}`}>
          {hud.buttons.filter((b) => b.id !== 'primary').length > 0 && (
            <div className="flex flex-wrap justify-end gap-1.5 max-w-[198px]">
              {hud.buttons
                .filter((b) => b.id !== 'primary')
                .map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    data-testid={`sport-btn-${btn.id}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (btn.id === 'secondary') inputRef.current.secondaryPressed = true;
                      if (btn.id === 'tertiary') inputRef.current.tertiaryPressed = true;
                      if (btn.id === 'quaternary') inputRef.current.quaternaryPressed = true;
                      if (btn.id === 'quinary') inputRef.current.quinaryPressed = true;
                    }}
                    className={`flex h-11 min-w-[60px] flex-col items-center justify-center rounded-md border px-2 font-mono leading-tight shadow-lg active:scale-95 transition-transform ${buttonToneClass(btn.tone, false)}`}
                  >
                    <span className="text-[10px] font-black tracking-wider">{btn.label}</span>
                    <span className="text-[8px] opacity-80">{btn.subLabel ?? btn.hotkey}</span>
                  </button>
                ))}
            </div>
          )}

          {(() => {
            const primary = hud.buttons.find((b) => b.id === 'primary');
            const label = primary?.label ?? hud.actionLabel;
            const tone = primary?.tone ?? 'amber';
            const sub = primary?.subLabel ?? (primary?.holdable ? 'Hold' : primary?.hotkey ?? 'Space');
            return (
              <button
                type="button"
                data-testid="jump-btn"
                onPointerDown={handleActionDown}
                onPointerUp={handleActionUp}
                onPointerCancel={handleActionUp}
                onPointerLeave={handleActionUp}
                className={`flex h-[74px] w-[74px] touch-none flex-col items-center justify-center rounded-full border-2 font-mono leading-tight shadow-xl transition-transform ${buttonToneClass(tone, actionBtnDown)}`}
              >
                <span className="text-[10px] font-black tracking-wider">{label}</span>
                <span className="text-[8px] opacity-85">{sub}</span>
              </button>
            );
          })()}
        </div>

        <span className="hidden sm:inline text-[9px] font-mono uppercase tracking-widest text-slate-200 bg-slate-950/82 px-2 py-0.5 rounded border border-slate-700">
          {hud.buttons.map((b) => `${b.hotkey}:${b.label}`).join(' • ')}
        </span>
      </div>

      {/* Comprehensive Pause-Gated Platform Hub */}
      <PlatformHubModal
        open={hubOpen}
        initialTab={hubInitialTab}
        activeSport={activeSport}
        profile={profile}
        difficulty={difficulty}
        graphicsQuality={graphicsQuality}
        timeOfDay={timeOfDay}
        onClose={() => setHubOpen(false)}
        onChangeDifficulty={setDifficulty}
        onChangeGraphicsQuality={setGraphicsQuality}
        onChangeTimeOfDay={handleTimeOfDay}
        onLaunchSportMode={handleLaunchSportMode}
        onSpendCoins={handleSpendCoins}
        onRewardCoins={handleRewardCoins}
        onOpenDrawer={(drawer) => openDrawerTab(drawer)}
        onlineRoomCount={openRooms.length}
        userSignedIn={Boolean(userEmail)}
      />

      <HomeScreen
        open={showHomeScreen}
        username={username}
        userEmail={userEmail}
        coins={profile.coins}
        onSelectSport={(sport) => {
          const go = () => {
            setShowHomeScreen(false);
            setActiveSport(sport);
            switchSportRef.current?.(sport);
            setSelectedOpponent(AI_OPPONENT_NAMES[sport][0]);
            setPauseMenuOpen(false);
            setSportPickerOpen(false);
            setSetupSport(null);
            pausedRef.current = false;
            flashMsg(`${sport === 'soccer' ? 'Football' : sport === 'table_tennis' ? 'Table Tennis' : sport.toUpperCase()} — LET'S PLAY!`);
          };
          if (!username) {
            pendingAfterUsernameRef.current = go;
            setUsernameModalRequired(false);
            setUsernameModalReason(null);
            setShowUsernameModal(true);
          } else {
            go();
          }
        }}
        onOpenBoardGames={() => {
          const go = () => {
            setShowHomeScreen(false);
            handleOpenHub('boardgames');
          };
          if (!username) {
            pendingAfterUsernameRef.current = go;
            setUsernameModalRequired(false);
            setUsernameModalReason(null);
            setShowUsernameModal(true);
          } else {
            go();
          }
        }}
        onOpenMultiplayer={() => {
          if (!auth.currentUser) {
            promptMultiplayerSignIn();
            return;
          }
          if (!username) {
            pendingAfterUsernameRef.current = () => {
              setShowHomeScreen(false);
              openDrawerTab('multiplayer');
            };
            setUsernameModalRequired(true);
            setUsernameModalReason('Choose a unique username to link to your account before playing online.');
            setShowUsernameModal(true);
            return;
          }
          setShowHomeScreen(false);
          openDrawerTab('multiplayer');
        }}
        onOpenTournaments={() => {
          setShowHomeScreen(false);
          handleOpenHub('tournaments');
        }}
        onOpenSignIn={() => {
          pendingMultiplayerRef.current = false;
          setAuthError(null);
          setShowSignInScreen(true);
        }}
        onSignOut={() => void handleSignOut()}
        onEditUsername={() => {
          pendingAfterUsernameRef.current = null;
          setUsernameModalRequired(false);
          setUsernameModalReason(null);
          setShowUsernameModal(true);
        }}
        onOpenCoach={() => setCoachOpen(true)}
      />

      <UsernameModal
        open={showUsernameModal}
        currentUsername={username}
        ownerToken={auth.currentUser?.uid || deviceToken}
        forceRequired={usernameModalRequired}
        requiredReason={usernameModalReason ?? undefined}
        onClaimed={(claimed) => {
          setUsername(claimed);
          const signedInUid = auth.currentUser?.uid;
          if (signedInUid) {
            void saveUsernameToAccountProfile(signedInUid, claimed);
            handleUpdateProfile({ ...profile, ownerId: signedInUid, username: claimed, displayName: claimed });
          } else {
            // Guest username stays session-only so it never leaks into signed-in accounts
            setProfile((prev) => ({ ...prev, displayName: claimed }));
          }
          setShowUsernameModal(false);
          setUsernameModalRequired(false);
          setUsernameModalReason(null);
          flashMsg(`Welcome, @${claimed}!`);
          const next = pendingAfterUsernameRef.current;
          pendingAfterUsernameRef.current = null;
          if (next) next();
        }}
        onClose={() => {
          if (usernameModalRequired && !username) return;
          pendingAfterUsernameRef.current = null;
          setShowUsernameModal(false);
          setUsernameModalReason(null);
        }}
        onSignOut={() => void handleSignOut()}
      />

      <SignInScreen
        open={showSignInScreen}
        busy={authBusy}
        error={authError}
        onSignInGoogle={() => void handleSignIn()}
        onSignInApple={() => void handleSignInApple()}
        onClose={() => {
          pendingMultiplayerRef.current = false;
          setAuthError(null);
          setShowSignInScreen(false);
        }}
      />

      {camMenuOpen && !showHomeScreen && !showLaunchScreen && (
        <div
          data-testid="camera-panel"
          data-ui-control="true"
          className="pointer-events-auto fixed top-12 left-2.5 z-30 w-72 rounded-xl border border-cyan-400/50 bg-slate-950/95 p-3 shadow-2xl text-xs space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="font-black uppercase tracking-wider text-cyan-300">Camera Adjustments</span>
            <button
              type="button"
              onClick={() =>
                setCamSettings({ preset: 'default', zoom: 1, heightOffset: 0, yawDeg: 0, fov: 52 })
              }
              className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              Reset
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'default', label: 'Default', zoom: 1.0, heightOffset: 0, yawDeg: 0, fov: 52 },
                { id: 'broadcast', label: 'Broadcast', zoom: 1.25, heightOffset: 3.5, yawDeg: -25, fov: 46 },
                { id: 'close', label: 'Close', zoom: 0.72, heightOffset: -1.0, yawDeg: 0, fov: 50 },
                { id: 'high', label: 'Tactical', zoom: 1.45, heightOffset: 7.5, yawDeg: 0, fov: 56 },
                { id: 'behind', label: 'Behind', zoom: 0.85, heightOffset: 0.6, yawDeg: 0, fov: 58 },
                { id: 'side', label: 'Side', zoom: 1.1, heightOffset: 2.0, yawDeg: 68, fov: 50 },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() =>
                  setCamSettings({
                    preset: p.id,
                    zoom: p.zoom,
                    heightOffset: p.heightOffset,
                    yawDeg: p.yawDeg,
                    fov: p.fov,
                  })
                }
                className={`rounded px-2 py-1 text-[10px] font-bold cursor-pointer ${
                  camSettings.preset === p.id
                    ? 'bg-cyan-400 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="space-y-1.5 text-[11px] text-slate-300">
            <label className="flex items-center justify-between gap-2">
              <span>Zoom</span>
              <input
                type="range"
                min={0.65}
                max={1.65}
                step={0.05}
                value={camSettings.zoom}
                onChange={(e) => setCamSettings((c) => ({ ...c, zoom: Number(e.target.value) }))}
                className="w-36 accent-cyan-400"
              />
              <span className="w-9 text-right font-mono text-amber-300">{camSettings.zoom.toFixed(2)}x</span>
            </label>
            <label className="flex items-center justify-between gap-2">
              <span>Height</span>
              <input
                type="range"
                min={-3}
                max={10}
                step={0.5}
                value={camSettings.heightOffset}
                onChange={(e) => setCamSettings((c) => ({ ...c, heightOffset: Number(e.target.value) }))}
                className="w-36 accent-cyan-400"
              />
              <span className="w-9 text-right font-mono text-amber-300">{camSettings.heightOffset > 0 ? `+${camSettings.heightOffset}` : camSettings.heightOffset}</span>
            </label>
            <label className="flex items-center justify-between gap-2">
              <span>Angle</span>
              <input
                type="range"
                min={-120}
                max={120}
                step={2}
                value={camSettings.yawDeg}
                onChange={(e) => setCamSettings((c) => ({ ...c, yawDeg: Number(e.target.value) }))}
                className="w-36 accent-cyan-400"
              />
              <span className="w-9 text-right font-mono text-amber-300">{camSettings.yawDeg}°</span>
            </label>
            <label className="flex items-center justify-between gap-2">
              <span>FOV</span>
              <input
                type="range"
                min={38}
                max={78}
                step={1}
                value={camSettings.fov}
                onChange={(e) => setCamSettings((c) => ({ ...c, fov: Number(e.target.value) }))}
                className="w-36 accent-cyan-400"
              />
              <span className="w-9 text-right font-mono text-amber-300">{camSettings.fov}°</span>
            </label>
          </div>
        </div>
      )}

      {afkAiActive && !showHomeScreen && !showLaunchScreen && (
        <div
          data-testid="afk-ai-banner"
          className="pointer-events-none fixed top-14 left-1/2 -translate-x-1/2 z-30 rounded-lg border border-amber-400 bg-amber-950/92 px-3.5 py-1.5 text-xs font-black text-amber-200 shadow-lg"
        >
          AI Autoplay Active (1 min idle) — Move or tap to take over
        </div>
      )}

      <CoachAssistant
        open={coachOpen}
        onToggle={setCoachOpen}
        activeSport={showHomeScreen ? 'Home Screen' : activeSport}
        username={username}
      />

      <LaunchScreen
        open={showLaunchScreen}
        onComplete={() => setShowLaunchScreen(false)}
      />
    </div>
  );
}
