import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { MoveDirection } from '../../../src/types/game';
import { COLORS } from '../theme';
import { nativeFeedback } from '../nativeFeedback';

export type SheetTab = 'hero' | 'bag' | 'dice' | 'map';

interface AnalogStickProps {
  onMove: (dir: MoveDirection) => void;
  size?: number;
}

function vectorToDirection(dx: number, dy: number, deadzone: number): MoveDirection | null {
  const dist = Math.hypot(dx, dy);
  if (dist < deadzone) return null;
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (deg >= -22.5 && deg < 22.5) return 'right';
  if (deg >= 22.5 && deg < 67.5) return 'down-right';
  if (deg >= 67.5 && deg < 112.5) return 'down';
  if (deg >= 112.5 && deg < 157.5) return 'down-left';
  if (deg >= 157.5 || deg < -157.5) return 'left';
  if (deg >= -157.5 && deg < -112.5) return 'up-left';
  if (deg >= -112.5 && deg < -67.5) return 'up';
  return 'up-right';
}

export const NativeAnalogStick: React.FC<AnalogStickProps> = ({
  onMove,
  size = 112,
}) => {
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  const activeDirRef = useRef<MoveDirection | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [activeDir, setActiveDir] = useState<MoveDirection | null>(null);

  const maxRadius = Math.round(size * 0.3);
  const deadzone = Math.round(size * 0.14);

  const stopMoving = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    activeDirRef.current = null;
    setActiveDir(null);
    setKnob({ x: 0, y: 0 });
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const updateStick = (dx: number, dy: number) => {
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    setKnob({
      x: dist > 0 ? Math.cos(angle) * clamped : 0,
      y: dist > 0 ? Math.sin(angle) * clamped : 0,
    });

    const nextDir = vectorToDirection(dx, dy, deadzone);
    if (nextDir !== activeDirRef.current) {
      activeDirRef.current = nextDir;
      setActiveDir(nextDir);
      if (nextDir) {
        onMoveRef.current(nextDir);
        if (!timerRef.current) {
          timerRef.current = setInterval(() => {
            if (activeDirRef.current) {
              onMoveRef.current(activeDirRef.current);
            }
          }, 195);
        }
      } else if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          const cx = size / 2;
          const cy = size / 2;
          const dx = evt.nativeEvent.locationX - cx;
          const dy = evt.nativeEvent.locationY - cy;
          updateStick(dx, dy);
        },
        onPanResponderMove: (_evt, gesture) => {
          updateStick(gesture.dx, gesture.dy);
        },
        onPanResponderRelease: () => stopMoving(),
        onPanResponderTerminate: () => stopMoving(),
      }),
    [size]
  );

  const knobSize = Math.round(size * 0.42);

  return (
    <View
      {...panResponder.panHandlers}
      style={[
        styles.stickWell,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: activeDir ? COLORS.amber : '#334155',
        },
      ]}
    >
      {/* 8-way octagonal guide ticks */}
      <View style={[styles.guideTick, { top: 6 }]} />
      <View style={[styles.guideTick, { bottom: 6 }]} />
      <View style={[styles.guideTick, { left: 6 }]} />
      <View style={[styles.guideTick, { right: 6 }]} />

      <View
        pointerEvents="none"
        style={[
          styles.stickKnob,
          {
            width: knobSize,
            height: knobSize,
            borderRadius: knobSize / 2,
            borderColor: activeDir ? COLORS.amberLight : '#64748b',
            transform: [{ translateX: knob.x }, { translateY: knob.y }],
          },
        ]}
      >
        <View style={styles.stickInnerCap} />
      </View>
    </View>
  );
};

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

export const GamepadDeck: React.FC<GamepadDeckProps> = ({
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
      {/* Shoulder Bumpers: L (Herói) & R (Mochila) */}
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
          <Text style={styles.shoulderLabel}>
            HERÓI{statPoints > 0 ? ` (+${statPoints})` : ''}
          </Text>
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
          <Text style={styles.shoulderLabel}>MOCHILA ({bagCount})</Text>
          <Text style={styles.shoulderKey}>R</Text>
        </Pressable>
      </View>

      {/* Main Analog + ABXY Diamond Row */}
      <View style={styles.mainControlsRow}>
        {/* Left Analog Stick */}
        <View style={styles.analogCol}>
          <NativeAnalogStick onMove={onMove} size={112} />
          <Text style={styles.analogHint}>ANALÓGICO 8-VIAS</Text>
        </View>

        {/* Center SELECT / START Pills */}
        <View style={styles.centerMetaCol}>
          <Pressable
            onPress={() => {
              nativeFeedback.click();
              onOpenTab('dice');
            }}
            style={({ pressed }) => [styles.metaBtn, pressed && styles.pressedBtn]}
          >
            <Text style={styles.metaText}>SELECT</Text>
            <Text style={styles.metaSub}>Dados</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              nativeFeedback.click();
              onOpenTab('map');
            }}
            style={({ pressed }) => [styles.metaBtn, pressed && styles.pressedBtn]}
          >
            <Text style={styles.metaText}>START</Text>
            <Text style={styles.metaSub}>Trama</Text>
          </Pressable>
        </View>

        {/* Right Console ABXY Diamond */}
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
  );
};

interface LandscapeGripLeftProps {
  onMove: (dir: MoveDirection) => void;
  onOpenTab: (tab: SheetTab) => void;
  statPoints: number;
}

export const LandscapeLeftGripNative: React.FC<LandscapeGripLeftProps> = ({
  onMove,
  onOpenTab,
  statPoints,
}) => (
  <View style={styles.landscapeGrip}>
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

    <NativeAnalogStick onMove={onMove} size={102} />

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

export const LandscapeRightGripNative: React.FC<LandscapeGripRightProps> = ({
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
);

const styles = StyleSheet.create({
  deck: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 10,
    gap: 8,
  },
  shoulderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  shoulderBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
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
    fontSize: 11,
    fontWeight: '700',
  },
  mainControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  analogCol: {
    alignItems: 'center',
    gap: 4,
  },
  analogHint: {
    color: COLORS.textDim,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  stickWell: {
    backgroundColor: '#0b0f18',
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
  centerMetaCol: {
    alignItems: 'center',
    gap: 8,
  },
  metaBtn: {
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
  metaSub: {
    color: COLORS.textMuted,
    fontSize: 9,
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
    width: 144,
    height: '100%',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  pressedBtn: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
});
