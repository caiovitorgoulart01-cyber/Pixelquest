import React, { useEffect, useRef } from 'react';
import { Flame } from 'lucide-react';
import type { CombatState, PlayerState, SkillDefinition, ZoneId, ZoneOmen } from '../types/game';
import { VOCATIONS, computeDerivedStats } from '../engine/dnd';
import { drawEntitySprite, drawHero } from '../engine/pixelArt';
import { RARITY_META, formatItemStats } from '../engine/loot';
import { ELEMENT_META, MATERIALS } from '../engine/crafting';
import type { MaterialId } from '../types/game';

export type CombatMenuMode = 'root' | 'skills' | 'items';
export type CombatConsumableKey = 'healthPotion' | 'manaPotion' | 'suddenDeathRune' | 'antidote';

export const COMBAT_CONSUMABLES: {
  key: CombatConsumableKey;
  label: string;
  desc: string;
  colorClass: string;
}[] = [
  { key: 'healthPotion', label: 'Poção Vida', desc: '+35%+18 HP', colorClass: 'text-rose-300' },
  { key: 'manaPotion', label: 'Poção Mana', desc: '+45%+14 MP', colorClass: 'text-sky-300' },
  { key: 'suddenDeathRune', label: 'Runa SD', desc: '3d10+Nv dano', colorClass: 'text-violet-300' },
  { key: 'antidote', label: 'Antídoto', desc: 'Cura veneno', colorClass: 'text-emerald-300' },
];

interface BattleSceneProps {
  player: PlayerState;
  combat: CombatState;
  zoneId: ZoneId;
  omen: ZoneOmen;
  compactLandscape?: boolean;
  menuMode: CombatMenuMode;
  cursorIndex: number;
  onSelectSkillDirect?: (skill: SkillDefinition, index: number) => void;
  onSelectConsumableDirect?: (type: CombatConsumableKey, index: number) => void;
  onFinishCombat: () => void;
}

