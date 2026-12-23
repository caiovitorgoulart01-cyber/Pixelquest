import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { MoveDirection } from '../../../src/types/game';
import { COLORS } from '../theme';
import { nativeFeedback } from '../nativeFeedback';
import { STEP_DURATION_MS } from './WorldMapView';

export type SheetTab = 'hero' | 'bag' | 'dice' | 'map';

interface FloatingAnalogProps {
  onMove: (dir: MoveDirection) => void;
  stickSize?: number;
  minHeight?: number;
}

const SECTOR_CENTERS: Record<MoveDirection, number> = {
  right: 0,
  'down-right': 45,
  down: 90,
  'down-left': 135,
  left: 180,
  'up-left': -135,
  up: -90,
  'up-right': -45,
};

function angleDiffDeg(a: number, b: number): number {
  let d = ((a - b + 540) % 360) - 180;
  if (d < -180) d += 360;
  return Math.abs(d);
}

/**
 * Converts analog thumb vector into 8-way MoveDirection with gentle angular hysteresis
 * so holding near a diagonal boundary never flickers between directions.
 */
function vectorToDirection(
  dx: number,
  dy: number,
  deadzone: number,
  currentDir: MoveDirection | null
): MoveDirection | null {
  const dist = Math.hypot(dx, dy);
  const effectiveDeadzone = currentDir ? deadzone * 0.78 : deadzone;
  if (dist < effectiveDeadzone) return null;

  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;

  // Sticky +/- 28.5 deg band around active sector prevents diagonal jitter
  if (currentDir && angleDiffDeg(deg, SECTOR_CENTERS[currentDir]) < 28.5) {
    return currentDir;
  }

  if (deg >= -22.5 && deg < 22.5) return 'right';
  if (deg >= 22.5 && deg < 67.5) return 'down-right';
  if (deg >= 67.5 && deg < 112.5) return 'down';
  if (deg >= 112.5 && deg < 157.5) return 'down-left';
  if (deg >= 157.5 || deg < -157.5) return 'left';
  if (deg >= -157.5 && deg < -112.5) return 'up-left';
  if (deg >= -112.5 && deg < -67.5) return 'up';
  return 'up-right';
}

/**
 * Floating / Dynamic Analog Stick:
 * Occupies the lower-left touch quadrant. Wherever the player's thumb touches down
 * becomes the exact center of the analog base, and dragging moves smoothly from that origin.
 * On release, the base and thumbstick spring smoothly back to their resting position.
 */
