import * as THREE from 'three';

export interface SharedTeamResources {
  torsoGeo: THREE.BoxGeometry;
  chestGeo: THREE.CylinderGeometry;
  headGeo: THREE.SphereGeometry;
  hairGeo: THREE.SphereGeometry;
  limbUpperGeo: THREE.CylinderGeometry;
  limbLowerGeo: THREE.CylinderGeometry;
  shoeGeo: THREE.BoxGeometry;
  shortsGeo: THREE.BoxGeometry;
  ringGeo: THREE.RingGeometry;
  shadowGeo: THREE.PlaneGeometry;
  skinMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  sockMat: THREE.MeshStandardMaterial;
  shoeMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  activeRingMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createSharedTeamResources(contactShadowMap: THREE.Texture): SharedTeamResources {
  const torsoGeo = new THREE.BoxGeometry(0.46, 0.56, 0.25);
  const chestGeo = new THREE.CylinderGeometry(0.24, 0.2, 0.58, 8);
  const headGeo = new THREE.SphereGeometry(0.145, 10, 8);
  const hairGeo = new THREE.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const limbUpperGeo = new THREE.CylinderGeometry(0.068, 0.056, 0.42, 6);
  const limbLowerGeo = new THREE.CylinderGeometry(0.054, 0.044, 0.42, 6);
  const shoeGeo = new THREE.BoxGeometry(0.11, 0.08, 0.22);
  const shortsGeo = new THREE.BoxGeometry(0.42, 0.24, 0.24);
  const ringGeo = new THREE.RingGeometry(0.48, 0.62, 20);
  const shadowGeo = new THREE.PlaneGeometry(0.92, 0.92);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xcf9670, roughness: 0.72, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1b1512, roughness: 0.85, metalness: 0.02 });
  const sockMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45, metalness: 0.12 });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
  });
  const activeRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
  });

  return {
    torsoGeo,
    chestGeo,
    headGeo,
    hairGeo,
    limbUpperGeo,
    limbLowerGeo,
    shoeGeo,
    shortsGeo,
    ringGeo,
    shadowGeo,
    skinMat,
    hairMat,
    sockMat,
    shoeMat,
    shadowMat,
    activeRingMat,
    dispose() {
      torsoGeo.dispose();
      chestGeo.dispose();
      headGeo.dispose();
      hairGeo.dispose();
      limbUpperGeo.dispose();
      limbLowerGeo.dispose();
      shoeGeo.dispose();
      shortsGeo.dispose();
      ringGeo.dispose();
      shadowGeo.dispose();
      skinMat.dispose();
      hairMat.dispose();
      sockMat.dispose();
      shoeMat.dispose();
      shadowMat.dispose();
      activeRingMat.dispose();
    },
  };
}

export interface TeamPlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  ring: THREE.Mesh;
  jerseyMat: THREE.MeshStandardMaterial;
  shortsMat: THREE.MeshStandardMaterial;
  animPhase: number;
  strideAmp: number;
  kickTimer: number;
}

export function createTeamPlayerRig(
  res: SharedTeamResources,
  jerseyMat: THREE.MeshStandardMaterial,
  shortsMat: THREE.MeshStandardMaterial,
  skinMat: THREE.MeshStandardMaterial,
  heightScale = 1.0,
): TeamPlayerRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(heightScale);
  root.add(body);

  // Contact shadow
  const shadow = new THREE.Mesh(res.shadowGeo, res.shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Active player selection ring
  const ring = new THREE.Mesh(res.ringGeo, res.activeRingMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.035;
  ring.visible = false;
  root.add(ring);

  // Torso (jersey)
  const torso = new THREE.Mesh(res.torsoGeo, jerseyMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  body.add(torso);

  // Shorts
  const shorts = new THREE.Mesh(res.shortsGeo, shortsMat);
  shorts.position.y = 0.84;
  body.add(shorts);

  // Head + Hair cap
  const head = new THREE.Mesh(res.headGeo, skinMat);
  head.position.y = 1.62;
  head.castShadow = true;
  body.add(head);

  const hair = new THREE.Mesh(res.hairGeo, res.hairMat);
  hair.position.y = 1.65;
  hair.rotation.x = -0.18;
  body.add(hair);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.29, 1.4, 0);
  const lArmMesh = new THREE.Mesh(res.limbUpperGeo, jerseyMat);
  lArmMesh.position.y = -0.18;
  const lFore = new THREE.Mesh(res.limbLowerGeo, skinMat);
  lFore.position.y = -0.45;
  leftArm.add(lArmMesh, lFore);
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.29, 1.4, 0);
  const rArmMesh = new THREE.Mesh(res.limbUpperGeo, jerseyMat);
  rArmMesh.position.y = -0.18;
  const rFore = new THREE.Mesh(res.limbLowerGeo, skinMat);
  rFore.position.y = -0.45;
  rightArm.add(rArmMesh, rFore);
  body.add(rightArm);

  // Legs + Shoes
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.115, 0.78, 0);
  const lThigh = new THREE.Mesh(res.limbUpperGeo, skinMat);
  lThigh.position.y = -0.2;
  const lCalf = new THREE.Mesh(res.limbLowerGeo, res.sockMat);
  lCalf.position.y = -0.54;
  const lShoe = new THREE.Mesh(res.shoeGeo, res.shoeMat);
  lShoe.position.set(0, -0.74, 0.05);
  leftLeg.add(lThigh, lCalf, lShoe);
  body.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.115, 0.78, 0);
  const rThigh = new THREE.Mesh(res.limbUpperGeo, skinMat);
  rThigh.position.y = -0.2;
  const rCalf = new THREE.Mesh(res.limbLowerGeo, res.sockMat);
  rCalf.position.y = -0.54;
  const rShoe = new THREE.Mesh(res.shoeGeo, res.shoeMat);
  rShoe.position.set(0, -0.74, 0.05);
  rightLeg.add(rThigh, rCalf, rShoe);
  body.add(rightLeg);

  return {
    root,
    body,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    ring,
    jerseyMat,
    shortsMat,
    animPhase: Math.random() * Math.PI * 2,
    strideAmp: 0,
    kickTimer: 0,
  };
}

export function animateTeamPlayer(
  rig: TeamPlayerRig,
  speed: number,
  dt: number,
  armRaise = 0,
): void {
  const targetAmp = Math.min(0.75, speed * 0.095);
  rig.strideAmp = THREE.MathUtils.damp(rig.strideAmp, targetAmp, 10, dt);
  if (speed > 0.25) {
    rig.animPhase += dt * (4.8 + speed * 1.15);
  }
  const swing = Math.sin(rig.animPhase) * rig.strideAmp;

  if (rig.kickTimer > 0) {
    rig.kickTimer = Math.max(0, rig.kickTimer - dt);
    const p = 1 - rig.kickTimer / 0.28;
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -1.15 * Math.sin(p * Math.PI), 22, dt);
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0.22, 14, dt);
  } else {
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, swing, 14, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -swing, 14, dt);
  }

  if (armRaise > 0.05) {
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -armRaise, 12, dt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -armRaise, 12, dt);
  } else {
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -swing * 0.8, 12, dt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, swing * 0.8, 12, dt);
  }
}
