import React, { useEffect, useState } from 'react';
import {
  GestureResponderEvent,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { PlayerState, ZoneDefinition } from '../../../src/types/game';
import { countFragments } from '../../../src/engine/story';
import {
  BakedTileLayer,
  EntityPixelSprite,
  HeroPixelSprite,
} from './PixelCanvas';
import { COLORS } from '../theme';

interface WorldMapViewProps {
  zone: ZoneDefinition;
  player: PlayerState;
  walkStep: number;
  onTileTap: (tx: number, ty: number) => void;
  compactLandscape?: boolean;
}

export const WorldMapView: React.FC<WorldMapViewProps> = ({
  zone,
  player,
  walkStep,
  onTileTap,
  compactLandscape = false,
}) => {
  const [viewport, setViewport] = useState({ width: 320, height: 224 });
  const [animParity, setAnimParity] = useState(0);

  // Subtle 2-frame ambient animation (water ripples, swaying grass, glowing altars, bobbing NPCs)
  useEffect(() => {
    const id = setInterval(() => {
      setAnimParity((p) => (p === 0 ? 1 : 0));
    }, 520);
    return () => clearInterval(id);
  }, []);

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 20 && height > 20) {
      setViewport({ width: Math.floor(width), height: Math.floor(height) });
    }
  };

  // Crisp integer pixel scale: ~11-13 tiles horizontally in portrait, more in landscape
  const tileSize = compactLandscape
    ? Math.max(24, Math.min(34, Math.floor(viewport.height / 8.5)))
    : Math.max(26, Math.min(36, Math.floor(viewport.width / 11)));

  const mapPixelW = zone.width * tileSize;
  const mapPixelH = zone.height * tileSize;

  // Smooth camera clamping centered on player
  const rawCamX = (player.x + 0.5) * tileSize - viewport.width / 2;
  const rawCamY = (player.y + 0.5) * tileSize - viewport.height / 2;
  const camX = Math.max(0, Math.min(Math.max(0, mapPixelW - viewport.width), Math.round(rawCamX)));
  const camY = Math.max(0, Math.min(Math.max(0, mapPixelH - viewport.height), Math.round(rawCamY)));

  const handlePress = (e: GestureResponderEvent) => {
    const lx = e.nativeEvent.locationX;
    const ly = e.nativeEvent.locationY;
    const tx = Math.floor((lx + camX) / tileSize);
    const ty = Math.floor((ly + camY) / tileSize);
    if (tx >= 0 && ty >= 0 && tx < zone.width && ty < zone.height) {
      onTileTap(tx, ty);
    }
  };

  const frags = countFragments(player.story);

  return (
    <Pressable
      onPress={handlePress}
      onLayout={handleLayout}
      style={[
        styles.viewport,
        compactLandscape ? styles.viewportLandscape : styles.viewportPortrait,
      ]}
    >
      <View
        pointerEvents="none"
        style={{
          width: mapPixelW,
          height: mapPixelH,
          transform: [{ translateX: -camX }, { translateY: -camY }],
        }}
      >
        {/* Pre-baked native SVG pixel-art tilemap */}
        <BakedTileLayer
          zoneId={zone.id}
          tiles={zone.tiles}
          tileRenderSize={tileSize}
          animParity={animParity}
        />

        {/* Portal markers & lock indicators */}
        {zone.portals.map((pt, idx) => {
          const locked =
            Boolean(pt.requiredFlag && !player.story.flags.includes(pt.requiredFlag)) ||
            Boolean(pt.requiredFragments && frags < pt.requiredFragments) ||
            Boolean(pt.requiredClues && player.story.clues.length < pt.requiredClues);
          return (
            <View
              key={`${pt.targetZone}_${idx}`}
              style={[
                styles.entityBox,
                {
                  left: pt.x * tileSize,
                  top: pt.y * tileSize,
                  width: tileSize,
                  height: tileSize,
                },
              ]}
            >
              <View
                style={[
                  styles.portalRing,
                  {
                    borderColor: locked ? '#f43f5e' : '#38bdf8',
                    backgroundColor: locked
                      ? 'rgba(244,63,94,0.28)'
                      : 'rgba(56,189,248,0.25)',
                  },
                ]}
              >
                <Text style={styles.portalGlyph}>{locked ? '🔒' : '✦'}</Text>
              </View>
            </View>
          );
        })}

        {/* World Entities (NPCs, Clues, Puzzles, Chests, Shrines, Elites, Bosses) */}
        {zone.entities.map((ent) => {
          if (
            (ent.kind === 'boss' || ent.kind === 'elite') &&
            player.defeatedBosses.includes(ent.id)
          ) {
            return null;
          }
          const used =
            player.openedEntities.includes(ent.id) ||
            Boolean(ent.puzzleId && player.story.puzzlesSolved.includes(ent.puzzleId)) ||
            Boolean(
              ent.kind === 'clue' &&
                ent.storyId &&
                player.story.clues.some((c) => c.id === ent.storyId)
            );

          const badgeText =
            ent.kind === 'boss'
              ? '!'
              : ent.kind === 'elite'
              ? '★'
              : ent.kind === 'clue' && !used
              ? '?'
              : ent.kind === 'puzzle' && !used
              ? '✦'
              : ent.kind === 'npc_story'
              ? '•'
              : null;

          const badgeColor =
            ent.kind === 'boss'
              ? '#ef4444'
              : ent.kind === 'elite'
              ? '#f59e0b'
              : ent.kind === 'clue'
              ? '#38bdf8'
              : ent.kind === 'puzzle'
              ? '#a855f7'
              : '#fbbf24';

          return (
            <View
              key={ent.id}
              style={[
                styles.entityBox,
                {
                  left: ent.x * tileSize,
                  top: ent.y * tileSize,
                  width: tileSize,
                  height: tileSize,
                },
              ]}
            >
              <EntityPixelSprite
                spriteKey={ent.spriteKey}
                size={tileSize}
                frame={animParity === 0 ? 0 : 20}
                used={used}
              />
              {badgeText && (
                <View style={[styles.badgeDot, { backgroundColor: badgeColor }]}>
                  <Text style={styles.badgeText}>{badgeText}</Text>
                </View>
              )}
            </View>
          );
        })}

        {/* Animated Player Hero */}
        <View
          style={[
            styles.entityBox,
            {
              left: player.x * tileSize,
              top: player.y * tileSize,
              width: tileSize,
              height: tileSize,
            },
          ]}
        >
          <HeroPixelSprite
            vocation={player.vocation}
            facing={player.facing}
            walkStep={walkStep}
            size={tileSize}
          />
        </View>
      </View>

      {/* Subtle Zone Ambient Tint */}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: zone.ambientTint }]}
      />

      {/* Crisp Corner Coordinate Badge */}
      <View pointerEvents="none" style={styles.coordChip}>
        <Text style={styles.coordText}>
          {player.x},{player.y}
        </Text>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  viewport: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#090d14',
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: 14,
  },
  viewportPortrait: {
    aspectRatio: 16 / 11,
  },
  viewportLandscape: {
    flex: 1,
    height: '100%',
  },
  entityBox: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  portalRing: {
    width: '78%',
    height: '78%',
    borderRadius: 99,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  portalGlyph: {
    fontSize: 11,
    color: '#ffffff',
    fontWeight: '700',
  },
  badgeDot: {
    position: 'absolute',
    top: -5,
    right: -2,
    minWidth: 14,
    height: 14,
    borderRadius: 7,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#0d1117',
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#0d1117',
    lineHeight: 11,
  },
  coordChip: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(13, 17, 23, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
  },
  coordText: {
    color: '#cbd5e1',
    fontSize: 10,
    fontFamily: 'monospace',
  },
});
