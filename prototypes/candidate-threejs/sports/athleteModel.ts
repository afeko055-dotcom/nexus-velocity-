import * as THREE from 'three';

export interface AthleteOptions {
  jerseyColor: string;
  accentColor: string;
  shortsHex: number;
  skinHex: number;
  hairHex: number;
  shoeHex?: number;
  numberText?: string;
  hairstyle?: 'short' | 'fade' | 'curly' | 'ponytail' | 'buzz' | 'long';
  hasRacket?: boolean;
  isBadmintonRacket?: boolean;
  racketAccent?: number;
  hasHeadband?: boolean;
  hasWristbands?: boolean;
  hasSunglasses?: boolean;
  hasWatch?: boolean;
  hasGloves?: boolean;
  gloveHex?: number;
  isPlayerFacingAway?: boolean;
  heightScale?: number;
}

export interface ArticulatedAthlete {
  root: THREE.Group;
  torsoPivot: THREE.Group;
  headGroup: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  applyLiveAppearance: (style: {
    jerseyColor: string;
    accentColor: string;
    shortsColor: string;
    shoeColor: string;
    skinColor: string;
    hairColor: string;
    jerseyNumber: string;
    hasHeadband: boolean;
    hasWristbands: boolean;
    hasSunglasses: boolean;
    hasWatch: boolean;
    racketAccent: string;
    gloveColor: string;
    heightScale: number;
  }) => void;
  dispose: () => void;
}

