import { useCallback, useEffect, useRef, useState } from 'react';
import { CharacterCreator } from './components/CharacterCreator';
import { GameHud } from './components/GameHud';
import { GameModals } from './components/GameModals';
import { TitleScreen } from './components/TitleScreen';
import { EthraGameEngine } from './game/engine/gameEngine';
import {
  createNewSave,
  loadGameFromStorage,
  saveGameToStorage,
} from './game/engine/saveSystem';
import { runAllGameTests } from './game/tests/gameTests';
import type {
  ActiveModal,
  CharacterConfig,
  HudSnapshot,
  NpcShopState,
  SaveData,
  TestCaseResult,
} from './game/types';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<EthraGameEngine | null>(null);

  const [existingSave, setExistingSave] = useState<SaveData | null>(() => loadGameFromStorage());
  const [screen, setScreen] = useState<'title' | 'create' | 'playing'>('title');
  const [modal, setModal] = useState<ActiveModal>('none');
  const [activeNpc, setActiveNpc] = useState<NpcShopState | null>(null);
  const [activeInscription, setActiveInscription] = useState<{ title: string; text: string } | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [testResults, setTestResults] = useState<TestCaseResult[]>(() => runAllGameTests());

  const handleOpenModal = useCallback(
    (nextModal: ActiveModal, npc?: NpcShopState, inscription?: { title: string; text: string }) => {
      setActiveNpc(npc ?? null);
      setActiveInscription(inscription ?? null);
      setModal(nextModal);
      engineRef.current?.setActiveModal(nextModal);
    },
    []
  );

  // Mount isolated Three.js engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const initial =
      loadGameFromStorage() ??
      createNewSave({ name: 'Kaelen das Cinzas', raceId: 'humano', classId: 'guerreiro' });

    const engine = new EthraGameEngine(
      mount,
      initial,
      (snapshot) => setHud(snapshot),
      (m, npc, ins) => handleOpenModal(m, npc, ins)
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleOpenModal]);

  const startWithSave = (save: SaveData) => {
    const engine = engineRef.current;
    if (!engine) return;
    saveGameToStorage(save);
    setExistingSave(save);
    engine.applySaveState(save);
    engine.setScreenMode('playing');
    engine.setActiveModal('none');
    setScreen('playing');
    setModal('none');
  };

  const handleContinue = () => {
    const loaded = loadGameFromStorage();
    if (loaded) startWithSave(loaded);
  };

  const handleConfirmCharacter = (config: CharacterConfig) => {
    const freshSave = createNewSave(config);
    startWithSave(freshSave);
  };

  const closeModal = () => {
    handleOpenModal('none');
  };

  const currentSave = engineRef.current?.getSaveData() ?? existingSave ?? createNewSave({ name: 'Errante', raceId: 'humano', classId: 'guerreiro' });

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b0a0c]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {screen === 'title' && (
        <TitleScreen
          existingSave={existingSave}
          onContinue={handleContinue}
          onNewGame={() => {
            setScreen('create');
            engineRef.current?.setScreenMode('create');
          }}
          onOpenSettings={() => handleOpenModal('settings')}
          onOpenCredits={() => handleOpenModal('credits')}
          onOpenTests={() => {
            setTestResults(runAllGameTests());
            handleOpenModal('tests');
          }}
        />
      )}

      {screen === 'create' && (
        <CharacterCreator
          onConfirm={handleConfirmCharacter}
          onBack={() => {
            setScreen('title');
            engineRef.current?.setScreenMode('title');
          }}
        />
      )}

      {hud && screen === 'playing' && (
        <GameHud
          hud={hud}
          onRespawn={() => engineRef.current?.respawnAfterDeath()}
          onSkipCutscene={() => engineRef.current?.skipCutscene()}
          onOpenInventory={() => handleOpenModal('inventory')}
          onOpenPause={() => handleOpenModal('pause')}
        />
      )}

      <GameModals
        modal={modal}
        saveData={currentSave}
        activeNpc={activeNpc}
        activeInscription={activeInscription}
        testResults={testResults}
        onClose={closeModal}
        onSaveChanged={(refreshModels, msg) => {
          if (refreshModels) engineRef.current?.swapEquippedWeaponVisualOnly();
          engineRef.current?.recomputeStats(false);
          saveGameToStorage(currentSave);
          setExistingSave({ ...currentSave });
          if (msg) engineRef.current?.showToast(msg);
        }}
        onUseConsumable={(itemId) => {
          engineRef.current?.consumeItemById(itemId);
          saveGameToStorage(currentSave);
        }}
        onUpdateSettings={(nextSettings) => {
          currentSave.settings = nextSettings;
          engineRef.current?.applySaveState(currentSave);
          saveGameToStorage(currentSave);
          setExistingSave({ ...currentSave });
        }}
        onReturnToTitle={() => {
          saveGameToStorage(currentSave);
          setExistingSave({ ...currentSave });
          handleOpenModal('none');
          setScreen('title');
          engineRef.current?.setScreenMode('title');
        }}
        onRunTests={() => setTestResults(runAllGameTests())}
      />
    </div>
  );
}
