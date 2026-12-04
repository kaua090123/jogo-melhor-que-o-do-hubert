import React from 'react';
import type { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  onRespawn: () => void;
  onSkipCutscene: () => void;
  onOpenInventory: () => void;
  onOpenPause: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onRespawn,
  onSkipCutscene,
  onOpenInventory,
  onOpenPause,
}) => {
  if (hud.screen !== 'playing') return null;

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));
  const manaPct = Math.max(0, Math.min(100, (hud.mana / Math.max(1, hud.maxMana)) * 100));
  const inFullCutscene = Boolean(hud.cutscene?.active);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Regular Gameplay HUD (hidden cleanly during full cinematic cutscenes) */}
      {!inFullCutscene && (
        <>
          {/* Top-Left Player Bars */}
          <div className="absolute top-4 left-4 w-72 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#ece6dc]">
              <span className="font-semibold truncate">{hud.playerName}</span>
              <span className="font-mono-num text-[#b58f56]">
                Nív. {hud.level} · {hud.className}
              </span>
            </div>

            {/* HP */}
            <div className="bg-[#121015]/90 border border-white/15 h-3.5 relative">
              <div className="h-full bg-[#991b1b] transition-[width] duration-75" style={{ width: `${hpPct}%` }} />
              <span className="absolute inset-0 flex items-center justify-end pr-1.5 text-[10px] font-mono-num text-[#f2ece1]">
                {hud.hp} / {hud.maxHp}
              </span>
            </div>

            {/* Stamina */}
            <div className="bg-[#121015]/90 border border-white/15 h-2.5 relative">
              <div className="h-full bg-[#15803d] transition-[width] duration-75" style={{ width: `${stamPct}%` }} />
              <span className="absolute inset-0 flex items-center justify-end pr-1.5 text-[9px] font-mono-num text-[#dcfce7]">
                {hud.stamina}
              </span>
            </div>

            {/* Mana */}
            <div className="bg-[#121015]/90 border border-white/15 h-2.5 relative">
              <div className="h-full bg-[#0369a1] transition-[width] duration-75" style={{ width: `${manaPct}%` }} />
              <span className="absolute inset-0 flex items-center justify-end pr-1.5 text-[9px] font-mono-num text-[#e0f2fe]">
                {hud.mana}
              </span>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-[#c4bdb0] pt-0.5 font-mono-num">
              <span>[1] Cura: {hud.healCharges}/{hud.maxHealCharges}</span>
              {hud.isGuarding && <span className="text-[#fbbf24]">Bloqueando</span>}
              {hud.isOverencumbered && <span className="text-[#f87171]">Sobrepeso</span>}
            </div>
          </div>

          {/* Top-Right Region, Time & Quick Actions */}
          <div className="absolute top-4 right-4 text-right space-y-1 pointer-events-auto">
            <div className="font-display text-sm text-[#f2ece1] tracking-wide">{hud.regionName}</div>
            <div className="text-[11px] text-[#a69f92]">{hud.timeLabel}</div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={onOpenInventory}
                className="px-2.5 py-1 text-[11px] bg-[#141318]/90 border border-white/15 text-[#ece6dc] hover:border-[#b58f56] cursor-pointer"
              >
                Inventário [Tab]
              </button>
              <button
                onClick={onOpenPause}
                className="px-2.5 py-1 text-[11px] bg-[#141318]/90 border border-white/15 text-[#ece6dc] hover:border-[#b58f56] cursor-pointer"
              >
                Menu [Esc]
              </button>
            </div>
          </div>

          {/* Top-Center Boss Health Bar */}
          {hud.boss && hud.boss.active && (
            <div className="absolute top-5 left-1/2 -translate-x-1/2 w-[min(620px,88vw)]">
              <div className="text-center mb-1">
                <div className="font-display text-base md:text-lg text-[#f2ece1] tracking-widest">
                  {hud.boss.name}
                </div>
                <div className="text-[11px] text-[#b58f56] tracking-wider">{hud.boss.subtitle}</div>
              </div>
              <div className="bg-[#121015]/95 border border-[#b58f56]/50 h-4 relative">
                <div
                  className="h-full bg-[#b91c1c] transition-[width] duration-100"
                  style={{ width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[10px] font-mono-num text-[#f2ece1]">
                  {hud.boss.hp} / {hud.boss.maxHp}
                </span>
              </div>
              <div className="flex justify-between text-[11px] text-[#c4bdb0] mt-1 font-mono-num">
                <span>Postura: {hud.boss.poise}/{hud.boss.maxPoise}</span>
                <span className="text-[#fca5a5]">{hud.boss.currentAttackLabel}</span>
              </div>
            </div>
          )}

          {/* Lock-on Reticle */}
          {hud.lockedTarget && hud.lockedTarget.visible && (
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: hud.lockedTarget.screenX, top: hud.lockedTarget.screenY }}
            >
              <div className="w-6 h-6 border-2 border-[#f59e0b] rotate-45 mx-auto" />
              <div className="mt-1 bg-[#0b0a0c]/90 px-2 py-0.5 text-[10px] text-center whitespace-nowrap border border-white/15">
                {hud.lockedTarget.name} · {hud.lockedTarget.hp}/{hud.lockedTarget.maxHp}
              </div>
            </div>
          )}

          {/* Center Interaction Prompt */}
          {hud.prompt && !hud.isDead && (
            <div className="absolute bottom-28 left-1/2 -translate-x-1/2 bg-[#141318]/95 border border-[#b58f56]/70 px-4 py-1.5 text-xs text-[#f2ece1]">
              {hud.prompt.label}
            </div>
          )}

          {/* Toast Feed */}
          {hud.toastMessage && (
            <div className="absolute bottom-40 left-1/2 -translate-x-1/2 bg-[#141318]/95 border border-white/20 px-4 py-1.5 text-xs text-[#fbbf24]">
              {hud.toastMessage}
            </div>
          )}

          {/* Bottom-Left Equipped Gear & Skills */}
          <div className="absolute bottom-4 left-4 flex items-end gap-2">
            <div className="bg-[#141318]/90 border border-white/15 px-3 py-2 text-xs space-y-0.5 min-w-44">
              <div className="text-[#f2ece1] font-semibold truncate">{hud.equippedWeaponName}</div>
              <div className="text-[#9c9589] text-[11px] truncate">
                {hud.equippedShieldName ? `Escudo: ${hud.equippedShieldName}` : 'Sem escudo'}
              </div>
              {hud.equippedSpellName && (
                <div className="text-[#7dd3fc] text-[11px] truncate">[4] {hud.equippedSpellName}</div>
              )}
            </div>

            <div className="bg-[#141318]/90 border border-white/15 px-3 py-2 text-xs font-mono-num">
              <div className="text-[#b58f56]">[Q] {hud.skillQName}</div>
              <div className="text-[11px] text-[#c4bdb0]">
                {hud.skillQCooldown > 0 ? `Recarga: ${hud.skillQCooldown}s` : 'Pronta'}
              </div>
            </div>

            <div className="bg-[#141318]/90 border border-white/15 px-3 py-2 text-xs font-mono-num">
              <div className="text-[#b58f56]">[R] {hud.skillRName}</div>
              <div className="text-[11px] text-[#c4bdb0]">
                {hud.skillRCooldown > 0 ? `Recarga: ${hud.skillRCooldown}s` : 'Pronta'}
              </div>
            </div>
          </div>

          {/* Bottom-Right Currency & Key Items */}
          <div className="absolute bottom-4 right-4 bg-[#141318]/90 border border-white/15 px-4 py-2 text-right font-mono-num space-y-0.5">
            <div className="text-sm text-[#f59e0b] font-semibold">
              {hud.fragments} Fragmentos de Eryndor
            </div>
            <div className="text-[11px] text-[#4ade80]">
              Almas da Natureza: {hud.natureSouls} / 3
            </div>
            {hud.activeSummons > 0 && (
              <div className="text-[11px] text-[#5eead4]">
                Invocações: {hud.activeSummons} / {hud.maxSummons}
              </div>
            )}
            {hud.bloodstainActive && (
              <div className="text-[11px] text-[#fbbf24]">
                Cinzas caídas: {hud.bloodstainAmount} aguardando recuperação
              </div>
            )}
          </div>
        </>
      )}

      {/* Cutscene Letterbox, District Signboards, Dialogue Box & Skip */}
      {hud.cutscene && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
          <div className="bg-[#09080a]/92 py-4 px-8 text-center border-b-2 border-[#b58f56]/45">
            <div className="font-display text-2xl md:text-4xl font-bold text-[#f5ebd6] tracking-[0.18em]">
              {hud.cutscene.title}
            </div>
            <div className="text-xs md:text-sm text-[#d6b77f] tracking-widest mt-1">
              {hud.cutscene.subtitle}
            </div>
          </div>

          {hud.cutscene.active && (
            <div className="bg-[#09080a]/94 py-4 px-6 md:px-10 flex flex-col sm:flex-row items-center justify-between gap-4 border-t-2 border-[#6e5534] pointer-events-auto">
              <div className="flex items-center gap-3 text-sm text-[#ece6dc]">
                {hud.cutscene.speaker && (
                  <span className="px-2.5 py-1 bg-[#2b2116] border border-[#c8a263] text-[#f5ebd6] font-semibold text-xs shrink-0">
                    {hud.cutscene.speaker}:
                  </span>
                )}
                <span className="leading-relaxed">{hud.cutscene.caption}</span>
              </div>
              {hud.cutscene.canSkip !== false && (
                <button
                  onClick={onSkipCutscene}
                  className="px-4 py-2 text-xs bg-[#1d1712] border border-[#c8a263] text-[#f5ebd6] hover:bg-[#c8a263] hover:text-[#0b0a0c] transition-colors shrink-0 cursor-pointer"
                >
                  Pular Cena [Espaço]
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Boss Victory Banner */}
      {hud.victoryBanner && (
        <div className="fixed inset-x-0 top-1/3 -translate-y-1/2 flex justify-center pointer-events-none">
          <div className="bg-[#0e0d11]/95 border-y border-[#b58f56] px-12 py-5 text-center">
            <div className="font-display text-3xl text-[#f59e0b] tracking-widest">
              GUARDIÃO ABATIDO
            </div>
            <div className="text-xs text-[#ece6dc] mt-1">
              Martelo do Coração Enraizado obtido no inventário
            </div>
          </div>
        </div>
      )}

      {/* Death Screen */}
      {hud.isDead && (
        <div className="fixed inset-0 z-30 bg-[#070506]/90 flex flex-col items-center justify-center p-6 pointer-events-auto">
          <div className="font-display text-5xl text-[#b91c1c] tracking-widest">VOCÊ MORREU</div>
          <p className="text-sm text-[#c4bdb0] mt-2">{hud.deathReason}</p>
          {hud.bloodstainActive && (
            <p className="text-xs text-[#f59e0b] mt-3 font-mono-num">
              {hud.bloodstainAmount} Fragmentos de Eryndor ficaram no local da queda.
            </p>
          )}
          <button
            onClick={onRespawn}
            className="mt-8 px-6 py-3 bg-[#b58f56] text-[#0b0a0c] font-semibold text-sm hover:bg-[#cca66b] cursor-pointer"
          >
            Despertar no Último Santuário
          </button>
        </div>
      )}
    </div>
  );
};
