import {
  WEAPON_SPECS,
  type ArmorId,
  type BarrelModId,
  type BootsId,
  type CarId,
  type EffectiveCombatLoadout,
  type EquippedLoadout,
  type GunCatalogId,
  type MagModId,
  type OpticModId,
  type SkinThemeId,
  type WeaponSpec,
} from './types';

export type ArmoryCategory =
  | 'guns'
  | 'mods'
  | 'cars'
  | 'equipment'
  | 'skins';

export type RarityTier = 'Starter' | 'Standard' | 'Tactical' | 'Elite' | 'Mythic';

export interface GunItem {
  id: GunCatalogId;
  slotType: 'primary' | 'sidearm' | 'heavy';
  viewmodelKind: 'rifle' | 'smg' | 'pistol' | 'rocket';
  name: string;
  shortName: string;
  caliber: string;
  rarity: RarityTier;
  costXp: number;
  description: string;
  spec: WeaponSpec;
}

export interface ModItem {
  id: OpticModId | BarrelModId | MagModId;
  modSlot: 'opticMod' | 'barrelMod' | 'magMod';
  name: string;
  rarity: RarityTier;
  costXp: number;
  statSummary: string;
  spreadMultiplier: number;
  damageMultiplier: number;
  recoilMultiplier: number;
  magMultiplier: number;
  reloadMultiplier: number;
  headshotBonus: number;
}

export interface CarItem {
  id: CarId;
  name: string;
  rarity: RarityTier;
  costXp: number;
  maxSpeed: number;
  accel: number;
  maxArmor: number;
  description: string;
}

export interface EquipmentItem {
  id: ArmorId | BootsId;
  equipSlot: 'armor' | 'boots';
  name: string;
  rarity: RarityTier;
  costXp: number;
  statSummary: string;
  bonusHp: number;
  bonusArmor: number;
  damageReduction: number;
  speedMultiplier: number;
  jumpMultiplier: number;
  staminaMultiplier: number;
}

export interface SkinItem {
  id: SkinThemeId;
  name: string;
  rarity: RarityTier;
  costXp: number;
  description: string;
  swatchColors: [string, string, string];
}

export const STARTER_UNLOCKED_ITEMS: string[] = [
  'scrap_carbine',
  'rust_pistol',
  'iron_basic',
  'std_barrel',
  'std_mag',
  'buggy_rust',
  'cloth_vest',
  'worn_boots',
  'standard',
];

export const DEFAULT_EQUIPPED_LOADOUT: EquippedLoadout = {
  primaryGun: 'scrap_carbine',
  sidearmGun: 'rust_pistol',
  opticMod: 'iron_basic',
  barrelMod: 'std_barrel',
  magMod: 'std_mag',
  car: 'buggy_rust',
  armor: 'cloth_vest',
  boots: 'worn_boots',
  skinTheme: 'standard',
};

