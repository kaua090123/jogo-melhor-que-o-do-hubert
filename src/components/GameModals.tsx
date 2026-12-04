import React, { useState } from 'react';
import { computeLevelUpCost, computeMaxEquipLoad } from '../game/data/formulas';
import { getItemById, RARITY_COLORS, RARITY_LABELS } from '../game/data/items';
import { SEVEN_GUARDIANS } from '../game/data/lore';
import { buyShopItem, sellShopItem, tryLevelUpAttribute } from '../game/engine/saveSystem';
import type { ActiveModal, AttributeKey, NpcShopState, SaveData, TestCaseResult } from '../game/types';

interface GameModalsProps {
  modal: ActiveModal;
  saveData: SaveData;
  activeNpc: NpcShopState | null;
  activeInscription: { title: string; text: string } | null;
  testResults: TestCaseResult[];
  onClose: () => void;
  onSaveChanged: (refreshModels?: boolean, msg?: string) => void;
  onUseConsumable: (itemId: string) => void;
  onUpdateSettings: (next: SaveData['settings']) => void;
  onReturnToTitle: () => void;
  onRunTests: () => void;
}

const ATTR_LABELS: { key: AttributeKey; label: string; desc: string }[] = [
  { key: 'vitalidade', label: 'Vitalidade', desc: 'Aumenta a Vida máxima.' },
  { key: 'forca', label: 'Força', desc: 'Escala armas pesadas e dano físico.' },
  { key: 'destreza', label: 'Destreza', desc: 'Escala armas ágeis, arcos e defesa elétrica.' },
  { key: 'inteligencia', label: 'Inteligência', desc: 'Escala magias e Mana máxima.' },
  { key: 'espirito', label: 'Espírito', desc: 'Fortalece invocações, curas e Mana.' },
  { key: 'resistencia', label: 'Resistência', desc: 'Aumenta Vigor máximo, Postura e defesas.' },
  { key: 'carga', label: 'Carga', desc: 'Aumenta o peso máximo de equipamento.' },
];

