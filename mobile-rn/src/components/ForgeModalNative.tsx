import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { EquipmentSlot, MaterialId, PlayerState } from '../../../src/types/game';
import {
  ALCHEMY_RECIPES,
  ELEMENT_META,
  FORGE_RECIPES,
  HUNT_CONTRACTS,
  MATERIAL_ORDER,
  MATERIALS,
  MAX_UPGRADE_LEVEL,
  RUNE_INFUSIONS,
  getContractProgress,
  getMaterialCount,
  getUpgradePlan,
  hasMaterials,
  type AlchemyRecipe,
  type ForgeRecipe,
  type HuntContract,
  type RuneInfusion,
} from '../../../src/engine/crafting';
import { SLOT_LABELS, formatItemStats } from '../../../src/engine/loot';
import { COLORS, RARITY_COLORS } from '../theme';

interface ForgeModalNativeProps {
  mode: 'forge' | 'bounty' | 'alchemy';
  player: PlayerState;
  onCraftRecipe: (recipe: ForgeRecipe) => void;
  onUpgradeSlot: (slot: EquipmentSlot) => void;
  onInfuseRune: (rune: RuneInfusion) => void;
  onCraftAlchemy: (recipe: AlchemyRecipe) => void;
  onClaimContract: (contract: HuntContract) => void;
  onClose: () => void;
}

const UPGRADEABLE_SLOTS: EquipmentSlot[] = ['weapon', 'offhand', 'helmet', 'armor', 'boots', 'ring'];

