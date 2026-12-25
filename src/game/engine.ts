import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildTacticalArena, type ArenaData } from './arena';
import { SoundEngine } from './audio';
import { buildOperatorRigMesh, createBotAgent, type BotAgent, type OperatorRigVisual } from './bots';
import { EffectsManager } from './effects';
import type { PvpKillFeedEvent, PvpPlayerSummary, PvpPlayerTransform, PvpRoomSnapshot, PvpTeam } from './pvpTypes';
import { computeEffectiveLoadout, DEFAULT_EQUIPPED_LOADOUT } from './rpgCatalog';
import { createSkinMaterials, type SkinMaterialSet } from './skins';
import { createTacticalTextures, type TacticalTextures } from './textures';
import {
  type CarId,
  type CombatantStat,
  type EffectiveCombatLoadout,
  type EquippedLoadout,
  type FloatingHitMarker,
  type GunCatalogId,
  type HudSnapshot,
  type KillFeedEntry,
  type MapId,
  type MatchConfig,
  type MatchPhase,
  type RadarBlip,
  type SkinThemeId,
  type WeaponId,
  type WeaponSpec,
} from './types';
import { createVehicleRig, type VehicleRig } from './vehicles';
import {
  applyWeaponSkin,
  createGuidedMissileMesh,
  createWeaponViewmodels,
  type GuidedMissileVisual,
  type WeaponRig,
} from './weapons';

export type MenuViewMode = 'showcase' | 'flyover';
export type ShowcaseFocus = 'kit' | 'weapon' | 'gear' | 'vehicle';

export interface PvpEngineCallbacks {
  onPvpStateBroadcast?: (transform: PvpPlayerTransform) => void;
  onPvpFire?: (
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    tracerColor: number,
  ) => void;
  onPvpHit?: (targetId: string, damage: number, headshot: boolean, weapon: string) => void;
  onPvpRocketState?: (
    active: boolean,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
  ) => void;
  onPvpRocketExplode?: (x: number, y: number, z: number) => void;
}

interface RemotePlayerVisual {
  id: string;
  summary: PvpPlayerSummary;
  rig: OperatorRigVisual;
  skin: SkinMaterialSet | null;
  vehicleRig: VehicleRig | null;
  lastSkinTheme: SkinThemeId;
  lastTeam: PvpTeam;
  lastCarId: CarId;
  targetPos: THREE.Vector3;
  targetYaw: number;
  currentPos: THREE.Vector3;
  currentYaw: number;
  flashTimer: number;
  firingTimer: number;
  stridePhase: number;
  ramCooldown: number;
}

// Module-scope reusable math helpers (zero GC inside tick)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _vec3D = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

