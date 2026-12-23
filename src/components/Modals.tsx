import React, { useState } from 'react';
import { CheckCircle2, Dices, Coins, Heart, RotateCcw, Search, ShieldAlert, Sparkles, X } from 'lucide-react';
import type { ActiveEventModal, ActivePuzzleModal, PlayerState, ZoneOmen } from '../types/game';
import { ATTRIBUTE_LABELS, computeDerivedStats, formatMod, getModifier } from '../engine/dnd';
import { RARITY_META, SLOT_LABELS, formatItemStats } from '../engine/loot';

interface TownShopModalProps {
  mode: 'healer' | 'merchant';
  player: PlayerState;
  onClose: () => void;
  onHealFree: () => void;
  onBuyBlessing: () => void;
  onBuyConsumable: (
    item: 'healthPotion' | 'manaPotion' | 'suddenDeathRune' | 'antidote',
    cost: number
  ) => void;
  onBuyMysteryGear: () => void;
  onSellItem: (itemId: string) => void;
  onSellAllCommon: () => void;
}

export const TownModal: React.FC<TownShopModalProps> = ({
  mode,
  player,
  onClose,
  onHealFree,
  onBuyBlessing,
  onBuyConsumable,
  onBuyMysteryGear,
  onSellItem,
  onSellAllCommon,
}) => {
  const derived = computeDerivedStats(player);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[92dvh] bg-[#161b26] border border-slate-700 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              {mode === 'healer' ? 'Templo de Thaisgard' : 'Forja e Loja do Ferreiro Sam'}
            </h2>
            <p className="text-xs text-slate-400 font-mono">
              Ouro: {player.gold} gp · HP {player.hp}/{derived.maxHp} · MP {player.mp}/{derived.maxMp}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {mode === 'healer' ? (
            <>
              <p className="text-sm text-slate-300 leading-relaxed">
                "Descanse um instante, aventureiro. A luz sagrada restaura suas forças sem custo algum."
              </p>

              <button
                type="button"
                onClick={onHealFree}
                className="w-full min-h-[52px] px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Heart className="w-4 h-4" />
                <span>Restaurar Vida e Mana (Grátis)</span>
              </button>

              <div className="p-4 rounded-xl bg-[#11151e] border border-slate-800 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-indigo-300">Bênção de Thaisgard</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Concede +2 ATK, +2 CA e +15% qualidade de loot pelas próximas 5 batalhas.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={player.gold < 45}
                  onClick={onBuyBlessing}
                  className="w-full min-h-[46px] px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-45 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Receber Bênção (45 gp)</span>
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Buy Supplies */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-300">Comprar Suprimentos</h3>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key: 'healthPotion' as const, label: 'Poção de Vida', cost: 20, count: player.consumables.healthPotion },
                    { key: 'manaPotion' as const, label: 'Poção de Mana', cost: 20, count: player.consumables.manaPotion },
                    { key: 'suddenDeathRune' as const, label: 'Runa SD', cost: 45, count: player.consumables.suddenDeathRune },
                    { key: 'antidote' as const, label: 'Antídoto', cost: 15, count: player.consumables.antidote },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      disabled={player.gold < item.cost}
                      onClick={() => onBuyConsumable(item.key, item.cost)}
                      className="min-h-[54px] p-2.5 rounded-xl bg-[#11151e] hover:bg-[#1c2333] disabled:opacity-45 border border-slate-800 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-100">
                        <span>{item.label}</span>
                        <span className="text-amber-400 font-mono">{item.cost} gp</span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                        Na mochila: ×{item.count}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Forge Mystery Procedural Item */}
              <div className="p-3.5 rounded-xl bg-[#11151e] border border-amber-500/35 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-amber-300">Forjar Equipamento Procedural</h3>
                    <p className="text-xs text-slate-400">
                      Cria um item Incomum ou superior escalado para o Nível {player.level}.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={player.gold < 75 || player.inventory.length >= 24}
                  onClick={onBuyMysteryGear}
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
                >
                  Forjar Agora (75 gp)
                </button>
              </div>

              {/* Sell Backpack Loot */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Vender Loot da Mochila ({player.inventory.length})
                  </h3>
                  {player.inventory.some((i) => i.rarity === 'common') && (
                    <button
                      type="button"
                      onClick={onSellAllCommon}
                      className="text-xs font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
                    >
                      Vender todos Comuns
                    </button>
                  )}
                </div>

                {player.inventory.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">Nenhum equipamento para vender.</p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {player.inventory.map((item) => (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-xl bg-[#10141d] border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className={`text-xs font-semibold truncate ${RARITY_META[item.rarity].colorClass}`}>
                            {item.name}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {SLOT_LABELS[item.slot]} · {formatItemStats(item.stats).slice(0, 2).join(', ')}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSellItem(item.id)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-amber-300 font-mono font-bold text-xs flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                        >
                          <Coins className="w-3.5 h-3.5" />
                          <span>+{item.value}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface DndEventModalProps {
  modal: ActiveEventModal;
  player: PlayerState;
  omen: ZoneOmen;
  onRollCheck: () => void;
  onClose: () => void;
}

export const DndEventModal: React.FC<DndEventModalProps> = ({
  modal,
  player,
  omen,
  onRollCheck,
  onClose,
}) => {
  const derived = computeDerivedStats(player);
  const statMeta = ATTRIBUTE_LABELS[modal.statUsed];
  const statMod = getModifier(derived.totalAttributes[modal.statUsed]);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md max-h-[92dvh] overflow-y-auto bg-[#161b26] border border-slate-700 rounded-t-3xl sm:rounded-2xl p-5 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-mono text-amber-400">
              Teste de D&D · {modal.entity.kind === 'chest' ? 'Baú Trancado' : 'Santuário Antigo'}
            </p>
            <h2 className="text-lg font-bold text-slate-100 mt-0.5">{modal.entity.name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {modal.phase === 'prompt' ? (
          <>
            <p className="text-sm text-slate-300 leading-relaxed">
              {modal.entity.kind === 'chest'
                ? `Este baú possui tranca antiga e possível armadilha. Faça um teste de ${statMeta.name} (${statMeta.short}) contra CD ${modal.dc} para abrir sem perigo e saquear loot raro.`
                : `Energias ancestrais pulsam neste altar. Faça um teste de ${statMeta.name} (${statMeta.short}) contra CD ${modal.dc} para canalizar uma Bênção de Combate.`}
            </p>

            <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-[#10141d] border border-slate-800 text-center font-mono tabular-nums">
              <div>
                <div className="text-[10px] text-slate-400">Dificuldade</div>
                <div className="text-base font-bold text-amber-300">CD {modal.dc}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Seu Bônus</div>
                <div className="text-base font-bold text-emerald-400">
                  {formatMod(statMod)} {statMeta.short}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Presságio</div>
                <div className="text-xs font-bold text-sky-300 mt-1">
                  {omen.hasAdvantageOnChecks ? 'Vantagem (2d20)' : 'Normal (1d20)'}
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm cursor-pointer"
              >
                Recuar
              </button>
              <button
                type="button"
                onClick={onRollCheck}
                className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Dices className="w-4 h-4" />
                <span>Rolar d20</span>
              </button>
            </div>
          </>
        ) : modal.rollResult ? (
          <>
            <div className="p-4 rounded-xl bg-[#10141d] border border-slate-800 text-center space-y-1.5">
              <div className="text-xs font-mono text-slate-400">
                d20 [{modal.rollResult.raw}
                {modal.rollResult.secondRoll !== undefined ? ` / ${modal.rollResult.secondRoll}` : ''}] {formatMod(modal.rollResult.modifier)} ={' '}
                <strong className="text-slate-100">{modal.rollResult.total}</strong> vs CD {modal.dc}
              </div>
              <div
                className={`text-xl font-bold font-mono ${
                  modal.rollResult.critical === 'nat20'
                    ? 'text-amber-300'
                    : modal.rollResult.success
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {modal.rollResult.critical === 'nat20'
                  ? 'CRÍTICO NATURAL 20!'
                  : modal.rollResult.critical === 'nat1'
                  ? 'FALHA CRÍTICA (1)!'
                  : modal.rollResult.success
                  ? 'SUCESSO!'
                  : 'FALHA'}
              </div>
            </div>

            <p className="text-sm text-slate-200 leading-relaxed">{modal.rollResult.outcomeText}</p>

            {modal.rollResult.rewardItem && (
              <div
                className={`p-3 rounded-xl border ${RARITY_META[modal.rollResult.rewardItem.rarity].borderClass} ${RARITY_META[modal.rollResult.rewardItem.rarity].bgClass}`}
              >
                <div className={`text-sm font-semibold ${RARITY_META[modal.rollResult.rewardItem.rarity].colorClass}`}>
                  {modal.rollResult.rewardItem.name}
                </div>
                <div className="text-xs font-mono text-slate-300 mt-0.5">
                  {formatItemStats(modal.rollResult.rewardItem.stats).join(' · ')}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Continuar
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
};

interface DefeatModalProps {
  player: PlayerState;
  onRespawnTown: () => void;
  onNewGame: () => void;
}

export const DefeatModal: React.FC<DefeatModalProps> = ({
  player,
  onRespawnTown,
  onNewGame,
}) => {
  const goldPenalty = Math.floor(player.gold * 0.15);
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-[#161b26] border border-rose-500/50 rounded-2xl p-6 text-center space-y-4 shadow-2xl">
        <div className="w-12 h-12 mx-auto rounded-full bg-rose-500/15 border border-rose-500/40 flex items-center justify-center">
          <ShieldAlert className="w-6 h-6 text-rose-400" />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-rose-300">Você Foi Derrotado</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Os guardas resgataram {player.name} e levaram você de volta ao Templo de Thaisgard. Você perdeu {goldPenalty} gp no resgate, mas manteve seu nível e equipamentos.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={onRespawnTown}
            className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
          >
            Ressuscitar no Templo
          </button>
          <button
            type="button"
            onClick={onNewGame}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm cursor-pointer"
          >
            Menu Inicial
          </button>
        </div>
      </div>
    </div>
  );
};

interface PuzzleModalProps {
  modal: ActivePuzzleModal;
  onSolve: (modal: ActivePuzzleModal) => void;
  onClose: () => void;
}

export const PuzzleModal: React.FC<PuzzleModalProps> = ({ modal, onSolve, onClose }) => {
  const [sequence, setSequence] = useState<string[]>([]);
  const [selectedDeduction, setSelectedDeduction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [solved, setSolved] = useState(false);

  const expectedLen = modal.expectedSequence?.length ?? 3;

  const handlePickSequence = (id: string) => {
    if (solved) return;
    if (sequence.includes(id)) return;
    const next = [...sequence, id];
    setSequence(next);
    setFeedback(null);

    if (next.length === expectedLen && modal.expectedSequence) {
      const ok = modal.expectedSequence.every((val, idx) => next[idx] === val);
      if (ok) {
        setSolved(true);
        setFeedback({ type: 'success', text: modal.rewardText });
        onSolve(modal);
      } else {
        setFeedback({
          type: 'error',
          text: 'As runas piscam em vermelho e retornam à posição inicial. Leia o enigma ou procure a pista na região!',
        });
        window.setTimeout(() => {
          setSequence([]);
        }, 700);
      }
    }
  };

  const handleSubmitDeduction = () => {
    if (!selectedDeduction || solved) return;
    if (selectedDeduction === modal.correctOptionId) {
      setSolved(true);
      setFeedback({ type: 'success', text: modal.rewardText });
      onSolve(modal);
    } else {
      setFeedback({
        type: 'error',
        text: 'O Espelho turva-se em silêncio — essa não é a verdade completa. Releia as pistas coletadas no Caderno de Investigação.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/78 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[92dvh] bg-[#161b26] border border-amber-500/45 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-800 shrink-0">
          <div>
            <p className="text-[11px] font-mono text-amber-400">{modal.subtitle}</p>
            <h2 className="text-base sm:text-lg font-bold text-slate-100 mt-0.5">{modal.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar enigma"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          <p className="text-sm text-slate-200 leading-relaxed">{modal.riddle}</p>

          {/* Investigation Clue Hint */}
          <div
            className={`p-3 rounded-xl border text-xs leading-relaxed flex items-start gap-2 ${
              modal.hasRequiredClue
                ? 'bg-emerald-950/35 border-emerald-500/45 text-emerald-200'
                : 'bg-sky-950/30 border-sky-500/35 text-sky-200'
            }`}
          >
            <Search className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{modal.clueHint}</span>
          </div>

          {modal.mode === 'sequence' ? (
            <div className="space-y-3">
              {/* Visual Sequence Slots */}
              <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: expectedLen }).map((_, idx) => {
                  const chosenId = sequence[idx];
                  const opt = modal.options.find((o) => o.id === chosenId);
                  return (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-xl border text-center ${
                        opt
                          ? 'bg-amber-950/40 border-amber-400/70 text-amber-200'
                          : 'bg-[#10141d] border-slate-800 text-slate-500'
                      }`}
                    >
                      <div className="text-[10px] font-mono">{idx + 1}º Passo</div>
                      <div className="text-sm font-bold mt-0.5 truncate">
                        {opt ? `${opt.symbol ?? ''} ${opt.label.replace(/^(Disco|Brasão|Alavanca)\s+(do|da|das|de)\s+/i, '')}` : '—'}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tapable Rune / Lever Buttons */}
              <div className="grid grid-cols-2 gap-2">
                {modal.options.map((opt) => {
                  const pickedIdx = sequence.indexOf(opt.id);
                  const picked = pickedIdx !== -1;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={solved || picked}
                      onClick={() => handlePickSequence(opt.id)}
                      className={`min-h-[52px] px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer touch-manipulation flex items-center justify-between gap-2 ${
                        picked
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-[#111622] hover:bg-[#1b2335] border-slate-700 text-slate-100'
                      }`}
                    >
                      <span className="text-sm font-semibold flex items-center gap-2 truncate">
                        {opt.symbol && <span className="text-base">{opt.symbol}</span>}
                        <span className="truncate">{opt.label}</span>
                      </span>
                      {picked && (
                        <span className="font-mono text-xs font-bold text-amber-300 shrink-0">
                          #{pickedIdx + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {!solved && sequence.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSequence([]);
                    setFeedback(null);
                  }}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Limpar Sequência</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {modal.options.map((opt) => {
                const active = selectedDeduction === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={solved}
                    onClick={() => {
                      setSelectedDeduction(opt.id);
                      setFeedback(null);
                    }}
                    className={`w-full p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                        : 'bg-[#111622] hover:bg-[#1a2234] border-slate-700 text-slate-200'
                    }`}
                  >
                    <div className="text-sm font-semibold leading-snug">{opt.label}</div>
                    {opt.detail && (
                      <div className="text-[11px] text-slate-400 mt-0.5">{opt.detail}</div>
                    )}
                  </button>
                );
              })}

              {!solved && (
                <button
                  type="button"
                  disabled={!selectedDeduction}
                  onClick={handleSubmitDeduction}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-bold text-sm cursor-pointer transition-colors"
                >
                  Declarar Conclusão ao Espelho
                </button>
              )}
            </div>
          )}

          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs leading-relaxed flex items-start gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-950/45 border-emerald-500/60 text-emerald-200'
                  : 'bg-rose-950/40 border-rose-500/50 text-rose-200'
              }`}
            >
              {feedback.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />}
              <span>{feedback.text}</span>
            </div>
          )}

          {solved && (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Continuar Exploração
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

