import * as THREE from 'three';
import type { SkinMaterialSet } from './skins';
import type { TacticalTextures } from './textures';
import type { WeaponId } from './types';

export interface WeaponRig {
  id: WeaponId;
  root: THREE.Group;
  boltOrSlide: THREE.Object3D;
  magazine: THREE.Object3D;
  muzzlePoint: THREE.Object3D;
  ejectPoint: THREE.Object3D;
  muzzleFlash: THREE.Group;
  skinMeshes: THREE.Mesh[];
  sleeveMeshes: THREE.Mesh[];
  hipPos: THREE.Vector3;
  adsPos: THREE.Vector3;
  hipRot: THREE.Euler;
  adsRot: THREE.Euler;
  boltRestZ: number;
  boltKickZ: number;
  magRestY: number;
}

function createStarFlashMesh(colorHex: number): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const planeGeo = new THREE.PlaneGeometry(0.16, 0.16);
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(planeGeo, mat);
    p.rotation.z = (i * Math.PI) / 3;
    group.add(p);
  }
  const coreGeo = new THREE.ConeGeometry(0.032, 0.14, 6);
  coreGeo.rotateX(Math.PI / 2);
  const core = new THREE.Mesh(coreGeo, mat);
  core.position.z = -0.06;
  group.add(core);
  group.visible = false;
  return group;
}

