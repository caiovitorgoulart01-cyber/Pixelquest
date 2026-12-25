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

export interface GamepadButtonSpec {
  subLabel: string;
  onPress: () => void;
  disabled?: boolean;
  highlight?: boolean;
  borderColor?: string;
  bgColor?: string;
  letterColor?: string;
}

export interface GamepadActionMap {
  analogHintIdle: string;
  analogHintActive: string;
  analogStepMs?: number;
  btnA: GamepadButtonSpec;
  btnB: GamepadButtonSpec;
  btnX: GamepadButtonSpec;
  btnY: GamepadButtonSpec;
  selectLabel: string;
  onSelect: () => void;
  selectDisabled?: boolean;
  startLabel: string;
  onStart: () => void;
}

interface FloatingAnalogProps {
  onMove: (dir: MoveDirection) => void;
  stickSize?: number;
  minHeight?: number;
  hintIdle?: string;
  hintActive?: string;
  stepIntervalMs?: number;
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
  ({
    onMove,
    stickSize = 104,
    minHeight = 148,
    hintIdle = 'TOQUE E ARRASTE',
    hintActive = 'MOVENDO',
    stepIntervalMs = STEP_DURATION_MS,
  }) => {
    const onMoveRef = useRef(onMove);
    onMoveRef.current = onMove;

    const stepMsRef = useRef(stepIntervalMs);
    stepMsRef.current = stepIntervalMs;

    const activeDirRef = useRef<MoveDirection | null>(null);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const lastStepAtRef = useRef(0);
    const isTouchingRef = useRef(false);

    const zoneRef = useRef({ width: stickSize + 44, height: minHeight });
    const getHomeOrigin = () => {
      const { width, height } = zoneRef.current;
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

      // Direct native Animated.ValueXY update: 0 React re-renders while dragging
      knobPos.stopAnimation();
      knobPos.setValue({ x: kx, y: ky });

      const prevDir = activeDirRef.current;
      const nextDir = vectorToDirection(dx, dy, deadzone, prevDir);

      if (nextDir !== prevDir) {
        activeDirRef.current = nextDir;
        if (nextDir && !prevDir) {
          setIsEngaged(true);
          const intervalMs = stepMsRef.current;
          const now = Date.now();
          if (now - lastStepAtRef.current >= Math.max(95, intervalMs - 35)) {
            lastStepAtRef.current = now;
            onMoveRef.current(nextDir);
          }
          if (!timerRef.current) {
            timerRef.current = setInterval(() => {
              if (activeDirRef.current) {
                lastStepAtRef.current = Date.now();
                onMoveRef.current(activeDirRef.current);
              }
            }, intervalMs);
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
            const rawX = Number.isFinite(evt.nativeEvent?.locationX)
              ? evt.nativeEvent.locationX
              : width * 0.46;
            const rawY = Number.isFinite(evt.nativeEvent?.locationY)
              ? evt.nativeEvent.locationY
              : height * 0.6;
            const touchX = Math.max(margin, Math.min(width - margin, rawX));
            const touchY = Math.max(margin, Math.min(height - margin, rawY));

            basePos.stopAnimation();
            knobPos.stopAnimation();
            basePos.setValue({ x: touchX - half, y: touchY - half });
            knobPos.setValue({ x: 0, y: 0 });
          },
          onPanResponderMove: (_evt, gesture) => {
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
        <View pointerEvents="none" style={styles.touchZoneHintWrap}>
          <Text style={styles.analogHint}>
            {isTouching ? hintActive : hintIdle}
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
  onOpenTab: (tab: SheetTab) => void;
  actions: GamepadActionMap;
  statPoints: number;
  bagCount: number;
}

export const GamepadDeck: React.FC<GamepadDeckProps> = React.memo(
  ({ onMove, onOpenTab, actions, statPoints, bagCount }) => {
    const { btnA, btnB, btnX, btnY } = actions;

    return (
      <View style={styles.deck}>
        {/* Top Utility Strip: L (Herói) · SELECT · START · R (Bolsa) */}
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
            disabled={actions.selectDisabled}
            onPress={() => {
              nativeFeedback.click();
              actions.onSelect();
            }}
            style={({ pressed }) => [
              styles.metaBtnCompact,
              actions.selectDisabled && styles.disabledBtn,
              pressed && styles.pressedBtn,
            ]}
          >
            <Text style={styles.metaText}>{actions.selectLabel}</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              nativeFeedback.click();
              actions.onStart();
            }}
            style={({ pressed }) => [styles.metaBtnCompact, pressed && styles.pressedBtn]}
          >
            <Text style={styles.metaText}>{actions.startLabel}</Text>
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

        {/* Lower Quadrants: Floating Analog (Bottom-Left) + ABXY Diamond (Bottom-Right) */}
        <View style={styles.lowerQuadrantsRow}>
          <View style={styles.lowerLeftQuadrant}>
            <NativeAnalogStick
              onMove={onMove}
              stickSize={100}
              minHeight={148}
              hintIdle={actions.analogHintIdle}
              hintActive={actions.analogHintActive}
              stepIntervalMs={actions.analogStepMs}
            />
          </View>

          <View style={styles.lowerRightQuadrant}>
            <View style={styles.abxyDiamond}>
              {/* Top: X */}
              <Pressable
                disabled={btnX.disabled}
                onPress={() => {
                  nativeFeedback.click();
                  btnX.onPress();
                }}
                style={({ pressed }) => [
                  styles.abxyBtn,
                  styles.abxyTop,
                  {
                    borderColor: btnX.disabled ? '#334155' : btnX.borderColor ?? COLORS.sky,
                    backgroundColor: btnX.disabled
                      ? 'rgba(30,41,59,0.5)'
                      : btnX.bgColor ?? 'rgba(14,165,233,0.18)',
                    opacity: btnX.disabled ? 0.42 : 1,
                  },
                  pressed && styles.pressedBtn,
                ]}
              >
                <Text style={[styles.abxyLetter, { color: btnX.letterColor ?? COLORS.skyLight }]}>
                  X
                </Text>
                <Text style={styles.abxySub} numberOfLines={1}>
                  {btnX.subLabel}
                </Text>
              </Pressable>

              {/* Left: Y */}
              <Pressable
                disabled={btnY.disabled}
                onPress={() => {
                  nativeFeedback.click();
                  btnY.onPress();
                }}
                style={({ pressed }) => [
                  styles.abxyBtn,
                  styles.abxyLeft,
                  {
                    borderColor: btnY.disabled ? '#334155' : btnY.borderColor ?? COLORS.violet,
                    backgroundColor: btnY.disabled
                      ? 'rgba(30,41,59,0.5)'
                      : btnY.bgColor ?? 'rgba(168,85,247,0.2)',
                    opacity: btnY.disabled ? 0.42 : 1,
                  },
                  pressed && styles.pressedBtn,
                ]}
              >
                <Text style={[styles.abxyLetter, { color: btnY.letterColor ?? COLORS.violetLight }]}>
                  Y
                </Text>
                <Text style={styles.abxySub} numberOfLines={1}>
                  {btnY.subLabel}
                </Text>
              </Pressable>

              {/* Right: A */}
              <Pressable
                disabled={btnA.disabled}
                onPress={() => {
                  nativeFeedback.click();
                  btnA.onPress();
                }}
                style={({ pressed }) => [
                  styles.abxyBtn,
                  styles.abxyRight,
                  {
                    borderColor: btnA.disabled
                      ? '#334155'
                      : btnA.borderColor ?? (btnA.highlight ? COLORS.amberLight : COLORS.emerald),
                    backgroundColor: btnA.disabled
                      ? 'rgba(30,41,59,0.5)'
                      : btnA.bgColor ??
                        (btnA.highlight ? 'rgba(245,158,11,0.35)' : 'rgba(16,185,129,0.2)'),
                    opacity: btnA.disabled ? 0.42 : 1,
                  },
                  pressed && styles.pressedBtn,
                ]}
              >
                <Text
                  style={[
                    styles.abxyLetter,
                    {
                      color:
                        btnA.letterColor ?? (btnA.highlight ? '#fef08a' : COLORS.emeraldLight),
                    },
                  ]}
                >
                  A
                </Text>
                <Text style={styles.abxySub} numberOfLines={1}>
                  {btnA.subLabel}
                </Text>
              </Pressable>

              {/* Bottom: B */}
              <Pressable
                disabled={btnB.disabled}
                onPress={() => {
                  nativeFeedback.click();
                  btnB.onPress();
                }}
                style={({ pressed }) => [
                  styles.abxyBtn,
                  styles.abxyBottom,
                  {
                    borderColor: btnB.disabled ? '#334155' : btnB.borderColor ?? COLORS.rose,
                    backgroundColor: btnB.disabled
                      ? 'rgba(30,41,59,0.5)'
                      : btnB.bgColor ?? 'rgba(244,63,94,0.22)',
                    opacity: btnB.disabled ? 0.42 : 1,
                  },
                  pressed && styles.pressedBtn,
                ]}
              >
                <Text style={[styles.abxyLetter, { color: btnB.letterColor ?? COLORS.roseLight }]}>
                  B
                </Text>
                <Text style={styles.abxySub} numberOfLines={1}>
                  {btnB.subLabel}
                </Text>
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
  actions: GamepadActionMap;
  statPoints: number;
}

export const LandscapeLeftGripNative: React.FC<LandscapeGripLeftProps> = React.memo(
  ({ onMove, onOpenTab, actions, statPoints }) => (
    <View style={styles.landscapeGrip}>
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
          disabled={actions.selectDisabled}
          onPress={() => {
            nativeFeedback.click();
            actions.onSelect();
          }}
          style={({ pressed }) => [
            styles.metaBtn,
            actions.selectDisabled && styles.disabledBtn,
            pressed && styles.pressedBtn,
          ]}
        >
          <Text style={styles.metaText}>SELECT · {actions.selectLabel}</Text>
        </Pressable>
      </View>

      {/* Lower-Left Quadrant Floating Analog Zone */}
      <View style={styles.landscapeLowerAnalog}>
        <NativeAnalogStick
          onMove={onMove}
          stickSize={92}
          minHeight={126}
          hintIdle={actions.analogHintIdle}
          hintActive={actions.analogHintActive}
          stepIntervalMs={actions.analogStepMs}
        />
      </View>
    </View>
  )
);

interface LandscapeGripRightProps {
  onOpenTab: (tab: SheetTab) => void;
  actions: GamepadActionMap;
  bagCount: number;
}

export const LandscapeRightGripNative: React.FC<LandscapeGripRightProps> = React.memo(
  ({ onOpenTab, actions, bagCount }) => {
    const { btnA, btnB, btnX, btnY } = actions;
    return (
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

        <View style={[styles.abxyDiamond, { width: 130, height: 130 }]}>
          <Pressable
            disabled={btnX.disabled}
            onPress={() => {
              nativeFeedback.click();
              btnX.onPress();
            }}
            style={({ pressed }) => [
              styles.abxyBtnSmall,
              {
                top: 0,
                left: 42,
                borderColor: btnX.disabled ? '#334155' : btnX.borderColor ?? COLORS.sky,
                backgroundColor: btnX.disabled
                  ? 'rgba(30,41,59,0.5)'
                  : btnX.bgColor ?? 'rgba(14,165,233,0.2)',
                opacity: btnX.disabled ? 0.4 : 1,
              },
              pressed && styles.pressedBtn,
            ]}
          >
            <Text style={[styles.abxyLetterSmall, { color: btnX.letterColor ?? COLORS.skyLight }]}>
              X
            </Text>
            <Text style={styles.abxySubSmall} numberOfLines={1}>
              {btnX.subLabel}
            </Text>
          </Pressable>

          <Pressable
            disabled={btnY.disabled}
            onPress={() => {
              nativeFeedback.click();
              btnY.onPress();
            }}
            style={({ pressed }) => [
              styles.abxyBtnSmall,
              {
                top: 42,
                left: 0,
                borderColor: btnY.disabled ? '#334155' : btnY.borderColor ?? COLORS.violet,
                backgroundColor: btnY.disabled
                  ? 'rgba(30,41,59,0.5)'
                  : btnY.bgColor ?? 'rgba(168,85,247,0.2)',
                opacity: btnY.disabled ? 0.4 : 1,
              },
              pressed && styles.pressedBtn,
            ]}
          >
            <Text
              style={[styles.abxyLetterSmall, { color: btnY.letterColor ?? COLORS.violetLight }]}
            >
              Y
            </Text>
            <Text style={styles.abxySubSmall} numberOfLines={1}>
              {btnY.subLabel}
            </Text>
          </Pressable>

          <Pressable
            disabled={btnA.disabled}
            onPress={() => {
              nativeFeedback.click();
              btnA.onPress();
            }}
            style={({ pressed }) => [
              styles.abxyBtnSmall,
              {
                top: 42,
                right: 0,
                borderColor: btnA.disabled
                  ? '#334155'
                  : btnA.borderColor ?? (btnA.highlight ? COLORS.amberLight : COLORS.emerald),
                backgroundColor: btnA.disabled
                  ? 'rgba(30,41,59,0.5)'
                  : btnA.bgColor ??
                    (btnA.highlight ? 'rgba(245,158,11,0.38)' : 'rgba(16,185,129,0.22)'),
                opacity: btnA.disabled ? 0.4 : 1,
              },
              pressed && styles.pressedBtn,
            ]}
          >
            <Text
              style={[
                styles.abxyLetterSmall,
                {
                  color:
                    btnA.letterColor ?? (btnA.highlight ? '#fef08a' : COLORS.emeraldLight),
                },
              ]}
            >
              A
            </Text>
            <Text style={styles.abxySubSmall} numberOfLines={1}>
              {btnA.subLabel}
            </Text>
          </Pressable>

          <Pressable
            disabled={btnB.disabled}
            onPress={() => {
              nativeFeedback.click();
              btnB.onPress();
            }}
            style={({ pressed }) => [
              styles.abxyBtnSmall,
              {
                bottom: 0,
                left: 42,
                borderColor: btnB.disabled ? '#334155' : btnB.borderColor ?? COLORS.rose,
                backgroundColor: btnB.disabled
                  ? 'rgba(30,41,59,0.5)'
                  : btnB.bgColor ?? 'rgba(244,63,94,0.22)',
                opacity: btnB.disabled ? 0.4 : 1,
              },
              pressed && styles.pressedBtn,
            ]}
          >
            <Text style={[styles.abxyLetterSmall, { color: btnB.letterColor ?? COLORS.roseLight }]}>
              B
            </Text>
            <Text style={styles.abxySubSmall} numberOfLines={1}>
              {btnB.subLabel}
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => {
            nativeFeedback.click();
            actions.onStart();
          }}
          style={({ pressed }) => [styles.metaBtn, pressed && styles.pressedBtn]}
        >
          <Text style={styles.metaText}>START · {actions.startLabel}</Text>
        </Pressable>
      </View>
    );
  }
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
    width: 140,
    height: 140,
    position: 'relative',
  },
  abxyBtn: {
    position: 'absolute',
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  abxyTop: { top: 0, left: 45 },
  abxyBottom: { bottom: 0, left: 45 },
  abxyLeft: { top: 45, left: 0 },
  abxyRight: { top: 45, right: 0 },
  abxyLetter: {
    fontSize: 14,
    fontWeight: '900',
    lineHeight: 16,
  },
  abxySub: {
    color: COLORS.text,
    fontSize: 7.5,
    fontWeight: '800',
  },
  abxyBtnSmall: {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  abxyLetterSmall: {
    fontSize: 13,
    fontWeight: '900',
    lineHeight: 14,
  },
  abxySubSmall: {
    color: COLORS.text,
    fontSize: 7,
    fontWeight: '800',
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
  disabledBtn: {
    opacity: 0.42,
  },
});
