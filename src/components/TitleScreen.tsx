import React, { useState } from 'react';
import type { SaveData } from '../game/types';

interface TitleScreenProps {
  existingSave: SaveData | null;
  onContinue: () => void;
  onNewGame: () => void;
  onOpenSettings: () => void;
  onOpenCredits: () => void;
  onOpenTests: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  existingSave,
  onContinue,
  onNewGame,
  onOpenSettings,
  onOpenCredits,
  onOpenTests,
}) => {
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [exitNotice, setExitNotice] = useState<string | null>(null);

  const handleNewJourneyClick = () => {
    setExitNotice(null);
    if (existingSave) {
      setConfirmOverwrite(true);
    } else {
      onNewGame();
    }
  };

  const handleExitClick = () => {
    try {
      window.close();
    } catch {
      // Ignore browser window close restrictions
    }
    setExitNotice('No navegador, feche esta aba para encerrar ou retorne ao menu.');
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-12 pointer-events-none bg-gradient-to-r from-[#09080b]/88 via-[#09080b]/42 to-transparent">
      {/* Main Left Medieval Frame & Menu Column */}
      <div className="max-w-lg pointer-events-auto mt-4 md:mt-8">
        {/* Engraved Crest */}
        <div className="flex items-center gap-3 mb-3">
          <svg width="44" height="44" viewBox="0 0 48 48" fill="none" aria-hidden="true">
            <polygon points="24,3 42,24 24,45 6,24" stroke="#c8a263" strokeWidth="1.8" fill="#141114" />
            <polygon points="24,10 34,24 24,38 14,24" stroke="#856538" strokeWidth="1.2" fill="none" />
            <line x1="24" y1="7" x2="24" y2="41" stroke="#ede5d8" strokeWidth="1.2" />
            <circle cx="24" cy="24" r="3" fill="#d97706" />
          </svg>
          <span className="text-[11px] tracking-[0.28em] text-[#c8a263] uppercase font-semibold">
            Eryndor · Crônicas da Ruptura
          </span>
        </div>

        {/* Metallic Stone-Carved Title Lockup */}
        <div className="border-l-4 border-[#9a7640] pl-4 py-1">
          <h1 className="font-display text-6xl md:text-7xl font-black tracking-[0.14em] leading-none bg-gradient-to-b from-[#f7efe0] via-[#cbb58a] to-[#785e36] bg-clip-text text-transparent drop-shadow-[0_4px_10px_rgba(0,0,0,0.95)]">
            ETHRA
          </h1>
          <div className="flex items-center gap-3 mt-2">
            <span className="h-[1px] w-7 bg-[#9a7640]" />
            <p className="font-display text-sm md:text-lg text-[#d6b77f] tracking-[0.24em] uppercase font-semibold">
              AS CINZAS DO ÚLTIMO MUNDO
            </p>
          </div>
        </div>

        {/* Medieval Dark-Wood & Weathered Metal Button Stack */}
        <div className="mt-8 w-80 flex flex-col gap-2.5 bg-[#15110e]/92 border-2 border-[#6e5534] shadow-[0_14px_34px_rgba(0,0,0,0.85)] p-4">
          <button
            disabled={!existingSave}
            onClick={onContinue}
            className={`w-full px-4 py-3 text-left border-2 transition-colors ${
              existingSave
                ? 'bg-gradient-to-b from-[#3d2e1e] to-[#261d13] border-[#c8a263] text-[#f5ebd6] hover:from-[#4f3b26] hover:to-[#322518] cursor-pointer'
                : 'bg-[#171413] border-[#362e26] text-[#6d655a] cursor-not-allowed'
            }`}
          >
            <div className="font-display text-sm font-bold tracking-[0.16em]">CONTINUAR</div>
            <div className="text-[11px] font-normal mt-0.5 text-[#b5a996]">
              {existingSave
                ? `${existingSave.character.name} · Nível ${existingSave.level}`
                : 'Nenhum progresso salvo encontrado'}
            </div>
          </button>

          <button
            onClick={handleNewJourneyClick}
            className="w-full px-4 py-3 text-left bg-gradient-to-b from-[#2b4024] to-[#1a2915] border-2 border-[#6f9c54] text-[#eef7e6] hover:from-[#37522e] hover:to-[#22351b] transition-colors cursor-pointer"
          >
            <div className="font-display text-sm font-bold tracking-[0.16em]">NOVA JORNADA</div>
            <div className="text-[11px] text-[#b9d4a9] mt-0.5">Escolher raça, classe e despertar na vila</div>
          </button>

          <button
            onClick={() => {
              setExitNotice(null);
              onOpenSettings();
            }}
            className="w-full px-4 py-2.5 text-left bg-[#1d1814] border border-[#5e4a30] text-[#e5dccb] hover:border-[#c8a263] hover:bg-[#261f19] transition-colors cursor-pointer"
          >
            <span className="font-display text-xs font-bold tracking-[0.16em]">CONFIGURAÇÕES</span>
          </button>

          <button
            onClick={() => {
              setExitNotice(null);
              onOpenCredits();
            }}
            className="w-full px-4 py-2.5 text-left bg-[#1d1814] border border-[#5e4a30] text-[#e5dccb] hover:border-[#c8a263] hover:bg-[#261f19] transition-colors cursor-pointer"
          >
            <span className="font-display text-xs font-bold tracking-[0.16em]">CRÉDITOS</span>
          </button>

          <button
            onClick={handleExitClick}
            className="w-full px-4 py-2.5 text-left bg-[#1a1314] border border-[#5c2c2c] text-[#e2b4b4] hover:border-[#b91c1c] hover:bg-[#261819] transition-colors cursor-pointer"
          >
            <span className="font-display text-xs font-bold tracking-[0.16em]">SAIR</span>
          </button>

          {exitNotice && (
            <div className="text-[11px] text-[#e6c284] bg-[#100d0b] border border-[#6e5534] px-3 py-2">
              {exitNotice}
            </div>
          )}
        </div>
      </div>

      {/* Overwrite Save Confirmation Dialog */}
      {confirmOverwrite && (
        <div className="fixed inset-0 z-40 bg-[#070608]/85 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-md bg-[#16120f] border-2 border-[#c8a263] p-6 shadow-[0_18px_45px_rgba(0,0,0,0.9)]">
            <h2 className="font-display text-xl text-[#f5ebd6] tracking-wider">
              SOBRESCREVER JORNADA SALVA?
            </h2>
            <p className="text-xs text-[#c7beae] leading-relaxed mt-3">
              Existe um progresso salvo de{' '}
              <span className="text-[#e2be7d] font-semibold">
                {existingSave?.character.name} (Nível {existingSave?.level})
              </span>
              . Iniciar uma nova jornada substituirá este salvamento ao criar o novo personagem.
            </p>
            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                onClick={() => setConfirmOverwrite(false)}
                className="px-4 py-2 text-xs border border-[#5e4a30] text-[#dcd2c0] hover:border-[#c8a263] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  setConfirmOverwrite(false);
                  onNewGame();
                }}
                className="px-4 py-2 text-xs bg-[#8c3224] border border-[#dc6b57] text-[#fdf2f0] font-semibold hover:bg-[#a63c2c] cursor-pointer"
              >
                Iniciar Nova Jornada
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Controls Strip + Discreet Automated Tests Access */}
      <div className="flex flex-wrap items-center justify-between gap-3 pointer-events-auto">
        <div className="text-[11px] text-[#b8b0a3] bg-[#0d0b0e]/85 border border-[#4a3c2a] px-3 py-1.5">
          WASD Mover · Mouse Câmera · Esq./Meio Ataques · Dir. Bloquear · C Aparar · Espaço Esquiva · Q/R Habilidades · E Interagir · Tab Inventário
        </div>
        <button
          onClick={onOpenTests}
          className="px-3 py-1.5 text-[11px] text-[#86efac] bg-[#121412]/90 border border-[#3f754a] hover:border-[#4ade80] transition-colors cursor-pointer"
        >
          Testes Automatizados
        </button>
      </div>
    </div>
  );
};
