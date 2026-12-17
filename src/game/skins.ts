import * as THREE from 'three';
import type { SkinThemeId } from './types';

export interface SkinMaterialSet {
  primaryMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture | null;
  emissiveColor: number;
  emissiveIntensity: number;
  metalness: number;
  roughness: number;
  accentHex: number;
  sleeveHex: number;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

export function createSkinMaterials(theme: SkinThemeId, maxAnisotropy: number): SkinMaterialSet {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 8));
  const [c, ctx] = makeCanvas(256, 256);
  let emissiveMap: THREE.CanvasTexture | null = null;
  let emissiveColor = 0x000000;
  let emissiveIntensity = 0;
  let metalness = 0.78;
  let roughness = 0.34;
  let accentHex = 0x9ca3af;
  let sleeveHex = 0x353d34;

  if (theme === 'lava') {
    // Basalt volcanic plating + glowing molten orange veins
    ctx.fillStyle = '#181414';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      const v = 18 + Math.floor(Math.random() * 20);
      ctx.fillStyle = `rgb(${v},${v - 2},${v - 2})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }

    const [ec, ectx] = makeCanvas(256, 256);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 256, 256);

    for (let v = 0; v < 22; v++) {
      let x = Math.random() * 256;
      let y = Math.random() * 256;
      ctx.strokeStyle = '#ff5a1f';
      ctx.lineWidth = 3.5;
      ectx.strokeStyle = '#ff6d1f';
      ectx.lineWidth = 4;
      ctx.beginPath();
      ectx.beginPath();
      ctx.moveTo(x, y);
      ectx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (Math.random() - 0.5) * 70;
        y += (Math.random() - 0.5) * 70;
        ctx.lineTo(x, y);
        ectx.lineTo(x, y);
      }
      ctx.stroke();
      ectx.stroke();

      // Bright yellow-orange core
      ectx.strokeStyle = '#fbbf24';
      ectx.lineWidth = 1.5;
      ectx.stroke();
    }

    emissiveMap = new THREE.CanvasTexture(ec);
    emissiveMap.wrapS = THREE.RepeatWrapping;
    emissiveMap.wrapT = THREE.RepeatWrapping;
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = aniso;

    emissiveColor = 0xff5a1f;
    emissiveIntensity = 1.45;
    metalness = 0.45;
    roughness = 0.55;
    accentHex = 0xf97316;
    sleeveHex = 0x261a18;
  } else if (theme === 'snow') {
    // Frosted Alpine White + Ice Blue shards
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, 256, 256);
    const shards = ['#cbd5e1', '#94a3b8', '#f8fafc', '#7dd3fc'];
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = shards[i % shards.length];
      ctx.beginPath();
      const bx = Math.random() * 256;
      const by = Math.random() * 256;
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + (Math.random() - 0.5) * 90, by + (Math.random() - 0.5) * 90);
      ctx.lineTo(bx + (Math.random() - 0.5) * 90, by + (Math.random() - 0.5) * 90);
      ctx.closePath();
      ctx.fill();
    }
    metalness = 0.35;
    roughness = 0.28;
    accentHex = 0x38bdf8;
    sleeveHex = 0xcbd5e1;
  } else if (theme === 'forest') {
    // Woodland tactical camo
    ctx.fillStyle = '#2d4227';
    ctx.fillRect(0, 0, 256, 256);
    const blobs = ['#1e2e1a', '#4a6b3b', '#5a4632', '#394f30'];
    for (let i = 0; i < 64; i++) {
      ctx.fillStyle = blobs[i % blobs.length];
      ctx.beginPath();
      ctx.ellipse(
        Math.random() * 256,
        Math.random() * 256,
        14 + Math.random() * 26,
        8 + Math.random() * 18,
        Math.random() * Math.PI,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    metalness = 0.25;
    roughness = 0.72;
    accentHex = 0x4d7c3f;
    sleeveHex = 0x2f4328;
  } else if (theme === 'desert') {
    // Digital Sandstone Camo
    ctx.fillStyle = '#b4986c';
    ctx.fillRect(0, 0, 256, 256);
    const cols = ['#8c724c', '#cbb188', '#5e4c36', '#d6c19e'];
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = cols[i % cols.length];
      const rx = Math.floor(Math.random() * 16) * 16;
      const ry = Math.floor(Math.random() * 16) * 16;
      ctx.fillRect(rx, ry, 16 + (i % 3) * 16, 16);
    }
    metalness = 0.22;
    roughness = 0.76;
    accentHex = 0xd6b888;
    sleeveHex = 0x8f7958;
  } else if (theme === 'carbon') {
    // Woven Carbon Fiber + Amber Accent
    ctx.fillStyle = '#15171c';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 8) {
      for (let x = 0; x < 256; x += 8) {
        ctx.fillStyle = (x + y) % 16 === 0 ? '#232730' : '#191c23';
        ctx.fillRect(x, y, 7, 7);
      }
    }
    metalness = 0.65;
    roughness = 0.24;
    accentHex = 0xf59e0b;
    sleeveHex = 0x1b1d22;
  } else {
    // Standard Gunmetal
    ctx.fillStyle = '#262b33';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const shade = 32 + Math.floor(Math.random() * 18);
      ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      ctx.fillRect(0, y, 256, 1);
    }
    metalness = 0.85;
    roughness = 0.28;
    accentHex = 0x6b7280;
    sleeveHex = 0x353d34;
  }

  const primaryMap = new THREE.CanvasTexture(c);
  primaryMap.wrapS = THREE.RepeatWrapping;
  primaryMap.wrapT = THREE.RepeatWrapping;
  primaryMap.colorSpace = THREE.SRGBColorSpace;
  primaryMap.anisotropy = aniso;

  return {
    primaryMap,
    emissiveMap,
    emissiveColor,
    emissiveIntensity,
    metalness,
    roughness,
    accentHex,
    sleeveHex,
    dispose: () => {
      primaryMap.dispose();
      emissiveMap?.dispose();
    },
  };
}
