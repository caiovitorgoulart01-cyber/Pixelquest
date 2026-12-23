import React, { useEffect, useRef } from 'react';
import { ChevronRight, Dices } from 'lucide-react';
import type { ActiveDialogue, DialogueChoice, PlayerState } from '../types/game';
import { ATTRIBUTE_LABELS, computeDerivedStats, formatMod, getModifier } from '../engine/dnd';
import { drawPortrait } from '../engine/pixelArt';

interface DialogueBoxProps {
  dialogue: ActiveDialogue;
  player: PlayerState;
  onAdvance: () => void;
  onChoose: (choice: DialogueChoice) => void;
}

const PortraitCanvas: React.FC<{ portraitKey: string; vocation: PlayerState['vocation'] }> = ({
  portraitKey,
  vocation,
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawPortrait(ctx, portraitKey, canvas.width, vocation);
  }, [portraitKey, vocation]);

  return (
    <canvas
      ref={ref}
      width={64}
      height={64}
      className="w-16 h-16 pixelated shrink-0 rounded-lg border-2 border-[#0d1117] ring-1 ring-slate-600 bg-[#151b28]"
    />
  );
};

export const DialogueBox: React.FC<DialogueBoxProps> = ({
  dialogue,
  player,
  onAdvance,
  onChoose,
}) => {
  const node = dialogue.nodes[dialogue.currentNodeId];
  if (!node) return null;

  const derived = computeDerivedStats(player);

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-2.5 sm:p-5">
      <div className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-2xl bg-[#131824] border-2 border-slate-200/85 ring-4 ring-[#0d1117] shadow-2xl">
        {/* Top GBC Speaker Header */}
        <div className="px-4 py-2.5 bg-[#1b2233] border-b border-slate-700/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold text-sm text-amber-300 truncate">{node.speaker}</span>
            <span className="text-slate-500" aria-hidden="true">·</span>
            <span className="text-xs text-slate-300 truncate">{node.role}</span>
          </div>
          {dialogue.lastCheckFeedback && (
            <span
              className={`text-xs font-mono font-bold shrink-0 ${
                dialogue.lastCheckFeedback.success ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              d20 [{dialogue.lastCheckFeedback.raw}] {formatMod(dialogue.lastCheckFeedback.mod)} ={' '}
              {dialogue.lastCheckFeedback.total} vs CD {dialogue.lastCheckFeedback.dc}
            </span>
          )}
        </div>

        {/* Portrait + Speech Body */}
        <div className="p-4 sm:p-5 flex items-start gap-4">
          <PortraitCanvas portraitKey={node.portraitKey} vocation={player.vocation} />
          <p className="text-sm sm:text-[15px] text-slate-100 leading-relaxed flex-1">
            {node.text}
          </p>
        </div>

        {/* Choices OR Continue Button */}
        <div className="px-4 pb-4 sm:px-5 sm:pb-5 space-y-2">
          {node.choices && node.choices.length > 0 ? (
            <div className="space-y-2">
              {node.choices.map((choice, idx) => {
                const mod = choice.check
                  ? getModifier(derived.totalAttributes[choice.check.stat])
                  : null;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onChoose(choice)}
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#1c2436] hover:bg-[#26314a] active:scale-[0.99] border border-slate-600/80 hover:border-amber-400 text-left text-sm font-medium text-slate-100 flex items-center justify-between gap-3 transition-all cursor-pointer touch-manipulation"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {choice.check ? (
                        <Dices className="w-4 h-4 text-amber-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-amber-400 shrink-0" />
                      )}
                      <span className="leading-snug">{choice.label}</span>
                    </span>
                    {choice.check && mod !== null && (
                      <span className="text-xs font-mono text-emerald-300 shrink-0 tabular-nums">
                        {ATTRIBUTE_LABELS[choice.check.stat].short} {formatMod(mod)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <button
              type="button"
              onClick={onAdvance}
              className="w-full min-h-[48px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer touch-manipulation"
            >
              <span>{node.nextNodeId ? 'Continuar' : 'Fechar Diálogo'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