const ZONE_ARENA_BG: Record<ZoneId, { sky: string; ground: string; accent: string }> = {
  vila: { sky: '#1f2937', ground: '#4d9242', accent: '#c8a974' },
  casa_templo: { sky: '#1e293b', ground: '#3a7587', accent: '#fde047' },
  casa_forja: { sky: '#271c19', ground: '#475569', accent: '#f97316' },
  casa_taverna: { sky: '#291f14', ground: '#784822', accent: '#facc15' },
  casa_arquivo: { sky: '#162033', ground: '#5c3820', accent: '#38bdf8' },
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
  menuMode,
  cursorIndex,
  onSelectSkillDirect,
  onSelectConsumableDirect,
  onFinishCombat,
}) => {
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
        const flick = Math.floor(frame / 8) % 2;
        for (let ax = 20; ax < 460; ax += 96) {
          ctx.fillStyle = '#0d1117';
          ctx.fillRect(ax, 30, 24, 104);
          ctx.fillStyle = '#2e3545';
          ctx.fillRect(ax + 3, 33, 18, 98);
          ctx.fillStyle = '#0d1117';
          ctx.fillRect(ax + 44, 52, 12, 24);
          ctx.fillStyle = '#ea580c';
          ctx.fillRect(ax + 46, 54 + flick, 8, 10);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(ax + 48, 56 - flick, 4, 6);
        }
      } else if (zId === 'pantano') {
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
      className={`flex flex-col w-full min-h-0 ${
        compactLandscape ? 'h-full gap-1.5' : 'gap-2.5'
      }`}
    >
      {/* Arena Header + Canvas + Player Vitals */}
      <div
        className={`relative w-full rounded-xl overflow-hidden border border-slate-700 bg-[#0d1118] shadow-xl flex flex-col ${
          compactLandscape ? 'flex-1 min-h-0' : ''
        }`}
      >
        {/* Top Enemy HUD Bar */}
        <div
          className={`flex items-center justify-between gap-2 bg-[#151a24] border-b border-slate-800 shrink-0 ${
            compactLandscape ? 'px-2.5 py-1' : 'px-3 py-2'
          }`}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className={`font-semibold text-slate-100 truncate ${
                  compactLandscape ? 'text-xs' : 'text-sm'
                }`}
              >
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
              {combat.enemy.enrageName && combat.enemy.hp > 0 && combat.enemy.hp <= combat.enemy.maxHp * 0.5 && (
                <span className="px-1.5 py-0.5 rounded bg-rose-500/25 border border-rose-400 text-rose-200 font-mono text-[9px] font-bold shrink-0 animate-pulse">
                  FÚRIA!
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400 mt-0.5">
              <span className="truncate">
                Intenção:{' '}
                <strong
                  className={combat.enemy.intent === 'special' ? 'text-amber-400' : 'text-slate-200'}
                >
                  {combat.enemy.intent === 'special' ? combat.enemy.specialName : 'Ataque Físico'}
                </strong>
              </span>
              {combat.enemy.weakness && (
                <span
                  className="font-mono font-semibold shrink-0"
                  style={{ color: ELEMENT_META[combat.enemy.weakness].color }}
                >
                  Fraco:{ELEMENT_META[combat.enemy.weakness].label}
                </span>
              )}
              {combat.enemy.resistance && (
                <span className="font-mono text-slate-400 shrink-0">
                  Res:{ELEMENT_META[combat.enemy.resistance].label}
                </span>
              )}
              {combat.enemy.status.burnTurns > 0 && (
                <span className="text-orange-400 font-medium shrink-0">
                  Fogo({combat.enemy.status.burnTurns})
                </span>
              )}
              {combat.enemy.status.bleedTurns > 0 && (
                <span className="text-rose-400 font-medium shrink-0">
                  Sangue({combat.enemy.status.bleedTurns})
                </span>
              )}
              {combat.enemy.status.poisonTurns > 0 && (
                <span className="text-emerald-400 font-medium shrink-0">
                  Veneno({combat.enemy.status.poisonTurns})
                </span>
              )}
            </div>
          </div>

          <div className={`${compactLandscape ? 'w-24' : 'w-32 sm:w-40'} shrink-0`}>
            <div className="flex justify-between text-[10px] font-mono tabular-nums mb-0.5">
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
            compactLandscape ? 'flex-1 min-h-0' : 'aspect-[16/7]'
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
                ft.target === 'enemy' ? 'left-[74%] top-[26%]' : 'left-[26%] top-[44%]'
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

          {/* Round & Omen strip */}
          <div className="absolute top-1.5 left-2 px-2 py-0.5 bg-slate-950/75 border border-slate-800 rounded text-[10px] font-mono tabular-nums text-slate-300">
            T{combat.round} · {omen.title} (d20:{omen.roll})
          </div>
        </div>

        {/* Player Combat Bar */}
        <div
          className={`grid grid-cols-3 gap-2 bg-[#151a24] border-t border-slate-800 shrink-0 ${
            compactLandscape ? 'px-2.5 py-1' : 'px-3 py-2'
          }`}
        >
          <div>
            <div className="flex justify-between text-[10px] font-mono tabular-nums mb-0.5">
              <span className="text-rose-400 font-semibold truncate">HP</span>
              <span>
                {player.hp}/{derived.maxHp}
              </span>
            </div>
            <div className="h-1.5 bg-slate-800 rounded-sm overflow-hidden border border-slate-700">
              <div
                className="h-full bg-rose-500 transition-all duration-200"
                style={{ width: `${playerHpPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[10px] font-mono tabular-nums mb-0.5">
              <span className="text-sky-400 font-semibold">MP</span>
              <span>
                {player.mp}/{derived.maxMp}
              </span>
            </div>
            <div className="h-1.5 bg-slate-800 rounded-sm overflow-hidden border border-slate-700">
              <div
                className="h-full bg-sky-500 transition-all duration-200"
                style={{ width: `${playerMpPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 text-[10px] font-mono tabular-nums">
            <div className="flex items-center gap-1">
              <Flame
                className={`w-3.5 h-3.5 ${combat.combo >= 3 ? 'text-amber-400' : 'text-slate-500'}`}
              />
              <span className={combat.combo >= 3 ? 'text-amber-300 font-bold' : 'text-slate-300'}>
                {combat.combo}/3
              </span>
            </div>
            <span className="text-slate-400">
              CA{' '}
              {derived.ac +
                (combat.playerDefending ? 3 : 0) +
                (combat.playerShieldTurns > 0 ? 4 : 0)}
            </span>
          </div>
        </div>
      </div>

      {/* Battle Narrative Feed */}
      <div
        className={`rounded-lg bg-[#161b26] border border-slate-800 text-slate-200 flex items-center justify-between gap-2 shrink-0 ${
          compactLandscape ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-2 text-xs sm:text-sm'
        }`}
      >
        <span className="leading-snug truncate">{combat.lastActionText}</span>
        {combat.turn === 'enemy' && (
          <span className="text-[11px] font-mono text-amber-400 whitespace-nowrap shrink-0">
            Inimigo...
          </span>
        )}
      </div>

      {/* Gamepad-Driven Combat Panel: Victory / Root Legend / 2x2 Skills / 2x2 Items */}
      {combat.turn === 'victory' && combat.rewards ? (
        <div
          className={`rounded-xl bg-[#161c28] border border-amber-500/50 shrink-0 ${
            compactLandscape ? 'p-2 space-y-1' : 'p-3 space-y-2'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-amber-300">
                Vitória! +{combat.rewards.xp} XP · +{combat.rewards.gold} gp
                {combat.rewards.leveledUp && (
                  <span className="text-emerald-400"> · Nv.{combat.rewards.newLevel}!</span>
                )}
              </div>
              {combat.rewards.loot && (
                <div className="text-[11px] text-slate-300 truncate mt-0.5">
                  <span className={RARITY_META[combat.rewards.loot.rarity].colorClass}>
                    {combat.rewards.loot.name}
                  </span>{' '}
                  <span className="font-mono text-slate-400">
                    ({formatItemStats(combat.rewards.loot.stats).join(' · ') || 'Equipamento'})
                  </span>
                </div>
              )}
              {combat.rewards.materials && Object.keys(combat.rewards.materials).length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {(Object.entries(combat.rewards.materials) as [MaterialId, number][]).map(
                    ([matId, qty]) =>
                      qty > 0 ? (
                        <span
                          key={matId}
                          className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-mono"
                          style={{ color: MATERIALS[matId].color }}
                        >
                          +{qty} {MATERIALS[matId].shortName}
                        </span>
                      ) : null
                  )}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onFinishCombat}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-mono font-bold text-xs shrink-0 cursor-pointer"
            >
              [A] Continuar
            </button>
          </div>
        </div>
      ) : menuMode === 'skills' ? (
        <div className="rounded-xl bg-[#141a26] border border-sky-500/40 p-2 shrink-0 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-sky-300 px-0.5">
            <span>MAGIAS ({voc.name}) — Analógico seleciona</span>
            <span className="text-amber-300">[A] Usar · [B] Voltar</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {voc.skills.slice(0, 4).map((skill, idx) => {
              const cd = combat.cooldowns[skill.id] ?? 0;
              const lacksMp = player.mp < skill.mpCost;
              const lacksCombo = (skill.comboRequired ?? 0) > combat.combo;
              const disabled = !isPlayerTurn || cd > 0 || lacksMp || lacksCombo;
              const selected = cursorIndex === idx;

              return (
                <button
                  key={skill.id}
                  type="button"
                  onClick={() => onSelectSkillDirect?.(skill, idx)}
                  className={`px-2.5 py-1.5 rounded-lg border text-left transition-all cursor-pointer ${
                    selected
                      ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.28)]'
                      : 'bg-[#1a202d] border-slate-700/80'
                  } ${disabled ? 'opacity-50' : ''}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-xs text-slate-100 truncate">
                      {selected ? '▸ ' : ''}
                      {skill.name}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-sky-400 shrink-0">
                      {cd > 0 ? `CD ${cd}t` : `${skill.mpCost}MP`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 truncate mt-0.5">
                    <span className="truncate">{skill.tibiaIncantation}</span>
                    {skill.comboRequired && (
                      <span className="text-amber-400 font-mono shrink-0">
                        {combat.combo}/{skill.comboRequired}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : menuMode === 'items' ? (
        <div className="rounded-xl bg-[#141a26] border border-rose-500/40 p-2 shrink-0 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-rose-300 px-0.5">
            <span>ITENS — Analógico seleciona</span>
            <span className="text-amber-300">[A] Usar · [B] Voltar</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {COMBAT_CONSUMABLES.map((item, idx) => {
              const count = player.consumables[item.key];
              const disabled = !isPlayerTurn || count <= 0;
              const selected = cursorIndex === idx;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelectConsumableDirect?.(item.key, idx)}
                  className={`px-2.5 py-1.5 rounded-lg border text-left transition-all cursor-pointer ${
                    selected
                      ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.28)]'
                      : 'bg-[#1a202d] border-slate-700/80'
                  } ${disabled ? 'opacity-45' : ''}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className={`font-semibold text-xs truncate ${item.colorClass}`}>
                      {selected ? '▸ ' : ''}
                      {item.label}
                    </span>
                    <span className="text-[10px] font-mono text-slate-200 shrink-0">×{count}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 truncate mt-0.5">{item.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          className={`rounded-xl bg-[#141a26] border border-slate-700/80 shrink-0 font-mono text-[11px] text-slate-200 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 ${
            compactLandscape ? 'px-2.5 py-1.5' : 'px-3 py-2.5'
          }`}
        >
          <span>
            <strong className="text-amber-400">[A]</strong> ⚔ Atacar (d20
            {derived.atkBonus >= 0 ? `+${derived.atkBonus}` : derived.atkBonus})
          </span>
          <span>
            <strong className="text-sky-400">[X]</strong> ✨ Magias
          </span>
          <span>
            <strong className="text-violet-400">[Y]</strong> 🛡 Defender
          </span>
          <span>
            <strong className="text-rose-400">[B]</strong> 🧪 Itens
          </span>
          <span>
            <strong className="text-slate-300">[SELECT]</strong> 🏃 Fugir
          </span>
        </div>
      )}
    </div>
  );
};
