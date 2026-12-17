import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildTacticalArena, type ArenaData } from './arena';
import { SoundEngine } from './audio';
import { createBotAgent, type BotAgent } from './bots';
import { EffectsManager } from './effects';
import { computeEffectiveLoadout, DEFAULT_EQUIPPED_LOADOUT } from './rpgCatalog';
import { createSkinMaterials, type SkinMaterialSet } from './skins';
import { createTacticalTextures, type TacticalTextures } from './textures';
import {
  type CombatantStat,
  type EffectiveCombatLoadout,
  type FloatingHitMarker,
  type HudSnapshot,
  type KillFeedEntry,
  type MatchConfig,
  type MatchPhase,
  type RadarBlip,
  type WeaponId,
  type WeaponSpec,
} from './types';
import { createVehicleRig, type VehicleRig } from './vehicles';
import { applyWeaponSkin, createWeaponViewmodels, type WeaponRig } from './weapons';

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
  private isSoftwareGl: boolean;

  private textures: TacticalTextures;
  private currentSkin: SkinMaterialSet | null = null;
  private arena: ArenaData;
  private weapons: Record<WeaponId, WeaponRig>;
  private vehicle: VehicleRig | null = null;
  private effects: EffectsManager;
  public audio: SoundEngine;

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
  private playerPos = new THREE.Vector3(0, 0, 28);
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
  ) {
    this.container = container;
    this.config = { ...initialConfig };
    this.loadout = initialLoadout ?? computeEffectiveLoadout(DEFAULT_EQUIPPED_LOADOUT);
    this.onHudUpdate = onHudUpdate;
    this.onMatchEnd = onMatchEnd;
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
    this.camera = new THREE.PerspectiveCamera(75, aspect, 0.05, 320);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.viewmodelGroup = new THREE.Group();
    this.camera.add(this.viewmodelGroup);

    this.muzzleLight = new THREE.PointLight(0xffb84d, 0, 8, 2);
    this.muzzleLight.position.set(0.15, -0.05, -0.7);
    this.camera.add(this.muzzleLight);

    // 5. Three-Point Sun & Cool Sky Hemisphere Rig
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x5c5346, 0.72);
    this.scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    sunLight.position.set(34, 52, 26);
    sunLight.castShadow = !this.isSoftwareGl;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 140;
    const d = 42;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    this.scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x8bb6e8, 0.55);
    rimLight.position.set(-32, 24, -30);
    this.scene.add(rimLight);

    // 6. Textures, Arena, Weapons, Vehicle, Effects
    this.textures = createTacticalTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.arena = buildTacticalArena(this.textures);
    this.scene.add(this.arena.group);

    this.weapons = createWeaponViewmodels(this.textures);
    for (const key of ['rifle', 'smg', 'pistol'] as WeaponId[]) {
      const rig = this.weapons[key];
      rig.root.visible = key === this.activeWeapon;
      this.viewmodelGroup.add(rig.root);
    }

    this.applyLoadoutVisuals();

    this.effects = new EffectsManager(this.scene);

    // Spawn preview bots for menu flyover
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
    return this.loadout.sidearmSpec;
  }

  private applyLoadoutVisuals() {
    this.currentSkin?.dispose();
    this.currentSkin = createSkinMaterials(
      this.loadout.skinTheme,
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    applyWeaponSkin(this.weapons, this.currentSkin);

    if (this.vehicle) {
      this.scene.remove(this.vehicle.root);
    }
    const carSpawn = new THREE.Vector3(-10, 0, 26);
    this.vehicle = createVehicleRig(
      this.loadout.carId,
      carSpawn,
      this.currentSkin,
      this.loadout.carMaxArmor,
    );
    this.vehicle.yaw = 0;
    this.scene.add(this.vehicle.root);
  }

  public setLoadout(nextLoadout: EffectiveCombatLoadout) {
    this.loadout = nextLoadout;
    this.playerMaxHealth = nextLoadout.maxHealth;
    this.playerMaxArmor = nextLoadout.maxArmor;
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

  public startNewMatch(config: MatchConfig, loadoutOverride?: EffectiveCombatLoadout) {
    this.config = { ...config };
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

    this.applyLoadoutVisuals();
    this.spawnMatchEntities();
    this.respawnPlayer();
    this.phase = 'playing';
    this.bannerMessage = config.mode === 'tdm' ? 'TEAM DEATHMATCH — ELIMINATE HOSTILES' : 'FREE-FOR-ALL — ALL UNITS HOSTILE';
    this.bannerTimer = 3.2;
    this.requestLock();
    this.emitHud();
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
      const bot = createBotAgent(i, team, spawn);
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
    this.playerPos.copy(spawn);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = this.config.mode === 'tdm' ? 0 : Math.atan2(-spawn.x, -spawn.z);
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

    this.weaponAmmo = {
      rifle: { mag: this.loadout.primarySpec.magSize, reserve: this.loadout.primarySpec.reserveMax },
      smg: { mag: this.loadout.smgSpec.magSize, reserve: this.loadout.smgSpec.reserveMax },
      pistol: { mag: this.loadout.sidearmSpec.magSize, reserve: this.loadout.sidearmSpec.reserveMax },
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

    if (e.code === 'KeyE') {
      this.toggleVehicle();
      return;
    }

    if (!this.inVehicle) {
      if (e.code === 'Digit1') this.switchWeapon('rifle');
      if (e.code === 'Digit2') this.switchWeapon('smg');
      if (e.code === 'Digit3') this.switchWeapon('pistol');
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
    if (this.phase !== 'playing' || this.inVehicle) return;
    const order: WeaponId[] = ['rifle', 'smg', 'pistol'];
    const idx = order.indexOf(this.activeWeapon);
    const nextIdx = (idx + (e.deltaY > 0 ? 1 : 2)) % order.length;
    this.switchWeapon(order[nextIdx]);
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    if ((e.target as HTMLElement)?.closest('button, input, select')) return;

    this.audio.unlock();
    if (!this.pointerLocked) {
      this.requestLock();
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
    } else if (e.button === 2) {
      this.mouseDownRight = false;
    }
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing' || this.playerRespawnTimer > 0) return;
    if (!this.pointerLocked && !this.isDraggingLook) return;

    const sens = 0.0022 * this.config.sensitivity * (this.adsAlpha > 0.5 ? 0.65 : 1);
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

    // Ramming enemy bots at speed!
    if (Math.abs(v.speed) > 4.5) {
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
      this.playerRespawnTimer -= delta;
      if (this.playerRespawnTimer <= 0) {
        this.respawnPlayer();
      }
      return;
    }

    if (this.inVehicle && this.vehicle) {
      this.updateVehicleDriving(delta);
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
    const botHits = this.raycaster.intersectObjects(this.botHitboxes, false);

    const wallDist = wallHits.length > 0 ? wallHits[0].distance : spec.range;
    let chosenBotHit: THREE.Intersection | null = null;

    for (const hit of botHits) {
      if (hit.distance >= wallDist) break;
      const bot = this.bots.find((b) => b.id === hit.object.userData.botId);
      if (!bot || !bot.alive) continue;
      if (this.config.mode === 'tdm' && bot.team === 'alpha') continue;
      chosenBotHit = hit;
      break;
    }

    rig.muzzlePoint.getWorldPosition(_vec3A);
    const tracerCol = spec.tracerColor ?? 0xffd27a;

    if (chosenBotHit) {
      const bot = this.bots.find((b) => b.id === chosenBotHit!.object.userData.botId)!;
      const isHead = chosenBotHit.object.userData.zone === 'head';
      const falloff = chosenBotHit.distance > 40 ? Math.max(0.65, 1 - (chosenBotHit.distance - 40) / 100) : 1;
      const dmg = Math.round(spec.damage * (isHead ? spec.headshotMultiplier : 1) * falloff);

      this.effects.spawnTracer(_vec3A, chosenBotHit.point, tracerCol);
      this.effects.spawnImpact(chosenBotHit.point, new THREE.Vector3(0, 1, 0), 'blood');

      const killed = this.applyDamageToBot(bot, dmg, 'player', 'You', 'alpha', spec.shortName, isHead);
      this.hitmarkerKind = killed ? 'kill' : isHead ? 'head' : 'body';
      this.hitmarkerTimer = 0.22;
      this.audio.playHitmarker(this.hitmarkerKind);
      this.spawnFloatingDamage(chosenBotHit.point, dmg, isHead);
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

    if (ammo.mag === 0 && ammo.reserve > 0) {
      this.startReload();
    }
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
        if (dist > 54 || dist >= bestTarget.dist) return;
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

  private updateMenuCamera(elapsed: number) {
    const r = 30;
    const angle = elapsed * 0.16;
    this.camera.position.set(Math.cos(angle) * r, 13.5 + Math.sin(elapsed * 0.3) * 1.5, Math.sin(angle) * r);
    this.camera.lookAt(0, 2.2, 0);
    for (const key of ['rifle', 'smg', 'pistol'] as WeaponId[]) {
      this.weapons[key].root.visible = false;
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

    const radarBlips: RadarBlip[] = this.bots
      .filter((b) => b.alive)
      .map((b) => ({
        id: b.id,
        x: b.position.x,
        z: b.position.z,
        team: b.team,
        firing: b.firingIndicatorTimer > 0,
      }));

    const playerStat: CombatantStat = {
      id: 'player',
      name: 'You (Commander)',
      team: 'alpha',
      isPlayer: true,
      kills: this.playerKills,
      deaths: this.playerDeaths,
      assists: 0,
      score: this.playerScore,
      alive: this.playerRespawnTimer <= 0,
    };

    const botStats: CombatantStat[] = this.bots.map((b) => ({
      id: b.id,
      name: b.name,
      team: b.team,
      isPlayer: false,
      kills: b.kills,
      deaths: b.deaths,
      assists: b.assists,
      score: b.score,
      alive: b.alive,
    }));

    const scoreboard: CombatantStat[] = [playerStat, ...botStats].sort(
      (a, b) => b.score - a.score || b.kills - a.kills,
    );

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
      },
      crosshairSpread,
      hitmarkerKind: this.hitmarkerKind,
      damageFlash: this.damageFlash,
      damageAngleRad,
      playerPos: { x: this.playerPos.x, z: this.playerPos.z, yaw: this.playerYaw },
      radarBlips,
      alphaScore: this.alphaScore,
      bravoScore: this.bravoScore,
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
        const showGun = !this.inVehicle && this.playerRespawnTimer <= 0;
        for (const key of ['rifle', 'smg', 'pistol'] as WeaponId[]) {
          this.weapons[key].root.visible = showGun && key === this.activeWeapon;
        }
        this.updatePlayer(delta);
        this.updateBots(delta);
        this.updatePickups(delta, elapsed);
        this.effects.update(delta);

        this.matchTimeRemaining -= delta;
        if (this.matchTimeRemaining <= 0) {
          const playerWon = this.alphaScore >= this.bravoScore;
          this.finishMatch(playerWon, playerWon ? 'TIME UP — VICTORY' : 'TIME UP — DEFEAT');
        }
      } else if (this.phase === 'menu') {
        this.updateMenuCamera(elapsed);
        this.updateBots(delta);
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
    this.effects.dispose();
    this.textures.dispose();
    this.currentSkin?.dispose();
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