export function createWeaponViewmodels(textures: TacticalTextures): Record<WeaponId, WeaponRig> {
  const gunmetal = new THREE.MeshStandardMaterial({
    color: 0x2c323b,
    map: textures.brushedMetal,
    metalness: 0.88,
    roughness: 0.26,
  });

  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x1b1e24,
    metalness: 0.92,
    roughness: 0.22,
  });

  const polymer = new THREE.MeshStandardMaterial({
    color: 0x181a1f,
    metalness: 0.08,
    roughness: 0.78,
  });

  const tanPolymer = new THREE.MeshStandardMaterial({
    color: 0x8f7a5b,
    metalness: 0.05,
    roughness: 0.74,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a64a,
    metalness: 0.92,
    roughness: 0.24,
  });

  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x26292e,
    metalness: 0.04,
    roughness: 0.85,
  });

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0x353d34,
    metalness: 0.02,
    roughness: 0.92,
  });

  const opticGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x88ccff,
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1,
  });

  const reticleMat = new THREE.MeshBasicMaterial({
    map: textures.redDotReticle,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // ============================================================================
  // 1. M4A1 TACTICAL CARBINE (14 distinct composite parts)
  // ============================================================================
  const rifleRoot = new THREE.Group();

  // Lower + Upper Receiver
  const rLower = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.064, 0.21), gunmetal);
  rLower.position.set(0, 0, 0.02);
  rifleRoot.add(rLower);

  const rUpper = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.048, 0.22), darkSteel);
  rUpper.position.set(0, 0.046, 0.015);
  rifleRoot.add(rUpper);

  // Top Picatinny Rail
  const rTopRail = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.014, 0.44), darkSteel);
  rTopRail.position.set(0, 0.075, -0.09);
  rifleRoot.add(rTopRail);

  // Quad-Rail Handguard
  const rHandguard = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.056, 0.25), tanPolymer);
  rHandguard.position.set(0, 0.042, -0.22);
  rifleRoot.add(rHandguard);

  // Rail heat vents (side accents)
  for (let i = 0; i < 4; i++) {
    const ventL = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.012, 0.026), darkSteel);
    ventL.position.set(0, 0.045, -0.14 - i * 0.048);
    rifleRoot.add(ventL);
  }

  // Barrel & Flash Hider
  const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.26, 12), darkSteel);
  rBarrel.rotation.x = Math.PI / 2;
  rBarrel.position.set(0, 0.046, -0.43);
  rifleRoot.add(rBarrel);

  const rFlashHider = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.055, 8), gunmetal);
  rFlashHider.rotation.x = Math.PI / 2;
  rFlashHider.position.set(0, 0.046, -0.565);
  rifleRoot.add(rFlashHider);

  // Angled Foregrip
  const rForegrip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.075, 0.038), polymer);
  rForegrip.position.set(0, -0.015, -0.24);
  rForegrip.rotation.x = 0.24;
  rifleRoot.add(rForegrip);

  // Pistol Grip
  const rGrip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.11, 0.044), polymer);
  rGrip.position.set(0, -0.068, 0.085);
  rGrip.rotation.x = -0.32;
  rifleRoot.add(rGrip);

  // Telescoping Buttstock
  const rBufferTube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.19, 10), gunmetal);
  rBufferTube.rotation.x = Math.PI / 2;
  rBufferTube.position.set(0, 0.04, 0.21);
  rifleRoot.add(rBufferTube);

  const rStock = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.11, 0.14), tanPolymer);
  rStock.position.set(0, 0.015, 0.26);
  rifleRoot.add(rStock);

  // Detachable Magazine
  const rMagGroup = new THREE.Group();
  const rMag = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.15, 0.058), tanPolymer);
  rMag.position.set(0, -0.095, -0.045);
  rMag.rotation.x = 0.16;
  rMagGroup.add(rMag);
  rifleRoot.add(rMagGroup);

  // Reciprocating Bolt Carrier (visible inside ejection port)
  const rBolt = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.075), brassMat);
  rBolt.position.set(0.016, 0.048, -0.01);
  rifleRoot.add(rBolt);

  // Holographic Optic Housing + Lens + Floating Red Dot Reticle
  const rOpticBase = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.018, 0.078), darkSteel);
  rOpticBase.position.set(0, 0.09, -0.02);
  rifleRoot.add(rOpticBase);

  const rOpticLeft = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.042, 0.068), darkSteel);
  rOpticLeft.position.set(-0.021, 0.115, -0.02);
  rifleRoot.add(rOpticLeft);

  const rOpticRight = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.042, 0.068), darkSteel);
  rOpticRight.position.set(0.021, 0.115, -0.02);
  rifleRoot.add(rOpticRight);

  const rOpticTop = new THREE.Mesh(new THREE.BoxGeometry(0.049, 0.007, 0.068), darkSteel);
  rOpticTop.position.set(0, 0.136, -0.02);
  rifleRoot.add(rOpticTop);

  const rLens = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.036), opticGlassMat);
  rLens.position.set(0, 0.115, -0.02);
  rifleRoot.add(rLens);

  const rReticle = new THREE.Mesh(new THREE.PlaneGeometry(0.024, 0.024), reticleMat);
  rReticle.position.set(0, 0.115, -0.022);
  rifleRoot.add(rReticle);

  // Tactical Hands / Sleeves
  const rRightHand = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.065, 0.06), gloveMat);
  rRightHand.position.set(0, -0.055, 0.088);
  rifleRoot.add(rRightHand);
  const rRightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.28, 10), sleeveMat);
  rRightArm.rotation.x = Math.PI / 2.3;
  rRightArm.position.set(0.035, -0.13, 0.22);
  rifleRoot.add(rRightArm);

  const rLeftHand = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.046, 0.075), gloveMat);
  rLeftHand.position.set(-0.012, -0.004, -0.23);
  rifleRoot.add(rLeftHand);
  const rLeftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.34, 10), sleeveMat);
  rLeftArm.rotation.x = Math.PI / 2.1;
  rLeftArm.rotation.z = -0.35;
  rLeftArm.position.set(-0.11, -0.1, -0.05);
  rifleRoot.add(rLeftArm);

  const rMuzzle = new THREE.Object3D();
  rMuzzle.position.set(0, 0.046, -0.59);
  rifleRoot.add(rMuzzle);

  const rFlash = createStarFlashMesh(0xffb84d);
  rFlash.position.copy(rMuzzle.position);
  rifleRoot.add(rFlash);

  const rEject = new THREE.Object3D();
  rEject.position.set(0.032, 0.05, -0.01);
  rifleRoot.add(rEject);

  // ============================================================================
  // 2. MP7-X SUPPRESSED SMG (11 distinct composite parts)
  // ============================================================================
  const smgRoot = new THREE.Group();

  const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.076, 0.26), polymer);
  sBody.position.set(0, 0.025, -0.03);
  smgRoot.add(sBody);

  const sUpper = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.024, 0.24), gunmetal);
  sUpper.position.set(0, 0.068, -0.03);
  smgRoot.add(sUpper);

  const sRail = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.012, 0.21), darkSteel);
  sRail.position.set(0, 0.084, -0.035);
  smgRoot.add(sRail);

  // Suppressor
  const sSuppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.18, 14), darkSteel);
  sSuppressor.rotation.x = Math.PI / 2;
  sSuppressor.position.set(0, 0.038, -0.25);
  smgRoot.add(sSuppressor);

  // Folding Foregrip
  const sForegrip = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.07, 0.028), polymer);
  sForegrip.position.set(0, -0.035, -0.125);
  sForegrip.rotation.x = 0.12;
  smgRoot.add(sForegrip);

  // Pistol Grip + Extended Stick Mag
  const sGrip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.105, 0.044), polymer);
  sGrip.position.set(0, -0.055, 0.025);
  sGrip.rotation.x = -0.22;
  smgRoot.add(sGrip);

  const sMagGroup = new THREE.Group();
  const sMag = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.17, 0.032), darkSteel);
  sMag.position.set(0, -0.11, 0.025);
  sMag.rotation.x = -0.22;
  sMagGroup.add(sMag);
  smgRoot.add(sMagGroup);

  // Collapsible wire stock rails
  for (const sx of [-0.022, 0.022]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.18, 8), gunmetal);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(sx, 0.036, 0.16);
    smgRoot.add(rod);
  }
  const sButt = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.08, 0.024), polymer);
  sButt.position.set(0, 0.02, 0.245);
  smgRoot.add(sButt);

  // Bolt
  const sBolt = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, 0.055), brassMat);
  sBolt.position.set(0.016, 0.048, -0.02);
  smgRoot.add(sBolt);

  // Micro Reflex Optic
  const sOpticFrame = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.032, 0.044), darkSteel);
  sOpticFrame.position.set(0, 0.102, -0.02);
  smgRoot.add(sOpticFrame);
  const sLens = new THREE.Mesh(new THREE.PlaneGeometry(0.026, 0.024), opticGlassMat);
  sLens.position.set(0, 0.104, -0.022);
  smgRoot.add(sLens);
  const sReticle = new THREE.Mesh(new THREE.PlaneGeometry(0.018, 0.018), reticleMat);
  sReticle.position.set(0, 0.104, -0.024);
  smgRoot.add(sReticle);

  // Hands
  const sRHand = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.06, 0.055), gloveMat);
  sRHand.position.set(0, -0.04, 0.03);
  smgRoot.add(sRHand);
  const sLHand = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.055, 0.048), gloveMat);
  sLHand.position.set(0, -0.03, -0.125);
  smgRoot.add(sLHand);

  const sMuzzle = new THREE.Object3D();
  sMuzzle.position.set(0, 0.038, -0.35);
  smgRoot.add(sMuzzle);
  const sFlash = createStarFlashMesh(0xffe19c);
  sFlash.scale.setScalar(0.55);
  sFlash.position.copy(sMuzzle.position);
  smgRoot.add(sFlash);

  const sEject = new THREE.Object3D();
  sEject.position.set(0.028, 0.048, -0.02);
  smgRoot.add(sEject);

  // ============================================================================
  // 3. M92 TACTICAL SIDEARM (9 distinct composite parts)
  // ============================================================================
  const pistolRoot = new THREE.Group();

  const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.026, 0.175), polymer);
  pFrame.position.set(0, 0.01, -0.04);
  pistolRoot.add(pFrame);

  // Underbarrel tactical light
  const pTacLight = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.068, 10), darkSteel);
  pTacLight.rotation.x = Math.PI / 2;
  pTacLight.position.set(0, -0.014, -0.09);
  pistolRoot.add(pTacLight);

  // Reciprocating Slide
  const pSlide = new THREE.Group();
  const pSlideBody = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.034, 0.185), gunmetal);
  pSlideBody.position.set(0, 0.038, -0.042);
  pSlide.add(pSlideBody);
  // Tritium Front & Rear Sights
  const pFrontSight = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.01, 0.008), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
  pFrontSight.position.set(0, 0.059, -0.126);
  pSlide.add(pFrontSight);
  const pRearL = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.01, 0.01), darkSteel);
  pRearL.position.set(-0.009, 0.059, 0.042);
  pSlide.add(pRearL);
  const pRearR = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.01, 0.01), darkSteel);
  pRearR.position.set(0.009, 0.059, 0.042);
  pSlide.add(pRearR);
  pistolRoot.add(pSlide);

  // Threaded Barrel tip
  const pBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.035, 10), brassMat);
  pBarrel.rotation.x = Math.PI / 2;
  pBarrel.position.set(0, 0.036, -0.145);
  pistolRoot.add(pBarrel);

  // Grip & Magazine
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.105, 0.046), polymer);
  pGrip.position.set(0, -0.048, 0.022);
  pGrip.rotation.x = -0.28;
  pistolRoot.add(pGrip);

  const pMagGroup = new THREE.Group();
  const pMagBase = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.016, 0.044), darkSteel);
  pMagBase.position.set(0, -0.104, 0.036);
  pMagBase.rotation.x = -0.28;
  pMagGroup.add(pMagBase);
  pistolRoot.add(pMagGroup);

  const pHand = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.068, 0.058), gloveMat);
  pHand.position.set(0, -0.04, 0.026);
  pistolRoot.add(pHand);

  const pMuzzle = new THREE.Object3D();
  pMuzzle.position.set(0, 0.038, -0.165);
  pistolRoot.add(pMuzzle);
  const pFlash = createStarFlashMesh(0xffc966);
  pFlash.scale.setScalar(0.75);
  pFlash.position.copy(pMuzzle.position);
  pistolRoot.add(pFlash);

  const pEject = new THREE.Object3D();
  pEject.position.set(0.022, 0.046, -0.02);
  pistolRoot.add(pEject);

  // ============================================================================
  // 4. PREDATOR TV-GUIDED ROCKET LAUNCHER (12 distinct composite parts)
  // ============================================================================
  const rocketRoot = new THREE.Group();
  const oliveTubeMat = new THREE.MeshStandardMaterial({
    color: 0x3f4d36,
    map: textures.camoFabric,
    metalness: 0.25,
    roughness: 0.68,
  });

  const rlMainTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.056, 0.92, 16),
    oliveTubeMat,
  );
  rlMainTube.rotation.x = Math.PI / 2;
  rlMainTube.position.set(0, 0.03, -0.14);
  rocketRoot.add(rlMainTube);

  // Front & Rear Heavy Shock Rings
  const rlFrontCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.062, 0.09, 16),
    polymer,
  );
  rlFrontCollar.rotation.x = Math.PI / 2;
  rlFrontCollar.position.set(0, 0.03, -0.58);
  rocketRoot.add(rlFrontCollar);

  const rlRearBell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.072, 0.11, 16),
    darkSteel,
  );
  rlRearBell.rotation.x = Math.PI / 2;
  rlRearBell.position.set(0, 0.03, 0.34);
  rocketRoot.add(rlRearBell);

  // Top Carry Rail & TV-Guidance Telemetry Pod
  const rlCarryHandle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.022, 0.24), darkSteel);
  rlCarryHandle.position.set(0, 0.095, -0.14);
  rocketRoot.add(rlCarryHandle);

  const rlOpticPod = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.056, 0.13), gunmetal);
  rlOpticPod.position.set(-0.065, 0.055, -0.15);
  rocketRoot.add(rlOpticPod);

  const rlLens = new THREE.Mesh(new THREE.CircleGeometry(0.02, 12), opticGlassMat);
  rlLens.position.set(-0.065, 0.055, -0.216);
  rocketRoot.add(rlLens);

  const rlReticle = new THREE.Mesh(new THREE.PlaneGeometry(0.022, 0.022), reticleMat);
  rlReticle.position.set(-0.065, 0.055, -0.084);
  rocketRoot.add(rlReticle);

  // Grips & Tactical Hands
  const rlGrip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.046), polymer);
  rlGrip.position.set(0, -0.06, -0.1);
  rlGrip.rotation.x = -0.24;
  rocketRoot.add(rlGrip);

  const rlForegrip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.09, 0.042), polymer);
  rlForegrip.position.set(0, -0.055, -0.32);
  rlForegrip.rotation.x = 0.14;
  rocketRoot.add(rlForegrip);

  const rlRHand = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.064, 0.06), gloveMat);
  rlRHand.position.set(0, -0.05, -0.1);
  rocketRoot.add(rlRHand);

  const rlLHand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.056), gloveMat);
  rlLHand.position.set(0, -0.045, -0.32);
  rocketRoot.add(rlLHand);

  // Loaded Rocket Warhead Tip visible in bore (animates during reload)
  const rlMagGroup = new THREE.Group();
  const rlWarheadTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.042, 0.12, 12),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.45, roughness: 0.4 }),
  );
  rlWarheadTip.rotation.x = -Math.PI / 2;
  rlWarheadTip.position.set(0, 0.03, -0.62);
  rlMagGroup.add(rlWarheadTip);
  rocketRoot.add(rlMagGroup);

  const rlBolt = new THREE.Object3D();
  rocketRoot.add(rlBolt);

  const rlMuzzle = new THREE.Object3D();
  rlMuzzle.position.set(0, 0.03, -0.66);
  rocketRoot.add(rlMuzzle);

  const rlFlash = createStarFlashMesh(0xff8424);
  rlFlash.scale.setScalar(1.45);
  rlFlash.position.copy(rlMuzzle.position);
  rocketRoot.add(rlFlash);

  const rlEject = new THREE.Object3D();
  rlEject.position.set(0, 0.03, 0.36);
  rocketRoot.add(rlEject);

  // Align each weapon's ADS position so the optic/sight sits at x=0, y=0 (camera center)!
  return {
    rifle: {
      id: 'rifle',
      root: rifleRoot,
      boltOrSlide: rBolt,
      magazine: rMagGroup,
      muzzlePoint: rMuzzle,
      ejectPoint: rEject,
      muzzleFlash: rFlash,
      skinMeshes: [rLower, rHandguard, rStock, rMag],
      sleeveMeshes: [rRightArm, rLeftArm],
      hipPos: new THREE.Vector3(0.22, -0.22, -0.34),
      adsPos: new THREE.Vector3(0, -0.115, -0.24),
      hipRot: new THREE.Euler(0.015, -0.03, 0),
      adsRot: new THREE.Euler(0, 0, 0),
      boltRestZ: -0.01,
      boltKickZ: 0.045,
      magRestY: 0,
    },
    smg: {
      id: 'smg',
      root: smgRoot,
      boltOrSlide: sBolt,
      magazine: sMagGroup,
      muzzlePoint: sMuzzle,
      ejectPoint: sEject,
      muzzleFlash: sFlash,
      skinMeshes: [sBody, sUpper, sButt],
      sleeveMeshes: [],
      hipPos: new THREE.Vector3(0.21, -0.21, -0.31),
      adsPos: new THREE.Vector3(0, -0.104, -0.22),
      hipRot: new THREE.Euler(0.015, -0.03, 0),
      adsRot: new THREE.Euler(0, 0, 0),
      boltRestZ: -0.02,
      boltKickZ: 0.035,
      magRestY: 0,
    },
    pistol: {
      id: 'pistol',
      root: pistolRoot,
      boltOrSlide: pSlide,
      magazine: pMagGroup,
      muzzlePoint: pMuzzle,
      ejectPoint: pEject,
      muzzleFlash: pFlash,
      skinMeshes: [pFrame, pSlideBody],
      sleeveMeshes: [],
      hipPos: new THREE.Vector3(0.2, -0.19, -0.38),
      adsPos: new THREE.Vector3(0, -0.059, -0.34),
      hipRot: new THREE.Euler(0.01, -0.02, 0),
      adsRot: new THREE.Euler(0, 0, 0),
      boltRestZ: 0,
      boltKickZ: 0.042,
      magRestY: 0,
    },
    rocket: {
      id: 'rocket',
      root: rocketRoot,
      boltOrSlide: rlBolt,
      magazine: rlMagGroup,
      muzzlePoint: rlMuzzle,
      ejectPoint: rlEject,
      muzzleFlash: rlFlash,
      skinMeshes: [rlMainTube],
      sleeveMeshes: [],
      hipPos: new THREE.Vector3(0.24, -0.2, -0.28),
      adsPos: new THREE.Vector3(0.065, -0.055, -0.24),
      hipRot: new THREE.Euler(0.015, -0.02, 0),
      adsRot: new THREE.Euler(0, 0, 0),
      boltRestZ: 0,
      boltKickZ: 0.05,
      magRestY: 0,
    },
  };
}

