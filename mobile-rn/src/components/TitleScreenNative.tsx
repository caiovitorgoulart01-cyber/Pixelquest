import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { VocationId } from '../../../src/types/game';
import { VOCATIONS } from '../../../src/engine/dnd';
import { HeroPixelSprite } from './PixelCanvas';
import { COLORS } from '../theme';
import { nativeFeedback } from '../nativeFeedback';

export interface NativeSaveSlotSummary {
  slotIndex: number;
  name: string;
  level: number;
  vocation: VocationId;
  zoneName: string;
  gold: number;
  savedAt?: number;
}

interface TitleScreenNativeProps {
  saveSlots: (NativeSaveSlotSummary | null)[];
  onStartNewGame: (slotIndex: number, name: string, vocation: VocationId) => void;
  onContinueSlot: (slotIndex: number) => void;
  onDeleteSlot: (slotIndex: number) => void;
  debugErrorCount?: number;
  onOpenDebug?: () => void;
}

const VOCATION_LIST: VocationId[] = ['knight', 'paladin', 'sorcerer'];

function formatSavedDate(ts?: number): string {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm} ${hh}:${min}`;
  } catch {
    return '';
  }
}

export const TitleScreenNative: React.FC<TitleScreenNativeProps> = ({
  saveSlots,
  onStartNewGame,
  onContinueSlot,
  onDeleteSlot,
  debugErrorCount = 0,
  onOpenDebug,
}) => {
  const firstEmpty = saveSlots.findIndex((s) => s === null);
  const [targetSlot, setTargetSlot] = useState<number>(firstEmpty >= 0 ? firstEmpty : 0);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<number | null>(null);
  const [name, setName] = useState('Aventureiro');
  const [vocation, setVocation] = useState<VocationId>('knight');

  useEffect(() => {
    if (saveSlots[targetSlot] !== null) {
      const nextEmpty = saveSlots.findIndex((s) => s === null);
      if (nextEmpty >= 0) setTargetSlot(nextEmpty);
    }
  }, [saveSlots, targetSlot]);

  const selectedVoc = VOCATIONS[vocation];
  const targetOccupied = saveSlots[targetSlot];

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Header Banner */}
      <View style={styles.heroCard}>
        <Text style={styles.kicker}>EDIÇÃO NATIVA ANDROID · 100% OFFLINE</Text>
        <Text style={styles.title}>Crônicas de Thaisgard</Text>
        <Text style={styles.subtitle}>
          RPG 2D em pixel art · 8 regiões · 4 enigmas · dados D&D d20 · 3 slots de save
        </Text>
        {onOpenDebug && (
          <Pressable
            onPress={onOpenDebug}
            style={[
              styles.debugPill,
              debugErrorCount > 0 && styles.debugPillError,
            ]}
          >
            <Text
              style={[
                styles.debugPillText,
                debugErrorCount > 0 && { color: COLORS.roseLight },
              ]}
            >
              {debugErrorCount > 0
                ? `🐞 Debug · ${debugErrorCount} erro(s) salvo(s)`
                : '🐞 Log / Debug Offline'}
            </Text>
          </Pressable>
        )}
      </View>

      {/* Multi-Player 3-Slot Save Selector */}
      <View style={styles.card}>
        <View style={styles.slotsHeader}>
          <Text style={styles.sectionTitle}>Slots de Save (até 3 jogadores)</Text>
          <Text style={styles.slotsCount}>
            {saveSlots.filter(Boolean).length}/3
          </Text>
        </View>

        <View style={styles.slotsList}>
          {saveSlots.map((slot, idx) => {
            const isTarget = targetSlot === idx;
            const isConfirming = confirmDeleteSlot === idx;

            if (!slot) {
              return (
                <Pressable
                  key={idx}
                  onPress={() => {
                    nativeFeedback.click();
                    setTargetSlot(idx);
                    setConfirmDeleteSlot(null);
                  }}
                  style={({ pressed }) => [
                    styles.emptySlotCard,
                    isTarget && styles.emptySlotActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.slotTopRow}>
                    <Text style={[styles.slotTag, isTarget && { color: COLORS.amberLight }]}>
                      SLOT {idx + 1} · VAZIO
                    </Text>
                    <Text style={styles.slotEmptyHint}>
                      {isTarget ? 'Selecionado ↓' : 'Toque para usar'}
                    </Text>
                  </View>
                </Pressable>
              );
            }

            return (
              <View
                key={idx}
                style={[styles.slotCard, isTarget && styles.slotCardTargeted]}
              >
                <Pressable
                  onPress={() => {
                    nativeFeedback.click();
                    setConfirmDeleteSlot(null);
                    onContinueSlot(idx);
                  }}
                  style={({ pressed }) => [styles.slotMainPress, pressed && styles.pressed]}
                >
                  <HeroPixelSprite vocation={slot.vocation} size={42} />
                  <View style={{ flex: 1 }}>
                    <View style={styles.slotTopRow}>
                      <Text style={styles.slotTag}>SLOT {idx + 1}</Text>
                      {Boolean(slot.savedAt) && (
                        <Text style={styles.slotDate}>{formatSavedDate(slot.savedAt)}</Text>
                      )}
                    </View>
                    <Text style={styles.continueSub} numberOfLines={1}>
                      {slot.name} · Nv.{slot.level} {VOCATIONS[slot.vocation].name}
                    </Text>
                    <Text style={styles.continueZone} numberOfLines={1}>
                      {slot.zoneName} · {slot.gold}gp
                    </Text>
                  </View>
                  <View style={styles.playPill}>
                    <Text style={styles.playPillText}>▶</Text>
                  </View>
                </Pressable>

                <View style={styles.slotFooter}>
                  <Pressable
                    onPress={() => {
                      nativeFeedback.click();
                      setTargetSlot(idx);
                      setConfirmDeleteSlot(null);
                    }}
                    style={styles.slotMiniBtn}
                  >
                    <Text style={styles.slotMiniText}>
                      {isTarget ? 'Slot selecionado' : 'Sobrescrever'}
                    </Text>
                  </Pressable>

                  {isConfirming ? (
                    <Pressable
                      onPress={() => {
                        nativeFeedback.miss();
                        setConfirmDeleteSlot(null);
                        onDeleteSlot(idx);
                      }}
                      style={[styles.slotMiniBtn, styles.slotDeleteConfirm]}
                    >
                      <Text style={styles.slotDeleteConfirmText}>Confirmar apagar?</Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => {
                        nativeFeedback.click();
                        setConfirmDeleteSlot(idx);
                      }}
                      style={styles.slotMiniBtn}
                    >
                      <Text style={styles.slotDeleteText}>Apagar</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {/* New Adventure Card */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Nova Aventura</Text>

        <Text style={styles.fieldLabel}>Salvar no Slot</Text>
        <View style={styles.slotPickerRow}>
          {[0, 1, 2].map((idx) => {
            const occupied = saveSlots[idx] !== null;
            const active = targetSlot === idx;
            return (
              <Pressable
                key={idx}
                onPress={() => {
                  nativeFeedback.click();
                  setTargetSlot(idx);
                }}
                style={[styles.slotPickBtn, active && styles.slotPickBtnActive]}
              >
                <Text style={[styles.slotPickText, active && { color: COLORS.amberLight }]}>
                  Slot {idx + 1}
                  {occupied ? ' •' : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {targetOccupied && (
          <Text style={styles.overwriteWarning}>
            Atenção: vai substituir o save de {targetOccupied.name} (Nv.{targetOccupied.level}) no Slot {targetSlot + 1}.
          </Text>
        )}

        <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Nome do Herói</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={18}
          placeholder="Digite o nome do jogador..."
          placeholderTextColor={COLORS.textDim}
          style={styles.input}
        />

        <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Escolha sua Vocação</Text>
        <View style={styles.vocGrid}>
          {VOCATION_LIST.map((vid) => {
            const v = VOCATIONS[vid];
            const active = vocation === vid;
            return (
              <Pressable
                key={vid}
                onPress={() => {
                  nativeFeedback.click();
                  setVocation(vid);
                }}
                style={[styles.vocCard, active && styles.vocCardActive]}
              >
                <HeroPixelSprite vocation={vid} size={46} />
                <Text style={[styles.vocName, active && { color: COLORS.amberLight }]}>
                  {v.name}
                </Text>
                <Text style={styles.vocSub} numberOfLines={1}>
                  {v.subtitle}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Selected Class Summary */}
        <View style={styles.vocDetail}>
          <Text style={styles.vocDesc}>{selectedVoc.description}</Text>
          <View style={styles.statRow}>
            <Text style={styles.statChip}>HP {selectedVoc.baseHp}</Text>
            <Text style={styles.statChip}>MP {selectedVoc.baseMp}</Text>
            <Text style={styles.statChip}>FOR {selectedVoc.baseAttributes.str}</Text>
            <Text style={styles.statChip}>DES {selectedVoc.baseAttributes.dex}</Text>
            <Text style={styles.statChip}>INT {selectedVoc.baseAttributes.int}</Text>
          </View>
        </View>

        <Pressable
          onPress={() => {
            nativeFeedback.levelUp();
            onStartNewGame(targetSlot, name.trim() || 'Aventureiro', vocation);
          }}
          style={({ pressed }) => [styles.startBtn, pressed && styles.pressed]}
        >
          <Text style={styles.startBtnText}>Iniciar no Slot {targetSlot + 1}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    gap: 5,
  },
  kicker: {
    color: COLORS.amberLight,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  title: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    textAlign: 'center',
    lineHeight: 16,
  },
  slotsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  slotsCount: {
    color: COLORS.amberLight,
    fontSize: 11,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  slotsList: {
    gap: 8,
  },
  emptySlotCard: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  emptySlotActive: {
    borderColor: COLORS.amber,
    backgroundColor: 'rgba(245,158,11,0.08)',
  },
  slotEmptyHint: {
    color: COLORS.textDim,
    fontSize: 10.5,
    fontWeight: '600',
  },
  slotCard: {
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1.5,
    borderColor: COLORS.emerald,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  slotCardTargeted: {
    borderColor: COLORS.amber,
  },
  slotMainPress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  slotTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  slotTag: {
    color: COLORS.emeraldLight,
    fontSize: 10,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  slotDate: {
    color: COLORS.textDim,
    fontSize: 9.5,
    fontFamily: 'monospace',
  },
  continueSub: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '700',
  },
  continueZone: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  playPill: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPillText: {
    color: '#052e16',
    fontSize: 14,
    fontWeight: '900',
  },
  slotFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingTop: 6,
    gap: 8,
  },
  slotMiniBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  slotMiniText: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '700',
  },
  slotDeleteText: {
    color: COLORS.roseLight,
    fontSize: 10.5,
    fontWeight: '700',
  },
  slotDeleteConfirm: {
    backgroundColor: 'rgba(244,63,94,0.22)',
    borderWidth: 1,
    borderColor: COLORS.rose,
  },
  slotDeleteConfirmText: {
    color: '#fecdd3',
    fontSize: 10.5,
    fontWeight: '800',
  },
  slotPickerRow: {
    flexDirection: 'row',
    gap: 8,
  },
  slotPickBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  slotPickBtnActive: {
    borderColor: COLORS.amber,
    backgroundColor: COLORS.amberBg,
  },
  slotPickText: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  overwriteWarning: {
    marginTop: 8,
    color: COLORS.amberLight,
    fontSize: 11,
    lineHeight: 15,
    backgroundColor: 'rgba(245,158,11,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 15,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 6,
  },
  fieldLabel: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  },
  vocGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  vocCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    gap: 4,
  },
  vocCardActive: {
    borderColor: COLORS.amber,
    backgroundColor: COLORS.amberBg,
  },
  vocName: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
  },
  vocSub: {
    color: COLORS.textMuted,
    fontSize: 9,
    textAlign: 'center',
  },
  vocDetail: {
    marginTop: 12,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },
  vocDesc: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  statRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  statChip: {
    color: COLORS.amberLight,
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'monospace',
    backgroundColor: COLORS.bg,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  startBtn: {
    marginTop: 16,
    backgroundColor: COLORS.amber,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  startBtnText: {
    color: '#0d1117',
    fontSize: 15,
    fontWeight: '900',
  },
  pressed: {
    opacity: 0.8,
  },
  debugPill: {
    marginTop: 6,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  debugPillError: {
    borderColor: COLORS.rose,
    backgroundColor: COLORS.roseBg,
  },
  debugPillText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '800',
  },
});
