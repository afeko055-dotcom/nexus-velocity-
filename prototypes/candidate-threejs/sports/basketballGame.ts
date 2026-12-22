import * as THREE from 'three';
import { nexusAudio } from '../audio';
import { SportsTextureSet } from '../sportsTextures';
import { InputState, SportButtonDef, SportGameModule, SportHudState } from '../types';
import { createRealisticAthlete } from './athleteModel';

const HOOP_POS = new THREE.Vector3(0, 3.05, -6.4);
const RIM_RADIUS = 0.28;
const BALL_RADIUS = 0.14;
const GRAVITY = -14.8;

const COURT_SPOTS: ReadonlyArray<{ label: string; x: number; z: number }> = [
  { label: 'Top 3PT', x: 0, z: 1.5 },
  { label: 'Left Wing', x: -5.4, z: -0.6 },
  { label: 'Right Wing', x: 5.4, z: -0.6 },
  { label: 'Free Throw', x: 0, z: -1.6 },
  { label: 'Corner 3PT', x: 6.6, z: -5.0 },
];

export function createBasketballGame(textures: SportsTextureSet): SportGameModule {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Venice Beach Half-Court Surface
  const courtGeo = new THREE.PlaneGeometry(18, 18);
  const courtMat = new THREE.MeshStandardMaterial({
    map: textures.basketballCourtMap,
    roughness: 0.78,
    metalness: 0.04,
  });
  const court = new THREE.Mesh(courtGeo, courtMat);
  court.rotation.x = -Math.PI / 2;
  court.receiveShadow = true;
  group.add(court);

  // Hoop Support Pole, Acrylic Backboard, Orange Rim & Woven Net
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.78 });
  const boardMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.55,
    clearcoat: 1.0,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.32, metalness: 0.72 });
  const netMat = new THREE.MeshStandardMaterial({
    map: textures.netAlphaMap,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.9,
  });

  const poleGeo = new THREE.CylinderGeometry(0.11, 0.13, 3.9, 10);
  const armGeo = new THREE.BoxGeometry(0.16, 0.16, 1.35);
  const boardGeo = new THREE.BoxGeometry(1.9, 1.15, 0.06);
  const sqHGeo = new THREE.BoxGeometry(0.62, 0.045, 0.075);
  const sqVGeo = new THREE.BoxGeometry(0.045, 0.48, 0.075);
  const rimGeo = new THREE.TorusGeometry(RIM_RADIUS, 0.025, 10, 24);
  const netGeo = new THREE.CylinderGeometry(RIM_RADIUS, 0.16, 0.52, 12, 1, true);

  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.set(0, 1.95, -7.85);
  pole.castShadow = true;
  const arm = new THREE.Mesh(armGeo, poleMat);
  arm.position.set(0, 3.35, -7.2);
  arm.castShadow = true;
  const board = new THREE.Mesh(boardGeo, boardMat);
  board.position.set(0, 3.48, -6.78);
  board.castShadow = true;
  const sqTop = new THREE.Mesh(sqHGeo, frameMat);
  sqTop.position.set(0, 3.55, -6.75);
  const sqBot = new THREE.Mesh(sqHGeo, frameMat);
  sqBot.position.set(0, 3.09, -6.75);
  const sqL = new THREE.Mesh(sqVGeo, frameMat);
  sqL.position.set(-0.29, 3.32, -6.75);
  const sqR = new THREE.Mesh(sqVGeo, frameMat);
  sqR.position.set(0.29, 3.32, -6.75);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.copy(HOOP_POS);
  const net = new THREE.Mesh(netGeo, netMat);
  net.position.set(HOOP_POS.x, HOOP_POS.y - 0.26, HOOP_POS.z);
  group.add(pole, arm, board, sqTop, sqBot, sqL, sqR, rim, net);

  // Lifelike Sculpted Shooter Athlete
  const shooter = createRealisticAthlete({
    jerseyColor: '#facc15',
    accentColor: '#1e3a8a',
    shortsHex: 0x1e3a8a,
    skinHex: 0x9b6441,
    hairHex: 0x14100d,
    shoeHex: 0xfacc15,
    numberText: '23',
    hasHeadband: true,
    heightScale: 1.08,
  });
  group.add(shooter.root);

  // Pebbled Basketball + Shadow + Spot Ring
  const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 18, 14);
  const ballMat = new THREE.MeshStandardMaterial({
    map: textures.basketballLeatherMap,
    roughness: 0.68,
    metalness: 0.05,
  });
  const ball = new THREE.Mesh(ballGeo, ballMat);
  ball.castShadow = true;
  group.add(ball);

  const shadowGeo = new THREE.PlaneGeometry(0.65, 0.65);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.68,
  });
  const ballShadow = new THREE.Mesh(shadowGeo, shadowMat);
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.position.y = 0.025;
  group.add(ballShadow);

  const spotRingGeo = new THREE.RingGeometry(0.55, 0.72, 24);
  const spotRingMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.78,
  });
  const spotRing = new THREE.Mesh(spotRingGeo, spotRingMat);
  spotRing.rotation.x = -Math.PI / 2;
  spotRing.position.y = 0.02;
  group.add(spotRing);

  geometries.push(courtGeo, poleGeo, armGeo, boardGeo, sqHGeo, sqVGeo, rimGeo, netGeo, ballGeo, shadowGeo, spotRingGeo);
  materials.push(courtMat, poleMat, boardMat, frameMat, rimMat, netMat, ballMat, shadowMat, spotRingMat);

  // Game State
  let spotIdx = 0;
  let px = COURT_SPOTS[0].x;
  let pz = COURT_SPOTS[0].z;
  const ballPos = new THREE.Vector3(0, 1.4, 1.4);
  const ballVel = new THREE.Vector3();
  let inFlight = false;
  let scoredThisShot = false;
  let touchedRim = false;
  let shotTimer = 0;
  let releaseAnimTimer = 0;
  let highArc = false;
  let layupActive = false;
  let layupTimer = 0;
  let charging = false;
  let charge = 0;
  let chargeDir = 1;
  let score = 0;
  let bestScore = 0;
  let streak = 0;
  let timeLeft = 60;
  let callout: string | null = 'HOLD [SPACE] TO SHOOT';
  let calloutTone: 'gold' | 'green' | 'sky' | 'red' = 'sky';
  let calloutTimer = 2.5;
  let isThreePt = true;
  let netBounce = 0;

  try {
    bestScore = Number(localStorage.getItem('nv_best_bball') || 0) || 0;
  } catch {}

  const fireShot = (accuracyError: number, isLayupShot: boolean) => {
    inFlight = true;
    scoredThisShot = false;
    touchedRim = false;
    shotTimer = 0;
    releaseAnimTimer = 0.48;

    const distToHoop = Math.hypot(px - HOOP_POS.x, pz - HOOP_POS.z);
    const arcBoost = isLayupShot ? -0.18 : highArc ? 0.34 : 0;
    const flightTime = Math.max(0.68, (isLayupShot ? 0.72 : 1.02) + distToHoop * 0.032 + arcBoost);
    const lateralMiss = Math.abs(accuracyError) <= 0.095 ? 0 : (Math.random() > 0.5 ? 1 : -1) * Math.min(0.85, Math.abs(accuracyError) * 2.0);
    const depthMiss = Math.abs(accuracyError) <= 0.095 ? 0 : accuracyError * 2.5;
    const targetX = HOOP_POS.x + lateralMiss;
    const targetZ = HOOP_POS.z + depthMiss;

    ballPos.set(px, isLayupShot ? 2.65 : 2.18, pz);
    ballVel.x = (targetX - ballPos.x) / flightTime;
    ballVel.z = (targetZ - ballPos.z) / flightTime;
    ballVel.y = (HOOP_POS.y - ballPos.y - 0.5 * GRAVITY * flightTime * flightTime) / flightTime;
    nexusAudio.playRacketHit(isLayupShot ? 0.42 : 0.58);
  };

  const reset = () => {
    spotIdx = 0;
    px = COURT_SPOTS[0].x;
    pz = COURT_SPOTS[0].z;
    inFlight = false;
    layupActive = false;
    layupTimer = 0;
    releaseAnimTimer = 0;
    charging = false;
    charge = 0;
    highArc = false;
    score = 0;
    streak = 0;
    timeLeft = 60;
    callout = 'HOLD [SPACE] TO SHOOT';
    calloutTone = 'sky';
    calloutTimer = 2.2;
  };

  return {
    id: 'basketball',
    group,
    reset,
    setPlayerStyle(style) {
      shooter.applyLiveAppearance(style);
    },
    update(dt: number, elapsed: number, input: InputState, camera: THREE.PerspectiveCamera): SportHudState {
      const clampedDt = Math.min(dt, 0.05);
      if (calloutTimer > 0) {
        calloutTimer -= clampedDt;
        if (calloutTimer <= 0 && timeLeft > 0) callout = null;
      }
      if (timeLeft > 0) {
        timeLeft = Math.max(0, timeLeft - clampedDt);
        if (timeLeft === 0) {
          callout = `TIME! FINAL ${score}`;
          calloutTone = 'gold';
          calloutTimer = 99;
          nexusAudio.playCrowdCheer();
        }
      }

      if (netBounce > 0) {
        netBounce = Math.max(0, netBounce - clampedDt * 3.5);
        net.scale.set(1 + Math.sin(netBounce * Math.PI * 2) * 0.25, 1, 1 + Math.sin(netBounce * Math.PI * 2) * 0.25);
      } else {
        net.scale.set(1, 1, 1);
      }

      // Cycle shooting spot (`C`)
      if (input.quaternaryPressed && !inFlight && !charging && !layupActive && timeLeft > 0) {
        spotIdx = (spotIdx + 1) % COURT_SPOTS.length;
        px = COURT_SPOTS[spotIdx].x;
        pz = COURT_SPOTS[spotIdx].z;
        callout = COURT_SPOTS[spotIdx].label.toUpperCase();
        calloutTone = 'sky';
        calloutTimer = 1.0;
      }

      // Toggle High / Normal arc (`F`)
      if (input.tertiaryPressed) {
        highArc = !highArc;
        callout = highArc ? 'HIGH RAINBOW ARC' : 'STANDARD ARC';
        calloutTone = highArc ? 'sky' : 'gold';
        calloutTimer = 0.9;
      }

      // Move shooter freely around the half-court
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
      if (!inFlight && !charging && !layupActive && timeLeft > 0) {
        px = THREE.MathUtils.clamp(px + mx * 6.8 * clampedDt, -7.2, 7.2);
        pz = THREE.MathUtils.clamp(pz + mz * 6.8 * clampedDt, -3.5, 5.8);
      }

      // Quick Drive / Layup (`E`)
      if (input.secondaryPressed && !inFlight && !charging && !layupActive && timeLeft > 0) {
        layupActive = true;
        layupTimer = 0.42;
        callout = 'DRIVE LAYUP!';
        calloutTone = 'gold';
        calloutTimer = 0.85;
      }

      if (layupActive) {
        layupTimer -= clampedDt;
        px = THREE.MathUtils.damp(px, HOOP_POS.x + 0.65, 8.5, clampedDt);
        pz = THREE.MathUtils.damp(pz, HOOP_POS.z + 1.45, 8.5, clampedDt);
        if (layupTimer <= 0) {
          layupActive = false;
          fireShot(0.02, true);
        }
      }

      const distToHoop = Math.hypot(px - HOOP_POS.x, pz - HOOP_POS.z);
      isThreePt = distToHoop >= 6.4;
      spotRing.position.set(px, 0.025, pz);
      (spotRing.material as THREE.MeshBasicMaterial).color.setHex(isThreePt ? 0x38bdf8 : 0xfacc15);

      shooter.root.position.set(px, layupActive ? Math.sin((1 - layupTimer / 0.42) * Math.PI) * 0.55 : releaseAnimTimer > 0 ? Math.sin(releaseAnimTimer * Math.PI * 2) * 0.35 : 0, pz);
      shooter.root.lookAt(HOOP_POS.x, shooter.root.position.y, HOOP_POS.z);

      // Animate sculpted athlete body
      const isMoving = !inFlight && !charging && mag > 0.1;
      const stride = isMoving || layupActive ? Math.sin(elapsed * 14) * 0.55 : 0;
      shooter.leftHip.rotation.x = charging ? -0.35 : stride;
      shooter.rightHip.rotation.x = charging ? -0.35 : -stride;
      shooter.leftKnee.rotation.x = charging ? 0.65 : isMoving ? Math.max(0, -Math.cos(elapsed * 14) * 0.65) : 0.12;
      shooter.rightKnee.rotation.x = charging ? 0.65 : isMoving ? Math.max(0, Math.cos(elapsed * 14) * 0.65) : 0.12;

      if (releaseAnimTimer > 0) {
        releaseAnimTimer = Math.max(0, releaseAnimTimer - clampedDt);
        shooter.rightShoulder.rotation.x = THREE.MathUtils.damp(shooter.rightShoulder.rotation.x, -2.55, 16, clampedDt);
        shooter.rightElbow.rotation.x = THREE.MathUtils.damp(shooter.rightElbow.rotation.x, -0.08, 16, clampedDt);
        shooter.leftShoulder.rotation.x = THREE.MathUtils.damp(shooter.leftShoulder.rotation.x, -2.15, 14, clampedDt);
      } else if (charging || layupActive) {
        shooter.rightShoulder.rotation.x = THREE.MathUtils.damp(shooter.rightShoulder.rotation.x, -2.1, 12, clampedDt);
        shooter.rightElbow.rotation.x = THREE.MathUtils.damp(shooter.rightElbow.rotation.x, -1.15, 12, clampedDt);
        shooter.leftShoulder.rotation.x = THREE.MathUtils.damp(shooter.leftShoulder.rotation.x, -1.9, 12, clampedDt);
      } else {
        const dribbleArm = -0.35 + Math.sin(elapsed * 5.2) * 0.25;
        shooter.rightShoulder.rotation.x = THREE.MathUtils.damp(shooter.rightShoulder.rotation.x, dribbleArm, 10, clampedDt);
        shooter.rightElbow.rotation.x = THREE.MathUtils.damp(shooter.rightElbow.rotation.x, -0.55, 10, clampedDt);
        shooter.leftShoulder.rotation.x = THREE.MathUtils.damp(shooter.leftShoulder.rotation.x, -0.25, 10, clampedDt);
      }

      // Charge / Release shot
      const sweetMin = highArc ? 0.58 : 0.62;
      const sweetMax = highArc ? 0.78 : 0.80;

      if (!inFlight && timeLeft > 0) {
        const dribbleY = 0.62 + Math.abs(Math.sin(elapsed * 5.2)) * 0.68;
        ballPos.set(px + (charging ? 0.05 : 0.35), charging || layupActive ? 2.18 : dribbleY, pz - (charging ? 0.25 : 0.1));
        ball.rotation.x = elapsed * 2.5;

        if (!layupActive && (input.actionDown || input.jumpQueued)) {
          input.jumpQueued = false;
          charging = true;
        }
        if (charging) {
          charge += chargeDir * clampedDt * 1.15;
          if (charge >= 1) {
            charge = 1;
            chargeDir = -1;
          } else if (charge <= 0) {
            charge = 0;
            chargeDir = 1;
          }
          if (input.actionReleased) {
            charging = false;
            const sweetCenter = (sweetMin + sweetMax) * 0.5;
            fireShot(charge - sweetCenter, false);
            charge = 0;
          }
        }
      } else if (inFlight) {
        shotTimer += clampedDt;
        const prevY = ballPos.y;
        ballVel.y += GRAVITY * clampedDt;
        ballPos.addScaledVector(ballVel, clampedDt);
        ball.rotation.x -= clampedDt * 10;

        // Backboard bounce
        if (ballPos.z < -6.68 && Math.abs(ballPos.x) < 0.95 && ballPos.y > 2.9 && ballPos.y < 4.1 && ballVel.z < 0) {
          ballVel.z = -ballVel.z * 0.62;
          ballPos.z = -6.65;
          touchedRim = true;
          nexusAudio.playRimClang();
        }

        // Rim / Swish scoring check when falling through hoop plane
        if (!scoredThisShot && prevY >= HOOP_POS.y && ballPos.y < HOOP_POS.y && ballVel.y < 0) {
          const dx = ballPos.x - HOOP_POS.x;
          const dz = ballPos.z - HOOP_POS.z;
          const rDist = Math.hypot(dx, dz);
          if (rDist < RIM_RADIUS + 0.12) {
            scoredThisShot = true;
            streak += 1;
            const pts = isThreePt ? 3 : 2;
            const bonus = !touchedRim ? 1 : 0;
            score += pts + bonus;
            if (score > bestScore) {
              bestScore = score;
              try { localStorage.setItem('nv_best_bball', String(bestScore)); } catch {}
            }
            netBounce = 1.0;
            nexusAudio.playSwish();
            if (streak >= 3) nexusAudio.playCrowdCheer();
            callout = !touchedRim ? `SWISH! +${pts + bonus}` : `BUCKET! +${pts}`;
            calloutTone = !touchedRim ? 'gold' : 'green';
            calloutTimer = 1.45;
          } else if (rDist < RIM_RADIUS + 0.34) {
            touchedRim = true;
            ballVel.y = Math.abs(ballVel.y) * 0.45;
            ballVel.x += dx * 2.6;
            ballVel.z += dz * 2.6;
            nexusAudio.playRimClang();
          }
        }

        // Ground bounce
        if (ballPos.y <= BALL_RADIUS) {
          ballPos.y = BALL_RADIUS;
          ballVel.y = Math.abs(ballVel.y) * 0.64;
          ballVel.x *= 0.85;
          ballVel.z *= 0.85;
          nexusAudio.playBasketballBounce();
        }

        if (shotTimer > 2.25) {
          if (!scoredThisShot) {
            streak = 0;
            callout = 'MISS!';
            calloutTone = 'red';
            calloutTimer = 0.9;
          }
          inFlight = false;
        }
      }

      ball.position.copy(ballPos);
      ballShadow.position.set(ballPos.x, 0.025, ballPos.z);
      ballShadow.scale.setScalar(THREE.MathUtils.clamp(1.2 - ballPos.y * 0.12, 0.4, 1.2));

      // Widescreen broadcast camera looking toward hoop
      camera.position.x = THREE.MathUtils.damp(camera.position.x, px * 0.62, 5, clampedDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 4.35, 5, clampedDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, pz + 7.6, 5, clampedDt);
      camera.lookAt(0, 2.25, -5.8);

      const buttons: SportButtonDef[] =
        timeLeft === 0
          ? [{ id: 'primary', label: 'PLAY AGAIN', hotkey: 'R', tone: 'amber' }]
          : [
              { id: 'primary', label: charging ? 'RELEASE' : 'SHOOT', subLabel: isThreePt ? '3-PT' : '2-PT', hotkey: 'Space', tone: 'amber', holdable: true },
              { id: 'secondary', label: 'LAYUP', subLabel: 'Drive', hotkey: 'E', tone: 'emerald' },
              { id: 'tertiary', label: highArc ? 'HIGH' : 'STD', subLabel: 'Arc', hotkey: 'F', tone: 'sky' },
              { id: 'quaternary', label: 'SPOT', subLabel: 'Cycle', hotkey: 'C', tone: 'rose' },
            ];

      return {
        sport: 'basketball',
        primaryLabel: 'SCORE',
        primaryScore: String(score),
        secondaryLabel: 'BEST',
        secondaryScore: String(bestScore),
        metaLabel: isThreePt ? '3-PT RANGE' : '2-PT RANGE',
        metaValue: `${Math.ceil(timeLeft)}s`,
        statusTag: `${COURT_SPOTS[spotIdx].label} • ${highArc ? 'High Arc' : 'Normal Arc'}`,
        callout,
        calloutTone,
        actionLabel: timeLeft === 0 ? 'PLAY AGAIN' : charging ? 'RELEASE' : 'SHOOT',
        buttons,
        hint: 'Move: WASD / Stick  •  SHOOT: Hold Space  •  LAYUP: E  •  Arc: F  •  Spot: C',
        powerCharge: charging ? charge : null,
        sweetSpot: [sweetMin, sweetMax],
        streak,
        roundOver: timeLeft === 0,
      };
    },
    dispose() {
      shooter.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
