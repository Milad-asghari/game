import * as THREE from 'three';
import type { SkinMaterialSet } from './skins';
import type { TacticalTextures } from './textures';
import type { ArmorId, BarrelModId, BootsId, GunCatalogId, MagModId, OpticModId } from './types';

export interface OperatorRigVisual {
  root: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  headHitbox: THREE.Mesh;
  bodyHitbox: THREE.Mesh;
  nameplateSprite: THREE.Sprite | null;
}

export interface BotAgent {
  id: string;
  name: string;
  team: 'alpha' | 'bravo' | 'rogue';
  root: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  rightArm: THREE.Group;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  headHitbox: THREE.Mesh;
  bodyHitbox: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  health: number;
  maxHealth: number;
  alive: boolean;
  respawnTimer: number;
  kills: number;
  deaths: number;
  assists: number;
  score: number;
  state: 'patrol' | 'engage' | 'cover';
  waypoint: THREE.Vector3;
  waypointTimer: number;
  fireCooldown: number;
  burstRemaining: number;
  burstPause: number;
  magAmmo: number;
  reloadTimer: number;
  strafeDir: number;
  strafeTimer: number;
  reactionTimer: number;
  flashTimer: number;
  firingIndicatorTimer: number;
  stridePhase: number;
  lastHitBy: string | null;
}

const BOT_CALLSIGNS = [
  'Viper-01',
  'Kestrel-2',
  'Nomad-7',
  'Specter-4',
  'Talon-9',
  'Rook-3',
  'Jackal-6',
  'Cipher-8',
  'Warden-5',
  'Atlas-10',
];

function createNameplateSprite(label: string, team: 'alpha' | 'bravo' | 'rogue'): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 56;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 56);

  ctx.fillStyle = 'rgba(12, 14, 18, 0.78)';
  ctx.strokeStyle = team === 'alpha' ? '#38bdf8' : '#ef4444';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(14, 8, 228, 38, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.slice(0, 18), 128, 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.35, 0.3, 1);
  sprite.position.set(0, 2.08, 0);
  return sprite;
}

