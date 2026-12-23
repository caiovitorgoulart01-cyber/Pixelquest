import React, { useEffect, useRef, useState } from 'react';
import { Dices, Download, Play, RotateCcw, Shield, Sparkles, Crosshair } from 'lucide-react';
import type { VocationId } from '../types/game';
import { VOCATIONS } from '../engine/dnd';
import { drawHero } from '../engine/pixelArt';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';

const NATIVE_APK_DOWNLOAD_URL =
  'https://github.com/caiovitorgoulart01-cyber/Pixelquest/releases/latest/download/CronicasDeThaisgard-native-offline.apk';

interface TitleScreenProps {
  hasSavedGame: boolean;
  savedSummary?: { name: string; level: number; vocation: VocationId; zoneName: string };
  onStartNewGame: (name: string, vocation: VocationId) => void;
  onContinueGame: () => void;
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
      className="w-14 h-14 pixelated shrink-0 bg-[#10141d] rounded-lg border border-slate-700/80"
    />
  );
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSavedGame,
  savedSummary,
  onStartNewGame,
  onContinueGame,
}) => {
  const [heroName, setHeroName] = useState('Aventureiro');
  const [selectedVocation, setSelectedVocation] = useState<VocationId>('knight');

  const vocationList: VocationId[] = ['knight', 'paladin', 'sorcerer'];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = heroName.trim() || 'Aventureiro';
    onStartNewGame(cleaned, selectedVocation);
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

        {/* Continue Saved Game Option */}
        {hasSavedGame && savedSummary && (
          <div className="p-4 rounded-2xl bg-[#171c27] border border-amber-500/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <VocationPreviewCanvas vocation={savedSummary.vocation} />
              <div>
                <p className="text-xs text-amber-400 font-medium">Jornada Salva</p>
                <h2 className="text-base font-bold text-slate-100">
                  {savedSummary.name} · Nível {savedSummary.level}
                </h2>
                <p className="text-xs text-slate-400">
                  {VOCATIONS[savedSummary.vocation].name} · {savedSummary.zoneName}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onContinueGame}
              className="w-full sm:w-auto min-h-[48px] px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Continuar Jogo</span>
            </button>
          </div>
        )}

        {/* New Character Form */}
        <form
          onSubmit={handleSubmit}
          className="p-5 sm:p-6 rounded-2xl bg-[#161b26] border border-slate-800 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex-1 space-y-1.5">
              <label htmlFor="hero-name" className="block text-sm font-semibold text-slate-200">
                Nome do Herói
              </label>
              <input
                id="hero-name"
                type="text"
                maxLength={18}
                value={heroName}
                onChange={(e) => setHeroName(e.target.value)}
                placeholder="Digite o nome do seu herói"
                className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-[#0e121a] border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100 text-sm"
              />
            </div>

            <div className="text-xs text-slate-400 font-mono flex items-center gap-2 pb-1">
              <Dices className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Compatível com toque no celular e teclado (WASD / Setas)</span>
            </div>
          </div>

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
                          <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-amber-400' : 'text-slate-400'}`} />
                          <span className="font-bold text-slate-100 text-base truncate">{v.name}</span>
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
            <p className="text-xs text-slate-400">
              Dica: Visite a Sacerdotisa na vila para cura grátis e o Ferreiro para vender loot procedural.
            </p>
            <button
              type="submit"
              className="w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
            >
              {hasSavedGame ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
              <span>{hasSavedGame ? 'Iniciar Nova Jornada' : 'Começar Aventura'}</span>
            </button>
          </div>
        </form>
        </div>
      </div>
    </div>
  );
};
