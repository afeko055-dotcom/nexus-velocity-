import * as THREE from 'three';
import { nexusAudio } from '../audio';
import { ArticulatedAthlete, createRealisticAthlete } from './athleteModel';
import { SportsTextureSet } from '../sportsTextures';
import {
  DifficultyLevel,
  getDifficultyProfile,
  InputState,
  MatchStatRow,
  SportButtonDef,
  SportGameModule,
  SportHudState,
} from '../types';

// Pro ITTF Table Tennis arena scaled slightly larger for crisp camera readability
const TABLE_HALF_W = 2.0; // Total width 4.0
const TABLE_HALF_L = 3.55; // Total length 7.1
const TABLE_Y = 1.08;
const NET_H = 0.25;
const BALL_R = 0.068;
const GRAVITY = -11.5;

function createTableSurfaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // ITTF Competition Royal Navy surface
    ctx.fillStyle = '#0c4a7e';
    ctx.fillRect(0, 0, 512, 1024);

    // Subtle matte grain sheen
    const grad = ctx.createLinearGradient(0, 0, 512, 1024);
    grad.addColorStop(0, 'rgba(255,255,255,0.06)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.05)');
    grad.addColorStop(1, 'rgba(255,255,255,0.05)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 1024);

    // Crisp white edge lines
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, 492, 1004);

    // Center line (doubles/service reference)
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(252, 10, 8, 1004);

    // Center net dividing line mark
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(10, 508, 492, 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const _lookTmp = new THREE.Vector3();

export function createTableTennisGame(textures: SportsTextureSet): SportGameModule {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Indoor pro terracotta/burgundy ping-pong floor mat
  const floorGeo = new THREE.PlaneGeometry(24, 24);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x7c2d3c,
    roughness: 0.78,
    metalness: 0.04,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.01;
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle dark court surround barriers
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 });
  const sideBarrierGeo = new THREE.BoxGeometry(0.14, 0.72, 14);
  const backBarrierGeo = new THREE.BoxGeometry(11.5, 0.72, 0.14);
  const bL = new THREE.Mesh(sideBarrierGeo, barrierMat);
  bL.position.set(-5.7, 0.36, 0);
  const bR = new THREE.Mesh(sideBarrierGeo, barrierMat);
  bR.position.set(5.7, 0.36, 0);
  const bN = new THREE.Mesh(backBarrierGeo, barrierMat);
  bN.position.set(0, 0.36, -6.9);
  group.add(bL, bR, bN);

  // ITTF Table Top
  const tableTex = createTableSurfaceTexture();
  const topGeo = new THREE.BoxGeometry(TABLE_HALF_W * 2, 0.1, TABLE_HALF_L * 2);
  const topMat = new THREE.MeshStandardMaterial({
    map: tableTex,
    roughness: 0.42,
    metalness: 0.08,
  });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 });
  const tableTop = new THREE.Mesh(topGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
  tableTop.position.set(0, TABLE_Y - 0.05, 0);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  group.add(tableTop);

  // Table legs & undercarriage frame
  const legGeo = new THREE.BoxGeometry(0.11, TABLE_Y - 0.1, 0.11);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.5 });
  for (const lx of [-TABLE_HALF_W + 0.32, TABLE_HALF_W - 0.32]) {
    for (const lz of [-TABLE_HALF_L + 0.42, TABLE_HALF_L - 0.42]) {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(lx, (TABLE_Y - 0.1) / 2, lz);
      leg.castShadow = true;
      group.add(leg);
    }
  }
  const crossGeo = new THREE.BoxGeometry(TABLE_HALF_W * 2 - 0.6, 0.08, 0.08);
  const crossN = new THREE.Mesh(crossGeo, legMat);
  crossN.position.set(0, 0.38, -TABLE_HALF_L + 0.42);
  const crossS = new THREE.Mesh(crossGeo, legMat);
  crossS.position.set(0, 0.38, TABLE_HALF_L - 0.42);
  group.add(crossN, crossS);

  // Center Net + Steel Clamps + White Top Tape
  const netGeo = new THREE.PlaneGeometry(TABLE_HALF_W * 2 + 0.36, NET_H);
  const netMat = new THREE.MeshStandardMaterial({
    map: textures.netAlphaMap,
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.85,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
  });
  const netMesh = new THREE.Mesh(netGeo, netMat);
  netMesh.position.set(0, TABLE_Y + NET_H / 2, 0);
  group.add(netMesh);

  const tapeGeo = new THREE.BoxGeometry(TABLE_HALF_W * 2 + 0.38, 0.032, 0.025);
  const tapeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const netTape = new THREE.Mesh(tapeGeo, tapeMat);
  netTape.position.set(0, TABLE_Y + NET_H, 0);
  group.add(netTape);

  const postGeo = new THREE.CylinderGeometry(0.03, 0.03, NET_H + 0.08, 8);
  const pL = new THREE.Mesh(postGeo, legMat);
  pL.position.set(-TABLE_HALF_W - 0.18, TABLE_Y + NET_H / 2, 0);
  const pR = new THREE.Mesh(postGeo, legMat);
  pR.position.set(TABLE_HALF_W + 0.18, TABLE_Y + NET_H / 2, 0);
  group.add(pL, pR);

  // Articulated Player & AI Athletes
  const player: ArticulatedAthlete = createRealisticAthlete({
    jerseyColor: '#0284c7',
    accentColor: '#f8fafc',
    shortsHex: 0x0f172a,
    skinHex: 0xcf9670,
    hairHex: 0x1e1612,
    hasRacket: false,
    racketAccent: 0xe11d48,
    hasHeadband: true,
    isPlayerFacingAway: true,
    heightScale: 1.0,
  });
  const ai: ArticulatedAthlete = createRealisticAthlete({
    jerseyColor: '#dc2626',
    accentColor: '#facc15',
    shortsHex: 0xf8fafc,
    skinHex: 0xb9825c,
    hairHex: 0x1a1410,
    hasRacket: false,
    racketAccent: 0x0f172a,
    hasHeadband: false,
    isPlayerFacingAway: false,
    heightScale: 1.0,
  });

  // Visible Red/Black rubber ping-pong paddles attached beside each player
  const paddleGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.025, 16);
  const paddleRedMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.45 });
  const paddleBlkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const playerPaddle = new THREE.Mesh(paddleGeo, paddleRedMat);
  playerPaddle.rotation.x = Math.PI / 2;
  playerPaddle.position.set(0.42, 1.15, -0.35);
  player.root.add(playerPaddle);

  const aiPaddle = new THREE.Mesh(paddleGeo, paddleBlkMat);
  aiPaddle.rotation.x = Math.PI / 2;
  aiPaddle.position.set(-0.42, 1.15, 0.35);
  ai.root.add(aiPaddle);

  group.add(player.root, ai.root);

  // High-visibility white 3-star ping pong ball + shadow
  const ballGeo = new THREE.SphereGeometry(BALL_R, 14, 12);
  const ballMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.32,
    roughness: 0.25,
  });
  const ball = new THREE.Mesh(ballGeo, ballMat);
  ball.castShadow = true;
  group.add(ball);

  const shadowGeo = new THREE.PlaneGeometry(0.28, 0.28);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  const ballShadow = new THREE.Mesh(shadowGeo, shadowMat);
  ballShadow.rotation.x = -Math.PI / 2;
  group.add(ballShadow);

  geometries.push(floorGeo, sideBarrierGeo, backBarrierGeo, topGeo, legGeo, crossGeo, netGeo, tapeGeo, postGeo, paddleGeo, ballGeo, shadowGeo);
  materials.push(floorMat, barrierMat, topMat, sideMat, legMat, netMat, tapeMat, paddleRedMat, paddleBlkMat, ballMat, shadowMat);

  // Match State (ITTF Official Rules)
  let difficulty: DifficultyLevel = 'professional';
  let matchMode = 'singles';
  let targetPoints = 11;
  let px = 0.0;
  let pz = TABLE_HALF_L + 1.05;
  let ax = 0.0;
  let az = -TABLE_HALF_L - 1.05;
  let pSwing = 0;
  let aSwing = 0;

  let playerPts = 0;
  let aiPts = 0;
  let playerGames = 0;
  let aiGames = 0;
  let server: 'player' | 'ai' = 'player';
  let initialGameServer: 'player' | 'ai' = 'player';

  let phase: 'serve' | 'rally' | 'pause' | 'match_over' = 'serve';
  let isServeFlight = false;
  let serveBounceOwn = false;
  let serveBounceOpp = false;
  let serveClippedNet = false;
  let lastHitter: 'player' | 'ai' = 'player';
  let bounceCountOnSide = 0;
  let ballSpinX = 0; // Sidespin/curve
  let ballTopspin = 0; // Downward Magnus pull

  let rallyCount = 0;
  let longestRally = 0;
  let letsCount = 0;
  let pWinners = 0;
  let aWinners = 0;
  let pErrors = 0;
  let aErrors = 0;

  const bPos = new THREE.Vector3(0, TABLE_Y + 0.35, TABLE_HALF_L - 0.15);
  const bVel = new THREE.Vector3(0, 0, 0);

  let pauseTimer = 0;
  let aiServeTimer = 0;
  let callout: string | null = 'YOUR SERVE — BOUNCE OWN SIDE FIRST';
  let calloutTone: 'gold' | 'green' | 'sky' | 'red' = 'sky';
  let calloutTimer = 2.5;

  const setCallout = (msg: string, tone: 'gold' | 'green' | 'sky' | 'red', dur = 1.6) => {
    callout = msg;
    calloutTone = tone;
    calloutTimer = dur;
  };

  const buildStats = (): MatchStatRow[] => [
    { label: 'Games Won', you: `${playerGames}`, opp: `${aiGames}` },
    { label: 'Winners', you: `${pWinners}`, opp: `${aWinners}` },
    { label: 'Errors / Faults', you: `${pErrors}`, opp: `${aErrors}` },
    { label: 'Serve Lets', you: `${letsCount}`, opp: `${letsCount}` },
    { label: 'Longest Rally', you: `${longestRally}`, opp: `${longestRally}` },
  ];

  const updateServerRotation = () => {
    const totalPts = playerPts + aiPts;
    const isDeuce = playerPts >= targetPoints - 1 && aiPts >= targetPoints - 1;
    if (isDeuce) {
      // ITTF Rule: alternate every 1 point at deuce (10-10+)
      server = totalPts % 2 === 0 ? initialGameServer : initialGameServer === 'player' ? 'ai' : 'player';
    } else {
      // ITTF Rule: alternate every 2 points
      const block = Math.floor(totalPts / 2);
      server = block % 2 === 0 ? initialGameServer : initialGameServer === 'player' ? 'ai' : 'player';
    }
  };

  const setupPoint = () => {
    px = 0.0;
    pz = TABLE_HALF_L + 1.0;
    ax = 0.0;
    az = -TABLE_HALF_L - 1.0;
    rallyCount = 0;
    isServeFlight = false;
    serveBounceOwn = false;
    serveBounceOpp = false;
    serveClippedNet = false;
    bounceCountOnSide = 0;
    ballSpinX = 0;
    ballTopspin = 0;
    bVel.set(0, 0, 0);
    phase = 'serve';
    if (server === 'player') {
      bPos.set(px + 0.25, TABLE_Y + 0.34, TABLE_HALF_L - 0.15);
      setCallout(`YOUR SERVE (${playerPts}-${aiPts})`, 'sky', 1.8);
    } else {
      aiServeTimer = 0.85;
      bPos.set(ax - 0.25, TABLE_Y + 0.34, -TABLE_HALF_L + 0.15);
      setCallout(`OPPONENT SERVING (${playerPts}-${aiPts})`, 'gold', 1.2);
    }
  };

  const awardPoint = (winner: 'player' | 'ai', reason: string, isWinnerShot = false) => {
    if (winner === 'player') {
      playerPts += 1;
      if (isWinnerShot) pWinners += 1;
      else aErrors += 1;
      nexusAudio.playScoreChime(false);
      setCallout(`POINT YOU! ${reason}`, 'green', 1.6);
    } else {
      aiPts += 1;
      if (isWinnerShot) aWinners += 1;
      else pErrors += 1;
      nexusAudio.playFault();
      setCallout(`POINT OPP! ${reason}`, 'red', 1.6);
    }

    const pWonGame = playerPts >= targetPoints && playerPts - aiPts >= 2;
    const aWonGame = aiPts >= targetPoints && aiPts - playerPts >= 2;
    if (pWonGame || aWonGame) {
      if (pWonGame) playerGames += 1;
      else aiGames += 1;
      nexusAudio.playCrowdCheer();

      if (playerGames >= 3 || aiGames >= 3) {
        phase = 'match_over';
        setCallout(playerGames >= 3 ? `MATCH WON ${playerGames}-${aiGames}!` : `MATCH LOST ${playerGames}-${aiGames}`, playerGames >= 3 ? 'gold' : 'red', 99);
        return;
      }

      // Next game starts with opposite server (ITTF rule)
      initialGameServer = initialGameServer === 'player' ? 'ai' : 'player';
      server = initialGameServer;
      playerPts = 0;
      aiPts = 0;
      setCallout(pWonGame ? 'GAME TO YOU! NEXT GAME' : 'GAME TO OPP! NEXT GAME', pWonGame ? 'gold' : 'red', 2.0);
    } else {
      updateServerRotation();
    }

    phase = 'pause';
    pauseTimer = 1.15;
  };

  const performPlayerServe = (aimX: number) => {
    isServeFlight = true;
    serveBounceOwn = false;
    serveBounceOpp = false;
    serveClippedNet = false;
    lastHitter = 'player';
    bounceCountOnSide = 0;
    phase = 'rally';
    pSwing = 1.0;

    // Official table tennis serve bounces on player's own side first, then crosses net to opponent side
    bPos.set(px + 0.15, TABLE_Y + 0.55, TABLE_HALF_L - 0.12);
    const vx = THREE.MathUtils.clamp(aimX * 1.9, -1.8, 1.8);
    bVel.set(vx, -1.35, -7.2);
    ballSpinX = aimX * 2.2;
    ballTopspin = 1.2;
    nexusAudio.playGolfStrike(0.55); // Crisp light ping-pong click sound
    setCallout('SERVE!', 'sky', 0.9);
  };

  const performAiServe = () => {
    const diff = getDifficultyProfile(difficulty);
    isServeFlight = true;
    serveBounceOwn = false;
    serveBounceOpp = false;
    serveClippedNet = false;
    lastHitter = 'ai';
    bounceCountOnSide = 0;
    phase = 'rally';
    aSwing = 1.0;

    const targetSide = (Math.random() - 0.5) * 2.0;
    bPos.set(ax - 0.15, TABLE_Y + 0.55, -TABLE_HALF_L + 0.12);
    bVel.set(targetSide * 0.9, -1.35, 7.0 + diff.aggression * 0.5);
    ballSpinX = targetSide * 1.6;
    ballTopspin = 1.1;
    nexusAudio.playGolfStrike(0.5);
  };

  const performPlayerShot = (shotType: 'forehand' | 'backhand' | 'smash' | 'drop', aimX: number) => {
    // Player must hit on their side after the ball bounces once (unless soft block)
    if (bPos.z < 0.25) return;
    if (Math.hypot(bPos.x - px, bPos.z - (pz - 0.5)) > 2.35) return;
    if (bounceCountOnSide === 0 && bPos.z < TABLE_HALF_L - 0.35 && shotType !== 'smash') {
      awardPoint('ai', 'VOLLEY FAULT (LET IT BOUNCE)');
      return;
    }

    const diff = getDifficultyProfile(difficulty);
    isServeFlight = false;
    lastHitter = 'player';
    bounceCountOnSide = 0;
    rallyCount += 1;
    if (rallyCount > longestRally) longestRally = rallyCount;
    pSwing = 1.0;

    const sideTarget = THREE.MathUtils.clamp(aimX * 1.55, -TABLE_HALF_W + 0.35, TABLE_HALF_W - 0.35);
    const speedZ = shotType === 'smash' ? -11.4 : shotType === 'drop' ? -5.3 : -8.2;
    const flightT = Math.abs((-TABLE_HALF_L * 0.55 - bPos.z) / speedZ);
    const targetY = TABLE_Y + 0.16;
    const vy = shotType === 'smash' ? -0.35 : (targetY - bPos.y - 0.5 * (GRAVITY - (shotType === 'forehand' ? 1.8 : 0)) * flightT * flightT) / Math.max(0.25, flightT);

    // Slight human aim variance if moving quickly
    const errorX = (Math.random() - 0.5) * (0.35 - diff.shotAccuracy * 0.2);
    bVel.set(
      (sideTarget - bPos.x) / Math.max(0.28, flightT) + errorX,
      THREE.MathUtils.clamp(vy, -1.2, 5.2),
      speedZ,
    );
    ballTopspin = shotType === 'forehand' ? 3.2 : shotType === 'smash' ? 4.4 : shotType === 'backhand' ? -1.4 : 0.4;
    ballSpinX = shotType === 'backhand' ? -2.0 : shotType === 'forehand' ? 1.6 : 0;
    nexusAudio.playGolfStrike(shotType === 'smash' ? 0.95 : 0.6);
    setCallout(
      shotType === 'smash' ? 'SMASH!' : shotType === 'drop' ? 'DROP SHOT' : shotType === 'backhand' ? 'BACKHAND CHOP' : 'TOPSPIN DRIVE',
      shotType === 'smash' ? 'gold' : 'green',
      0.85,
    );
  };

  const reset = () => {
    playerPts = 0;
    aiPts = 0;
    playerGames = 0;
    aiGames = 0;
    initialGameServer = 'player';
    server = 'player';
    pWinners = 0;
    aWinners = 0;
    pErrors = 0;
    aErrors = 0;
    letsCount = 0;
    longestRally = 0;
    setupPoint();
  };

  reset();

  return {
    id: 'table_tennis',
    group,
    reset,
    setDifficulty(d: DifficultyLevel) {
      difficulty = d;
    },
    setMatchMode(modeId: string, config?: { targetScore?: number; durationSec?: number; division?: string }) {
      matchMode = modeId;
      targetPoints = config?.targetScore && config.targetScore >= 5 ? config.targetScore : 11;
      reset();
      setCallout(`${modeId.replace(/_/g, ' ').toUpperCase()} — FIRST TO ${targetPoints}`, 'gold', 2.0);
    },
    setPlayerStyle(style) {
      player.applyLiveAppearance(style);
    },
    update(dt: number, elapsed: number, input: InputState, camera: THREE.PerspectiveCamera): SportHudState {
      const clampedDt = Math.min(dt, 0.05);
      const diff = getDifficultyProfile(difficulty);

      if (calloutTimer > 0) {
        calloutTimer -= clampedDt;
        if (calloutTimer <= 0 && phase === 'rally') callout = null;
      }

      if (phase === 'match_over') {
        const winner = playerGames > aiGames ? 'you' : 'opp';
        return {
          sport: 'table_tennis',
          primaryLabel: `YOU (${playerGames}G)`,
          primaryScore: String(playerPts),
          secondaryLabel: `OPP (${aiGames}G)`,
          secondaryScore: String(aiPts),
          metaLabel: 'FINAL',
          metaValue: `BEST R${longestRally}`,
          statusTag: winner === 'you' ? 'ITTF Match Won! (Best of 5)' : 'Match Lost — Rematch',
          callout: `FINAL  ${playerGames} - ${aiGames} GAMES`,
          calloutTone: winner === 'you' ? 'gold' : 'red',
          actionLabel: 'REMATCH',
          buttons: [{ id: 'primary', label: 'REMATCH', hotkey: 'R', tone: 'amber' }],
          hint: 'Press R or Rematch to start a new match.',
          powerCharge: null,
          sweetSpot: null,
          streak: longestRally,
          roundOver: true,
          winner,
          matchStats: buildStats(),
        };
      }

      // Movement
      let moveX = input.joystickX;
      let moveZ = input.joystickY;
      if (input.keys['KeyA'] || input.keys['ArrowLeft']) moveX -= 1;
      if (input.keys['KeyD'] || input.keys['ArrowRight']) moveX += 1;
      if (input.keys['KeyW'] || input.keys['ArrowUp']) moveZ -= 1;
      if (input.keys['KeyS'] || input.keys['ArrowDown']) moveZ += 1;
      const moveSpeed = input.sprintDown ? 6.4 : 4.9;
      px = THREE.MathUtils.clamp(px + moveX * moveSpeed * clampedDt, -TABLE_HALF_W - 1.15, TABLE_HALF_W + 1.15);
      pz = THREE.MathUtils.clamp(pz + moveZ * moveSpeed * clampedDt, TABLE_HALF_L + 0.3, TABLE_HALF_L + 2.35);

      if (phase === 'pause') {
        pauseTimer -= clampedDt;
        if (pauseTimer <= 0) setupPoint();
      } else if (phase === 'serve') {
        if (server === 'player') {
          bPos.set(px + 0.25, TABLE_Y + 0.34, TABLE_HALF_L - 0.15);
          if (input.actionPressed || input.secondaryPressed || input.tertiaryPressed) {
            performPlayerServe(moveX);
          }
        } else {
          aiServeTimer -= clampedDt;
          bPos.set(ax - 0.25, TABLE_Y + 0.34, -TABLE_HALF_L + 0.15);
          if (aiServeTimer <= 0) performAiServe();
        }
      } else if (phase === 'rally') {
        // Player shot triggers
        if (lastHitter === 'ai') {
          if (input.actionPressed) performPlayerShot('forehand', moveX);
          else if (input.secondaryPressed) performPlayerShot('backhand', moveX);
          else if (input.tertiaryPressed) performPlayerShot('smash', moveX);
          else if (input.quaternaryPressed) performPlayerShot('drop', moveX);
        }

        // Physics update with gravity + Magnus topspin + sidespin
        const prevZ = bPos.z;
        const prevY = bPos.y;
        bVel.x += ballSpinX * clampedDt * 0.45;
        bVel.y += (GRAVITY - ballTopspin) * clampedDt;
        bPos.addScaledVector(bVel, clampedDt);

        // Net check when crossing z = 0
        if ((prevZ > 0 && bPos.z <= 0) || (prevZ < 0 && bPos.z >= 0)) {
          if (bPos.y < TABLE_Y + NET_H + BALL_R * 0.6) {
            if (bPos.y >= TABLE_Y + NET_H - 0.09) {
              // Net cord clip!
              if (isServeFlight) {
                serveClippedNet = true;
                bVel.multiplyScalar(0.88);
              } else {
                bVel.z *= 0.85;
                bVel.y = Math.abs(bVel.y) * 0.4 + 1.0;
              }
              nexusAudio.playCourtBounce();
            } else {
              // Dead net hit -> point lost
              awardPoint(lastHitter === 'player' ? 'ai' : 'player', 'INTO THE NET');
            }
          }
        }

        // Table surface bounce detection
        const overTable = Math.abs(bPos.x) <= TABLE_HALF_W + BALL_R && Math.abs(bPos.z) <= TABLE_HALF_L + BALL_R;
        if (overTable && prevY >= TABLE_Y + BALL_R - 0.02 && bPos.y <= TABLE_Y + BALL_R && bVel.y < 0) {
          bPos.y = TABLE_Y + BALL_R;
          bVel.y = Math.max(2.9, Math.abs(bVel.y) * 0.78);
          nexusAudio.playCourtBounce();

          const onPlayerSide = bPos.z > 0;
          if (isServeFlight) {
            if ((lastHitter === 'player' && onPlayerSide) || (lastHitter === 'ai' && !onPlayerSide)) {
              if (!serveBounceOwn) {
                serveBounceOwn = true;
                // Re-arc nicely over net on the serve bounce!
                bVel.y = Math.max(bVel.y, 4.05);
              } else {
                awardPoint(lastHitter === 'player' ? 'ai' : 'player', 'SERVICE FAULT (DOUBLE OWN)');
              }
            } else {
              serveBounceOpp = true;
              if (serveClippedNet) {
                letsCount += 1;
                phase = 'pause';
                pauseTimer = 1.1;
                setCallout('LET — REPLAY SERVE!', 'gold', 1.2);
                nexusAudio.playScoreChime(false);
              } else {
                isServeFlight = false;
                bounceCountOnSide = 1;
              }
            }
          } else {
            // Normal rally bounce rules
            if ((lastHitter === 'player' && onPlayerSide) || (lastHitter === 'ai' && !onPlayerSide)) {
              awardPoint(lastHitter === 'player' ? 'ai' : 'player', 'HIT OWN SIDE');
            } else {
              bounceCountOnSide += 1;
              if (bounceCountOnSide >= 2) {
                awardPoint(lastHitter, 'DOUBLE BOUNCE WINNER', true);
              }
            }
          }
        }

        // Out / Floor bounds
        if (bPos.y < BALL_R + 0.05) {
          if (isServeFlight && (!serveBounceOwn || !serveBounceOpp)) {
            awardPoint(lastHitter === 'player' ? 'ai' : 'player', 'SERVICE FAULT');
          } else if (bounceCountOnSide === 0) {
            awardPoint(lastHitter === 'player' ? 'ai' : 'player', 'OUT OF BOUNDS');
          } else {
            awardPoint(lastHitter, 'CLEAN WINNER', true);
          }
        }

        // AI positioning & return logic
        const aiTargetX = lastHitter === 'player' ? THREE.MathUtils.clamp(bPos.x, -TABLE_HALF_W - 0.8, TABLE_HALF_W + 0.8) : 0;
        ax = THREE.MathUtils.damp(ax, aiTargetX, 5.2 * diff.speedMult, clampedDt);

        if (phase === 'rally' && lastHitter === 'player' && !isServeFlight && bPos.z < -0.6 && bounceCountOnSide >= 1) {
          if (Math.hypot(bPos.x - ax, bPos.z - (az + 0.7)) < 1.95 && bPos.y < TABLE_Y + 1.45) {
            // Natural difficulty-based mistake check
            if (Math.random() < diff.errorRate * 0.55) {
              // AI misses wide or long!
              lastHitter = 'ai';
              bounceCountOnSide = 0;
              bVel.set((Math.random() > 0.5 ? 1 : -1) * 4.5, 2.8, 7.6);
              aSwing = 1.0;
              nexusAudio.playGolfStrike(0.5);
            } else {
              lastHitter = 'ai';
              bounceCountOnSide = 0;
              rallyCount += 1;
              if (rallyCount > longestRally) longestRally = rallyCount;
              aSwing = 1.0;

              const aim = (Math.random() - 0.5) * (TABLE_HALF_W * 1.45);
              const speedZ = 7.4 + diff.aggression * 1.8;
              const flightT = Math.max(0.32, (TABLE_HALF_L * 0.55 - bPos.z) / speedZ);
              const vy = ((TABLE_Y + 0.16) - bPos.y - 0.5 * GRAVITY * flightT * flightT) / flightT;
              bVel.set((aim - bPos.x) / flightT, THREE.MathUtils.clamp(vy, -0.5, 4.9), speedZ);
              ballTopspin = 1.6 * diff.aggression;
              ballSpinX = (Math.random() - 0.5) * 1.5;
              nexusAudio.playGolfStrike(0.55);
            }
          }
        }
      }

      // Smooth blended athlete animations
      pSwing = Math.max(0, pSwing - clampedDt * 4.2);
      aSwing = Math.max(0, aSwing - clampedDt * 4.2);
      const pStride = Math.hypot(moveX, moveZ) > 0.1 ? Math.sin(elapsed * 15) * 0.42 : 0;
      player.leftHip.rotation.x = THREE.MathUtils.damp(player.leftHip.rotation.x, pStride, 12, clampedDt);
      player.rightHip.rotation.x = THREE.MathUtils.damp(player.rightHip.rotation.x, -pStride, 12, clampedDt);
      player.rightShoulder.rotation.x = THREE.MathUtils.damp(
        player.rightShoulder.rotation.x,
        pSwing > 0 ? -2.0 + (1 - pSwing) * 2.1 : -0.45,
        14,
        clampedDt,
      );
      ai.rightShoulder.rotation.x = THREE.MathUtils.damp(
        ai.rightShoulder.rotation.x,
        aSwing > 0 ? -2.0 + (1 - aSwing) * 2.1 : -0.45,
        14,
        clampedDt,
      );
      player.root.position.set(px, 0, pz);
      playerPaddle.position.y = 1.15 + Math.sin(pSwing * Math.PI) * 0.18;
      playerPaddle.rotation.z = Math.sin(pSwing * Math.PI) * 0.65;

      ai.root.position.set(ax, 0, az);
      aiPaddle.position.y = 1.15 + Math.sin(aSwing * Math.PI) * 0.18;
      aiPaddle.rotation.z = -Math.sin(aSwing * Math.PI) * 0.65;

      // Update ball & contact shadow (projects onto table if over table, else floor)
      ball.position.copy(bPos);
      const onTableNow = Math.abs(bPos.x) <= TABLE_HALF_W && Math.abs(bPos.z) <= TABLE_HALF_L;
      ballShadow.position.set(bPos.x, onTableNow ? TABLE_Y + 0.015 : 0.025, bPos.z);

      // Crisp broadcast endline angle looking across the whole table
      camera.position.x = THREE.MathUtils.damp(camera.position.x, px * 0.35, 5, clampedDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 3.35, 5, clampedDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, TABLE_HALF_L + 4.35, 5, clampedDt);
      _lookTmp.set(0, TABLE_Y + 0.25, -0.3);
      camera.lookAt(_lookTmp);

      const isDeuce = playerPts >= targetPoints - 1 && aiPts >= targetPoints - 1;
      const buttons: SportButtonDef[] =
        phase === 'serve'
          ? [{ id: 'primary', label: 'SERVE', subLabel: 'Own Side First', hotkey: 'Space', tone: 'amber' }]
          : [
              { id: 'primary', label: 'FOREHAND', subLabel: 'Topspin', hotkey: 'Space', tone: 'emerald' },
              { id: 'secondary', label: 'BACKHAND', subLabel: 'Chop', hotkey: 'E', tone: 'sky' },
              { id: 'tertiary', label: 'SMASH', subLabel: 'Fast', hotkey: 'F', tone: 'rose' },
              { id: 'quaternary', label: 'DROP', subLabel: 'Short', hotkey: 'C', tone: 'amber' },
            ];

      return {
        sport: 'table_tennis',
        primaryLabel: `YOU (${playerGames}G)`,
        primaryScore: String(playerPts),
        secondaryLabel: `OPP (${aiGames}G)`,
        secondaryScore: String(aiPts),
        metaLabel: isDeuce ? 'DEUCE (1-PT ROT)' : `FIRST TO ${targetPoints}`,
        metaValue: `${server === 'player' ? 'YOUR SERVE' : 'OPP SERVE'} • R${rallyCount}`,
        statusTag: `${matchMode.replace(/_/g, ' ').toUpperCase()} • ITTF Rules: Bounce own side on serve, switch every ${isDeuce ? '1 pt' : '2 pts'} • Diff: ${diff.label}`,
        callout,
        calloutTone,
        actionLabel: phase === 'serve' ? 'SERVE' : 'FOREHAND',
        buttons,
        hint: 'Move: WASD / Stick  •  Serve: Space  •  Rally: FOREHAND (Space), BACKHAND (E), SMASH (F), DROP (C)',
        powerCharge: null,
        sweetSpot: null,
        streak: rallyCount,
        matchStats: buildStats(),
      };
    },
    dispose() {
      tableTex.dispose();
      player.dispose();
      ai.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
