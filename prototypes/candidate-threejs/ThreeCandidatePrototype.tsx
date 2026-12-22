import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Globe,
  HelpCircle,
  Moon,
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
import {
  applyEquippedItemToAppearance,
  createDefaultProfile,
  PlayerCareerData,
  StoreItem,
} from './sportsCatalog';
import { DrawerTab, SportsHubDrawers } from './SportsHubDrawers';
import { createSportsTextures } from './sportsTextures';
import { createSharedStadiumEnvironment, STADIUM_PRESETS, StadiumLightingConfig } from './sportsWorld';
import {
  DifficultyLevel,
  InputState,
  SportButtonDef,
  SportGameModule,
  SportHudState,
  SportId,
  TimeOfDayPreset,
} from './types';
import { auth, googleProvider, testConnection } from '../../src/firebase/config';
import {
  createMultiplayerRoom,
  createTournament,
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
  subscribeToRoom,
  TournamentEntryRecord,
  TournamentRecord,
} from '../../src/firebase/service';

const SPORTS_LIST: Array<{ id: SportId; label: string }> = [
  { id: 'tennis', label: 'Tennis' },
  { id: 'soccer', label: 'Football' },
  { id: 'basketball', label: 'Basketball' },
  { id: 'badminton', label: 'Badminton' },
  { id: 'volleyball', label: 'Volleyball' },
  { id: 'golf', label: 'Golf' },
];

