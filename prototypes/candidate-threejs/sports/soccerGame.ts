import * as THREE from 'three';
import { nexusAudio } from '../audio';
import { SportsTextureSet } from '../sportsTextures';
import { InputState, SportButtonDef, SportGameModule, SportHudState } from '../types';
import { createRealisticAthlete } from './athleteModel';

const GOAL_HALF_W = 3.66;
const GOAL_H = 2.44;
const GOAL_Z = -9.0;
const PENALTY_Z = 2.2;
const GRAVITY = -14.2;

export function createSoccerGame(textures: SportsTextureSet): SportGameModule {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Lush Striped Turf Pitch
  const pitchGeo = new THREE.PlaneGeometry(28, 28);
  const pitchMat = new THREE.MeshStandardMaterial({
    map: textures.soccerPitchMap,
    roughness: 0.9,
    metalness: 0.02,
  });
  const pitch = new THREE.Mesh(pitchGeo, pitchMat);
  pitch.rotation.x = -Math.PI / 2;
  pitch.receiveShadow = true;
  group.add(pitch);

  // Full-size 3D White Goal Frame + Angled Netting
  const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.2 });
  const netMat = new THREE.MeshStandardMaterial({
    map: textures.netAlphaMap,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.85,
  });
  const postGeo = new THREE.CylinderGeometry(0.08, 0.08, GOAL_H, 10);
  const barGeo = new THREE.CylinderGeometry(0.08, 0.08, GOAL_HALF_W * 2 + 0.16, 10);
  const backNetGeo = new THREE.PlaneGeometry(GOAL_HALF_W * 2, GOAL_H);
  const sideNetGeo = new THREE.PlaneGeometry(2.0, GOAL_H);
  const topNetGeo = new THREE.PlaneGeometry(GOAL_HALF_W * 2, 2.0);

  const postL = new THREE.Mesh(postGeo, postMat);
  postL.position.set(-GOAL_HALF_W, GOAL_H / 2, GOAL_Z);
  postL.castShadow = true;
  const postR = new THREE.Mesh(postGeo, postMat);
  postR.position.set(GOAL_HALF_W, GOAL_H / 2, GOAL_Z);
  postR.castShadow = true;
  const crossbar = new THREE.Mesh(barGeo, postMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, GOAL_H, GOAL_Z);
  crossbar.castShadow = true;
  const backNet = new THREE.Mesh(backNetGeo, netMat);
  backNet.position.set(0, GOAL_H / 2, GOAL_Z - 2.0);
  const sideNetL = new THREE.Mesh(sideNetGeo, netMat);
  sideNetL.rotation.y = Math.PI / 2;
  sideNetL.position.set(-GOAL_HALF_W, GOAL_H / 2, GOAL_Z - 1.0);
  const sideNetR = new THREE.Mesh(sideNetGeo, netMat);
  sideNetR.rotation.y = Math.PI / 2;
  sideNetR.position.set(GOAL_HALF_W, GOAL_H / 2, GOAL_Z - 1.0);
  const topNet = new THREE.Mesh(topNetGeo, netMat);
  topNet.rotation.x = Math.PI / 2;
  topNet.position.set(0, GOAL_H, GOAL_Z - 1.0);
  group.add(postL, postR, crossbar, backNet, sideNetL, sideNetR, topNet);

  // Lifelike Sculpted Diving Goalkeeper with Gloves
  const keeper = createRealisticAthlete({
    jerseyColor: '#22c55e',
    accentColor: '#facc15',
    shortsHex: 0x0f172a,
    skinHex: 0xcf9772,
    hairHex: 0x2b1e16,
    shoeHex: 0x0f172a,
    numberText: '1',
    hasGloves: true,
    gloveHex: 0xfacc15,
    heightScale: 1.07,
  });
  keeper.root.position.set(0, 0, GOAL_Z + 0.55);
  group.add(keeper.root);

  // Lifelike Sculpted Penalty Kicker
  const kicker = createRealisticAthlete({
    jerseyColor: '#0284c7',
    accentColor: '#f8fafc',
    shortsHex: 0xf8fafc,
    skinHex: 0xb9825c,
    hairHex: 0x1a1410,
    shoeHex: 0xf43f5e,
    numberText: '10',
    isPlayerFacingAway: true,
    heightScale: 1.04,
  });
  kicker.root.position.set(-0.78, 0, PENALTY_Z + 1.35);
  group.add(kicker.root);

  // Soccer Ball & Contact Shadow
  const ballGeo = new THREE.SphereGeometry(0.18, 18, 14);
  const ballMat = new THREE.MeshStandardMaterial({ map: textures.soccerBallMap, roughness: 0.48 });
  const ball = new THREE.Mesh(ballGeo, ballMat);
  ball.castShadow = true;
  group.add(ball);

  const shadowGeo = new THREE.PlaneGeometry(0.75, 0.75);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
  });
  const ballShadow = new THREE.Mesh(shadowGeo, shadowMat);
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.position.y = 0.025;
  group.add(ballShadow);

  // Glowing Aim Reticle Inside Goal Mouth
  const reticleGeo = new THREE.RingGeometry(0.28, 0.38, 24);
  const reticleMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });
  const reticle = new THREE.Mesh(reticleGeo, reticleMat);
  reticle.position.set(0, 1.2, GOAL_Z + 0.12);
  group.add(reticle);

  geometries.push(pitchGeo, postGeo, barGeo, backNetGeo, sideNetGeo, topNetGeo, ballGeo, shadowGeo, reticleGeo);
  materials.push(pitchMat, postMat, netMat, ballMat, shadowMat, reticleMat);

  // Shootout State
  let aimX = 0;
  let aimY = 1.25;
  const ballPos = new THREE.Vector3(0, 0.18, PENALTY_Z);
  const ballVel = new THREE.Vector3();
  let activeSpinX = 0;
  let curveDir: -1 | 1 = -1; // -1 bends left, +1 bends right
  let inFlight = false;
  let resultLocked = false;
  let resetTimer = 0;
  let kickAnimTimer = 0;
  let charging = false;
  let charge = 0;
  let chargeDir = 1;

  let keeperX = 0;
  let keeperDiveTarget = 0;
  let keeperDiveTilt = 0;

  let modeRole: 'striker' | 'gk' = 'striker';
  let goals = 0;
  let saves = 0;
  let kicks = 0;
  let streak = 0;
  let callout: string | null = 'AIM & HOLD [SPACE]';
  let calloutTone: 'gold' | 'green' | 'sky' | 'red' = 'sky';
  let calloutTimer = 2.4;

  const fireKick = (mode: 'driven' | 'curve' | 'chip', power: number) => {
    inFlight = true;
    reticle.visible = false;
    kickAnimTimer = 0.45;
    kicks += 1;

    const flightTime = mode === 'chip' ? 0.96 : mode === 'curve' ? 0.72 : 0.68 - power * 0.24;
    const loftOver = mode === 'chip' ? 0.35 : power > 0.9 ? 0.78 : 0;
    activeSpinX = mode === 'curve' ? curveDir * 10.5 : 0;
    const spinOffsetX = 0.5 * activeSpinX * flightTime * flightTime;

    ballVel.x = (aimX - spinOffsetX - ballPos.x) / flightTime;
    ballVel.z = (GOAL_Z - ballPos.z) / flightTime;
    ballVel.y = (aimY + loftOver - ballPos.y - 0.5 * GRAVITY * flightTime * flightTime) / flightTime;

    // Keeper guesses a dive direction (chips fool keeper more easily!)
    const guessRight = Math.random() < (mode === 'chip' ? 0.16 : 0.36);
    keeperDiveTarget = guessRight
      ? THREE.MathUtils.clamp(aimX, -3.1, 3.1)
      : (Math.random() > 0.5 ? 1 : -1) * (1.2 + Math.random() * 1.9);

    nexusAudio.playSoccerKick(mode === 'chip' ? 0.45 : power);
  };

  const prepNextKick = () => {
    inFlight = false;
    resultLocked = false;
    charging = false;
    charge = 0;
    activeSpinX = 0;
    ballPos.set(0, 0.18, PENALTY_Z);
    ballVel.set(0, 0, 0);
    keeperX = 0;
    keeperDiveTarget = 0;
    keeperDiveTilt = 0;
    keeper.root.rotation.z = 0;
    keeper.root.position.set(0, 0, GOAL_Z + 0.55);
    kicker.root.position.set(-0.78, 0, PENALTY_Z + 1.35);
    reticle.visible = true;
  };

  const reset = () => {
    goals = 0;
    saves = 0;
    kicks = 0;
    streak = 0;
    aimX = 0;
    aimY = 1.25;
    curveDir = -1;
    callout = 'AIM & HOLD [SPACE]';
    calloutTone = 'sky';
    calloutTimer = 2.2;
    prepNextKick();
  };

  return {
    id: 'soccer',
    group,
    reset,
    setPlayerStyle(style) {
      kicker.applyLiveAppearance(style);
      keeper.applyLiveAppearance({ ...style, jerseyColor: '#22c55e', accentColor: '#facc15', jerseyNumber: '1' });
    },
    update(dt: number, elapsed: number, input: InputState, camera: THREE.PerspectiveCamera): SportHudState {
      const clampedDt = Math.min(dt, 0.05);
      if (calloutTimer > 0) {
        calloutTimer -= clampedDt;
        if (calloutTimer <= 0 && !resultLocked) callout = null;
      }

      if (input.quinaryPressed) {
        modeRole = modeRole === 'striker' ? 'gk' : 'striker';
        callout = modeRole === 'gk' ? 'ROLE: GOALKEEPER' : 'ROLE: STRIKER';
        calloutTone = 'gold';
        calloutTimer = 1.0;
        prepNextKick();
      }
      if (input.quaternaryPressed) {
        curveDir = curveDir === -1 ? 1 : -1;
        callout = curveDir === -1 ? 'CURVE BEND: LEFT' : 'CURVE BEND: RIGHT';
        calloutTone = 'sky';
        calloutTimer = 0.85;
      }

      if (!inFlight) {
        // Move aim reticle smoothly across goal
        let mx = input.joystickX;
        let my = -input.joystickY;
        if (input.keys['KeyA'] || input.keys['ArrowLeft']) mx -= 1;
        if (input.keys['KeyD'] || input.keys['ArrowRight']) mx += 1;
        if (input.keys['KeyW'] || input.keys['ArrowUp']) my += 1;
        if (input.keys['KeyS'] || input.keys['ArrowDown']) my -= 1;
        if (modeRole === 'gk') {
          // Player controls Goalkeeper left/right & dive!
          keeperX = THREE.MathUtils.clamp(keeperX + mx * 6.8 * clampedDt, -GOAL_HALF_W + 0.4, GOAL_HALF_W - 0.4);
          keeper.root.position.x = keeperX;
          keeper.leftShoulder.rotation.z = 1.05;
          keeper.rightShoulder.rotation.z = -1.05;
          keeper.leftShoulder.rotation.x = -0.55;
          keeper.rightShoulder.rotation.x = -0.55;
          reticle.visible = false;

          charge += clampedDt;
          if (charge >= 1.45) {
            charge = 0;
            aimX = (Math.random() - 0.5) * (GOAL_HALF_W * 1.75);
            aimY = 0.45 + Math.random() * 1.75;
            fireKick(Math.random() < 0.35 ? 'curve' : 'driven', 0.72 + Math.random() * 0.2);
          }
        } else {
          reticle.visible = true;
          aimX = THREE.MathUtils.clamp(aimX + mx * 5.2 * clampedDt, -GOAL_HALF_W + 0.35, GOAL_HALF_W - 0.35);
          aimY = THREE.MathUtils.clamp(aimY + my * 3.8 * clampedDt, 0.35, GOAL_H - 0.25);
          reticle.position.set(aimX, aimY, GOAL_Z + 0.12);
          reticle.rotation.z = elapsed * 1.8;

          // Keeper athletic ready bounce with gloved hands raised
          keeper.root.position.x = Math.sin(elapsed * 2.8) * 0.52;
          keeper.leftShoulder.rotation.z = 0.85;
          keeper.rightShoulder.rotation.z = -0.85;
          keeper.leftShoulder.rotation.x = -0.55;
          keeper.rightShoulder.rotation.x = -0.55;
          keeper.leftKnee.rotation.x = 0.25;
          keeper.rightKnee.rotation.x = 0.25;
          keeper.leftHip.rotation.x = -0.18;
          keeper.rightHip.rotation.x = -0.18;

          // Kicker relaxed stance / coil
          kicker.rightHip.rotation.x = THREE.MathUtils.damp(kicker.rightHip.rotation.x, charging ? 0.65 : 0.05, 10, clampedDt);
          kicker.rightKnee.rotation.x = THREE.MathUtils.damp(kicker.rightKnee.rotation.x, charging ? 0.72 : 0.12, 10, clampedDt);
          kicker.leftHip.rotation.x = THREE.MathUtils.damp(kicker.leftHip.rotation.x, 0, 10, clampedDt);

          if (input.secondaryPressed) {
            fireKick('curve', 0.74);
          } else if (input.tertiaryPressed) {
            fireKick('chip', 0.42);
          } else {
            if (input.actionDown || input.jumpQueued) {
              input.jumpQueued = false;
              charging = true;
            }
            if (charging) {
              charge += chargeDir * clampedDt * 1.3;
              if (charge >= 1) {
                charge = 1;
                chargeDir = -1;
              } else if (charge <= 0.15) {
                charge = 0.15;
                chargeDir = 1;
              }
              if (input.actionReleased) {
                charging = false;
                fireKick('driven', charge);
                charge = 0;
              }
            }
          }
        }
      } else {
        // Kicker follow-through swing animation
        if (kickAnimTimer > 0) {
          kickAnimTimer = Math.max(0, kickAnimTimer - clampedDt);
          const p = 1 - kickAnimTimer / 0.45;
          kicker.root.position.z = THREE.MathUtils.lerp(PENALTY_Z + 1.35, PENALTY_Z + 0.45, Math.min(1, p * 2.2));
          kicker.root.position.x = THREE.MathUtils.lerp(-0.78, -0.32, Math.min(1, p * 2.2));
          kicker.rightHip.rotation.x = -1.2 * Math.sin(p * Math.PI);
          kicker.rightKnee.rotation.x = 0.12;
          kicker.torsoPivot.rotation.x = 0.22 * Math.sin(p * Math.PI);
        }

        // Active penalty kick flight + Magnus curve spin
        ballVel.x += activeSpinX * clampedDt;
        ballVel.y += GRAVITY * clampedDt;
        ballPos.addScaledVector(ballVel, clampedDt);
        ball.rotation.x -= clampedDt * 16;
        ball.rotation.y += activeSpinX * clampedDt * 2.0;

        // Keeper full-extension dive
        keeperX = THREE.MathUtils.damp(keeperX, keeperDiveTarget, 6.2, clampedDt);
        keeper.root.position.x = keeperX;
        keeper.root.position.y = Math.min(0.45, Math.abs(keeperX) * 0.16);
        const diveDir = keeperDiveTarget;
        keeperDiveTilt = THREE.MathUtils.damp(keeperDiveTilt, THREE.MathUtils.clamp(-diveDir * 0.48, -1.35, 1.35), 7.5, clampedDt);
        keeper.root.rotation.z = keeperDiveTilt;
        keeper.leftShoulder.rotation.z = 2.15;
        keeper.rightShoulder.rotation.z = -2.15;

        if (!resultLocked && ballPos.z <= GOAL_Z + 0.65 && ballPos.z >= GOAL_Z - 0.35) {
          // Check keeper save collision first
          if (Math.abs(ballPos.x - keeperX) < 0.92 && ballPos.y < 1.98 && ballPos.y > 0) {
            resultLocked = true;
            resetTimer = 1.5;
            saves += 1;
            streak = 0;
            ballVel.z = -ballVel.z * 0.45;
            ballVel.x += (ballPos.x - keeperX) * 4;
            ballVel.y = 3.2;
            nexusAudio.playFault();
            callout = 'SAVED!';
            calloutTone = 'red';
            calloutTimer = 1.45;
          } else if (ballPos.z <= GOAL_Z + 0.1) {
            resultLocked = true;
            resetTimer = 1.6;
            const inWidth = Math.abs(ballPos.x) < GOAL_HALF_W - 0.12;
            const inHeight = ballPos.y > 0.08 && ballPos.y < GOAL_H - 0.1;
            const hitPost = Math.abs(Math.abs(ballPos.x) - GOAL_HALF_W) < 0.16 && ballPos.y < GOAL_H;
            const hitBar = Math.abs(ballPos.y - GOAL_H) < 0.16 && Math.abs(ballPos.x) < GOAL_HALF_W;

            if (hitPost || hitBar) {
              saves += 1;
              streak = 0;
              ballVel.z = -ballVel.z * 0.5;
              nexusAudio.playRimClang();
              callout = hitBar ? 'CROSSBAR!' : 'POST!';
              calloutTone = 'gold';
            } else if (inWidth && inHeight) {
              goals += 1;
              streak += 1;
              ballVel.multiplyScalar(0.25);
              nexusAudio.playCrowdCheer();
              nexusAudio.playScoreChime(true);
              callout = ballPos.y > 1.7 && Math.abs(ballPos.x) > 2.3 ? 'TOP BINS!! ⚽' : 'GOAL!! ⚽';
              calloutTone = 'green';
            } else {
              saves += 1;
              streak = 0;
              nexusAudio.playFault();
              callout = 'OVER / WIDE!';
              calloutTone = 'red';
            }
            calloutTimer = 1.5;
          }
        }

        if (ballPos.y <= 0.18) {
          ballPos.y = 0.18;
          ballVel.y = Math.abs(ballVel.y) * 0.5;
          ballVel.x *= 0.85;
          ballVel.z *= 0.85;
        }

        if (resultLocked) {
          resetTimer -= clampedDt;
          if (resetTimer <= 0) prepNextKick();
        }
      }

      ball.position.copy(ballPos);
      ballShadow.position.set(ballPos.x, 0.025, ballPos.z);

      // Dramatic behind-the-ball widescreen penalty camera
      camera.position.x = THREE.MathUtils.damp(camera.position.x, aimX * 0.25, 4, clampedDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 2.4, 4, clampedDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, 7.8, 4, clampedDt);
      camera.lookAt(aimX * 0.35, 1.35, GOAL_Z);

      const buttons: SportButtonDef[] = [
        { id: 'primary', label: charging ? 'STRIKE' : 'SHOOT', subLabel: 'Power', hotkey: 'Space', tone: 'amber', holdable: true },
        { id: 'secondary', label: 'CURVE', subLabel: curveDir === -1 ? '← Bend' : 'Bend →', hotkey: 'E', tone: 'sky' },
        { id: 'tertiary', label: 'CHIP', subLabel: 'Panenka', hotkey: 'F', tone: 'emerald' },
        { id: 'quaternary', label: 'SIDE', subLabel: 'Flip Spin', hotkey: 'C', tone: 'rose' },
        { id: 'quinary', label: modeRole === 'gk' ? 'STRIKER' : 'GK', subLabel: 'Switch', hotkey: 'Q', tone: 'amber' },
      ];

      return {
        sport: 'soccer',
        primaryLabel: 'GOALS',
        primaryScore: String(goals),
        secondaryLabel: 'SAVES',
        secondaryScore: String(saves),
        metaLabel: modeRole === 'gk' ? 'ROLE: GK' : 'KICKS',
        metaValue: `${kicks}`,
        statusTag: `Curve: ${curveDir === -1 ? 'Left ←' : 'Right →'} • Mode: ${modeRole === 'gk' ? 'Goalkeeper' : 'Striker'}`,
        callout,
        calloutTone,
        actionLabel: charging ? 'STRIKE' : 'SHOOT',
        buttons,
        hint: 'Aim: WASD / Stick  •  SHOOT: Hold Space  •  CURVE: E  •  CHIP: F  •  Flip: C  •  Role: Q',
        powerCharge: charging ? charge : null,
        sweetSpot: [0.55, 0.85],
        streak,
      };
    },
    dispose() {
      keeper.dispose();
      kicker.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
