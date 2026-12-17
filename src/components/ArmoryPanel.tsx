import React, { useState } from 'react';
import { Car, Check, Crosshair, Lock, Palette, Shield, Wrench } from 'lucide-react';
import {
  CAR_CATALOG,
  EQUIPMENT_CATALOG,
  GUN_CATALOG,
  MOD_CATALOG,
  SKIN_CATALOG,
  computeEffectiveLoadout,
  type ArmoryCategory,
} from '../game/rpgCatalog';
import type { EquippedLoadout, OperatorProfile } from '../game/types';

interface ArmoryPanelProps {
  profile: OperatorProfile;
  busyItemId: string | null;
  errorMsg: string | null;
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
  busyItemId,
  errorMsg,
  onUnlockOrEquip,
}) => {
  const [category, setCategory] = useState<ArmoryCategory>('guns');
  const effective = computeEffectiveLoadout(profile.equipped);

  const isUnlocked = (id: string) =>
    profile.allUnlocked || profile.unlockedItems.includes(id);

  const renderActionBtn = (
    itemId: string,
    costXp: number,
    equipped: boolean,
    equipPatch: Partial<EquippedLoadout>,
  ) => {
    const owned = isUnlocked(itemId);
    const canAfford = profile.xp >= costXp;
    const busy = busyItemId === itemId;

    if (equipped) {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 text-xs font-semibold">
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
          onClick={() => onUnlockOrEquip(itemId, 0, equipPatch)}
          className="px-3 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50"
        >
          {busy ? 'Equipping...' : 'Equip'}
        </button>
      );
    }

    return (
      <button
        type="button"
        disabled={!canAfford || busy}
        onClick={() => onUnlockOrEquip(itemId, costXp, equipPatch)}
        className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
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
    <div className="space-y-4">
      {/* Live Effective Loadout Readout */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-3 bg-zinc-900/75 border border-zinc-800 rounded-lg text-xs">
        <div>
          <div className="text-zinc-400">Primary Dmg</div>
          <div className="font-mono-num text-sm font-bold text-white mt-0.5">
            {effective.primarySpec.damage} HP
          </div>
        </div>
        <div>
          <div className="text-zinc-400">Max Health</div>
          <div className="font-mono-num text-sm font-bold text-emerald-400 mt-0.5">
            {effective.maxHealth} HP
          </div>
        </div>
        <div>
          <div className="text-zinc-400">Max Armor</div>
          <div className="font-mono-num text-sm font-bold text-sky-400 mt-0.5">
            {effective.maxArmor} AP
          </div>
        </div>
        <div>
          <div className="text-zinc-400">Move Speed</div>
          <div className="font-mono-num text-sm font-bold text-amber-300 mt-0.5">
            {Math.round(effective.moveSpeedMultiplier * 100)}%
          </div>
        </div>
        <div>
          <div className="text-zinc-400">Vehicle Armor</div>
          <div className="font-mono-num text-sm font-bold text-zinc-100 mt-0.5">
            {effective.carMaxArmor}
          </div>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-zinc-900 border border-zinc-800 rounded-lg">
        {(
          [
            { id: 'guns', label: 'Guns', icon: Crosshair },
            { id: 'mods', label: 'Modifications', icon: Wrench },
            { id: 'cars', label: 'Vehicles', icon: Car },
            { id: 'equipment', label: 'Equipment', icon: Shield },
            { id: 'skins', label: 'Skins & Themes', icon: Palette },
          ] as Array<{ id: ArmoryCategory; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                active ? 'bg-amber-500 text-zinc-950' : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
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

      {/* Items Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[310px] overflow-y-auto pr-1">
        {category === 'guns' &&
          GUN_CATALOG.map((gun) => {
            const isEquipped =
              gun.slotType === 'primary'
                ? profile.equipped.primaryGun === gun.id
                : profile.equipped.sidearmGun === gun.id;
            const patch: Partial<EquippedLoadout> =
              gun.slotType === 'primary' ? { primaryGun: gun.id } : { sidearmGun: gun.id };
            return (
              <div
                key={gun.id}
                className="p-3.5 rounded-lg bg-zinc-900/70 border border-zinc-800 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-white">{gun.name}</span>
                    <span className={`text-[11px] font-semibold ${RARITY_COLOR[gun.rarity]}`}>
                      {gun.rarity}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-1">{gun.description}</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                  <div className="text-[11px] font-mono-num text-zinc-300">
                    DMG {gun.spec.damage} · RPM {gun.spec.rpm} · {gun.slotType.toUpperCase()}
                  </div>
                  {renderActionBtn(gun.id, gun.costXp, isEquipped, patch)}
                </div>
              </div>
            );
          })}

        {category === 'mods' &&
          MOD_CATALOG.map((mod) => {
            const isEquipped = profile.equipped[mod.modSlot] === mod.id;
            const patch: Partial<EquippedLoadout> = { [mod.modSlot]: mod.id };
            return (
              <div
                key={mod.id}
                className="p-3.5 rounded-lg bg-zinc-900/70 border border-zinc-800 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-white">{mod.name}</span>
                    <span className={`text-[11px] font-semibold ${RARITY_COLOR[mod.rarity]}`}>
                      {mod.rarity}
                    </span>
                  </div>
                  <p className="text-xs text-amber-300 mt-1">{mod.statSummary}</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                  <span className="text-[11px] font-mono-num text-zinc-400">
                    {mod.modSlot.replace('Mod', '').toUpperCase()}
                  </span>
                  {renderActionBtn(mod.id, mod.costXp, isEquipped, patch)}
                </div>
              </div>
            );
          })}

        {category === 'cars' &&
          CAR_CATALOG.map((car) => {
            const isEquipped = profile.equipped.car === car.id;
            return (
              <div
                key={car.id}
                className="p-3.5 rounded-lg bg-zinc-900/70 border border-zinc-800 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-white">{car.name}</span>
                    <span className={`text-[11px] font-semibold ${RARITY_COLOR[car.rarity]}`}>
                      {car.rarity}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-1">{car.description}</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                  <span className="text-[11px] font-mono-num text-zinc-300">
                    {Math.round(car.maxSpeed * 3.6)} KM/H · {car.maxArmor} ARMOR
                  </span>
                  {renderActionBtn(car.id, car.costXp, isEquipped, { car: car.id })}
                </div>
              </div>
            );
          })}

        {category === 'equipment' &&
          EQUIPMENT_CATALOG.map((eq) => {
            const isEquipped = profile.equipped[eq.equipSlot] === eq.id;
            const patch: Partial<EquippedLoadout> = { [eq.equipSlot]: eq.id };
            return (
              <div
                key={eq.id}
                className="p-3.5 rounded-lg bg-zinc-900/70 border border-zinc-800 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-white">{eq.name}</span>
                    <span className={`text-[11px] font-semibold ${RARITY_COLOR[eq.rarity]}`}>
                      {eq.rarity}
                    </span>
                  </div>
                  <p className="text-xs text-sky-300 mt-1">{eq.statSummary}</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                  <span className="text-[11px] font-mono-num text-zinc-400">
                    {eq.equipSlot.toUpperCase()}
                  </span>
                  {renderActionBtn(eq.id, eq.costXp, isEquipped, patch)}
                </div>
              </div>
            );
          })}

        {category === 'skins' &&
          SKIN_CATALOG.map((skin) => {
            const isEquipped = profile.equipped.skinTheme === skin.id;
            return (
              <div
                key={skin.id}
                className="p-3.5 rounded-lg bg-zinc-900/70 border border-zinc-800 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-1">
                        {skin.swatchColors.map((hex) => (
                          <span
                            key={hex}
                            className="w-3.5 h-3.5 rounded-sm border border-zinc-950"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      <span className="font-display text-sm font-bold text-white">{skin.name}</span>
                    </div>
                    <span className={`text-[11px] font-semibold ${RARITY_COLOR[skin.rarity]}`}>
                      {skin.rarity}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-1">{skin.description}</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                  <span className="text-[11px] text-zinc-400">Guns · Vehicle · Gear</span>
                  {renderActionBtn(skin.id, skin.costXp, isEquipped, { skinTheme: skin.id })}
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
};