function createRobloxFaceDecal(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 176;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  // Subtle clean eyebrows
  ctx.strokeStyle = '#1f1612';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(74, 42);
  ctx.quadraticCurveTo(92, 34, 110, 42);
  ctx.moveTo(146, 42);
  ctx.quadraticCurveTo(164, 34, 182, 42);
  ctx.stroke();

  // Iconic bold oval black Roblox eyes with tiny white shine
  for (const ex of [92, 164]) {
    ctx.fillStyle = '#0f0f0f';
    ctx.beginPath();
    ctx.ellipse(ex, 74, 12, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 3.5, 67, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Classic happy Roblox curved smile
  ctx.strokeStyle = '#0f0f0f';
  ctx.lineWidth = 10.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(128, 96, 38, Math.PI * 0.16, Math.PI * 0.84);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function paintJerseyCanvas(
  ctx: CanvasRenderingContext2D,
  jerseyColor: string,
  accentColor: string,
  numberText: string,
) {
  ctx.fillStyle = jerseyColor;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 24, 256);
  ctx.fillRect(232, 0, 24, 256);
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillRect(0, 236, 256, 20);

  if (numberText) {
    ctx.fillStyle = accentColor;
    ctx.font = '900 84px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numberText.slice(0, 2), 128, 128);
  }
}

export function createRealisticAthlete(opts: AthleteOptions): ArticulatedAthlete {
  const root = new THREE.Group();
  root.scale.setScalar(opts.heightScale ?? 1.0);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const faceTex = createRobloxFaceDecal();
  const jerseyCanvas = document.createElement('canvas');
  jerseyCanvas.width = 256;
  jerseyCanvas.height = 256;
  const jerseyCtx = jerseyCanvas.getContext('2d')!;
  paintJerseyCanvas(jerseyCtx, opts.jerseyColor, opts.accentColor, opts.numberText ?? '');
  const jerseyTex = new THREE.CanvasTexture(jerseyCanvas);
  jerseyTex.colorSpace = THREE.SRGBColorSpace;
  textures.push(faceTex, jerseyTex);

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: opts.skinHex,
    roughness: 0.32,
    metalness: 0.04,
    clearcoat: 0.28,
    clearcoatRoughness: 0.35,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    transparent: true,
    alphaTest: 0.08,
    roughness: 0.30,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const jerseyMat = new THREE.MeshPhysicalMaterial({
    map: jerseyTex,
    roughness: 0.38,
    metalness: 0.05,
    clearcoat: 0.20,
    clearcoatRoughness: 0.40,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: opts.shortsHex,
    roughness: 0.40,
    metalness: 0.04,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: opts.hairHex,
    roughness: 0.36,
    metalness: 0.08,
  });
  const sockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0.02 });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: opts.shoeHex ?? 0xf1f5f9,
    roughness: 0.28,
    metalness: 0.12,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: opts.racketAccent ?? 0x0f172a,
    roughness: 0.40,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: opts.accentColor,
    roughness: 0.34,
    metalness: 0.12,
  });
  const rAccentMat = new THREE.MeshStandardMaterial({
    color: opts.racketAccent ?? 0x0284c7,
    metalness: 0.65,
    roughness: 0.24,
  });
  const handMatUse = new THREE.MeshStandardMaterial({
    color: opts.hasGloves ? (opts.gloveHex ?? 0xfacc15) : opts.skinHex,
    roughness: opts.hasGloves ? 0.45 : 0.58,
  });
  const glassesMat = new THREE.MeshStandardMaterial({
    color: 0x090b10,
    roughness: 0.15,
    metalness: 0.88,
  });
  const watchMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.8,
  });
  materials.push(
    skinMat,
    faceMat,
    jerseyMat,
    shortsMat,
    hairMat,
    sockMat,
    shoeMat,
    soleMat,
    accentMat,
    rAccentMat,
    handMatUse,
    glassesMat,
    watchMat,
  );

  // Iconic blocky Roblox Torso & Pelvis (flush toy-figure seams)
  const torsoGeo = new THREE.BoxGeometry(0.56, 0.56, 0.30);
  const pelvisGeo = new THREE.BoxGeometry(0.56, 0.18, 0.30);
  geometries.push(torsoGeo, pelvisGeo);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.80;
  const pelvis = new THREE.Mesh(pelvisGeo, shortsMat);
  pelvis.position.y = 0.09;
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  const torso = new THREE.Mesh(torsoGeo, jerseyMat);
  torso.position.y = 0.46;
  torso.castShadow = true;
  torso.receiveShadow = true;

  const shoulderCapGeo = new THREE.BoxGeometry(0.26, 0.16, 0.26);
  const sleeveGeo = new THREE.BoxGeometry(0.265, 0.10, 0.265);
  const upperArmGeo = new THREE.BoxGeometry(0.25, 0.22, 0.25);
  const forearmGeo = new THREE.BoxGeometry(0.25, 0.28, 0.25);
  const bandGeo = new THREE.BoxGeometry(0.265, 0.06, 0.265);
  const handGeo = new THREE.BoxGeometry(0.24, 0.14, 0.23);
  const watchGeo = new THREE.BoxGeometry(0.08, 0.06, 0.09);
  geometries.push(shoulderCapGeo, sleeveGeo, upperArmGeo, forearmGeo, bandGeo, handGeo, watchGeo);

  const wristBands: THREE.Mesh[] = [];
  let watchMesh: THREE.Mesh | null = null;

  const buildArm = (side: -1 | 1, withRacket: boolean) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.41, 0.65, 0);

    const cap = new THREE.Mesh(shoulderCapGeo, jerseyMat);
    cap.position.y = -0.02;
    cap.castShadow = true;
    const sleeve = new THREE.Mesh(sleeveGeo, accentMat);
    sleeve.position.y = -0.11;

    const upperArm = new THREE.Mesh(upperArmGeo, skinMat);
    upperArm.position.y = -0.19;
    upperArm.castShadow = true;

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.30, 0);

    const forearm = new THREE.Mesh(forearmGeo, skinMat);
    forearm.position.y = -0.12;
    forearm.castShadow = true;

    const wristBand = new THREE.Mesh(bandGeo, accentMat);
    wristBand.position.y = -0.22;
    wristBand.visible = opts.hasWristbands ?? true;
    wristBands.push(wristBand);

    const hand = new THREE.Mesh(handGeo, opts.hasGloves ? handMatUse : skinMat);
    hand.scale.setScalar(opts.hasGloves ? 1.25 : 1.0);
    hand.position.y = -0.30;

    elbow.add(forearm, wristBand, hand);

    if (side === -1) {
      watchMesh = new THREE.Mesh(watchGeo, watchMat);
      watchMesh.position.set(-0.11, -0.20, 0.03);
      watchMesh.visible = Boolean(opts.hasWatch);
      elbow.add(watchMesh);
    }

    if (withRacket) {
      const gripMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45 });
      const strMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, wireframe: true });
      materials.push(gripMat, strMat);

      const racket = new THREE.Group();
      racket.position.set(0, -0.31, 0.16);
      racket.rotation.x = Math.PI * 0.42;

      if (opts.isBadmintonRacket) {
        const handleGeo = new THREE.CylinderGeometry(0.012, 0.014, 0.22, 8);
        const shaftGeo = new THREE.CylinderGeometry(0.006, 0.007, 0.36, 8);
        const hoopGeo = new THREE.TorusGeometry(0.14, 0.01, 8, 18);
        const stringsGeo = new THREE.CircleGeometry(0.132, 10);
        geometries.push(handleGeo, shaftGeo, hoopGeo, stringsGeo);
        const handle = new THREE.Mesh(handleGeo, gripMat);
        handle.position.y = 0.08;
        const shaft = new THREE.Mesh(shaftGeo, rAccentMat);
        shaft.position.y = 0.35;
        const hoop = new THREE.Mesh(hoopGeo, rAccentMat);
        hoop.scale.set(0.84, 1.24, 1);
        hoop.position.y = 0.65;
        const strings = new THREE.Mesh(stringsGeo, strMat);
        strings.scale.set(0.82, 1.2, 1);
        strings.position.y = 0.65;
        racket.add(handle, shaft, hoop, strings);
      } else {
        const handleGeo = new THREE.CylinderGeometry(0.018, 0.021, 0.28, 8);
        const throatGeo = new THREE.BoxGeometry(0.08, 0.14, 0.02);
        const hoopGeo = new THREE.TorusGeometry(0.185, 0.018, 8, 20);
        const stringsGeo = new THREE.CircleGeometry(0.175, 10);
        geometries.push(handleGeo, throatGeo, hoopGeo, stringsGeo);
        const handle = new THREE.Mesh(handleGeo, gripMat);
        handle.position.y = 0.08;
        const throat = new THREE.Mesh(throatGeo, rAccentMat);
        throat.position.y = 0.24;
        const hoop = new THREE.Mesh(hoopGeo, rAccentMat);
        hoop.scale.set(0.82, 1.18, 1);
        hoop.position.y = 0.46;
        const strings = new THREE.Mesh(stringsGeo, strMat);
        strings.scale.set(0.8, 1.15, 1);
        strings.position.y = 0.46;
        racket.add(handle, throat, hoop, strings);
      }
      elbow.add(racket);
    }

    shoulder.add(cap, sleeve, upperArm, elbow);
    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1, false);
  const rightArm = buildArm(1, Boolean(opts.hasRacket));

  // Chunky blocky Roblox Legs & Sneakers (ground flush at y=0)
  const thighGeo = new THREE.BoxGeometry(0.255, 0.24, 0.26);
  const shortLegGeo = new THREE.BoxGeometry(0.265, 0.20, 0.27);
  const calfGeo = new THREE.BoxGeometry(0.255, 0.26, 0.26);
  const sockGeo = new THREE.BoxGeometry(0.262, 0.15, 0.268);
  const shoeUpperGeo = new THREE.BoxGeometry(0.27, 0.10, 0.32);
  const soleGeo = new THREE.BoxGeometry(0.28, 0.04, 0.33);
  geometries.push(thighGeo, shortLegGeo, calfGeo, sockGeo, shoeUpperGeo, soleGeo);

  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.145, 0.80, 0);
    const shortLeg = new THREE.Mesh(shortLegGeo, shortsMat);
    shortLeg.position.y = -0.09;
    shortLeg.castShadow = true;
    const thigh = new THREE.Mesh(thighGeo, skinMat);
    thigh.position.y = -0.24;
    thigh.castShadow = true;
    const knee = new THREE.Group();
    knee.position.y = -0.36;
    const calf = new THREE.Mesh(calfGeo, skinMat);
    calf.position.y = -0.14;
    calf.castShadow = true;
    const sock = new THREE.Mesh(sockGeo, sockMat);
    sock.position.y = -0.27;
    sock.castShadow = true;
    const shoe = new THREE.Mesh(shoeUpperGeo, shoeMat);
    shoe.position.set(0, -0.37, 0.03);
    shoe.castShadow = true;
    const sole = new THREE.Mesh(soleGeo, soleMat);
    sole.position.set(0, -0.42, 0.03);
    knee.add(calf, sock, shoe, sole);
    hip.add(shortLeg, thigh, knee);
    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Iconic Beveled Cylindrical Roblox Head, Smiling Face Decal, Blocky Hair, Headband & Sunglasses
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.94, 0);

  const neckGeo = new THREE.CylinderGeometry(0.10, 0.11, 0.09, 14);
  const headPts = [
    new THREE.Vector2(0.0, -0.165),
    new THREE.Vector2(0.13, -0.165),
    new THREE.Vector2(0.175, -0.14),
    new THREE.Vector2(0.19, -0.095),
    new THREE.Vector2(0.19, 0.095),
    new THREE.Vector2(0.175, 0.14),
    new THREE.Vector2(0.13, 0.165),
    new THREE.Vector2(0.0, 0.165),
  ];
  const headGeo = new THREE.LatheGeometry(headPts, 20);
  const faceDecalGeo = new THREE.CylinderGeometry(0.194, 0.194, 0.25, 18, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
  const hairTopGeo = new THREE.BoxGeometry(0.41, 0.13, 0.41);
  const hairBackGeo = new THREE.BoxGeometry(0.40, 0.22, 0.14);
  const hairTuftGeo = new THREE.BoxGeometry(0.36, 0.09, 0.18);
  const ponytailGeo = new THREE.BoxGeometry(0.14, 0.26, 0.14);
  const bandHeadGeo = new THREE.CylinderGeometry(0.196, 0.196, 0.055, 20);
  const shadesGeo = new THREE.BoxGeometry(0.32, 0.075, 0.055);
  geometries.push(neckGeo, headGeo, faceDecalGeo, hairTopGeo, hairBackGeo, hairTuftGeo, ponytailGeo, bandHeadGeo, shadesGeo);

  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.y = -0.17;
  const head = new THREE.Mesh(headGeo, skinMat);
  head.castShadow = true;
  const faceDecal = new THREE.Mesh(faceDecalGeo, faceMat);
  faceDecal.position.y = -0.005;

  const hairTop = new THREE.Mesh(hairTopGeo, hairMat);
  hairTop.position.set(0, 0.16, -0.01);
  hairTop.castShadow = true;
  const hairTuft = new THREE.Mesh(hairTuftGeo, hairMat);
  hairTuft.position.set(0, 0.21, 0.08);
  hairTuft.castShadow = true;
  const hairBack = new THREE.Mesh(hairBackGeo, hairMat);
  hairBack.position.set(0, 0.05, -0.16);
  hairBack.castShadow = true;

  const styleChoice = opts.hairstyle ?? 'short';
  if (styleChoice === 'buzz') {
    hairTop.scale.set(0.95, 0.55, 0.95);
    hairTuft.visible = false;
    hairBack.visible = false;
  } else if (styleChoice === 'curly') {
    hairTop.scale.set(1.12, 1.32, 1.12);
    hairTuft.scale.set(1.1, 1.3, 1.1);
  } else if (styleChoice === 'long') {
    hairBack.scale.set(1.06, 1.85, 1.0);
    hairBack.position.y = -0.08;
  } else if (styleChoice === 'fade') {
    hairTop.scale.set(0.96, 1.0, 0.96);
    hairBack.scale.set(0.96, 0.55, 0.9);
    hairBack.position.y = 0.09;
  }

  headGroup.add(neck, head, faceDecal, hairTop, hairTuft, hairBack);

  if (styleChoice === 'ponytail') {
    const tail = new THREE.Mesh(ponytailGeo, hairMat);
    tail.position.set(0, 0.02, -0.25);
    tail.rotation.x = 0.35;
    headGroup.add(tail);
  }

  const headbandMesh = new THREE.Mesh(bandHeadGeo, accentMat);
  headbandMesh.position.set(0, 0.095, 0.0);
  headbandMesh.visible = Boolean(opts.hasHeadband);
  headGroup.add(headbandMesh);

  const shadesMesh = new THREE.Mesh(shadesGeo, glassesMat);
  shadesMesh.position.set(0, 0.02, 0.185);
  shadesMesh.visible = Boolean(opts.hasSunglasses);
  headGroup.add(shadesMesh);

  torsoPivot.add(pelvis, torso, leftArm.shoulder, rightArm.shoulder, headGroup);
  root.add(leftLeg.hip, rightLeg.hip, torsoPivot);

  if (opts.isPlayerFacingAway) {
    root.rotation.y = Math.PI;
  }

  return {
    root,
    torsoPivot,
    headGroup,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    applyLiveAppearance(style) {
      root.scale.setScalar(style.heightScale || 1.0);
      skinMat.color.set(style.skinColor);
      hairMat.color.set(style.hairColor);
      shortsMat.color.set(style.shortsColor);
      shoeMat.color.set(style.shoeColor);
      accentMat.color.set(style.accentColor);
      rAccentMat.color.set(style.racketAccent);
      soleMat.color.set(style.racketAccent);
      if (opts.hasGloves) {
        handMatUse.color.set(style.gloveColor);
      }
      headbandMesh.visible = style.hasHeadband;
      shadesMesh.visible = style.hasSunglasses;
      if (watchMesh) watchMesh.visible = style.hasWatch;
      for (const wb of wristBands) wb.visible = style.hasWristbands;
      paintJerseyCanvas(jerseyCtx, style.jerseyColor, style.accentColor, style.jerseyNumber);
      jerseyTex.needsUpdate = true;
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
