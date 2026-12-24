import React, { useEffect, useRef, useState } from 'react';
import type { MoveDirection } from '../types/game';
import type { SideTab } from './SidePanel';

export interface GamepadButtonSpec {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  highlight?: boolean;
}

export interface GamepadActionMap {
  a: GamepadButtonSpec;
  b: GamepadButtonSpec;
  x: GamepadButtonSpec;
  y: GamepadButtonSpec;
  select?: GamepadButtonSpec;
  start?: GamepadButtonSpec;
}

interface AnalogStickProps {
  size?: number;
  zoneWidth?: number;
  zoneHeight?: number;
  stepIntervalMs?: number;
  onMove: (dir: MoveDirection) => void;
}

function angleTo8Way(rad: number): MoveDirection {
  const deg = ((rad * 180) / Math.PI + 360) % 360;
  if (deg >= 337.5 || deg < 22.5) return 'right';
  if (deg >= 22.5 && deg < 67.5) return 'down-right';
  if (deg >= 67.5 && deg < 112.5) return 'down';
  if (deg >= 112.5 && deg < 157.5) return 'down-left';
  if (deg >= 157.5 && deg < 202.5) return 'left';
  if (deg >= 202.5 && deg < 247.5) return 'up-left';
  if (deg >= 247.5 && deg < 292.5) return 'up';
  return 'up-right';
}

/**
 * Floating dynamic lower-left quadrant analog stick:
 * Touching anywhere inside the touch zone centers the stick right under the thumb;
 * dragging steers smoothly in 8 directions; releasing springs smoothly back to rest.
 */
