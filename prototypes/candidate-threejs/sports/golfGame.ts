import * as THREE from 'three';
import { nexusAudio } from '../audio';
import { SportsTextureSet } from '../sportsTextures';
import { InputState, SportButtonDef, SportGameModule, SportHudState } from '../types';
import { createRealisticAthlete } from './athleteModel';

const GRAVITY = -16.5;
const TEE_POS = new THREE.Vector3(0, 0.05, 12.0);
const CUP_RADIUS = 0.36; // Generous fun arcade hole radius

interface ClubDef {
  id: 'DRIVER' | 'IRON' | 'WEDGE' | 'PUTTER';
  minDist: number;
  maxDist: number;
  baseTime: number;
  bounce: number;
  rollDecay: number;
}

const CLUBS: ReadonlyArray<ClubDef> = [
  { id: 'IRON', minDist: 11.5, maxDist: 28.0, baseTime: 1.5, bounce: 0.42, rollDecay: 0.28 },
  { id: 'DRIVER', minDist: 15.0, maxDist: 34.0, baseTime: 1.68, bounce: 0.48, rollDecay: 0.36 },
  { id: 'WEDGE', minDist: 7.5, maxDist: 23.0, baseTime: 1.85, bounce: 0.22, rollDecay: 0.14 },
  { id: 'PUTTER', minDist: 5.0, maxDist: 18.0, baseTime: 0.9, bounce: 0.06, rollDecay: 0.44 },
];