export function buildOperatorRigMesh(options: {
  hitboxUserData: Record<string, unknown>;
  team: 'alpha' | 'bravo' | 'rogue';
  textures?: TacticalTextures;
  skin?: SkinMaterialSet | null;
  nameplate?: string;
  armorId?: ArmorId;
  bootsId?: BootsId;
  showcaseGunId?: GunCatalogId;
  opticMod?: OpticModId;
  barrelMod?: BarrelModId;
  magMod?: MagModId;
}): OperatorRigVisual {
  const {
    hitboxUserData,
    team,
    textures,
    skin,
    nameplate,
    armorId = 'kevlar_rig',
    bootsId = 'worn_boots',
    showcaseGunId = 'm4a1',
    opticMod = 'holo_sight',
    barrelMod = 'std_barrel',
    magMod = 'std_mag',
  } = options;
  const root = new THREE.Group();

  const isAlly = team === 'alpha';
  const trimColor = skin ? skin.accentHex : isAlly ? 0x38bdf8 : 0xef4444;

  const uniformMat = skin
    ? new THREE.MeshStandardMaterial({
        map: skin.primaryMap,
        emissiveMap: skin.emissiveMap,
        emissive: new THREE.Color(skin.emissiveColor),
        emissiveIntensity: skin.emissiveIntensity * 0.78,
        roughness: Math.max(0.42, skin.roughness),
        metalness: Math.min(0.46, skin.metalness),
      })
    : new THREE.MeshStandardMaterial({
        color: isAlly ? 0x3b4d5e : 0x4b423b,
        map: textures?.camoFabric ?? null,
        bumpMap: textures?.fabricBump ?? null,
        bumpScale: 0.015,
        roughness: 0.86,
        metalness: 0.06,
      });

  const vestMat = new THREE.MeshStandardMaterial({
    color: armorId === 'exo_plate' ? 0x1b2028 : armorId === 'kevlar_rig' ? 0x222a34 : 0x3c3a34,
    bumpMap: textures?.fabricBump ?? null,
    bumpScale: 0.02,
    roughness: armorId === 'exo_plate' ? 0.36 : 0.74,
    metalness: armorId === 'exo_plate' ? 0.72 : 0.16,
  });

  const armorTrimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    emissive: new THREE.Color(trimColor),
    emissiveIntensity: armorId === 'exo_plate' || bootsId === 'servo_boots' ? 0.55 : 0.15,
    roughness: 0.28,
    metalness: 0.82,
  });

  const skinToneMat = new THREE.MeshStandardMaterial({
    color: 0xb98d72,
    roughness: 0.72,
    metalness: 0.02,
  });

  const bootMat = new THREE.MeshStandardMaterial({
    color: bootsId === 'servo_boots' ? 0x1d232c : 0x16181c,
    roughness: bootsId === 'servo_boots' ? 0.34 : 0.82,
    metalness: bootsId === 'servo_boots' ? 0.72 : 0.12,
  });

  const gunMat = new THREE.MeshStandardMaterial({
    color: 0x22262e,
    map: skin ? skin.primaryMap : textures?.brushedMetal ?? null,
    emissiveMap: skin?.emissiveMap ?? null,
    emissive: new THREE.Color(skin?.emissiveColor ?? 0x000000),
    emissiveIntensity: skin ? skin.emissiveIntensity * 0.85 : 0,
    roughness: skin ? skin.roughness : 0.28,
    metalness: skin ? skin.metalness : 0.88,
  });

  const gunMetalMat = new THREE.MeshStandardMaterial({
    color: 0x171a20,
    roughness: 0.3,
    metalness: 0.9,
  });

  const visorMat = new THREE.MeshPhysicalMaterial({
    color: isAlly ? 0x22d3ee : 0xf97316,
    emissive: new THREE.Color(trimColor),
    emissiveIntensity: 0.5,
    roughness: 0.12,
    metalness: 0.3,
    clearcoat: 1.0,
  });

  const iffMat = new THREE.MeshBasicMaterial({ color: trimColor });

  // Ground contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.48, 18),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  // Articulated Anatomical Legs + Tiered Tactical Boots / Greaves / Kinetic Exoboots
  const makeLeg = (xOffset: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, 0.9, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.26, 6, 10), uniformMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);

    const holster = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.19, 0.14), vestMat);
    holster.position.set(xOffset < 0 ? -0.092 : 0.092, -0.22, 0.01);
    leg.add(holster);

    const kneePad = new THREE.Mesh(
      new THREE.SphereGeometry(bootsId === 'worn_boots' ? 0.072 : 0.088, 10, 8),
      bootsId === 'worn_boots' ? bootMat : vestMat,
    );
    kneePad.scale.set(1.0, 1.12, 0.78);
    kneePad.position.set(0, -0.44, 0.068);
    leg.add(kneePad);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.26, 6, 10), uniformMat);
    shin.position.y = -0.66;
    shin.castShadow = true;
    leg.add(shin);

    // Distinct Boots Tier Visuals
    if (bootsId === 'tactical_greaves' || bootsId === 'servo_boots') {
      const shinPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.065), bootMat);
      shinPlate.position.set(0, -0.64, 0.068);
      shinPlate.castShadow = true;
      leg.add(shinPlate);

      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.04, 0.16), vestMat);
      strap.position.set(0, -0.58, 0.01);
      leg.add(strap);
    }

    if (bootsId === 'servo_boots') {
      // Side exo-struts & glowing kinetic heel actuators
      const sideStrut = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.56, 0.055), armorTrimMat);
      sideStrut.position.set(xOffset < 0 ? -0.095 : 0.095, -0.56, -0.02);
      leg.add(sideStrut);

      const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.34, 8), gunMetalMat);
      piston.position.set(xOffset < 0 ? -0.095 : 0.095, -0.68, -0.065);
      piston.rotation.x = 0.18;
      leg.add(piston);

      const heelCore = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.08), armorTrimMat);
      heelCore.position.set(0, -0.82, -0.065);
      leg.add(heelCore);
    }

    const bootAnkle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.086, bootsId === 'worn_boots' ? 0.14 : 0.18, 10),
      bootMat,
    );
    bootAnkle.position.set(0, -0.78, 0);
    leg.add(bootAnkle);

    const bootSole = new THREE.Mesh(
      new THREE.BoxGeometry(bootsId === 'servo_boots' ? 0.165 : 0.148, 0.095, 0.27),
      bootMat,
    );
    bootSole.position.set(0, -0.855, 0.05);
    bootSole.castShadow = true;
    leg.add(bootSole);

    return leg;
  };

  const leftLeg = makeLeg(-0.135);
  const rightLeg = makeLeg(0.135);
  root.add(leftLeg, rightLeg);

  // Pelvis / Tactical Belt
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.175, 0.18, 12), uniformMat);
  pelvis.scale.set(1.25, 1, 0.78);
  pelvis.position.y = 0.94;
  pelvis.castShadow = true;
  root.add(pelvis);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.07, 0.3), bootMat);
  belt.position.y = 0.99;
  root.add(belt);

  // Upper Torso Group
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 1.0, 0);
  root.add(torsoGroup);

  const chestMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.28, 6, 12), uniformMat);
  chestMesh.scale.set(1.26, 1, 0.72);
  chestMesh.position.y = 0.26;
  chestMesh.castShadow = true;
  torsoGroup.add(chestMesh);

  // Distinct Armor Tiers (cloth_vest vs kevlar_rig vs exo_plate)
  if (armorId === 'cloth_vest') {
    // Lightweight utility webbing straps + open shirt chest
    for (const sx of [-0.11, 0.11]) {
      const harness = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.36, 0.28), vestMat);
      harness.position.set(sx, 0.26, 0);
      torsoGroup.add(harness);
    }
    for (const px of [-0.09, 0.09]) {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.05), vestMat);
      pouch.position.set(px, 0.16, 0.155);
      torsoGroup.add(pouch);
    }
  } else {
    const plateScale = armorId === 'exo_plate' ? 1.16 : 1.0;
    const frontPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.37 * plateScale, 0.36 * plateScale, 0.08 * plateScale),
      vestMat,
    );
    frontPlate.position.set(0, 0.27, 0.13);
    frontPlate.castShadow = true;
    torsoGroup.add(frontPlate);

    const backPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.37 * plateScale, 0.38 * plateScale, 0.08 * plateScale),
      vestMat,
    );
    backPlate.position.set(0, 0.27, -0.13);
    torsoGroup.add(backPlate);

    for (const sx of [-0.12, 0.12]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.065, 0.29), vestMat);
      strap.position.set(sx, 0.45, 0);
      torsoGroup.add(strap);
    }

    for (const px of [-0.1, 0, 0.1]) {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.055), uniformMat);
      pouch.position.set(px, 0.18, 0.18);
      torsoGroup.add(pouch);
    }

    const radioPack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.12), vestMat);
    radioPack.position.set(0, 0.27, -0.2);
    torsoGroup.add(radioPack);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.34, 6), bootMat);
    antenna.position.set(-0.1, 0.56, -0.21);
    torsoGroup.add(antenna);

    if (armorId === 'exo_plate') {
      // Heavy Juggernaut Collar Guard + Spinal Reactor Core + Twin Shoulder Pauldrons
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.11, 10), vestMat);
      collar.position.set(0, 0.46, 0);
      torsoGroup.add(collar);

      const coreBezel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.04), armorTrimMat);
      coreBezel.position.set(0, 0.33, 0.18);
      torsoGroup.add(coreBezel);

      const exoPack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.14), vestMat);
      exoPack.position.set(0, 0.3, -0.24);
      torsoGroup.add(exoPack);
      const backCore = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), armorTrimMat);
      backCore.rotation.x = Math.PI / 2;
      backCore.position.set(0, 0.32, -0.32);
      torsoGroup.add(backCore);

      for (const sx of [-0.29, 0.29]) {
        const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.24), vestMat);
        pauldron.position.set(sx, 0.4, 0.01);
        pauldron.rotation.z = sx < 0 ? 0.26 : -0.26;
        pauldron.castShadow = true;
        torsoGroup.add(pauldron);

        const pauldronTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.2), armorTrimMat);
        pauldronTrim.position.set(sx + (sx < 0 ? -0.06 : 0.06), 0.4, 0.01);
        torsoGroup.add(pauldronTrim);
      }
    }
  }

  // IFF Shoulder Patches
  for (const sx of [-0.26, 0.26]) {
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.08), iffMat);
    patch.position.set(sx, 0.38, 0);
    torsoGroup.add(patch);
  }

  // Anatomical Neck, Head, Helmet & Tactical Goggles
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.51, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.11, 10), skinToneMat);
  neck.position.y = 0.02;
  headGroup.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), skinToneMat);
  cranium.scale.set(0.92, 1.08, 1.0);
  cranium.position.set(0, 0.145, 0.01);
  headGroup.add(cranium);

  const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.116, 0.095, 0.11, 12), vestMat);
  mask.position.set(0, 0.1, 0.018);
  headGroup.add(mask);

  const helmetShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.146, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    uniformMat,
  );
  helmetShell.position.set(0, 0.16, 0);
  helmetShell.castShadow = true;
  headGroup.add(helmetShell);

  const helmetRim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.014, 6, 18), vestMat);
  helmetRim.rotation.x = Math.PI / 2;
  helmetRim.position.set(0, 0.155, 0);
  headGroup.add(helmetRim);

  const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.06, 0.03), gunMetalMat);
  nvgMount.position.set(0, 0.22, 0.14);
  headGroup.add(nvgMount);

  const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.062, 0.06), visorMat);
  goggles.position.set(0, 0.155, 0.115);
  headGroup.add(goggles);

  for (const sx of [-0.138, 0.138]) {
    const earCup = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 10), bootMat);
    earCup.rotation.z = Math.PI / 2;
    earCup.position.set(sx, 0.13, 0);
    headGroup.add(earCup);
  }

  torsoGroup.add(headGroup);

  // Articulated Left Support Arm
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.255, 0.4, 0.02);
  const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.2, 5, 8), uniformMat);
  lUpper.position.set(0.03, -0.1, 0.08);
  lUpper.rotation.x = -0.65;
  lUpper.rotation.z = 0.28;
  leftArm.add(lUpper);
  const lFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.2, 5, 8), uniformMat);
  lFore.position.set(0.14, -0.18, 0.26);
  lFore.rotation.x = -1.2;
  lFore.rotation.z = 0.52;
  leftArm.add(lFore);
  const lGlove = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), bootMat);
  lGlove.position.set(0.21, -0.17, 0.41);
  leftArm.add(lGlove);
  torsoGroup.add(leftArm);

  // Articulated Right Weapon Arm + Dynamic Equipped Weapon Showcase
  const rightArm = new THREE.Group();
  rightArm.position.set(0.255, 0.4, 0.02);

  const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.2, 5, 8), uniformMat);
  rUpper.position.set(-0.02, -0.1, 0.08);
  rUpper.rotation.x = -0.8;
  rightArm.add(rUpper);

  const rFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.2, 5, 8), uniformMat);
  rFore.position.set(-0.07, -0.17, 0.24);
  rFore.rotation.x = -1.45;
  rightArm.add(rFore);

  const rGlove = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), bootMat);
  rGlove.position.set(-0.08, -0.18, 0.34);
  rightArm.add(rGlove);

  const muzzlePoint = new THREE.Object3D();

  if (showcaseGunId === 'tv_rocket') {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.96, 14), gunMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(-0.04, 0.03, 0.34);
    tube.castShadow = true;
    rightArm.add(tube);

    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.085, 0.14, 14), armorTrimMat);
    bell.rotation.x = Math.PI / 2;
    bell.position.set(-0.04, 0.03, 0.84);
    rightArm.add(bell);

    const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 10), gunMetalMat);
    warhead.rotation.x = Math.PI / 2;
    warhead.position.set(-0.04, 0.03, 0.93);
    rightArm.add(warhead);

    const clu = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.2), vestMat);
    clu.position.set(-0.14, 0.05, 0.44);
    rightArm.add(clu);

    muzzlePoint.position.set(-0.04, 0.03, 1.0);
  } else if (showcaseGunId === 'rust_pistol' || showcaseGunId === 'm92_tac') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.24), gunMat);
    slide.position.set(-0.08, -0.13, 0.44);
    slide.castShadow = true;
    rightArm.add(slide);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.11, 0.05), vestMat);
    grip.position.set(-0.08, -0.2, 0.36);
    grip.rotation.x = 0.25;
    rightArm.add(grip);
    muzzlePoint.position.set(-0.08, -0.13, 0.58);
  } else {
    const isRail = showcaseGunId === 'rail_carbine';
    const isHeavy = showcaseGunId === 'scar_h' || isRail;
    const isSmg = showcaseGunId === 'mp7x';

    const recLen = isHeavy ? 0.44 : isSmg ? 0.28 : 0.38;
    const gunReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.098, recLen), gunMat);
    gunReceiver.position.set(-0.08, -0.14, 0.44);
    gunReceiver.castShadow = true;
    rightArm.add(gunReceiver);

    if (!isSmg) {
      const gunStock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.1, 0.21), vestMat);
      gunStock.position.set(-0.08, -0.15, 0.19);
      rightArm.add(gunStock);
    }

    const barrelLen = barrelMod !== 'std_barrel' ? 0.42 : isSmg ? 0.22 : isHeavy ? 0.4 : 0.34;
    const barrelRadius = barrelMod === 'heavy_barrel' ? 0.022 : 0.015;
    const gunBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelRadius, barrelRadius * 1.1, barrelLen, 8),
      gunMetalMat,
    );
    gunBarrel.rotation.x = Math.PI / 2;
    gunBarrel.position.set(-0.08, -0.125, 0.64 + barrelLen * 0.4);
    rightArm.add(gunBarrel);

    if (barrelMod === 'comp_barrel') {
      const comp = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.08), armorTrimMat);
      comp.position.set(-0.08, -0.125, 0.64 + barrelLen * 0.85);
      rightArm.add(comp);
    }

    if (isRail) {
      const railGlow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.024, barrelLen * 0.85), iffMat);
      railGlow.position.set(-0.08, -0.125, 0.66 + barrelLen * 0.3);
      rightArm.add(railGlow);
    }

    if (opticMod === 'thermal_optic') {
      const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.18, 10), gunMetalMat);
      scopeTube.rotation.x = Math.PI / 2;
      scopeTube.position.set(-0.08, -0.068, 0.43);
      rightArm.add(scopeTube);
    } else if (opticMod === 'holo_sight') {
      const gunOptic = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.048, 0.095), bootMat);
      gunOptic.position.set(-0.08, -0.072, 0.42);
      rightArm.add(gunOptic);
    }

    if (magMod === 'fast_drum') {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.065, 12), vestMat);
      drum.rotation.x = Math.PI / 2;
      drum.position.set(-0.08, -0.24, 0.48);
      rightArm.add(drum);
    } else {
      const magH = magMod === 'ext_mag' ? 0.21 : 0.15;
      const gunMag = new THREE.Mesh(new THREE.BoxGeometry(0.036, magH, 0.056), vestMat);
      gunMag.position.set(-0.08, -0.22 - (magH - 0.15) * 0.4, 0.48);
      gunMag.rotation.x = 0.2;
      rightArm.add(gunMag);
    }

    muzzlePoint.position.set(-0.08, -0.125, 0.66 + barrelLen * 0.9);
  }

  rightArm.add(muzzlePoint);

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 6, 6),
    new THREE.MeshBasicMaterial({
      color: 0xffc04d,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
    }),
  );
  muzzleFlash.position.copy(muzzlePoint.position);
  muzzleFlash.visible = false;
  rightArm.add(muzzleFlash);

  torsoGroup.add(rightArm);

  let nameplateSprite: THREE.Sprite | null = null;
  if (nameplate) {
    nameplateSprite = createNameplateSprite(nameplate, team);
    root.add(nameplateSprite);
  }

  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  const headHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.38), hitboxMat);
  headHitbox.position.set(0, 1.66, 0);
  headHitbox.userData = { ...hitboxUserData, zone: 'head' };
  root.add(headHitbox);

  const bodyHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.4, 0.48), hitboxMat);
  bodyHitbox.position.set(0, 0.78, 0);
  bodyHitbox.userData = { ...hitboxUserData, zone: 'body' };
  root.add(bodyHitbox);

  return {
    root,
    torsoGroup,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    muzzlePoint,
    muzzleFlash,
    headHitbox,
    bodyHitbox,
    nameplateSprite,
  };
}

