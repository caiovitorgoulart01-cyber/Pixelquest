import React, { useEffect, useRef, useState } from 'react';
import type { MoveDirection } from '../types/game';
import type { SideTab } from './SidePanel';

interface AnalogStickProps {
  size?: number;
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

const AnalogStick: React.FC<AnalogStickProps> = ({ size = 136, onMove }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  const activePointerRef = useRef<number | null>(null);
  const dirRef = useRef<MoveDirection | null>(null);
  const pendingDirRef = useRef<MoveDirection | null>(null);
  const switchTimerRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const speedMsRef = useRef<number>(235);
  const lastStepAtRef = useRef<number>(0);

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [activeDir, setActiveDir] = useState<MoveDirection | null>(null);
  const [engaged, setEngaged] = useState(false);

  const maxRadius = Math.round(size * 0.34);
  const deadzone = Math.max(14, Math.round(maxRadius * 0.36));
  const knobSize = Math.round(size * 0.42);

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

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(5);
      } catch {
        // Ignore browsers blocking vibration
      }
    }

    const elapsed = performance.now() - lastStepAtRef.current;
    if (immediateIfReady && elapsed >= 150) {
      fireStep(nextDir);
    }
    restartTimer(desiredMs);
  };

  const updateFromClientPoint = (clientX: number, clientY: number, isInitialTouch: boolean) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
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
    const desiredMs = ratio > 0.72 ? 190 : 245;

    if (dirRef.current === null) {
      commitDirection(nextDir, desiredMs, true);
      return;
    }

    if (dirRef.current !== nextDir) {
      if (isInitialTouch) {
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
        }, 55);
      }
    } else {
      pendingDirRef.current = null;
      if (Math.abs(speedMsRef.current - desiredMs) > 25) {
        restartTimer(desiredMs);
      }
    }
  };

  const resetStick = () => {
    activePointerRef.current = null;
    dirRef.current = null;
    pendingDirRef.current = null;
    clearTimers();
    setKnobOffset({ x: 0, y: 0 });
    setActiveDir(null);
    setEngaged(false);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    activePointerRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setEngaged(true);
    updateFromClientPoint(e.clientX, e.clientY, true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.preventDefault();
    updateFromClientPoint(e.clientX, e.clientY, false);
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
      ref={baseRef}
      role="application"
      aria-label="Analógico tátil 8 direções"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      style={{ width: size, height: size }}
      className="relative rounded-full bg-[#0e131c] border-2 border-slate-700/90 shadow-[inset_0_5px_14px_rgba(0,0,0,0.85)] flex items-center justify-center select-none touch-none cursor-grab active:cursor-grabbing shrink-0"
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
  );
};

// --- Authentic Console ABXY Diamond Face-Button Cluster ---
// Follows classic Nintendo / Handheld mapping:
//   X (Top)    = d20 Presságio (or Dados log in town)
//   Y (Left)   = Trama / Pistas / Bestiário
//   A (Right)  = Interagir / Confirmar (primary action!)
//   B (Bottom) = Poção HP rápida
interface FaceButtonDiamondProps {
  size?: number;
  onInteract: () => void;
  onQuickHeal: () => void;
  onPressX: () => void;
  onPressY: () => void;
  canInteract: boolean;
  interactShortLabel: string;
  potionCount: number;
  isSafeZone: boolean;
}

