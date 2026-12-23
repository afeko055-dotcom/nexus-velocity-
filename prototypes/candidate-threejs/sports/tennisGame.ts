import * as THREE from 'three';
import { nexusAudio } from '../audio';
import { SportsTextureSet } from '../sportsTextures';
import { DifficultyLevel, getDifficultyProfile, InputState, SportButtonDef, SportGameModule, SportHudState } from '../types';
import { ArticulatedAthlete, createRealisticAthlete } from './athleteModel';

const COURT_HALF_W = 5.48;
const SINGLES_HALF_W = 4.115;
const COURT_HALF_L = 11.885;
const SERVICE_LINE_Z = 6.4;
const NET_HEIGHT = 0.96;
const GRAVITY = -19.5;
const BALL_RADIUS = 0.085;
const TENNIS_POINTS = ['Love', '15', '30', '40'];

interface PlayerState {
  athlete: ArticulatedAthlete;
  x: number;
  z: number;
  swingTimer: number;
  swingType: 'forehand' | 'backhand' | 'lob' | 'smash' | 'drop' | 'serve';
}

export function createTennisGame(textures: SportsTextureSet): SportGameModule {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Regulation Hard Court Surface
  const courtGeo = new THREE.PlaneGeometry(18, 34);
  const courtMat = new THREE.MeshStandardMaterial({
    map: textures.tennisCourtMap,
    normalMap: textures.tennisCourtNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.72,
    metalness: 0.06,
  });
  const court = new THREE.Mesh(courtGeo, courtMat);
  court.rotation.x = -Math.PI / 2;
  court.receiveShadow = true;
  group.add(court);

  // Woven Tennis Net with Posts, White Tape & Center Strap
  const netPostGeo = new THREE.CylinderGeometry(0.065, 0.065, 1.12, 10);
  const netPostMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.72 });
  const netGeo = new THREE.PlaneGeometry(12.2, 0.94);
  const netMat = new THREE.MeshStandardMaterial({
    map: textures.netAlphaMap,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.85,
  });
  const tapeGeo = new THREE.BoxGeometry(12.24, 0.08, 0.04);
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const strapGeo = new THREE.BoxGeometry(0.06, 0.94, 0.05);

  const postL = new THREE.Mesh(netPostGeo, netPostMat);
  postL.position.set(-6.12, 0.56, 0);
  postL.castShadow = true;
  const postR = new THREE.Mesh(netPostGeo, netPostMat);
  postR.position.set(6.12, 0.56, 0);
  postR.castShadow = true;
  const netMesh = new THREE.Mesh(netGeo, netMat);
  netMesh.position.set(0, 0.47, 0);
  const topTape = new THREE.Mesh(tapeGeo, tapeMat);
  topTape.position.set(0, 0.96, 0);
  const centerStrap = new THREE.Mesh(strapGeo, tapeMat);
  centerStrap.position.set(0, 0.47, 0);
  group.add(postL, postR, netMesh, topTape, centerStrap);

  // Umpire Chair + Player Bench
  const chairGroup = new THREE.Group();
  chairGroup.position.set(-7.6, 0, 0);
  const chairLegGeo = new THREE.BoxGeometry(0.1, 2.2, 0.1);
  const chairSeatGeo = new THREE.BoxGeometry(0.85, 0.14, 0.85);
  const chairBackGeo = new THREE.BoxGeometry(0.12, 0.72, 0.85);
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55 });
  for (const [cx, cz] of [
    [-0.36, -0.36],
    [0.36, -0.36],
    [-0.36, 0.36],
    [0.36, 0.36],
  ]) {
    const leg = new THREE.Mesh(chairLegGeo, netPostMat);
    leg.position.set(cx, 1.1, cz);
    leg.castShadow = true;
    chairGroup.add(leg);
  }
  const seat = new THREE.Mesh(chairSeatGeo, chairMat);
  seat.position.y = 2.2;
  seat.castShadow = true;
  const back = new THREE.Mesh(chairBackGeo, chairMat);
  back.position.set(-0.36, 2.6, 0);
  chairGroup.add(seat, back);
  group.add(chairGroup);

  // North advertising wall
  const boardGeo = new THREE.BoxGeometry(18.2, 1.0, 0.2);
  const boardMat = new THREE.MeshStandardMaterial({ map: textures.sponsorBannerMap, roughness: 0.55 });
  const backBoardN = new THREE.Mesh(boardGeo, boardMat);
  backBoardN.position.set(0, 0.5, -17.0);
  group.add(backBoardN);

  // Legal Serving / Receiving Zone Overlay (enforces real tennis rules visually!)
  const zoneGeo = new THREE.PlaneGeometry(1, 1);
  const zoneMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const legalZoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
  legalZoneMesh.rotation.x = -Math.PI / 2;
  legalZoneMesh.position.y = 0.02;
  group.add(legalZoneMesh);

  // Target diagonal service box highlight during serve!
  const svcTargetGeo = new THREE.PlaneGeometry(SINGLES_HALF_W, SERVICE_LINE_Z);
  const svcTargetMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const serviceBoxMesh = new THREE.Mesh(svcTargetGeo, svcTargetMat);
  serviceBoxMesh.rotation.x = -Math.PI / 2;
  serviceBoxMesh.position.y = 0.021;
  group.add(serviceBoxMesh);

  // Lifelike Articulated Human Tennis Players!
  const playerAthlete = createRealisticAthlete({
    jerseyColor: '#f8fafc',
    accentColor: '#0284c7',
    shortsHex: 0x0f172a,
    skinHex: 0xcf9a74,
    hairHex: 0x1e1612,
    shoeHex: 0xf8fafc,
    hasRacket: true,
    racketAccent: 0x0284c7,
    hasHeadband: true,
    isPlayerFacingAway: true,
    heightScale: 1.04,
  });
  const aiAthlete = createRealisticAthlete({
    jerseyColor: '#dc2626',
    accentColor: '#facc15',
    shortsHex: 0xf8fafc,
    skinHex: 0xdfa984,
    hairHex: 0x4b3421,
    shoeHex: 0x1e293b,
    hasRacket: true,
    racketAccent: 0xdc2626,
    hasHeadband: true,
    isPlayerFacingAway: false,
    heightScale: 1.04,
  });

  const player: PlayerState = { athlete: playerAthlete, x: 1.6, z: 12.6, swingTimer: 0, swingType: 'forehand' };
  const ai: PlayerState = { athlete: aiAthlete, x: -1.6, z: -12.6, swingTimer: 0, swingType: 'forehand' };
  group.add(playerAthlete.root, aiAthlete.root);

  // Optic-Yellow Tennis Ball + Contact Shadow + Landing Ring
  const ballGeo = new THREE.SphereGeometry(BALL_RADIUS * 1.45, 16, 14);
  const ballMat = new THREE.MeshStandardMaterial({
    color: 0xd9f99d,
    emissive: 0xa3e635,
    emissiveIntensity: 0.35,
    roughness: 0.58,
  });
  const ballMesh = new THREE.Mesh(ballGeo, ballMat);
  ballMesh.castShadow = true;
  group.add(ballMesh);

  const shadowGeo = new THREE.PlaneGeometry(0.68, 0.68);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const ballShadow = new THREE.Mesh(shadowGeo, shadowMat);
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.position.y = 0.025;
  group.add(ballShadow);

  const ringGeo = new THREE.RingGeometry(0.28, 0.42, 24);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const landingRing = new THREE.Mesh(ringGeo, ringMat);
  landingRing.rotation.x = -Math.PI / 2;
  landingRing.position.y = 0.03;
  landingRing.visible = false;
  group.add(landingRing);

  geometries.push(
    courtGeo,
    netPostGeo,
    netGeo,
    tapeGeo,
    strapGeo,
    chairLegGeo,
    chairSeatGeo,
    chairBackGeo,
    boardGeo,
    zoneGeo,
    svcTargetGeo,
    ballGeo,
    shadowGeo,
    ringGeo,
  );
  materials.push(courtMat, netPostMat, netMat, tapeMat, chairMat, boardMat, zoneMat, svcTargetMat, ballMat, shadowMat, ringMat);

  // Real Tennis Match State
  const ballPos = new THREE.Vector3(1.4, 1.35, 12.1);
  const ballVel = new THREE.Vector3();
  let phase: 'serve_player' | 'serve_ai' | 'serve_flight' | 'rally' | 'point_pause' = 'serve_player';
  let lastHitter: 'player' | 'ai' = 'player';
  let serveAttempt: 1 | 2 = 1;
  let bouncesOnSide = 0;
  let pointPauseTimer = 0;
  let rallyCount = 0;
  let bestRally = 0;
  let serveCharge = 0;
  let serveChargeDir = 1;
  let servingChargeActive = false;

  let difficulty: DifficultyLevel = 'professional';
  let matchMode = 'singles';
  let divisionLabel = '';
  let tieBreakMode = false;
  let clippedNetCord = false;
  let playerPts = 0;
  let aiPts = 0;
  let playerGames = 0;
  let aiGames = 0;
  let playerSets = 0;
  let aiSets = 0;
  let server: 'player' | 'ai' = 'player';
  let callout: string | null = '1ST SERVE — DEUCE';
  let calloutTone: 'gold' | 'green' | 'sky' | 'red' = 'sky';
  let calloutTimer = 2.6;
  let aiServeTimer = 0;

  // Even points = Deuce court (player right +X, ai left -X); Odd points = Ad court (player left -X, ai right +X)
  const isDeuceSide = () => (playerPts + aiPts) % 2 === 0;

  const setCallout = (msg: string, tone: 'gold' | 'green' | 'sky' | 'red', dur = 1.6) => {
    callout = msg;
    calloutTone = tone;
    calloutTimer = dur;
  };

  const formatScore = (me: number, opp: number) => {
    if (tieBreakMode) return String(me);
    if (me >= 3 && opp >= 3) {
      if (me === opp) return '40';
      if (me > opp) return 'AD';
      return '40';
    }
    return TENNIS_POINTS[Math.min(3, me)];
  };

  const positionForPoint = (keepAttempt = false) => {
    if (!keepAttempt) serveAttempt = 1;
    bouncesOnSide = 0;
    clippedNetCord = false;
    servingChargeActive = false;
    serveCharge = 0;
    if (!keepAttempt) rallyCount = 0;
    landingRing.visible = false;

    const deuce = isDeuceSide();
    // Player always plays on south side (+Z)
    player.x = deuce ? 1.85 : -1.85;
    player.z = server === 'player' ? COURT_HALF_L + 0.55 : COURT_HALF_L - 0.1;
    ai.x = deuce ? -1.85 : 1.85;
    ai.z = server === 'ai' ? -COURT_HALF_L - 0.55 : -COURT_HALF_L + 0.1;

    if (server === 'player') {
      phase = 'serve_player';
      ballPos.set(player.x - 0.35, 1.38, player.z - 0.4);
      ballVel.set(0, 0, 0);
      setCallout(
        `${serveAttempt === 1 ? '1ST' : '2ND'} SERVE (${deuce ? 'DEUCE' : 'AD'})`,
        serveAttempt === 1 ? 'sky' : 'gold',
        2.0,
      );
    } else {
      phase = 'serve_ai';
      aiServeTimer = 1.15;
      ballPos.set(ai.x + 0.35, 1.38, ai.z + 0.4);
      ballVel.set(0, 0, 0);
      setCallout(
        `RECEIVE (${deuce ? 'DEUCE' : 'AD'} BOX)`,
        'gold',
        1.25,
      );
    }
  };

  const handleServeFault = (byPlayer: boolean, reason: string) => {
    if (serveAttempt === 1) {
      serveAttempt = 2;
      nexusAudio.playFault();
      setCallout(`${reason} — 2ND SERVE`, 'gold', 1.4);
      phase = 'point_pause';
      pointPauseTimer = 1.15;
      // Keep server & point scores, re-serve with attempt = 2
      nextPauseAction = () => positionForPoint(true);
    } else {
      awardPoint(byPlayer ? 'ai' : 'player', 'DOUBLE FAULT!');
    }
  };

  let nextPauseAction: (() => void) | null = null;

  const awardPoint = (winner: 'player' | 'ai', reason: string) => {
    if (phase === 'point_pause') return;
    phase = 'point_pause';
    pointPauseTimer = 1.45;
    nextPauseAction = () => positionForPoint(false);
    if (rallyCount > bestRally) bestRally = rallyCount;

    if (winner === 'player') {
      playerPts += 1;
      nexusAudio.playCrowdCheer();
      nexusAudio.playScoreChime(false);
    } else {
      aiPts += 1;
      nexusAudio.playFault();
    }

    let wonGame = false;
    if (tieBreakMode) {
      if (playerPts >= 7 && playerPts - aiPts >= 2) {
        playerSets += 1;
        playerGames = 0;
        aiGames = 0;
        playerPts = 0;
        aiPts = 0;
        tieBreakMode = false;
        wonGame = true;
        server = server === 'player' ? 'ai' : 'player';
        setCallout('TIE-BREAK SET WON! 🏆', 'gold', 2.4);
        nexusAudio.playScoreChime(true);
      } else if (aiPts >= 7 && aiPts - playerPts >= 2) {
        aiSets += 1;
        playerGames = 0;
        aiGames = 0;
        playerPts = 0;
        aiPts = 0;
        tieBreakMode = false;
        wonGame = true;
        server = server === 'player' ? 'ai' : 'player';
        setCallout('TIE-BREAK LOST', 'red', 2.2);
      }
    } else if (playerPts >= 4 && playerPts - aiPts >= 2) {
      playerGames += 1;
      playerPts = 0;
      aiPts = 0;
      wonGame = true;
      server = server === 'player' ? 'ai' : 'player';
      if (playerGames === 6 && aiGames === 6) {
        tieBreakMode = true;
        setCallout('TIE-BREAK (TO 7)!', 'gold', 2.1);
      } else if (playerGames >= 6 && playerGames - aiGames >= 2) {
        playerSets += 1;
        playerGames = 0;
        aiGames = 0;
        setCallout('SET WON! 🏆', 'gold', 2.2);
      } else {
        setCallout('GAME YOU!', 'green', 1.9);
      }
      nexusAudio.playScoreChime(true);
    } else if (aiPts >= 4 && aiPts - playerPts >= 2) {
      aiGames += 1;
      playerPts = 0;
      aiPts = 0;
      wonGame = true;
      server = server === 'player' ? 'ai' : 'player';
      if (playerGames === 6 && aiGames === 6) {
        tieBreakMode = true;
        setCallout('TIE-BREAK (TO 7)!', 'gold', 2.1);
      } else if (aiGames >= 6 && aiGames - playerGames >= 2) {
        aiSets += 1;
        playerGames = 0;
        aiGames = 0;
        setCallout('SET LOST', 'red', 2.0);
      } else {
        setCallout('GAME OPPONENT', 'red', 1.8);
      }
    }

    if (!wonGame) {
      if (playerPts >= 3 && aiPts >= 3 && playerPts === aiPts) {
        setCallout('DEUCE!', 'gold', 1.5);
      } else {
        setCallout(reason, winner === 'player' ? 'green' : 'red', 1.45);
      }
    }
  };

  const launchServe = (fromPlayer: boolean, powerMult: number, aimOffset: number) => {
    const deuce = isDeuceSide();
    // Diagonal target service box center
    const boxCenterX = fromPlayer
      ? deuce
        ? -SINGLES_HALF_W * 0.5
        : SINGLES_HALF_W * 0.5
      : deuce
        ? SINGLES_HALF_W * 0.5
        : -SINGLES_HALF_W * 0.5;
    const targetX = THREE.MathUtils.clamp(
      boxCenterX + aimOffset * 1.45,
      fromPlayer ? (deuce ? -SINGLES_HALF_W + 0.25 : 0.25) : deuce ? 0.25 : -SINGLES_HALF_W + 0.25,
      fromPlayer ? (deuce ? -0.25 : SINGLES_HALF_W - 0.25) : deuce ? SINGLES_HALF_W - 0.25 : -0.25,
    );
    // Slightly over-hit power > 0.94 can fault long!
    const faultLong = fromPlayer && powerMult > 0.94 ? 1.8 : 0;
    const targetZ = fromPlayer ? -4.8 - powerMult * 1.1 - faultLong : 4.8 + powerMult * 0.9;
    const flightTime = 0.86 - powerMult * 0.2;

    ballPos.y = 2.45; // Overhead serve contact point!
    ballVel.x = (targetX - ballPos.x) / flightTime;
    ballVel.z = (targetZ - ballPos.z) / flightTime;
    ballVel.y = (0.08 - ballPos.y - 0.5 * GRAVITY * flightTime * flightTime) / flightTime;

    lastHitter = fromPlayer ? 'player' : 'ai';
    bouncesOnSide = 0;
    rallyCount = 1;
    phase = 'serve_flight';

    if (fromPlayer) {
      player.swingTimer = 0.36;
      player.swingType = 'serve';
      nexusAudio.playRacketHit(0.95);
    } else {
      ai.swingTimer = 0.36;
      ai.swingType = 'serve';
      nexusAudio.playRacketHit(0.8);
    }

    landingRing.position.set(targetX, 0.03, targetZ);
    landingRing.visible = !fromPlayer;
  };

  const launchShot = (
    fromPlayer: boolean,
    aimX: number,
    shotType: 'forehand' | 'backhand' | 'lob' | 'smash' | 'drop',
  ) => {
    const startZ = ballPos.z;
    const targetZ = fromPlayer
      ? shotType === 'drop'
        ? -3.4
        : shotType === 'lob'
          ? -10.8
          : shotType === 'smash'
            ? -8.6
            : -9.5
      : shotType === 'drop'
        ? 3.8
        : 9.4;
    const targetX = THREE.MathUtils.clamp(aimX, -SINGLES_HALF_W + 0.3, SINGLES_HALF_W - 0.3);
    const flightTime =
      shotType === 'lob' ? 1.48 : shotType === 'drop' ? 0.94 : shotType === 'smash' ? 0.72 : 1.04;

    ballVel.x = (targetX - ballPos.x) / flightTime;
    ballVel.z = (targetZ - startZ) / flightTime;
    ballVel.y =
      (0.08 - ballPos.y - 0.5 * GRAVITY * flightTime * flightTime) / flightTime +
      (shotType === 'smash' ? -0.9 : shotType === 'backhand' ? 0.4 : 0);

    lastHitter = fromPlayer ? 'player' : 'ai';
    bouncesOnSide = 0;
    rallyCount += 1;

    if (fromPlayer) {
      player.swingTimer = 0.3;
      player.swingType = shotType;
      nexusAudio.playRacketHit(shotType === 'smash' ? 1.0 : shotType === 'drop' ? 0.38 : 0.72);
    } else {
      ai.swingTimer = 0.3;
      ai.swingType = shotType;
      nexusAudio.playRacketHit(0.68);
    }

    landingRing.position.set(targetX, 0.03, targetZ);
    landingRing.visible = !fromPlayer;
  };

  const updateAthletePose = (st: PlayerState, moving: boolean, elapsed: number, dt: number) => {
    const a = st.athlete;
    const stride = moving ? Math.sin(elapsed * 14) * 0.52 : 0;
    a.leftHip.rotation.x = stride;
    a.rightHip.rotation.x = -stride;
    a.leftKnee.rotation.x = moving ? Math.max(0, -Math.cos(elapsed * 14) * 0.65) : 0.14;
    a.rightKnee.rotation.x = moving ? Math.max(0, Math.cos(elapsed * 14) * 0.65) : 0.14;

    if (st.swingTimer > 0) {
      st.swingTimer = Math.max(0, st.swingTimer - dt);
      const t = 1 - st.swingTimer / (st.swingType === 'serve' ? 0.36 : 0.3);
      if (st.swingType === 'serve') {
        a.rightShoulder.rotation.x = -2.6 + t * 2.8;
        a.rightElbow.rotation.x = -0.25;
        a.leftShoulder.rotation.x = -2.2 + t * 1.4;
        a.torsoPivot.rotation.x = -0.18 + t * 0.38;
      } else if (st.swingType === 'lob') {
        a.rightShoulder.rotation.x = 0.4 - Math.sin(t * Math.PI) * 2.4;
        a.rightShoulder.rotation.z = -0.35;
        a.torsoPivot.rotation.y = (t - 0.5) * 0.9;
      } else {
        a.rightShoulder.rotation.x = -0.75 + Math.sin(t * Math.PI) * 1.9;
        a.rightShoulder.rotation.y = (t - 0.5) * 1.65;
        a.rightElbow.rotation.x = -0.45;
        a.torsoPivot.rotation.y = (t - 0.5) * 1.1;
      }
    } else {
      a.rightShoulder.rotation.x = THREE.MathUtils.damp(a.rightShoulder.rotation.x, -0.35, 10, dt);
      a.rightShoulder.rotation.y = THREE.MathUtils.damp(a.rightShoulder.rotation.y, 0.25, 10, dt);
      a.rightShoulder.rotation.z = THREE.MathUtils.damp(a.rightShoulder.rotation.z, -0.18, 10, dt);
      a.rightElbow.rotation.x = THREE.MathUtils.damp(a.rightElbow.rotation.x, -0.65, 10, dt);
      a.leftShoulder.rotation.x = THREE.MathUtils.damp(a.leftShoulder.rotation.x, -0.28, 10, dt);
      a.torsoPivot.rotation.x = THREE.MathUtils.damp(a.torsoPivot.rotation.x, moving ? 0.14 : 0.08, 10, dt);
      a.torsoPivot.rotation.y = THREE.MathUtils.damp(a.torsoPivot.rotation.y, 0, 10, dt);
    }

    a.root.position.set(st.x, 0, st.z);
  };

  const reset = () => {
    playerPts = 0;
    aiPts = 0;
    playerGames = 0;
    aiGames = 0;
    playerSets = 0;
    aiSets = 0;
    server = 'player';
    bestRally = 0;
    nextPauseAction = null;
    positionForPoint(false);
  };

  reset();

  return {
    id: 'tennis',
    group,
    reset,
    setDifficulty(d: DifficultyLevel) {
      difficulty = d;
    },
    setMatchMode(modeId: string, config?: { targetScore?: number; durationSec?: number; division?: string }) {
      matchMode = modeId;
      divisionLabel = config?.division || '';
      reset();
      callout = divisionLabel ? `VETERANS ${divisionLabel.toUpperCase()} — SERVE` : `${modeId.replace(/_/g, ' ').toUpperCase()} — 1ST SERVE`;
      calloutTone = 'gold';
      calloutTimer = 2.4;
    },
    setPlayerStyle(style) {
      player.athlete.applyLiveAppearance(style);
    },
    update(dt: number, elapsed: number, input: InputState, camera: THREE.PerspectiveCamera): SportHudState {
      const clampedDt = Math.min(dt, 0.05);
      if (calloutTimer > 0) {
        calloutTimer -= clampedDt;
        if (calloutTimer <= 0 && phase === 'rally') callout = null;
      }

      const deuce = isDeuceSide();

      // Player Movement (WASD / Arrows / Touch Joystick)
      let moveX = input.joystickX;
      let moveZ = input.joystickY;
      if (input.keys['KeyA'] || input.keys['ArrowLeft']) moveX -= 1;
      if (input.keys['KeyD'] || input.keys['ArrowRight']) moveX += 1;
      if (input.keys['KeyW'] || input.keys['ArrowUp']) moveZ -= 1;
      if (input.keys['KeyS'] || input.keys['ArrowDown']) moveZ += 1;
      const moveSpeed = input.sprintDown ? 10.2 : 8.2;
      const mag = Math.hypot(moveX, moveZ);
      if (mag > 1) {
        moveX /= mag;
        moveZ /= mag;
      }

      player.x += moveX * moveSpeed * clampedDt;
      player.z += moveZ * moveSpeed * clampedDt;

      // STRICT REAL TENNIS AREA RESTRICTIONS:
      if (phase === 'serve_player') {
        // Must stay behind baseline AND inside correct Deuce (right) or Ad (left) serving lane!
        const minX = deuce ? 0.25 : -SINGLES_HALF_W + 0.1;
        const maxX = deuce ? SINGLES_HALF_W - 0.1 : -0.25;
        player.x = THREE.MathUtils.clamp(player.x, minX, maxX);
        player.z = THREE.MathUtils.clamp(player.z, COURT_HALF_L + 0.15, COURT_HALF_L + 2.8);

        legalZoneMesh.visible = true;
        legalZoneMesh.scale.set(maxX - minX, 2.65, 1);
        legalZoneMesh.position.set((minX + maxX) * 0.5, 0.025, COURT_HALF_L + 1.48);
        zoneMat.color.setHex(0x38bdf8);

        serviceBoxMesh.visible = true;
        serviceBoxMesh.position.set(deuce ? -SINGLES_HALF_W * 0.5 : SINGLES_HALF_W * 0.5, 0.022, -SERVICE_LINE_Z * 0.5);
      } else if (phase === 'serve_ai') {
        // Receiver must stay inside/behind the diagonal receiving side until opponent hits!
        const minX = deuce ? 0.2 : -COURT_HALF_W - 0.5;
        const maxX = deuce ? COURT_HALF_W + 0.5 : -0.2;
        player.x = THREE.MathUtils.clamp(player.x, minX, maxX);
        player.z = THREE.MathUtils.clamp(player.z, 7.6, COURT_HALF_L + 3.0);

        legalZoneMesh.visible = true;
        legalZoneMesh.scale.set(maxX - minX, COURT_HALF_L + 3.0 - 7.6, 1);
        legalZoneMesh.position.set((minX + maxX) * 0.5, 0.025, (7.6 + COURT_HALF_L + 3.0) * 0.5);
        zoneMat.color.setHex(0x22c55e);

        serviceBoxMesh.visible = false;
      } else {
        // Open court rally play!
        player.x = THREE.MathUtils.clamp(player.x, -COURT_HALF_W - 2.2, COURT_HALF_W + 2.2);
        player.z = THREE.MathUtils.clamp(player.z, 1.35, COURT_HALF_L + 3.2);
        legalZoneMesh.visible = false;
        serviceBoxMesh.visible = false;
      }

      // Phase Logic
      if (phase === 'serve_player') {
        ballPos.set(player.x - 0.35, servingChargeActive ? 1.55 + serveCharge * 1.1 : 1.36 + Math.sin(elapsed * 4.5) * 0.07, player.z - 0.4);
        if (input.actionDown || input.jumpQueued) {
          input.jumpQueued = false;
          servingChargeActive = true;
        }
        if (servingChargeActive) {
          serveCharge += serveChargeDir * clampedDt * 1.25;
          if (serveCharge >= 1) {
            serveCharge = 1;
            serveChargeDir = -1;
          } else if (serveCharge <= 0.2) {
            serveCharge = 0.2;
            serveChargeDir = 1;
          }
          if (input.actionReleased) {
            servingChargeActive = false;
            launchServe(true, serveCharge, moveX);
            serveCharge = 0;
          }
        }
      } else if (phase === 'serve_ai') {
        aiServeTimer -= clampedDt;
        ballPos.set(ai.x + 0.35, 1.38 + Math.sin(elapsed * 5) * 0.08, ai.z + 0.4);
        if (aiServeTimer <= 0) {
          launchServe(false, 0.68, (Math.random() - 0.5) * 0.9);
        }
      } else if (phase === 'point_pause') {
        pointPauseTimer -= clampedDt;
        ballVel.y += GRAVITY * clampedDt;
        ballPos.addScaledVector(ballVel, clampedDt);
        if (ballPos.y < BALL_RADIUS) {
          ballPos.y = BALL_RADIUS;
          ballVel.y = -ballVel.y * 0.55;
          ballVel.x *= 0.85;
          ballVel.z *= 0.85;
        }
        if (pointPauseTimer <= 0 && nextPauseAction) {
          const fn = nextPauseAction;
          nextPauseAction = null;
          fn();
        }
      } else {
        // Active Serve Flight or Rally
        const prevZ = ballPos.z;
        ballVel.y += GRAVITY * clampedDt;
        ballPos.addScaledVector(ballVel, clampedDt);

        // Net check (includes official LET rule when serve clips top tape and lands IN!)
        let netTriggered = false;
        if ((prevZ > 0 && ballPos.z <= 0) || (prevZ < 0 && ballPos.z >= 0)) {
          if (Math.abs(ballPos.x) < 6.1 && ballPos.y < NET_HEIGHT + 0.06) {
            if (phase === 'serve_flight' && ballPos.y >= NET_HEIGHT - 0.08) {
              clippedNetCord = true;
              ballVel.y += 0.5;
            } else if (ballPos.y < NET_HEIGHT) {
              ballVel.z = -ballVel.z * 0.25;
              ballVel.y = Math.abs(ballVel.y) * 0.2;
              netTriggered = true;
              if (phase === 'serve_flight') {
                handleServeFault(lastHitter === 'player', 'NET FAULT');
              } else {
                awardPoint(lastHitter === 'player' ? 'ai' : 'player', lastHitter === 'player' ? 'NET FAULT' : 'NET! POINT YOU');
              }
            }
          }
        }

        // Ground Bounce & Service Box / In-Out checks
        if (!netTriggered && ballPos.y <= BALL_RADIUS) {
          ballPos.y = BALL_RADIUS;
          ballVel.y = Math.abs(ballVel.y) * 0.72;
          ballVel.x *= 0.92;
          ballVel.z *= 0.92;
          nexusAudio.playCourtBounce();

          if (phase === 'serve_flight') {
            const onTargetZ = lastHitter === 'player'
              ? ballPos.z < -0.05 && ballPos.z >= -SERVICE_LINE_Z - 0.25
              : ballPos.z > 0.05 && ballPos.z <= SERVICE_LINE_Z + 0.25;
            const onTargetX = lastHitter === 'player'
              ? deuce
                ? ballPos.x <= 0.15 && ballPos.x >= -SINGLES_HALF_W - 0.25
                : ballPos.x >= -0.15 && ballPos.x <= SINGLES_HALF_W + 0.25
              : deuce
                ? ballPos.x >= -0.15 && ballPos.x <= SINGLES_HALF_W + 0.25
                : ballPos.x <= 0.15 && ballPos.x >= -SINGLES_HALF_W - 0.25;

            if (!onTargetZ || !onTargetX) {
              handleServeFault(lastHitter === 'player', 'FAULT');
            } else if (clippedNetCord) {
              setCallout('LET — REPLAY SERVE', 'gold', 1.3);
              phase = 'point_pause';
              pointPauseTimer = 1.1;
              nextPauseAction = () => positionForPoint(true);
            } else {
              phase = 'rally';
              bouncesOnSide = 1;
            }
          } else {
            const onPlayerSide = ballPos.z > 0;
            const isIn =
              Math.abs(ballPos.x) <= SINGLES_HALF_W + 0.28 &&
              Math.abs(ballPos.z) <= COURT_HALF_L + 0.28;

            if (bouncesOnSide === 0 && !isIn) {
              awardPoint(lastHitter === 'player' ? 'ai' : 'player', lastHitter === 'player' ? 'OUT' : 'OUT! POINT YOU');
            } else {
              bouncesOnSide += 1;
              if (bouncesOnSide >= 2) {
                awardPoint(onPlayerSide ? 'ai' : 'player', onPlayerSide ? 'WINNER OPPONENT' : 'WINNER! 🏆');
              }
            }
          }
        }

        // Player Return Swing Checks (Forehand, Backhand, Smash, Lob, Drop!)
        if (phase === 'rally') {
          const distToPlayer = Math.hypot(ballPos.x - player.x, ballPos.z - player.z);
          const pressedForehand = input.actionPressed || input.jumpQueued;
          const pressedBackhand = input.secondaryPressed;
          const pressedSmash = input.tertiaryPressed;
          const pressedLob = input.quaternaryPressed;
          const pressedDrop = input.quinaryPressed;
          if (pressedForehand) input.jumpQueued = false;

          if (pressedForehand || pressedBackhand || pressedSmash || pressedLob || pressedDrop) {
            if (lastHitter === 'ai' && distToPlayer < 2.85 && ballPos.y < 3.2) {
              const aimX = moveX !== 0 ? moveX * 3.7 : -ai.x * 0.72;
              const shotType = pressedDrop
                ? 'drop'
                : pressedLob
                  ? 'lob'
                  : pressedSmash
                    ? 'smash'
                    : pressedBackhand
                      ? 'backhand'
                      : 'forehand';
              launchShot(true, aimX, shotType);
              if (shotType === 'backhand') setCallout('BACKHAND SLICE!', 'sky', 0.8);
              if (shotType === 'smash') setCallout('OVERHEAD SMASH!', 'gold', 0.85);
              if (shotType === 'lob') setCallout('LOB SHOT!', 'sky', 0.8);
              if (shotType === 'drop') setCallout('DROP SHOT!', 'green', 0.8);
            } else {
              player.swingTimer = 0.26;
              nexusAudio.playRacketHit(0.22);
            }
          }

          // AI opponent returns scaled by 4-tier difficulty profile
          const diff = getDifficultyProfile(difficulty);
          const aiSpeed = 7.4 * diff.speedMult;
          const aiTargetX = lastHitter === 'player' ? ballPos.x : 0;
          const aiDx = aiTargetX - ai.x;
          if (Math.abs(aiDx) > 0.12) {
            ai.x += Math.sign(aiDx) * Math.min(Math.abs(aiDx), aiSpeed * clampedDt);
          }
          ai.x = THREE.MathUtils.clamp(ai.x, -COURT_HALF_W - 0.8, COURT_HALF_W + 0.8);
          ai.z = THREE.MathUtils.damp(ai.z, lastHitter === 'player' ? THREE.MathUtils.clamp(ballPos.z - 0.35, -12.8, -7.8) : -11.4, 4, clampedDt);

          if (lastHitter === 'player' && ballPos.z < -1.8) {
            const distToAi = Math.hypot(ballPos.x - ai.x, ballPos.z - ai.z);
            if (distToAi < 1.6 && ballPos.y < 2.3 && ballVel.z < 0) {
              const errorChance = Math.min(0.42, diff.errorRate + rallyCount * 0.018);
              if (Math.random() < errorChance) {
                launchShot(false, (Math.random() > 0.5 ? 1 : -1) * 5.2, 'forehand');
              } else {
                const aimX = (Math.random() - 0.5) * 6.8;
                launchShot(false, aimX, Math.random() < 0.2 ? 'lob' : 'forehand');
              }
            }
          }
        }
      }

      // Update lifelike articulated poses
      updateAthletePose(player, mag > 0.1, elapsed, clampedDt);
      updateAthletePose(ai, phase === 'rally' && Math.abs(ballPos.x - ai.x) > 0.2, elapsed, clampedDt);

      ballMesh.position.copy(ballPos);
      ballShadow.position.set(ballPos.x, 0.025, ballPos.z);
      ballShadow.scale.setScalar(THREE.MathUtils.clamp(1.25 - ballPos.y * 0.13, 0.4, 1.25));

      // Crisp widescreen Grand Slam broadcast camera
      const desiredCamX = THREE.MathUtils.clamp(player.x * 0.35, -3.2, 3.2);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamX, 5, clampedDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 7.6, 5, clampedDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, 21.0, 5, clampedDt);
      camera.lookAt(ballPos.x * 0.15, 0.6, -1.8);

      // Sport-specific dynamic Tennis buttons (switch cleanly between Serve & Rally!)
      const buttons: SportButtonDef[] =
        phase === 'serve_player'
          ? [
              { id: 'primary', label: servingChargeActive ? 'RELEASE' : 'SERVE', subLabel: `${serveAttempt === 1 ? '1st' : '2nd'}`, hotkey: 'Space', tone: 'amber', holdable: true },
            ]
          : [
              { id: 'primary', label: 'FOREHAND', subLabel: 'Topspin', hotkey: 'Space', tone: 'emerald' },
              { id: 'secondary', label: 'BACKHAND', subLabel: 'Slice', hotkey: 'E', tone: 'sky' },
              { id: 'tertiary', label: 'SMASH', subLabel: 'Power', hotkey: 'F', tone: 'rose' },
              { id: 'quaternary', label: 'LOB', subLabel: 'High Arc', hotkey: 'C', tone: 'amber' },
              { id: 'quinary', label: 'DROP', subLabel: 'Short', hotkey: 'Q', tone: 'emerald' },
            ];

      return {
        sport: 'tennis',
        primaryLabel: `YOU (${playerSets}S ${playerGames}G)`,
        primaryScore: formatScore(playerPts, aiPts),
        secondaryLabel: `OPP (${aiSets}S ${aiGames}G)`,
        secondaryScore: formatScore(aiPts, playerPts),
        metaLabel: tieBreakMode ? 'TIE-BREAK' : server === 'player' ? `SERVE ${serveAttempt}` : 'RETURN',
        metaValue: `${deuce ? 'DEUCE' : 'AD'} • R${rallyCount}`,
        statusTag: `${matchMode.replace(/_/g, ' ').toUpperCase()}${divisionLabel ? ` (${divisionLabel})` : ''} • ${phase === 'serve_player' ? 'Stay behind baseline in blue lane' : phase === 'serve_ai' ? 'Stay in green receive box' : tieBreakMode ? 'First to 7 (win by 2)' : 'Rally Live'}`,
        callout,
        calloutTone,
        actionLabel: phase === 'serve_player' ? 'SERVE' : 'FOREHAND',
        buttons,
        hint: 'Move: WASD / Stick  •  Serve: Hold Space  •  Rally: FOREHAND (Space), BACKHAND (E), SMASH (F), LOB (C), DROP (Q)',
        powerCharge: servingChargeActive ? serveCharge : null,
        sweetSpot: [0.64, 0.88],
        streak: rallyCount,
      };
    },
    dispose() {
      playerAthlete.dispose();
      aiAthlete.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
