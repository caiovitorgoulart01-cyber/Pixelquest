import React, { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Dices,
  Download,
  Play,
  Shield,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type { VocationId } from '../types/game';
import { VOCATIONS } from '../engine/dnd';
import { drawHero } from '../engine/pixelArt';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';

const NATIVE_APK_DOWNLOAD_URL =
  'https://github.com/caiovitorgoulart01-cyber/Pixelquest/releases/latest/download/CronicasDeThaisgard-native-offline.apk';

export interface SaveSlotSummary {
  slotIndex: number;
  name: string;
  level: number;
  vocation: VocationId;
  zoneName: string;
  gold: number;
  savedAt?: number;
}

interface TitleScreenProps {
  saveSlots: (SaveSlotSummary | null)[];
  onStartNewGame: (slotIndex: number, name: string, vocation: VocationId) => void;
  onContinueSlot: (slotIndex: number) => void;
  onDeleteSlot: (slotIndex: number) => void;
}

function formatSavedDate(ts?: number): string {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm} ${hh}:${min}`;
  } catch {
    return '';
  }
}

const VocationPreviewCanvas: React.FC<{ vocation: VocationId }> = ({ vocation }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawHero(ctx, 4, 4, 56, vocation, 'down', 0);
  }, [vocation]);

  return (
    <canvas
      ref={ref}
      width={64}
      height={64}
      className="w-12 h-12 sm:w-14 sm:h-14 pixelated shrink-0 bg-[#10141d] rounded-lg border border-slate-700/80"
    />
  );
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveSlots,
  onStartNewGame,
  onContinueSlot,
  onDeleteSlot,
}) => {
  const firstEmpty = saveSlots.findIndex((s) => s === null);
  const [targetSlot, setTargetSlot] = useState<number>(firstEmpty >= 0 ? firstEmpty : 0);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<number | null>(null);
  const [heroName, setHeroName] = useState('Aventureiro');
  const [selectedVocation, setSelectedVocation] = useState<VocationId>('knight');

  // Keep targetSlot defaulting to a free slot when a slot is deleted
  useEffect(() => {
    if (saveSlots[targetSlot] !== null) {
      const nextEmpty = saveSlots.findIndex((s) => s === null);
      if (nextEmpty >= 0) setTargetSlot(nextEmpty);
    }
  }, [saveSlots, targetSlot]);

  const vocationList: VocationId[] = ['knight', 'paladin', 'sorcerer'];
  const targetOccupied = saveSlots[targetSlot];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = heroName.trim() || 'Aventureiro';
    onStartNewGame(targetSlot, cleaned, selectedVocation);
  };

  return (
    <div className="min-h-screen w-full bg-[#10131a] text-slate-100 flex flex-col">
      <OfflineIndicator />
      <div className="flex-1 flex items-center justify-center px-4 py-6 sm:py-10">
        <div className="w-full max-w-4xl space-y-5">
          {/* Title Banner */}
          <header className="text-center space-y-3">
            <div className="inline-flex flex-wrap items-center justify-center gap-2 text-xs text-amber-400 font-mono">
              <span>Exploração 2D Pixel Art</span>
              <span aria-hidden="true">·</span>
              <span>Combate Hack-and-Slash em Turnos</span>
              <span aria-hidden="true">·</span>
              <span>Motor D&D d20</span>
            </div>
            <h1
              className="text-2xl sm:text-4xl font-bold text-slate-50 tracking-tight leading-snug text-balance"
              style={{ fontFamily: 'var(--font-pixel)' }}
            >
              Crônicas de Thaisgard
            </h1>
            <p className="text-sm sm:text-base text-slate-400 max-w-2xl mx-auto leading-relaxed">
              Explore zonas em pixel art no estilo Game Boy Color, enfrente monstros clássicos em turnos táticos, role o d20 do ambiente e colete equipamentos procedurais.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <a
                href={NATIVE_APK_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/50 text-emerald-300 font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Baixar APK Android (Offline)</span>
              </a>
              <PWAInstallButton />
            </div>
          </header>

          {/* 3-Slot Multi-Player Saves Section */}
          <section className="p-4 sm:p-5 rounded-2xl bg-[#161b26] border border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-400 shrink-0" />
                <h2 className="text-sm sm:text-base font-bold text-slate-100">
                  Slots de Save (até 3 jogadores)
                </h2>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                {saveSlots.filter(Boolean).length}/3 ocupados
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {saveSlots.map((slot, idx) => {
                const isSelectedTarget = targetSlot === idx;
                const isConfirmingDel = confirmDeleteSlot === idx;

                if (!slot) {
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setTargetSlot(idx);
                        setConfirmDeleteSlot(null);
                      }}
                      className={`p-3.5 rounded-xl border border-dashed text-left transition-all cursor-pointer flex flex-col justify-between gap-2 min-h-[116px] ${
                        isSelectedTarget
                          ? 'bg-amber-500/10 border-amber-400 text-amber-200'
                          : 'bg-[#111620] border-slate-700/80 hover:border-slate-500 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold">SLOT {idx + 1}</span>
                        <UserPlus className="w-4 h-4 opacity-80" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-200">Espaço Livre</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {isSelectedTarget
                            ? 'Selecionado para Nova Aventura abaixo'
                            : 'Toque para criar novo personagem aqui'}
                        </p>
                      </div>
                    </button>
                  );
                }

                return (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-xl border bg-[#121722] flex flex-col justify-between gap-3 ${
                      isSelectedTarget ? 'border-amber-400/70' : 'border-slate-700/90'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <VocationPreviewCanvas vocation={slot.vocation} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-mono font-bold text-amber-400">
                            SLOT {idx + 1}
                          </span>
                          {slot.savedAt && (
                            <span className="text-[10px] font-mono text-slate-500">
                              {formatSavedDate(slot.savedAt)}
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-slate-100 truncate">{slot.name}</p>
                        <p className="text-[11px] text-slate-300 truncate">
                          Nv.{slot.level} · {VOCATIONS[slot.vocation].name}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {slot.zoneName} · {slot.gold}gp
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteSlot(null);
                          onContinueSlot(idx);
                        }}
                        className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Continuar</span>
                      </button>

                      {isConfirmingDel ? (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteSlot(null);
                            onDeleteSlot(idx);
                          }}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] cursor-pointer whitespace-nowrap"
                        >
                          Confirmar?
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSlot(idx)}
                          aria-label={`Apagar Slot ${idx + 1}`}
                          title="Apagar este save"
                          className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#1c2332] hover:bg-rose-950/70 border border-slate-700 hover:border-rose-500/60 text-slate-300 hover:text-rose-300 transition-colors cursor-pointer flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* New Character Form */}
          <form
            onSubmit={handleSubmit}
            className="p-5 sm:p-6 rounded-2xl bg-[#161b26] border border-slate-800 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex-1 space-y-1.5">
                <label htmlFor="hero-name" className="block text-sm font-semibold text-slate-200">
                  Nome do Novo Herói
                </label>
                <input
                  id="hero-name"
                  type="text"
                  maxLength={18}
                  value={heroName}
                  onChange={(e) => setHeroName(e.target.value)}
                  placeholder="Digite o nome do jogador"
                  className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-[#0e121a] border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-300">
                  Salvar no Slot:
                </span>
                <div className="flex items-center gap-1.5">
                  {[0, 1, 2].map((idx) => {
                    const occupied = saveSlots[idx] !== null;
                    const active = targetSlot === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setTargetSlot(idx)}
                        className={`min-h-[42px] px-3 rounded-lg border text-xs font-mono font-bold cursor-pointer transition-colors ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                            : 'bg-[#0e121a] border-slate-700 text-slate-400 hover:border-slate-500'
                        }`}
                      >
                        Slot {idx + 1}
                        {occupied ? ' •' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {targetOccupied && (
              <div className="px-3.5 py-2 rounded-lg bg-amber-500/10 border border-amber-500/40 text-xs text-amber-200">
                Atenção: iniciar no <strong>Slot {targetSlot + 1}</strong> vai substituir o save de{' '}
                <strong>{targetOccupied.name}</strong> (Nv.{targetOccupied.level}). Escolha outro slot livre se quiser manter os dois.
              </div>
            )}

            <div className="space-y-2.5">
              <span className="block text-sm font-semibold text-slate-200">
                Escolha sua Vocação
              </span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {vocationList.map((vid) => {
                  const v = VOCATIONS[vid];
                  const active = selectedVocation === vid;
                  const Icon = vid === 'knight' ? Shield : vid === 'paladin' ? Crosshair : Sparkles;

                  return (
                    <button
                      key={vid}
                      type="button"
                      onClick={() => setSelectedVocation(vid)}
                      className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-3 ${
                        active
                          ? 'bg-[#1f2738] border-amber-400 ring-1 ring-amber-400/50'
                          : 'bg-[#121721] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <VocationPreviewCanvas vocation={vid} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${active ? 'text-amber-400' : 'text-slate-400'}`}
                            />
                            <span className="font-bold text-slate-100 text-base truncate">
                              {v.name}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 truncate">{v.subtitle}</p>
                        </div>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed flex-1">
                        {v.description}
                      </p>

                      <div className="pt-2 border-t border-slate-800/80 grid grid-cols-3 gap-1 text-[11px] font-mono tabular-nums text-slate-300">
                        <span>HP {v.baseHp}</span>
                        <span>MP {v.baseMp}</span>
                        <span>
                          {vid === 'knight'
                            ? 'FOR 15'
                            : vid === 'paladin'
                            ? 'DES 15'
                            : 'INT 16'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-1 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs text-slate-400 flex items-center gap-2">
                <Dices className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Cada slot guarda o progresso separado no dispositivo.</span>
              </div>
              <button
                type="submit"
                className="w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Iniciar no Slot {targetSlot + 1}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