const AnalogStick: React.FC<AnalogStickProps> = ({
  size = 118,
  zoneWidth,
  zoneHeight,
  stepIntervalMs,
  onMove,
}) => {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const stepOverrideRef = useRef(stepIntervalMs);
  stepOverrideRef.current = stepIntervalMs;

  const activePointerRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dirRef = useRef<MoveDirection | null>(null);
  const pendingDirRef = useRef<MoveDirection | null>(null);
  const switchTimerRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const speedMsRef = useRef<number>(175);
  const lastStepAtRef = useRef<number>(0);

  const w = zoneWidth ?? Math.round(size * 1.48);
  const h = zoneHeight ?? Math.round(size * 1.32);
  const half = size / 2;
  const maxRadius = Math.round(size * 0.36);
  const deadzone = Math.max(10, Math.round(maxRadius * 0.28));
  const knobSize = Math.round(size * 0.44);

  const [baseOffset, setBaseOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [activeDir, setActiveDir] = useState<MoveDirection | null>(null);
  const [engaged, setEngaged] = useState(false);

  const clearTimers = () => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (switchTimerRef.current !== null) {
      window.clearTimeout(switchTimerRef.current);
      switchTimerRef.current = null;
    }
  };

  const fireStep = (dir: MoveDirection) => {
    lastStepAtRef.current = performance.now();
    onMoveRef.current(dir);
  };

  const restartTimer = (ms: number) => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    speedMsRef.current = ms;
    intervalRef.current = window.setInterval(() => {
      if (dirRef.current) {
        fireStep(dirRef.current);
      }
    }, ms);
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const commitDirection = (nextDir: MoveDirection, desiredMs: number, immediateIfReady: boolean) => {
    dirRef.current = nextDir;
    pendingDirRef.current = null;
    setActiveDir(nextDir);

    const elapsed = performance.now() - lastStepAtRef.current;
    if (immediateIfReady && elapsed >= Math.min(130, desiredMs * 0.65)) {
      fireStep(nextDir);
    }
    restartTimer(desiredMs);
  };

  const updateFromDisplacement = (rawDx: number, rawDy: number, isInitial: boolean) => {
    const dist = Math.hypot(rawDx, rawDy);
    const clampedDist = Math.min(dist, maxRadius);
    const angle = Math.atan2(rawDy, rawDx);
    const clampedX = dist > 0 ? Math.cos(angle) * clampedDist : 0;
    const clampedY = dist > 0 ? Math.sin(angle) * clampedDist : 0;
    setKnobOffset({ x: clampedX, y: clampedY });

    if (dist < deadzone) {
      if (dirRef.current !== null || pendingDirRef.current !== null) {
        dirRef.current = null;
        pendingDirRef.current = null;
        setActiveDir(null);
        clearTimers();
      }
      return;
    }

    const nextDir = angleTo8Way(angle);
    const ratio = Math.min(1, (dist - deadzone) / Math.max(1, maxRadius - deadzone));
    const override = stepOverrideRef.current;
    const desiredMs = override ?? (ratio > 0.7 ? 165 : 210);

    if (dirRef.current === null) {
      commitDirection(nextDir, desiredMs, true);
      return;
    }

    if (dirRef.current !== nextDir) {
      if (isInitial) {
        commitDirection(nextDir, desiredMs, true);
      } else if (pendingDirRef.current !== nextDir) {
        pendingDirRef.current = nextDir;
        if (switchTimerRef.current !== null) {
          window.clearTimeout(switchTimerRef.current);
        }
        switchTimerRef.current = window.setTimeout(() => {
          if (pendingDirRef.current === nextDir && activePointerRef.current !== null) {
            commitDirection(nextDir, desiredMs, false);
          }
        }, 42);
      }
    } else {
      pendingDirRef.current = null;
      if (Math.abs(speedMsRef.current - desiredMs) > 20) {
        restartTimer(desiredMs);
      }
    }
  };

  const resetStick = () => {
    activePointerRef.current = null;
    dirRef.current = null;
    pendingDirRef.current = null;
    clearTimers();
    setBaseOffset({ x: 0, y: 0 });
    setKnobOffset({ x: 0, y: 0 });
    setActiveDir(null);
    setEngaged(false);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = zoneRef.current;
    if (!el) return;
    e.preventDefault();
    activePointerRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);

    const rect = el.getBoundingClientRect();
    const restCx = rect.width / 2;
    const restCy = rect.height / 2;
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    // Keep the floating ring inside the lower-left touch zone while centering right on the thumb
    const padX = Math.max(half * 0.72, 16);
    const padY = Math.max(half * 0.72, 16);
    const clampedCx = Math.max(padX, Math.min(rect.width - padX, localX));
    const clampedCy = Math.max(padY, Math.min(rect.height - padY, localY));

    originRef.current = { x: rect.left + clampedCx, y: rect.top + clampedCy };
    setBaseOffset({ x: clampedCx - restCx, y: clampedCy - restCy });
    setKnobOffset({ x: 0, y: 0 });
    setEngaged(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.preventDefault();
    const rawDx = e.clientX - originRef.current.x;
    const rawDy = e.clientY - originRef.current.y;
    updateFromDisplacement(rawDx, rawDy, false);
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    resetStick();
  };

  const diagDotOffset = Math.round(size * 0.165);

  return (
    <div
      ref={zoneRef}
      role="application"
      aria-label="Analógico flutuante no quadrante inferior esquerdo"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      style={{ width: w, height: h }}
      className="relative flex items-center justify-center rounded-2xl bg-[#0b1019]/55 border border-slate-800/70 select-none touch-none cursor-grab active:cursor-grabbing shrink-0 overflow-hidden"
    >
      {/* Floating Base Ring centered wherever the thumb lands */}
      <div
        style={{
          width: size,
          height: size,
          transform: `translate3d(${baseOffset.x}px, ${baseOffset.y}px, 0)`,
        }}
        className={`pointer-events-none relative rounded-full bg-[#0e131c] border-2 shadow-[inset_0_5px_14px_rgba(0,0,0,0.85)] flex items-center justify-center ${
          engaged
            ? 'border-amber-400/75 opacity-100 transition-none'
            : 'border-slate-700/80 opacity-80 transition-transform duration-150 ease-out'
        }`}
      >
        <div
          className="pointer-events-none absolute rounded-full border border-slate-800/90"
          style={{ width: size * 0.66, height: size * 0.66 }}
        />

        {/* 4 Cardinal Rim Notches */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 w-3.5 h-1.5 rounded-full transition-colors ${
            activeDir === 'up' ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.85)]' : 'bg-slate-700'
          }`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 w-3.5 h-1.5 rounded-full transition-colors ${
            activeDir === 'down' ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.85)]' : 'bg-slate-700'
          }`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 w-1.5 h-3.5 rounded-full transition-colors ${
            activeDir === 'left' ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.85)]' : 'bg-slate-700'
          }`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-1.5 h-3.5 rounded-full transition-colors ${
            activeDir === 'right' ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.85)]' : 'bg-slate-700'
          }`}
        />

        {/* 4 Diagonal Rim Indicators */}
        <span
          aria-hidden="true"
          style={{ top: diagDotOffset, left: diagDotOffset }}
          className={`pointer-events-none absolute w-2 h-2 rounded-full transition-colors ${
            activeDir === 'up-left' ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]' : 'bg-slate-700/80'
          }`}
        />
        <span
          aria-hidden="true"
          style={{ top: diagDotOffset, right: diagDotOffset }}
          className={`pointer-events-none absolute w-2 h-2 rounded-full transition-colors ${
            activeDir === 'up-right' ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]' : 'bg-slate-700/80'
          }`}
        />
        <span
          aria-hidden="true"
          style={{ bottom: diagDotOffset, left: diagDotOffset }}
          className={`pointer-events-none absolute w-2 h-2 rounded-full transition-colors ${
            activeDir === 'down-left' ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]' : 'bg-slate-700/80'
          }`}
        />
        <span
          aria-hidden="true"
          style={{ bottom: diagDotOffset, right: diagDotOffset }}
          className={`pointer-events-none absolute w-2 h-2 rounded-full transition-colors ${
            activeDir === 'down-right' ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]' : 'bg-slate-700/80'
          }`}
        />

        {/* Movable Tactile Thumbstick Cap */}
        <div
          style={{
            width: knobSize,
            height: knobSize,
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
          className={`pointer-events-none rounded-full border-2 flex items-center justify-center shadow-[0_6px_14px_rgba(0,0,0,0.65)] ${
            engaged
              ? 'bg-gradient-to-b from-[#334057] to-[#1e2636] border-amber-400/90 transition-none'
              : 'bg-gradient-to-b from-[#2b3549] to-[#1b2230] border-slate-600 transition-transform duration-150 ease-out'
          }`}
        >
          <div
            style={{ width: knobSize * 0.56, height: knobSize * 0.56 }}
            className={`rounded-full border shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)] ${
              activeDir
                ? 'bg-[#18202e] border-amber-400/50'
                : 'bg-[#151b27] border-slate-700/80'
            }`}
          />
        </div>
      </div>
    </div>
  );
};

