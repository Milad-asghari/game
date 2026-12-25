import type {
  ClientToServerMessage,
  PvpJoinProfilePayload,
  PvpKillFeedEvent,
  PvpPlayerTransform,
  PvpRoomConfig,
  PvpRoomSnapshot,
  PvpTeam,
  ServerToClientMessage,
} from '../game/pvpTypes';

export type PvpConnectionState = 'disconnected' | 'connecting' | 'connected' | 'unavailable';

export interface PvpClientCallbacks {
  onConnectionChange?: (state: PvpConnectionState) => void;
  onWelcome?: (selfId: string) => void;
  onRoomSnapshot?: (room: PvpRoomSnapshot | null) => void;
  onRoomError?: (message: string) => void;
  onPlayerFired?: (evt: Extract<ServerToClientMessage, { type: 'player:fired' }>) => void;
  onPlayerDamaged?: (evt: Extract<ServerToClientMessage, { type: 'player:damaged' }>) => void;
  onKillFeed?: (entry: PvpKillFeedEvent) => void;
  onRocketUpdated?: (evt: Extract<ServerToClientMessage, { type: 'rocket:updated' }>) => void;
  onRocketExploded?: (evt: Extract<ServerToClientMessage, { type: 'rocket:exploded' }>) => void;
}

export class PvpSocketClient {
  private ws: WebSocket | null = null;
  private selfId: string | null = null;
  private callbacks: PvpClientCallbacks;
  private reconnectTimer: number | null = null;
  private disposed = false;
  private connectionState: PvpConnectionState = 'disconnected';
  private pendingMessages: ClientToServerMessage[] = [];

  constructor(callbacks: PvpClientCallbacks) {
    this.callbacks = callbacks;
  }

  public setCallbacks(next: PvpClientCallbacks) {
    this.callbacks = next;
  }

  public getSelfId(): string | null {
    return this.selfId;
  }

  public getConnectionState(): PvpConnectionState {
    return this.connectionState;
  }

  private setConnState(next: PvpConnectionState) {
    if (this.connectionState === next) return;
    this.connectionState = next;
    this.callbacks.onConnectionChange?.(next);
  }

  public connect() {
    if (this.disposed) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const customWsBase = import.meta.env.VITE_WS_URL as string | undefined;
    let wsUrl: string;
    if (customWsBase && customWsBase.trim().length > 0) {
      wsUrl = customWsBase.trim();
    } else {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      wsUrl = `${proto}//${window.location.host}/ws`;
    }

    this.setConnState('connecting');
    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        if (this.disposed) {
          ws.close();
          return;
        }
        this.setConnState('connected');
        while (this.pendingMessages.length > 0) {
          const queued = this.pendingMessages.shift();
          if (queued) this.send(queued);
        }
      };

      ws.onmessage = (event) => {
        let msg: ServerToClientMessage;
        try {
          msg = JSON.parse(String(event.data)) as ServerToClientMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'welcome':
            this.selfId = msg.selfId;
            this.callbacks.onWelcome?.(msg.selfId);
            break;
          case 'room:error':
            this.callbacks.onRoomError?.(msg.message);
            break;
          case 'room:snapshot':
            this.callbacks.onRoomSnapshot?.(msg.room);
            break;
          case 'room:left':
            this.callbacks.onRoomSnapshot?.(null);
            break;
          case 'player:fired':
            this.callbacks.onPlayerFired?.(msg);
            break;
          case 'player:damaged':
            this.callbacks.onPlayerDamaged?.(msg);
            break;
          case 'kill:feed':
            this.callbacks.onKillFeed?.(msg.entry);
            break;
          case 'rocket:updated':
            this.callbacks.onRocketUpdated?.(msg);
            break;
          case 'rocket:exploded':
            this.callbacks.onRocketExploded?.(msg);
            break;
        }
      };

      ws.onerror = () => {
        if (this.connectionState !== 'connected') {
          this.setConnState('unavailable');
        }
      };

      ws.onclose = () => {
        this.ws = null;
        if (this.disposed) return;
        this.setConnState('disconnected');
        if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = window.setTimeout(() => {
          this.connect();
        }, 2500);
      };
    } catch {
      this.setConnState('unavailable');
    }
  }

  private send(msg: ClientToServerMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else {
      if (msg.type !== 'player:state' && this.pendingMessages.length < 12) {
        this.pendingMessages.push(msg);
      }
      this.connect();
    }
  }

  public createRoom(profile: PvpJoinProfilePayload, config?: Partial<PvpRoomConfig>) {
    this.send({ type: 'room:create', profile, config });
  }

  public joinRoom(code: string, profile: PvpJoinProfilePayload) {
    this.send({ type: 'room:join', code, profile });
  }

  public leaveRoom() {
    this.send({ type: 'room:leave' });
  }

  public updateProfile(profile: PvpJoinProfilePayload) {
    this.send({ type: 'room:update_profile', profile });
  }

  public updateConfig(config: Partial<PvpRoomConfig>) {
    this.send({ type: 'room:update_config', config });
  }

  public switchTeam(team: PvpTeam) {
    this.send({ type: 'room:switch_team', team });
  }

  public startMatch() {
    this.send({ type: 'room:start_match' });
  }

  public returnToLobby() {
    this.send({ type: 'room:return_lobby' });
  }

  public sendPlayerState(transform: PvpPlayerTransform) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player:state', transform }));
    }
  }

  public sendPlayerFire(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    tracerColor: number,
  ) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player:fire', ox, oy, oz, dx, dy, dz, tracerColor }));
    }
  }

  public sendPlayerHit(targetId: string, damage: number, headshot: boolean, weapon: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player:hit', targetId, damage, headshot, weapon }));
    }
  }

  public sendRocketState(
    active: boolean,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
  ) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'rocket:state', active, x, y, z, yaw, pitch }));
    }
  }

  public sendRocketExplode(x: number, y: number, z: number) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'rocket:explode', x, y, z }));
    }
  }

  public dispose() {
    this.disposed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}

export function extractRoomCodeFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('room');
    if (!raw) return null;
    const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    return cleaned.length >= 4 && cleaned.length <= 10 ? cleaned : null;
  } catch {
    return null;
  }
}

export function buildRoomInviteUrl(code: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set('room', code);
  return url.toString();
}
