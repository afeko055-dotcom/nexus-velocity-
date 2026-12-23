import * as THREE from 'three';

export interface SportsTextureSet {
  tennisCourtMap: THREE.CanvasTexture;
  tennisCourtNormal: THREE.DataTexture;
  netAlphaMap: THREE.CanvasTexture;
  basketballCourtMap: THREE.CanvasTexture;
  basketballLeatherMap: THREE.CanvasTexture;
  soccerPitchMap: THREE.CanvasTexture;
  soccerFullPitchMap: THREE.CanvasTexture;
  soccerBallMap: THREE.CanvasTexture;
  basketballFullCourtMap: THREE.CanvasTexture;
  squashFloorMap: THREE.CanvasTexture;
  golfFairwayMap: THREE.CanvasTexture;
  golfGreenMap: THREE.CanvasTexture;
  badmintonCourtMap: THREE.CanvasTexture;
  volleyballCourtMap: THREE.CanvasTexture;
  palmFrondMap: THREE.CanvasTexture;
  palmBarkMap: THREE.CanvasTexture;
  sponsorBannerMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function buildNormalFromGrain(size: number, anisotropy: number, strength: number): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (hash2D(x + 1, y) - hash2D(x - 1, y)) * strength;
      const dy = (hash2D(x, y + 1) - hash2D(x, y - 1)) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 12);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSportsTextures(maxAnisotropy: number): SportsTextureSet {
  const anisotropy = Math.max(1, Math.min(maxAnisotropy, 8));

  // 1. Grand Slam Regulation Tennis Hard Court (Outer Green + Inner Royal Blue + Crisp White Lines)
  // World mapping: plane width = 18m (X: -9..9), length = 34m (Z: -17..17)
  // Regulation singles court: width = 8.23m, doubles = 10.97m, length = 23.77m
  const tc = document.createElement('canvas');
  tc.width = 1024;
  tc.height = 1024;
  const tctx = tc.getContext('2d')!;
  // Outer apron US Open Emerald Green
  tctx.fillStyle = '#2d6a4f';
  tctx.fillRect(0, 0, 1024, 1024);

  // Fine acrylic surface grain
  for (let i = 0; i < 16000; i += 1) {
    const x = hash2D(i * 0.71, i * 1.19) * 1024;
    const y = hash2D(i * 1.37, i * 0.43) * 1024;
    tctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
    tctx.fillRect(x, y, 2, 2);
  }

  const worldToU = (x: number) => ((x + 9) / 18) * 1024;
  const worldToV = (z: number) => ((z + 17) / 34) * 1024;

  // Inner blue playing court (doubles footprint)
  const cx1 = worldToU(-5.485);
  const cx2 = worldToU(5.485);
  const cz1 = worldToV(-11.885);
  const cz2 = worldToV(11.885);

  const grad = tctx.createLinearGradient(0, cz1, 0, cz2);
  grad.addColorStop(0, '#1e5aa8');
  grad.addColorStop(0.5, '#2569bf');
  grad.addColorStop(1, '#1c539c');
  tctx.fillStyle = grad;
  tctx.fillRect(cx1, cz1, cx2 - cx1, cz2 - cz1);

  for (let i = 0; i < 10000; i += 1) {
    const x = cx1 + hash2D(i * 1.7, i * 0.3) * (cx2 - cx1);
    const y = cz1 + hash2D(i * 0.5, i * 2.1) * (cz2 - cz1);
    tctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(8,22,48,0.05)';
    tctx.fillRect(x, y, 2, 2);
  }

  // Crisp regulation white court lines
  tctx.strokeStyle = '#f8fafc';
  tctx.lineWidth = 7;
  tctx.strokeRect(cx1, cz1, cx2 - cx1, cz2 - cz1); // Doubles boundary

  const sx1 = worldToU(-4.115);
  const sx2 = worldToU(4.115);
  tctx.beginPath();
  tctx.moveTo(sx1, cz1);
  tctx.lineTo(sx1, cz2);
  tctx.moveTo(sx2, cz1);
  tctx.lineTo(sx2, cz2);
  // Service lines (+/- 6.40m from net)
  const svN = worldToV(-6.4);
  const svS = worldToV(6.4);
  tctx.moveTo(sx1, svN);
  tctx.lineTo(sx2, svN);
  tctx.moveTo(sx1, svS);
  tctx.lineTo(sx2, svS);
  // Center service line
  tctx.moveTo(worldToU(0), svN);
  tctx.lineTo(worldToU(0), svS);
  // Center baseline ticks
  tctx.moveTo(worldToU(0), cz1);
  tctx.lineTo(worldToU(0), cz1 + 14);
  tctx.moveTo(worldToU(0), cz2);
  tctx.lineTo(worldToU(0), cz2 - 14);
  tctx.stroke();

  // Subtle wordmark in back apron
  tctx.fillStyle = 'rgba(255,255,255,0.72)';
  tctx.font = 'bold 34px sans-serif';
  tctx.textAlign = 'center';
  tctx.fillText('NEXUS OPEN  •  LOS SANTOS', 512, 955);

  const tennisCourtMap = new THREE.CanvasTexture(tc);
  tennisCourtMap.colorSpace = THREE.SRGBColorSpace;
  tennisCourtMap.anisotropy = anisotropy;

  const tennisCourtNormal = buildNormalFromGrain(256, anisotropy, 0.55);

  // 2. Woven Tennis / Goal Net Mesh Texture (alphaCutout)
  const nc = document.createElement('canvas');
  nc.width = 128;
  nc.height = 128;
  const nctx = nc.getContext('2d')!;
  nctx.clearRect(0, 0, 128, 128);
  nctx.strokeStyle = 'rgba(248, 250, 252, 0.92)';
  nctx.lineWidth = 3;
  for (let i = 0; i <= 128; i += 16) {
    nctx.beginPath();
    nctx.moveTo(i, 0);
    nctx.lineTo(i, 128);
    nctx.stroke();
    nctx.beginPath();
    nctx.moveTo(0, i);
    nctx.lineTo(128, i);
    nctx.stroke();
  }
  const netAlphaMap = new THREE.CanvasTexture(nc);
  netAlphaMap.colorSpace = THREE.SRGBColorSpace;
  netAlphaMap.wrapS = THREE.RepeatWrapping;
  netAlphaMap.wrapT = THREE.RepeatWrapping;
  netAlphaMap.repeat.set(20, 3);
  netAlphaMap.anisotropy = anisotropy;

  // 3. Venice Beach–Style Painted Outdoor Basketball Half-Court (18m x 18m)
  const bc = document.createElement('canvas');
  bc.width = 1024;
  bc.height = 1024;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#0e7490'; // Vibrant coastal teal surround
  bctx.fillRect(0, 0, 1024, 1024);

  // Inner warm terracotta asphalt court
  bctx.fillStyle = '#c2653c';
  bctx.fillRect(92, 64, 840, 896);
  for (let i = 0; i < 12000; i += 1) {
    const x = 92 + hash2D(i * 0.9, i * 1.4) * 840;
    const y = 64 + hash2D(i * 1.2, i * 0.5) * 896;
    bctx.fillStyle = i % 2 === 0 ? 'rgba(255,235,210,0.06)' : 'rgba(28,16,10,0.07)';
    bctx.fillRect(x, y, 2, 2);
  }
  // Key / Paint box (top side near hoop at Z=-7)
  bctx.fillStyle = '#1e3a5f';
  bctx.fillRect(362, 64, 300, 320);

  bctx.strokeStyle = '#f8fafc';
  bctx.lineWidth = 10;
  bctx.strokeRect(92, 64, 840, 896);
  bctx.strokeRect(362, 64, 300, 320);
  // Free-throw circle
  bctx.beginPath();
  bctx.arc(512, 384, 118, 0, Math.PI * 2);
  bctx.stroke();
  // 3-point arc
  bctx.beginPath();
  bctx.arc(512, 140, 360, 0.14 * Math.PI, 0.86 * Math.PI);
  bctx.stroke();
  // Center graphic emblem
  bctx.fillStyle = 'rgba(250, 204, 21, 0.82)';
  bctx.beginPath();
  bctx.arc(512, 740, 68, 0, Math.PI * 2);
  bctx.fill();
  bctx.fillStyle = '#0f172a';
  bctx.font = 'bold 28px sans-serif';
  bctx.textAlign = 'center';
  bctx.fillText('NV', 512, 750);

  const basketballCourtMap = new THREE.CanvasTexture(bc);
  basketballCourtMap.colorSpace = THREE.SRGBColorSpace;
  basketballCourtMap.anisotropy = anisotropy;

  // 4. Pebbled Orange Basketball Texture
  const blc = document.createElement('canvas');
  blc.width = 512;
  blc.height = 256;
  const blctx = blc.getContext('2d')!;
  blctx.fillStyle = '#d96b1f';
  blctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 4000; i += 1) {
    const x = hash2D(i * 0.4, i * 1.1) * 512;
    const y = hash2D(i * 1.3, i * 0.8) * 256;
    blctx.fillStyle = i % 2 === 0 ? 'rgba(255,180,90,0.18)' : 'rgba(80,30,5,0.22)';
    blctx.fillRect(x, y, 2, 2);
  }
  blctx.strokeStyle = '#18181b';
  blctx.lineWidth = 7;
  blctx.beginPath();
  blctx.moveTo(0, 128);
  blctx.lineTo(512, 128);
  blctx.moveTo(128, 0);
  blctx.lineTo(128, 256);
  blctx.moveTo(384, 0);
  blctx.lineTo(384, 256);
  blctx.stroke();
  const basketballLeatherMap = new THREE.CanvasTexture(blc);
  basketballLeatherMap.colorSpace = THREE.SRGBColorSpace;

  // 5. Lush Striped Soccer Penalty Pitch (26m x 28m)
  const sc = document.createElement('canvas');
  sc.width = 1024;
  sc.height = 1024;
  const sctx = sc.getContext('2d')!;
  for (let r = 0; r < 12; r += 1) {
    sctx.fillStyle = r % 2 === 0 ? '#2f8545' : '#26733b';
    sctx.fillRect(0, (r * 1024) / 12, 1024, 1024 / 12 + 1);
  }
  for (let i = 0; i < 14000; i += 1) {
    const x = hash2D(i * 0.61, i * 1.43) * 1024;
    const y = hash2D(i * 1.17, i * 0.77) * 1024;
    sctx.fillStyle = i % 2 === 0 ? 'rgba(190,245,160,0.06)' : 'rgba(12,48,18,0.08)';
    sctx.fillRect(x, y, 2, 3);
  }
  // White pitch markings
  sctx.strokeStyle = 'rgba(248,250,252,0.92)';
  sctx.lineWidth = 10;
  // Goal line near top
  sctx.beginPath();
  sctx.moveTo(40, 140);
  sctx.lineTo(984, 140);
  sctx.stroke();
  // Penalty box
  sctx.strokeRect(212, 140, 600, 460);
  // 6-yard box
  sctx.strokeRect(362, 140, 300, 175);
  // Penalty spot
  sctx.fillStyle = '#f8fafc';
  sctx.beginPath();
  sctx.arc(512, 470, 9, 0, Math.PI * 2);
  sctx.fill();
  // D-arc
  sctx.beginPath();
  sctx.arc(512, 470, 165, 0.21 * Math.PI, 0.79 * Math.PI);
  sctx.stroke();

  const soccerPitchMap = new THREE.CanvasTexture(sc);
  soccerPitchMap.colorSpace = THREE.SRGBColorSpace;
  soccerPitchMap.anisotropy = anisotropy;

  // 6. Classic Panel Soccer Ball Texture
  const sbc = document.createElement('canvas');
  sbc.width = 512;
  sbc.height = 256;
  const sbctx = sbc.getContext('2d')!;
  sbctx.fillStyle = '#f8fafc';
  sbctx.fillRect(0, 0, 512, 256);
  sbctx.fillStyle = '#18181b';
  for (let i = 0; i < 6; i += 1) {
    sbctx.beginPath();
    sbctx.arc(42 + i * 84, 80, 26, 0, Math.PI * 2);
    sbctx.fill();
    sbctx.beginPath();
    sbctx.arc(84 + i * 84, 178, 26, 0, Math.PI * 2);
    sbctx.fill();
  }
  const soccerBallMap = new THREE.CanvasTexture(sbc);
  soccerBallMap.colorSpace = THREE.SRGBColorSpace;

  // 7. Golf Fairway & Putting Green Mowed Stripe Textures
  const gfc = document.createElement('canvas');
  gfc.width = 512;
  gfc.height = 512;
  const gfctx = gfc.getContext('2d')!;
  for (let c = 0; c < 10; c += 1) {
    gfctx.fillStyle = c % 2 === 0 ? '#4d963a' : '#40822f';
    gfctx.fillRect((c * 512) / 10, 0, 512 / 10 + 1, 512);
  }
  const golfFairwayMap = new THREE.CanvasTexture(gfc);
  golfFairwayMap.colorSpace = THREE.SRGBColorSpace;
  golfFairwayMap.wrapS = THREE.RepeatWrapping;
  golfFairwayMap.wrapT = THREE.RepeatWrapping;
  golfFairwayMap.repeat.set(2, 4);
  golfFairwayMap.anisotropy = anisotropy;

  const ggc = document.createElement('canvas');
  ggc.width = 256;
  ggc.height = 256;
  const ggctx = ggc.getContext('2d')!;
  for (let c = 0; c < 8; c += 1) {
    ggctx.fillStyle = c % 2 === 0 ? '#65b849' : '#56a63d';
    ggctx.fillRect((c * 256) / 8, 0, 256 / 8 + 1, 256);
  }
  const golfGreenMap = new THREE.CanvasTexture(ggc);
  golfGreenMap.colorSpace = THREE.SRGBColorSpace;
  golfGreenMap.anisotropy = anisotropy;

  // 8. Feathered Palm Frond & Bark
  const fc = document.createElement('canvas');
  fc.width = 256;
  fc.height = 512;
  const fctx = fc.getContext('2d')!;
  fctx.clearRect(0, 0, 256, 512);
  fctx.strokeStyle = '#5a7a32';
  fctx.lineWidth = 8;
  fctx.beginPath();
  fctx.moveTo(128, 512);
  fctx.lineTo(128, 22);
  fctx.stroke();
  for (let y = 36; y < 485; y += 16) {
    const t = (y - 36) / 449;
    const width = Math.sin(t * Math.PI) * 116 + 18;
    const shade = 78 + Math.floor(Math.sin(t * Math.PI) * 32);
    fctx.fillStyle = `rgb(${shade - 20}, ${shade + 34}, ${shade - 40})`;
    fctx.beginPath();
    fctx.moveTo(128, y);
    fctx.quadraticCurveTo(128 - width * 0.55, y - 14, 128 - width, y + 6);
    fctx.quadraticCurveTo(128 - width * 0.55, y + 8, 128, y + 10);
    fctx.closePath();
    fctx.fill();
    fctx.beginPath();
    fctx.moveTo(128, y);
    fctx.quadraticCurveTo(128 + width * 0.55, y - 14, 128 + width, y + 6);
    fctx.quadraticCurveTo(128 + width * 0.55, y + 8, 128, y + 10);
    fctx.closePath();
    fctx.fill();
  }
  const palmFrondMap = new THREE.CanvasTexture(fc);
  palmFrondMap.colorSpace = THREE.SRGBColorSpace;
  palmFrondMap.anisotropy = anisotropy;

  const barkC = document.createElement('canvas');
  barkC.width = 128;
  barkC.height = 256;
  const bkctx = barkC.getContext('2d')!;
  bkctx.fillStyle = '#755f4b';
  bkctx.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 14) {
    bkctx.fillStyle = y % 28 === 0 ? '#5c4837' : '#8a725c';
    bkctx.fillRect(0, y, 128, 8);
  }
  const palmBarkMap = new THREE.CanvasTexture(barkC);
  palmBarkMap.colorSpace = THREE.SRGBColorSpace;
  palmBarkMap.wrapS = THREE.RepeatWrapping;
  palmBarkMap.wrapT = THREE.RepeatWrapping;
  palmBarkMap.repeat.set(1, 5);

  // 9. Stadium Sponsor Banner Board
  const spc = document.createElement('canvas');
  spc.width = 1024;
  spc.height = 128;
  const spctx = spc.getContext('2d')!;
  const items: Array<[string, string, string]> = [
    ['#0f172a', '#38bdf8', 'NEXUS OPEN'],
    ['#dc2626', '#fef08a', 'VELOCITY PRO'],
    ['#065f46', '#6ee7b7', 'DEL MAR COAST'],
    ['#1e3a8a', '#facc15', 'AERO COURT'],
  ];
  items.forEach(([bg, fg, label], idx) => {
    spctx.fillStyle = bg;
    spctx.fillRect(idx * 256, 0, 256, 128);
    spctx.fillStyle = fg;
    spctx.font = '900 28px sans-serif';
    spctx.textAlign = 'center';
    spctx.fillText(label, idx * 256 + 128, 74);
  });
  const sponsorBannerMap = new THREE.CanvasTexture(spc);
  sponsorBannerMap.colorSpace = THREE.SRGBColorSpace;
  sponsorBannerMap.wrapS = THREE.RepeatWrapping;
  sponsorBannerMap.repeat.set(2, 1);
  sponsorBannerMap.anisotropy = anisotropy;

  // 10. Soft radial contact shadow
  const shc = document.createElement('canvas');
  shc.width = 128;
  shc.height = 128;
  const shctx = shc.getContext('2d')!;
  const shGrad = shctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  shGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
  shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shctx.fillStyle = shGrad;
  shctx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shc);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  // 11. Badminton Tournament Mat (10m x 18m plane: regulation court 6.1m x 13.4m)
  const bdmC = document.createElement('canvas');
  bdmC.width = 1024;
  bdmC.height = 1024;
  const bdmCtx = bdmC.getContext('2d')!;
  // Hardwood warm arena apron
  bdmCtx.fillStyle = '#8b5e3c';
  bdmCtx.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 1024; y += 24) {
    bdmCtx.fillStyle = y % 48 === 0 ? 'rgba(255,220,170,0.06)' : 'rgba(50,25,10,0.06)';
    bdmCtx.fillRect(0, y, 1024, 22);
  }
  const bx1 = 190;
  const bx2 = 834;
  const bz1 = 120;
  const bz2 = 904;
  bdmCtx.fillStyle = '#0d9488';
  bdmCtx.fillRect(bx1, bz1, bx2 - bx1, bz2 - bz1);
  bdmCtx.strokeStyle = '#f8fafc';
  bdmCtx.lineWidth = 8;
  bdmCtx.strokeRect(bx1, bz1, bx2 - bx1, bz2 - bz1);
  // Singles sidelines
  bdmCtx.beginPath();
  bdmCtx.moveTo(bx1 + 52, bz1);
  bdmCtx.lineTo(bx1 + 52, bz2);
  bdmCtx.moveTo(bx2 - 52, bz1);
  bdmCtx.lineTo(bx2 - 52, bz2);
  // Short service lines
  bdmCtx.moveTo(bx1, 410);
  bdmCtx.lineTo(bx2, 410);
  bdmCtx.moveTo(bx1, 614);
  bdmCtx.lineTo(bx2, 614);
  // Center lines
  bdmCtx.moveTo(512, bz1);
  bdmCtx.lineTo(512, 410);
  bdmCtx.moveTo(512, 614);
  bdmCtx.lineTo(512, bz2);
  // Doubles long service lines
  bdmCtx.moveTo(bx1, bz1 + 56);
  bdmCtx.lineTo(bx2, bz1 + 56);
  bdmCtx.moveTo(bx1, bz2 - 56);
  bdmCtx.lineTo(bx2, bz2 - 56);
  bdmCtx.stroke();
  const badmintonCourtMap = new THREE.CanvasTexture(bdmC);
  badmintonCourtMap.colorSpace = THREE.SRGBColorSpace;
  badmintonCourtMap.anisotropy = anisotropy;

  // 12. Volleyball Pro Court (bright blue outer apron + coral/orange indoor court)
  const vbc = document.createElement('canvas');
  vbc.width = 1024;
  vbc.height = 1024;
  const vbCtx = vbc.getContext('2d')!;
  vbCtx.fillStyle = '#0369a1';
  vbCtx.fillRect(0, 0, 1024, 1024);
  const vx1 = 172;
  const vx2 = 852;
  const vz1 = 92;
  const vz2 = 932;
  vbCtx.fillStyle = '#ea580c';
  vbCtx.fillRect(vx1, vz1, vx2 - vx1, vz2 - vz1);
  vbCtx.strokeStyle = '#f8fafc';
  vbCtx.lineWidth = 10;
  vbCtx.strokeRect(vx1, vz1, vx2 - vx1, vz2 - vz1);
  // Center line + 3m attack lines
  vbCtx.beginPath();
  vbCtx.moveTo(vx1, 512);
  vbCtx.lineTo(vx2, 512);
  vbCtx.moveTo(vx1, 372);
  vbCtx.lineTo(vx2, 372);
  vbCtx.moveTo(vx1, 652);
  vbCtx.lineTo(vx2, 652);
  vbCtx.stroke();
  vbCtx.fillStyle = 'rgba(255,255,255,0.65)';
  vbCtx.font = 'bold 34px sans-serif';
  vbCtx.textAlign = 'center';
  vbCtx.fillText('PRO VOLLEYBALL ARENA', 512, 985);
  const volleyballCourtMap = new THREE.CanvasTexture(vbc);
  volleyballCourtMap.colorSpace = THREE.SRGBColorSpace;
  volleyballCourtMap.anisotropy = anisotropy;

  // 13. Full Regulation 11-a-Side Football Pitch (44m x 68m aspect, horizontal or vertical along Z)
  const fpc = document.createElement('canvas');
  fpc.width = 1024;
  fpc.height = 1024;
  const fpctx = fpc.getContext('2d')!;
  // Outer darker run-off apron
  fpctx.fillStyle = '#1b532c';
  fpctx.fillRect(0, 0, 1024, 1024);
  // 14 mowed grass stripes along pitch length (Z)
  const pxL = 74;
  const pxR = 950;
  const pzT = 56;
  const pzB = 968;
  const pW = pxR - pxL;
  const pL = pzB - pzT;
  const stripes = 14;
  for (let i = 0; i < stripes; i += 1) {
    fpctx.fillStyle = i % 2 === 0 ? '#2f8a47' : '#26753b';
    fpctx.fillRect(pxL, pzT + (i * pL) / stripes, pW, pL / stripes + 1);
  }
  for (let i = 0; i < 16000; i += 1) {
    const x = pxL + hash2D(i * 0.63, i * 1.19) * pW;
    const y = pzT + hash2D(i * 1.41, i * 0.57) * pL;
    fpctx.fillStyle = i % 2 === 0 ? 'rgba(205,255,175,0.05)' : 'rgba(10,40,16,0.07)';
    fpctx.fillRect(x, y, 2, 2);
  }
  fpctx.strokeStyle = 'rgba(248,250,252,0.94)';
  fpctx.lineWidth = 6;
  // Touchlines & goal lines
  fpctx.strokeRect(pxL, pzT, pW, pL);
  // Halfway line & center circle
  const midZ = (pzT + pzB) * 0.5;
  fpctx.beginPath();
  fpctx.moveTo(pxL, midZ);
  fpctx.lineTo(pxR, midZ);
  fpctx.stroke();
  fpctx.beginPath();
  fpctx.arc(512, midZ, 94, 0, Math.PI * 2);
  fpctx.stroke();
  fpctx.fillStyle = '#f8fafc';
  fpctx.beginPath();
  fpctx.arc(512, midZ, 7, 0, Math.PI * 2);
  fpctx.fill();
  // Top (Away) & Bottom (Home) penalty boxes, 6-yard boxes, spots, and D-arcs
  const penW = pW * 0.59;
  const penH = pL * 0.16;
  const sixW = pW * 0.27;
  const sixH = pL * 0.056;
  // Away (top)
  fpctx.strokeRect(512 - penW / 2, pzT, penW, penH);
  fpctx.strokeRect(512 - sixW / 2, pzT, sixW, sixH);
  fpctx.beginPath();
  fpctx.arc(512, pzT + pL * 0.11, 6, 0, Math.PI * 2);
  fpctx.fill();
  fpctx.beginPath();
  fpctx.arc(512, pzT + pL * 0.11, 78, 0.22 * Math.PI, 0.78 * Math.PI);
  fpctx.stroke();
  // Home (bottom)
  fpctx.strokeRect(512 - penW / 2, pzB - penH, penW, penH);
  fpctx.strokeRect(512 - sixW / 2, pzB - sixH, sixW, sixH);
  fpctx.beginPath();
  fpctx.arc(512, pzB - pL * 0.11, 6, 0, Math.PI * 2);
  fpctx.fill();
  fpctx.beginPath();
  fpctx.arc(512, pzB - pL * 0.11, 78, 1.22 * Math.PI, 1.78 * Math.PI);
  fpctx.stroke();
  // Corner arcs
  const cR = 20;
  fpctx.beginPath(); fpctx.arc(pxL, pzT, cR, 0, Math.PI / 2); fpctx.stroke();
  fpctx.beginPath(); fpctx.arc(pxR, pzT, cR, Math.PI / 2, Math.PI); fpctx.stroke();
  fpctx.beginPath(); fpctx.arc(pxR, pzB, cR, Math.PI, Math.PI * 1.5); fpctx.stroke();
  fpctx.beginPath(); fpctx.arc(pxL, pzB, cR, Math.PI * 1.5, Math.PI * 2); fpctx.stroke();

  const soccerFullPitchMap = new THREE.CanvasTexture(fpc);
  soccerFullPitchMap.colorSpace = THREE.SRGBColorSpace;
  soccerFullPitchMap.anisotropy = anisotropy;

  // 14. Full Regulation 5v5 Hardwood Basketball Court (15m x 28m aspect)
  const bfc = document.createElement('canvas');
  bfc.width = 1024;
  bfc.height = 1024;
  const bfctx = bfc.getContext('2d')!;
  bfctx.fillStyle = '#0f2942';
  bfctx.fillRect(0, 0, 1024, 1024);
  const bxL = 136;
  const bxR = 888;
  const bzT = 56;
  const bzB = 968;
  const bcW = bxR - bxL;
  const bcL = bzB - bzT;
  // Polished maple wood planks
  for (let row = 0; row < 48; row += 1) {
    const shade = 198 + Math.round((hash2D(row, 1.7) - 0.5) * 26);
    bfctx.fillStyle = `rgb(${shade}, ${Math.round(shade * 0.72)}, ${Math.round(shade * 0.42)})`;
    bfctx.fillRect(bxL, bzT + (row * bcL) / 48, bcW, bcL / 48 + 1);
  }
  bfctx.strokeStyle = 'rgba(110, 62, 22, 0.2)';
  bfctx.lineWidth = 2;
  for (let col = bxL; col < bxR; col += 32) {
    bfctx.beginPath();
    bfctx.moveTo(col, bzT);
    bfctx.lineTo(col, bzB);
    bfctx.stroke();
  }
  // Painted keys (both ends)
  const keyW = bcW * 0.34;
  const keyH = bcL * 0.205;
  bfctx.fillStyle = '#1d4ed8';
  bfctx.fillRect(512 - keyW / 2, bzT, keyW, keyH);
  bfctx.fillStyle = '#b91c1c';
  bfctx.fillRect(512 - keyW / 2, bzB - keyH, keyW, keyH);
  // Crisp white court lines
  bfctx.strokeStyle = '#f8fafc';
  bfctx.lineWidth = 7;
  bfctx.strokeRect(bxL, bzT, bcW, bcL);
  bfctx.beginPath();
  bfctx.moveTo(bxL, 512);
  bfctx.lineTo(bxR, 512);
  bfctx.stroke();
  // Center jump circle & logo
  bfctx.fillStyle = '#0f172a';
  bfctx.beginPath();
  bfctx.arc(512, 512, 72, 0, Math.PI * 2);
  bfctx.fill();
  bfctx.stroke();
  bfctx.fillStyle = '#facc15';
  bfctx.font = '900 32px sans-serif';
  bfctx.textAlign = 'center';
  bfctx.fillText('UMSW', 512, 523);
  // Keys & free-throw circles
  bfctx.strokeRect(512 - keyW / 2, bzT, keyW, keyH);
  bfctx.strokeRect(512 - keyW / 2, bzB - keyH, keyW, keyH);
  bfctx.beginPath(); bfctx.arc(512, bzT + keyH, 68, 0, Math.PI * 2); bfctx.stroke();
  bfctx.beginPath(); bfctx.arc(512, bzB - keyH, 68, 0, Math.PI * 2); bfctx.stroke();
  // 3-point arcs
  bfctx.beginPath(); bfctx.arc(512, bzT + 50, 265, 0.14 * Math.PI, 0.86 * Math.PI); bfctx.stroke();
  bfctx.beginPath(); bfctx.arc(512, bzB - 50, 265, 1.14 * Math.PI, 1.86 * Math.PI); bfctx.stroke();

  const basketballFullCourtMap = new THREE.CanvasTexture(bfc);
  basketballFullCourtMap.colorSpace = THREE.SRGBColorSpace;
  basketballFullCourtMap.anisotropy = anisotropy;

  // 15. Pro Squash Beechwood Parquet Floor (6.4m x 9.75m regulation proportions)
  const sqc = document.createElement('canvas');
  sqc.width = 1024;
  sqc.height = 1024;
  const sqctx = sqc.getContext('2d')!;
  for (let col = 0; col < 32; col += 1) {
    const shade = 216 + Math.round((hash2D(col, 3.1) - 0.5) * 20);
    sqctx.fillStyle = `rgb(${shade}, ${Math.round(shade * 0.78)}, ${Math.round(shade * 0.5)})`;
    sqctx.fillRect((col * 1024) / 32, 0, 1024 / 32 + 1, 1024);
  }
  sqctx.strokeStyle = 'rgba(130, 82, 34, 0.18)';
  sqctx.lineWidth = 2;
  for (let y = 0; y < 1024; y += 64) {
    sqctx.beginPath();
    sqctx.moveTo(0, y);
    sqctx.lineTo(1024, y);
    sqctx.stroke();
  }
  // Official Red Squash Floor Lines: short line at 5.44m from front (56% back)
  const shortLineY = Math.round(1024 * 0.56);
  const boxSize = Math.round(1024 * 0.22); // ~1.6m square service boxes
  sqctx.strokeStyle = '#dc2626';
  sqctx.lineWidth = 10;
  // Short line
  sqctx.beginPath();
  sqctx.moveTo(0, shortLineY);
  sqctx.lineTo(1024, shortLineY);
  // Half-court line from short line to back wall
  sqctx.moveTo(512, shortLineY);
  sqctx.lineTo(512, 1024);
  sqctx.stroke();
  // Left & Right service boxes
  sqctx.strokeRect(8, shortLineY, boxSize, boxSize);
  sqctx.strokeRect(1024 - boxSize - 8, shortLineY, boxSize, boxSize);
  // Out-border frame
  sqctx.strokeRect(4, 4, 1016, 1016);

  const squashFloorMap = new THREE.CanvasTexture(sqc);
  squashFloorMap.colorSpace = THREE.SRGBColorSpace;
  squashFloorMap.anisotropy = anisotropy;

  return {
    tennisCourtMap,
    tennisCourtNormal,
    netAlphaMap,
    basketballCourtMap,
    basketballFullCourtMap,
    basketballLeatherMap,
    soccerPitchMap,
    soccerFullPitchMap,
    soccerBallMap,
    squashFloorMap,
    golfFairwayMap,
    golfGreenMap,
    badmintonCourtMap,
    volleyballCourtMap,
    palmFrondMap,
    palmBarkMap,
    sponsorBannerMap,
    contactShadowMap,
    dispose() {
      tennisCourtMap.dispose();
      tennisCourtNormal.dispose();
      netAlphaMap.dispose();
      basketballCourtMap.dispose();
      basketballFullCourtMap.dispose();
      basketballLeatherMap.dispose();
      soccerPitchMap.dispose();
      soccerFullPitchMap.dispose();
      soccerBallMap.dispose();
      squashFloorMap.dispose();
      golfFairwayMap.dispose();
      golfGreenMap.dispose();
      badmintonCourtMap.dispose();
      volleyballCourtMap.dispose();
      palmFrondMap.dispose();
      palmBarkMap.dispose();
      sponsorBannerMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
