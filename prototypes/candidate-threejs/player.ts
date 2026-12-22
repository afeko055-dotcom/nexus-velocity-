import * as THREE from 'three';
import { AabbCollider, InputState } from './types';

export interface KaiPlayerController {
  root: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  grounded: boolean;
  sprinting: boolean;
  collidingWith: string | null;
  update: (dt: number, input: InputState, cameraYaw: number, colliders: AabbCollider[]) => void;
  reset: () => void;
  dispose: () => void;
}

const PLAYER_RADIUS = 0.42;
const PLAYER_HEIGHT = 1.85;
const MOVE_SPEED = 7.4;
const SPRINT_MULTIPLIER = 1.45;
const JUMP_IMPULSE = 9.6;
const GRAVITY = -24.0;
const SPAWN_POS = new THREE.Vector3(0, 0, 8);

const _moveDir = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();

function createCoreUnderglowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(34, 211, 238, 0.45)');
  grad.addColorStop(0.5, 'rgba(6, 182, 212, 0.16)');
  grad.addColorStop(1, 'rgba(6, 182, 212, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
  sAddZero(grad);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function sAddZero(grad: CanvasGradient) {
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
}

export function createKaiPlayer(): KaiPlayerController {
  const root = new THREE.Group();
  const actorVisual = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  actorVisual.add(bodyTiltGroup);
  root.add(actorVisual);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Grounded Los Santos street-protagonist PBR palette (distinct roughness & metalness contrast)
  const jacketMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b4d3f, // Olive tactical bomber jacket
    roughness: 0.78,
    metalness: 0.05,
    sheen: 0.45,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xd6cbb8),
  });
  const trouserMat = new THREE.MeshStandardMaterial({
    color: 0x1e2530, // Dark denim cargo trousers
    roughness: 0.88,
    metalness: 0.02,
  });
  const armorMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0, // Brushed silver-white trim & sneaker accents
    roughness: 0.32,
    metalness: 0.55,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x26262a, // Matte leather belt & pack shell
    roughness: 0.62,
    metalness: 0.18,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xcf9b78,
    roughness: 0.64,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1c1714,
    roughness: 0.68,
    metalness: 0.08,
  });
  const coreGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.75,
    roughness: 0.16,
    metalness: 0.8,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x181c24, // Classic sleek tinted sunglasses
    roughness: 0.06,
    metalness: 0.85,
    clearcoat: 1.0,
  });
  const trimCoralMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xb45309,
    emissiveIntensity: 0.35,
    roughness: 0.32,
    metalness: 0.5,
  });
  materials.push(
    jacketMat,
    trouserMat,
    armorMat,
    carbonMat,
    skinMat,
    hairMat,
    coreGlowMat,
    visorMat,
    trimCoralMat,
  );

  // --- LEGS & ARMORED BOOTS (articulated hip + shin silhouette) ---
  const thighGeo = new THREE.CapsuleGeometry(0.095, 0.26, 6, 12);
  const shinGeo = new THREE.CapsuleGeometry(0.082, 0.26, 6, 12);
  const kneePadGeo = new THREE.BoxGeometry(0.14, 0.12, 0.12);
  const bootUpperGeo = new THREE.BoxGeometry(0.19, 0.16, 0.28);
  const bootSoleGeo = new THREE.BoxGeometry(0.2, 0.045, 0.31);
  geometries.push(thighGeo, shinGeo, kneePadGeo, bootUpperGeo, bootSoleGeo);

  const buildLeg = (xOffset: number) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(xOffset, 0.84, 0);

    const thigh = new THREE.Mesh(thighGeo, trouserMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.4, 0);

    const shin = new THREE.Mesh(shinGeo, trouserMat);
    shin.position.y = -0.2;
    shin.castShadow = true;

    const kneePad = new THREE.Mesh(kneePadGeo, armorMat);
    kneePad.position.set(0, 0.02, 0.07);

    const bootUpper = new THREE.Mesh(bootUpperGeo, carbonMat);
    bootUpper.position.set(0, -0.34, 0.04);
    bootUpper.castShadow = true;

    const bootSole = new THREE.Mesh(bootSoleGeo, coreGlowMat);
    bootSole.position.set(0, -0.42, 0.045);

    kneePivot.add(shin, kneePad, bootUpper, bootSole);
    hipPivot.add(thigh, kneePivot);
    return { hipPivot, kneePivot };
  };

  const leftLeg = buildLeg(-0.155);
  const rightLeg = buildLeg(0.155);

  // --- UPPER BODY (torso pivot allows breathing & twist) ---
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.86, 0);

  // Beveled extruded jacket torso profile
  const torsoShape = new THREE.Shape();
  torsoShape.moveTo(-0.22, 0);
  torsoShape.lineTo(0.22, 0);
  torsoShape.lineTo(0.27, 0.54);
  torsoShape.lineTo(0.14, 0.62);
  torsoShape.lineTo(-0.14, 0.62);
  torsoShape.lineTo(-0.27, 0.54);
  torsoShape.closePath();
  const torsoGeo = new THREE.ExtrudeGeometry(torsoShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  torsoGeo.translate(0, 0, -0.12);
  geometries.push(torsoGeo);

  const torsoMesh = new THREE.Mesh(torsoGeo, jacketMat);
  torsoMesh.castShadow = true;

  // Sculpted chest harness + collar + belt
  const chestPlateGeo = new THREE.BoxGeometry(0.42, 0.24, 0.31);
  const collarGeo = new THREE.CylinderGeometry(0.17, 0.19, 0.13, 12, 1, true, Math.PI * 0.65, Math.PI * 1.7);
  const beltGeo = new THREE.BoxGeometry(0.49, 0.09, 0.31);
  const buckleGeo = new THREE.BoxGeometry(0.12, 0.075, 0.05);
  const shoulderGeo = new THREE.CapsuleGeometry(0.085, 0.12, 4, 10);
  geometries.push(chestPlateGeo, collarGeo, beltGeo, buckleGeo, shoulderGeo);

  const chestPlate = new THREE.Mesh(chestPlateGeo, armorMat);
  chestPlate.position.set(0, 0.42, 0.02);
  chestPlate.castShadow = true;

  const collarMat = jacketMat.clone();
  collarMat.side = THREE.DoubleSide;
  materials.push(collarMat);
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.position.set(0, 0.61, -0.02);

  const belt = new THREE.Mesh(beltGeo, carbonMat);
  belt.position.set(0, 0.05, 0);
  const buckle = new THREE.Mesh(buckleGeo, visorMat);
  buckle.position.set(0, 0.05, 0.16);

  const leftPauldron = new THREE.Mesh(shoulderGeo, armorMat);
  leftPauldron.rotation.z = Math.PI / 2.4;
  leftPauldron.position.set(-0.32, 0.56, 0);
  const rightPauldron = new THREE.Mesh(shoulderGeo, armorMat);
  rightPauldron.rotation.z = -Math.PI / 2.4;
  rightPauldron.position.set(0.32, 0.56, 0);

  // --- EXPERIMENTAL VELOCITY CORE BACKPACK ---
  const packHousingGeo = new THREE.BoxGeometry(0.28, 0.38, 0.15);
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.14, 0.06);
  finShape.lineTo(0.08, 0.26);
  finShape.lineTo(0, 0.22);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 1,
  });
  const coreOuterRingGeo = new THREE.TorusGeometry(0.125, 0.022, 8, 24);
  const coreInnerRingGeo = new THREE.TorusGeometry(0.075, 0.016, 8, 20);
  const coreOrbGeo = new THREE.OctahedronGeometry(0.048, 0);
  geometries.push(packHousingGeo, finGeo, coreOuterRingGeo, coreInnerRingGeo, coreOrbGeo);

  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.36, -0.2);

  const packHousing = new THREE.Mesh(packHousingGeo, carbonMat);
  packHousing.castShadow = true;

  const leftFin = new THREE.Mesh(finGeo, armorMat);
  leftFin.position.set(-0.12, 0.05, -0.02);
  leftFin.rotation.y = Math.PI + 0.35;
  const rightFin = new THREE.Mesh(finGeo, armorMat);
  rightFin.position.set(0.12, 0.05, -0.02);
  rightFin.rotation.y = -0.35;

  const coreOuterRing = new THREE.Mesh(coreOuterRingGeo, coreGlowMat);
  coreOuterRing.position.set(0, 0.02, -0.095);
  const coreInnerRing = new THREE.Mesh(coreInnerRingGeo, trimCoralMat);
  coreInnerRing.position.set(0, 0.02, -0.105);
  const coreOrb = new THREE.Mesh(coreOrbGeo, coreGlowMat);
  coreOrb.position.set(0, 0.02, -0.1);

  packGroup.add(packHousing, leftFin, rightFin, coreOuterRing, coreInnerRing, coreOrb);

  // --- ARTICULATED ARMS WITH WRIST HOLO-BAND ---
  const upperArmGeo = new THREE.CapsuleGeometry(0.068, 0.19, 4, 10);
  const gauntletGeo = new THREE.CylinderGeometry(0.065, 0.055, 0.24, 10);
  const wristBandGeo = new THREE.TorusGeometry(0.064, 0.012, 6, 16);
  const handGeo = new THREE.SphereGeometry(0.058, 10, 8);
  geometries.push(upperArmGeo, gauntletGeo, wristBandGeo, handGeo);

  const buildArm = (xOffset: number, withHoloWrist: boolean) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 0.54, 0);

    const upperArm = new THREE.Mesh(upperArmGeo, jacketMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;

    const forearm = new THREE.Mesh(gauntletGeo, armorMat);
    forearm.position.set(0, -0.38, 0.02);
    forearm.castShadow = true;

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(0, -0.52, 0.03);

    armPivot.add(upperArm, forearm, hand);
    if (withHoloWrist) {
      const band = new THREE.Mesh(wristBandGeo, coreGlowMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, -0.44, 0.02);
      armPivot.add(band);
    }
    return armPivot;
  };

  const leftArmPivot = buildArm(-0.34, true);
  const rightArmPivot = buildArm(0.34, false);

  // --- SCULPTED HEAD, ANIME-FUTURISTIC HAIR & CURVED CYBER VISOR ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.78, 0.01);

  const neckGeo = new THREE.CylinderGeometry(0.068, 0.08, 0.1, 10);
  const headGeo = new THREE.SphereGeometry(0.155, 16, 14);
  const hairCrownGeo = new THREE.SphereGeometry(0.166, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const hairSpikeGeo = new THREE.ConeGeometry(0.065, 0.22, 5);
  const crestGeo = new THREE.BoxGeometry(0.045, 0.04, 0.24);
  const visorArcGeo = new THREE.CylinderGeometry(0.162, 0.162, 0.075, 16, 1, true, -Math.PI * 0.34, Math.PI * 0.68);
  geometries.push(neckGeo, headGeo, hairCrownGeo, hairSpikeGeo, crestGeo, visorArcGeo);

  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.y = -0.12;

  const head = new THREE.Mesh(headGeo, skinMat);
  head.scale.set(0.95, 1.06, 0.98);
  head.castShadow = true;

  const hairCrown = new THREE.Mesh(hairCrownGeo, hairMat);
  hairCrown.position.set(0, 0.025, -0.02);
  hairCrown.rotation.x = -0.25;
  hairCrown.castShadow = true;

  // Stylized swept spikes
  const spikeSpecs: Array<[number, number, number, number, number, number]> = [
    [0, 0.14, 0.1, 1.05, 0, 0],
    [-0.09, 0.12, 0.07, 0.95, 0.4, 0.35],
    [0.09, 0.12, 0.07, 0.95, -0.4, -0.35],
    [0, 0.12, -0.13, -1.1, 0, 0],
    [-0.08, 0.07, -0.14, -1.25, -0.35, 0.2],
    [0.08, 0.07, -0.14, -1.25, 0.35, -0.2],
  ];
  for (const [sx, sy, sz, rx, ry, rz] of spikeSpecs) {
    const spike = new THREE.Mesh(hairSpikeGeo, hairMat);
    spike.position.set(sx, sy, sz);
    spike.rotation.set(rx, ry, rz);
    spike.castShadow = true;
    headGroup.add(spike);
  }

  const crest = new THREE.Mesh(crestGeo, coreGlowMat);
  crest.position.set(0, 0.185, -0.02);

  const visorMatDouble = visorMat.clone();
  visorMatDouble.side = THREE.DoubleSide;
  materials.push(visorMatDouble);
  const visor = new THREE.Mesh(visorArcGeo, visorMatDouble);
  visor.position.set(0, 0.02, 0.01);

  headGroup.add(neck, head, hairCrown, crest, visor);

  torsoPivot.add(
    torsoMesh,
    chestPlate,
    collar,
    belt,
    buckle,
    leftPauldron,
    rightPauldron,
    packGroup,
    leftArmPivot,
    rightArmPivot,
    headGroup,
  );

  bodyTiltGroup.add(leftLeg.hipPivot, rightLeg.hipPivot, torsoPivot);

  // Grounded contact shadow + subtle cyan Velocity Core underglow
  const shadowTex = createContactShadowTexture();
  const underglowTex = createCoreUnderglowTexture();
  const shadowGeo = new THREE.PlaneGeometry(1.5, 1.5);
  const underglowGeo = new THREE.PlaneGeometry(2.1, 2.1);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.78,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const underglowMat = new THREE.MeshBasicMaterial({
    map: underglowTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.65,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.04;

  const coreUnderglow = new THREE.Mesh(underglowGeo, underglowMat);
  coreUnderglow.rotation.x = -Math.PI / 2;
  coreUnderglow.position.y = 0.045;

  root.add(contactShadow, coreUnderglow);
  geometries.push(shadowGeo, underglowGeo);
  materials.push(shadowMat, underglowMat);

  const position = SPAWN_POS.clone();
  const velocity = new THREE.Vector3();
  let grounded = true;
  let wasGrounded = true;
  let sprinting = false;
  let walkCycle = 0;
  let idleTime = 0;
  let landSquash = 0;
  let collidingWith: string | null = null;
  let facingYaw = Math.PI;

  root.position.copy(position);
  actorVisual.rotation.y = facingYaw;

  function overlapsXZ(px: number, pz: number, c: AabbCollider): boolean {
    return (
      px + PLAYER_RADIUS > c.minX &&
      px - PLAYER_RADIUS < c.maxX &&
      pz + PLAYER_RADIUS > c.minZ &&
      pz - PLAYER_RADIUS < c.maxZ
    );
  }

  function resolveHorizontal(nx: number, nz: number, py: number, colliders: AabbCollider[]) {
    let rx = nx;
    let rz = nz;
    let hitId: string | null = null;

    for (const c of colliders) {
      if (py >= c.maxY - 0.05 || py + PLAYER_HEIGHT <= c.minY) continue;
      if (overlapsXZ(rx, position.z, c)) {
        if (position.x <= c.minX) rx = c.minX - PLAYER_RADIUS;
        else if (position.x >= c.maxX) rx = c.maxX + PLAYER_RADIUS;
        hitId = c.id;
      }
    }

    for (const c of colliders) {
      if (py >= c.maxY - 0.05 || py + PLAYER_HEIGHT <= c.minY) continue;
      if (overlapsXZ(rx, rz, c)) {
        if (position.z <= c.minZ) rz = c.minZ - PLAYER_RADIUS;
        else if (position.z >= c.maxZ) rz = c.maxZ + PLAYER_RADIUS;
        hitId = c.id;
      }
    }

    return { rx, rz, hitId };
  }

  return {
    root,
    position,
    velocity,
    get grounded() {
      return grounded;
    },
    get sprinting() {
      return sprinting;
    },
    get collidingWith() {
      return collidingWith;
    },
    update(dt: number, input: InputState, cameraYaw: number, colliders: AabbCollider[]) {
      const clampedDt = Math.min(dt, 0.05);
      idleTime += clampedDt;

      let moveX = input.joystickX;
      let moveZ = input.joystickY;
      if (input.keys['KeyW'] || input.keys['ArrowUp']) moveZ -= 1;
      if (input.keys['KeyS'] || input.keys['ArrowDown']) moveZ += 1;
      if (input.keys['KeyA'] || input.keys['ArrowLeft']) moveX -= 1;
      if (input.keys['KeyD'] || input.keys['ArrowRight']) moveX += 1;

      const mag = Math.hypot(moveX, moveZ);
      if (mag > 1) {
        moveX /= mag;
        moveZ /= mag;
      }

      _forward.set(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
      _right.set(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
      _moveDir.set(0, 0, 0).addScaledVector(_forward, -moveZ).addScaledVector(_right, moveX);

      sprinting = Boolean(input.keys['ShiftLeft'] || input.keys['ShiftRight']);
      const targetSpeed = MOVE_SPEED * (sprinting ? SPRINT_MULTIPLIER : 1);

      if (_moveDir.lengthSq() > 0.001) {
        _moveDir.normalize();
        const targetVx = _moveDir.x * targetSpeed;
        const targetVz = _moveDir.z * targetSpeed;
        velocity.x = THREE.MathUtils.damp(velocity.x, targetVx, 14, clampedDt);
        velocity.z = THREE.MathUtils.damp(velocity.z, targetVz, 14, clampedDt);

        const targetFacing = Math.atan2(_moveDir.x, _moveDir.z);
        let diff = targetFacing - facingYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        facingYaw += diff * Math.min(1, clampedDt * 12);
      } else {
        velocity.x = THREE.MathUtils.damp(velocity.x, 0, 14, clampedDt);
        velocity.z = THREE.MathUtils.damp(velocity.z, 0, 14, clampedDt);
      }

      if (input.jumpQueued) {
        input.jumpQueued = false;
        if (grounded) {
          velocity.y = JUMP_IMPULSE;
          grounded = false;
        }
      }

      velocity.y += GRAVITY * clampedDt;

      const nextX = position.x + velocity.x * clampedDt;
      const nextZ = position.z + velocity.z * clampedDt;
      const horiz = resolveHorizontal(nextX, nextZ, position.y, colliders);
      position.x = horiz.rx;
      position.z = horiz.rz;
      collidingWith = horiz.hitId;

      const prevY = position.y;
      let nextY = position.y + velocity.y * clampedDt;
      let supportHeight = 0;

      for (const c of colliders) {
        if (!c.walkableTop) continue;
        if (overlapsXZ(position.x, position.z, c)) {
          if (prevY >= c.maxY - 0.12 && nextY <= c.maxY && velocity.y <= 0) {
            supportHeight = Math.max(supportHeight, c.maxY);
          }
        }
      }

      wasGrounded = grounded;
      if (nextY <= supportHeight) {
        nextY = supportHeight;
        velocity.y = 0;
        grounded = true;
        if (!wasGrounded) {
          landSquash = 1.0;
        }
      } else {
        grounded = false;
      }

      position.y = nextY;
      root.position.copy(position);
      actorVisual.rotation.y = facingYaw;

      landSquash = THREE.MathUtils.damp(landSquash, 0, 14, clampedDt);

      // Ground shadows follow underlying support
      const groundDeltaY = Math.max(0.04, supportHeight - position.y + 0.04);
      contactShadow.position.y = groundDeltaY;
      coreUnderglow.position.y = groundDeltaY + 0.004;
      const heightAboveSupport = Math.max(0, position.y - supportHeight);
      shadowMat.opacity = THREE.MathUtils.clamp(0.78 - heightAboveSupport * 0.16, 0.14, 0.78);
      underglowMat.opacity = THREE.MathUtils.clamp(
        (sprinting ? 0.28 : 0.12) - heightAboveSupport * 0.08,
        0.04,
        0.32,
      );

      // Expressive skeletal-style procedural kinematics
      const planarSpeed = Math.hypot(velocity.x, velocity.z);
      if (grounded && planarSpeed > 0.35) {
        const speedNorm = THREE.MathUtils.clamp(planarSpeed / (MOVE_SPEED * SPRINT_MULTIPLIER), 0, 1);
        walkCycle += clampedDt * planarSpeed * 1.85;
        const swing = Math.sin(walkCycle) * (0.58 + speedNorm * 0.28);

        leftLeg.hipPivot.rotation.x = swing;
        rightLeg.hipPivot.rotation.x = -swing;
        leftLeg.kneePivot.rotation.x = Math.max(0, -Math.cos(walkCycle) * 0.65);
        rightLeg.kneePivot.rotation.x = Math.max(0, Math.cos(walkCycle) * 0.65);

        leftArmPivot.rotation.x = -swing * 0.85;
        rightArmPivot.rotation.x = swing * 0.85;
        leftArmPivot.rotation.z = 0.08;
        rightArmPivot.rotation.z = -0.08;

        // Dynamic forward lean & vertical stride bounce
        bodyTiltGroup.rotation.x = THREE.MathUtils.damp(bodyTiltGroup.rotation.x, 0.08 + speedNorm * 0.14, 10, clampedDt);
        torsoPivot.rotation.y = Math.cos(walkCycle) * 0.09;
        torsoPivot.position.y = 0.86 + Math.abs(Math.sin(walkCycle)) * 0.045 - landSquash * 0.12;
      } else if (!grounded) {
        const airRise = THREE.MathUtils.clamp(velocity.y / JUMP_IMPULSE, -1, 1);
        leftLeg.hipPivot.rotation.x = -0.45 + airRise * 0.15;
        rightLeg.hipPivot.rotation.x = 0.32;
        leftLeg.kneePivot.rotation.x = 0.7;
        rightLeg.kneePivot.rotation.x = 0.25;
        leftArmPivot.rotation.x = -0.75;
        rightArmPivot.rotation.x = -0.55;
        leftArmPivot.rotation.z = 0.24;
        rightArmPivot.rotation.z = -0.24;
        bodyTiltGroup.rotation.x = THREE.MathUtils.damp(bodyTiltGroup.rotation.x, -airRise * 0.1, 8, clampedDt);
        torsoPivot.rotation.y = THREE.MathUtils.damp(torsoPivot.rotation.y, 0, 10, clampedDt);
      } else {
        // Subtle athletic idle breathing
        leftLeg.hipPivot.rotation.x = THREE.MathUtils.damp(leftLeg.hipPivot.rotation.x, 0, 12, clampedDt);
        rightLeg.hipPivot.rotation.x = THREE.MathUtils.damp(rightLeg.hipPivot.rotation.x, 0, 12, clampedDt);
        leftLeg.kneePivot.rotation.x = THREE.MathUtils.damp(leftLeg.kneePivot.rotation.x, 0, 12, clampedDt);
        rightLeg.kneePivot.rotation.x = THREE.MathUtils.damp(rightLeg.kneePivot.rotation.x, 0, 12, clampedDt);
        leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, Math.sin(idleTime * 2) * 0.03, 10, clampedDt);
        rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, -Math.sin(idleTime * 2) * 0.03, 10, clampedDt);
        leftArmPivot.rotation.z = THREE.MathUtils.damp(leftArmPivot.rotation.z, 0.06, 10, clampedDt);
        rightArmPivot.rotation.z = THREE.MathUtils.damp(rightArmPivot.rotation.z, -0.06, 10, clampedDt);
        bodyTiltGroup.rotation.x = THREE.MathUtils.damp(bodyTiltGroup.rotation.x, 0, 10, clampedDt);
        torsoPivot.rotation.y = THREE.MathUtils.damp(torsoPivot.rotation.y, 0, 10, clampedDt);
        torsoPivot.position.y = 0.86 + Math.sin(idleTime * 2.4) * 0.014 - landSquash * 0.14;
      }

      // Experimental Velocity Core gyroscopic spin & intensity pulse
      const spinMult = !grounded ? 5.5 : sprinting ? 4.2 : 1.6 + planarSpeed * 0.25;
      coreOuterRing.rotation.z += clampedDt * spinMult;
      coreInnerRing.rotation.z -= clampedDt * spinMult * 1.6;
      coreOrb.rotation.y += clampedDt * spinMult * 1.3;
      coreGlowMat.emissiveIntensity = sprinting || !grounded ? 2.3 : 1.6 + Math.sin(idleTime * 3.5) * 0.2;
    },
    reset() {
      position.copy(SPAWN_POS);
      velocity.set(0, 0, 0);
      grounded = true;
      wasGrounded = true;
      sprinting = false;
      collidingWith = null;
      facingYaw = Math.PI;
      walkCycle = 0;
      landSquash = 0;
      bodyTiltGroup.rotation.set(0, 0, 0);
      torsoPivot.position.y = 0.86;
      torsoPivot.rotation.set(0, 0, 0);
      root.position.copy(position);
      actorVisual.rotation.y = facingYaw;
    },
    dispose() {
      shadowTex.dispose();
      underglowTex.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
