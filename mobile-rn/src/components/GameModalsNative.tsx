import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { ActiveEventModal, PlayerState, ZoneOmen } from '../../../src/types/game';
import { ATTRIBUTE_LABELS, computeDerivedStats, formatMod } from '../../../src/engine/dnd';
import { formatItemStats } from '../../../src/engine/loot';
import { COLORS, RARITY_COLORS } from '../theme';

interface TownModalNativeProps {
  mode: 'healer' | 'merchant';
  player: PlayerState;
  onClose: () => void;
  onHealFree: () => void;
  onBuyBlessing: () => void;
  onBuyConsumable: (
    item: 'healthPotion' | 'manaPotion' | 'suddenDeathRune' | 'antidote',
    cost: number
  ) => void;
  onBuyMysteryGear: () => void;
  onSellItem: (itemId: string) => void;
  onSellAllCommon: () => void;
}

export const TownModalNative: React.FC<TownModalNativeProps> = ({
  mode,
  player,
  onClose,
  onHealFree,
  onBuyBlessing,
  onBuyConsumable,
  onBuyMysteryGear,
  onSellItem,
  onSellAllCommon,
}) => {
  const commonCount = player.inventory.filter((i) => i.rarity === 'common').length;

  return (
    <Modal visible transparent animationType="slide">
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { maxHeight: '86%' }]}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>
                {mode === 'healer' ? 'Templo — Sacerdotisa Lyra' : 'Forja — Ferreiro Gorin'}
              </Text>
              <Text style={styles.sub}>Seu ouro: {player.gold} gp</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ gap: 10 }}>
            {mode === 'healer' ? (
              <>
                <Pressable onPress={onHealFree} style={styles.actionCard}>
                  <Text style={styles.cardTitle}>✨ Cura Completa (Grátis)</Text>
                  <Text style={styles.cardDesc}>
                    Restaura 100% da sua Vida e Mana imediatamente.
                  </Text>
                </Pressable>

                <Pressable
                  disabled={player.gold < 45}
                  onPress={onBuyBlessing}
                  style={[styles.actionCard, player.gold < 45 && styles.disabled]}
                >
                  <Text style={styles.cardTitle}>🛡 Bênção de Thaisgard — 45 gp</Text>
                  <Text style={styles.cardDesc}>
                    +2 ATK, +2 CA e +15% qualidade de loot pelas próximas 5 batalhas.
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.sectionLabel}>Suprimentos</Text>
                {(
                  [
                    { key: 'healthPotion', name: 'Poção de Vida', cost: 20, qty: player.consumables.healthPotion },
                    { key: 'manaPotion', name: 'Poção de Mana', cost: 20, qty: player.consumables.manaPotion },
                    { key: 'antidote', name: 'Antídoto', cost: 18, qty: player.consumables.antidote },
                    { key: 'suddenDeathRune', name: 'Runa Morte Súbita (SD)', cost: 42, qty: player.consumables.suddenDeathRune },
                  ] as const
                ).map((s) => (
                  <Pressable
                    key={s.key}
                    disabled={player.gold < s.cost}
                    onPress={() => onBuyConsumable(s.key, s.cost)}
                    style={[styles.shopRow, player.gold < s.cost && styles.disabled]}
                  >
                    <View>
                      <Text style={styles.cardTitle}>{s.name}</Text>
                      <Text style={styles.cardDesc}>Na bolsa: x{s.qty}</Text>
                    </View>
                    <Text style={styles.priceText}>{s.cost} gp</Text>
                  </Pressable>
                ))}

                <Pressable
                  disabled={player.gold < 75 || player.inventory.length >= 24}
                  onPress={onBuyMysteryGear}
                  style={[
                    styles.actionCard,
                    { borderColor: COLORS.amber },
                    (player.gold < 75 || player.inventory.length >= 24) && styles.disabled,
                  ]}
                >
                  <Text style={[styles.cardTitle, { color: COLORS.amberLight }]}>
                    ⚒ Forjar Equipamento Procedural — 75 gp
                  </Text>
                  <Text style={styles.cardDesc}>
                    Cria um equipamento garantido Incomum ou superior para seu nível.
                  </Text>
                </Pressable>

                {player.inventory.length > 0 && (
                  <>
                    <View style={styles.sellHeader}>
                      <Text style={styles.sectionLabel}>
                        Vender da Mochila ({player.inventory.length}/24)
                      </Text>
                      {commonCount > 0 && (
                        <Pressable onPress={onSellAllCommon} style={styles.sellAllBtn}>
                          <Text style={styles.sellAllText}>
                            Vender Comuns ({commonCount})
                          </Text>
                        </Pressable>
                      )}
                    </View>

                    {player.inventory.map((item) => {
                      const rc = RARITY_COLORS[item.rarity];
                      return (
                        <Pressable
                          key={item.id}
                          onPress={() => onSellItem(item.id)}
                          style={[styles.shopRow, { borderColor: rc.border }]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.cardTitle, { color: rc.text }]}>
                              {item.name}
                            </Text>
                            <Text style={styles.cardDesc}>
                              {formatItemStats(item.stats).join(' · ')}
                            </Text>
                          </View>
                          <Text style={styles.priceText}>+{item.value} gp</Text>
                        </Pressable>
                      );
                    })}
                  </>
                )}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

