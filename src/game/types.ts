export type WeaponId = 'rifle' | 'smg' | 'pistol' | 'rocket';

export type Difficulty = 'recruit' | 'tactical' | 'veteran';

export type GameMode = 'tdm' | 'ffa';

export type MatchPhase = 'menu' | 'playing' | 'paused' | 'gameover';

export type SkinThemeId = 'standard' | 'forest' | 'desert' | 'snow' | 'carbon' | 'lava';

export type MapId = 'meridian' | 'frostbite' | 'foundry';

export interface MapInfo {
  id: MapId;
  name: string;
  biome: string;
  sizeLabel: string;
  summary: string;
  accentHex: string;
  skyTopHex: string;
  skyHorizonHex: string;
}

export const MAP_CATALOG: MapInfo[] = [
  {
    id: 'meridian',
    name: 'Outpost Meridian',
    biome: 'Arid Compound',
    sizeLabel: '120m × 120m',
    summary: 'Sun-scorched military depot with two-story command bunker, wide steel hangar lanes, overpass bridge, and vehicle flank roads.',
    accentHex: '#f59e0b',
    skyTopHex: '#3f6fa3',
    skyHorizonHex: '#cfd9e3',
  },
  {
    id: 'frostbite',
    name: 'Frostbite Relay',
    biome: 'Alpine Glacier',
    sizeLabel: '120m × 120m',
    summary: 'Snowbound radar & cryo relay station featuring icy bridge deck, fortified research domes, frozen helipad, and pine ridgelines.',
    accentHex: '#38bdf8',
    skyTopHex: '#2f5885',
    skyHorizonHex: '#d7e7f5',
  },
  {
    id: 'foundry',
    name: 'Obsidian Foundry',
    biome: 'Volcanic Forge',
    sizeLabel: '120m × 120m',
    summary: 'Dusk heavy steelworks spanning glowing magma channels, elevated smelter walkways, basalt bunkers, and armored freight yards.',
    accentHex: '#f97316',
    skyTopHex: '#23161f',
    skyHorizonHex: '#6c382c',
  },
];

export interface MinimapStructure {
  x: number;
  z: number;
  w: number;
  d: number;
  color: string;
}

export type GunCatalogId =
  | 'scrap_carbine'
  | 'rust_pistol'
  | 'mp7x'
  | 'm4a1'
  | 'm92_tac'
  | 'scar_h'
  | 'rail_carbine'
  | 'tv_rocket';

export type OpticModId = 'iron_basic' | 'holo_sight' | 'thermal_optic';
export type BarrelModId = 'std_barrel' | 'heavy_barrel' | 'comp_barrel';
export type MagModId = 'std_mag' | 'ext_mag' | 'fast_drum';
export type CarId = 'buggy_rust' | 'interceptor_4x4' | 'titan_apc';
export type ArmorId = 'cloth_vest' | 'kevlar_rig' | 'exo_plate';
export type BootsId = 'worn_boots' | 'tactical_greaves' | 'servo_boots';

export interface EquippedLoadout {
  primaryGun: GunCatalogId;
  sidearmGun: GunCatalogId;
  opticMod: OpticModId;
  barrelMod: BarrelModId;
  magMod: MagModId;
  car: CarId;
  armor: ArmorId;
  boots: BootsId;
  skinTheme: SkinThemeId;
}

export interface OperatorProfile {
  uid: string;
  callsign: string;
  wins: number;
  level: number;
  xp: number;
  totalKills: number;
  totalHeadshots: number;
  bestStreak: number;
  allUnlocked: boolean;
  signUpCodeAsked: boolean;
  level2CodeAsked: boolean;
  unlockedItems: string[];
  equipped: EquippedLoadout;
}

export interface WeaponSpec {
  id: WeaponId;
  catalogId?: GunCatalogId;
  slot: 1 | 2 | 3 | 4;
  name: string;
  shortName: string;
  caliber: string;
  fireMode: 'AUTO' | 'SEMI';
  rpm: number;
  damage: number;
  headshotMultiplier: number;
  magSize: number;
  reserveMax: number;
  reloadTime: number;
  hipSpread: number;
  adsSpread: number;
  adsFov: number;
  recoilPitch: number;
  recoilYaw: number;
  range: number;
  tracerColor?: number;
}