const FaceButtonDiamond: React.FC<FaceButtonDiamondProps> = ({
  size = 148,
  onInteract,
  onQuickHeal,
  onPressX,
  onPressY,
  canInteract,
  interactShortLabel,
  potionCount,
  isSafeZone,
}) => {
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
      {/* X — Top Button (d20 Omen / Dice) */}
      <button
        type="button"
        onClick={() => {
          haptic();
          onPressX();
        }}
        style={{ width: btnSize, height: btnSize }}
        aria-label={isSafeZone ? 'X · Dados' : 'X · Rolar d20'}
        className="absolute top-1 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-b from-[#253147] to-[#171f2e] active:scale-92 border-2 border-sky-500/60 shadow-[0_4px_10px_rgba(0,0,0,0.6)] flex flex-col items-center justify-center leading-none cursor-pointer transition-transform"
      >
        <span className="text-sm font-black text-sky-300">X</span>
        <span className="text-[8px] font-mono text-sky-200/80 mt-0.5">
          {isSafeZone ? 'DADOS' : 'd20'}
        </span>
      </button>

      {/* Y — Left Button (Trama / Pistas) */}
      <button
        type="button"
        onClick={() => {
          haptic();
          onPressY();
        }}
        style={{ width: btnSize, height: btnSize }}
        aria-label="Y · Trama e Pistas"
        className="absolute left-1 top-1/2 -translate-y-1/2 rounded-full bg-gradient-to-b from-[#2c2645] to-[#1a172b] active:scale-92 border-2 border-violet-400/60 shadow-[0_4px_10px_rgba(0,0,0,0.6)] flex flex-col items-center justify-center leading-none cursor-pointer transition-transform"
      >
        <span className="text-sm font-black text-violet-300">Y</span>
        <span className="text-[8px] font-mono text-violet-200/80 mt-0.5">PISTAS</span>
      </button>

      {/* A — Right Primary Button (Interagir / Confirmar) */}
      <button
        type="button"
        onClick={() => {
          haptic();
          onInteract();
        }}
        style={{ width: btnSize, height: btnSize }}
        aria-label={`A · ${interactShortLabel}`}
        className={`absolute right-1 top-1/2 -translate-y-1/2 rounded-full active:scale-92 border-2 shadow-[0_4px_12px_rgba(0,0,0,0.65)] flex flex-col items-center justify-center leading-none cursor-pointer transition-all ${
          canInteract
            ? 'bg-gradient-to-b from-amber-400 to-amber-500 border-amber-200 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.55)]'
            : 'bg-gradient-to-b from-[#1e3a32] to-[#132620] border-emerald-400/70 text-emerald-200'
        }`}
      >
        <span className="text-base font-black">A</span>
        <span className="text-[8px] font-mono font-bold mt-0.5 max-w-[44px] truncate">
          {interactShortLabel}
        </span>
      </button>

      {/* B — Bottom Secondary Button (Poção HP Rápida) */}
      <button
        type="button"
        disabled={potionCount <= 0}
        onClick={() => {
          haptic();
          onQuickHeal();
        }}
        style={{ width: btnSize, height: btnSize }}
        aria-label={`B · Poção de Vida (${potionCount})`}
        className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-b from-[#3d1e2b] to-[#26121b] active:scale-92 disabled:opacity-40 border-2 border-rose-400/70 shadow-[0_4px_10px_rgba(0,0,0,0.6)] flex flex-col items-center justify-center leading-none cursor-pointer transition-transform"
      >
        <span className="text-sm font-black text-rose-300">B</span>
        <span className="text-[8px] font-mono text-rose-200/85 mt-0.5">HP×{potionCount}</span>
      </button>
    </div>
  );
};

// --- Portrait Handheld Console Deck (L / R Shoulders + Analog + ABXY + SELECT / START) ---
interface TouchControlsProps {
  onMove: (dir: MoveDirection) => void;
  onInteract: () => void;
  onQuickHeal: () => void;
  onRerollOmen: () => void;
  onOpenTab: (tab: SideTab) => void;
  canInteract: boolean;
  interactShortLabel: string;
  potionCount: number;
  statPoints: number;
  bagCount: number;
  isSafeZone: boolean;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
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
    <div className="w-full rounded-2xl bg-gradient-to-b from-[#171d29] to-[#121620] border border-slate-700/80 px-3.5 pt-2.5 pb-3 shadow-xl select-none touch-manipulation space-y-2.5">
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

      {/* Main Thumb Deck: Left 8-Way Analog Stick + Right ABXY Diamond */}
      <div className="flex items-center justify-between gap-2 max-w-md mx-auto px-0.5">
        <AnalogStick size={138} onMove={onMove} />

        <FaceButtonDiamond
          size={146}
          onInteract={onInteract}
          onQuickHeal={onQuickHeal}
          onPressX={() => (isSafeZone ? onOpenTab('dice') : onRerollOmen())}
          onPressY={() => onOpenTab('map')}
          canInteract={canInteract}
          interactShortLabel={interactShortLabel}
          potionCount={potionCount}
          isSafeZone={isSafeZone}
        />
      </div>

