import * as THREE from 'three';
import { AabbCollider, InputState, TimeOfDayPreset } from './types';

export interface VehicleEntity {
  id: string;
  group: THREE.Group;
  bodyPivot: THREE.Group;
  position: THREE.Vector3;
  rotationY: number;
  speed: number;
  maxSpeed: number;
  isHover: boolean;
  wheelMeshes: THREE.Object3D[];
  frontWheelPivots: THREE.Group[];
  headlightMats: THREE.MeshStandardMaterial[];
  taillightMat: THREE.MeshStandardMaterial;
  beamGroup?: THREE.Group;
  collider: AabbCollider;
  initialX: number;
  initialZ: number;
  initialRotY: number;
}

export interface TrafficAgent {
  group: THREE.Group;
  wheelMeshes: THREE.Object3D[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  laneRadius: number;
  dir: number;
  angle: number;
  speed: number;
  x: number;
  z: number;
}

export interface VehicleSceneAssets {
  group: THREE.Group;
  colliders: AabbCollider[];
  vehicles: VehicleEntity[];
  traffic: TrafficAgent[];
  setTimeOfDay: (preset: TimeOfDayPreset) => void;
  update: (elapsed: number, dt: number, activeVehicle: VehicleEntity | null, input: InputState) => void;
  reset: () => void;
  dispose: () => void;
}

function createAlloyWheel(
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  caliperMat: THREE.Material,
  geometries: THREE.BufferGeometry[],
  isLeft: boolean,
): { pivot: THREE.Group; spinner: THREE.Group } {
  const pivot = new THREE.Group();
  const spinner = new THREE.Group();

  const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.25, 24);
  const rimBarrelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.26, 20);
  const hubGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.28, 12);
  const spokeGeo = new THREE.BoxGeometry(0.036, 0.42, 0.04);
  const caliperGeo = new THREE.BoxGeometry(0.08, 0.16, 0.14);
  geometries.push(tireGeo, rimBarrelGeo, hubGeo, spokeGeo, caliperGeo);

  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;

  const rim = new THREE.Mesh(rimBarrelGeo, rimMat);
  rim.rotation.z = Math.PI / 2;

  const hub = new THREE.Mesh(hubGeo, rimMat);
  hub.rotation.z = Math.PI / 2;

  spinner.add(tire, rim, hub);

  const faceX = isLeft ? -0.125 : 0.125;
  for (let i = 0; i < 5; i += 1) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.position.x = faceX;
    spoke.rotation.x = (i / 5) * Math.PI * 2;
    spinner.add(spoke);
  }

  const caliper = new THREE.Mesh(caliperGeo, caliperMat);
  caliper.position.set(isLeft ? -0.09 : 0.09, 0.06, -0.14);

  pivot.add(spinner, caliper);
  return { pivot, spinner };
}

