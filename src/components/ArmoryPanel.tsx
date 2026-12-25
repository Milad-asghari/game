import React, { useState } from 'react';
import { Car, Check, Crosshair, Eye, Lock, Palette, RotateCcw, Shield, Wrench } from 'lucide-react';
import type { ShowcaseFocus } from '../game/engine';
import {
  CAR_CATALOG,
  EQUIPMENT_CATALOG,
  GUN_CATALOG,
  MOD_CATALOG,
  SKIN_CATALOG,
  computeEffectiveLoadout,
  type ArmoryCategory,
} from '../game/rpgCatalog';
import type { EquippedLoadout, GunCatalogId, OperatorProfile } from '../game/types';

interface ArmoryPanelProps {
  profile: OperatorProfile;
  previewEquipped: EquippedLoadout;
  previewGunId: GunCatalogId;
  isPreviewing: boolean;
  busyItemId: string | null;
  errorMsg: string | null;
  onSelectPreview: (
    patch: Partial<EquippedLoadout>,
    focus: ShowcaseFocus,
    gunPreviewId?: GunCatalogId,
  ) => void;
  onResetPreview: () => void;
  onUnlockOrEquip: (
    itemId: string,
    costXp: number,
    equipPatch: Partial<EquippedLoadout>,
  ) => void;
}

const RARITY_COLOR: Record<string, string> = {
  Starter: 'text-zinc-400',
  Standard: 'text-sky-400',
  Tactical: 'text-emerald-400',
  Elite: 'text-amber-400',
  Mythic: 'text-orange-400',
};

