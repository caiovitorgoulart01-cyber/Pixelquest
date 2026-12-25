import React, { useEffect, useRef } from 'react';
import type { Direction, PlayerState, ZoneDefinition, ZonePortal } from '../types/game';
import { drawEntitySprite, drawHero, drawTile } from '../engine/pixelArt';
import { BLOCKING_TILES } from '../engine/world';
import { countFragments } from '../engine/story';

interface WorldCanvasProps {
  zone: ZoneDefinition;
  player: PlayerState;
  walkStep: number;
  fitHeight?: boolean;
  onTileTap: (tx: number, ty: number) => void;
}

const TILE_SIZE = 32;
const VIEW_TILES_W = 18;
const VIEW_TILES_H = 12;
const CANVAS_W = VIEW_TILES_W * TILE_SIZE; // 576
const CANVAS_H = VIEW_TILES_H * TILE_SIZE; // 384

function isPortalLockedForPlayer(portal: ZonePortal, player: PlayerState): boolean {
  if (portal.requiredFlag && !player.story.flags.includes(portal.requiredFlag)) {
    return true;
  }
  if (portal.requiredFragments && countFragments(player.story) < portal.requiredFragments) {
    return true;
  }
  if (portal.requiredClues && player.story.clues.length < portal.requiredClues) {
    return true;
  }
  return false;
}