interface DndEventModalNativeProps {
  modal: ActiveEventModal;
  player: PlayerState;
  omen: ZoneOmen;
  onRoll: () => void;
  onClose: () => void;
}

export const DndEventModalNative: React.FC<DndEventModalNativeProps> = ({
  modal,
  player,
  omen,
  onRoll,
  onClose,
}) => {
  const derived = computeDerivedStats(player);
  const statVal = derived.totalAttributes[modal.statUsed];
  const mod = Math.floor((statVal - 10) / 2);

  return (
    <Modal visible transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{modal.entity.name}</Text>
          <Text style={styles.sub}>
            Teste D&D: {ATTRIBUTE_LABELS[modal.statUsed].name} ({ATTRIBUTE_LABELS[modal.statUsed].short}{' '}
            {formatMod(mod)}) · CD {modal.dc}
            {omen.hasAdvantageOnChecks ? ' · Vantagem (2d20)!' : ''}
          </Text>

          {modal.phase === 'prompt' ? (
            <>
              <Text style={styles.cardDesc}>
                {modal.entity.kind === 'chest'
                  ? 'Role um d20 para abrir o baú sem acionar armadilhas e conquistar loot procedural!'
                  : 'Canalize a energia do santuário com um teste de d20 para receber bênçãos e cura.'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable onPress={onRoll} style={[styles.primaryBtn, { flex: 1.4 }]}>
                  <Text style={styles.primaryBtnText}>🎲 Rolar d20</Text>
                </Pressable>
                <Pressable onPress={onClose} style={[styles.secondaryBtn, { flex: 1 }]}>
                  <Text style={styles.secondaryBtnText}>Recuar</Text>
                </Pressable>
              </View>
            </>
          ) : (
            modal.rollResult && (
              <>
                <View
                  style={[
                    styles.resultBox,
                    {
                      borderColor: modal.rollResult.success ? COLORS.emerald : COLORS.rose,
                      backgroundColor: modal.rollResult.success
                        ? COLORS.emeraldBg
                        : COLORS.roseBg,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.cardTitle,
                      {
                        color: modal.rollResult.success
                          ? COLORS.emeraldLight
                          : COLORS.roseLight,
                      },
                    ]}
                  >
                    d20 [{modal.rollResult.raw}
                    {modal.rollResult.secondRoll !== undefined
                      ? ` / ${modal.rollResult.secondRoll}`
                      : ''}
                    ] {formatMod(modal.rollResult.modifier)} = {modal.rollResult.total} vs CD{' '}
                    {modal.dc}
                  </Text>
                  <Text style={[styles.cardDesc, { color: COLORS.text, marginTop: 4 }]}>
                    {modal.rollResult.outcomeText}
                  </Text>
                </View>

                {modal.rollResult.rewardItem && (
                  <View
                    style={[
                      styles.resultBox,
                      {
                        borderColor: RARITY_COLORS[modal.rollResult.rewardItem.rarity].border,
                        backgroundColor: RARITY_COLORS[modal.rollResult.rewardItem.rarity].bg,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.cardTitle,
                        { color: RARITY_COLORS[modal.rollResult.rewardItem.rarity].text },
                      ]}
                    >
                      {modal.rollResult.rewardItem.name}
                    </Text>
                    <Text style={styles.cardDesc}>
                      {formatItemStats(modal.rollResult.rewardItem.stats).join(' · ')}
                    </Text>
                  </View>
                )}

                <Pressable onPress={onClose} style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnText}>Continuar</Text>
                </Pressable>
              </>
            )
          )}
        </View>
      </View>
    </Modal>
  );
};

interface DefeatModalNativeProps {
  player: PlayerState;
  onRespawn: () => void;
}

export const DefeatModalNative: React.FC<DefeatModalNativeProps> = ({
  player,
  onRespawn,
}) => {
  const goldLoss = Math.floor(player.gold * 0.15);
  return (
    <Modal visible transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { borderColor: COLORS.rose }]}>
          <Text style={[styles.title, { color: COLORS.roseLight }]}>Você Caiu em Combate</Text>
          <Text style={styles.cardDesc}>
            A Sacerdotisa Lyra pode trazê-lo de volta ao Templo da Vila de Thaisgard com HP e MP
            completos. Seus equipamentos e progresso de história permanecem intactos (custo: -
            {goldLoss} gp).
          </Text>
          <Pressable onPress={onRespawn} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>Retornar ao Templo de Thaisgard</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 8, 14, 0.82)',
    justifyContent: 'center',
    padding: 16,
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    color: COLORS.amberLight,
    fontSize: 16,
    fontWeight: '900',
  },
  sub: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  sectionLabel: {
    color: COLORS.amberLight,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 4,
  },
  actionCard: {
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  shopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 11,
    gap: 10,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },
  cardDesc: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  priceText: {
    color: COLORS.amberLight,
    fontSize: 13,
    fontWeight: '900',
    fontFamily: 'monospace',
  },
  sellHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sellAllBtn: {
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amber,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  sellAllText: {
    color: COLORS.amberLight,
    fontSize: 11,
    fontWeight: '800',
  },
  resultBox: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 12,
  },
  primaryBtn: {
    backgroundColor: COLORS.amber,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#0d1117',
    fontSize: 14,
    fontWeight: '900',
  },
  secondaryBtn: {
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.42,
  },
});