export const ArmoryPanel: React.FC<ArmoryPanelProps> = ({
  profile,
  previewEquipped,
  previewGunId,
  isPreviewing,
  busyItemId,
  errorMsg,
  onSelectPreview,
  onResetPreview,
  onUnlockOrEquip,
}) => {
  const [category, setCategory] = useState<ArmoryCategory>('skins');

  const previewEffective = computeEffectiveLoadout(
    previewEquipped,
    profile.unlockedItems,
    profile.allUnlocked,
  );

  const isUnlocked = (id: string) =>
    profile.allUnlocked || profile.unlockedItems.includes(id);

  const renderActionBtn = (
    itemId: string,
    costXp: number,
    equipped: boolean,
    equipPatch: Partial<EquippedLoadout>,
    focus: ShowcaseFocus,
    gunId?: GunCatalogId,
  ) => {
    const owned = isUnlocked(itemId);
    const canAfford = profile.xp >= costXp;
    const busy = busyItemId === itemId;

    if (equipped) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold whitespace-nowrap">
          <Check className="w-3.5 h-3.5" />
          Equipped
        </span>
      );
    }

    if (owned) {
      return (
        <button
          type="button"
          disabled={busy}
          onClick={(e) => {
            e.stopPropagation();
            onSelectPreview(equipPatch, focus, gunId);
            onUnlockOrEquip(itemId, 0, equipPatch);
          }}
          className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50"
        >
          {busy ? 'Equipping...' : 'Equip'}
        </button>
      );
    }

    return (
      <button
        type="button"
        disabled={!canAfford || busy}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPreview(equipPatch, focus, gunId);
          onUnlockOrEquip(itemId, costXp, equipPatch);
        }}
        className={`px-3 py-1 rounded text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
          canAfford
            ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
            : 'bg-zinc-900 border border-zinc-800 text-zinc-500 cursor-not-allowed'
        }`}
      >
        <Lock className="w-3 h-3" />
        <span>{busy ? 'Unlocking...' : `Unlock · ${costXp} XP`}</span>
      </button>
    );
  };

  return (
    <div className="space-y-3.5">
      {/* Live Showcase Stats Readout */}
      <div className="grid grid-cols-5 gap-1.5 p-2.5 bg-zinc-900 border border-zinc-800 rounded-lg text-[11px]">
        <div>
          <div className="text-zinc-400">Dmg</div>
          <div className="font-mono-num font-bold text-white mt-0.5 tabular-nums">
            {previewEffective.primarySpec.damage}
          </div>
        </div>
        <div>
          <div className="text-zinc-400">HP</div>
          <div className="font-mono-num font-bold text-emerald-400 mt-0.5 tabular-nums">
            {previewEffective.maxHealth}
          </div>
        </div>
        <div>
          <div className="text-zinc-400">Armor</div>
          <div className="font-mono-num font-bold text-sky-400 mt-0.5 tabular-nums">
            {previewEffective.maxArmor}
          </div>
        </div>
        <div>
          <div className="text-zinc-400">Speed</div>
          <div className="font-mono-num font-bold text-amber-300 mt-0.5 tabular-nums">
            {Math.round(previewEffective.moveSpeedMultiplier * 100)}%
          </div>
        </div>
        <div>
          <div className="text-zinc-400">Vehicle</div>
          <div className="font-mono-num font-bold text-zinc-100 mt-0.5 tabular-nums">
            {previewEffective.carMaxArmor} AP
          </div>
        </div>
      </div>

      {/* Demo Banner */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-zinc-900/70 border border-zinc-800 text-[11px]">
        <span className="text-zinc-300 flex items-center gap-1.5">
          <Eye className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Click any item to demo it live on the 3D stage</span>
        </span>
        {isPreviewing && (
          <button
            type="button"
            onClick={onResetPreview}
            className="text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1 shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Category Tabs */}
      <div className="grid grid-cols-5 gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-lg">
        {(
          [
            { id: 'skins', label: 'Skins', icon: Palette },
            { id: 'equipment', label: 'Gear', icon: Shield },
            { id: 'guns', label: 'Guns', icon: Crosshair },
            { id: 'mods', label: 'Mods', icon: Wrench },
            { id: 'cars', label: 'Cars', icon: Car },
          ] as Array<{ id: ArmoryCategory; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setCategory(tab.id);
                if (tab.id === 'skins') onSelectPreview({}, 'kit');
                else if (tab.id === 'equipment') onSelectPreview({}, 'gear');
                else if (tab.id === 'guns' || tab.id === 'mods') onSelectPreview({}, 'weapon');
                else if (tab.id === 'cars') onSelectPreview({}, 'vehicle');
              }}
              className={`py-1.5 px-1.5 rounded text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                active ? 'bg-amber-500 text-zinc-950' : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Icon className="w-3 h-3 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="px-3 py-2 rounded-md bg-red-500/15 border border-red-500/40 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Docked Single-Column Item Cards */}
      <div className="space-y-2.5">
        {category === 'skins' &&
          SKIN_CATALOG.map((skin) => {
            const isEquipped = profile.equipped.skinTheme === skin.id;
            const isDemoed = previewEquipped.skinTheme === skin.id;
            return (
              <div
                key={skin.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectPreview({ skinTheme: skin.id }, 'kit')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onSelectPreview({ skinTheme: skin.id }, 'kit');
                }}
                className={`p-3 rounded-lg border transition-colors cursor-pointer ${
                  isDemoed
                    ? 'bg-zinc-900 border-amber-500/75'
                    : 'bg-zinc-900/55 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex -space-x-1 shrink-0">
                      {skin.swatchColors.map((hex) => (
                        <span
                          key={hex}
                          className="w-3.5 h-3.5 rounded-sm border border-zinc-950"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <span className="font-display text-sm font-bold text-white truncate">
                      {skin.name}
                    </span>
                  </div>
                  <span className={`text-[11px] font-semibold shrink-0 ${RARITY_COLOR[skin.rarity]}`}>
                    {skin.rarity}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-1">{skin.description}</p>
                <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-zinc-800/80">
                  <span className="text-[11px] font-mono-num text-zinc-400">
                    {isDemoed && !isEquipped ? 'Previewing on 3D Stage' : 'Guns · Vehicle · Armor'}
                  </span>
                  {renderActionBtn(skin.id, skin.costXp, isEquipped, { skinTheme: skin.id }, 'kit')}
                </div>
              </div>
            );
          })}

        {category === 'equipment' &&
          EQUIPMENT_CATALOG.map((eq) => {
            const isEquipped = profile.equipped[eq.equipSlot] === eq.id;
            const isDemoed = previewEquipped[eq.equipSlot] === eq.id;
            const patch: Partial<EquippedLoadout> = { [eq.equipSlot]: eq.id };
            return (
              <div
                key={eq.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectPreview(patch, 'gear')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onSelectPreview(patch, 'gear');
                }}
                className={`p-3 rounded-lg border transition-colors cursor-pointer ${
                  isDemoed
                    ? 'bg-zinc-900 border-amber-500/75'
                    : 'bg-zinc-900/55 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-white">{eq.name}</span>
                  <span className={`text-[11px] font-semibold ${RARITY_COLOR[eq.rarity]}`}>
                    {eq.rarity}
                  </span>
                </div>
                <p className="text-xs text-sky-300 mt-1">{eq.statSummary}</p>
                <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-zinc-800/80">
                  <span className="text-[11px] font-mono-num text-zinc-400">
                    {eq.equipSlot === 'armor' ? 'CHEST & EXO-PLATE' : 'BOOTS & MOBILITY'}
                  </span>
                  {renderActionBtn(eq.id, eq.costXp, isEquipped, patch, 'gear')}
                </div>
              </div>
            );
          })}

        {category === 'guns' &&
          GUN_CATALOG.map((gun) => {
            const isHeavy = gun.slotType === 'heavy';
            const isEquipped = isHeavy
              ? isUnlocked(gun.id)
              : gun.slotType === 'primary'
                ? profile.equipped.primaryGun === gun.id
                : profile.equipped.sidearmGun === gun.id;
            const isDemoed = previewGunId === gun.id;
            const patch: Partial<EquippedLoadout> = isHeavy
              ? {}
              : gun.slotType === 'primary'
                ? { primaryGun: gun.id }
                : { sidearmGun: gun.id };
            return (
              <div
                key={gun.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectPreview(patch, 'weapon', gun.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onSelectPreview(patch, 'weapon', gun.id);
                }}
                className={`p-3 rounded-lg border transition-colors cursor-pointer ${
                  isDemoed
                    ? 'bg-zinc-900 border-amber-500/75'
                    : 'bg-zinc-900/55 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-white">{gun.name}</span>
                  <span className={`text-[11px] font-semibold ${RARITY_COLOR[gun.rarity]}`}>
                    {gun.rarity}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-1">{gun.description}</p>
                <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-zinc-800/80">
                  <span className="text-[11px] font-mono-num text-zinc-300">
                    DMG {gun.spec.damage} · {isHeavy ? 'GUIDED · KEY 4' : `${gun.spec.rpm} RPM`}
                  </span>
                  {renderActionBtn(gun.id, gun.costXp, isEquipped, patch, 'weapon', gun.id)}
                </div>
              </div>
            );
          })}

        {category === 'mods' &&
          MOD_CATALOG.map((mod) => {
            const isEquipped = profile.equipped[mod.modSlot] === mod.id;
            const isDemoed = previewEquipped[mod.modSlot] === mod.id;
            const patch: Partial<EquippedLoadout> = { [mod.modSlot]: mod.id };
            return (
              <div
                key={mod.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectPreview(patch, 'weapon')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onSelectPreview(patch, 'weapon');
                }}
                className={`p-3 rounded-lg border transition-colors cursor-pointer ${
                  isDemoed
                    ? 'bg-zinc-900 border-amber-500/75'
                    : 'bg-zinc-900/55 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-white">{mod.name}</span>
                  <span className={`text-[11px] font-semibold ${RARITY_COLOR[mod.rarity]}`}>
                    {mod.rarity}
                  </span>
                </div>
                <p className="text-xs text-amber-300 mt-1">{mod.statSummary}</p>
                <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-zinc-800/80">
                  <span className="text-[11px] font-mono-num text-zinc-400">
                    {mod.modSlot.replace('Mod', '').toUpperCase()} ATTACHMENT
                  </span>
                  {renderActionBtn(mod.id, mod.costXp, isEquipped, patch, 'weapon')}
                </div>
              </div>
            );
          })}

        {category === 'cars' &&
          CAR_CATALOG.map((car) => {
            const isEquipped = profile.equipped.car === car.id;
            const isDemoed = previewEquipped.car === car.id;
            return (
              <div
                key={car.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectPreview({ car: car.id }, 'vehicle')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onSelectPreview({ car: car.id }, 'vehicle');
                }}
                className={`p-3 rounded-lg border transition-colors cursor-pointer ${
                  isDemoed
                    ? 'bg-zinc-900 border-amber-500/75'
                    : 'bg-zinc-900/55 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-white">{car.name}</span>
                  <span className={`text-[11px] font-semibold ${RARITY_COLOR[car.rarity]}`}>
                    {car.rarity}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-1">{car.description}</p>
                <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-zinc-800/80">
                  <span className="text-[11px] font-mono-num text-zinc-300">
                    {Math.round(car.maxSpeed * 3.6)} KM/H · {car.maxArmor} ARMOR
                  </span>
                  {renderActionBtn(car.id, car.costXp, isEquipped, { car: car.id }, 'vehicle')}
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
};
