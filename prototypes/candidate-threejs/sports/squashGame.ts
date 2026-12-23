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
import { ArticulatedAthlete, createRealisticAthlete } from './athleteModel';

const COURT_W = 6.4;
const COURT_L = 9.75;
const FRONT_Z = -COURT_L * 0.5;
const BACK_Z = COURT_L * 0.5;
const SIDE_X = COURT_W * 0.5;
const TIN_H = 0.48;
const SERVICE_LINE_H = 1.78;
const OUT_LINE_H = 4.57;
const WALL_H = 5.2;
const GRAVITY = -13.2;

const _tmpVec = new THREE.Vector3();

export function createSquashGame(textures: SportsTextureSet): SportGameModule {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Beechwood Parquet Squash Floor with Official Red Service Boxes & Lines
  const floorGeo = new THREE.PlaneGeometry(COURT_W, COURT_L);
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.squashFloorMap,
    roughness: 0.48,
    metalness: 0.04,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Enclosed Professional Court Walls
  const frontWallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.52, metalness: 0.05 });
  const sideWallMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.25,
    metalness: 0.08,
    transparent: true,
    opacity: 0.58,
  });
  const backGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbd5e1,
    roughness: 0.1,
    metalness: 0.12,
    transparent: true,
    opacity: 0.26,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const tinMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.58, metalness: 0.35 });
  const redLineMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });

  const frontWallGeo = new THREE.BoxGeometry(COURT_W + 0.2, WALL_H, 0.2);
  const frontWall = new THREE.Mesh(frontWallGeo, frontWallMat);
  frontWall.position.set(0, WALL_H / 2, FRONT_Z - 0.1);
  frontWall.receiveShadow = true;
  group.add(frontWall);

  // Tin (acoustic board)
  const tinGeo = new THREE.BoxGeometry(COURT_W, TIN_H, 0.06);
  const tin = new THREE.Mesh(tinGeo, tinMat);
  tin.position.set(0, TIN_H / 2, FRONT_Z + 0.02);
  group.add(tin);

  // Front Wall Official Red Lines: Tin, Service Line (1.78m), Out Line (4.57m)
  const fLineGeo = new THREE.BoxGeometry(COURT_W, 0.05, 0.04);
  const tinRed = new THREE.Mesh(fLineGeo, redLineMat);
  tinRed.position.set(0, TIN_H, FRONT_Z + 0.045);
  const serviceRed = new THREE.Mesh(fLineGeo, redLineMat);
  serviceRed.position.set(0, SERVICE_LINE_H, FRONT_Z + 0.045);
  const outRed = new THREE.Mesh(fLineGeo, redLineMat);
  outRed.position.set(0, OUT_LINE_H, FRONT_Z + 0.045);
  group.add(tinRed, serviceRed, outRed);

  // Side walls + sloping red out lines
  const sideGeo = new THREE.BoxGeometry(0.16, WALL_H, COURT_L);
  const sideL = new THREE.Mesh(sideGeo, sideWallMat);
  sideL.position.set(-SIDE_X - 0.08, WALL_H / 2, 0);
  const sideR = new THREE.Mesh(sideGeo, sideWallMat);
  sideR.position.set(SIDE_X + 0.08, WALL_H / 2, 0);
  group.add(sideL, sideR);

  const sideLineGeo = new THREE.BoxGeometry(0.05, 0.05, Math.hypot(COURT_L, OUT_LINE_H - 2.13));
  const slopeAngle = Math.atan2(OUT_LINE_H - 2.13, COURT_L);
  const sLineL = new THREE.Mesh(sideLineGeo, redLineMat);
  sLineL.position.set(-SIDE_X + 0.02, (OUT_LINE_H + 2.13) * 0.5, 0);
  sLineL.rotation.x = slopeAngle;
  const sLineR = new THREE.Mesh(sideLineGeo, redLineMat);
  sLineR.position.set(SIDE_X - 0.02, (OUT_LINE_H + 2.13) * 0.5, 0);
  sLineR.rotation.x = slopeAngle;
  group.add(sLineL, sLineR);

  // Clear Glass Back Wall + Out Line
  const backGeo = new THREE.BoxGeometry(COURT_W + 0.2, 3.2, 0.12);
  const backWall = new THREE.Mesh(backGeo, backGlassMat);
  backWall.position.set(0, 1.6, BACK_Z + 0.06);
  const backLine = new THREE.Mesh(fLineGeo, redLineMat);
  backLine.position.set(0, 2.13, BACK_Z);
  group.add(backWall, backLine);

  // Dedicated Indoor Squash Overhead Court Light Strip
  const courtLight = new THREE.PointLight(0xfffbeb, 2.2, 18, 1.2);
  courtLight.position.set(0, 4.9, -1.2);
  group.add(courtLight);

  // Service Box Highlight Floor Indicator
  const svcZoneGeo = new THREE.PlaneGeometry(1.6, 1.6);
  const svcZoneMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const svcZone = new THREE.Mesh(svcZoneGeo, svcZoneMat);
  svcZone.rotation.x = -Math.PI / 2;
  svcZone.position.y = 0.02;
  group.add(svcZone);

  // Sculpted Realistic Squash Players
  const player: ArticulatedAthlete = createRealisticAthlete({
    jerseyColor: '#0284c7',
    accentColor: '#f8fafc',
    shortsHex: 0x0f172a,
    skinHex: 0xcf9670,
    hairHex: 0x1e1612,
    hasRacket: true,
    racketAccent: 0x0284c7,
    hasHeadband: true,
    isPlayerFacingAway: true,
    heightScale: 1.02,
  });
  const ai: ArticulatedAthlete = createRealisticAthlete({
    jerseyColor: '#dc2626',
    accentColor: '#facc15',
    shortsHex: 0xf8fafc,
    skinHex: 0xb9825c,
    hairHex: 0x1a1410,
    hasRacket: true,
    racketAccent: 0xdc2626,
    hasHeadband: false,
    isPlayerFacingAway: false,
    heightScale: 1.02,
  });
  group.add(player.root, ai.root);

  // High-visibility matte black rubber squash ball + yellow dot accent
  const ballGeo = new THREE.SphereGeometry(0.06, 12, 10);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0x18181b, emissive: 0x27272a, emissiveIntensity: 0.4, roughness: 0.4 });
  const ball = new THREE.Mesh(ballGeo, ballMat);
  ball.castShadow = true;
  group.add(ball);

  const shadowGeo = new THREE.PlaneGeometry(0.38, 0.38);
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

  geometries.push(floorGeo, frontWallGeo, tinGeo, fLineGeo, sideGeo, sideLineGeo, backGeo, svcZoneGeo, ballGeo, shadowGeo);
  materials.push(floorMat, frontWallMat, sideWallMat, backGlassMat, tinMat, redLineMat, svcZoneMat, ballMat, shadowMat);

  // State
  let difficulty: DifficultyLevel = 'professional';
  let matchMode = 'singles';
  let targetPoints = 11;
  let px = 2.0;
  let pz = 1.6;
  let ax = -0.3;
  let az = 0.1;
  let pSwing = 0;
  let aSwing = 0;

  let playerScore = 0;
  let aiScore = 0;
  let server: 'player' | 'ai' = 'player';
  let serveRight = true;
  let phase: 'serve' | 'rally' | 'pause' | 'match_over' = 'serve';
  let lastHitter: 'player' | 'ai' = 'player';
  let hitFrontWall = false;
  let bouncesSinceFront = 0;
  let rallyCount = 0;
  let longestRally = 0;
  let letsCount = 0;
  let pWinners = 0;
  let aWinners = 0;
  let pErrors = 0;
  let aErrors = 0;
  let pauseTimer = 0;
  let aiServeTimer = 0;
  let callout: string | null = 'SQUASH — SERVE FROM BLUE BOX';
  let calloutTone: 'gold' | 'green' | 'sky' | 'red' = 'sky';
  let calloutTimer = 2.4;

  const bPos = new THREE.Vector3(1.8, 1.1, 1.2);
  const bVel = new THREE.Vector3();

  const setCallout = (msg: string, tone: 'gold' | 'green' | 'sky' | 'red', dur = 1.5) => {
    callout = msg;
    calloutTone = tone;
    calloutTimer = dur;
  };

  const buildStats = (): MatchStatRow[] => [
    { label: 'Winners', you: `${pWinners}`, opp: `${aWinners}` },
    { label: 'Errors / Tin', you: `${pErrors}`, opp: `${aErrors}` },
    { label: 'Lets Replayed', you: `${letsCount}`, opp: `${letsCount}` },
    { label: 'Longest Rally', you: `${longestRally}`, opp: `${longestRally}` },
  ];

  const setupPoint = () => {
    px = serveRight ? 2.1 : -2.1;
    pz = 1.4;
    ax = serveRight ? -1.4 : 1.4;
    az = 2.2;
    rallyCount = 0;
    hitFrontWall = false;
    bouncesSinceFront = 0;
    bVel.set(0, 0, 0);
    phase = 'serve';
    if (server === 'player') {
      bPos.set(px - 0.25, 1.1, pz - 0.25);
      setCallout(`YOUR SERVE (${serveRight ? 'RIGHT' : 'LEFT'} BOX)`, 'sky', 1.6);
    } else {
      aiServeTimer = 0.9;
      bPos.set(ax + 0.25, 1.1, az - 0.25);
      setCallout('OPPONENT SERVING', 'gold', 1.0);
    }
  };

  const callLet = (reason: string) => {
    letsCount += 1;
    phase = 'pause';
    pauseTimer = 1.2;
    setCallout(`LET — ${reason}`, 'gold', 1.2);
    nexusAudio.playScoreChime(false);
  };

  const awardPoint = (winner: 'player' | 'ai', reason: string, isError = false) => {
    if (phase === 'pause' || phase === 'match_over') return;
    if (rallyCount > longestRally) longestRally = rallyCount;
    if (winner === 'player') {
      playerScore += 1;
      if (isError) aErrors += 1;
      else pWinners += 1;
      nexusAudio.playScoreChime(false);
    } else {
      aiScore += 1;
      if (isError) pErrors += 1;
      else aWinners += 1;
      nexusAudio.playFault();
    }
    server = winner;
    serveRight = !serveRight;

    const pWon = playerScore >= targetPoints && playerScore - aiScore >= 2;
    const aWon = aiScore >= targetPoints && aiScore - playerScore >= 2;
    if (pWon || aWon) {
      phase = 'match_over';
      setCallout(pWon ? `MATCH WON! ${targetPoints}-PT` : 'MATCH LOST', pWon ? 'gold' : 'red', 99);
      nexusAudio.playCrowdCheer();
    } else {
      phase = 'pause';
      pauseTimer = 1.25;
      setCallout(reason, winner === 'player' ? 'green' : 'red', 1.2);
    }
  };

  const hitShot = (
    fromPlayer: boolean,
    kind: 'serve' | 'forehand' | 'backhand' | 'drop' | 'boast',
    aimX: number,
  ) => {
    let destX = THREE.MathUtils.clamp(aimX, -SIDE_X + 0.35, SIDE_X - 0.35);
    let destY = kind === 'serve' ? 2.55 : kind === 'drop' ? 0.78 : kind === 'boast' ? 1.85 : 2.05;
    let flightT = kind === 'drop' ? 0.56 : kind === 'serve' ? 0.62 : 0.44;

    if (kind === 'boast') {
      // Bounce sharply off side wall first toward opposite front corner!
      const sideTargetX = fromPlayer ? (px > 0 ? -SIDE_X + 0.12 : SIDE_X - 0.12) : (ax > 0 ? -SIDE_X + 0.12 : SIDE_X - 0.12);
      bVel.x = (sideTargetX - bPos.x) / 0.28;
      bVel.z = (FRONT_Z + 1.5 - bPos.z) / 0.45;
      bVel.y = (2.1 - bPos.y - 0.5 * GRAVITY * 0.45 * 0.45) / 0.45;
    } else {
      bVel.x = (destX - bPos.x) / flightT;
      bVel.z = (FRONT_Z + 0.08 - bPos.z) / flightT;
      bVel.y = (destY - bPos.y - 0.5 * GRAVITY * flightT * flightT) / flightT;
    }

    lastHitter = fromPlayer ? 'player' : 'ai';
    hitFrontWall = false;
    bouncesSinceFront = 0;
    phase = 'rally';
    rallyCount += 1;
    if (fromPlayer) {
      pSwing = 0.24;
      nexusAudio.playRacketHit(kind === 'drop' ? 0.45 : kind === 'boast' ? 0.7 : 0.92);
    } else {
      aSwing = 0.24;
      nexusAudio.playRacketHit(0.75);
    }
  };

  const reset = () => {
    playerScore = 0;
    aiScore = 0;
    server = 'player';
    serveRight = true;
    pWinners = 0;
    aWinners = 0;
    pErrors = 0;
    aErrors = 0;
    letsCount = 0;
    longestRally = 0;
    setupPoint();
  };

  setupPoint();

  return {
    id: 'squash',
    group,
    reset,
    setDifficulty(d: DifficultyLevel) {
      difficulty = d;
    },
    setMatchMode(modeId: string, config?: { targetScore?: number; durationSec?: number; division?: string }) {
      matchMode = modeId;
      targetPoints = config?.targetScore && config.targetScore >= 5 ? config.targetScore : 11;
      reset();
      setCallout(`${modeId.replace(/_/g, ' ').toUpperCase()} — FIRST TO ${targetPoints}`, 'gold', 2.2);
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
        const winner = playerScore > aiScore ? 'you' : 'opp';
        return {
          sport: 'squash',
          primaryLabel: 'YOU',
          primaryScore: String(playerScore),
          secondaryLabel: 'OPP',
          secondaryScore: String(aiScore),
          metaLabel: 'FINAL',
          metaValue: `BEST R${longestRally}`,
          statusTag: winner === 'you' ? `Match Won! First to ${targetPoints}` : 'Match Lost — Rematch',
          callout: `FINAL  ${playerScore} - ${aiScore}`,
          calloutTone: winner === 'you' ? 'gold' : 'red',
          actionLabel: 'REMATCH',
          buttons: [{ id: 'primary', label: 'REMATCH', hotkey: 'R', tone: 'amber' }],
          hint: 'Match complete! Press R or Rematch to play again.',
          powerCharge: null,
          sweetSpot: null,
          streak: longestRally,
          roundOver: true,
          winner,
          matchStats: buildStats(),
        };
      }

      // Movement + Sprint
      let mx = input.joystickX;
      let mz = input.joystickY;
      if (input.keys['KeyA'] || input.keys['ArrowLeft']) mx -= 1;
      if (input.keys['KeyD'] || input.keys['ArrowRight']) mx += 1;
      if (input.keys['KeyW'] || input.keys['ArrowUp']) mz -= 1;
      if (input.keys['KeyS'] || input.keys['ArrowDown']) mz += 1;
      const mag = Math.hypot(mx, mz);
      if (mag > 1) {
        mx /= mag;
        mz /= mag;
      }
      const pSpeed = input.sprintDown ? 8.6 : 6.4;
      px = THREE.MathUtils.clamp(px + mx * pSpeed * clampedDt, -SIDE_X + 0.45, SIDE_X - 0.45);
      pz = THREE.MathUtils.clamp(pz + mz * pSpeed * clampedDt, FRONT_Z + 0.65, BACK_Z - 0.45);

      if (phase === 'serve') {
        svcZone.visible = server === 'player';
        svcZone.position.set(serveRight ? SIDE_X - 0.85 : -SIDE_X + 0.85, 0.02, 1.35);
        if (server === 'player') {
          px = THREE.MathUtils.clamp(px, serveRight ? SIDE_X - 1.55 : -SIDE_X + 0.15, serveRight ? SIDE_X - 0.15 : -SIDE_X + 1.55);
          pz = THREE.MathUtils.clamp(pz, 0.65, 2.05);
          bPos.set(px - 0.22, 1.1 + Math.sin(elapsed * 4.5) * 0.04, pz - 0.22);
          if (input.actionPressed || input.jumpQueued) {
            input.jumpQueued = false;
            hitShot(true, 'serve', serveRight ? -1.4 : 1.4);
          }
        } else {
          aiServeTimer -= clampedDt;
          if (aiServeTimer <= 0) {
            hitShot(false, 'serve', serveRight ? 1.5 : -1.5);
          }
        }
      } else if (phase === 'pause') {
        svcZone.visible = false;
        pauseTimer -= clampedDt;
        if (pauseTimer <= 0) setupPoint();
      } else {
        svcZone.visible = false;
        // Enclosed Court 3D Ball Physics
        bVel.y += GRAVITY * clampedDt;
        bPos.addScaledVector(bVel, clampedDt);

        // Front wall
        if (bPos.z <= FRONT_Z + 0.08 && bVel.z < 0) {
          if (bPos.y < TIN_H) {
            awardPoint(lastHitter === 'player' ? 'ai' : 'player', 'TIN HIT — FAULT', true);
          } else if (bPos.y > OUT_LINE_H) {
            awardPoint(lastHitter === 'player' ? 'ai' : 'player', 'OUT ABOVE LINE', true);
          } else {
            bPos.z = FRONT_Z + 0.08;
            bVel.z = -bVel.z * 0.78;
            hitFrontWall = true;
            bouncesSinceFront = 0;
            nexusAudio.playCourtBounce();
          }
        }
        // Side walls
        if (bPos.x <= -SIDE_X + 0.1 && bVel.x < 0) {
          bPos.x = -SIDE_X + 0.1;
          bVel.x = -bVel.x * 0.8;
          nexusAudio.playCourtBounce();
        } else if (bPos.x >= SIDE_X - 0.1 && bVel.x > 0) {
          bPos.x = SIDE_X - 0.1;
          bVel.x = -bVel.x * 0.8;
          nexusAudio.playCourtBounce();
        }
        // Glass back wall
        if (bPos.z >= BACK_Z - 0.1 && bVel.z > 0) {
          bPos.z = BACK_Z - 0.1;
          bVel.z = -bVel.z * 0.72;
          nexusAudio.playCourtBounce();
        }
        // Floor double-bounce rule!
        if (bPos.y <= 0.06 && bVel.y < 0) {
          bPos.y = 0.06;
          bVel.y = Math.abs(bVel.y) * 0.64;
          bVel.x *= 0.88;
          bVel.z *= 0.88;
          nexusAudio.playCourtBounce();
          if (hitFrontWall) {
            bouncesSinceFront += 1;
            if (bouncesSinceFront >= 2) {
              awardPoint(lastHitter, lastHitter === 'player' ? 'WINNER! DOUBLE BOUNCE' : 'POINT OPPONENT');
            }
          } else {
            awardPoint(lastHitter === 'player' ? 'ai' : 'player', 'NOT UP — SHORT', true);
          }
        }

        // Player shots (Forehand, Backhand, Volley/Drop, Boast)
        if (phase === 'rally') {
          const dP = Math.hypot(bPos.x - px, bPos.z - pz);
          const fh = input.actionPressed || input.jumpQueued;
          const bh = input.secondaryPressed;
          const drop = input.tertiaryPressed;
          const boast = input.quaternaryPressed;
          if (fh) input.jumpQueued = false;

          if (fh || bh || drop || boast) {
            if (lastHitter === 'ai' && dP < 2.25 && bPos.y < 3.0) {
              // Check interference / Let call when opponent stands right in swing path
              if (Math.hypot(px - ax, pz - az) < 0.82 && Math.random() < 0.45) {
                callLet('INTERFERENCE');
              } else {
                const aim = mx !== 0 ? mx * 2.55 : -ax * 0.85;
                if (boast) {
                  hitShot(true, 'boast', aim);
                  setCallout('SIDEWALL BOAST!', 'sky', 0.8);
                } else if (drop) {
                  hitShot(true, 'drop', aim);
                  setCallout('TIGHT DROP!', 'green', 0.8);
                } else if (bh) {
                  hitShot(true, 'backhand', aim);
                  setCallout('BACKHAND DRIVE!', 'sky', 0.8);
                } else {
                  hitShot(true, 'forehand', aim);
                }
              }
            } else {
              pSwing = 0.22;
              nexusAudio.playRacketHit(0.2);
            }
          }

          // AI positioning & response (T-position tactical recovery!)
          const aiSpd = 6.3 * diff.speedMult;
          const tx = lastHitter === 'player' && hitFrontWall ? bPos.x * 0.92 : 0;
          const tz = lastHitter === 'player' && hitFrontWall ? THREE.MathUtils.clamp(bPos.z - 0.15, FRONT_Z + 0.9, BACK_Z - 0.9) : 0.4;
          const dx = tx - ax;
          const dz = tz - az;
          const ad = Math.hypot(dx, dz);
          if (ad > 0.1) {
            ax += (dx / ad) * Math.min(ad, aiSpd * clampedDt);
            az += (dz / ad) * Math.min(ad, aiSpd * clampedDt);
          }
          if (lastHitter === 'player' && hitFrontWall && Math.hypot(bPos.x - ax, bPos.z - az) < 1.55 && bPos.y < 2.6) {
            if (Math.random() < diff.errorRate * 0.65) {
              // AI hits tin occasionally so player can beat it fairly!
              bVel.set(0, -1.2, -11.5);
              lastHitter = 'ai';
            } else {
              const aim = (Math.random() - 0.5) * 4.5;
              const k = Math.random() < 0.22 ? 'drop' : Math.random() < 0.18 ? 'boast' : 'forehand';
              hitShot(false, k, aim);
            }
          }
        }
      }

      // Smooth blended athlete animations
      const pStride = mag > 0.1 ? Math.sin(elapsed * 16) * 0.5 : 0;
      player.leftHip.rotation.x = THREE.MathUtils.damp(player.leftHip.rotation.x, pStride, 12, clampedDt);
      player.rightHip.rotation.x = THREE.MathUtils.damp(player.rightHip.rotation.x, -pStride, 12, clampedDt);
      if (pSwing > 0) {
        pSwing = Math.max(0, pSwing - clampedDt);
        player.rightShoulder.rotation.x = -2.15 + (1 - pSwing / 0.24) * 2.3;
      } else {
        player.rightShoulder.rotation.x = THREE.MathUtils.damp(player.rightShoulder.rotation.x, -0.4, 10, clampedDt);
      }
      if (aSwing > 0) {
        aSwing = Math.max(0, aSwing - clampedDt);
        ai.rightShoulder.rotation.x = -2.15 + (1 - aSwing / 0.24) * 2.3;
      } else {
        ai.rightShoulder.rotation.x = THREE.MathUtils.damp(ai.rightShoulder.rotation.x, -0.4, 10, clampedDt);
      }
      player.root.position.set(px, 0, pz);
      ai.root.position.set(ax, 0, az);

      ball.position.copy(bPos);
      ballShadow.position.set(bPos.x, 0.025, bPos.z);

      // Behind glass back-wall view looking into the lit squash court
      camera.position.x = THREE.MathUtils.damp(camera.position.x, px * 0.25, 5, clampedDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 3.65, 5, clampedDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, BACK_Z + 5.2, 5, clampedDt);
      _tmpVec.set(0, 1.55, -1.6);
      camera.lookAt(_tmpVec);

      const buttons: SportButtonDef[] =
        phase === 'serve'
          ? [{ id: 'primary', label: 'SERVE', subLabel: serveRight ? 'Right Box' : 'Left Box', hotkey: 'Space', tone: 'amber' }]
          : [
              { id: 'primary', label: 'FOREHAND', subLabel: 'Drive', hotkey: 'Space', tone: 'emerald' },
              { id: 'secondary', label: 'BACKHAND', subLabel: 'Drive', hotkey: 'E', tone: 'sky' },
              { id: 'tertiary', label: 'DROP', subLabel: 'Volley', hotkey: 'F', tone: 'amber' },
              { id: 'quaternary', label: 'BOAST', subLabel: 'Side Wall', hotkey: 'C', tone: 'rose' },
            ];

      return {
        sport: 'squash',
        primaryLabel: 'YOU',
        primaryScore: String(playerScore),
        secondaryLabel: 'OPP',
        secondaryScore: String(aiScore),
        metaLabel: `FIRST TO ${targetPoints}`,
        metaValue: `R${rallyCount}`,
        statusTag: `${matchMode.replace(/_/g, ' ').toUpperCase()} • ${phase === 'serve' ? 'Serve above red service line from blue box' : `Diff: ${diff.label} • Shift to Sprint`}`,
        callout,
        calloutTone,
        actionLabel: phase === 'serve' ? 'SERVE' : 'FOREHAND',
        buttons,
        hint: 'Move: WASD / Stick  •  Sprint: Shift  •  FOREHAND: Space  •  BACKHAND: E  •  VOLLEY/DROP: F  •  BOAST: C',
        powerCharge: null,
        sweetSpot: null,
        streak: rallyCount,
        matchStats: buildStats(),
      };
    },
    dispose() {
      player.dispose();
      ai.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
