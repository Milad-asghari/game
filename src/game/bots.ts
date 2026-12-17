import * as THREE from 'three';

export interface BotAgent {
  id: string;
  name: string;
  team: 'alpha' | 'bravo' | 'rogue';
  root: THREE.Group;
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
  // AI state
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

export function createBotAgent(
  index: number,
  team: 'alpha' | 'bravo' | 'rogue',
  spawnPos: THREE.Vector3,
): BotAgent {
  const root = new THREE.Group();
  root.position.copy(spawnPos);

  const isAlly = team === 'alpha';
  const armorColor = isAlly ? 0x2c4159 : 0x3b3532;
  const trimColor = isAlly ? 0x38bdf8 : 0xef4444;

  const armorMat = new THREE.MeshStandardMaterial({
    color: armorColor,
    roughness: 0.62,
    metalness: 0.25,
  });
  const gearMat = new THREE.MeshStandardMaterial({
    color: 0x1e2126,
    roughness: 0.78,
    metalness: 0.12,
  });
  const gunMat = new THREE.MeshStandardMaterial({
    color: 0x242830,
    roughness: 0.3,
    metalness: 0.85,
  });
  const visorMat = new THREE.MeshBasicMaterial({
    color: trimColor,
  });

  // Ground contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 16),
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

  // Articulated Legs (bottom-center grounded at y=0)
  const makeLeg = (xOffset: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, 0.88, 0);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.44, 0.21), armorMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);

    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.24), gearMat);
    kneePad.position.set(0, -0.44, 0.02);
    leg.add(kneePad);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.4, 0.18), gearMat);
    shin.position.y = -0.66;
    shin.castShadow = true;
    leg.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.27), gearMat);
    boot.position.set(0, -0.83, 0.04);
    leg.add(boot);
    return leg;
  };

  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);
  root.add(leftLeg, rightLeg);

  // Armored Torso + Tactical Chest Rig + Radio Pack
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.28), armorMat);
  torso.position.y = 1.19;
  torso.castShadow = true;
  root.add(torso);

  const plateCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.34), gearMat);
  plateCarrier.position.y = 1.21;
  root.add(plateCarrier);

  // Magazine pouches across chest
  for (const px of [-0.12, 0, 0.12]) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.06), armorMat);
    pouch.position.set(px, 1.11, 0.19);
    root.add(pouch);
  }

  // Radio pack on back
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.14), gearMat);
  pack.position.set(0, 1.24, -0.2);
  root.add(pack);

  // Shoulder Pauldrons
  for (const sx of [-0.31, 0.31]) {
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.18, 0.22), armorMat);
    pauldron.position.set(sx, 1.42, 0);
    root.add(pauldron);
  }

  // Team IFF Strip on shoulders/chest
  const iffStrip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.36), visorMat);
  iffStrip.position.set(0, 1.38, 0);
  root.add(iffStrip);

  // Articulated Head + Tactical Helmet + Glowing Visor
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.64, 0);
  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.28, 0.31), armorMat);
  helmet.castShadow = true;
  headGroup.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, 0.05), visorMat);
  visor.position.set(0, 0.01, 0.15);
  headGroup.add(visor);

  const earProL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.11), gearMat);
  earProL.position.set(-0.16, -0.02, 0);
  headGroup.add(earProL);
  const earProR = earProL.clone();
  earProR.position.x = 0.16;
  headGroup.add(earProR);

  root.add(headGroup);

  // Left support arm
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.14), armorMat);
  leftArm.position.set(-0.26, 1.22, 0.24);
  leftArm.rotation.x = -0.95;
  leftArm.rotation.z = -0.35;
  root.add(leftArm);

  // Right Gun Arm + Composite Carbine
  const rightArm = new THREE.Group();
  rightArm.position.set(0.28, 1.38, 0.04);

  const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.14), armorMat);
  rArmMesh.position.set(0, -0.14, 0.18);
  rArmMesh.rotation.x = -1.25;
  rightArm.add(rArmMesh);

  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.44), gunMat);
  gunBody.position.set(-0.08, -0.16, 0.45);
  rightArm.add(gunBody);

  const gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.3, 8), gunMat);
  gunBarrel.rotation.x = Math.PI / 2;
  gunBarrel.position.set(-0.08, -0.14, 0.78);
  rightArm.add(gunBarrel);

  const gunMag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.15, 0.06), gearMat);
  gunMag.position.set(-0.08, -0.26, 0.48);
  gunMag.rotation.x = 0.2;
  rightArm.add(gunMag);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(-0.08, -0.14, 0.95);
  rightArm.add(muzzlePoint);

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 6, 6),
    new THREE.MeshBasicMaterial({
      color: 0xffc04d,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    }),
  );
  muzzleFlash.position.copy(muzzlePoint.position);
  muzzleFlash.visible = false;
  rightArm.add(muzzleFlash);

  root.add(rightArm);

  // Invisible Raycast Hitboxes for crisp FPS hit detection (head vs body)
  const id = `bot_${index}`;
  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  const headHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.38), hitboxMat);
  headHitbox.position.set(0, 1.65, 0);
  headHitbox.userData = { botId: id, zone: 'head' };
  root.add(headHitbox);

  const bodyHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.38, 0.48), hitboxMat);
  bodyHitbox.position.set(0, 0.76, 0);
  bodyHitbox.userData = { botId: id, zone: 'body' };
  root.add(bodyHitbox);

  return {
    id,
    name: BOT_CALLSIGNS[index % BOT_CALLSIGNS.length],
    team,
    root,
    headGroup,
    leftLeg,
    rightLeg,
    rightArm,
    muzzlePoint,
    muzzleFlash,
    headHitbox,
    bodyHitbox,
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
