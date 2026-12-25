import React from 'react';
import { Car, Crosshair, Pause, Shield, Volume2, VolumeX } from 'lucide-react';
import { WEAPON_SPECS, type GameMode, type HudSnapshot, type WeaponId } from '../game/types';

interface TacticalHudProps {
  hud: HudSnapshot;
  mode: GameMode;
  muted: boolean;
  showScoreboard: boolean;
  pvpRoomCode?: string | null;
  onToggleMute: () => void;
  onPause: () => void;
  onRequestLock: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const TacticalHud: React.FC<TacticalHudProps> = ({
  hud,
  mode,
  muted,
  showScoreboard,
  pvpRoomCode,
  onToggleMute,
  onPause,
  onRequestLock,
}) => {
  const activeAmmo = hud.weapons[hud.activeWeapon];
  const spreadPx = Math.max(5, Math.min(34, hud.crosshairSpread));
  const healthPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));
  const armorPct = Math.max(0, Math.min(100, (hud.armor / hud.maxArmor) * 100));
  const vehicleArmorPct = Math.max(0, Math.min(100, (hud.vehicleArmor / Math.max(1, hud.vehicleMaxArmor)) * 100));
  const half = Math.max(36, hud.arenaHalfSize || 60);
  const radarHalf = half + 4;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Damage Vignette */}
      {hud.damageFlash > 0.01 && (
        <div
          className="fixed inset-0 transition-opacity duration-75"
          style={{
            opacity: hud.damageFlash * 0.75,
            background:
              'radial-gradient(circle at center, transparent 48%, rgba(220, 38, 38, 0.55) 100%)',
          }}
        />
      )}

      {/* Directional Hit Indicator Arc */}
      {hud.damageAngleRad !== null && hud.damageFlash > 0.05 && (
        <div
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56"
          style={{
            transform: `translate(-50%, -50%) rotate(${hud.damageAngleRad}rad)`,
            opacity: Math.min(1, hud.damageFlash * 1.4),
          }}
        >
          <div className="mx-auto w-14 h-2.5 bg-red-500 rounded-sm shadow-[0_0_12px_rgba(239,68,68,0.9)]" />
        </div>
      )}

      {/* Top-Left: Radar Minimap & Match Score */}
      <div className="fixed top-4 left-4 flex items-start gap-3">
        <div className="relative w-32 h-32 rounded-lg bg-zinc-950/85 border border-zinc-700/80 overflow-hidden">
              <svg viewBox={`-${radarHalf} -${radarHalf} ${radarHalf * 2} ${radarHalf * 2}`} className="w-full h-full">
                <circle cx="0" cy="0" r={half * 0.45} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="0.9" />
                <circle cx="0" cy="0" r={half * 0.85} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="0.9" />

                {hud.minimapStructures.map((s, idx) => (
                  <rect
                    key={idx}
                    x={s.x - s.w / 2}
                    y={s.z - s.d / 2}
                    width={s.w}
                    height={s.d}
                    fill={s.color}
                    fillOpacity={0.55}
                  />
                ))}

                {hud.radarBlips.map((b) => {
                  const dist = Math.hypot(b.x - hud.playerPos.x, b.z - hud.playerPos.z);
                  const isAlly = mode === 'tdm' && b.team === hud.playerTeam;
                  if (!isAlly && !b.firing && dist > 34) return null;
                  return (
                    <circle
                      key={b.id}
                      cx={b.x}
                      cy={b.z}
                      r={b.firing ? 3.2 : 2.4}
                      fill={isAlly ? '#38bdf8' : '#ef4444'}
                    />
                  );
                })}

                <g transform={`translate(${hud.playerPos.x}, ${hud.playerPos.z}) rotate(${(-hud.playerPos.yaw * 180) / Math.PI})`}>
                  <path d="M 0 0 L -10 -19 L 10 -19 Z" fill="rgba(245, 158, 11, 0.26)" />
                  <circle cx="0" cy="0" r="3.2" fill="#f59e0b" />
                </g>
              </svg>
              <span className="absolute top-1 left-1.5 text-[10px] font-mono-num text-zinc-400">RADAR</span>
            </div>

        <div className="bg-zinc-950/85 border border-zinc-700/80 rounded-lg px-3.5 py-2.5 flex items-center gap-4">
          <div className="flex flex-col">
            <span className="text-[11px] text-sky-400 font-medium tracking-wide">
              {mode === 'tdm' ? (hud.playerTeam === 'alpha' ? 'Alpha (You)' : 'Alpha') : 'You'}
            </span>
            <span className="font-display text-2xl font-bold leading-none text-white tabular-nums">
              {hud.alphaScore}
            </span>
          </div>
          <div className="flex flex-col items-center px-2 border-x border-zinc-800">
            <span className="font-mono-num text-sm font-bold text-amber-400">
              {formatTime(hud.matchTimeRemaining)}
            </span>
            <span className="text-[11px] text-zinc-400 font-mono-num">
              {pvpRoomCode ? `PVP ${pvpRoomCode} · ` : ''}Target {hud.killTarget}
            </span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[11px] text-red-400 font-medium tracking-wide">
              {mode === 'tdm' ? (hud.playerTeam === 'bravo' ? 'Bravo (You)' : 'Bravo') : 'Leader'}
            </span>
            <span className="font-display text-2xl font-bold leading-none text-white tabular-nums">
              {hud.bravoScore}
            </span>
          </div>
        </div>
      </div>

      {/* Top-Right: Utility Controls & Kill Feed */}
      <div className="fixed top-4 right-4 flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex items-center gap-2">
          {!hud.pointerLocked && (
            <button
              type="button"
              onClick={onRequestLock}
              className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Lock Mouse Aim
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            className="p-2 rounded-md bg-zinc-950/85 border border-zinc-700/80 text-zinc-200 hover:text-white hover:border-zinc-500 transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause Match"
            className="px-3 py-2 rounded-md bg-zinc-950/85 border border-zinc-700/80 text-zinc-200 hover:text-white hover:border-zinc-500 text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>Pause (P)</span>
          </button>
        </div>

        <div className="flex flex-col items-end gap-1.5 mt-1">
          {hud.killFeed.map((entry) => (
            <div
              key={entry.id}
              className="bg-zinc-950/85 border border-zinc-800 rounded px-2.5 py-1 text-xs flex items-center gap-1.5"
            >
              <span className={entry.killerTeam === 'alpha' ? 'text-sky-400 font-semibold' : 'text-red-400 font-semibold'}>
                {entry.killer}
              </span>
              <span className="text-zinc-500">·</span>
              <span className="text-zinc-300 font-mono-num text-[11px]">{entry.weapon}</span>
              {entry.headshot && (
                <Crosshair className="w-3.5 h-3.5 text-amber-400" aria-label="Headshot" />
              )}
              <span className="text-zinc-500">→</span>
              <span className={entry.victimTeam === 'alpha' ? 'text-sky-400 font-semibold' : 'text-red-400 font-semibold'}>
                {entry.victim}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Top-Center Tactical Banner */}
      {hud.bannerMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 bg-zinc-950/90 border border-amber-500/50 rounded-md px-4 py-1.5">
          <span className="font-display text-sm font-semibold tracking-wider text-amber-300">
            {hud.bannerMessage}
          </span>
        </div>
      )}

      {/* Enter Vehicle Prompt */}
      {hud.nearVehicle && !hud.inVehicle && hud.respawnTimer <= 0 && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 bg-zinc-950/90 border border-amber-500/60 rounded-lg px-4 py-2 flex items-center gap-2">
          <Car className="w-4 h-4 text-amber-400" />
          <span className="text-xs font-semibold text-white">
            Press <span className="font-mono-num text-amber-400">E</span> to Drive {hud.vehicleName}
          </span>
        </div>
      )}

      {/* Floating 3D-Projected Damage Numbers */}
      {hud.floatingHits.map((fh) => (
        <div
          key={fh.id}
          className="fixed font-display font-bold pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{
            left: fh.x,
            top: fh.y,
            opacity: Math.max(0, 1 - fh.age / 0.7),
            color: fh.headshot ? '#fbbf24' : '#f4f4f5',
            fontSize: fh.headshot ? '18px' : '14px',
            textShadow: '0 1px 4px rgba(0,0,0,0.9)',
          }}
        >
          {fh.damage}
          {fh.headshot ? '!' : ''}
        </div>
      ))}

      {/* TV-Guided Missile Camera Reticle & Telemetry Overlay */}
      {hud.respawnTimer <= 0 && hud.guidingRocket && (
        <div className="fixed inset-0 pointer-events-none flex flex-col items-center justify-between py-20">
          <div className="bg-zinc-950/85 border border-amber-500/70 rounded-lg px-4 py-1.5 flex items-center gap-4 text-xs font-mono-num">
            <span className="text-amber-400 font-bold tracking-wider">TV-GUIDANCE ACTIVE</span>
            <span className="text-zinc-300">{hud.rocketSpeedKmh} KM/H</span>
            <span className="text-emerald-300">FUEL {hud.rocketFuelPct}%</span>
          </div>

          <div className="relative w-44 h-44 flex items-center justify-center">
            <div className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-amber-400/90" />
            <div className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-amber-400/90" />
            <div className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-amber-400/90" />
            <div className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-amber-400/90" />
            <div className="w-8 h-0.5 bg-amber-400/80" />
            <div className="absolute w-0.5 h-8 bg-amber-400/80" />
            <div className="w-2 h-2 rounded-full border border-amber-300" />
          </div>

          <div className="bg-zinc-950/85 border border-zinc-700/80 rounded-lg px-4 py-2 flex flex-col items-center gap-1.5 w-80">
            <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  hud.rocketFuelPct <= 25 ? 'bg-red-500' : 'bg-amber-400'
                }`}
                style={{ width: `${hud.rocketFuelPct}%` }}
              />
            </div>
            <span className="text-[11px] font-mono-num text-zinc-300">
              Mouse Steer · W Boost / S Brake · Space / Click Detonate
            </span>
          </div>
        </div>
      )}

      {/* Dynamic Center Crosshair + Hitmarker + Reload Bar */}
      {hud.respawnTimer <= 0 && !hud.inVehicle && !hud.guidingRocket && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          {!hud.isAds ? (
            <div className="relative w-20 h-20">
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-white/90" />
              <div
                className="absolute left-1/2 -translate-x-1/2 w-0.5 h-2.5 bg-white/90 shadow-sm"
                style={{ bottom: `calc(50% + ${spreadPx}px)` }}
              />
              <div
                className="absolute left-1/2 -translate-x-1/2 w-0.5 h-2.5 bg-white/90 shadow-sm"
                style={{ top: `calc(50% + ${spreadPx}px)` }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 h-0.5 w-2.5 bg-white/90 shadow-sm"
                style={{ right: `calc(50% + ${spreadPx}px)` }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 h-0.5 w-2.5 bg-white/90 shadow-sm"
                style={{ left: `calc(50% + ${spreadPx}px)` }}
              />
            </div>
          ) : (
            <div className="w-1 h-1 rounded-full bg-red-500/80" />
          )}

          {hud.hitmarkerKind !== 'none' && (
            <svg
              viewBox="0 0 32 32"
              className="w-8 h-8 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
            >
              <g
                stroke={
                  hud.hitmarkerKind === 'kill'
                    ? '#ef4444'
                    : hud.hitmarkerKind === 'head'
                      ? '#fbbf24'
                      : '#ffffff'
                }
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                <line x1="6" y1="6" x2="12" y2="12" />
                <line x1="26" y1="6" x2="20" y2="12" />
                <line x1="6" y1="26" x2="12" y2="20" />
                <line x1="26" y1="26" x2="20" y2="20" />
              </g>
            </svg>
          )}

          {hud.isReloading && (
            <div className="absolute left-1/2 top-12 -translate-x-1/2 w-28 flex flex-col items-center gap-1">
              <span className="text-[11px] font-mono-num text-amber-400 font-semibold">RELOADING</span>
              <div className="w-full h-1.5 bg-zinc-900/90 border border-zinc-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.min(100, Math.round(hud.reloadProgress * 100))}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Respawn Overlay */}
      {hud.respawnTimer > 0 && (
        <div className="fixed inset-0 bg-zinc-950/60 flex items-center justify-center">
          <div className="bg-zinc-950/90 border border-zinc-700 rounded-lg px-8 py-6 text-center">
            <p className="text-xs font-mono-num text-red-400 tracking-wider">OPERATOR DOWN</p>
            <p className="font-display text-3xl font-bold text-white mt-1 tabular-nums">
              Redeploying in {hud.respawnTimer.toFixed(1)}s
            </p>
          </div>
        </div>
      )}

      {/* Bottom-Left: Health, Armor & Stamina */}
      <div className="fixed bottom-4 left-4 bg-zinc-950/85 border border-zinc-700/80 rounded-lg px-4 py-3 w-72">
        <div className="flex items-baseline justify-between">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold leading-none text-white tabular-nums">
              {hud.health}
            </span>
            <span className="text-xs text-zinc-400">HP</span>
          </div>
          <div className="flex items-center gap-1.5 text-sky-400">
            <Shield className="w-3.5 h-3.5" />
            <span className="font-mono-num text-sm font-semibold tabular-nums">{hud.armor}</span>
          </div>
        </div>

        <div className="w-full h-2 bg-zinc-800 rounded-sm overflow-hidden mt-2">
          <div
            className={`h-full transition-all duration-100 ${
              hud.health <= 30 ? 'bg-red-500' : 'bg-emerald-400'
            }`}
            style={{ width: `${healthPct}%` }}
          />
        </div>

        <div className="grid grid-cols-2 gap-2 mt-1.5">
          <div className="h-1 bg-zinc-800 rounded-sm overflow-hidden">
            <div className="h-full bg-sky-400" style={{ width: `${armorPct}%` }} />
          </div>
          <div className="h-1 bg-zinc-800 rounded-sm overflow-hidden">
            <div className="h-full bg-amber-400" style={{ width: `${hud.stamina}%` }} />
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] text-zinc-400 mt-2">
          <span>{hud.inVehicle ? 'Driving Vehicle' : hud.isCrouching ? 'Crouched' : hud.isSprinting ? 'Sprinting' : 'Standing'}</span>
          <span className="text-zinc-500">{hud.inVehicle ? 'WASD · Space Brake · E Exit' : 'WASD · Shift · C · Space'}</span>
        </div>
      </div>

      {/* Bottom-Right: Weapon Ammo OR Vehicle Telemetry */}
      {hud.inVehicle ? (
        <div className="fixed bottom-4 right-4 bg-zinc-950/85 border border-amber-500/50 rounded-lg px-4 py-3 min-w-72">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-display text-sm font-bold text-amber-400 tracking-wide">
                {hud.vehicleName}
              </p>
              <p className="text-[11px] text-zinc-400">Hull Armor {hud.vehicleArmor} / {hud.vehicleMaxArmor}</p>
            </div>
            <div className="text-right">
              <span className="font-display text-3xl font-bold leading-none text-white tabular-nums">
                {hud.vehicleSpeedKmh}
              </span>
              <span className="font-mono-num text-xs text-zinc-400 ml-1">KM/H</span>
            </div>
          </div>
          <div className="w-full h-2 bg-zinc-800 rounded-sm overflow-hidden mt-2.5">
            <div className="h-full bg-amber-400 transition-all duration-100" style={{ width: `${vehicleArmorPct}%` }} />
          </div>
          <p className="text-[11px] text-zinc-400 mt-2">Ram enemy bots at speed or press E to exit</p>
        </div>
      ) : (
        <div className="fixed bottom-4 right-4 bg-zinc-950/85 border border-zinc-700/80 rounded-lg px-4 py-3 min-w-72">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-display text-sm font-bold text-white tracking-wide">
                {hud.activeWeaponName}
              </p>
              <p className="text-[11px] text-zinc-400">
                {hud.activeWeaponCaliber} · {hud.activeWeaponFireMode}
              </p>
            </div>
            <div className="text-right">
              <span
                className={`font-display text-3xl font-bold leading-none tabular-nums ${
                  activeAmmo.mag <= 5 ? 'text-red-400' : 'text-white'
                }`}
              >
                {activeAmmo.mag}
              </span>
              <span className="font-mono-num text-sm text-zinc-400 ml-1.5 tabular-nums">
                / {activeAmmo.reserve}
              </span>
            </div>
          </div>

          <div
            className={`grid gap-1.5 mt-2.5 pt-2 border-t border-zinc-800 ${
              hud.rocketUnlocked ? 'grid-cols-4' : 'grid-cols-3'
            }`}
          >
            {(
              (hud.rocketUnlocked
                ? ['rifle', 'smg', 'pistol', 'rocket']
                : ['rifle', 'smg', 'pistol']) as WeaponId[]
            ).map((wId) => {
              const spec = WEAPON_SPECS[wId];
              const active = hud.activeWeapon === wId;
              return (
                <div
                  key={wId}
                  className={`px-2 py-1 rounded text-[11px] font-mono-num flex items-center justify-between ${
                    active
                      ? 'bg-amber-500/20 border border-amber-500/60 text-amber-300'
                      : 'bg-zinc-900/70 border border-zinc-800 text-zinc-400'
                  }`}
                >
                  <span>{spec.slot}</span>
                  <span>{wId === 'rocket' ? 'RPG' : wId.toUpperCase()}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Hold Tab Scoreboard */}
      {showScoreboard && (
        <div className="fixed inset-0 flex items-center justify-center bg-zinc-950/65">
          <div className="w-full max-w-2xl bg-zinc-950/95 border border-zinc-700 rounded-xl p-5">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <h2 className="font-display text-lg font-bold text-white">Match Standings</h2>
              <span className="text-xs font-mono-num text-zinc-400">
                {mode === 'tdm' ? `Alpha ${hud.alphaScore} — Bravo ${hud.bravoScore}` : `Target ${hud.killTarget} Eliminations`}
              </span>
            </div>
            <table className="w-full text-sm mt-3">
              <thead>
                <tr className="text-left text-xs text-zinc-400 border-b border-zinc-800">
                  <th className="py-2">Operator</th>
                  <th className="py-2">Team</th>
                  <th className="py-2 text-right">Kills</th>
                  <th className="py-2 text-right">Deaths</th>
                  <th className="py-2 text-right">Score</th>
                </tr>
              </thead>
              <tbody>
                {hud.scoreboard.map((row) => (
                  <tr
                    key={row.id}
                    className={`border-b border-zinc-900 ${row.isPlayer ? 'bg-amber-500/10 text-amber-200' : 'text-zinc-200'}`}
                  >
                    <td className="py-2 font-medium">{row.name}</td>
                    <td className="py-2 text-xs">
                      <span className={row.team === 'alpha' ? 'text-sky-400' : 'text-red-400'}>
                        {row.team === 'alpha' ? 'Alpha' : row.team === 'bravo' ? 'Bravo' : 'Rogue'}
                      </span>
                    </td>
                    <td className="py-2 text-right font-mono-num">{row.kills}</td>
                    <td className="py-2 text-right font-mono-num">{row.deaths}</td>
                    <td className="py-2 text-right font-mono-num font-semibold">{row.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