export interface EffectiveCombatLoadout {
  primarySpec: WeaponSpec;
  smgSpec: WeaponSpec;
  sidearmSpec: WeaponSpec;
  rocketSpec: WeaponSpec;
  rocketUnlocked: boolean;
  maxHealth: number;
  maxArmor: number;
  damageReduction: number;
  moveSpeedMultiplier: number;
  jumpMultiplier: number;
  staminaMultiplier: number;
  carId: CarId;
  carName: string;
  carMaxSpeed: number;
  carAccel: number;
  carMaxArmor: number;
  skinTheme: SkinThemeId;
}

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  rifle: {
    id: 'rifle',
    slot: 1,
    name: 'M4A1 Tactical Carbine',
    shortName: 'M4A1 CARBINE',
    caliber: '5.56x45mm NATO',
    fireMode: 'AUTO',
    rpm: 680,
    damage: 27,
    headshotMultiplier: 2.2,
    magSize: 30,
    reserveMax: 150,
    reloadTime: 1.75,
    hipSpread: 0.026,
    adsSpread: 0.0035,
    adsFov: 52,
    recoilPitch: 0.021,
    recoilYaw: 0.008,
    range: 140,
  },
  smg: {
    id: 'smg',
    slot: 2,
    name: 'MP7-X Suppressed SMG',
    shortName: 'MP7-X SMG',
    caliber: '4.6x30mm HK',
    fireMode: 'AUTO',
    rpm: 920,
    damage: 19,
    headshotMultiplier: 2.0,
    magSize: 40,
    reserveMax: 200,
    reloadTime: 1.5,
    hipSpread: 0.02,
    adsSpread: 0.006,
    adsFov: 58,
    recoilPitch: 0.014,
    recoilYaw: 0.011,
    range: 95,
  },
  pistol: {
    id: 'pistol',
    slot: 3,
    name: 'M92 Tactical Sidearm',
    shortName: 'M92 PISTOL',
    caliber: '9x19mm Parabellum',
    fireMode: 'SEMI',
    rpm: 400,
    damage: 34,
    headshotMultiplier: 2.35,
    magSize: 15,
    reserveMax: 75,
    reloadTime: 1.25,
    hipSpread: 0.015,
    adsSpread: 0.002,
    adsFov: 64,
    recoilPitch: 0.028,
    recoilYaw: 0.006,
    range: 110,
  },
  rocket: {
    id: 'rocket',
    catalogId: 'tv_rocket',
    slot: 4,
    name: 'Predator TV-Guided Launcher',
    shortName: 'TV-ROCKET',
    caliber: '84mm Guided HE',
    fireMode: 'SEMI',
    rpm: 30,
    damage: 145,
    headshotMultiplier: 1.0,
    magSize: 1,
    reserveMax: 4,
    reloadTime: 2.3,
    hipSpread: 0.002,
    adsSpread: 0.001,
    adsFov: 56,
    recoilPitch: 0.04,
    recoilYaw: 0.006,
    range: 160,
    tracerColor: 0xff7a1a,
  },
};

export interface MatchConfig {
  mapId: MapId;
  mode: GameMode;
  difficulty: Difficulty;
  botCount: number;
  killTarget: number;
  sensitivity: number;
  muted: boolean;
}

export interface KillFeedEntry {
  id: number;
  killer: string;
  killerTeam: 'alpha' | 'bravo' | 'rogue';
  victim: string;
  victimTeam: 'alpha' | 'bravo' | 'rogue';
  weapon: string;
  headshot: boolean;
  timestamp: number;
}

export interface CombatantStat {
  id: string;
  name: string;
  team: 'alpha' | 'bravo' | 'rogue';
  isPlayer: boolean;
  kills: number;
  deaths: number;
  assists: number;
  score: number;
  alive: boolean;
}

export interface RadarBlip {
  id: string;
  x: number;
  z: number;
  team: 'alpha' | 'bravo' | 'rogue';
  firing: boolean;
}

export interface FloatingHitMarker {
  id: number;
  x: number;
  y: number;
  damage: number;
  headshot: boolean;
  age: number;
}

export interface HudSnapshot {
  phase: MatchPhase;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  stamina: number;
  isSprinting: boolean;
  isCrouching: boolean;
  isAds: boolean;
  isReloading: boolean;
  reloadProgress: number;
  activeWeapon: WeaponId;
  activeWeaponName: string;
  activeWeaponCaliber: string;
  activeWeaponFireMode: 'AUTO' | 'SEMI';
  weapons: Record<WeaponId, { mag: number; reserve: number }>;
  crosshairSpread: number;
  hitmarkerKind: 'none' | 'body' | 'head' | 'kill';
  damageFlash: number;
  damageAngleRad: number | null;
  playerPos: { x: number; z: number; yaw: number };
  playerTeam: 'alpha' | 'bravo' | 'rogue';
  radarBlips: RadarBlip[];
  alphaScore: number;
  bravoScore: number;
  killTarget: number;
  matchTimeRemaining: number;
  respawnTimer: number;
  killFeed: KillFeedEntry[];
  scoreboard: CombatantStat[];
  floatingHits: FloatingHitMarker[];
  pointerLocked: boolean;
  bannerMessage: string | null;
  winnerText: string | null;
  // Vehicle HUD fields
  inVehicle: boolean;
  nearVehicle: boolean;
  vehicleName: string;
  vehicleSpeedKmh: number;
  vehicleArmor: number;
  vehicleMaxArmor: number;
  // Map & Minimap metadata
  mapId: MapId;
  arenaHalfSize: number;
  minimapStructures: MinimapStructure[];
  // Controllable Rocket HUD fields
  rocketUnlocked: boolean;
  guidingRocket: boolean;
  rocketFuelPct: number;
  rocketSpeedKmh: number;
}

export interface CareerStats {
  matchesPlayed: number;
  matchesWon: number;
  totalKills: number;
  totalHeadshots: number;
  bestStreak: number;
}
