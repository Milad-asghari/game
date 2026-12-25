import React, { useEffect, useState } from 'react';
import {
  Car,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  LogOut,
  Map as MapIcon,
  Palette,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { MenuViewMode, ShowcaseFocus } from '../game/engine';
import type { PvpRoomConfig, PvpRoomSnapshot, PvpTeam } from '../game/pvpTypes';
import { computeEffectiveLoadout } from '../game/rpgCatalog';
import {
  MAP_CATALOG,
  type CombatantStat,
  type Difficulty,
  type EquippedLoadout,
  type GameMode,
  type GunCatalogId,
  type MatchConfig,
  type MatchPhase,
  type OperatorProfile,
} from '../game/types';
import type { PvpConnectionState } from '../services/pvpClient';
import { ArmoryPanel } from './ArmoryPanel';
import { MapSelectorPanel } from './MapSelectorPanel';
import { PvpLobbyPanel } from './PvpLobbyPanel';

interface DeployModalProps {
  phase: MatchPhase;
  config: MatchConfig;
  profile: OperatorProfile;
  scoreboard: CombatantStat[];
  winnerText: string | null;
  alphaScore: number;
  bravoScore: number;
  busyArmoryItemId: string | null;
  armoryError: string | null;
  matchRewardSummary: {
    won: boolean;
    levelsGained: number;
    xpEarned: number;
  } | null;
  pvpConnectionState: PvpConnectionState;
  pvpRoom: PvpRoomSnapshot | null;
  pvpSelfId: string | null;
  pvpError: string | null;
  previewEquipped: EquippedLoadout;
  previewGunId: GunCatalogId;
  isPreviewing: boolean;
  menuViewMode: MenuViewMode;
  showcaseFocus: ShowcaseFocus;
  onSelectPreview: (
    patch: Partial<EquippedLoadout>,
    focus: ShowcaseFocus,
    gunPreviewId?: GunCatalogId,
  ) => void;
  onResetPreview: () => void;
  onChangeMenuView: (mode: MenuViewMode, focus?: ShowcaseFocus) => void;
  onResetShowcaseCamera: () => void;
  onChangeConfig: (patch: Partial<MatchConfig>) => void;
  onStartMatch: () => void;
  onResumeMatch: () => void;
  onUnlockOrEquip: (
    itemId: string,
    costXp: number,
    equipPatch: Partial<EquippedLoadout>,
  ) => void;
  onSignOut: () => void;
  onCreatePvpRoom: () => void;
  onJoinPvpRoom: (code: string) => void;
  onLeavePvpRoom: () => void;
  onUpdatePvpConfig: (patch: Partial<PvpRoomConfig>) => void;
  onSwitchPvpTeam: (team: PvpTeam) => void;
  onStartPvpMatch: () => void;
  onReturnPvpLobby: () => void;
  onExitPvpToMenu: () => void;
}

export const DeployModal: React.FC<DeployModalProps> = ({
  phase,
  config,
  profile,
  scoreboard,
  winnerText,
  alphaScore,
  bravoScore,
  busyArmoryItemId,
  armoryError,
  matchRewardSummary,
  pvpConnectionState,
  pvpRoom,
  pvpSelfId,
  pvpError,
  previewEquipped,
  previewGunId,
  isPreviewing,
  menuViewMode,
  showcaseFocus,
  onSelectPreview,
  onResetPreview,
  onChangeMenuView,
  onResetShowcaseCamera,
  onChangeConfig,
  onStartMatch,
  onResumeMatch,
  onUnlockOrEquip,
  onSignOut,
  onCreatePvpRoom,
  onJoinPvpRoom,
  onLeavePvpRoom,
  onUpdatePvpConfig,
  onSwitchPvpTeam,
  onStartPvpMatch,
  onReturnPvpLobby,
  onExitPvpToMenu,
}) => {
  const [activeTab, setActiveTab] = useState<'armory' | 'deploy' | 'pvp'>('armory');
  const [panelHidden, setPanelHidden] = useState(false);

  useEffect(() => {
    if (pvpRoom && phase === 'menu') {
      setActiveTab('pvp');
    }
  }, [pvpRoom, phase]);

  if (phase === 'playing') return null;

  const isMenu = phase === 'menu';
  const isPaused = phase === 'paused';
  const isGameOver = phase === 'gameover';

  const winsIntoLevel = profile.wins % 10;
  const effectiveLoadout = computeEffectiveLoadout(
    profile.equipped,
    profile.unlockedItems,
    profile.allUnlocked,
  );
  const previewLoadout = computeEffectiveLoadout(
    previewEquipped,
    profile.unlockedItems,
    profile.allUnlocked,
  );

  const selectedMap =
    MAP_CATALOG.find((m) => m.id === (pvpRoom ? pvpRoom.config.mapId : config.mapId)) ??
    MAP_CATALOG[0];

  if (isMenu) {
    const isHost = !pvpRoom || pvpRoom.hostId === pvpSelfId;

    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
        {/* Top Studio Navigation & Operator Bar */}
        <header
          data-hangar-panel="true"
          className="pointer-events-auto h-14 px-4 sm:px-5 bg-zinc-950/92 border-b border-zinc-800 flex items-center justify-between gap-3"
        >
          {/* Left: Brand & Callsign */}
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <Crosshair className="w-5 h-5 text-amber-400" />
              <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
                Ironhold
              </span>
            </div>

            <div className="hidden md:flex items-center gap-2.5 text-xs text-zinc-400 border-l border-zinc-800 pl-4 font-mono-num">
              <span className="text-zinc-100 font-semibold font-sans">{profile.callsign}</span>
              <span className="text-zinc-700">|</span>
              <span className="flex items-center gap-1 text-zinc-200">
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                LVL {profile.level}
              </span>
              <span className="text-zinc-600">{winsIntoLevel}/10 Wins</span>
              <span className="text-zinc-700">|</span>
              <span className="flex items-center gap-1 text-emerald-300 font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                {profile.xp} XP
              </span>
              {profile.allUnlocked && (
                <span className="text-amber-300 font-semibold">· Full Arsenal</span>
              )}
            </div>
          </div>

          {/* Center: Single-Line Navigation Tabs */}
          <nav className="inline-flex items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('armory');
                setPanelHidden(false);
                onChangeMenuView('showcase', showcaseFocus);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                activeTab === 'armory'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Skin &amp; Gear Demo</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('deploy');
                setPanelHidden(false);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                activeTab === 'deploy'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>Maps &amp; Solo</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('pvp');
                setPanelHidden(false);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                activeTab === 'pvp'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>PvP Friends (10P){pvpRoom ? ` · ${pvpRoom.code}` : ''}</span>
            </button>
          </nav>

          {/* Right: Audio, Hide Panel & Sign Out */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPanelHidden((v) => !v)}
              className="px-2.5 py-1.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-200 hover:border-zinc-600 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
              title={panelHidden ? 'Show Hangar Drawer' : 'Hide Drawer for Full 3D View'}
            >
              {panelHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{panelHidden ? 'Show Panel' : 'Hide Panel'}</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeConfig({ muted: !config.muted })}
              className="p-2 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-200 hover:border-zinc-600 transition-colors"
              aria-label={config.muted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {config.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="p-2 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-600 transition-colors"
              aria-label="Sign Out"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Workspace Split: Docked Left Drawer (~40%) + Open 3D Stage (~60%) */}
        <div className="relative flex-1 min-h-0 flex">
          {!panelHidden && (
            <aside
              data-hangar-panel="true"
              className="pointer-events-auto w-[440px] max-w-[92vw] h-full flex flex-col bg-zinc-950/92 border-r border-zinc-800"
            >
              <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
                {activeTab === 'armory' ? (
                  <ArmoryPanel
                    profile={profile}
                    previewEquipped={previewEquipped}
                    previewGunId={previewGunId}
                    isPreviewing={isPreviewing}
                    busyItemId={busyArmoryItemId}
                    errorMsg={armoryError}
                    onSelectPreview={onSelectPreview}
                    onResetPreview={onResetPreview}
                    onUnlockOrEquip={onUnlockOrEquip}
                  />
                ) : activeTab === 'pvp' ? (
                  <PvpLobbyPanel
                    connectionState={pvpConnectionState}
                    room={pvpRoom}
                    selfId={pvpSelfId}
                    pvpError={pvpError}
                    onCreateRoom={onCreatePvpRoom}
                    onJoinRoom={onJoinPvpRoom}
                    onLeaveRoom={onLeavePvpRoom}
                    onUpdateRoomConfig={onUpdatePvpConfig}
                    onSwitchTeam={onSwitchPvpTeam}
                    onStartPvpMatch={onStartPvpMatch}
                    onReturnToLobby={onReturnPvpLobby}
                  />
                ) : (
                  <div className="space-y-4">
                    <MapSelectorPanel
                      selectedMapId={config.mapId}
                      onSelectMap={(mapId) => {
                        onChangeConfig({ mapId });
                        onChangeMenuView('flyover');
                      }}
                    />

                    {/* Mode Selection */}
                    <div className="pt-2 border-t border-zinc-800">
                      <label className="block text-xs font-medium text-zinc-400 mb-2">
                        Combat Mode
                      </label>
                      <div className="grid grid-cols-2 gap-1.5 p-1 bg-zinc-900 rounded-lg border border-zinc-800">
                        {(
                          [
                            { id: 'tdm', label: 'Team Deathmatch', sub: 'Alpha vs Bravo Bots' },
                            { id: 'ffa', label: 'Free-For-All', sub: 'Every Bot Hostile' },
                          ] as Array<{ id: GameMode; label: string; sub: string }>
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => onChangeConfig({ mode: m.id })}
                            className={`px-3 py-2 rounded-md text-left transition-colors ${
                              config.mode === m.id
                                ? 'bg-amber-500 text-zinc-950 font-semibold'
                                : 'text-zinc-300 hover:text-white hover:bg-zinc-800/70'
                            }`}
                          >
                            <div className="text-xs leading-tight">{m.label}</div>
                            <div
                              className={`text-[11px] mt-0.5 ${
                                config.mode === m.id ? 'text-zinc-900' : 'text-zinc-500'
                              }`}
                            >
                              {m.sub}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Bot Difficulty */}
                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-2">
                        AI Bot Difficulty
                      </label>
                      <div className="grid grid-cols-3 gap-1.5 p-1 bg-zinc-900 rounded-lg border border-zinc-800">
                        {(
                          [
                            { id: 'recruit', label: 'Recruit' },
                            { id: 'tactical', label: 'Tactical' },
                            { id: 'veteran', label: 'Veteran' },
                          ] as Array<{ id: Difficulty; label: string }>
                        ).map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => onChangeConfig({ difficulty: d.id })}
                            className={`py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors ${
                              config.difficulty === d.id
                                ? 'bg-zinc-100 text-zinc-950'
                                : 'text-zinc-300 hover:text-white'
                            }`}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Bot Count & Kill Target */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                          Active Bots
                        </label>
                        <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-900 rounded-lg border border-zinc-800">
                          {[3, 5, 8].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => onChangeConfig({ botCount: n })}
                              className={`py-1.5 rounded text-xs font-mono-num font-semibold transition-colors ${
                                config.botCount === n
                                  ? 'bg-zinc-100 text-zinc-950'
                                  : 'text-zinc-300 hover:text-white'
                              }`}
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                          Score Limit
                        </label>
                        <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-900 rounded-lg border border-zinc-800">
                          {[15, 25, 40].map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => onChangeConfig({ killTarget: t })}
                              className={`py-1.5 rounded text-xs font-mono-num font-semibold transition-colors ${
                                config.killTarget === t
                                  ? 'bg-zinc-100 text-zinc-950'
                                  : 'text-zinc-300 hover:text-white'
                              }`}
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Mouse Sensitivity */}
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-zinc-400 font-medium">Mouse Sensitivity</span>
                        <span className="font-mono-num text-zinc-200">{config.sensitivity.toFixed(1)}x</span>
                      </div>
                      <input
                        type="range"
                        min="0.4"
                        max="2.4"
                        step="0.1"
                        value={config.sensitivity}
                        onChange={(e) => onChangeConfig({ sensitivity: parseFloat(e.target.value) })}
                        className="w-full accent-amber-500 cursor-pointer"
                      />
                    </div>

                    {/* Quick Controls */}
                    <div className="p-3 rounded-lg bg-zinc-900/70 border border-zinc-800 space-y-1 text-[11px] text-zinc-400">
                      <div className="flex justify-between">
                        <span>Move / Sprint / Crouch</span>
                        <span className="font-mono-num text-zinc-200">WASD · Shift · C</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Weapons / TV-Rocket</span>
                        <span className="font-mono-num text-zinc-200">
                          {effectiveLoadout.rocketUnlocked ? '1 / 2 / 3 / 4' : '1 / 2 / 3'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Drive Parked Vehicle</span>
                        <span className="font-mono-num text-amber-300">E (Left Flank)</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Drawer Footer: Equipped Combat Snapshot */}
              <div className="px-4 py-3 bg-zinc-900/90 border-t border-zinc-800 flex items-center justify-between gap-3 text-[11px]">
                <div className="min-w-0">
                  <div className="text-zinc-200 font-semibold truncate">
                    {effectiveLoadout.primarySpec.shortName} · {effectiveLoadout.carName}
                  </div>
                  <div className="text-zinc-400 font-mono-num">
                    {effectiveLoadout.maxHealth} HP · {effectiveLoadout.maxArmor} AP ·{' '}
                    <span className="capitalize text-sky-300">{effectiveLoadout.skinTheme}</span>
                  </div>
                </div>
                {activeTab === 'armory' && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('deploy')}
                    className="px-2.5 py-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-semibold whitespace-nowrap transition-colors"
                  >
                    Map Setup →
                  </button>
                )}
              </div>
            </aside>
          )}

          {/* Right Open 3D Stage Overlay Controls */}
          <div className="flex-1 relative pointer-events-none">
            {/* Top-Right Context Readout */}
            <div className="hidden lg:flex absolute top-4 right-4 items-center gap-3 px-3.5 py-2 rounded-lg bg-zinc-950/90 border border-zinc-800 text-xs">
              <div className="flex items-center gap-1.5 text-zinc-300">
                <Compass className="w-3.5 h-3.5 text-amber-400" />
                <span className="font-semibold text-white">{selectedMap.name}</span>
                <span className="font-mono-num text-zinc-500">· {selectedMap.sizeLabel}</span>
              </div>
              {menuViewMode === 'showcase' && (
                <>
                  <span className="text-zinc-700">|</span>
                  <span className="font-mono-num text-zinc-400">
                    {previewLoadout.maxHealth} HP / {previewLoadout.maxArmor} AP ·{' '}
                    <span className="capitalize text-amber-300">{previewEquipped.skinTheme}</span>
                  </span>
                </>
              )}
            </div>

            {/* Drag hint */}
            {menuViewMode === 'showcase' && (
              <div className="hidden md:block absolute bottom-20 right-4 text-[11px] font-mono-num text-zinc-400 bg-zinc-950/80 border border-zinc-800/80 px-2.5 py-1 rounded">
                Drag 3D Stage to Rotate 360°
              </div>
            )}

            {/* Bottom-Right Camera Studio Presets + Primary Deploy CTA */}
            <div
              data-hangar-panel="true"
              className="pointer-events-auto absolute bottom-4 right-4 left-4 sm:left-auto flex flex-wrap items-center justify-end gap-2.5"
            >
              {/* Camera Focus Segmented Control */}
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-zinc-950/92 border border-zinc-800">
                {(
                  [
                    { id: 'kit', label: 'Full Kit', icon: User },
                    { id: 'weapon', label: 'Weapon', icon: Crosshair },
                    { id: 'gear', label: 'Gear', icon: Shield },
                    { id: 'vehicle', label: 'Vehicle', icon: Car },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = menuViewMode === 'showcase' && showcaseFocus === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onChangeMenuView('showcase', item.id)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-zinc-100 text-zinc-950'
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{item.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => onChangeMenuView('flyover')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    menuViewMode === 'flyover'
                      ? 'bg-sky-400 text-zinc-950'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Map Orbit</span>
                </button>
                {menuViewMode === 'showcase' && (
                  <button
                    type="button"
                    onClick={onResetShowcaseCamera}
                    className="p-1.5 rounded-md text-zinc-400 hover:text-white transition-colors"
                    title="Reset Camera Angle"
                    aria-label="Reset Camera Angle"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {isPreviewing && (
                <button
                  type="button"
                  onClick={onResetPreview}
                  className="px-3 py-2.5 rounded-lg bg-zinc-950/92 border border-sky-500/50 text-sky-300 hover:text-white text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  Exit Preview
                </button>
              )}

              {/* Primary Deploy Action */}
              {pvpRoom ? (
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={onStartPvpMatch}
                  className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-800 disabled:text-zinc-400 text-zinc-950 font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shadow-lg"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {isHost
                      ? `Deploy PvP · ${selectedMap.name}`
                      : `Waiting for Host · ${selectedMap.name}`}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onStartMatch}
                  className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shadow-lg"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Deploy · {selectedMap.name}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Paused & Game Over Modal
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-4 bg-zinc-950/75">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-white">
              {isGameOver ? 'Match Summary' : 'Match Paused'}
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              {profile.callsign} · {selectedMap.name} ({selectedMap.sizeLabel})
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono-num">
            <span className="text-zinc-300">LVL {profile.level}</span>
            <span className="text-emerald-400 font-semibold">{profile.xp} XP</span>
            <button
              type="button"
              onClick={() => onChangeConfig({ muted: !config.muted })}
              className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-200 hover:border-zinc-600"
              aria-label={config.muted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {config.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Winner Banner */}
        {isGameOver && winnerText && (
          <div className="px-6 py-4 bg-zinc-900/90 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-mono-num text-amber-400">Combat Debrief</p>
              <h2 className="font-display text-xl font-bold text-white">{winnerText}</h2>
              {matchRewardSummary && (
                <p className="text-xs text-zinc-300 mt-0.5">
                  {matchRewardSummary.won
                    ? '+1 Win recorded toward next level.'
                    : 'Defeat — win matches to level up.'}
                  {matchRewardSummary.levelsGained > 0 && (
                    <span className="ml-2 text-emerald-400 font-semibold">
                      LEVEL UP! +{matchRewardSummary.xpEarned} XP Earned
                    </span>
                  )}
                </p>
              )}
            </div>
            <div className="flex items-center gap-4 font-display text-2xl font-bold tabular-nums">
              <span className="text-sky-400">{alphaScore}</span>
              <span className="text-zinc-600">vs</span>
              <span className="text-red-400">{bravoScore}</span>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          <div className="border border-zinc-800 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-zinc-900 text-xs text-zinc-400">
                <tr>
                  <th className="py-2 px-3 text-left">Operator</th>
                  <th className="py-2 px-3 text-left">Unit</th>
                  <th className="py-2 px-3 text-right">Kills</th>
                  <th className="py-2 px-3 text-right">Deaths</th>
                  <th className="py-2 px-3 text-right">Score</th>
                </tr>
              </thead>
              <tbody>
                {scoreboard.slice(0, 10).map((row) => (
                  <tr
                    key={row.id}
                    className={`border-t border-zinc-800/80 ${
                      row.isPlayer ? 'bg-amber-500/10 text-amber-200' : 'text-zinc-300'
                    }`}
                  >
                    <td className="py-2 px-3 font-medium">{row.name}</td>
                    <td className="py-2 px-3 text-xs">
                      <span className={row.team === 'alpha' ? 'text-sky-400' : 'text-red-400'}>
                        {row.team === 'alpha' ? 'Alpha' : row.team === 'bravo' ? 'Bravo' : 'Rogue'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono-num">{row.kills}</td>
                    <td className="py-2 px-3 text-right font-mono-num">{row.deaths}</td>
                    <td className="py-2 px-3 text-right font-mono-num font-semibold">{row.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {isPaused && (
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-zinc-400 font-medium">Mouse Sensitivity</span>
                <span className="font-mono-num text-zinc-200">{config.sensitivity.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min="0.4"
                max="2.4"
                step="0.1"
                value={config.sensitivity}
                onChange={(e) => onChangeConfig({ sensitivity: parseFloat(e.target.value) })}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-zinc-900/70 border-t border-zinc-800 flex flex-wrap items-center justify-end gap-3">
          {isPaused && (
            <button
              type="button"
              onClick={onResumeMatch}
              className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Resume Match</span>
            </button>
          )}

          {pvpRoom && isPaused ? (
            <button
              type="button"
              onClick={onExitPvpToMenu}
              className="px-5 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>Leave PvP Match</span>
            </button>
          ) : pvpRoom && isGameOver ? (
            <>
              <button
                type="button"
                onClick={onReturnPvpLobby}
                className="px-5 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Users className="w-4 h-4" />
                <span>Return to PvP Room</span>
              </button>
              {pvpRoom.hostId === pvpSelfId && (
                <button
                  type="button"
                  onClick={onStartPvpMatch}
                  className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>PvP Rematch</span>
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onExitPvpToMenu}
                className="px-4 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 font-semibold text-sm transition-colors whitespace-nowrap"
              >
                Return to Hangar
              </button>
              <button
                type="button"
                onClick={onStartMatch}
                className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isPaused ? 'Restart Match' : 'Play Again'}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
