import * as THREE from 'three';
import { nexusAudio } from '../audio';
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
import { animateTeamPlayer, createSharedTeamResources, createTeamPlayerRig, TeamPlayerRig } from './teamAthlete';

const HALF_W = 20.5;
const HALF_L = 30.5;
const GOAL_HALF_W = 3.8;
const GOAL_H = 2.5;
const PEN_BOX_W = 12.2;
const PEN_BOX_L = 9.8;
const BALL_R = 0.22;
const GRAVITY = -16.5;
const HALF_DURATION_SEC = 90; // Real-time seconds per 45' half (~3 min full 90' DLS-style match)

type TeamId = 'home' | 'away';
type RoleId = 'GK' | 'DEF' | 'MID' | 'FWD';
type MatchPhase = 'kickoff' | 'play' | 'setpiece' | 'goal_pause' | 'halftime' | 'fulltime';
type SetPieceType = 'corner' | 'throw' | 'goalkick' | 'freekick' | 'penalty';

interface FootballPlayer {
  id: number;
  team: TeamId;
  role: RoleId;
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  yellows: number;
  sentOff: boolean;
  tackleCd: number;
  rig: TeamPlayerRig;
}

const HOME_FORMATION: Array<[RoleId, number, number]> = [
  ['GK', 0, HALF_L - 1.6],
  ['DEF', -12.5, 19.0],
  ['DEF', -4.4, 20.0],
  ['DEF', 4.4, 20.0],
  ['DEF', 12.5, 19.0],
  ['MID', -10.5, 9.5],
  ['MID', 0, 11.0],
  ['MID', 10.5, 9.5],
  ['FWD', -11.0, 2.5],
  ['FWD', 0, 1.4],
  ['FWD', 11.0, 2.5],
];

const AWAY_FORMATION: Array<[RoleId, number, number]> = [
  ['GK', 0, -HALF_L + 1.6],
  ['DEF', -12.5, -19.0],
  ['DEF', -4.4, -20.0],
  ['DEF', 4.4, -20.0],
  ['DEF', 12.5, -19.0],
  ['MID', -11.5, -9.0],
  ['MID', -4.0, -10.0],
  ['MID', 4.0, -10.0],
  ['MID', 11.5, -9.0],
  ['FWD', -4.5, -2.5],
  ['FWD', 4.5, -2.5],
];

// Reusable math scratch (zero GC in loop)
const _tmpLook = new THREE.Vector3();

