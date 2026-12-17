import * as THREE from 'three';

export interface TacticalTextures {
  asphalt: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  hazardConcrete: THREE.CanvasTexture;
  containerOlive: THREE.CanvasTexture;
  containerSlate: THREE.CanvasTexture;
  containerRust: THREE.CanvasTexture;
  crateWood: THREE.CanvasTexture;
  steelGrate: THREE.CanvasTexture;
  brushedMetal: THREE.CanvasTexture;
  redDotReticle: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTacticalTextures(maxAnisotropy: number): TacticalTextures {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 8));

  // 1. Tactical Proving Ground Asphalt/Concrete Slab
  const [asphC, asphCtx] = makeCanvas(512, 512);
  asphCtx.fillStyle = '#2d3138';
  asphCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 34 + Math.floor(Math.random() * 28);
    asphCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    asphCtx.fillRect(x, y, 2, 2);
  }
  // Expansion joint grid lines
  asphCtx.strokeStyle = 'rgba(12, 14, 18, 0.72)';
  asphCtx.lineWidth = 4;
  for (let g = 0; g <= 512; g += 128) {
    asphCtx.beginPath();
    asphCtx.moveTo(g, 0);
    asphCtx.lineTo(g, 512);
    asphCtx.stroke();
    asphCtx.beginPath();
    asphCtx.moveTo(0, g);
    asphCtx.lineTo(512, g);
    asphCtx.stroke();
  }
  // Subtle worn tactical lane stripes
  asphCtx.fillStyle = 'rgba(217, 164, 52, 0.22)';
  asphCtx.fillRect(246, 16, 20, 92);
  asphCtx.fillRect(246, 272, 20, 92);
  const asphalt = finalizeTexture(asphC, aniso, true, 18, 18);

  // Asphalt bump map
  const [asphBumpC, asphBumpCtx] = makeCanvas(256, 256);
  asphBumpCtx.fillStyle = '#808080';
  asphBumpCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const v = 96 + Math.floor(Math.random() * 64);
    asphBumpCtx.fillStyle = `rgb(${v},${v},${v})`;
    asphBumpCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const asphaltBump = finalizeTexture(asphBumpC, aniso, false, 18, 18);

  // 2. Weathered Concrete Wall
  const [concC, concCtx] = makeCanvas(512, 512);
  concCtx.fillStyle = '#7b8088';
  concCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) {
    const v = 105 + Math.floor(Math.random() * 40);
    concCtx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.35)`;
    concCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  concCtx.strokeStyle = 'rgba(40,44,50,0.45)';
  concCtx.lineWidth = 3;
  concCtx.strokeRect(4, 4, 504, 504);
  // Formwork tie holes
  concCtx.fillStyle = 'rgba(35,38,42,0.65)';
  for (const hx of [64, 256, 448]) {
    for (const hy of [96, 416]) {
      concCtx.beginPath();
      concCtx.arc(hx, hy, 7, 0, Math.PI * 2);
      concCtx.fill();
    }
  }
  const concrete = finalizeTexture(concC, aniso, true, 1, 1);

  // 3. Concrete Hazard Barrier
  const [hazC, hazCtx] = makeCanvas(512, 256);
  hazCtx.fillStyle = '#7e838a';
  hazCtx.fillRect(0, 0, 512, 256);
  // Top warning chevron stripe
  hazCtx.save();
  hazCtx.beginPath();
  hazCtx.rect(0, 0, 512, 64);
  hazCtx.clip();
  hazCtx.fillStyle = '#d99a1e';
  hazCtx.fillRect(0, 0, 512, 64);
  hazCtx.fillStyle = '#1d2024';
  for (let x = -64; x < 576; x += 64) {
    hazCtx.beginPath();
    hazCtx.moveTo(x, 0);
    hazCtx.lineTo(x + 32, 0);
    hazCtx.lineTo(x - 12, 64);
    hazCtx.lineTo(x - 44, 64);
    hazCtx.closePath();
    hazCtx.fill();
  }
  hazCtx.restore();
  for (let i = 0; i < 1800; i++) {
    const v = 90 + Math.floor(Math.random() * 55);
    hazCtx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    hazCtx.fillRect(Math.random() * 512, Math.random() * 256, 3, 3);
  }
  const hazardConcrete = finalizeTexture(hazC, aniso, true, 1, 1);

  // 4. Corrugated Shipping Container helper
  const makeContainerTex = (baseHex: string, darkHex: string, lightHex: string, code: string) => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);

    // Corrugated vertical ribs
    for (let x = 0; x < 512; x += 24) {
      ctx.fillStyle = lightHex;
      ctx.fillRect(x, 18, 9, 476);
      ctx.fillStyle = darkHex;
      ctx.fillRect(x + 12, 18, 8, 476);
    }

    // Top & bottom structural rails
    ctx.fillStyle = darkHex;
    ctx.fillRect(0, 0, 512, 22);
    ctx.fillRect(0, 490, 512, 22);

    // Subtle grime & scratches
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 4, 2);
    }

    // Stencil serial code
    ctx.fillStyle = 'rgba(240, 242, 245, 0.72)';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(code, 34, 72);
    ctx.font = 'bold 16px monospace';
    ctx.fillText('MAX GROSS 30,480 KG', 34, 100);

    return finalizeTexture(c, aniso, true, 1, 1);
  };

  const containerOlive = makeContainerTex('#42513a', '#2c3727', '#55674c', 'MER-4421');
  const containerSlate = makeContainerTex('#35485c', '#23303f', '#465e77', 'TAC-8804');
  const containerRust = makeContainerTex('#85442e', '#5b2c1d', '#9e563d', 'IND-1097');

  // 5. Military Supply Crate
  const [crateC, crateCtx] = makeCanvas(256, 256);
  crateCtx.fillStyle = '#7c5d3b';
  crateCtx.fillRect(0, 0, 256, 256);
  // Wood plank grain
  for (let y = 0; y < 256; y += 32) {
    crateCtx.fillStyle = y % 64 === 0 ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.04)';
    crateCtx.fillRect(0, y, 256, 30);
    crateCtx.fillStyle = '#3f2c18';
    crateCtx.fillRect(0, y + 30, 256, 2);
  }
  // Outer frame braces
  crateCtx.strokeStyle = '#4f3921';
  crateCtx.lineWidth = 24;
  crateCtx.strokeRect(12, 12, 232, 232);
  // Diagonal brace
  crateCtx.beginPath();
  crateCtx.moveTo(20, 20);
  crateCtx.lineTo(236, 236);
  crateCtx.lineWidth = 14;
  crateCtx.stroke();
  // Stencil
  crateCtx.fillStyle = 'rgba(235, 225, 195, 0.78)';
  crateCtx.font = 'bold 20px monospace';
  crateCtx.fillText('ORD-556', 78, 134);
  const crateWood = finalizeTexture(crateC, aniso, true, 1, 1);

  // 6. Steel Catwalk Grating
  const [grateC, grateCtx] = makeCanvas(256, 256);
  grateCtx.fillStyle = '#262b33';
  grateCtx.fillRect(0, 0, 256, 256);
  grateCtx.strokeStyle = '#535d6b';
  grateCtx.lineWidth = 4;
  for (let i = -256; i < 512; i += 24) {
    grateCtx.beginPath();
    grateCtx.moveTo(i, 0);
    grateCtx.lineTo(i + 256, 256);
    grateCtx.stroke();
    grateCtx.beginPath();
    grateCtx.moveTo(i + 256, 0);
    grateCtx.lineTo(i, 256);
    grateCtx.stroke();
  }
  const steelGrate = finalizeTexture(grateC, aniso, true, 4, 2);

  // 7. Brushed Gunmetal
  const [metalC, metalCtx] = makeCanvas(256, 256);
  metalCtx.fillStyle = '#252930';
  metalCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const shade = 30 + Math.floor(Math.random() * 22);
    metalCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    metalCtx.fillRect(0, y, 256, 1);
  }
  const brushedMetal = finalizeTexture(metalC, aniso, true, 1, 1);

  // 8. Holographic Red Dot Optic Reticle
  const [retC, retCtx] = makeCanvas(128, 128);
  retCtx.clearRect(0, 0, 128, 128);
  retCtx.strokeStyle = 'rgba(255, 56, 56, 0.9)';
  retCtx.lineWidth = 3;
  retCtx.beginPath();
  retCtx.arc(64, 64, 28, 0.25, Math.PI * 0.5 - 0.25);
  retCtx.stroke();
  retCtx.beginPath();
  retCtx.arc(64, 64, 28, Math.PI * 0.5 + 0.25, Math.PI - 0.25);
  retCtx.stroke();
  retCtx.beginPath();
  retCtx.arc(64, 64, 28, Math.PI + 0.25, Math.PI * 1.5 - 0.25);
  retCtx.stroke();
  retCtx.beginPath();
  retCtx.arc(64, 64, 28, Math.PI * 1.5 + 0.25, Math.PI * 2 - 0.25);
  retCtx.stroke();
  retCtx.fillStyle = '#ff3b3b';
  retCtx.beginPath();
  retCtx.arc(64, 64, 4, 0, Math.PI * 2);
  retCtx.fill();
  const redDotReticle = finalizeTexture(retC, aniso, true, 1, 1);

  const all = [
    asphalt,
    asphaltBump,
    concrete,
    hazardConcrete,
    containerOlive,
    containerSlate,
    containerRust,
    crateWood,
    steelGrate,
    brushedMetal,
    redDotReticle,
  ];

  return {
    asphalt,
    asphaltBump,
    concrete,
    hazardConcrete,
    containerOlive,
    containerSlate,
    containerRust,
    crateWood,
    steelGrate,
    brushedMetal,
    redDotReticle,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