export const GUN_CATALOG: GunItem[] = [
  {
    id: 'scrap_carbine',
    slotType: 'primary',
    viewmodelKind: 'rifle',
    name: 'Scrapyard Carbine',
    shortName: 'SCRAP CARBINE',
    caliber: '5.45mm Surplus',
    rarity: 'Starter',
    costXp: 0,
    description: 'Low-grade field rifle. High recoil and loose spread, free for new recruits.',
    spec: {
      ...WEAPON_SPECS.rifle,
      catalogId: 'scrap_carbine',
      name: 'Scrapyard Carbine',
      shortName: 'SCRAP CARBINE',
      caliber: '5.45mm Surplus',
      rpm: 560,
      damage: 19,
      headshotMultiplier: 1.85,
      magSize: 22,
      reserveMax: 110,
      reloadTime: 2.15,
      hipSpread: 0.036,
      adsSpread: 0.0085,
      recoilPitch: 0.028,
      recoilYaw: 0.013,
    },
  },
  {
    id: 'mp7x',
    slotType: 'primary',
    viewmodelKind: 'smg',
    name: 'MP7-X Suppressed SMG',
    shortName: 'MP7-X SMG',
    caliber: '4.6x30mm HK',
    rarity: 'Standard',
    costXp: 20,
    description: 'Rapid-fire close-quarters submachine gun with low recoil.',
    spec: {
      ...WEAPON_SPECS.smg,
      catalogId: 'mp7x',
      slot: 1,
    },
  },
  {
    id: 'm4a1',
    slotType: 'primary',
    viewmodelKind: 'rifle',
    name: 'M4A1 Tactical Carbine',
    shortName: 'M4A1 CARBINE',
    caliber: '5.56x45mm NATO',
    rarity: 'Tactical',
    costXp: 40,
    description: 'Balanced special-forces rifle with crisp holographic ADS control.',
    spec: {
      ...WEAPON_SPECS.rifle,
      catalogId: 'm4a1',
    },
  },
  {
    id: 'scar_h',
    slotType: 'primary',
    viewmodelKind: 'rifle',
    name: 'SCAR-H Heavy Battle Rifle',
    shortName: 'SCAR-H HEAVY',
    caliber: '7.62x51mm NATO',
    rarity: 'Elite',
    costXp: 100,
    description: 'High-caliber elite battle rifle engineered for devastating stopping power.',
    spec: {
      ...WEAPON_SPECS.rifle,
      catalogId: 'scar_h',
      name: 'SCAR-H Heavy Battle Rifle',
      shortName: 'SCAR-H HEAVY',
      caliber: '7.62x51mm NATO',
      rpm: 590,
      damage: 38,
      headshotMultiplier: 2.35,
      magSize: 26,
      reserveMax: 156,
      reloadTime: 1.65,
      hipSpread: 0.022,
      adsSpread: 0.0024,
      recoilPitch: 0.023,
      recoilYaw: 0.007,
      tracerColor: 0xff9e3d,
    },
  },
  {
    id: 'rail_carbine',
    slotType: 'primary',
    viewmodelKind: 'rifle',
    name: 'VX-90 Gauss Rail Rifle',
    shortName: 'VX-90 RAILGUN',
    caliber: '8mm Hyper-Velocity',
    rarity: 'Mythic',
    costXp: 120,
    description: 'Experimental electromagnetic rifle firing pin-point plasma-tipped slugs.',
    spec: {
      ...WEAPON_SPECS.rifle,
      catalogId: 'rail_carbine',
      name: 'VX-90 Gauss Rail Rifle',
      shortName: 'VX-90 RAILGUN',
      caliber: '8mm Hyper-Velocity',
      rpm: 620,
      damage: 46,
      headshotMultiplier: 2.5,
      magSize: 32,
      reserveMax: 192,
      reloadTime: 1.45,
      hipSpread: 0.014,
      adsSpread: 0.001,
      recoilPitch: 0.015,
      recoilYaw: 0.004,
      tracerColor: 0x38bdf8,
    },
  },
  {
    id: 'rust_pistol',
    slotType: 'sidearm',
    viewmodelKind: 'pistol',
    name: 'Rust-9 Sidearm',
    shortName: 'RUST-9 PISTOL',
    caliber: '9mm Surplus',
    rarity: 'Starter',
    costXp: 0,
    description: 'Weathered semi-auto backup pistol. Reliable enough for starters.',
    spec: {
      ...WEAPON_SPECS.pistol,
      catalogId: 'rust_pistol',
      name: 'Rust-9 Sidearm',
      shortName: 'RUST-9 PISTOL',
      caliber: '9mm Surplus',
      rpm: 310,
      damage: 22,
      headshotMultiplier: 1.9,
      magSize: 10,
      reserveMax: 50,
      reloadTime: 1.55,
      hipSpread: 0.024,
      adsSpread: 0.0055,
    },
  },
  {
    id: 'm92_tac',
    slotType: 'sidearm',
    viewmodelKind: 'pistol',
    name: 'M92 Custom Match Pistol',
    shortName: 'M92 MATCH',
    caliber: '9x19mm Match',
    rarity: 'Tactical',
    costXp: 30,
    description: 'Precision-tuned tactical sidearm with tritium sights and crisp trigger.',
    spec: {
      ...WEAPON_SPECS.pistol,
      catalogId: 'm92_tac',
    },
  },
  {
    id: 'tv_rocket',
    slotType: 'heavy',
    viewmodelKind: 'rocket',
    name: 'Predator TV-Guided Rocket',
    shortName: 'TV-ROCKET',
    caliber: '84mm Guided Warhead',
    rarity: 'Mythic',
    costXp: 90,
    description: 'Shoulder-fired guided missile (Slot 4). Steer in mid-air with your mouse and detonate on target.',
    spec: {
      ...WEAPON_SPECS.rocket,
      catalogId: 'tv_rocket',
    },
  },
];

