import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltNormalMap: THREE.DataTexture;
  asphaltRoughnessMap: THREE.CanvasTexture;
  plazaGridMap: THREE.CanvasTexture;
  plazaNormalMap: THREE.DataTexture;
  plazaRoughnessMap: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkNormalMap: THREE.DataTexture;
  glassTowerMap: THREE.CanvasTexture;
  glassTowerEmissiveMap: THREE.CanvasTexture;
  glassTowerNormalMap: THREE.DataTexture;
  stuccoBuildingMap: THREE.CanvasTexture;
  stuccoEmissiveMap: THREE.CanvasTexture;
  stuccoNormalMap: THREE.DataTexture;
  // Backwards-compatible aliases
  facadeMap: THREE.CanvasTexture;
  facadeEmissiveMap: THREE.CanvasTexture;
  facadeNormalMap: THREE.DataTexture;
  terrainGrassMap: THREE.CanvasTexture;
  terrainNormalMap: THREE.DataTexture;
  billboardAlphaMap: THREE.CanvasTexture;
  billboardBetaMap: THREE.CanvasTexture;
  billboardGammaMap: THREE.CanvasTexture;
  palmFrondMap: THREE.CanvasTexture;
  palmBarkMap: THREE.CanvasTexture;
  awningStripeMap: THREE.CanvasTexture;
  awningBlueMap: THREE.CanvasTexture;
  techPanelMap: THREE.CanvasTexture;
  lampGlowMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function buildNormalMapFromHeight(
  size: number,
  sampleHeight: (x: number, y: number) => number,
  strength: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
): THREE.DataTexture {
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      heights[y * size + x] = sampleHeight(x, y);
    }
  }

  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x += 1) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;

      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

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
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function createLosSantosBillboard(
  bgTop: string,
  bgBottom: string,
  accentHex: string,
  headline: string,
  subline: string,
  tagText: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Graphic sun-burst diagonal shape
  ctx.save();
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.moveTo(310, 0);
  ctx.lineTo(512, 0);
  ctx.lineTo(512, 256);
  ctx.lineTo(220, 256);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Warm sun circle accent
  ctx.save();
  ctx.fillStyle = '#fde68a';
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(432, 92, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Clean palm silhouette accent on right
  ctx.fillStyle = 'rgba(15,23,42,0.72)';
  ctx.beginPath();
  ctx.moveTo(418, 256);
  ctx.quadraticCurveTo(426, 178, 412, 118);
  ctx.lineTo(420, 118);
  ctx.quadraticCurveTo(436, 178, 430, 256);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 6; i += 1) {
    const ang = -Math.PI + (i / 5) * Math.PI * 1.1;
    ctx.beginPath();
    ctx.ellipse(416 + Math.cos(ang) * 28, 118 + Math.sin(ang) * 14, 30, 6, ang * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Framing border
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 240);

  // Category tag
  ctx.fillStyle = accentHex;
  ctx.fillRect(30, 36, 148, 28);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(tagText, 40, 55);

  // Bold magazine-style typography
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px sans-serif';
  ctx.fillText(headline, 30, 128);

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(subline, 30, 168);

  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.font = '14px sans-serif';
  ctx.fillText('DEL MAR BLVD  •  OPEN DAILY', 30, 214);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

function createAwningTexture(stripeA: string, stripeB: string, anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const stripeW = 32;
  for (let x = 0; x < 256; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? stripeA : stripeB;
    ctx.fillRect(x, 0, stripeW, 128);
  }
  // Subtle fabric weave darkening near edge
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(0,0,0,0.12)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.06)');
  g.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const anisotropy = Math.max(1, Math.min(maxAnisotropy, 8));

  // 1. Sun-weathered Los Santos Asphalt Albedo (realistic warm-charcoal stone aggregate)
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = 512;
  asphaltCanvas.height = 512;
  const actx = asphaltCanvas.getContext('2d')!;
  actx.fillStyle = '#3c4047';
  actx.fillRect(0, 0, 512, 512);

  // Subtle tonal patches & tar variation
  for (let i = 0; i < 18; i += 1) {
    const px = (i * 97) % 512;
    const py = (i * 151) % 512;
    const r = 45 + (i % 4) * 28;
    const g = actx.createRadialGradient(px, py, 6, px, py, r);
    const dark = i % 2 === 0;
    g.addColorStop(0, dark ? 'rgba(42, 45, 50, 0.35)' : 'rgba(84, 86, 90, 0.24)');
    g.addColorStop(1, 'rgba(60, 64, 71, 0)');
    actx.fillStyle = g;
    actx.beginPath();
    actx.arc(px, py, r, 0, Math.PI * 2);
    actx.fill();
  }

  // Dense mineral aggregate speckles
  for (let i = 0; i < 14000; i += 1) {
    const x = Math.floor(hash2D(i * 0.71, i * 1.13) * 512);
    const y = Math.floor(hash2D(i * 1.91, i * 0.37) * 512);
    const tone = 44 + Math.floor(hash2D(x, y) * 44);
    actx.fillStyle = `rgb(${tone + 2}, ${tone + 1}, ${tone})`;
    actx.fillRect(x, y, 2, 2);
  }

  // Subtle hairline tar cracks
  actx.strokeStyle = 'rgba(28, 30, 34, 0.55)';
  actx.lineWidth = 1.5;
  for (let cIdx = 0; cIdx < 5; cIdx += 1) {
    let cx = (cIdx * 109) % 512;
    let cy = (cIdx * 83) % 512;
    actx.beginPath();
    actx.moveTo(cx, cy);
    for (let s = 0; s < 8; s += 1) {
      cx += (hash2D(cIdx + s, s * 2.1) - 0.5) * 34;
      cy += (hash2D(s * 1.7, cIdx + 3) - 0.3) * 34;
      actx.lineTo(cx, cy);
    }
    actx.stroke();
  }

  const asphaltMap = new THREE.CanvasTexture(asphaltCanvas);
  asphaltMap.colorSpace = THREE.SRGBColorSpace;
  asphaltMap.wrapS = THREE.RepeatWrapping;
  asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.repeat.set(18, 18);
  asphaltMap.anisotropy = anisotropy;

  // 2. Asphalt Roughness (sun-baked matte aggregate with faint tire-polished bands)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i += 1) {
    const cx = 36 + ((i * 79) % 190);
    const cy = 42 + ((i * 113) % 180);
    const rad = 32 + (i % 3) * 18;
    const pGrad = rctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    pGrad.addColorStop(0, 'rgba(135, 135, 135, 0.72)');
    pGrad.addColorStop(1, 'rgba(212, 212, 212, 0)');
    rctx.fillStyle = pGrad;
    rctx.beginPath();
    rctx.arc(cx, cy, rad, 0, Math.PI * 2);
    rctx.fill();
  }
  const asphaltRoughnessMap = new THREE.CanvasTexture(roughCanvas);
  asphaltRoughnessMap.wrapS = THREE.RepeatWrapping;
  asphaltRoughnessMap.wrapT = THREE.RepeatWrapping;
  asphaltRoughnessMap.repeat.set(18, 18);
  asphaltRoughnessMap.anisotropy = anisotropy;

  const asphaltNormalMap = buildNormalMapFromHeight(
    256,
    (x, y) => hash2D(x * 0.85, y * 0.85) * 0.75 + hash2D(x * 0.25, y * 0.25) * 0.25,
    1.15,
    18,
    18,
    anisotropy,
  );

  // 3. Sunlit Architectural Travertine & Granite Plaza Tiles
  const plazaCanvas = document.createElement('canvas');
  plazaCanvas.width = 512;
  plazaCanvas.height = 512;
  const pctx = plazaCanvas.getContext('2d')!;
  pctx.fillStyle = '#c9bfae';
  pctx.fillRect(0, 0, 512, 512);

  for (let ty = 0; ty < 4; ty += 1) {
    for (let tx = 0; tx < 4; tx += 1) {
      const seed = (tx * 7 + ty * 13) % 10;
      const baseR = 192 + (seed % 5) * 6;
      const baseG = 183 + (seed % 5) * 5;
      const baseB = 166 + (seed % 4) * 5;
      pctx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
      pctx.fillRect(tx * 128 + 3, ty * 128 + 3, 122, 122);

      // Subtle inner travertine stone grain
      for (let s = 0; s < 55; s += 1) {
        const sx = tx * 128 + 6 + hash2D(tx + s, ty * 3) * 112;
        const sy = ty * 128 + 6 + hash2D(ty + s, tx * 5) * 112;
        pctx.fillStyle = s % 2 === 0 ? 'rgba(255,250,240,0.2)' : 'rgba(110,98,82,0.14)';
        pctx.fillRect(sx, sy, 12, 2);
      }

      // Contrast border inlay band on alternate tiles
      if ((tx + ty) % 2 === 0) {
        pctx.strokeStyle = 'rgba(120, 113, 102, 0.35)';
        pctx.lineWidth = 3;
        pctx.strokeRect(tx * 128 + 12, ty * 128 + 12, 104, 104);
      }
    }
  }
  pctx.strokeStyle = '#787166';
  pctx.lineWidth = 4;
  for (let g = 0; g <= 512; g += 128) {
    pctx.beginPath();
    pctx.moveTo(g, 0);
    pctx.lineTo(g, 512);
    pctx.stroke();
    pctx.beginPath();
    pctx.moveTo(0, g);
    pctx.lineTo(512, g);
    pctx.stroke();
  }

  const plazaGridMap = new THREE.CanvasTexture(plazaCanvas);
  plazaGridMap.colorSpace = THREE.SRGBColorSpace;
  plazaGridMap.wrapS = THREE.RepeatWrapping;
  plazaGridMap.wrapT = THREE.RepeatWrapping;
  plazaGridMap.repeat.set(7, 7);
  plazaGridMap.anisotropy = anisotropy;

  const plazaRoughnessCanvas = document.createElement('canvas');
  plazaRoughnessCanvas.width = 256;
  plazaRoughnessCanvas.height = 256;
  const prctx = plazaRoughnessCanvas.getContext('2d')!;
  prctx.fillStyle = '#c8c8c8';
  prctx.fillRect(0, 0, 256, 256);
  for (let ty = 0; ty < 4; ty += 1) {
    for (let tx = 0; tx < 4; tx += 1) {
      const shade = (tx + ty) % 2 === 0 ? 158 : 206;
      prctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      prctx.fillRect(tx * 64 + 3, ty * 64 + 3, 58, 58);
    }
  }
  const plazaRoughnessMap = new THREE.CanvasTexture(plazaRoughnessCanvas);
  plazaRoughnessMap.wrapS = THREE.RepeatWrapping;
  plazaRoughnessMap.wrapT = THREE.RepeatWrapping;
  plazaRoughnessMap.repeat.set(7, 7);
  plazaRoughnessMap.anisotropy = anisotropy;

  const plazaNormalMap = buildNormalMapFromHeight(
    256,
    (x, y) => {
      const gx = x % 64;
      const gy = y % 64;
      const seam = gx < 3 || gy < 3 || gx > 61 || gy > 61 ? -0.9 : 0;
      return seam + hash2D(x * 0.5, y * 0.5) * 0.08;
    },
    1.5,
    7,
    7,
    anisotropy,
  );

  // 4. Poured LA Concrete Sidewalk
  const sidewalkCanvas = document.createElement('canvas');
  sidewalkCanvas.width = 256;
  sidewalkCanvas.height = 256;
  const swctx = sidewalkCanvas.getContext('2d')!;
  swctx.fillStyle = '#bfb9ae';
  swctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i += 1) {
    const x = Math.floor(hash2D(i * 0.9, i * 1.4) * 256);
    const y = Math.floor(hash2D(i * 1.3, i * 0.6) * 256);
    const t = 165 + Math.floor(hash2D(x, y) * 35);
    swctx.fillStyle = `rgb(${t}, ${t - 4}, ${t - 10})`;
    swctx.fillRect(x, y, 2, 2);
  }
  swctx.strokeStyle = 'rgba(78, 74, 66, 0.58)';
  swctx.lineWidth = 3;
  for (let g = 0; g <= 256; g += 64) {
    swctx.beginPath();
    swctx.moveTo(g, 0);
    swctx.lineTo(g, 256);
    swctx.stroke();
    swctx.beginPath();
    swctx.moveTo(0, g);
    swctx.lineTo(256, g);
    swctx.stroke();
  }
  const sidewalkMap = new THREE.CanvasTexture(sidewalkCanvas);
  sidewalkMap.colorSpace = THREE.SRGBColorSpace;
  sidewalkMap.wrapS = THREE.RepeatWrapping;
  sidewalkMap.wrapT = THREE.RepeatWrapping;
  sidewalkMap.repeat.set(4, 4);
  sidewalkMap.anisotropy = anisotropy;

  const sidewalkNormalMap = buildNormalMapFromHeight(
    128,
    (x, y) => {
      const gx = x % 32;
      const gy = y % 32;
      return (gx < 2 || gy < 2 ? -0.7 : 0) + hash2D(x, y) * 0.08;
    },
    1.2,
    4,
    4,
    anisotropy,
  );

  // 5. Realistic Glass Curtain-Wall Skyscraper Facade (Maze Bank / Downtown LS style)
  const glassCanvas = document.createElement('canvas');
  glassCanvas.width = 512;
  glassCanvas.height = 512;
  const gctx = glassCanvas.getContext('2d')!;

  const glassEmissiveCanvas = document.createElement('canvas');
  glassEmissiveCanvas.width = 512;
  glassEmissiveCanvas.height = 512;
  const gectx = glassEmissiveCanvas.getContext('2d')!;

  // Light anodized aluminum spandrel frame
  gctx.fillStyle = '#9aa8b8';
  gctx.fillRect(0, 0, 512, 512);
  gectx.fillStyle = '#000000';
  gectx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 16; row += 1) {
    const y = row * 32;
    // Floor slab band
    gctx.fillStyle = row % 4 === 0 ? '#cad4de' : '#8596a8';
    gctx.fillRect(0, y, 512, 8);
    gctx.fillStyle = '#475569';
    gctx.fillRect(0, y + 7, 512, 2);

    for (let col = 0; col < 12; col += 1) {
      const x = 6 + col * 42;
      const seed = (row * 19 + col * 29 + row * col) % 19;

      // Sky-reflective blue-teal curtain wall panes with subtle variation
      const wGrad = gctx.createLinearGradient(x, y + 9, x, y + 29);
      const tone = seed % 4;
      if (tone === 0) {
        wGrad.addColorStop(0, '#729ec4');
        wGrad.addColorStop(0.55, '#466c8e');
        wGrad.addColorStop(1, '#2d4760');
      } else if (tone === 1) {
        wGrad.addColorStop(0, '#8cb8dc');
        wGrad.addColorStop(0.55, '#527ca0');
        wGrad.addColorStop(1, '#365572');
      } else if (tone === 2) {
        wGrad.addColorStop(0, '#628cb2');
        wGrad.addColorStop(0.55, '#3b5c7a');
        wGrad.addColorStop(1, '#243a4f');
      } else {
        wGrad.addColorStop(0, '#a2c6e2');
        wGrad.addColorStop(0.55, '#688fb0');
        wGrad.addColorStop(1, '#43627d');
      }
      gctx.fillStyle = wGrad;
      gctx.fillRect(x, y + 9, 36, 20);

      // Subtle interior blinds
      if (seed % 3 === 0) {
        gctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
        gctx.fillRect(x + 1, y + 10, 34, 6);
      }

      // Soft mullion shine
      gctx.fillStyle = 'rgba(255,255,255,0.2)';
      gctx.fillRect(x + 2, y + 10, 3, 18);

      // Warm lit interior office emissive (driven dynamically by time-of-day)
      if (seed === 2 || seed === 5 || seed === 11 || seed === 15) {
        gectx.fillStyle = seed === 15 ? '#cfe8ff' : '#ffd28a';
        gectx.fillRect(x + 2, y + 11, 32, 16);
      } else if (seed === 7 || seed === 13) {
        gectx.fillStyle = '#ffe5b0';
        gectx.fillRect(x + 2, y + 11, 18, 16);
      }
    }
  }

  const glassTowerMap = new THREE.CanvasTexture(glassCanvas);
  glassTowerMap.colorSpace = THREE.SRGBColorSpace;
  glassTowerMap.wrapS = THREE.RepeatWrapping;
  glassTowerMap.wrapT = THREE.RepeatWrapping;
  glassTowerMap.anisotropy = anisotropy;

  const glassTowerEmissiveMap = new THREE.CanvasTexture(glassEmissiveCanvas);
  glassTowerEmissiveMap.colorSpace = THREE.SRGBColorSpace;
  glassTowerEmissiveMap.wrapS = THREE.RepeatWrapping;
  glassTowerEmissiveMap.wrapT = THREE.RepeatWrapping;
  glassTowerEmissiveMap.anisotropy = anisotropy;

  const glassTowerNormalMap = buildNormalMapFromHeight(
    256,
    (x, y) => {
      const rowY = y % 16;
      const colX = x % 21;
      if (rowY < 4) return 0.7;
      if (colX < 2) return 0.5;
      return -0.25;
    },
    1.5,
    1,
    1,
    anisotropy,
  );

  // 6. Warm California Stucco & Travertine Mid-Rise Facade (Vinewood / Del Perro vibe)
  const stuccoCanvas = document.createElement('canvas');
  stuccoCanvas.width = 512;
  stuccoCanvas.height = 512;
  const stctx = stuccoCanvas.getContext('2d')!;

  const stuccoEmissiveCanvas = document.createElement('canvas');
  stuccoEmissiveCanvas.width = 512;
  stuccoEmissiveCanvas.height = 512;
  const stectx = stuccoEmissiveCanvas.getContext('2d')!;

  stctx.fillStyle = '#d7cbb8';
  stctx.fillRect(0, 0, 512, 512);
  stectx.fillStyle = '#000000';
  stectx.fillRect(0, 0, 512, 512);

  // Stucco plaster grain
  for (let i = 0; i < 6500; i += 1) {
    const x = Math.floor(hash2D(i * 0.43, i * 1.17) * 512);
    const y = Math.floor(hash2D(i * 1.61, i * 0.29) * 512);
    const v = 198 + Math.floor(hash2D(x, y) * 32);
    stctx.fillStyle = `rgba(${v}, ${v - 12}, ${v - 28}, 0.55)`;
    stctx.fillRect(x, y, 3, 2);
  }

  for (let row = 0; row < 8; row += 1) {
    const y = row * 64;
    // Cornice ledge
    stctx.fillStyle = '#bfb19a';
    stctx.fillRect(0, y, 512, 8);
    stctx.fillStyle = 'rgba(70,58,44,0.35)';
    stctx.fillRect(0, y + 8, 512, 4);

    for (let col = 0; col < 6; col += 1) {
      const x = 18 + col * 82;
      const seed = (row * 13 + col * 23) % 11;
      // Recessed window frame
      stctx.fillStyle = '#6c655a';
      stctx.fillRect(x - 3, y + 16, 52, 38);
      const wg = stctx.createLinearGradient(x, y + 18, x, y + 52);
      wg.addColorStop(0, '#5a7f9e');
      wg.addColorStop(1, '#263a4c');
      stctx.fillStyle = wg;
      stctx.fillRect(x, y + 19, 46, 32);
      // White window muntin cross
      stctx.fillStyle = '#e5ded2';
      stctx.fillRect(x + 22, y + 19, 2, 32);
      stctx.fillRect(x, y + 34, 46, 2);
      // Windowsill
      stctx.fillStyle = '#e5ddd0';
      stctx.fillRect(x - 5, y + 52, 56, 5);

      if (seed === 1 || seed === 4 || seed === 8) {
        stectx.fillStyle = '#ffcf86';
        stectx.fillRect(x + 1, y + 20, 44, 30);
      }
    }
  }

  const stuccoBuildingMap = new THREE.CanvasTexture(stuccoCanvas);
  stuccoBuildingMap.colorSpace = THREE.SRGBColorSpace;
  stuccoBuildingMap.wrapS = THREE.RepeatWrapping;
  stuccoBuildingMap.wrapT = THREE.RepeatWrapping;
  stuccoBuildingMap.anisotropy = anisotropy;

  const stuccoEmissiveMap = new THREE.CanvasTexture(stuccoEmissiveCanvas);
  stuccoEmissiveMap.colorSpace = THREE.SRGBColorSpace;
  stuccoEmissiveMap.wrapS = THREE.RepeatWrapping;
  stuccoEmissiveMap.wrapT = THREE.RepeatWrapping;
  stuccoEmissiveMap.anisotropy = anisotropy;

  const stuccoNormalMap = buildNormalMapFromHeight(
    256,
    (x, y) => {
      const rowY = y % 32;
      const colX = x % 41;
      if (rowY < 4) return 0.7;
      if (rowY > 8 && rowY < 26 && colX > 9 && colX < 32) return -0.55;
      return hash2D(x * 0.6, y * 0.6) * 0.16;
    },
    1.5,
    1,
    1,
    anisotropy,
  );

  // 7. California Coastal Chaparral / Vinewood Hills Grass & Scrub
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 512;
  grassCanvas.height = 512;
  const grctx = grassCanvas.getContext('2d')!;
  grctx.fillStyle = '#6c7c49';
  grctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 45; i += 1) {
    const px = hash2D(i * 1.1, i * 2.3) * 512;
    const py = hash2D(i * 2.7, i * 0.5) * 512;
    const r = 38 + (i % 5) * 18;
    const gg = grctx.createRadialGradient(px, py, 6, px, py, r);
    const dryPatch = i % 3 === 0;
    gg.addColorStop(0, dryPatch ? 'rgba(154, 134, 86, 0.55)' : 'rgba(72, 102, 52, 0.5)');
    gg.addColorStop(1, 'rgba(108, 124, 73, 0)');
    grctx.fillStyle = gg;
    grctx.beginPath();
    grctx.arc(px, py, r, 0, Math.PI * 2);
    grctx.fill();
  }
  for (let i = 0; i < 9000; i += 1) {
    const x = Math.floor(hash2D(i * 0.77, i * 1.29) * 512);
    const y = Math.floor(hash2D(i * 1.43, i * 0.41) * 512);
    const gVal = 96 + Math.floor(hash2D(x, y) * 52);
    grctx.fillStyle = `rgb(${gVal - 8}, ${gVal + 6}, ${Math.floor(gVal * 0.52)})`;
    grctx.fillRect(x, y, 2, 3);
  }
  const terrainGrassMap = new THREE.CanvasTexture(grassCanvas);
  terrainGrassMap.colorSpace = THREE.SRGBColorSpace;
  terrainGrassMap.wrapS = THREE.RepeatWrapping;
  terrainGrassMap.wrapT = THREE.RepeatWrapping;
  terrainGrassMap.repeat.set(16, 16);
  terrainGrassMap.anisotropy = anisotropy;

  const terrainNormalMap = buildNormalMapFromHeight(
    256,
    (x, y) => hash2D(x * 0.35, y * 0.35) * 0.7 + Math.sin(x * 0.14) * Math.cos(y * 0.14) * 0.3,
    1.1,
    16,
    16,
    anisotropy,
  );

  // 8. Realistic Los Santos Commercial Billboards
  const billboardAlphaMap = createLosSantosBillboard(
    '#0284c7',
    '#0f766e',
    '#facc15',
    'DEL MAR BAY',
    'COASTAL RESIDENCES & MARINA',
    'NOW LEASING',
    anisotropy,
  );
  const billboardBetaMap = createLosSantosBillboard(
    '#ea580c',
    '#be123c',
    '#fde047',
    'V-SPEC GT',
    'EXOTIC MOTORS  •  DOWNTOWN',
    'NEW ARRIVAL',
    anisotropy,
  );
  const billboardGammaMap = createLosSantosBillboard(
    '#1e3a8a',
    '#0f172a',
    '#38bdf8',
    'NEXUS BANK',
    'SKYLINE TOWER PLAZA',
    'FINANCE',
    anisotropy,
  );

  // 9. Feathered Palm Frond Cutout Texture (alphaTest)
  const frondCanvas = document.createElement('canvas');
  frondCanvas.width = 256;
  frondCanvas.height = 512;
  const frctx = frondCanvas.getContext('2d')!;
  frctx.clearRect(0, 0, 256, 512);
  // Central stem
  frctx.strokeStyle = '#5a7a32';
  frctx.lineWidth = 8;
  frctx.beginPath();
  frctx.moveTo(128, 512);
  frctx.lineTo(128, 22);
  frctx.stroke();

  // Individual feathered leaflets
  for (let y = 36; y < 485; y += 16) {
    const t = (y - 36) / 449;
    const width = Math.sin(t * Math.PI) * 116 + 18;
    const shade = 75 + Math.floor(Math.sin(t * Math.PI) * 35);
    frctx.fillStyle = `rgb(${shade - 22}, ${shade + 32}, ${shade - 42})`;

    // Left leaflet
    frctx.beginPath();
    frctx.moveTo(128, y);
    frctx.quadraticCurveTo(128 - width * 0.55, y - 14, 128 - width, y + 6);
    frctx.quadraticCurveTo(128 - width * 0.55, y + 8, 128, y + 10);
    frctx.closePath();
    frctx.fill();

    // Right leaflet
    frctx.beginPath();
    frctx.moveTo(128, y);
    frctx.quadraticCurveTo(128 + width * 0.55, y - 14, 128 + width, y + 6);
    frctx.quadraticCurveTo(128 + width * 0.55, y + 8, 128, y + 10);
    frctx.closePath();
    frctx.fill();
  }
  const palmFrondMap = new THREE.CanvasTexture(frondCanvas);
  palmFrondMap.colorSpace = THREE.SRGBColorSpace;
  palmFrondMap.anisotropy = anisotropy;

  // 10. Ribbed Palm Trunk Bark Texture
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = 128;
  barkCanvas.height = 256;
  const bctx = barkCanvas.getContext('2d')!;
  bctx.fillStyle = '#755f4b';
  bctx.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 14) {
    bctx.fillStyle = y % 28 === 0 ? '#5c4837' : '#8a725c';
    bctx.fillRect(0, y, 128, 8);
    bctx.fillStyle = '#433426';
    bctx.fillRect(0, y + 7, 128, 2);
  }
  const palmBarkMap = new THREE.CanvasTexture(barkCanvas);
  palmBarkMap.colorSpace = THREE.SRGBColorSpace;
  palmBarkMap.wrapS = THREE.RepeatWrapping;
  palmBarkMap.wrapT = THREE.RepeatWrapping;
  palmBarkMap.repeat.set(1, 5);
  palmBarkMap.anisotropy = anisotropy;

  // 11. Striped Storefront Awnings
  const awningStripeMap = createAwningTexture('#b91c1c', '#f8fafc', anisotropy);
  const awningBlueMap = createAwningTexture('#0369a1', '#f8fafc', anisotropy);

  // 12. Brushed Concrete / Urban Platform Panel Texture
  const panelCanvas = document.createElement('canvas');
  panelCanvas.width = 256;
  panelCanvas.height = 256;
  const tctx = panelCanvas.getContext('2d')!;
  tctx.fillStyle = '#d8d4cc';
  tctx.fillRect(0, 0, 256, 256);
  tctx.strokeStyle = 'rgba(40, 44, 52, 0.35)';
  tctx.lineWidth = 6;
  tctx.strokeRect(6, 6, 244, 244);
  tctx.lineWidth = 2;
  tctx.strokeRect(20, 20, 216, 216);
  tctx.beginPath();
  tctx.moveTo(20, 128);
  tctx.lineTo(236, 128);
  tctx.stroke();
  tctx.fillStyle = 'rgba(40, 44, 52, 0.42)';
  for (const [rx, ry] of [
    [14, 14],
    [242, 14],
    [14, 242],
    [242, 242],
  ]) {
    tctx.beginPath();
    tctx.arc(rx, ry, 4, 0, Math.PI * 2);
    tctx.fill();
  }
  const techPanelMap = new THREE.CanvasTexture(panelCanvas);
  techPanelMap.colorSpace = THREE.SRGBColorSpace;
  techPanelMap.anisotropy = anisotropy;

  // 13. Warm Sodium-Vapor Streetlight Pool
  const lampCanvas = document.createElement('canvas');
  lampCanvas.width = 128;
  lampCanvas.height = 128;
  const lctx = lampCanvas.getContext('2d')!;
  const lGrad = lctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  lGrad.addColorStop(0, 'rgba(255, 224, 166, 0.58)');
  lGrad.addColorStop(0.5, 'rgba(255, 196, 118, 0.22)');
  lGrad.addColorStop(1, 'rgba(255, 180, 90, 0)');
  lctx.fillStyle = lGrad;
  lctx.fillRect(0, 0, 128, 128);
  const lampGlowMap = new THREE.CanvasTexture(lampCanvas);
  lampGlowMap.colorSpace = THREE.SRGBColorSpace;

  // 14. Soft contact shadow disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const sGrad = sctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  sGrad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  sGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.28)');
  sGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = sGrad;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  return {
    asphaltMap,
    asphaltNormalMap,
    asphaltRoughnessMap,
    plazaGridMap,
    plazaNormalMap,
    plazaRoughnessMap,
    sidewalkMap,
    sidewalkNormalMap,
    glassTowerMap,
    glassTowerEmissiveMap,
    glassTowerNormalMap,
    stuccoBuildingMap,
    stuccoEmissiveMap,
    stuccoNormalMap,
    facadeMap: glassTowerMap,
    facadeEmissiveMap: glassTowerEmissiveMap,
    facadeNormalMap: glassTowerNormalMap,
    terrainGrassMap,
    terrainNormalMap,
    billboardAlphaMap,
    billboardBetaMap,
    billboardGammaMap,
    palmFrondMap,
    palmBarkMap,
    awningStripeMap,
    awningBlueMap,
    techPanelMap,
    lampGlowMap,
    contactShadowMap,
    dispose() {
      asphaltMap.dispose();
      asphaltNormalMap.dispose();
      asphaltRoughnessMap.dispose();
      plazaGridMap.dispose();
      plazaNormalMap.dispose();
      plazaRoughnessMap.dispose();
      sidewalkMap.dispose();
      sidewalkNormalMap.dispose();
      glassTowerMap.dispose();
      glassTowerEmissiveMap.dispose();
      glassTowerNormalMap.dispose();
      stuccoBuildingMap.dispose();
      stuccoEmissiveMap.dispose();
      stuccoNormalMap.dispose();
      terrainGrassMap.dispose();
      terrainNormalMap.dispose();
      billboardAlphaMap.dispose();
      billboardBetaMap.dispose();
      billboardGammaMap.dispose();
      palmFrondMap.dispose();
      palmBarkMap.dispose();
      awningStripeMap.dispose();
      awningBlueMap.dispose();
      techPanelMap.dispose();
      lampGlowMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
