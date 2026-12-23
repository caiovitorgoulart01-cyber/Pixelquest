import React, { useState } from 'react';
import { Download, MoreVertical, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setGuideOpen(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Baixar aplicativo para o celular"
        className={
          compact
            ? `min-h-[36px] sm:min-h-[40px] px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-amber-300 flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${className}`
            : `min-h-[46px] px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/50 text-amber-200 flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap ${className}`
        }
      >
        <Download className="w-4 h-4 shrink-0 text-amber-400" />
        <span>{isInstallable ? 'Instalar App' : compact ? 'Baixar' : 'Baixar no Celular (Chrome)'}</span>
      </button>

      {guideOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#151a24] border border-slate-700 p-5 space-y-4 shadow-2xl text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-100">
                    Instalar no Celular
                  </h2>
                  <p className="text-xs text-slate-400">
                    Jogue em tela cheia, deitado e offline como um app nativo.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Fechar guia de instalação"
                className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!isIOS ? (
              <div className="space-y-3 text-sm text-slate-200">
                <div className="p-3.5 rounded-xl bg-[#10141d] border border-slate-800 space-y-2">
                  <p className="text-xs font-mono font-semibold text-amber-400">
                    No Google Chrome (Android)
                  </p>
                  <ol className="space-y-2 text-xs sm:text-sm text-slate-300 list-decimal list-inside leading-relaxed">
                    <li>
                      Abra o link do jogo diretamente no <strong className="text-slate-100">Chrome</strong> (se estiver em pré-visualização, abra em uma aba própria).
                    </li>
                    <li className="flex items-center gap-1 flex-wrap">
                      <span>Toque no menu</span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-100">
                        <MoreVertical className="w-3.5 h-3.5" />
                      </span>
                      <span>no canto superior direito.</span>
                    </li>
                    <li>
                      Toque em <strong className="text-amber-300">Instalar aplicativo</strong> ou <strong className="text-amber-300">Adicionar à tela inicial</strong>.
                    </li>
                  </ol>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">
                  Após instalado, o ícone <strong className="text-slate-200">Thaisgard</strong> aparece na tela inicial, abre sem barra do navegador e mantém seu save mesmo offline.
                </p>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-slate-200">
                <div className="p-3.5 rounded-xl bg-[#10141d] border border-slate-800 space-y-2">
                  <p className="text-xs font-mono font-semibold text-amber-400">
                    No iPhone / iPad (Safari ou Chrome)
                  </p>
                  <ol className="space-y-2 text-xs sm:text-sm text-slate-300 list-decimal list-inside leading-relaxed">
                    <li className="flex items-center gap-1 flex-wrap">
                      <span>Toque no botão</span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-100">
                        <Share className="w-3.5 h-3.5" />
                      </span>
                      <span>(Compartilhar) na barra do navegador.</span>
                    </li>
                    <li>
                      Role para baixo e toque em <strong className="text-amber-300">Adicionar à Tela de Início</strong>.
                    </li>
                    <li>
                      Toque em <strong className="text-slate-100">Adicionar</strong> no canto superior direito.
                    </li>
                  </ol>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer transition-colors"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="w-full bg-amber-950/90 border-b border-amber-500/40 px-3 py-1.5 text-center text-xs text-amber-200 flex items-center justify-center gap-2 shrink-0">
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>Modo offline — você pode continuar jogando e seu save permanece salvo no aparelho.</span>
    </div>
  );
};
