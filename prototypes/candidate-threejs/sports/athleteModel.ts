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

function createFaceTexture(skinHex: number, hairHex: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const skinColor = new THREE.Color(skinHex);
  const baseStyle = `#${skinColor.getHexString()}`;
  const hairColor = new THREE.Color(hairHex);
  const hairStyle = `#${hairColor.getHexString()}`;

  ctx.fillStyle = baseStyle;
  ctx.fillRect(0, 0, 256, 256);

  // Realistic forehead, cheek & jaw shading
  const cheekGradL = ctx.createRadialGradient(84, 152, 4, 84, 152, 34);
  cheekGradL.addColorStop(0, 'rgba(190, 95, 80, 0.16)');
  cheekGradL.addColorStop(1, 'rgba(190, 95, 80, 0)');
  ctx.fillStyle = cheekGradL;
  ctx.fillRect(40, 110, 90, 90);

  const cheekGradR = ctx.createRadialGradient(172, 152, 4, 172, 152, 34);
  cheekGradR.addColorStop(0, 'rgba(190, 95, 80, 0.16)');
  cheekGradR.addColorStop(1, 'rgba(190, 95, 80, 0)');
  ctx.fillStyle = cheekGradR;
  ctx.fillRect(130, 110, 90, 90);

  // Eyebrows
  ctx.fillStyle = hairStyle;
  ctx.beginPath();
  ctx.ellipse(98, 108, 16, 4.2, -0.08, 0, Math.PI * 2);
  ctx.ellipse(158, 108, 16, 4.2, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Sclera & irises
  for (const ex of [98, 158]) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(ex, 124, 11, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3b2c20';
    ctx.beginPath();
    ctx.arc(ex, 124, 4.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(ex, 124, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 1.5, 122, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(24, 16, 12, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(ex, 125, 10.5, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }

  // Nose bridge shading
  ctx.fillStyle = 'rgba(92, 54, 38, 0.22)';
  ctx.beginPath();
  ctx.ellipse(128, 152, 9, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Lips
  ctx.strokeStyle = 'rgba(138, 72, 62, 0.75)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(112, 178);
  ctx.quadraticCurveTo(128, 184, 144, 178);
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

  const faceTex = createFaceTexture(opts.skinHex, opts.hairHex);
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
    roughness: 0.58,
    metalness: 0.02,
    sheen: 0.35,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xffbfa0),
  });
  const faceMat = new THREE.MeshPhysicalMaterial({
    map: faceTex,
    roughness: 0.56,
    metalness: 0.02,
    sheen: 0.3,
    sheenColor: new THREE.Color(0xffc9ad),
  });
  const jerseyMat = new THREE.MeshPhysicalMaterial({
    map: jerseyTex,
    roughness: 0.78,
    metalness: 0.04,
    sheen: 0.45,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xffffff),
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: opts.shortsHex,
    roughness: 0.82,
    metalness: 0.04,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: opts.hairHex,
    roughness: 0.62,
    metalness: 0.08,
  });
  const sockMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.88 });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: opts.shoeHex ?? 0xf1f5f9,
    roughness: 0.42,
    metalness: 0.14,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: opts.racketAccent ?? 0x0f172a,
    roughness: 0.68,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: opts.accentColor,
    roughness: 0.55,
    metalness: 0.15,
  });
  const rAccentMat = new THREE.MeshStandardMaterial({
    color: opts.racketAccent ?? 0x0284c7,
    metalness: 0.75,
    roughness: 0.25,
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

  // Sculpted Torso using LatheGeometry (athletic V-taper)
  const torsoPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.16, 0.02),
    new THREE.Vector2(0.165, 0.16),
    new THREE.Vector2(0.205, 0.36),
    new THREE.Vector2(0.225, 0.52),
    new THREE.Vector2(0.14, 0.62),
    new THREE.Vector2(0.01, 0.64),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 18);
  torsoGeo.scale(1.18, 1.0, 0.78);
  const pelvisGeo = new THREE.SphereGeometry(0.19, 14, 10);
  pelvisGeo.scale(1.18, 0.68, 0.82);
  geometries.push(torsoGeo, pelvisGeo);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.88;
  const pelvis = new THREE.Mesh(pelvisGeo, shortsMat);
  pelvis.position.y = 0.02;
  pelvis.castShadow = true;
  const torso = new THREE.Mesh(torsoGeo, jerseyMat);
  torso.position.y = 0.04;
  torso.castShadow = true;
  torso.receiveShadow = true;

  const shoulderCapGeo = new THREE.SphereGeometry(0.095, 12, 10);
  const sleeveGeo = new THREE.CylinderGeometry(0.088, 0.072, 0.16, 12);
  const upperArmGeo = new THREE.CapsuleGeometry(0.062, 0.22, 5, 10);
  const forearmGeo = new THREE.CapsuleGeometry(0.049, 0.21, 5, 10);
  const bandGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.055, 12);
  const handGeo = new THREE.SphereGeometry(0.052, 10, 8);
  handGeo.scale(0.85, 1.15, 0.75);
  const watchGeo = new THREE.BoxGeometry(0.06, 0.045, 0.06);
  geometries.push(shoulderCapGeo, sleeveGeo, upperArmGeo, forearmGeo, bandGeo, handGeo, watchGeo);

  const wristBands: THREE.Mesh[] = [];
  let watchMesh: THREE.Mesh | null = null;

  const buildArm = (side: -1 | 1, withRacket: boolean) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.285, 0.56, 0);

    const cap = new THREE.Mesh(shoulderCapGeo, jerseyMat);
    cap.castShadow = true;
    const sleeve = new THREE.Mesh(sleeveGeo, jerseyMat);
    sleeve.position.y = -0.06;

    const upperArm = new THREE.Mesh(upperArmGeo, skinMat);
    upperArm.position.y = -0.2;
    upperArm.castShadow = true;

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.32, 0);

    const forearm = new THREE.Mesh(forearmGeo, skinMat);
    forearm.position.y = -0.14;
    forearm.castShadow = true;

    const wristBand = new THREE.Mesh(bandGeo, accentMat);
    wristBand.position.y = -0.24;
    wristBand.visible = opts.hasWristbands ?? true;
    wristBands.push(wristBand);

    const hand = new THREE.Mesh(handGeo, opts.hasGloves ? handMatUse : skinMat);
    hand.scale.setScalar(opts.hasGloves ? 1.45 : 1.0);
    hand.position.y = -0.3;

    elbow.add(forearm, wristBand, hand);

    if (side === -1) {
      watchMesh = new THREE.Mesh(watchGeo, watchMat);
      watchMesh.position.set(-0.02, -0.21, 0.025);
      watchMesh.visible = Boolean(opts.hasWatch);
      elbow.add(watchMesh);
    }

    if (withRacket) {
      const gripMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
      const strMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, wireframe: true });
      materials.push(gripMat, strMat);

      const racket = new THREE.Group();
      racket.position.set(0, -0.32, 0.12);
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

  const thighGeo = new THREE.CapsuleGeometry(0.092, 0.28, 5, 12);
  const shortLegGeo = new THREE.CylinderGeometry(0.108, 0.115, 0.26, 12);
  const calfGeo = new THREE.CapsuleGeometry(0.068, 0.26, 5, 10);
  const sockGeo = new THREE.CylinderGeometry(0.064, 0.056, 0.16, 10);
  const shoeUpperGeo = new THREE.CapsuleGeometry(0.068, 0.14, 5, 10);
  const soleGeo = new THREE.BoxGeometry(0.135, 0.036, 0.265);
  geometries.push(thighGeo, shortLegGeo, calfGeo, sockGeo, shoeUpperGeo, soleGeo);

  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.125, 0.84, 0);
    const shortLeg = new THREE.Mesh(shortLegGeo, shortsMat);
    shortLeg.position.y = -0.1;
    shortLeg.castShadow = true;
    const thigh = new THREE.Mesh(thighGeo, skinMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    const knee = new THREE.Group();
    knee.position.y = -0.4;
    const calf = new THREE.Mesh(calfGeo, skinMat);
    calf.position.y = -0.19;
    calf.castShadow = true;
    const sock = new THREE.Mesh(sockGeo, sockMat);
    sock.position.y = -0.32;
    const shoe = new THREE.Mesh(shoeUpperGeo, shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.39, 0.055);
    shoe.castShadow = true;
    const sole = new THREE.Mesh(soleGeo, soleMat);
    sole.position.set(0, -0.435, 0.055);
    knee.add(calf, sock, shoe, sole);
    hip.add(shortLeg, thigh, knee);
    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Head, Face, Hair Styles, Headband & Sunglasses
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.78, 0);

  const neckGeo = new THREE.CylinderGeometry(0.06, 0.072, 0.14, 12);
  const headGeo = new THREE.SphereGeometry(0.145, 20, 16);
  headGeo.scale(0.92, 1.08, 0.96);
  const earGeo = new THREE.SphereGeometry(0.032, 8, 8);
  earGeo.scale(0.5, 1.0, 0.75);
  const noseGeo = new THREE.ConeGeometry(0.024, 0.055, 8);
  const hairTopGeo = new THREE.SphereGeometry(0.152, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const hairBackGeo = new THREE.SphereGeometry(0.145, 14, 10, 0, Math.PI * 2, Math.PI * 0.28, Math.PI * 0.52);
  const ponytailGeo = new THREE.CapsuleGeometry(0.042, 0.18, 4, 8);
  const bandHeadGeo = new THREE.CylinderGeometry(0.146, 0.146, 0.048, 18);
  const shadesGeo = new THREE.BoxGeometry(0.22, 0.052, 0.04);
  geometries.push(neckGeo, headGeo, earGeo, noseGeo, hairTopGeo, hairBackGeo, ponytailGeo, bandHeadGeo, shadesGeo);

  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.y = -0.11;
  const head = new THREE.Mesh(headGeo, faceMat);
  head.rotation.y = -Math.PI / 2;
  head.castShadow = true;
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.132, 0, -0.01);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(0.132, 0, -0.01);
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.008, 0.138);

  const hairTop = new THREE.Mesh(hairTopGeo, hairMat);
  hairTop.position.set(0, 0.025, -0.012);
  hairTop.castShadow = true;
  const hairBack = new THREE.Mesh(hairBackGeo, hairMat);
  hairBack.position.set(0, 0.01, -0.025);

  const styleChoice = opts.hairstyle ?? 'short';
  if (styleChoice === 'buzz') {
    hairTop.scale.set(0.92, 0.85, 0.96);
    hairBack.visible = false;
  } else if (styleChoice === 'curly') {
    hairTop.scale.set(1.06, 1.18, 1.06);
  } else if (styleChoice === 'long') {
    hairBack.scale.set(1.04, 1.38, 1.04);
    hairBack.position.y = -0.04;
  } else {
    hairTop.scale.set(0.96, 1.05, 1.0);
    hairBack.scale.set(0.94, 0.92, 0.92);
  }

  headGroup.add(neck, head, earL, earR, nose, hairTop, hairBack);

  if (styleChoice === 'ponytail') {
    const tail = new THREE.Mesh(ponytailGeo, hairMat);
    tail.position.set(0, 0.02, -0.17);
    tail.rotation.x = 0.45;
    headGroup.add(tail);
  }

  const headbandMesh = new THREE.Mesh(bandHeadGeo, accentMat);
  headbandMesh.scale.set(0.96, 1.0, 1.01);
  headbandMesh.position.set(0, 0.055, 0.0);
  headbandMesh.visible = Boolean(opts.hasHeadband);
  headGroup.add(headbandMesh);

  const shadesMesh = new THREE.Mesh(shadesGeo, glassesMat);
  shadesMesh.position.set(0, 0.015, 0.13);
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