// --- Authentic Console ABXY Diamond Face-Button Cluster ---
interface FaceButtonDiamondProps {
  size?: number;
  actions: GamepadActionMap;
}

const FaceButtonDiamond: React.FC<FaceButtonDiamondProps> = ({ size = 148, actions }) => {
  const btnSize = Math.round(size * 0.355);
  const haptic = () => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(7);
      } catch {
        // Ignore
      }
    }
  };

  return (
    <div
      style={{ width: size, height: size }}
      className="relative rounded-full bg-[#0e131c]/80 border border-slate-800/90 shadow-[inset_0_4px_12px_rgba(0,0,0,0.65)] shrink-0 select-none touch-manipulation"
      aria-label="Botões de ação ABXY"
    >
      {/* X — Top Button */}
      <button
        type="button"
        disabled={actions.x.disabled}
        onClick={() => {
          haptic();
          actions.x.onPress();
        }}
        style={{ width: btnSize, height: btnSize }}
        aria-label={`X · ${actions.x.label}`}
        className={`absolute top-1 left-1/2 -translate-x-1/2 rounded-full active:scale-92 disabled:opacity-40 border-2 shadow-[0_4px_10px_rgba(0,0,0,0.6)] flex flex-col items-center justify-center leading-none cursor-pointer transition-all ${
          actions.x.highlight
            ? 'bg-gradient-to-b from-sky-400 to-sky-500 border-sky-200 text-slate-950 shadow-[0_0_14px_rgba(56,189,248,0.55)]'
            : 'bg-gradient-to-b from-[#253147] to-[#171f2e] border-sky-500/60 text-sky-300'
        }`}
      >
        <span className="text-sm font-black">X</span>
        <span className="text-[8px] font-mono font-bold mt-0.5 max-w-[46px] truncate">
          {actions.x.label}
        </span>
      </button>

      {/* Y — Left Button */}
      <button
        type="button"
        disabled={actions.y.disabled}
        onClick={() => {
          haptic();
          actions.y.onPress();
        }}
        style={{ width: btnSize, height: btnSize }}
        aria-label={`Y · ${actions.y.label}`}
        className={`absolute left-1 top-1/2 -translate-y-1/2 rounded-full active:scale-92 disabled:opacity-40 border-2 shadow-[0_4px_10px_rgba(0,0,0,0.6)] flex flex-col items-center justify-center leading-none cursor-pointer transition-all ${
          actions.y.highlight
            ? 'bg-gradient-to-b from-violet-400 to-violet-500 border-violet-200 text-slate-950 shadow-[0_0_14px_rgba(167,139,250,0.55)]'
            : 'bg-gradient-to-b from-[#2c2645] to-[#1a172b] border-violet-400/60 text-violet-300'
        }`}
      >
        <span className="text-sm font-black">Y</span>
        <span className="text-[8px] font-mono font-bold mt-0.5 max-w-[46px] truncate">
          {actions.y.label}
        </span>
      </button>

      {/* A — Right Primary Button */}
      <button
        type="button"
        disabled={actions.a.disabled}
        onClick={() => {
          haptic();
          actions.a.onPress();
        }}
        style={{ width: btnSize, height: btnSize }}
        aria-label={`A · ${actions.a.label}`}
        className={`absolute right-1 top-1/2 -translate-y-1/2 rounded-full active:scale-92 disabled:opacity-40 border-2 shadow-[0_4px_12px_rgba(0,0,0,0.65)] flex flex-col items-center justify-center leading-none cursor-pointer transition-all ${
          actions.a.highlight
            ? 'bg-gradient-to-b from-amber-400 to-amber-500 border-amber-200 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.55)]'
            : 'bg-gradient-to-b from-[#1e3a32] to-[#132620] border-emerald-400/70 text-emerald-200'
        }`}
      >
        <span className="text-base font-black">A</span>
        <span className="text-[8px] font-mono font-bold mt-0.5 max-w-[46px] truncate">
          {actions.a.label}
        </span>
      </button>

      {/* B — Bottom Secondary Button */}
      <button
        type="button"
        disabled={actions.b.disabled}
        onClick={() => {
          haptic();
          actions.b.onPress();
        }}
        style={{ width: btnSize, height: btnSize }}
        aria-label={`B · ${actions.b.label}`}
        className={`absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full active:scale-92 disabled:opacity-40 border-2 shadow-[0_4px_10px_rgba(0,0,0,0.6)] flex flex-col items-center justify-center leading-none cursor-pointer transition-all ${
          actions.b.highlight
            ? 'bg-gradient-to-b from-rose-400 to-rose-500 border-rose-200 text-slate-950 shadow-[0_0_14px_rgba(251,113,133,0.55)]'
            : 'bg-gradient-to-b from-[#3d1e2b] to-[#26121b] border-rose-400/70 text-rose-300'
        }`}
      >
        <span className="text-sm font-black">B</span>
        <span className="text-[8px] font-mono font-bold mt-0.5 max-w-[46px] truncate">
          {actions.b.label}
        </span>
      </button>
    </div>
  );
};