      {/* Bottom Center Classic Console Micro-Buttons: SELECT & START */}
      <div className="flex items-center justify-center gap-5 pt-0.5">
        <button
          type="button"
          onClick={() => onOpenTab('dice')}
          className="flex flex-col items-center gap-1 group cursor-pointer"
        >
          <span className="w-12 h-3.5 rounded-full bg-[#242c3c] group-active:bg-amber-500/70 border border-slate-600 shadow-inner block" />
          <span className="text-[9px] font-mono tracking-wider text-slate-400">SELECT · DADOS</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenTab('map')}
          className="flex flex-col items-center gap-1 group cursor-pointer"
        >
          <span className="w-12 h-3.5 rounded-full bg-[#242c3c] group-active:bg-amber-500/70 border border-slate-600 shadow-inner block" />
          <span className="text-[9px] font-mono tracking-wider text-slate-400">START · TRAMA</span>
        </button>
      </div>
    </div>
  );
};

// --- Landscape Handheld Left Grip: L Shoulder + 8-Way Analog Stick + SELECT ---
interface LandscapeLeftGripProps {
  onMove: (dir: MoveDirection) => void;
  onOpenTab: (tab: SideTab) => void;
  statPoints: number;
}

export const LandscapeLeftGrip: React.FC<LandscapeLeftGripProps> = ({
  onMove,
  onOpenTab,
  statPoints,
}) => {
  return (
    <div className="w-[150px] sm:w-[164px] h-full flex flex-col items-center justify-between py-2 px-1.5 select-none touch-manipulation shrink-0">
      {/* L Shoulder Bumper */}
      <button
        type="button"
        onClick={() => onOpenTab('hero')}
        className="w-full min-h-[34px] px-3 rounded-t-xl rounded-b-md bg-[#1d2433] active:bg-[#2a3449] border border-slate-600/80 text-slate-200 flex items-center justify-between text-[11px] font-mono font-bold cursor-pointer"
      >
        <span className="text-amber-400">L</span>
        <span className="truncate">HERÓI{statPoints > 0 ? `+${statPoints}` : ''}</span>
      </button>

      {/* Left Thumbstick */}
      <AnalogStick size={132} onMove={onMove} />

      {/* SELECT Mini Pill */}
      <button
        type="button"
        onClick={() => onOpenTab('dice')}
        className="flex flex-col items-center gap-1 group cursor-pointer"
      >
        <span className="w-11 h-3 rounded-full bg-[#232b3b] group-active:bg-amber-500/70 border border-slate-600 block" />
        <span className="text-[9px] font-mono tracking-wider text-slate-400">SELECT · DADOS</span>
      </button>
    </div>
  );
};

// --- Landscape Handheld Right Grip: R Shoulder + ABXY Diamond + START ---
interface LandscapeRightGripProps {
  onInteract: () => void;
  onQuickHeal: () => void;
  onRerollOmen: () => void;
  onOpenTab: (tab: SideTab) => void;
  canInteract: boolean;
  interactShortLabel: string;
  potionCount: number;
  bagCount: number;
  isSafeZone: boolean;
}

export const LandscapeRightGrip: React.FC<LandscapeRightGripProps> = ({
  onInteract,
  onQuickHeal,
  onRerollOmen,
  onOpenTab,
  canInteract,
  interactShortLabel,
  potionCount,
  bagCount,
  isSafeZone,
}) => {
  return (
    <div className="w-[150px] sm:w-[164px] h-full flex flex-col items-center justify-between py-2 px-1.5 select-none touch-manipulation shrink-0">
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
      <FaceButtonDiamond
        size={138}
        onInteract={onInteract}
        onQuickHeal={onQuickHeal}
        onPressX={() => (isSafeZone ? onOpenTab('dice') : onRerollOmen())}
        onPressY={() => onOpenTab('map')}
        canInteract={canInteract}
        interactShortLabel={interactShortLabel}
        potionCount={potionCount}
        isSafeZone={isSafeZone}
      />

      {/* START Mini Pill */}
      <button
        type="button"
        onClick={() => onOpenTab('map')}
        className="flex flex-col items-center gap-1 group cursor-pointer"
      >
        <span className="w-11 h-3 rounded-full bg-[#232b3b] group-active:bg-amber-500/70 border border-slate-600 block" />
        <span className="text-[9px] font-mono tracking-wider text-slate-400">START · TRAMA</span>
      </button>
    </div>
  );
};
