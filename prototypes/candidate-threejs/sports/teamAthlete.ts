import * as THREE from 'three';

function createRobloxFaceDecal(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  // Classic Roblox oval black eyes with crisp white highlight
  for (const ex of [92, 164]) {
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.ellipse(ex, 64, 11, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 3.5, 57, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cheerful classic Roblox curved smile
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(128, 86, 36, Math.PI * 0.16, Math.PI * 0.84);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface SharedTeamResources {
  torsoGeo: THREE.BoxGeometry;
  chestGeo: THREE.BoxGeometry;
  headGeo: THREE.LatheGeometry;
  neckGeo: THREE.CylinderGeometry;
  faceDecalGeo: THREE.CylinderGeometry;
  hairGeo: THREE.BoxGeometry;
  hairTuftGeo: THREE.BoxGeometry;
  limbUpperGeo: THREE.BoxGeometry;
  limbLowerGeo: THREE.BoxGeometry;
  legUpperGeo: THREE.BoxGeometry;
  legLowerGeo: THREE.BoxGeometry;
  shoeGeo: THREE.BoxGeometry;
  shortsGeo: THREE.BoxGeometry;
  ringGeo: THREE.RingGeometry;
  shadowGeo: THREE.PlaneGeometry;
  skinMat: THREE.MeshStandardMaterial;
  faceDecalMat: THREE.MeshStandardMaterial;
  faceDecalTex: THREE.CanvasTexture;
  hairMat: THREE.MeshStandardMaterial;
  sockMat: THREE.MeshStandardMaterial;
  shoeMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  activeRingMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createSharedTeamResources(contactShadowMap: THREE.Texture): SharedTeamResources {
  const torsoGeo = new THREE.BoxGeometry(0.56, 0.56, 0.30);
  const chestGeo = new THREE.BoxGeometry(0.58, 0.14, 0.31);
  // Iconic beveled Roblox cylindrical head
  const headPts = [
    new THREE.Vector2(0.0, -0.16),
    new THREE.Vector2(0.125, -0.16),
    new THREE.Vector2(0.168, -0.135),
    new THREE.Vector2(0.18, -0.095),
    new THREE.Vector2(0.18, 0.095),
    new THREE.Vector2(0.168, 0.135),
    new THREE.Vector2(0.125, 0.16),
    new THREE.Vector2(0.0, 0.16),
  ];
  const headGeo = new THREE.LatheGeometry(headPts, 18);
  const neckGeo = new THREE.CylinderGeometry(0.095, 0.105, 0.08, 12);
  const faceDecalGeo = new THREE.CylinderGeometry(0.184, 0.184, 0.24, 16, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
  const hairGeo = new THREE.BoxGeometry(0.39, 0.12, 0.39);
  const hairTuftGeo = new THREE.BoxGeometry(0.36, 0.08, 0.16);
  const limbUpperGeo = new THREE.BoxGeometry(0.25, 0.28, 0.25);
  const limbLowerGeo = new THREE.BoxGeometry(0.25, 0.34, 0.25);
  const legUpperGeo = new THREE.BoxGeometry(0.255, 0.28, 0.26);
  const legLowerGeo = new THREE.BoxGeometry(0.255, 0.28, 0.26);
  const shoeGeo = new THREE.BoxGeometry(0.26, 0.10, 0.31);
  const shortsGeo = new THREE.BoxGeometry(0.56, 0.20, 0.30);
  const ringGeo = new THREE.RingGeometry(0.48, 0.62, 20);
  const shadowGeo = new THREE.PlaneGeometry(0.96, 0.96);

  const faceDecalTex = createRobloxFaceDecal();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4c49c, roughness: 0.34, metalness: 0.04 });
  const faceDecalMat = new THREE.MeshStandardMaterial({
    map: faceDecalTex,
    transparent: true,
    alphaTest: 0.08,
    roughness: 0.32,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x261a14, roughness: 0.36, metalness: 0.06 });
  const sockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0.02 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.28, metalness: 0.08 });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.45,
  });
  const activeRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });

  return {
    torsoGeo,
    chestGeo,
    headGeo,
    neckGeo,
    faceDecalGeo,
    hairGeo,
    hairTuftGeo,
    limbUpperGeo,
    limbLowerGeo,
    legUpperGeo,
    legLowerGeo,
    shoeGeo,
    shortsGeo,
    ringGeo,
    shadowGeo,
    skinMat,
    faceDecalMat,
    faceDecalTex,
    hairMat,
    sockMat,
    shoeMat,
    shadowMat,
    activeRingMat,
    dispose() {
      torsoGeo.dispose();
      chestGeo.dispose();
      headGeo.dispose();
      neckGeo.dispose();
      faceDecalGeo.dispose();
      hairGeo.dispose();
      hairTuftGeo.dispose();
      limbUpperGeo.dispose();
      limbLowerGeo.dispose();
      legUpperGeo.dispose();
      legLowerGeo.dispose();
      shoeGeo.dispose();
      shortsGeo.dispose();
      ringGeo.dispose();
      shadowGeo.dispose();
      faceDecalTex.dispose();
      skinMat.dispose();
      faceDecalMat.dispose();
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
  // Give passed-in team kit & skin materials a crisp glossy Roblox toy-plastic finish
  if (jerseyMat.roughness > 0.38) jerseyMat.roughness = 0.36;
  if (shortsMat.roughness > 0.42) shortsMat.roughness = 0.38;
  if (skinMat.roughness > 0.36) skinMat.roughness = 0.32;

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

  // Blocky Roblox Torso (jersey)
  const torso = new THREE.Mesh(res.torsoGeo, jerseyMat);
  torso.position.y = 1.14;
  torso.castShadow = true;
  body.add(torso);

  // Blocky Shorts / Hips (flush underneath torso)
  const shorts = new THREE.Mesh(res.shortsGeo, shortsMat);
  shorts.position.y = 0.76;
  shorts.castShadow = true;
  body.add(shorts);

  // Neck stud + Iconic Beveled Cylinder Head + Smiling Decal + Blocky Hair
  const neck = new THREE.Mesh(res.neckGeo, skinMat);
  neck.position.y = 1.44;
  body.add(neck);

  const head = new THREE.Mesh(res.headGeo, skinMat);
  head.position.y = 1.61;
  head.castShadow = true;
  body.add(head);

  const faceDecal = new THREE.Mesh(res.faceDecalGeo, res.faceDecalMat);
  faceDecal.position.y = 1.60;
  body.add(faceDecal);

  const hair = new THREE.Mesh(res.hairGeo, res.hairMat);
  hair.position.set(0, 1.75, -0.01);
  hair.castShadow = true;
  body.add(hair);

  const hairTuft = new THREE.Mesh(res.hairTuftGeo, res.hairMat);
  hairTuft.position.set(0, 1.81, 0.09);
  body.add(hairTuft);

  // Blocky Arms (flush against side of 0.56-wide torso)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.405, 1.32, 0);
  const lArmMesh = new THREE.Mesh(res.limbUpperGeo, jerseyMat);
  lArmMesh.position.y = -0.06;
  lArmMesh.castShadow = true;
  const lFore = new THREE.Mesh(res.limbLowerGeo, skinMat);
  lFore.position.y = -0.37;
  lFore.castShadow = true;
  leftArm.add(lArmMesh, lFore);
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.405, 1.32, 0);
  const rArmMesh = new THREE.Mesh(res.limbUpperGeo, jerseyMat);
  rArmMesh.position.y = -0.06;
  rArmMesh.castShadow = true;
  const rFore = new THREE.Mesh(res.limbLowerGeo, skinMat);
  rFore.position.y = -0.37;
  rFore.castShadow = true;
  rightArm.add(rArmMesh, rFore);
  body.add(rightArm);

  // Blocky Legs + Chunky Shoes (flush bottom at y=0)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.66, 0);
  const lThigh = new THREE.Mesh(res.legUpperGeo, skinMat);
  lThigh.position.y = -0.14;
  lThigh.castShadow = true;
  const lCalf = new THREE.Mesh(res.legLowerGeo, res.sockMat);
  lCalf.position.y = -0.42;
  lCalf.castShadow = true;
  const lShoe = new THREE.Mesh(res.shoeGeo, res.shoeMat);
  lShoe.position.set(0, -0.61, 0.025);
  lShoe.castShadow = true;
  leftLeg.add(lThigh, lCalf, lShoe);
  body.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, 0.66, 0);
  const rThigh = new THREE.Mesh(res.legUpperGeo, skinMat);
  rThigh.position.y = -0.14;
  rThigh.castShadow = true;
  const rCalf = new THREE.Mesh(res.legLowerGeo, res.sockMat);
  rCalf.position.y = -0.42;
  rCalf.castShadow = true;
  const rShoe = new THREE.Mesh(res.shoeGeo, res.shoeMat);
  rShoe.position.set(0, -0.61, 0.025);
  rShoe.castShadow = true;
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
