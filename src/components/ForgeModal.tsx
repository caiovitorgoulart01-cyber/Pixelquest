import React, { useState } from 'react';
import { Flame, Hammer, FlaskConical, ScrollText, Shield, Sparkles, Swords, X } from 'lucide-react';
import type { EquipmentSlot, MaterialId, PlayerState } from '../types/game';
import {
  ALCHEMY_RECIPES,
  ELEMENT_META,
  FORGE_RECIPES,
  HUNT_CONTRACTS,
  MATERIALS,
  MATERIAL_ORDER,
  RUNE_INFUSIONS,
  getContractProgress,
  getMaterialCount,
  getUpgradePlan,
  hasMaterials,
  type AlchemyRecipe,
  type ForgeRecipe,
  type HuntContract,
  type RuneInfusion,
} from '../engine/crafting';
import { RARITY_META, formatItemStats } from '../engine/loot';

export type HouseStationMode = 'forge' | 'bounty' | 'alchemy';

interface ForgeModalProps {
  mode: HouseStationMode;
  player: PlayerState;
  onCraftRecipe: (recipe: ForgeRecipe) => void;
  onUpgradeSlot: (slot: EquipmentSlot) => void;
  onInfuseRune: (rune: RuneInfusion) => void;
  onCraftAlchemy: (recipe: AlchemyRecipe) => void;
  onClaimContract: (contract: HuntContract) => void;
  onClose: () => void;
}

const SLOT_LABELS: Record<EquipmentSlot, string> = {
  weapon: 'Arma',
  offhand: 'Escudo/Foco',
  helmet: 'Elmo',
  armor: 'Armadura',
  boots: 'Botas',
  ring: 'Anel',
};

