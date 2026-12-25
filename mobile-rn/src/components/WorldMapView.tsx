import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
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

// Phase-locked cadence shared across WorldMapView glide, AnalogStick, and Tap-to-Walk
export const STEP_DURATION_MS = 160;

interface WorldMapViewProps {
  zone: ZoneDefinition;
  player: PlayerState;
  walkStep: number;
  onTileTap: (tx: number, ty: number) => void;
  tapTarget?: { x: number; y: number } | null;
  compactLandscape?: boolean;
}

export const WorldMapView: React.FC<WorldMapViewProps> = React.memo(
  ({
    zone,
    player,
    walkStep,
    onTileTap,
    tapTarget = null,
    compactLandscape = false,
  }) => {
    const [viewport, setViewport] = useState({ width: 320, height: 224 });
    const [animParity, setAnimParity] = useState(0);

    // Subtle 2-frame ambient animation (GPU opacity swap — 0ms JS re-bake)
    useEffect(() => {
      const id = setInterval(() => {
        setAnimParity((p) => (p === 0 ? 1 : 0));
      }, 620);
      return () => clearInterval(id);
    }, []);

    const handleLayout = (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      if (width > 20 && height > 20) {
        const w = Math.floor(width);
        const h = Math.floor(height);
        setViewport((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };

    // Crisp integer pixel scale: ~11-13 tiles horizontally in portrait, more in landscape
    const tileSize = compactLandscape
      ? Math.max(24, Math.min(34, Math.floor(viewport.height / 8.5)))
      : Math.max(26, Math.min(36, Math.floor(viewport.width / 11)));

    const mapPixelW = zone.width * tileSize;
    const mapPixelH = zone.height * tileSize;

    // Clamped camera target centered on hero
    const rawCamX = (player.x + 0.5) * tileSize - viewport.width / 2;
    const rawCamY = (player.y + 0.5) * tileSize - viewport.height / 2;
    const targetCamX = Math.max(
      0,
      Math.min(Math.max(0, mapPixelW - viewport.width), Math.round(rawCamX))
    );
    const targetCamY = Math.max(
      0,
      Math.min(Math.max(0, mapPixelH - viewport.height), Math.round(rawCamY))
    );
    const targetHeroX = player.x * tileSize;
    const targetHeroY = player.y * tileSize;

    // Native-driver animated coordinates for 60/120fps silky gliding
    const heroAnimX = useRef(new Animated.Value(targetHeroX)).current;
    const heroAnimY = useRef(new Animated.Value(targetHeroY)).current;
    const heroHopY = useRef(new Animated.Value(0)).current;
    const camAnimX = useRef(new Animated.Value(-targetCamX)).current;
    const camAnimY = useRef(new Animated.Value(-targetCamY)).current;

    const prevRef = useRef({
      zoneId: zone.id,
      x: player.x,
      y: player.y,
      tileSize,
      vw: viewport.width,
      vh: viewport.height,
    });

    const camTargetRef = useRef({ x: targetCamX, y: targetCamY });
    camTargetRef.current = { x: targetCamX, y: targetCamY };

    useEffect(() => {
      const prev = prevRef.current;
      const sameZone = prev.zoneId === zone.id;
      const sameLayout =
        prev.tileSize === tileSize &&
        prev.vw === viewport.width &&
        prev.vh === viewport.height;
      const dx = Math.abs(player.x - prev.x);
      const dy = Math.abs(player.y - prev.y);
      const isAdjacentStep = sameZone && sameLayout && (dx > 0 || dy > 0) && dx <= 1 && dy <= 1;

      prevRef.current = {
        zoneId: zone.id,
        x: player.x,
        y: player.y,
        tileSize,
        vw: viewport.width,
        vh: viewport.height,
      };

      if (!isAdjacentStep) {
        // Instant snap on zone change, teleport, or screen resize
        heroAnimX.stopAnimation();
        heroAnimY.stopAnimation();
        heroHopY.stopAnimation();
        camAnimX.stopAnimation();
        camAnimY.stopAnimation();
        heroAnimX.setValue(targetHeroX);
        heroAnimY.setValue(targetHeroY);
        heroHopY.setValue(0);
        camAnimX.setValue(-targetCamX);
        camAnimY.setValue(-targetCamY);
        return;
      }

      // Linear tile-to-tile hero glide chains consecutive steps seamlessly at constant velocity,
      // while camera tracks with subtle ease-out follow-through and hero has a natural 2.5px stride bounce.
      Animated.parallel([
        Animated.timing(heroAnimX, {
          toValue: targetHeroX,
          duration: STEP_DURATION_MS - 4,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(heroAnimY, {
          toValue: targetHeroY,
          duration: STEP_DURATION_MS - 4,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(heroHopY, {
            toValue: -2.5,
            duration: Math.floor(STEP_DURATION_MS * 0.45),
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(heroHopY, {
            toValue: 0,
            duration: Math.floor(STEP_DURATION_MS * 0.5),
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(camAnimX, {
          toValue: -targetCamX,
          duration: STEP_DURATION_MS + 55,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(camAnimY, {
          toValue: -targetCamY,
          duration: STEP_DURATION_MS + 55,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }, [
      zone.id,
      player.x,
      player.y,
      tileSize,
      viewport.width,
      viewport.height,
      targetHeroX,
      targetHeroY,
      targetCamX,
      targetCamY,
      heroAnimX,
      heroAnimY,
      heroHopY,
      camAnimX,
      camAnimY,
    ]);

    const handlePress = (e: GestureResponderEvent) => {
      const lx = e.nativeEvent.locationX;
      const ly = e.nativeEvent.locationY;
      const tx = Math.floor((lx + camTargetRef.current.x) / tileSize);
      const ty = Math.floor((ly + camTargetRef.current.y) / tileSize);
      if (tx >= 0 && ty >= 0 && tx < zone.width && ty < zone.height) {
        onTileTap(tx, ty);
      }
    };

    const frags = countFragments(player.story);

    const portalElements = useMemo(
      () =>
        zone.portals.map((pt, idx) => {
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
        }),
      [zone.portals, player.story.flags, player.story.clues.length, frags, tileSize]
    );

    return (
      <Pressable
        onPress={handlePress}
        onLayout={handleLayout}
        style={[
          styles.viewport,
          compactLandscape ? styles.viewportLandscape : styles.viewportPortrait,
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={{
            width: mapPixelW,
            height: mapPixelH,
            transform: [{ translateX: camAnimX }, { translateY: camAnimY }],
          }}
        >
          {/* Pre-baked dual-frame GPU-cached pixel-art tilemap */}
          <BakedTileLayer
            zoneId={zone.id}
            tiles={zone.tiles}
            tileRenderSize={tileSize}
            animParity={animParity}
          />

          {/* Tap-to-walk ground marker */}
          {tapTarget && (
            <View
              style={[
                styles.entityBox,
                {
                  left: tapTarget.x * tileSize,
                  top: tapTarget.y * tileSize,
                  width: tileSize,
                  height: tileSize,
                },
              ]}
            >
              <View style={styles.tapTargetRing} />
            </View>
          )}

          {/* Portal markers & lock indicators */}
          {portalElements}

          {/* World Entities (NPCs, Clues, Puzzles, Chests, Shrines, Revealed Elites & Bosses) */}
          {zone.entities.map((ent) => {
            const isMonster = ent.kind === 'boss' || ent.kind === 'elite';
            if (
              isMonster &&
              (player.defeatedBosses.includes(ent.id) ||
                !player.story.flags.includes(`revealed_${ent.id}`))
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
                : ent.kind === 'forge_anvil'
                ? '⚒'
                : ent.kind === 'bounty_board'
                ? '!'
                : ent.kind === 'alchemy_bench'
                ? '+'
                : ent.kind === 'bed_rest'
                ? 'Z'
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
                : ent.kind === 'forge_anvil'
                ? '#f97316'
                : ent.kind === 'bounty_board'
                ? '#eab308'
                : ent.kind === 'alchemy_bench'
                ? '#a855f7'
                : ent.kind === 'bed_rest'
                ? '#34d399'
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

          {/* Smooth 60fps Gliding Player Hero with Native Stride Bounce */}
          <Animated.View
            style={[
              styles.heroContainer,
              {
                width: tileSize,
                height: tileSize,
                transform: [{ translateX: heroAnimX }, { translateY: heroAnimY }],
              },
            ]}
          >
            <Animated.View style={{ transform: [{ translateY: heroHopY }] }}>
              <HeroPixelSprite
                vocation={player.vocation}
                facing={player.facing}
                walkStep={walkStep}
                size={tileSize}
              />
            </Animated.View>
          </Animated.View>
        </Animated.View>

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
  }
);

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
  heroContainer: {
    position: 'absolute',
    left: 0,
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroShadow: {
    position: 'absolute',
    bottom: 1,
    borderRadius: 99,
    backgroundColor: 'rgba(0, 0, 0, 0.38)',
  },
  tapTargetRing: {
    width: '76%',
    height: '76%',
    borderRadius: 99,
    borderWidth: 2,
    borderColor: 'rgba(251, 191, 36, 0.85)',
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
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