export const NativeAnalogStick: React.FC<FloatingAnalogProps> = React.memo(
  ({ onMove, stickSize = 104, minHeight = 148 }) => {
    const onMoveRef = useRef(onMove);
    onMoveRef.current = onMove;

    const activeDirRef = useRef<MoveDirection | null>(null);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const lastStepAtRef = useRef(0);
    const isTouchingRef = useRef(false);

    const zoneRef = useRef({ width: stickSize + 44, height: minHeight });
    const getHomeOrigin = () => {
      const { width, height } = zoneRef.current;
      // Rest naturally in the lower-left quadrant where the left thumb sits comfortably
      const cx = Math.max(stickSize * 0.54, Math.min(width - stickSize * 0.54, width * 0.46));
      const cy = Math.min(height - stickSize * 0.54, Math.max(stickSize * 0.54, height * 0.6));
      return {
        x: cx - stickSize / 2,
        y: cy - stickSize / 2,
      };
    };

    const basePos = useRef(
      new Animated.ValueXY({
        x: (zoneRef.current.width - stickSize) / 2,
        y: (zoneRef.current.height - stickSize) / 2,
      })
    ).current;
    const knobPos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
    const [isTouching, setIsTouching] = useState(false);
    const [isEngaged, setIsEngaged] = useState(false);

    const maxRadius = Math.round(stickSize * 0.34);
    const deadzone = Math.round(stickSize * 0.13);

    const handleZoneLayout = (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      if (width > 20 && height > 20) {
        zoneRef.current = { width, height };
        if (!isTouchingRef.current) {
          const home = getHomeOrigin();
          basePos.setValue(home);
        }
      }
    };

    const stopMoving = () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      isTouchingRef.current = false;
      activeDirRef.current = null;
      setIsTouching(false);
      setIsEngaged(false);

      const home = getHomeOrigin();
      Animated.parallel([
        Animated.spring(knobPos, {
          toValue: { x: 0, y: 0 },
          tension: 280,
          friction: 20,
          useNativeDriver: true,
        }),
        Animated.spring(basePos, {
          toValue: home,
          tension: 220,
          friction: 22,
          useNativeDriver: true,
        }),
      ]).start();
    };

    useEffect(() => {
      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
      };
    }, []);

    const updateVector = (dx: number, dy: number) => {
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxRadius);
      const angle = Math.atan2(dy, dx);
      const kx = dist > 0 ? Math.cos(angle) * clamped : 0;
      const ky = dist > 0 ? Math.sin(angle) * clamped : 0;

      // Direct native Animated.ValueXY update: 0 React re-renders while dragging!
      knobPos.stopAnimation();
      knobPos.setValue({ x: kx, y: ky });

      const prevDir = activeDirRef.current;
      const nextDir = vectorToDirection(dx, dy, deadzone, prevDir);

      if (nextDir !== prevDir) {
        activeDirRef.current = nextDir;
        if (nextDir && !prevDir) {
          setIsEngaged(true);
          const now = Date.now();
          if (now - lastStepAtRef.current >= STEP_DURATION_MS - 35) {
            lastStepAtRef.current = now;
            onMoveRef.current(nextDir);
          }
          if (!timerRef.current) {
            timerRef.current = setInterval(() => {
              if (activeDirRef.current) {
                lastStepAtRef.current = Date.now();
                onMoveRef.current(activeDirRef.current);
              }
            }, STEP_DURATION_MS);
          }
        } else if (!nextDir) {
          setIsEngaged(false);
          if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
          }
        }
      }
    };

    const panResponder = useMemo(
      () =>
        PanResponder.create({
          onStartShouldSetPanResponder: () => true,
          onMoveShouldSetPanResponder: () => true,
          onPanResponderTerminationRequest: () => false,
          onPanResponderGrant: (evt) => {
            isTouchingRef.current = true;
            setIsTouching(true);

            // Spawn joystick center right where the player's thumb touched down
            const { width, height } = zoneRef.current;
            const half = stickSize / 2;
            const margin = Math.min(half * 0.55, 28);
            const touchX = Math.max(
              margin,
              Math.min(width - margin, evt.nativeEvent.locationX)
            );
            const touchY = Math.max(
              margin,
              Math.min(height - margin, evt.nativeEvent.locationY)
            );

            basePos.stopAnimation();
            knobPos.stopAnimation();
            basePos.setValue({ x: touchX - half, y: touchY - half });
            knobPos.setValue({ x: 0, y: 0 });
          },
          onPanResponderMove: (_evt, gesture) => {
            // Displacement is measured purely from the touch-down center (0, 0)
            updateVector(gesture.dx, gesture.dy);
          },
          onPanResponderRelease: () => stopMoving(),
          onPanResponderTerminate: () => stopMoving(),
        }),
      [stickSize]
    );

    const knobSize = Math.round(stickSize * 0.42);

    return (
      <View
        onLayout={handleZoneLayout}
        {...panResponder.panHandlers}
        style={[styles.floatingTouchZone, { minHeight }]}
      >
        {/* Subtle touch-pad corner hint (pointerEvents="none" keeps locationX/Y 100% accurate) */}
        <View pointerEvents="none" style={styles.touchZoneHintWrap}>
          <Text style={styles.analogHint}>
            {isTouching ? 'MOVENDO' : 'TOQUE E ARRASTE'}
          </Text>
        </View>

        {/* Floating Analog Base centered wherever touch is recognized */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.stickWell,
            {
              width: stickSize,
              height: stickSize,
              borderRadius: stickSize / 2,
              borderColor: isEngaged
                ? COLORS.amber
                : isTouching
                ? '#64748b'
                : 'rgba(51, 65, 85, 0.75)',
              opacity: isTouching ? 1 : 0.72,
              transform: [
                { translateX: basePos.x },
                { translateY: basePos.y },
              ],
            },
          ]}
        >
          {/* 8-way octagonal guide ticks */}
          <View style={[styles.guideTick, { top: 6 }]} />
          <View style={[styles.guideTick, { bottom: 6 }]} />
          <View style={[styles.guideTick, { left: 6 }]} />
          <View style={[styles.guideTick, { right: 6 }]} />

          <Animated.View
            pointerEvents="none"
            style={[
              styles.stickKnob,
              {
                width: knobSize,
                height: knobSize,
                borderRadius: knobSize / 2,
                borderColor: isEngaged ? COLORS.amberLight : '#64748b',
                transform: [
                  { translateX: knobPos.x },
                  { translateY: knobPos.y },
                ],
              },
            ]}
          >
            <View style={styles.stickInnerCap} />
          </Animated.View>
        </Animated.View>
      </View>
    );
  }
);