export function applyWeaponSkin(
  weapons: Record<WeaponId, WeaponRig>,
  skin: SkinMaterialSet,
) {
  const skinMat = new THREE.MeshStandardMaterial({
    map: skin.primaryMap,
    emissiveMap: skin.emissiveMap,
    emissive: new THREE.Color(skin.emissiveColor),
    emissiveIntensity: skin.emissiveIntensity,
    metalness: skin.metalness,
    roughness: skin.roughness,
  });

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: skin.sleeveHex,
    metalness: 0.04,
    roughness: 0.88,
  });

  for (const key of ['rifle', 'smg', 'pistol', 'rocket'] as WeaponId[]) {
    const rig = weapons[key];
    rig.skinMeshes.forEach((m) => {
      m.material = skinMat;
    });
    rig.sleeveMeshes.forEach((m) => {
      m.material = sleeveMat;
    });
  }
}

export interface GuidedMissileVisual {
  root: THREE.Group;
  flame: THREE.Mesh;
  light: THREE.PointLight;
}

export function createGuidedMissileMesh(): GuidedMissileVisual {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xd4d8de,
    metalness: 0.82,
    roughness: 0.28,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.3,
    roughness: 0.45,
  });
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    metalness: 0.5,
    roughness: 0.32,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    metalness: 0.78,
    roughness: 0.35,
  });

  // Main cylindrical warhead chassis (oriented toward -Z forward)
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.92, 14), bodyMat);
  hull.rotation.x = Math.PI / 2;
  hull.castShadow = true;
  root.add(hull);

  // Caution band & nose seeker cone
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.083, 0.14, 14), bandMat);
  band.rotation.x = Math.PI / 2;
  band.position.z = -0.26;
  root.add(band);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 14), noseMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -0.6;
  root.add(nose);

  const seekerGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 10, 8),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.6,
      roughness: 0.1,
      metalness: 0.2,
      clearcoat: 1,
    }),
  );
  seekerGlass.position.z = -0.71;
  root.add(seekerGlass);

  // 4 Aerodynamic tail stabilizer fins
  const finGeo = new THREE.BoxGeometry(0.015, 0.22, 0.24);
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(finGeo, finMat);
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    fin.position.set(Math.cos(angle) * 0.13, Math.sin(angle) * 0.13, 0.34);
    fin.rotation.z = angle + Math.PI / 2;
    root.add(fin);
  }

  // Thruster bell & dynamic exhaust flame
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.078, 0.12, 12), finMat);
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.z = 0.51;
  root.add(nozzle);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.65, 10),
    new THREE.MeshBasicMaterial({
      color: 0xff8c24,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  flame.rotation.x = Math.PI / 2;
  flame.position.z = 0.88;
  root.add(flame);

  const light = new THREE.PointLight(0xff7b1a, 4.5, 14, 1.8);
  light.position.set(0, 0, 0.72);
  root.add(light);

  return { root, flame, light };
}

