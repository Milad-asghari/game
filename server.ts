import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  ClientToServerMessage,
  PvpJoinProfilePayload,
  PvpPlayerSummary,
  PvpPlayerTransform,
  PvpRoomConfig,
  PvpRoomPhase,
  PvpRoomSnapshot,
  PvpTeam,
  ServerToClientMessage,
} from './src/game/pvpTypes.ts';
import type { CarId, Difficulty, GameMode, MapId, SkinThemeId, WeaponId } from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MAX_PLAYERS = 10;
const ALLOWED_SKINS = new Set<SkinThemeId>(['standard', 'forest', 'desert', 'snow', 'carbon', 'lava']);
const ALLOWED_CARS = new Set<CarId>(['buggy_rust', 'interceptor_4x4', 'titan_apc']);
const ALLOWED_WEAPONS = new Set<WeaponId>(['rifle', 'smg', 'pistol', 'rocket']);
const ALLOWED_MODES = new Set<GameMode>(['tdm', 'ffa']);
const ALLOWED_MAPS = new Set<MapId>(['meridian', 'frostbite', 'foundry']);
const ALLOWED_DIFFS = new Set<Difficulty>(['recruit', 'tactical', 'veteran']);
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const ALPHA_SPAWNS: Array<[number, number, number]> = [
  [-8, 0, 52],
  [8, 0, 52],
  [-32, 0, 48],
  [32, 0, 48],
  [0, 0, 50],
];

const BRAVO_SPAWNS: Array<[number, number, number]> = [
  [-8, 0, -52],
  [8, 0, -52],
  [-32, 0, -48],
  [32, 0, -48],
  [0, 0, -50],
];

const FFA_SPAWNS: Array<[number, number, number]> = [
  ...ALPHA_SPAWNS,
  ...BRAVO_SPAWNS,
  [-50, 0, 0],
  [50, 0, 0],
];

interface ServerPlayer extends PvpPlayerSummary {
  damageReduction: number;
  lastHitSentAt: number;
  lastRocketHitAt: number;
  socket: WebSocket;
}

interface ServerRoom {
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
  nextKillId: number;
  players: Map<string, ServerPlayer>;
}

const rooms = new Map<string, ServerRoom>();
const clientRoomMap = new Map<string, string>();
const clientSockets = new Map<string, WebSocket>();

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function sanitizeCallsign(raw: unknown): string {
  if (typeof raw !== 'string') return 'Operator';
  const cleaned = raw.replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 24);
  return cleaned.length >= 2 ? cleaned : 'Operator';
}

function sanitizeRoomCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.length < 4 || cleaned.length > 10) return null;
  return cleaned;
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = crypto.randomBytes(6);
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

function sanitizeProfile(raw: PvpJoinProfilePayload | undefined): {
  callsign: string;
  level: number;
  skinTheme: SkinThemeId;
  carId: CarId;
  primaryGunName: string;
  maxHealth: number;
  maxArmor: number;
  damageReduction: number;
} {
  const skin = raw && ALLOWED_SKINS.has(raw.skinTheme) ? raw.skinTheme : 'standard';
  const car = raw && ALLOWED_CARS.has(raw.carId) ? raw.carId : 'buggy_rust';
  const gun =
    raw && typeof raw.primaryGunName === 'string'
      ? raw.primaryGunName.replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 32) || 'SCRAP CARBINE'
      : 'SCRAP CARBINE';

  return {
    callsign: sanitizeCallsign(raw?.callsign),
    level: Math.round(clamp(Number(raw?.level ?? 1), 1, 1000)),
    skinTheme: skin,
    carId: car,
    primaryGunName: gun,
    maxHealth: Math.round(clamp(Number(raw?.maxHealth ?? 100), 80, 160)),
    maxArmor: Math.round(clamp(Number(raw?.maxArmor ?? 35), 20, 150)),
    damageReduction: clamp(Number(raw?.damageReduction ?? 0), 0, 0.25),
  };
}