export function createBotAgent(
  index: number,
  team: 'alpha' | 'bravo' | 'rogue',
  spawnPos: THREE.Vector3,
  textures?: TacticalTextures,
): BotAgent {
  const id = `bot_${index}`;
  const rig = buildOperatorRigMesh({
    hitboxUserData: { botId: id },
    team,
    textures,
  });
  rig.root.position.copy(spawnPos);

  return {
    id,
    name: BOT_CALLSIGNS[index % BOT_CALLSIGNS.length],
    team,
    root: rig.root,
    torsoGroup: rig.torsoGroup,
    headGroup: rig.headGroup,
    leftLeg: rig.leftLeg,
    rightLeg: rig.rightLeg,
    rightArm: rig.rightArm,
    muzzlePoint: rig.muzzlePoint,
    muzzleFlash: rig.muzzleFlash,
    headHitbox: rig.headHitbox,
    bodyHitbox: rig.bodyHitbox,
    position: spawnPos.clone(),
    velocity: new THREE.Vector3(),
    yaw: Math.random() * Math.PI * 2,
    health: 100,
    maxHealth: 100,
    alive: true,
    respawnTimer: 0,
    kills: 0,
    deaths: 0,
    assists: 0,
    score: 0,
    state: 'patrol',
    waypoint: spawnPos.clone(),
    waypointTimer: 0,
    fireCooldown: 0,
    burstRemaining: 0,
    burstPause: 0,
    magAmmo: 30,
    reloadTimer: 0,
    strafeDir: Math.random() > 0.5 ? 1 : -1,
    strafeTimer: 1.2 + Math.random() * 1.5,
    reactionTimer: 0.25,
    flashTimer: 0,
    firingIndicatorTimer: 0,
    stridePhase: Math.random() * Math.PI * 2,
    lastHitBy: null,
  };
}
