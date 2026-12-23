import * as THREE from 'three';
import { SportsTextureSet } from './sportsTextures';
import { TimeOfDayPreset } from './types';

export interface StadiumLightingConfig {
  fogColor: number;
  fogDensity: number;
  exposure: number;
  bloomStrength: number;
  bloomThreshold: number;
  sunDir: THREE.Vector3;
  topColor: number;
  midColor: number;
  horizonColor: number;
  sunGlowColor: number;
  sunIntensity: number;
  sunColor: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  floodlightIntensity: number;
  starAlpha: number;
}

export const STADIUM_PRESETS: Record<TimeOfDayPreset, StadiumLightingConfig> = {
  golden: {
    fogColor: 0xffd7ad,
    fogDensity: 0.0018,
    exposure: 1.12,
    bloomStrength: 0.18,
    bloomThreshold: 0.94,
    sunDir: new THREE.Vector3(-0.62, 0.34, -0.71).normalize(),
    topColor: 0x2578db,
    midColor: 0x7ec0ff,
    horizonColor: 0xffc685,
    sunGlowColor: 0xffe9a8,
    sunIntensity: 3.25,
    sunColor: 0xffdfa8,
    hemiSky: 0xbde2ff,
    hemiGround: 0x80ba64,
    hemiIntensity: 1.52,
    floodlightIntensity: 0.65,
    starAlpha: 0.0,
  },
  day: {
    fogColor: 0xdff5ff,
    fogDensity: 0.0014,
    exposure: 1.12,
    bloomStrength: 0.12,
    bloomThreshold: 0.98,
    sunDir: new THREE.Vector3(0.45, 0.78, 0.44).normalize(),
    topColor: 0x1b8fff,
    midColor: 0x6ec9ff,
    horizonColor: 0xdff5ff,
    sunGlowColor: 0xfffbe0,
    sunIntensity: 3.45,
    sunColor: 0xfffbeb,
    hemiSky: 0xd4eeff,
    hemiGround: 0x86c166,
    hemiIntensity: 1.72,
    floodlightIntensity: 0.08,
    starAlpha: 0.0,
  },
  night: {
    fogColor: 0x112548,
    fogDensity: 0.0032,
    exposure: 1.24,
    bloomStrength: 0.32,
    bloomThreshold: 0.86,
    sunDir: new THREE.Vector3(-0.4, 0.4, -0.82).normalize(),
    topColor: 0x0a1a38,
    midColor: 0x1a3560,
    horizonColor: 0x355382,
    sunGlowColor: 0xbad6f5,
    sunIntensity: 1.45,
    sunColor: 0xeaf2ff,
    hemiSky: 0x6f98cf,
    hemiGround: 0x334155,
    hemiIntensity: 1.1,
    floodlightIntensity: 3.4,
    starAlpha: 0.95,
  },
};

export interface SharedStadiumEnvironment {
  group: THREE.Group;
  setTimeOfDay: (preset: TimeOfDayPreset) => StadiumLightingConfig;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function createSharedStadiumEnvironment(
  textures: SportsTextureSet,
  isSoftwareGl: boolean,
): SharedStadiumEnvironment {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const cfg = STADIUM_PRESETS.day;

  // Sky Dome
  const skyGeo = new THREE.SphereGeometry(240, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      topColor: { value: new THREE.Color(cfg.topColor) },
      midColor: { value: new THREE.Color(cfg.midColor) },
      horizonColor: { value: new THREE.Color(cfg.horizonColor) },
      sunGlowColor: { value: new THREE.Color(cfg.sunGlowColor) },
      sunDir: { value: cfg.sunDir.clone() },
      starAlpha: { value: cfg.starAlpha },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform float uTime;
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunGlowColor;
      uniform vec3 sunDir;
      uniform float starAlpha;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 d = normalize(vDir);
        float y = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.3, y));
        col = mix(col, topColor, smoothstep(0.24, 0.85, y));