export const ForgeModalNative: React.FC<ForgeModalNativeProps> = ({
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
  const claimedSet = new Set(player.bountiesClaimed ?? []);
  const equippedWeapon = player.equipment.weapon;

  const headerTitle =
    mode === 'forge'
      ? '⚒ Bigorna Rúnica de Gorin'
      : mode === 'bounty'
      ? '📜 Mural de Contratos de Caça'
      : '⚗ Bancada de Alquimia';

  const headerSub =
    mode === 'forge'
      ? 'Forje builds de armas, tempere equipamentos (+1 a +5) e infunda runas elementais.'
      : mode === 'bounty'
      ? 'Abata monstros e elites para resgatar ouro, XP e materiais de forja.'
      : 'Destile materiais raros em poções de combate e Runas Morte Súbita.';

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{headerTitle}</Text>
              <Text style={styles.subtitle}>{headerSub}</Text>
            </View>
            <View style={styles.goldBadge}>
              <Text style={styles.goldText}>{player.gold} gp</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>

          {/* Material Inventory Strip */}
          <View style={styles.matStrip}>
            {MATERIAL_ORDER.map((matId) => {
              const meta = MATERIALS[matId];
              const qty = getMaterialCount(player.materials, matId);
              return (
                <View
                  key={matId}
                  style={[
                    styles.matChip,
                    qty > 0 && { borderColor: meta.color, backgroundColor: 'rgba(255,255,255,0.06)' },
                  ]}
                >
                  <Text
                    style={[
                      styles.matChipText,
                      { color: qty > 0 ? meta.color : COLORS.textDim },
                    ]}
                    numberOfLines={1}
                  >
                    {meta.shortName}: {qty}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* Forge Sub-Tabs */}
          {mode === 'forge' && (
            <View style={styles.tabRow}>
              {(
                [
                  { id: 'craft', label: 'Forjar Builds' },
                  { id: 'upgrade', label: 'Temperar +1..+5' },
                  { id: 'runes', label: 'Runas Elementais' },
                ] as const
              ).map((t) => (
                <Pressable
                  key={t.id}
                  onPress={() => setForgeTab(t.id)}
                  style={[styles.tabBtn, forgeTab === t.id && styles.tabBtnActive]}
                >
                  <Text
                    style={[
                      styles.tabText,
                      forgeTab === t.id && { color: COLORS.amberLight },
                    ]}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          {/* Scrollable Content */}
          <ScrollView contentContainerStyle={styles.body}>
            {/* FORGE: CRAFT RECIPES */}
            {mode === 'forge' && forgeTab === 'craft' && (
              <>
                {FORGE_RECIPES.map((recipe) => {
                  const rc = RARITY_COLORS[recipe.item.rarity];
                  const canAfford =
                    player.gold >= recipe.goldCost &&
                    hasMaterials(player.materials, recipe.materials);
                  const elemMeta = recipe.item.element ? ELEMENT_META[recipe.item.element] : null;
                  return (
                    <View
                      key={recipe.id}
                      style={[
                        styles.itemCard,
                        { borderColor: rc.border, backgroundColor: rc.bg },
                      ]}
                    >
                      <View style={styles.rowBetween}>
                        <Text style={[styles.itemTitle, { color: rc.text, flex: 1 }]}>
                          {recipe.item.name}
                        </Text>
                        <Text style={styles.tierTag}>
                          Tier {recipe.tier} · {SLOT_LABELS[recipe.item.slot]}
                        </Text>
                      </View>
                      {recipe.item.buildTag && (
                        <Text style={styles.buildTag}>Build: {recipe.item.buildTag}</Text>
                      )}
                      <Text style={styles.statsLine}>
                        {formatItemStats(recipe.item.stats).join(' · ')}
                        {elemMeta ? ` · ${elemMeta.label}` : ''}
                      </Text>
                      <Text style={styles.descText}>{recipe.item.description}</Text>

                      <View style={styles.costRow}>
                        <Text
                          style={[
                            styles.costChip,
                            { color: player.gold >= recipe.goldCost ? COLORS.amberLight : COLORS.roseLight },
                          ]}
                        >
                          {recipe.goldCost} gp
                        </Text>
                        {(Object.entries(recipe.materials) as [MaterialId, number][]).map(
                          ([mId, req]) => {
                            const have = getMaterialCount(player.materials, mId);
                            const ok = have >= req;
                            return (
                              <Text
                                key={mId}
                                style={[
                                  styles.costChip,
                                  { color: ok ? COLORS.emeraldLight : COLORS.roseLight },
                                ]}
                              >
                                {MATERIALS[mId].shortName} {have}/{req}
                              </Text>
                            );
                          }
                        )}
                      </View>

                      <Pressable
                        onPress={() => onCraftRecipe(recipe)}
                        disabled={!canAfford}
                        style={[
                          styles.actionBtn,
                          !canAfford && styles.actionBtnDisabled,
                        ]}
                      >
                        <Text
                          style={[
                            styles.actionBtnText,
                            !canAfford && { color: COLORS.textMuted },
                          ]}
                        >
                          {canAfford ? 'Forjar & Equipar' : 'Materiais ou ouro insuficientes'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </>
            )}

            {/* FORGE: UPGRADE / TEMPERING */}
            {mode === 'forge' && forgeTab === 'upgrade' && (
              <>
                <Text style={styles.infoBanner}>
                  A têmpera aumenta permanentemente o Ataque, CA, Crítico ou Atributos dos itens equipados até +{MAX_UPGRADE_LEVEL}.
                </Text>
                {UPGRADEABLE_SLOTS.map((slot) => {
                  const eq = player.equipment[slot];
                  if (!eq) {
                    return (
                      <View key={slot} style={styles.emptySlotCard}>
                        <Text style={styles.emptySlotText}>
                          {SLOT_LABELS[slot]}: Vazio
                        </Text>
                      </View>
                    );
                  }
                  const rc = RARITY_COLORS[eq.rarity];
                  const plan = getUpgradePlan(eq);
                  const canAfford =
                    Boolean(plan) &&
                    player.gold >= (plan?.goldCost ?? 0) &&
                    hasMaterials(player.materials, plan?.materials ?? {});
                  const curLv = eq.upgradeLevel ?? 0;

                  return (
                    <View
                      key={slot}
                      style={[
                        styles.itemCard,
                        { borderColor: rc.border, backgroundColor: rc.bg },
                      ]}
                    >
                      <View style={styles.rowBetween}>
                        <Text style={[styles.itemTitle, { color: rc.text, flex: 1 }]}>
                          {eq.name}
                        </Text>
                        <Text style={styles.tierTag}>
                          {SLOT_LABELS[slot]} · +{curLv}/{MAX_UPGRADE_LEVEL}
                        </Text>
                      </View>
                      <Text style={styles.statsLine}>
                        {formatItemStats(eq.stats).join(' · ')}
                      </Text>

                      {plan ? (
                        <>
                          <Text style={styles.upgradePreview}>
                            Próxima têmpera (+{plan.nextLevel}):{' '}
                            {[
                              plan.atkGain > 0 ? `+${plan.atkGain} ATK` : '',
                              plan.defGain > 0 ? `+${plan.defGain} CA` : '',
                              plan.critGain > 0 ? `+${plan.critGain}% Crít` : '',
                              plan.hpGain > 0 ? `+${plan.hpGain} HP` : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                          <View style={styles.costRow}>
                            <Text
                              style={[
                                styles.costChip,
                                { color: player.gold >= plan.goldCost ? COLORS.amberLight : COLORS.roseLight },
                              ]}
                            >
                              {plan.goldCost} gp
                            </Text>
                            {(Object.entries(plan.materials) as [MaterialId, number][]).map(
                              ([mId, req]) => {
                                const have = getMaterialCount(player.materials, mId);
                                const ok = have >= req;
                                return (
                                  <Text
                                    key={mId}
                                    style={[
                                      styles.costChip,
                                      { color: ok ? COLORS.emeraldLight : COLORS.roseLight },
                                    ]}
                                  >
                                    {MATERIALS[mId].shortName} {have}/{req}
                                  </Text>
                                );
                              }
                            )}
                          </View>
                          <Pressable
                            onPress={() => onUpgradeSlot(slot)}
                            disabled={!canAfford}
                            style={[
                              styles.actionBtn,
                              !canAfford && styles.actionBtnDisabled,
                            ]}
                          >
                            <Text
                              style={[
                                styles.actionBtnText,
                                !canAfford && { color: COLORS.textMuted },
                              ]}
                            >
                              {canAfford ? `Temperar para +${plan.nextLevel}` : 'Faltam recursos'}
                            </Text>
                          </Pressable>
                        </>
                      ) : (
                        <Text style={[styles.upgradePreview, { color: COLORS.emeraldLight }]}>
                          ✦ Têmpera Máxima atingida (+{MAX_UPGRADE_LEVEL})
                        </Text>
                      )}
                    </View>
                  );
                })}
              </>
            )}

            {/* FORGE: ELEMENTAL RUNES */}
            {mode === 'forge' && forgeTab === 'runes' && (
              <>
                <View style={styles.infoBox}>
                  <Text style={styles.infoTitle}>
                    Arma Atual: {equippedWeapon ? equippedWeapon.name : 'Nenhuma arma equipada'}
                  </Text>
                  <Text style={styles.descText}>
                    {equippedWeapon?.element
                      ? `Elemento ativo: ${ELEMENT_META[equippedWeapon.element].label} — ${ELEMENT_META[equippedWeapon.element].perk}`
                      : 'Sem elemento ativo. Aplique uma runa abaixo para explorar fraquezas (+40% dano) dos chefões!'}
                  </Text>
                </View>

                {RUNE_INFUSIONS.map((rune) => {
                  const meta = ELEMENT_META[rune.element];
                  const isSame = equippedWeapon?.element === rune.element;
                  const canAfford =
                    Boolean(equippedWeapon) &&
                    !isSame &&
                    player.gold >= rune.goldCost &&
                    hasMaterials(player.materials, rune.materials);
                  return (
                    <View
                      key={rune.element}
                      style={[
                        styles.itemCard,
                        { borderColor: meta.color, backgroundColor: COLORS.surfaceAlt },
                      ]}
                    >
                      <View style={styles.rowBetween}>
                        <Text style={[styles.itemTitle, { color: meta.color, flex: 1 }]}>
                          {rune.name}
                        </Text>
                        <Text style={styles.tierTag}>{meta.label}</Text>
                      </View>
                      <Text style={styles.statsLine}>{meta.perk}</Text>
                      <Text style={styles.descText}>{rune.summary}</Text>

                      <View style={styles.costRow}>
                        <Text
                          style={[
                            styles.costChip,
                            { color: player.gold >= rune.goldCost ? COLORS.amberLight : COLORS.roseLight },
                          ]}
                        >
                          {rune.goldCost} gp
                        </Text>
                        {(Object.entries(rune.materials) as [MaterialId, number][]).map(
                          ([mId, req]) => {
                            const have = getMaterialCount(player.materials, mId);
                            const ok = have >= req;
                            return (
                              <Text
                                key={mId}
                                style={[
                                  styles.costChip,
                                  { color: ok ? COLORS.emeraldLight : COLORS.roseLight },
                                ]}
                              >
                                {MATERIALS[mId].shortName} {have}/{req}
                              </Text>
                            );
                          }
                        )}
                      </View>

                      <Pressable
                        onPress={() => onInfuseRune(rune)}
                        disabled={!canAfford}
                        style={[
                          styles.actionBtn,
                          !canAfford && styles.actionBtnDisabled,
                        ]}
                      >
                        <Text
                          style={[
                            styles.actionBtnText,
                            !canAfford && { color: COLORS.textMuted },
                          ]}
                        >
                          {isSame
                            ? 'Elemento já ativo nesta arma'
                            : canAfford
                            ? `Infundir ${meta.label} (+2 ATK na 1ª infusão)`
                            : 'Materiais ou ouro insuficientes'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </>
            )}

            {/* TAVERN BOUNTY BOARD */}
            {mode === 'bounty' && (
              <>
                {HUNT_CONTRACTS.map((contract) => {
                  const claimed = claimedSet.has(contract.id);
                  const progress = getContractProgress(player, contract);
                  const done = progress >= contract.targetKills;
                  const pct = Math.min(100, Math.round((progress / contract.targetKills) * 100));
                  return (
                    <View
                      key={contract.id}
                      style={[
                        styles.itemCard,
                        {
                          borderColor: claimed
                            ? COLORS.borderSubtle
                            : done
                            ? COLORS.emerald
                            : COLORS.border,
                          backgroundColor: COLORS.surfaceAlt,
                          opacity: claimed ? 0.65 : 1,
                        },
                      ]}
                    >
                      <View style={styles.rowBetween}>
                        <Text style={[styles.itemTitle, { color: COLORS.amberLight, flex: 1 }]}>
                          {contract.title}
                        </Text>
                        <Text style={styles.tierTag}>{contract.zoneLabel}</Text>
                      </View>
                      <Text style={styles.descText}>{contract.description}</Text>

                      <View style={styles.progressTrack}>
                        <View
                          style={[
                            styles.progressFill,
                            {
                              width: `${pct}%`,
                              backgroundColor: done ? COLORS.emerald : COLORS.amber,
                            },
                          ]}
                        />
                      </View>
                      <Text style={styles.statsLine}>
                        Progresso: {Math.min(progress, contract.targetKills)}/{contract.targetKills}
                      </Text>

                      <View style={styles.costRow}>
                        <Text style={[styles.costChip, { color: COLORS.amberLight }]}>
                          +{contract.rewardGold} gp
                        </Text>
                        <Text style={[styles.costChip, { color: COLORS.skyLight }]}>
                          +{contract.rewardXp} XP
                        </Text>
                        {(Object.entries(contract.rewardMaterials) as [MaterialId, number][]).map(
                          ([mId, qty]) => (
                            <Text
                              key={mId}
                              style={[styles.costChip, { color: MATERIALS[mId].color }]}
                            >
                              +{qty} {MATERIALS[mId].shortName}
                            </Text>
                          )
                        )}
                      </View>

                      <Pressable
                        onPress={() => onClaimContract(contract)}
                        disabled={claimed || !done}
                        style={[
                          styles.actionBtn,
                          (claimed || !done) && styles.actionBtnDisabled,
                          done && !claimed && { backgroundColor: COLORS.emerald },
                        ]}
                      >
                        <Text
                          style={[
                            styles.actionBtnText,
                            (claimed || !done) && { color: COLORS.textMuted },
                          ]}
                        >
                          {claimed
                            ? '✓ Contrato Concluído'
                            : done
                            ? 'Resgatar Recompensa'
                            : 'Caçada em andamento'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </>
            )}

            {/* ARCHIVE ALCHEMY BENCH */}
            {mode === 'alchemy' && (
              <>
                {ALCHEMY_RECIPES.map((recipe) => {
                  const canAfford =
                    player.gold >= recipe.goldCost &&
                    hasMaterials(player.materials, recipe.materials);
                  const owned = player.consumables[recipe.consumableKey];
                  return (
                    <View
                      key={recipe.id}
                      style={[
                        styles.itemCard,
                        { borderColor: COLORS.violet, backgroundColor: COLORS.surfaceAlt },
                      ]}
                    >
                      <View style={styles.rowBetween}>
                        <Text style={[styles.itemTitle, { color: COLORS.violetLight, flex: 1 }]}>
                          {recipe.name}
                        </Text>
                        <Text style={styles.tierTag}>Na bolsa: x{owned}</Text>
                      </View>
                      <Text style={styles.descText}>{recipe.description}</Text>

                      <View style={styles.costRow}>
                        <Text
                          style={[
                            styles.costChip,
                            { color: player.gold >= recipe.goldCost ? COLORS.amberLight : COLORS.roseLight },
                          ]}
                        >
                          {recipe.goldCost} gp
                        </Text>
                        {(Object.entries(recipe.materials) as [MaterialId, number][]).map(
                          ([mId, req]) => {
                            const have = getMaterialCount(player.materials, mId);
                            const ok = have >= req;
                            return (
                              <Text
                                key={mId}
                                style={[
                                  styles.costChip,
                                  { color: ok ? COLORS.emeraldLight : COLORS.roseLight },
                                ]}
                              >
                                {MATERIALS[mId].shortName} {have}/{req}
                              </Text>
                            );
                          }
                        )}
                      </View>

                      <Pressable
                        onPress={() => onCraftAlchemy(recipe)}
                        disabled={!canAfford}
                        style={[
                          styles.actionBtn,
                          !canAfford && styles.actionBtnDisabled,
                          canAfford && { backgroundColor: COLORS.violet },
                        ]}
                      >
                        <Text
                          style={[
                            styles.actionBtnText,
                            canAfford && { color: '#ffffff' },
                            !canAfford && { color: COLORS.textMuted },
                          ]}
                        >
                          {canAfford ? 'Preparar Alquimia' : 'Faltam recursos'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5,8,14,0.84)',
    justifyContent: 'center',
    padding: 12,
  },
  card: {
    maxHeight: '90%',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: COLORS.amber,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  title: {
    color: COLORS.amberLight,
    fontSize: 15,
    fontWeight: '900',
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  goldBadge: {
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amber,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  goldText: {
    color: COLORS.amberLight,
    fontSize: 11,
    fontWeight: '900',
    fontFamily: 'monospace',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  matStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: COLORS.bg,
    borderBottomWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  matChip: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surface,
  },
  matChipText: {
    fontSize: 10,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  tabRow: {
    flexDirection: 'row',
    gap: 6,
    padding: 8,
    borderBottomWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: 'center',
  },
  tabBtnActive: {
    borderColor: COLORS.amber,
    backgroundColor: COLORS.amberBg,
  },
  tabText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '800',
  },
  body: {
    padding: 12,
    gap: 10,
    paddingBottom: 22,
  },
  itemCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 11,
    gap: 5,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: {
    fontSize: 13,
    fontWeight: '900',
  },
  tierTag: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '700',
  },
  buildTag: {
    color: COLORS.amberLight,
    fontSize: 10,
    fontWeight: '800',
  },
  statsLine: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '700',
  },
  descText: {
    color: COLORS.textMuted,
    fontSize: 11,
    lineHeight: 15,
  },
  costRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  costChip: {
    fontSize: 10,
    fontWeight: '800',
    fontFamily: 'monospace',
    backgroundColor: 'rgba(13,17,23,0.7)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  actionBtn: {
    marginTop: 4,
    backgroundColor: COLORS.amber,
    borderRadius: 9,
    paddingVertical: 9,
    alignItems: 'center',
  },
  actionBtnDisabled: {
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionBtnText: {
    color: '#0d1117',
    fontSize: 12,
    fontWeight: '900',
  },
  infoBanner: {
    color: COLORS.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
  infoBox: {
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  infoTitle: {
    color: COLORS.amberLight,
    fontSize: 12,
    fontWeight: '800',
  },
  upgradePreview: {
    color: COLORS.skyLight,
    fontSize: 11,
    fontWeight: '700',
  },
  emptySlotCard: {
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 10,
    padding: 10,
  },
  emptySlotText: {
    color: COLORS.textDim,
    fontSize: 11,
    fontStyle: 'italic',
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
    marginTop: 2,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
});