export const ForgeModal: React.FC<ForgeModalProps> = ({
  mode,
  player,
  onCraftRecipe,
  onUpgradeSlot,
  onInfuseRune,
  onCraftAlchemy,
  onClaimContract,
  onClose,
}) => {
  const [forgeTab, setForgeTab] = useState<'craft' | 'upgrade' | 'runes'>('craft');

  const renderMaterialCost = (cost: Partial<Record<MaterialId, number>>) => (
    <div className="flex flex-wrap gap-1.5 mt-1">
      {(Object.entries(cost) as [MaterialId, number][]).map(([matId, qty]) => {
        if (!qty) return null;
        const meta = MATERIALS[matId];
        const owned = getMaterialCount(player.materials, matId);
        const ok = owned >= qty;
        return (
          <span
            key={matId}
            className={`px-1.5 py-0.5 rounded border text-[10px] font-mono ${
              ok
                ? 'bg-slate-900/90 border-slate-700 text-slate-200'
                : 'bg-rose-950/50 border-rose-500/50 text-rose-300'
            }`}
          >
            <span style={{ color: meta.color }}>{meta.shortName}</span> {owned}/{qty}
          </span>
        );
      })}
    </div>
  );

  const equippedWeapon = player.equipment.weapon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[88dvh] rounded-xl bg-[#121722] border-2 border-amber-500/50 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 bg-[#182030] border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {mode === 'forge' ? (
              <Hammer className="w-5 h-5 text-amber-400 shrink-0" />
            ) : mode === 'bounty' ? (
              <ScrollText className="w-5 h-5 text-amber-400 shrink-0" />
            ) : (
              <FlaskConical className="w-5 h-5 text-emerald-400 shrink-0" />
            )}
            <div className="min-w-0">
              <h2 className="font-bold text-sm sm:text-base text-slate-100 truncate">
                {mode === 'forge'
                  ? 'Bigorna Rúnica de Solstício'
                  : mode === 'bounty'
                  ? 'Quadro de Contratos de Caça'
                  : 'Bancada de Alquimia do Arquivo'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {mode === 'forge'
                  ? 'Forje builds elementais, tempere armas até +5 e encante runas contra chefes.'
                  : mode === 'bounty'
                  ? 'Abata monstros nas masmorras e resgate ouro + materiais raros de forja.'
                  : 'Transforme materiais de monstros em poções e runas de combate.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2 py-1 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold">
              {player.gold} gp
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Material Inventory Strip */}
        <div className="px-4 py-2 bg-[#0e131d] border-b border-slate-800/90 flex flex-wrap items-center gap-1.5 shrink-0">
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mr-1">
            Materiais:
          </span>
          {MATERIAL_ORDER.map((matId) => {
            const meta = MATERIALS[matId];
            const count = getMaterialCount(player.materials, matId);
            return (
              <span
                key={matId}
                title={`${meta.name}: ${meta.sourceHint}`}
                className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-200"
              >
                <span style={{ color: meta.color }}>{meta.shortName}:</span>{' '}
                <strong>{count}</strong>
              </span>
            );
          })}
        </div>

        {/* Forge Sub-Tabs */}
        {mode === 'forge' && (
          <div className="grid grid-cols-3 gap-1.5 px-4 pt-3 shrink-0">
            <button
              type="button"
              onClick={() => setForgeTab('craft')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border cursor-pointer ${
                forgeTab === 'craft'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              Forjar Builds
            </button>
            <button
              type="button"
              onClick={() => setForgeTab('upgrade')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border cursor-pointer ${
                forgeTab === 'upgrade'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              Temperar (+1..+5)
            </button>
            <button
              type="button"
              onClick={() => setForgeTab('runes')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border cursor-pointer ${
                forgeTab === 'runes'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Runas Elementais
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {mode === 'forge' && forgeTab === 'craft' && (
            <>
              {FORGE_RECIPES.map((recipe) => {
                const canAfford =
                  player.gold >= recipe.goldCost &&
                  hasMaterials(player.materials, recipe.materials);
                const elMeta = recipe.item.element ? ELEMENT_META[recipe.item.element] : null;
                const rarityMeta = RARITY_META[recipe.item.rarity];
                return (
                  <div
                    key={recipe.id}
                    className="rounded-lg bg-[#171e2c] border border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-slate-300">
                          Tier {recipe.tier}
                        </span>
                        <span className={`font-bold text-sm ${rarityMeta.colorClass}`}>
                          {recipe.name}
                        </span>
                        {elMeta && (
                          <span
                            className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border border-white/10"
                            style={{ color: elMeta.color, backgroundColor: `${elMeta.color}1a` }}
                          >
                            {elMeta.label}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">{recipe.item.description}</p>
                      <div className="text-[11px] font-mono text-emerald-300 mt-1">
                        {formatItemStats(recipe.item.stats).join(' · ')}
                      </div>
                      {renderMaterialCost(recipe.materials)}
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onCraftRecipe(recipe)}
                      className={`px-3 py-2 rounded-lg text-xs font-mono font-bold shrink-0 cursor-pointer ${
                        canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      Forjar ({recipe.goldCost} gp)
                    </button>
                  </div>
                );
              })}
            </>
          )}

          {mode === 'forge' && forgeTab === 'upgrade' && (
            <>
              {(Object.keys(SLOT_LABELS) as EquipmentSlot[]).map((slot) => {
                const item = player.equipment[slot];
                if (!item) {
                  return (
                    <div
                      key={slot}
                      className="rounded-lg bg-[#151b26] border border-slate-800/70 px-3 py-2.5 text-xs text-slate-500 flex items-center justify-between"
                    >
                      <span>{SLOT_LABELS[slot]}: Nenhum item equipado</span>
                    </div>
                  );
                }
                const plan = getUpgradePlan(item);
                const canAfford =
                  plan !== null &&
                  player.gold >= plan.goldCost &&
                  hasMaterials(player.materials, plan.materials);
                const elMeta = item.element ? ELEMENT_META[item.element] : null;
                return (
                  <div
                    key={slot}
                    className="rounded-lg bg-[#171e2c] border border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-mono uppercase text-slate-400">
                          {SLOT_LABELS[slot]}
                        </span>
                        <span className={`font-bold text-sm ${RARITY_META[item.rarity].colorClass}`}>
                          {item.name}
                        </span>
                        {elMeta && (
                          <span
                            className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold"
                            style={{ color: elMeta.color, backgroundColor: `${elMeta.color}1a` }}
                          >
                            {elMeta.label}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-300 mt-0.5">
                        Atual: {formatItemStats(item.stats).join(' · ') || 'Base'}
                      </div>
                      {plan ? (
                        <>
                          <div className="text-[11px] font-mono text-amber-300 mt-1">
                            Próximo (+{plan.nextLevel}):{' '}
                            {[
                              plan.atkGain > 0 ? `+${plan.atkGain} ATQ` : null,
                              plan.defGain > 0 ? `+${plan.defGain} CA` : null,
                              plan.critGain > 0 ? `+${plan.critGain}% Crít` : null,
                              plan.hpGain > 0 ? `+${plan.hpGain} HP` : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                          {renderMaterialCost(plan.materials)}
                        </>
                      ) : (
                        <div className="text-[11px] font-mono text-emerald-400 mt-1">
                          ★ Têmpera Máxima (+5) atingida!
                        </div>
                      )}
                    </div>
                    {plan && (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onUpgradeSlot(slot)}
                        className={`px-3 py-2 rounded-lg text-xs font-mono font-bold shrink-0 cursor-pointer ${
                          canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        Temperar +{plan.nextLevel} ({plan.goldCost} gp)
                      </button>
                    )}
                  </div>
                );
              })}
            </>
          )}

          {mode === 'forge' && forgeTab === 'runes' && (
            <>
              <div className="rounded-lg bg-[#162032] border border-sky-500/35 p-3 text-xs text-slate-200 flex items-center justify-between gap-2">
                <div>
                  <span className="text-slate-400">Arma Equipada: </span>
                  <strong className="text-amber-300">
                    {equippedWeapon ? equippedWeapon.name : 'Nenhuma arma equipada!'}
                  </strong>
                  {equippedWeapon?.element && (
                    <span
                      className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold"
                      style={{
                        color: ELEMENT_META[equippedWeapon.element].color,
                        backgroundColor: `${ELEMENT_META[equippedWeapon.element].color}22`,
                      }}
                    >
                      Runa: {ELEMENT_META[equippedWeapon.element].label}
                    </span>
                  )}
                </div>
                <Shield className="w-4 h-4 text-sky-400 shrink-0" />
              </div>

              {RUNE_INFUSIONS.map((rune) => {
                const elMeta = ELEMENT_META[rune.element];
                const isSame = equippedWeapon?.element === rune.element;
                const canAfford =
                  Boolean(equippedWeapon) &&
                  !isSame &&
                  player.gold >= rune.goldCost &&
                  hasMaterials(player.materials, rune.materials);
                return (
                  <div
                    key={rune.element}
                    className="rounded-lg bg-[#171e2c] border border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm" style={{ color: elMeta.color }}>
                          {rune.name}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          ({elMeta.label})
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">{rune.summary}</p>
                      {renderMaterialCost(rune.materials)}
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onInfuseRune(rune)}
                      className={`px-3 py-2 rounded-lg text-xs font-mono font-bold shrink-0 cursor-pointer ${
                        isSame
                          ? 'bg-emerald-900/50 text-emerald-300 border border-emerald-500/40 cursor-default'
                          : canAfford
                          ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {isSame ? 'Ativa' : `Encantar (${rune.goldCost} gp)`}
                    </button>
                  </div>
                );
              })}
            </>
          )}

          {mode === 'bounty' && (
            <>
              {HUNT_CONTRACTS.map((contract) => {
                const kills = getContractProgress(player, contract);
                const claimed = (player.bountiesClaimed ?? []).includes(contract.id);
                const completed = kills >= contract.targetKills;
                const pct = Math.min(100, Math.round((kills / contract.targetKills) * 100));
                return (
                  <div
                    key={contract.id}
                    className={`rounded-lg border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      claimed
                        ? 'bg-[#141a24] border-emerald-600/40 opacity-75'
                        : completed
                        ? 'bg-[#1b2232] border-amber-400/70'
                        : 'bg-[#171e2c] border-slate-800'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-amber-200">{contract.title}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-slate-300">
                          {contract.zoneLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">{contract.description}</p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <div className="flex-1 h-2 rounded bg-slate-800 overflow-hidden max-w-[180px]">
                          <div
                            className={`h-full ${completed ? 'bg-emerald-400' : 'bg-amber-400'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-mono text-slate-300">
                          {Math.min(kills, contract.targetKills)}/{contract.targetKills} abates
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10px] font-mono">
                        <span className="text-amber-300">+{contract.rewardGold} gp</span>
                        <span className="text-sky-300">+{contract.rewardXp} XP</span>
                        {(Object.entries(contract.rewardMaterials) as [MaterialId, number][]).map(
                          ([matId, qty]) => (
                            <span
                              key={matId}
                              className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700"
                              style={{ color: MATERIALS[matId].color }}
                            >
                              +{qty} {MATERIALS[matId].shortName}
                            </span>
                          )
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={claimed || !completed}
                      onClick={() => onClaimContract(contract)}
                      className={`px-3 py-2 rounded-lg text-xs font-mono font-bold shrink-0 cursor-pointer ${
                        claimed
                          ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/40 cursor-default'
                          : completed
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {claimed ? 'Resgatado ✓' : completed ? 'Resgatar!' : 'Em Andamento'}
                    </button>
                  </div>
                );
              })}
            </>
          )}

          {mode === 'alchemy' && (
            <>
              {ALCHEMY_RECIPES.map((recipe) => {
                const canAfford =
                  player.gold >= recipe.goldCost &&
                  hasMaterials(player.materials, recipe.materials);
                return (
                  <div
                    key={recipe.id}
                    className="rounded-lg bg-[#171e2c] border border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-sm text-emerald-300">{recipe.name}</div>
                      <p className="text-[11px] text-slate-300 mt-0.5">{recipe.description}</p>
                      {renderMaterialCost(recipe.materials)}
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onCraftAlchemy(recipe)}
                      className={`px-3 py-2 rounded-lg text-xs font-mono font-bold shrink-0 cursor-pointer ${
                        canAfford
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      Preparar ({recipe.goldCost} gp)
                    </button>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
