import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type {
  CombatState,
  MaterialId,
  PlayerState,
  SkillDefinition,
  ZoneOmen,
} from '../../../src/types/game';
import { VOCATIONS, computeDerivedStats } from '../../../src/engine/dnd';
import { ELEMENT_META, MATERIALS } from '../../../src/engine/crafting';
import { formatItemStats } from '../../../src/engine/loot';
import { EntityPixelSprite, HeroPixelSprite } from './PixelCanvas';
import { COLORS, RARITY_COLORS } from '../theme';

export type CombatMenuMode = 'root' | 'skills' | 'items';

export const COMBAT_CONSUMABLES = [
  { key: 'healthPotion', label: 'Poção Vida', sub: '+35% HP +18' },
  { key: 'manaPotion', label: 'Poção Mana', sub: '+45% MP +14' },
  { key: 'suddenDeathRune', label: 'Runa SD', sub: '3d10+2×Nv' },
  { key: 'antidote', label: 'Antídoto', sub: 'Cura veneno' },
] as const;

export type CombatConsumableKey = (typeof COMBAT_CONSUMABLES)[number]['key'];

interface BattleSceneNativeProps {
  player: PlayerState;
  combat: CombatState;
  omen: ZoneOmen;
  menuMode: CombatMenuMode;
  cursorIndex: number;
  compactLandscape?: boolean;
  onSelectSkill: (skill: SkillDefinition, index: number) => void;
  onSelectConsumable: (key: CombatConsumableKey, index: number) => void;
  onFinishCombat: () => void;
}

