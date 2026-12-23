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

const HALF_W = 8.4;
const HALF_L = 14.5;
const HOOP_Z = 12.6;
const HOOP_Y = 3.05;
const RIM_R = 0.28;
const BALL_R = 0.145;
const GRAVITY = -14.8;
const QUARTER_SEC = 45; // ~3 min full 4-quarter match
const THREE_PT_DIST = 6.3;

type TeamId = 'home' | 'away';
type PosId = 'PG' | 'SG' | 'SF' | 'PF' | 'C';
type BballPhase = 'tipoff' | 'play' | 'freethrow' | 'score_pause' | 'halftime' | 'gameover';

interface BballPlayer {
  id: number;
  team: TeamId;
  pos: PosId;
  x: number;
  z: number;
  vx: number;
  vz: number;
  jumpY: number;
  jumpVy: number;
  facing: number;
  slotX: number;
  slotZ: number;
  rig: TeamPlayerRig;
}

const POS_OFFSETS: Array<[PosId, number, number]> = [
  ['PG', 0, 5.2],
  ['SG', -5.4, 7.6],
  ['SF', 5.4, 7.6],
  ['PF', -3.0, 10.2],
  ['C', 2.8, 11.2],
];

const _tmpLook = new THREE.Vector3();

export function createBasketballGame(textures: SportsTextureSet): SportGameModule {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Full 5v5 Hardwood Court
  const courtGeo = new THREE.PlaneGeometry(HALF_W * 2 + 4.8, HALF_L * 2 + 4.2);
  const courtMat = new THREE.MeshStandardMaterial({
    map: textures.basketballFullCourtMap,
    roughness: 0.42,
    metalness: 0.06,
  });
  const court = new THREE.Mesh(courtGeo, courtMat);
  court.rotation.x = -Math.PI / 2;
  court.receiveShadow = true;
  group.add(court);
  geometries.push(courtGeo);
  materials.push(courtMat);

  // Build both Hoops (Away hoop at -HOOP_Z that Home attacks; Home hoop at +HOOP_Z that Away attacks)
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.78 });
  const boardMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.08,
    metalness: 0.08,
    transparent: true,
    opacity: 0.56,
    clearcoat: 1.0,
  });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.3, metalness: 0.75 });
  const netMat = new THREE.MeshStandardMaterial({
    map: textures.netAlphaMap,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.9,
  });
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.14, 3.85, 8);
  const armGeo = new THREE.BoxGeometry(0.16, 0.16, 1.55);
  const boardGeo = new THREE.BoxGeometry(1.9, 1.15, 0.07);
  const rimGeo = new THREE.TorusGeometry(RIM_R, 0.028, 8, 20);
  const netGeo = new THREE.CylinderGeometry(RIM_R, 0.16, 0.52, 10, 1, true);
  geometries.push(poleGeo, armGeo, boardGeo, rimGeo, netGeo);
  materials.push(poleMat, boardMat, rimMat, netMat);

  const awayNet = new THREE.Mesh(netGeo, netMat);
  const homeNet = new THREE.Mesh(netGeo, netMat);

  const buildHoop = (dirSign: -1 | 1, netMesh: THREE.Mesh) => {
    const h = new THREE.Group();
    const zHoop = dirSign * HOOP_Z;
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(0, 1.925, zHoop + dirSign * 1.45);
    pole.castShadow = true;
    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(0, 3.35, zHoop + dirSign * 0.78);
    const board = new THREE.Mesh(boardGeo, boardMat);
    board.position.set(0, 3.46, zHoop + dirSign * 0.38);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, HOOP_Y, zHoop);
    netMesh.position.set(0, HOOP_Y - 0.26, zHoop);
    h.add(pole, arm, board, rim, netMesh);
    return h;
  };
  group.add(buildHoop(-1, awayNet));
  group.add(buildHoop(1, homeNet));

  // Shared athlete rigs for 5v5 = 10 players
  const teamRes = createSharedTeamResources(textures.contactShadowMap);
  const homeJerseyMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.62 });
  const homeShortsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
  const awayJerseyMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.62 });
  const awayShortsMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  const skinVariants = [
    new THREE.MeshStandardMaterial({ color: 0x9b6441, roughness: 0.72 }),
    new THREE.MeshStandardMaterial({ color: 0xcf9670, roughness: 0.72 }),
    new THREE.MeshStandardMaterial({ color: 0x6f452c, roughness: 0.72 }),
    new THREE.MeshStandardMaterial({ color: 0xe3b18a, roughness: 0.72 }),
  ];
  materials.push(homeJerseyMat, homeShortsMat, awayJerseyMat, awayShortsMat, ...skinVariants);

  const players: BballPlayer[] = [];
  POS_OFFSETS.forEach(([pos, ox, oz], idx) => {
    const scale = pos === 'C' ? 1.12 : pos === 'PF' ? 1.09 : pos === 'SF' ? 1.06 : 1.02;
    const rig = createTeamPlayerRig(teamRes, homeJerseyMat, homeShortsMat, skinVariants[idx % skinVariants.length], scale);
    group.add(rig.root);
    players.push({
      id: idx,
      team: 'home',
      pos,
      x: ox,
      z: oz * 0.45,
      vx: 0,
      vz: 0,
      jumpY: 0,
      jumpVy: 0,
      facing: Math.PI,
      slotX: ox,
      slotZ: oz,
      rig,
    });
  });

  POS_OFFSETS.forEach(([pos, ox, oz], idx) => {
    const scale = pos === 'C' ? 1.12 : pos === 'PF' ? 1.09 : pos === 'SF' ? 1.06 : 1.02;
    const rig = createTeamPlayerRig(teamRes, awayJerseyMat, awayShortsMat, skinVariants[(idx + 1) % skinVariants.length], scale);
    group.add(rig.root);
    players.push({
      id: 5 + idx,
      team: 'away',
      pos,
      x: ox,
      z: -oz * 0.45,
      vx: 0,
      vz: 0,
      jumpY: 0,
      jumpVy: 0,
      facing: 0,
      slotX: ox,
      slotZ: -oz,
      rig,
    });
  });

  // Pebbled Basketball + Shadow
  const ballGeo = new THREE.SphereGeometry(BALL_R, 14, 12);
  const ballMat = new THREE.MeshStandardMaterial({ map: textures.basketballLeatherMap, roughness: 0.65 });
  const ball = new THREE.Mesh(ballGeo, ballMat);
  ball.castShadow = true;
  group.add(ball);
  const bShadowGeo = new THREE.PlaneGeometry(0.62, 0.62);
  const bShadow = new THREE.Mesh(bShadowGeo, teamRes.shadowMat);
  bShadow.rotation.x = -Math.PI / 2;
  bShadow.position.y = 0.025;
  group.add(bShadow);
  geometries.push(ballGeo, bShadowGeo);
  materials.push(ballMat);

  // Match State
  let difficulty: DifficultyLevel = 'professional';
  let matchMode = 'full_5v5';
  let customQuarterSec = QUARTER_SEC;
  let phase: BballPhase = 'tipoff';
  let quarter = 1;
  let qClock = QUARTER_SEC;
  let shotClock = 24;
  let homeScore = 0;
  let awayScore = 0;
  let controlledIdx = 0; // Home PG
  let ownerIdx: number | null = null;
  let shooterIdx = -1;
  let lastPasserIdx = -1;
  let lastShotTeam: TeamId = 'home';
  let lastShotIsThree = false;
  let lastShotIsFT = false;
  let shotInFlight = false;
  let shotScored = false;
  let phaseTimer = 1.0;

  let charging = false;
  let charge = 0;
  let chargeDir = 1;
  let pickupCooldown = 0;
  let aiDecisionTimer = 0;
  let homeNetBounce = 0;
  let awayNetBounce = 0;

  const ballPos = new THREE.Vector3(0, 2.2, 0);
  const ballVel = new THREE.Vector3();

  // Stats
  let homeFGM = 0;
  let homeFGA = 0;
  let awayFGM = 0;
  let awayFGA = 0;
  let home3PM = 0;
  let away3PM = 0;
  let homeReb = 0;
  let awayReb = 0;
  let homeAst = 0;
  let awayAst = 0;
  let homeStl = 0;
  let awayStl = 0;
  let homeBlk = 0;
  let awayBlk = 0;
  let homeTO = 0;
  let awayTO = 0;
  let homeFouls = 0;
  let awayFouls = 0;

  let callout: string | null = 'TIP-OFF! 5v5 FULL COURT';
  let calloutTone: 'gold' | 'green' | 'sky' | 'red' = 'sky';
  let calloutTimer = 2.4;

  const setCallout = (msg: string, tone: 'gold' | 'green' | 'sky' | 'red', dur = 1.5) => {
    callout = msg;
    calloutTone = tone;
    calloutTimer = dur;
  };

  const resetPositions = (possessionTeam: TeamId) => {
    players.forEach((p) => {
      const sign = p.team === 'home' ? 1 : -1;
      p.x = p.slotX * 0.72;
      p.z = possessionTeam === p.team ? sign * Math.min(4.2, Math.abs(p.slotZ) * 0.45) : -sign * Math.abs(p.slotZ) * 0.55;
      p.vx = 0;
      p.vz = 0;
      p.jumpY = 0;
      p.jumpVy = 0;
    });
    ownerIdx = possessionTeam === 'home' ? 0 : 5;
    controlledIdx = 0;
    shotClock = 24;
    shotInFlight = false;
    charging = false;
    charge = 0;
    pickupCooldown = 0.25;
  };

  const reset = () => {
    quarter = 1;
    qClock = QUARTER_SEC;
    shotClock = 24;
    homeScore = 0;
    awayScore = 0;
    homeFGM = 0; homeFGA = 0; awayFGM = 0; awayFGA = 0;
    home3PM = 0; away3PM = 0;
    homeReb = 0; awayReb = 0;
    homeAst = 0; awayAst = 0;
    homeStl = 0; awayStl = 0;
    homeBlk = 0; awayBlk = 0;
    homeTO = 0; awayTO = 0;
    homeFouls = 0; awayFouls = 0;
    players.forEach((p, idx) => {
      p.x = p.team === 'home' ? (idx === 4 ? 0 : p.slotX * 0.7) : (idx === 9 ? 0 : p.slotX * 0.7);
      p.z = p.team === 'home' ? (idx === 4 ? 0.9 : 3.2 + (idx % 3)) : (idx === 9 ? -0.9 : -3.2 - (idx % 3));
      p.vx = 0; p.vz = 0; p.jumpY = 0; p.jumpVy = 0;
    });
    ballPos.set(0, 3.3, 0);
    ballVel.set(0, 4.2, 0);
    ownerIdx = null;
    controlledIdx = 0;
    phase = 'tipoff';
    phaseTimer = 1.05;
    shotInFlight = false;
    charging = false;
    charge = 0;
    setCallout('TIP-OFF! 5v5 FULL COURT', 'sky', 2.2);
  };

  const formatClock = (sec: number): string => {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    return `${m}:${String(s % 60).padStart(2, '0')}`;
  };

  const buildStats = (): MatchStatRow[] => {
    const hPct = homeFGA > 0 ? Math.round((homeFGM / homeFGA) * 100) : 0;
    const aPct = awayFGA > 0 ? Math.round((awayFGM / awayFGA) * 100) : 0;
    return [
      { label: 'FG% (M/A)', you: `${hPct}% (${homeFGM}/${homeFGA})`, opp: `${aPct}% (${awayFGM}/${awayFGA})` },
      { label: '3-PT Made', you: `${home3PM}`, opp: `${away3PM}` },
      { label: 'Rebounds', you: `${homeReb}`, opp: `${awayReb}` },
      { label: 'Assists', you: `${homeAst}`, opp: `${awayAst}` },
      { label: 'Steals / Blocks', you: `${homeStl} / ${homeBlk}`, opp: `${awayStl} / ${awayBlk}` },
      { label: 'Turnovers / Fouls', you: `${homeTO} / ${homeFouls}`, opp: `${awayTO} / ${awayFouls}` },
    ];
  };

  const shootBall = (idx: number, accuracyErr: number, isLayup: boolean, isFreeThrow = false) => {
    const p = players[idx];
    const targetZ = p.team === 'home' ? -HOOP_Z : HOOP_Z;
    const dist = Math.hypot(p.x, p.z - targetZ);
    const isThree = !isLayup && !isFreeThrow && dist >= THREE_PT_DIST;

    ownerIdx = null;
    shooterIdx = idx;
    lastShotTeam = p.team;
    lastShotIsThree = isThree;
    lastShotIsFT = isFreeThrow;
    shotInFlight = true;
    shotScored = false;
    pickupCooldown = 0.35;
    p.jumpVy = isLayup ? 6.2 : 4.2;

    if (!isFreeThrow) {
      if (p.team === 'home') homeFGA += 1;
      else awayFGA += 1;
    }

    const flightTime = isLayup ? 0.65 : isFreeThrow ? 0.88 : Math.max(0.8, 0.92 + dist * 0.025);
    const missMag = Math.abs(accuracyErr) <= 0.11 ? 0 : Math.min(0.88, Math.abs(accuracyErr) * 2.15);
    const tx = missMag > 0 ? (Math.random() > 0.5 ? 1 : -1) * missMag : 0;
    const tz = targetZ + (missMag > 0 ? accuracyErr * 1.4 : 0);

    ballPos.set(p.x, isLayup ? 2.65 : 2.15, p.z);
    ballVel.x = (tx - ballPos.x) / flightTime;
    ballVel.z = (tz - ballPos.z) / flightTime;
    ballVel.y = (HOOP_Y - ballPos.y - 0.5 * GRAVITY * flightTime * flightTime) / flightTime;
    nexusAudio.playBasketballBounce();
  };

  const passBall = (fromIdx: number, dirX: number, dirZ: number) => {
    const from = players[fromIdx];
    let bestIdx = -1;
    let bestScore = -999;
    const hasDir = Math.hypot(dirX, dirZ) > 0.25;
    for (const cand of players) {
      if (cand.team !== from.team || cand.id === from.id) continue;
      const dx = cand.x - from.x;
      const dz = cand.z - from.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.2) continue;
      let sc = -d * 0.25;
      if (hasDir) sc += ((dx * dirX + dz * dirZ) / (d * Math.hypot(dirX, dirZ))) * 15;
      if (sc > bestScore) {
        bestScore = sc;
        bestIdx = cand.id;
      }
    }
    if (bestIdx >= 0) {
      const mate = players[bestIdx];
      lastPasserIdx = fromIdx;
      ownerIdx = null;
      pickupCooldown = 0.18;
      const dx = mate.x - from.x;
      const dz = mate.z - from.z;
      const d = Math.max(0.1, Math.hypot(dx, dz));
      ballPos.set(from.x, 1.5, from.z);
      ballVel.set((dx / d) * 16.5, 2.2, (dz / d) * 16.5);
      if (from.team === 'home') controlledIdx = bestIdx;
    }
  };

  reset();

  return {
    id: 'basketball',
    group,
    reset,
    setDifficulty(d: DifficultyLevel) {
      difficulty = d;
    },
    setMatchMode(modeId: string, config?: { targetScore?: number; durationSec?: number; division?: string }) {
      matchMode = modeId;
      customQuarterSec = config?.durationSec && config.durationSec >= 20 ? config.durationSec : QUARTER_SEC;
      reset();
      qClock = customQuarterSec;
      if (modeId === 'three_point_contest') {
        callout = '3-POINT CONTEST — ARC SHOOTING';
      } else if (modeId === 'free_throw') {
        callout = 'FREE-THROW COMP — CHARITY STRIPE';
      } else if (modeId === 'one_v_one') {
        callout = '1V1 ISO DUEL';
      } else if (modeId === 'three_v_three') {
        callout = '3V3 HALF-COURT RUN';
      } else if (modeId === 'training') {
        callout = 'TRAINING COURT — FREE SHOOTAROUND';
      }
      calloutTone = 'gold';
      calloutTimer = 2.4;
    },
    setPlayerStyle(style) {
      homeJerseyMat.color.set(style.jerseyColor);
      homeShortsMat.color.set(style.shortsColor);
    },
    update(dt: number, elapsed: number, input: InputState, camera: THREE.PerspectiveCamera): SportHudState {
      const clampedDt = Math.min(dt, 0.05);
      const diff = getDifficultyProfile(difficulty);

      if (calloutTimer > 0) {
        calloutTimer -= clampedDt;
        if (calloutTimer <= 0 && phase === 'play') callout = null;
      }
      if (homeNetBounce > 0) {
        homeNetBounce = Math.max(0, homeNetBounce - clampedDt * 3.5);
        homeNet.scale.set(1 + Math.sin(homeNetBounce * Math.PI * 2) * 0.22, 1, 1 + Math.sin(homeNetBounce * Math.PI * 2) * 0.22);
      } else homeNet.scale.set(1, 1, 1);
      if (awayNetBounce > 0) {
        awayNetBounce = Math.max(0, awayNetBounce - clampedDt * 3.5);
        awayNet.scale.set(1 + Math.sin(awayNetBounce * Math.PI * 2) * 0.22, 1, 1 + Math.sin(awayNetBounce * Math.PI * 2) * 0.22);
      } else awayNet.scale.set(1, 1, 1);

      if (phase === 'gameover') {
        const winner = homeScore > awayScore ? 'you' : awayScore > homeScore ? 'opp' : 'draw';
        return {
          sport: 'basketball',
          primaryLabel: 'HOME (5)',
          primaryScore: String(homeScore),
          secondaryLabel: 'AWAY (5)',
          secondaryScore: String(awayScore),
          metaLabel: 'FINAL',
          metaValue: quarter > 4 ? `OT${quarter - 4}` : '4Q',
          statusTag: winner === 'you' ? 'Victory! Final Buzzer' : 'Final Buzzer — Play Again',
          callout: `FINAL  ${homeScore} - ${awayScore}`,
          calloutTone: winner === 'you' ? 'gold' : 'red',
          actionLabel: 'REMATCH',
          buttons: [{ id: 'primary', label: 'REMATCH', hotkey: 'R', tone: 'amber' }],
          hint: 'Game complete! Press R or Rematch to play again.',
          powerCharge: null,
          sweetSpot: null,
          streak: homeScore,
          roundOver: true,
          matchClock: '0:00',
          periodLabel: 'FINAL',
          winner,
          matchStats: buildStats(),
        };
      }

      if (phase === 'halftime') {
        phaseTimer -= clampedDt;
        if (phaseTimer <= 0 || input.actionPressed) {
          quarter = 3;
          qClock = QUARTER_SEC;
          resetPositions('away');
          phase = 'play';
          setCallout('3RD QUARTER TIP!', 'sky', 1.6);
        }
        return {
          sport: 'basketball',
          primaryLabel: 'HOME (5)',
          primaryScore: String(homeScore),
          secondaryLabel: 'AWAY (5)',
          secondaryScore: String(awayScore),
          metaLabel: 'HALF-TIME',
          metaValue: 'HT',
          statusTag: 'Press Space to start Q3',
          callout: 'HALF-TIME BREAK',
          calloutTone: 'gold',
          actionLabel: 'START Q3',
          buttons: [{ id: 'primary', label: 'START Q3', hotkey: 'Space', tone: 'amber' }],
          hint: 'Half-time! Press Space to start the second half.',
          powerCharge: null,
          sweetSpot: null,
          streak: homeScore,
          matchClock: '0:00',
          periodLabel: 'HT',
          matchStats: buildStats(),
        };
      }

      if (phase === 'tipoff') {
        phaseTimer -= clampedDt;
        ballVel.y += GRAVITY * clampedDt;
        ballPos.addScaledVector(ballVel, clampedDt);
        if (phaseTimer <= 0) {
          const homeWinsTip = Math.random() < 0.58;
          ownerIdx = homeWinsTip ? 0 : 5;
          phase = 'play';
          shotClock = 24;
          setCallout(homeWinsTip ? 'HOME WINS TIP-OFF!' : 'AWAY WINS TIP-OFF', homeWinsTip ? 'green' : 'gold', 1.4);
        }
      } else if (phase === 'score_pause') {
        phaseTimer -= clampedDt;
        if (phaseTimer <= 0) {
          resetPositions(lastShotTeam === 'home' ? 'away' : 'home');
          phase = 'play';
        }
      } else if (phase === 'freethrow') {
        phaseTimer -= clampedDt;
        if (ownerIdx !== null && players[ownerIdx].team === 'home') {
          if (input.actionPressed || phaseTimer <= -2.0) {
            shootBall(ownerIdx, (Math.random() - 0.5) * 0.14, false, true);
            phase = 'play';
          }
        } else if (ownerIdx !== null && phaseTimer <= 0) {
          shootBall(ownerIdx, (Math.random() - 0.5) * (0.4 - diff.shotAccuracy * 0.25), false, true);
          phase = 'play';
        }
      }

      // Advance Game & Shot Clocks
      if (phase === 'play') {
        qClock = Math.max(0, qClock - clampedDt);
        if (!shotInFlight) {
          shotClock = Math.max(0, shotClock - clampedDt);
          if (shotClock <= 0 && ownerIdx !== null) {
            const toTeam = players[ownerIdx].team;
            if (toTeam === 'home') homeTO += 1;
            else awayTO += 1;
            setCallout('SHOT CLOCK VIOLATION!', 'red', 1.5);
            nexusAudio.playFault();
            resetPositions(toTeam === 'home' ? 'away' : 'home');
          }
        }
        if (qClock <= 0 && !shotInFlight) {
          if (quarter === 2) {
            phase = 'halftime';
            phaseTimer = 4.0;
            setCallout('HALF-TIME!', 'gold', 3.0);
          } else if (quarter >= 4 && homeScore !== awayScore) {
            phase = 'gameover';
            setCallout(`FINAL  ${homeScore} - ${awayScore}`, homeScore > awayScore ? 'gold' : 'red', 99);
            nexusAudio.playCrowdCheer();
          } else {
            quarter += 1;
            qClock = quarter > 4 ? 25 : QUARTER_SEC;
            resetPositions(quarter % 2 === 0 ? 'away' : 'home');
            setCallout(quarter > 4 ? `OVERTIME ${quarter - 4}!` : `QUARTER ${quarter}`, 'sky', 1.8);
          }
        }
      }

      // User input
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

      if (ownerIdx !== null && players[ownerIdx].team === 'home') {
        controlledIdx = ownerIdx;
      }

      const active = players[controlledIdx];
      const homeHasBall = ownerIdx === controlledIdx;

      if (phase === 'play') {
        const sprint = input.sprintDown ? 1.25 : 1.0;
        const speed = (homeHasBall ? 7.2 : 7.8) * sprint;
        active.vx = THREE.MathUtils.damp(active.vx, mx * speed, 12, clampedDt);
        active.vz = THREE.MathUtils.damp(active.vz, mz * speed, 12, clampedDt);
        active.x = THREE.MathUtils.clamp(active.x + active.vx * clampedDt, -HALF_W + 0.5, HALF_W - 0.5);
        active.z = THREE.MathUtils.clamp(active.z + active.vz * clampedDt, -HALF_L + 0.6, HALF_L - 0.6);
        if (moveMag > 0.12) active.facing = Math.atan2(mx, mz);

        if (homeHasBall) {
          if (input.secondaryPressed) {
            passBall(controlledIdx, mx, mz);
          } else if (input.tertiaryPressed) {
            // Drive Layup / Dunk!
            active.x = THREE.MathUtils.damp(active.x, 0, 10, 0.2);
            active.z = Math.max(-HOOP_Z + 1.5, active.z - 2.2);
            shootBall(controlledIdx, 0.02, true);
            setCallout('LAYUP / DUNK!', 'gold', 0.9);
          } else {
            if (input.actionDown || input.jumpQueued) {
              input.jumpQueued = false;
              charging = true;
            }
            if (charging) {
              charge += chargeDir * clampedDt * 1.3;
              if (charge >= 1) { charge = 1; chargeDir = -1; }
              else if (charge <= 0) { charge = 0; chargeDir = 1; }
              if (input.actionReleased) {
                charging = false;
                shootBall(controlledIdx, charge - 0.72, false);
                charge = 0;
              }
            }
          }
        } else {
          charging = false;
          charge = 0;
          // Block / Rebound Jump (`C` or `Space`)
          if ((input.quaternaryPressed || input.actionPressed) && active.jumpY === 0) {
            active.jumpVy = 6.2;
            if (shotInFlight && Math.hypot(active.x - ballPos.x, active.z - ballPos.z) < 2.2 && ballPos.y < 3.4) {
              homeBlk += 1;
              ballVel.z = -ballVel.z * 0.5;
              ballVel.x += (Math.random() - 0.5) * 4;
              shotInFlight = false;
              setCallout('BLOCKED!!', 'green', 1.1);
              nexusAudio.playRimClang();
            }
          }
          // Steal / Switch (`Q`)
          if (input.quinaryPressed) {
            if (ownerIdx !== null && players[ownerIdx].team === 'away' && Math.hypot(active.x - players[ownerIdx].x, active.z - players[ownerIdx].z) < 2.1) {
              if (Math.random() < 0.45) {
                homeStl += 1;
                awayTO += 1;
                ownerIdx = controlledIdx;
                shotClock = 24;
                setCallout('STEAL!', 'green', 1.0);
                nexusAudio.playBasketballBounce();
              } else if (Math.random() < 0.28) {
                homeFouls += 1;
                setCallout('FOUL! FREE THROW', 'red', 1.4);
                phase = 'freethrow';
                phaseTimer = 1.0;
                const shooter = players[ownerIdx];
                shooter.x = 0;
                shooter.z = HOOP_Z - 4.4;
                nexusAudio.playFault();
              }
            } else {
              // Switch to nearest teammate
              let best = controlledIdx;
              let bd = 999;
              for (let i = 0; i < 5; i += 1) {
                if (i === controlledIdx) continue;
                const d = Math.hypot(players[i].x - ballPos.x, players[i].z - ballPos.z);
                if (d < bd) { bd = d; best = i; }
              }
              controlledIdx = best;
            }
          }
        }
      }

      // AI Decisions (throttled)
      aiDecisionTimer -= clampedDt;
      const runAi = aiDecisionTimer <= 0;
      if (runAi) aiDecisionTimer = diff.reactionDelay;

      for (const p of players) {
        // Vertical jump physics
        if (p.jumpY > 0 || p.jumpVy !== 0) {
          p.jumpVy += GRAVITY * clampedDt;
          p.jumpY += p.jumpVy * clampedDt;
          if (p.jumpY <= 0) { p.jumpY = 0; p.jumpVy = 0; }
        }
        if (p.id === controlledIdx || phase !== 'play') continue;

        const isHome = p.team === 'home';
        const teamHasBall = ownerIdx !== null && players[ownerIdx].team === p.team;
        let tx = p.slotX;
        let tz = isHome ? -Math.abs(p.slotZ) : Math.abs(p.slotZ);

        if (teamHasBall) {
          tx = p.slotX;
          tz = isHome ? -Math.abs(p.slotZ) : Math.abs(p.slotZ);
        } else {
          // Defend own basket
          const ownHoopZ = isHome ? HOOP_Z : -HOOP_Z;
          tx = p.slotX * 0.68 + ballPos.x * 0.25;
          tz = THREE.MathUtils.clamp(ownHoopZ + (isHome ? -Math.abs(p.slotZ) * 0.65 : Math.abs(p.slotZ) * 0.65), -HALF_L + 1.5, HALF_L - 1.5);
          if (ownerIdx !== null && players[ownerIdx].team !== p.team && p.id % 5 === ownerIdx % 5) {
            tx = players[ownerIdx].x;
            tz = players[ownerIdx].z + (isHome ? 1.15 : -1.15);
          }
        }

        if (ownerIdx === p.id && !isHome) {
          tx = p.x * 0.6;
          tz = HOOP_Z - 4.2;
          if (runAi) {
            const dist = Math.hypot(p.x, p.z - HOOP_Z);
            if (dist < 8.5 && Math.random() < 0.28 + diff.aggression * 0.35) {
              const err = (Math.random() - 0.5) * (0.48 - diff.shotAccuracy * 0.34);
              shootBall(p.id, err, dist < 3.0);
            } else if (Math.random() < 0.24) {
              passBall(p.id, 0, 1);
            }
          }
        }

        const dx = tx - p.x;
        const dz = tz - p.z;
        const d = Math.hypot(dx, dz);
        const spd = (isHome ? 6.2 : 6.4 * diff.speedMult);
        p.vx = THREE.MathUtils.damp(p.vx, d > 0.3 ? (dx / d) * Math.min(spd, d * 2.2) : 0, 8, clampedDt);
        p.vz = THREE.MathUtils.damp(p.vz, d > 0.3 ? (dz / d) * Math.min(spd, d * 2.2) : 0, 8, clampedDt);
        p.x = THREE.MathUtils.clamp(p.x + p.vx * clampedDt, -HALF_W + 0.5, HALF_W - 0.5);
        p.z = THREE.MathUtils.clamp(p.z + p.vz * clampedDt, -HALF_L + 0.6, HALF_L - 0.6);
        if (Math.hypot(p.vx, p.vz) > 0.35) p.facing = Math.atan2(p.vx, p.vz);
      }

      // Ball physics & scoring
      if (pickupCooldown > 0) pickupCooldown = Math.max(0, pickupCooldown - clampedDt);
      if (ownerIdx !== null) {
        const ow = players[ownerIdx];
        const dribbleY = 0.55 + Math.abs(Math.sin(elapsed * 8.5)) * 0.72;
        ballPos.set(ow.x + Math.sin(ow.facing) * 0.48, charging ? 2.15 : dribbleY, ow.z + Math.cos(ow.facing) * 0.48);
        ball.rotation.x = elapsed * 4;
      } else if (phase === 'play') {
        const prevY = ballPos.y;
        ballVel.y += GRAVITY * clampedDt;
        ballPos.addScaledVector(ballVel, clampedDt);
        ball.rotation.x -= clampedDt * 9;

        const targetZ = lastShotTeam === 'home' ? -HOOP_Z : HOOP_Z;
        if (shotInFlight && !shotScored && prevY >= HOOP_Y && ballPos.y < HOOP_Y && ballVel.y < 0) {
          const rDist = Math.hypot(ballPos.x, ballPos.z - targetZ);
          if (rDist < RIM_R + 0.16) {
            shotScored = true;
            const pts = lastShotIsFT ? 1 : lastShotIsThree ? 3 : 2;
            if (lastShotTeam === 'home') {
              homeScore += pts;
              homeFGM += lastShotIsFT ? 0 : 1;
              if (lastShotIsThree) home3PM += 1;
              if (lastPasserIdx >= 0 && lastPasserIdx !== shooterIdx && players[lastPasserIdx].team === 'home') homeAst += 1;
              awayNetBounce = 1.0;
              setCallout(lastShotIsThree ? 'SPLASH! +3 PTS' : `BUCKET! +${pts}`, 'green', 1.4);
            } else {
              awayScore += pts;
              awayFGM += lastShotIsFT ? 0 : 1;
              if (lastShotIsThree) away3PM += 1;
              homeNetBounce = 1.0;
              setCallout(`AWAY +${pts}`, 'red', 1.2);
            }
            nexusAudio.playSwish();
            lastPasserIdx = -1;
            phase = 'score_pause';
            phaseTimer = 1.4;
            shotInFlight = false;
          } else if (rDist < RIM_R + 0.45) {
            ballVel.y = Math.abs(ballVel.y) * 0.48;
            ballVel.x += ballPos.x * 2.4;
            ballVel.z += (ballPos.z - targetZ) * 2.4;
            nexusAudio.playRimClang();
          }
        }

        if (ballPos.y <= BALL_R) {
          ballPos.y = BALL_R;
          ballVel.y = Math.abs(ballVel.y) * 0.62;
          ballVel.x *= 0.86;
          ballVel.z *= 0.86;
          if (shotInFlight) {
            shotInFlight = false;
            shotClock = 24;
          }
        }

        // Rebound / Loose ball catch
        if (pickupCooldown <= 0 && ballPos.y < 2.2) {
          for (const p of players) {
            if (Math.hypot(p.x - ballPos.x, p.z - ballPos.z) < 1.05) {
              if (!shotScored && shooterIdx >= 0) {
                if (p.team === 'home') homeReb += 1;
                else awayReb += 1;
                shooterIdx = -1;
              }
              ownerIdx = p.id;
              shotClock = 24;
              shotInFlight = false;
              if (p.team === 'home') controlledIdx = p.id;
              break;
            }
          }
        }
      }

      // Update player rigs
      for (const p of players) {
        p.rig.root.position.set(p.x, p.jumpY, p.z);
        p.rig.body.rotation.y = p.facing;
        p.rig.ring.visible = p.id === controlledIdx;
        animateTeamPlayer(p.rig, Math.hypot(p.vx, p.vz), clampedDt, p.jumpY > 0.1 || (charging && p.id === controlledIdx) ? 2.1 : 0);
      }
      ball.position.copy(ballPos);
      bShadow.position.set(ballPos.x, 0.025, ballPos.z);

      // Smooth wide full-court broadcast camera
      camera.position.x = THREE.MathUtils.damp(camera.position.x, ballPos.x * 0.45, 5, clampedDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 10.6, 5, clampedDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, ballPos.z + 15.2, 5, clampedDt);
      _tmpLook.set(ballPos.x * 0.35, 1.4, ballPos.z - 2.0);
      camera.lookAt(_tmpLook);

      const clockStr = formatClock(qClock);
      const qLabel = quarter > 4 ? `OT${quarter - 4}` : `Q${quarter}`;
      const buttons: SportButtonDef[] = homeHasBall
        ? [
            { id: 'primary', label: charging ? 'RELEASE' : 'SHOOT', subLabel: Math.hypot(active.x, active.z + HOOP_Z) >= THREE_PT_DIST ? '3-PT' : '2-PT', hotkey: 'Space', tone: 'amber', holdable: true },
            { id: 'secondary', label: 'PASS', subLabel: 'Team', hotkey: 'E', tone: 'emerald' },
            { id: 'tertiary', label: 'LAYUP', subLabel: 'Dunk', hotkey: 'F', tone: 'sky' },
          ]
        : [
            { id: 'primary', label: 'BLOCK', subLabel: 'Rebound', hotkey: 'Space', tone: 'sky' },
            { id: 'quaternary', label: 'JUMP', subLabel: 'Contest', hotkey: 'C', tone: 'amber' },
            { id: 'quinary', label: 'STEAL', subLabel: 'Switch', hotkey: 'Q', tone: 'rose' },
          ];

      return {
        sport: 'basketball',
        primaryLabel: 'HOME',
        primaryScore: String(homeScore),
        secondaryLabel: 'AWAY',
        secondaryScore: String(awayScore),
        metaLabel: `${qLabel} • SC ${Math.ceil(shotClock)}`,
        metaValue: clockStr,
        statusTag: `${matchMode.replace(/_/g, ' ').toUpperCase()} • ${players[controlledIdx].pos} • Diff: ${diff.label}`,
        callout,
        calloutTone,
        actionLabel: homeHasBall ? (charging ? 'RELEASE' : 'SHOOT') : 'BLOCK',
        buttons,
        hint: 'Move: WASD / Stick  •  Sprint: Shift  •  SHOOT/BLOCK: Space  •  PASS: E  •  LAYUP: F  •  STEAL/SWITCH: Q',
        powerCharge: charging ? charge : null,
        sweetSpot: [0.6, 0.84],
        streak: homeScore,
        matchClock: clockStr,
        periodLabel: qLabel,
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