export const MOD_CATALOG: ModItem[] = [
  {
    id: 'iron_basic',
    modSlot: 'opticMod',
    name: 'Standard Iron Sight',
    rarity: 'Starter',
    costXp: 0,
    statSummary: 'Base optic alignment',
    spreadMultiplier: 1,
    damageMultiplier: 1,
    recoilMultiplier: 1,
    magMultiplier: 1,
    reloadMultiplier: 1,
    headshotBonus: 0,
  },
  {
    id: 'holo_sight',
    modSlot: 'opticMod',
    name: 'EOTech Holo Optic',
    rarity: 'Standard',
    costXp: 15,
    statSummary: '-25% Aim Spread',
    spreadMultiplier: 0.75,
    damageMultiplier: 1,
    recoilMultiplier: 1,
    magMultiplier: 1,
    reloadMultiplier: 1,
    headshotBonus: 0,
  },
  {
    id: 'thermal_optic',
    modSlot: 'opticMod',
    name: 'Apex Ballistic Optic',
    rarity: 'Elite',
    costXp: 50,
    statSummary: '-45% Spread · +15% Headshot',
    spreadMultiplier: 0.55,
    damageMultiplier: 1,
    recoilMultiplier: 0.92,
    magMultiplier: 1,
    reloadMultiplier: 1,
    headshotBonus: 0.15,
  },
  {
    id: 'std_barrel',
    modSlot: 'barrelMod',
    name: 'Factory Barrel',
    rarity: 'Starter',
    costXp: 0,
    statSummary: 'Standard velocity',
    spreadMultiplier: 1,
    damageMultiplier: 1,
    recoilMultiplier: 1,
    magMultiplier: 1,
    reloadMultiplier: 1,
    headshotBonus: 0,
  },
  {
    id: 'heavy_barrel',
    modSlot: 'barrelMod',
    name: 'Fluted Heavy Barrel',
    rarity: 'Standard',
    costXp: 20,
    statSummary: '+15% Bullet Damage',
    spreadMultiplier: 0.95,
    damageMultiplier: 1.15,
    recoilMultiplier: 1,
    magMultiplier: 1,
    reloadMultiplier: 1,
    headshotBonus: 0,
  },
  {
    id: 'comp_barrel',
    modSlot: 'barrelMod',
    name: 'Titanium Compensator',
    rarity: 'Tactical',
    costXp: 40,
    statSummary: '+20% Damage · -25% Recoil',
    spreadMultiplier: 0.9,
    damageMultiplier: 1.2,
    recoilMultiplier: 0.75,
    magMultiplier: 1,
    reloadMultiplier: 1,
    headshotBonus: 0,
  },
  {
    id: 'std_mag',
    modSlot: 'magMod',
    name: 'Standard Magazine',
    rarity: 'Starter',
    costXp: 0,
    statSummary: 'Base ammo capacity',
    spreadMultiplier: 1,
    damageMultiplier: 1,
    recoilMultiplier: 1,
    magMultiplier: 1,
    reloadMultiplier: 1,
    headshotBonus: 0,
  },
  {
    id: 'ext_mag',
    modSlot: 'magMod',
    name: 'Extended Polymer Mag',
    rarity: 'Standard',
    costXp: 15,
    statSummary: '+35% Magazine Size',
    spreadMultiplier: 1,
    damageMultiplier: 1,
    recoilMultiplier: 1,
    magMultiplier: 1.35,
    reloadMultiplier: 1,
    headshotBonus: 0,
  },
  {
    id: 'fast_drum',
    modSlot: 'magMod',
    name: 'Quick-Lock Tactical Drum',
    rarity: 'Elite',
    costXp: 45,
    statSummary: '+60% Mag · +25% Reload Speed',
    spreadMultiplier: 1,
    damageMultiplier: 1,
    recoilMultiplier: 1,
    magMultiplier: 1.6,
    reloadMultiplier: 0.75,
    headshotBonus: 0,
  },
];

export const CAR_CATALOG: CarItem[] = [
  {
    id: 'buggy_rust',
    name: 'Sandrunner Buggy',
    rarity: 'Starter',
    costXp: 0,
    maxSpeed: 13.5,
    accel: 18,
    maxArmor: 120,
    description: 'Light open-cage scout buggy. Basic speed and low hull armor.',
  },
  {
    id: 'interceptor_4x4',
    name: 'Interceptor 4x4',
    rarity: 'Tactical',
    costXp: 40,
    maxSpeed: 18.2,
    accel: 25,
    maxArmor: 220,
    description: 'High-torque tactical truck with reinforced bullbar and turbo boost.',
  },
  {
    id: 'titan_apc',
    name: 'Titan Armored APC',
    rarity: 'Elite',
    costXp: 100,
    maxSpeed: 16.4,
    accel: 22,
    maxArmor: 380,
    description: 'Heavy armored combat vehicle with sloped steel plating and lethal ramming.',
  },
];

