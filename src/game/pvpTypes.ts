import type { CarId, Difficulty, GameMode, MapId, SkinThemeId, WeaponId } from './types.ts';

export const PVP_MAX_PLAYERS = 10;

export type PvpTeam = 'alpha' | 'bravo' | 'rogue';
export type PvpRoomPhase = 'lobby' | 'playing' | 'gameover';

export interface PvpRoomConfig {
  mapId: MapId;
  mode: GameMode;
  difficulty: Difficulty;
  killTarget: number;
  fillBots: number;
}

export interface PvpPlayerTransform {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  weaponSlot: WeaponId;
  isCrouching: boolean;
  isAds: boolean;
  isSprinting: boolean;
  inVehicle: boolean;
  carX: number;
  carZ: number;
  carYaw: number;
  carSpeed: number;
}

export interface PvpPlayerSummary {
  id: string;
  callsign: string;
  level: number;
  team: PvpTeam;
  isHost: boolean;
  skinTheme: SkinThemeId;
  carId: CarId;
  primaryGunName: string;
  maxHealth: number;
  maxArmor: number;
  health: number;
  armor: number;
  alive: boolean;
  respawnTimer: number;
  kills: number;
  deaths: number;
  score: number;
  transform: PvpPlayerTransform;
}

export interface PvpKillFeedEvent {
  id: number;
  killer: string;
  killerTeam: PvpTeam;
  victim: string;
  victimTeam: PvpTeam;
  weapon: string;
  headshot: boolean;
  timestamp: number;
}

export interface PvpRoomSnapshot {
  code: string;
  phase: PvpRoomPhase;
  config: PvpRoomConfig;
  hostId: string;
  alphaScore: number;
  bravoScore: number;
  matchTimeRemaining: number;
  winnerText: string | null;
  winnerTeam: PvpTeam | 'draw' | null;
  winnerId: string | null;
  players: PvpPlayerSummary[];
}

export interface PvpJoinProfilePayload {
  callsign: string;
  level: number;
  skinTheme: SkinThemeId;
  carId: CarId;
  primaryGunName: string;
  maxHealth: number;
  maxArmor: number;
  damageReduction: number;
}

export type ClientToServerMessage =
  | {
      type: 'room:create';
      profile: PvpJoinProfilePayload;
      config?: Partial<PvpRoomConfig>;
    }
  | {
      type: 'room:join';
      code: string;
      profile: PvpJoinProfilePayload;
    }
  | {
      type: 'room:leave';
    }
  | {
      type: 'room:update_profile';
      profile: PvpJoinProfilePayload;
    }
  | {
      type: 'room:update_config';
      config: Partial<PvpRoomConfig>;
    }
  | {
      type: 'room:switch_team';
      team: PvpTeam;
    }
  | {
      type: 'room:start_match';
    }
  | {
      type: 'room:return_lobby';
    }
  | {
      type: 'player:state';
      transform: PvpPlayerTransform;
    }
  | {
      type: 'player:fire';
      ox: number;
      oy: number;
      oz: number;
      dx: number;
      dy: number;
      dz: number;
      tracerColor: number;
    }
  | {
      type: 'player:hit';
      targetId: string;
      damage: number;
      headshot: boolean;
      weapon: string;
    }
  | {
      type: 'rocket:state';
      active: boolean;
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
    }
  | {
      type: 'rocket:explode';
      x: number;
      y: number;
      z: number;
    };

export type ServerToClientMessage =
  | {
      type: 'welcome';
      selfId: string;
    }
  | {
      type: 'room:error';
      message: string;
    }
  | {
      type: 'room:snapshot';
      room: PvpRoomSnapshot;
    }
  | {
      type: 'room:left';
    }
  | {
      type: 'player:fired';
      shooterId: string;
      ox: number;
      oy: number;
      oz: number;
      dx: number;
      dy: number;
      dz: number;
      tracerColor: number;
    }
  | {
      type: 'player:damaged';
      victimId: string;
      attackerId: string;
      attackerX: number;
      attackerZ: number;
      damage: number;
      headshot: boolean;
      killed: boolean;
    }
  | {
      type: 'kill:feed';
      entry: PvpKillFeedEvent;
    }
  | {
      type: 'rocket:updated';
      ownerId: string;
      active: boolean;
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
    }
  | {
      type: 'rocket:exploded';
      ownerId: string;
      x: number;
      y: number;
      z: number;
    };