function createVSpecSupercar(
  x: number,
  z: number,
  rotY: number,
  paintHex: number,
  caliperHex: number,
  id: string,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): { group: THREE.Group; entity: VehicleEntity } {
  const car = new THREE.Group();
  car.position.set(x, 0, z);
  car.rotation.y = rotY;

  const bodyPivot = new THREE.Group();
  car.add(bodyPivot);

  // Authentic automotive metallic clearcoat paint
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 1.0,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x1e2229,
    roughness: 0.42,
    metalness: 0.45,
  });
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe2ea,
    metalness: 0.96,
    roughness: 0.14,
    clearcoat: 0.5,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x101824,
    roughness: 0.06,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.72,
  });
  const interiorMat = new THREE.MeshStandardMaterial({
    color: 0x26262a,
    roughness: 0.88,
    metalness: 0.04,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.88,
    metalness: 0.04,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: caliperHex,
    roughness: 0.28,
    metalness: 0.4,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff4d6,
    emissiveIntensity: 1.1,
    roughness: 0.08,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.85,
    roughness: 0.14,
  });
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    roughness: 0.5,
    metalness: 0.1,
  });
  materials.push(
    paintMat,
    carbonMat,
    chromeMat,
    glassMat,
    interiorMat,
    tireMat,
    caliperMat,
    headlightMat,
    taillightMat,
    plateMat,
  );

  // Sculpted GTA V exotic coupe side profile (forward is +Z after rotateY)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.18, 0.25);
  bodyShape.lineTo(2.14, 0.22);
  bodyShape.lineTo(2.28, 0.50);
  bodyShape.lineTo(1.86, 0.76);
  bodyShape.lineTo(0.84, 0.87);
  bodyShape.lineTo(0.28, 1.21);
  bodyShape.lineTo(-1.04, 1.20);
  bodyShape.lineTo(-1.92, 0.90);
  bodyShape.lineTo(-2.26, 0.56);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.075,
    bevelSegments: 3,
  });
  bodyGeo.translate(0, 0, -0.86);
  bodyGeo.rotateY(Math.PI / 2);
  geometries.push(bodyGeo);

  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyPivot.add(bodyMesh);

  // Underbody splitter & rocker skirts
  const skirtGeo = new THREE.BoxGeometry(1.96, 0.14, 4.46);
  const splitterGeo = new THREE.BoxGeometry(1.92, 0.06, 0.36);
  const grilleGeo = new THREE.BoxGeometry(1.22, 0.22, 0.08);
  const hoodVentGeo = new THREE.BoxGeometry(0.92, 0.03, 0.55);
  const canopyGeo = new THREE.BoxGeometry(1.48, 0.38, 1.88);
  const seatGeo = new THREE.BoxGeometry(0.42, 0.32, 0.42);
  const mirrorArmGeo = new THREE.BoxGeometry(0.22, 0.05, 0.1);
  const mirrorHousingGeo = new THREE.BoxGeometry(0.18, 0.1, 0.14);
  const spoilerWingGeo = new THREE.BoxGeometry(1.82, 0.06, 0.3);
  const spoilerPostGeo = new THREE.BoxGeometry(0.06, 0.22, 0.18);
  const headlightLensGeo = new THREE.BoxGeometry(0.38, 0.1, 0.12);
  const taillightLensGeo = new THREE.BoxGeometry(0.56, 0.09, 0.09);
  const plateGeo = new THREE.BoxGeometry(0.34, 0.14, 0.03);
  const exhaustGeo = new THREE.CylinderGeometry(0.075, 0.085, 0.22, 12);
  const diffuserGeo = new THREE.BoxGeometry(1.42, 0.14, 0.14);

  geometries.push(
    skirtGeo,
    splitterGeo,
    grilleGeo,
    hoodVentGeo,
    canopyGeo,
    seatGeo,
    mirrorArmGeo,
    mirrorHousingGeo,
    spoilerWingGeo,
    spoilerPostGeo,
    headlightLensGeo,
    taillightLensGeo,
    plateGeo,
    exhaustGeo,
    diffuserGeo,
  );

  const skirt = new THREE.Mesh(skirtGeo, carbonMat);
  skirt.position.set(0, 0.22, 0);
  skirt.castShadow = true;

  const splitter = new THREE.Mesh(splitterGeo, carbonMat);
  splitter.position.set(0, 0.21, 2.18);

  const grille = new THREE.Mesh(grilleGeo, carbonMat);
  grille.position.set(0, 0.4, 2.26);

  const hoodVent = new THREE.Mesh(hoodVentGeo, carbonMat);
  hoodVent.position.set(0, 0.86, 1.3);
  hoodVent.rotation.x = 0.12;

  const canopy = new THREE.Mesh(canopyGeo, glassMat);
  canopy.position.set(0, 1.04, -0.2);

  // Interior bucket seats silhouette visible through tinted glass
  const seatL = new THREE.Mesh(seatGeo, interiorMat);
  seatL.position.set(-0.34, 0.88, -0.35);
  const seatR = new THREE.Mesh(seatGeo, interiorMat);
  seatR.position.set(0.34, 0.88, -0.35);

  // Side mirrors
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(mirrorArmGeo, carbonMat);
    arm.position.set(side * 0.94, 0.9, 0.56);
    const housing = new THREE.Mesh(mirrorHousingGeo, paintMat);
    housing.position.set(side * 1.02, 0.92, 0.54);
    bodyPivot.add(arm, housing);
  }

  // Subtle street spoiler
  const spoiler = new THREE.Mesh(spoilerWingGeo, carbonMat);
  spoiler.position.set(0, 1.18, -2.02);
  spoiler.castShadow = true;
  const postL = new THREE.Mesh(spoilerPostGeo, carbonMat);
  postL.position.set(-0.56, 1.04, -2.0);
  const postR = new THREE.Mesh(spoilerPostGeo, carbonMat);
  postR.position.set(0.56, 1.04, -2.0);

  // Split LED projector headlights
  const hlL = new THREE.Mesh(headlightLensGeo, headlightMat);
  hlL.position.set(-0.62, 0.58, 2.21);
  hlL.rotation.y = 0.18;
  const hlR = new THREE.Mesh(headlightLensGeo, headlightMat);
  hlR.position.set(0.62, 0.58, 2.21);
  hlR.rotation.y = -0.18;

  // Rear LED taillights + diffuser + license plate
  const tlL = new THREE.Mesh(taillightLensGeo, taillightMat);
  tlL.position.set(-0.58, 0.72, -2.26);
  const tlR = new THREE.Mesh(taillightLensGeo, taillightMat);
  tlR.position.set(0.58, 0.72, -2.26);

  const diffuser = new THREE.Mesh(diffuserGeo, carbonMat);
  diffuser.position.set(0, 0.34, -2.22);

  const plateRear = new THREE.Mesh(plateGeo, plateMat);
  plateRear.position.set(0, 0.52, -2.28);

  bodyPivot.add(
    skirt,
    splitter,
    grille,
    hoodVent,
    canopy,
    seatL,
    seatR,
    spoiler,
    postL,
    postR,
    hlL,
    hlR,
    tlL,
    tlR,
    diffuser,
    plateRear,
  );

  // Quad chrome exhaust pipes
  for (const ex of [-0.52, -0.34, 0.34, 0.52]) {
    const exhaust = new THREE.Mesh(exhaustGeo, chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(ex, 0.33, -2.28);
    bodyPivot.add(exhaust);
  }

  // Soft headlight ground cones (shown stronger at golden hour & night)
  const beamGroup = new THREE.Group();
  const beamGeo = new THREE.ConeGeometry(1.5, 6.5, 16, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff3d0,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  geometries.push(beamGeo);
  materials.push(beamMat);
  for (const bx of [-0.62, 0.62]) {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.rotation.x = -Math.PI / 2 + 0.08;
    beam.position.set(bx, 0.48, 5.4);
    beamGroup.add(beam);
  }
  car.add(beamGroup);

  // Soft contact shadow directly underneath car
  const shadowGeo = new THREE.PlaneGeometry(2.7, 5.1);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x05070c,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.032;
  car.add(shadowPlane);
  geometries.push(shadowGeo);
  materials.push(shadowMat);

  // Multi-spoke alloy wheels with live steering & spin
  const wheelMeshes: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const wheelCoords: Array<[number, number, boolean]> = [
    [-0.95, 1.38, true],
    [0.95, 1.38, true],
    [-0.95, -1.36, false],
    [0.95, -1.36, false],
  ];
  for (const [wx, wz, isFront] of wheelCoords) {
    const { pivot, spinner } = createAlloyWheel(tireMat, chromeMat, caliperMat, geometries, wx < 0);
    pivot.position.set(wx, 0.36, wz);
    car.add(pivot);
    wheelMeshes.push(spinner);
    if (isFront) frontWheelPivots.push(pivot);
  }

  const collider: AabbCollider = {
    id,
    minX: x - 1.35,
    maxX: x + 1.35,
    minY: 0,
    maxY: 1.32,
    minZ: z - 2.35,
    maxZ: z + 2.35,
    walkableTop: true,
  };

  const entity: VehicleEntity = {
    id,
    group: car,
    bodyPivot,
    position: new THREE.Vector3(x, 0, z),
    rotationY: rotY,
    speed: 0,
    maxSpeed: 22.0,
    isHover: false,
    wheelMeshes,
    frontWheelPivots,
    headlightMats: [headlightMat],
    taillightMat,
    beamGroup,
    collider,
    initialX: x,
    initialZ: z,
    initialRotY: rotY,
  };

  return { group: car, entity };
}

function createStreetBike(
  x: number,
  z: number,
  rotY: number,
  id: string,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): { group: THREE.Group; entity: VehicleEntity } {
  const bike = new THREE.Group();
  bike.position.set(x, 0, z);
  bike.rotation.y = rotY;

  const bodyPivot = new THREE.Group();
  bike.add(bodyPivot);

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0xf97316,
    metalness: 0.68,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e242d,
    roughness: 0.45,
    metalness: 0.72,
  });
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    metalness: 0.96,
    roughness: 0.14,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x14161a,
    roughness: 0.88,
    metalness: 0.05,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff5d6,
    emissiveIntensity: 1.2,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.9,
  });
  const shieldMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    transparent: true,
    opacity: 0.72,
    clearcoat: 1.0,
  });
  materials.push(hullMat, frameMat, chromeMat, tireMat, headlightMat, taillightMat, shieldMat);

  const hullGeo = new THREE.CapsuleGeometry(0.22, 1.22, 6, 12);
  const cowlingGeo = new THREE.BoxGeometry(0.42, 0.34, 0.85);
  const seatGeo = new THREE.BoxGeometry(0.3, 0.11, 0.62);
  const barGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8);
  const windscreenGeo = new THREE.BoxGeometry(0.36, 0.28, 0.05);
  const forkGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.74, 8);
  const wheelGeo = new THREE.TorusGeometry(0.28, 0.085, 10, 22);
  const rimGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.06, 12);
  const hlGeo = new THREE.BoxGeometry(0.22, 0.1, 0.08);
  const tlGeo = new THREE.BoxGeometry(0.2, 0.06, 0.06);
  const exhaustGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.72, 10);
  geometries.push(hullGeo, cowlingGeo, seatGeo, barGeo, windscreenGeo, forkGeo, wheelGeo, rimGeo, hlGeo, tlGeo, exhaustGeo);

  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.rotation.x = Math.PI / 2;
  hull.position.set(0, 0.72, 0);
  hull.castShadow = true;

  const cowling = new THREE.Mesh(cowlingGeo, hullMat);
  cowling.position.set(0, 0.84, 0.45);
  const seat = new THREE.Mesh(seatGeo, frameMat);
  seat.position.set(0, 0.86, -0.35);

  const handlebar = new THREE.Mesh(barGeo, chromeMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.06, 0.56);

  const windscreen = new THREE.Mesh(windscreenGeo, shieldMat);
  windscreen.rotation.x = -0.65;
  windscreen.position.set(0, 1.12, 0.72);

  const forkL = new THREE.Mesh(forkGeo, chromeMat);
  forkL.rotation.x = -0.35;
  forkL.position.set(-0.1, 0.68, 0.72);
  const forkR = new THREE.Mesh(forkGeo, chromeMat);
  forkR.rotation.x = -0.35;
  forkR.position.set(0.1, 0.68, 0.72);

  const hl = new THREE.Mesh(hlGeo, headlightMat);
  hl.position.set(0, 0.86, 0.89);
  const tl = new THREE.Mesh(tlGeo, taillightMat);
  tl.position.set(0, 0.86, -0.92);

  const exhaust = new THREE.Mesh(exhaustGeo, chromeMat);
  exhaust.rotation.x = Math.PI / 2 - 0.14;
  exhaust.position.set(0.22, 0.44, -0.58);

  const wheelMeshes: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  for (const wz of [-0.78, 0.88]) {
    const wp = new THREE.Group();
    wp.position.set(0, 0.36, wz);
    const spin = new THREE.Group();
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.rotation.y = Math.PI / 2;
    w.castShadow = true;
    const r = new THREE.Mesh(rimGeo, chromeMat);
    r.rotation.z = Math.PI / 2;
    spin.add(w, r);
    wp.add(spin);
    bodyPivot.add(wp);
    wheelMeshes.push(spin);
    if (wz > 0) frontWheelPivots.push(wp);
  }

  bodyPivot.add(hull, cowling, seat, handlebar, windscreen, forkL, forkR, hl, tl, exhaust);

  const collider: AabbCollider = {
    id,
    minX: x - 0.75,
    maxX: x + 0.75,
    minY: 0,
    maxY: 1.15,
    minZ: z - 1.15,
    maxZ: z + 1.15,
    walkableTop: false,
  };

  const entity: VehicleEntity = {
    id,
    group: bike,
    bodyPivot,
    position: new THREE.Vector3(x, 0, z),
    rotationY: rotY,
    speed: 0,
    maxSpeed: 26.0,
    isHover: false,
    wheelMeshes,
    frontWheelPivots,
    headlightMats: [headlightMat],
    taillightMat,
    collider,
    initialX: x,
    initialZ: z,
    initialRotY: rotY,
  };

  return { group: bike, entity };
}