export const EQUIPMENT_CATALOG: EquipmentItem[] = [
  {
    id: 'cloth_vest',
    equipSlot: 'armor',
    name: 'Field Utility Jacket',
    rarity: 'Starter',
    costXp: 0,
    statSummary: '100 HP · 35 Armor',
    bonusHp: 0,
    bonusArmor: -15,
    damageReduction: 0,
    speedMultiplier: 1,
    jumpMultiplier: 1,
    staminaMultiplier: 1,
  },
  {
    id: 'kevlar_rig',
    equipSlot: 'armor',
    name: 'Spectre Kevlar Carrier',
    rarity: 'Standard',
    costXp: 20,
    statSummary: '+15 Max HP · +50 Armor',
    bonusHp: 15,
    bonusArmor: 25,
    damageReduction: 0.06,
    speedMultiplier: 1,
    jumpMultiplier: 1,
    staminaMultiplier: 1,
  },
  {
    id: 'exo_plate',
    equipSlot: 'armor',
    name: 'Juggernaut Exo-Plate',
    rarity: 'Elite',
    costXp: 80,
    statSummary: '+40 HP · +100 Armor · -14% Dmg',
    bonusHp: 40,
    bonusArmor: 75,
    damageReduction: 0.14,
    speedMultiplier: 1,
    jumpMultiplier: 1,
    staminaMultiplier: 1,
  },
  {
    id: 'worn_boots',
    equipSlot: 'boots',
    name: 'Surplus Combat Boots',
    rarity: 'Starter',
    costXp: 0,
    statSummary: 'Standard sprint speed',
    bonusHp: 0,
    bonusArmor: 0,
    damageReduction: 0,
    speedMultiplier: 1,
    jumpMultiplier: 1,
    staminaMultiplier: 1,
  },
  {
    id: 'tactical_greaves',
    equipSlot: 'boots',
    name: 'Sprint-Tec Greaves',
    rarity: 'Tactical',
    costXp: 25,
    statSummary: '+14% Move Speed · +30% Stamina',
    bonusHp: 0,
    bonusArmor: 0,
    damageReduction: 0,
    speedMultiplier: 1.14,
    jumpMultiplier: 1.05,
    staminaMultiplier: 1.3,
  },
  {
    id: 'servo_boots',
    equipSlot: 'boots',
    name: 'Apex Kinetic Exoboots',
    rarity: 'Elite',
    costXp: 70,
    statSummary: '+25% Move Speed · +18% Jump',
    bonusHp: 0,
    bonusArmor: 0,
    damageReduction: 0,
    speedMultiplier: 1.25,
    jumpMultiplier: 1.18,
    staminaMultiplier: 1.5,
  },
];

export const SKIN_CATALOG: SkinItem[] = [
  {
    id: 'standard',
    name: 'Standard Issue',
    rarity: 'Starter',
    costXp: 0,
    description: 'Factory matte charcoal and dark gunmetal finish.',
    swatchColors: ['#2a2f38', '#4b5563', '#9ca3af'],
  },
  {
    id: 'forest',
    name: 'Forest Woodland',
    rarity: 'Standard',
    costXp: 10,
    description: 'Layered moss, pine, and bark tactical woodland camo.',
    swatchColors: ['#2d4227', '#4a6b3b', '#5a4632'],
  },
  {
    id: 'desert',
    name: 'Desert Storm',
    rarity: 'Standard',
    costXp: 15,
    description: 'Arid sandstone and coyote-tan digital tactical pattern.',
    swatchColors: ['#9a7e56', '#c2a678', '#5e4c36'],
  },
  {
    id: 'snow',
    name: 'Arctic Snow',
    rarity: 'Tactical',
    costXp: 25,
    description: 'Glacial frosted white with ice-cyan anodized trim.',
    swatchColors: ['#e2e8f0', '#94a3b8', '#38bdf8'],
  },
  {
    id: 'carbon',
    name: 'Stealth Carbon',
    rarity: 'Tactical',
    costXp: 40,
    description: 'Woven carbon fiber finish with tactical amber highlights.',
    swatchColors: ['#14161a', '#272b33', '#f59e0b'],
  },
  {
    id: 'lava',
    name: 'Molten Lava',
    rarity: 'Mythic',
    costXp: 100,
    description: 'Obsidian volcanic plating veined with glowing magma fissures.',
    swatchColors: ['#191414', '#ea580c', '#fbbf24'],
  },
];