export const GameModals: React.FC<GameModalsProps> = ({
  modal,
  saveData,
  activeNpc,
  activeInscription,
  testResults,
  onClose,
  onSaveChanged,
  onUseConsumable,
  onUpdateSettings,
  onReturnToTitle,
  onRunTests,
}) => {
  const [npcTab, setNpcTab] = useState<'comprar' | 'vender' | 'historia'>('comprar');
  const [feedback, setFeedback] = useState<string | null>(null);

  if (modal === 'none') return null;

  const currentWeight =
    (getItemById(saveData.equippedWeaponId)?.weight ?? 0) +
    (saveData.equippedShieldId ? getItemById(saveData.equippedShieldId)?.weight ?? 0 : 0) +
    (getItemById(saveData.equippedArmorId)?.weight ?? 0);
  const maxWeight = computeMaxEquipLoad(saveData.attributes);

  const handleEquip = (itemId: string) => {
    const def = getItemById(itemId);
    if (!def) return;
    if (def.category === 'arma') {
      saveData.equippedWeaponId = itemId;
      onSaveChanged(true, `Equipado: ${def.name}`);
    } else if (def.category === 'escudo') {
      saveData.equippedShieldId = saveData.equippedShieldId === itemId ? null : itemId;
      onSaveChanged(true, saveData.equippedShieldId ? `Equipado: ${def.name}` : 'Escudo desequipado.');
    } else if (def.category === 'armadura') {
      saveData.equippedArmorId = itemId;
      onSaveChanged(true, `Armadura equipada: ${def.name}`);
    } else if (def.category === 'consumivel') {
      onUseConsumable(itemId);
    }
  };

  return (
    <div className="fixed inset-0 z-40 bg-[#08070a]/88 flex items-center justify-center p-6">
      <div className="bg-[#141318] border border-[#b58f56]/40 w-full max-w-4xl max-h-[86vh] flex flex-col p-6">
        {/* INVENTORY & ATTRIBUTES */}
        {modal === 'inventory' && (
          <>
            <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
              <div>
                <h3 className="font-display text-2xl text-[#f2ece1]">Inventário & Equipamentos</h3>
                <div className="text-xs text-[#a69f92] font-mono-num">
                  Fragmentos: {saveData.fragments} · Carga: {currentWeight.toFixed(1)} / {maxWeight} kg
                </div>
              </div>
              <button onClick={onClose} className="px-4 py-1.5 text-xs border border-white/20 hover:border-[#b58f56] cursor-pointer">
                Fechar [Tab]
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 overflow-y-auto pr-1">
              <div className="md:col-span-7 space-y-2">
                {saveData.inventory.map((entry) => {
                  const def = getItemById(entry.itemId);
                  if (!def) return null;
                  const equipped =
                    saveData.equippedWeaponId === def.id ||
                    saveData.equippedShieldId === def.id ||
                    saveData.equippedArmorId === def.id;
                  return (
                    <div
                      key={def.id}
                      className="flex items-center justify-between gap-3 p-3 bg-[#0d0c10] border border-white/10"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold flex items-center gap-2" style={{ color: RARITY_COLORS[def.rarity] }}>
                          <span className="truncate">{def.name}</span>
                          {entry.quantity > 1 && (
                            <span className="text-xs font-mono-num text-[#ece6dc]">x{entry.quantity}</span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#9c9589]">
                          {RARITY_LABELS[def.rarity]} · Peso {def.weight} kg · {def.description}
                        </div>
                      </div>
                      {(def.category === 'arma' ||
                        def.category === 'escudo' ||
                        def.category === 'armadura' ||
                        def.category === 'consumivel') && (
                        <button
                          onClick={() => handleEquip(def.id)}
                          className={`px-3 py-1.5 text-xs border shrink-0 cursor-pointer ${
                            equipped
                              ? 'bg-[#b58f56] text-[#0b0a0c] border-[#e3c28a] font-semibold'
                              : 'border-white/20 text-[#ece6dc] hover:border-[#b58f56]'
                          }`}
                        >
                          {def.category === 'consumivel'
                            ? 'Usar'
                            : equipped && def.category === 'escudo'
                            ? 'Desequipar'
                            : equipped
                            ? 'Equipado'
                            : 'Equipar'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="md:col-span-5 bg-[#0d0c10] border border-white/10 p-4 space-y-3 h-fit">
                <div className="text-xs font-semibold text-[#b58f56]">
                  Atributos de {saveData.character.name} (Nível {saveData.level})
                </div>
                <div className="space-y-1.5 text-xs font-mono-num">
                  {ATTR_LABELS.map((a) => (
                    <div key={a.key} className="flex justify-between border-b border-white/5 pb-1">
                      <span className="text-[#c4bdb0]">{a.label}</span>
                      <span className="text-[#f2ece1] font-semibold">{saveData.attributes[a.key]}</span>
                    </div>
                  ))}
                </div>
                <div className="text-[11px] text-[#9c9589] pt-1">
                  Descanse em um Santuário para gastar Fragmentos de Eryndor e evoluir atributos.
                </div>
              </div>
            </div>
          </>
        )}

        {/* SHRINE LEVEL UP */}
        {modal === 'shrine' && (
          <>
            <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
              <div>
                <h3 className="font-display text-2xl text-[#fb923c]">Santuário das Cinzas</h3>
                <div className="text-xs text-[#c4bdb0] font-mono-num">
                  Fragmentos disponíveis: {saveData.fragments} · Custo próximo nível:{' '}
                  {computeLevelUpCost(saveData.level)}
                </div>
              </div>
              <button onClick={onClose} className="px-4 py-1.5 text-xs border border-white/20 hover:border-[#b58f56] cursor-pointer">
                Levantar
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 overflow-y-auto">
              {ATTR_LABELS.map((a) => {
                const cost = computeLevelUpCost(saveData.level);
                const canAfford = saveData.fragments >= cost;
                return (
                  <div key={a.key} className="p-3 bg-[#0d0c10] border border-white/10 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-[#f2ece1]">
                        {a.label} · <span className="font-mono-num text-[#b58f56]">{saveData.attributes[a.key]}</span>
                      </div>
                      <div className="text-[11px] text-[#9c9589]">{a.desc}</div>
                    </div>
                    <button
                      disabled={!canAfford}
                      onClick={() => {
                        const res = tryLevelUpAttribute(saveData, a.key);
                        if (res.ok) onSaveChanged(false, `${a.label} elevado!`);
                      }}
                      className={`px-3 py-1.5 text-xs font-mono-num border shrink-0 ${
                        canAfford
                          ? 'bg-[#b58f56] text-[#0b0a0c] border-[#e3c28a] cursor-pointer hover:bg-[#cca66b]'
                          : 'border-white/10 text-[#666] cursor-not-allowed'
                      }`}
                    >
                      +1 ({cost})
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* NPC / SHOP / INSCRIPTION */}
        {modal === 'npc' && (
          <>
            <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
              <div>
                <h3 className="font-display text-2xl text-[#f2ece1]">
                  {activeNpc ? activeNpc.name : activeInscription?.title}
                </h3>
                {activeNpc && (
                  <div className="text-xs text-[#b58f56]">
                    {activeNpc.role} · Seus Fragmentos: {saveData.fragments}
                  </div>
                )}
              </div>
              <button onClick={onClose} className="px-4 py-1.5 text-xs border border-white/20 hover:border-[#b58f56] cursor-pointer">
                Fechar
              </button>
            </div>

            {activeInscription && !activeNpc && (
              <div className="p-5 bg-[#0d0c10] border border-white/10 text-sm text-[#d6cfc4] leading-relaxed">
                {activeInscription.text}
              </div>
            )}

            {activeNpc && (
              <div className="flex flex-col gap-4 overflow-y-auto">
                <p className="text-sm text-[#d6cfc4] italic">{activeNpc.greeting}</p>
                <div className="flex gap-2">
                  {(['comprar', 'vender', 'historia'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => {
                        setNpcTab(t);
                        setFeedback(null);
                      }}
                      className={`px-3 py-1.5 text-xs border cursor-pointer capitalize ${
                        npcTab === t
                          ? 'bg-[#b58f56] text-[#0b0a0c] border-[#e3c28a] font-semibold'
                          : 'bg-[#0d0c10] border-white/15 text-[#c4bdb0]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                {feedback && <div className="text-xs text-[#fbbf24]">{feedback}</div>}

                {npcTab === 'comprar' && (
                  <div className="space-y-2">
                    {activeNpc.shopItemIds.map((id) => {
                      const def = getItemById(id);
                      if (!def) return null;
                      return (
                        <div key={id} className="flex items-center justify-between p-3 bg-[#0d0c10] border border-white/10">
                          <div>
                            <div className="text-sm font-semibold" style={{ color: RARITY_COLORS[def.rarity] }}>
                              {def.name}
                            </div>
                            <div className="text-[11px] text-[#9c9589]">{def.description}</div>
                          </div>
                          <button
                            onClick={() => {
                              const r = buyShopItem(saveData, id);
                              setFeedback(r.message);
                              if (r.ok) onSaveChanged(false);
                            }}
                            className="px-3 py-1.5 text-xs font-mono-num bg-[#1f1c24] border border-[#b58f56]/50 hover:bg-[#b58f56] hover:text-[#0b0a0c] cursor-pointer shrink-0"
                          >
                            Comprar ({def.value})
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {npcTab === 'vender' && (
                  <div className="space-y-2">
                    {saveData.inventory.map((entry) => {
                      const def = getItemById(entry.itemId);
                      if (!def) return null;
                      const sellPrice = Math.max(5, Math.floor(def.value * 0.5));
                      return (
                        <div key={def.id} className="flex items-center justify-between p-3 bg-[#0d0c10] border border-white/10">
                          <div>
                            <div className="text-sm text-[#ece6dc]">
                              {def.name} {entry.quantity > 1 ? `x${entry.quantity}` : ''}
                            </div>
                            <div className="text-[11px] text-[#9c9589]">
                              {def.questItem || def.unique ? 'Item protegido' : `Valor de venda: ${sellPrice} Fragmentos`}
                            </div>
                          </div>
                          {!def.questItem && !def.unique && (
                            <button
                              onClick={() => {
                                const r = sellShopItem(saveData, def.id);
                                setFeedback(r.message);
                                if (r.ok) onSaveChanged(false);
                              }}
                              className="px-3 py-1.5 text-xs font-mono-num border border-white/20 hover:border-[#b58f56] cursor-pointer"
                            >
                              Vender (+{sellPrice})
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {npcTab === 'historia' && (
                  <div className="space-y-2">
                    {activeNpc.loreLines.map((line, i) => (
                      <div key={i} className="p-3 bg-[#0d0c10] border border-white/10 text-xs text-[#d6cfc4] leading-relaxed">
                        {line}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* PAUSE */}
        {modal === 'pause' && (
          <div className="space-y-4">
            <h3 className="font-display text-2xl text-[#f2ece1] border-b border-white/10 pb-3">Pausa</h3>
            <div className="flex flex-col gap-2.5 max-w-xs">
              <button onClick={onClose} className="px-4 py-2.5 bg-[#b58f56] text-[#0b0a0c] font-semibold text-sm cursor-pointer">
                Retomar Campanha
              </button>
              <button
                onClick={() => onSaveChanged(false, 'Progresso salvo em armazenamento local.')}
                className="px-4 py-2.5 bg-[#0d0c10] border border-white/20 text-sm hover:border-[#b58f56] cursor-pointer"
              >
                Salvar Progresso Agora
              </button>
              <button onClick={onReturnToTitle} className="px-4 py-2.5 bg-[#0d0c10] border border-[#ef4444]/40 text-[#fca5a5] text-sm cursor-pointer">
                Voltar ao Menu Principal
              </button>
            </div>
          </div>
        )}

        {/* SETTINGS */}
        {modal === 'settings' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-2xl text-[#f2ece1]">Configurações</h3>
              <button onClick={onClose} className="px-4 py-1.5 text-xs border border-white/20 cursor-pointer">Fechar</button>
            </div>
            <div className="space-y-4 text-sm max-w-md">
              <label className="flex items-center justify-between">
                <span>Silenciar Áudio</span>
                <input
                  type="checkbox"
                  checked={saveData.settings.muted}
                  onChange={(e) => onUpdateSettings({ ...saveData.settings, muted: e.target.checked })}
                />
              </label>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span>Volume Geral</span>
                  <span className="font-mono-num">{Math.round(saveData.settings.masterVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={saveData.settings.masterVolume}
                  onChange={(e) => onUpdateSettings({ ...saveData.settings, masterVolume: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span>Música & Ambiência</span>
                  <span className="font-mono-num">{Math.round(saveData.settings.musicVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={saveData.settings.musicVolume}
                  onChange={(e) => onUpdateSettings({ ...saveData.settings, musicVolume: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span>Efeitos Sonoros (Combate, Forja e Portão)</span>
                  <span className="font-mono-num">{Math.round(saveData.settings.sfxVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={saveData.settings.sfxVolume}
                  onChange={(e) => onUpdateSettings({ ...saveData.settings, sfxVolume: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span>Sensibilidade da Câmera</span>
                  <span className="font-mono-num">{saveData.settings.cameraSensitivity.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.2}
                  step={0.1}
                  value={saveData.settings.cameraSensitivity}
                  onChange={(e) => onUpdateSettings({ ...saveData.settings, cameraSensitivity: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span>Escala Pixel Art 3D</span>
                  <span className="font-mono-num">{Math.round(saveData.settings.pixelScale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.35}
                  max={1.0}
                  step={0.05}
                  value={saveData.settings.pixelScale}
                  onChange={(e) => onUpdateSettings({ ...saveData.settings, pixelScale: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        )}

        {/* CREDITS & 7 GUARDIANS LORE */}
        {modal === 'credits' && (
          <div className="flex flex-col gap-4 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-2xl text-[#f2ece1]">Os Sete Guardiões de Eryndor</h3>
              <button onClick={onClose} className="px-4 py-1.5 text-xs border border-white/20 cursor-pointer">Fechar</button>
            </div>
            <p className="text-xs text-[#c4bdb0]">
              Versão Web 3D Pixel Art (Three.js + TypeScript) construída para execução direta no navegador.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {SEVEN_GUARDIANS.map((g) => (
                <div key={g.index} className="p-3 bg-[#0d0c10] border border-white/10 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#f2ece1]">{g.index}. {g.name}</span>
                    <span className={g.status === 'Implementado' ? 'text-[#4ade80]' : 'text-[#9c9589]'}>{g.status}</span>
                  </div>
                  <div className="text-[#b58f56]">{g.title} · {g.region}</div>
                  <div className="text-[#a69f92]">{g.lore}</div>
                  <div className="text-[#7dd3fc]">Recompensa: {g.reward}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* EXECUTABLE TEST SUITE */}
        {modal === 'tests' && (
          <div className="flex flex-col gap-3 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display text-2xl text-[#f2ece1]">Registro de Testes Executados</h3>
                <p className="text-xs text-[#a69f92]">
                  Verificações automatizadas de fórmulas, combate, colisões, inventário, lojas, ritual e salvamento
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={onRunTests}
                  className="px-3 py-1.5 text-xs bg-[#b58f56] text-[#0b0a0c] font-semibold cursor-pointer"
                >
                  Executar Testes Agora
                </button>
                <button onClick={onClose} className="px-3 py-1.5 text-xs border border-white/20 cursor-pointer">
                  Fechar
                </button>
              </div>
            </div>

            <div className="space-y-2 overflow-y-auto max-h-[60vh]">
              {testResults.map((t) => (
                <div key={t.id} className="p-3 bg-[#0d0c10] border border-white/10 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-num font-semibold text-[#ece6dc]">
                      {t.id} · {t.category}
                    </span>
                    <span className={t.status === 'Testado' ? 'text-[#4ade80] font-semibold' : 'text-[#ef4444] font-semibold'}>
                      {t.status}
                    </span>
                  </div>
                  <div className="text-[#a69f92]">Procedimento: {t.procedure}</div>
                  <div className="text-[#c4bdb0]">Observado: {t.observed}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
