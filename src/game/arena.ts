import * as THREE from 'three';
import type { TacticalTextures } from './textures';
import type { MapId, MinimapStructure } from './types';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  material: 'metal' | 'concrete' | 'wood';
}

export interface WalkSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  heightAt: (x: number, z: number) => number;
}

export interface PickupPad {
  id: string;
  kind: 'medkit' | 'ammo';
  position: THREE.Vector3;
  mesh: THREE.Group;
  ring: THREE.Mesh;
  cooldown: number;
}

export interface ArenaData {
  mapId: MapId;
  group: THREE.Group;
  colliders: BoxCollider[];
  walkSurfaces: WalkSurface[];
  bulletBlockers: THREE.Object3D[];
  waypoints: THREE.Vector3[];
  alphaSpawns: THREE.Vector3[];
  bravoSpawns: THREE.Vector3[];
  ffaSpawns: THREE.Vector3[];
  pickups: PickupPad[];
  arenaHalfSize: number;
  minimapStructures: MinimapStructure[];
  vehicleSpawn: { x: number; z: number; yaw: number };
  skyTopColor: number;
  skyHorizonColor: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  dispose: () => void;
}

interface MapPalette {
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  floorTex: THREE.Texture;
  outerTex: THREE.Texture;
  wallMatType: 'concrete' | 'slate' | 'basalt';
  rockHue: number;
  rockSat: number;
  rockLit: number;
  treeHue: number;
  treeSat: number;
  treeLit: number;
  hasTrees: boolean;
}