interface GamepadDeckProps {
  onMove: (dir: MoveDirection) => void;
  onInteract: () => void;
  onQuickHeal: () => void;
  onRerollOmen: () => void;
  onOpenTab: (tab: SheetTab) => void;
  canInteract: boolean;
  interactShortLabel: string;
  potionCount: number;
  statPoints: number;
  bagCount: number;
  isSafeZone: boolean;
}

export const GamepadDeck: React.FC<GamepadDeckProps> = React.memo(
  ({
    onMove,
    onInteract,
    onQuickHeal,
    onRerollOmen,
    onOpenTab,
    canInteract,
    interactShortLabel,
    potionCount,
    statPoints,
    bagCount,
    isSafeZone,
  }) => {
    return (
      <View style={styles.deck}>
        {/* Top Utility Strip: L (Herói) · SELECT · START · R (Mochila) */}
        <View style={styles.shoulderRow}>
          <Pressable
            onPress={() => {
              nativeFeedback.click();
              onOpenTab('hero');
            }}
            style={({ pressed }) => [
              styles.shoulderBtn,
              pressed && styles.pressedBtn,
            ]}
          >
            <Text style={styles.shoulderKey}>L</Text>
            <Text style={styles.shoulderLabel} numberOfLines={1}>
              HERÓI{statPoints > 0 ? ` +${statPoints}` : ''}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              nativeFeedback.click();
              onOpenTab('dice');
            }}
            style={({ pressed }) => [styles.metaBtnCompact, pressed && styles.pressedBtn]}
          >
            <Text style={styles.metaText}>DADOS</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              nativeFeedback.click();
              onOpenTab('map');
            }}
            style={({ pressed }) => [styles.metaBtnCompact, pressed && styles.pressedBtn]}
          >
            <Text style={styles.metaText}>TRAMA</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              nativeFeedback.click();
              onOpenTab('bag');
            }}
            style={({ pressed }) => [
              styles.shoulderBtn,
              pressed && styles.pressedBtn,
            ]}
          >
            <Text style={styles.shoulderLabel} numberOfLines={1}>
              BOLSA ({bagCount})
            </Text>
            <Text style={styles.shoulderKey}>R</Text>
          </Pressable>
        </View>

        {/* Lower Quadrants: Generous Floating Analog Touchpad (Bottom-Left) + ABXY Diamond (Bottom-Right) */}
        <View style={styles.lowerQuadrantsRow}>
          {/* Lower-Left Quadrant: Floating Analog Zone */}
          <View style={styles.lowerLeftQuadrant}>
            <NativeAnalogStick onMove={onMove} stickSize={100} minHeight={148} />
          </View>

          {/* Lower-Right Quadrant: Console ABXY Diamond */}
          <View style={styles.lowerRightQuadrant}>
            <View style={styles.abxyDiamond}>
              {/* Top: X (Trama / Mapa) */}
              <Pressable
                onPress={() => {
                  nativeFeedback.click();
                  onOpenTab('map');
                }}
                style={({ pressed }) => [
                  styles.abxyBtn,
                  styles.abxyTop,
                  { borderColor: COLORS.sky, backgroundColor: 'rgba(14,165,233,0.18)' },
                  pressed && styles.pressedBtn,
                ]}
              >
                <Text style={[styles.abxyLetter, { color: COLORS.skyLight }]}>X</Text>
                <Text style={styles.abxySub}>MAPA</Text>
              </Pressable>

              {/* Left: Y (Rolar d20) */}
              <Pressable
                disabled={isSafeZone}
                onPress={() => {
                  nativeFeedback.dice();
                  onRerollOmen();
                }}
                style={({ pressed }) => [
                  styles.abxyBtn,
                  styles.abxyLeft,
                  {
                    borderColor: isSafeZone ? '#334155' : COLORS.violet,
                    backgroundColor: isSafeZone
                      ? 'rgba(30,41,59,0.5)'
                      : 'rgba(168,85,247,0.2)',
                    opacity: isSafeZone ? 0.45 : 1,
                  },
                  pressed && styles.pressedBtn,
                ]}
              >
                <Text style={[styles.abxyLetter, { color: COLORS.violetLight }]}>Y</Text>
                <Text style={styles.abxySub}>d20</Text>
              </Pressable>

              {/* Right: A (Primary Interact / Confirm) */}
              <Pressable
                onPress={() => {
                  nativeFeedback.click();
                  onInteract();
                }}
                style={({ pressed }) => [
                  styles.abxyBtn,
                  styles.abxyRight,
                  {
                    borderColor: canInteract ? COLORS.amberLight : COLORS.emerald,
                    backgroundColor: canInteract
                      ? 'rgba(245,158,11,0.35)'
                      : 'rgba(16,185,129,0.2)',
                  },
                  pressed && styles.pressedBtn,
                ]}
              >
                <Text
                  style={[
                    styles.abxyLetter,
                    { color: canInteract ? '#fef08a' : COLORS.emeraldLight },
                  ]}
                >
                  A
                </Text>
                <Text style={styles.abxySub} numberOfLines={1}>
                  {interactShortLabel}
                </Text>
              </Pressable>

              {/* Bottom: B (Quick Potion) */}
              <Pressable
                disabled={potionCount <= 0}
                onPress={() => {
                  nativeFeedback.heal();
                  onQuickHeal();
                }}
                style={({ pressed }) => [
                  styles.abxyBtn,
                  styles.abxyBottom,
                  {
                    borderColor: potionCount > 0 ? COLORS.rose : '#334155',
                    backgroundColor:
                      potionCount > 0 ? 'rgba(244,63,94,0.22)' : 'rgba(30,41,59,0.5)',
                    opacity: potionCount > 0 ? 1 : 0.45,
                  },
                  pressed && styles.pressedBtn,
                ]}
              >
                <Text style={[styles.abxyLetter, { color: COLORS.roseLight }]}>B</Text>
                <Text style={styles.abxySub}>HP {potionCount}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    );
  }
);