export const ALL_CATALOG_ITEM_IDS: string[] = [
  ...GUN_CATALOG.map((g) => g.id),
  ...MOD_CATALOG.map((m) => m.id),
  ...CAR_CATALOG.map((c) => c.id),
  ...EQUIPMENT_CATALOG.map((e) => e.id),
  ...SKIN_CATALOG.map((s) => s.id),
];

function applyModsToWeapon(
  base: WeaponSpec,
  optic: ModItem,
  barrel: ModItem,
  mag: ModItem,
): WeaponSpec {
  const magSize = Math.max(6, Math.round(base.magSize * mag.magMultiplier));
  const reserveMax = magSize * 5;
  return {
    ...base,
    damage: Math.round(base.damage * barrel.damageMultiplier),
    headshotMultiplier: Number((base.headshotMultiplier + optic.headshotBonus).toFixed(2)),
    magSize,
    reserveMax,
    reloadTime: Number((base.reloadTime * mag.reloadMultiplier).toFixed(2)),
    hipSpread: base.hipSpread * optic.spreadMultiplier,
    adsSpread: base.adsSpread * optic.spreadMultiplier,
    recoilPitch: base.recoilPitch * barrel.recoilMultiplier,
    recoilYaw: base.recoilYaw * barrel.recoilMultiplier,
  };
}

export function computeEffectiveLoadout(
  equipped: EquippedLoadout,
  unlockedItems: string[] = [],
  allUnlocked = false,
): EffectiveCombatLoadout {
  const primaryItem =
    GUN_CATALOG.find((g) => g.id === equipped.primaryGun && g.slotType === 'primary') ??
    GUN_CATALOG[0];
  const sidearmItem =
    GUN_CATALOG.find((g) => g.id === equipped.sidearmGun && g.slotType === 'sidearm') ??
    GUN_CATALOG.find((g) => g.id === 'rust_pistol')!;
  const smgItem = GUN_CATALOG.find((g) => g.id === 'mp7x')!;
  const rocketItem = GUN_CATALOG.find((g) => g.id === 'tv_rocket')!;

  const optic = MOD_CATALOG.find((m) => m.id === equipped.opticMod) ?? MOD_CATALOG[0];
  const barrel = MOD_CATALOG.find((m) => m.id === equipped.barrelMod) ?? MOD_CATALOG[3];
  const mag = MOD_CATALOG.find((m) => m.id === equipped.magMod) ?? MOD_CATALOG[6];

  const car = CAR_CATALOG.find((c) => c.id === equipped.car) ?? CAR_CATALOG[0];
  const armor = EQUIPMENT_CATALOG.find((e) => e.id === equipped.armor) ?? EQUIPMENT_CATALOG[0];
  const boots = EQUIPMENT_CATALOG.find((e) => e.id === equipped.boots) ?? EQUIPMENT_CATALOG[3];

  const primarySpec = applyModsToWeapon(primaryItem.spec, optic, barrel, mag);
  primarySpec.slot = 1;
  primarySpec.id = 'rifle';

  const smgSpec = applyModsToWeapon(smgItem.spec, optic, barrel, mag);
  smgSpec.slot = 2;
  smgSpec.id = 'smg';

  const sidearmSpec = applyModsToWeapon(sidearmItem.spec, optic, barrel, mag);
  sidearmSpec.slot = 3;
  sidearmSpec.id = 'pistol';

  const rocketSpec: WeaponSpec = {
    ...rocketItem.spec,
    slot: 4,
    id: 'rocket',
    damage: Math.min(160, Math.round(rocketItem.spec.damage * barrel.damageMultiplier)),
    reloadTime: Number((rocketItem.spec.reloadTime * mag.reloadMultiplier).toFixed(2)),
  };

  const rocketUnlocked = allUnlocked || unlockedItems.includes('tv_rocket');

  return {
    primarySpec,
    smgSpec,
    sidearmSpec,
    rocketSpec,
    rocketUnlocked,
    maxHealth: 100 + armor.bonusHp,
    maxArmor: 50 + armor.bonusArmor,
    damageReduction: armor.damageReduction,
    moveSpeedMultiplier: boots.speedMultiplier,
    jumpMultiplier: boots.jumpMultiplier,
    staminaMultiplier: boots.staminaMultiplier,
    carId: car.id,
    carName: car.name,
    carMaxSpeed: car.maxSpeed,
    carAccel: car.accel,
    carMaxArmor: car.maxArmor,
    skinTheme: equipped.skinTheme ?? 'standard',
  };
}