function sanitizeTransform(raw: PvpPlayerTransform | undefined): PvpPlayerTransform {
  const weaponSlot = raw && ALLOWED_WEAPONS.has(raw.weaponSlot) ? raw.weaponSlot : 'rifle';
  return {
    x: clamp(Number(raw?.x ?? 0), -59.5, 59.5),
    y: clamp(Number(raw?.y ?? 0), -0.5, 18),
    z: clamp(Number(raw?.z ?? 0), -59.5, 59.5),
    yaw: Number.isFinite(raw?.yaw) ? Number(raw!.yaw) : 0,
    pitch: clamp(Number(raw?.pitch ?? 0), -1.55, 1.55),
    weaponSlot,
    isCrouching: Boolean(raw?.isCrouching),
    isAds: Boolean(raw?.isAds),
    isSprinting: Boolean(raw?.isSprinting),
    inVehicle: Boolean(raw?.inVehicle),
    carX: clamp(Number(raw?.carX ?? -16), -59.5, 59.5),
    carZ: clamp(Number(raw?.carZ ?? 44), -59.5, 59.5),
    carYaw: Number.isFinite(raw?.carYaw) ? Number(raw!.carYaw) : 0,
    carSpeed: clamp(Number(raw?.carSpeed ?? 0), -30, 35),
  };
}

function spawnCoordsForPlayer(room: ServerRoom, player: ServerPlayer, index: number): [number, number, number] {
  if (room.config.mode === 'ffa') {
    return FFA_SPAWNS[index % FFA_SPAWNS.length];
  }
  if (player.team === 'alpha') {
    return ALPHA_SPAWNS[index % ALPHA_SPAWNS.length];
  }
  return BRAVO_SPAWNS[index % BRAVO_SPAWNS.length];
}

function pickBalancedTeam(room: ServerRoom): PvpTeam {
  if (room.config.mode === 'ffa') return 'rogue';
  let alpha = 0;
  let bravo = 0;
  for (const p of room.players.values()) {
    if (p.team === 'alpha') alpha++;
    else if (p.team === 'bravo') bravo++;
  }
  return alpha <= bravo ? 'alpha' : 'bravo';
}

