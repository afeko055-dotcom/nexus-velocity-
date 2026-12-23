import * as THREE from 'three';
import { nexusAudio } from '../audio';
import { SportsTextureSet } from '../sportsTextures';
import { DifficultyLevel, getDifficultyProfile, InputState, SportButtonDef, SportGameModule, SportHudState } from '../types';
import { ArticulatedAthlete, createRealisticAthlete } from './athleteModel';

const COURT_HALF_W = 4.5;
const COURT_HALF_L = 9.0;
const NET_H = 2.43;
const GRAVITY = -16.8;

export function createVolleyballGame(textures: SportsTextureSet): SportGameModule {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Bright Pro Volleyball Court
  const courtGeo = new THREE.PlaneGeometry(14, 22);
  const courtMat = new THREE.MeshStandardMaterial({
    map: textures.volleyballCourtMap,
    roughness: 0.65,
    metalness: 0.04,
  });
  const court = new THREE.Mesh(courtGeo, courtMat);
  court.rotation.x = -Math.PI / 2;
  court.receiveShadow = true;
  group.add(court);

  // Regulation High Net (2.43m) + Antennae
  const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.72 });
  const netMat = new THREE.MeshStandardMaterial({
    map: textures.netAlphaMap,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.85,
  });
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const antMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });

  const postGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.65, 8);
  const netGeo = new THREE.PlaneGeometry(9.6, 1.0);
  const tapeGeo = new THREE.BoxGeometry(9.65, 0.08, 0.04);
  const antGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.8, 6);

  const postL = new THREE.Mesh(postGeo, postMat);
  postL.position.set(-COURT_HALF_W - 0.35, 1.325, 0);
  const postR = new THREE.Mesh(postGeo, postMat);
  postR.position.set(COURT_HALF_W + 0.35, 1.325, 0);
  const net = new THREE.Mesh(netGeo, netMat);
  net.position.set(0, NET_H - 0.5, 0);
  const tape = new THREE.Mesh(tapeGeo, tapeMat);
  tape.position.set(0, NET_H, 0);
  const antL = new THREE.Mesh(antGeo, antMat);
  antL.position.set(-COURT_HALF_W, NET_H + 0.4, 0);
  const antR = new THREE.Mesh(antGeo, antMat);
  antR.position.set(COURT_HALF_W, NET_H + 0.4, 0);
  group.add(postL, postR, net, tape, antL, antR);

  // Two-Player Squad per Side (2v2 Visual Rotation!)
  const player: ArticulatedAthlete = createRealisticAthlete({
    jerseyColor: '#0284c7',
    accentColor: '#facc15',
    shortsHex: 0x0f172a,
    skinHex: 0xcf9670,
    hairHex: 0x1e1612,
    numberText: '4',
    hasHeadband: true,
    isPlayerFacingAway: true,
    heightScale: 1.07,
  });
  const teammate: ArticulatedAthlete = createRealisticAthlete({
    jerseyColor: '#0284c7',
    accentColor: '#facc15',
    shortsHex: 0x0f172a,
    skinHex: 0x9b6441,
    hairHex: 0x111111,
    numberText: '9',
    isPlayerFacingAway: true,
    heightScale: 1.05,
  });
  const oppA: ArticulatedAthlete = createRealisticAthlete({
    jerseyColor: '#f97316',
    accentColor: '#ffffff',
    shortsHex: 0x1e293b,
    skinHex: 0xdda984,
    hairHex: 0x3b2a1e,
    numberText: '7',
    heightScale: 1.07,
  });
  const oppB: ArticulatedAthlete = createRealisticAthlete({
    jerseyColor: '#f97316',
    accentColor: '#ffffff',
    shortsHex: 0x1e293b,
    skinHex: 0xb9825c,
    hairHex: 0x1e1612,
    numberText: '12',
    heightScale: 1.05,
  });
  group.add(player.root, teammate.root, oppA.root, oppB.root);

  // Classic Yellow/Blue Pro Volleyball
  const ballGeo = new THREE.SphereGeometry(0.22, 18, 14);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 });
  const ball = new THREE.Mesh(ballGeo, ballMat);
  ball.castShadow = true;
  group.add(ball);

  const shadowGeo = new THREE.PlaneGeometry(0.75, 0.75);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  const ballShadow = new THREE.Mesh(shadowGeo, shadowMat);
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.position.y = 0.025;
  group.add(ballShadow);

  geometries.push(courtGeo, postGeo, netGeo, tapeGeo, antGeo, ballGeo, shadowGeo);
  materials.push(courtMat, postMat, netMat, tapeMat, antMat, ballMat, shadowMat);

  let difficulty: DifficultyLevel = 'professional';
  let px = 1.6;
  let pz = 6.2;
  let py = 0;
  let pJumpTimer = 0;
  let tx = -1.8;
  let tz = 3.2;
  let ox = -1.4;
  let oz = -4.2;
  let obx = 1.8;
  let obz = -2.0;

  let playerScore = 0;
  let aiScore = 0;
  let rotation = 1;
  let teamTouches = 0;
  let server: 'player' | 'ai' = 'player';
  let phase: 'serve_player' | 'serve_ai' | 'rally' | 'pause' = 'serve_player';
  let lastSide: 'player' | 'ai' = 'player';
  let pauseTimer = 0;
  let aiServeTimer = 0;
  let charge = 0;
  let chargeDir = 1;
  let charging = false;
  let callout: string | null = 'VOLLEYBALL — HOLD [SPACE] TO SERVE';
  let calloutTone: 'gold' | 'green' | 'sky' | 'red' = 'sky';
  let calloutTimer = 2.4;

  const bPos = new THREE.Vector3(1.6, 1.5, 8.8);
  const bVel = new THREE.Vector3();

  const setCallout = (msg: string, tone: 'gold' | 'green' | 'sky' | 'red', dur = 1.35) => {
    callout = msg;
    calloutTone = tone;
    calloutTimer = dur;
  };

  const setupPoint = () => {
    teamTouches = 0;
    charging = false;
    charge = 0;
    pJumpTimer = 0;
    py = 0;
    bVel.set(0, 0, 0);
    px = server === 'player' ? 1.8 : 0.8;
    pz = server === 'player' ? COURT_HALF_L + 0.35 : 5.8;
    tx = -1.6;
    tz = 2.6;
    ox = -1.4;
    oz = server === 'ai' ? -COURT_HALF_L - 0.35 : -5.6;
    obx = 1.5;
    obz = -2.4;

    if (server === 'player') {
      phase = 'serve_player';
      bPos.set(px, 1.65, pz - 0.35);
      setCallout(`ROTATION ${rotation} — SERVE`, 'sky', 1.6);
    } else {
      phase = 'serve_ai';
      aiServeTimer = 1.05;
      bPos.set(ox, 1.65, oz + 0.35);
      setCallout('RECEIVE SERVE!', 'gold', 1.1);
    }
  };

  const awardPoint = (winner: 'player' | 'ai', reason: string) => {
    if (phase === 'pause') return;
    phase = 'pause';
    pauseTimer = 1.35;
    if (server !== winner) {
      rotation = (rotation % 6) + 1;
    }
    server = winner;
    if (winner === 'player') {
      playerScore += 1;
      nexusAudio.playScoreChime(false);
    } else {
      aiScore += 1;
      nexusAudio.playFault();
    }

    if ((playerScore >= 25 && playerScore - aiScore >= 2) || (aiScore >= 25 && aiScore - playerScore >= 2)) {
      setCallout(playerScore > aiScore ? 'SET WON! 🏐' : 'SET LOST', playerScore > aiScore ? 'gold' : 'red', 3.0);
      nexusAudio.playCrowdCheer();
      playerScore = 0;
      aiScore = 0;
    } else {
      setCallout(reason, winner === 'player' ? 'green' : 'red', 1.25);
    }
  };

  const hitVolley = (
    fromPlayerSide: boolean,
    targetX: number,
    targetZ: number,
    type: 'serve' | 'dig' | 'set' | 'spike' | 'block',
  ) => {
    if (type === 'set') {
      // Keeps ball high on own side for a huge spike!
      bVel.set((targetX - bPos.x) * 1.1, 8.8, (targetZ - bPos.z) * 1.1);
      teamTouches += 1;
      nexusAudio.playBasketballBounce();
      return;
    }
    const flightTime = type === 'spike' ? 0.58 : type === 'block' ? 0.45 : type === 'serve' ? 1.12 : 1.02;
    const clampedX = THREE.MathUtils.clamp(targetX, -COURT_HALF_W + 0.35, COURT_HALF_W - 0.35);
    bVel.x = (clampedX - bPos.x) / flightTime;
    bVel.z = (targetZ - bPos.z) / flightTime;
    bVel.y = (0.25 - bPos.y - 0.5 * GRAVITY * flightTime * flightTime) / flightTime;
    if (type === 'spike' || type === 'block') {
      bVel.y = Math.min(bVel.y, 2.2);
    }

    if (fromPlayerSide) {
      if (lastSide === 'player' && type !== 'serve') teamTouches += 1;
      else teamTouches = 1;
      lastSide = 'player';
      if (teamTouches > 3) {
        awardPoint('ai', '4-HIT FAULT!');
        return;
      }
      nexusAudio.playRacketHit(type === 'spike' ? 1.0 : type === 'serve' ? 0.85 : 0.6);
    } else {
      lastSide = 'ai';
      teamTouches = 0;
      nexusAudio.playRacketHit(0.7);
    }
    phase = 'rally';
  };

  const reset = () => {
    playerScore = 0;
    aiScore = 0;
    rotation = 1;
    server = 'player';
    setupPoint();
  };

  setupPoint();

  return {
    id: 'volleyball',
    group,
    reset,
    setDifficulty(d: DifficultyLevel) {
      difficulty = d;
    },
    setPlayerStyle(style) {
      player.applyLiveAppearance(style);
    },
    update(dt: number, elapsed: number, input: InputState, camera: THREE.PerspectiveCamera): SportHudState {
      const clampedDt = Math.min(dt, 0.05);
      if (calloutTimer > 0) {
        calloutTimer -= clampedDt;
        if (calloutTimer <= 0 && phase === 'rally') callout = null;
      }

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

      px = THREE.MathUtils.clamp(px + mx * 6.5 * clampedDt, -COURT_HALF_W - 0.6, COURT_HALF_W + 0.6);
      if (phase === 'serve_player') {
        pz = THREE.MathUtils.clamp(pz + mz * 4.5 * clampedDt, COURT_HALF_L + 0.15, COURT_HALF_L + 1.8);
      } else {
        pz = THREE.MathUtils.clamp(pz + mz * 6.5 * clampedDt, 0.8, COURT_HALF_L + 0.8);
      }

      if (pJumpTimer > 0) {
        pJumpTimer = Math.max(0, pJumpTimer - clampedDt);
        py = Math.sin((1 - pJumpTimer / 0.55) * Math.PI) * 1.15;
      } else {
        py = 0;
      }

      if (phase === 'serve_player') {
        bPos.set(px + 0.15, charging ? 1.8 + charge * 0.9 : 1.55 + Math.sin(elapsed * 4.5) * 0.08, pz - 0.35);
        if (input.actionDown || input.jumpQueued) {
          input.jumpQueued = false;
          charging = true;
        }
        if (charging) {
          charge += chargeDir * clampedDt * 1.25;
          if (charge >= 1) {
            charge = 1;
            chargeDir = -1;
          } else if (charge <= 0.2) {
            charge = 0.2;
            chargeDir = 1;
          }
          if (input.actionReleased) {
            charging = false;
            pJumpTimer = 0.5;
            hitVolley(true, mx * 3.0, -4.5 - charge * 3.8, 'serve');
            charge = 0;
          }
        }
      } else if (phase === 'serve_ai') {
        aiServeTimer -= clampedDt;
        if (aiServeTimer <= 0) {
          hitVolley(false, (Math.random() - 0.5) * 5.2, 5.2, 'serve');
        }
      } else if (phase === 'pause') {
        pauseTimer -= clampedDt;
        if (pauseTimer <= 0) setupPoint();
      } else {
        const prevZ = bPos.z;
        bVel.y += GRAVITY * clampedDt;
        bPos.addScaledVector(bVel, clampedDt);
        ball.rotation.x += clampedDt * 6;

        let hitNet = false;
        if ((prevZ > 0 && bPos.z <= 0) || (prevZ < 0 && bPos.z >= 0)) {
          if (Math.abs(bPos.x) < COURT_HALF_W + 0.2 && bPos.y < NET_H - 0.12) {
            hitNet = true;
            awardPoint(lastSide === 'player' ? 'ai' : 'player', 'NET FAULT');
          }
        }

        if (!hitNet && bPos.y <= 0.22) {
          const isIn = Math.abs(bPos.x) <= COURT_HALF_W + 0.18 && Math.abs(bPos.z) <= COURT_HALF_L + 0.18;
          if (!isIn) {
            awardPoint(lastSide === 'player' ? 'ai' : 'player', lastSide === 'player' ? 'OUT' : 'OUT! POINT YOU');
          } else {
            awardPoint(bPos.z > 0 ? 'ai' : 'player', bPos.z > 0 ? 'POINT OPPONENT' : 'KILL POINT! 🏐');
          }
        }

        if (phase === 'rally') {
          const distP = Math.hypot(bPos.x - px, bPos.z - pz);
          const digBtn = input.actionPressed || input.jumpQueued;
          const setBtn = input.secondaryPressed;
          const spikeBtn = input.tertiaryPressed;
          const blockBtn = input.quaternaryPressed;
          if (digBtn) input.jumpQueued = false;

          if (digBtn || setBtn || spikeBtn || blockBtn) {
            pJumpTimer = spikeBtn || blockBtn ? 0.55 : 0;
            if (bPos.z > -0.4 && distP < 3.2 && bPos.y < 4.5) {
              if (setBtn) {
                hitVolley(true, px * 0.4, 2.2, 'set');
                setCallout('SET UP! SPIKE IT!', 'sky', 0.8);
              } else if (spikeBtn) {
                hitVolley(true, mx * 3.4, -5.8, 'spike');
                setCallout('MONSTER SPIKE!', 'gold', 0.9);
              } else if (blockBtn) {
                hitVolley(true, mx * 2.5, -3.2, 'block');
                setCallout('BLOCK!', 'green', 0.8);
              } else {
                hitVolley(true, mx * 2.8, -5.2, 'dig');
              }
            }
          }

          // AI teammates & opponents position naturally
          tx = THREE.MathUtils.damp(tx, -px * 0.6, 3.2, clampedDt);
          const aiSpeed = 5.7 * getDifficultyProfile(difficulty).speedMult;
          if (lastSide === 'player' && bPos.z < 0) {
            const dx = bPos.x - ox;
            ox += Math.sign(dx) * Math.min(Math.abs(dx), aiSpeed * clampedDt);
            obx = THREE.MathUtils.damp(obx, -ox * 0.5, 3, clampedDt);
            if (Math.hypot(bPos.x - ox, bPos.z - oz) < 2.1 && bPos.y < 3.2 && bVel.z < 0) {
              const aimX = (Math.random() - 0.5) * 6.8;
              hitVolley(false, aimX, 5.2 + (Math.random() - 0.5) * 2.5, 'dig');
            }
          }
        }
      }

      player.root.position.set(px, py, pz);
      teammate.root.position.set(tx, 0, tz);
      oppA.root.position.set(ox, 0, oz);
      oppB.root.position.set(obx, 0, obz);

      const raisingArms = pJumpTimer > 0 || charging;
      player.leftShoulder.rotation.x = THREE.MathUtils.damp(player.leftShoulder.rotation.x, raisingArms ? -2.4 : -0.45, 12, clampedDt);
      player.rightShoulder.rotation.x = THREE.MathUtils.damp(player.rightShoulder.rotation.x, raisingArms ? -2.4 : -0.45, 12, clampedDt);

      ball.position.copy(bPos);
      ballShadow.position.set(bPos.x, 0.025, bPos.z);

      camera.position.x = THREE.MathUtils.damp(camera.position.x, px * 0.25, 4, clampedDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 5.9, 4, clampedDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, 15.8, 4, clampedDt);
      camera.lookAt(bPos.x * 0.15, 1.3, -1.2);

      const buttons: SportButtonDef[] =
        phase === 'serve_player'
          ? [{ id: 'primary', label: charging ? 'RELEASE' : 'SERVE', subLabel: 'Hold', hotkey: 'Space', tone: 'amber', holdable: true }]
          : [
              { id: 'primary', label: 'DIG', subLabel: 'Receive', hotkey: 'Space', tone: 'emerald' },
              { id: 'secondary', label: 'SET', subLabel: 'Lift', hotkey: 'E', tone: 'sky' },
              { id: 'tertiary', label: 'SPIKE', subLabel: 'Attack', hotkey: 'F', tone: 'rose' },
              { id: 'quaternary', label: 'BLOCK', subLabel: 'Net', hotkey: 'C', tone: 'amber' },
            ];

      return {
        sport: 'volleyball',
        primaryLabel: 'YOU',
        primaryScore: String(playerScore),
        secondaryLabel: 'OPP',
        secondaryScore: String(aiScore),
        metaLabel: `ROT ${rotation}`,
        metaValue: `TOUCH ${teamTouches}/3`,
        statusTag: 'Official 25-pt set • 3-touch limit • Rotation on side-out',
        callout,
        calloutTone,
        actionLabel: phase === 'serve_player' ? 'SERVE' : 'DIG',
        buttons,
        hint: 'Move: WASD / Stick  •  DIG: Space  •  SET: E  •  SPIKE: F  •  BLOCK: C',
        powerCharge: charging ? charge : null,
        sweetSpot: [0.58, 0.88],
        streak: teamTouches,
      };
    },
    dispose() {
      player.dispose();
      teammate.dispose();
      oppA.dispose();
      oppB.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
