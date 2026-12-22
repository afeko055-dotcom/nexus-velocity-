import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { AabbCollider, InputState, TimeOfDayPreset } from './types';
import { createVehicleAssets, VehicleEntity, VehicleSceneAssets } from './vehicles';

export interface VelocityShard {
  id: number;
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  collected: boolean;
}

export interface SkyLightingConfig {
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
  windowEmissive: number;
  lampPoolOpacity: number;
  lampEmissive: number;
  oceanDeep: number;
  oceanShallow: number;
  oceanSun: number;
  starAlpha: number;
}

export const TIME_OF_DAY_CONFIGS: Record<TimeOfDayPreset, SkyLightingConfig> = {
  golden: {
    fogColor: 0xe6b993,
    fogDensity: 0.0038,
    exposure: 1.06,
    bloomStrength: 0.24,
    bloomThreshold: 0.92,
    sunDir: new THREE.Vector3(-0.68, 0.23, -0.7).normalize(),
    topColor: 0x20528d,
    midColor: 0x7398bd,
    horizonColor: 0xf4b27a,
    sunGlowColor: 0xffe49e,
    sunIntensity: 3.1,
    sunColor: 0xffd2a1,
    hemiSky: 0x99c9f0,
    hemiGround: 0x806a52,
    hemiIntensity: 1.25,
    windowEmissive: 0.45,
    lampPoolOpacity: 0.28,
    lampEmissive: 1.25,
    oceanDeep: 0x0c3c5c,
    oceanShallow: 0x1d708c,
    oceanSun: 0xffb36b,
    starAlpha: 0.0,
  },
  day: {
    fogColor: 0xc2ddf2,
    fogDensity: 0.0028,
    exposure: 1.02,
    bloomStrength: 0.14,
    bloomThreshold: 0.98,
    sunDir: new THREE.Vector3(0.45, 0.72, 0.52).normalize(),
    topColor: 0x1f6bc2,
    midColor: 0x62a9e8,
    horizonColor: 0xd9ecfa,
    sunGlowColor: 0xfff8dc,
    sunIntensity: 3.4,
    sunColor: 0xfff6e3,
    hemiSky: 0xbde0ff,
    hemiGround: 0x8a8275,
    hemiIntensity: 1.45,
    windowEmissive: 0.0,
    lampPoolOpacity: 0.0,
    lampEmissive: 0.1,
    oceanDeep: 0x0d5c8c,
    oceanShallow: 0x2ba3c4,
    oceanSun: 0xfff4d6,
    starAlpha: 0.0,
  },
  night: {
    fogColor: 0x0d1b30,
    fogDensity: 0.005,
    exposure: 1.15,
    bloomStrength: 0.42,
    bloomThreshold: 0.82,
    sunDir: new THREE.Vector3(-0.4, 0.32, -0.85).normalize(),
    topColor: 0x060d1f,
    midColor: 0x11223d,
    horizonColor: 0x2d3f5e,
    sunGlowColor: 0x9bb8d8,
    sunIntensity: 0.95,
    sunColor: 0x93c5fd,
    hemiSky: 0x3b5882,
    hemiGround: 0x211e1d,
    hemiIntensity: 0.78,
    windowEmissive: 1.45,
    lampPoolOpacity: 0.72,
    lampEmissive: 2.6,
    oceanDeep: 0x040d1b,
    oceanShallow: 0x0d2842,
    oceanSun: 0x6495c4,
    starAlpha: 0.95,
  },
};

export interface NexusTestWorld {
  group: THREE.Group;
  colliders: AabbCollider[];
  vehicles: VehicleSceneAssets;
  shards: VelocityShard[];
  skyMesh: THREE.Mesh;
  setTimeOfDay: (preset: TimeOfDayPreset) => SkyLightingConfig;
  update: (elapsed: number, dt: number, activeVehicle: VehicleEntity | null, input: InputState) => void;
  dispose: () => void;
}

