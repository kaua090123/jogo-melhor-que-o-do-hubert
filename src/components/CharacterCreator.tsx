import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CLASSES, getClassById } from '../game/data/classes';
import {
  computeMaxHp,
  computeMaxMana,
  computeMaxStamina,
  computeRaceComparisonStats,
} from '../game/data/formulas';
import { getItemById } from '../game/data/items';
import { cycleRaceIndex, getRaceById, RACES } from '../game/data/races';
import { createInitialAttributes } from '../game/engine/saveSystem';
import { buildPlayerRig } from '../game/render/proceduralModels';
import type { CharacterConfig, ClassId, RaceId } from '../game/types';

interface CharacterCreatorProps {
  onConfirm: (config: CharacterConfig) => void;
  onBack: () => void;
}

function formatDeltaBadge(delta: number): { text: string; className: string } {
  if (delta > 0) return { text: `+${delta}`, className: 'text-[#4ade80] border-[#4ade80]/40 bg-[#14291b]' };
  if (delta < 0) return { text: `${delta}`, className: 'text-[#f87171] border-[#f87171]/40 bg-[#2d1416]' };
  return { text: '0', className: 'text-[#a69f92] border-white/15 bg-[#191614]' };
}

export const CharacterCreator: React.FC<CharacterCreatorProps> = ({ onConfirm, onBack }) => {
  const [step, setStep] = useState<'race' | 'class'>('race');
  const [name, setName] = useState('Kaelen das Cinzas');
  const [raceId, setRaceId] = useState<RaceId>('humano');
  const [classId, setClassId] = useState<ClassId>('guerreiro');

  const previewMountRef = useRef<HTMLDivElement | null>(null);
  const manualYawRef = useRef(0.35);
  const isDraggingRef = useRef(false);
  const lastXRef = useRef(0);

  const raceIndex = useMemo(() => {
    const idx = RACES.findIndex((r) => r.id === raceId);
    return idx >= 0 ? idx : 0;
  }, [raceId]);

  const selectedRace = useMemo(() => getRaceById(raceId), [raceId]);
  const selectedClass = useMemo(() => getClassById(classId), [classId]);
  const attrs = useMemo(
    () => createInitialAttributes({ name, raceId, classId }),
    [name, raceId, classId]
  );

  // Compute comparison stats & global min/max bounds across all 30 races so bars are proportional
  const { raceStats, bounds } = useMemo(() => {
    const all = RACES.map((r) => computeRaceComparisonStats(r));
    const current = computeRaceComparisonStats(selectedRace);
    const minVida = Math.min(...all.map((s) => s.vida)) - 15;
    const maxVida = Math.max(...all.map((s) => s.vida)) + 10;
    const minDef = Math.min(...all.map((s) => s.defesa)) - 8;
    const maxDef = Math.max(...all.map((s) => s.defesa)) + 6;
    const minAtk = Math.min(...all.map((s) => s.ataque)) - 6;
    const maxAtk = Math.max(...all.map((s) => s.ataque)) + 6;
    return {
      raceStats: current,
      bounds: { minVida, maxVida, minDef, maxDef, minAtk, maxAtk },
    };
  }, [selectedRace]);

  const stepRace = (delta: number) => {
    const nextIdx = cycleRaceIndex(raceIndex, delta, RACES.length);
    setRaceId(RACES[nextIdx].id);
  };

  // Keyboard ArrowLeft / ArrowRight navigation during Race Selection
  useEffect(() => {
    if (step !== 'race') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        stepRace(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        stepRace(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const startWeapon = getItemById(selectedClass.startingWeaponId);
  const startShield = selectedClass.startingShieldId ? getItemById(selectedClass.startingShieldId) : null;
  const startArmor = getItemById(selectedClass.startingArmorId);

  // Isolated 3D full-body character preview
  useEffect(() => {
    const mount = previewMountRef.current;
    if (!mount) return;
    const w = mount.clientWidth || 420;
    const h = mount.clientHeight || 480;

    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setSize(Math.floor(w * 0.72), Math.floor(h * 0.72), false);
    renderer.domElement.className = 'w-full h-full block pixel-canvas';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 30);
    camera.position.set(0, 1.38, 3.85);
    camera.lookAt(0, 1.0, 0);

    scene.add(new THREE.HemisphereLight('#cbd5e1', '#29221d', 1.25));
    const dir = new THREE.DirectionalLight('#ffe1b5', 2.0);
    dir.position.set(2.5, 4.2, 3.2);
    scene.add(dir);
    const rim = new THREE.DirectionalLight('#93c5fd', 0.8);
    rim.position.set(-2.5, 2.2, -2.5);
    scene.add(rim);

    // Carved stone pedestal under the character
    const plinthGroup = new THREE.Group();
    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.08, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: '#3b352f', roughness: 0.92, metalness: 0.08 })
    );
    baseDisc.position.y = -0.11;
    const trimRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.99, 0.99, 0.05, 12),
      new THREE.MeshStandardMaterial({ color: '#9c7840', roughness: 0.55, metalness: 0.45 })
    );
    trimRing.position.y = -0.02;
    plinthGroup.add(baseDisc, trimRing);
    scene.add(plinthGroup);

    const rig = buildPlayerRig(
      selectedRace,
      selectedClass,
      selectedClass.startingWeaponId,
      selectedClass.startingShieldId,
      startArmor?.visualTint ?? '#4c4d52'
    );
    scene.add(rig.root);

    let active = true;
    let frame = 0;
    const animate = () => {
      if (!active) return;
      if (!isDraggingRef.current) {
        manualYawRef.current += 0.0085;
      }
      rig.root.rotation.y = manualYawRef.current;
      plinthGroup.rotation.y = manualYawRef.current;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      active = false;
      cancelAnimationFrame(frame);
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [selectedRace, selectedClass, startArmor]);

  const calcPct = (val: number, min: number, max: number) =>
    Math.max(18, Math.min(98, ((val - min) / Math.max(1, max - min)) * 100));

  const vidaDelta = formatDeltaBadge(raceStats.vidaDelta);
  const defDelta = formatDeltaBadge(raceStats.defesaDelta);
  const atkDelta = formatDeltaBadge(raceStats.ataqueDelta);

  return (
    <div className="fixed inset-0 z-30 bg-[#0b0908]/95 flex flex-col p-4 md:p-8 overflow-y-auto">
      <div className="max-w-7xl w-full mx-auto flex flex-col gap-5 flex-1">
        {/* Top Medieval Framed Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#15110e] border-2 border-[#7b5f39] px-5 py-3.5 shadow-[0_10px_28px_rgba(0,0,0,0.8)]">
          <div className="flex items-center gap-4">
            <div className="w-2.5 h-8 bg-[#c8a263]" />
            <div>
              <h2 className="font-display text-2xl md:text-3xl font-bold tracking-[0.14em] text-[#f5ebd6]">
                {step === 'race' ? 'SELEÇÃO DE RAÇA' : 'SELEÇÃO DE CLASSE'}
              </h2>
              <p className="text-xs text-[#b5a996] mt-0.5">
                {step === 'race'
                  ? 'Escolha sua linhagem entre as 30 raças de Eryndor — use as setas para comparar'
                  : `Raça confirmada: ${selectedRace.name} · Escolha sua vocação e nome`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {step === 'class' && (
              <button
                onClick={() => setStep('race')}
                className="px-4 py-2 text-xs border border-[#c8a263]/60 bg-[#1d1814] text-[#e5dccb] hover:border-[#c8a263] cursor-pointer"
              >
                Alterar Raça
              </button>
            )}
            <button
              onClick={onBack}
              className="px-4 py-2 text-xs border border-[#5e4a30] bg-[#1a1512] text-[#d6cfc4] hover:border-[#c8a263] cursor-pointer"
            >
              Voltar ao Menu
            </button>
          </div>
        </div>

        {/* Main 2-Column Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 min-h-0">
          {/* LEFT PANEL: Full-Body Rotating 3D Preview */}
          <div className="lg:col-span-5 flex flex-col bg-[#14100d] border-2 border-[#6e5534] p-4 shadow-[0_12px_30px_rgba(0,0,0,0.75)]">
            <div className="flex items-center justify-between text-[11px] text-[#c8a263] pb-2 border-b border-[#4a3a25]">
              <span className="font-display tracking-widest uppercase">Modelo 3D · Corpo Inteiro</span>
              <span className="text-[#9e9484]">Arraste para girar</span>
            </div>

            <div
              ref={previewMountRef}
              onPointerDown={(e) => {
                isDraggingRef.current = true;
                lastXRef.current = e.clientX;
              }}
              onPointerMove={(e) => {
                if (!isDraggingRef.current) return;
                const dx = e.clientX - lastXRef.current;
                lastXRef.current = e.clientX;
                manualYawRef.current += dx * 0.014;
              }}
              onPointerUp={() => {
                isDraggingRef.current = false;
              }}
              onPointerLeave={() => {
                isDraggingRef.current = false;
              }}
              style={{
                background:
                  'radial-gradient(circle at 50% 42%, #3a3026 0%, #221c16 55%, #110e0c 100%)',
              }}
              className="w-full flex-1 min-h-[340px] md:min-h-[430px] border border-[#4a3a25] relative overflow-hidden mt-3 cursor-grab active:cursor-grabbing"
            />

            <div className="mt-3 pt-2.5 border-t border-[#4a3a25] flex items-center justify-between text-xs">
              <div>
                <div className="text-[#f2ece1] font-semibold">{selectedRace.name}</div>
                <div className="text-[11px] text-[#a69f92]">
                  {step === 'race'
                    ? `Equipado na prévia: ${selectedClass.name}`
                    : `${selectedClass.name} · ${selectedClass.title}`}
                </div>
              </div>
              <div className="text-right font-mono-num text-[11px] text-[#c8a263]">
                Escala {(selectedRace.appearance.heightScale * 100).toFixed(0)}% · Porte {(selectedRace.appearance.bulkScale * 100).toFixed(0)}%
              </div>
            </div>
          </div>

          {/* RIGHT PANEL: Step 1 Race Selector OR Step 2 Class Selector */}
          <div className="lg:col-span-7 flex flex-col justify-between bg-[#14100d] border-2 border-[#6e5534] p-5 shadow-[0_12px_30px_rgba(0,0,0,0.75)]">
            {step === 'race' ? (
              <>
                <div className="space-y-5">
                  {/* Race Carousel Header with Circular Arrow Buttons */}
                  <div className="flex items-center justify-between gap-4 bg-[#1c1611] border-2 border-[#8c6c3f] px-4 py-3.5">
                    <button
                      type="button"
                      aria-label="Raça anterior"
                      onClick={() => stepRace(-1)}
                      className="w-11 h-11 rounded-full bg-gradient-to-b from-[#3d2e1e] to-[#231910] border-2 border-[#c8a263] text-[#f5ebd6] flex items-center justify-center text-lg font-bold hover:from-[#54402a] hover:to-[#322417] transition-colors shrink-0 cursor-pointer"
                    >
                      &lt;
                    </button>

                    <div className="text-center min-w-0 flex-1">
                      <div className="text-[11px] font-mono-num tracking-[0.2em] text-[#c8a263] uppercase">
                        Raça {raceIndex + 1} / {RACES.length}
                      </div>
                      <h3 className="font-display text-2xl md:text-3xl font-bold text-[#f5ebd6] truncate mt-0.5">
                        {selectedRace.name}
                      </h3>
                    </div>

                    <button
                      type="button"
                      aria-label="Próxima raça"
                      onClick={() => stepRace(1)}
                      className="w-11 h-11 rounded-full bg-gradient-to-b from-[#3d2e1e] to-[#231910] border-2 border-[#c8a263] text-[#f5ebd6] flex items-center justify-center text-lg font-bold hover:from-[#54402a] hover:to-[#322417] transition-colors shrink-0 cursor-pointer"
                    >
                      &gt;
                    </button>
                  </div>

                  {/* Lore + Racial Trait Box */}
                  <div className="bg-[#1a1511] border border-[#52402b] p-4 space-y-2.5">
                    <p className="text-sm text-[#ddd4c4] leading-relaxed">{selectedRace.lore}</p>
                    <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="text-[#c8a263] font-semibold">Traço Racial: </span>
                        <span className="text-[#86efac] font-semibold">{selectedRace.trait.name}</span>
                        <span className="text-[#b8b0a3]"> — {selectedRace.trait.description}</span>
                      </div>
                    </div>
                  </div>

                  {/* 3 Core Stat Bars: Vida ❤️ | Defesa 🛡️ | Ataque ⚔️ */}
                  <div className="bg-[#18130f] border border-[#5e4a30] p-4 space-y-4">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2">
                      <span className="font-display text-sm tracking-wider text-[#e5dccb]">
                        ATRIBUTOS DA LINHAGEM
                      </span>
                      <span className="text-[11px] text-[#9e9484]">
                        Comparado à base neutra (0 modificadores)
                      </span>
                    </div>

                    {/* VIDA */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#f2ece1] flex items-center gap-2">
                          <span aria-hidden="true">❤️</span> Vida
                        </span>
                        <div className="flex items-center gap-2 font-mono-num">
                          <span className="text-[#f2ece1] font-bold">{raceStats.vida}</span>
                          <span className={`px-2 py-0.5 text-[11px] border ${vidaDelta.className}`}>
                            {vidaDelta.text}
                          </span>
                        </div>
                      </div>
                      <div className="h-3.5 bg-[#0c0a09] border border-[#4a3a25] overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#7f1d1d] to-[#dc2626] transition-[width] duration-200"
                          style={{ width: `${calcPct(raceStats.vida, bounds.minVida, bounds.maxVida)}%` }}
                        />
                      </div>
                    </div>

                    {/* DEFESA */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#f2ece1] flex items-center gap-2">
                          <span aria-hidden="true">🛡️</span> Defesa
                        </span>
                        <div className="flex items-center gap-2 font-mono-num">
                          <span className="text-[#f2ece1] font-bold">{raceStats.defesa}</span>
                          <span className={`px-2 py-0.5 text-[11px] border ${defDelta.className}`}>
                            {defDelta.text}
                          </span>
                        </div>
                      </div>
                      <div className="h-3.5 bg-[#0c0a09] border border-[#4a3a25] overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#1e3a5f] to-[#38bdf8] transition-[width] duration-200"
                          style={{ width: `${calcPct(raceStats.defesa, bounds.minDef, bounds.maxDef)}%` }}
                        />
                      </div>
                    </div>

                    {/* ATAQUE */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#f2ece1] flex items-center gap-2">
                          <span aria-hidden="true">⚔️</span> Ataque
                        </span>
                        <div className="flex items-center gap-2 font-mono-num">
                          <span className="text-[#f2ece1] font-bold">{raceStats.ataque}</span>
                          <span className={`px-2 py-0.5 text-[11px] border ${atkDelta.className}`}>
                            {atkDelta.text}
                          </span>
                        </div>
                      </div>
                      <div className="h-3.5 bg-[#0c0a09] border border-[#4a3a25] overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#92400e] to-[#f59e0b] transition-[width] duration-200"
                          style={{ width: `${calcPct(raceStats.ataque, bounds.minAtk, bounds.maxAtk)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Action */}
                <div className="pt-5 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <span className="text-xs text-[#9e9484]">
                    Dica: use as teclas <span className="text-[#e5dccb] font-mono-num">←</span> e{' '}
                    <span className="text-[#e5dccb] font-mono-num">→</span> para alternar rapidamente.
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep('class')}
                    className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-b from-[#335429] to-[#1e3617] border-2 border-[#7db85c] text-[#f2fbe9] font-display font-bold text-sm tracking-[0.16em] hover:from-[#426b35] hover:to-[#27471e] transition-colors cursor-pointer"
                  >
                    CONFIRMAR RAÇA
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-4">
                  {/* Name Input */}
                  <div>
                    <label className="block text-xs text-[#c8a263] font-semibold mb-1.5">
                      Nome do Sobrevivente
                    </label>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={28}
                      className="w-full px-3.5 py-2.5 bg-[#0d0b09] border-2 border-[#5e4a30] text-sm text-[#f2ece1] focus:outline-none focus:border-[#c8a263]"
                      placeholder="Digite seu nome..."
                    />
                  </div>

                  {/* 6 Classes Grid */}
                  <div>
                    <div className="text-xs font-semibold text-[#c8a263] mb-2">
                      Escolha sua Classe Inicial (6 disponíveis)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {CLASSES.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setClassId(c.id)}
                          className={`px-3 py-2.5 text-left border-2 transition-colors cursor-pointer ${
                            c.id === classId
                              ? 'bg-[#302418] border-[#c8a263] text-[#f5ebd6]'
                              : 'bg-[#0e0c0a] border-[#423424] text-[#b7b0a4] hover:border-[#8c6c3f]'
                          }`}
                        >
                          <div className="text-xs font-bold">{c.name}</div>
                          <div className="text-[11px] text-[#9c9589] truncate">{c.title}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Class Details + Derived Totals */}
                  <div className="bg-[#18130f] border border-[#52402b] p-4 space-y-2.5 text-xs">
                    <div className="font-display text-base text-[#f5ebd6]">
                      {selectedClass.name} · <span className="text-[#c8a263]">{selectedClass.title}</span>
                    </div>
                    <p className="text-[#c4bdb0] leading-relaxed">{selectedClass.description}</p>

                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div>
                        <div className="text-[#4ade80] font-semibold mb-1">Forças</div>
                        {selectedClass.strengths.map((s) => (
                          <div key={s} className="text-[#d4ccc0]">· {s}</div>
                        ))}
                      </div>
                      <div>
                        <div className="text-[#f87171] font-semibold mb-1">Fraquezas</div>
                        {selectedClass.weaknesses.map((w) => (
                          <div key={w} className="text-[#d4ccc0]">· {w}</div>
                        ))}
                      </div>
                    </div>

                    <div className="border-t border-white/10 pt-2.5 space-y-1">
                      <div className="text-[#ece6dc]">
                        <span className="text-[#c8a263] font-semibold">Equipamento: </span>
                        {startWeapon?.name} {startShield ? `· ${startShield.name}` : ''} · {startArmor?.name}
                      </div>
                      <div className="text-[#93c5fd]">
                        Q: {selectedClass.classSkillQ.name} · R: {selectedClass.specialSkillR.name}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 font-mono-num">
                      <div className="bg-[#0d0b09] p-2 border border-white/10">
                        <div className="text-[#9c9589]">Vida Final</div>
                        <div className="text-[#ef4444] font-bold">{computeMaxHp(attrs)}</div>
                      </div>
                      <div className="bg-[#0d0b09] p-2 border border-white/10">
                        <div className="text-[#9c9589]">Vigor Final</div>
                        <div className="text-[#4ade80] font-bold">{computeMaxStamina(attrs)}</div>
                      </div>
                      <div className="bg-[#0d0b09] p-2 border border-white/10">
                        <div className="text-[#9c9589]">Mana Final</div>
                        <div className="text-[#38bdf8] font-bold">{computeMaxMana(attrs)}</div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep('race')}
                    className="px-4 py-3 text-xs border border-[#5e4a30] text-[#d6cfc4] hover:border-[#c8a263] cursor-pointer"
                  >
                    &lt; Voltar às Raças
                  </button>
                  <button
                    type="button"
                    onClick={() => onConfirm({ name: name.trim() || 'Errante', raceId, classId })}
                    className="px-8 py-3.5 bg-gradient-to-b from-[#b58f56] to-[#876434] border-2 border-[#e8ca94] text-[#0c0a08] font-display font-bold text-sm tracking-[0.14em] hover:from-[#c7a165] hover:to-[#9b743e] transition-colors cursor-pointer"
                  >
                    INICIAR JORNADA
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
