import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type {
  DiceRollEntry,
  EquipmentSlot,
  LootItem,
  PlayerState,
  SkillAttribute,
  ZoneOmen,
} from '../../../src/types/game';
import {
  ATTRIBUTE_LABELS,
  VOCATIONS,
  computeDerivedStats,
  formatMod,
  getModifier,
} from '../../../src/engine/dnd';
import { SLOT_LABELS, formatItemStats } from '../../../src/engine/loot';
import { MATERIAL_ORDER, MATERIALS, getMaterialCount } from '../../../src/engine/crafting';
import { ENEMIES, ZONE_ORDER, ZONES } from '../../../src/engine/world';
import {
  TRAIT_META,
  countFragments,
  getCurrentQuestObjective,
} from '../../../src/engine/story';
import { HeroPixelSprite } from './PixelCanvas';
import type { SheetTab } from './GamepadDeck';
import { COLORS, OMEN_COLORS, RARITY_COLORS, TRAIT_COLORS } from '../theme';

interface AdventurerSheetNativeProps {
  visible: boolean;
  activeTab: SheetTab;
  onTabChange: (tab: SheetTab) => void;
  onClose: () => void;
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

const SLOTS: EquipmentSlot[] = ['weapon', 'offhand', 'helmet', 'armor', 'boots', 'ring'];
const ATTRS: SkillAttribute[] = ['str', 'dex', 'int', 'con', 'wis'];

export const AdventurerSheetNative: React.FC<AdventurerSheetNativeProps> = ({
  visible,
  activeTab,
  onTabChange,
  onClose,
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
  const quest = getCurrentQuestObjective(player.story);
  const frags = countFragments(player.story);
  const zone = ZONES[player.zone];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.drawer}>
          {/* Top Bar */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Painel do Aventureiro</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>

          {/* 4 Main Tabs */}
          <View style={styles.tabBar}>
            {(
              [
                { id: 'hero', label: `Herói${player.statPoints > 0 ? ` +${player.statPoints}` : ''}` },
                { id: 'bag', label: `Bolsa (${player.inventory.length})` },
                { id: 'dice', label: 'Dados' },
                { id: 'map', label: 'Trama' },
              ] as const
            ).map((t) => (
              <Pressable
                key={t.id}
                onPress={() => onTabChange(t.id)}
                style={[styles.tabBtn, activeTab === t.id && styles.tabBtnActive]}
              >
                <Text
                  style={[
                    styles.tabText,
                    activeTab === t.id && { color: COLORS.amberLight },
                  ]}
                >
                  {t.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Tab Body */}
          <ScrollView contentContainerStyle={styles.body}>
            {activeTab === 'hero' && (
              <>
                <View style={styles.heroBanner}>
                  <HeroPixelSprite vocation={player.vocation} size={56} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.heroName}>{player.name}</Text>
                    <Text style={styles.heroSub}>
                      Nv.{player.level} {VOCATIONS[player.vocation].name} · {player.gold} gp
                    </Text>
                    <Text style={styles.heroXp}>
                      XP: {player.xp}/{player.xpToNext} · Abates: {player.kills}
                    </Text>
                  </View>
                </View>

                {/* Combat Summary */}
                <View style={styles.statsGrid}>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>CA {derived.ac}</Text>
                    <Text style={styles.statLbl}>Defesa</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>+{derived.atkBonus}</Text>
                    <Text style={styles.statLbl}>Ataque</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{derived.critChancePct}%</Text>
                    <Text style={styles.statLbl}>Crítico</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{derived.lifeStealPct}%</Text>
                    <Text style={styles.statLbl}>Roubo HP</Text>
                  </View>
                </View>

                {player.blessing && (
                  <View style={styles.blessingBox}>
                    <Text style={styles.blessingText}>
                      ✨ {player.blessing.name} (+{player.blessing.atkBonus} ATK, +
                      {player.blessing.acBonus} CA · {player.blessing.turnsLeft} batalhas)
                    </Text>
                  </View>
                )}

                {/* D&D Attributes */}
                <Text style={styles.sectionTitle}>
                  Atributos D&D {player.statPoints > 0 ? `(${player.statPoints} pts disponíveis!)` : ''}
                </Text>
                {ATTRS.map((attr) => {
                  const total = derived.totalAttributes[attr];
                  const mod = getModifier(total);
                  return (
                    <View key={attr} style={styles.attrRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.attrName}>
                          {ATTRIBUTE_LABELS[attr].short} · {ATTRIBUTE_LABELS[attr].name}
                        </Text>
                        <Text style={styles.attrDesc}>{ATTRIBUTE_LABELS[attr].desc}</Text>
                      </View>
                      <Text style={styles.attrVal}>
                        {total} ({formatMod(mod)})
                      </Text>
                      {player.statPoints > 0 && (
                        <Pressable
                          onPress={() => onAllocateStat(attr)}
                          style={styles.plusBtn}
                        >
                          <Text style={styles.plusText}>+1</Text>
                        </Pressable>
                      )}
                    </View>
                  );
                })}

                {/* Personality Traits */}
                <Text style={styles.sectionTitle}>Personalidade do Herói</Text>
                <View style={styles.statsGrid}>
                  {(['valor', 'astucia', 'compaixao'] as const).map((tr) => (
                    <View key={tr} style={styles.statBox}>
                      <Text style={[styles.statVal, { color: TRAIT_COLORS[tr] }]}>
                        {player.story.traits[tr]}
                      </Text>
                      <Text style={styles.statLbl}>{TRAIT_META[tr].label}</Text>
                    </View>
                  ))}
                </View>
              </>
            )}

            {activeTab === 'bag' && (
              <>
                <Text style={styles.sectionTitle}>Consumíveis</Text>
                <View style={styles.statsGrid}>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>x{player.consumables.healthPotion}</Text>
                    <Text style={styles.statLbl}>Poção HP</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>x{player.consumables.manaPotion}</Text>
                    <Text style={styles.statLbl}>Poção MP</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>x{player.consumables.suddenDeathRune}</Text>
                    <Text style={styles.statLbl}>Runa SD</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>x{player.consumables.antidote}</Text>
                    <Text style={styles.statLbl}>Antídoto</Text>
                  </View>
                </View>

                <Text style={styles.sectionTitle}>Materiais de Forja</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {MATERIAL_ORDER.map((matId) => {
                    const meta = MATERIALS[matId];
                    const qty = getMaterialCount(player.materials, matId);
                    return (
                      <View
                        key={matId}
                        style={[
                          styles.statBox,
                          {
                            minWidth: '30%',
                            paddingHorizontal: 6,
                            borderColor: qty > 0 ? meta.color : COLORS.borderSubtle,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statVal,
                            { color: qty > 0 ? meta.color : COLORS.textDim },
                          ]}
                        >
                          x{qty}
                        </Text>
                        <Text style={styles.statLbl} numberOfLines={1}>
                          {meta.shortName}
                        </Text>
                      </View>
                    );
                  })}
                </View>

                <Text style={styles.sectionTitle}>Equipamento Atual</Text>
                {SLOTS.map((slot) => {
                  const eq = player.equipment[slot];
                  const rc = eq ? RARITY_COLORS[eq.rarity] : null;
                  return (
                    <View
                      key={slot}
                      style={[
                        styles.itemCard,
                        rc ? { borderColor: rc.border, backgroundColor: rc.bg } : null,
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.slotTag}>{SLOT_LABELS[slot]}</Text>
                        <Text style={[styles.itemName, rc ? { color: rc.text } : null]}>
                          {eq ? eq.name : 'Vazio'}
                        </Text>
                        {eq && (
                          <Text style={styles.itemStats}>
                            {formatItemStats(eq.stats).join(' · ')}
                          </Text>
                        )}
                      </View>
                      {eq && !inCombat && (
                        <Pressable
                          onPress={() => onUnequipSlot(slot)}
                          style={styles.smallBtn}
                        >
                          <Text style={styles.smallBtnText}>Tirar</Text>
                        </Pressable>
                      )}
                    </View>
                  );
                })}

                <Text style={styles.sectionTitle}>
                  Mochila ({player.inventory.length}/24)
                </Text>
                {player.inventory.length === 0 ? (
                  <Text style={styles.emptyText}>
                    Sua mochila está vazia. Derrote monstros ou abra baús para conseguir loot procedural.
                  </Text>
                ) : (
                  player.inventory.map((item) => {
                    const rc = RARITY_COLORS[item.rarity];
                    return (
                      <View
                        key={item.id}
                        style={[
                          styles.itemCard,
                          { borderColor: rc.border, backgroundColor: rc.bg },
                        ]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.itemName, { color: rc.text }]}>
                            {item.name}
                          </Text>
                          <Text style={styles.itemStats}>
                            {SLOT_LABELS[item.slot]} · {rc.label} ·{' '}
                            {formatItemStats(item.stats).join(' · ')}
                          </Text>
                          {item.sourceMonster && (
                            <Text style={styles.sourceTag}>
                              Drop de: {item.sourceMonster}
                            </Text>
                          )}
                        </View>
                        {!inCombat && (
                          <View style={{ gap: 6 }}>
                            <Pressable
                              onPress={() => onEquipItem(item)}
                              style={[styles.smallBtn, { backgroundColor: COLORS.amber }]}
                            >
                              <Text style={[styles.smallBtnText, { color: '#0d1117' }]}>
                                Equipar
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() => onDiscardItem(item.id)}
                              style={styles.smallBtn}
                            >
                              <Text style={styles.smallBtnText}>Lixo</Text>
                            </Pressable>
                          </View>
                        )}
                      </View>
                    );
                  })
                )}
              </>
            )}

            {activeTab === 'dice' && (
              <>
                <View style={styles.omenCard}>
                  <Text style={styles.sectionTitle}>
                    Presságio de {zone.name} · d20 [{omen.roll}]
                  </Text>
                  <Text style={[styles.itemName, { color: OMEN_COLORS[omen.tier] }]}>
                    {omen.title}
                  </Text>
                  <Text style={styles.itemStats}>{omen.description}</Text>
                  {zone.dangerTier > 0 && !inCombat && (
                    <Pressable onPress={onRerollOmen} style={styles.primaryBtn}>
                      <Text style={styles.primaryBtnText}>
                        🎲 Rolar Novo d20 (Renova Baús e Altares)
                      </Text>
                    </Pressable>
                  )}
                </View>

                <Text style={styles.sectionTitle}>Histórico de Rolagens</Text>
                {diceLog.length === 0 ? (
                  <Text style={styles.emptyText}>Nenhuma rolagem registrada ainda.</Text>
                ) : (
                  diceLog.map((entry) => (
                    <View key={entry.id} style={styles.logItem}>
                      <View style={styles.logRow}>
                        <Text style={styles.itemName}>{entry.summary}</Text>
                        <Text style={styles.slotTag}>{entry.timestamp}</Text>
                      </View>
                      <Text style={styles.itemStats}>{entry.detail}</Text>
                    </View>
                  ))
                )}
              </>
            )}

            {activeTab === 'map' && (
              <>
                {/* Current Objective */}
                <View style={[styles.omenCard, { borderColor: COLORS.amber }]}>
                  <Text style={styles.slotTag}>
                    {quest.actLabel} · {quest.targetZone} · Coroa {frags}/3
                  </Text>
                  <Text style={styles.heroName}>{quest.title}</Text>
                  <Text style={styles.itemStats}>{quest.hint}</Text>
                  {!inCombat && player.zone !== 'vila' && (
                    <Pressable onPress={onTeleportTown} style={styles.primaryBtn}>
                      <Text style={styles.primaryBtnText}>🏠 Teleporte Rápido para Vila</Text>
                    </Pressable>
                  )}
                </View>

                {/* Investigation Clues */}
                <Text style={styles.sectionTitle}>
                  Pistas de Investigação ({player.story.clues.length}/8) · Enigmas (
                  {player.story.puzzlesSolved.length}/4)
                </Text>
                {player.story.clues.length === 0 ? (
                  <Text style={styles.emptyText}>
                    Procure pergaminhos (?) pelas regiões para revelar segredos e códigos de enigmas.
                  </Text>
                ) : (
                  player.story.clues.map((c) => (
                    <View key={c.id} style={styles.logItem}>
                      <Text style={[styles.itemName, { color: COLORS.skyLight }]}>
                        ? {c.title} ({c.zone})
                      </Text>
                      <Text style={styles.itemStats}>{c.summary}</Text>
                    </View>
                  ))
                )}

                {/* 8 Regions */}
                <Text style={styles.sectionTitle}>Mapa das 8 Regiões</Text>
                {ZONE_ORDER.map((zid) => {
                  const z = ZONES[zid];
                  const isHere = player.zone === zid;
                  return (
                    <View
                      key={zid}
                      style={[
                        styles.logItem,
                        isHere && { borderColor: COLORS.amber, backgroundColor: COLORS.amberBg },
                      ]}
                    >
                      <View style={styles.logRow}>
                        <Text style={styles.itemName}>
                          {isHere ? '▶ ' : ''}
                          {z.name}
                        </Text>
                        <Text style={styles.slotTag}>{z.recommendedLevel}</Text>
                      </View>
                      <Text style={styles.itemStats}>{z.subtitle}</Text>
                    </View>
                  );
                })}

                {/* Bestiary */}
                <Text style={styles.sectionTitle}>Bestiário & Drops Únicos</Text>
                {Object.values(ENEMIES).map((en) => {
                  const rec = player.story.bestiary?.[en.id];
                  const rarityTag =
                    en.encounterRarity === 'rare'
                      ? 'RARO'
                      : en.encounterRarity === 'uncommon'
                      ? 'INCOMUM'
                      : 'COMUM';
                  return (
                    <View key={en.id} style={styles.logItem}>
                      <View style={styles.logRow}>
                        <Text style={styles.itemName}>
                          {en.name} (Nv.{en.level})
                        </Text>
                        <Text
                          style={[
                            styles.slotTag,
                            {
                              color:
                                en.encounterRarity === 'rare'
                                  ? COLORS.violetLight
                                  : COLORS.textMuted,
                            },
                          ]}
                        >
                          {rarityTag} · {rec?.kills ?? 0} abates
                        </Text>
                      </View>
                      <Text style={styles.itemStats}>
                        {en.zoneHint} · Drops: {en.signatureDropNames.join(', ')}
                      </Text>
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
    backgroundColor: 'rgba(5,8,14,0.8)',
    justifyContent: 'flex-end',
  },
  drawer: {
    height: '86%',
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1.5,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '900',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
  },
  tabBar: {
    flexDirection: 'row',
    padding: 8,
    gap: 6,
    borderBottomWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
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
    padding: 14,
    gap: 10,
    paddingBottom: 30,
  },
  heroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  heroName: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '900',
  },
  heroSub: {
    color: COLORS.amberLight,
    fontSize: 12,
    fontWeight: '700',
  },
  heroXp: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  statVal: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '900',
    fontFamily: 'monospace',
  },
  statLbl: {
    color: COLORS.textMuted,
    fontSize: 10,
  },
  blessingBox: {
    backgroundColor: COLORS.emeraldBg,
    borderWidth: 1,
    borderColor: COLORS.emerald,
    borderRadius: 10,
    padding: 9,
  },
  blessingText: {
    color: COLORS.emeraldLight,
    fontSize: 12,
    fontWeight: '700',
  },
  sectionTitle: {
    color: COLORS.amberLight,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 4,
  },
  attrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  attrName: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
  },
  attrDesc: {
    color: COLORS.textMuted,
    fontSize: 10,
  },
  attrVal: {
    color: COLORS.amberLight,
    fontSize: 12,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  plusBtn: {
    backgroundColor: COLORS.amber,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  plusText: {
    color: '#0d1117',
    fontWeight: '900',
    fontSize: 12,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 10,
  },
  slotTag: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '700',
  },
  itemName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },
  itemStats: {
    color: COLORS.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
  sourceTag: {
    color: COLORS.violetLight,
    fontSize: 10,
    marginTop: 2,
  },
  smallBtn: {
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
  },
  smallBtnText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '800',
  },
  omenCard: {
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  logItem: {
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 10,
    padding: 10,
    gap: 3,
  },
  logRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontStyle: 'italic',
  },
  primaryBtn: {
    marginTop: 6,
    backgroundColor: COLORS.amber,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#0d1117',
    fontSize: 12,
    fontWeight: '900',
  },
});