interface LandscapeGripLeftProps {
  onMove: (dir: MoveDirection) => void;
  onOpenTab: (tab: SheetTab) => void;
  statPoints: number;
}

export const LandscapeLeftGripNative: React.FC<LandscapeGripLeftProps> = React.memo(
  ({ onMove, onOpenTab, statPoints }) => (
    <View style={styles.landscapeGrip}>
      {/* Upper Utility Buttons */}
      <View style={styles.landscapeTopMeta}>
        <Pressable
          onPress={() => {
            nativeFeedback.click();
            onOpenTab('hero');
          }}
          style={({ pressed }) => [styles.shoulderBtnCompact, pressed && styles.pressedBtn]}
        >
          <Text style={styles.shoulderKey}>L</Text>
          <Text style={styles.shoulderLabel}>
            HERÓI{statPoints > 0 ? ` +${statPoints}` : ''}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            nativeFeedback.click();
            onOpenTab('dice');
          }}
          style={({ pressed }) => [styles.metaBtn, pressed && styles.pressedBtn]}
        >
          <Text style={styles.metaText}>SELECT · DADOS</Text>
        </Pressable>
      </View>

      {/* Lower-Left Quadrant Floating Analog Zone */}
      <View style={styles.landscapeLowerAnalog}>
        <NativeAnalogStick onMove={onMove} stickSize={92} minHeight={126} />
      </View>
    </View>
  )
);

interface LandscapeGripRightProps {
  onInteract: () => void;
  onQuickHeal: () => void;
  onRerollOmen: () => void;
  onOpenTab: (tab: SheetTab) => void;
  canInteract: boolean;
  interactShortLabel: string;
  potionCount: number;
  bagCount: number;
  isSafeZone: boolean;
}

