import * as THREE from 'three';
import type { SkinMaterialSet } from './skins';
import type { CarId } from './types';

export interface VehicleRig {
  id: CarId;
  root: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  skinTargets: THREE.Mesh[];
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  steerAngle: number;
  armor: number;
  maxArmor: number;
  radius: number;
}

export function createVehicleRig(
  carId: CarId,
  spawnPos: THREE.Vector3,
  skin: SkinMaterialSet,
  maxArmor: number,
): VehicleRig {
  const root = new THREE.Group();
  root.position.copy(spawnPos);

  const skinMat = new THREE.MeshPhysicalMaterial({
    map: skin.primaryMap,
    emissiveMap: skin.emissiveMap,
    emissive: new THREE.Color(skin.emissiveColor),
    emissiveIntensity: skin.emissiveIntensity,
    metalness: skin.metalness,
    roughness: skin.roughness,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
  });

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1c1f24,
    metalness: 0.82,
    roughness: 0.38,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15171b,
    metalness: 0.06,
    roughness: 0.9,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: skin.accentHex,
    metalness: 0.88,
    roughness: 0.22,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    metalness: 0.65,
    roughness: 0.35,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.44,
    roughness: 0.08,
    metalness: 0.14,
    clearcoat: 1.0,
  });

  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  const taillightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const skinTargets: THREE.Mesh[] = [];
  const wheels: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Object3D[] = [];

  // Ground contact shadow plane
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 5.0),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const buildWheel = (x: number, y: number, z: number, radius: number, width: number, isFront: boolean) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);

    // Suspension coil strut inside wheel well
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 8), caliperMat);
    strut.position.set(x > 0 ? -0.18 : 0.18, 0.22, 0);
    strut.rotation.z = x > 0 ? 0.28 : -0.28;
    pivot.add(strut);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 18), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    spinGroup.add(tire);

    // Outer shoulder tread rings
    for (const sx of [-width * 0.3, width * 0.3]) {
      const tread = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.98, 0.032, 6, 16), tireMat);
      tread.rotation.y = Math.PI / 2;
      tread.position.x = sx;
      spinGroup.add(tread);
    }

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.02, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    spinGroup.add(rim);

    // Hub nut cap
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.05, 8), frameMat);
    hub.rotation.z = Math.PI / 2;
    spinGroup.add(hub);

    pivot.add(spinGroup);
    root.add(pivot);
    wheels.push(spinGroup);
    if (isFront) frontWheelPivots.push(pivot);
  };

  if (carId === 'buggy_rust') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.36, 3.3), skinMat);
    chassis.position.set(0, 0.54, 0);
    chassis.castShadow = true;
    root.add(chassis);
    skinTargets.push(chassis);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.24, 1.15), skinMat);
    hood.position.set(0, 0.78, -0.95);
    hood.rotation.x = 0.14;
    hood.castShadow = true;
    root.add(hood);
    skinTargets.push(hood);

    // Roll cage + roof spoiler + exhaust pipes
    for (const sx of [-0.66, 0.66]) {
      const postF = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.05, 8), frameMat);
      postF.position.set(sx, 1.12, -0.35);
      postF.rotation.x = -0.32;
      root.add(postF);

      const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.98, 8), frameMat);
      postR.position.set(sx, 1.12, 0.78);
      postR.rotation.x = 0.2;
      root.add(postR);

      const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.2, 8), frameMat);
      topBar.rotation.x = Math.PI / 2;
      topBar.position.set(sx, 1.56, 0.22);
      root.add(topBar);
    }

    const roofBar = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.08, 0.95), skinMat);
    roofBar.position.set(0, 1.6, 0.22);
    root.add(roofBar);
    skinTargets.push(roofBar);

    const exhaustL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.52, 8), frameMat);
    exhaustL.position.set(-0.42, 0.78, 1.55);
    exhaustL.rotation.x = 0.35;
    root.add(exhaustL);
    const exhaustR = exhaustL.clone();
    exhaustR.position.x = 0.42;
    root.add(exhaustR);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.22, 0.22), frameMat);
    bumper.position.set(0, 0.52, -1.72);
    root.add(bumper);

    for (const lx of [-0.52, 0.52]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.06), headlightMat);
      hl.position.set(lx, 0.72, -1.55);
      root.add(hl);
    }

    buildWheel(-0.96, 0.42, -1.18, 0.42, 0.28, true);
    buildWheel(0.96, 0.42, -1.18, 0.42, 0.28, true);
    buildWheel(-0.98, 0.45, 1.15, 0.45, 0.34, false);
    buildWheel(0.98, 0.45, 1.15, 0.45, 0.34, false);
  } else if (carId === 'interceptor_4x4') {
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.56, 4.1), skinMat);
    lowerHull.position.set(0, 0.72, 0);
    lowerHull.castShadow = true;
    root.add(lowerHull);
    skinTargets.push(lowerHull);

    // Wheel arch fenders
    for (const sx of [-0.98, 0.98]) {
      for (const sz of [-1.35, 1.35]) {
        const fender = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.95), frameMat);
        fender.position.set(sx, 1.02, sz);
        root.add(fender);
      }
    }

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.68, 1.95), skinMat);
    cabin.position.set(0, 1.32, -0.05);
    cabin.castShadow = true;
    root.add(cabin);
    skinTargets.push(cabin);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.52, 0.08), glassMat);
    windshield.position.set(0, 1.32, -1.03);
    windshield.rotation.x = -0.18;
    root.add(windshield);

    // Side mirrors
    for (const sx of [-0.98, 0.98]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.1), frameMat);
      mirror.position.set(sx, 1.24, -0.85);
      root.add(mirror);
    }

    const bullbar = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.34, 0.26), frameMat);
    bullbar.position.set(0, 0.66, -2.14);
    root.add(bullbar);

    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.1, 1.5), frameMat);
    roofRack.position.set(0, 1.71, 0.02);
    root.add(roofRack);

    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.14), headlightMat);
    lightBar.position.set(0, 1.76, -0.78);
    root.add(lightBar);

    const bedRailL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 1.15), frameMat);
    bedRailL.position.set(-0.84, 1.18, 1.45);
    root.add(bedRailL);
    const bedRailR = bedRailL.clone();
    bedRailR.position.x = 0.84;
    root.add(bedRailR);

    for (const lx of [-0.68, 0.68]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.06), headlightMat);
      hl.position.set(lx, 0.82, -2.06);
      root.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), taillightMat);
      tl.position.set(lx, 0.82, 2.06);
      root.add(tl);
    }

    buildWheel(-1.05, 0.48, -1.35, 0.48, 0.34, true);
    buildWheel(1.05, 0.48, -1.35, 0.48, 0.34, true);
    buildWheel(-1.05, 0.48, 1.35, 0.48, 0.34, false);
    buildWheel(1.05, 0.48, 1.35, 0.48, 0.34, false);
  } else {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.88, 4.5), skinMat);
    hull.position.set(0, 0.92, 0);
    hull.castShadow = true;
    root.add(hull);
    skinTargets.push(hull);

    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.46, 3.2), skinMat);
    upperDeck.position.set(0, 1.56, 0.25);
    upperDeck.castShadow = true;
    root.add(upperDeck);
    skinTargets.push(upperDeck);

    const glacis = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.65, 0.9), frameMat);
    glacis.position.set(0, 1.1, -2.08);
    glacis.rotation.x = 0.65;
    root.add(glacis);

    const slit = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.14, 0.1), glassMat);
    slit.position.set(0, 1.52, -1.36);
    root.add(slit);

    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 0.32, 12), frameMat);
    turret.position.set(0, 1.94, 0.1);
    root.add(turret);

    const turretGun = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.35, 10), frameMat);
    turretGun.rotation.x = Math.PI / 2;
    turretGun.position.set(0, 1.96, -0.78);
    root.add(turretGun);

    for (const sx of [-1.12, 1.12]) {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 3.9), skinMat);
      skirt.position.set(sx, 0.82, 0);
      root.add(skirt);
      skinTargets.push(skirt);
    }

    for (const lx of [-0.75, 0.75]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), headlightMat);
      hl.position.set(lx, 0.96, -2.28);
      root.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), taillightMat);
      tl.position.set(lx, 0.96, 2.26);
      root.add(tl);
    }

    buildWheel(-1.14, 0.52, -1.48, 0.52, 0.36, true);
    buildWheel(1.14, 0.52, -1.48, 0.52, 0.36, true);
    buildWheel(-1.14, 0.52, 0.0, 0.52, 0.36, false);
    buildWheel(1.14, 0.52, 0.0, 0.52, 0.36, false);
    buildWheel(-1.14, 0.52, 1.48, 0.52, 0.36, false);
    buildWheel(1.14, 0.52, 1.48, 0.52, 0.36, false);
  }

  return {
    id: carId,
    root,
    wheels,
    frontWheelPivots,
    skinTargets,
    position: spawnPos.clone(),
    yaw: 0,
    speed: 0,
    steerAngle: 0,
    armor: maxArmor,
    maxArmor,
    radius: carId === 'titan_apc' ? 1.85 : 1.55,
  };
}