// --- Portrait Handheld Console Deck (L / R Shoulders + Floating Lower-Left Analog + ABXY + SELECT / START) ---
interface TouchControlsProps {
  onMove: (dir: MoveDirection) => void;
  onOpenTab: (tab: SideTab) => void;
  actions: GamepadActionMap;
  analogStepMs?: number;
  statPoints: number;
  bagCount: number;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  onMove,
  onOpenTab,
  actions,
  analogStepMs,
  statPoints,
  bagCount,
}) => {
  const selectSpec = actions.select ?? {
    label: 'SELECT · DADOS',
    onPress: () => onOpenTab('dice'),
  };
  const startSpec = actions.start ?? {
    label: 'START · TRAMA',
    onPress: () => onOpenTab('map'),
  };

  return (
    <div className="w-full rounded-2xl bg-gradient-to-b from-[#171d29] to-[#121620] border border-slate-700/80 px-3 pt-2.5 pb-3 shadow-xl select-none touch-manipulation space-y-2.5">
      {/* Top Shoulder Bumpers: L (Herói) & R (Mochila) */}
      <div className="flex items-center justify-between gap-3 max-w-md mx-auto">
        <button
          type="button"
          onClick={() => onOpenTab('hero')}
          className="flex-1 max-w-[144px] min-h-[34px] px-3 rounded-t-xl rounded-b-md bg-[#202736] active:bg-[#2c364b] border border-slate-600/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] flex items-center justify-between text-[11px] font-mono font-bold text-slate-200 cursor-pointer"
        >
          <span className="text-amber-400">L</span>
          <span className="truncate">
            HERÓI{statPoints > 0 ? ` +${statPoints}` : ''}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenTab('bag')}
          className="flex-1 max-w-[144px] min-h-[34px] px-3 rounded-t-xl rounded-b-md bg-[#202736] active:bg-[#2c364b] border border-slate-600/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] flex items-center justify-between text-[11px] font-mono font-bold text-slate-200 cursor-pointer"
        >
          <span className="truncate">MOCHILA ({bagCount})</span>
          <span className="text-amber-400">R</span>
        </button>
      </div>

      {/* Main Thumb Deck: Floating Lower-Left Analog Stick + Right ABXY Diamond */}
      <div className="flex items-center justify-between gap-2 max-w-md mx-auto">
        <AnalogStick
          size={112}
          zoneWidth={168}
          zoneHeight={152}
          stepIntervalMs={analogStepMs}
          onMove={onMove}
        />

        <FaceButtonDiamond size={146} actions={actions} />
      </div>

      {/* Bottom Center Classic Console Micro-Buttons: SELECT & START */}
      <div className="flex items-center justify-center gap-5 pt-0.5">
        <button
          type="button"
          disabled={selectSpec.disabled}
          onClick={selectSpec.onPress}
          className="flex flex-col items-center gap-1 group cursor-pointer disabled:opacity-40"
        >
          <span className="w-12 h-3.5 rounded-full bg-[#242c3c] group-active:bg-amber-500/70 border border-slate-600 shadow-inner block" />
          <span className="text-[9px] font-mono tracking-wider text-slate-400">{selectSpec.label}</span>
        </button>

        <button
          type="button"
          disabled={startSpec.disabled}
          onClick={startSpec.onPress}
          className="flex flex-col items-center gap-1 group cursor-pointer disabled:opacity-40"
        >
          <span className="w-12 h-3.5 rounded-full bg-[#242c3c] group-active:bg-amber-500/70 border border-slate-600 shadow-inner block" />
          <span className="text-[9px] font-mono tracking-wider text-slate-400">{startSpec.label}</span>
        </button>
      </div>
    </div>
  );
};

