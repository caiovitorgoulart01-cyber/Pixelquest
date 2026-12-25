import React from 'react';
import { Backpack, BookOpen, Compass, Crown, Dices, KeyRound, Plus, Search, Shield, Skull, Trash2, User } from 'lucide-react';
import type {
  DiceRollEntry,
  EquipmentSlot,
  HeroTrait,
  LootItem,
  PlayerState,
  SkillAttribute,
  ZoneId,
  ZoneOmen,
} from '../types/game';
import {
  ATTRIBUTE_LABELS,
  VOCATIONS,
  computeDerivedStats,
  formatMod,
  getModifier,
} from '../engine/dnd';
import { RARITY_META, SLOT_LABELS, formatItemStats } from '../engine/loot';
import { ENEMIES, ZONES, ZONE_ORDER } from '../engine/world';
import { TRAIT_META, getCurrentQuestObjective } from '../engine/story';
import { MATERIALS, MATERIAL_ORDER, getMaterialCount } from '../engine/crafting';

export type SideTab = 'hero' | 'bag' | 'dice' | 'map';

interface SidePanelProps {
  activeTab: SideTab;
  onTabChange: (tab: SideTab) => void;
  player: PlayerState;
  omen: ZoneOmen;
  diceLog: DiceRollEntry[];
  inCombat: boolean;
  onAllocateStat: (stat: SkillAttribute) => void;
  onEquipItem: (item: LootItem) => void;
  onUnequipSlot: (slot: EquipmentSlot) => void;
  onDiscardItem: (itemId: string) => void;
  onTeleportTown: () => void;
  onRerollOmen: () => void;
}

const EQUIPMENT_ORDER: EquipmentSlot[] = [
  'weapon',
  'offhand',
  'helmet',
  'armor',
  'boots',
  'ring',
];

const STAT_ORDER: SkillAttribute[] = ['str', 'dex', 'int', 'con', 'wis'];