function createTrafficSedan(
  paintHex: number,
  laneRadius: number,
  dir: number,
  startAngle: number,
  speed: number,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): TrafficAgent {
  const group = new THREE.Group();

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    metalness: 0.55,
    roughness: 0.28,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });
  const cabinGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x162231,
    roughness: 0.1,
    metalness: 0.35,
    clearcoat: 1.0,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1e2228,
    roughness: 0.58,
    metalness: 0.3,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.9 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff3d0,
    emissiveIntensity: 0.85,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0xef4444,
    emissiveIntensity: 0.75,
  });
  materials.push(paintMat, cabinGlassMat, trimMat, tireMat, headlightMat, taillightMat);

  const lowerGeo = new THREE.BoxGeometry(1.82, 0.58, 4.15);
  const cabinGeo = new THREE.BoxGeometry(1.56, 0.52, 2.1);
  const bumperGeo = new THREE.BoxGeometry(1.84, 0.16, 4.24);
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14);
  const lightGeo = new THREE.BoxGeometry(0.34, 0.11, 0.06);
  geometries.push(lowerGeo, cabinGeo, bumperGeo, wheelGeo, lightGeo);

  const lower = new THREE.Mesh(lowerGeo, paintMat);
  lower.position.y = 0.56;
  lower.castShadow = true;
  lower.receiveShadow = true;

  const cabin = new THREE.Mesh(cabinGeo, cabinGlassMat);
  cabin.position.set(0, 1.06, -0.18);
  cabin.castShadow = true;

  const bumper = new THREE.Mesh(bumperGeo, trimMat);
  bumper.position.y = 0.28;

  const hlL = new THREE.Mesh(lightGeo, headlightMat);
  hlL.position.set(-0.62, 0.56, 2.09);
  const hlR = new THREE.Mesh(lightGeo, headlightMat);
  hlR.position.set(0.62, 0.56, 2.09);

  const tlL = new THREE.Mesh(lightGeo, taillightMat);
  tlL.position.set(-0.62, 0.62, -2.09);
  const tlR = new THREE.Mesh(lightGeo, taillightMat);
  tlR.position.set(0.62, 0.62, -2.09);

  group.add(lower, cabin, bumper, hlL, hlR, tlL, tlR);

  const wheelMeshes: THREE.Object3D[] = [];
  for (const [wx, wz] of [
    [-0.9, 1.28],
    [0.9, 1.28],
    [-0.9, -1.28],
    [0.9, -1.28],
  ]) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.32, wz);
    group.add(w);
    wheelMeshes.push(w);
  }

  return {
    group,
    wheelMeshes,
    headlightMat,
    taillightMat,
    laneRadius,
    dir,
    angle: startAngle,
    speed,
    x: 0,
    z: 0,
  };
}