export class IronholdEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onMatchEnd: (playerWon: boolean, kills: number, headshots: number, bestStreak: number) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private viewmodelGroup: THREE.Group;
  private muzzleLight: THREE.PointLight;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private isSoftwareGl: boolean;

  private textures: TacticalTextures;
  private currentSkin: SkinMaterialSet | null = null;
  private arena: ArenaData;
  private weapons: Record<WeaponId, WeaponRig>;
  private vehicle: VehicleRig | null = null;
  private effects: EffectsManager;
  public audio: SoundEngine;

  // Hangar 3D Demo Showcase Stage
  private readonly showcaseStageY = 128;
  private menuViewMode: MenuViewMode = 'showcase';
  private showcaseFocus: ShowcaseFocus = 'kit';
  private showcaseYaw = 0.28;
  private showcasePitch = 0.14;
  private isDraggingShowcase = false;
  private showcaseLastX = 0;
  private showcaseLastY = 0;
  private showcaseGroup: THREE.Group;
  private showcaseTurntable: THREE.Group;
  private showcaseOperator: OperatorRigVisual | null = null;
  private showcaseVehicle: VehicleRig | null = null;
  private showcaseSkin: SkinMaterialSet | null = null;
  private showcaseRingMesh: THREE.Mesh | null = null;
  private showcaseEquipped: EquippedLoadout = { ...DEFAULT_EQUIPPED_LOADOUT };
  private showcasePreviewGun: GunCatalogId | null = null;
  private showcaseCamPos = new THREE.Vector3(0, 130.5, 7);
  private showcaseCamTarget = new THREE.Vector3(-1.1, 129.2, 0);

  private config: MatchConfig;
  private loadout: EffectiveCombatLoadout;
  private phase: MatchPhase = 'menu';

  // Loop management
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private hudEmitAccum = 0;
  private contextLost = false;

  // Player state
  private playerPos = new THREE.Vector3(0, 0, 50);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private playerPitch = 0;
  private onGround = true;
  private playerHealth = 100;
  private playerMaxHealth = 100;
  private playerArmor = 50;
  private playerMaxArmor = 50;
  private playerStamina = 100;
  private playerKills = 0;
  private playerDeaths = 0;
  private playerScore = 0;
  private playerHeadshots = 0;
  private currentStreak = 0;
  private bestStreak = 0;
  private playerRespawnTimer = 0;
  private inVehicle = false;
  private camChasePos = new THREE.Vector3();

  // Weapon state
  private activeWeapon: WeaponId = 'rifle';
  private weaponAmmo: Record<WeaponId, { mag: number; reserve: number }>;
  private fireCooldown = 0;
  private reloadTimer = 0;
  private isReloading = false;
  private triggerReleased = true;
  private recoilPitchOffset = 0;
  private recoilYawOffset = 0;
  private weaponKickZ = 0;
  private boltAnim = 0;
  private muzzleFlashTimer = 0;
  private adsAlpha = 0;
  private crouchAlpha = 0;
  private bobPhase = 0;
  private swayX = 0;
  private swayY = 0;
  private activeRocket: {
    visual: GuidedMissileVisual;
    pos: THREE.Vector3;
    yaw: number;
    pitch: number;
    speed: number;
    life: number;
    maxLife: number;
    smokeAccum: number;
    stateSyncAccum: number;
    detonated: boolean;
    detonateDelay: number;
  } | null = null;
  private remoteRockets = new Map<
    string,
    {
      visual: GuidedMissileVisual;
      targetPos: THREE.Vector3;
      targetYaw: number;
      targetPitch: number;
      smokeAccum: number;
    }
  >();

  // Combat feedback
  private hitmarkerKind: 'none' | 'body' | 'head' | 'kill' = 'none';
  private hitmarkerTimer = 0;
  private damageFlash = 0;
  private damageSourcePos: THREE.Vector3 | null = null;
  private bannerMessage: string | null = null;
  private bannerTimer = 0;
  private floatingHits: Array<FloatingHitMarker & { worldPos: THREE.Vector3 }> = [];
  private nextFloatingId = 1;

  // Match & Bots
  private bots: BotAgent[] = [];
  private botHitboxes: THREE.Object3D[] = [];
  private alphaScore = 0;
  private bravoScore = 0;
  private matchTimeRemaining = 300;
  private killFeed: KillFeedEntry[] = [];
  private nextKillId = 1;
  private winnerText: string | null = null;

  // PvP Multiplayer State
  private pvpActive = false;
  private pvpSelfId: string | null = null;
  private pvpSelfTeam: PvpTeam = 'alpha';
  private pvpRoom: PvpRoomSnapshot | null = null;
  private pvpWasAlive = true;
  private pvpStateAccum = 0;
  private pvpCallbacks: PvpEngineCallbacks = {};
  private remotePlayers = new Map<string, RemotePlayerVisual>();
  private remoteHitboxes: THREE.Object3D[] = [];

  // Input state
  private keys = new Set<string>();
  private mouseDownLeft = false;
  private mouseDownRight = false;
  private isDraggingLook = false;
  private pointerLocked = false;
  private raycaster = new THREE.Raycaster();

  constructor(
    container: HTMLElement,
    initialConfig: MatchConfig,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onMatchEnd: (playerWon: boolean, kills: number, headshots: number, bestStreak: number) => void,
    initialLoadout?: EffectiveCombatLoadout,
    pvpCallbacks?: PvpEngineCallbacks,
  ) {
    this.container = container;
    this.config = { ...initialConfig };
    this.loadout = initialLoadout ?? computeEffectiveLoadout(DEFAULT_EQUIPPED_LOADOUT);
    this.onHudUpdate = onHudUpdate;
    this.onMatchEnd = onMatchEnd;
    if (pvpCallbacks) {
      this.pvpCallbacks = pvpCallbacks;
    }
    this.audio = new SoundEngine();
    this.audio.setMuted(initialConfig.muted);

    this.playerMaxHealth = this.loadout.maxHealth;
    this.playerHealth = this.loadout.maxHealth;
    this.playerMaxArmor = this.loadout.maxArmor;
    this.playerArmor = this.loadout.maxArmor;

    this.weaponAmmo = {
      rifle: { mag: this.loadout.primarySpec.magSize, reserve: this.loadout.primarySpec.reserveMax },
      smg: { mag: this.loadout.smgSpec.magSize, reserve: this.loadout.smgSpec.reserveMax },
      pistol: { mag: this.loadout.sidearmSpec.magSize, reserve: this.loadout.sidearmSpec.reserveMax },
      rocket: { mag: this.loadout.rocketSpec.magSize, reserve: this.loadout.rocketSpec.reserveMax },
    };

    // 1. Software WebGL probe
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 3. Scene, Sky & Atmospheric Fog
    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x9cb2c9);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0x9cb2c9, 0.0115);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // 4. Camera + First-Person Viewmodel Rig
    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(75, aspect, 0.05, 480);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.viewmodelGroup = new THREE.Group();
    this.camera.add(this.viewmodelGroup);

    this.muzzleLight = new THREE.PointLight(0xffb84d, 0, 8, 2);
    this.muzzleLight.position.set(0.15, -0.05, -0.7);
    this.camera.add(this.muzzleLight);

    // 5. Three-Point Sun & Cool Sky Hemisphere Rig
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x5c5346, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.15);
    this.sunLight.position.set(48, 72, 36);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 210;
    const d = 68;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    const rimLight = new THREE.DirectionalLight(0x8bb6e8, 0.58);
    rimLight.position.set(-42, 30, -38);
    this.scene.add(rimLight);

    // 6. Textures, Arena, Weapons, Vehicle, Showcase Studio, Effects
    this.textures = createTacticalTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.arena = buildTacticalArena(this.textures, this.config.mapId);
    this.scene.add(this.arena.group);
    this.applyArenaAtmosphere();

    this.showcaseGroup = new THREE.Group();
    this.showcaseGroup.position.set(0, this.showcaseStageY, 0);
    this.showcaseTurntable = new THREE.Group();
    this.showcaseGroup.add(this.showcaseTurntable);
    this.scene.add(this.showcaseGroup);
    this.buildShowcaseStageEnvironment();

    this.weapons = createWeaponViewmodels(this.textures);
    for (const key of ['rifle', 'smg', 'pistol', 'rocket'] as WeaponId[]) {
      const rig = this.weapons[key];
      rig.root.visible = key === this.activeWeapon;
      this.viewmodelGroup.add(rig.root);
    }

    this.applyLoadoutVisuals();
    this.rebuildShowcaseEntities();

    this.effects = new EffectsManager(this.scene);

    // Spawn preview bots for flyover mode
    this.spawnMatchEntities();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private getSpecForSlot(slot: WeaponId): WeaponSpec {
    if (slot === 'rifle') return this.loadout.primarySpec;
    if (slot === 'smg') return this.loadout.smgSpec;
    if (slot === 'rocket') return this.loadout.rocketSpec;
    return this.loadout.sidearmSpec;
  }

  private applyArenaAtmosphere() {
    this.scene.background = new THREE.Color(this.arena.skyHorizonColor);
    this.scene.fog = new THREE.FogExp2(this.arena.fogColor, this.arena.fogDensity);
    this.hemiLight.color.setHex(this.arena.hemiSky);
    this.hemiLight.groundColor.setHex(this.arena.hemiGround);
    this.sunLight.color.setHex(this.arena.sunColor);
    this.sunLight.intensity = this.arena.sunIntensity;
  }

  private buildShowcaseStageEnvironment() {
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x16191f,
      map: this.textures.brushedMetal,
      roughness: 0.34,
      metalness: 0.84,
    });
    const innerPadMat = new THREE.MeshStandardMaterial({
      color: 0x20252e,
      map: this.textures.steelGrate,
      roughness: 0.44,
      metalness: 0.72,
    });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.4, 0.28, 48), padMat);
    base.position.y = -0.14;
    base.receiveShadow = true;
    this.showcaseGroup.add(base);

    const innerDisk = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 0.04, 48), innerPadMat);
    innerDisk.position.y = 0.02;
    innerDisk.receiveShadow = true;
    this.showcaseGroup.add(innerDisk);

    const ringGeo = new THREE.RingGeometry(5.62, 5.82, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    this.showcaseRingMesh = ring;
    this.showcaseGroup.add(ring);

    const keySpot = new THREE.PointLight(0xfff1dc, 18, 22, 1.5);
    keySpot.position.set(4.5, 6.2, 5.5);
    this.showcaseGroup.add(keySpot);

    const rimSpot = new THREE.PointLight(0x38bdf8, 12, 22, 1.5);
    rimSpot.position.set(-5.5, 4.5, -5.0);
    this.showcaseGroup.add(rimSpot);
  }

  private rebuildShowcaseEntities() {
    if (this.showcaseOperator) {
      this.disposeObjectSubtree(this.showcaseOperator.root);
      this.showcaseTurntable.remove(this.showcaseOperator.root);
      this.showcaseOperator = null;
    }
    if (this.showcaseVehicle) {
      this.disposeObjectSubtree(this.showcaseVehicle.root);
      this.showcaseTurntable.remove(this.showcaseVehicle.root);
      this.showcaseVehicle = null;
    }
    this.showcaseSkin?.dispose();
    this.showcaseSkin = createSkinMaterials(
      this.showcaseEquipped.skinTheme,
      this.renderer.capabilities.getMaxAnisotropy(),
    );

    if (this.showcaseRingMesh) {
      (this.showcaseRingMesh.material as THREE.MeshBasicMaterial).color.setHex(
        this.showcaseSkin.accentHex,
      );
    }

    const opRig = buildOperatorRigMesh({
      hitboxUserData: { preview: true },
      team: 'alpha',
      textures: this.textures,
      skin: this.showcaseSkin,
      armorId: this.showcaseEquipped.armor,
      bootsId: this.showcaseEquipped.boots,
      showcaseGunId: this.showcasePreviewGun ?? this.showcaseEquipped.primaryGun,
      opticMod: this.showcaseEquipped.opticMod,
      barrelMod: this.showcaseEquipped.barrelMod,
      magMod: this.showcaseEquipped.magMod,
    });
    opRig.root.position.set(-1.15, 0.04, 0.95);
    opRig.root.rotation.y = 0.24;
    this.showcaseTurntable.add(opRig.root);
    this.showcaseOperator = opRig;

    const carRig = createVehicleRig(
      this.showcaseEquipped.car,
      new THREE.Vector3(1.35, 0.04, -0.75),
      this.showcaseSkin,
      100,
    );
    carRig.root.rotation.y = -0.58;
    this.showcaseTurntable.add(carRig.root);
    this.showcaseVehicle = carRig;
  }

  public setMap(mapId: MapId) {
    this.config.mapId = mapId;
    if (this.arena.mapId === mapId) return;

    this.scene.remove(this.arena.group);
    this.arena.dispose();
    this.arena = buildTacticalArena(this.textures, mapId);
    this.scene.add(this.arena.group);
    this.applyArenaAtmosphere();

    if (this.vehicle) {
      this.vehicle.position.set(this.arena.vehicleSpawn.x, 0, this.arena.vehicleSpawn.z);
      this.vehicle.yaw = this.arena.vehicleSpawn.yaw;
      this.vehicle.root.position.copy(this.vehicle.position);
      this.vehicle.root.rotation.y = this.vehicle.yaw;
    }

    if (this.phase === 'menu' && !this.pvpActive) {
      this.spawnMatchEntities();
    }
    this.emitHud();
  }

  public setMenuViewMode(mode: MenuViewMode) {
    this.menuViewMode = mode;
    if (mode === 'showcase') {
      this.isDraggingShowcase = false;
    }
  }

  public setShowcaseFocus(focus: ShowcaseFocus) {
    this.showcaseFocus = focus;
    this.menuViewMode = 'showcase';
    if (focus === 'vehicle') {
      this.showcaseYaw = -0.35;
      this.showcasePitch = 0.16;
    } else if (focus === 'weapon') {
      this.showcaseYaw = 0.48;
      this.showcasePitch = 0.08;
    } else if (focus === 'gear') {
      this.showcaseYaw = 0.18;
      this.showcasePitch = 0.12;
    } else {
      this.showcaseYaw = 0.25;
      this.showcasePitch = 0.14;
    }
  }

  public resetShowcaseCamera() {
    this.showcaseYaw = 0.25;
    this.showcasePitch = 0.14;
  }

  public setShowcasePreview(equipped: EquippedLoadout, previewGunId?: GunCatalogId) {
    const nextGun = previewGunId ?? equipped.primaryGun;
    const changed =
      this.showcaseEquipped.skinTheme !== equipped.skinTheme ||
      this.showcaseEquipped.car !== equipped.car ||
      this.showcaseEquipped.armor !== equipped.armor ||
      this.showcaseEquipped.boots !== equipped.boots ||
      this.showcaseEquipped.primaryGun !== equipped.primaryGun ||
      this.showcaseEquipped.opticMod !== equipped.opticMod ||
      this.showcaseEquipped.barrelMod !== equipped.barrelMod ||
      this.showcaseEquipped.magMod !== equipped.magMod ||
      this.showcasePreviewGun !== nextGun;

    this.showcaseEquipped = { ...equipped };
    this.showcasePreviewGun = nextGun;
    if (changed) {
      this.rebuildShowcaseEntities();
    }
  }

  private applyLoadoutVisuals() {
    this.currentSkin?.dispose();
    this.currentSkin = createSkinMaterials(
      this.loadout.skinTheme,
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    applyWeaponSkin(this.weapons, this.currentSkin);

    if (this.vehicle) {
      this.disposeObjectSubtree(this.vehicle.root);
      this.scene.remove(this.vehicle.root);
    }
    const carSpawn = new THREE.Vector3(this.arena.vehicleSpawn.x, 0, this.arena.vehicleSpawn.z);
    this.vehicle = createVehicleRig(
      this.loadout.carId,
      carSpawn,
      this.currentSkin,
      this.loadout.carMaxArmor,
    );
    this.vehicle.yaw = this.arena.vehicleSpawn.yaw;
    this.vehicle.root.rotation.y = this.vehicle.yaw;
    this.scene.add(this.vehicle.root);
  }

  public setLoadout(nextLoadout: EffectiveCombatLoadout) {
    this.loadout = nextLoadout;
    this.playerMaxHealth = nextLoadout.maxHealth;
    this.playerMaxArmor = nextLoadout.maxArmor;
    if (!nextLoadout.rocketUnlocked && this.activeWeapon === 'rocket') {
      this.switchWeapon('rifle');
    }
    if (this.phase === 'menu') {
      this.playerHealth = this.playerMaxHealth;
      this.playerArmor = this.playerMaxArmor;
    }
    this.applyLoadoutVisuals();
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    window.addEventListener('contextmenu', this.handleContextMenu);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextMenu = (e: MouseEvent) => {
    if (this.phase === 'playing') {
      e.preventDefault();
    }
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = () => {
    this.contextLost = false;
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handlePointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  public requestLock() {
    this.audio.unlock();
    try {
      const res = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') {
        res.catch(() => {
          // Pointer lock may be blocked in sandboxed iframes; drag/hover fallback stays active
        });
      }
    } catch {
      // Fallback aiming remains active
    }
  }

  public releaseLock() {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }

  public updateConfig(next: Partial<MatchConfig>) {
    this.config = { ...this.config, ...next };
    if (next.muted !== undefined) {
      this.audio.setMuted(next.muted);
    }
  }

  public setPvpCallbacks(callbacks: PvpEngineCallbacks) {
    this.pvpCallbacks = callbacks;
  }

  public startNewMatch(config: MatchConfig, loadoutOverride?: EffectiveCombatLoadout) {
    this.clearRemotePlayers();
    this.pvpActive = false;
    this.pvpSelfId = null;
    this.pvpSelfTeam = config.mode === 'tdm' ? 'alpha' : 'rogue';
    this.pvpRoom = null;

    this.config = { ...config };
    this.setMap(config.mapId);
    if (loadoutOverride) {
      this.loadout = loadoutOverride;
    }
    this.audio.setMuted(config.muted);
    this.audio.unlock();

    this.alphaScore = 0;
    this.bravoScore = 0;
    this.matchTimeRemaining = 300;
    this.killFeed = [];
    this.winnerText = null;
    this.playerKills = 0;
    this.playerDeaths = 0;
    this.playerScore = 0;
    this.playerHeadshots = 0;
    this.currentStreak = 0;
    this.bestStreak = 0;
    this.inVehicle = false;
    this.clearActiveRocket();
    this.clearRemoteRockets();

    this.applyLoadoutVisuals();
    this.spawnMatchEntities();
    this.respawnPlayer();
    this.showcaseGroup.visible = false;
    this.camera.fov = 75;
    this.camera.updateProjectionMatrix();
    this.phase = 'playing';
    this.bannerMessage = config.mode === 'tdm' ? 'TEAM DEATHMATCH — ELIMINATE HOSTILES' : 'FREE-FOR-ALL — ALL UNITS HOSTILE';
    this.bannerTimer = 3.2;
    this.requestLock();
    this.emitHud();
  }

  public startPvpMatch(
    room: PvpRoomSnapshot,
    selfId: string,
    config: MatchConfig,
    loadoutOverride?: EffectiveCombatLoadout,
  ) {
    this.pvpActive = true;
    this.pvpSelfId = selfId;
    this.pvpRoom = room;
    this.config = {
      ...config,
      mapId: room.config.mapId,
      mode: room.config.mode,
      difficulty: room.config.difficulty,
      killTarget: room.config.killTarget,
    };
    this.setMap(room.config.mapId);
    if (loadoutOverride) {
      this.loadout = loadoutOverride;
    }
    this.audio.setMuted(this.config.muted);
    this.audio.unlock();

    for (const b of this.bots) {
      this.scene.remove(b.root);
    }
    this.bots = [];
    this.botHitboxes = [];

    this.alphaScore = room.alphaScore;
    this.bravoScore = room.bravoScore;
    this.matchTimeRemaining = room.matchTimeRemaining;
    this.killFeed = [];
    this.winnerText = null;
    this.playerKills = 0;
    this.playerDeaths = 0;
    this.playerScore = 0;
    this.playerHeadshots = 0;
    this.currentStreak = 0;
    this.bestStreak = 0;
    this.inVehicle = false;
    this.pvpWasAlive = true;
    this.clearActiveRocket();
    this.clearRemoteRockets();

    this.applyLoadoutVisuals();

    const selfSummary = room.players.find((p) => p.id === selfId);
    if (selfSummary) {
      this.pvpSelfTeam = selfSummary.team;
      this.respawnPlayerAt(
        selfSummary.transform.x,
        selfSummary.transform.y,
        selfSummary.transform.z,
        selfSummary.transform.yaw,
      );
    } else {
      this.pvpSelfTeam = room.config.mode === 'tdm' ? 'alpha' : 'rogue';
      this.respawnPlayer();
    }

    this.syncRemotePlayersFromRoom(room, selfId);
    this.showcaseGroup.visible = false;
    this.camera.fov = 75;
    this.camera.updateProjectionMatrix();
    this.phase = 'playing';
    this.bannerMessage =
      room.config.mode === 'tdm'
        ? `ONLINE PVP ${room.code} — TEAM ${this.pvpSelfTeam.toUpperCase()}`
        : `ONLINE PVP ${room.code} — FREE-FOR-ALL`;
    this.bannerTimer = 3.2;
    this.requestLock();
    this.emitHud();
  }

  public syncPvpRoomSnapshot(room: PvpRoomSnapshot, selfId: string) {
    this.pvpRoom = room;
    this.pvpSelfId = selfId;
    if (!this.pvpActive) return;

    this.alphaScore = room.alphaScore;
    this.bravoScore = room.bravoScore;
    this.matchTimeRemaining = room.matchTimeRemaining;
    this.config.mode = room.config.mode;
    this.config.killTarget = room.config.killTarget;

    const selfSummary = room.players.find((p) => p.id === selfId);
    if (selfSummary) {
      this.pvpSelfTeam = selfSummary.team;
      this.playerHealth = selfSummary.health;
      this.playerArmor = selfSummary.armor;
      this.playerKills = selfSummary.kills;
      this.playerDeaths = selfSummary.deaths;
      this.playerScore = selfSummary.score;

      if (!selfSummary.alive) {
        this.playerRespawnTimer = Math.max(0.1, selfSummary.respawnTimer);
        this.pvpWasAlive = false;
      } else {
        if (!this.pvpWasAlive) {
          this.respawnPlayerAt(
            selfSummary.transform.x,
            selfSummary.transform.y,
            selfSummary.transform.z,
            selfSummary.transform.yaw,
          );
        }
        this.pvpWasAlive = true;
        this.playerRespawnTimer = 0;
      }
    }

    this.syncRemotePlayersFromRoom(room, selfId);

    if (room.phase === 'gameover' && this.phase !== 'gameover') {
      let playerWon = false;
      if (room.config.mode === 'tdm') {
        playerWon = room.winnerTeam === this.pvpSelfTeam;
      } else {
        playerWon = room.winnerId === selfId;
      }
      this.finishMatch(playerWon, room.winnerText ?? 'Match Complete');
    } else if (room.phase === 'lobby' && this.phase !== 'menu') {
      this.exitPvpMatch();
    }
  }

  public exitPvpMatch() {
    this.pvpActive = false;
    this.pvpRoom = null;
    this.clearActiveRocket();
    this.clearRemoteRockets();
    this.clearRemotePlayers();
    this.phase = 'menu';
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.keys.clear();
    this.releaseLock();
    this.spawnMatchEntities();
    this.emitHud();
  }

  public spawnRemoteTracer(
    shooterId: string,
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    tracerColor: number,
  ) {
    if (!this.pvpActive) return;
    const remote = this.remotePlayers.get(shooterId);
    const start = new THREE.Vector3(ox, oy, oz);
    if (remote) {
      remote.rig.muzzleFlash.visible = true;
      remote.flashTimer = 0.05;
      remote.firingTimer = 0.85;
      remote.rig.muzzlePoint.getWorldPosition(start);
    }

    const dir = new THREE.Vector3(dx, dy, dz).normalize();
    this.raycaster.set(start, dir);
    this.raycaster.far = 125;
    const wallHits = this.raycaster.intersectObjects(this.arena.bulletBlockers, true);
    const end =
      wallHits.length > 0
        ? wallHits[0].point
        : start.clone().addScaledVector(dir, 110);

    this.effects.spawnTracer(start, end, tracerColor);
    if (wallHits.length > 0) {
      const normal = wallHits[0].face
        ? wallHits[0].face.normal.clone().transformDirection(wallHits[0].object.matrixWorld)
        : new THREE.Vector3(0, 1, 0);
      this.effects.spawnImpact(wallHits[0].point, normal, this.classifyWallMaterial(wallHits[0].point));
    }

    const dist = start.distanceTo(this.camera.position);
    this.audio.playGunshot('rifle', Math.max(0.06, 1 - dist / 90));
  }

  public handleLocalDamagedFromPvp(attackerX: number, attackerZ: number, _damage: number, killed: boolean) {
    if (!this.pvpActive || this.phase !== 'playing') return;
    this.damageFlash = killed ? 1.0 : 0.78;
    this.damageSourcePos = new THREE.Vector3(attackerX, this.playerPos.y, attackerZ);
    this.audio.playPlayerHurt();
    if (killed) {
      this.clearActiveRocket();
      this.playerHealth = 0;
      this.currentStreak = 0;
      this.playerRespawnTimer = 3.0;
      this.pvpWasAlive = false;
      this.isReloading = false;
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.inVehicle = false;
    }
  }

  public syncRemoteRocket(
    ownerId: string,
    active: boolean,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
  ) {
    if (!this.pvpActive) return;
    if (!active) {
      const existing = this.remoteRockets.get(ownerId);
      if (existing) {
        this.disposeObjectSubtree(existing.visual.root);
        this.scene.remove(existing.visual.root);
        this.remoteRockets.delete(ownerId);
      }
      return;
    }

    let entry = this.remoteRockets.get(ownerId);
    if (!entry) {
      const visual = createGuidedMissileMesh();
      visual.root.position.set(x, y, z);
      _euler.set(pitch, yaw, 0, 'YXZ');
      visual.root.quaternion.setFromEuler(_euler);
      this.scene.add(visual.root);
      entry = {
        visual,
        targetPos: new THREE.Vector3(x, y, z),
        targetYaw: yaw,
        targetPitch: pitch,
        smokeAccum: 0,
      };
      this.remoteRockets.set(ownerId, entry);
      const dist = Math.hypot(x - this.camera.position.x, z - this.camera.position.z);
      if (dist < 60) {
        this.audio.playRocketLaunch();
      }
    } else {
      entry.targetPos.set(x, y, z);
      entry.targetYaw = yaw;
      entry.targetPitch = pitch;
    }
  }

  public explodeRemoteRocket(ownerId: string, x: number, y: number, z: number) {
    if (!this.pvpActive) return;
    const existing = this.remoteRockets.get(ownerId);
    if (existing) {
      this.disposeObjectSubtree(existing.visual.root);
      this.scene.remove(existing.visual.root);
      this.remoteRockets.delete(ownerId);
    }
    this.effects.spawnExplosion(new THREE.Vector3(x, y, z));
    const dist = Math.hypot(x - this.camera.position.x, z - this.camera.position.z);
    this.audio.playExplosion(Math.max(0.14, 1 - dist / 85));
  }

  public pushPvpKillFeed(entry: PvpKillFeedEvent) {
    if (!this.pvpActive) return;
    this.killFeed.unshift({
      id: entry.id,
      killer: entry.killer,
      killerTeam: entry.killerTeam,
      victim: entry.victim,
      victimTeam: entry.victimTeam,
      weapon: entry.weapon,
      headshot: entry.headshot,
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 5) this.killFeed.pop();
  }

  private clearRemotePlayers() {
    for (const remote of this.remotePlayers.values()) {
      this.scene.remove(remote.rig.root);
      if (remote.vehicleRig) {
        this.scene.remove(remote.vehicleRig.root);
      }
      remote.skin?.dispose();
    }
    this.remotePlayers.clear();
    this.remoteHitboxes = [];
  }

  private syncRemotePlayersFromRoom(room: PvpRoomSnapshot, selfId: string) {
    const activeIds = new Set<string>();
    let hitboxesDirty = false;

    for (const p of room.players) {
      if (p.id === selfId) continue;
      activeIds.add(p.id);

      const existing = this.remotePlayers.get(p.id);
      if (
        existing &&
        existing.lastSkinTheme === p.skinTheme &&
        existing.lastTeam === p.team &&
        existing.lastCarId === p.carId
      ) {
        existing.summary = p;
        existing.targetPos.set(p.transform.x, p.transform.y, p.transform.z);
        existing.targetYaw = p.transform.yaw;
        continue;
      }

      if (existing) {
        this.scene.remove(existing.rig.root);
        if (existing.vehicleRig) {
          this.scene.remove(existing.vehicleRig.root);
        }
        existing.skin?.dispose();
      }

      const skin = createSkinMaterials(
        p.skinTheme,
        this.renderer.capabilities.getMaxAnisotropy(),
      );
      const rig = buildOperatorRigMesh({
        hitboxUserData: { remoteId: p.id },
        team: p.team,
        textures: this.textures,
        skin,
        nameplate: p.callsign,
      });
      rig.root.position.set(p.transform.x, p.transform.y, p.transform.z);
      rig.root.rotation.y = p.transform.yaw + Math.PI;
      this.scene.add(rig.root);

      const vehicleRig = createVehicleRig(
        p.carId,
        new THREE.Vector3(p.transform.carX, 0, p.transform.carZ),
        skin,
        100,
      );
      vehicleRig.root.visible = p.transform.inVehicle && p.alive;
      vehicleRig.root.rotation.y = p.transform.carYaw;
      this.scene.add(vehicleRig.root);

      this.remotePlayers.set(p.id, {
        id: p.id,
        summary: p,
        rig,
        skin,
        vehicleRig,
        lastSkinTheme: p.skinTheme,
        lastTeam: p.team,
        lastCarId: p.carId,
        targetPos: new THREE.Vector3(p.transform.x, p.transform.y, p.transform.z),
        targetYaw: p.transform.yaw,
        currentPos: new THREE.Vector3(p.transform.x, p.transform.y, p.transform.z),
        currentYaw: p.transform.yaw,
        flashTimer: 0,
        firingTimer: 0,
        stridePhase: 0,
        ramCooldown: 0,
      });
      hitboxesDirty = true;
    }

    for (const [id, remote] of this.remotePlayers.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(remote.rig.root);
        if (remote.vehicleRig) {
          this.scene.remove(remote.vehicleRig.root);
        }
        remote.skin?.dispose();
        this.remotePlayers.delete(id);
        hitboxesDirty = true;
      }
    }

    if (hitboxesDirty) {
      this.remoteHitboxes = [];
      for (const remote of this.remotePlayers.values()) {
        this.remoteHitboxes.push(remote.rig.headHitbox, remote.rig.bodyHitbox);
      }
    }
  }

  private updateRemotePlayers(delta: number) {
    for (const remote of this.remotePlayers.values()) {
      if (remote.flashTimer > 0) {
        remote.flashTimer -= delta;
        if (remote.flashTimer <= 0) {
          remote.rig.muzzleFlash.visible = false;
        }
      }
      if (remote.firingTimer > 0) {
        remote.firingTimer -= delta;
      }
      if (remote.ramCooldown > 0) {
        remote.ramCooldown -= delta;
      }

      const alive = remote.summary.alive;
      const inCar = remote.summary.transform.inVehicle;
      remote.rig.root.visible = alive && !inCar;

      const prevX = remote.currentPos.x;
      const prevZ = remote.currentPos.z;
      remote.currentPos.lerp(remote.targetPos, Math.min(1, delta * 14));
      remote.currentYaw = lerpAngle(remote.currentYaw, remote.targetYaw, delta * 14);

      remote.rig.root.position.set(
        remote.currentPos.x,
        remote.currentPos.y - (remote.summary.transform.isCrouching ? 0.32 : 0),
        remote.currentPos.z,
      );
      remote.rig.root.rotation.y = remote.currentYaw + Math.PI;
      remote.rig.torsoGroup.rotation.x = THREE.MathUtils.clamp(
        -remote.summary.transform.pitch * 0.45,
        -0.5,
        0.5,
      );

      const moveDist = Math.hypot(remote.currentPos.x - prevX, remote.currentPos.z - prevZ);
      const speedEst = delta > 0 ? moveDist / delta : 0;
      if (speedEst > 0.45 && alive && !inCar) {
        remote.stridePhase += delta * Math.min(12, speedEst) * 2.1;
        const swing = Math.sin(remote.stridePhase) * 0.55;
        remote.rig.leftLeg.rotation.x = swing;
        remote.rig.rightLeg.rotation.x = -swing;
      } else {
        remote.rig.leftLeg.rotation.x = THREE.MathUtils.damp(remote.rig.leftLeg.rotation.x, 0, 10, delta);
        remote.rig.rightLeg.rotation.x = THREE.MathUtils.damp(remote.rig.rightLeg.rotation.x, 0, 10, delta);
      }

      if (remote.vehicleRig) {
        remote.vehicleRig.root.visible = alive && inCar;
        if (inCar) {
          remote.vehicleRig.position.set(
            THREE.MathUtils.lerp(remote.vehicleRig.position.x, remote.summary.transform.carX, Math.min(1, delta * 14)),
            0,
            THREE.MathUtils.lerp(remote.vehicleRig.position.z, remote.summary.transform.carZ, Math.min(1, delta * 14)),
          );
          remote.vehicleRig.yaw = lerpAngle(remote.vehicleRig.yaw, remote.summary.transform.carYaw, delta * 14);
          remote.vehicleRig.root.position.copy(remote.vehicleRig.position);
          remote.vehicleRig.root.rotation.y = remote.vehicleRig.yaw;
          const spin = (remote.summary.transform.carSpeed * delta) / 0.46;
          for (const w of remote.vehicleRig.wheels) {
            w.rotation.x -= spin;
          }
        }
      }
    }
  }

  public resumeMatch() {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.requestLock();
      this.emitHud();
    }
  }

  public pauseMatch() {
    if (this.phase === 'playing') {
      if (this.activeRocket && !this.activeRocket.detonated) {
        this.detonateActiveRocket();
      }
      this.phase = 'paused';
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.keys.clear();
      this.releaseLock();
      this.emitHud();
    }
  }

  private spawnMatchEntities() {
    for (const b of this.bots) {
      this.scene.remove(b.root);
    }
    this.bots = [];
    this.botHitboxes = [];

    const totalBots = Math.max(2, Math.min(10, this.config.botCount));
    for (let i = 0; i < totalBots; i++) {
      let team: 'alpha' | 'bravo' | 'rogue' = 'rogue';
      if (this.config.mode === 'tdm') {
        const allyCount = Math.max(0, Math.floor((totalBots - 1) * 0.4));
        team = i < allyCount ? 'alpha' : 'bravo';
      }
      const spawn = this.pickSpawnPoint(team, i);
      const bot = createBotAgent(i, team, spawn, this.textures);
      bot.waypoint = this.pickRandomWaypoint();
      this.bots.push(bot);
      this.botHitboxes.push(bot.headHitbox, bot.bodyHitbox);
      this.scene.add(bot.root);
    }
  }

  private pickSpawnPoint(team: 'alpha' | 'bravo' | 'rogue', seedOffset = 0): THREE.Vector3 {
    const list =
      team === 'alpha'
        ? this.arena.alphaSpawns
        : team === 'bravo'
          ? this.arena.bravoSpawns
          : this.arena.ffaSpawns;
    const base = list[(seedOffset + Math.floor(Math.random() * list.length)) % list.length];
    return new THREE.Vector3(
      base.x + (Math.random() - 0.5) * 2.2,
      base.y,
      base.z + (Math.random() - 0.5) * 2.2,
    );
  }

  private pickRandomWaypoint(): THREE.Vector3 {
    const wps = this.arena.waypoints;
    return wps[Math.floor(Math.random() * wps.length)].clone();
  }

  private respawnPlayer() {
    const spawn = this.pickSpawnPoint(this.config.mode === 'tdm' ? 'alpha' : 'rogue');
    const yaw = this.config.mode === 'tdm' ? 0 : Math.atan2(-spawn.x, -spawn.z);
    this.respawnPlayerAt(spawn.x, spawn.y, spawn.z, yaw);
  }

  private respawnPlayerAt(x: number, y: number, z: number, yaw: number) {
    this.playerPos.set(x, y, z);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = yaw;
    this.playerPitch = 0;
    this.playerMaxHealth = this.loadout.maxHealth;
    this.playerHealth = this.playerMaxHealth;
    this.playerMaxArmor = this.loadout.maxArmor;
    this.playerArmor = this.playerMaxArmor;
    this.playerStamina = 100;
    this.playerRespawnTimer = 0;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.inVehicle = false;
    this.clearActiveRocket();
    if (!this.loadout.rocketUnlocked && this.activeWeapon === 'rocket') {
      this.activeWeapon = 'rifle';
    }

    this.weaponAmmo = {
      rifle: { mag: this.loadout.primarySpec.magSize, reserve: this.loadout.primarySpec.reserveMax },
      smg: { mag: this.loadout.smgSpec.magSize, reserve: this.loadout.smgSpec.reserveMax },
      pistol: { mag: this.loadout.sidearmSpec.magSize, reserve: this.loadout.sidearmSpec.reserveMax },
      rocket: { mag: this.loadout.rocketSpec.magSize, reserve: this.loadout.rocketSpec.reserveMax },
    };
  }

  private toggleVehicle() {
    if (!this.vehicle || this.playerRespawnTimer > 0) return;

    if (this.inVehicle) {
      this.inVehicle = false;
      this.playerPos.set(
        this.vehicle.position.x + Math.cos(this.vehicle.yaw) * 2.4,
        this.vehicle.position.y,
        this.vehicle.position.z - Math.sin(this.vehicle.yaw) * 2.4,
      );
      this.resolveHorizontalCollisions(this.playerPos, 0.45, 1.75);
      this.playerVel.set(0, 0, 0);
      this.audio.playReload('finish');
    } else if (this.vehicle.armor > 0 && this.playerPos.distanceTo(this.vehicle.position) <= 4.5) {
      this.inVehicle = true;
      this.isReloading = false;
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.camChasePos.copy(this.camera.position);
      this.bannerMessage = `DRIVING ${this.loadout.carName.toUpperCase()} — PRESS E TO EXIT`;
      this.bannerTimer = 2.2;
      this.audio.playPickup();
    }
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'KeyP' || (e.code === 'Escape' && this.phase === 'playing')) {
      if (this.phase === 'playing') {
        this.pauseMatch();
      } else if (this.phase === 'paused') {
        this.resumeMatch();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    this.keys.add(e.code);

    if (this.activeRocket && !this.activeRocket.detonated) {
      if (e.code === 'Space' || e.code === 'KeyE') {
        this.detonateActiveRocket();
      }
      return;
    }

    if (e.code === 'KeyE') {
      this.toggleVehicle();
      return;
    }

    if (!this.inVehicle) {
      if (e.code === 'Digit1') this.switchWeapon('rifle');
      if (e.code === 'Digit2') this.switchWeapon('smg');
      if (e.code === 'Digit3') this.switchWeapon('pistol');
      if (e.code === 'Digit4' && this.loadout.rocketUnlocked) this.switchWeapon('rocket');
      if (e.code === 'KeyR') this.startReload();
      if (e.code === 'Space' && this.onGround && this.playerRespawnTimer <= 0) {
        this.playerVel.y = 7.2 * this.loadout.jumpMultiplier;
        this.onGround = false;
      }
      if (e.code === 'KeyF') {
        this.mouseDownLeft = true;
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'KeyF') {
      this.mouseDownLeft = false;
      this.triggerReleased = true;
    }
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing' || this.inVehicle || this.activeRocket) return;
    const order: WeaponId[] = this.loadout.rocketUnlocked
      ? ['rifle', 'smg', 'pistol', 'rocket']
      : ['rifle', 'smg', 'pistol'];
    const idx = order.indexOf(this.activeWeapon);
    const nextIdx = (idx + (e.deltaY > 0 ? 1 : order.length - 1)) % order.length;
    this.switchWeapon(order[nextIdx]);
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (this.phase === 'menu') {
      if (
        this.menuViewMode === 'showcase' &&
        e.button === 0 &&
        !(e.target as HTMLElement)?.closest('button, input, select, a, label, [data-hangar-panel]')
      ) {
        this.isDraggingShowcase = true;
        this.showcaseLastX = e.clientX;
        this.showcaseLastY = e.clientY;
      }
      return;
    }

    if (this.phase !== 'playing') return;
    if ((e.target as HTMLElement)?.closest('button, input, select')) return;

    this.audio.unlock();
    if (!this.pointerLocked) {
      this.requestLock();
    }

    if (this.activeRocket && !this.activeRocket.detonated) {
      const flightElapsed = this.activeRocket.maxLife - this.activeRocket.life;
      if (e.button === 2 || (e.button === 0 && this.pointerLocked && flightElapsed > 0.2)) {
        this.detonateActiveRocket();
      } else if (e.button === 0) {
        this.isDraggingLook = true;
      }
      return;
    }

    if (this.inVehicle) {
      if (e.button === 0) this.isDraggingLook = true;
      return;
    }

    if (e.button === 0) {
      this.mouseDownLeft = true;
      this.isDraggingLook = true;
    } else if (e.button === 2) {
      this.mouseDownRight = true;
    }
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.mouseDownLeft = false;
      this.triggerReleased = true;
      this.isDraggingLook = false;
      this.isDraggingShowcase = false;
    } else if (e.button === 2) {
      this.mouseDownRight = false;
    }
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (this.phase === 'menu') {
      if (this.menuViewMode === 'showcase' && this.isDraggingShowcase) {
        const dx = e.clientX - this.showcaseLastX;
        const dy = e.clientY - this.showcaseLastY;
        this.showcaseLastX = e.clientX;
        this.showcaseLastY = e.clientY;
        this.showcaseYaw -= dx * 0.0085;
        this.showcasePitch = THREE.MathUtils.clamp(this.showcasePitch + dy * 0.0045, -0.05, 0.55);
      }
      return;
    }

    if (this.phase !== 'playing' || this.playerRespawnTimer > 0) return;
    if (!this.pointerLocked && !this.isDraggingLook) return;

    const sens = 0.0022 * this.config.sensitivity * (this.adsAlpha > 0.5 ? 0.65 : 1);
    if (this.activeRocket && !this.activeRocket.detonated) {
      this.activeRocket.yaw -= e.movementX * sens * 1.15;
      this.activeRocket.pitch = THREE.MathUtils.clamp(
        this.activeRocket.pitch - e.movementY * sens * 1.15,
        -1.35,
        1.35,
      );
      return;
    }

    this.playerYaw -= e.movementX * sens;
    this.playerPitch = THREE.MathUtils.clamp(
      this.playerPitch - e.movementY * sens,
      -Math.PI / 2 + 0.08,
      Math.PI / 2 - 0.08,
    );

    this.swayX = THREE.MathUtils.clamp(this.swayX - e.movementX * 0.00045, -0.03, 0.03);
    this.swayY = THREE.MathUtils.clamp(this.swayY + e.movementY * 0.00045, -0.025, 0.025);
  };

  private switchWeapon(next: WeaponId) {
    if (next === 'rocket' && !this.loadout.rocketUnlocked) return;
    if (this.activeRocket) return;
    if (next === this.activeWeapon) return;
    this.weapons[this.activeWeapon].root.visible = false;
    this.activeWeapon = next;
    this.weapons[next].root.visible = true;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.weaponKickZ = 0.08;
    this.fireCooldown = 0.22;
    this.audio.playReload('finish');
  }

  private startReload() {
    if (this.isReloading || this.playerRespawnTimer > 0 || this.inVehicle) return;
    const spec = this.getSpecForSlot(this.activeWeapon);
    const ammo = this.weaponAmmo[this.activeWeapon];
    if (ammo.mag >= spec.magSize || ammo.reserve <= 0) return;

    this.isReloading = true;
    this.reloadTimer = spec.reloadTime;
    this.audio.playReload('start');
  }

  private getFloorHeightAt(x: number, z: number, currentY: number): number {
    let bestY = 0;
    for (const s of this.arena.walkSurfaces) {
      if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
        const sy = s.heightAt(x, z);
        if (sy <= currentY + 0.65 && sy > bestY) {
          bestY = sy;
        }
      }
    }
    return bestY;
  }

  private resolveHorizontalCollisions(pos: THREE.Vector3, radius: number, height: number) {
    const limit = this.arena.arenaHalfSize - radius;
    pos.x = THREE.MathUtils.clamp(pos.x, -limit, limit);
    pos.z = THREE.MathUtils.clamp(pos.z, -limit, limit);

    for (const box of this.arena.colliders) {
      if (pos.y + height <= box.minY + 0.05 || pos.y >= box.maxY - 0.1) continue;

      const closestX = THREE.MathUtils.clamp(pos.x, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, box.minZ, box.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          const penLeft = Math.abs(pos.x - box.minX);
          const penRight = Math.abs(box.maxX - pos.x);
          const penFront = Math.abs(pos.z - box.minZ);
          const penBack = Math.abs(box.maxZ - pos.z);
          const minPen = Math.min(penLeft, penRight, penFront, penBack);
          if (minPen === penLeft) pos.x = box.minX - radius;
          else if (minPen === penRight) pos.x = box.maxX + radius;
          else if (minPen === penFront) pos.z = box.minZ - radius;
          else pos.z = box.maxZ + radius;
        }
      }
    }
  }

  private updateVehicleDriving(delta: number) {
    if (!this.vehicle) return;
    const v = this.vehicle;

    const throttle = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
    const steerInput = (this.keys.has('KeyA') ? 1 : 0) - (this.keys.has('KeyD') ? 1 : 0);
    const braking = this.keys.has('Space');

    if (braking) {
      v.speed = THREE.MathUtils.damp(v.speed, 0, 8, delta);
    } else if (throttle !== 0) {
      const targetMax = throttle > 0 ? this.loadout.carMaxSpeed : -this.loadout.carMaxSpeed * 0.5;
      v.speed = THREE.MathUtils.damp(v.speed, targetMax, throttle > 0 ? 3.2 : 4.5, delta);
    } else {
      v.speed = THREE.MathUtils.damp(v.speed, 0, 2.2, delta);
    }

    const steerTarget = steerInput * 0.42;
    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, steerTarget, 10, delta);

    if (Math.abs(v.speed) > 0.35) {
      const turnDir = v.speed >= 0 ? 1 : -1;
      const turnFactor = Math.min(1, Math.abs(v.speed) / 6);
      v.yaw += steerInput * 2.15 * turnFactor * turnDir * delta;
    }

    const fwdX = -Math.sin(v.yaw);
    const fwdZ = -Math.cos(v.yaw);
    const prevX = v.position.x;
    const prevZ = v.position.z;

    v.position.x += fwdX * v.speed * delta;
    v.position.z += fwdZ * v.speed * delta;
    this.resolveHorizontalCollisions(v.position, v.radius, 1.9);

    // Dampen speed if stopped by wall collision
    const actualMove = Math.hypot(v.position.x - prevX, v.position.z - prevZ);
    if (Math.abs(v.speed) > 2 && actualMove < Math.abs(v.speed) * delta * 0.35) {
      v.speed *= 0.25;
    }

    const floorY = this.getFloorHeightAt(v.position.x, v.position.z, v.position.y + 0.4);
    v.position.y = THREE.MathUtils.damp(v.position.y, floorY, 12, delta);

    v.root.position.copy(v.position);
    v.root.rotation.y = v.yaw;

    // Spin wheels & steer front pivots
    const wheelSpin = (v.speed * delta) / 0.46;
    for (const w of v.wheels) {
      w.rotation.x -= wheelSpin;
    }
    for (const p of v.frontWheelPivots) {
      p.rotation.y = v.steerAngle;
    }

    // Sync player position to vehicle cab
    this.playerPos.copy(v.position);
    this.playerYaw = v.yaw;

    // Ramming enemy bots or PvP opponents at speed!
    if (Math.abs(v.speed) > 4.5) {
      if (this.pvpActive) {
        for (const remote of this.remotePlayers.values()) {
          if (!remote.summary.alive || remote.ramCooldown > 0) continue;
          if (this.config.mode === 'tdm' && remote.summary.team === this.pvpSelfTeam) continue;
          if (remote.currentPos.distanceTo(v.position) < v.radius + 0.85) {
            const ramDmg = Math.min(140, Math.round(Math.abs(v.speed) * 8));
            this.effects.spawnImpact(
              remote.currentPos.clone().setY(remote.currentPos.y + 1),
              new THREE.Vector3(0, 1, 0),
              'blood',
            );
            this.pvpCallbacks.onPvpHit?.(remote.id, ramDmg, false, this.loadout.carName);
            remote.ramCooldown = 0.75;
            this.hitmarkerKind = 'body';
            this.hitmarkerTimer = 0.22;
            this.audio.playHitmarker(this.hitmarkerKind);
            v.speed *= 0.65;
          }
        }
      } else {
        for (const bot of this.bots) {
          if (!bot.alive) continue;
          if (this.config.mode === 'tdm' && bot.team === 'alpha') continue;
          if (bot.position.distanceTo(v.position) < v.radius + 0.75) {
            const ramDmg = Math.round(Math.abs(v.speed) * 8);
            this.effects.spawnImpact(bot.position.clone().setY(bot.position.y + 1), new THREE.Vector3(0, 1, 0), 'blood');
            const killed = this.applyDamageToBot(
              bot,
              ramDmg,
              'player',
              'You',
              'alpha',
              this.loadout.carName,
              false,
            );
            this.hitmarkerKind = killed ? 'kill' : 'body';
            this.hitmarkerTimer = 0.22;
            this.audio.playHitmarker(this.hitmarkerKind);
            // Push bot clear
            bot.position.x += Math.sin(v.yaw) * 2.2;
            bot.position.z += Math.cos(v.yaw) * 2.2;
            v.speed *= 0.65;
          }
        }
      }
    }

    // Third-person smooth chase camera
    const desiredCamX = v.position.x + Math.sin(v.yaw) * 6.8;
    const desiredCamZ = v.position.z + Math.cos(v.yaw) * 6.8;
    const desiredCamY = v.position.y + 3.2;

    this.camChasePos.x = THREE.MathUtils.damp(this.camChasePos.x, desiredCamX, 8, delta);
    this.camChasePos.y = THREE.MathUtils.damp(this.camChasePos.y, desiredCamY, 8, delta);
    this.camChasePos.z = THREE.MathUtils.damp(this.camChasePos.z, desiredCamZ, 8, delta);

    this.camera.position.copy(this.camChasePos);
    this.camera.lookAt(v.position.x - Math.sin(v.yaw) * 2, v.position.y + 1.2, v.position.z - Math.cos(v.yaw) * 2);

    const targetFov = 78 + Math.min(12, Math.abs(v.speed) * 0.65);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, delta);
      this.camera.updateProjectionMatrix();
    }
  }

  private updatePlayer(delta: number) {
    if (this.playerRespawnTimer > 0) {
      if (!this.pvpActive) {
        this.playerRespawnTimer -= delta;
        if (this.playerRespawnTimer <= 0) {
          this.respawnPlayer();
        }
      }
      return;
    }

    if (this.inVehicle && this.vehicle) {
      this.updateVehicleDriving(delta);
      return;
    }

    if (this.activeRocket) {
      this.updateGuidedRocket(delta);
      return;
    }

    const crouchHeld = this.keys.has('KeyC') || this.keys.has('ControlLeft');
    const sprintRequested = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && !crouchHeld && !this.mouseDownRight;
    const isMoving =
      this.keys.has('KeyW') || this.keys.has('KeyS') || this.keys.has('KeyA') || this.keys.has('KeyD');
    const isSprinting = sprintRequested && isMoving && this.playerStamina > 2;

    if (isSprinting) {
      this.playerStamina = Math.max(0, this.playerStamina - (24 / this.loadout.staminaMultiplier) * delta);
    } else {
      this.playerStamina = Math.min(100, this.playerStamina + 20 * delta);
    }

    this.crouchAlpha = THREE.MathUtils.damp(this.crouchAlpha, crouchHeld ? 1 : 0, 12, delta);
    const adsTarget = this.mouseDownRight && !this.isReloading && !isSprinting ? 1 : 0;
    this.adsAlpha = THREE.MathUtils.damp(this.adsAlpha, adsTarget, 14, delta);

    const forward = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
    const strafe = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);

    const sinY = Math.sin(this.playerYaw);
    const cosY = Math.cos(this.playerYaw);
    let moveX = -sinY * forward + cosY * strafe;
    let moveZ = -cosY * forward - sinY * strafe;
    const mag = Math.hypot(moveX, moveZ);
    if (mag > 0) {
      moveX /= mag;
      moveZ /= mag;
    }

    const baseSpeed = crouchHeld ? 4.0 : isSprinting ? 9.4 : this.adsAlpha > 0.5 ? 4.6 : 6.6;
    const speed = baseSpeed * this.loadout.moveSpeedMultiplier;
    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, moveX * speed, 15, delta);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, moveZ * speed, 15, delta);

    this.playerVel.y -= 20 * delta;
    this.playerPos.x += this.playerVel.x * delta;
    this.playerPos.z += this.playerVel.z * delta;
    this.playerPos.y += this.playerVel.y * delta;

    const standingH = THREE.MathUtils.lerp(1.75, 1.18, this.crouchAlpha);
    this.resolveHorizontalCollisions(this.playerPos, 0.42, standingH);

    const floorY = this.getFloorHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    if (this.playerPos.y <= floorY) {
      this.playerPos.y = floorY;
      this.playerVel.y = 0;
      this.onGround = true;
    } else if (this.playerPos.y > floorY + 0.15) {
      this.onGround = false;
    }

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.onGround && horizSpeed > 1.2) {
      this.bobPhase += delta * (isSprinting ? 13 : 9.2);
      this.audio.playFootstep(isSprinting);
    }

    const eyeHeight = THREE.MathUtils.lerp(1.62, 1.08, this.crouchAlpha);
    const bobY = this.onGround && horizSpeed > 1.2 ? Math.sin(this.bobPhase) * 0.032 * (1 - this.adsAlpha * 0.7) : 0;
    this.camera.position.set(this.playerPos.x, this.playerPos.y + eyeHeight + bobY, this.playerPos.z);

    this.recoilPitchOffset = THREE.MathUtils.damp(this.recoilPitchOffset, 0, 12, delta);
    this.recoilYawOffset = THREE.MathUtils.damp(this.recoilYawOffset, 0, 12, delta);

    _euler.set(
      THREE.MathUtils.clamp(this.playerPitch + this.recoilPitchOffset, -Math.PI / 2 + 0.05, Math.PI / 2 - 0.05),
      this.playerYaw + this.recoilYawOffset,
      0,
      'YXZ',
    );
    this.camera.quaternion.setFromEuler(_euler);

    const spec = this.getSpecForSlot(this.activeWeapon);
    const targetFov = THREE.MathUtils.lerp(75, spec.adsFov, this.adsAlpha) + (isSprinting ? 4.5 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, delta);
      this.camera.updateProjectionMatrix();
    }

    // Pickups check
    for (const p of this.arena.pickups) {
      if (p.cooldown > 0) continue;
      if (this.playerPos.distanceTo(p.position) < 1.65) {
        if (p.kind === 'medkit' && this.playerHealth < this.playerMaxHealth) {
          this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 40);
          p.cooldown = 16;
          this.audio.playPickup();
          this.bannerMessage = '+40 HEALTH RESTORED';
          this.bannerTimer = 1.6;
        } else if (p.kind === 'ammo') {
          const w = this.weaponAmmo[this.activeWeapon];
          const wSpec = this.getSpecForSlot(this.activeWeapon);
          if (w.reserve < wSpec.reserveMax) {
            w.reserve = wSpec.reserveMax;
            p.cooldown = 14;
            this.audio.playPickup();
            this.bannerMessage = `${wSpec.shortName} AMMO RESUPPLIED`;
            this.bannerTimer = 1.6;
          }
        }
      }
    }

    this.updatePlayerWeapon(delta, isSprinting, horizSpeed);
  }

  private updatePlayerWeapon(delta: number, isSprinting: boolean, horizSpeed: number) {
    const spec = this.getSpecForSlot(this.activeWeapon);
    const rig = this.weapons[this.activeWeapon];
    const ammo = this.weaponAmmo[this.activeWeapon];

    if (this.fireCooldown > 0) this.fireCooldown -= delta;

    if (this.isReloading) {
      this.reloadTimer -= delta;
      if (this.reloadTimer <= 0) {
        const needed = spec.magSize - ammo.mag;
        const load = Math.min(needed, ammo.reserve);
        ammo.mag += load;
        ammo.reserve -= load;
        this.isReloading = false;
        this.audio.playReload('finish');
      }
    } else if (this.mouseDownLeft && this.fireCooldown <= 0) {
      if (spec.fireMode === 'AUTO' || this.triggerReleased) {
        this.triggerReleased = false;
        if (ammo.mag > 0) {
          this.firePlayerWeapon();
        } else if (ammo.reserve > 0) {
          this.startReload();
        }
      }
    }

    this.swayX = THREE.MathUtils.damp(this.swayX, 0, 10, delta);
    this.swayY = THREE.MathUtils.damp(this.swayY, 0, 10, delta);
    this.weaponKickZ = THREE.MathUtils.damp(this.weaponKickZ, 0, 18, delta);
    this.boltAnim = THREE.MathUtils.damp(this.boltAnim, 0, 24, delta);

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= delta;
      if (this.muzzleFlashTimer <= 0) {
        rig.muzzleFlash.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    rig.boltOrSlide.position.z = THREE.MathUtils.lerp(rig.boltRestZ, rig.boltKickZ, this.boltAnim);

    let reloadDipY = 0;
    let reloadRoll = 0;
    if (this.isReloading) {
      const t = 1 - this.reloadTimer / spec.reloadTime;
      const curve = Math.sin(t * Math.PI);
      reloadDipY = -0.14 * curve;
      reloadRoll = 0.45 * curve;
      rig.magazine.position.y = rig.magRestY - 0.16 * curve;
    } else {
      rig.magazine.position.y = THREE.MathUtils.damp(rig.magazine.position.y, rig.magRestY, 16, delta);
    }

    const sprintTilt = isSprinting ? -0.35 : 0;
    const sprintDrop = isSprinting ? -0.05 : 0;
    const walkBobX = horizSpeed > 1 ? Math.cos(this.bobPhase * 0.5) * 0.008 * (1 - this.adsAlpha * 0.85) : 0;
    const walkBobY = horizSpeed > 1 ? Math.abs(Math.sin(this.bobPhase * 0.5)) * 0.009 * (1 - this.adsAlpha * 0.85) : 0;

    rig.root.position.lerpVectors(rig.hipPos, rig.adsPos, this.adsAlpha);
    rig.root.position.x += this.swayX + walkBobX;
    rig.root.position.y += this.swayY - walkBobY + reloadDipY + sprintDrop;
    rig.root.position.z += this.weaponKickZ;

    rig.root.rotation.set(
      THREE.MathUtils.lerp(rig.hipRot.x, rig.adsRot.x, this.adsAlpha) + this.weaponKickZ * 1.4,
      THREE.MathUtils.lerp(rig.hipRot.y, rig.adsRot.y, this.adsAlpha) + sprintTilt * 0.8,
      reloadRoll + sprintTilt * 0.4,
    );
  }

  private firePlayerWeapon() {
    if (this.activeWeapon === 'rocket') {
      if (!this.activeRocket) {
        this.launchGuidedRocket();
      }
      return;
    }

    const spec = this.getSpecForSlot(this.activeWeapon);
    const rig = this.weapons[this.activeWeapon];
    const ammo = this.weaponAmmo[this.activeWeapon];

    ammo.mag -= 1;
    this.fireCooldown = 60 / spec.rpm;
    this.audio.playGunshot(this.activeWeapon, 1);

    this.weaponKickZ = 0.055;
    this.boltAnim = 1;
    this.muzzleFlashTimer = 0.045;
    rig.muzzleFlash.visible = true;
    rig.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
    this.muzzleLight.intensity = this.activeWeapon === 'smg' ? 1.4 : 3.2;

    const adsFactor = 1 - this.adsAlpha * 0.45;
    this.recoilPitchOffset += spec.recoilPitch * adsFactor;
    this.recoilYawOffset += (Math.random() - 0.5) * spec.recoilYaw * adsFactor;

    rig.ejectPoint.getWorldPosition(_vec3A);
    _vec3B.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    _vec3C.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
    this.effects.spawnShellCasing(_vec3A, _vec3B, _vec3C);

    const speedFactor = Math.hypot(this.playerVel.x, this.playerVel.z) / 9.4;
    const crouchFactor = this.crouchAlpha > 0.5 ? 0.65 : 1;
    const spread =
      THREE.MathUtils.lerp(spec.hipSpread, spec.adsSpread, this.adsAlpha) *
      (1 + speedFactor * 0.8) *
      crouchFactor;

    _vec3D.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    _vec3D.x += (Math.random() - 0.5) * spread * 2;
    _vec3D.y += (Math.random() - 0.5) * spread * 2;
    _vec3D.z += (Math.random() - 0.5) * spread * 2;
    _vec3D.normalize();

    this.raycaster.set(this.camera.position, _vec3D);
    this.raycaster.far = spec.range;

    const wallHits = this.raycaster.intersectObjects(this.arena.bulletBlockers, true);
    const wallDist = wallHits.length > 0 ? wallHits[0].distance : spec.range;

    rig.muzzlePoint.getWorldPosition(_vec3A);
    const tracerCol = spec.tracerColor ?? 0xffd27a;

    if (this.pvpActive) {
      this.pvpCallbacks.onPvpFire?.(_vec3A.x, _vec3A.y, _vec3A.z, _vec3D.x, _vec3D.y, _vec3D.z, tracerCol);

      const remoteHits = this.raycaster.intersectObjects(this.remoteHitboxes, false);
      const chosenRemote: { hit: THREE.Intersection | null; remote: RemotePlayerVisual | null } = {
        hit: null,
        remote: null,
      };
      for (const hit of remoteHits) {
        if (hit.distance >= wallDist) break;
        const remote = this.remotePlayers.get(String(hit.object.userData.remoteId));
        if (!remote || !remote.summary.alive || remote.summary.transform.inVehicle) continue;
        if (this.config.mode === 'tdm' && remote.summary.team === this.pvpSelfTeam) continue;
        chosenRemote.hit = hit;
        chosenRemote.remote = remote;
        break;
      }

      if (chosenRemote.hit && chosenRemote.remote) {
        const hit = chosenRemote.hit;
        const remote = chosenRemote.remote;
        const isHead = hit.object.userData.zone === 'head';
        const falloff = hit.distance > 40 ? Math.max(0.65, 1 - (hit.distance - 40) / 100) : 1;
        const dmg = Math.round(spec.damage * (isHead ? spec.headshotMultiplier : 1) * falloff);
        const likelyKill = remote.summary.health + remote.summary.armor * 0.45 <= dmg;

        this.effects.spawnTracer(_vec3A, hit.point, tracerCol);
        this.effects.spawnImpact(hit.point, new THREE.Vector3(0, 1, 0), 'blood');
        this.hitmarkerKind = likelyKill ? 'kill' : isHead ? 'head' : 'body';
        this.hitmarkerTimer = 0.22;
        this.audio.playHitmarker(this.hitmarkerKind);
        this.spawnFloatingDamage(hit.point, dmg, isHead);

        this.pvpCallbacks.onPvpHit?.(remote.id, dmg, isHead, spec.shortName);
      } else if (wallHits.length > 0) {
        const hit = wallHits[0];
        this.effects.spawnTracer(_vec3A, hit.point, tracerCol);
        const normal = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
        const matKind = this.classifyWallMaterial(hit.point);
        this.effects.spawnImpact(hit.point, normal, matKind);
        this.audio.playImpact(matKind === 'metal', Math.max(0.15, 1 - hit.distance / 45));
      } else {
        _vec3B.copy(this.camera.position).addScaledVector(_vec3D, 65);
        this.effects.spawnTracer(_vec3A, _vec3B, tracerCol);
      }
    } else {
      const botHits = this.raycaster.intersectObjects(this.botHitboxes, false);
      const chosenBot: { hit: THREE.Intersection | null; bot: BotAgent | null } = {
        hit: null,
        bot: null,
      };

      for (const hit of botHits) {
        if (hit.distance >= wallDist) break;
        const bot = this.bots.find((b) => b.id === hit.object.userData.botId);
        if (!bot || !bot.alive) continue;
        if (this.config.mode === 'tdm' && bot.team === 'alpha') continue;
        chosenBot.hit = hit;
        chosenBot.bot = bot;
        break;
      }

      if (chosenBot.hit && chosenBot.bot) {
        const hit = chosenBot.hit;
        const bot = chosenBot.bot;
        const isHead = hit.object.userData.zone === 'head';
        const falloff = hit.distance > 40 ? Math.max(0.65, 1 - (hit.distance - 40) / 100) : 1;
        const dmg = Math.round(spec.damage * (isHead ? spec.headshotMultiplier : 1) * falloff);

        this.effects.spawnTracer(_vec3A, hit.point, tracerCol);
        this.effects.spawnImpact(hit.point, new THREE.Vector3(0, 1, 0), 'blood');

        const killed = this.applyDamageToBot(bot, dmg, 'player', 'You', 'alpha', spec.shortName, isHead);
        this.hitmarkerKind = killed ? 'kill' : isHead ? 'head' : 'body';
        this.hitmarkerTimer = 0.22;
        this.audio.playHitmarker(this.hitmarkerKind);
        this.spawnFloatingDamage(hit.point, dmg, isHead);
      } else if (wallHits.length > 0) {
        const hit = wallHits[0];
        this.effects.spawnTracer(_vec3A, hit.point, tracerCol);
        const normal = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
        const matKind = this.classifyWallMaterial(hit.point);
        this.effects.spawnImpact(hit.point, normal, matKind);
        this.audio.playImpact(matKind === 'metal', Math.max(0.15, 1 - hit.distance / 45));
      } else {
        _vec3B.copy(this.camera.position).addScaledVector(_vec3D, 65);
        this.effects.spawnTracer(_vec3A, _vec3B, tracerCol);
      }
    }

    if (ammo.mag === 0 && ammo.reserve > 0) {
      this.startReload();
    }
  }

  private launchGuidedRocket() {
    const ammo = this.weaponAmmo.rocket;
    if (ammo.mag <= 0 || this.activeRocket) return;

    ammo.mag -= 1;
    this.fireCooldown = 0.55;
    this.mouseDownLeft = false;
    this.triggerReleased = true;
    this.audio.playRocketLaunch();

    const rig = this.weapons.rocket;
    this.weaponKickZ = 0.1;
    this.muzzleFlashTimer = 0.07;
    rig.muzzleFlash.visible = true;
    this.muzzleLight.intensity = 4.2;

    _vec3D.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const spawnPos = this.camera.position.clone().addScaledVector(_vec3D, 1.35);
    const pitch = THREE.MathUtils.clamp(this.playerPitch, -1.25, 1.25);

    const visual = createGuidedMissileMesh();
    visual.root.position.copy(spawnPos);
    _euler.set(pitch, this.playerYaw, 0, 'YXZ');
    visual.root.quaternion.setFromEuler(_euler);
    this.scene.add(visual.root);

    this.activeRocket = {
      visual,
      pos: spawnPos,
      yaw: this.playerYaw,
      pitch,
      speed: 25,
      life: 6.5,
      maxLife: 6.5,
      smokeAccum: 0,
      stateSyncAccum: 0,
      detonated: false,
      detonateDelay: 0.34,
    };

    if (this.pvpActive) {
      this.pvpCallbacks.onPvpRocketState?.(
        true,
        spawnPos.x,
        spawnPos.y,
        spawnPos.z,
        this.playerYaw,
        pitch,
      );
    }
  }

  private updateGuidedRocket(delta: number) {
    const rocket = this.activeRocket;
    if (!rocket) return;

    if (rocket.detonated) {
      rocket.detonateDelay -= delta;
      _vec3A
        .set(
          -Math.sin(rocket.yaw) * Math.cos(rocket.pitch),
          Math.sin(rocket.pitch),
          -Math.cos(rocket.yaw) * Math.cos(rocket.pitch),
        )
        .normalize();
      this.camera.position.addScaledVector(_vec3A, -2.5 * delta);
      this.camera.lookAt(rocket.pos);
      if (rocket.detonateDelay <= 0) {
        this.clearActiveRocket();
        if (this.weaponAmmo.rocket.mag === 0 && this.weaponAmmo.rocket.reserve > 0) {
          this.startReload();
        }
      }
      return;
    }

    rocket.life -= delta;

    const boostHeld =
      this.keys.has('KeyW') || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const brakeHeld = this.keys.has('KeyS');
    const targetSpeed = boostHeld ? 38 : brakeHeld ? 14 : 25;
    rocket.speed = THREE.MathUtils.damp(rocket.speed, targetSpeed, 6, delta);

    const dir = _vec3A
      .set(
        -Math.sin(rocket.yaw) * Math.cos(rocket.pitch),
        Math.sin(rocket.pitch),
        -Math.cos(rocket.yaw) * Math.cos(rocket.pitch),
      )
      .normalize();

    const stepDist = rocket.speed * delta;
    this.raycaster.set(rocket.pos, dir);
    this.raycaster.far = stepDist + 0.6;

    const wallHits = this.raycaster.intersectObjects(this.arena.bulletBlockers, true);
    let impactPoint: THREE.Vector3 | null = wallHits.length > 0 ? wallHits[0].point : null;

    if (!impactPoint) {
      if (this.pvpActive) {
        const remoteHits = this.raycaster.intersectObjects(this.remoteHitboxes, false);
        for (const hit of remoteHits) {
          const remote = this.remotePlayers.get(String(hit.object.userData.remoteId));
          if (!remote || !remote.summary.alive) continue;
          if (this.config.mode === 'tdm' && remote.summary.team === this.pvpSelfTeam) continue;
          impactPoint = hit.point;
          break;
        }
      } else {
        const botHits = this.raycaster.intersectObjects(this.botHitboxes, false);
        for (const hit of botHits) {
          const bot = this.bots.find((b) => b.id === hit.object.userData.botId);
          if (!bot || !bot.alive) continue;
          if (this.config.mode === 'tdm' && bot.team === 'alpha') continue;
          impactPoint = hit.point;
          break;
        }
      }
    }

    if (impactPoint) {
      rocket.pos.copy(impactPoint);
      this.detonateActiveRocket();
      return;
    }

    rocket.pos.addScaledVector(dir, stepDist);

    const floorY = this.getFloorHeightAt(rocket.pos.x, rocket.pos.z, rocket.pos.y + 0.4);
    const outOfBounds =
      Math.abs(rocket.pos.x) >= this.arena.arenaHalfSize - 0.5 ||
      Math.abs(rocket.pos.z) >= this.arena.arenaHalfSize - 0.5 ||
      rocket.pos.y > 42 ||
      rocket.pos.y <= floorY + 0.18;

    let hitEnemyProximity = false;
    if (this.pvpActive) {
      for (const remote of this.remotePlayers.values()) {
        if (!remote.summary.alive) continue;
        if (this.config.mode === 'tdm' && remote.summary.team === this.pvpSelfTeam) continue;
        _vec3B.set(remote.currentPos.x, remote.currentPos.y + 1.0, remote.currentPos.z);
        if (rocket.pos.distanceTo(_vec3B) < 1.35) {
          hitEnemyProximity = true;
          break;
        }
      }
    } else {
      for (const bot of this.bots) {
        if (!bot.alive) continue;
        if (this.config.mode === 'tdm' && bot.team === 'alpha') continue;
        _vec3B.set(bot.position.x, bot.position.y + 1.0, bot.position.z);
        if (rocket.pos.distanceTo(_vec3B) < 1.35) {
          hitEnemyProximity = true;
          break;
        }
      }
    }

    if (outOfBounds || hitEnemyProximity || rocket.life <= 0) {
      if (rocket.pos.y <= floorY + 0.18) {
        rocket.pos.y = floorY + 0.18;
      }
      this.detonateActiveRocket();
      return;
    }

    rocket.visual.root.position.copy(rocket.pos);
    _euler.set(rocket.pitch, rocket.yaw, 0, 'YXZ');
    rocket.visual.root.quaternion.setFromEuler(_euler);
    rocket.visual.flame.scale.set(
      1,
      0.85 + Math.random() * 0.45,
      1,
    );
    rocket.visual.light.intensity = 3.8 + Math.random() * 1.4;

    rocket.smokeAccum += delta;
    if (rocket.smokeAccum >= 0.025) {
      rocket.smokeAccum = 0;
      _vec3B.copy(rocket.pos).addScaledVector(dir, -0.75);
      this.effects.spawnSmokeTrail(_vec3B);
    }

    if (this.pvpActive) {
      rocket.stateSyncAccum += delta;
      if (rocket.stateSyncAccum >= 0.038) {
        rocket.stateSyncAccum = 0;
        this.pvpCallbacks.onPvpRocketState?.(
          true,
          rocket.pos.x,
          rocket.pos.y,
          rocket.pos.z,
          rocket.yaw,
          rocket.pitch,
        );
      }
    }

    // TV-Guided Missile Camera tucked right behind missile tail
    _vec3C.copy(rocket.pos).addScaledVector(dir, -1.55);
    _vec3C.y = Math.max(floorY + 0.35, _vec3C.y + 0.32);
    this.camera.position.copy(_vec3C);
    _vec3B.copy(rocket.pos).addScaledVector(dir, 22);
    this.camera.lookAt(_vec3B);

    const targetFov = 82 + (rocket.speed - 24) * 0.25;
    if (Math.abs(this.camera.fov - targetFov) > 0.2) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, delta);
      this.camera.updateProjectionMatrix();
    }
  }

  private detonateActiveRocket() {
    const rocket = this.activeRocket;
    if (!rocket || rocket.detonated) return;

    rocket.detonated = true;
    rocket.visual.root.visible = false;

    const blastPos = rocket.pos.clone();
    this.effects.spawnExplosion(blastPos);
    this.audio.playExplosion(1);

    if (this.pvpActive) {
      this.pvpCallbacks.onPvpRocketState?.(
        false,
        blastPos.x,
        blastPos.y,
        blastPos.z,
        rocket.yaw,
        rocket.pitch,
      );
      this.pvpCallbacks.onPvpRocketExplode?.(blastPos.x, blastPos.y, blastPos.z);
    }

    const splashRadius = 7.0;
    const maxDmg = this.loadout.rocketSpec.damage;
    let bestHitKind: 'none' | 'body' | 'kill' = 'none';

    if (this.pvpActive) {
      for (const remote of this.remotePlayers.values()) {
        if (!remote.summary.alive) continue;
        if (this.config.mode === 'tdm' && remote.summary.team === this.pvpSelfTeam) continue;
        _vec3B.set(remote.currentPos.x, remote.currentPos.y + 1.0, remote.currentPos.z);
        const dist = blastPos.distanceTo(_vec3B);
        if (dist <= splashRadius) {
          const dmg = Math.round(maxDmg * Math.max(0.28, 1 - (dist / splashRadius) * 0.72));
          const likelyKill = remote.summary.health + remote.summary.armor * 0.45 <= dmg;
          if (likelyKill) bestHitKind = 'kill';
          else if (bestHitKind === 'none') bestHitKind = 'body';
          this.spawnFloatingDamage(_vec3B, dmg, false);
          this.pvpCallbacks.onPvpHit?.(
            remote.id,
            dmg,
            false,
            this.loadout.rocketSpec.shortName,
          );
        }
      }
    } else {
      for (const bot of this.bots) {
        if (!bot.alive) continue;
        if (this.config.mode === 'tdm' && bot.team === 'alpha') continue;
        _vec3B.set(bot.position.x, bot.position.y + 1.0, bot.position.z);
        const dist = blastPos.distanceTo(_vec3B);
        if (dist <= splashRadius) {
          const dmg = Math.round(maxDmg * Math.max(0.28, 1 - (dist / splashRadius) * 0.72));
          const killed = this.applyDamageToBot(
            bot,
            dmg,
            'player',
            'You',
            'alpha',
            this.loadout.rocketSpec.shortName,
            false,
          );
          if (killed) bestHitKind = 'kill';
          else if (bestHitKind === 'none') bestHitKind = 'body';
          this.spawnFloatingDamage(_vec3B, dmg, false);
        }
      }
    }

    if (bestHitKind !== 'none') {
      this.hitmarkerKind = bestHitKind;
      this.hitmarkerTimer = 0.28;
      this.audio.playHitmarker(bestHitKind);
    }
  }

  private clearActiveRocket() {
    if (!this.activeRocket) return;
    if (this.pvpActive && !this.activeRocket.detonated) {
      this.pvpCallbacks.onPvpRocketState?.(
        false,
        this.activeRocket.pos.x,
        this.activeRocket.pos.y,
        this.activeRocket.pos.z,
        this.activeRocket.yaw,
        this.activeRocket.pitch,
      );
    }
    this.disposeObjectSubtree(this.activeRocket.visual.root);
    this.scene.remove(this.activeRocket.visual.root);
    this.activeRocket = null;
    if (this.camera.fov !== 75) {
      this.camera.fov = 75;
      this.camera.updateProjectionMatrix();
    }
  }

  private updateRemoteRockets(delta: number) {
    for (const r of this.remoteRockets.values()) {
      r.visual.root.position.lerp(r.targetPos, Math.min(1, delta * 18));
      _euler.set(r.targetPitch, r.targetYaw, 0, 'YXZ');
      r.visual.root.quaternion.setFromEuler(_euler);
      r.visual.flame.scale.set(1, 0.85 + Math.random() * 0.45, 1);
      r.visual.light.intensity = 3.8 + Math.random() * 1.4;

      r.smokeAccum += delta;
      if (r.smokeAccum >= 0.03) {
        r.smokeAccum = 0;
        _vec3B
          .set(
            -Math.sin(r.targetYaw) * Math.cos(r.targetPitch),
            Math.sin(r.targetPitch),
            -Math.cos(r.targetYaw) * Math.cos(r.targetPitch),
          )
          .normalize();
        _vec3C.copy(r.visual.root.position).addScaledVector(_vec3B, -0.75);
        this.effects.spawnSmokeTrail(_vec3C);
      }
    }
  }

  private clearRemoteRockets() {
    for (const r of this.remoteRockets.values()) {
      this.disposeObjectSubtree(r.visual.root);
      this.scene.remove(r.visual.root);
    }
    this.remoteRockets.clear();
  }

  private disposeObjectSubtree(root: THREE.Object3D) {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
  }

  private classifyWallMaterial(point: THREE.Vector3): 'metal' | 'concrete' | 'wood' {
    for (const box of this.arena.colliders) {
      if (
        point.x >= box.minX - 0.15 &&
        point.x <= box.maxX + 0.15 &&
        point.y >= box.minY - 0.15 &&
        point.y <= box.maxY + 0.15 &&
        point.z >= box.minZ - 0.15 &&
        point.z <= box.maxZ + 0.15
      ) {
        return box.material;
      }
    }
    return 'concrete';
  }

  private spawnFloatingDamage(worldPos: THREE.Vector3, damage: number, headshot: boolean) {
    this.floatingHits.push({
      id: this.nextFloatingId++,
      worldPos: worldPos.clone(),
      x: 0,
      y: 0,
      damage,
      headshot,
      age: 0,
    });
  }

  private applyDamageToBot(
    bot: BotAgent,
    dmg: number,
    attackerId: string,
    attackerName: string,
    attackerTeam: 'alpha' | 'bravo' | 'rogue',
    weaponName: string,
    isHead: boolean,
  ): boolean {
    if (!bot.alive) return false;
    bot.health -= dmg;
    bot.lastHitBy = attackerId;

    if (bot.health <= 0) {
      bot.health = 0;
      bot.alive = false;
      bot.deaths += 1;
      bot.respawnTimer = 4.2;
      bot.root.visible = false;
      this.recordKill(attackerId, attackerName, attackerTeam, bot.id, bot.name, bot.team, weaponName, isHead);
      return true;
    }
    return false;
  }

  private applyDamageToPlayer(rawDmg: number, attacker: BotAgent) {
    if (this.playerRespawnTimer > 0 || this.phase !== 'playing') return;

    // Vehicle hull absorbs incoming gunfire first while driving!
    if (this.inVehicle && this.vehicle && this.vehicle.armor > 0) {
      this.vehicle.armor = Math.max(0, this.vehicle.armor - rawDmg);
      this.damageFlash = 0.35;
      this.damageSourcePos = attacker.position.clone();
      this.audio.playImpact(true, 0.45);
      if (this.vehicle.armor <= 0) {
        this.bannerMessage = `${this.loadout.carName.toUpperCase()} DISABLED — EJECTING!`;
        this.bannerTimer = 2.0;
        this.toggleVehicle();
      }
      return;
    }

    const dmg = Math.max(1, Math.round(rawDmg * (1 - this.loadout.damageReduction)));
    let remaining = dmg;
    if (this.playerArmor > 0) {
      const absorbed = Math.min(this.playerArmor, Math.round(dmg * 0.55));
      this.playerArmor -= absorbed;
      remaining -= absorbed;
    }
    this.playerHealth -= remaining;
    this.damageFlash = 0.75;
    this.damageSourcePos = attacker.position.clone();
    this.audio.playPlayerHurt();

    if (this.playerHealth <= 0) {
      this.clearActiveRocket();
      this.playerHealth = 0;
      this.playerDeaths += 1;
      this.currentStreak = 0;
      this.playerRespawnTimer = 3.5;
      this.isReloading = false;
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.recordKill(attacker.id, attacker.name, attacker.team, 'player', 'You', 'alpha', 'Carbine', false);
    }
  }

  private recordKill(
    killerId: string,
    killerName: string,
    killerTeam: 'alpha' | 'bravo' | 'rogue',
    victimId: string,
    victimName: string,
    victimTeam: 'alpha' | 'bravo' | 'rogue',
    weapon: string,
    headshot: boolean,
  ) {
    if (killerId === 'player') {
      this.playerKills += 1;
      this.currentStreak += 1;
      if (this.currentStreak > this.bestStreak) this.bestStreak = this.currentStreak;
      if (headshot) this.playerHeadshots += 1;
      this.playerScore += headshot ? 150 : 100;
      if (this.currentStreak >= 3) {
        this.bannerMessage = `${this.currentStreak} KILL STREAK`;
        this.bannerTimer = 2.0;
      }
    } else {
      const kBot = this.bots.find((b) => b.id === killerId);
      if (kBot) {
        kBot.kills += 1;
        kBot.score += headshot ? 150 : 100;
      }
    }

    if (this.config.mode === 'tdm') {
      if (killerTeam === 'alpha') this.alphaScore += 1;
      else this.bravoScore += 1;
    } else {
      if (killerId === 'player') {
        this.alphaScore = this.playerKills;
      }
      const topBot = Math.max(0, ...this.bots.map((b) => b.kills));
      this.bravoScore = topBot;
    }

    this.killFeed.unshift({
      id: this.nextKillId++,
      killer: killerName,
      killerTeam,
      victim: victimName,
      victimTeam,
      weapon,
      headshot,
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 5) this.killFeed.pop();

    if (this.config.mode === 'tdm') {
      if (this.alphaScore >= this.config.killTarget) {
        this.finishMatch(true, 'ALPHA SQUAD VICTORY');
      } else if (this.bravoScore >= this.config.killTarget) {
        this.finishMatch(false, 'BRAVO FORCE VICTORY');
      }
    } else {
      if (this.playerKills >= this.config.killTarget) {
        this.finishMatch(true, 'VICTORY — ARENA CHAMPION');
      } else {
        const winnerBot = this.bots.find((b) => b.kills >= this.config.killTarget);
        if (winnerBot) {
          this.finishMatch(false, `${winnerBot.name.toUpperCase()} WINS THE MATCH`);
        }
      }
    }
  }

  private finishMatch(playerWon: boolean, winnerText: string) {
    this.clearActiveRocket();
    this.clearRemoteRockets();
    this.phase = 'gameover';
    this.winnerText = winnerText;
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.keys.clear();
    this.releaseLock();
    this.onMatchEnd(playerWon, this.playerKills, this.playerHeadshots, this.bestStreak);
    this.emitHud();
  }

  private updateBots(delta: number) {
    const diffSettings = {
      recruit: { speed: 4.1, aimErr: 0.14, react: 0.48, fireRateScale: 0.72, dmgScale: 0.65 },
      tactical: { speed: 5.0, aimErr: 0.085, react: 0.3, fireRateScale: 0.9, dmgScale: 0.88 },
      veteran: { speed: 5.8, aimErr: 0.048, react: 0.18, fireRateScale: 1.05, dmgScale: 1.05 },
    }[this.config.difficulty];

    for (const bot of this.bots) {
      if (bot.flashTimer > 0) {
        bot.flashTimer -= delta;
        if (bot.flashTimer <= 0) bot.muzzleFlash.visible = false;
      }
      if (bot.firingIndicatorTimer > 0) bot.firingIndicatorTimer -= delta;

      if (!bot.alive) {
        bot.respawnTimer -= delta;
        if (bot.respawnTimer <= 0) {
          const spawn = this.pickSpawnPoint(bot.team);
          bot.position.copy(spawn);
          bot.velocity.set(0, 0, 0);
          bot.health = bot.maxHealth;
          bot.magAmmo = 30;
          bot.reloadTimer = 0;
          bot.alive = true;
          bot.root.visible = true;
          bot.root.position.copy(spawn);
          bot.waypoint = this.pickRandomWaypoint();
        }
        continue;
      }

      if (bot.reloadTimer > 0) {
        bot.reloadTimer -= delta;
        if (bot.reloadTimer <= 0) bot.magAmmo = 30;
      }

      const eyePos = _vec3A.set(bot.position.x, bot.position.y + 1.58, bot.position.z);
      const bestTarget: {
        pos: THREE.Vector3 | null;
        bot: BotAgent | null;
        isPlayer: boolean;
        dist: number;
      } = {
        pos: null,
        bot: null,
        isPlayer: false,
        dist: Infinity,
      };

      const considerTarget = (pos: THREE.Vector3, isPlayer: boolean, tBot: BotAgent | null) => {
        const dist = eyePos.distanceTo(pos);
        if (dist > 78 || dist >= bestTarget.dist) return;
        _vec3B.subVectors(pos, eyePos).normalize();
        this.raycaster.set(eyePos, _vec3B);
        this.raycaster.far = dist;
        const hits = this.raycaster.intersectObjects(this.arena.bulletBlockers, true);
        if (hits.length === 0) {
          bestTarget.dist = dist;
          bestTarget.pos = pos.clone();
          bestTarget.isPlayer = isPlayer;
          bestTarget.bot = tBot;
        }
      };

      if (this.phase === 'playing' && this.playerRespawnTimer <= 0 && (this.config.mode === 'ffa' || bot.team !== 'alpha')) {
        considerTarget(new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.38, this.playerPos.z), true, null);
      }

      for (const other of this.bots) {
        if (other === bot || !other.alive) continue;
        if (this.config.mode === 'tdm' && other.team === bot.team) continue;
        considerTarget(new THREE.Vector3(other.position.x, other.position.y + 1.38, other.position.z), false, other);
      }

      let desiredMoveX = 0;
      let desiredMoveZ = 0;

      const targetVec = bestTarget.pos;
      if (targetVec) {
        bot.state = bot.health < 35 ? 'cover' : 'engage';
        const dx = targetVec.x - bot.position.x;
        const dz = targetVec.z - bot.position.z;
        const targetYaw = Math.atan2(dx, dz);
        bot.yaw = lerpAngle(bot.yaw, targetYaw, 8 * delta);

        bot.strafeTimer -= delta;
        if (bot.strafeTimer <= 0) {
          bot.strafeDir = -bot.strafeDir;
          bot.strafeTimer = 1.0 + Math.random() * 1.4;
        }

        const strafeX = Math.cos(bot.yaw) * bot.strafeDir;
        const strafeZ = -Math.sin(bot.yaw) * bot.strafeDir;
        const fwdX = Math.sin(bot.yaw);
        const fwdZ = Math.cos(bot.yaw);

        const pushDir = bot.state === 'cover' ? -0.8 : bestTarget.dist > 20 ? 0.75 : bestTarget.dist < 8 ? -0.65 : 0.1;
        desiredMoveX = fwdX * pushDir + strafeX * 0.85;
        desiredMoveZ = fwdZ * pushDir + strafeZ * 0.85;

        if (this.phase === 'playing') {
          if (bot.reactionTimer > 0) {
            bot.reactionTimer -= delta;
          } else if (bot.reloadTimer <= 0) {
            if (bot.fireCooldown > 0) bot.fireCooldown -= delta;
            if (bot.burstPause > 0) {
              bot.burstPause -= delta;
            } else if (bot.fireCooldown <= 0) {
              this.fireBotWeapon(bot, targetVec, bestTarget.isPlayer, bestTarget.bot, diffSettings);
            }
          }
        }
      } else {
        bot.state = 'patrol';
        bot.reactionTimer = diffSettings.react;
        bot.waypointTimer -= delta;
        const toWpX = bot.waypoint.x - bot.position.x;
        const toWpZ = bot.waypoint.z - bot.position.z;
        const wpDist = Math.hypot(toWpX, toWpZ);

        if (wpDist < 1.8 || bot.waypointTimer <= 0) {
          bot.waypoint = this.pickRandomWaypoint();
          bot.waypointTimer = 5 + Math.random() * 4;
        } else {
          desiredMoveX = toWpX / wpDist;
          desiredMoveZ = toWpZ / wpDist;
          const targetYaw = Math.atan2(desiredMoveX, desiredMoveZ);
          bot.yaw = lerpAngle(bot.yaw, targetYaw, 6 * delta);
        }
      }

      const dMag = Math.hypot(desiredMoveX, desiredMoveZ);
      if (dMag > 0.01) {
        desiredMoveX = (desiredMoveX / dMag) * diffSettings.speed;
        desiredMoveZ = (desiredMoveZ / dMag) * diffSettings.speed;
      }

      bot.velocity.x = THREE.MathUtils.damp(bot.velocity.x, desiredMoveX, 10, delta);
      bot.velocity.z = THREE.MathUtils.damp(bot.velocity.z, desiredMoveZ, 10, delta);
      bot.velocity.y -= 20 * delta;

      const prevX = bot.position.x;
      const prevZ = bot.position.z;
      bot.position.x += bot.velocity.x * delta;
      bot.position.z += bot.velocity.z * delta;
      bot.position.y += bot.velocity.y * delta;

      this.resolveHorizontalCollisions(bot.position, 0.45, 1.8);
      const floorY = this.getFloorHeightAt(bot.position.x, bot.position.z, bot.position.y);
      if (bot.position.y <= floorY) {
        bot.position.y = floorY;
        bot.velocity.y = 0;
      }

      const moved = Math.hypot(bot.position.x - prevX, bot.position.z - prevZ);
      if (bot.state === 'patrol' && moved < 0.015 && dMag > 0.5) {
        bot.waypoint = this.pickRandomWaypoint();
      }

      bot.root.position.copy(bot.position);
      bot.root.rotation.y = bot.yaw;

      const moveSpeed = Math.hypot(bot.velocity.x, bot.velocity.z);
      if (moveSpeed > 0.5) {
        bot.stridePhase += delta * moveSpeed * 2.1;
        const swing = Math.sin(bot.stridePhase) * 0.55;
        bot.leftLeg.rotation.x = swing;
        bot.rightLeg.rotation.x = -swing;
      } else {
        bot.leftLeg.rotation.x = THREE.MathUtils.damp(bot.leftLeg.rotation.x, 0, 10, delta);
        bot.rightLeg.rotation.x = THREE.MathUtils.damp(bot.rightLeg.rotation.x, 0, 10, delta);
      }
    }
  }

  private fireBotWeapon(
    bot: BotAgent,
    targetPos: THREE.Vector3,
    targetIsPlayer: boolean,
    targetBot: BotAgent | null,
    diff: { aimErr: number; fireRateScale: number; dmgScale: number },
  ) {
    bot.magAmmo -= 1;
    bot.fireCooldown = 0.14 / diff.fireRateScale;
    bot.burstRemaining = bot.burstRemaining > 0 ? bot.burstRemaining - 1 : 3 + Math.floor(Math.random() * 3);
    if (bot.burstRemaining === 0) {
      bot.burstPause = 0.35 + Math.random() * 0.45;
    }
    if (bot.magAmmo <= 0) {
      bot.reloadTimer = 1.8;
    }

    bot.muzzleFlash.visible = true;
    bot.flashTimer = 0.045;
    bot.firingIndicatorTimer = 0.8;

    bot.muzzlePoint.getWorldPosition(_vec3C);
    const distToPlayer = _vec3C.distanceTo(this.camera.position);
    this.audio.playGunshot('rifle', Math.max(0.08, 1 - distToPlayer / 48));

    _vec3D.subVectors(targetPos, _vec3C).normalize();
    _vec3D.x += (Math.random() - 0.5) * diff.aimErr;
    _vec3D.y += (Math.random() - 0.5) * diff.aimErr * 0.8;
    _vec3D.z += (Math.random() - 0.5) * diff.aimErr;
    _vec3D.normalize();

    const endPoint = _vec3C.clone().addScaledVector(_vec3D, 45);
    this.raycaster.set(_vec3C, _vec3D);
    this.raycaster.far = 55;
    const wallHits = this.raycaster.intersectObjects(this.arena.bulletBlockers, true);
    const wallDist = wallHits.length > 0 ? wallHits[0].distance : 55;

    if (targetIsPlayer) {
      const pCenter = new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.25, this.playerPos.z);
      const pDist = _vec3C.distanceTo(pCenter);
      if (pDist < wallDist) {
        const closest = new THREE.Vector3();
        this.raycaster.ray.closestPointToPoint(pCenter, closest);
        if (closest.distanceTo(pCenter) < (this.inVehicle ? 1.55 : 0.48)) {
          this.effects.spawnTracer(_vec3C, closest, 0xff6b57);
          this.applyDamageToPlayer(Math.round(11 * diff.dmgScale), bot);
          return;
        }
      }
    } else if (targetBot && targetBot.alive) {
      const bHits = this.raycaster.intersectObjects([targetBot.headHitbox, targetBot.bodyHitbox], false);
      if (bHits.length > 0 && bHits[0].distance < wallDist) {
        const isHead = bHits[0].object.userData.zone === 'head';
        this.effects.spawnTracer(_vec3C, bHits[0].point, 0xff6b57);
        this.effects.spawnImpact(bHits[0].point, new THREE.Vector3(0, 1, 0), 'blood');
        this.applyDamageToBot(
          targetBot,
          Math.round((isHead ? 28 : 14) * diff.dmgScale),
          bot.id,
          bot.name,
          bot.team,
          'Carbine',
          isHead,
        );
        return;
      }
    }

    if (wallHits.length > 0) {
      this.effects.spawnTracer(_vec3C, wallHits[0].point, 0xff6b57);
      const normal = wallHits[0].face
        ? wallHits[0].face.normal.clone().transformDirection(wallHits[0].object.matrixWorld)
        : new THREE.Vector3(0, 1, 0);
      this.effects.spawnImpact(wallHits[0].point, normal, this.classifyWallMaterial(wallHits[0].point));
    } else {
      this.effects.spawnTracer(_vec3C, endPoint, 0xff6b57);
    }
  }

  private updatePickups(delta: number, elapsed: number) {
    for (const p of this.arena.pickups) {
      if (p.cooldown > 0) {
        p.cooldown = Math.max(0, p.cooldown - delta);
        p.mesh.visible = false;
        (p.ring.material as THREE.MeshBasicMaterial).opacity = 0.18;
      } else {
        p.mesh.visible = true;
        p.mesh.children[0].rotation.y = elapsed * 1.8;
        p.mesh.children[0].position.y = 0.55 + Math.sin(elapsed * 3) * 0.08;
        (p.ring.material as THREE.MeshBasicMaterial).opacity = 0.82;
      }
    }
  }

  private updateMenuCamera(delta: number, elapsed: number) {
    for (const key of ['rifle', 'smg', 'pistol', 'rocket'] as WeaponId[]) {
      this.weapons[key].root.visible = false;
    }

    if (this.menuViewMode === 'flyover') {
      this.showcaseGroup.visible = false;
      const r = 52;
      const angle = elapsed * 0.14;
      this.camera.position.set(Math.cos(angle) * r, 24.5 + Math.sin(elapsed * 0.25) * 2.2, Math.sin(angle) * r);
      this.camera.lookAt(0, 2.5, 0);
      if (Math.abs(this.camera.fov - 70) > 0.2) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 70, 8, delta);
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    this.showcaseGroup.visible = true;

    // Gentle idle turntable motion when not actively dragging
    if (!this.isDraggingShowcase) {
      const idleRate = this.showcaseFocus === 'kit' ? 0.1 : 0.04;
      this.showcaseYaw += delta * idleRate;
    }

    // Idle operator breathing & subtle rifle inspection sway
    if (this.showcaseOperator) {
      this.showcaseOperator.torsoGroup.position.y = 1.0 + Math.sin(elapsed * 2.1) * 0.012;
      this.showcaseOperator.headGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.12;
    }

    const baseY = this.showcaseStageY;
    const isWide = (this.container.clientWidth || window.innerWidth) >= 1024;
    let subjX = 0;
    let subjY = baseY + 1.15;
    let subjZ = 0;
    let dist = 6.6;
    let targetFov = 44;
    let leftOffset = isWide ? -1.1 : 0;

    if (this.showcaseFocus === 'weapon') {
      subjX = -1.1;
      subjY = baseY + 1.32;
      subjZ = 1.05;
      dist = 2.25;
      targetFov = 38;
      leftOffset = isWide ? -0.45 : 0;
    } else if (this.showcaseFocus === 'gear') {
      subjX = -1.15;
      subjY = baseY + 0.98;
      subjZ = 0.95;
      dist = 3.2;
      targetFov = 42;
      leftOffset = isWide ? -0.6 : 0;
    } else if (this.showcaseFocus === 'vehicle') {
      subjX = 1.35;
      subjY = baseY + 0.95;
      subjZ = -0.75;
      dist = 5.1;
      targetFov = 44;
      leftOffset = isWide ? -0.95 : 0;
    }

    const horizDist = Math.cos(this.showcasePitch) * dist;
    const vertDist = Math.sin(this.showcasePitch) * dist;
    const camX = subjX + Math.sin(this.showcaseYaw) * horizDist;
    const camZ = subjZ + Math.cos(this.showcaseYaw) * horizDist;
    const camY = subjY + 0.35 + vertDist;

    // Offset lookAt along camera-left vector so the subject sits cleanly right of the docked Hangar drawer
    const camRightX = Math.cos(this.showcaseYaw);
    const camRightZ = -Math.sin(this.showcaseYaw);

    _vec3A.set(camX + camRightX * leftOffset, camY, camZ + camRightZ * leftOffset);
    _vec3B.set(subjX + camRightX * leftOffset, subjY, subjZ + camRightZ * leftOffset);

    this.showcaseCamPos.x = THREE.MathUtils.damp(this.showcaseCamPos.x, _vec3A.x, 8, delta);
    this.showcaseCamPos.y = THREE.MathUtils.damp(this.showcaseCamPos.y, _vec3A.y, 8, delta);
    this.showcaseCamPos.z = THREE.MathUtils.damp(this.showcaseCamPos.z, _vec3A.z, 8, delta);

    this.showcaseCamTarget.x = THREE.MathUtils.damp(this.showcaseCamTarget.x, _vec3B.x, 8, delta);
    this.showcaseCamTarget.y = THREE.MathUtils.damp(this.showcaseCamTarget.y, _vec3B.y, 8, delta);
    this.showcaseCamTarget.z = THREE.MathUtils.damp(this.showcaseCamTarget.z, _vec3B.z, 8, delta);

    this.camera.position.copy(this.showcaseCamPos);
    this.camera.lookAt(this.showcaseCamTarget);

    if (Math.abs(this.camera.fov - targetFov) > 0.15) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 8, delta);
      this.camera.updateProjectionMatrix();
    }
  }

  private emitHud() {
    const spec = this.getSpecForSlot(this.activeWeapon);
    const speedFactor = Math.hypot(this.playerVel.x, this.playerVel.z) / 9.4;
    const crosshairSpread =
      (THREE.MathUtils.lerp(spec.hipSpread, spec.adsSpread, this.adsAlpha) * (1 + speedFactor * 0.8) +
        this.recoilPitchOffset * 0.45) *
      950;

    let damageAngleRad: number | null = null;
    if (this.damageFlash > 0.05 && this.damageSourcePos) {
      const dx = this.damageSourcePos.x - this.playerPos.x;
      const dz = this.damageSourcePos.z - this.playerPos.z;
      const worldAngle = Math.atan2(dx, -dz);
      damageAngleRad = worldAngle + this.playerYaw;
    }

    const radarBlips: RadarBlip[] = this.pvpActive
      ? Array.from(this.remotePlayers.values())
          .filter((r) => r.summary.alive)
          .map((r) => ({
            id: r.id,
            x: r.currentPos.x,
            z: r.currentPos.z,
            team: r.summary.team,
            firing: r.firingTimer > 0,
          }))
      : this.bots
          .filter((b) => b.alive)
          .map((b) => ({
            id: b.id,
            x: b.position.x,
            z: b.position.z,
            team: b.team,
            firing: b.firingIndicatorTimer > 0,
          }));

    const scoreboard: CombatantStat[] = this.pvpActive && this.pvpRoom
      ? this.pvpRoom.players
          .map((p) => ({
            id: p.id,
            name: p.id === this.pvpSelfId ? `${p.callsign} (You)` : p.callsign,
            team: p.team,
            isPlayer: p.id === this.pvpSelfId,
            kills: p.kills,
            deaths: p.deaths,
            assists: 0,
            score: p.score,
            alive: p.alive,
          }))
          .sort((a, b) => b.score - a.score || b.kills - a.kills)
      : [
          {
            id: 'player',
            name: 'You (Commander)',
            team: this.pvpSelfTeam,
            isPlayer: true,
            kills: this.playerKills,
            deaths: this.playerDeaths,
            assists: 0,
            score: this.playerScore,
            alive: this.playerRespawnTimer <= 0,
          },
          ...this.bots.map((b) => ({
            id: b.id,
            name: b.name,
            team: b.team,
            isPlayer: false,
            kills: b.kills,
            deaths: b.deaths,
            assists: b.assists,
            score: b.score,
            alive: b.alive,
          })),
        ].sort((a, b) => b.score - a.score || b.kills - a.kills);

    const hudAlphaScore = this.pvpActive
      ? this.config.mode === 'tdm'
        ? this.alphaScore
        : this.playerKills
      : this.alphaScore;
    const hudBravoScore = this.pvpActive && this.config.mode === 'ffa'
      ? Math.max(0, ...(this.pvpRoom?.players.filter((p) => p.id !== this.pvpSelfId).map((p) => p.kills) ?? [0]))
      : this.bravoScore;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const projectedHits: FloatingHitMarker[] = [];
    for (const fh of this.floatingHits) {
      _vec3A.copy(fh.worldPos);
      _vec3A.y += fh.age * 1.1;
      _vec3A.project(this.camera);
      if (_vec3A.z < 1) {
        projectedHits.push({
          id: fh.id,
          x: ((_vec3A.x + 1) / 2) * w,
          y: ((-_vec3A.y + 1) / 2) * h,
          damage: fh.damage,
          headshot: fh.headshot,
          age: fh.age,
        });
      }
    }

    const nearVehicle =
      !this.inVehicle &&
      !!this.vehicle &&
      this.vehicle.armor > 0 &&
      this.playerPos.distanceTo(this.vehicle.position) <= 4.5;

    this.onHudUpdate({
      phase: this.phase,
      health: Math.ceil(this.playerHealth),
      maxHealth: this.playerMaxHealth,
      armor: Math.ceil(this.playerArmor),
      maxArmor: this.playerMaxArmor,
      stamina: Math.round(this.playerStamina),
      isSprinting: (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && this.playerStamina > 2,
      isCrouching: this.crouchAlpha > 0.5,
      isAds: this.adsAlpha > 0.5,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? 1 - this.reloadTimer / spec.reloadTime : 0,
      activeWeapon: this.activeWeapon,
      activeWeaponName: spec.shortName,
      activeWeaponCaliber: spec.caliber,
      activeWeaponFireMode: spec.fireMode,
      weapons: {
        rifle: { ...this.weaponAmmo.rifle },
        smg: { ...this.weaponAmmo.smg },
        pistol: { ...this.weaponAmmo.pistol },
        rocket: { ...this.weaponAmmo.rocket },
      },
      crosshairSpread,
      hitmarkerKind: this.hitmarkerKind,
      damageFlash: this.damageFlash,
      damageAngleRad,
      playerPos: { x: this.playerPos.x, z: this.playerPos.z, yaw: this.playerYaw },
      playerTeam: this.pvpActive ? this.pvpSelfTeam : this.config.mode === 'tdm' ? 'alpha' : 'rogue',
      radarBlips,
      alphaScore: hudAlphaScore,
      bravoScore: hudBravoScore,
      killTarget: this.config.killTarget,
      matchTimeRemaining: Math.max(0, Math.ceil(this.matchTimeRemaining)),
      respawnTimer: Math.max(0, this.playerRespawnTimer),
      killFeed: [...this.killFeed],
      scoreboard,
      floatingHits: projectedHits,
      pointerLocked: this.pointerLocked,
      bannerMessage: this.bannerMessage,
      winnerText: this.winnerText,
      inVehicle: this.inVehicle,
      nearVehicle,
      vehicleName: this.loadout.carName,
      vehicleSpeedKmh: this.vehicle ? Math.round(Math.abs(this.vehicle.speed) * 3.6) : 0,
      vehicleArmor: this.vehicle ? Math.ceil(this.vehicle.armor) : 0,
      vehicleMaxArmor: this.vehicle ? this.vehicle.maxArmor : 100,
      mapId: this.arena.mapId,
      arenaHalfSize: this.arena.arenaHalfSize,
      minimapStructures: this.arena.minimapStructures,
      rocketUnlocked: this.loadout.rocketUnlocked,
      guidingRocket: Boolean(this.activeRocket && !this.activeRocket.detonated),
      rocketFuelPct: this.activeRocket
        ? Math.max(0, Math.round((this.activeRocket.life / this.activeRocket.maxLife) * 100))
        : 0,
      rocketSpeedKmh: this.activeRocket ? Math.round(this.activeRocket.speed * 3.6) : 0,
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;

      const delta = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.elapsedTime;

      if (this.phase === 'playing') {
        const showGun = !this.inVehicle && !this.activeRocket && this.playerRespawnTimer <= 0;
        for (const key of ['rifle', 'smg', 'pistol', 'rocket'] as WeaponId[]) {
          this.weapons[key].root.visible = showGun && key === this.activeWeapon;
        }
        this.updatePlayer(delta);
        if (this.pvpActive) {
          this.updateRemotePlayers(delta);
          this.updateRemoteRockets(delta);
          this.pvpStateAccum += delta;
          if (this.pvpStateAccum >= 0.04) {
            this.pvpStateAccum = 0;
            this.pvpCallbacks.onPvpStateBroadcast?.({
              x: this.playerPos.x,
              y: this.playerPos.y,
              z: this.playerPos.z,
              yaw: this.playerYaw,
              pitch: this.playerPitch,
              weaponSlot: this.activeWeapon,
              isCrouching: this.crouchAlpha > 0.5,
              isAds: this.adsAlpha > 0.5,
              isSprinting: (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && this.playerStamina > 2,
              inVehicle: this.inVehicle,
              carX: this.vehicle ? this.vehicle.position.x : this.arena.vehicleSpawn.x,
              carZ: this.vehicle ? this.vehicle.position.z : this.arena.vehicleSpawn.z,
              carYaw: this.vehicle ? this.vehicle.yaw : 0,
              carSpeed: this.vehicle ? this.vehicle.speed : 0,
            });
          }
        } else {
          this.updateBots(delta);
          this.matchTimeRemaining -= delta;
          if (this.matchTimeRemaining <= 0) {
            const playerWon = this.alphaScore >= this.bravoScore;
            this.finishMatch(playerWon, playerWon ? 'TIME UP — VICTORY' : 'TIME UP — DEFEAT');
          }
        }
        this.updatePickups(delta, elapsed);
        this.effects.update(delta);
      } else if (this.phase === 'paused' && this.pvpActive) {
        this.updateRemotePlayers(delta);
        this.updateRemoteRockets(delta);
        this.effects.update(delta);
        this.updatePickups(delta, elapsed);
      } else if (this.phase === 'menu') {
        this.updateMenuCamera(delta, elapsed);
        if (!this.pvpActive && this.menuViewMode === 'flyover') {
          this.updateBots(delta);
        }
        this.updatePickups(delta, elapsed);
      }

      if (this.hitmarkerTimer > 0) {
        this.hitmarkerTimer -= delta;
        if (this.hitmarkerTimer <= 0) this.hitmarkerKind = 'none';
      }
      if (this.damageFlash > 0) {
        this.damageFlash = Math.max(0, this.damageFlash - delta * 1.9);
      }
      if (this.bannerTimer > 0) {
        this.bannerTimer -= delta;
        if (this.bannerTimer <= 0) this.bannerMessage = null;
      }
      for (let i = this.floatingHits.length - 1; i >= 0; i--) {
        this.floatingHits[i].age += delta;
        if (this.floatingHits[i].age > 0.7) {
          this.floatingHits.splice(i, 1);
        }
      }

      const now = performance.now();
      this.killFeed = this.killFeed.filter((k) => now - k.timestamp < 4500);

      if (!this.contextLost) {
        this.renderer.render(this.scene, this.camera);
      }

      this.hudEmitAccum += delta;
      if (this.hudEmitAccum >= 0.04) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('contextmenu', this.handleContextMenu);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.releaseLock();
    this.clearActiveRocket();
    this.clearRemoteRockets();
    this.clearRemotePlayers();
    this.effects.dispose();
    this.arena.dispose();
    this.textures.dispose();
    this.currentSkin?.dispose();
    this.showcaseSkin?.dispose();
    this.audio.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * Math.min(1, t);
}
