import React, { useEffect, useRef, useState } from 'react';
import { Shield, Swords, Sparkles, FlaskConical, Footprints, Flame } from 'lucide-react';
import type { CombatState, PlayerState, SkillDefinition, ZoneId, ZoneOmen } from '../types/game';
import { VOCATIONS, computeDerivedStats } from '../engine/dnd';
import { drawEntitySprite, drawHero } from '../engine/pixelArt';
import { RARITY_META, formatItemStats } from '../engine/loot';

interface BattleSceneProps {
  player: PlayerState;
  combat: CombatState;
  zoneId: ZoneId;
  omen: ZoneOmen;
  compactLandscape?: boolean;
  onBasicAttack: () => void;
  onUseSkill: (skill: SkillDefinition) => void;
  onUseConsumable: (type: 'healthPotion' | 'manaPotion' | 'suddenDeathRune' | 'antidote') => void;
  onDefend: () => void;
  onFlee: () => void;
  onFinishCombat: () => void;
}

const ZONE_ARENA_BG: Record<ZoneId, { sky: string; ground: string; accent: string }> = {
  vila: { sky: '#1f2937', ground: '#4d9242', accent: '#c8a974' },
  bosque: { sky: '#183526', ground: '#397434', accent: '#6cc258' },
  ruinas: { sky: '#162033', ground: '#475569', accent: '#38bdf8' },
  cripta: { sky: '#1a1b2e', ground: '#3c4252', accent: '#6366f1' },
  pantano: { sky: '#172b24', ground: '#334d34', accent: '#34d399' },
  minas: { sky: '#231733', ground: '#3f364b', accent: '#c084fc' },
  santuario: { sky: '#0f273c', ground: '#1e3a5f', accent: '#7dd3fc' },
  fortaleza: { sky: '#2a1215', ground: '#322630', accent: '#ef4444' },
};

