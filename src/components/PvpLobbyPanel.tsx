import React, { useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Link2,
  LogOut,
  Play,
  PlusCircle,
  RotateCcw,
  Shield,
  Users,
} from 'lucide-react';
import type { PvpRoomConfig, PvpRoomSnapshot, PvpTeam } from '../game/pvpTypes';
import { PVP_MAX_PLAYERS } from '../game/pvpTypes';
import { MAP_CATALOG } from '../game/types';
import { buildRoomInviteUrl, type PvpConnectionState } from '../services/pvpClient';
import { MapSelectorPanel } from './MapSelectorPanel';

interface PvpLobbyPanelProps {
  connectionState: PvpConnectionState;
  room: PvpRoomSnapshot | null;
  selfId: string | null;
  pvpError: string | null;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onUpdateRoomConfig: (patch: Partial<PvpRoomConfig>) => void;
  onSwitchTeam: (team: PvpTeam) => void;
  onStartPvpMatch: () => void;
  onReturnToLobby: () => void;
}

export const PvpLobbyPanel: React.FC<PvpLobbyPanelProps> = ({
  connectionState,
  room,
  selfId,
  pvpError,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onUpdateRoomConfig,
  onSwitchTeam,
  onStartPvpMatch,
  onReturnToLobby,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [copiedKind, setCopiedKind] = useState<'code' | 'link' | null>(null);

  const handleCopy = async (text: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKind(kind);
      window.setTimeout(() => setCopiedKind(null), 2000);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  const handleSubmitJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length >= 4) {
      onJoinRoom(cleaned);
    }
  };

  const connLabel =
    connectionState === 'connected'
      ? 'Server Online'
      : connectionState === 'connecting'
        ? 'Connecting...'
        : 'Reconnecting...';

  if (!room) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-zinc-800">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              Online PvP Arena (Up to {PVP_MAX_PLAYERS}P)
            </h3>
            <p className="text-[11px] text-zinc-400">
              Host a private 120m×120m room or join with a friend&apos;s code.
            </p>
          </div>
          <span
            className={`text-[11px] font-mono-num whitespace-nowrap ${
              connectionState === 'connected' ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {connLabel}
          </span>
        </div>

        {pvpError && (
          <div className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/40 text-xs text-red-300">
            {pvpError}
          </div>
        )}

        <div className="space-y-3">
          <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-amber-400">
              <PlusCircle className="w-4 h-4" />
              <h4 className="font-display text-sm font-bold text-white">Host 10-Player Room</h4>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Supports 5v5 Team Deathmatch or 10-player Free-For-All across all 3 tactical maps with live weapon, armor, car, and rocket sync.
            </p>
            <button
              type="button"
              onClick={onCreateRoom}
              className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Create 10-Player Room</span>
            </button>
          </div>

          <form
            onSubmit={handleSubmitJoin}
            className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-sky-400">
              <Users className="w-4 h-4" />
              <h4 className="font-display text-sm font-bold text-white">Join with Room Code</h4>
            </div>
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))}
              placeholder="ENTER CODE (E.G. X7K9Q2)"
              maxLength={10}
              className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white font-mono-num text-xs tracking-widest uppercase focus:outline-none focus:border-sky-400"
            />
            <button
              type="submit"
              disabled={joinCode.trim().length < 4}
              className="w-full py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 font-semibold text-xs transition-colors"
            >
              Join PvP Room
            </button>
          </form>
        </div>
      </div>
    );
  }

  const isHost = room.hostId === selfId;
  const selfPlayer = room.players.find((p) => p.id === selfId);
  const alphaPlayers = room.players.filter((p) => p.team === 'alpha');
  const bravoPlayers = room.players.filter((p) => p.team === 'bravo');
  const inviteUrl = buildRoomInviteUrl(room.code);
  const mapInfo = MAP_CATALOG.find((m) => m.id === room.config.mapId) ?? MAP_CATALOG[0];

  return (
    <div className="space-y-4">
      {/* Room Code & Invite Share Bar */}
      <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] text-zinc-400">Room Code</span>
            <div className="flex items-center gap-2">
              <span className="font-mono-num text-lg font-bold tracking-widest text-amber-400">
                {room.code}
              </span>
              <span className="text-[11px] font-mono-num text-zinc-400 tabular-nums">
                {room.players.length}/{PVP_MAX_PLAYERS} Players
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onLeaveRoom}
            className="px-2.5 py-1.5 rounded bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 text-xs font-medium text-zinc-300 flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Leave</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleCopy(room.code, 'code')}
            className="py-1.5 px-2.5 rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-zinc-100 flex items-center justify-center gap-1.5 transition-colors"
          >
            {copiedKind === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedKind === 'code' ? 'Code Copied' : 'Copy Code'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopy(inviteUrl, 'link')}
            className="py-1.5 px-2.5 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            {copiedKind === 'link' ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
            <span>{copiedKind === 'link' ? 'Link Copied' : 'Copy Invite Link'}</span>
          </button>
        </div>
      </div>

      {pvpError && (
        <div className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/40 text-xs text-red-300">
          {pvpError}
        </div>
      )}

      {/* Host Map Selector */}
      <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-3.5 space-y-3">
        <MapSelectorPanel
          selectedMapId={room.config.mapId}
          disabled={!isHost}
          compact
          onSelectMap={(mapId) => onUpdateRoomConfig({ mapId })}
        />
        {!isHost && (
          <p className="text-[11px] text-zinc-400">
            Host selected <span className="text-zinc-200 font-semibold">{mapInfo.name}</span> ({mapInfo.sizeLabel})
          </p>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-zinc-800/80">
          <div>
            <span className="block text-[11px] text-zinc-400 mb-1.5">PvP Mode</span>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'tdm', label: 'TDM' },
                  { id: 'ffa', label: 'FFA' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateRoomConfig({ mode: m.id })}
                  className={`py-1.5 px-2 rounded text-xs font-semibold transition-colors ${
                    room.config.mode === m.id
                      ? 'bg-amber-500 text-zinc-950'
                      : 'bg-zinc-950 border border-zinc-800 text-zinc-300 disabled:opacity-60'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-[11px] text-zinc-400 mb-1.5">Score Limit</span>
            <div className="grid grid-cols-3 gap-1">
              {[15, 25, 40].map((target) => (
                <button
                  key={target}
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateRoomConfig({ killTarget: target })}
                  className={`py-1.5 rounded text-xs font-mono-num font-semibold transition-colors ${
                    room.config.killTarget === target
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'bg-zinc-950 border border-zinc-800 text-zinc-300 disabled:opacity-60'
                  }`}
                >
                  {target}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Player Roster */}
      {room.config.mode === 'tdm' ? (
        <div className="space-y-2.5">
          {[
            { team: 'alpha' as const, label: 'Alpha Squad', list: alphaPlayers, accent: 'text-sky-400', border: 'border-sky-500/30' },
            { team: 'bravo' as const, label: 'Bravo Force', list: bravoPlayers, accent: 'text-red-400', border: 'border-red-500/30' },
          ].map((col) => (
            <div key={col.team} className={`bg-zinc-900/60 border ${col.border} rounded-xl p-3 space-y-2`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Shield className={`w-3.5 h-3.5 ${col.accent}`} />
                  <span className={`font-display text-xs font-bold ${col.accent}`}>
                    {col.label} ({col.list.length}/5)
                  </span>
                </div>
                {room.phase === 'lobby' && selfPlayer?.team !== col.team && col.list.length < 5 && (
                  <button
                    type="button"
                    onClick={() => onSwitchTeam(col.team)}
                    className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[11px] font-semibold text-zinc-100 transition-colors"
                  >
                    Join Team
                  </button>
                )}
              </div>

              <div className="space-y-1">
                {col.list.length === 0 ? (
                  <div className="text-[11px] text-zinc-500 py-2 text-center border border-dashed border-zinc-800 rounded">
                    Open slot
                  </div>
                ) : (
                  col.list.map((p) => (
                    <div
                      key={p.id}
                      className={`px-2.5 py-1.5 rounded border flex items-center justify-between gap-2 text-xs ${
                        p.id === selfId
                          ? 'bg-amber-500/10 border-amber-500/40 text-amber-100'
                          : 'bg-zinc-950/70 border-zinc-800 text-zinc-200'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {p.isHost && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
                        <span className="font-semibold truncate">{p.callsign}</span>
                      </div>
                      <span className="text-[11px] text-zinc-400 truncate capitalize">
                        {p.primaryGunName} · {p.skinTheme}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-bold text-white">
              FFA Combatants ({room.players.length}/{PVP_MAX_PLAYERS})
            </span>
          </div>
          <div className="space-y-1">
            {room.players.map((p) => (
              <div
                key={p.id}
                className={`px-2.5 py-1.5 rounded border flex items-center justify-between gap-2 text-xs ${
                  p.id === selfId
                    ? 'bg-amber-500/10 border-amber-500/40 text-amber-100'
                    : 'bg-zinc-950/70 border-zinc-800 text-zinc-200'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {p.isHost && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
                  <span className="font-semibold truncate">{p.callsign}</span>
                </div>
                <span className="text-[11px] text-zinc-400 truncate capitalize">
                  {p.primaryGunName} · {p.skinTheme}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Room Launch */}
      <div className="pt-2 border-t border-zinc-800 space-y-2">
        {isHost ? (
          <div className="flex flex-wrap items-center gap-2">
            {room.phase === 'gameover' && (
              <button
                type="button"
                onClick={onReturnToLobby}
                className="flex-1 py-2 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-zinc-100 transition-colors"
              >
                Room Lobby
              </button>
            )}
            <button
              type="button"
              onClick={onStartPvpMatch}
              className="flex-1 py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {room.phase === 'gameover' ? <RotateCcw className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>
                {room.phase === 'gameover'
                  ? 'Launch Rematch'
                  : `Launch PvP (${room.players.length}P · ${mapInfo.name})`}
              </span>
            </button>
          </div>
        ) : (
          <p className="text-xs text-zinc-300">
            Waiting for host to start the match on {mapInfo.name}. Feel free to inspect skins & gear in the 3D Hangar!
          </p>
        )}
      </div>
    </div>
  );
};