export const WorldCanvas: React.FC<WorldCanvasProps> = ({
  zone,
  player,
  walkStep,
  fitHeight = false,
  onTileTap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ zone, player, walkStep });
  stateRef.current = { zone, player, walkStep };

  const visualPosRef = useRef({ x: player.x, y: player.y, zoneId: zone.id });
  const cameraRef = useRef({ camX: 0, camY: 0 });

  useEffect(() => {
    if (visualPosRef.current.zoneId !== zone.id) {
      visualPosRef.current = { x: player.x, y: player.y, zoneId: zone.id };
    }
  }, [zone.id, player.x, player.y]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let frame = 0;

    const render = () => {
      frame++;
      const { zone: z, player: p, walkStep: step } = stateRef.current;

      const vp = visualPosRef.current;
      const dx = p.x - vp.x;
      const dy = p.y - vp.y;
      if (Math.abs(dx) > 2.5 || Math.abs(dy) > 2.5) {
        vp.x = p.x;
        vp.y = p.y;
      } else {
        vp.x += dx * 0.3;
        vp.y += dy * 0.3;
        if (Math.abs(dx) < 0.02) vp.x = p.x;
        if (Math.abs(dy) < 0.02) vp.y = p.y;
      }

      // Smooth scrolling camera centered on hero, clamped to map bounds
      const maxCamX = Math.max(0, z.width - VIEW_TILES_W);
      const maxCamY = Math.max(0, z.height - VIEW_TILES_H);
      const camX = Math.max(0, Math.min(maxCamX, vp.x - (VIEW_TILES_W - 1) / 2));
      const camY = Math.max(0, Math.min(maxCamY, vp.y - (VIEW_TILES_H - 1) / 2));
      cameraRef.current = { camX, camY };

      const offsetPxX = Math.round(camX * TILE_SIZE);
      const offsetPxY = Math.round(camY * TILE_SIZE);

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      ctx.save();
      ctx.translate(-offsetPxX, -offsetPxY);

      // 1. Draw visible GBC tiles only (fast + crisp)
      const startX = Math.max(0, Math.floor(camX) - 1);
      const endX = Math.min(z.width - 1, Math.ceil(camX + VIEW_TILES_W) + 1);
      const startY = Math.max(0, Math.floor(camY) - 1);
      const endY = Math.min(z.height - 1, Math.ceil(camY + VIEW_TILES_H) + 1);

      const lightSources: { x: number; y: number; color: string; radius: number }[] = [];

      for (let y = startY; y <= endY; y++) {
        for (let x = startX; x <= endX; x++) {
          const tile = z.tiles[y][x];
          drawTile(ctx, tile, x, y, TILE_SIZE, frame);

          if (tile === 'campfire' || tile === 'torch_wall') {
            lightSources.push({
              x: x * TILE_SIZE + TILE_SIZE / 2,
              y: y * TILE_SIZE + TILE_SIZE / 2,
              color: 'rgba(251, 146, 60, 0.24)',
              radius: 54 + Math.sin(frame * 0.14 + x) * 5,
            });
          } else if (tile === 'lava') {
            if ((x + y) % 2 === 0) {
              lightSources.push({
                x: x * TILE_SIZE + TILE_SIZE / 2,
                y: y * TILE_SIZE + TILE_SIZE / 2,
                color: 'rgba(239, 68, 68, 0.16)',
                radius: 42,
              });
            }
          } else if (tile === 'portal') {
            lightSources.push({
              x: x * TILE_SIZE + TILE_SIZE / 2,
              y: y * TILE_SIZE + TILE_SIZE / 2,
              color: 'rgba(56, 189, 248, 0.24)',
              radius: 46 + Math.sin(frame * 0.1) * 4,
            });
          } else if (tile === 'rune_tile') {
            lightSources.push({
              x: x * TILE_SIZE + TILE_SIZE / 2,
              y: y * TILE_SIZE + TILE_SIZE / 2,
              color: 'rgba(129, 140, 248, 0.18)',
              radius: 36,
            });
          }
        }
      }

      // 2. Draw entities (NPCs, Clues, Puzzles, Lore Stones, Chests, Shrines, Revealed Bosses/Elites)
      for (const ent of z.entities) {
        const isMonster = ent.kind === 'boss' || ent.kind === 'elite';
        if (isMonster && (p.defeatedBosses.includes(ent.id) || !p.story.flags.includes(`revealed_${ent.id}`))) {
          continue;
        }
        const used = p.openedEntities.includes(ent.id);
        const solvedPuzzle =
          ent.kind === 'puzzle' && ent.puzzleId ? p.story.puzzlesSolved.includes(ent.puzzleId) : false;
        const collectedClue =
          ent.kind === 'clue' && ent.storyId
            ? p.story.clues.some((c) => c.id === ent.storyId)
            : false;

        drawEntitySprite(
          ctx,
          ent.spriteKey,
          ent.x * TILE_SIZE,
          ent.y * TILE_SIZE,
          TILE_SIZE,
          frame,
          used || solvedPuzzle || collectedClue
        );

        let markerChar = '';
        let markerBg = '';
        let markerFg = '#0d1117';

        if (ent.kind === 'npc_story') {
          markerChar = '!';
          markerBg = '#facc15';
        } else if (ent.kind === 'boss') {
          markerChar = '!';
          markerBg = '#ef4444';
          markerFg = '#ffffff';
        } else if (ent.kind === 'elite') {
          markerChar = '★';
          markerBg = '#f97316';
          markerFg = '#ffffff';
        } else if (ent.kind === 'npc_healer') {
          markerChar = '+';
          markerBg = '#38bdf8';
        } else if (ent.kind === 'npc_merchant') {
          markerChar = '$';
          markerBg = '#fbbf24';
        } else if (ent.kind === 'clue' && !collectedClue) {
          markerChar = '?';
          markerBg = '#38bdf8';
          markerFg = '#0b1019';
        } else if (ent.kind === 'puzzle') {
          markerChar = solvedPuzzle ? '✓' : '✦';
          markerBg = solvedPuzzle ? '#10b981' : '#f59e0b';
          markerFg = '#0b1019';
        } else if (ent.kind === 'lore_stone') {
          markerChar = '?';
          markerBg = '#818cf8';
          markerFg = '#ffffff';
        } else if (ent.kind === 'forge_anvil') {
          markerChar = '⚒';
          markerBg = '#f97316';
          markerFg = '#0b1019';
        } else if (ent.kind === 'bounty_board') {
          markerChar = '!';
          markerBg = '#f59e0b';
          markerFg = '#0b1019';
        } else if (ent.kind === 'alchemy_bench') {
          markerChar = '+';
          markerBg = '#10b981';
          markerFg = '#0b1019';
        } else if (ent.kind === 'bed_rest') {
          markerChar = 'Z';
          markerBg = '#38bdf8';
          markerFg = '#0b1019';
        }

        if (markerChar && !used) {
          const bounce = Math.round(Math.sin(frame * 0.11 + ent.x) * 1.6);
          const bx = ent.x * TILE_SIZE + 10;
          const by = ent.y * TILE_SIZE - 10 + bounce;
          ctx.fillStyle = '#0d1117';
          ctx.fillRect(bx - 1, by - 1, 14, 13);
          ctx.fillStyle = markerBg;
          ctx.fillRect(bx, by, 12, 11);
          ctx.fillStyle = markerFg;
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(markerChar, bx + 6, by + 6);
        }
      }

      // 3. Draw Hero
      drawHero(
        ctx,
        vp.x * TILE_SIZE,
        vp.y * TILE_SIZE,
        TILE_SIZE,
        p.vocation,
        p.facing as Direction,
        step
      );

      // 4. Draw portal signposts (with lock status!)
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const portal of z.portals) {
        const locked = isPortalLockedForPlayer(portal, p);
        const pxCenter = portal.x * TILE_SIZE + TILE_SIZE / 2;
        const pyCenter = portal.y * TILE_SIZE + TILE_SIZE / 2;
        const label = locked ? `🔒 ${portal.label}` : portal.label;
        const textW = Math.max(54, ctx.measureText(label).width + 12);

        let lx = pxCenter;
        let ly = pyCenter;
        const isHouseDoor = z.tiles[portal.y]?.[portal.x] === 'house_door';
        if (isHouseDoor && portal.y < z.height - 2) {
          ly = pyCenter - 24;
        } else {
          if (portal.y <= 1) ly = (portal.y + 1) * TILE_SIZE + 11;
          else if (portal.y >= z.height - 2) ly = (portal.y - 1) * TILE_SIZE + 16;
          if (portal.x <= 1) lx = (portal.x + 1) * TILE_SIZE + textW / 2 - 6;
          else if (portal.x >= z.width - 2) lx = (portal.x - 1) * TILE_SIZE - textW / 2 + 12;
        }

        ctx.fillStyle = '#0d1117';
        ctx.fillRect(Math.floor(lx - textW / 2 - 1), Math.floor(ly - 8), Math.ceil(textW + 2), 16);
        ctx.fillStyle = locked ? '#3b1d28' : '#1e293b';
        ctx.fillRect(Math.floor(lx - textW / 2), Math.floor(ly - 7), Math.ceil(textW), 14);
        ctx.fillStyle = locked ? '#fda4af' : '#f8fafc';
        ctx.fillText(label, Math.floor(lx), Math.floor(ly));
      }

      // 5. Dynamic warm/arcane lighting halos (Extra Art Refinement Layer)
      ctx.globalCompositeOperation = 'lighter';
      for (const ls of lightSources) {
        const grad = ctx.createRadialGradient(ls.x, ls.y, 4, ls.x, ls.y, ls.radius);
        grad.addColorStop(0, ls.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ls.x, ls.y, ls.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';

      // 6. Highlight interactable tile in front of hero
      const frontX = p.x + (p.facing === 'right' ? 1 : p.facing === 'left' ? -1 : 0);
      const frontY = p.y + (p.facing === 'down' ? 1 : p.facing === 'up' ? -1 : 0);
      const facingEntity = z.entities.find(
        (e) => {
          const isMonster = e.kind === 'boss' || e.kind === 'elite';
          return (
            e.x === frontX &&
            e.y === frontY &&
            !(isMonster && (p.defeatedBosses.includes(e.id) || !p.story.flags.includes(`revealed_${e.id}`)))
          );
        }
      );
      if (facingEntity) {
        const fx = frontX * TILE_SIZE;
        const fy = frontY * TILE_SIZE;
        ctx.strokeStyle = '#0d1117';
        ctx.lineWidth = 4;
        ctx.strokeRect(fx + 2, fy + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.strokeRect(fx + 2, fy + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      }

      ctx.restore();

      // 7. Ambient biome particles (screen-space, zero alloc)
      if (z.particleStyle && z.particleStyle !== 'none') {
        const count = 16;
        for (let i = 0; i < count; i++) {
          const seed = i * 73.13;
          let px = ((seed * 19 + frame * (0.28 + (i % 3) * 0.12)) % (CANVAS_W + 20)) - 10;
          let py = ((seed * 31 + Math.sin(frame * 0.025 + i) * 18) % CANVAS_H + CANVAS_H) % CANVAS_H;

          if (z.particleStyle === 'embers') {
            py = CANVAS_H - (((seed * 23 + frame * (0.55 + (i % 3) * 0.2)) % (CANVAS_H + 16)));
            px = ((seed * 41 + Math.sin(frame * 0.05 + i) * 14) % CANVAS_W + CANVAS_W) % CANVAS_W;
            ctx.fillStyle = i % 2 === 0 ? 'rgba(251, 146, 60, 0.72)' : 'rgba(254, 240, 138, 0.7)';
            ctx.fillRect(Math.floor(px), Math.floor(py), 2, 2);
          } else if (z.particleStyle === 'fireflies') {
            const glow = 0.35 + 0.55 * Math.abs(Math.sin(frame * 0.045 + i));
            ctx.fillStyle = `rgba(253, 224, 71, ${glow.toFixed(2)})`;
            ctx.fillRect(Math.floor(px), Math.floor(py), 3, 3);
          } else if (z.particleStyle === 'spores') {
            ctx.fillStyle = 'rgba(110, 231, 183, 0.48)';
            ctx.fillRect(Math.floor(px), Math.floor(py), 2, 2);
          } else if (z.particleStyle === 'crystals') {
            const sparkle = 0.35 + 0.65 * Math.abs(Math.sin(frame * 0.06 + i * 2));
            ctx.fillStyle = `rgba(216, 180, 254, ${sparkle.toFixed(2)})`;
            ctx.fillRect(Math.floor(px), Math.floor(py), 2, 2);
          } else if (z.particleStyle === 'mist') {
            ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
            ctx.fillRect(Math.floor(px), Math.floor(py), 6, 2);
          } else {
            ctx.fillStyle = 'rgba(226, 232, 240, 0.32)';
            ctx.fillRect(Math.floor(px), Math.floor(py), 2, 2);
          }
        }
      }

      // 8. Subtle biome tint + soft vignette framing
      ctx.fillStyle = z.ambientTint;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // 9. Compact crisp Mini-Map in top-right corner so player easily navigates 28x20 zones
      const mmScale = 3;
      const mmW = z.width * mmScale;
      const mmH = z.height * mmScale;
      const mmX = CANVAS_W - mmW - 8;
      const mmY = 8;

      ctx.fillStyle = 'rgba(10, 14, 22, 0.78)';
      ctx.fillRect(mmX - 2, mmY - 2, mmW + 4, mmH + 4);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.38)';
      ctx.lineWidth = 1;
      ctx.strokeRect(mmX - 2, mmY - 2, mmW + 4, mmH + 4);

      for (let my = 0; my < z.height; my++) {
        for (let mx = 0; mx < z.width; mx++) {
          const t = z.tiles[my][mx];
          if (t === 'portal') {
            ctx.fillStyle = '#38bdf8';
          } else if (BLOCKING_TILES.has(t)) {
            ctx.fillStyle = '#1e293b';
          } else if (t === 'path' || t === 'cobble' || t === 'bridge' || t === 'mine_rail') {
            ctx.fillStyle = '#64748b';
          } else {
            ctx.fillStyle = '#334155';
          }
          ctx.fillRect(mmX + mx * mmScale, mmY + my * mmScale, mmScale, mmScale);
        }
      }

      // Highlight key entities on mini-map (hidden monsters stay hidden until collided with)
      for (const ent of z.entities) {
        const isMonster = ent.kind === 'boss' || ent.kind === 'elite';
        if (isMonster && (p.defeatedBosses.includes(ent.id) || !p.story.flags.includes(`revealed_${ent.id}`))) {
          continue;
        }
        if (ent.kind === 'boss') ctx.fillStyle = '#ef4444';
        else if (ent.kind === 'puzzle' || ent.kind === 'forge_anvil' || ent.kind === 'bounty_board')
          ctx.fillStyle = '#f59e0b';
        else if (ent.kind === 'clue' || ent.kind === 'alchemy_bench' || ent.kind === 'bed_rest')
          ctx.fillStyle = '#38bdf8';
        else if (ent.kind === 'npc_story' || ent.kind === 'npc_healer' || ent.kind === 'npc_merchant')
          ctx.fillStyle = '#facc15';
        else continue;
        ctx.fillRect(mmX + ent.x * mmScale, mmY + ent.y * mmScale, mmScale, mmScale);
      }

      // Blinking player dot on mini-map
      ctx.fillStyle = Math.floor(frame / 16) % 2 === 0 ? '#ffffff' : '#facc15';
      ctx.fillRect(mmX + p.x * mmScale - 1, mmY + p.y * mmScale - 1, mmScale + 2, mmScale + 2);

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    const cx = (e.clientX - rect.left) * scaleX;
    const cy = (e.clientY - rect.top) * scaleY;
    const { camX, camY } = cameraRef.current;
    const tx = Math.floor(cx / TILE_SIZE + camX);
    const ty = Math.floor(cy / TILE_SIZE + camY);
    if (tx >= 0 && tx < zone.width && ty >= 0 && ty < zone.height) {
      onTileTap(tx, ty);
    }
  };

  return (
    <div
      className={`relative aspect-[3/2] bg-[#0b0e14] rounded-xl overflow-hidden border-2 border-[#2a3345] shadow-xl select-none touch-none ${
        fitHeight ? 'h-full w-auto max-w-full max-h-full' : 'w-full'
      }`}
    >
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        onPointerDown={handlePointerDown}
        className="w-full h-full block pixelated cursor-pointer"
        aria-label={`Mapa explorável: ${zone.name}. Toque em um ladrilho para mover ou interagir.`}
      />
    </div>
  );
};