// --- Landscape Handheld Left Grip: L Shoulder + Floating Lower-Left Analog + SELECT ---
interface LandscapeLeftGripProps {
  onMove: (dir: MoveDirection) => void;
  onOpenTab: (tab: SideTab) => void;
  selectSpec?: GamepadButtonSpec;
  analogStepMs?: number;
  statPoints: number;
}

export const LandscapeLeftGrip: React.FC<LandscapeLeftGripProps> = ({
  onMove,
  onOpenTab,
  selectSpec,
  analogStepMs,
  statPoints,
}) => {
  const selectBtn = selectSpec ?? {
    label: 'SELECT · DADOS',
    onPress: () => onOpenTab('dice'),
  };

  return (
    <div className="w-[156px] sm:w-[170px] h-full flex flex-col items-center justify-between py-2 px-1.5 select-none touch-manipulation shrink-0">
      {/* L Shoulder Bumper */}
      <button
        type="button"
        onClick={() => onOpenTab('hero')}
        className="w-full min-h-[34px] px-3 rounded-t-xl rounded-b-md bg-[#1d2433] active:bg-[#2a3449] border border-slate-600/80 text-slate-200 flex items-center justify-between text-[11px] font-mono font-bold cursor-pointer"
      >
        <span className="text-amber-400">L</span>
        <span className="truncate">HERÓI{statPoints > 0 ? `+${statPoints}` : ''}</span>
      </button>

      {/* Floating Lower-Left Quadrant Thumbstick */}
      <AnalogStick
        size={104}
        zoneWidth={146}
        zoneHeight={142}
        stepIntervalMs={analogStepMs}
        onMove={onMove}
      />

      {/* SELECT Mini Pill */}
      <button
        type="button"
        disabled={selectBtn.disabled}
        onClick={selectBtn.onPress}
        className="flex flex-col items-center gap-1 group cursor-pointer disabled:opacity-40"
      >
        <span className="w-11 h-3 rounded-full bg-[#232b3b] group-active:bg-amber-500/70 border border-slate-600 block" />
        <span className="text-[9px] font-mono tracking-wider text-slate-400">{selectBtn.label}</span>
      </button>
    </div>
  );
};

