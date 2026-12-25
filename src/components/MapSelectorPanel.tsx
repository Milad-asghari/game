import React from 'react';
import { Check, Compass, Maximize2 } from 'lucide-react';
import { MAP_CATALOG, type MapId } from '../game/types';

interface MapSelectorPanelProps {
  selectedMapId: MapId;
  disabled?: boolean;
  compact?: boolean;
  onSelectMap: (mapId: MapId) => void;
}

const MapBlueprintSvg: React.FC<{ mapId: MapId; accent: string }> = ({ mapId, accent }) => {
  if (mapId === 'frostbite') {
    return (
      <svg viewBox="0 0 120 80" className="w-24 h-16 shrink-0 rounded bg-zinc-950 border border-zinc-800">
        <rect x="6" y="6" width="108" height="68" fill="#132233" stroke="#2c4866" strokeWidth="1" />
        {/* Silos NW */}
        <circle cx="28" cy="24" r="7" fill="#38bdf8" fillOpacity="0.35" stroke="#38bdf8" strokeWidth="1" />
        <circle cx="44" cy="24" r="7" fill="#38bdf8" fillOpacity="0.35" stroke="#38bdf8" strokeWidth="1" />
        {/* NE Bunker */}
        <rect x="78" y="14" width="22" height="18" fill="#94a3b8" fillOpacity="0.45" />
        {/* SW Hangar */}
        <rect x="18" y="48" width="22" height="18" fill="#64748b" fillOpacity="0.45" />
        {/* SE Helipad */}
        <circle cx="88" cy="56" r="10" fill="none" stroke={accent} strokeWidth="1.2" strokeDasharray="3 2" />
        {/* Central Bridge */}
        <rect x="44" y="36" width="32" height="8" fill={accent} fillOpacity="0.7" />
      </svg>
    );
  }

  if (mapId === 'foundry') {
    return (
      <svg viewBox="0 0 120 80" className="w-24 h-16 shrink-0 rounded bg-zinc-950 border border-zinc-800">
        <rect x="6" y="6" width="108" height="68" fill="#1b1417" stroke="#472a24" strokeWidth="1" />
        {/* Glowing Magma Vats */}
        <rect x="34" y="32" width="14" height="16" fill="#ea580c" fillOpacity="0.65" />
        <rect x="72" y="32" width="14" height="16" fill="#ea580c" fillOpacity="0.65" />
        {/* Blast Furnace & Bunker */}
        <rect x="18" y="14" width="22" height="18" fill="#78716c" fillOpacity="0.45" />
        <rect x="82" y="14" width="18" height="18" fill="#9a3412" fillOpacity="0.6" />
        {/* Rolling Mill SE */}
        <rect x="78" y="48" width="22" height="18" fill="#57534e" fillOpacity="0.5" />
        {/* Smelter Overpass */}
        <rect x="46" y="36" width="28" height="8" fill={accent} fillOpacity="0.8" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 120 80" className="w-24 h-16 shrink-0 rounded bg-zinc-950 border border-zinc-800">
      <rect x="6" y="6" width="108" height="68" fill="#191b1f" stroke="#363940" strokeWidth="1" />
      {/* NW Bunker */}
      <rect x="18" y="14" width="22" height="18" fill="#a1a1aa" fillOpacity="0.4" />
      {/* NE Outpost */}
      <rect x="80" y="14" width="20" height="16" fill="#b45309" fillOpacity="0.45" />
      {/* SE Drive-through Hangar */}
      <rect x="78" y="48" width="22" height="18" fill="#475569" fillOpacity="0.55" />
      {/* SW Freight Yard */}
      <rect x="18" y="50" width="14" height="8" fill="#64748b" fillOpacity="0.6" />
      <rect x="36" y="48" width="10" height="14" fill="#9a3412" fillOpacity="0.55" />
      {/* Central Overpass */}
      <rect x="45" y="36" width="30" height="8" fill={accent} fillOpacity="0.75" />
    </svg>
  );
};

export const MapSelectorPanel: React.FC<MapSelectorPanelProps> = ({
  selectedMapId,
  disabled = false,
  compact = false,
  onSelectMap,
}) => {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs text-zinc-400">
        <span className="flex items-center gap-1.5 font-medium">
          <Compass className="w-3.5 h-3.5 text-amber-400" />
          <span>Theater Map</span>
        </span>
        <span className="font-mono-num text-[11px] text-zinc-400 flex items-center gap-1">
          <Maximize2 className="w-3 h-3 text-zinc-500" />
          <span>120m × 120m Arena</span>
        </span>
      </div>

      <div className={compact ? 'grid grid-cols-3 gap-2' : 'space-y-2'}>
        {MAP_CATALOG.map((m) => {
          const active = selectedMapId === m.id;
          if (compact) {
            return (
              <button
                key={m.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectMap(m.id)}
                className={`p-2 rounded-lg border text-left transition-colors disabled:opacity-60 ${
                  active
                    ? 'bg-zinc-900 border-amber-500 text-white'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display text-xs font-bold truncate">{m.name}</span>
                  {active && <Check className="w-3 h-3 text-amber-400 shrink-0" />}
                </div>
                <div className="text-[10px] text-zinc-400 mt-0.5 truncate">{m.biome}</div>
              </button>
            );
          }

          return (
            <button
              key={m.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectMap(m.id)}
              className={`w-full p-2.5 rounded-lg border text-left flex items-center gap-3 transition-colors disabled:opacity-60 ${
                active
                  ? 'bg-zinc-900 border-amber-500/80 text-white'
                  : 'bg-zinc-900/50 border-zinc-800 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <MapBlueprintSvg mapId={m.id} accent={m.accentHex} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-white truncate">
                    {m.name}
                  </span>
                  {active && (
                    <span className="text-[11px] font-semibold text-amber-400 flex items-center gap-1 shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      <span>Active</span>
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-mono-num text-zinc-400 mt-0.5">
                  {m.biome} · {m.sizeLabel}
                </div>
                <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2 leading-snug">
                  {m.summary}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
