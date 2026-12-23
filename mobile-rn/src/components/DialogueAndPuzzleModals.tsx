import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type {
  ActiveDialogue,
  ActivePuzzleModal,
  DialogueChoice,
  PlayerState,
} from '../../../src/types/game';
import { ATTRIBUTE_LABELS, formatMod } from '../../../src/engine/dnd';
import { PortraitPixelSprite } from './PixelCanvas';
import { COLORS } from '../theme';
import { nativeFeedback } from '../nativeFeedback';

interface DialogueModalNativeProps {
  dialogue: ActiveDialogue;
  player: PlayerState;
  onAdvance: () => void;
  onChoice: (choice: DialogueChoice) => void;
}

export const DialogueModalNative: React.FC<DialogueModalNativeProps> = ({
  dialogue,
  player,
  onAdvance,
  onChoice,
}) => {
  const node = dialogue.nodes[dialogue.currentNodeId];
  if (!node) return null;

  const fb = dialogue.lastCheckFeedback;

  return (
    <Modal visible transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.headerRow}>
            <View style={styles.portraitFrame}>
              <PortraitPixelSprite
                portraitKey={node.portraitKey}
                vocation={player.vocation}
                size={52}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.speaker}>{node.speaker}</Text>
              <Text style={styles.role}>{node.role}</Text>
            </View>
          </View>

          {fb && (
            <View
              style={[
                styles.checkBanner,
                {
                  borderColor: fb.success ? COLORS.emerald : COLORS.rose,
                  backgroundColor: fb.success ? COLORS.emeraldBg : COLORS.roseBg,
                },
              ]}
            >
              <Text
                style={{
                  color: fb.success ? COLORS.emeraldLight : COLORS.roseLight,
                  fontSize: 12,
                  fontWeight: '800',
                }}
              >
                Teste {ATTRIBUTE_LABELS[fb.stat].short}: d20 [{fb.raw}]{' '}
                {formatMod(fb.mod)} = {fb.total} vs CD {fb.dc} —{' '}
                {fb.success ? 'SUCESSO!' : 'FALHA'}
              </Text>
            </View>
          )}

          <ScrollView style={{ maxHeight: 200 }}>
            <Text style={styles.bodyText}>{node.text}</Text>
          </ScrollView>

          <View style={styles.choicesCol}>
            {node.choices && node.choices.length > 0 ? (
              node.choices.map((ch, idx) => {
                const cantAfford = Boolean(ch.costGold && player.gold < ch.costGold);
                return (
                  <Pressable
                    key={idx}
                    disabled={cantAfford}
                    onPress={() => onChoice(ch)}
                    style={[styles.choiceBtn, cantAfford && { opacity: 0.4 }]}
                  >
                    <Text style={styles.choiceText}>{ch.label}</Text>
                  </Pressable>
                );
              })
            ) : (
              <Pressable onPress={onAdvance} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>
                  {node.nextNodeId ? 'Continuar ▶' : 'Fechar'}
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

interface PuzzleModalNativeProps {
  puzzle: ActivePuzzleModal;
  onSolve: (puzzle: ActivePuzzleModal) => void;
  onClose: () => void;
}

export const PuzzleModalNative: React.FC<PuzzleModalNativeProps> = ({
  puzzle,
  onSolve,
  onClose,
}) => {
  const [seq, setSeq] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);

  const handleSequencePick = (optId: string) => {
    if (solved) return;
    nativeFeedback.click();
    const next = [...seq, optId];
    const target = puzzle.expectedSequence ?? [];
    if (next.length < target.length) {
      setSeq(next);
      setFeedback(null);
      return;
    }
    const ok = target.every((val, i) => val === next[i]);
    if (ok) {
      setSeq(next);
      setSolved(true);
      setFeedback(puzzle.rewardText);
      onSolve(puzzle);
    } else {
      nativeFeedback.enemyHit();
      setSeq([]);
      setFeedback('Sequência incorreta! Os selos giram de volta. Tente novamente.');
    }
  };

  const handleDeductionPick = (optId: string) => {
    if (solved) return;
    if (optId === puzzle.correctOptionId) {
      setSolved(true);
      setFeedback(puzzle.rewardText);
      onSolve(puzzle);
    } else {
      nativeFeedback.enemyHit();
      setFeedback('O Espelho turva... Revise as pistas de investigação e tente novamente.');
    }
  };

  return (
    <Modal visible transparent animationType="fade">
      <View style={styles.backdrop}>
        <ScrollView contentContainerStyle={styles.centeredScroll}>
          <View style={styles.sheet}>
            <Text style={styles.role}>{puzzle.subtitle}</Text>
            <Text style={styles.speaker}>{puzzle.title}</Text>
            <Text style={styles.bodyText}>{puzzle.riddle}</Text>

            <View
              style={[
                styles.clueBox,
                {
                  borderColor: puzzle.hasRequiredClue ? COLORS.emerald : COLORS.amber,
                },
              ]}
            >
              <Text style={styles.clueText}>{puzzle.clueHint}</Text>
            </View>

            {puzzle.mode === 'sequence' && (
              <View style={styles.seqPreview}>
                <Text style={styles.seqLabel}>
                  Ordem selecionada ({seq.length}/{puzzle.expectedSequence?.length ?? 3}):{' '}
                  {seq.length > 0
                    ? seq
                        .map((id) => puzzle.options.find((o) => o.id === id)?.label ?? id)
                        .join(' → ')
                    : 'Toque nos símbolos abaixo'}
                </Text>
              </View>
            )}

            {feedback && (
              <View
                style={[
                  styles.checkBanner,
                  {
                    borderColor: solved ? COLORS.emerald : COLORS.rose,
                    backgroundColor: solved ? COLORS.emeraldBg : COLORS.roseBg,
                  },
                ]}
              >
                <Text style={{ color: solved ? COLORS.emeraldLight : COLORS.roseLight, fontSize: 12 }}>
                  {feedback}
                </Text>
              </View>
            )}

            {!solved ? (
              <View style={styles.choicesCol}>
                {puzzle.options.map((opt) => (
                  <Pressable
                    key={opt.id}
                    onPress={() =>
                      puzzle.mode === 'sequence'
                        ? handleSequencePick(opt.id)
                        : handleDeductionPick(opt.id)
                    }
                    style={styles.choiceBtn}
                  >
                    <Text style={styles.choiceText}>
                      {opt.symbol ? `${opt.symbol}  ` : ''}
                      {opt.label}
                    </Text>
                    {opt.detail && <Text style={styles.optDetail}>{opt.detail}</Text>}
                  </Pressable>
                ))}
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                  {puzzle.mode === 'sequence' && seq.length > 0 && (
                    <Pressable
                      onPress={() => setSeq([])}
                      style={[styles.secondaryBtn, { flex: 1 }]}
                    >
                      <Text style={styles.secondaryBtnText}>Limpar</Text>
                    </Pressable>
                  )}
                  <Pressable onPress={onClose} style={[styles.secondaryBtn, { flex: 1 }]}>
                    <Text style={styles.secondaryBtnText}>Sair</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable onPress={onClose} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>Concluir Enigma</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 8, 14, 0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  centeredScroll: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.amber,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  portraitFrame: {
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  speaker: {
    color: COLORS.amberLight,
    fontSize: 16,
    fontWeight: '900',
  },
  role: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  bodyText: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 20,
  },
  checkBanner: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 9,
  },
  clueBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    backgroundColor: COLORS.surfaceAlt,
  },
  clueText: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 17,
  },
  seqPreview: {
    backgroundColor: COLORS.bg,
    borderRadius: 8,
    padding: 8,
  },
  seqLabel: {
    color: COLORS.amberLight,
    fontSize: 12,
    fontWeight: '700',
  },
  choicesCol: {
    gap: 8,
  },
  choiceBtn: {
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  choiceText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  optDetail: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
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
    paddingVertical: 10,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
});