        float s = max(dot(d, normalize(sunDir)), 0.0);
        col += sunGlowColor * pow(s, 22.0) * 0.58;
        col += vec3(1.0, 0.98, 0.92) * smoothstep(0.9965, 0.9992, s) * (1.1 - starAlpha * 0.85);

        if (d.y > 0.04) {
          vec2 cuv = d.xz / (d.y + 0.22) * 1.4 + vec2(uTime * 0.008, 0.0);
          float c = noise(cuv) * 0.6 + noise(cuv * 2.1 + 4.3) * 0.4;
          float cmask = smoothstep(0.54, 0.82, c) * smoothstep(0.04, 0.2, d.y) * (1.0 - smoothstep(0.55, 0.92, d.y));
          vec3 cloudCol = mix(midColor * 0.85, vec3(1.0, 0.96, 0.9), 0.68 - starAlpha * 0.45);
          col = mix(col, cloudCol, cmask * (0.5 - starAlpha * 0.28));
        }

        if (starAlpha > 0.05 && d.y > 0.16) {
          vec2 sc = floor(d.xz / (d.y + 0.35) * 170.0);
          float st = hash(sc);
          if (st > 0.9945) {
            col += vec3(0.85, 0.92, 1.0) * starAlpha * 0.85 * smoothstep(0.16, 0.45, d.y);
          }
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);
  geometries.push(skyGeo);
  materials.push(skyMat);

  // Extended coastal lawn ground so the stadium sits naturally in a resort park
  const parkGeo = new THREE.CircleGeometry(140, 48);
  const parkMat = new THREE.MeshStandardMaterial({
    color: 0x4fb848,
    roughness: 0.72,
    metalness: 0.02,
  });
  const park = new THREE.Mesh(parkGeo, parkMat);
  park.rotation.x = -Math.PI / 2;
  park.position.y = -0.14;
  park.receiveShadow = true;
  group.add(park);
  geometries.push(parkGeo);
  materials.push(parkMat);

  // Sunlit lighting rig
  const hemi = new THREE.HemisphereLight(cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity);
  group.add(hemi);