function sendJson(ws: WebSocket, payload: ServerToClientMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function serializeRoom(room: ServerRoom): PvpRoomSnapshot {
  const players: PvpPlayerSummary[] = [];
  for (const p of room.players.values()) {
    players.push({
      id: p.id,
      callsign: p.callsign,
      level: p.level,
      team: p.team,
      isHost: p.id === room.hostId,
      skinTheme: p.skinTheme,
      carId: p.carId,
      primaryGunName: p.primaryGunName,
      maxHealth: p.maxHealth,
      maxArmor: p.maxArmor,
      health: p.health,
      armor: p.armor,
      alive: p.alive,
      respawnTimer: p.respawnTimer,
      kills: p.kills,
      deaths: p.deaths,
      score: p.score,
      transform: p.transform,
    });
  }
  return {
    code: room.code,
    phase: room.phase,
    config: { ...room.config },
    hostId: room.hostId,
    alphaScore: room.alphaScore,
    bravoScore: room.bravoScore,
    matchTimeRemaining: Math.max(0, Math.ceil(room.matchTimeRemaining)),
    winnerText: room.winnerText,
    winnerTeam: room.winnerTeam,
    winnerId: room.winnerId,
    players,
  };
}

function broadcastRoom(room: ServerRoom, excludeId?: string) {
  const msg: ServerToClientMessage = {
    type: 'room:snapshot',
    room: serializeRoom(room),
  };
  const serialized = JSON.stringify(msg);
  for (const p of room.players.values()) {
    if (excludeId && p.id === excludeId) continue;
    if (p.socket.readyState === WebSocket.OPEN) {
      p.socket.send(serialized);
    }
  }
}

function broadcastToRoom(room: ServerRoom, payload: ServerToClientMessage, excludeId?: string) {
  const serialized = JSON.stringify(payload);
  for (const p of room.players.values()) {
    if (excludeId && p.id === excludeId) continue;
    if (p.socket.readyState === WebSocket.OPEN) {
      p.socket.send(serialized);
    }
  }
}

function removePlayerFromRoom(clientId: string) {
  const code = clientRoomMap.get(clientId);
  if (!code) return;
  clientRoomMap.delete(clientId);

  const room = rooms.get(code);
  if (!room) return;
  room.players.delete(clientId);

  if (room.players.size === 0) {
    rooms.delete(code);
    return;
  }

  if (room.hostId === clientId) {
    const nextHost = room.players.values().next().value;
    if (nextHost) {
      room.hostId = nextHost.id;
      nextHost.isHost = true;
    }
  }
  broadcastRoom(room);
}

function startMatchInRoom(room: ServerRoom) {
  room.phase = 'playing';
  room.alphaScore = 0;
  room.bravoScore = 0;
  room.matchTimeRemaining = 300;
  room.winnerText = null;
  room.winnerTeam = null;
  room.winnerId = null;

  let idx = 0;
  for (const p of room.players.values()) {
    if (room.config.mode === 'ffa') {
      p.team = 'rogue';
    } else if (p.team === 'rogue') {
      p.team = idx % 2 === 0 ? 'alpha' : 'bravo';
    }
    const [sx, sy, sz] = spawnCoordsForPlayer(room, p, idx);
    p.health = p.maxHealth;
    p.armor = p.maxArmor;
    p.alive = true;
    p.respawnTimer = 0;
    p.kills = 0;
    p.deaths = 0;
    p.score = 0;
    p.transform = {
      ...p.transform,
      x: sx,
      y: sy,
      z: sz,
      yaw: p.team === 'alpha' ? 0 : Math.PI,
      inVehicle: false,
    };
    idx++;
  }

  broadcastRoom(room);
}

function endMatchInRoom(room: ServerRoom) {
  room.phase = 'gameover';
  if (room.config.mode === 'tdm') {
    if (room.alphaScore > room.bravoScore) {
      room.winnerTeam = 'alpha';
      room.winnerText = 'Alpha Squad Victory';
    } else if (room.bravoScore > room.alphaScore) {
      room.winnerTeam = 'bravo';
      room.winnerText = 'Bravo Squad Victory';
    } else {
      room.winnerTeam = 'draw';
      room.winnerText = 'Match Draw';
    }
  } else {
    let best: ServerPlayer | null = null;
    for (const p of room.players.values()) {
      if (!best || p.kills > best.kills) {
        best = p;
      }
    }
    room.winnerId = best?.id ?? null;
    room.winnerText = best ? `${best.callsign} Dominates Free-For-All` : 'Match Complete';
  }
  broadcastRoom(room);
}

// Authoritative 10Hz room simulation tick for respawn timers, match clock, and smooth state broadcasts
setInterval(() => {
  const dt = 0.1;
  for (const room of rooms.values()) {
    if (room.phase !== 'playing') continue;

    room.matchTimeRemaining -= dt;
    let dirty = false;

    for (const p of room.players.values()) {
      if (!p.alive && p.respawnTimer > 0) {
        p.respawnTimer = Math.max(0, p.respawnTimer - dt);
        if (p.respawnTimer <= 0) {
          const idx = Array.from(room.players.keys()).indexOf(p.id);
          const [sx, sy, sz] = spawnCoordsForPlayer(room, p, Math.max(0, idx));
          p.alive = true;
          p.health = p.maxHealth;
          p.armor = p.maxArmor;
          p.transform.x = sx;
          p.transform.y = sy;
          p.transform.z = sz;
          p.transform.inVehicle = false;
          dirty = true;
        }
      }
    }

    if (room.matchTimeRemaining <= 0) {
      endMatchInRoom(room);
      continue;
    }

    // Periodic authoritative snapshot (10Hz) keeps timers, kills, transforms synchronized
    if (dirty || Math.floor(room.matchTimeRemaining * 10) % 2 === 0) {
      broadcastRoom(room);
    }
  }
}, 100);

async function bootstrap() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = sanitizeRoomCode(req.params.code);
    if (!code) {
      res.status(400).json({ exists: false, message: 'Invalid room code.' });
      return;
    }
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false });
      return;
    }
    res.json({
      exists: true,
      code: room.code,
      playerCount: room.players.size,
      maxPlayers: MAX_PLAYERS,
      mode: room.config.mode,
      phase: room.phase,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 16 * 1024,
  });

  wss.on('connection', (ws) => {
    const clientId = crypto.randomUUID();
    clientSockets.set(clientId, ws);
    sendJson(ws, { type: 'welcome', selfId: clientId });

    ws.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientToServerMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'room:create') {
        removePlayerFromRoom(clientId);
        const prof = sanitizeProfile(msg.profile);
        const code = generateRoomCode();
        const mapId: MapId = msg.config?.mapId && ALLOWED_MAPS.has(msg.config.mapId) ? msg.config.mapId : 'meridian';
        const mode: GameMode = msg.config?.mode && ALLOWED_MODES.has(msg.config.mode) ? msg.config.mode : 'tdm';
        const diff: Difficulty =
          msg.config?.difficulty && ALLOWED_DIFFS.has(msg.config.difficulty)
            ? msg.config.difficulty
            : 'tactical';
        const killTarget = [15, 25, 40].includes(Number(msg.config?.killTarget))
          ? Number(msg.config?.killTarget)
          : 25;
        const fillBots = [0, 2, 4].includes(Number(msg.config?.fillBots))
          ? Number(msg.config?.fillBots)
          : 0;

        const room: ServerRoom = {
          code,
          phase: 'lobby',
          config: { mapId, mode, difficulty: diff, killTarget, fillBots },
          hostId: clientId,
          alphaScore: 0,
          bravoScore: 0,
          matchTimeRemaining: 300,
          winnerText: null,
          winnerTeam: null,
          winnerId: null,
          nextKillId: 1,
          players: new Map(),
        };

        const player: ServerPlayer = {
          id: clientId,
          callsign: prof.callsign,
          level: prof.level,
          team: mode === 'ffa' ? 'rogue' : 'alpha',
          isHost: true,
          skinTheme: prof.skinTheme,
          carId: prof.carId,
          primaryGunName: prof.primaryGunName,
          maxHealth: prof.maxHealth,
          maxArmor: prof.maxArmor,
          damageReduction: prof.damageReduction,
          health: prof.maxHealth,
          armor: prof.maxArmor,
          alive: true,
          respawnTimer: 0,
          kills: 0,
          deaths: 0,
          score: 0,
          lastHitSentAt: 0,
          lastRocketHitAt: 0,
          socket: ws,
          transform: sanitizeTransform(undefined),
        };

        room.players.set(clientId, player);
        rooms.set(code, room);
        clientRoomMap.set(clientId, code);
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'room:join') {
        const code = sanitizeRoomCode(msg.code);
        if (!code) {
          sendJson(ws, { type: 'room:error', message: 'Enter a valid 4–10 character room code.' });
          return;
        }
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room:error', message: `Room ${code} was not found.` });
          return;
        }
        if (room.players.size >= MAX_PLAYERS && !room.players.has(clientId)) {
          sendJson(ws, { type: 'room:error', message: `Room ${code} is full (${MAX_PLAYERS}/${MAX_PLAYERS} players).` });
          return;
        }

        removePlayerFromRoom(clientId);
        const prof = sanitizeProfile(msg.profile);
        const team = pickBalancedTeam(room);
        const idx = room.players.size;

        const player: ServerPlayer = {
          id: clientId,
          callsign: prof.callsign,
          level: prof.level,
          team,
          isHost: false,
          skinTheme: prof.skinTheme,
          carId: prof.carId,
          primaryGunName: prof.primaryGunName,
          maxHealth: prof.maxHealth,
          maxArmor: prof.maxArmor,
          damageReduction: prof.damageReduction,
          health: prof.maxHealth,
          armor: prof.maxArmor,
          alive: true,
          respawnTimer: 0,
          kills: 0,
          deaths: 0,
          score: 0,
          lastHitSentAt: 0,
          lastRocketHitAt: 0,
          socket: ws,
          transform: sanitizeTransform(undefined),
        };

        const [sx, sy, sz] = spawnCoordsForPlayer(room, player, idx);
        player.transform.x = sx;
        player.transform.y = sy;
        player.transform.z = sz;

        room.players.set(clientId, player);
        clientRoomMap.set(clientId, code);
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'room:leave') {
        removePlayerFromRoom(clientId);
        sendJson(ws, { type: 'room:left' });
        return;
      }

      const code = clientRoomMap.get(clientId);
      if (!code) return;
      const room = rooms.get(code);
      if (!room) return;
      const player = room.players.get(clientId);
      if (!player) return;

      if (msg.type === 'room:update_profile') {
        const prof = sanitizeProfile(msg.profile);
        player.callsign = prof.callsign;
        player.level = prof.level;
        player.skinTheme = prof.skinTheme;
        player.carId = prof.carId;
        player.primaryGunName = prof.primaryGunName;
        player.maxHealth = prof.maxHealth;
        player.maxArmor = prof.maxArmor;
        player.damageReduction = prof.damageReduction;
        if (room.phase === 'lobby') {
          player.health = prof.maxHealth;
          player.armor = prof.maxArmor;
        }
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'room:update_config') {
        if (room.hostId !== clientId) return;
        if (msg.config.mapId && ALLOWED_MAPS.has(msg.config.mapId)) {
          room.config.mapId = msg.config.mapId;
        }
        if (msg.config.mode && ALLOWED_MODES.has(msg.config.mode)) {
          room.config.mode = msg.config.mode;
          if (room.config.mode === 'ffa') {
            for (const p of room.players.values()) p.team = 'rogue';
          } else {
            let idx = 0;
            for (const p of room.players.values()) {
              if (p.team === 'rogue') {
                p.team = idx % 2 === 0 ? 'alpha' : 'bravo';
              }
              idx++;
            }
          }
        }
        if (msg.config.difficulty && ALLOWED_DIFFS.has(msg.config.difficulty)) {
          room.config.difficulty = msg.config.difficulty;
        }
        if ([15, 25, 40].includes(Number(msg.config.killTarget))) {
          room.config.killTarget = Number(msg.config.killTarget);
        }
        if ([0, 2, 4].includes(Number(msg.config.fillBots))) {
          room.config.fillBots = Number(msg.config.fillBots);
        }
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'room:switch_team') {
        if (room.phase !== 'lobby' || room.config.mode !== 'tdm') return;
        if (msg.team !== 'alpha' && msg.team !== 'bravo') return;
        player.team = msg.team;
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'room:start_match') {
        if (room.hostId !== clientId) return;
        startMatchInRoom(room);
        return;
      }

      if (msg.type === 'room:return_lobby') {
        if (room.hostId !== clientId) return;
        room.phase = 'lobby';
        room.winnerText = null;
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'player:state') {
        player.transform = sanitizeTransform(msg.transform);
        return;
      }

      if (msg.type === 'player:fire') {
        if (room.phase !== 'playing' || !player.alive) return;
        broadcastToRoom(
          room,
          {
            type: 'player:fired',
            shooterId: clientId,
            ox: clamp(Number(msg.ox), -64, 64),
            oy: clamp(Number(msg.oy), -2, 24),
            oz: clamp(Number(msg.oz), -64, 64),
            dx: clamp(Number(msg.dx), -1, 1),
            dy: clamp(Number(msg.dy), -1, 1),
            dz: clamp(Number(msg.dz), -1, 1),
            tracerColor: Number.isFinite(msg.tracerColor) ? Number(msg.tracerColor) : 0xffe484,
          },
          clientId,
        );
        return;
      }

      if (msg.type === 'rocket:state') {
        if (room.phase !== 'playing') return;
        broadcastToRoom(
          room,
          {
            type: 'rocket:updated',
            ownerId: clientId,
            active: Boolean(msg.active),
            x: clamp(Number(msg.x), -72, 72),
            y: clamp(Number(msg.y), -1, 55),
            z: clamp(Number(msg.z), -72, 72),
            yaw: Number.isFinite(msg.yaw) ? Number(msg.yaw) : 0,
            pitch: clamp(Number(msg.pitch), -1.55, 1.55),
          },
          clientId,
        );
        return;
      }

      if (msg.type === 'rocket:explode') {
        if (room.phase !== 'playing') return;
        broadcastToRoom(
          room,
          {
            type: 'rocket:exploded',
            ownerId: clientId,
            x: clamp(Number(msg.x), -72, 72),
            y: clamp(Number(msg.y), -1, 55),
            z: clamp(Number(msg.z), -72, 72),
          },
          clientId,
        );
        return;
      }

      if (msg.type === 'player:hit') {
        if (room.phase !== 'playing' || !player.alive) return;
        const now = Date.now();
        const weaponClean =
          typeof msg.weapon === 'string'
            ? msg.weapon.replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 24) || 'RIFLE'
            : 'RIFLE';
        const isRocket = weaponClean.toUpperCase().includes('ROCKET');
        if (isRocket) {
          if (now - player.lastRocketHitAt < 450) {
            if (now - player.lastRocketHitAt > 120) return;
          } else {
            player.lastRocketHitAt = now;
          }
        } else {
          if (now - player.lastHitSentAt < 45) return;
          player.lastHitSentAt = now;
        }

        const target = room.players.get(msg.targetId);
        if (!target || !target.alive || target.id === player.id) return;
        if (room.config.mode === 'tdm' && target.team === player.team) return;

        const rawDamage = clamp(Number(msg.damage), 1, isRocket ? 190 : 160);
        const mitigated = Math.max(1, Math.round(rawDamage * (1 - target.damageReduction)));
        const armorAbsorb = Math.min(target.armor, Math.round(mitigated * 0.45));
        target.armor = Math.max(0, target.armor - armorAbsorb);
        const hpDamage = Math.max(1, mitigated - armorAbsorb);
        target.health = Math.max(0, target.health - hpDamage);

        const killed = target.health <= 0;
        const weapon =
          typeof msg.weapon === 'string'
            ? msg.weapon.replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 24) || 'RIFLE'
            : 'RIFLE';

        broadcastToRoom(room, {
          type: 'player:damaged',
          victimId: target.id,
          attackerId: player.id,
          attackerX: player.transform.x,
          attackerZ: player.transform.z,
          damage: mitigated,
          headshot: Boolean(msg.headshot),
          killed,
        });

        if (killed) {
          target.alive = false;
          target.deaths += 1;
          target.respawnTimer = 3.0;

          player.kills += 1;
          player.score += Boolean(msg.headshot) ? 125 : 100;

          if (room.config.mode === 'tdm') {
            if (player.team === 'alpha') room.alphaScore += 1;
            else room.bravoScore += 1;
          } else {
            room.alphaScore = Math.max(room.alphaScore, player.kills);
          }

          broadcastToRoom(room, {
            type: 'kill:feed',
            entry: {
              id: room.nextKillId++,
              killer: player.callsign,
              killerTeam: player.team,
              victim: target.callsign,
              victimTeam: target.team,
              weapon,
              headshot: Boolean(msg.headshot),
              timestamp: now,
            },
          });

          if (room.config.mode === 'tdm') {
            if (
              room.alphaScore >= room.config.killTarget ||
              room.bravoScore >= room.config.killTarget
            ) {
              endMatchInRoom(room);
              return;
            }
          } else if (player.kills >= room.config.killTarget) {
            endMatchInRoom(room);
            return;
          }
          broadcastRoom(room);
        }
      }
    });

    ws.on('close', () => {
      clientSockets.delete(clientId);
      removePlayerFromRoom(clientId);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Ironhold server listening on http://0.0.0.0:${PORT}`);
  });
}

void bootstrap();