export const SidePanel: React.FC<SidePanelProps> = ({
  activeTab,
  onTabChange,
  player,
  omen,
  diceLog,
  inCombat,
  onAllocateStat,
  onEquipItem,
  onUnequipSlot,
  onDiscardItem,
  onTeleportTown,
  onRerollOmen,
}) => {
  const derived = computeDerivedStats(player);
  const voc = VOCATIONS[player.vocation];
  const quest = getCurrentQuestObjective(player.story);
  const xpPct = Math.min(100, Math.round((player.xp / Math.max(1, player.xpToNext)) * 100));

  const tabs: { id: SideTab; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
    { id: 'hero', label: 'Herói', icon: User, count: player.statPoints > 0 ? player.statPoints : undefined },
    { id: 'bag', label: 'Mochila', icon: Backpack, count: player.inventory.length },
    { id: 'dice', label: 'Dados', icon: Dices },
    { id: 'map', label: 'Trama', icon: Compass },
  ];

  return (
    <div className="flex flex-col h-full bg-[#151a24] border border-slate-800 rounded-2xl overflow-hidden">
      {/* Segmented Tab Bar */}
      <div className="grid grid-cols-4 gap-1 p-1.5 bg-[#11151e] border-b border-slate-800 shrink-0">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`min-h-[44px] px-2 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap touch-manipulation ${
                active
                  ? 'bg-[#222a3a] text-amber-300'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-[#1a202d]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{tab.label}</span>
              {tab.count !== undefined && tab.count > 0 && (
                <span className="font-mono text-[10px] text-amber-400">({tab.count})</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeTab === 'hero' && (
          <>
            {/* Hero Summary & XP */}
            <div className="space-y-2.5 pb-3.5 border-b border-slate-800">
              <div className="flex items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-slate-100 truncate">{player.name}</h2>
                  <p className="text-xs text-slate-400">
                    {voc.name} · Nível {player.level} · {player.kills} abates
                  </p>
                  {player.story.endingTitle && (
                    <p className="text-xs text-amber-400 font-semibold mt-0.5">
                      Título: {player.story.endingTitle}
                    </p>
                  )}
                </div>
                <span className="font-mono text-sm font-bold text-amber-400 tabular-nums shrink-0">
                  {player.gold} gp
                </span>
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400 mb-1">
                  <span>Experiência (XP)</span>
                  <span>
                    {player.xp}/{player.xpToNext} ({xpPct}%)
                  </span>
                </div>
                <div className="h-2 bg-slate-800 rounded-sm overflow-hidden">
                  <div className="h-full bg-emerald-500 transition-all" style={{ width: `${xpPct}%` }} />
                </div>
              </div>

              {/* Key Derived Combat Metrics */}
              <div className="grid grid-cols-4 gap-2 pt-1 text-center font-mono tabular-nums">
                <div className="p-2 rounded-lg bg-[#10141d] border border-slate-800/80">
                  <div className="text-[10px] text-slate-400">CA</div>
                  <div className="text-sm font-bold text-sky-300">{derived.ac}</div>
                </div>
                <div className="p-2 rounded-lg bg-[#10141d] border border-slate-800/80">
                  <div className="text-[10px] text-slate-400">ATK</div>
                  <div className="text-sm font-bold text-amber-300">
                    {formatMod(derived.atkBonus)}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#10141d] border border-slate-800/80">
                  <div className="text-[10px] text-slate-400">CRÍT</div>
                  <div className="text-sm font-bold text-rose-300">{derived.critChancePct}%</div>
                </div>
                <div className="p-2 rounded-lg bg-[#10141d] border border-slate-800/80">
                  <div className="text-[10px] text-slate-400">ARMA</div>
                  <div className="text-sm font-bold text-slate-100">{derived.weaponAtk}</div>
                </div>
              </div>

              {player.blessing && (
                <div className="p-2.5 rounded-lg bg-indigo-950/40 border border-indigo-500/40 text-xs text-indigo-200 flex items-center justify-between gap-2">
                  <span>Bênção: {player.blessing.name} (+{player.blessing.atkBonus} ATK, +{player.blessing.acBonus} CA)</span>
                  <span className="font-mono text-indigo-300 shrink-0">{player.blessing.turnsLeft} lutas</span>
                </div>
              )}

              {/* Hero Personality Development */}
              <div className="pt-1 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-300">Desenvolvimento de Personalidade</div>
                <div className="grid grid-cols-3 gap-1.5 text-center font-mono tabular-nums">
                  {(['valor', 'astucia', 'compaixao'] as HeroTrait[]).map((tKey) => (
                    <div key={tKey} className="p-1.5 rounded-lg bg-[#10141d] border border-slate-800/80">
                      <div className={`text-[10px] font-semibold ${TRAIT_META[tKey].colorClass}`}>
                        {TRAIT_META[tKey].label}
                      </div>
                      <div className="text-xs font-bold text-slate-100 mt-0.5">
                        {player.story.traits?.[tKey] ?? 0}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* D&D Attributes */}
            <div className="space-y-2 pb-3.5 border-b border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-300">Atributos D&D</h3>
                {player.statPoints > 0 && (
                  <span className="text-xs font-mono font-bold text-emerald-400">
                    {player.statPoints} pt(s) disponíveis
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                {STAT_ORDER.map((statKey) => {
                  const total = derived.totalAttributes[statKey];
                  const base = player.attributes[statKey];
                  const mod = getModifier(total);
                  const meta = ATTRIBUTE_LABELS[statKey];

                  return (
                    <div
                      key={statKey}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#11151e] border border-slate-800/70"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-amber-400 w-8">{meta.short}</span>
                          <span className="text-slate-200 font-medium">{meta.name}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums text-xs">
                        <span className="text-slate-100 font-bold">
                          {total}
                          {total > base && (
                            <span className="text-emerald-400 text-[10px]"> (+{total - base})</span>
                          )}
                        </span>
                        <span className="text-slate-400 w-7 text-right">({formatMod(mod)})</span>
                        {player.statPoints > 0 && (
                          <button
                            type="button"
                            onClick={() => onAllocateStat(statKey)}
                            aria-label={`Aumentar ${meta.name}`}
                            className="min-w-[34px] min-h-[34px] rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Tibia 6-Slot Equipment Grid */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-slate-400" />
                <span>Equipamentos (6 Espaços)</span>
              </h3>

              <div className="grid grid-cols-1 gap-2">
                {EQUIPMENT_ORDER.map((slot) => {
                  const item = player.equipment[slot];
                  return (
                    <div
                      key={slot}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                        item
                          ? `${RARITY_META[item.rarity].borderClass} ${RARITY_META[item.rarity].bgClass}`
                          : 'bg-[#10141d] border-slate-800/80'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-400">{SLOT_LABELS[slot]}</div>
                        {item ? (
                          <>
                            <div className={`text-xs font-semibold truncate ${RARITY_META[item.rarity].colorClass}`}>
                              {item.name}
                            </div>
                            <div className="text-[11px] font-mono text-slate-300 mt-0.5 truncate">
                              {formatItemStats(item.stats).join(' · ')}
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-slate-500">Vazio</div>
                        )}
                      </div>

                      {item && !inCombat && (
                        <button
                          type="button"
                          onClick={() => onUnequipSlot(slot)}
                          className="min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium shrink-0 cursor-pointer transition-colors"
                        >
                          Remover
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {activeTab === 'bag' && (
          <div className="space-y-4">
            {/* Consumables strip */}
            <div className="space-y-2 pb-3 border-b border-slate-800">
              <h3 className="text-xs font-semibold text-slate-300">Consumíveis e Runas</h3>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                <div className="p-2.5 rounded-lg bg-[#10141d] border border-slate-800 flex justify-between">
                  <span className="text-rose-300">Poção HP</span>
                  <span>×{player.consumables.healthPotion}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-[#10141d] border border-slate-800 flex justify-between">
                  <span className="text-sky-300">Poção MP</span>
                  <span>×{player.consumables.manaPotion}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-[#10141d] border border-slate-800 flex justify-between">
                  <span className="text-violet-300">Runa SD</span>
                  <span>×{player.consumables.suddenDeathRune}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-[#10141d] border border-slate-800 flex justify-between">
                  <span className="text-emerald-300">Antídoto</span>
                  <span>×{player.consumables.antidote}</span>
                </div>
              </div>
            </div>

            {/* Forge Materials strip */}
            <div className="space-y-2 pb-3 border-b border-slate-800">
              <div className="flex items-center justify-between text-xs">
                <h3 className="font-semibold text-slate-300">Materiais de Forja</h3>
                <span className="text-[11px] text-amber-300">Use na Forja (NE)</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono tabular-nums">
                {MATERIAL_ORDER.map((matId) => {
                  const meta = MATERIALS[matId];
                  const qty = getMaterialCount(player.materials, matId);
                  return (
                    <div
                      key={matId}
                      title={meta.sourceHint}
                      className="px-2 py-1.5 rounded-lg bg-[#10141d] border border-slate-800 flex items-center justify-between"
                    >
                      <span style={{ color: meta.color }}>{meta.shortName}</span>
                      <span className="text-slate-200 font-bold">×{qty}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Procedural Loot List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <h3 className="font-semibold text-slate-300">Loot Procedural ({player.inventory.length}/24)</h3>
                <span className="text-slate-400">Venda na Vila</span>
              </div>

              {player.inventory.length === 0 ? (
                <div className="p-5 rounded-xl bg-[#10141d] border border-slate-800 text-center text-xs text-slate-400 leading-relaxed">
                  Sua mochila de equipamentos está vazia. Derrote monstros ou abra baús com testes de D&D para conseguir loot procedural.
                </div>
              ) : (
                <div className="space-y-2">
                  {player.inventory.map((item) => {
                    const meta = RARITY_META[item.rarity];
                    const equippedInSlot = player.equipment[item.slot];
                    return (
                      <div
                        key={item.id}
                        className={`p-3 rounded-xl border space-y-2 ${meta.borderClass} ${meta.bgClass}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className={`text-sm font-semibold leading-snug ${meta.colorClass}`}>
                              {item.name}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {SLOT_LABELS[item.slot]} · {meta.label} · {item.value} gp
                              {item.sourceMonster ? ` · Drop: ${item.sourceMonster}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="text-xs font-mono text-slate-200">
                          {formatItemStats(item.stats).join(' · ')}
                        </div>

                        {equippedInSlot && (
                          <div className="text-[11px] text-slate-400 font-mono truncate">
                            Atual: {equippedInSlot.name} ({formatItemStats(equippedInSlot.stats).slice(0, 2).join(', ')})
                          </div>
                        )}

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={inCombat}
                            onClick={() => onEquipItem(item)}
                            className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Equipar
                          </button>
                          <button
                            type="button"
                            disabled={inCombat}
                            onClick={() => onDiscardItem(item.id)}
                            aria-label={`Descartar ${item.name}`}
                            className="min-w-[40px] min-h-[40px] rounded-lg bg-slate-800 hover:bg-rose-900/60 disabled:opacity-45 text-slate-300 hover:text-rose-200 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'dice' && (
          <div className="space-y-3">
            {/* Current Environment Omen Card */}
            <div className="p-3.5 rounded-xl bg-[#11151e] border border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200">
                  Presságio do Ambiente · {omen.title}
                </span>
                <span className="font-mono text-xs font-bold text-amber-400 tabular-nums">
                  d20 = {omen.roll}
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{omen.description}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-300 pt-1">
                <span>CD {omen.dcMod >= 0 ? `+${omen.dcMod}` : omen.dcMod}</span>
                <span>Loot +{omen.lootQualityBonus}%</span>
                <span>XP ×{omen.xpMult.toFixed(2)}</span>
                <span>Ouro ×{omen.goldMult.toFixed(2)}</span>
              </div>
              {player.zone !== 'vila' && !inCombat && (
                <button
                  type="button"
                  onClick={onRerollOmen}
                  className="w-full min-h-[40px] mt-1 px-3 py-1.5 rounded-lg bg-[#1d2433] hover:bg-[#263044] border border-slate-700 text-amber-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Dices className="w-4 h-4" />
                  <span>Rolar Novo Presságio (d20)</span>
                </button>
              )}
            </div>

            {/* Live D&D Dice Roll Feed */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-300">Histórico de Rolagens D&D</h3>
              {diceLog.length === 0 ? (
                <p className="text-xs text-slate-500">Nenhuma rolagem registrada ainda.</p>
              ) : (
                <div className="space-y-2">
                  {diceLog.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-2.5 rounded-lg bg-[#10141d] border border-slate-800/80 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-semibold ${
                            entry.critical === 'nat20'
                              ? 'text-amber-300'
                              : entry.critical === 'nat1'
                              ? 'text-rose-400'
                              : 'text-slate-100'
                          }`}
                        >
                          {entry.summary}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500 shrink-0 tabular-nums">
                          {entry.timestamp}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono text-slate-400 leading-relaxed">
                        {entry.detail}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'map' && (
          <div className="space-y-4">
            {/* Active Quest & Crown Fragments */}
            <div className="p-3.5 rounded-xl bg-[#11151e] border border-amber-500/35 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-amber-400">{quest.actLabel}</span>
                <span className="text-[11px] text-slate-400">{quest.targetZone}</span>
              </div>
              <h3 className="text-sm font-bold text-slate-100">{quest.title}</h3>
              <p className="text-xs text-slate-300 leading-relaxed">{quest.hint}</p>

              {/* 3 Fragments of the Shattered Crown */}
              <div className="pt-2 border-t border-slate-800 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                  <Crown className="w-3.5 h-3.5 text-amber-400" />
                  <span>Fragmentos da Coroa de Solstício</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-mono">
                  <div
                    className={`py-1.5 px-1 rounded-lg border ${
                      player.story.fragments.emerald
                        ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-300 font-bold'
                        : 'bg-[#0c1017] border-slate-800 text-slate-500'
                    }`}
                  >
                    Esmeralda
                  </div>
                  <div
                    className={`py-1.5 px-1 rounded-lg border ${
                      player.story.fragments.sapphire
                        ? 'bg-sky-950/50 border-sky-500/60 text-sky-300 font-bold'
                        : 'bg-[#0c1017] border-slate-800 text-slate-500'
                    }`}
                  >
                    Safira
                  </div>
                  <div
                    className={`py-1.5 px-1 rounded-lg border ${
                      player.story.fragments.ruby
                        ? 'bg-rose-950/50 border-rose-500/60 text-rose-300 font-bold'
                        : 'bg-[#0c1017] border-slate-800 text-slate-500'
                    }`}
                  >
                    Rubi
                  </div>
                </div>
              </div>
            </div>

            {/* Regions & Fast Travel to Town */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-300">Regiões de Thaisgard</h3>
                {player.zone !== 'vila' && !inCombat && (
                  <button
                    type="button"
                    onClick={onTeleportTown}
                    className="min-h-[36px] px-3 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                  >
                    Retornar à Vila
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                {ZONE_ORDER.map((zId: ZoneId) => {
                  const z = ZONES[zId];
                  const isHere = player.zone === zId;
                  const bossesInZone = z.entities.filter((e) => e.kind === 'boss' || e.kind === 'elite');
                  const cleared = bossesInZone.filter((b) => player.defeatedBosses.includes(b.id)).length;

                  return (
                    <div
                      key={zId}
                      className={`p-2.5 rounded-xl border ${
                        isHere
                          ? 'bg-[#1c2434] border-amber-400/70'
                          : 'bg-[#10141d] border-slate-800/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-semibold ${isHere ? 'text-amber-300' : 'text-slate-200'}`}>
                          {z.name}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400 shrink-0">
                          {z.recommendedLevel}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                        <span className="truncate">{z.subtitle}</span>
                        {bossesInZone.length > 0 && (
                          <span className={`font-mono shrink-0 ml-2 ${cleared === bossesInZone.length ? 'text-emerald-400' : 'text-amber-300'}`}>
                            {cleared}/{bossesInZone.length}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Investigation Clues & Puzzles Progress */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <h3 className="font-semibold text-slate-300 flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-sky-400" />
                  <span>Investigação ({player.story.clues?.length ?? 0} pistas)</span>
                </h3>
                <span className="font-mono text-[11px] text-amber-300 flex items-center gap-1">
                  <KeyRound className="w-3 h-3" />
                  Enigmas {player.story.puzzlesSolved?.length ?? 0}/4
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono">
                {[
                  { id: 'puzzle_observatorio', label: 'Astrolábio' },
                  { id: 'puzzle_cripta', label: 'Sarcófago' },
                  { id: 'puzzle_minas', label: 'Forja Anã' },
                  { id: 'puzzle_santuario', label: 'Espelho Real' },
                ].map((pz) => {
                  const done = player.story.puzzlesSolved?.includes(pz.id);
                  return (
                    <div
                      key={pz.id}
                      className={`px-2 py-1.5 rounded-lg border flex items-center justify-between ${
                        done
                          ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300'
                          : 'bg-[#0c1017] border-slate-800 text-slate-500'
                      }`}
                    >
                      <span>{pz.label}</span>
                      <span>{done ? '✓' : '🔒'}</span>
                    </div>
                  );
                })}
              </div>

              {(player.story.clues?.length ?? 0) === 0 ? (
                <p className="text-[11px] text-slate-500">
                  Examine pergaminhos (?) brilhantes nos mapas para reunir pistas e destravar portais secretos.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {player.story.clues.map((clue) => (
                    <div
                      key={clue.id}
                      className="p-2.5 rounded-xl bg-[#10141d] border border-sky-500/30 space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-sky-300">{clue.title}</span>
                        <span className="text-[10px] font-mono text-slate-500 shrink-0">{clue.zone}</span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">{clue.summary}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bestiary & Monster-Specific Rare Drops */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <h3 className="font-semibold text-slate-300 flex items-center gap-1.5">
                  <Skull className="w-3.5 h-3.5 text-rose-400" />
                  <span>
                    Bestiário ({Object.keys(player.story.bestiary ?? {}).length}/{Object.keys(ENEMIES).length})
                  </span>
                </h3>
                <span className="text-[10px] text-slate-500">Drops por monstro</span>
              </div>

              {Object.keys(player.story.bestiary ?? {}).length === 0 ? (
                <p className="text-[11px] text-slate-500">
                  Derrote monstros comuns, raros e chefes para registrar suas raridades e espólios exclusivos.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {Object.entries(player.story.bestiary ?? {}).map(([enemyId, entry]) => {
                    const tpl = ENEMIES[enemyId];
                    if (!tpl) return null;
                    return (
                      <div
                        key={enemyId}
                        className="p-2.5 rounded-xl bg-[#10141d] border border-slate-800/90 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-100 truncate">
                            {tpl.name}
                          </span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                              tpl.encounterRarity === 'rare'
                                ? 'bg-amber-500/20 text-amber-300'
                                : tpl.encounterRarity === 'uncommon'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {tpl.encounterRarity === 'rare'
                              ? 'Raro'
                              : tpl.encounterRarity === 'uncommon'
                              ? 'Incomum'
                              : 'Comum'}{' '}
                            · ×{entry.kills}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {tpl.zoneHint} · Drop exclusivo: {tpl.signatureDropNames.join(', ')}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Discovered Story Journal */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                <span>Crônica de Descobertas ({player.story.journal.length})</span>
              </h3>
              <div className="space-y-2">
                {player.story.journal.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-2.5 rounded-xl bg-[#10141d] border border-slate-800/80 space-y-1"
                  >
                    <div className="text-xs font-semibold text-amber-300">{entry.title}</div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{entry.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
