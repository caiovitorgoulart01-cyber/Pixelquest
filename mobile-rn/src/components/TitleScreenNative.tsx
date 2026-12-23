import React, { useState } from 'react';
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

interface TitleScreenNativeProps {
  hasSavedGame: boolean;
  savedSummary?: {
    name: string;
    level: number;
    vocation: VocationId;
    zoneName: string;
  };
  onStartNewGame: (name: string, vocation: VocationId) => void;
  onContinueGame: () => void;
}

const VOCATION_LIST: VocationId[] = ['knight', 'paladin', 'sorcerer'];

export const TitleScreenNative: React.FC<TitleScreenNativeProps> = ({
  hasSavedGame,
  savedSummary,
  onStartNewGame,
  onContinueGame,
}) => {
  const [name, setName] = useState('Aventureiro');
  const [vocation, setVocation] = useState<VocationId>('knight');

  const selectedVoc = VOCATIONS[vocation];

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
          RPG 2D em pixel art · 8 regiões · 4 enigmas · dados D&D d20 · loot procedural
        </Text>
      </View>

      {/* Continue Existing Save */}
      {hasSavedGame && savedSummary && (
        <Pressable
          onPress={() => {
            nativeFeedback.click();
            onContinueGame();
          }}
          style={({ pressed }) => [styles.continueBtn, pressed && styles.pressed]}
        >
          <View style={styles.continueLeft}>
            <HeroPixelSprite vocation={savedSummary.vocation} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={styles.continueTitle}>Continuar Jornada</Text>
              <Text style={styles.continueSub} numberOfLines={1}>
                {savedSummary.name} · Nv.{savedSummary.level} {VOCATIONS[savedSummary.vocation].name}
              </Text>
              <Text style={styles.continueZone} numberOfLines={1}>
                {savedSummary.zoneName}
              </Text>
            </View>
          </View>
          <Text style={styles.continueArrow}>▶</Text>
        </Pressable>
      )}

      {/* New Adventure Card */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Nova Aventura</Text>

        <Text style={styles.fieldLabel}>Nome do Herói</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={18}
          placeholder="Digite o nome..."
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
                style={[
                  styles.vocCard,
                  active && styles.vocCardActive,
                ]}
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
            onStartNewGame(name.trim() || 'Aventureiro', vocation);
          }}
          style={({ pressed }) => [styles.startBtn, pressed && styles.pressed]}
        >
          <Text style={styles.startBtnText}>Iniciar Nova Crônica</Text>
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
    padding: 18,
    alignItems: 'center',
    gap: 6,
  },
  kicker: {
    color: COLORS.amberLight,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  title: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '900',
    textAlign: 'center',
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
  continueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(16,185,129,0.16)',
    borderWidth: 1.5,
    borderColor: COLORS.emerald,
    borderRadius: 14,
    padding: 12,
  },
  continueLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  continueTitle: {
    color: COLORS.emeraldLight,
    fontSize: 14,
    fontWeight: '800',
  },
  continueSub: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '600',
  },
  continueZone: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  continueArrow: {
    color: COLORS.emeraldLight,
    fontSize: 18,
    fontWeight: '900',
    marginLeft: 8,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 16,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 10,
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
});