function createSkyDome(): {
  mesh: THREE.Mesh;
  applyConfig: (cfg: SkyLightingConfig) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
} {
  const skyGeo = new THREE.SphereGeometry(320, 40, 24);
  const cfg = TIME_OF_DAY_CONFIGS.golden;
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
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vWorldDir;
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

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.03 + vec2(11.7, 8.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float y = clamp(dir.y, 0.0, 1.0);

        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, y));
        col = mix(col, topColor, smoothstep(0.24, 0.85, y));

        // Mie atmospheric sun scatter + crisp solar disc
        float sunAmt = max(dot(dir, normalize(sunDir)), 0.0);
        col += horizonColor * pow(sunAmt, 4.0) * 0.22;
        col += sunGlowColor * pow(sunAmt, 24.0) * 0.55;
        col += vec3(1.0, 0.98, 0.92) * smoothstep(0.9968, 0.9994, sunAmt) * (1.2 - starAlpha * 0.85);

        // Soft drifting California coastal clouds
        if (dir.y > 0.025) {
          vec2 cloudUv = dir.xz / (dir.y + 0.2) * 1.15 + vec2(uTime * 0.008, -uTime * 0.003);
          float c = fbm(cloudUv);
          float cloudMask = smoothstep(0.52, 0.82, c) * smoothstep(0.025, 0.18, dir.y) * (1.0 - smoothstep(0.52, 0.92, dir.y));
          vec3 cloudShadow = mix(midColor * 0.78, vec3(0.18, 0.23, 0.34), starAlpha);
          vec3 cloudLit = mix(vec3(1.0, 0.96, 0.9), sunGlowColor, 0.45);
          vec3 cloudCol = mix(cloudShadow, cloudLit, pow(sunAmt, 1.8) * 0.65 + 0.35);
          col = mix(col, cloudCol, cloudMask * (0.58 - starAlpha * 0.32));
        }

        // Crisp subtle stars at night only
        if (starAlpha > 0.05 && dir.y > 0.16) {
          vec2 starCell = floor(dir.xz / (dir.y + 0.35) * 190.0);
          float s = hash(starCell);
          if (s > 0.9945) {
            float twinkle = 0.55 + 0.45 * sin(uTime * 2.0 + s * 90.0);
            col += vec3(0.85, 0.92, 1.0) * twinkle * starAlpha * smoothstep(0.16, 0.5, dir.y) * 0.8;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(skyGeo, skyMat);
  return {
    mesh,
    applyConfig(c: SkyLightingConfig) {
      skyMat.uniforms.topColor.value.setHex(c.topColor);
      skyMat.uniforms.midColor.value.setHex(c.midColor);
      skyMat.uniforms.horizonColor.value.setHex(c.horizonColor);
      skyMat.uniforms.sunGlowColor.value.setHex(c.sunGlowColor);
      skyMat.uniforms.sunDir.value.copy(c.sunDir);
      skyMat.uniforms.starAlpha.value = c.starAlpha;
    },
    update(elapsed: number) {
      skyMat.uniforms.uTime.value = elapsed;
    },
    dispose() {
      skyGeo.dispose();
      skyMat.dispose();
    },
  };
}

function createPacificOcean(): {
  mesh: THREE.Mesh;
  applyConfig: (cfg: SkyLightingConfig) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
} {
  const cfg = TIME_OF_DAY_CONFIGS.golden;
  const geo = new THREE.PlaneGeometry(620, 620, 1, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      deepColor: { value: new THREE.Color(cfg.oceanDeep) },
      shallowColor: { value: new THREE.Color(cfg.oceanShallow) },
      sunColor: { value: new THREE.Color(cfg.oceanSun) },
      fogColor: { value: new THREE.Color(cfg.fogColor) },
      sunDir: { value: cfg.sunDir.clone() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform vec3 deepColor;
      uniform vec3 shallowColor;
      uniform vec3 sunColor;
      uniform vec3 fogColor;
      uniform vec3 sunDir;

      void main() {
        vec2 p = vWorldPos.xz * 0.14;
        float w1 = sin(p.x * 1.8 + uTime * 1.25) * cos(p.y * 1.4 - uTime * 1.05);
        float w2 = sin(p.x * 3.4 - uTime * 1.65 + p.y * 2.1) * 0.5;
        float ripple = clamp((w1 + w2) * 0.35 + 0.5, 0.0, 1.0);

        float edgeDist = max(abs(vWorldPos.x), abs(vWorldPos.z));
        float foam = (1.0 - smoothstep(46.0, 51.5, edgeDist)) * (0.45 + 0.55 * sin(uTime * 2.1 + edgeDist * 1.8));

        vec3 viewDir = normalize(vWorldPos - cameraPosition);
        vec3 sDir = normalize(vec3(sunDir.x, max(0.05, sunDir.y), sunDir.z));
        float sunGlint = pow(max(dot(vec2(viewDir.x, viewDir.z), vec2(sDir.x, sDir.z)), 0.0), 12.0);

        vec3 col = mix(deepColor, shallowColor, ripple * 0.55 + (1.0 - smoothstep(46.0, 90.0, edgeDist)) * 0.25);
        col += sunColor * sunGlint * pow(ripple, 2.2) * 0.85;
        col = mix(col, vec3(0.95, 0.97, 0.98), clamp(foam * 0.55, 0.0, 0.7));

        float dist = length(vWorldPos.xz);
        float fogFade = smoothstep(90.0, 290.0, dist);
        col = mix(col, fogColor, fogFade * 0.92);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.68;
  return {
    mesh,
    applyConfig(c: SkyLightingConfig) {
      mat.uniforms.deepColor.value.setHex(c.oceanDeep);
      mat.uniforms.shallowColor.value.setHex(c.oceanShallow);
      mat.uniforms.sunColor.value.setHex(c.oceanSun);
      mat.uniforms.fogColor.value.setHex(c.fogColor);
      mat.uniforms.sunDir.value.copy(c.sunDir);
    },
    update(elapsed: number) {
      mat.uniforms.uTime.value = elapsed;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

function createVinewoodHills(
  textures: ProceduralTextureSet,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): THREE.Group {
  const hillsGroup = new THREE.Group();

  // Rolling coastal mountain ring framing North, West & East like Vinewood Hills behind Los Santos
  const hillMat = new THREE.MeshStandardMaterial({
    map: textures.terrainGrassMap,
    normalMap: textures.terrainNormalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.92,
    metalness: 0.02,
    color: 0xffffff,
  });
  materials.push(hillMat);

  const hillSpecs: Array<[number, number, number, number, number]> = [
    [0, -155, 195, 38, 72],
    [-125, -125, 145, 34, 70],
    [130, -135, 155, 42, 74],
    [172, -10, 82, 28, 165],
    [-175, -25, 76, 24, 150],
  ];

  for (const [hx, hz, hw, hh, hd] of hillSpecs) {
    const segX = 20;
    const segZ = 14;
    const geo = new THREE.PlaneGeometry(hw, hd, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const px = pos.getX(i);
      const pz = pos.getZ(i);
      const nx = px / (hw * 0.5);
      const nz = pz / (hd * 0.5);
      const falloff = Math.max(0, 1 - nx * nx) * Math.max(0, 1 - nz * nz);
      const ridge =
        Math.sin(px * 0.045) * Math.cos(pz * 0.06) * 0.25 +
        Math.sin(px * 0.11 + pz * 0.08) * 0.12 +
        0.78;
      pos.setY(i, Math.pow(falloff, 0.72) * hh * ridge - 1.2);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, hillMat);
    mesh.position.set(hx, 0, hz);
    mesh.receiveShadow = true;
    hillsGroup.add(mesh);
    geometries.push(geo);
  }

  // Iconic hillside giant white Hollywood/Vinewood-style landmark sign: "NEXUS"
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 128;
  const sctx = signCanvas.getContext('2d')!;
  sctx.clearRect(0, 0, 512, 128);
  sctx.font = '900 108px sans-serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillStyle = '#0f172a';
  sctx.fillText('NEXUS', 260, 70);
  sctx.fillStyle = '#f8fafc';
  sctx.fillText('NEXUS', 256, 66);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signGeo = new THREE.PlaneGeometry(54, 13.5);
  const signMat = new THREE.MeshBasicMaterial({
    map: signTex,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
  });
  const signMesh = new THREE.Mesh(signGeo, signMat);
  signMesh.position.set(0, 29, -124);
  hillsGroup.add(signMesh);
  geometries.push(signGeo);
  materials.push(signMat);

  return hillsGroup;
}

function createGlassSkyscraper(
  id: string,
  x: number,
  z: number,
  width: number,
  depth: number,
  height: number,
  tintHex: number,
  textures: ProceduralTextureSet,
  buildingEmissiveMats: THREE.MeshStandardMaterial[],
  materials: THREE.Material[],
  geometries: THREE.BufferGeometry[],
): { group: THREE.Group; collider: AabbCollider } {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  // Polished stone ground podium lobby
  const podiumGeo = new THREE.BoxGeometry(width + 0.9, 2.8, depth + 0.9);
  const podiumMat = new THREE.MeshStandardMaterial({
    color: 0xcbc2b3,
    roughness: 0.65,
    metalness: 0.1,
  });
  const podium = new THREE.Mesh(podiumGeo, podiumMat);
  podium.position.y = 1.4;
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  // Main reflective curtain-wall tower shaft
  const shaftH = Math.max(8, height - 2.8);
  const bodyGeo = new THREE.BoxGeometry(width, shaftH, depth);
  const bodyMat = new THREE.MeshStandardMaterial({
    map: textures.glassTowerMap,
    emissiveMap: textures.glassTowerEmissiveMap,
    emissive: new THREE.Color(0xffdfa8),
    emissiveIntensity: 0.45,
    normalMap: textures.glassTowerNormalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    color: tintHex,
    roughness: 0.24,
    metalness: 0.72,
    envMapIntensity: 1.35,
  });
  buildingEmissiveMats.push(bodyMat);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 2.8 + shaftH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Architectural corner mullions
  const mullionMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.32,
    metalness: 0.8,
  });
  const mullionGeo = new THREE.BoxGeometry(0.32, shaftH + 0.5, 0.32);
  const hw = width * 0.5 + 0.04;
  const hd = depth * 0.5 + 0.04;
  for (const [rx, rz] of [
    [-hw, -hd],
    [hw, -hd],
    [-hw, hd],
    [hw, hd],
  ]) {
    const m = new THREE.Mesh(mullionGeo, mullionMat);
    m.position.set(rx, 2.8 + shaftH / 2, rz);
    group.add(m);
  }

  // Stepped setback crown & parapet + rooftop HVAC + aviation beacon
  const crownGeo = new THREE.BoxGeometry(width * 0.72, 2.2, depth * 0.72);
  const crown = new THREE.Mesh(crownGeo, podiumMat);
  crown.position.y = height + 1.1;
  crown.castShadow = true;
  group.add(crown);

  const parapetGeo = new THREE.BoxGeometry(width + 0.45, 0.48, depth + 0.45);
  const parapet = new THREE.Mesh(parapetGeo, mullionMat);
  parapet.position.y = height + 0.16;
  group.add(parapet);

  const hvacGeo = new THREE.BoxGeometry(width * 0.25, 0.9, depth * 0.22);
  const hvacMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.65, metalness: 0.45 });
  const hvac = new THREE.Mesh(hvacGeo, hvacMat);
  hvac.position.set(width * 0.16, height + 2.65, -depth * 0.1);
  group.add(hvac);

  const spireGeo = new THREE.CylinderGeometry(0.05, 0.14, 4.8, 8);
  const spire = new THREE.Mesh(spireGeo, mullionMat);
  spire.position.set(-width * 0.14, height + 4.4, 0);
  group.add(spire);

  geometries.push(podiumGeo, bodyGeo, mullionGeo, crownGeo, parapetGeo, hvacGeo, spireGeo);
  materials.push(podiumMat, bodyMat, mullionMat, hvacMat);

  return {
    group,
    collider: {
      id,
      minX: x - (width + 0.9) / 2,
      maxX: x + (width + 0.9) / 2,
      minY: 0,
      maxY: height + 2.0,
      minZ: z - (depth + 0.9) / 2,
      maxZ: z + (depth + 0.9) / 2,
      walkableTop: false,
    },
  };
}

function createStuccoRetailBuilding(
  id: string,
  x: number,
  z: number,
  width: number,
  depth: number,
  height: number,
  wallTint: number,
  awningTex: THREE.CanvasTexture,
  textures: ProceduralTextureSet,
  buildingEmissiveMats: THREE.MeshStandardMaterial[],
  materials: THREE.Material[],
  geometries: THREE.BufferGeometry[],
): { group: THREE.Group; collider: AabbCollider } {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  // Dark storefront display glass base
  const storeBaseGeo = new THREE.BoxGeometry(width + 0.2, 2.7, depth + 0.2);
  const storeBaseMat = new THREE.MeshStandardMaterial({
    color: 0x3b4856,
    roughness: 0.25,
    metalness: 0.55,
  });
  const storeBase = new THREE.Mesh(storeBaseGeo, storeBaseMat);
  storeBase.position.y = 1.35;
  storeBase.castShadow = true;
  storeBase.receiveShadow = true;
  group.add(storeBase);

  // Warm stucco upper floors
  const upperH = Math.max(5, height - 2.7);
  const upperGeo = new THREE.BoxGeometry(width, upperH, depth);
  const upperMat = new THREE.MeshStandardMaterial({
    map: textures.stuccoBuildingMap,
    emissiveMap: textures.stuccoEmissiveMap,
    emissive: new THREE.Color(0xffd089),
    emissiveIntensity: 0.45,
    normalMap: textures.stuccoNormalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: wallTint,
    roughness: 0.82,
    metalness: 0.04,
  });
  buildingEmissiveMats.push(upperMat);
  const upper = new THREE.Mesh(upperGeo, upperMat);
  upper.position.y = 2.7 + upperH / 2;
  upper.castShadow = true;
  upper.receiveShadow = true;
  group.add(upper);

  // Classic striped fabric awnings on all 4 facades
  const awningMat = new THREE.MeshStandardMaterial({
    map: awningTex,
    roughness: 0.86,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const awningLongGeo = new THREE.PlaneGeometry(width * 0.82, 1.35);
  const awningSideGeo = new THREE.PlaneGeometry(depth * 0.82, 1.35);
  for (const s of [-1, 1]) {
    const awZ = new THREE.Mesh(awningLongGeo, awningMat);
    awZ.position.set(0, 2.78, s * (depth * 0.5 + 0.52));
    awZ.rotation.x = s * 0.95;
    group.add(awZ);

    const awX = new THREE.Mesh(awningSideGeo, awningMat);
    awX.position.set(s * (width * 0.5 + 0.52), 2.78, 0);
    awX.rotation.y = s * Math.PI / 2;
    awX.rotation.x = 0.95;
    group.add(awX);
  }

  // Ornate roof cornice
  const corniceGeo = new THREE.BoxGeometry(width + 0.75, 0.55, depth + 0.75);
  const corniceMat = new THREE.MeshStandardMaterial({ color: 0xe8dfd0, roughness: 0.78 });
  const cornice = new THREE.Mesh(corniceGeo, corniceMat);
  cornice.position.y = height + 0.25;
  cornice.castShadow = true;
  group.add(cornice);

  geometries.push(storeBaseGeo, upperGeo, awningLongGeo, awningSideGeo, corniceGeo);
  materials.push(storeBaseMat, upperMat, awningMat, corniceMat);

  return {
    group,
    collider: {
      id,
      minX: x - (width + 0.4) / 2,
      maxX: x + (width + 0.4) / 2,
      minY: 0,
      maxY: height + 0.8,
      minZ: z - (depth + 0.4) / 2,
      maxZ: z + (depth + 0.4) / 2,
      walkableTop: false,
    },
  };
}

function createMazeBankLandmarkTower(
  x: number,
  z: number,
  textures: ProceduralTextureSet,
  buildingEmissiveMats: THREE.MeshStandardMaterial[],
  materials: THREE.Material[],
  geometries: THREE.BufferGeometry[],
): { group: THREE.Group; collider: AabbCollider } {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c7, roughness: 0.65, metalness: 0.1 });
  const glassMat = new THREE.MeshStandardMaterial({
    map: textures.glassTowerMap,
    emissiveMap: textures.glassTowerEmissiveMap,
    emissive: new THREE.Color(0xffe1a8),
    emissiveIntensity: 0.45,
    normalMap: textures.glassTowerNormalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0xd6e6f5,
    roughness: 0.2,
    metalness: 0.78,
    envMapIntensity: 1.45,
  });
  const redAccentMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.4,
    metalness: 0.35,
  });
  buildingEmissiveMats.push(glassMat);

  const baseGeo = new THREE.CylinderGeometry(7.2, 7.8, 3.2, 16);
  const base = new THREE.Mesh(baseGeo, stoneMat);
  base.position.y = 1.6;
  base.castShadow = true;
  base.receiveShadow = true;

  const lowerGeo = new THREE.CylinderGeometry(6.0, 6.4, 24, 16);
  const lower = new THREE.Mesh(lowerGeo, glassMat);
  lower.position.y = 15.2;
  lower.castShadow = true;
  lower.receiveShadow = true;

  const bandGeo = new THREE.CylinderGeometry(6.2, 6.2, 1.2, 16);
  const band = new THREE.Mesh(bandGeo, stoneMat);
  band.position.y = 27.6;

  const upperGeo = new THREE.CylinderGeometry(5.1, 5.4, 14, 16);
  const upper = new THREE.Mesh(upperGeo, glassMat);
  upper.position.y = 35.0;
  upper.castShadow = true;

  const crownGeo = new THREE.CylinderGeometry(5.4, 5.4, 1.8, 16);
  const crown = new THREE.Mesh(crownGeo, stoneMat);
  crown.position.y = 42.6;

  const logoRingGeo = new THREE.TorusGeometry(5.35, 0.22, 8, 24);
  const logoRing = new THREE.Mesh(logoRingGeo, redAccentMat);
  logoRing.rotation.x = Math.PI / 2;
  logoRing.position.y = 42.2;

  const mastGeo = new THREE.CylinderGeometry(0.1, 0.25, 8.5, 8);
  const mast = new THREE.Mesh(mastGeo, stoneMat);
  mast.position.y = 47.4;

  group.add(base, lower, band, upper, crown, logoRing, mast);
  geometries.push(baseGeo, lowerGeo, bandGeo, upperGeo, crownGeo, logoRingGeo, mastGeo);
  materials.push(stoneMat, glassMat, redAccentMat);

  return {
    group,
    collider: {
      id: 'Nexus Tower Landmark',
      minX: x - 7.1,
      maxX: x + 7.1,
      minY: 0,
      maxY: 44,
      minZ: z - 7.1,
      maxZ: z + 7.1,
      walkableTop: false,
    },
  };
}

function createCaliforniaPalmTree(
  x: number,
  z: number,
  height: number,
  leanX: number,
  leanZ: number,
  textures: ProceduralTextureSet,
  trunkMat: THREE.Material,
  frondMat: THREE.Material,
  geometries: THREE.BufferGeometry[],
): { group: THREE.Group; crown: THREE.Group; phase: number } {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.28, height * 0.36, leanZ * 0.28),
    new THREE.Vector3(leanX * 0.72, height * 0.72, leanZ * 0.72),
    new THREE.Vector3(leanX, height, leanZ),
  ]);
  const trunkGeo = new THREE.TubeGeometry(curve, 12, 0.2, 7, false);
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);
  geometries.push(trunkGeo);

  const crown = new THREE.Group();
  crown.position.set(leanX, height, leanZ);

  const frondGeo = new THREE.PlaneGeometry(1.45, 3.6, 1, 4);
  const pos = frondGeo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const py = pos.getY(i);
    const t = (py + 1.8) / 3.6; // 0 at base -> 1 at tip
    pos.setZ(i, -Math.pow(t, 1.8) * 1.15);
  }
  frondGeo.translate(0, 1.8, 0);
  frondGeo.computeVertexNormals();
  geometries.push(frondGeo);

  const frondCount = 9;
  for (let i = 0; i < frondCount; i += 1) {
    const yaw = (i / frondCount) * Math.PI * 2;
    const droop = 0.85 + (i % 3) * 0.22;
    const f = new THREE.Mesh(frondGeo, frondMat);
    f.rotation.order = 'YXZ';
    f.rotation.y = yaw;
    f.rotation.x = droop;
    f.castShadow = true;
    crown.add(f);
  }
  group.add(crown);

  return { group, crown, phase: (x * 0.37 + z * 0.51) % (Math.PI * 2) };
}