export function createSoccerGame(textures: SportsTextureSet): SportGameModule {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Full regulation striped pitch (with outer apron matching texture)
  const pitchGeo = new THREE.PlaneGeometry(HALF_W * 2 + 8, HALF_L * 2 + 8);
  const pitchMat = new THREE.MeshStandardMaterial({
    map: textures.soccerFullPitchMap,
    roughness: 0.9,
    metalness: 0.02,
  });
  const pitch = new THREE.Mesh(pitchGeo, pitchMat);
  pitch.rotation.x = -Math.PI / 2;
  pitch.receiveShadow = true;
  group.add(pitch);
  geometries.push(pitchGeo);
  materials.push(pitchMat);

  // Build both 3D goals (Away at -HALF_L, Home at +HALF_L) with full stadium frame & visible netting
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x334155,
    emissiveIntensity: 0.28,
    roughness: 0.25,
    metalness: 0.35,
  });
  const stanchionMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.35,
    metalness: 0.45,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.65,
    metalness: 0.25,
  });
  const netMat = new THREE.MeshStandardMaterial({
    map: textures.netAlphaMap,
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.55,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
    roughness: 0.85,
    depthWrite: false,
  });

  const GOAL_DEPTH = 2.25;
  const POST_R = 0.14;
  const BACK_R = 0.065;
  const postGeo = new THREE.CylinderGeometry(POST_R, POST_R, GOAL_H, 12);
  const sleeveGeo = new THREE.CylinderGeometry(POST_R * 1.25, POST_R * 1.32, 0.24, 12);
  const barGeo = new THREE.CylinderGeometry(POST_R, POST_R, GOAL_HALF_W * 2 + POST_R * 2, 12);
  const backBarGeo = new THREE.CylinderGeometry(BACK_R, BACK_R, GOAL_HALF_W * 2, 8);
  const sideBarGeo = new THREE.CylinderGeometry(BACK_R, BACK_R, GOAL_DEPTH, 8);
  const diagLen = Math.hypot(GOAL_DEPTH, GOAL_H);
  const diagGeo = new THREE.CylinderGeometry(BACK_R, BACK_R, diagLen, 8);
  const backNetGeo = new THREE.PlaneGeometry(GOAL_HALF_W * 2, GOAL_H);
  const sideNetGeo = new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_H);
  const topNetGeo = new THREE.PlaneGeometry(GOAL_HALF_W * 2, GOAL_DEPTH);
  geometries.push(postGeo, sleeveGeo, barGeo, backBarGeo, sideBarGeo, diagGeo, backNetGeo, sideNetGeo, topNetGeo);
  materials.push(postMat, stanchionMat, sleeveMat, netMat);

  const buildGoal = (goalZ: number, dirSign: number) => {
    const g = new THREE.Group();
    // Main left & right front uprights + dark ground anchor sleeves
    const pL = new THREE.Mesh(postGeo, postMat);
    pL.position.set(-GOAL_HALF_W, GOAL_H / 2, goalZ);
    pL.castShadow = true;
    const pR = new THREE.Mesh(postGeo, postMat);
    pR.position.set(GOAL_HALF_W, GOAL_H / 2, goalZ);
    pR.castShadow = true;

    const sBaseL = new THREE.Mesh(sleeveGeo, sleeveMat);
    sBaseL.position.set(-GOAL_HALF_W, 0.12, goalZ);
    const sBaseR = new THREE.Mesh(sleeveGeo, sleeveMat);
    sBaseR.position.set(GOAL_HALF_W, 0.12, goalZ);

    // Crossbar
    const bar = new THREE.Mesh(barGeo, postMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, GOAL_H, goalZ);
    bar.castShadow = true;

    // Back steel frame: top back bar, bottom back bar, side ground bars, top side bars & diagonal stanchions
    const topBack = new THREE.Mesh(backBarGeo, stanchionMat);
    topBack.rotation.z = Math.PI / 2;
    topBack.position.set(0, GOAL_H, goalZ + dirSign * GOAL_DEPTH);

    const botBack = new THREE.Mesh(backBarGeo, stanchionMat);
    botBack.rotation.z = Math.PI / 2;
    botBack.position.set(0, 0.07, goalZ + dirSign * GOAL_DEPTH);

    const sideAngle = Math.atan2(GOAL_DEPTH, GOAL_H) * dirSign;
    const topSideL = new THREE.Mesh(sideBarGeo, stanchionMat);
    topSideL.rotation.x = Math.PI / 2;
    topSideL.position.set(-GOAL_HALF_W, GOAL_H, goalZ + dirSign * (GOAL_DEPTH / 2));
    const topSideR = new THREE.Mesh(sideBarGeo, stanchionMat);
    topSideR.rotation.x = Math.PI / 2;
    topSideR.position.set(GOAL_HALF_W, GOAL_H, goalZ + dirSign * (GOAL_DEPTH / 2));

    const botSideL = new THREE.Mesh(sideBarGeo, stanchionMat);
    botSideL.rotation.x = Math.PI / 2;
    botSideL.position.set(-GOAL_HALF_W, 0.07, goalZ + dirSign * (GOAL_DEPTH / 2));
    const botSideR = new THREE.Mesh(sideBarGeo, stanchionMat);
    botSideR.rotation.x = Math.PI / 2;
    botSideR.position.set(GOAL_HALF_W, 0.07, goalZ + dirSign * (GOAL_DEPTH / 2));

    const diagL = new THREE.Mesh(diagGeo, stanchionMat);
    diagL.rotation.x = sideAngle;
    diagL.position.set(-GOAL_HALF_W, GOAL_H / 2, goalZ + dirSign * (GOAL_DEPTH / 2));
    const diagR = new THREE.Mesh(diagGeo, stanchionMat);
    diagR.rotation.x = sideAngle;
    diagR.position.set(GOAL_HALF_W, GOAL_H / 2, goalZ + dirSign * (GOAL_DEPTH / 2));

    const backPostL = new THREE.Mesh(postGeo, stanchionMat);
    backPostL.scale.set(0.45, 1, 0.45);
    backPostL.position.set(-GOAL_HALF_W, GOAL_H / 2, goalZ + dirSign * GOAL_DEPTH);
    const backPostR = new THREE.Mesh(postGeo, stanchionMat);
    backPostR.scale.set(0.45, 1, 0.45);
    backPostR.position.set(GOAL_HALF_W, GOAL_H / 2, goalZ + dirSign * GOAL_DEPTH);

    // Translucent lattice nets
    const bNet = new THREE.Mesh(backNetGeo, netMat);
    bNet.position.set(0, GOAL_H / 2, goalZ + dirSign * GOAL_DEPTH);
    const sL = new THREE.Mesh(sideNetGeo, netMat);
    sL.rotation.y = Math.PI / 2;
    sL.position.set(-GOAL_HALF_W, GOAL_H / 2, goalZ + dirSign * (GOAL_DEPTH / 2));
    const sR = new THREE.Mesh(sideNetGeo, netMat);
    sR.rotation.y = Math.PI / 2;
    sR.position.set(GOAL_HALF_W, GOAL_H / 2, goalZ + dirSign * (GOAL_DEPTH / 2));
    const tNet = new THREE.Mesh(topNetGeo, netMat);
    tNet.rotation.x = Math.PI / 2;
    tNet.position.set(0, GOAL_H, goalZ + dirSign * (GOAL_DEPTH / 2));

    g.add(
      pL, pR, sBaseL, sBaseR, bar,
      topBack, botBack, topSideL, topSideR, botSideL, botSideR,
      diagL, diagR, backPostL, backPostR,
      bNet, sL, sR, tNet,
    );
    return g;
  };
  group.add(buildGoal(-HALF_L, -1));
  group.add(buildGoal(HALF_L, 1));

  // Corner flags
  const flagPoleGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.35, 6);
  const flagGeo = new THREE.PlaneGeometry(0.45, 0.3);
  const flagMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });
  geometries.push(flagPoleGeo, flagGeo);
  materials.push(flagMat);
  for (const cx of [-HALF_W, HALF_W]) {
    for (const cz of [-HALF_L, HALF_L]) {
      const pole = new THREE.Mesh(flagPoleGeo, postMat);
      pole.position.set(cx, 0.675, cz);
      const fl = new THREE.Mesh(flagGeo, flagMat);
      fl.position.set(cx + (cx > 0 ? -0.22 : 0.22), 1.2, cz);
      group.add(pole, fl);
    }
  }

  // Stadium perimeter advertising boards
  const boardGeo = new THREE.BoxGeometry(HALF_W * 2 + 8, 1.1, 0.22);
  const boardMat = new THREE.MeshStandardMaterial({ map: textures.sponsorBannerMap, roughness: 0.55 });
  const bN = new THREE.Mesh(boardGeo, boardMat);
  bN.position.set(0, 0.55, -HALF_L - 3.9);
  const bS = new THREE.Mesh(boardGeo, boardMat);
  bS.position.set(0, 0.55, HALF_L + 3.9);
  group.add(bN, bS);
  geometries.push(boardGeo);
  materials.push(boardMat);

  // Shared lightweight team resources & materials for all 22 players
  const teamRes = createSharedTeamResources(textures.contactShadowMap);
  const homeJerseyMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.65 });
  const homeShortsMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
  const homeGkJerseyMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.62 });
  const awayJerseyMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 });
  const awayShortsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72 });
  const awayGkJerseyMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.62 });
  const skinVariants = [
    new THREE.MeshStandardMaterial({ color: 0xe3b18a, roughness: 0.72 }),
    new THREE.MeshStandardMaterial({ color: 0xcf9670, roughness: 0.72 }),
    new THREE.MeshStandardMaterial({ color: 0x9b6441, roughness: 0.72 }),
    new THREE.MeshStandardMaterial({ color: 0x6f452c, roughness: 0.72 }),
  ];
  materials.push(homeJerseyMat, homeShortsMat, homeGkJerseyMat, awayJerseyMat, awayShortsMat, awayGkJerseyMat, ...skinVariants);

  const players: FootballPlayer[] = [];
  HOME_FORMATION.forEach(([role, hx, hz], idx) => {
    const jMat = role === 'GK' ? homeGkJerseyMat : homeJerseyMat;
    const sMat = skinVariants[idx % skinVariants.length];
    const rig = createTeamPlayerRig(teamRes, jMat, homeShortsMat, sMat, role === 'GK' ? 1.06 : 1.0 + (idx % 3) * 0.02);
    group.add(rig.root);
    players.push({
      id: idx,
      team: 'home',
      role,
      homeX: hx,
      homeZ: hz,
      x: hx,
      z: hz,
      vx: 0,
      vz: 0,
      facing: Math.PI,
      yellows: 0,
      sentOff: false,
      tackleCd: 0,
      rig,
    });
  });

  AWAY_FORMATION.forEach(([role, hx, hz], idx) => {
    const jMat = role === 'GK' ? awayGkJerseyMat : awayJerseyMat;
    const sMat = skinVariants[(idx + 2) % skinVariants.length];
    const rig = createTeamPlayerRig(teamRes, jMat, awayShortsMat, sMat, role === 'GK' ? 1.06 : 1.0 + (idx % 3) * 0.02);
    group.add(rig.root);
    players.push({
      id: 11 + idx,
      team: 'away',
      role,
      homeX: hx,
      homeZ: hz,
      x: hx,
      z: hz,
      vx: 0,
      vz: 0,
      facing: 0,
      yellows: 0,
      sentOff: false,
      tackleCd: 0,
      rig,
    });
  });

  // Match Ball + Contact Shadow
  const ballGeo = new THREE.SphereGeometry(BALL_R, 14, 12);
  const ballMat = new THREE.MeshStandardMaterial({ map: textures.soccerBallMap, roughness: 0.45 });
  const ball = new THREE.Mesh(ballGeo, ballMat);
  ball.castShadow = true;
  group.add(ball);
  const bShadowGeo = new THREE.PlaneGeometry(0.85, 0.85);
  const bShadow = new THREE.Mesh(bShadowGeo, teamRes.shadowMat);
  bShadow.rotation.x = -Math.PI / 2;
  bShadow.position.y = 0.025;
  group.add(bShadow);
  geometries.push(ballGeo, bShadowGeo);
  materials.push(ballMat);

  // Match State
  let difficulty: DifficultyLevel = 'professional';
  let matchMode = 'full_match';
  let customHalfDurationSec = HALF_DURATION_SEC;
  let phase: MatchPhase = 'kickoff';
  let half = 1;
  let matchElapsed = 0; // seconds inside current half
  let addedTime = 6; // seconds representing +3' added football time
  let addedAnnounced = false;
  let homeScore = 0;
  let awayScore = 0;
  let kickoffTeam: TeamId = 'home';
  let phaseTimer = 0;

  let setPieceTeam: TeamId = 'home';
  let setPieceType: SetPieceType = 'freekick';

  let controlledIdx = 9; // Home striker
  let ownerIdx: number | null = null;
  let lastTouchTeam: TeamId = 'home';
  let lastTouchIdx = 9;
  let passCheckPending = false;
  let passTargetIdx = -1;
  let passFromZ = 0;
  let offsideTrapX = 0; // not used directly; line stored in offsideLineZ
  let offsideLineZ = 0;

  const ballPos = new THREE.Vector3(0, BALL_R, 0);
  const ballVel = new THREE.Vector3();

  let shootCharging = false;
  let shootCharge = 0;
  let shootDir = 1;
  let pickupCooldown = 0;
  let aiDecisionTimer = 0;

  // Match statistics
  let homePossTime = 0;
  let awayPossTime = 0;
  let homeShots = 0;
  let awayShots = 0;
  let homeOnTarget = 0;
  let awayOnTarget = 0;
  let homePasses = 0;
  let awayPasses = 0;
  let homeTackles = 0;
  let awayTackles = 0;
  let homeFouls = 0;
  let awayFouls = 0;
  let homeYellows = 0;
  let awayYellows = 0;
  let homeReds = 0;
  let awayReds = 0;
  let homeCorners = 0;
  let awayCorners = 0;
  let homeOffsides = 0;
  let awayOffsides = 0;

  let callout: string | null = 'KICK-OFF — PRESS [E] TO PASS OR MOVE';
  let calloutTone: 'gold' | 'green' | 'sky' | 'red' = 'sky';
  let calloutTimer = 2.6;

  const setCallout = (msg: string, tone: 'gold' | 'green' | 'sky' | 'red', dur = 1.6) => {
    callout = msg;
    calloutTone = tone;
    calloutTimer = dur;
  };

  const resetFormation = (teamKickoff: TeamId) => {
    players.forEach((p) => {
      if (p.sentOff) {
        p.rig.root.visible = false;
        return;
      }
      p.rig.root.visible = true;
      p.x = p.homeX;
      p.z = p.homeZ;
      p.vx = 0;
      p.vz = 0;
      p.tackleCd = 0;
      // Push kickoff striker right at center spot
      if (teamKickoff === 'home' && p.id === 9) {
        p.x = 0;
        p.z = 1.1;
      } else if (teamKickoff === 'away' && p.id === 20) {
        p.x = 0;
        p.z = -1.1;
      } else if (p.team === 'home' && p.z < 1.5) {
        p.z = 2.5;
      } else if (p.team === 'away' && p.z > -1.5) {
        p.z = -2.5;
      }
      p.facing = p.team === 'home' ? Math.PI : 0;
    });
    ballPos.set(0, BALL_R, 0);
    ballVel.set(0, 0, 0);
    ownerIdx = teamKickoff === 'home' ? 9 : 20;
    controlledIdx = 9;
    lastTouchTeam = teamKickoff;
    lastTouchIdx = ownerIdx;
    shootCharging = false;
    shootCharge = 0;
    pickupCooldown = 0.25;
    passCheckPending = false;
    phase = 'kickoff';
    phaseTimer = teamKickoff === 'away' ? 1.1 : 0;
  };

  const reset = () => {
    half = 1;
    matchElapsed = 0;
    addedTime = 6;
    addedAnnounced = false;
    homeScore = 0;
    awayScore = 0;
    kickoffTeam = 'home';
    homePossTime = 0;
    awayPossTime = 0;
    homeShots = 0;
    awayShots = 0;
    homeOnTarget = 0;
    awayOnTarget = 0;
    homePasses = 0;
    awayPasses = 0;
    homeTackles = 0;
    awayTackles = 0;
    homeFouls = 0;
    awayFouls = 0;
    homeYellows = 0;
    awayYellows = 0;
    homeReds = 0;
    awayReds = 0;
    homeCorners = 0;
    awayCorners = 0;
    homeOffsides = 0;
    awayOffsides = 0;
    players.forEach((p) => {
      p.yellows = 0;
      p.sentOff = false;
      p.rig.root.visible = true;
    });
    resetFormation('home');
    setCallout('1ST HALF KICK-OFF! 11v11 MATCH', 'sky', 2.4);
  };

  const findNearestTeammate = (fromIdx: number, aimX: number, aimZ: number, leadBonus: boolean): number => {
    const p = players[fromIdx];
    const forwardZ = p.team === 'home' ? -1 : 1;
    let bestIdx = -1;
    let bestScore = -999;
    const hasAim = Math.hypot(aimX, aimZ) > 0.25;

    for (const cand of players) {
      if (cand.team !== p.team || cand.id === p.id || cand.sentOff) continue;
      const dx = cand.x - p.x;
      const dz = cand.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.2 || dist > 38) continue;
      let score = -dist * 0.35;
      if (hasAim) {
        const dot = (dx * aimX + dz * aimZ) / (dist * Math.hypot(aimX, aimZ));
        score += dot * 18;
      } else {
        score += dz * forwardZ * 0.45;
      }
      if (leadBonus && dz * forwardZ > 3) score += 7;
      if (cand.role === 'GK' && dist > 18) score -= 12;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = cand.id;
      }
    }
    return bestIdx;
  };

  const computeSecondLastDefenderZ = (defendingTeam: TeamId): number => {
    const zs: number[] = [];
    for (const p of players) {
      if (p.team === defendingTeam && !p.sentOff) zs.push(p.z);
    }
    if (defendingTeam === 'away') {
      // Away defends -HALF_L -> smallest Z values are deepest
      zs.sort((a, b) => a - b);
      return zs[1] ?? -HALF_L + 2;
    }
    // Home defends +HALF_L -> largest Z values are deepest
    zs.sort((a, b) => b - a);
    return zs[1] ?? HALF_L - 2;
  };

  const kickBall = (
    fromIdx: number,
    targetX: number,
    targetZ: number,
    speed: number,
    loftY: number,
    isShot: boolean,
    isThrough = false,
  ) => {
    const p = players[fromIdx];
    const dx = targetX - ballPos.x;
    const dz = targetZ - ballPos.z;
    const dist = Math.max(0.1, Math.hypot(dx, dz));
    ballVel.x = (dx / dist) * speed;
    ballVel.z = (dz / dist) * speed;
    ballVel.y = loftY;
    ownerIdx = null;
    pickupCooldown = 0.24;
    lastTouchTeam = p.team;
    lastTouchIdx = fromIdx;
    p.rig.kickTimer = 0.28;
    p.facing = Math.atan2(dx, dz);

    if (phase === 'kickoff' || phase === 'setpiece') {
      phase = 'play';
    }
    if (isShot) {
      if (p.team === 'home') {
        homeShots += 1;
        if (Math.abs(targetX) <= GOAL_HALF_W + 0.5) homeOnTarget += 1;
      } else {
        awayShots += 1;
        if (Math.abs(targetX) <= GOAL_HALF_W + 0.5) awayOnTarget += 1;
      }
      nexusAudio.playSoccerKick(Math.min(1, speed / 30));
    } else {
      if (p.team === 'home') homePasses += 1;
      else awayPasses += 1;
      nexusAudio.playSoccerKick(isThrough ? 0.65 : 0.45);
    }
  };

  const issueSetPiece = (type: SetPieceType, team: TeamId, x: number, z: number, label: string) => {
    phase = 'setpiece';
    setPieceType = type;
    setPieceTeam = team;
    phaseTimer = team === 'away' ? 1.0 : 0.3;
    ownerIdx = null;
    ballPos.set(THREE.MathUtils.clamp(x, -HALF_W + 0.6, HALF_W - 0.6), BALL_R, THREE.MathUtils.clamp(z, -HALF_L + 0.6, HALF_L - 0.6));
    ballVel.set(0, 0, 0);
    passCheckPending = false;
    shootCharging = false;
    shootCharge = 0;

    // Pick taker
    let takerIdx = team === 'home' ? controlledIdx : 19;
    if (type === 'goalkick') {
      takerIdx = team === 'home' ? 0 : 11;
    } else if (type === 'penalty') {
      takerIdx = team === 'home' ? 9 : 20;
      ballPos.set(0, BALL_R, team === 'home' ? -HALF_L + 6.8 : HALF_L - 6.8);
    } else {
      let bestD = 999;
      for (const p of players) {
        if (p.team !== team || p.sentOff || p.role === 'GK') continue;
        const d = Math.hypot(p.x - ballPos.x, p.z - ballPos.z);
        if (d < bestD) {
          bestD = d;
          takerIdx = p.id;
        }
      }
    }
    const taker = players[takerIdx];
    taker.x = ballPos.x;
    taker.z = ballPos.z + (team === 'home' ? 0.7 : -0.7);
    ownerIdx = takerIdx;
    if (team === 'home') controlledIdx = takerIdx;
    lastTouchTeam = team;
    lastTouchIdx = takerIdx;
    pickupCooldown = 0.2;
    setCallout(label, team === 'home' ? 'sky' : 'gold', 1.9);
  };

  const formatClock = (): string => {
    const baseMin = half === 2 ? 45 : 0;
    if (matchElapsed > customHalfDurationSec) {
      const regEnd = baseMin + 45;
      const extraSec = matchElapsed - customHalfDurationSec;
      const extraMin = Math.min(3, Math.floor((extraSec / Math.max(1, addedTime)) * 3) + 1);
      return `${String(regEnd).padStart(2, '0')}:00 +${extraMin}'`;
    }
    const virtualSec = (matchElapsed / customHalfDurationSec) * 45 * 60 + baseMin * 60;
    const mins = Math.floor(virtualSec / 60);
    const secs = Math.floor(virtualSec % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const buildStats = (): MatchStatRow[] => {
    const totPoss = Math.max(0.1, homePossTime + awayPossTime);
    const hPoss = Math.round((homePossTime / totPoss) * 100);
    return [
      { label: 'Possession', you: `${hPoss}%`, opp: `${100 - hPoss}%` },
      { label: 'Shots (Target)', you: `${homeShots} (${homeOnTarget})`, opp: `${awayShots} (${awayOnTarget})` },
      { label: 'Passes', you: `${homePasses}`, opp: `${awayPasses}` },
      { label: 'Tackles', you: `${homeTackles}`, opp: `${awayTackles}` },
      { label: 'Fouls / Offsides', you: `${homeFouls} / ${homeOffsides}`, opp: `${awayFouls} / ${awayOffsides}` },
      { label: 'Cards (Y/R)', you: `${homeYellows}/${homeReds}`, opp: `${awayYellows}/${awayReds}` },
      { label: 'Corners', you: `${homeCorners}`, opp: `${awayCorners}` },
    ];
  };

  const switchToNearestHome = (preferGk = false) => {
    if (preferGk) {
      controlledIdx = 0;
      return;
    }
    let best = controlledIdx;
    let bestDist = 999;
    for (let i = 0; i < 11; i += 1) {
      const p = players[i];
      if (p.sentOff || i === controlledIdx) continue;
      if (p.role === 'GK' && ballPos.z < HALF_L - 10) continue;
      const d = Math.hypot(p.x - ballPos.x, p.z - ballPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    controlledIdx = best;
  };

  reset();

  return {
    id: 'soccer',
    group,
    reset,
    setDifficulty(d: DifficultyLevel) {
      difficulty = d;
    },
    setMatchMode(modeId: string, config?: { targetScore?: number; durationSec?: number; division?: string }) {
      matchMode = modeId;
      customHalfDurationSec = config?.durationSec && config.durationSec >= 20 ? config.durationSec : HALF_DURATION_SEC;
      reset();
      if (modeId === 'penalty_shootout') {
        issueSetPiece('penalty', 'home', 0, -HALF_L + 6.8, 'PENALTY SHOOTOUT — STRIKE!');
      } else if (modeId === 'free_kicks') {
        issueSetPiece('freekick', 'home', 2.4, -HALF_L + 12.0, 'FREE KICK DRILL — BEND IT!');
      } else if (modeId === 'training') {
        setCallout('TRAINING PITCH — FREE PLAY', 'green', 2.2);
      } else if (modeId === 'tournament') {
        setCallout('TOURNAMENT FIXTURE — KICK-OFF', 'gold', 2.2);
      } else if (modeId === 'custom') {
        setCallout(`CUSTOM MATCH (${Math.round(customHalfDurationSec)}s HALF)`, 'sky', 2.2);
      }
    },
    setPlayerStyle(style) {
      homeJerseyMat.color.set(style.jerseyColor);
      homeShortsMat.color.set(style.shortsColor);
    },
    update(dt: number, _elapsed: number, input: InputState, camera: THREE.PerspectiveCamera): SportHudState {
      const clampedDt = Math.min(dt, 0.05);
      const diff = getDifficultyProfile(difficulty);

      if (calloutTimer > 0) {
        calloutTimer -= clampedDt;
        if (calloutTimer <= 0 && phase === 'play') callout = null;
      }

      // Full-time freeze
      if (phase === 'fulltime') {
        const winner = homeScore > awayScore ? 'you' : awayScore > homeScore ? 'opp' : 'draw';
        return {
          sport: 'soccer',
          primaryLabel: 'HOME (11)',
          primaryScore: String(homeScore),
          secondaryLabel: 'AWAY (11)',
          secondaryScore: String(awayScore),
          metaLabel: 'FT',
          metaValue: '90:00',
          statusTag: winner === 'you' ? 'Victory! Full-Time Whistle' : winner === 'opp' ? 'Defeat — Rematch Available' : 'Draw at Full-Time',
          callout: `FULL-TIME  ${homeScore} - ${awayScore}`,
          calloutTone: winner === 'you' ? 'gold' : winner === 'opp' ? 'red' : 'sky',
          actionLabel: 'REMATCH',
          buttons: [{ id: 'primary', label: 'REMATCH', hotkey: 'R', tone: 'amber' }],
          hint: 'Full-time reached! Press R or Rematch to play again.',
          powerCharge: null,
          sweetSpot: null,
          streak: homeScore,
          roundOver: true,
          matchClock: '90:00',
          periodLabel: 'FT',
          winner,
          matchStats: buildStats(),
        };
      }

      // Half-time break
      if (phase === 'halftime') {
        phaseTimer -= clampedDt;
        if (phaseTimer <= 0 || input.actionPressed) {
          half = 2;
          matchElapsed = 0;
          addedTime = 6;
          addedAnnounced = false;
          kickoffTeam = 'away';
          resetFormation('away');
          setCallout('2ND HALF KICK-OFF! (45:00)', 'sky', 2.0);
        }
        return {
          sport: 'soccer',
          primaryLabel: 'HOME (11)',
          primaryScore: String(homeScore),
          secondaryLabel: 'AWAY (11)',
          secondaryScore: String(awayScore),
          metaLabel: 'HT',
          metaValue: '45:00',
          statusTag: 'Press Space to start 2nd Half',
          callout: 'HALF-TIME',
          calloutTone: 'gold',
          actionLabel: '2ND HALF',
          buttons: [{ id: 'primary', label: '2ND HALF', hotkey: 'Space', tone: 'amber' }],
          hint: 'Half-time — review stats or press Space to resume.',
          powerCharge: null,
          sweetSpot: null,
          streak: homeScore,
          matchClock: '45:00',
          periodLabel: 'HT',
          matchStats: buildStats(),
        };
      }

      // Goal celebration pause
      if (phase === 'goal_pause') {
        phaseTimer -= clampedDt;
        if (phaseTimer <= 0) {
          resetFormation(kickoffTeam);
          setCallout(kickoffTeam === 'home' ? 'KICK-OFF — HOME' : 'KICK-OFF — AWAY', 'sky', 1.5);
        }
      }

      // Advance DLS-style 90-minute Match Clock during play
      if (phase === 'play' || phase === 'setpiece') {
        matchElapsed += clampedDt;
        if (!addedAnnounced && matchElapsed >= customHalfDurationSec) {
          addedAnnounced = true;
          const addedMins = Math.max(1, Math.round((addedTime / Math.max(1, customHalfDurationSec)) * 45));
          setCallout(`+${addedMins}' ADDED TIME`, 'gold', 2.0);
        }
        if (matchElapsed >= customHalfDurationSec + addedTime) {
          if (half === 1) {
            phase = 'halftime';
            phaseTimer = 4.0;
            setCallout('HALF-TIME — 45:00', 'gold', 3.0);
            nexusAudio.playScoreChime(false);
          } else {
            phase = 'fulltime';
            setCallout(`FULL-TIME  ${homeScore} - ${awayScore}`, homeScore >= awayScore ? 'gold' : 'red', 99);
            nexusAudio.playCrowdCheer();
          }
        }
      }

      // Possession tracking
      if (phase === 'play') {
        if (ownerIdx !== null) {
          if (players[ownerIdx].team === 'home') homePossTime += clampedDt;
          else awayPossTime += clampedDt;
        } else if (lastTouchTeam === 'home') {
          homePossTime += clampedDt;
        } else {
          awayPossTime += clampedDt;
        }
      }

      // Read player input
      let mx = input.joystickX;
      let mz = input.joystickY;
      if (input.keys['KeyA'] || input.keys['ArrowLeft']) mx -= 1;
      if (input.keys['KeyD'] || input.keys['ArrowRight']) mx += 1;
      if (input.keys['KeyW'] || input.keys['ArrowUp']) mz -= 1;
      if (input.keys['KeyS'] || input.keys['ArrowDown']) mz += 1;
      const moveMag = Math.hypot(mx, mz);
      if (moveMag > 1) {
        mx /= moveMag;
        mz /= moveMag;
      }

      // Player Switch (`Q`)
      if (input.quinaryPressed && phase !== 'goal_pause') {
        if (ownerIdx === null || players[ownerIdx].team === 'away') {
          switchToNearestHome(false);
        } else {
          switchToNearestHome(ballPos.z > HALF_L - 8 && controlledIdx !== 0);
        }
      }

      // Keep active player aligned with ball owner when our team owns the ball
      if (ownerIdx !== null && players[ownerIdx].team === 'home') {
        controlledIdx = ownerIdx;
      }

      // AI Kickoff / Set piece timer
      if ((phase === 'kickoff' || phase === 'setpiece') && ownerIdx !== null && players[ownerIdx].team === 'away') {
        phaseTimer -= clampedDt;
        if (phaseTimer <= 0) {
          if (phase === 'setpiece' && setPieceType === 'penalty') {
            kickBall(ownerIdx, (Math.random() - 0.5) * 6.4, HALF_L, 24.5, 2.2, true);
          } else {
            const target = findNearestTeammate(ownerIdx, 0, 1, false);
            if (target >= 0) {
              kickBall(ownerIdx, players[target].x, players[target].z, 17.5, 0.5, false);
            } else {
              kickBall(ownerIdx, 0, HALF_L, 19, 1.5, true);
            }
          }
        }
      }

      // Active User Controls on Controlled Home Player
      const activePlayer = players[controlledIdx];
      const homeHasBall = ownerIdx === controlledIdx;

      if (phase === 'kickoff' || phase === 'play' || phase === 'setpiece') {
        const sprintBoost = input.sprintDown ? 1.28 : 1.0;
        const speed = (homeHasBall ? 7.4 : 8.2) * sprintBoost;
        activePlayer.vx = THREE.MathUtils.damp(activePlayer.vx, mx * speed, 12, clampedDt);
        activePlayer.vz = THREE.MathUtils.damp(activePlayer.vz, mz * speed, 12, clampedDt);
        activePlayer.x = THREE.MathUtils.clamp(activePlayer.x + activePlayer.vx * clampedDt, -HALF_W - 0.5, HALF_W + 0.5);
        activePlayer.z = THREE.MathUtils.clamp(activePlayer.z + activePlayer.vz * clampedDt, -HALF_L - 0.5, HALF_L + 0.5);
        if (moveMag > 0.12) {
          activePlayer.facing = Math.atan2(mx, mz);
        }

        // Actions when we have the ball
        if (homeHasBall) {
          // PASS (`E`)
          if (input.secondaryPressed) {
            const mateIdx = findNearestTeammate(controlledIdx, mx, mz, false);
            if (mateIdx >= 0) {
              const mate = players[mateIdx];
              const isForwardPass = mate.z < activePlayer.z && mate.z < 0;
              if (isForwardPass) {
                passCheckPending = true;
                passTargetIdx = mateIdx;
                passFromZ = activePlayer.z;
                offsideLineZ = computeSecondLastDefenderZ('away');
              } else {
                passCheckPending = false;
              }
              kickBall(controlledIdx, mate.x, mate.z, 19.5, 0.35, false);
              controlledIdx = mateIdx;
            }
          }
          // THROUGH BALL (`F`)
          else if (input.tertiaryPressed) {
            const mateIdx = findNearestTeammate(controlledIdx, mx, mz, true);
            if (mateIdx >= 0) {
              const mate = players[mateIdx];
              const leadZ = Math.max(-HALF_L + 2, mate.z - 6.5);
              passCheckPending = mate.z < 0;
              passTargetIdx = mateIdx;
              passFromZ = activePlayer.z;
              offsideLineZ = computeSecondLastDefenderZ('away');
              kickBall(controlledIdx, mate.x, leadZ, 22.0, 1.3, false, true);
              controlledIdx = mateIdx;
              setCallout('THROUGH BALL!', 'sky', 0.9);
            }
          }
          // SHOOT / CLEAR (Hold & Release `Space`)
          else {
            if (input.actionDown || input.jumpQueued) {
              input.jumpQueued = false;
              shootCharging = true;
            }
            if (shootCharging) {
              shootCharge += shootDir * clampedDt * 1.45;
              if (shootCharge >= 1) {
                shootCharge = 1;
                shootDir = -1;
              } else if (shootCharge <= 0.15) {
                shootCharge = 0.15;
                shootDir = 1;
              }
              if (input.actionReleased) {
                shootCharging = false;
                const aimGoalX = mx * 3.9 + (shootCharge > 0.88 ? (Math.random() - 0.5) * 3.2 : 0);
                const powerSpd = 17.5 + shootCharge * 13.5;
                const loft = shootCharge > 0.85 ? 5.2 : 1.8 + shootCharge * 2.6;
                kickBall(controlledIdx, aimGoalX, -HALF_L, powerSpd, loft, true);
                setCallout(shootCharge > 0.58 && shootCharge < 0.86 ? 'CRISP STRIKE!' : 'SHOT!', 'gold', 0.9);
                shootCharge = 0;
              }
            }
          }
        } else {
          // Defensive Tackle / Slide (`C` or `Space`)
          shootCharging = false;
          shootCharge = 0;
          if ((input.quaternaryPressed || input.actionPressed) && activePlayer.tackleCd <= 0) {
            activePlayer.tackleCd = 0.7;
            activePlayer.rig.kickTimer = 0.28;
            const dBall = Math.hypot(ballPos.x - activePlayer.x, ballPos.z - activePlayer.z);
            if (dBall < 2.35 && (ownerIdx === null || players[ownerIdx].team === 'away')) {
              const badLunge = ownerIdx !== null && Math.random() < 0.14;
              if (badLunge) {
                // Foul committed!
                homeFouls += 1;
                activePlayer.yellows += 1;
                const inBox = Math.abs(ballPos.x) < PEN_BOX_W * 0.5 && ballPos.z > HALF_L - PEN_BOX_L;
                if (activePlayer.yellows >= 2) {
                  homeReds += 1;
                  activePlayer.sentOff = true;
                  activePlayer.rig.root.visible = false;
                  switchToNearestHome(false);
                  issueSetPiece(inBox ? 'penalty' : 'freekick', 'away', ballPos.x, ballPos.z, 'RED CARD! SENT OFF!');
                } else {
                  homeYellows += 1;
                  issueSetPiece(inBox ? 'penalty' : 'freekick', 'away', ballPos.x, ballPos.z, inBox ? 'FOUL — PENALTY!' : 'FOUL — YELLOW CARD!');
                }
                nexusAudio.playFault();
              } else {
                homeTackles += 1;
                ownerIdx = controlledIdx;
                pickupCooldown = 0.35;
                lastTouchTeam = 'home';
                lastTouchIdx = controlledIdx;
                nexusAudio.playSoccerKick(0.45);
                setCallout('GREAT TACKLE!', 'green', 0.85);
              }
            }
          }
        }
      }

      // AI Decision Tick (throttled for zero frame-rate drops)
      aiDecisionTimer -= clampedDt;
      const runAiDecision = aiDecisionTimer <= 0;
      if (runAiDecision) aiDecisionTimer = diff.reactionDelay;

      // Update all 21 AI-controlled players (teammates + opponents)
      for (const p of players) {
        if (p.sentOff) continue;
        if (p.tackleCd > 0) p.tackleCd = Math.max(0, p.tackleCd - clampedDt);

        if (p.id === controlledIdx) continue;

        let targetX = p.homeX;
        let targetZ = p.homeZ;
        const isHome = p.team === 'home';
        const attackDir = isHome ? -1 : 1;

        if (phase === 'play') {
          if (p.role === 'GK') {
            // Goalkeeper tracks ball laterally inside 6-yard line
            targetX = THREE.MathUtils.clamp(ballPos.x * 0.52, -GOAL_HALF_W + 0.45, GOAL_HALF_W - 0.45);
            targetZ = isHome ? HALF_L - 1.5 : -HALF_L + 1.5;
          } else {
            const teamHasBall = ownerIdx !== null ? players[ownerIdx].team === p.team : lastTouchTeam === p.team;
            const shiftZ = ballPos.z * 0.48;
            if (teamHasBall) {
              // Attacking shape & supporting runs
              targetZ = THREE.MathUtils.clamp(p.homeZ * 0.5 + shiftZ + attackDir * (p.role === 'FWD' ? 9 : p.role === 'MID' ? 4 : 0), -HALF_L + 3.5, HALF_L - 3.5);
              targetX = THREE.MathUtils.clamp(p.homeX * 0.82 + ballPos.x * 0.28, -HALF_W + 2, HALF_W - 2);
            } else {
              // Defensive compactness
              targetZ = THREE.MathUtils.clamp(p.homeZ * 0.65 + shiftZ * 0.65, -HALF_L + 3, HALF_L - 3);
              targetX = THREE.MathUtils.clamp(p.homeX * 0.72 + ballPos.x * 0.35, -HALF_W + 2, HALF_W - 2);
            }

            // Closest AI opponent presses the ball carrier
            const distToBall = Math.hypot(p.x - ballPos.x, p.z - ballPos.z);
            if ((!isHome || ownerIdx === null) && distToBall < 11.5 && ownerIdx !== p.id) {
              // Only press actively if closest or midfield
              const shouldPress = p.role === 'MID' || p.role === 'FWD' || distToBall < 6.5;
              if (shouldPress && (ownerIdx === null || players[ownerIdx].team !== p.team)) {
                targetX = ballPos.x;
                targetZ = ballPos.z;
              }
            }
          }

          // AI Ball Carrier Decision (Away team or Home GK)
          if (ownerIdx === p.id) {
            if (!isHome) {
              // Move toward Home goal (+HALF_L)
              targetX = THREE.MathUtils.clamp(p.x * 0.65, -9, 9);
              targetZ = HALF_L - 4;

              if (runAiDecision) {
                const distToGoal = HALF_L - p.z;
                if (distToGoal < 19.5 && Math.abs(p.x) < 12.5 && Math.random() < 0.35 + diff.aggression * 0.4) {
                  // Take shot! Accuracy scaled by difficulty (AI can genuinely miss!)
                  const missSpread = (1 - diff.shotAccuracy) * 5.8;
                  const aimX = (Math.random() - 0.5) * (GOAL_HALF_W * 1.9 + missSpread);
                  kickBall(p.id, aimX, HALF_L, 19.5 + diff.aggression * 8.5, 1.8 + Math.random() * 2.2, true);
                } else if (Math.random() < 0.28 + diff.errorRate * 0.25) {
                  const mate = findNearestTeammate(p.id, 0, 1, false);
                  if (mate >= 0) {
                    const errX = (Math.random() - 0.5) * diff.errorRate * 6.0;
                    kickBall(p.id, players[mate].x + errX, players[mate].z, 17.5, 0.4, false);
                  }
                }
              }
            } else if (p.role === 'GK' && runAiDecision) {
              const mate = findNearestTeammate(p.id, 0, -1, false);
              if (mate >= 0) kickBall(p.id, players[mate].x, players[mate].z, 18, 1.2, false);
            }
          }
        }

        const dx = targetX - p.x;
        const dz = targetZ - p.z;
        const dist = Math.hypot(dx, dz);
        const maxSpd = (isHome ? 6.6 : 6.7 * diff.speedMult) * (ownerIdx === p.id ? 0.88 : 1.0);
        const desiredVx = dist > 0.35 ? (dx / dist) * Math.min(maxSpd, dist * 2.2) : 0;
        const desiredVz = dist > 0.35 ? (dz / dist) * Math.min(maxSpd, dist * 2.2) : 0;
        p.vx = THREE.MathUtils.damp(p.vx, desiredVx, 8, clampedDt);
        p.vz = THREE.MathUtils.damp(p.vz, desiredVz, 8, clampedDt);
        p.x = THREE.MathUtils.clamp(p.x + p.vx * clampedDt, -HALF_W - 0.4, HALF_W + 0.4);
        p.z = THREE.MathUtils.clamp(p.z + p.vz * clampedDt, -HALF_L - 0.4, HALF_L + 0.4);
        if (Math.hypot(p.vx, p.vz) > 0.35) {
          p.facing = Math.atan2(p.vx, p.vz);
        }
      }

      // Ball Physics & Control
      if (pickupCooldown > 0) pickupCooldown = Math.max(0, pickupCooldown - clampedDt);

      if (ownerIdx !== null) {
        const owner = players[ownerIdx];
        ballPos.set(
          owner.x + Math.sin(owner.facing) * 0.65,
          BALL_R,
          owner.z + Math.cos(owner.facing) * 0.65,
        );
        ballVel.set(owner.vx, 0, owner.vz);

        // Stealing / Interception by nearby defender
        if (phase === 'play' && pickupCooldown <= 0) {
          for (const p of players) {
            if (p.sentOff || p.team === owner.team || p.tackleCd > 0) continue;
            const d = Math.hypot(p.x - ballPos.x, p.z - ballPos.z);
            const stealRange = p.role === 'GK' ? 1.45 : 1.05;
            if (d < stealRange) {
              const stealChance = p.team === 'away' ? 0.08 * diff.aggression : 0.14;
              if (Math.random() < stealChance) {
                if (p.team === 'away') awayTackles += 1;
                else homeTackles += 1;
                ownerIdx = p.id;
                lastTouchTeam = p.team;
                lastTouchIdx = p.id;
                pickupCooldown = 0.5;
                p.tackleCd = 0.8;
                nexusAudio.playSoccerKick(0.35);
                if (p.team === 'home') controlledIdx = p.id;
                break;
              }
            }
          }
        }
      } else {
        // Free ball flight & turf bounce/friction
        ballVel.y += GRAVITY * clampedDt;
        ballPos.addScaledVector(ballVel, clampedDt);
        ball.rotation.x -= ballVel.z * clampedDt * 2.5;
        ball.rotation.z += ballVel.x * clampedDt * 2.5;

        if (ballPos.y <= BALL_R) {
          ballPos.y = BALL_R;
          if (Math.abs(ballVel.y) > 1.2) {
            ballVel.y = Math.abs(ballVel.y) * 0.56;
          } else {
            ballVel.y = 0;
          }
          ballVel.x *= Math.pow(0.28, clampedDt);
          ballVel.z *= Math.pow(0.28, clampedDt);
        }

        // Check pickup / interception
        if (phase === 'play' && pickupCooldown <= 0 && ballPos.y < 1.75) {
          for (const p of players) {
            if (p.sentOff) continue;
            const d = Math.hypot(p.x - ballPos.x, p.z - ballPos.z);
            const catchR = p.role === 'GK' ? 1.55 : 0.98;
            if (d < catchR) {
              // Offside check on home forward pass
              if (passCheckPending && p.id === passTargetIdx && p.team === 'home') {
                passCheckPending = false;
                if (p.z < offsideLineZ - 0.5 && passFromZ > p.z + 1.0 && p.z < 0) {
                  homeOffsides += 1;
                  issueSetPiece('freekick', 'away', p.x, p.z, 'OFFSIDE! FREE KICK');
                  nexusAudio.playFault();
                  break;
                }
              }
              if (p.role === 'GK' && ballVel.length() > 12) {
                setCallout('GREAT SAVE!', 'gold', 1.1);
                nexusAudio.playFault();
              }
              ownerIdx = p.id;
              lastTouchTeam = p.team;
              lastTouchIdx = p.id;
              pickupCooldown = 0.25;
              if (p.team === 'home') controlledIdx = p.id;
              break;
            }
          }
        }

        // Goal & Boundary checks
        if (phase === 'play') {
          const inGoalMouth = Math.abs(ballPos.x) < GOAL_HALF_W && ballPos.y < GOAL_H;
          if (ballPos.z < -HALF_L) {
            if (inGoalMouth) {
              homeScore += 1;
              kickoffTeam = 'away';
              phase = 'goal_pause';
              phaseTimer = 2.0;
              setCallout(`GOAL! HOME ${homeScore} - ${awayScore}`, 'green', 2.0);
              nexusAudio.playCrowdCheer();
              nexusAudio.playScoreChime(true);
            } else if (lastTouchTeam === 'away') {
              homeCorners += 1;
              issueSetPiece('corner', 'home', ballPos.x > 0 ? HALF_W - 0.6 : -HALF_W + 0.6, -HALF_L + 0.6, 'CORNER KICK!');
            } else {
              issueSetPiece('goalkick', 'away', 0, -HALF_L + 3.2, 'GOAL KICK');
            }
          } else if (ballPos.z > HALF_L) {
            if (inGoalMouth) {
              awayScore += 1;
              kickoffTeam = 'home';
              phase = 'goal_pause';
              phaseTimer = 2.0;
              setCallout(`GOAL! AWAY ${homeScore} - ${awayScore}`, 'red', 2.0);
              nexusAudio.playFault();
            } else if (lastTouchTeam === 'home') {
              awayCorners += 1;
              issueSetPiece('corner', 'away', ballPos.x > 0 ? HALF_W - 0.6 : -HALF_W + 0.6, HALF_L - 0.6, 'AWAY CORNER');
            } else {
              issueSetPiece('goalkick', 'home', 0, HALF_L - 3.2, 'GOAL KICK');
            }
          } else if (Math.abs(ballPos.x) > HALF_W) {
            const throwTeam: TeamId = lastTouchTeam === 'home' ? 'away' : 'home';
            issueSetPiece('throw', throwTeam, ballPos.x > 0 ? HALF_W - 0.3 : -HALF_W + 0.3, ballPos.z, throwTeam === 'home' ? 'THROW-IN (HOME)' : 'THROW-IN (AWAY)');
          }
        }
      }

      // Sync 3D player rigs & smooth damped animations
      for (const p of players) {
        if (p.sentOff) continue;
        p.rig.root.position.set(p.x, 0, p.z);
        p.rig.body.rotation.y = p.facing;
        p.rig.ring.visible = p.id === controlledIdx;
        animateTeamPlayer(p.rig, Math.hypot(p.vx, p.vz), clampedDt, p.role === 'GK' ? 0.45 : 0);
      }

      ball.position.copy(ballPos);
      bShadow.position.set(ballPos.x, 0.025, ballPos.z);

      // Smooth wide broadcast sideline-angle camera
      const targetCamX = THREE.MathUtils.clamp(ballPos.x * 0.65, -13, 13);
      const targetCamZ = THREE.MathUtils.clamp(ballPos.z + 20.5, -12, HALF_L + 16);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 4.5, clampedDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 13.8, 4.5, clampedDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 4.5, clampedDt);
      _tmpLook.set(ballPos.x * 0.55, 0.8, ballPos.z - 2.5);
      camera.lookAt(_tmpLook);

      const clockStr = formatClock();
      const buttons: SportButtonDef[] = homeHasBall
        ? [
            { id: 'primary', label: shootCharging ? 'RELEASE' : 'SHOOT', subLabel: 'Power', hotkey: 'Space', tone: 'amber', holdable: true },
            { id: 'secondary', label: 'PASS', subLabel: 'Short', hotkey: 'E', tone: 'emerald' },
            { id: 'tertiary', label: 'THROUGH', subLabel: 'Lead', hotkey: 'F', tone: 'sky' },
            { id: 'quinary', label: 'SWITCH', subLabel: 'Player', hotkey: 'Q', tone: 'rose' },
          ]
        : [
            { id: 'primary', label: 'TACKLE', subLabel: 'Press', hotkey: 'Space', tone: 'rose' },
            { id: 'quaternary', label: 'SLIDE', subLabel: 'Steal', hotkey: 'C', tone: 'amber' },
            { id: 'quinary', label: 'SWITCH', subLabel: controlledIdx === 0 ? 'Outfield' : 'Def/GK', hotkey: 'Q', tone: 'sky' },
          ];

      return {
        sport: 'soccer',
        primaryLabel: 'HOME',
        primaryScore: String(homeScore),
        secondaryLabel: 'AWAY',
        secondaryScore: String(awayScore),
        metaLabel: half === 1 ? '1H' : '2H',
        metaValue: clockStr,
        statusTag: `${matchMode.replace(/_/g, ' ').toUpperCase()} • ${players[controlledIdx].role} • Diff: ${diff.label}${homeReds > 0 ? ` • ${homeReds} Red` : ''}`,
        callout,
        calloutTone,
        actionLabel: homeHasBall ? (shootCharging ? 'RELEASE' : 'SHOOT') : 'TACKLE',
        buttons,
        hint: 'Move: WASD / Stick  •  Sprint: Shift  •  SHOOT/TACKLE: Space  •  PASS: E  •  THROUGH: F  •  SLIDE: C  •  SWITCH: Q',
        powerCharge: shootCharging ? shootCharge : null,
        sweetSpot: [0.58, 0.86],
        streak: homeScore,
        matchClock: clockStr,
        periodLabel: half === 1 ? '1H' : '2H',
        matchStats: buildStats(),
      };
    },
    dispose() {
      teamRes.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
