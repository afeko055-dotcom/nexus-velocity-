import * as THREE from 'three';
import { nexusAudio } from '../audio';
import { SportsTextureSet } from '../sportsTextures';
import { DifficultyLevel, InputState, SportButtonDef, SportGameModule, SportHudState } from '../types';
import { ArticulatedAthlete, createRealisticAthlete } from './athleteModel';

const COURT_HALF_W = 3.05;
const SINGLES_HALF_W = 2.59;
const COURT_HALF_L = 6.7;
const NET_H = 1.55;
const SHUTTLE_GRAVITY = -13.2;
const SHUTTLE_DRAG = 1.38; // Authentic feather shuttle deceleration!

export function createBadmintonGame(textures: SportsTextureSet): SportGameModule {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Teal tournament mat on hardwood arena floor
  const courtGeo = new THREE.PlaneGeometry(11, 18);
  const courtMat = new THREE.MeshStandardMaterial({
    map: textures.badmintonCourtMap,
    roughness: 0.62,
    metalness: 0.05,
  });
  const court = new THREE.Mesh(courtGeo, courtMat);
  court.rotation.x = -Math.PI / 2;
  court.receiveShadow = true;
  group.add(court);

  // Badminton Net & Posts (1.55m high)
  const postMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.72 });
  const netMat = new THREE.MeshStandardMaterial({
    map: textures.netAlphaMap,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.85,
  });
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

  const postGeo = new THREE.CylinderGeometry(0.04, 0.04, NET_H, 8);
  const netGeo = new THREE.PlaneGeometry(6.3, 0.76);
  const tapeGeo = new THREE.BoxGeometry(6.34, 0.06, 0.03);
  const postL = new THREE.Mesh(postGeo, postMat);
  postL.position.set(-COURT_HALF_W - 0.1, NET_H / 2, 0);
  const postR = new THREE.Mesh(postGeo, postMat);
  postR.position.set(COURT_HALF_W + 0.1, NET_H / 2, 0);
  const net = new THREE.Mesh(netGeo, netMat);
  net.position.set(0, NET_H - 0.38, 0);
  const tape = new THREE.Mesh(tapeGeo, tapeMat);
  tape.position.set(0, NET_H, 0);
  group.add(postL, postR, net, tape);

  // Service Court Highlight Zone
  const zoneGeo = new THREE.PlaneGeometry(SINGLES_HALF_W, COURT_HALF_L - 1.98);
  const zoneMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const zoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
  zoneMesh.rotation.x = -Math.PI / 2;
  zoneMesh.position.y = 0.02;
  group.add(zoneMesh);

  // Lifelike Athletes with slender Badminton rackets
  const player: ArticulatedAthlete = createRealisticAthlete({
    jerseyColor: '#10b981',
    accentColor: '#f8fafc',
    shortsHex: 0x0f172a,
    skinHex: 0xcf9670,
    hairHex: 0x1e1612,
    hasRacket: true,
    isBadmintonRacket: true,
    racketAccent: 0x14b8a6,
    hasHeadband: true,
    isPlayerFacingAway: true,
    heightScale: 1.0,
  });
  const ai: ArticulatedAthlete = createRealisticAthlete({
    jerseyColor: '#f43f5e',
    accentColor: '#facc15',
    shortsHex: 0xf8fafc,
    skinHex: 0xe3b18a,
    hairHex: 0x1b1512,
    hasRacket: true,
    isBadmintonRacket: true,
    racketAccent: 0xf43f5e,
    hasHeadband: false,
    isPlayerFacingAway: false,
    heightScale: 1.0,
  });
  group.add(player.root, ai.root);

  // Feathered Shuttlecock (cork nose + flared feather skirt)
  const shuttleGroup = new THREE.Group();
  const corkGeo = new THREE.SphereGeometry(0.06, 10, 8);
  const corkMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 });
  const skirtGeo = new THREE.ConeGeometry(0.11, 0.22, 10, 1, true);
  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.22,
    side: THREE.DoubleSide,
    roughness: 0.7,
  });
  const cork = new THREE.Mesh(corkGeo, corkMat);
  const skirt = new THREE.Mesh(skirtGeo, skirtMat);
  skirt.position.y = 0.13;
  shuttleGroup.add(cork, skirt);
  group.add(shuttleGroup);

  const shadowGeo = new THREE.PlaneGeometry(0.55, 0.55);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.6,
  });
  const shuttleShadow = new THREE.Mesh(shadowGeo, shadowMat);
  shuttleShadow.rotation.x = -Math.PI / 2;
  shuttleShadow.position.y = 0.025;
  group.add(shuttleShadow);

  geometries.push(courtGeo, postGeo, netGeo, tapeGeo, zoneGeo, corkGeo, skirtGeo, shadowGeo);
  materials.push(courtMat, postMat, netMat, tapeMat, zoneMat, corkMat, skirtMat, shadowMat);

  let difficulty: DifficultyLevel = 'pro';
  let px = 1.2;
  let pz = 4.2;
  let ax = -1.2;
  let az = -4.2;
  let pSwing = 0;
  let aSwing = 0;

  let playerScore = 0;
  let aiScore = 0;
  let server: 'player' | 'ai' = 'player';
  let phase: 'serve_player' | 'serve_ai' | 'rally' | 'pause' = 'serve_player';
  let lastHitter: 'player' | 'ai' = 'player';
  let pauseTimer = 0;
  let aiServeTimer = 0;
  let rallyCount = 0;
  let callout: string | null = 'BADMINTON — SERVE (SPACE)';
  let calloutTone: 'gold' | 'green' | 'sky' | 'red' = 'sky';
  let calloutTimer = 2.4;

  const sPos = new THREE.Vector3(1.1, 1.3, 3.9);
  const sVel = new THREE.Vector3();

  const isRightCourt = () => (server === 'player' ? playerScore : aiScore) % 2 === 0;

  const setCallout = (msg: string, tone: 'gold' | 'green' | 'sky' | 'red', dur = 1.4) => {
    callout = msg;
    calloutTone = tone;
    calloutTimer = dur;
  };

  const setupPoint = () => {
    const right = isRightCourt();
    px = right ? 1.2 : -1.2;
    pz = 4.1;
    ax = right ? -1.2 : 1.2;
    az = -4.1;
    rallyCount = 0;
    sVel.set(0, 0, 0);
    if (server === 'player') {
      phase = 'serve_player';
      sPos.set(px - 0.25, 1.22, pz - 0.3);
      setCallout(`YOUR SERVE (${right ? 'RIGHT' : 'LEFT'})`, 'sky', 1.6);
    } else {
      phase = 'serve_ai';
      aiServeTimer = 0.95;
      sPos.set(ax + 0.25, 1.22, az + 0.3);
      setCallout('OPPONENT SERVING', 'gold', 1.0);
    }
  };

  const awardPoint = (winner: 'player' | 'ai', reason: string) => {
    if (phase === 'pause') return;
    phase = 'pause';
    pauseTimer = 1.25;
    server = winner;
    if (winner === 'player') {
      playerScore += 1;
      nexusAudio.playScoreChime(false);
    } else {
      aiScore += 1;
      nexusAudio.playFault();
    }

    // Official 21-point win-by-2 (cap 30)
    const pWon = (playerScore >= 21 && playerScore - aiScore >= 2) || playerScore >= 30;
    const aWon = (aiScore >= 21 && aiScore - playerScore >= 2) || aiScore >= 30;
    if (pWon || aWon) {
      setCallout(pWon ? 'MATCH WON! 🏸' : 'MATCH LOST', pWon ? 'gold' : 'red', 3.0);
      nexusAudio.playCrowdCheer();
      playerScore = 0;
      aiScore = 0;
    } else {
      setCallout(reason, winner === 'player' ? 'green' : 'red', 1.2);
    }
  };

  const launchShuttle = (
    fromPlayer: boolean,
    targetX: number,
    shotType: 'serve' | 'clear' | 'smash' | 'drop' | 'net',
  ) => {
    const targetZ = fromPlayer
      ? shotType === 'net'
        ? -2.1
        : shotType === 'drop'
          ? -2.6
          : shotType === 'smash'
            ? -3.8
            : -5.8
      : shotType === 'drop'
        ? 2.8
        : 5.2;
    const flightTime =
      shotType === 'smash' ? 0.56 : shotType === 'net' ? 0.72 : shotType === 'drop' ? 0.88 : shotType === 'serve' ? 1.05 : 1.32;

    const clampedX = THREE.MathUtils.clamp(targetX, -SINGLES_HALF_W + 0.25, SINGLES_HALF_W - 0.25);
    // Compensate slightly for shuttlecock drag
    const dragBoost = shotType === 'clear' || shotType === 'serve' ? 1.36 : 1.18;
    sVel.x = ((clampedX - sPos.x) / flightTime) * dragBoost;
    sVel.z = ((targetZ - sPos.z) / flightTime) * dragBoost;
    sVel.y =
      (0.1 - sPos.y - 0.5 * SHUTTLE_GRAVITY * flightTime * flightTime) / flightTime +
      (shotType === 'smash' ? -1.4 : shotType === 'clear' ? 2.1 : shotType === 'net' ? 0.45 : 0.65);

    lastHitter = fromPlayer ? 'player' : 'ai';
    phase = 'rally';
    rallyCount += 1;
    if (fromPlayer) {
      pSwing = 0.26;
      nexusAudio.playRacketHit(shotType === 'smash' ? 1.0 : shotType === 'net' ? 0.35 : 0.72);
    } else {
      aSwing = 0.26;
      nexusAudio.playRacketHit(0.65);
    }
  };

  const reset = () => {
    playerScore = 0;
    aiScore = 0;
    server = 'player';
    setupPoint();
  };

  setupPoint();

  return {
    id: 'badminton',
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

      // Movement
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
      px += mx * 6.8 * clampedDt;
      pz += mz * 6.8 * clampedDt;

      // Enforce badminton service court zone when serving!
      const right = isRightCourt();
      if (phase === 'serve_player') {
        const minX = right ? 0.12 : -SINGLES_HALF_W + 0.1;
        const maxX = right ? SINGLES_HALF_W - 0.1 : -0.12;
        px = THREE.MathUtils.clamp(px, minX, maxX);
        pz = THREE.MathUtils.clamp(pz, 2.05, COURT_HALF_L - 0.15);
        zoneMesh.visible = true;
        zoneMesh.position.set(right ? SINGLES_HALF_W * 0.5 : -SINGLES_HALF_W * 0.5, 0.02, 1.98 + (COURT_HALF_L - 1.98) * 0.5);
      } else {
        px = THREE.MathUtils.clamp(px, -COURT_HALF_W - 0.9, COURT_HALF_W + 0.9);
        pz = THREE.MathUtils.clamp(pz, 0.75, COURT_HALF_L + 0.9);
        zoneMesh.visible = false;
      }

      if (phase === 'serve_player') {
        sPos.set(px - 0.25, 1.24 + Math.sin(elapsed * 4.5) * 0.05, pz - 0.3);
        if (input.actionPressed || input.jumpQueued) {
          input.jumpQueued = false;
          const diagX = right ? -1.2 : 1.2;
          launchShuttle(true, diagX + mx * 0.9, 'serve');
        }
      } else if (phase === 'serve_ai') {
        aiServeTimer -= clampedDt;
        if (aiServeTimer <= 0) {
          launchShuttle(false, right ? 1.2 : -1.2, 'serve');
        }
      } else if (phase === 'pause') {
        pauseTimer -= clampedDt;
        if (pauseTimer <= 0) setupPoint();
      } else {
        // Active Shuttlecock Physics (aerodynamic drag + steep fall)
        const prevZ = sPos.z;
        sVel.x *= Math.exp(-SHUTTLE_DRAG * 0.55 * clampedDt);
        sVel.z *= Math.exp(-SHUTTLE_DRAG * 0.55 * clampedDt);
        sVel.y += SHUTTLE_GRAVITY * clampedDt;
        sPos.addScaledVector(sVel, clampedDt);

        let hitNet = false;
        if ((prevZ > 0 && sPos.z <= 0) || (prevZ < 0 && sPos.z >= 0)) {
          if (Math.abs(sPos.x) < COURT_HALF_W && sPos.y < NET_H - 0.05) {
            hitNet = true;
            awardPoint(lastHitter === 'player' ? 'ai' : 'player', lastHitter === 'player' ? 'NET FAULT' : 'NET! POINT YOU');
          }
        }

        if (!hitNet && sPos.y <= 0.08) {
          const isIn = Math.abs(sPos.x) <= SINGLES_HALF_W + 0.12 && Math.abs(sPos.z) <= COURT_HALF_L + 0.15;
          if (!isIn) {
            awardPoint(lastHitter === 'player' ? 'ai' : 'player', lastHitter === 'player' ? 'OUT' : 'OUT! POINT YOU');
          } else {
            awardPoint(sPos.z > 0 ? 'ai' : 'player', sPos.z > 0 ? 'POINT OPPONENT' : 'POINT YOU! 🏸');
          }
        }

        if (phase === 'rally') {
          const distP = Math.hypot(sPos.x - px, sPos.z - pz);
          const clearBtn = input.actionPressed || input.jumpQueued;
          const smashBtn = input.secondaryPressed;
          const dropBtn = input.tertiaryPressed;
          const netBtn = input.quaternaryPressed;
          if (clearBtn) input.jumpQueued = false;

          if (clearBtn || smashBtn || dropBtn || netBtn) {
            if (lastHitter === 'ai' && distP < 2.25 && sPos.y < 3.6) {
              const aimX = mx !== 0 ? mx * 2.2 : -ax * 0.85;
              const type = smashBtn ? 'smash' : dropBtn ? 'drop' : netBtn ? 'net' : 'clear';
              launchShuttle(true, aimX, type);
              if (type === 'smash') setCallout('JUMP SMASH!', 'gold', 0.8);
              if (type === 'drop') setCallout('TIGHT DROP!', 'sky', 0.8);
              if (type === 'net') setCallout('NET SHOT!', 'green', 0.8);
            } else {
              pSwing = 0.22;
              nexusAudio.playRacketHit(0.2);
            }
          }

          // AI movement & shot choice
          const aiSpeed = difficulty === 'champion' ? 5.9 : difficulty === 'rookie' ? 3.5 : 4.7;
          const targetAiX = lastHitter === 'player' ? sPos.x : 0;
          const dx = targetAiX - ax;
          if (Math.abs(dx) > 0.1) ax += Math.sign(dx) * Math.min(Math.abs(dx), aiSpeed * clampedDt);
          az = THREE.MathUtils.damp(az, lastHitter === 'player' ? THREE.MathUtils.clamp(sPos.z - 0.3, -6.2, -1.8) : -4.2, 5, clampedDt);

          if (lastHitter === 'player' && sPos.z < -0.5) {
            const distA = Math.hypot(sPos.x - ax, sPos.z - az);
            if (distA < 1.55 && sPos.y < 3.1 && sVel.z < 0) {
              const errChance = difficulty === 'rookie' ? 0.3 : difficulty === 'champion' ? 0.08 : 0.18;
              const aimX = Math.random() < errChance ? (Math.random() > 0.5 ? 3.3 : -3.3) : (Math.random() - 0.5) * 4.4;
              launchShuttle(false, aimX, Math.random() < 0.35 ? 'drop' : 'clear');
            }
          }
        }
      }

      // Update articulated poses
      const pStride = mag > 0.1 ? Math.sin(elapsed * 15) * 0.5 : 0;
      player.leftHip.rotation.x = pStride;
      player.rightHip.rotation.x = -pStride;
      if (pSwing > 0) {
        pSwing = Math.max(0, pSwing - clampedDt);
        player.rightShoulder.rotation.x = -2.2 + (1 - pSwing / 0.26) * 2.4;
      } else {
        player.rightShoulder.rotation.x = THREE.MathUtils.damp(player.rightShoulder.rotation.x, -0.45, 10, clampedDt);
      }
      if (aSwing > 0) {
        aSwing = Math.max(0, aSwing - clampedDt);
        ai.rightShoulder.rotation.x = -2.2 + (1 - aSwing / 0.26) * 2.4;
      } else {
        ai.rightShoulder.rotation.x = THREE.MathUtils.damp(ai.rightShoulder.rotation.x, -0.45, 10, clampedDt);
      }
      player.root.position.set(px, 0, pz);
      ai.root.position.set(ax, 0, az);

      // Orient shuttlecock cork nose along velocity vector
      shuttleGroup.position.copy(sPos);
      if (sVel.lengthSq() > 0.1) {
        shuttleGroup.lookAt(sPos.clone().add(sVel));
        shuttleGroup.rotateX(Math.PI / 2);
      }
      shuttleShadow.position.set(sPos.x, 0.025, sPos.z);

      camera.position.x = THREE.MathUtils.damp(camera.position.x, px * 0.35, 5, clampedDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 4.9, 5, clampedDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, 12.2, 5, clampedDt);
      camera.lookAt(sPos.x * 0.15, 0.9, -1.0);

      const buttons: SportButtonDef[] =
        phase === 'serve_player'
          ? [{ id: 'primary', label: 'SERVE', subLabel: right ? 'Right Box' : 'Left Box', hotkey: 'Space', tone: 'amber' }]
          : [
              { id: 'primary', label: 'CLEAR', subLabel: 'High Deep', hotkey: 'Space', tone: 'emerald' },
              { id: 'secondary', label: 'SMASH', subLabel: 'Spike', hotkey: 'E', tone: 'rose' },
              { id: 'tertiary', label: 'DROP', subLabel: 'Soft', hotkey: 'F', tone: 'sky' },
              { id: 'quaternary', label: 'NET', subLabel: 'Tight', hotkey: 'C', tone: 'amber' },
            ];

      return {
        sport: 'badminton',
        primaryLabel: 'YOU',
        primaryScore: String(playerScore),
        secondaryLabel: 'OPP',
        secondaryScore: String(aiScore),
        metaLabel: 'FIRST TO 21',
        metaValue: `R${rallyCount}`,
        statusTag: phase === 'serve_player' ? `Serve inside blue ${right ? 'Right' : 'Left'} box` : '21-pt official rally scoring',
        callout,
        calloutTone,
        actionLabel: phase === 'serve_player' ? 'SERVE' : 'CLEAR',
        buttons,
        hint: 'Move: WASD / Stick  •  CLEAR: Space  •  SMASH: E  •  DROP: F  •  NET: C',
        powerCharge: null,
        sweetSpot: null,
        streak: rallyCount,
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