function createHelicopter(
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): { group: THREE.Group; mainRotor: THREE.Group; tailRotor: THREE.Mesh } {
  const heli = new THREE.Group();
  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    metalness: 0.45,
    roughness: 0.25,
    clearcoat: 0.9,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.32,
    metalness: 0.5,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.4,
    clearcoat: 1.0,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.6,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xf87171,
    emissive: 0xef4444,
    emissiveIntensity: 2.0,
  });
  materials.push(hullMat, stripeMat, glassMat, darkMat, beaconMat);

  const fuselageGeo = new THREE.CapsuleGeometry(0.65, 1.8, 6, 14);
  const tailGeo = new THREE.BoxGeometry(0.24, 0.26, 3.1);
  const finGeo = new THREE.BoxGeometry(0.12, 0.95, 0.45);
  const canopyGeo = new THREE.SphereGeometry(0.62, 12, 10);
  const skidGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.8, 8);
  const bladeGeo = new THREE.BoxGeometry(5.6, 0.04, 0.22);
  const tailBladeGeo = new THREE.BoxGeometry(0.04, 0.95, 0.12);
  const beaconGeo = new THREE.SphereGeometry(0.1, 8, 8);
  geometries.push(fuselageGeo, tailGeo, finGeo, canopyGeo, skidGeo, bladeGeo, tailBladeGeo, beaconGeo);

  const fuselage = new THREE.Mesh(fuselageGeo, hullMat);
  fuselage.rotation.x = Math.PI / 2;

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.18, 2.0), stripeMat);
  geometries.push(stripe.geometry);
  stripe.position.y = -0.1;

  const canopy = new THREE.Mesh(canopyGeo, glassMat);
  canopy.position.set(0, 0.08, 1.1);
  canopy.scale.set(0.95, 0.85, 1.0);

  const tail = new THREE.Mesh(tailGeo, hullMat);
  tail.position.set(0, 0.18, -2.5);

  const fin = new THREE.Mesh(finGeo, stripeMat);
  fin.position.set(0, 0.48, -3.9);

  const beacon = new THREE.Mesh(beaconGeo, beaconMat);
  beacon.position.set(0, 1.0, -3.9);

  const skidL = new THREE.Mesh(skidGeo, darkMat);
  skidL.rotation.x = Math.PI / 2;
  skidL.position.set(-0.68, -0.78, 0.1);
  const skidR = new THREE.Mesh(skidGeo, darkMat);
  skidR.rotation.x = Math.PI / 2;
  skidR.position.set(0.68, -0.78, 0.1);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 0.95, 0);
  const b1 = new THREE.Mesh(bladeGeo, darkMat);
  const b2 = new THREE.Mesh(bladeGeo, darkMat);
  b2.rotation.y = Math.PI / 2;
  mainRotor.add(b1, b2);

  const tailRotor = new THREE.Mesh(tailBladeGeo, darkMat);
  tailRotor.position.set(0.14, 0.52, -3.9);

  heli.add(fuselage, stripe, canopy, tail, fin, beacon, skidL, skidR, mainRotor, tailRotor);
  return { group: heli, mainRotor, tailRotor };
}

