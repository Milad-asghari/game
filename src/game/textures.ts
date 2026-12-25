import * as THREE from 'three';

export interface TacticalTextures {
  asphalt: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  hazardConcrete: THREE.CanvasTexture;
  brickMasonry: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  warehouseSiding: THREE.CanvasTexture;
  warehouseBump: THREE.CanvasTexture;
  desertSand: THREE.CanvasTexture;
  alpineSnow: THREE.CanvasTexture;
  iceSheet: THREE.CanvasTexture;
  volcanicBasalt: THREE.CanvasTexture;
  moltenLava: THREE.CanvasTexture;
  foundryPanel: THREE.CanvasTexture;
  camoFabric: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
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

  // 1. High-Detail Weathered Asphalt & Expansion Joints (scaled for 120m x 120m)
  const [asphC, asphCtx] = makeCanvas(512, 512);
  asphCtx.fillStyle = '#2b2f35';
  asphCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 11000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 30 + Math.floor(Math.random() * 34);
    asphCtx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    asphCtx.fillRect(x, y, 2, 2);
  }
  for (let p = 0; p < 6; p++) {
    const grad = asphCtx.createRadialGradient(
      Math.random() * 512,
      Math.random() * 512,
      4,
      Math.random() * 512,
      Math.random() * 512,
      64,
    );
    grad.addColorStop(0, 'rgba(15,17,20,0.28)');
    grad.addColorStop(1, 'rgba(15,17,20,0)');
    asphCtx.fillStyle = grad;
    asphCtx.fillRect(0, 0, 512, 512);
  }
  asphCtx.strokeStyle = 'rgba(12, 14, 18, 0.78)';
  asphCtx.lineWidth = 3;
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
  asphCtx.fillStyle = 'rgba(217, 164, 52, 0.2)';
  asphCtx.fillRect(248, 16, 16, 92);
  asphCtx.fillRect(248, 272, 16, 92);
  const asphalt = finalizeTexture(asphC, aniso, true, 24, 24);

  const [asphBumpC, asphBumpCtx] = makeCanvas(256, 256);
  asphBumpCtx.fillStyle = '#808080';
  asphBumpCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const v = 90 + Math.floor(Math.random() * 75);
    asphBumpCtx.fillStyle = `rgb(${v},${v},${v})`;
    asphBumpCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const asphaltBump = finalizeTexture(asphBumpC, aniso, false, 24, 24);

  // 2. Architectural Poured Concrete + Bump Map
  const [concC, concCtx] = makeCanvas(512, 512);
  const [concBC, concBCtx] = makeCanvas(512, 512);
  concCtx.fillStyle = '#7e838b';
  concCtx.fillRect(0, 0, 512, 512);
  concBCtx.fillStyle = '#848484';
  concBCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 5500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 102 + Math.floor(Math.random() * 44);
    concCtx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.35)`;
    concCtx.fillRect(x, y, 3, 3);
    const bv = 108 + Math.floor(Math.random() * 46);
    concBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    concBCtx.fillRect(x, y, 3, 3);
  }
  for (let s = 0; s < 28; s++) {
    const sx = Math.random() * 512;
    const len = 60 + Math.random() * 190;
    const g = concCtx.createLinearGradient(sx, 0, sx, len);
    g.addColorStop(0, 'rgba(38,40,44,0.28)');
    g.addColorStop(1, 'rgba(38,40,44,0)');
    concCtx.fillStyle = g;
    concCtx.fillRect(sx, 0, 6 + Math.random() * 10, len);
  }
  concCtx.strokeStyle = 'rgba(42,46,52,0.5)';
  concCtx.lineWidth = 3;
  concCtx.strokeRect(4, 4, 504, 504);
  concBCtx.strokeStyle = '#404040';
  concBCtx.lineWidth = 4;
  concBCtx.strokeRect(4, 4, 504, 504);
  for (const hx of [64, 256, 448]) {
    for (const hy of [96, 416]) {
      concCtx.fillStyle = 'rgba(35,38,42,0.68)';
      concCtx.beginPath();
      concCtx.arc(hx, hy, 7, 0, Math.PI * 2);
      concCtx.fill();
      concBCtx.fillStyle = '#383838';
      concBCtx.beginPath();
      concBCtx.arc(hx, hy, 7, 0, Math.PI * 2);
      concBCtx.fill();
    }
  }
  const concrete = finalizeTexture(concC, aniso, true, 1, 1);
  const concreteBump = finalizeTexture(concBC, aniso, false, 1, 1);

  // 3. Concrete Hazard Barrier
  const [hazC, hazCtx] = makeCanvas(512, 256);
  hazCtx.fillStyle = '#7e838a';
  hazCtx.fillRect(0, 0, 512, 256);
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
  for (let i = 0; i < 2000; i++) {
    const v = 90 + Math.floor(Math.random() * 55);
    hazCtx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    hazCtx.fillRect(Math.random() * 512, Math.random() * 256, 3, 3);
  }
  const hazardConcrete = finalizeTexture(hazC, aniso, true, 1, 1);

  // 4. Architectural Brick / Concrete Block Masonry + Bump
  const [brickC, brickCtx] = makeCanvas(512, 512);
  const [brickBC, brickBCtx] = makeCanvas(512, 512);
  brickCtx.fillStyle = '#5a534c';
  brickCtx.fillRect(0, 0, 512, 512);
  brickBCtx.fillStyle = '#3d3d3d';
  brickBCtx.fillRect(0, 0, 512, 512);

  const rows = 16;
  const cols = 8;
  const bw = 512 / cols;
  const bh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw / 2);
    for (let c = -1; c <= cols; c++) {
      const shade = 115 + Math.floor(Math.random() * 34);
      const warm = Math.floor(Math.random() * 14);
      brickCtx.fillStyle = `rgb(${shade + warm},${shade + 4},${shade - 2})`;
      const x = c * bw + offset + 3;
      const y = r * bh + 3;
      brickCtx.fillRect(x, y, bw - 6, bh - 6);

      const bv = 175 + Math.floor(Math.random() * 50);
      brickBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      brickBCtx.fillRect(x, y, bw - 6, bh - 6);
    }
  }
  for (let i = 0; i < 3200; i++) {
    brickCtx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)';
    brickCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 2);
  }
  const brickMasonry = finalizeTexture(brickC, aniso, true, 2, 1);
  const brickBump = finalizeTexture(brickBC, aniso, false, 2, 1);

  // 5. Industrial Corrugated Warehouse Cladding + Bump
  const [wareC, wareCtx] = makeCanvas(512, 512);
  const [wareBC, wareBCtx] = makeCanvas(512, 512);
  wareCtx.fillStyle = '#47525e';
  wareCtx.fillRect(0, 0, 512, 512);
  wareBCtx.fillStyle = '#808080';
  wareBCtx.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 20) {
    const g = wareCtx.createLinearGradient(x, 0, x + 20, 0);
    g.addColorStop(0, '#363f48');
    g.addColorStop(0.5, '#596675');
    g.addColorStop(1, '#313942');
    wareCtx.fillStyle = g;
    wareCtx.fillRect(x, 0, 20, 512);

    const bg = wareBCtx.createLinearGradient(x, 0, x + 20, 0);
    bg.addColorStop(0, '#444444');
    bg.addColorStop(0.5, '#dedede');
    bg.addColorStop(1, '#444444');
    wareBCtx.fillStyle = bg;
    wareBCtx.fillRect(x, 0, 20, 512);
  }
  for (const sy of [170, 340]) {
    wareCtx.fillStyle = '#252c34';
    wareCtx.fillRect(0, sy, 512, 4);
    wareCtx.fillStyle = '#738294';
    for (let rx = 10; rx < 512; rx += 20) {
      wareCtx.fillRect(rx - 1, sy - 6, 3, 3);
      wareCtx.fillRect(rx - 1, sy + 7, 3, 3);
    }
  }
  const grime = wareCtx.createLinearGradient(0, 360, 0, 512);
  grime.addColorStop(0, 'rgba(38,32,26,0)');
  grime.addColorStop(1, 'rgba(38,32,26,0.45)');
  wareCtx.fillStyle = grime;
  wareCtx.fillRect(0, 360, 512, 152);
  const warehouseSiding = finalizeTexture(wareC, aniso, true, 2, 1);
  const warehouseBump = finalizeTexture(wareBC, aniso, false, 2, 1);

  // 6. Outer Desert & Scrub Terrain
  const [sandC, sandCtx] = makeCanvas(512, 512);
  sandCtx.fillStyle = '#625646';
  sandCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = 70 + Math.floor(Math.random() * 44);
    sandCtx.fillStyle = `rgba(${v + 16},${v + 6},${v - 8},0.36)`;
    sandCtx.fillRect(Math.random() * 512, Math.random() * 512, 4, 2);
  }
  sandCtx.strokeStyle = 'rgba(42,35,28,0.16)';
  sandCtx.lineWidth = 3;
  for (let y = 12; y < 512; y += 24) {
    sandCtx.beginPath();
    sandCtx.moveTo(0, y);
    sandCtx.bezierCurveTo(170, y + 10, 340, y - 10, 512, y);
    sandCtx.stroke();
  }
  const desertSand = finalizeTexture(sandC, aniso, true, 34, 34);

  // 6B. Alpine Snow (Frostbite Outer Terrain)
  const [snowC, snowCtx] = makeCanvas(512, 512);
  snowCtx.fillStyle = '#cfdbe7';
  snowCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7500; i++) {
    const b = 212 + Math.floor(Math.random() * 42);
    snowCtx.fillStyle = `rgba(${b - 8},${b},${b + 8},0.45)`;
    snowCtx.fillRect(Math.random() * 512, Math.random() * 512, 4, 3);
  }
  snowCtx.strokeStyle = 'rgba(130, 165, 200, 0.22)';
  snowCtx.lineWidth = 4;
  for (let y = 16; y < 512; y += 36) {
    snowCtx.beginPath();
    snowCtx.moveTo(0, y);
    snowCtx.bezierCurveTo(150, y + 12, 350, y - 12, 512, y);
    snowCtx.stroke();
  }
  const alpineSnow = finalizeTexture(snowC, aniso, true, 30, 30);

  // 6C. Frosted Concrete & Glacier Ice Sheet (Frostbite Playable Deck)
  const [iceC, iceCtx] = makeCanvas(512, 512);
  iceCtx.fillStyle = '#89a7c2';
  iceCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const v = 132 + Math.floor(Math.random() * 58);
    iceCtx.fillStyle = `rgba(${v},${v + 16},${v + 28},0.34)`;
    iceCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  iceCtx.strokeStyle = 'rgba(215, 236, 255, 0.5)';
  iceCtx.lineWidth = 2;
  for (let g = 0; g <= 512; g += 128) {
    iceCtx.beginPath();
    iceCtx.moveTo(g, 0);
    iceCtx.lineTo(g, 512);
    iceCtx.stroke();
    iceCtx.beginPath();
    iceCtx.moveTo(0, g);
    iceCtx.lineTo(512, g);
    iceCtx.stroke();
  }
  // Crystalline snow dusting along seams
  for (let c = 0; c < 18; c++) {
    const grad = iceCtx.createRadialGradient(
      Math.random() * 512,
      Math.random() * 512,
      3,
      Math.random() * 512,
      Math.random() * 512,
      58,
    );
    grad.addColorStop(0, 'rgba(240,248,255,0.42)');
    grad.addColorStop(1, 'rgba(240,248,255,0)');
    iceCtx.fillStyle = grad;
    iceCtx.fillRect(0, 0, 512, 512);
  }
  const iceSheet = finalizeTexture(iceC, aniso, true, 22, 22);

  // 6D. Volcanic Basalt & Scorched Foundry Plates
  const [basaltC, basaltCtx] = makeCanvas(512, 512);
  basaltCtx.fillStyle = '#201d21';
  basaltCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9500; i++) {
    const v = 24 + Math.floor(Math.random() * 34);
    basaltCtx.fillStyle = `rgb(${v + 4},${v},${v + 2})`;
    basaltCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 2);
  }
  basaltCtx.strokeStyle = 'rgba(10, 8, 12, 0.85)';
  basaltCtx.lineWidth = 3;
  for (let g = 0; g <= 512; g += 128) {
    basaltCtx.beginPath();
    basaltCtx.moveTo(g, 0);
    basaltCtx.lineTo(g, 512);
    basaltCtx.stroke();
    basaltCtx.beginPath();
    basaltCtx.moveTo(0, g);
    basaltCtx.lineTo(512, g);
    basaltCtx.stroke();
  }
  basaltCtx.fillStyle = 'rgba(234, 88, 12, 0.25)';
  basaltCtx.fillRect(246, 20, 14, 72);
  basaltCtx.fillRect(246, 276, 14, 72);
  const volcanicBasalt = finalizeTexture(basaltC, aniso, true, 24, 24);

  // 6E. Molten Magma Channel Surface
  const [lavaC, lavaCtx] = makeCanvas(512, 512);
  lavaCtx.fillStyle = '#2a0904';
  lavaCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 36; i++) {
    const cx = Math.random() * 512;
    const cy = Math.random() * 512;
    const g = lavaCtx.createRadialGradient(cx, cy, 4, cx, cy, 44 + Math.random() * 56);
    g.addColorStop(0, '#fde047');
    g.addColorStop(0.35, '#f97316');
    g.addColorStop(0.75, '#991b1b');
    g.addColorStop(1, 'rgba(38,10,5,0)');
    lavaCtx.fillStyle = g;
    lavaCtx.fillRect(0, 0, 512, 512);
  }
  for (let crust = 0; crust < 30; crust++) {
    lavaCtx.fillStyle = 'rgba(22, 12, 12, 0.72)';
    lavaCtx.beginPath();
    lavaCtx.ellipse(
      Math.random() * 512,
      Math.random() * 512,
      14 + Math.random() * 26,
      8 + Math.random() * 14,
      Math.random() * Math.PI,
      0,
      Math.PI * 2,
    );
    lavaCtx.fill();
  }
  const moltenLava = finalizeTexture(lavaC, aniso, true, 8, 2);

  // 6F. Obsidian Foundry Heavy Steel Wall Cladding
  const [fndC, fndCtx] = makeCanvas(512, 512);
  fndCtx.fillStyle = '#28262b';
  fndCtx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 32) {
    fndCtx.fillStyle = x % 64 === 0 ? '#312f35' : '#242227';
    fndCtx.fillRect(x, 0, 30, 512);
  }
  fndCtx.fillStyle = '#c2410c';
  fndCtx.fillRect(0, 428, 512, 22);
  fndCtx.fillStyle = '#18161a';
  fndCtx.fillRect(0, 170, 512, 6);
  fndCtx.fillRect(0, 340, 512, 6);
  const foundryPanel = finalizeTexture(fndC, aniso, true, 2, 1);

  // 7. Tactical Ripstop Uniform Fabric + Bump
  const [fabC, fabCtx] = makeCanvas(256, 256);
  const [fabBC, fabBCtx] = makeCanvas(256, 256);
  fabCtx.fillStyle = '#3b4236';
  fabCtx.fillRect(0, 0, 256, 256);
  const camoBlobs = ['#2c3328', '#4c5442', '#5b5241', '#353c31'];
  for (let i = 0; i < 48; i++) {
    fabCtx.fillStyle = camoBlobs[i % camoBlobs.length];
    fabCtx.beginPath();
    fabCtx.ellipse(
      Math.random() * 256,
      Math.random() * 256,
      14 + Math.random() * 22,
      8 + Math.random() * 14,
      Math.random() * Math.PI,
      0,
      Math.PI * 2,
    );
    fabCtx.fill();
  }
  fabCtx.strokeStyle = 'rgba(0,0,0,0.14)';
  fabCtx.lineWidth = 1;
  fabBCtx.fillStyle = '#808080';
  fabBCtx.fillRect(0, 0, 256, 256);
  fabBCtx.strokeStyle = '#a8a8a8';
  fabBCtx.lineWidth = 1;
  for (let g = 0; g < 256; g += 8) {
    fabCtx.beginPath();
    fabCtx.moveTo(g, 0);
    fabCtx.lineTo(g, 256);
    fabCtx.stroke();
    fabCtx.beginPath();
    fabCtx.moveTo(0, g);
    fabCtx.lineTo(256, g);
    fabCtx.stroke();

    fabBCtx.beginPath();
    fabBCtx.moveTo(g, 0);
    fabBCtx.lineTo(g, 256);
    fabBCtx.stroke();
    fabBCtx.beginPath();
    fabBCtx.moveTo(0, g);
    fabBCtx.lineTo(256, g);
    fabBCtx.stroke();
  }
  const camoFabric = finalizeTexture(fabC, aniso, true, 2, 2);
  const fabricBump = finalizeTexture(fabBC, aniso, false, 2, 2);

  // 8. Shipping Containers
  const makeContainerTex = (baseHex: string, darkHex: string, lightHex: string, code: string) => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);

    for (let x = 0; x < 512; x += 24) {
      ctx.fillStyle = lightHex;
      ctx.fillRect(x, 18, 9, 476);
      ctx.fillStyle = darkHex;
      ctx.fillRect(x + 12, 18, 8, 476);
    }

    ctx.fillStyle = darkHex;
    ctx.fillRect(0, 0, 512, 22);
    ctx.fillRect(0, 490, 512, 22);

    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 4, 2);
    }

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

  // 9. Military Supply Crate
  const [crateC, crateCtx] = makeCanvas(256, 256);
  crateCtx.fillStyle = '#7c5d3b';
  crateCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    crateCtx.fillStyle = y % 64 === 0 ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.04)';
    crateCtx.fillRect(0, y, 256, 30);
    crateCtx.fillStyle = '#3f2c18';
    crateCtx.fillRect(0, y + 30, 256, 2);
  }
  crateCtx.strokeStyle = '#4f3921';
  crateCtx.lineWidth = 24;
  crateCtx.strokeRect(12, 12, 232, 232);
  crateCtx.beginPath();
  crateCtx.moveTo(20, 20);
  crateCtx.lineTo(236, 236);
  crateCtx.lineWidth = 14;
  crateCtx.stroke();
  crateCtx.fillStyle = 'rgba(235, 225, 195, 0.78)';
  crateCtx.font = 'bold 20px monospace';
  crateCtx.fillText('ORD-556', 78, 134);
  const crateWood = finalizeTexture(crateC, aniso, true, 1, 1);

  // 10. Steel Catwalk Grating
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

  // 11. Brushed Gunmetal
  const [metalC, metalCtx] = makeCanvas(256, 256);
  metalCtx.fillStyle = '#252930';
  metalCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const shade = 30 + Math.floor(Math.random() * 22);
    metalCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    metalCtx.fillRect(0, y, 256, 1);
  }
  const brushedMetal = finalizeTexture(metalC, aniso, true, 1, 1);

  // 12. Holographic Red Dot Optic Reticle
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
    concreteBump,
    hazardConcrete,
    brickMasonry,
    brickBump,
    warehouseSiding,
    warehouseBump,
    desertSand,
    alpineSnow,
    iceSheet,
    volcanicBasalt,
    moltenLava,
    foundryPanel,
    camoFabric,
    fabricBump,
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
    concreteBump,
    hazardConcrete,
    brickMasonry,
    brickBump,
    warehouseSiding,
    warehouseBump,
    desertSand,
    alpineSnow,
    iceSheet,
    volcanicBasalt,
    moltenLava,
    foundryPanel,
    camoFabric,
    fabricBump,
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