export function createGolfGame(textures: SportsTextureSet): SportGameModule {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Lush Striped Fairway
  const fairwayGeo = new THREE.PlaneGeometry(18, 36);
  const fairwayMat = new THREE.MeshStandardMaterial({
    map: textures.golfFairwayMap,
    roughness: 0.9,
  });
  const fairway = new THREE.Mesh(fairwayGeo, fairwayMat);
  fairway.rotation.x = -Math.PI / 2;
  fairway.position.z = -1.5;
  fairway.receiveShadow = true;
  group.add(fairway);

  // Elevated Putting Green Oval
  const greenGeo = new THREE.CircleGeometry(6.2, 32);
  const greenMat = new THREE.MeshStandardMaterial({
    map: textures.golfGreenMap,
    roughness: 0.82,
  });
  const green = new THREE.Mesh(greenGeo, greenMat);
  green.rotation.x = -Math.PI / 2;
  green.position.set(0, 0.02, -10.0);
  green.receiveShadow = true;
  group.add(green);

  // Sand Bunker Hazard beside Green
  const bunkerGeo = new THREE.CircleGeometry(2.6, 20);
  const bunkerMat = new THREE.MeshStandardMaterial({ color: 0xe6d2a2, roughness: 0.96 });
  const bunker = new THREE.Mesh(bunkerGeo, bunkerMat);
  bunker.rotation.x = -Math.PI / 2;
  bunker.scale.set(1.25, 0.8, 1);
  bunker.position.set(-5.2, 0.015, -8.2);
  group.add(bunker);

  // Tee Box Pad
  const teeGeo = new THREE.BoxGeometry(3.8, 0.08, 2.2);
  const teeMat = new THREE.MeshStandardMaterial({ color: 0x62b046, roughness: 0.86 });
  const teePad = new THREE.Mesh(teeGeo, teeMat);
  teePad.position.set(0, 0.01, 12.0);
  teePad.receiveShadow = true;
  group.add(teePad);

  // Lifelike Sculpted Golfer Athlete beside Tee Box + 3D Club
  const golfer = createRealisticAthlete({
    jerseyColor: '#0f766e',
    accentColor: '#fef08a',
    shortsHex: 0xd6d3d1,
    skinHex: 0xd3a17c,
    hairHex: 0x3b2a1e,
    shoeHex: 0xf8fafc,
    heightScale: 1.04,
  });
  golfer.root.position.set(-0.92, 0, TEE_POS.z + 0.14);
  golfer.root.rotation.y = Math.PI / 2;
  golfer.torsoPivot.rotation.x = 0.22;
  group.add(golfer.root);

  const shaftGeo = new THREE.CylinderGeometry(0.014, 0.016, 1.05, 8);
  const clubHeadGeo = new THREE.BoxGeometry(0.14, 0.06, 0.08);
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.22 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.28 });
  const clubGroup = new THREE.Group();
  clubGroup.position.set(0, -0.32, 0.08);
  const shaft = new THREE.Mesh(shaftGeo, shaftMat);
  shaft.position.y = -0.5;
  const clubHead = new THREE.Mesh(clubHeadGeo, headMat);
  clubHead.position.set(0.05, -1.0, 0);
  clubGroup.add(shaft, clubHead);
  golfer.rightElbow.add(clubGroup);

  // Flagstick & Cup Assembly (moves to new target pin each hole!)
  const cupGroup = new THREE.Group();
  const cupGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.05, 16);
  const cupMat = new THREE.MeshBasicMaterial({ color: 0x090b0f });
  const cup = new THREE.Mesh(cupGeo, cupMat);
  cup.position.y = 0.03;

  const targetRingGeo = new THREE.RingGeometry(0.9, 1.04, 24);
  const targetRingMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
  });
  const targetRing = new THREE.Mesh(targetRingGeo, targetRingMat);
  targetRing.rotation.x = -Math.PI / 2;
  targetRing.position.y = 0.035;

  const pinGeo = new THREE.CylinderGeometry(0.035, 0.035, 2.8, 8);
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const pin = new THREE.Mesh(pinGeo, pinMat);
  pin.position.y = 1.4;
  pin.castShadow = true;

  const flagGeo = new THREE.PlaneGeometry(0.95, 0.56);
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7, side: THREE.DoubleSide });
  const flag = new THREE.Mesh(flagGeo, flagMat);
  flag.position.set(0.48, 2.48, 0);
  cupGroup.add(cup, targetRing, pin, flag);
  group.add(cupGroup);

  // Golf Aim Line Indicator
  const aimLineGeo = new THREE.PlaneGeometry(0.16, 4.5);
  const aimLineMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const aimLinePivot = new THREE.Group();
  aimLinePivot.position.copy(TEE_POS);
  const aimLine = new THREE.Mesh(aimLineGeo, aimLineMat);
  aimLine.rotation.x = -Math.PI / 2;
  aimLine.position.set(0, 0.05, -2.5);
  aimLinePivot.add(aimLine);
  group.add(aimLinePivot);

  // White Dimpled Golf Ball + Shadow
  const ballGeo = new THREE.SphereGeometry(0.11, 14, 12);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.05 });
  const ball = new THREE.Mesh(ballGeo, ballMat);
  ball.castShadow = true;
  group.add(ball);

  const shadowGeo = new THREE.PlaneGeometry(0.48, 0.48);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  const ballShadow = new THREE.Mesh(shadowGeo, shadowMat);
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.position.y = 0.03;
  group.add(ballShadow);

  geometries.push(
    fairwayGeo,
    greenGeo,
    bunkerGeo,
    teeGeo,
    shaftGeo,
    clubHeadGeo,
    cupGeo,
    targetRingGeo,
    pinGeo,
    flagGeo,
    aimLineGeo,
    ballGeo,
    shadowGeo,
  );
  materials.push(
    fairwayMat,
    greenMat,
    bunkerMat,
    teeMat,
    shaftMat,
    headMat,
    cupMat,
    targetRingMat,
    pinMat,
    flagMat,
    aimLineMat,
    ballMat,
    shadowMat,
  );

  // Game State
  let holeNum = 1;
  let score = 0;
  let streak = 0;
  let clubIdx = 0;
  let highLoft = false;
  let windX = 0;
  const cupPos = new THREE.Vector3(0, 0.03, -10.0);
  const ballPos = TEE_POS.clone();
  const ballVel = new THREE.Vector3();
  let aimYaw = 0;
  let inFlight = false;
  let settleTimer = 0;
  let swingAnimTimer = 0;
  let charging = false;
  let charge = 0;
  let chargeDir = 1;
  let callout: string | null = 'AIM & HOLD [SPACE]';
  let calloutTone: 'gold' | 'green' | 'sky' | 'red' = 'sky';
  let calloutTimer = 2.4;

  const setupHole = () => {
    inFlight = false;
    charging = false;
    charge = 0;
    settleTimer = 0;
    swingAnimTimer = 0;
    ballPos.copy(TEE_POS);
    ballVel.set(0, 0, 0);
    aimYaw = 0;
    aimLinePivot.visible = true;

    const pinX = holeNum === 1 ? 0 : (Math.random() - 0.5) * 6.4;
    const pinZ = -7.2 - Math.random() * 5.2;
    cupPos.set(pinX, 0.03, pinZ);
    cupGroup.position.copy(cupPos);
    windX = holeNum === 1 ? 0.8 : Number(((Math.random() - 0.5) * 5.6).toFixed(1));
  };

  const reset = () => {
    holeNum = 1;
    score = 0;
    streak = 0;
    clubIdx = 0;
    highLoft = false;
    callout = 'AIM & HOLD [SPACE]';
    calloutTone = 'sky';
    calloutTimer = 2.2;
    setupHole();
  };

  setupHole();

  return {
    id: 'golf',
    group,
    reset,
    setPlayerStyle(style) {
      golfer.applyLiveAppearance(style);
    },
    update(dt: number, elapsed: number, input: InputState, camera: THREE.PerspectiveCamera): SportHudState {
      const clampedDt = Math.min(dt, 0.05);
      if (calloutTimer > 0) {
        calloutTimer -= clampedDt;
        if (calloutTimer <= 0 && !inFlight) callout = null;
      }

      const club = CLUBS[clubIdx];

      // Flag bends and flutters according to live wind vector
      flag.rotation.y = (windX >= 0 ? 0 : Math.PI) + Math.sin(elapsed * (3.5 + Math.abs(windX))) * 0.18;

      const distToPin = Math.hypot(cupPos.x - TEE_POS.x, cupPos.z - TEE_POS.z);
      const idealPower = THREE.MathUtils.clamp(
        (distToPin - club.minDist) / Math.max(1, club.maxDist - club.minDist),
        0.2,
        0.92,
      );
      const sweetMin = Math.max(0.12, idealPower - 0.085);
      const sweetMax = Math.min(0.96, idealPower + 0.085);

      // Cycle club (`E`) & toggle loft (`F`)
      if (!inFlight && !charging) {
        if (input.secondaryPressed) {
          clubIdx = (clubIdx + 1) % CLUBS.length;
          callout = `${CLUBS[clubIdx].id} SELECTED`;
          calloutTone = 'sky';
          calloutTimer = 0.85;
        }
        if (input.tertiaryPressed) {
          highLoft = !highLoft;
          callout = highLoft ? 'HIGH LOFT (WIND AFFECTS)' : 'LOW PUNCH SHOT';
          calloutTone = 'gold';
          calloutTimer = 0.9;
        }
      }

      if (!inFlight) {
        let steer = input.joystickX;
        if (input.keys['KeyA'] || input.keys['ArrowLeft']) steer -= 1;
        if (input.keys['KeyD'] || input.keys['ArrowRight']) steer += 1;
        aimYaw = THREE.MathUtils.clamp(aimYaw - steer * 0.95 * clampedDt, -0.45, 0.45);
        aimLinePivot.rotation.y = aimYaw;

        // Golfer idle / backswing animation
        golfer.root.rotation.y = Math.PI / 2 + aimYaw;
        const backswing = charging ? -1.45 * charge : 0;
        golfer.rightShoulder.rotation.x = THREE.MathUtils.damp(golfer.rightShoulder.rotation.x, -0.55 + backswing * 0.45, 12, clampedDt);
        golfer.rightShoulder.rotation.z = THREE.MathUtils.damp(golfer.rightShoulder.rotation.z, backswing * 0.75, 12, clampedDt);
        golfer.leftShoulder.rotation.x = THREE.MathUtils.damp(golfer.leftShoulder.rotation.x, -0.55 + backswing * 0.4, 12, clampedDt);
        golfer.torsoPivot.rotation.y = THREE.MathUtils.damp(golfer.torsoPivot.rotation.y, backswing * 0.45, 12, clampedDt);

        if (input.actionDown || input.jumpQueued) {
          input.jumpQueued = false;
          charging = true;
        }
        if (charging) {
          charge += chargeDir * clampedDt * 1.1;
          if (charge >= 1) {
            charge = 1;
            chargeDir = -1;
          } else if (charge <= 0.1) {
            charge = 0.1;
            chargeDir = 1;
          }
          if (input.actionReleased) {
            charging = false;
            inFlight = true;
            swingAnimTimer = 0.52;
            aimLinePivot.visible = false;
            const totalDist = club.minDist + charge * (club.maxDist - club.minDist);
            const flightTime = club.id === 'PUTTER' ? 0.85 : club.baseTime * (0.78 + charge * 0.32) + (highLoft ? 0.35 : 0);
            const dirX = -Math.sin(aimYaw);
            const dirZ = -Math.cos(aimYaw);
            ballVel.set(
              (dirX * totalDist) / flightTime,
              club.id === 'PUTTER'
                ? 0.25
                : (0.05 - ballPos.y - 0.5 * GRAVITY * flightTime * flightTime) / flightTime,
              (dirZ * totalDist) / flightTime,
            );
            nexusAudio.playGolfStrike(club.id === 'PUTTER' ? 0.22 : charge);
            charge = 0;
          }
        }
      } else {
        // Golfer follow-through swing pose
        if (swingAnimTimer > 0) {
          swingAnimTimer = Math.max(0, swingAnimTimer - clampedDt);
          golfer.rightShoulder.rotation.z = THREE.MathUtils.damp(golfer.rightShoulder.rotation.z, 1.85, 14, clampedDt);
          golfer.torsoPivot.rotation.y = THREE.MathUtils.damp(golfer.torsoPivot.rotation.y, 0.72, 12, clampedDt);
        }

        // Apply subtle wind drift while airborne
        if (ballPos.y > 0.22 && club.id !== 'PUTTER') {
          ballVel.x += windX * (highLoft ? 0.42 : 0.22) * clampedDt;
        }
        ballVel.y += GRAVITY * clampedDt;
        ballPos.addScaledVector(ballVel, clampedDt);

        if (ballPos.y <= 0.11) {
          ballPos.y = 0.11;
          if (Math.abs(ballVel.y) > 1.2) {
            ballVel.y = Math.abs(ballVel.y) * club.bounce;
            ballVel.x *= 0.68;
            ballVel.z *= 0.68;
            nexusAudio.playCourtBounce();
          } else {
            ballVel.y = 0;
            ballVel.x *= Math.pow(club.rollDecay, clampedDt);
            ballVel.z *= Math.pow(club.rollDecay, clampedDt);
          }
        }

        const pinDist = Math.hypot(ballPos.x - cupPos.x, ballPos.z - cupPos.z);
        if (pinDist < CUP_RADIUS + 0.12 && ballPos.y < 0.3) {
          score += 100;
          streak += 1;
          holeNum += 1;
          nexusAudio.playCupRattle();
          nexusAudio.playCrowdCheer();
          callout = 'HOLE IN ONE! +100 ⛳';
          calloutTone = 'gold';
          calloutTimer = 2.0;
          setupHole();
        } else if (ballPos.y <= 0.12 && Math.hypot(ballVel.x, ballVel.z) < 0.35) {
          settleTimer += clampedDt;
          if (settleTimer > 0.75) {
            if (pinDist < 1.25) {
              score += 50;
              streak += 1;
              callout = `BIRDIE CHIP! +50 (${pinDist.toFixed(1)}m)`;
              calloutTone = 'green';
              nexusAudio.playScoreChime(false);
            } else if (pinDist < 3.0) {
              score += 20;
              callout = `ON GREEN! +20 (${pinDist.toFixed(1)}m)`;
              calloutTone = 'sky';
              nexusAudio.playScoreChime(false);
            } else {
              streak = 0;
              callout = `MISSED (${pinDist.toFixed(1)}m)`;
              calloutTone = 'red';
              nexusAudio.playFault();
            }
            calloutTimer = 1.65;
            holeNum += 1;
            setupHole();
          }
        }
      }

      ball.position.copy(ballPos);
      ballShadow.position.set(ballPos.x, 0.03, ballPos.z);
      ballShadow.scale.setScalar(THREE.MathUtils.clamp(1.1 - ballPos.y * 0.08, 0.35, 1.1));

      // Elevated broadcast golf camera following shot flight
      const camX = inFlight ? ballPos.x * 0.45 : -Math.sin(aimYaw) * 2.2;
      const camZ = inFlight ? Math.max(2.0, ballPos.z + 9.5) : 17.8;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, camX, 4, clampedDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, inFlight ? 5.6 : 4.2, 4, clampedDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, camZ, 4, clampedDt);
      camera.lookAt(inFlight ? ballPos.x : cupPos.x * 0.5, 0.5, inFlight ? ballPos.z - 2.0 : cupPos.z);

      const windLabel = Math.abs(windX) < 0.2 ? 'CALM' : `${Math.abs(windX).toFixed(1)}m/s ${windX > 0 ? '→' : '←'}`;

      const buttons: SportButtonDef[] = [
        { id: 'primary', label: charging ? 'RELEASE' : 'SWING', subLabel: club.id, hotkey: 'Space', tone: 'amber', holdable: true },
        { id: 'secondary', label: 'CLUB', subLabel: club.id, hotkey: 'E', tone: 'emerald' },
        { id: 'tertiary', label: highLoft ? 'HIGH' : 'LOW', subLabel: 'Loft', hotkey: 'F', tone: 'sky' },
      ];

      return {
        sport: 'golf',
        primaryLabel: 'PTS',
        primaryScore: String(score),
        secondaryLabel: 'HOLE',
        secondaryScore: String(holeNum),
        metaLabel: 'PIN DIST',
        metaValue: `${Math.round(distToPin)}m`,
        statusTag: `${club.id} • Wind ${windLabel} • ${highLoft ? 'High Loft' : 'Standard'}`,
        callout,
        calloutTone,
        actionLabel: charging ? 'RELEASE' : 'SWING',
        buttons,
        hint: 'Aim: A/D or Stick  •  SWING: Hold Space  •  CLUB: E  •  Loft: F',
        powerCharge: charging ? charge : null,
        sweetSpot: [sweetMin, sweetMax],
        streak,
      };
    },
    dispose() {
      golfer.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