export function createVehicleAssets(): VehicleSceneAssets {
  const group = new THREE.Group();
  const colliders: AabbCollider[] = [];
  const vehicles: VehicleEntity[] = [];
  const traffic: TrafficAgent[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Parked Los Santos Exotic Supercars & Street Bike around Central Plaza
  const car1 = createVSpecSupercar(11.6, 5.4, Math.PI * 0.9, 0x0369a1, 0xfacc15, 'Comet GT Blue', geometries, materials);
  const car2 = createVSpecSupercar(-11.8, 9.2, -Math.PI * 0.16, 0xdc2626, 0xf8fafc, 'Infernus Crimson', geometries, materials);
  const bike = createStreetBike(-4.2, 7.6, Math.PI * 0.72, 'Bati Street Bike', geometries, materials);

  group.add(car1.group, car2.group, bike.group);
  vehicles.push(car1.entity, car2.entity, bike.entity);
  colliders.push(car1.entity.collider, car2.entity.collider, bike.entity.collider);

  // Ambient AI Traffic cruising the Ring Boulevard (outer & inner lanes)
  const trafficSpecs: Array<[number, number, number, number, number]> = [
    [0xf8fafc, 37.8, 1, 0.4, 9.5],
    [0x334155, 37.8, 1, 2.5, 8.8],
    [0xd97706, 37.8, 1, 4.6, 9.2],
    [0x0f766e, 33.4, -1, 1.3, 8.4],
    [0x991b1b, 33.4, -1, 4.1, 9.0],
  ];
  for (const [paint, radius, dir, startAng, speed] of trafficSpecs) {
    const agent = createTrafficSedan(paint, radius, dir, startAng, speed, geometries, materials);
    group.add(agent.group);
    traffic.push(agent);
  }

  // Two Los Santos Police/News Choppers circling high overhead
  const chopperA = createHelicopter(geometries, materials);
  const chopperB = createHelicopter(geometries, materials);
  group.add(chopperA.group, chopperB.group);

  let headlightIntensity = 1.1;
  let beamOpacity = 0.08;

  return {
    group,
    colliders,
    vehicles,
    traffic,
    setTimeOfDay(preset: TimeOfDayPreset) {
      if (preset === 'day') {
        headlightIntensity = 0.35;
        beamOpacity = 0.0;
      } else if (preset === 'golden') {
        headlightIntensity = 1.3;
        beamOpacity = 0.08;
      } else {
        headlightIntensity = 3.2;
        beamOpacity = 0.24;
      }
      for (const v of vehicles) {
        for (const m of v.headlightMats) m.emissiveIntensity = headlightIntensity;
        if (v.beamGroup) {
          v.beamGroup.visible = beamOpacity > 0.01;
          v.beamGroup.children.forEach((child) => {
            const mesh = child as THREE.Mesh;
            (mesh.material as THREE.MeshBasicMaterial).opacity = beamOpacity;
          });
        }
      }
      for (const t of traffic) {
        t.headlightMat.emissiveIntensity = headlightIntensity * 0.9;
        t.taillightMat.emissiveIntensity = preset === 'night' ? 2.1 : preset === 'golden' ? 1.25 : 0.45;
      }
    },
    update(elapsed: number, dt: number, activeVehicle: VehicleEntity | null, input: InputState) {
      const clampedDt = Math.min(dt, 0.05);

      // Player-driven vehicle physics, steering, suspension lean, brake lights & wheel spin
      if (activeVehicle) {
        let steer = -input.joystickX;
        let throttle = -input.joystickY;
        if (input.keys['KeyA'] || input.keys['ArrowLeft']) steer += 1;
        if (input.keys['KeyD'] || input.keys['ArrowRight']) steer -= 1;
        if (input.keys['KeyW'] || input.keys['ArrowUp']) throttle += 1;
        if (input.keys['KeyS'] || input.keys['ArrowDown']) throttle -= 1;
        steer = THREE.MathUtils.clamp(steer, -1, 1);
        throttle = THREE.MathUtils.clamp(throttle, -1, 1);

        const targetSpeed = throttle * activeVehicle.maxSpeed;
        const accelRate = Math.abs(throttle) > 0.05 ? 4.2 : 2.8;
        const prevSpeed = activeVehicle.speed;
        activeVehicle.speed = THREE.MathUtils.damp(activeVehicle.speed, targetSpeed, accelRate, clampedDt);

        // Steering scales realistically with speed (forward vs reverse)
        const speedFactor = THREE.MathUtils.clamp(Math.abs(activeVehicle.speed) / 4.5, 0, 1);
        const steerDir = activeVehicle.speed >= -0.05 ? 1 : -1;
        if (Math.abs(steer) > 0.01 && speedFactor > 0.02) {
          activeVehicle.rotationY += steer * steerDir * speedFactor * clampedDt * 2.1;
          activeVehicle.group.rotation.y = activeVehicle.rotationY;
        }

        // Front wheel visual steering turn
        for (const fp of activeVehicle.frontWheelPivots) {
          fp.rotation.y = THREE.MathUtils.damp(fp.rotation.y, steer * 0.42, 12, clampedDt);
        }

        // Move forward along car's +Z axis (matches sculpted hood & headlights)
        const fwdX = Math.sin(activeVehicle.rotationY);
        const fwdZ = Math.cos(activeVehicle.rotationY);

        activeVehicle.position.x = THREE.MathUtils.clamp(
          activeVehicle.position.x + fwdX * activeVehicle.speed * clampedDt,
          -38.5,
          38.5,
        );
        activeVehicle.position.z = THREE.MathUtils.clamp(
          activeVehicle.position.z + fwdZ * activeVehicle.speed * clampedDt,
          -38.5,
          38.5,
        );
        activeVehicle.group.position.copy(activeVehicle.position);

        // Body pitch/roll suspension feedback
        const accel = (activeVehicle.speed - prevSpeed) / Math.max(0.001, clampedDt);
        const targetPitch = THREE.MathUtils.clamp(-accel * 0.0055, -0.06, 0.06);
        const targetRoll = THREE.MathUtils.clamp(steer * speedFactor * 0.07, -0.09, 0.09);
        activeVehicle.bodyPivot.rotation.x = THREE.MathUtils.damp(activeVehicle.bodyPivot.rotation.x, targetPitch, 10, clampedDt);
        activeVehicle.bodyPivot.rotation.z = THREE.MathUtils.damp(activeVehicle.bodyPivot.rotation.z, targetRoll, 10, clampedDt);

        // Brake / reverse lights glow bright red when braking
        const braking = throttle < -0.1 || (Math.abs(throttle) < 0.05 && Math.abs(activeVehicle.speed) > 1.0);
        activeVehicle.taillightMat.emissiveIntensity = braking ? 3.2 : 0.9;

        // Keep collider synced with new position
        activeVehicle.collider.minX = activeVehicle.position.x - 1.35;
        activeVehicle.collider.maxX = activeVehicle.position.x + 1.35;
        activeVehicle.collider.minZ = activeVehicle.position.z - 2.35;
        activeVehicle.collider.maxZ = activeVehicle.position.z + 2.35;

        // Spin all wheels proportionally to linear velocity
        for (const w of activeVehicle.wheelMeshes) {
          w.rotation.x += (activeVehicle.speed * clampedDt) / 0.36;
        }
      } else {
        for (const v of vehicles) {
          v.bodyPivot.rotation.x = THREE.MathUtils.damp(v.bodyPivot.rotation.x, 0, 8, clampedDt);
          v.bodyPivot.rotation.z = THREE.MathUtils.damp(v.bodyPivot.rotation.z, 0, 8, clampedDt);
          v.taillightMat.emissiveIntensity = beamOpacity > 0.15 ? 1.8 : 0.75;
        }
      }

      // Ambient boulevard traffic loop (smooth circular rounded-square boulevard path)
      for (const t of traffic) {
        const angularSpeed = (t.speed / t.laneRadius) * t.dir;
        t.angle += angularSpeed * clampedDt;
        const r = t.laneRadius;
        const ca = Math.cos(t.angle);
        const sa = Math.sin(t.angle);
        // Squircle path matches our square urban boulevard!
        const denom = Math.pow(Math.pow(Math.abs(ca), 3.6) + Math.pow(Math.abs(sa), 3.6), 1 / 3.6);
        const px = (ca / denom) * r;
        const pz = (sa / denom) * r;
        const dx = px - t.x;
        const dz = pz - t.z;
        t.x = px;
        t.z = pz;
        t.group.position.set(px, 0, pz);
        if (Math.hypot(dx, dz) > 0.0001) {
          t.group.rotation.y = Math.atan2(dx, dz);
        }
        for (const w of t.wheelMeshes) {
          w.rotation.x += (t.speed * clampedDt) / 0.32;
        }
      }

      // Orbiting helicopters high above Los Santos skyline
      const aAngle = elapsed * 0.19;
      chopperA.group.position.set(Math.cos(aAngle) * 38, 32 + Math.sin(elapsed * 1.1) * 0.9, Math.sin(aAngle) * 28);
      chopperA.group.rotation.y = -aAngle + Math.PI;
      chopperA.group.rotation.z = -0.12;
      chopperA.mainRotor.rotation.y = elapsed * 26;
      chopperA.tailRotor.rotation.x = elapsed * 32;

      const bAngle = -elapsed * 0.14 + Math.PI;
      chopperB.group.position.set(Math.cos(bAngle) * 48, 40 + Math.cos(elapsed * 0.9) * 1.1, Math.sin(bAngle) * 38);
      chopperB.group.rotation.y = -bAngle;
      chopperB.group.rotation.z = 0.1;
      chopperB.mainRotor.rotation.y = -elapsed * 24;
      chopperB.tailRotor.rotation.x = -elapsed * 30;
    },
    reset() {
      for (const v of vehicles) {
        v.position.set(v.initialX, 0, v.initialZ);
        v.rotationY = v.initialRotY;
        v.speed = 0;
        v.group.position.copy(v.position);
        v.group.rotation.y = v.rotationY;
        v.bodyPivot.rotation.set(0, 0, 0);
        v.collider.minX = v.initialX - 1.35;
        v.collider.maxX = v.initialX + 1.35;
        v.collider.minZ = v.initialZ - 2.35;
        v.collider.maxZ = v.initialZ + 2.35;
        for (const fp of v.frontWheelPivots) fp.rotation.y = 0;
      }
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
