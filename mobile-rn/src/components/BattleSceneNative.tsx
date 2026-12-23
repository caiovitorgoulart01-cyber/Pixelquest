import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type {
  CombatState,
  PlayerState,
  SkillDefinition,
  ZoneOmen,
} from '../../../src/types/game';
import { VOCATIONS, computeDerivedStats } from '../../../src/engine/dnd';
import { formatItemStats } from '../../../src/engine/loot';
import { EntityPixelSprite, HeroPixelSprite } from './PixelCanvas';
import { COLORS, RARITY_COLORS } from '../theme';

interface BattleSceneNativeProps {
  player: PlayerState;
  combat: CombatState;
  omen: ZoneOmen;
  onBasicAttack: () => void;
  onUseSkill: (skill: SkillDefinition) => void;
  onUseConsumable: (
    item: 'healthPotion' | 'manaPotion' | 'suddenDeathRune' | 'antidote'
  ) => void;
  onDefend: () => void;
  onFlee: () => void;
  onFinishCombat: () => void;
}

export const BattleSceneNative: React.FC<BattleSceneNativeProps> = ({
  player,
  combat,
  omen,
  onBasicAttack,
  onUseSkill,
  onUseConsumable,
  onDefend,
  onFlee,
  onFinishCombat,
}) => {
  const [actionTab, setActionTab] = useState<'skills' | 'items'>('skills');
  const derived = computeDerivedStats(player);
  const voc = VOCATIONS[player.vocation];
  const { enemy } = combat;

  const enemyHpPct = Math.max(0, Math.min(100, Math.round((enemy.hp / enemy.maxHp) * 100)));
  const playerHpPct = Math.max(0, Math.min(100, Math.round((player.hp / derived.maxHp) * 100)));
  const playerMpPct = Math.max(0, Math.min(100, Math.round((player.mp / derived.maxMp) * 100)));
  const isPlayerTurn = combat.turn === 'player';

  const latestEnemyFloat = [...combat.floatingTexts]
    .reverse()
    .find((f) => f.target === 'enemy');
  const latestPlayerFloat = [...combat.floatingTexts]
    .reverse()
    .find((f) => f.target === 'player');

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
    >
      {/* Arena Header */}
      <View style={styles.arenaCard}>
        <View style={styles.arenaTop}>
          <View style={styles.roundBadge}>
            <Text style={styles.roundText}>
              Rodada {combat.round} · Combo {combat.combo}/3
            </Text>
          </View>
          {combat.isRareEncounter && (
            <View style={styles.rareBadge}>
              <Text style={styles.rareText}>★ ENCONTRO RARO</Text>
            </View>
          )}
          <Text style={styles.omenSmall}>d20 [{omen.roll}]</Text>
        </View>

        {/* Combatants Stage */}
        <View style={styles.stageRow}>
          {/* Player Side */}
          <View style={styles.combatantBox}>
            {latestPlayerFloat && (
              <Text
                style={[
                  styles.floatTag,
                  {
                    color:
                      latestPlayerFloat.tone === 'heal'
                        ? COLORS.emeraldLight
                        : latestPlayerFloat.tone === 'mana'
                        ? COLORS.skyLight
                        : COLORS.roseLight,
                  },
                ]}
              >
                {latestPlayerFloat.text}
              </Text>
            )}
            <HeroPixelSprite
              vocation={player.vocation}
              facing="right"
              walkStep={combat.animState === 'player_attack' ? 1 : 0}
              size={72}
            />
            <Text style={styles.nameText} numberOfLines={1}>
              {player.name}
            </Text>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${playerHpPct}%`, backgroundColor: COLORS.rose }]} />
            </View>
            <Text style={styles.barLabel}>
              HP {player.hp}/{derived.maxHp}
            </Text>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${playerMpPct}%`, backgroundColor: COLORS.sky }]} />
            </View>
            <Text style={styles.barLabel}>
              MP {player.mp}/{derived.maxMp} · CA {derived.ac + (combat.playerShieldTurns > 0 ? 4 : 0)}
            </Text>
            {(combat.playerShieldTurns > 0 || combat.playerPoisonTurns > 0) && (
              <Text style={styles.statusMini}>
                {combat.playerShieldTurns > 0 ? `Escudo(${combat.playerShieldTurns}) ` : ''}
                {combat.playerPoisonTurns > 0 ? `Veneno(${combat.playerPoisonTurns})` : ''}
              </Text>
            )}
          </View>

          <Text style={styles.vsText}>VS</Text>

          {/* Enemy Side */}
          <View style={styles.combatantBox}>
            {latestEnemyFloat && (
              <Text
                style={[
                  styles.floatTag,
                  {
                    color:
                      latestEnemyFloat.tone === 'crit'
                        ? COLORS.amberLight
                        : latestEnemyFloat.tone === 'miss'
                        ? COLORS.textMuted
                        : COLORS.roseLight,
                  },
                ]}
              >
                {latestEnemyFloat.text}
              </Text>
            )}
            <EntityPixelSprite spriteKey={enemy.spriteKey} size={76} frame={0} />
            <Text style={styles.nameText} numberOfLines={1}>
              {enemy.name}
            </Text>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${enemyHpPct}%`, backgroundColor: '#ef4444' }]} />
            </View>
            <Text style={styles.barLabel}>
              HP {enemy.hp}/{enemy.maxHp} · CA {enemy.ac}
            </Text>
            <Text style={styles.intentText}>
              Intenção: {enemy.intent === 'special' ? `⚡ ${enemy.specialName}` : '⚔ Ataque'}
            </Text>
            {(enemy.status.burnTurns > 0 || enemy.status.bleedTurns > 0) && (
              <Text style={styles.statusMini}>
                {enemy.status.burnTurns > 0 ? `Fogo(${enemy.status.burnTurns}) ` : ''}
                {enemy.status.bleedTurns > 0 ? `Sangue(${enemy.status.bleedTurns})` : ''}
              </Text>
            )}
          </View>
        </View>

        {/* Battle Narrative Box */}
        <View style={styles.logBox}>
          <Text style={styles.logText}>{combat.lastActionText}</Text>
        </View>
      </View>

      {/* Victory Panel OR Player Action Controls */}
      {combat.turn === 'victory' && combat.rewards ? (
        <View style={styles.victoryCard}>
          <Text style={styles.victoryTitle}>VITÓRIA!</Text>
          <Text style={styles.victoryRewards}>
            +{combat.rewards.xp} XP · +{combat.rewards.gold} gp
            {combat.rewards.leveledUp
              ? ` · SUBIU PARA NV.${combat.rewards.newLevel}! (+2 Pontos)`
              : ''}
          </Text>

          {combat.rewards.loot && (
            <View
              style={[
                styles.lootBox,
                {
                  borderColor: RARITY_COLORS[combat.rewards.loot.rarity].border,
                  backgroundColor: RARITY_COLORS[combat.rewards.loot.rarity].bg,
                },
              ]}
            >
              <Text
                style={[
                  styles.lootName,
                  { color: RARITY_COLORS[combat.rewards.loot.rarity].text },
                ]}
              >
                {combat.rewards.loot.name} ({RARITY_COLORS[combat.rewards.loot.rarity].label})
              </Text>
              <Text style={styles.lootStats}>
                {formatItemStats(combat.rewards.loot.stats).join(' · ')}
              </Text>
            </View>
          )}

          <Pressable onPress={onFinishCombat} style={styles.finishBtn}>
            <Text style={styles.finishBtnText}>Continuar Exploração</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.controlsCard}>
          {/* Primary Row: Attack / Defend / Flee */}
          <View style={styles.primaryRow}>
            <Pressable
              disabled={!isPlayerTurn}
              onPress={onBasicAttack}
              style={[styles.primaryBtn, styles.atkBtn, !isPlayerTurn && styles.disabled]}
            >
              <Text style={styles.primaryBtnText}>⚔ Atacar (+3 MP)</Text>
            </Pressable>
            <Pressable
              disabled={!isPlayerTurn}
              onPress={onDefend}
              style={[styles.primaryBtn, styles.defBtn, !isPlayerTurn && styles.disabled]}
            >
              <Text style={styles.secondaryBtnText}>🛡 Defender</Text>
            </Pressable>
            <Pressable
              disabled={!isPlayerTurn}
              onPress={onFlee}
              style={[styles.primaryBtn, styles.fleeBtn, !isPlayerTurn && styles.disabled]}
            >
              <Text style={styles.secondaryBtnText}>🏃 Fugir</Text>
            </Pressable>
          </View>

          {/* Subtabs: Skills vs Consumables */}
          <View style={styles.tabRow}>
            <Pressable
              onPress={() => setActionTab('skills')}
              style={[styles.tabBtn, actionTab === 'skills' && styles.tabBtnActive]}
            >
              <Text style={styles.tabText}>Habilidades ({voc.name})</Text>
            </Pressable>
            <Pressable
              onPress={() => setActionTab('items')}
              style={[styles.tabBtn, actionTab === 'items' && styles.tabBtnActive]}
            >
              <Text style={styles.tabText}>Poções & Runas</Text>
            </Pressable>
          </View>

          {actionTab === 'skills' ? (
            <View style={styles.skillGrid}>
              {voc.skills.map((sk) => {
                const cd = combat.cooldowns[sk.id] ?? 0;
                const noMp = player.mp < sk.mpCost;
                const noCombo = Boolean(sk.comboRequired && combat.combo < sk.comboRequired);
                const disabled = !isPlayerTurn || cd > 0 || noMp || noCombo;
                return (
                  <Pressable
                    key={sk.id}
                    disabled={disabled}
                    onPress={() => onUseSkill(sk)}
                    style={[styles.skillCard, disabled && styles.disabled]}
                  >
                    <View style={styles.skillHeader}>
                      <Text style={styles.skillName} numberOfLines={1}>
                        {sk.name}
                      </Text>
                      <Text style={styles.skillCost}>{sk.mpCost} MP</Text>
                    </View>
                    <Text style={styles.skillIncant}>{sk.tibiaIncantation}</Text>
                    <Text style={styles.skillDesc} numberOfLines={2}>
                      {cd > 0
                        ? `Recarga: ${cd} turno(s)`
                        : noCombo
                        ? `Requer Combo ${sk.comboRequired}/3`
                        : sk.description}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <View style={styles.skillGrid}>
              {(
                [
                  { key: 'healthPotion', label: 'Poção de Vida', sub: '+35% HP +18' },
                  { key: 'manaPotion', label: 'Poção de Mana', sub: '+45% MP +14' },
                  { key: 'suddenDeathRune', label: 'Runa SD', sub: '3d10+2×Nv garantido' },
                  { key: 'antidote', label: 'Antídoto', sub: 'Cura veneno +12 HP' },
                ] as const
              ).map((c) => {
                const qty = player.consumables[c.key];
                const disabled = !isPlayerTurn || qty <= 0;
                return (
                  <Pressable
                    key={c.key}
                    disabled={disabled}
                    onPress={() => onUseConsumable(c.key)}
                    style={[styles.skillCard, disabled && styles.disabled]}
                  >
                    <View style={styles.skillHeader}>
                      <Text style={styles.skillName}>{c.label}</Text>
                      <Text style={styles.skillCost}>x{qty}</Text>
                    </View>
                    <Text style={styles.skillDesc}>{c.sub}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { gap: 10, paddingBottom: 16 },
  arenaCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  arenaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  roundBadge: {
    backgroundColor: COLORS.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  roundText: {
    color: COLORS.amberLight,
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  rareBadge: {
    backgroundColor: COLORS.violetBg,
    borderWidth: 1,
    borderColor: COLORS.violet,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  rareText: {
    color: COLORS.violetLight,
    fontSize: 10,
    fontWeight: '800',
  },
  omenSmall: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontFamily: 'monospace',
  },
  stageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  combatantBox: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 10,
    gap: 4,
  },
  vsText: {
    color: COLORS.amber,
    fontWeight: '900',
    fontSize: 14,
  },
  floatTag: {
    fontSize: 12,
    fontWeight: '900',
    fontFamily: 'monospace',
  },
  nameText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
  },
  barTrack: {
    width: '100%',
    height: 7,
    backgroundColor: '#1e293b',
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
  },
  barLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontFamily: 'monospace',
  },
  intentText: {
    color: COLORS.amberLight,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
  statusMini: {
    color: COLORS.emeraldLight,
    fontSize: 9,
    fontWeight: '700',
  },
  logBox: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  logText: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 17,
  },
  controlsCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  primaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  primaryBtn: {
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  atkBtn: {
    flex: 1.5,
    backgroundColor: COLORS.amber,
  },
  defBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.sky,
  },
  fleeBtn: {
    flex: 0.9,
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  primaryBtnText: {
    color: '#0d1117',
    fontWeight: '900',
    fontSize: 13,
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 12,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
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
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  skillGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  skillCard: {
    width: '48.5%',
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 9,
    gap: 3,
  },
  skillHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
  },
  skillName: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
    flex: 1,
  },
  skillCost: {
    color: COLORS.skyLight,
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  skillIncant: {
    color: COLORS.amberLight,
    fontSize: 10,
    fontStyle: 'italic',
  },
  skillDesc: {
    color: COLORS.textMuted,
    fontSize: 10,
    lineHeight: 14,
  },
  victoryCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.emerald,
    borderRadius: 16,
    padding: 16,
    gap: 10,
    alignItems: 'center',
  },
  victoryTitle: {
    color: COLORS.emeraldLight,
    fontSize: 20,
    fontWeight: '900',
  },
  victoryRewards: {
    color: COLORS.amberLight,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  lootBox: {
    width: '100%',
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  lootName: {
    fontSize: 13,
    fontWeight: '800',
  },
  lootStats: {
    color: COLORS.text,
    fontSize: 11,
  },
  finishBtn: {
    width: '100%',
    backgroundColor: COLORS.emerald,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  finishBtnText: {
    color: '#0d1117',
    fontSize: 14,
    fontWeight: '900',
  },
  disabled: {
    opacity: 0.42,
  },
});