export const BattleScene: React.FC<BattleSceneProps> = ({
  player,
  combat,
  zoneId,
  omen,
  compactLandscape = false,
  onBasicAttack,
  onUseSkill,
  onUseConsumable,
  onDefend,
  onFlee,
  onFinishCombat,
}) => {
  const [actionTab, setActionTab] = useState<'skills' | 'bag'>('skills');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const derived = computeDerivedStats(player);
  const voc = VOCATIONS[player.vocation];
  const isPlayerTurn = combat.turn === 'player';

  const latestRef = useRef({ player, combat, zoneId });
  latestRef.current = { player, combat, zoneId };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let frame = 0;

    const render = () => {
      frame++;
      const { player: p, combat: c, zoneId: zId } = latestRef.current;
      const theme = ZONE_ARENA_BG[zId];

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Sky / background gradient bands (authentic GBC 3-band sky)
      ctx.fillStyle = theme.sky;
      ctx.fillRect(0, 0, canvas.width, 134);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, 68, canvas.width, 66);

      // Biome-specific crisp GBC pixel scenery on the horizon
      if (zId === 'bosque' || zId === 'vila') {
        // Distant moon/clouds + outlined forest silhouettes
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(42, 22, 20, 20);
        ctx.fillStyle = '#0d1117';
        for (let tx = 0; tx < 480; tx += 36) {
          ctx.fillRect(tx + 4, 82, 28, 52);
          ctx.fillStyle = '#1b4724';
          ctx.fillRect(tx + 6, 84, 24, 48);
          ctx.fillStyle = '#2d6b34';
          ctx.fillRect(tx + 10, 88, 12, 16);
          ctx.fillStyle = '#0d1117';
        }
      } else if (zId === 'cripta') {
        // Stone arches & flickering pixel wall torches
        const flick = Math.floor(frame / 8) % 2;
        for (let ax = 20; ax < 460; ax += 96) {
          ctx.fillStyle = '#0d1117';
          ctx.fillRect(ax, 30, 24, 104);
          ctx.fillStyle = '#2e3545';
          ctx.fillRect(ax + 3, 33, 18, 98);
          // Torch
          ctx.fillStyle = '#0d1117';
          ctx.fillRect(ax + 44, 52, 12, 24);
          ctx.fillStyle = '#ea580c';
          ctx.fillRect(ax + 46, 54 + flick, 8, 10);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(ax + 48, 56 - flick, 4, 6);
        }
      } else if (zId === 'pantano') {
        // Misty moon + dead swamp silhouettes
        ctx.fillStyle = '#a7f3d0';
        ctx.fillRect(380, 18, 22, 22);
        for (let sx = 12; sx < 470; sx += 72) {
          ctx.fillStyle = '#0d1117';
          ctx.fillRect(sx + 10, 74, 12, 60);
          ctx.fillRect(sx, 86, 32, 6);
          ctx.fillStyle = '#24472c';
          ctx.fillRect(sx + 12, 76, 8, 56);
        }
      } else if (zId === 'ruinas') {
        // Starry sky + broken marble astronomical columns
        ctx.fillStyle = '#e0f2fe';
        for (let sx = 18; sx < 465; sx += 54) {
          ctx.fillRect(sx, 14 + ((sx * 7) % 34), 3, 3);
        }
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(396, 18, 22, 22);
        for (let rx = 24; rx < 450; rx += 108) {
          ctx.fillStyle = '#0d1117';
          ctx.fillRect(rx, 46, 26, 88);
          ctx.fillStyle = '#64748b';
          ctx.fillRect(rx + 3, 49, 20, 82);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(rx + 5, 51, 6, 78);
        }
      } else if (zId === 'minas') {
        // Dwarven glowing amethyst crystal clusters
        const pulse = Math.floor(frame / 14) % 2;
        for (let mx = 14; mx < 460; mx += 76) {
          ctx.fillStyle = '#0d1117';
          ctx.fillRect(mx + 8, 56, 20, 78);
          ctx.fillRect(mx + 24, 76, 14, 58);
          ctx.fillStyle = pulse === 0 ? '#9333ea' : '#a855f7';
          ctx.fillRect(mx + 10, 60, 16, 72);
          ctx.fillStyle = '#e9d5ff';
          ctx.fillRect(mx + 13, 64, 5, 42);
        }
      } else if (zId === 'santuario') {
        // Submerged mirror temple arches & glowing blue rune orbs
        const bob = Math.round(Math.sin(frame * 0.08) * 3);
        for (let ux = 26; ux < 450; ux += 104) {
          ctx.fillStyle = '#0d1117';
          ctx.fillRect(ux, 34, 24, 100);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(ux + 4, 38, 16, 92);
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(ux + 46, 48 + bob, 10, 10);
        }
      } else if (zId === 'fortaleza') {
        // Volcanic jagged peaks & lava glow horizon
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(0, 96, 480, 38);
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(0, 118, 480, 16);
        for (let vx = 0; vx < 480; vx += 80) {
          ctx.fillStyle = '#0d1117';
          ctx.fillRect(vx + 20, 48, 40, 86);
          ctx.fillRect(vx + 30, 32, 20, 18);
          ctx.fillStyle = '#2a1d2e';
          ctx.fillRect(vx + 23, 52, 34, 80);
        }
      }

      // Ground with bold GBC horizon ink line
      ctx.fillStyle = '#0d1117';
      ctx.fillRect(0, 132, canvas.width, 4);
      ctx.fillStyle = theme.ground;
      ctx.fillRect(0, 136, canvas.width, 114);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, 136, canvas.width, 8);

      // Pokémon GBC-style outlined battle pads
      ctx.fillStyle = '#0d1117';
      ctx.fillRect(42, 196, 136, 26);
      ctx.fillRect(304, 138, 140, 26);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(45, 199, 130, 20);
      ctx.fillRect(307, 141, 134, 20);
      ctx.fillStyle = theme.accent;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(50, 202, 120, 14);
      ctx.fillRect(312, 144, 124, 14);
      ctx.globalAlpha = 1;

      // Hero animation offset
      const heroLunge = c.animState === 'player_attack' ? 24 : 0;
      const heroShake = c.animState === 'player_hit' ? (frame % 4 < 2 ? -5 : 5) : 0;
      const heroX = 66 + heroLunge + heroShake;
      const heroY = 122;

      drawHero(ctx, heroX, heroY, 88, p.vocation, 'right', Math.floor(frame / 18) % 2);

      // Shield aura visual
      if (c.playerShieldTurns > 0) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.strokeRect(heroX - 4, heroY + 4, 96, 86);
      }

      // Enemy animation offset
      const enemyLunge = c.animState === 'enemy_attack' ? -24 : 0;
      const enemyShake = c.animState === 'enemy_hit' ? (frame % 4 < 2 ? -6 : 6) : 0;
      const enemySize = c.enemy.tier === 'boss' ? 104 : 92;
      const enemyX = 326 + enemyLunge + enemyShake;
      const enemyY = c.enemy.tier === 'boss' ? 48 : 60;

      if (c.enemy.hp > 0) {
        drawEntitySprite(ctx, c.enemy.spriteKey, enemyX, enemyY, enemySize, frame);
      }

      // Slash / spell flash when attacking
      if (c.animState === 'player_attack') {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
        ctx.fillRect(enemyX + 16, enemyY + 26, 62, 6);
        ctx.fillRect(enemyX + 34, enemyY + 12, 8, 56);
      } else if (c.animState === 'enemy_attack') {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
        ctx.fillRect(heroX + 14, heroY + 28, 58, 6);
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, []);

  const enemyHpPct = Math.max(0, Math.min(100, (combat.enemy.hp / combat.enemy.maxHp) * 100));
  const playerHpPct = Math.max(0, Math.min(100, (player.hp / derived.maxHp) * 100));
  const playerMpPct = Math.max(0, Math.min(100, (player.mp / derived.maxMp) * 100));

  return (
    <div
      className={
        compactLandscape
          ? 'grid grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] gap-2.5 w-full h-full min-h-0'
          : 'flex flex-col gap-3 w-full'
      }
    >
      {/* Arena Header & Canvas */}
      <div
        className={`relative w-full rounded-xl overflow-hidden border border-slate-700 bg-[#0d1118] shadow-xl ${
          compactLandscape ? 'flex flex-col h-full min-h-0' : ''
        }`}
      >
        {/* Top Enemy HUD Bar */}
        <div
          className={`flex items-center justify-between gap-2 bg-[#151a24] border-b border-slate-800 shrink-0 ${
            compactLandscape ? 'px-2.5 py-1.5' : 'px-3.5 py-2.5 gap-3'
          }`}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className={`font-semibold text-slate-100 truncate ${compactLandscape ? 'text-xs' : 'text-sm sm:text-base'}`}>
                {combat.enemy.name}
              </span>
              {combat.isRareEncounter && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 text-amber-300 font-mono text-[10px] font-bold shrink-0">
                  RARO!
                </span>
              )}
              <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                Nv.{combat.enemy.level} · CA {combat.enemy.ac}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5 truncate">
              <span>
                {combat.enemy.tier === 'boss'
                  ? 'Chefe'
                  : combat.enemy.tier === 'elite'
                  ? 'Elite Raro'
                  : combat.enemy.encounterRarity === 'uncommon'
                  ? 'Incomum'
                  : 'Comum'}
              </span>
              <span>·</span>
              <span className="truncate">
                <strong className={combat.enemy.intent === 'special' ? 'text-amber-400' : 'text-slate-200'}>
                  {combat.enemy.intent === 'special' ? combat.enemy.specialName : 'Ataque Físico'}
                </strong>
              </span>
              {combat.enemy.status.burnTurns > 0 && (
                <span className="text-orange-400 font-medium shrink-0">Fogo({combat.enemy.status.burnTurns})</span>
              )}
              {combat.enemy.status.bleedTurns > 0 && (
                <span className="text-rose-400 font-medium shrink-0">Sangue({combat.enemy.status.bleedTurns})</span>
              )}
            </div>
          </div>

          <div className={`${compactLandscape ? 'w-24' : 'w-32 sm:w-44'} shrink-0`}>
            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-0.5">
              <span className="text-rose-400 font-semibold">HP</span>
              <span className="text-slate-200">
                {combat.enemy.hp}/{combat.enemy.maxHp}
              </span>
            </div>
            <div className="h-2 bg-slate-800 rounded-sm overflow-hidden border border-slate-700">
              <div
                className="h-full bg-rose-500 transition-all duration-200"
                style={{ width: `${enemyHpPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Pixel Art Battle Stage */}
        <div
          className={`relative w-full bg-[#10141c] ${
            compactLandscape ? 'flex-1 min-h-0' : 'aspect-[2/1] sm:aspect-[16/7]'
          }`}
        >
          <canvas
            ref={canvasRef}
            width={480}
            height={240}
            className={`w-full h-full block pixelated ${
              combat.animState === 'player_hit' ? 'animate-hit-shake' : ''
            }`}
          />

          {/* Floating Tibia-style damage/heal numbers */}
          {combat.floatingTexts.map((ft) => (
            <div
              key={ft.id}
              className={`pointer-events-none absolute font-mono font-bold text-base sm:text-xl drop-shadow-[0_2px_2px_rgba(0,0,0,0.95)] animate-float-dmg ${
                ft.target === 'enemy' ? 'left-[74%] top-[28%]' : 'left-[26%] top-[44%]'
              } ${
                ft.tone === 'crit'
                  ? 'text-amber-300 text-xl sm:text-2xl'
                  : ft.tone === 'damage'
                  ? 'text-rose-400'
                  : ft.tone === 'heal'
                  ? 'text-emerald-400'
                  : ft.tone === 'mana'
                  ? 'text-sky-400'
                  : ft.tone === 'status'
                  ? 'text-purple-300'
                  : 'text-slate-300'
              }`}
            >
              {ft.text}
            </div>
          ))}

          {/* Round & Omen subtle strip inside top-left */}
          <div className="absolute top-2 left-2.5 px-2 py-1 bg-slate-950/75 border border-slate-800 rounded text-[11px] font-mono tabular-nums text-slate-300">
            Turno {combat.round} · {omen.title} (d20: {omen.roll})
          </div>
        </div>

        {/* Player Combat Bar */}
        <div
          className={`grid bg-[#151a24] border-t border-slate-800 shrink-0 ${
            compactLandscape
              ? 'grid-cols-3 gap-2 px-2.5 py-1.5'
              : 'grid-cols-1 sm:grid-cols-3 gap-2.5 px-3.5 py-2.5'
          }`}
        >
          <div>
            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-0.5">
              <span className="text-rose-400 font-semibold truncate">{compactLandscape ? 'HP' : `HP · ${player.name}`}</span>
              <span>
                {player.hp}/{derived.maxHp}
              </span>
            </div>
            <div className="h-2 bg-slate-800 rounded-sm overflow-hidden border border-slate-700">
              <div
                className="h-full bg-rose-500 transition-all duration-200"
                style={{ width: `${playerHpPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-0.5">
              <span className="text-sky-400 font-semibold">{compactLandscape ? 'MP' : 'MP · Mana'}</span>
              <span>
                {player.mp}/{derived.maxMp}
              </span>
            </div>
            <div className="h-2 bg-slate-800 rounded-sm overflow-hidden border border-slate-700">
              <div
                className="h-full bg-sky-500 transition-all duration-200"
                style={{ width: `${playerMpPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 text-[11px] font-mono tabular-nums">
            <div className="flex items-center gap-1">
              <Flame className={`w-3.5 h-3.5 ${combat.combo >= 3 ? 'text-amber-400' : 'text-slate-500'}`} />
              <span className={combat.combo >= 3 ? 'text-amber-300 font-bold' : 'text-slate-300'}>
                {combat.combo}/3
              </span>
            </div>
            <span className="text-slate-400">
              CA {derived.ac + (combat.playerDefending ? 3 : 0) + (combat.playerShieldTurns > 0 ? 4 : 0)}
            </span>
          </div>
        </div>
      </div>

      {/* Right Column in Landscape / Below Arena in Portrait */}
      <div
        className={
          compactLandscape
            ? 'flex flex-col gap-2 h-full min-h-0 overflow-y-auto pr-0.5'
            : 'flex flex-col gap-3'
        }
      >
        {/* Battle Narrative Feed */}
        <div
          className={`rounded-lg bg-[#161b26] border border-slate-800 text-slate-200 flex items-center justify-between gap-2 shrink-0 ${
            compactLandscape ? 'px-2.5 py-1.5 text-xs min-h-[38px]' : 'px-3.5 py-2.5 text-sm min-h-[48px]'
          }`}
        >
          <span className="leading-snug">{combat.lastActionText}</span>
          {combat.turn === 'enemy' && (
            <span className="text-[11px] font-mono text-amber-400 whitespace-nowrap shrink-0">
              Inimigo...
            </span>
          )}
        </div>

      {/* Victory Summary OR Action Deck */}
      {combat.turn === 'victory' && combat.rewards ? (
        <div className="p-4 rounded-xl bg-[#161c28] border border-amber-500/40 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-amber-300">Vitória em Combate!</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                +{combat.rewards.xp} XP · +{combat.rewards.gold} Ouro
                {combat.rewards.leveledUp && (
                  <span className="text-emerald-400 font-semibold">
                    {' '}· Subiu para o Nível {combat.rewards.newLevel}! (+2 Pontos de Atributo)
                  </span>
                )}
              </p>
            </div>
          </div>

          {combat.rewards.loot ? (
            <div
              className={`p-3 rounded-lg border ${RARITY_META[combat.rewards.loot.rarity].borderClass} ${RARITY_META[combat.rewards.loot.rarity].bgClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`font-semibold text-sm ${RARITY_META[combat.rewards.loot.rarity].colorClass}`}>
                  {combat.rewards.loot.name}
                </span>
                <span className="text-xs font-mono text-slate-400 shrink-0">
                  {RARITY_META[combat.rewards.loot.rarity].label}
                </span>
              </div>
              <div className="text-xs text-slate-300 font-mono mt-1">
                {formatItemStats(combat.rewards.loot.stats).join(' · ') || 'Equipamento básico'}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {combat.rewards.loot.sourceMonster
                  ? `Espólio de ${combat.rewards.loot.sourceMonster} · Adicionado à Mochila.`
                  : 'Adicionado automaticamente à sua Mochila.'}
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-400">O monstro deixou apenas moedas de ouro.</p>
          )}

          <button
            type="button"
            onClick={onFinishCombat}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-bold text-sm transition-all cursor-pointer whitespace-nowrap"
          >
            Continuar Exploração
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Action Deck Mode Tabs + Primary Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!isPlayerTurn}
              onClick={onBasicAttack}
              className="min-h-[52px] px-3 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 active:scale-[0.98] text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer touch-manipulation"
            >
              <Swords className="w-4 h-4 shrink-0" />
              <span className="truncate">Atacar (d20 {derived.atkBonus >= 0 ? `+${derived.atkBonus}` : derived.atkBonus})</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!isPlayerTurn}
                onClick={onDefend}
                className="min-h-[52px] px-2.5 py-2 rounded-xl bg-[#1c2331] hover:bg-[#252e40] disabled:opacity-45 border border-slate-700 text-slate-100 font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
              >
                <Shield className="w-4 h-4 text-sky-400 shrink-0" />
                <span>Defender</span>
              </button>

              <button
                type="button"
                disabled={!isPlayerTurn}
                onClick={onFlee}
                className="min-h-[52px] px-2.5 py-2 rounded-xl bg-[#1c2331] hover:bg-[#252e40] disabled:opacity-45 border border-slate-700 text-slate-200 font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
              >
                <Footprints className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Fugir</span>
              </button>
            </div>
          </div>

          {/* Segmented Toggle: Magias/Habilidades vs Poções/Runas */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#141822] rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setActionTab('skills')}
              className={`min-h-[40px] rounded-md text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation ${
                actionTab === 'skills'
                  ? 'bg-[#232b3b] text-amber-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Magias ({voc.name})</span>
            </button>
            <button
              type="button"
              onClick={() => setActionTab('bag')}
              className={`min-h-[40px] rounded-md text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation ${
                actionTab === 'bag'
                  ? 'bg-[#232b3b] text-emerald-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FlaskConical className="w-4 h-4 shrink-0" />
              <span>Poções e Runas</span>
            </button>
          </div>

          {actionTab === 'skills' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {voc.skills.map((skill) => {
                const cd = combat.cooldowns[skill.id] ?? 0;
                const lacksMp = player.mp < skill.mpCost;
                const lacksCombo = (skill.comboRequired ?? 0) > combat.combo;
                const disabled = !isPlayerTurn || cd > 0 || lacksMp || lacksCombo;

                return (
                  <button
                    key={skill.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onUseSkill(skill)}
                    className={`min-h-[58px] px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer touch-manipulation ${
                      disabled
                        ? 'bg-[#141821] border-slate-800/80 opacity-50 cursor-not-allowed'
                        : skill.comboRequired
                        ? 'bg-amber-950/40 border-amber-500/60 hover:bg-amber-900/40'
                        : 'bg-[#1a202d] border-slate-700/80 hover:border-amber-400/60 hover:bg-[#222a3a]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-slate-100 truncate">
                        {skill.name}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-sky-400 shrink-0">
                        {cd > 0 ? `Recarga ${cd}t` : `${skill.mpCost} MP`}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 mt-0.5">
                      <span className="truncate">{skill.tibiaIncantation}</span>
                      {skill.comboRequired && (
                        <span className="text-amber-400 font-mono shrink-0">
                          Combo {combat.combo}/{skill.comboRequired}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!isPlayerTurn || player.consumables.healthPotion <= 0}
                onClick={() => onUseConsumable('healthPotion')}
                className="min-h-[56px] px-3 py-2 rounded-xl bg-[#1a202d] hover:bg-[#222a3a] disabled:opacity-45 border border-slate-700 text-left transition-colors cursor-pointer touch-manipulation"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-rose-300">Poção de Vida</span>
                  <span className="text-xs font-mono text-slate-300">×{player.consumables.healthPotion}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">Recupera 35% + 18 HP</p>
              </button>

              <button
                type="button"
                disabled={!isPlayerTurn || player.consumables.manaPotion <= 0}
                onClick={() => onUseConsumable('manaPotion')}
                className="min-h-[56px] px-3 py-2 rounded-xl bg-[#1a202d] hover:bg-[#222a3a] disabled:opacity-45 border border-slate-700 text-left transition-colors cursor-pointer touch-manipulation"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-sky-300">Poção de Mana</span>
                  <span className="text-xs font-mono text-slate-300">×{player.consumables.manaPotion}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">Recupera 45% + 14 MP</p>
              </button>

              <button
                type="button"
                disabled={!isPlayerTurn || player.consumables.suddenDeathRune <= 0}
                onClick={() => onUseConsumable('suddenDeathRune')}
                className="min-h-[56px] px-3 py-2 rounded-xl bg-[#1a202d] hover:bg-[#222a3a] disabled:opacity-45 border border-slate-700 text-left transition-colors cursor-pointer touch-manipulation"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-violet-300">Runa SD</span>
                  <span className="text-xs font-mono text-slate-300">×{player.consumables.suddenDeathRune}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">3d10 + Nível dano garantido</p>
              </button>

              <button
                type="button"
                disabled={!isPlayerTurn || player.consumables.antidote <= 0}
                onClick={() => onUseConsumable('antidote')}
                className="min-h-[56px] px-3 py-2 rounded-xl bg-[#1a202d] hover:bg-[#222a3a] disabled:opacity-45 border border-slate-700 text-left transition-colors cursor-pointer touch-manipulation"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-emerald-300">Antídoto</span>
                  <span className="text-xs font-mono text-slate-300">×{player.consumables.antidote}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">Remove veneno + 12 HP</p>
              </button>
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
};