// --- Landscape Handheld Right Grip: R Shoulder + ABXY Diamond + START ---
interface LandscapeRightGripProps {
  onOpenTab: (tab: SideTab) => void;
  actions: GamepadActionMap;
  bagCount: number;
}

export const LandscapeRightGrip: React.FC<LandscapeRightGripProps> = ({
  onOpenTab,
  actions,
  bagCount,
}) => {
  const startBtn = actions.start ?? {
    label: 'START · TRAMA',
    onPress: () => onOpenTab('map'),
  };

  return (
    <div className="w-[152px] sm:w-[164px] h-full flex flex-col items-center justify-between py-2 px-1.5 select-none touch-manipulation shrink-0">
      {/* R Shoulder Bumper */}
      <button
        type="button"
        onClick={() => onOpenTab('bag')}
        className="w-full min-h-[34px] px-3 rounded-t-xl rounded-b-md bg-[#1d2433] active:bg-[#2a3449] border border-slate-600/80 text-slate-200 flex items-center justify-between text-[11px] font-mono font-bold cursor-pointer"
      >
        <span className="truncate">MOCHILA ({bagCount})</span>
        <span className="text-amber-400">R</span>
      </button>

      {/* Classic ABXY Diamond Cluster */}
      <FaceButtonDiamond size={138} actions={actions} />

      {/* START Mini Pill */}
      <button
        type="button"
        disabled={startBtn.disabled}
        onClick={startBtn.onPress}
        className="flex flex-col items-center gap-1 group cursor-pointer disabled:opacity-40"
      >
        <span className="w-11 h-3 rounded-full bg-[#232b3b] group-active:bg-amber-500/70 border border-slate-600 block" />
        <span className="text-[9px] font-mono tracking-wider text-slate-400">{startBtn.label}</span>
      </button>
    </div>
  );
};