export const BattleSceneNative: React.FC<BattleSceneNativeProps> = ({
  player,
  combat,
  omen,
  menuMode,
  cursorIndex,
  compactLandscape = false,
  onSelectSkill,
  onSelectConsumable,
  onFinishCombat,
}) => {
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

  const spriteSize = compactLandscape ? 46 : 60;

  return (
    <View style={[styles.arenaShell, compactLandscape && styles.arenaShellLandscape]}>
      {/* Arena Header */}
      <View style={styles.arenaTop}>
        <View style={styles.roundBadge}>
          <Text style={styles.roundText}>
            R{combat.round} · Combo {combat.combo}/3
          </Text>
        </View>
        {combat.isRareEncounter && (
          <View style={styles.rareBadge}>
            <Text style={styles.rareText}>★ RARO</Text>
          </View>
        )}
        <Text style={styles.turnIndicator}>
          {combat.turn === 'victory'
            ? 'VITÓRIA!'
            : isPlayerTurn
            ? 'SEU TURNO'
            : 'TURNO INIMIGO...'}
        </Text>
      </View>

      {/* Combatants Stage */}
      <View style={[styles.stageRow, compactLandscape && styles.stageRowCompact]}>
        {/* Player Side */}
        <View style={[styles.combatantBox, compactLandscape && styles.combatantBoxCompact]}>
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
              numberOfLines={1}
            >
              {latestPlayerFloat.text}
            </Text>
          )}
          <HeroPixelSprite
            vocation={player.vocation}
            facing="right"
            walkStep={combat.animState === 'player_attack' ? 1 : 0}
            size={spriteSize}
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
            <Text style={styles.statusMini} numberOfLines={1}>
              {combat.playerShieldTurns > 0 ? `Escudo(${combat.playerShieldTurns}) ` : ''}
              {combat.playerPoisonTurns > 0 ? `Veneno(${combat.playerPoisonTurns})` : ''}
            </Text>
          )}
        </View>

        <View style={styles.vsCol}>
          <Text style={styles.vsText}>VS</Text>
          <Text style={styles.omenSmall}>d20 {omen.roll}</Text>
        </View>

        {/* Enemy Side */}
        <View style={[styles.combatantBox, compactLandscape && styles.combatantBoxCompact]}>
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
              numberOfLines={1}
            >
              {latestEnemyFloat.text}
            </Text>
          )}
          <EntityPixelSprite spriteKey={enemy.spriteKey} size={spriteSize + 4} frame={0} />
          <Text style={styles.nameText} numberOfLines={1}>
            {enemy.name}
          </Text>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${enemyHpPct}%`, backgroundColor: '#ef4444' }]} />
          </View>
          <Text style={styles.barLabel}>
            HP {enemy.hp}/{enemy.maxHp} · CA {enemy.ac}
          </Text>
          <Text style={styles.intentText} numberOfLines={1}>
            {enemy.intent === 'special' ? `⚡ ${enemy.specialName}` : '⚔ Ataque'}
            {enemy.enrageName && enemy.hp <= enemy.maxHp * 0.5 ? ' · 🔥 FÚRIA!' : ''}
          </Text>
          {(enemy.weakness || enemy.resistance) && (
            <Text style={styles.statusMini} numberOfLines={1}>
              {enemy.weakness ? `Fraco: ${ELEMENT_META[enemy.weakness].label} ` : ''}
              {enemy.resistance ? `Res: ${ELEMENT_META[enemy.resistance].label}` : ''}
            </Text>
          )}
          {(enemy.status.burnTurns > 0 ||
            enemy.status.bleedTurns > 0 ||
            enemy.status.poisonTurns > 0) && (
            <Text style={styles.statusMini} numberOfLines={1}>
              {enemy.status.burnTurns > 0 ? `Fogo(${enemy.status.burnTurns}) ` : ''}
              {enemy.status.bleedTurns > 0 ? `Sangue(${enemy.status.bleedTurns}) ` : ''}
              {enemy.status.poisonTurns > 0 ? `Veneno(${enemy.status.poisonTurns})` : ''}
            </Text>
          )}
        </View>
      </View>

      {/* Battle Narrative Box */}
      <View style={styles.logBox}>
        <Text style={styles.logText} numberOfLines={2}>
          {combat.lastActionText}
        </Text>
      </View>

      {/* Victory Panel OR Gamepad-Controlled Command / Cursor Submenu */}
      {combat.turn === 'victory' && combat.rewards ? (
        <Pressable onPress={onFinishCombat} style={styles.victoryCard}>
          <Text style={styles.victoryRewards}>
            +{combat.rewards.xp} XP · +{combat.rewards.gold} gp
            {combat.rewards.leveledUp ? ` · NÍVEL ${combat.rewards.newLevel}!` : ''}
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
                numberOfLines={1}
              >
                {combat.rewards.loot.name} ({RARITY_COLORS[combat.rewards.loot.rarity].label})
              </Text>
              <Text style={styles.lootStats} numberOfLines={1}>
                {formatItemStats(combat.rewards.loot.stats).join(' · ')}
              </Text>
            </View>
          )}
          {combat.rewards.materials && Object.keys(combat.rewards.materials).length > 0 && (
            <Text style={[styles.lootStats, { color: COLORS.amberLight }]} numberOfLines={2}>
              Materiais:{' '}
              {(Object.entries(combat.rewards.materials) as [MaterialId, number][])
                .map(([mId, qty]) => `+${qty} ${MATERIALS[mId].shortName}`)
                .join(' · ')}
            </Text>
          )}
          <Text style={styles.gamepadPrompt}>Aperte [A] no controle para continuar</Text>
        </Pressable>
      ) : menuMode === 'skills' ? (
        <View style={styles.submenuBox}>
          <View style={styles.submenuHeader}>
            <Text style={styles.submenuTitle}>✨ MAGIAS · {voc.name.toUpperCase()}</Text>
            <Text style={styles.submenuHint}>[Analógico] Mover · [A] Usar · [B] Voltar</Text>
          </View>
          <View style={styles.grid2x2}>
            {voc.skills.map((sk, idx) => {
              const cd = combat.cooldowns[sk.id] ?? 0;
              const noMp = player.mp < sk.mpCost;
              const noCombo = Boolean(sk.comboRequired && combat.combo < sk.comboRequired);
              const unavailable = !isPlayerTurn || cd > 0 || noMp || noCombo;
              const selected = idx === cursorIndex;
              return (
                <Pressable
                  key={sk.id}
                  onPress={() => onSelectSkill(sk, idx)}
                  style={[
                    styles.gridCard,
                    selected && styles.gridCardSelected,
                    unavailable && styles.disabledCard,
                  ]}
                >
                  <View style={styles.skillHeader}>
                    <Text
                      style={[styles.skillName, selected && styles.skillNameSelected]}
                      numberOfLines={1}
                    >
                      {selected ? '▸ ' : ''}
                      {sk.name}
                    </Text>
                    <Text style={styles.skillCost}>{sk.mpCost}MP</Text>
                  </View>
                  <Text style={styles.skillSub} numberOfLines={1}>
                    {cd > 0
                      ? `Recarga ${cd}t`
                      : noCombo
                      ? `Combo ${sk.comboRequired}/3`
                      : noMp
                      ? 'Sem MP'
                      : sk.tibiaIncantation}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : menuMode === 'items' ? (
        <View style={styles.submenuBox}>
          <View style={styles.submenuHeader}>
            <Text style={styles.submenuTitle}>🧪 POÇÕES & RUNAS</Text>
            <Text style={styles.submenuHint}>[Analógico] Mover · [A] Usar · [B] Voltar</Text>
          </View>
          <View style={styles.grid2x2}>
            {COMBAT_CONSUMABLES.map((item, idx) => {
              const qty = player.consumables[item.key];
              const unavailable = !isPlayerTurn || qty <= 0;
              const selected = idx === cursorIndex;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => onSelectConsumable(item.key, idx)}
                  style={[
                    styles.gridCard,
                    selected && styles.gridCardSelected,
                    unavailable && styles.disabledCard,
                  ]}
                >
                  <View style={styles.skillHeader}>
                    <Text
                      style={[styles.skillName, selected && styles.skillNameSelected]}
                      numberOfLines={1}
                    >
                      {selected ? '▸ ' : ''}
                      {item.label}
                    </Text>
                    <Text style={styles.skillCost}>x{qty}</Text>
                  </View>
                  <Text style={styles.skillSub} numberOfLines={1}>
                    {item.sub}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        /* Root Combat HUD Legend — all actions executed via Gamepad */
        <View style={styles.legendCard}>
          <View style={styles.legendRow}>
            <Text style={[styles.legendItem, { color: COLORS.amberLight }]}>[A] ⚔ Atacar (+3MP)</Text>
            <Text style={[styles.legendItem, { color: COLORS.skyLight }]}>[X] ✨ Magias</Text>
          </View>
          <View style={styles.legendRow}>
            <Text style={[styles.legendItem, { color: COLORS.violetLight }]}>[Y] 🛡 Defender (+4CA)</Text>
            <Text style={[styles.legendItem, { color: COLORS.roseLight }]}>[B] 🧪 Itens</Text>
          </View>
          <Text style={styles.legendFooter}>
            [SELECT] 🏃 Fugir · Use os botões do controle abaixo
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  arenaShell: {
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 9,
    gap: 7,
  },
  arenaShellLandscape: {
    flex: 1,
    padding: 7,
    gap: 5,
    justifyContent: 'space-between',
  },
  arenaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  roundBadge: {
    backgroundColor: COLORS.surfaceAlt,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  roundText: {
    color: COLORS.amberLight,
    fontSize: 10,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  rareBadge: {
    backgroundColor: COLORS.violetBg,
    borderWidth: 1,
    borderColor: COLORS.violet,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  rareText: {
    color: COLORS.violetLight,
    fontSize: 9,
    fontWeight: '800',
  },
  turnIndicator: {
    color: COLORS.emeraldLight,
    fontSize: 10,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  stageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  stageRowCompact: {
    gap: 4,
  },
  combatantBox: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 7,
    gap: 3,
  },
  combatantBoxCompact: {
    padding: 5,
    gap: 2,
  },
  vsCol: {
    alignItems: 'center',
    gap: 2,
  },
  vsText: {
    color: COLORS.amber,
    fontWeight: '900',
    fontSize: 12,
  },
  omenSmall: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontFamily: 'monospace',
  },
  floatTag: {
    fontSize: 11,
    fontWeight: '900',
    fontFamily: 'monospace',
  },
  nameText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '800',
  },
  barTrack: {
    width: '100%',
    height: 6,
    backgroundColor: '#1e293b',
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
  },
  barLabel: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontFamily: 'monospace',
  },
  intentText: {
    color: COLORS.amberLight,
    fontSize: 9.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  statusMini: {
    color: COLORS.emeraldLight,
    fontSize: 8.5,
    fontWeight: '700',
  },
  logBox: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  logText: {
    color: COLORS.text,
    fontSize: 11,
    lineHeight: 15,
  },
  legendCard: {
    backgroundColor: COLORS.bg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 4,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  legendItem: {
    fontSize: 10.5,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  legendFooter: {
    color: COLORS.textDim,
    fontSize: 9.5,
    textAlign: 'center',
    marginTop: 1,
  },
  submenuBox: {
    backgroundColor: COLORS.bg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.amber,
    padding: 7,
    gap: 6,
  },
  submenuHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  submenuTitle: {
    color: COLORS.amberLight,
    fontSize: 10,
    fontWeight: '800',
  },
  submenuHint: {
    color: COLORS.textDim,
    fontSize: 8.5,
    fontFamily: 'monospace',
  },
  grid2x2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  gridCard: {
    width: '48.6%',
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 5,
    gap: 2,
  },
  gridCardSelected: {
    borderColor: COLORS.amberLight,
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
  },
  disabledCard: {
    opacity: 0.45,
  },
  skillHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
  },
  skillName: {
    color: COLORS.text,
    fontSize: 10.5,
    fontWeight: '800',
    flex: 1,
  },
  skillNameSelected: {
    color: '#fef08a',
  },
  skillCost: {
    color: COLORS.skyLight,
    fontSize: 9.5,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  skillSub: {
    color: COLORS.textMuted,
    fontSize: 9,
  },
  victoryCard: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1.5,
    borderColor: COLORS.emerald,
    borderRadius: 10,
    padding: 9,
    gap: 6,
    alignItems: 'center',
  },
  victoryRewards: {
    color: COLORS.amberLight,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  lootBox: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 2,
  },
  lootName: {
    fontSize: 11,
    fontWeight: '800',
  },
  lootStats: {
    color: COLORS.text,
    fontSize: 10,
  },
  gamepadPrompt: {
    color: COLORS.emeraldLight,
    fontSize: 11,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
});
