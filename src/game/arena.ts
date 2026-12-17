import * as THREE from 'three';
import type { TacticalTextures } from './textures';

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
}

export function buildTacticalArena(textures: TacticalTextures): ArenaData {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const walkSurfaces: WalkSurface[] = [];
  const bulletBlockers: THREE.Object3D[] = [];
  const pickups: PickupPad[] = [];

  const arenaHalfSize = 36;

  // Materials
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.asphalt,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.04,
    roughness: 0.86,
    metalness: 0.08,
  });

  const outerTerrainMat = new THREE.MeshStandardMaterial({
    color: 0x3b3832,
    roughness: 0.96,
    metalness: 0.02,
  });

  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concrete,
    roughness: 0.82,
    metalness: 0.06,
  });

  const hazardBarrierMat = new THREE.MeshStandardMaterial({
    map: textures.hazardConcrete,
    roughness: 0.78,
    metalness: 0.08,
  });

  const oliveMat = new THREE.MeshStandardMaterial({
    map: textures.containerOlive,
    roughness: 0.56,
    metalness: 0.42,
  });

  const slateMat = new THREE.MeshStandardMaterial({
    map: textures.containerSlate,
    roughness: 0.52,
    metalness: 0.48,
  });

  const rustMat = new THREE.MeshStandardMaterial({
    map: textures.containerRust,
    roughness: 0.64,
    metalness: 0.35,
  });

  const crateMat = new THREE.MeshStandardMaterial({
    map: textures.crateWood,
    roughness: 0.85,
    metalness: 0.04,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x363d47,
    roughness: 0.38,
    metalness: 0.82,
  });

  const grateMat = new THREE.MeshStandardMaterial({
    map: textures.steelGrate,
    roughness: 0.42,
    metalness: 0.75,
  });

  const yellowRailMat = new THREE.MeshStandardMaterial({
    color: 0xdca01f,
    roughness: 0.46,
    metalness: 0.25,
  });

  const drumRedMat = new THREE.MeshStandardMaterial({
    color: 0x9e2b25,
    roughness: 0.44,
    metalness: 0.58,
  });

  const drumBlueMat = new THREE.MeshStandardMaterial({
    color: 0x2a547e,
    roughness: 0.44,
    metalness: 0.58,
  });

  // 1. Extended outer terrain (no empty void!)
  const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), outerTerrainMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.04;
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // Natural outer desert mesas & rock formations around compound perimeter
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x4b463f, roughness: 0.94, metalness: 0.04 });
  const rockCount = 44;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2;
    const dist = 54 + (i % 5) * 14 + Math.random() * 12;
    dummy.position.set(Math.cos(angle) * dist, 1.2 + (i % 3) * 1.4, Math.sin(angle) * dist);
    dummy.scale.set(4.5 + (i % 4) * 2.5, 2.5 + (i % 3) * 2.2, 4.0 + (i % 5) * 1.8);
    dummy.rotation.set(0, angle + i, 0);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  }
  rockInst.computeBoundingSphere();
  group.add(rockInst);

  // 2. Playable Proving Ground Floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(arenaHalfSize * 2, arenaHalfSize * 2), floorMat);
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

  // 3. Compound Perimeter Concrete Walls + Corner Watchtowers
  const wallH = 4.6;
  const wallT = 1.6;
  const wallSpan = arenaHalfSize * 2 + wallT;

  const perimeterSpecs: Array<[number, number, number, number]> = [
    [0, -arenaHalfSize - wallT / 2, wallSpan, wallT],
    [0, arenaHalfSize + wallT / 2, wallSpan, wallT],
    [-arenaHalfSize - wallT / 2, 0, wallT, wallSpan],
    [arenaHalfSize + wallT / 2, 0, wallT, wallSpan],
  ];

  for (const [wx, wz, ww, wd] of perimeterSpecs) {
    const wallGroup = new THREE.Group();
    const main = new THREE.Mesh(new THREE.BoxGeometry(ww, wallH, wd), concreteMat);
    main.position.set(wx, wallH / 2, wz);
    main.castShadow = true;
    main.receiveShadow = true;
    wallGroup.add(main);

    // Steel coping cap
    const cap = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.2, 0.25, wd + 0.2), steelMat);
    cap.position.set(wx, wallH + 0.125, wz);
    wallGroup.add(cap);
    group.add(wallGroup);
    registerBox(main, wx, wallH / 2, wz, ww, wallH, wd, 'concrete');
  }

  // 4 Floodlight Gantries / Watchtowers at corners
  const gantryPositions: Array<[number, number]> = [
    [-33, -33],
    [33, -33],
    [-33, 33],
    [33, 33],
  ];
  for (const [gx, gz] of gantryPositions) {
    const gantry = new THREE.Group();
    gantry.position.set(gx, 0, gz);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 12.5, 8), steelMat);
    pole.position.y = 6.25;
    pole.castShadow = true;
    gantry.add(pole);

    const head = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 0.9), steelMat);
    head.position.y = 12.5;
    head.lookAt(0, 12.5, 0);
    gantry.add(head);

    const lampFace = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.45),
      new THREE.MeshBasicMaterial({ color: 0xfff3d1 }),
    );
    lampFace.position.set(0, 12.4, 0);
    lampFace.lookAt(0, 2, 0);
    gantry.add(lampFace);

    group.add(gantry);
    registerBox(pole, gx, 3, gz, 0.9, 6, 0.9, 'metal');
  }

  // 4. Multi-part Shipping Containers (6 strategic containers)
  const buildContainer = (
    cx: number,
    cy: number,
    cz: number,
    length: number,
    width: number,
    height: number,
    mat: THREE.Material,
    walkable = true,
  ) => {
    const cGroup = new THREE.Group();
    cGroup.position.set(cx, cy, cz);

    const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, length), mat);
    body.castShadow = true;
    body.receiveShadow = true;
    cGroup.add(body);

    // 4 Corner steel vertical posts + top/bottom edge beams
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, height + 0.06, 0.18), steelMat);
        post.position.set(sx * (width / 2 - 0.05), 0, sz * (length / 2 - 0.05));
        cGroup.add(post);
      }
    }
    // End locking bars on front/back faces
    for (const sz of [-1, 1]) {
      for (const bx of [-0.55, 0.55]) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, height - 0.25, 6), steelMat);
        bar.position.set(bx, 0, sz * (length / 2 + 0.03));
        cGroup.add(bar);
      }
    }

    group.add(cGroup);
    registerBox(body, cx, cy, cz, width, height, length, 'metal', walkable);
  };

  // Left flank container pair
  buildContainer(-18, 1.5, -10, 8.2, 3.0, 3.0, oliveMat);
  buildContainer(-18, 1.5, 11, 8.2, 3.0, 3.0, slateMat);
  // Right flank container pair
  buildContainer(18, 1.5, -11, 8.2, 3.0, 3.0, rustMat);
  buildContainer(18, 1.5, 10, 8.2, 3.0, 3.0, oliveMat);
  // Mid-flank stacked accent container
  buildContainer(-24, 1.5, 0, 6.4, 2.8, 3.0, rustMat);
  buildContainer(-24, 4.5, 0, 6.4, 2.8, 3.0, slateMat, false);
  buildContainer(24, 1.5, 0, 6.4, 2.8, 3.0, slateMat);

  // 5. Elevated Central Catwalk Bridge + Access Ramps (walkable verticality!)
  const bridgeY = 2.8;
  const bridgeW = 4.6;
  const bridgeL = 16.0;
  const deckThickness = 0.28;

  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(bridgeL, deckThickness, bridgeW), grateMat);
  bridgeDeck.position.set(0, bridgeY - deckThickness / 2, 0);
  bridgeDeck.castShadow = true;
  bridgeDeck.receiveShadow = true;
  group.add(bridgeDeck);
  bulletBlockers.push(bridgeDeck);
  walkSurfaces.push({
    minX: -bridgeL / 2,
    maxX: bridgeL / 2,
    minZ: -bridgeW / 2,
    maxZ: bridgeW / 2,
    heightAt: () => bridgeY,
  });
  // Underside blocker for bullets & head clearance
  colliders.push({
    minX: -bridgeL / 2,
    maxX: bridgeL / 2,
    minY: bridgeY - deckThickness,
    maxY: bridgeY,
    minZ: -bridgeW / 2,
    maxZ: bridgeW / 2,
    material: 'metal',
  });

  // 6 Support Pillars for bridge
  for (const px of [-6.8, 0, 6.8]) {
    for (const pz of [-2.0, 2.0]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, bridgeY - deckThickness, 0.32), steelMat);
      col.position.set(px, (bridgeY - deckThickness) / 2, pz);
      col.castShadow = true;
      group.add(col);
      registerBox(col, px, (bridgeY - deckThickness) / 2, pz, 0.36, bridgeY - deckThickness, 0.36, 'metal');
    }
  }

  // Yellow safety railings along North/South sides of bridge (partial cover!)
  for (const rz of [-bridgeW / 2 + 0.1, bridgeW / 2 - 0.1]) {
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(bridgeL, 0.08, 0.08), yellowRailMat);
    topRail.position.set(0, bridgeY + 0.95, rz);
    group.add(topRail);
    const midPlate = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.72, 0.14), steelMat);
    midPlate.position.set(0, bridgeY + 0.38, rz);
    midPlate.castShadow = true;
    group.add(midPlate);
    registerBox(midPlate, 0, bridgeY + 0.38, rz, 6.0, 0.72, 0.18, 'metal');
  }

  // Two Smooth Ramps leading up to the Central Bridge (West & East ends)
  const rampRun = 6.2;
  const rampLen = Math.hypot(rampRun, bridgeY);
  const rampAngle = Math.atan2(bridgeY, rampRun);

  // West Ramp: x from -14.2 (y=0) to -8.0 (y=bridgeY)
  const westRamp = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.22, bridgeW - 0.2), grateMat);
  westRamp.position.set(-bridgeL / 2 - rampRun / 2, bridgeY / 2 - 0.11, 0);
  westRamp.rotation.z = rampAngle;
  westRamp.castShadow = true;
  westRamp.receiveShadow = true;
  group.add(westRamp);
  bulletBlockers.push(westRamp);
  walkSurfaces.push({
    minX: -bridgeL / 2 - rampRun,
    maxX: -bridgeL / 2,
    minZ: -bridgeW / 2 + 0.1,
    maxZ: bridgeW / 2 - 0.1,
    heightAt: (x) => {
      const t = THREE.MathUtils.clamp((x - (-bridgeL / 2 - rampRun)) / rampRun, 0, 1);
      return t * bridgeY;
    },
  });

  // East Ramp: x from 14.2 (y=0) to 8.0 (y=bridgeY)
  const eastRamp = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.22, bridgeW - 0.2), grateMat);
  eastRamp.position.set(bridgeL / 2 + rampRun / 2, bridgeY / 2 - 0.11, 0);
  eastRamp.rotation.z = -rampAngle;
  eastRamp.castShadow = true;
  eastRamp.receiveShadow = true;
  group.add(eastRamp);
  bulletBlockers.push(eastRamp);
  walkSurfaces.push({
    minX: bridgeL / 2,
    maxX: bridgeL / 2 + rampRun,
    minZ: -bridgeW / 2 + 0.1,
    maxZ: bridgeW / 2 - 0.1,
    heightAt: (x) => {
      const t = THREE.MathUtils.clamp((bridgeL / 2 + rampRun - x) / rampRun, 0, 1);
      return t * bridgeY;
    },
  });

  // 6. Concrete Jersey Barriers (Extruded trapezoidal profile!)
  const barrierShape = new THREE.Shape();
  barrierShape.moveTo(-0.45, 0);
  barrierShape.lineTo(0.45, 0);
  barrierShape.lineTo(0.24, 1.15);
  barrierShape.lineTo(-0.24, 1.15);
  barrierShape.closePath();

  const buildBarrier = (bx: number, bz: number, length: number, rotY = 0) => {
    const geo = new THREE.ExtrudeGeometry(barrierShape, {
      depth: length,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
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
  };

  const barrierPlacements: Array<[number, number, number, number]> = [
    [0, -14, 5.4, Math.PI / 2],
    [0, 14, 5.4, Math.PI / 2],
    [-9, -20, 4.2, Math.PI / 2],
    [9, -20, 4.2, Math.PI / 2],
    [-9, 20, 4.2, Math.PI / 2],
    [9, 20, 4.2, Math.PI / 2],
    [-11, -6, 3.6, 0],
    [11, 6, 3.6, 0],
    [-11, 6, 3.6, 0],
    [11, -6, 3.6, 0],
  ];
  for (const [bx, bz, len, ry] of barrierPlacements) {
    buildBarrier(bx, bz, len, ry);
  }

  // 7. Military Supply Crates & Industrial Fuel Drums
  const buildCrateStack = (cx: number, cz: number, size: number, stacked = false) => {
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), crateMat);
    c1.position.set(cx, size / 2, cz);
    c1.castShadow = true;
    c1.receiveShadow = true;
    group.add(c1);
    registerBox(c1, cx, size / 2, cz, size, size, size, 'wood', !stacked);

    if (stacked) {
      const s2 = size * 0.82;
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(s2, s2, s2), crateMat);
      c2.position.set(cx + 0.08, size + s2 / 2, cz - 0.06);
      c2.rotation.y = 0.25;
      c2.castShadow = true;
      c2.receiveShadow = true;
      group.add(c2);
      registerBox(c2, cx + 0.08, size + s2 / 2, cz - 0.06, s2, s2, s2, 'wood', true);
    }
  };

  buildCrateStack(-6, -9, 1.5, true);
  buildCrateStack(6, 9, 1.5, true);
  buildCrateStack(-27, -19, 1.7, true);
  buildCrateStack(27, 19, 1.7, true);
  buildCrateStack(-14, 26, 1.6, false);
  buildCrateStack(14, -26, 1.6, false);
  buildCrateStack(0, 2.8 + 0.6, 1.2, false); // Cover crate on upper bridge!

  const buildDrum = (dx: number, dz: number, red: boolean) => {
    const drumGroup = new THREE.Group();
    drumGroup.position.set(dx, 0, dz);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.25, 14), red ? drumRedMat : drumBlueMat);
    body.position.y = 0.625;
    body.castShadow = true;
    body.receiveShadow = true;
    drumGroup.add(body);
    // Steel ribs
    for (const ry of [0.38, 0.88]) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.025, 6, 16), steelMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = ry;
      drumGroup.add(rib);
    }
    group.add(drumGroup);
    registerBox(body, dx, 0.625, dz, 0.86, 1.25, 0.86, 'metal');
  };

  buildDrum(-4.2, -9.5, true);
  buildDrum(-3.3, -8.8, false);
  buildDrum(4.2, 9.5, true);
  buildDrum(3.3, 8.8, false);
  buildDrum(22, -16, true);
  buildDrum(-22, 16, false);

  // 8. Tactical Pickups (Medkits & Ammo Crates)
  const createPickupPad = (id: string, kind: 'medkit' | 'ammo', x: number, y: number, z: number) => {
    const padGroup = new THREE.Group();
    padGroup.position.set(x, y, z);

    const color = kind === 'medkit' ? 0x22c55e : 0xf59e0b;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.72, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    group.add(ring);
    ring.position.set(x, y + 0.02, z);

    const item = new THREE.Group();
    if (kind === 'medkit') {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.36, 0.42),
        new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.35, metalness: 0.1 }),
      );
      const cross1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.08, 0.44),
        new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      );
      const cross2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.24, 0.44),
        new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      );
      item.add(box, cross1, cross2);
    } else {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.34, 0.38),
        new THREE.MeshStandardMaterial({ color: 0x3b4d36, roughness: 0.55, metalness: 0.35 }),
      );
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.08, 0.4),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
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

  createPickupPad('med_bridge', 'medkit', 0, bridgeY, 0);
  createPickupPad('med_west', 'medkit', -28, 0, 0);
  createPickupPad('ammo_east', 'ammo', 28, 0, 0);
  createPickupPad('ammo_north', 'ammo', 0, 0, -24);
  createPickupPad('med_south', 'medkit', 0, 0, 24);

  // 9. Navigation Waypoints & Spawns
  const waypoints = [
    new THREE.Vector3(0, 0, -18),
    new THREE.Vector3(0, 0, 18),
    new THREE.Vector3(-12, 0, -14),
    new THREE.Vector3(12, 0, -14),
    new THREE.Vector3(-12, 0, 14),
    new THREE.Vector3(12, 0, 14),
    new THREE.Vector3(-14, 0, 0),
    new THREE.Vector3(14, 0, 0),
    new THREE.Vector3(-28, 0, -10),
    new THREE.Vector3(-28, 0, 10),
    new THREE.Vector3(28, 0, -10),
    new THREE.Vector3(28, 0, 10),
    new THREE.Vector3(0, 0, -6),
    new THREE.Vector3(0, 0, 6),
    new THREE.Vector3(0, bridgeY, 0),
    new THREE.Vector3(-6, bridgeY, 0),
    new THREE.Vector3(6, bridgeY, 0),
  ];

  const alphaSpawns = [
    new THREE.Vector3(-4, 0, 30),
    new THREE.Vector3(6, 0, 30),
    new THREE.Vector3(-22, 0, 28),
    new THREE.Vector3(22, 0, 28),
  ];

  const bravoSpawns = [
    new THREE.Vector3(-4, 0, -30),
    new THREE.Vector3(6, 0, -30),
    new THREE.Vector3(-22, 0, -28),
    new THREE.Vector3(22, 0, -28),
  ];

  const ffaSpawns = [
    ...alphaSpawns,
    ...bravoSpawns,
    new THREE.Vector3(-30, 0, 0),
    new THREE.Vector3(30, 0, 0),
  ];

  return {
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
  };
}
