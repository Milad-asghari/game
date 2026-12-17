import React, { useState } from 'react';
import {
  Car,
  Crosshair,
  LogOut,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { computeEffectiveLoadout } from '../game/rpgCatalog';
import type {
  CombatantStat,
  Difficulty,
  EquippedLoadout,
  GameMode,
  MatchConfig,
  MatchPhase,
  OperatorProfile,
} from '../game/types';
import { ArmoryPanel } from './ArmoryPanel';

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
  onChangeConfig: (patch: Partial<MatchConfig>) => void;
  onStartMatch: () => void;
  onResumeMatch: () => void;
  onUnlockOrEquip: (
    itemId: string,
    costXp: number,
    equipPatch: Partial<EquippedLoadout>,
  ) => void;
  onSignOut: () => void;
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
  onChangeConfig,
  onStartMatch,
  onResumeMatch,
  onUnlockOrEquip,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<'deploy' | 'armory'>('deploy');

  if (phase === 'playing') return null;

  const isMenu = phase === 'menu';
  const isPaused = phase === 'paused';
  const isGameOver = phase === 'gameover';

  const winsIntoLevel = profile.wins % 10;
  const effectiveLoadout = computeEffectiveLoadout(profile.equipped);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-4 bg-zinc-950/70">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-zinc-950/95 border border-zinc-800 rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <Crosshair className="w-5 h-5 text-amber-400" />
              <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                Ironhold: Tactical Arena
              </h1>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Operator <span className="text-zinc-100 font-semibold">{profile.callsign}</span> · Outpost Meridian
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
            <div className="px-2.5 py-1.5 rounded-md bg-zinc-900 border border-zinc-800 flex items-center gap-2">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-mono-num font-bold text-white">LVL {profile.level}</span>
              <span className="text-zinc-600">·</span>
              <span className="font-mono-num text-zinc-300">{winsIntoLevel}/10 Wins</span>
            </div>

            <div className="px-2.5 py-1.5 rounded-md bg-zinc-900 border border-zinc-800 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-mono-num font-bold text-emerald-300">{profile.xp} XP</span>
              {profile.allUnlocked && (
                <span className="text-amber-300 font-semibold ml-1">· All Unlocked</span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onChangeConfig({ muted: !config.muted })}
              className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-200 hover:border-zinc-600 transition-colors"
              aria-label={config.muted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {config.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-600 transition-colors"
              aria-label="Sign Out"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Top Navigation Tabs */}
        <div className="px-6 py-2.5 bg-zinc-900/50 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('deploy')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                activeTab === 'deploy'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>Deploy & Match Setup</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('armory')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                activeTab === 'armory'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Armory & Garage</span>
            </button>
          </div>

          <div className="text-[11px] font-mono-num text-zinc-400">
            10 Wins = +1 Level (+10 XP) · Total Wins: <span className="text-zinc-200">{profile.wins}</span> · Kills: <span className="text-zinc-200">{profile.totalKills}</span>
          </div>
        </div>

        {/* Game Over Winner & Progression Banner */}
        {isGameOver && winnerText && (
          <div className="px-6 py-3.5 bg-zinc-900/90 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-mono-num text-amber-400">Match Complete</p>
              <h2 className="font-display text-xl font-bold text-white">{winnerText}</h2>
              {matchRewardSummary && (
                <p className="text-xs text-zinc-300 mt-0.5">
                  {matchRewardSummary.won ? '+1 Win recorded toward next level.' : 'Defeat — win matches to level up.'}
                  {matchRewardSummary.levelsGained > 0 && (
                    <span className="ml-2 text-emerald-400 font-semibold">
                      LEVEL UP! +{matchRewardSummary.xpEarned} XP Earned
                    </span>
                  )}
                </p>
              )}
            </div>
            <div className="flex items-center gap-4 font-display text-xl font-bold tabular-nums">
              <span className="text-sky-400">{alphaScore}</span>
              <span className="text-zinc-600">vs</span>
              <span className="text-red-400">{bravoScore}</span>
            </div>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {activeTab === 'armory' ? (
            <ArmoryPanel
              profile={profile}
              busyItemId={busyArmoryItemId}
              errorMsg={armoryError}
              onUnlockOrEquip={onUnlockOrEquip}
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Match Configuration or Scoreboard */}
              <div className="lg:col-span-7 space-y-5">
                {isGameOver ? (
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-200 mb-3">Final Match Standings</h3>
                    <div className="border border-zinc-800 rounded-lg overflow-hidden">
                      <table className="w-full text-sm">
                        <thead className="bg-zinc-900/80 text-xs text-zinc-400">
                          <tr>
                            <th className="py-2 px-3 text-left">Operator</th>
                            <th className="py-2 px-3 text-left">Unit</th>
                            <th className="py-2 px-3 text-right">Kills</th>
                            <th className="py-2 px-3 text-right">Deaths</th>
                            <th className="py-2 px-3 text-right">Score</th>
                          </tr>
                        </thead>
                        <tbody>
                          {scoreboard.slice(0, 7).map((row) => (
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
                  </div>
                ) : (
                  <>
                    {/* Mode Selection */}
                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-2">
                        Combat Mode
                      </label>
                      <div className="grid grid-cols-2 gap-2 p-1 bg-zinc-900 rounded-lg border border-zinc-800">
                        {(
                          [
                            { id: 'tdm', label: 'Team Deathmatch', sub: 'Alpha Squad vs Bravo Bots' },
                            { id: 'ffa', label: 'Free-For-All', sub: 'Every Bot Hostile' },
                          ] as Array<{ id: GameMode; label: string; sub: string }>
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => onChangeConfig({ mode: m.id })}
                            className={`px-3 py-2.5 rounded-md text-left transition-colors ${
                              config.mode === m.id
                                ? 'bg-amber-500 text-zinc-950 font-semibold'
                                : 'text-zinc-300 hover:text-white hover:bg-zinc-800/70'
                            }`}
                          >
                            <div className="text-sm leading-tight">{m.label}</div>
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
                      <div className="grid grid-cols-3 gap-2 p-1 bg-zinc-900 rounded-lg border border-zinc-800">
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
                            className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors ${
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
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-zinc-400 mb-2">
                          Active Bots
                        </label>
                        <div className="grid grid-cols-3 gap-1.5 p-1 bg-zinc-900 rounded-lg border border-zinc-800">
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
                        <label className="block text-xs font-medium text-zinc-400 mb-2">
                          Score Limit
                        </label>
                        <div className="grid grid-cols-3 gap-1.5 p-1 bg-zinc-900 rounded-lg border border-zinc-800">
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
                  </>
                )}
              </div>

              {/* Right Column: Active Loadout & Controls Briefing */}
              <div className="lg:col-span-5 bg-zinc-900/60 border border-zinc-800 rounded-lg p-4 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-zinc-200 mb-2">
                      <span className="flex items-center gap-1.5">
                        <Shield className="w-4 h-4 text-amber-400" />
                        <span>Equipped Loadout</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('armory')}
                        className="text-amber-400 hover:text-amber-300 font-semibold"
                      >
                        Customize →
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs bg-zinc-950/70 border border-zinc-800 rounded-md p-2.5">
                      <div>
                        <span className="text-zinc-500">Primary</span>
                        <div className="font-semibold text-zinc-100 truncate">
                          {effectiveLoadout.primarySpec.shortName}
                        </div>
                      </div>
                      <div>
                        <span className="text-zinc-500">Vehicle</span>
                        <div className="font-semibold text-amber-300 truncate flex items-center gap-1">
                          <Car className="w-3 h-3 shrink-0" />
                          <span className="truncate">{effectiveLoadout.carName}</span>
                        </div>
                      </div>
                      <div>
                        <span className="text-zinc-500">Vitals</span>
                        <div className="font-mono-num text-emerald-300">
                          {effectiveLoadout.maxHealth} HP · {effectiveLoadout.maxArmor} AP
                        </div>
                      </div>
                      <div>
                        <span className="text-zinc-500">Skin Theme</span>
                        <div className="font-semibold text-sky-300 capitalize">
                          {effectiveLoadout.skinTheme}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-zinc-300">
                    <div className="flex justify-between py-1 border-b border-zinc-800/80">
                      <span className="text-zinc-400">Move / Sprint / Crouch</span>
                      <span className="font-mono-num text-zinc-100">WASD · Shift · C</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-zinc-800/80">
                      <span className="text-zinc-400">Fire / Aim Down Sights</span>
                      <span className="font-mono-num text-zinc-100">Left / Right Click</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-zinc-800/80">
                      <span className="text-zinc-400">Reload / Weapons</span>
                      <span className="font-mono-num text-zinc-100">R · 1 / 2 / 3</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-zinc-800/80">
                      <span className="text-zinc-400">Drive / Exit Vehicle</span>
                      <span className="font-mono-num text-amber-300">E (Near Parked Car)</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-zinc-400">Scoreboard / Pause</span>
                      <span className="font-mono-num text-zinc-100">Tab · P / Esc</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-zinc-800 text-xs text-zinc-400">
                  Walk up to your parked vehicle on the left flank and press <span className="text-amber-300 font-semibold">E</span> to drive and ram hostiles.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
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
          <button
            type="button"
            onClick={onStartMatch}
            className={`px-5 py-2.5 rounded-lg font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap ${
              isPaused
                ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700'
                : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
            }`}
          >
            {isMenu ? <Play className="w-4 h-4 fill-current" /> : <RotateCcw className="w-4 h-4" />}
            <span>{isMenu ? 'Deploy to Arena' : isPaused ? 'Restart Match' : 'Play Again'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