export function buildTacticalArena(textures: TacticalTextures, mapId: MapId = 'meridian'): ArenaData {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const walkSurfaces: WalkSurface[] = [];
  const bulletBlockers: THREE.Object3D[] = [];
  const pickups: PickupPad[] = [];
  const minimapStructures: MinimapStructure[] = [];

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  // Expanded 120m x 120m playable arena across all maps!
  const arenaHalfSize = 60;

  const palette: MapPalette =
    mapId === 'frostbite'
      ? {
          skyTop: 0x2f5885,
          skyHorizon: 0xd7e7f5,
          fogColor: 0xcde0ef,
          fogDensity: 0.0038,
          sunColor: 0xf4f8ff,
          sunIntensity: 2.4,
          hemiSky: 0xdcebf7,
          hemiGround: 0x71859b,
          floorTex: textures.iceSheet,
          outerTex: textures.alpineSnow,
          wallMatType: 'slate',
          rockHue: 0.56,
          rockSat: 0.18,
          rockLit: 0.55,
          treeHue: 0.42,
          treeSat: 0.24,
          treeLit: 0.36,
          hasTrees: true,
        }
      : mapId === 'foundry'
        ? {
            skyTop: 0x22141e,
            skyHorizon: 0x723828,
            fogColor: 0x45241e,
            fogDensity: 0.0046,
            sunColor: 0xffb178,
            sunIntensity: 2.15,
            hemiSky: 0x9b7e91,
            hemiGround: 0x4b271a,
            floorTex: textures.volcanicBasalt,
            outerTex: textures.volcanicBasalt,
            wallMatType: 'basalt',
            rockHue: 0.04,
            rockSat: 0.14,
            rockLit: 0.18,
            treeHue: 0.05,
            treeSat: 0.15,
            treeLit: 0.2,
            hasTrees: false,
          }
        : {
            skyTop: 0x3f6fa3,
            skyHorizon: 0xcfd9e3,
            fogColor: 0xc4cfd9,
            fogDensity: 0.004,
            sunColor: 0xfff1d6,
            sunIntensity: 2.35,
            hemiSky: 0xbfd8f0,
            hemiGround: 0x5c5346,
            floorTex: textures.asphalt,
            outerTex: textures.desertSand,
            wallMatType: 'concrete',
            rockHue: 0.08,
            rockSat: 0.12,
            rockLit: 0.28,
            treeHue: 0.28,
            treeSat: 0.28,
            treeLit: 0.2,
            hasTrees: true,
          };

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: palette.floorTex,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.04,
      roughness: mapId === 'frostbite' ? 0.56 : 0.88,
      metalness: mapId === 'frostbite' ? 0.14 : 0.06,
    }),
  );

  const outerTerrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: palette.outerTex,
      roughness: mapId === 'frostbite' ? 0.86 : 0.96,
      metalness: 0.02,
    }),
  );

  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: mapId === 'frostbite' ? 0xdbe5ef : mapId === 'foundry' ? 0x59575f : 0xffffff,
      map: textures.concrete,
      bumpMap: textures.concreteBump,
      bumpScale: 0.035,
      roughness: 0.84,
      metalness: 0.06,
    }),
  );

  const brickMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: mapId === 'frostbite' ? 0xc2d0de : mapId === 'foundry' ? 0x4f4749 : 0xffffff,
      map: textures.brickMasonry,
      bumpMap: textures.brickBump,
      bumpScale: 0.05,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );

  const warehouseMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: mapId === 'foundry' ? textures.foundryPanel : textures.warehouseSiding,
      bumpMap: textures.warehouseBump,
      bumpScale: 0.055,
      roughness: 0.52,
      metalness: 0.64,
    }),
  );

  const hazardBarrierMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.hazardConcrete,
      bumpMap: textures.concreteBump,
      bumpScale: 0.025,
      roughness: 0.8,
      metalness: 0.06,
    }),
  );

  const oliveMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.containerOlive, roughness: 0.56, metalness: 0.42 }));
  const slateMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.containerSlate, roughness: 0.52, metalness: 0.48 }));
  const rustMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.containerRust, roughness: 0.66, metalness: 0.35 }));
  const crateMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.crateWood, roughness: 0.85, metalness: 0.04 }));
  const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x333a44, roughness: 0.36, metalness: 0.84 }));
  const roofTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.45, metalness: 0.72 }));
  const sandbagMat = trackMat(new THREE.MeshStandardMaterial({ color: mapId === 'frostbite' ? 0x9aa9b8 : 0x8b7b5f, roughness: 0.94, metalness: 0.02 }));
  const grateMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.steelGrate, roughness: 0.42, metalness: 0.75 }));
  const yellowRailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: mapId === 'frostbite' ? 0x38bdf8 : mapId === 'foundry' ? 0xf97316 : 0xdca01f,
      roughness: 0.46,
      metalness: 0.28,
    }),
  );
  const windowGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: mapId === 'foundry' ? 0xfb923c : 0x6ba8c9,
      transparent: true,
      opacity: 0.48,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
    }),
  );
  const drumRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9e2b25, roughness: 0.44, metalness: 0.58 }));
  const drumBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2a547e, roughness: 0.44, metalness: 0.58 }));
  const lavaMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.moltenLava,
      emissiveMap: textures.moltenLava,
      emissive: new THREE.Color(0xff5a12),
      emissiveIntensity: 1.35,
      roughness: 0.65,
      metalness: 0.1,
    }),
  );

  // 1. Wide Atmospheric Sky Dome (r=320) & Outer Landscape (560m x 560m)
  const skyGeo = trackGeo(new THREE.SphereGeometry(320, 28, 18));
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(palette.skyTop) },
        horizonColor: { value: new THREE.Color(palette.skyHorizon) },
        sunColor: { value: new THREE.Color(palette.sunColor) },
        sunDir: { value: new THREE.Vector3(44, 64, 34).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldPos;
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 sunColor;
        uniform vec3 sunDir;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, topColor, pow(h, 0.55));
          float sunAmt = max(dot(dir, sunDir), 0.0);
          col += sunColor * pow(sunAmt, 42.0) * 0.55;
          col += sunColor * pow(sunAmt, 6.0) * 0.14;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  group.add(new THREE.Mesh(skyGeo, skyMat));

  const outerGround = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(560, 560)), outerTerrainMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.04;
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // Outer perimeter natural terrain formations (mesas / glacier ridges / volcanic spires)
  const rockGeo = trackGeo(mapId === 'foundry' ? new THREE.ConeGeometry(1.15, 2.8, 6) : new THREE.DodecahedronGeometry(1, 1));
  const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.04 }));
  const rockCount = 68;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  const rockTint = new THREE.Color();
  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2;
    const dist = 76 + (i % 5) * 18 + Math.random() * 18;
    const sy = mapId === 'foundry' ? 3.5 + (i % 5) * 2.8 : 2.6 + (i % 4) * 2.4;
    dummy.position.set(Math.cos(angle) * dist, sy * 0.4, Math.sin(angle) * dist);
    dummy.scale.set(5.2 + (i % 4) * 2.6, sy, 4.6 + (i % 5) * 2.0);
    dummy.rotation.set(0.06 * (i % 3), angle + i, 0.06 * (i % 2));
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    rockTint.setHSL(palette.rockHue, palette.rockSat, palette.rockLit + (i % 5) * 0.04);
    rockInst.setColorAt(i, rockTint);
  }
  rockInst.computeBoundingSphere();
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  group.add(rockInst);

  if (palette.hasTrees) {
    const treeCount = 48;
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.3, 3.6, 7));
    const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.95 }));
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crownGeo = trackGeo(new THREE.ConeGeometry(1.9, 5.0, 7));
    const crownMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }));
    const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
    const leafTint = new THREE.Color();
    for (let i = 0; i < treeCount; i++) {
      const angle = (i / treeCount) * Math.PI * 2 + 0.05;
      const dist = 69 + (i % 4) * 11;
      const scale = 0.9 + (i % 3) * 0.25;
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist;
      dummy.position.set(tx, 1.8 * scale, tz);
      dummy.scale.setScalar(scale);
      dummy.rotation.set(0, angle, 0);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 4.2 * scale, tz);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);

      leafTint.setHSL(palette.treeHue + (i % 3) * 0.02, palette.treeSat, palette.treeLit + (i % 4) * 0.03);
      crownInst.setColorAt(i, leafTint);
    }
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    group.add(trunkInst, crownInst);
  }

  // 2. 120m x 120m Playable Floor
  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(arenaHalfSize * 2, arenaHalfSize * 2)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  floor.receiveShadow = true;
  group.add(floor);
  bulletBlockers.push(floor);

  const registerBox = (
    mesh: THREE.Object3D,
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    material: 'metal' | 'concrete' | 'wood',
    walkableTop = false,
  ) => {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY: cy - h / 2,
      maxY: cy + h / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      material,
    });
    bulletBlockers.push(mesh);
    if (walkableTop) {
      walkSurfaces.push({
        minX: cx - w / 2,
        maxX: cx + w / 2,
        minZ: cz - d / 2,
        maxZ: cz + d / 2,
        heightAt: () => cy + h / 2,
      });
    }
  };

  const addArchitecturalBox = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    colMat: 'metal' | 'concrete' | 'wood',
    walkableTop = false,
    minimapColor?: string,
  ) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    registerBox(mesh, cx, cy, cz, w, h, d, colMat, walkableTop);
    if (minimapColor) {
      minimapStructures.push({ x: cx, z: cz, w, d, color: minimapColor });
    }
    return mesh;
  };

  // 3. Compound Perimeter Retaining Walls + 4 Corner Watchtowers (at ±56.5)
  const wallH = 5.0;
  const wallT = 1.8;
  const wallSpan = arenaHalfSize * 2 + wallT;

  const perimeterSpecs: Array<[number, number, number, number]> = [
    [0, -arenaHalfSize - wallT / 2, wallSpan, wallT],
    [0, arenaHalfSize + wallT / 2, wallSpan, wallT],
    [-arenaHalfSize - wallT / 2, 0, wallT, wallSpan],
    [arenaHalfSize + wallT / 2, 0, wallT, wallSpan],
  ];

  for (const [wx, wz, ww, wd] of perimeterSpecs) {
    const main = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ww, wallH, wd)), concreteMat);
    main.position.set(wx, wallH / 2, wz);
    main.castShadow = true;
    main.receiveShadow = true;
    group.add(main);
    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ww + 0.3, 0.3, wd + 0.3)), steelMat);
    cap.position.set(wx, wallH + 0.15, wz);
    group.add(cap);
    registerBox(main, wx, wallH / 2, wz, ww, wallH, wd, 'concrete');
  }

  const towerPositions: Array<[number, number]> = [
    [-56.5, -56.5],
    [56.5, -56.5],
    [-56.5, 56.5],
    [56.5, 56.5],
  ];
  for (const [gx, gz] of towerPositions) {
    const tower = new THREE.Group();
    tower.position.set(gx, 0, gz);
    for (const sx of [-1.25, 1.25]) {
      for (const sz of [-1.25, 1.25]) {
        const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 7.6, 0.3)), steelMat);
        leg.position.set(sx, 3.8, sz);
        leg.castShadow = true;
        tower.add(leg);
      }
    }
    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.32, 3.4)), concreteMat);
    deck.position.y = 7.6;
    tower.add(deck);
    const cabWalls = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 1.2, 3.2)), brickMat);
    cabWalls.position.y = 8.3;
    tower.add(cabWalls);
    const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.7, 1.15, 4)), roofTrimMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 10.6;
    tower.add(roof);
    group.add(tower);
    registerBox(deck, gx, 3.8, gz, 3.0, 7.6, 3.0, 'metal');
    minimapStructures.push({ x: gx, z: gz, w: 3.4, d: 3.4, color: '#64748b' });
  }

  // Helper Builders
  const buildContainer = (
    cx: number,
    cy: number,
    cz: number,
    length: number,
    width: number,
    height: number,
    mat: THREE.Material,
    walkable = true,
    minimapColor = '#475569',
  ) => {
    const cGroup = new THREE.Group();
    cGroup.position.set(cx, cy, cz);
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, height, length)), mat);
    body.castShadow = true;
    body.receiveShadow = true;
    cGroup.add(body);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, height + 0.06, 0.18)), steelMat);
        post.position.set(sx * (width / 2 - 0.05), 0, sz * (length / 2 - 0.05));
        cGroup.add(post);
      }
    }
    group.add(cGroup);
    registerBox(body, cx, cy, cz, width, height, length, 'metal', walkable);
    if (cy < 2.5) {
      minimapStructures.push({ x: cx, z: cz, w: width, d: length, color: minimapColor });
    }
  };

  const barrierShape = new THREE.Shape();
  barrierShape.moveTo(-0.45, 0);
  barrierShape.lineTo(0.45, 0);
  barrierShape.lineTo(0.24, 1.15);
  barrierShape.lineTo(-0.24, 1.15);
  barrierShape.closePath();

  const buildBarrier = (bx: number, bz: number, length: number, rotY = 0) => {
    const geo = trackGeo(
      new THREE.ExtrudeGeometry(barrierShape, {
        depth: length,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.03,
        bevelSegments: 2,
      }),
    );
    geo.translate(0, 0, -length / 2);
    const mesh = new THREE.Mesh(geo, hazardBarrierMat);
    mesh.position.set(bx, 0, bz);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    const w = Math.abs(Math.cos(rotY)) * 0.92 + Math.abs(Math.sin(rotY)) * length;
    const d = Math.abs(Math.sin(rotY)) * 0.92 + Math.abs(Math.cos(rotY)) * length;
    registerBox(mesh, bx, 0.58, bz, w, 1.16, d, 'concrete');
    minimapStructures.push({ x: bx, z: bz, w, d, color: '#6b7280' });
  };

  const buildCrateStack = (cx: number, cz: number, size: number, stacked = false) => {
    const c1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(size, size, size)), crateMat);
    c1.position.set(cx, size / 2, cz);
    c1.castShadow = true;
    c1.receiveShadow = true;
    group.add(c1);
    registerBox(c1, cx, size / 2, cz, size, size, size, 'wood', !stacked);
    if (stacked) {
      const s2 = size * 0.82;
      const c2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(s2, s2, s2)), crateMat);
      c2.position.set(cx + 0.08, size + s2 / 2, cz - 0.06);
      c2.rotation.y = 0.25;
      c2.castShadow = true;
      c2.receiveShadow = true;
      group.add(c2);
      registerBox(c2, cx + 0.08, size + s2 / 2, cz - 0.06, s2, s2, s2, 'wood', true);
    }
  };

  const buildDrum = (dx: number, dz: number, red: boolean) => {
    const drumGroup = new THREE.Group();
    drumGroup.position.set(dx, 0, dz);
    const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 1.25, 14)), red ? drumRedMat : drumBlueMat);
    body.position.y = 0.625;
    body.castShadow = true;
    body.receiveShadow = true;
    drumGroup.add(body);
    group.add(drumGroup);
    registerBox(body, dx, 0.625, dz, 0.86, 1.25, 0.86, 'metal');
  };

  const buildBridge = (cx: number, cz: number, bridgeY: number, bridgeL: number, bridgeW: number, rampRun: number, minimapCol: string) => {
    const deckT = 0.3;
    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bridgeL, deckT, bridgeW)), grateMat);
    deck.position.set(cx, bridgeY - deckT / 2, cz);
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);
    bulletBlockers.push(deck);
    walkSurfaces.push({
      minX: cx - bridgeL / 2,
      maxX: cx + bridgeL / 2,
      minZ: cz - bridgeW / 2,
      maxZ: cz + bridgeW / 2,
      heightAt: () => bridgeY,
    });
    colliders.push({
      minX: cx - bridgeL / 2,
      maxX: cx + bridgeL / 2,
      minY: bridgeY - deckT,
      maxY: bridgeY,
      minZ: cz - bridgeW / 2,
      maxZ: cz + bridgeW / 2,
      material: 'metal',
    });
    minimapStructures.push({ x: cx, z: cz, w: bridgeL, d: bridgeW, color: minimapCol });

    for (const px of [cx - bridgeL * 0.42, cx, cx + bridgeL * 0.42]) {
      for (const pz of [cz - bridgeW / 2 + 0.25, cz + bridgeW / 2 - 0.25]) {
        const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, bridgeY - deckT, 0.36)), steelMat);
        col.position.set(px, (bridgeY - deckT) / 2, pz);
        col.castShadow = true;
        group.add(col);
        registerBox(col, px, (bridgeY - deckT) / 2, pz, 0.4, bridgeY - deckT, 0.4, 'metal');
      }
    }

    for (const rz of [cz - bridgeW / 2 + 0.12, cz + bridgeW / 2 - 0.12]) {
      const topRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bridgeL, 0.08, 0.08)), yellowRailMat);
      topRail.position.set(cx, bridgeY + 0.95, rz);
      group.add(topRail);
      const midPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bridgeL * 0.38, 0.72, 0.14)), steelMat);
      midPlate.position.set(cx, bridgeY + 0.38, rz);
      midPlate.castShadow = true;
      group.add(midPlate);
      registerBox(midPlate, cx, bridgeY + 0.38, rz, bridgeL * 0.38, 0.72, 0.18, 'metal');
    }

    const rampLen = Math.hypot(rampRun, bridgeY);
    const rampAngle = Math.atan2(bridgeY, rampRun);

    const westRamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rampLen, 0.24, bridgeW - 0.2)), grateMat);
    westRamp.position.set(cx - bridgeL / 2 - rampRun / 2, bridgeY / 2 - 0.12, cz);
    westRamp.rotation.z = rampAngle;
    westRamp.castShadow = true;
    westRamp.receiveShadow = true;
    group.add(westRamp);
    bulletBlockers.push(westRamp);
    walkSurfaces.push({
      minX: cx - bridgeL / 2 - rampRun,
      maxX: cx - bridgeL / 2,
      minZ: cz - bridgeW / 2 + 0.1,
      maxZ: cz + bridgeW / 2 - 0.1,
      heightAt: (x) => THREE.MathUtils.clamp((x - (cx - bridgeL / 2 - rampRun)) / rampRun, 0, 1) * bridgeY,
    });

    const eastRamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rampLen, 0.24, bridgeW - 0.2)), grateMat);
    eastRamp.position.set(cx + bridgeL / 2 + rampRun / 2, bridgeY / 2 - 0.12, cz);
    eastRamp.rotation.z = -rampAngle;
    eastRamp.castShadow = true;
    eastRamp.receiveShadow = true;
    group.add(eastRamp);
    bulletBlockers.push(eastRamp);
    walkSurfaces.push({
      minX: cx + bridgeL / 2,
      maxX: cx + bridgeL / 2 + rampRun,
      minZ: cz - bridgeW / 2 + 0.1,
      maxZ: cz + bridgeW / 2 - 0.1,
      heightAt: (x) => THREE.MathUtils.clamp((cx + bridgeL / 2 + rampRun - x) / rampRun, 0, 1) * bridgeY,
    });
  };

  const buildCommandBunker = (bx: number, bz: number) => {
    addArchitecturalBox(bx, 0.06, bz, 14.0, 0.12, 12.0, concreteMat, 'concrete', true);
    addArchitecturalBox(bx, 3.06, bz, 14.2, 0.3, 12.2, concreteMat, 'concrete', true, '#52525b');
    // West solid wall
    addArchitecturalBox(bx - 6.75, 1.5, bz, 0.5, 2.9, 12.0, brickMat, 'concrete');
    // North solid wall
    addArchitecturalBox(bx, 1.5, bz - 5.75, 13.4, 2.9, 0.5, brickMat, 'concrete');
    // East wall split for wide doorway
    addArchitecturalBox(bx + 6.75, 1.5, bz - 3.85, 0.5, 2.9, 4.3, brickMat, 'concrete');
    addArchitecturalBox(bx + 6.75, 1.5, bz + 3.85, 0.5, 2.9, 4.3, brickMat, 'concrete');
    // South wall split for wide doorway
    addArchitecturalBox(bx - 4.4, 1.5, bz + 5.75, 5.2, 2.9, 0.5, brickMat, 'concrete');
    addArchitecturalBox(bx + 4.4, 1.5, bz + 5.75, 5.2, 2.9, 0.5, brickMat, 'concrete');

    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.95, 0.58)), windowGlassMat);
    win.position.set(bx, 1.75, bz - 5.75);
    group.add(win);

    // Rooftop parapets
    addArchitecturalBox(bx, 3.65, bz - 5.9, 14.0, 0.9, 0.36, concreteMat, 'concrete');
    addArchitecturalBox(bx - 6.9, 3.65, bz, 0.36, 0.9, 12.0, concreteMat, 'concrete');
    addArchitecturalBox(bx + 6.9, 3.65, bz, 0.36, 0.9, 12.0, concreteMat, 'concrete');
    addArchitecturalBox(bx - 2.6, 3.65, bz + 5.9, 8.8, 0.9, 0.36, concreteMat, 'concrete');

    addArchitecturalBox(bx - 4.2, 3.7, bz - 3.2, 1.8, 1.0, 1.4, steelMat, 'metal', true);
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 2.8, 8)), steelMat);
    mast.position.set(bx - 4.6, 4.6, bz + 3.0);
    group.add(mast);
    const dish = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.95, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45)),
      roofTrimMat,
    );
    dish.position.set(bx - 4.6, 5.8, bz + 3.0);
    dish.rotation.set(0.85, 0, -0.35);
    group.add(dish);

    // Exterior concrete access ramp on south-east face
    const rampRun = 6.0;
    const rampH = 3.2;
    const rampLen = Math.hypot(rampRun, rampH);
    const rampMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rampLen, 0.26, 2.4)), concreteMat);
    rampMesh.position.set(bx + 7.0, rampH / 2 - 0.12, bz + 7.2);
    rampMesh.rotation.z = -Math.atan2(rampH, rampRun);
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    group.add(rampMesh);
    bulletBlockers.push(rampMesh);
    walkSurfaces.push({
      minX: bx + 4.0,
      maxX: bx + 10.0,
      minZ: bz + 6.0,
      maxZ: bz + 8.4,
      heightAt: (x) => THREE.MathUtils.clamp((bx + 10.0 - x) / rampRun, 0, 1) * rampH,
    });
  };

  const buildDriveThroughHangar = (hx: number, hz: number, colorHint: string) => {
    addArchitecturalBox(hx, 0.05, hz, 16.0, 0.1, 18.0, concreteMat, 'concrete', true, colorHint);
    addArchitecturalBox(hx + 7.75, 2.8, hz, 0.5, 5.6, 18.0, warehouseMat, 'metal');
    addArchitecturalBox(hx - 7.75, 2.8, hz, 0.5, 5.6, 18.0, warehouseMat, 'metal');
    // Wide 6.4m central vehicle drive-through bays north & south
    addArchitecturalBox(hx - 5.55, 2.8, hz - 8.75, 4.9, 5.6, 0.5, warehouseMat, 'metal');
    addArchitecturalBox(hx + 5.55, 2.8, hz - 8.75, 4.9, 5.6, 0.5, warehouseMat, 'metal');
    addArchitecturalBox(hx - 5.55, 2.8, hz + 8.75, 4.9, 5.6, 0.5, warehouseMat, 'metal');
    addArchitecturalBox(hx + 5.55, 2.8, hz + 8.75, 4.9, 5.6, 0.5, warehouseMat, 'metal');
    // Tall 4.4m clearance headers
    addArchitecturalBox(hx, 5.0, hz - 8.75, 6.4, 1.2, 0.55, roofTrimMat, 'metal');
    addArchitecturalBox(hx, 5.0, hz + 8.75, 6.4, 1.2, 0.55, roofTrimMat, 'metal');

    const slopeL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 0.25, 18.8)), warehouseMat);
    slopeL.position.set(hx - 4.0, 6.4, hz);
    slopeL.rotation.z = 0.21;
    slopeL.castShadow = true;
    group.add(slopeL);
    const slopeR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 0.25, 18.8)), warehouseMat);
    slopeR.position.set(hx + 4.0, 6.4, hz);
    slopeR.rotation.z = -0.21;
    slopeR.castShadow = true;
    group.add(slopeR);
  };

  // 4. Map-Specific Architecture (all 120m x 120m)
  let centralBridgeY = 3.1;
  if (mapId === 'meridian') {
    centralBridgeY = 3.1;
    buildBridge(0, 0, centralBridgeY, 22, 5.4, 7.2, '#94a3b8');
    buildCommandBunker(-31, -27);
    buildDriveThroughHangar(32, 22, '#3b4d5e');

    // North-East Outpost Station (x=24..38, z=-34..-22)
    addArchitecturalBox(31, 0.06, -28, 13.0, 0.12, 11.0, concreteMat, 'concrete', true, '#57534e');
    addArchitecturalBox(31, 1.8, -33.25, 13.0, 3.6, 0.5, brickMat, 'concrete');
    addArchitecturalBox(37.25, 1.8, -28, 0.5, 3.6, 11.0, brickMat, 'concrete');
    addArchitecturalBox(24.75, 1.8, -31.3, 0.5, 3.6, 4.4, brickMat, 'concrete');
    addArchitecturalBox(24.75, 1.8, -24.7, 0.5, 3.6, 4.4, brickMat, 'concrete');
    addArchitecturalBox(27.2, 1.8, -22.75, 5.4, 3.6, 0.5, brickMat, 'concrete');
    addArchitecturalBox(34.8, 1.8, -22.75, 5.4, 3.6, 0.5, brickMat, 'concrete');
    addArchitecturalBox(31, 3.75, -28, 13.6, 0.32, 11.6, roofTrimMat, 'concrete', true);

    // South-West Freight Container Yard
    buildContainer(-30, 1.5, 22, 9.5, 3.2, 3.0, slateMat, true, '#334155');
    buildContainer(-38, 1.5, 10, 7.5, 3.0, 3.0, rustMat, true, '#7c2d12');
    buildContainer(-38, 4.5, 10, 7.5, 3.0, 3.0, slateMat, false);
    buildContainer(44, 1.5, -4, 8.2, 3.0, 3.0, oliveMat, true, '#365314');
    buildContainer(-46, 1.5, -10, 7.8, 3.0, 3.0, oliveMat, true, '#365314');

    // Sandbags & Mid-field Cover
    addArchitecturalBox(21, 0.5, -24, 0.8, 1.0, 4.5, sandbagMat, 'concrete', false, '#85785c');
    addArchitecturalBox(-21, 0.5, 24, 0.8, 1.0, 4.5, sandbagMat, 'concrete', false, '#85785c');

    const barriers: Array<[number, number, number, number]> = [
      [0, -22, 6.8, Math.PI / 2],
      [0, 22, 6.8, Math.PI / 2],
      [-14, -34, 5.0, Math.PI / 2],
      [14, -34, 5.0, Math.PI / 2],
      [-14, 34, 5.0, Math.PI / 2],
      [14, 34, 5.0, Math.PI / 2],
      [-14, -10, 4.2, 0],
      [14, 10, 4.2, 0],
      [-14, 10, 4.2, 0],
      [14, -10, 4.2, 0],
      [-45, 35, 5.2, Math.PI / 4],
      [45, -35, 5.2, Math.PI / 4],
    ];
    for (const [bx, bz, len, ry] of barriers) buildBarrier(bx, bz, len, ry);

    buildCrateStack(-8, -12, 1.6, true);
    buildCrateStack(8, 12, 1.6, true);
    buildCrateStack(-46, -34, 1.8, true);
    buildCrateStack(46, 36, 1.8, true);
    buildCrateStack(32, 22, 1.7, false);
    buildDrum(-6.2, -13.2, true);
    buildDrum(6.2, 13.2, false);
    buildDrum(27, -26, true);
    buildDrum(-34, -22, false);
  } else if (mapId === 'frostbite') {
    centralBridgeY = 3.2;
    buildBridge(0, 0, centralBridgeY, 24, 5.8, 7.6, '#7dd3fc');
    buildCommandBunker(31, -28); // North-East Research Bunker
    buildDriveThroughHangar(-32, 22, '#64748b'); // South-West Ice Hangar

    // North-West Twin Cryo Silos & Reactor Deck
    const buildSilo = (sx: number, sz: number) => {
      const silo = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.2, 3.4, 9.2, 18)), slateMat);
      silo.position.set(sx, 4.6, sz);
      silo.castShadow = true;
      silo.receiveShadow = true;
      group.add(silo);
      const cap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(3.2, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)), concreteMat);
      cap.position.set(sx, 9.2, sz);
      group.add(cap);
      registerBox(silo, sx, 4.6, sz, 6.2, 9.2, 6.2, 'metal');
      minimapStructures.push({ x: sx, z: sz, w: 6.4, d: 6.4, color: '#0ea5e9' });
    };
    buildSilo(-34, -28);
    buildSilo(-24, -28);
    // Overhead cryo pipeline between silos & bunker
    const pipe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 18, 10)), steelMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(-29, 6.8, -28);
    group.add(pipe);

    // South-East Frozen Helipad & Relay Dish
    const helipad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(8.5, 9.0, 0.36, 24)), concreteMat);
    helipad.position.set(32, 0.18, 24);
    helipad.receiveShadow = true;
    group.add(helipad);
    const ringPad = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(5.6, 6.3, 32)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })),
    );
    ringPad.rotation.x = -Math.PI / 2;
    ringPad.position.set(32, 0.38, 24);
    group.add(ringPad);
    walkSurfaces.push({
      minX: 23.5,
      maxX: 40.5,
      minZ: 15.5,
      maxZ: 32.5,
      heightAt: () => 0.36,
    });
    minimapStructures.push({ x: 32, z: 24, w: 16, d: 16, color: '#1e3a5f' });

    // Glacier Ice Containers & Defensive Snow Barricades
    buildContainer(-44, 1.5, -4, 8.6, 3.2, 3.0, slateMat, true, '#334155');
    buildContainer(45, 1.5, -2, 8.6, 3.2, 3.0, slateMat, true, '#334155');
    buildContainer(18, 1.5, 24, 6.8, 3.0, 3.0, rustMat, true, '#7c2d12');
    buildContainer(-18, 1.5, -20, 6.8, 3.0, 3.0, slateMat, true, '#334155');

    const barriers: Array<[number, number, number, number]> = [
      [0, -24, 7.0, Math.PI / 2],
      [0, 24, 7.0, Math.PI / 2],
      [-16, -38, 5.2, Math.PI / 2],
      [16, -38, 5.2, Math.PI / 2],
      [-16, 38, 5.2, Math.PI / 2],
      [16, 38, 5.2, Math.PI / 2],
      [-16, 0, 4.2, 0],
      [16, 0, 4.2, 0],
      [0, -11, 4.5, Math.PI / 2],
      [0, 11, 4.5, Math.PI / 2],
    ];
    for (const [bx, bz, len, ry] of barriers) buildBarrier(bx, bz, len, ry);

    buildCrateStack(-9, 13, 1.6, true);
    buildCrateStack(9, -13, 1.6, true);
    buildCrateStack(32, 24, 1.4, false);
    buildDrum(-28, -21, false);
    buildDrum(26, -24, true);
  } else {
    // Obsidian Foundry (Volcanic Forge 120m x 120m)
    centralBridgeY = 3.2;
    buildBridge(0, 0, centralBridgeY, 24, 5.8, 7.6, '#f97316');

    // Visual Recessed Glowing Magma Basins safely bordered by heavy steel safety curbs + crossed by wide vehicle decks!
    const buildMagmaBasin = (mx: number, mz: number, mw: number, md: number) => {
      const lavaPool = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(mw, md)), lavaMat);
      lavaPool.rotation.x = -Math.PI / 2;
      lavaPool.position.set(mx, 0.04, mz);
      group.add(lavaPool);
      minimapStructures.push({ x: mx, z: mz, w: mw, d: md, color: '#ea580c' });

      // Protective steel curbs around magma vat so vehicles/operators bounce cleanly along the rim
      addArchitecturalBox(mx, 0.45, mz - md / 2 - 0.35, mw + 0.8, 0.9, 0.7, steelMat, 'metal');
      addArchitecturalBox(mx, 0.45, mz + md / 2 + 0.35, mw + 0.8, 0.9, 0.7, steelMat, 'metal');
      addArchitecturalBox(mx - mw / 2 - 0.35, 0.45, mz, 0.7, 0.9, md, steelMat, 'metal');
      addArchitecturalBox(mx + mw / 2 + 0.35, 0.45, mz, 0.7, 0.9, md, steelMat, 'metal');
    };
    buildMagmaBasin(-20, 0, 10, 14);
    buildMagmaBasin(20, 0, 10, 14);

    // Warm volcanic glow light near the central vats
    const magmaGlowL = new THREE.PointLight(0xff5a1f, 16, 36, 1.6);
    magmaGlowL.position.set(-20, 3.2, 0);
    group.add(magmaGlowL);
    const magmaGlowR = new THREE.PointLight(0xff5a1f, 16, 36, 1.6);
    magmaGlowR.position.set(20, 3.2, 0);
    group.add(magmaGlowR);

    buildCommandBunker(-34, -29); // Blast Foundry Command
    buildDriveThroughHangar(34, 22, '#9a3412'); // East Steel Rolling Mill

    // North-East Blast Furnace Tower & Smelter Stacks
    const furnace = addArchitecturalBox(32, 4.5, -29, 9.0, 9.0, 9.0, warehouseMat, 'metal', false, '#7c2d12');
    furnace.name = 'blast_furnace';
    for (const cx of [29.5, 34.5]) {
      const stack = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.1, 1.35, 7.5, 14)), steelMat);
      stack.position.set(cx, 12.6, -29);
      stack.castShadow = true;
      group.add(stack);
    }
    const furnaceCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 2.2, 0.3)), lavaMat);
    furnaceCore.position.set(32, 2.4, -24.4);
    group.add(furnaceCore);

    // South-West Armored Freight Yard
    buildContainer(-32, 1.5, 24, 9.2, 3.2, 3.0, rustMat, true, '#7c2d12');
    buildContainer(-32, 4.5, 24, 9.2, 3.2, 3.0, slateMat, false);
    buildContainer(-44, 1.5, 14, 7.4, 3.0, 3.0, rustMat, true, '#7c2d12');
    buildContainer(45, 1.5, -8, 7.4, 3.0, 3.0, slateMat, true, '#334155');

    const barriers: Array<[number, number, number, number]> = [
      [0, -24, 7.0, Math.PI / 2],
      [0, 24, 7.0, Math.PI / 2],
      [-14, -36, 5.2, Math.PI / 2],
      [14, -36, 5.2, Math.PI / 2],
      [-14, 36, 5.2, Math.PI / 2],
      [14, 36, 5.2, Math.PI / 2],
      [-10, -14, 4.2, 0],
      [10, 14, 4.2, 0],
    ];
    for (const [bx, bz, len, ry] of barriers) buildBarrier(bx, bz, len, ry);

    buildCrateStack(-8, 12, 1.7, true);
    buildCrateStack(8, -12, 1.7, true);
    buildCrateStack(-45, -24, 1.8, true);
    buildDrum(-28, -22, true);
    buildDrum(25, -22, true);
  }

  // 5. Tactical Pickups (8 Pads spread across the 120m x 120m battleground)
  const createPickupPad = (id: string, kind: 'medkit' | 'ammo', x: number, y: number, z: number) => {
    const padGroup = new THREE.Group();
    padGroup.position.set(x, y, z);

    const color = kind === 'medkit' ? 0x22c55e : 0xf59e0b;
    const ring = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.62, 0.78, 24)),
      trackMat(new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y + 0.02, z);
    group.add(ring);

    const item = new THREE.Group();
    if (kind === 'medkit') {
      const box = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.58, 0.38, 0.44)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.35, metalness: 0.1 })),
      );
      const cross1 = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.26, 0.09, 0.46)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 })),
      );
      const cross2 = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.09, 0.26, 0.46)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 })),
      );
      item.add(box, cross1, cross2);
    } else {
      const box = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.66, 0.36, 0.4)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4d36, roughness: 0.55, metalness: 0.35 })),
      );
      const stripe = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.68, 0.08, 0.42)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b })),
      );
      item.add(box, stripe);
    }
    item.position.y = 0.55;
    padGroup.add(item);
    group.add(padGroup);

    pickups.push({
      id,
      kind,
      position: new THREE.Vector3(x, y + 0.55, z),
      mesh: padGroup,
      ring,
      cooldown: 0,
    });
  };

  createPickupPad('med_bridge', 'medkit', 0, centralBridgeY, 0);
  createPickupPad('med_west_flank', 'medkit', -46, 0, 0);
  createPickupPad('med_east_flank', 'medkit', 46, 0, 0);
  createPickupPad('med_south', 'medkit', 0, 0, 42);
  createPickupPad('ammo_north', 'ammo', 0, 0, -42);
  createPickupPad('ammo_sw', 'ammo', -26, 0, 32);
  createPickupPad('ammo_ne', 'ammo', 26, 0, -32);
  createPickupPad('med_se', 'medkit', 32, 0, 12);

  // 6. Expanded Waypoints & 10-Player PvP Spawns for 120m x 120m
  const waypoints = [
    new THREE.Vector3(0, 0, -30),
    new THREE.Vector3(0, 0, 30),
    new THREE.Vector3(-18, 0, -24),
    new THREE.Vector3(18, 0, -24),
    new THREE.Vector3(-18, 0, 24),
    new THREE.Vector3(18, 0, 24),
    new THREE.Vector3(-34, 0, -14),
    new THREE.Vector3(34, 0, -14),
    new THREE.Vector3(-34, 0, 14),
    new THREE.Vector3(34, 0, 14),
    new THREE.Vector3(-48, 0, -20),
    new THREE.Vector3(-48, 0, 20),
    new THREE.Vector3(48, 0, -20),
    new THREE.Vector3(48, 0, 20),
    new THREE.Vector3(0, 0, -14),
    new THREE.Vector3(0, 0, 14),
    new THREE.Vector3(0, centralBridgeY, 0),
    new THREE.Vector3(-8, centralBridgeY, 0),
    new THREE.Vector3(8, centralBridgeY, 0),
  ];

  const alphaSpawns = [
    new THREE.Vector3(-8, 0, 52),
    new THREE.Vector3(8, 0, 52),
    new THREE.Vector3(-32, 0, 48),
    new THREE.Vector3(32, 0, 48),
    new THREE.Vector3(0, 0, 50),
  ];

  const bravoSpawns = [
    new THREE.Vector3(-8, 0, -52),
    new THREE.Vector3(8, 0, -52),
    new THREE.Vector3(-32, 0, -48),
    new THREE.Vector3(32, 0, -48),
    new THREE.Vector3(0, 0, -50),
  ];

  const ffaSpawns = [
    ...alphaSpawns,
    ...bravoSpawns,
    new THREE.Vector3(-50, 0, 0),
    new THREE.Vector3(50, 0, 0),
  ];

  return {
    mapId,
    group,
    colliders,
    walkSurfaces,
    bulletBlockers,
    waypoints,
    alphaSpawns,
    bravoSpawns,
    ffaSpawns,
    pickups,
    arenaHalfSize,
    minimapStructures,
    vehicleSpawn: { x: -16, z: 44, yaw: Math.PI * 0.14 },
    skyTopColor: palette.skyTop,
    skyHorizonColor: palette.skyHorizon,
    fogColor: palette.fogColor,
    fogDensity: palette.fogDensity,
    sunColor: palette.sunColor,
    sunIntensity: palette.sunIntensity,
    hemiSky: palette.hemiSky,
    hemiGround: palette.hemiGround,
    dispose: () => {
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
    },
  };
}