function createCommercialBillboard(
  x: number,
  y: number,
  z: number,
  rotY: number,
  w: number,
  h: number,
  texture: THREE.CanvasTexture,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): THREE.Group {
  const holder = new THREE.Group();
  holder.position.set(x, y, z);
  holder.rotation.y = rotY;

  const frameGeo = new THREE.BoxGeometry(w + 0.35, h + 0.35, 0.26);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.65 });
  const screenGeo = new THREE.PlaneGeometry(w, h);
  const screenMat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.55,
    metalness: 0.08,
  });

  const frame = new THREE.Mesh(frameGeo, frameMat);
  frame.castShadow = true;
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.z = 0.145;
  holder.add(frame, screen);
  geometries.push(frameGeo, screenGeo);
  materials.push(frameMat, screenMat);
  return holder;
}

export function createNexusTestWorld(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): NexusTestWorld {
  const group = new THREE.Group();
  const colliders: AabbCollider[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const buildingEmissiveMats: THREE.MeshStandardMaterial[] = [];

  const sky = createSkyDome();
  group.add(sky.mesh);

  const ocean = createPacificOcean();
  group.add(ocean.mesh);

  const hills = createVinewoodHills(textures, geometries, materials);
  group.add(hills);

  // Main Sun-Baked District Ground Slab (Weathered Asphalt)
  const islandGeo = new THREE.BoxGeometry(102, 1.0, 102);
  const islandMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltMap,
    normalMap: textures.asphaltNormalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: textures.asphaltRoughnessMap,
    roughness: 0.88,
    metalness: 0.06,
  });
  const island = new THREE.Mesh(islandGeo, islandMat);
  island.position.set(0, -0.5, 0);
  island.receiveShadow = true;
  group.add(island);

  // Coastal concrete seawall promenade border
  const seawallRimGeo = new THREE.BoxGeometry(103.6, 0.34, 103.6);
  const seawallRimMat = new THREE.MeshStandardMaterial({ color: 0xc2b9aa, roughness: 0.82, metalness: 0.06 });
  const seawallRim = new THREE.Mesh(seawallRimGeo, seawallRimMat);
  seawallRim.position.set(0, -0.22, 0);
  seawallRim.receiveShadow = true;
  group.add(seawallRim);
  geometries.push(islandGeo, seawallRimGeo);
  materials.push(islandMat, seawallRimMat);

  // Crisp Los Santos Road Markings: Double Yellow Centerlines, White Dashes & Crosswalks
  const yellowLineMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.78,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const whiteLineMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.75,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkMap,
    normalMap: textures.sidewalkNormalMap,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.86,
    metalness: 0.04,
  });
  materials.push(yellowLineMat, whiteLineMat, sidewalkMat);

  const yelSegGeo = new THREE.PlaneGeometry(0.18, 28);
  const whiteDashGeo = new THREE.PlaneGeometry(0.22, 2.3);
  const cwBarGeo = new THREE.PlaneGeometry(0.58, 2.2);
  geometries.push(yelSegGeo, whiteDashGeo, cwBarGeo);

  for (const sign of [-1, 1]) {
    // Double yellow road dividers along main N/S and E/W avenues
    for (const laneOff of [-0.24, 0.24]) {
      const nsYel = new THREE.Mesh(yelSegGeo, yellowLineMat);
      nsYel.rotation.x = -Math.PI / 2;
      nsYel.position.set(laneOff, 0.015, sign * 29.8);
      group.add(nsYel);

      const ewYel = new THREE.Mesh(yelSegGeo, yellowLineMat);
      ewYel.rotation.x = -Math.PI / 2;
      ewYel.rotation.z = Math.PI / 2;
      ewYel.position.set(sign * 29.8, 0.015, laneOff);
      group.add(ewYel);
    }

    // Zebra crosswalk stripes around Central Plaza intersections
    for (let off = -4.2; off <= 4.2; off += 1.4) {
      const cwNS = new THREE.Mesh(cwBarGeo, whiteLineMat);
      cwNS.rotation.x = -Math.PI / 2;
      cwNS.position.set(off, 0.016, sign * 15.1);
      group.add(cwNS);

      const cwEW = new THREE.Mesh(cwBarGeo, whiteLineMat);
      cwEW.rotation.x = -Math.PI / 2;
      cwEW.rotation.z = Math.PI / 2;
      cwEW.position.set(sign * 15.1, 0.016, off);
      group.add(cwEW);
    }

    // Outer dashed boulevard lane markers
    for (let d = 17.5; d <= 41; d += 4.6) {
      const dashNS = new THREE.Mesh(whiteDashGeo, whiteLineMat);
      dashNS.rotation.x = -Math.PI / 2;
      dashNS.position.set(3.2 * sign, 0.015, d);
      const dashNS2 = new THREE.Mesh(whiteDashGeo, whiteLineMat);
      dashNS2.rotation.x = -Math.PI / 2;
      dashNS2.position.set(3.2 * sign, 0.015, -d);
      group.add(dashNS, dashNS2);
    }
  }

  // Raised concrete sidewalks under each corner city block
  const quadPadGeo = new THREE.BoxGeometry(17.5, 0.09, 17.5);
  geometries.push(quadPadGeo);
  const quadPositions: Array<[number, number]> = [
    [-21, -21],
    [21, -21],
    [-21, 21],
    [21, 21],
  ];
  for (const [qx, qz] of quadPositions) {
    const pad = new THREE.Mesh(quadPadGeo, sidewalkMat);
    pad.position.set(qx, 0.045, qz);
    pad.receiveShadow = true;
    group.add(pad);
  }

  // Central Sunlit Travertine Civic Plaza
  const plazaGeo = new THREE.BoxGeometry(27.6, 0.08, 27.6);
  const plazaMat = new THREE.MeshStandardMaterial({
    map: textures.plazaGridMap,
    normalMap: textures.plazaNormalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: textures.plazaRoughnessMap,
    roughness: 0.78,
    metalness: 0.08,
  });
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.position.set(0, 0.04, 0);
  plaza.receiveShadow = true;
  group.add(plaza);
  geometries.push(plazaGeo);
  materials.push(plazaMat);

  // Subtle curb border around Central Plaza
  const curbHGeo = new THREE.BoxGeometry(28.0, 0.11, 0.32);
  const curbVGeo = new THREE.BoxGeometry(0.32, 0.11, 28.0);
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xa8a092, roughness: 0.85 });
  for (const side of [-13.86, 13.86]) {
    const hLine = new THREE.Mesh(curbHGeo, curbMat);
    hLine.position.set(0, 0.055, side);
    hLine.receiveShadow = true;
    const vLine = new THREE.Mesh(curbVGeo, curbMat);
    vLine.position.set(side, 0.055, 0);
    vLine.receiveShadow = true;
    group.add(hLine, vLine);
  }
  geometries.push(curbHGeo, curbVGeo);
  materials.push(curbMat);

  // Balanced California Lighting Rig (configured immediately to Golden Hour!)
  const initCfg = TIME_OF_DAY_CONFIGS.golden;
  const hemi = new THREE.HemisphereLight(initCfg.hemiSky, initCfg.hemiGround, initCfg.hemiIntensity);
  group.add(hemi);

  const keyLight = new THREE.DirectionalLight(initCfg.sunColor, initCfg.sunIntensity);
  keyLight.position.copy(initCfg.sunDir).multiplyScalar(68);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 6;
    keyLight.shadow.camera.far = 165;
    const d = 52;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
  }
  group.add(keyLight);

  // Cool sky fill rim light opposite the sun for crisp 3D depth
  const rimLight = new THREE.DirectionalLight(0x88bef2, 0.72);
  rimLight.position.set(34, 26, 36);
  group.add(rimLight);

  // Hero Downtown Los Santos Architecture
  const mazeTower = createMazeBankLandmarkTower(0, -30, textures, buildingEmissiveMats, materials, geometries);
  group.add(mazeTower.group);
  colliders.push(mazeTower.collider);

  const bNW = createGlassSkyscraper('Tower North-West', -19.5, -19.5, 9.8, 9.8, 24, 0xd8e8f8, textures, buildingEmissiveMats, materials, geometries);
  const bNE = createGlassSkyscraper('Tower North-East', 19.5, -19.0, 10.6, 8.8, 29, 0xe8dfd2, textures, buildingEmissiveMats, materials, geometries);
  const bSW = createStuccoRetailBuilding('Del Mar Shops SW', -20.5, 18.5, 9.2, 10.4, 12.5, 0xf2e4cf, textures.awningStripeMap, textures, buildingEmissiveMats, materials, geometries);
  const bSE = createStuccoRetailBuilding('Ocean Terrace SE', 19.5, 19.5, 10.2, 9.2, 14.5, 0xe9d8c4, textures.awningBlueMap, textures, buildingEmissiveMats, materials, geometries);
  const bW = createStuccoRetailBuilding('Harbor Plaza West', -31.5, 0, 7.2, 13.8, 10.5, 0xf0dfcc, textures.awningStripeMap, textures, buildingEmissiveMats, materials, geometries);
  const bE = createGlassSkyscraper('Transit Center East', 31.5, 1, 7.6, 13.5, 17, 0xd4e4f2, textures, buildingEmissiveMats, materials, geometries);

  for (const b of [bNW, bNE, bSW, bSE, bW, bE]) {
    group.add(b.group);
    colliders.push(b.collider);
  }

  // Sun-lit Commercial Billboards mounted on hero buildings
  const bb1 = createCommercialBillboard(-14.4, 10.6, -19.5, Math.PI / 2, 7.0, 3.5, textures.billboardBetaMap, geometries, materials);
  const bb2 = createCommercialBillboard(19.5, 12.8, -14.4, 0, 7.8, 3.9, textures.billboardAlphaMap, geometries, materials);
  const bb3 = createCommercialBillboard(-20.5, 9.2, 13.1, Math.PI, 6.8, 3.4, textures.billboardGammaMap, geometries, materials);
  group.add(bb1, bb2, bb3);

  // Distant Downtown Los Santos Skyline (InstancedMesh, fading gracefully into aerial perspective)
  const skylineCount = 34;
  const skyBodyGeo = new THREE.BoxGeometry(1, 1, 1);
  const skyBodyMat = new THREE.MeshStandardMaterial({
    map: textures.glassTowerMap,
    emissiveMap: textures.glassTowerEmissiveMap,
    emissive: new THREE.Color(0xffdfa8),
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.6,
  });
  buildingEmissiveMats.push(skyBodyMat);
  const skyCapGeo = new THREE.BoxGeometry(1.03, 0.85, 1.03);
  const skyCapMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.72 });

  const skylineBodies = new THREE.InstancedMesh(skyBodyGeo, skyBodyMat, skylineCount);
  const skylineCaps = new THREE.InstancedMesh(skyCapGeo, skyCapMat, skylineCount);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const towerTints = [0xc9dae8, 0xd8d2c6, 0xb8cede, 0xe4dcd0, 0xbfd4e6];

  for (let i = 0; i < skylineCount; i += 1) {
    const angle = (i / skylineCount) * Math.PI * 2 + 0.14;
    // Leave open coastal ocean view toward the south-west beach horizon!
    if (Math.sin(angle) > 0.55 && Math.cos(angle) < 0.25) {
      dummy.position.set(0, -100, 0);
      dummy.scale.set(0.01, 0.01, 0.01);
      dummy.updateMatrix();
      skylineBodies.setMatrixAt(i, dummy.matrix);
      skylineCaps.setMatrixAt(i, dummy.matrix);
      continue;
    }
    const radius = 72 + ((i * 17) % 36);
    const sx = Math.cos(angle) * radius;
    const sz = Math.sin(angle) * radius;
    const sw = 10 + ((i * 7) % 9);
    const sd = 10 + ((i * 11) % 9);
    const sh = 24 + ((i * 23) % 52);

    dummy.position.set(sx, sh / 2 - 0.6, sz);
    dummy.rotation.set(0, (i % 4) * (Math.PI * 0.25), 0);
    dummy.scale.set(sw, sh, sd);
    dummy.updateMatrix();
    skylineBodies.setMatrixAt(i, dummy.matrix);
    skylineBodies.setColorAt(i, color.setHex(towerTints[i % towerTints.length]));

    dummy.position.set(sx, sh - 0.2, sz);
    dummy.scale.set(sw, 1, sd);
    dummy.updateMatrix();
    skylineCaps.setMatrixAt(i, dummy.matrix);
  }
  skylineBodies.instanceMatrix.needsUpdate = true;
  skylineCaps.instanceMatrix.needsUpdate = true;
  if (skylineBodies.instanceColor) skylineBodies.instanceColor.needsUpdate = true;
  skylineBodies.computeBoundingSphere();
  skylineCaps.computeBoundingSphere();
  group.add(skylineBodies, skylineCaps);
  geometries.push(skyBodyGeo, skyCapGeo);
  materials.push(skyBodyMat, skyCapMat);

  // Iconic California Palm Trees swaying along the plaza & boulevard!
  const palmTrunkMat = new THREE.MeshStandardMaterial({
    map: textures.palmBarkMap,
    roughness: 0.9,
    metalness: 0.04,
  });
  const palmFrondMat = new THREE.MeshStandardMaterial({
    map: textures.palmFrondMap,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.68,
    metalness: 0.04,
  });
  materials.push(palmTrunkMat, palmFrondMat);

  const palmCoords: Array<[number, number, number, number, number]> = [
    [-12.2, -12.2, 8.6, 0.7, -0.4],
    [12.2, -12.2, 9.2, -0.5, 0.6],
    [-12.2, 12.2, 8.2, -0.6, -0.5],
    [12.2, 12.2, 9.0, 0.65, 0.45],
    [-26.0, -9.8, 10.2, 0.9, 0.3],
    [26.0, -9.8, 9.5, -0.75, -0.4],
    [-26.0, 9.8, 8.8, -0.4, 0.85],
    [26.0, 9.8, 9.8, 0.5, -0.7],
    [-7.4, 24.5, 10.6, -0.8, 0.3],
    [7.4, 24.5, 9.4, 0.7, -0.5],
    [-7.4, -22.5, 9.8, 0.6, 0.4],
    [7.4, -22.5, 10.4, -0.65, -0.35],
  ];
  const palmCrowns: Array<{ crown: THREE.Group; phase: number }> = [];
  const planterGeo = new THREE.CylinderGeometry(1.05, 1.15, 0.46, 8);
  const planterMat = new THREE.MeshStandardMaterial({ color: 0xbcb3a4, roughness: 0.86 });
  const soilGeo = new THREE.CylinderGeometry(0.92, 0.92, 0.08, 8);
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.95 });
  geometries.push(planterGeo, soilGeo);
  materials.push(planterMat, soilMat);

  palmCoords.forEach(([px, pz, ph, lx, lz], idx) => {
    const planter = new THREE.Mesh(planterGeo, planterMat);
    planter.position.set(px, 0.23, pz);
    planter.castShadow = true;
    planter.receiveShadow = true;
    const soil = new THREE.Mesh(soilGeo, soilMat);
    soil.position.set(px, 0.45, pz);
    group.add(planter, soil);

    const palm = createCaliforniaPalmTree(px, pz, ph, lx, lz, textures, palmTrunkMat, palmFrondMat, geometries);
    group.add(palm.group);
    palmCrowns.push({ crown: palm.crown, phase: palm.phase });

    colliders.push({
      id: `Palm Planter ${idx + 1}`,
      minX: px - 1.0,
      maxX: px + 1.0,
      minY: 0,
      maxY: 0.5,
      minZ: pz - 1.0,
      maxZ: pz + 1.0,
      walkableTop: true,
    });
  });

  // Realistic Curved Streetlamps with warm sodium pools (reactive to Time of Day)
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.72 });
  const lampHeadMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    emissive: 0xffd185,
    emissiveIntensity: initCfg.lampEmissive,
    roughness: 0.15,
  });
  const lampPoolMat = new THREE.MeshBasicMaterial({
    map: textures.lampGlowMap,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: initCfg.lampPoolOpacity,
  });
  const lampCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 4.0, 0),
    new THREE.Vector3(0, 5.1, 0.35),
    new THREE.Vector3(0, 5.3, 1.35),
  ]);
  const poleGeo = new THREE.TubeGeometry(lampCurve, 12, 0.08, 8, false);
  const headGeo = new THREE.BoxGeometry(0.32, 0.12, 0.65);
  const poolGeo = new THREE.PlaneGeometry(6.2, 6.2);
  geometries.push(poleGeo, headGeo, poolGeo);
  materials.push(poleMat, lampHeadMat, lampPoolMat);

  const lampSpecs: Array<[number, number, number]> = [
    [-6.2, 14.5, 0],
    [6.2, 14.5, 0],
    [-6.2, -14.5, Math.PI],
    [6.2, -14.5, Math.PI],
    [-14.5, -6.2, Math.PI / 2],
    [-14.5, 6.2, Math.PI / 2],
    [14.5, -6.2, -Math.PI / 2],
    [14.5, 6.2, -Math.PI / 2],
    [-6.2, 28, 0],
    [6.2, 28, 0],
  ];
  for (const [lx, lz, rot] of lampSpecs) {
    const lamp = new THREE.Group();
    lamp.position.set(lx, 0, lz);
    lamp.rotation.y = rot;
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.castShadow = true;
    const head = new THREE.Mesh(headGeo, lampHeadMat);
    head.position.set(0, 5.24, 1.35);
    const pool = new THREE.Mesh(poolGeo, lampPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.055, 1.45);
    lamp.add(pole, head, pool);
    group.add(lamp);
  }

  // Animated Los Santos Traffic Signal Gantries at North & South Plaza Crossings
  const sigRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 });
  const sigAmberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.2 });
  const sigGreenMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.2 });
  const sigBoxGeo = new THREE.BoxGeometry(0.45, 1.25, 0.36);
  const sigLensGeo = new THREE.CircleGeometry(0.14, 12);
  const gantryPostGeo = new THREE.CylinderGeometry(0.12, 0.14, 5.8, 8);
  const gantryArmGeo = new THREE.CylinderGeometry(0.08, 0.1, 4.4, 8);
  geometries.push(sigBoxGeo, sigLensGeo, gantryPostGeo, gantryArmGeo);
  materials.push(sigRedMat, sigAmberMat, sigGreenMat);

  for (const [gx, gz, rotY] of [
    [-7.8, 17.5, Math.PI / 2],
    [7.8, -17.5, -Math.PI / 2],
  ] as Array<[number, number, number]>) {
    const gantry = new THREE.Group();
    gantry.position.set(gx, 0, gz);
    gantry.rotation.y = rotY;
    const post = new THREE.Mesh(gantryPostGeo, poleMat);
    post.position.y = 2.9;
    post.castShadow = true;
    const arm = new THREE.Mesh(gantryArmGeo, poleMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(2.1, 5.4, 0);
    const box = new THREE.Mesh(sigBoxGeo, poleMat);
    box.position.set(3.4, 5.1, 0);
    const rLens = new THREE.Mesh(sigLensGeo, sigRedMat);
    rLens.position.set(3.4, 5.45, 0.19);
    const aLens = new THREE.Mesh(sigLensGeo, sigAmberMat);
    aLens.position.set(3.4, 5.1, 0.19);
    const gLens = new THREE.Mesh(sigLensGeo, sigGreenMat);
    gLens.position.set(3.4, 4.75, 0.19);
    gantry.add(post, arm, box, rLens, aLens, gLens);
    group.add(gantry);
  }

  // Street Props: Red Fire Hydrants & Modern Park Benches
  const hydrantMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38, metalness: 0.35 });
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.8 });
  const hydrantBodyGeo = new THREE.CylinderGeometry(0.14, 0.17, 0.68, 10);
  const hydrantCapGeo = new THREE.SphereGeometry(0.16, 10, 8);
  const benchSeatGeo = new THREE.BoxGeometry(1.85, 0.1, 0.56);
  const benchLegGeo = new THREE.BoxGeometry(0.12, 0.44, 0.52);
  geometries.push(hydrantBodyGeo, hydrantCapGeo, benchSeatGeo, benchLegGeo);
  materials.push(hydrantMat, benchWoodMat);

  for (const [hx, hz] of [
    [-13.0, 4.2],
    [13.0, -4.2],
    [-4.2, 13.0],
  ]) {
    const h = new THREE.Group();
    h.position.set(hx, 0, hz);
    const hb = new THREE.Mesh(hydrantBodyGeo, hydrantMat);
    hb.position.y = 0.34;
    hb.castShadow = true;
    const hc = new THREE.Mesh(hydrantCapGeo, hydrantMat);
    hc.position.y = 0.68;
    h.add(hb, hc);
    group.add(h);
  }

  for (const [bx, bz, rot] of [
    [-8.6, 11.4, 0],
    [8.6, 11.4, 0],
    [-10.2, -9.2, Math.PI / 2],
  ]) {
    const bench = new THREE.Group();
    bench.position.set(bx, 0.08, bz);
    bench.rotation.y = rot;
    const seat = new THREE.Mesh(benchSeatGeo, benchWoodMat);
    seat.position.y = 0.46;
    seat.castShadow = true;
    const legL = new THREE.Mesh(benchLegGeo, poleMat);
    legL.position.set(-0.72, 0.22, 0);
    const legR = new THREE.Mesh(benchLegGeo, poleMat);
    legR.position.set(0.72, 0.22, 0);
    bench.add(seat, legL, legR);
    group.add(bench);
  }

  // Collectible Golden Velocity Shards (6 across the district)
  const shardGeo = new THREE.OctahedronGeometry(0.4, 0);
  const shardMat = new THREE.MeshPhysicalMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.45,
    roughness: 0.1,
    metalness: 0.85,
    clearcoat: 1.0,
  });
  geometries.push(shardGeo);
  materials.push(shardMat);

  const shardCoords: Array<[number, number, number]> = [
    [0, 1.25, -6.0],
    [-7.5, 1.25, 7.0],
    [9.5, 1.25, 4.0],
    [-14.5, 1.35, -14.5],
    [15.0, 1.35, 14.5],
    [-1.8, 3.65, -6.2],
  ];
  const shards: VelocityShard[] = shardCoords.map(([sx, sy, sz], idx) => {
    const mesh = new THREE.Mesh(shardGeo, shardMat);
    mesh.position.set(sx, sy, sz);
    mesh.castShadow = true;
    group.add(mesh);
    return { id: idx + 1, mesh, position: new THREE.Vector3(sx, sy, sz), collected: false };
  });

  // Architectural Stepped Parkour Terraces & Cargo Crates (preserving colliders)
  const platformSpecs: Array<[string, number, number, number, number, number, number]> = [
    ['Step Terrace A', -5.5, -2.5, 3.2, 0.85, 3.2, 0xd4cdc0],
    ['Step Terrace B', -5.5, -6.2, 3.2, 1.7, 3.2, 0xc7bfb0],
    ['Step Terrace C', -1.8, -6.2, 3.2, 2.55, 3.2, 0xe8b05c],
    ['Cargo Crate 1', 6.5, 3.5, 2.2, 1.1, 2.2, 0x64748b],
    ['Cargo Crate 2', 8.8, 1.8, 2.0, 1.75, 2.0, 0xc2410c],
    ['Traffic Barrier East', 10.5, -6.0, 1.0, 1.1, 5.2, 0xd97706],
  ];
  const capMat = new THREE.MeshStandardMaterial({ color: 0x3f4652, roughness: 0.6, metalness: 0.3 });
  materials.push(capMat);
  for (const [id, x, z, w, h, d, bodyColor] of platformSpecs) {
    const platGroup = new THREE.Group();
    platGroup.position.set(x, 0, z);
    const baseGeo = new THREE.BoxGeometry(w, h, d);
    const baseMat = new THREE.MeshStandardMaterial({
      map: textures.techPanelMap,
      color: bodyColor,
      roughness: 0.68,
      metalness: 0.14,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = h / 2;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;

    const capHeight = 0.06;
    const capGeo = new THREE.BoxGeometry(w + 0.08, capHeight, d + 0.08);
    const capMesh = new THREE.Mesh(capGeo, capMat);
    capMesh.position.y = h + capHeight / 2;
    capMesh.castShadow = true;
    capMesh.receiveShadow = true;
    platGroup.add(baseMesh, capMesh);
    geometries.push(baseGeo, capGeo);
    materials.push(baseMat);
    group.add(platGroup);
    colliders.push({
      id,
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: 0,
      maxY: h + capHeight,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      walkableTop: true,
    });
  }

  // Plaza Focal Piece: Sunlit Reflecting Fountain & Kinetic Gold/Bronze Sculpture
  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(7.5, 0, -8.5);
  const basinGeo = new THREE.CylinderGeometry(2.15, 2.32, 0.55, 24);
  const basinMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.72 });
  const basin = new THREE.Mesh(basinGeo, basinMat);
  basin.position.y = 0.275;
  basin.castShadow = true;
  basin.receiveShadow = true;

  const waterGeo = new THREE.CircleGeometry(1.9, 24);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a82a8,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    envMapIntensity: 1.4,
  });
  const poolWater = new THREE.Mesh(waterGeo, waterMat);
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.y = 0.56;

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9a13b,
    metalness: 0.94,
    roughness: 0.18,
    clearcoat: 0.8,
  });
  const ringOuterGeo = new THREE.TorusGeometry(1.05, 0.08, 12, 32);
  const ringMidGeo = new THREE.TorusGeometry(0.75, 0.06, 12, 28);
  const orbGeo = new THREE.OctahedronGeometry(0.32, 0);
  const ringOuter = new THREE.Mesh(ringOuterGeo, goldMat);
  ringOuter.position.y = 2.05;
  ringOuter.castShadow = true;
  const ringMid = new THREE.Mesh(ringMidGeo, goldMat);
  ringMid.position.y = 2.05;
  const coreOrb = new THREE.Mesh(orbGeo, shardMat);
  coreOrb.position.y = 2.05;
  beaconGroup.add(basin, poolWater, ringOuter, ringMid, coreOrb);
  group.add(beaconGroup);
  geometries.push(basinGeo, waterGeo, ringOuterGeo, ringMidGeo, orbGeo);
  materials.push(basinMat, waterMat, goldMat);
  colliders.push({
    id: 'Plaza Fountain Sculpture',
    minX: 7.5 - 2.15,
    maxX: 7.5 + 2.15,
    minY: 0,
    maxY: 3.1,
    minZ: -8.5 - 2.15,
    maxZ: -8.5 + 2.15,
    walkableTop: false,
  });

  // Vehicles (Supercars, Street Bike, Ambient Boulevard Traffic & Helicopters)
  const vehicles = createVehicleAssets();
  vehicles.setTimeOfDay('golden');
  group.add(vehicles.group);
  colliders.push(...vehicles.colliders);

  // Invisible district bounds so players cannot walk into the deep ocean void
  const limit = 41.5;
  const wallThickness = 2;
  colliders.push(
    { id: 'North Seawall', minX: -limit, maxX: limit, minY: 0, maxY: 6, minZ: -limit - wallThickness, maxZ: -limit, walkableTop: false },
    { id: 'South Seawall', minX: -limit, maxX: limit, minY: 0, maxY: 6, minZ: limit, maxZ: limit + wallThickness, walkableTop: false },
    { id: 'West Seawall', minX: -limit - wallThickness, maxX: -limit, minY: 0, maxY: 6, minZ: -limit, maxZ: limit, walkableTop: false },
    { id: 'East Seawall', minX: limit, maxX: limit + wallThickness, minY: 0, maxY: 6, minZ: -limit, maxZ: limit, walkableTop: false },
  );

  function setTimeOfDay(preset: TimeOfDayPreset): SkyLightingConfig {
    const cfg = TIME_OF_DAY_CONFIGS[preset];
    sky.applyConfig(cfg);
    ocean.applyConfig(cfg);
    hemi.color.setHex(cfg.hemiSky);
    hemi.groundColor.setHex(cfg.hemiGround);
    hemi.intensity = cfg.hemiIntensity;
    keyLight.color.setHex(cfg.sunColor);
    keyLight.intensity = cfg.sunIntensity;
    keyLight.position.copy(cfg.sunDir).multiplyScalar(68);
    rimLight.intensity = preset === 'night' ? 0.55 : 0.72;

    for (const m of buildingEmissiveMats) {
      m.emissiveIntensity = cfg.windowEmissive;
    }
    lampHeadMat.emissiveIntensity = cfg.lampEmissive;
    lampPoolMat.opacity = cfg.lampPoolOpacity;
    vehicles.setTimeOfDay(preset);
    return cfg;
  }

  return {
    group,
    colliders,
    vehicles,
    shards,
    skyMesh: sky.mesh,
    setTimeOfDay,
    update(elapsed: number, dt: number, activeVehicle: VehicleEntity | null, input: InputState) {
      sky.update(elapsed);
      ocean.update(elapsed);
      vehicles.update(elapsed, dt, activeVehicle, input);

      // Gentle California coastal breeze in palm crowns
      for (const p of palmCrowns) {
        p.crown.rotation.z = Math.sin(elapsed * 1.15 + p.phase) * 0.055;
        p.crown.rotation.x = Math.cos(elapsed * 0.9 + p.phase) * 0.035;
      }

      // Live traffic signal phase cycle
      const cycle = elapsed % 9.0;
      if (cycle < 4.0) {
        sigGreenMat.emissiveIntensity = 2.0;
        sigAmberMat.emissiveIntensity = 0.1;
        sigRedMat.emissiveIntensity = 0.1;
      } else if (cycle < 5.2) {
        sigGreenMat.emissiveIntensity = 0.1;
        sigAmberMat.emissiveIntensity = 2.0;
        sigRedMat.emissiveIntensity = 0.1;
      } else {
        sigGreenMat.emissiveIntensity = 0.1;
        sigAmberMat.emissiveIntensity = 0.1;
        sigRedMat.emissiveIntensity = 2.0;
      }

      // Kinetic fountain sculpture rotation
      ringOuter.rotation.y = elapsed * 0.6;
      ringOuter.rotation.x = Math.sin(elapsed * 0.5) * 0.25;
      ringMid.rotation.x = elapsed * 0.85;
      coreOrb.rotation.y = -elapsed * 1.2;
      coreOrb.position.y = 2.05 + Math.sin(elapsed * 2.0) * 0.12;

      // Floating collectible Velocity Shards
      for (const shard of shards) {
        if (!shard.collected) {
          shard.mesh.rotation.y = elapsed * 2.0;
          shard.mesh.rotation.x = Math.sin(elapsed * 1.4) * 0.3;
          shard.mesh.position.y = shard.position.y + Math.sin(elapsed * 2.8 + shard.id) * 0.16;
        }
      }
    },
    dispose() {
      sky.dispose();
      ocean.dispose();
      vehicles.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