const INITIAL_HUD: SportHudState = {
  sport: 'tennis',
  primaryLabel: 'YOU (0S 0G)',
  primaryScore: 'Love',
  secondaryLabel: 'OPP (0S 0G)',
  secondaryScore: 'Love',
  metaLabel: 'SERVE 1',
  metaValue: 'DEUCE • R0',
  statusTag: 'Stay behind baseline in blue lane',
  callout: '1ST SERVE — DEUCE',
  calloutTone: 'sky',
  actionLabel: 'SERVE',
  buttons: [
    { id: 'primary', label: 'SERVE', subLabel: '1st', hotkey: 'Space', tone: 'amber', holdable: true },
  ],
  hint: 'Move: WASD / Stick  •  Serve: Hold Space  •  Rally: FOREHAND (Space), BACKHAND (E), SMASH (F), LOB (C), DROP (Q)',
  powerCharge: null,
  sweetSpot: [0.64, 0.88],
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
  const activeJoyPointerId = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const [activeSport, setActiveSport] = useState<SportId>('tennis');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayPreset>('golden');
  const [hud, setHud] = useState<SportHudState>(INITIAL_HUD);
  const [fps, setFps] = useState(0);
  const [backend, setBackend] = useState<'GPU WebGL2' | 'Software WebGL'>('GPU WebGL2');
  const [muted, setMuted] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [actionBtnDown, setActionBtnDown] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [dismissRotatePrompt, setDismissRotatePrompt] = useState(false);

  // Drawers & persistent player / store / tournament / multiplayer state
  const [openDrawer, setOpenDrawer] = useState<DrawerTab>(null);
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
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('pro');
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

  // Startup connection check & Auth state listener
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setUserEmail(user.email || user.displayName || 'Player');
        try {
          const loaded = await loadOrCreatePlayerProfile(user.uid, user.displayName || 'Pro Athlete');
          setProfile(loaded);
          const inv = await loadPlayerInventory(user.uid);
          setInventory(inv);
        } catch {
          flashMsg('Cloud profile sync unavailable — using local save.');
        }
      } else {
        setUserEmail(null);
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

  const handleSignIn = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      flashMsg('Signed in! Profile & inventory synced.');
    } catch {
      flashMsg('Sign-in cancelled or blocked by popup policy.');
    }
  }, [flashMsg]);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    setActiveRoom(null);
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
      setOpenDrawer((prev) => {
        const next = prev === tab ? null : tab;
        if (next === 'tournaments') void handleRefreshTournaments();
        if (next === 'multiplayer') void handleRefreshOnline();
        return next;
      });
    },
    [handleRefreshOnline, handleRefreshTournaments],
  );

  const updateJoystickVisual = useCallback((nx: number, ny: number) => {
    const knob = knobRef.current;
    if (!knob) return;
    knob.style.transform = `translate3d(${nx * 34}px, ${ny * 34}px, 0)`;
  }, []);

  const handleSelectSport = useCallback((sport: SportId) => {
    setActiveSport(sport);
    switchSportRef.current?.(sport);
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

    const probeCanvas = document.createElement('canvas');
    const probeGl =
      probeCanvas.getContext('webgl2') ||
      probeCanvas.getContext('webgl') ||
      probeCanvas.getContext('experimental-webgl');

    let isSoftwareGl = false;
    if (probeGl && 'getExtension' in probeGl) {
      const gl = probeGl as WebGLRenderingContext;
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const unmasked = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '') : '';
      const str = unmasked || String(gl.getParameter(gl.RENDERER) ?? '');
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(str);
    }
    setBackend(isSoftwareGl ? 'Software WebGL' : 'GPU WebGL2');

    const initialW = container.clientWidth || 800;
    const initialH = container.clientHeight || 500;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initialW, initialH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = STADIUM_PRESETS.golden.exposure;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const startCfg = STADIUM_PRESETS.golden;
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
    };
    gamesRef.current = games;
    (Object.keys(games) as SportId[]).forEach((id) => {
      games[id].group.visible = id === 'tennis';
      scene.add(games[id].group);
    });

    let currentSportId: SportId = 'tennis';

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

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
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
      if (e.code === 'Digit1' && !e.repeat) handleSelectSport('tennis');
      if (e.code === 'Digit2' && !e.repeat) handleSelectSport('soccer');
      if (e.code === 'Digit3' && !e.repeat) handleSelectSport('basketball');
      if (e.code === 'Digit4' && !e.repeat) handleSelectSport('badminton');
      if (e.code === 'Digit5' && !e.repeat) handleSelectSport('volleyball');
      if (e.code === 'Digit6' && !e.repeat) handleSelectSport('golf');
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

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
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
      if (!isSoftwareGl || !canFence) {
        rafId = requestAnimationFrame(cb);
        return;
      }
      const sync = glCtx.fenceSync(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
      glCtx.flush();
      const started = performance.now();
      const poll = () => {
        if (disposed) {
          if (sync) glCtx.deleteSync(sync);
          return;
        }
        const status = sync ? glCtx.getSyncParameter(sync, glCtx.SYNC_STATUS) : glCtx.SIGNALED;
        if (status === glCtx.SIGNALED || performance.now() - started > 80) {
          if (sync) glCtx.deleteSync(sync);
          timerId = window.setTimeout(cb, 80);
        } else {
          timerId = window.setTimeout(poll, 5);
        }
      };
      timerId = window.setTimeout(poll, 5);
    };

    let lastTime = performance.now();
    let elapsed = 0;
    let frames = 0;
    let fpsAccum = 0;
    let currentFps = 0;
    let hudAccum = 0;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      frames += 1;
      fpsAccum += dt;
      if (fpsAccum >= 0.3) {
        currentFps = Math.max(1, Math.round(frames / fpsAccum));
        frames = 0;
        fpsAccum = 0;
      }

      stadium.update(elapsed);
      const nextHud = games[currentSportId].update(dt, elapsed, inputRef.current, camera, isSoftwareGl);

      // Clear single-frame edge triggers
      inputRef.current.actionPressed = false;
      inputRef.current.actionReleased = false;
      inputRef.current.secondaryPressed = false;
      inputRef.current.tertiaryPressed = false;
      inputRef.current.quaternaryPressed = false;
      inputRef.current.quinaryPressed = false;

      if (composer) composer.render();
      else renderer.render(scene, camera);

      hudAccum += dt;
      if (hudAccum >= 0.06 || nextHud.powerCharge !== null) {
        hudAccum = 0;
        setHud(nextHud);
        setFps(currentFps);
      }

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
      window.removeEventListener('blur', onBlur);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      gamesRef.current = null;
      switchSportRef.current = null;
      resetFnRef.current = null;
      setTodFnRef.current = null;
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
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [handleReset, handleSelectSport, updateJoystickVisual]);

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

      {/* Top-Left Minimal Spec & Player Badge */}
      <div
        data-ui-control="true"
        className="pointer-events-none absolute top-2.5 left-2.5 z-20 flex items-center gap-2 rounded-md border border-slate-200/35 bg-slate-950/86 px-2.5 py-1 text-[11px] font-mono text-slate-200 shadow-lg"
      >
        <span className="font-semibold text-amber-300 tracking-wider uppercase">{activeSport}</span>
        <span data-testid="hud-fps" className="text-emerald-300 tabular-nums">
          {fps} FPS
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
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-slate-950 text-amber-300">
          <span className="text-[9px] text-slate-400">{hud.metaLabel}</span>
          <span className="text-[11px] font-bold tabular-nums">{hud.metaValue}</span>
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
          try {
            const room = await createMultiplayerRoom(profile, sp, mode);
            setActiveRoom(room);
            flashMsg(`Created room ${room.roomCode}`);
          } catch (e) {
            flashMsg(e instanceof Error ? e.message : 'Could not create room.');
          }
        }}
        onJoinRoom={async (codeOrId) => {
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
        touchSensitivity={touchSensitivity}
        onChangeSensitivity={setTouchSensitivity}
        layoutPreset={layoutPreset}
        onChangeLayoutPreset={setLayoutPreset}
        busyMsg={busyMsg}
      />

      {/* Optional Controls Guide Popover */}
      {showHelp && (
        <div
          data-ui-control="true"
          className="pointer-events-auto absolute bottom-24 left-1/2 -translate-x-1/2 z-30 w-80 rounded-md border border-slate-500 bg-slate-950/95 p-3 text-xs text-slate-200 shadow-xl space-y-1.5"
        >
          <div className="font-semibold text-amber-300">Sport-Specific Controls</div>
          <div>{hud.hint}</div>
          <div className="text-slate-400 pt-1 border-t border-slate-800">
            Keys <strong className="text-white">1–6</strong>: Switch Sport &nbsp;•&nbsp; <strong className="text-white">R</strong>: Reset Match &nbsp;•&nbsp; <strong className="text-white">H</strong>: Toggle Dock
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
            <div className="flex flex-wrap items-center justify-center gap-1 border-r border-slate-700 pr-1.5">
              {SPORTS_LIST.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  data-testid={`sport-tab-${sp.id}`}
                  onClick={() => handleSelectSport(sp.id)}
                  className={`rounded px-2 py-1 text-[10px] font-semibold transition-colors ${
                    activeSport === sp.id
                      ? 'bg-emerald-400 text-slate-950'
                      : 'border border-slate-700 bg-slate-900 text-slate-200 hover:text-white'
                  }`}
                >
                  {sp.label}
                </button>
              ))}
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
    </div>
  );
}