export const LandscapeRightGripNative: React.FC<LandscapeGripRightProps> = React.memo(
  ({
    onInteract,
    onQuickHeal,
    onRerollOmen,
    onOpenTab,
    canInteract,
    interactShortLabel,
    potionCount,
    bagCount,
    isSafeZone,
  }) => (
    <View style={styles.landscapeGrip}>
      <Pressable
        onPress={() => {
          nativeFeedback.click();
          onOpenTab('bag');
        }}
        style={({ pressed }) => [styles.shoulderBtnCompact, pressed && styles.pressedBtn]}
      >
        <Text style={styles.shoulderLabel}>BOLSA ({bagCount})</Text>
        <Text style={styles.shoulderKey}>R</Text>
      </Pressable>

      <View style={[styles.abxyDiamond, { width: 124, height: 124 }]}>
        <Pressable
          onPress={() => onOpenTab('map')}
          style={[
            styles.abxyBtnSmall,
            { top: 0, left: 40, borderColor: COLORS.sky, backgroundColor: 'rgba(14,165,233,0.2)' },
          ]}
        >
          <Text style={[styles.abxyLetterSmall, { color: COLORS.skyLight }]}>X</Text>
        </Pressable>

        <Pressable
          disabled={isSafeZone}
          onPress={onRerollOmen}
          style={[
            styles.abxyBtnSmall,
            {
              top: 40,
              left: 0,
              borderColor: COLORS.violet,
              backgroundColor: 'rgba(168,85,247,0.2)',
              opacity: isSafeZone ? 0.4 : 1,
            },
          ]}
        >
          <Text style={[styles.abxyLetterSmall, { color: COLORS.violetLight }]}>Y</Text>
        </Pressable>

        <Pressable
          onPress={onInteract}
          style={[
            styles.abxyBtnSmall,
            {
              top: 40,
              right: 0,
              borderColor: canInteract ? COLORS.amberLight : COLORS.emerald,
              backgroundColor: canInteract
                ? 'rgba(245,158,11,0.38)'
                : 'rgba(16,185,129,0.22)',
            },
          ]}
        >
          <Text
            style={[
              styles.abxyLetterSmall,
              { color: canInteract ? '#fef08a' : COLORS.emeraldLight },
            ]}
          >
            A
          </Text>
          <Text style={styles.abxySubSmall} numberOfLines={1}>
            {interactShortLabel}
          </Text>
        </Pressable>

        <Pressable
          disabled={potionCount <= 0}
          onPress={onQuickHeal}
          style={[
            styles.abxyBtnSmall,
            {
              bottom: 0,
              left: 40,
              borderColor: COLORS.rose,
              backgroundColor: 'rgba(244,63,94,0.22)',
              opacity: potionCount > 0 ? 1 : 0.4,
            },
          ]}
        >
          <Text style={[styles.abxyLetterSmall, { color: COLORS.roseLight }]}>B</Text>
          <Text style={styles.abxySubSmall}>{potionCount}</Text>
        </Pressable>
      </View>

      <Pressable
        onPress={() => onOpenTab('map')}
        style={({ pressed }) => [styles.metaBtn, pressed && styles.pressedBtn]}
      >
        <Text style={styles.metaText}>START · TRAMA</Text>
      </Pressable>
    </View>
  )
);

const styles = StyleSheet.create({
  deck: {
    flex: 1,
    minHeight: 204,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 8,
    gap: 8,
  },
  shoulderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  shoulderBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  shoulderBtnCompact: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  shoulderKey: {
    color: COLORS.amberLight,
    fontWeight: '800',
    fontSize: 12,
    fontFamily: 'monospace',
  },
  shoulderLabel: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: '700',
  },
  metaBtnCompact: {
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lowerQuadrantsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    gap: 8,
  },
  lowerLeftQuadrant: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
  },
  lowerRightQuadrant: {
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    paddingBottom: 6,
    paddingRight: 2,
  },
  floatingTouchZone: {
    width: '100%',
    flex: 1,
    borderRadius: 14,
    backgroundColor: 'rgba(11, 15, 24, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(51, 65, 85, 0.55)',
    overflow: 'hidden',
    position: 'relative',
  },
  touchZoneHintWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 5,
    alignItems: 'center',
  },
  analogHint: {
    color: COLORS.textDim,
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  stickWell: {
    position: 'absolute',
    left: 0,
    top: 0,
    backgroundColor: 'rgba(11, 15, 24, 0.92)',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideTick: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#334155',
  },
  stickKnob: {
    backgroundColor: '#1e293b',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  stickInnerCap: {
    width: '55%',
    height: '55%',
    borderRadius: 99,
    backgroundColor: '#334155',
  },
  metaBtn: {
    width: '100%',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  metaText: {
    color: COLORS.text,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  abxyDiamond: {
    width: 136,
    height: 136,
    position: 'relative',
  },
  abxyBtn: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  abxyTop: { top: 0, left: 44 },
  abxyBottom: { bottom: 0, left: 44 },
  abxyLeft: { top: 44, left: 0 },
  abxyRight: { top: 44, right: 0 },
  abxyLetter: {
    fontSize: 14,
    fontWeight: '900',
    lineHeight: 16,
  },
  abxySub: {
    color: COLORS.text,
    fontSize: 8,
    fontWeight: '700',
  },
  abxyBtnSmall: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  abxyLetterSmall: {
    fontSize: 13,
    fontWeight: '900',
    lineHeight: 14,
  },
  abxySubSmall: {
    color: COLORS.text,
    fontSize: 7,
    fontWeight: '700',
  },
  landscapeGrip: {
    width: 148,
    height: '100%',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    gap: 6,
  },
  landscapeTopMeta: {
    width: '100%',
    gap: 5,
  },
  landscapeLowerAnalog: {
    width: '100%',
    flex: 1,
    justifyContent: 'flex-end',
  },
  pressedBtn: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
});