  const keyLight = new THREE.DirectionalLight(cfg.sunColor, cfg.sunIntensity);
  keyLight.position.copy(cfg.sunDir).multiplyScalar(58);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 4;
    keyLight.shadow.camera.far = 140;
    const d = 40;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
  }
  group.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x88c2f8, 0.65);
  fillLight.position.set(28, 22, 30);
  group.add(fillLight);

  // Surrounding California Palm Trees
  const trunkMat = new THREE.MeshStandardMaterial({ map: textures.palmBarkMap, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({
    map: textures.palmFrondMap,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.7,
  });
  materials.push(trunkMat, frondMat);

  const palmCrowns: Array<{ crown: THREE.Group; phase: number }> = [];
  const palmRingCount = 12;
  const frondGeo = new THREE.PlaneGeometry(1.4, 3.6, 1, 4);
  const fpos = frondGeo.attributes.position;
  for (let i = 0; i < fpos.count; i += 1) {
    const t = (fpos.getY(i) + 1.8) / 3.6;
    fpos.setZ(i, -Math.pow(t, 1.8) * 1.15);
  }
  frondGeo.translate(0, 1.8, 0);
  frondGeo.computeVertexNormals();
  geometries.push(frondGeo);

  for (let i = 0; i < palmRingCount; i += 1) {
    const angle = (i / palmRingCount) * Math.PI * 2 + 0.2;
    // Keep camera sightline on south side (+Z) clear!
    if (Math.sin(angle) > 0.68 && Math.abs(Math.cos(angle)) < 0.55) continue;
    const rad = 46 + (i % 2) * 6;
    const px = Math.cos(angle) * rad;
    const pz = Math.sin(angle) * rad;
    const h = 8.4 + (i % 3) * 1.5;
    const lx = (i % 2 === 0 ? 1 : -1) * 0.75;
    const lz = (i % 3 === 0 ? 1 : -1) * 0.45;

    const pGroup = new THREE.Group();
    pGroup.position.set(px, 0, pz);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(lx * 0.3, h * 0.38, lz * 0.3),
      new THREE.Vector3(lx * 0.75, h * 0.74, lz * 0.75),
      new THREE.Vector3(lx, h, lz),
    ]);
    const tGeo = new THREE.TubeGeometry(curve, 10, 0.2, 6, false);
    const trunk = new THREE.Mesh(tGeo, trunkMat);
    trunk.castShadow = true;
    pGroup.add(trunk);
    geometries.push(tGeo);

    const crown = new THREE.Group();
    crown.position.set(lx, h, lz);
    for (let f = 0; f < 8; f += 1) {
      const mesh = new THREE.Mesh(frondGeo, frondMat);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = (f / 8) * Math.PI * 2;
      mesh.rotation.x = 0.86 + (f % 2) * 0.24;
      crown.add(mesh);
    }
    pGroup.add(crown);
    group.add(pGroup);
    palmCrowns.push({ crown, phase: i * 0.8 });
  }

  // Four Stadium Floodlight Towers
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.72 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff5d6,
    emissiveIntensity: cfg.floodlightIntensity,
    roughness: 0.1,
  });
  const towerGeo = new THREE.CylinderGeometry(0.18, 0.32, 16, 8);
  const rackGeo = new THREE.BoxGeometry(3.4, 1.3, 0.4);
  geometries.push(towerGeo, rackGeo);
  materials.push(poleMat, bulbMat);

  for (const [tx, tz] of [
    [-28, -36],
    [28, -36],
    [-28, 36],
    [28, 36],
  ]) {
    const tower = new THREE.Group();
    tower.position.set(tx, 0, tz);
    tower.lookAt(0, 0, 0);
    const pole = new THREE.Mesh(towerGeo, poleMat);
    pole.position.y = 8;
    pole.castShadow = true;
    const rack = new THREE.Mesh(rackGeo, bulbMat);
    rack.position.set(0, 15.6, 0.25);
    tower.add(pole, rack);
    group.add(tower);
  }

  // Distant playful Roblox hills silhouette ring
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x4caf50, roughness: 0.76 });
  const hillGeo = new THREE.ConeGeometry(42, 26, 7);
  geometries.push(hillGeo);
  materials.push(hillMat);
  for (let i = 0; i < 8; i += 1) {
    const ang = (i / 8) * Math.PI * 2 + 0.35;
    if (Math.sin(ang) > 0.7) continue;
    const hMesh = new THREE.Mesh(hillGeo, hillMat);
    const dist = 105 + (i % 2) * 18;
    hMesh.position.set(Math.cos(ang) * dist, 9 + (i % 3) * 3, Math.sin(ang) * dist);
    hMesh.scale.set(1.5, 0.75 + (i % 2) * 0.35, 1.0);
    group.add(hMesh);
  }

  // Reusable Instanced Crowd Bleachers on North, West & East flanks (keeps camera side open!)
  const standMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.06 });
  const bannerMat = new THREE.MeshStandardMaterial({ map: textures.sponsorBannerMap, roughness: 0.36 });
  materials.push(standMat, bannerMat);

  const standConfigs: Array<[number, number, number, number]> = [
    [0, -37.5, 0, 52], // North grandstand behind away goal
    [-27.5, 0, Math.PI / 2, 66], // West grandstand outside touchline
    [27.5, 0, -Math.PI / 2, 66], // East grandstand outside touchline
  ];
  const crowdGeo = new THREE.BoxGeometry(0.52, 0.68, 0.34);
  const crowdMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.04 });
  const crowdInstances: Array<{ x: number; y: number; z: number; phase: number }> = [];
  const stepGeo = new THREE.BoxGeometry(1, 0.7, 1.4);
  geometries.push(crowdGeo, stepGeo);
  materials.push(crowdMat);

  for (const [sx, sz, rotY, width] of standConfigs) {
    const stand = new THREE.Group();
    stand.position.set(sx, 0, sz);
    stand.rotation.y = rotY;
    for (let row = 0; row < 4; row += 1) {
      const step = new THREE.Mesh(stepGeo, standMat);
      step.scale.set(width, 1, 1);
      step.position.set(0, 0.5 + row * 0.72, -row * 1.35);
      step.receiveShadow = true;
      step.castShadow = true;
      stand.add(step);

      // Spectator positions in local coords -> convert to world for InstancedMesh
      const spacing = 1.65;
      const count = Math.floor((width - 2.0) / spacing);
      for (let c = 0; c < count; c += 1) {
        if ((c * 7 + row * 3) % 5 === 0) continue; // natural seat gaps
        const lx = -width / 2 + 1.2 + c * spacing;
        const ly = 1.2 + row * 0.72;
        const lz = -row * 1.35;
        const worldPos = new THREE.Vector3(lx, ly, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
        crowdInstances.push({
          x: sx + worldPos.x,
          y: worldPos.y,
          z: sz + worldPos.z,
          phase: c * 0.45 + row * 1.2,
        });
      }
    }
    const boardGeo = new THREE.PlaneGeometry(width, 1.35);
    const board = new THREE.Mesh(boardGeo, bannerMat);
    board.position.set(0, 0.68, 0.74);
    stand.add(board);
    geometries.push(boardGeo);
    group.add(stand);
  }

  const crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, Math.max(1, crowdInstances.length));
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const shirtPalette = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xf97316, 0xf8fafc, 0xa855f7, 0x14b8a6];
  crowdInstances.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 0.9 + (idx % 3) * 0.12, 1);
    dummy.updateMatrix();
    crowdMesh.setMatrixAt(idx, dummy.matrix);
    crowdMesh.setColorAt(idx, color.setHex(shirtPalette[idx % shirtPalette.length]));
  });
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  crowdMesh.computeBoundingSphere();
  group.add(crowdMesh);

  return {
    group,
    setTimeOfDay(preset: TimeOfDayPreset): StadiumLightingConfig {
      const c = STADIUM_PRESETS[preset];
      skyMat.uniforms.topColor.value.setHex(c.topColor);
      skyMat.uniforms.midColor.value.setHex(c.midColor);
      skyMat.uniforms.horizonColor.value.setHex(c.horizonColor);
      skyMat.uniforms.sunGlowColor.value.setHex(c.sunGlowColor);
      skyMat.uniforms.sunDir.value.copy(c.sunDir);
      skyMat.uniforms.starAlpha.value = c.starAlpha;

      hemi.color.setHex(c.hemiSky);
      hemi.groundColor.setHex(c.hemiGround);
      hemi.intensity = c.hemiIntensity;
      keyLight.color.setHex(c.sunColor);
      keyLight.intensity = c.sunIntensity;
      keyLight.position.copy(c.sunDir).multiplyScalar(58);
      bulbMat.emissiveIntensity = c.floodlightIntensity;
      return c;
    },
    update(elapsed: number) {
      skyMat.uniforms.uTime.value = elapsed;
      for (const p of palmCrowns) {
        p.crown.rotation.z = Math.sin(elapsed * 1.15 + p.phase) * 0.05;
        p.crown.rotation.x = Math.cos(elapsed * 0.9 + p.phase) * 0.03;
      }
      // Subtle animated wave / cheer bounce across crowd
      for (let i = 0; i < crowdInstances.length; i += 2) {
        const p = crowdInstances[i];
        const hop = Math.max(0, Math.sin(elapsed * 2.2 + p.phase)) * 0.14;
        dummy.position.set(p.x, p.y + hop, p.z);
        dummy.scale.set(1, 0.9 + (i % 3) * 0.12, 1);
        dummy.updateMatrix();
        crowdMesh.setMatrixAt(i, dummy.matrix);
      }
      crowdMesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
