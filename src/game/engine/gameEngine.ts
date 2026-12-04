import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getClassById } from '../data/classes';
import {
  applyDamageMitigation,
  computeMaxEquipLoad,
  computeMaxHp,
  computeMaxMana,
  computeMaxPoise,
  computeMaxStamina,
  computeResistances,
  computeWeaponDamage,
} from '../data/formulas';
import { getItemById } from '../data/items';
import { NPCS, REGIONS, WORLD_INSCRIPTIONS } from '../data/lore';
import { getRaceById } from '../data/races';
import { getSpellById, SUMMONS } from '../data/spells';
import { createPixelTextures, type PixelTextureSet } from '../render/pixelTextures';
import {
  buildPlayerRig,
  buildShieldMesh,
  buildSummonRig,
  buildWeaponMesh,
  type CharacterRig,
} from '../render/proceduralModels';
import type {
  ActiveModal,
  HudSnapshot,
  InteractionPrompt,
  NpcShopState,
  SaveData,
} from '../types';
import {
  buildWorld,
  getGroundHeight,
  getRegionAtPosition,
  type BuiltWorld,
} from '../world/worldBuilder';
import { soundEngine } from './audio';
import { VigiaBossController } from './bossVigia';
import { ENEMY_SPAWNS, EnemyInstance } from './enemyAi';
import { clampCameraAgainstWalls, resolveCircleCollisions } from './physics';
import {
  addItemToInventory,
  attemptBossAltarRitual,
  getItemCount,
  grantVigiaReward,
  handlePlayerDeathBloodstain,
  recoverBloodstain,
  removeItemFromInventory,
  saveGameToStorage,
} from './saveSystem';

interface Projectile {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  poiseDamage: number;
  ttl: number;
  slow?: boolean;
}

interface WorldDrop {
  id: string;
  itemId: string;
  quantity: number;
  autoPickup: boolean;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Mesh;
}

interface ActiveSummon {
  id: string;
  name: string;
  mesh: THREE.Group;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  attackRange: number;
  ttl: number;
  attackCd: number;
}

interface ActiveTrap {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  damage: number;
  poiseDamage: number;
  ttl: number;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class EthraGameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: PixelTextureSet;
  private world: BuiltWorld;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private playerLight: THREE.PointLight;

  private playerRig!: CharacterRig;
  private enemies: EnemyInstance[] = [];
  private boss!: VigiaBossController;
  private projectiles: Projectile[] = [];
  private worldDrops: WorldDrop[] = [];
  private summons: ActiveSummon[] = [];
  private traps: ActiveTrap[] = [];
  private bloodstainMesh: THREE.Mesh;

  private saveData: SaveData;
  private screenMode: 'title' | 'create' | 'playing' = 'title';
  private activeModal: ActiveModal = 'none';

  // Player kinematic & combat state
  private px = 0;
  private py = 0;
  private pz = 6;
  private pyaw = Math.PI;
  private camYaw = Math.PI;
  private camPitch = 0.36;
  private camDist = 6.2;
  private camShake = 0;
  private hitstopTimer = 0;

  private hp = 150;
  private maxHp = 150;
  private stamina = 100;
  private maxStamina = 100;
  private mana = 60;
  private maxMana = 60;
  private poise = 40;
  private maxPoise = 40;
  private staminaBuffTimer = 0;
  private shieldBuffTimer = 0;

  private actionState: 'idle' | 'dodge' | 'attack' | 'parry' | 'cast' | 'staggered' | 'dead' = 'idle';
  private stateTimer = 0;
  private attackIsHeavy = false;
  private attackWindowEnd = 0;
  private attackHitIds = new Set<string>();
  private dodgeDirX = 0;
  private dodgeDirZ = -1;
  private dodgeCooldownTimer = 0;
  private iframeTimer = 0;
  private staminaRegenDelay = 0;
  private skillQCd = 0;
  private skillRCd = 0;
  private footstepTimer = 0;
  private cutsceneTimer = 0;

  // Village & Gate Cutscene state
  private activeCutscene: 'none' | 'boss' | 'village_intro' | 'gate_slime' = 'none';
  private gateProgress = 1.0; // 1 = raised/open, 0 = closed flush with ground
  private targetGateProgress = 1.0;
  private gateSlimeImpactTriggered = false;
  private gateSlimeDead = false;
  private crankAngle = 0;
  private crankCreakAccum = 0;
  private anvilClangCooldown = 0;
  private ambientNoteTimer = 4.0;
  private forgeSparks: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; life: number }[] = [];
  private impactDebris: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; life: number }[] = [];

  private lockedTargetId: string | null = null;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private deathReason = '';
  private victoryBannerTimer = 0;
  private pendingCutsceneTitleTimer = 0;

  // Input tracking
  private heldKeys = new Set<string>();
  private isGuarding = false;
  private pointerLocked = false;
  private isDraggingMouse = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  // Callbacks to React UI
  private onHudUpdate: (hud: HudSnapshot) => void;
  private onOpenModal: (modal: ActiveModal, npc?: NpcShopState, inscription?: { title: string; text: string }) => void;

  private frameId = 0;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    initialSave: SaveData,
    onHudUpdate: (hud: HudSnapshot) => void,
    onOpenModal: (modal: ActiveModal, npc?: NpcShopState, inscription?: { title: string; text: string }) => void
  ) {
    this.container = container;
    this.saveData = initialSave;
    this.onHudUpdate = onHudUpdate;
    this.onOpenModal = onOpenModal;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: false, // Crisp pixel art edges
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = 'w-full h-full block pixel-canvas';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#252326');
    this.scene.fog = new THREE.FogExp2('#252326', 0.017);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      58,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.15,
      240
    );

    // 3-point warm/cool lighting rig
    this.hemiLight = new THREE.HemisphereLight('#8fa4b8', '#2a221d', 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#ffd7a8', 1.65);
    this.keyLight.position.set(18, 28, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 90;
    const d = 26;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.playerLight = new THREE.PointLight('#fb923c', 1.2, 11, 2);
    this.scene.add(this.playerLight);

    this.textures = createPixelTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.world = buildWorld(this.scene, this.textures);

    // Bloodstain mesh
    this.bloodstainMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({
        color: '#f59e0b',
        emissive: '#d97706',
        emissiveIntensity: 1.8,
      })
    );
    this.bloodstainMesh.visible = false;
    this.scene.add(this.bloodstainMesh);

    this.spawnEnemies();
    this.boss = new VigiaBossController(this.scene, this.textures, this.world.colliders);
    this.applySaveState(initialSave);

    this.applyResolution();
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTimestamp = performance.now();
    this.loop();
  }

  private spawnEnemies() {
    for (const cfg of ENEMY_SPAWNS) {
      this.enemies.push(new EnemyInstance(cfg, this.scene, this.textures));
    }
  }

  public applyResolution() {
    const w = Math.max(320, this.container.clientWidth);
    const h = Math.max(240, this.container.clientHeight);
    const scale = this.isSoftwareGl ? 0.5 : Math.max(0.35, Math.min(1, this.saveData.settings.pixelScale));
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(Math.floor(w * scale), Math.floor(h * scale), false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  public setScreenMode(mode: 'title' | 'create' | 'playing') {
    this.screenMode = mode;
    if (mode !== 'playing' && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    if (mode === 'playing' && !this.saveData.introCutsceneSeen && this.activeCutscene === 'none') {
      this.startVillageIntroCutscene();
    } else if (mode !== 'playing') {
      this.activeCutscene = 'none';
    }
    this.emitHud();
  }

  public setActiveModal(modal: ActiveModal) {
    this.activeModal = modal;
    if (modal !== 'none' && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.heldKeys.clear();
    this.isGuarding = false;
    this.emitHud();
  }

  public getSaveData(): SaveData {
    return this.saveData;
  }

  public applySaveState(save: SaveData) {
    this.saveData = save;
    soundEngine.setConfig(
      save.settings.masterVolume,
      save.settings.muted,
      save.settings.musicVolume ?? 0.45,
      save.settings.sfxVolume ?? 0.75
    );

    // Rebuild player visual rig matching race, class, weapon, shield, armor
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
    }
    const race = getRaceById(save.character.raceId);
    const cls = getClassById(save.character.classId);
    const armor = getItemById(save.equippedArmorId);
    this.playerRig = buildPlayerRig(
      race,
      cls,
      save.equippedWeaponId,
      save.equippedShieldId,
      armor?.visualTint ?? '#4c4d52'
    );
    this.scene.add(this.playerRig.root);

    // Position at last activated shrine
    const shrine = this.world.shrines.find((s) => s.id === save.lastShrineId) ?? this.world.shrines[0];
    this.px = shrine.x;
    this.pz = shrine.z + 2.6;
    this.py = getGroundHeight(this.px, this.pz);
    this.playerRig.root.position.set(this.px, this.py, this.pz);

    // Gate & Gate Slime persistence state
    if (!save.gateCutsceneSeen) {
      this.gateProgress = 1.0;
      this.targetGateProgress = 1.0;
      this.gateSlimeImpactTriggered = false;
      this.gateSlimeDead = false;
      this.world.village.gateSlime.root.visible = true;
      this.world.village.gateSlime.root.position.set(0, 0, 23.6);
      this.world.village.gateSlime.jellyGroup.scale.set(1, 1, 1);
      this.world.village.gateCollider.height = 0;
    } else {
      this.gateProgress = save.gateOpened ? 1.0 : 0.0;
      this.targetGateProgress = this.gateProgress;
      this.gateSlimeImpactTriggered = true;
      this.gateSlimeDead = true;
      this.world.village.gateSlime.root.visible = false;
      this.world.village.gateCollider.height = save.gateOpened ? 0 : 4.5;
    }
    this.syncGateVisuals();

    this.recomputeStats(true);

    if (save.bossDefeated) {
      this.boss.markDefeatedAlready();
    } else if (save.ritualCompleted) {
      this.boss.setDormantPose();
      this.boss.skipCutscene();
    } else {
      this.boss.setDormantPose();
    }

    this.updateBloodstainVisual();
    this.applyResolution();
    this.emitHud();
  }

  public refreshEquipmentVisuals() {
    const prevPos = this.playerRig.root.position.clone();
    const prevRot = this.playerRig.root.rotation.y;
    const race = getRaceById(this.saveData.character.raceId);
    const cls = getClassById(this.saveData.character.classId);
    const armor = getItemById(this.saveData.equippedArmorId);

    this.scene.remove(this.playerRig.root);
    this.playerRig = buildPlayerRig(
      race,
      cls,
      this.saveData.equippedWeaponId,
      this.saveData.equippedShieldId,
      armor?.visualTint ?? '#4c4d52'
    );
    this.playerRig.root.position.copy(prevPos);
    this.playerRig.root.rotation.y = prevRot;
    this.scene.add(this.playerRig.root);
    this.recomputeStats(false);
    this.emitHud();
  }

  public swapEquippedWeaponVisualOnly() {
    while (this.playerRig.weaponMount.children.length > 0) {
      this.playerRig.weaponMount.remove(this.playerRig.weaponMount.children[0]);
    }
    this.playerRig.weaponMount.add(buildWeaponMesh(this.saveData.equippedWeaponId));

    while (this.playerRig.shieldMount.children.length > 0) {
      this.playerRig.shieldMount.remove(this.playerRig.shieldMount.children[0]);
    }
    this.playerRig.shieldMount.add(buildShieldMesh(this.saveData.equippedShieldId));
    this.recomputeStats(false);
  }

  public recomputeStats(fillResources: boolean) {
    const race = getRaceById(this.saveData.character.raceId);
    const armor = getItemById(this.saveData.equippedArmorId);
    this.maxHp = computeMaxHp(this.saveData.attributes);
    this.maxStamina = computeMaxStamina(this.saveData.attributes);
    this.maxMana = computeMaxMana(this.saveData.attributes);
    this.maxPoise = computeMaxPoise(this.saveData.attributes, armor?.armor?.poise ?? 0, race);
    if (fillResources) {
      this.hp = this.maxHp;
      this.stamina = this.maxStamina;
      this.mana = this.maxMana;
      this.poise = this.maxPoise;
    } else {
      this.hp = Math.min(this.hp, this.maxHp);
      this.stamina = Math.min(this.stamina, this.maxStamina);
      this.mana = Math.min(this.mana, this.maxMana);
      this.poise = Math.min(this.poise, this.maxPoise);
    }
  }

  public restAtShrine(shrineId: string) {
    this.saveData.lastShrineId = shrineId;
    if (!this.saveData.activatedShrines.includes(shrineId)) {
      this.saveData.activatedShrines.push(shrineId);
    }
    this.saveData.healCharges = this.saveData.maxHealCharges;
    this.recomputeStats(true);
    this.actionState = 'idle';
    // Respawn common enemies (never respawn defeated boss!)
    for (const e of this.enemies) {
      e.respawn();
    }
    soundEngine.playShrine();
    saveGameToStorage(this.saveData);
    this.showToast('Santuário aceso. Recursos e frascos restaurados.');
    this.emitHud();
  }

  private startVillageIntroCutscene() {
    this.activeCutscene = 'village_intro';
    this.cutsceneTimer = 0;
    this.heldKeys.clear();
    this.isGuarding = false;
    this.px = -1.2;
    this.pz = -10.5;
    this.py = getGroundHeight(this.px, this.pz);
    this.pyaw = 0;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = 0;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
  }

  private startGateSlimeCutscene() {
    this.activeCutscene = 'gate_slime';
    this.cutsceneTimer = 0;
    this.heldKeys.clear();
    this.isGuarding = false;
    this.gateSlimeImpactTriggered = false;
    this.gateProgress = 1.0;
    this.targetGateProgress = 0.0;
    this.crankCreakAccum = 0;
    this.px = 0;
    this.pz = 16.5;
    this.py = getGroundHeight(this.px, this.pz);
    this.pyaw = 0;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = 0;
    this.playerRig.leftLeg.rotation.x = 0;
    this.playerRig.rightLeg.rotation.x = 0;
    this.world.village.gateSlime.root.visible = true;
    this.world.village.gateSlime.root.position.set(0, 0, 23.6);
    this.world.village.gateSlime.jellyGroup.scale.set(1, 1, 1);
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.emitHud();
  }

  private finalizeVillageIntroCutscene() {
    this.activeCutscene = 'none';
    this.px = -1.2;
    this.pz = -4.5;
    this.py = getGroundHeight(this.px, this.pz);
    this.pyaw = 0;
    this.camYaw = Math.PI;
    this.camPitch = 0.36;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = 0;
    this.playerRig.leftLeg.rotation.x = 0;
    this.playerRig.rightLeg.rotation.x = 0;
    this.playerRig.leftArm.rotation.x = 0;
    this.playerRig.rightArm.rotation.x = 0;
    this.playerRig.headGroup.rotation.y = 0;
    this.saveData.introCutsceneSeen = true;
    saveGameToStorage(this.saveData);
    this.showToast('Bem-vindo a Vila das Cinzas. Explore os distritos ou siga ao norte.');
    this.emitHud();
  }

  private finalizeGateSlimeCutscene() {
    this.activeCutscene = 'none';
    this.gateProgress = 0;
    this.targetGateProgress = 0;
    this.gateSlimeImpactTriggered = true;
    this.gateSlimeDead = true;
    this.world.village.gateCollider.height = 4.5;
    this.world.village.gateSlime.root.visible = false;
    this.syncGateVisuals();

    // Reset Guard cleanly to post
    const g = this.world.village.guardRig;
    g.root.position.copy(this.world.village.guardHomePos);
    g.root.rotation.y = Math.PI;
    g.head.rotation.x = 0;
    g.leftArm.rotation.set(0, 0, 0);
    g.rightArm.rotation.set(0, 0, 0);
    g.leftLeg.rotation.x = 0;
    g.rightLeg.rotation.x = 0;

    this.px = 0;
    this.pz = 16.5;
    this.py = getGroundHeight(this.px, this.pz);
    this.pyaw = 0;
    this.camYaw = Math.PI;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = 0;

    this.saveData.gateCutsceneSeen = true;
    this.saveData.gateOpened = false;
    saveGameToStorage(this.saveData);
    this.emitHud();
  }

  public skipCutscene() {
    if (this.activeCutscene === 'village_intro') {
      this.finalizeVillageIntroCutscene();
      return;
    }
    if (this.activeCutscene === 'gate_slime') {
      this.finalizeGateSlimeCutscene();
      return;
    }
    if (this.boss.phase === 'despertando') {
      this.activeCutscene = 'none';
      this.boss.skipCutscene();
      this.pendingCutsceneTitleTimer = 2.0;
      this.showToast('Combate contra o Vigia de Pedra iniciado!');
      this.emitHud();
    }
  }

  public useQuickItem(slotIdx: number) {
    if (this.screenMode !== 'playing' || this.actionState === 'dead' || this.activeCutscene !== 'none' || this.boss.phase === 'despertando') return;
    if (slotIdx === 0) {
      // Dedicated Heal Flask (key 1)
      this.useHealingFlask();
      return;
    }
    const itemId = this.saveData.quickSlots[slotIdx];
    if (!itemId) return;
    this.consumeItemById(itemId);
  }

  public useHealingFlask() {
    if (this.saveData.healCharges <= 0 || this.hp >= this.maxHp || this.actionState === 'dead') {
      this.showToast(this.saveData.healCharges <= 0 ? 'Sem cargas de cura.' : 'Vida já está cheia.');
      return;
    }
    const race = getRaceById(this.saveData.character.raceId);
    const mult = race.trait.healPowerMult ?? 1;
    const healAmt = Math.round((85 + this.saveData.attributes.espirito * 2.5) * mult);
    this.saveData.healCharges -= 1;
    this.hp = Math.min(this.maxHp, this.hp + healAmt);
    soundEngine.playShrine();
    this.showToast(`Cura restaurada (+${healAmt} PV)`);
    this.emitHud();
  }

  public consumeItemById(itemId: string): boolean {
    const def = getItemById(itemId);
    if (!def?.consumable) return false;
    if (getItemCount(this.saveData, itemId) <= 0) {
      this.showToast(`Sem ${def.name} no inventário.`);
      return false;
    }
    if (!removeItemFromInventory(this.saveData, itemId, 1)) return false;

    if (def.consumable.effect === 'heal') {
      this.hp = Math.min(this.maxHp, this.hp + def.consumable.power);
      this.showToast(`${def.name}: +${def.consumable.power} PV`);
    } else if (def.consumable.effect === 'mana') {
      this.mana = Math.min(this.maxMana, this.mana + def.consumable.power);
      this.showToast(`${def.name}: +${def.consumable.power} Mana`);
    } else if (def.consumable.effect === 'stamina_buff') {
      this.staminaBuffTimer = def.consumable.duration ?? 25;
      this.showToast(`${def.name}: Regeneração de vigor aumentada`);
    }
    soundEngine.playSpell();
    this.emitHud();
    return true;
  }

  public respawnAfterDeath() {
    if (this.actionState !== 'dead') return;
    const shrine = this.world.shrines.find((s) => s.id === this.saveData.lastShrineId) ?? this.world.shrines[0];
    this.px = shrine.x;
    this.pz = shrine.z + 2.4;
    this.py = getGroundHeight(this.px, this.pz);
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.bodyPivot.rotation.set(0, 0, 0);
    this.saveData.healCharges = this.saveData.maxHealCharges;
    this.recomputeStats(true);
    this.actionState = 'idle';
    this.deathReason = '';
    this.boss.resetEncounterIfPlayerDied();
    for (const e of this.enemies) e.respawn();
    this.updateBloodstainVisual();
    saveGameToStorage(this.saveData);
    this.emitHud();
  }

  public showToast(msg: string) {
    this.toastMessage = msg;
    this.toastTimer = 3.2;
  }

  private updateBloodstainVisual() {
    const bs = this.saveData.bloodstain;
    if (bs.active && bs.amount > 0) {
      this.bloodstainMesh.visible = true;
      this.bloodstainMesh.position.set(bs.x, getGroundHeight(bs.x, bs.z) + 0.65, bs.z);
    } else {
      this.bloodstainMesh.visible = false;
    }
  }

  private getCurrentEquipWeight(): number {
    const w = getItemById(this.saveData.equippedWeaponId)?.weight ?? 0;
    const s = this.saveData.equippedShieldId ? getItemById(this.saveData.equippedShieldId)?.weight ?? 0 : 0;
    const a = getItemById(this.saveData.equippedArmorId)?.weight ?? 0;
    return w + s + a;
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  private unbindEvents() {
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
  }

  private onResize = () => this.applyResolution();
  private onBlur = () => {
    this.heldKeys.clear();
    this.isGuarding = false;
    this.isDraggingMouse = false;
  };
  private onContextMenu = (e: MouseEvent) => e.preventDefault();
  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.screenMode !== 'playing') return;

    if (e.code === 'Escape') {
      if (this.activeCutscene !== 'none' || this.boss.phase === 'despertando') {
        this.skipCutscene();
        return;
      }
      if (this.activeModal !== 'none') {
        this.onOpenModal('none');
      } else {
        this.onOpenModal('pause');
      }
      return;
    }

    if (e.code === 'Tab') {
      e.preventDefault();
      if (this.activeCutscene !== 'none') return;
      if (this.activeModal === 'inventory') this.onOpenModal('none');
      else if (this.activeModal === 'none') this.onOpenModal('inventory');
      return;
    }

    if (this.activeModal !== 'none' || this.actionState === 'dead') return;
    if (this.activeCutscene !== 'none' || this.boss.phase === 'despertando') {
      if (e.code === 'Space' || e.code === 'Enter') this.skipCutscene();
      return;
    }

    const wasDown = this.heldKeys.has(e.code);
    this.heldKeys.add(e.code);

    if (wasDown) return; // Prevent infinite trigger by holding key!

    if (e.code === 'Space') {
      e.preventDefault();
      this.tryDodge();
    } else if (e.code === 'KeyE') {
      this.tryInteract();
    } else if (e.code === 'KeyQ') {
      this.trySkillQ();
    } else if (e.code === 'KeyR') {
      this.trySkillR();
    } else if (e.code === 'KeyF') {
      this.toggleLockOn();
    } else if (e.code === 'KeyC') {
      this.tryParry();
    } else if (e.code === 'Digit1') {
      this.useQuickItem(0);
    } else if (e.code === 'Digit2') {
      this.useQuickItem(1);
    } else if (e.code === 'Digit3') {
      this.useQuickItem(2);
    } else if (e.code === 'Digit4') {
      this.cycleSpell();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.screenMode !== 'playing' || this.activeModal !== 'none') return;
    if (this.activeCutscene !== 'none' || this.boss.phase === 'despertando' || this.actionState === 'dead') return;

    if (!this.pointerLocked && e.button === 0) {
      // Request pointer lock cleanly for third-person mouse look
      this.renderer.domElement.requestPointerLock?.();
    }

    if (e.button === 0) {
      this.tryAttack(false);
    } else if (e.button === 2) {
      if (this.saveData.equippedShieldId) {
        this.isGuarding = true;
      } else {
        this.tryAttack(true);
      }
    } else if (e.button === 1) {
      e.preventDefault();
      this.tryAttack(true);
    }

    this.isDraggingMouse = true;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 2) {
      this.isGuarding = false;
    }
    this.isDraggingMouse = false;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.screenMode !== 'playing' || this.activeModal !== 'none') return;
    if (!this.pointerLocked && !this.isDraggingMouse) return;

    const dx = this.pointerLocked ? e.movementX : e.clientX - this.lastMouseX;
    const dy = this.pointerLocked ? e.movementY : e.clientY - this.lastMouseY;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;

    const sens = 0.0028 * this.saveData.settings.cameraSensitivity;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, 0.08, 1.15);
  };

  private cycleSpell() {
    const cls = getClassById(this.saveData.character.classId);
    if (cls.startingSpells.length === 0) {
      this.showToast('Sua classe não possui magias equipadas.');
      return;
    }
    const idx = cls.startingSpells.indexOf(this.saveData.equippedSpellId ?? '');
    const next = cls.startingSpells[(idx + 1) % cls.startingSpells.length];
    this.saveData.equippedSpellId = next;
    const sp = getSpellById(next);
    if (sp) this.showToast(`Magia ativa: ${sp.name}`);
  }

  private toggleLockOn() {
    if (this.lockedTargetId) {
      this.lockedTargetId = null;
      return;
    }
    let bestId: string | null = null;
    let bestDist = 20;
    for (const e of this.enemies) {
      if (e.state === 'morte') continue;
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d < bestDist) {
        bestDist = d;
        bestId = e.config.id;
      }
    }
    if (
      this.boss.phase !== 'dormente' &&
      this.boss.phase !== 'derrotado' &&
      Math.hypot(this.boss.x - this.px, this.boss.z - this.pz) < 28
    ) {
      bestId = 'boss_vigia';
    }
    this.lockedTargetId = bestId;
  }

  private getLockedTargetPos(): { id: string; name: string; x: number; y: number; z: number; hp: number; maxHp: number } | null {
    if (!this.lockedTargetId) return null;
    if (this.lockedTargetId === 'boss_vigia') {
      if (this.boss.phase === 'derrotado' || this.boss.phase === 'dormente') {
        this.lockedTargetId = null;
        return null;
      }
      return {
        id: 'boss_vigia',
        name: this.boss.name,
        x: this.boss.x,
        y: 3.6,
        z: this.boss.z,
        hp: this.boss.hp,
        maxHp: this.boss.maxHp,
      };
    }
    const enemy = this.enemies.find((e) => e.config.id === this.lockedTargetId);
    if (!enemy || enemy.state === 'morte') {
      this.lockedTargetId = null;
      return null;
    }
    return {
      id: enemy.config.id,
      name: enemy.config.name,
      x: enemy.x,
      y: enemy.y + 1.4,
      z: enemy.z,
      hp: enemy.hp,
      maxHp: enemy.config.maxHp,
    };
  }

  private tryDodge() {
    if (this.actionState !== 'idle' || this.dodgeCooldownTimer > 0) return;
    const cls = getClassById(this.saveData.character.classId);
    const race = getRaceById(this.saveData.character.raceId);
    const overEncumbered = this.getCurrentEquipWeight() > computeMaxEquipLoad(this.saveData.attributes);
    const cost = Math.round(20 * (race.trait.dodgeStaminaCostMult ?? 1) * (overEncumbered ? 1.4 : 1));
    if (this.stamina < cost) {
      this.showToast('Vigor insuficiente para esquivar.');
      return;
    }

    this.stamina -= cost;
    this.staminaRegenDelay = 0.65;
    this.isGuarding = false;

    const move = this.getMovementVector();
    if (move.lenSq > 0.01) {
      this.dodgeDirX = move.x;
      this.dodgeDirZ = move.z;
    } else {
      this.dodgeDirX = Math.sin(this.pyaw);
      this.dodgeDirZ = Math.cos(this.pyaw);
    }

    this.pyaw = Math.atan2(this.dodgeDirX, this.dodgeDirZ);
    this.actionState = 'dodge';
    this.stateTimer = 0.34;
    this.iframeTimer = (cls.dodgeIframes + (race.trait.dodgeIframeBonus ?? 0)) * (overEncumbered ? 0.65 : 1);
    this.dodgeCooldownTimer = cls.dodgeCooldown;
    soundEngine.playDodge();
  }

  private tryParry() {
    if (this.actionState !== 'idle') return;
    const shield = this.saveData.equippedShieldId ? getItemById(this.saveData.equippedShieldId) : null;
    const cost = 14;
    if (this.stamina < cost) return;
    this.stamina -= cost;
    this.staminaRegenDelay = 0.6;
    this.actionState = 'parry';
    this.stateTimer = (shield?.shield?.parryStartup ?? 0.08) + (shield?.shield?.parryWindow ?? 0.2) + 0.14;
    soundEngine.playSwing(false);
  }

  private tryAttack(heavy: boolean) {
    if (this.actionState !== 'idle') return;
    const weapon = getItemById(this.saveData.equippedWeaponId);
    if (!weapon?.weapon) return;
    const w = weapon.weapon;
    const cost = heavy ? w.staminaCostHeavy : w.staminaCostLight;
    if (this.stamina < cost) {
      this.showToast('Vigor insuficiente!');
      return;
    }

    this.stamina -= cost;
    this.staminaRegenDelay = 0.75;
    this.isGuarding = false;
    this.attackIsHeavy = heavy;
    this.attackHitIds.clear();

    const windup = heavy ? w.windupHeavy : w.windupLight;
    const active = heavy ? w.activeHeavy : w.activeLight;
    const rec = heavy ? w.recoveryHeavy : w.recoveryLight;
    this.actionState = 'attack';
    this.stateTimer = windup + active + rec;
    this.attackWindowEnd = rec + active;
    soundEngine.playSwing(heavy);

    // Face locked target if locked
    const locked = this.getLockedTargetPos();
    if (locked) {
      this.pyaw = Math.atan2(locked.x - this.px, locked.z - this.pz);
    }

    if (w.isRanged) {
      const race = getRaceById(this.saveData.character.raceId);
      const dmg = computeWeaponDamage(weapon, this.saveData.attributes, race, heavy);
      const poise = heavy ? w.poiseDamageHeavy : w.poiseDamageLight;
      const color = w.archetype === 'cajado' ? weapon.visualTint ?? '#38bdf8' : '#e2e8f0';
      this.spawnProjectile(
        this.px + Math.sin(this.pyaw) * 0.7,
        this.py + 1.25,
        this.pz + Math.cos(this.pyaw) * 0.7,
        Math.sin(this.pyaw),
        Math.cos(this.pyaw),
        w.archetype === 'arco' ? 28 : 21,
        dmg,
        poise,
        color
      );
    }
  }

  private trySkillQ() {
    if (this.actionState !== 'idle' || this.skillQCd > 0) return;
    const weapon = getItemById(this.saveData.equippedWeaponId);
    const cls = getClassById(this.saveData.character.classId);

    // Legendary Martelo do Coração Enraizado grants exclusive Ruptura Enraizada!
    if (weapon?.weapon?.exclusiveSkillId === 'ruptura_enraizada') {
      if (this.mana < 20 || this.stamina < 28) {
        this.showToast('Mana ou Vigor insuficientes para Ruptura Enraizada.');
        return;
      }
      this.mana -= 20;
      this.stamina -= 28;
      this.skillQCd = 7.0;
      this.executeAoeSkill(5.2, 135, 72, '#4ade80');
      this.showToast('Ruptura Enraizada!');
      return;
    }

    const skill = cls.classSkillQ;
    if (this.mana < skill.manaCost || this.stamina < skill.staminaCost) {
      this.showToast('Recursos insuficientes para habilidade.');
      return;
    }
    this.mana -= skill.manaCost;
    this.stamina -= skill.staminaCost;
    this.skillQCd = skill.cooldown;
    this.executeSkill(skill.type, skill.range, skill.damageMult, skill.poiseDamage, skill.id);
  }

  private trySkillR() {
    if (this.actionState !== 'idle' || this.skillRCd > 0) return;
    const cls = getClassById(this.saveData.character.classId);
    const skill = cls.specialSkillR;
    if (this.mana < skill.manaCost || this.stamina < skill.staminaCost) {
      this.showToast('Recursos insuficientes para habilidade especial.');
      return;
    }
    this.mana -= skill.manaCost;
    this.stamina -= skill.staminaCost;
    this.skillRCd = skill.cooldown;
    this.executeSkill(skill.type, skill.range, skill.damageMult, skill.poiseDamage, skill.id);
  }

  private executeSkill(
    type: string,
    range: number,
    dmgMult: number,
    poiseDamage: number,
    skillId: string
  ) {
    const weapon = getItemById(this.saveData.equippedWeaponId);
    const race = getRaceById(this.saveData.character.raceId);
    const baseDmg = weapon ? computeWeaponDamage(weapon, this.saveData.attributes, race, true) : 45;
    const totalDmg = Math.round(baseDmg * dmgMult);

    if (type === 'summon') {
      const summonId = skillId === 'invocar_sentinela' ? 'sentinela_cinzas' : 'lobo_espectral';
      this.spawnSummon(summonId);
      return;
    }
    if (type === 'projectile' || type === 'arrow_volley') {
      soundEngine.playSpell();
      const sp = getSpellById(this.saveData.equippedSpellId);
      const color = sp?.color ?? (type === 'arrow_volley' ? '#f59e0b' : '#f97316');
      this.spawnProjectile(
        this.px + Math.sin(this.pyaw) * 0.7,
        this.py + 1.3,
        this.pz + Math.cos(this.pyaw) * 0.7,
        Math.sin(this.pyaw),
        Math.cos(this.pyaw),
        25,
        totalDmg,
        poiseDamage,
        color,
        sp?.id === 'cristal_gelo'
      );
      return;
    }
    if (type === 'trap') {
      const trapMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.4, 1.3, 12),
        new THREE.MeshBasicMaterial({ color: '#eab308', side: THREE.DoubleSide })
      );
      trapMesh.rotation.x = -Math.PI / 2;
      trapMesh.position.set(this.px, this.py + 0.08, this.pz);
      this.scene.add(trapMesh);
      this.traps.push({ mesh: trapMesh, x: this.px, z: this.pz, damage: totalDmg, poiseDamage, ttl: 24 });
      soundEngine.playSpell();
      this.showToast('Armadilha rúnica posicionada.');
      return;
    }
    if (type === 'dash_slash') {
      const res = resolveCircleCollisions(
        this.px + Math.sin(this.pyaw) * 2.8,
        this.pz + Math.cos(this.pyaw) * 2.8,
        0.5,
        this.world.colliders
      );
      this.px = res.x;
      this.pz = res.z;
      this.executeAoeSkill(range, totalDmg, poiseDamage, '#a855f7');
      return;
    }
    if (type === 'guard_stance') {
      this.shieldBuffTimer = 6.0;
      this.poise = this.maxPoise;
      this.executeAoeSkill(range, totalDmg, poiseDamage, '#eab308');
      return;
    }
    if (skillId === 'egide_inabalavel') {
      this.shieldBuffTimer = 8.0;
      this.poise = this.maxPoise;
    }
    this.executeAoeSkill(range, totalDmg, poiseDamage, '#fb923c');
  }

  private executeAoeSkill(radius: number, damage: number, poiseDamage: number, color: string) {
    soundEngine.playBossSlam();
    this.camShake = 0.25;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.3, radius, 22),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(this.px, this.py + 0.12, this.pz);
    this.scene.add(ring);
    window.setTimeout(() => this.scene.remove(ring), 240);

    for (const e of this.enemies) {
      if (e.state === 'morte') continue;
      if (Math.hypot(e.x - this.px, e.z - this.pz) <= radius) {
        this.applyDamageToEnemy(e, damage, poiseDamage);
      }
    }
    if (Math.hypot(this.boss.x - this.px, this.boss.z - this.pz) <= radius + 1.8) {
      this.applyDamageToBoss(damage, poiseDamage);
    }
  }

  private spawnSummon(summonId: 'lobo_espectral' | 'sentinela_cinzas') {
    const def = SUMMONS[summonId];
    if (!def) return;
    if (this.summons.length >= 2) {
      const oldest = this.summons.shift();
      if (oldest) this.scene.remove(oldest.mesh);
    }
    const race = getRaceById(this.saveData.character.raceId);
    const mult = (race.trait.summonPowerMult ?? 1) * (1 + this.saveData.attributes.espirito * 0.02);
    const mesh = buildSummonRig(summonId);
    const sx = this.px + Math.sin(this.pyaw + 0.7) * 2.0;
    const sz = this.pz + Math.cos(this.pyaw + 0.7) * 2.0;
    mesh.position.set(sx, getGroundHeight(sx, sz), sz);
    this.scene.add(mesh);
    this.summons.push({
      id: `${summonId}_${Date.now()}`,
      name: def.name,
      mesh,
      x: sx,
      z: sz,
      hp: Math.round(def.maxHp * mult),
      maxHp: Math.round(def.maxHp * mult),
      damage: Math.round(def.damage * mult),
      speed: def.speed,
      attackRange: def.attackRange,
      ttl: def.duration,
      attackCd: 0.4,
    });
    soundEngine.playSpell();
    this.showToast(`${def.name} invocado!`);
  }

  private spawnProjectile(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    speed: number,
    damage: number,
    poiseDamage: number,
    color: string,
    slow = false
  ) {
    if (this.projectiles.length >= 20) return;
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color })
    );
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      x,
      y,
      z,
      vx: dirX * speed,
      vy: 0,
      vz: dirZ * speed,
      damage,
      poiseDamage,
      ttl: 1.5,
      slow,
    });
  }

  private tryInteract() {
    const prompt = this.findNearestPrompt();
    if (!prompt) return;

    if (prompt.type === 'shrine') {
      this.restAtShrine(prompt.id);
      this.onOpenModal('shrine');
    } else if (prompt.type === 'npc') {
      const npc = NPCS[prompt.id];
      if (npc) {
        this.saveData.npcTalkedFlags[npc.npcId] = true;
        this.onOpenModal('npc', npc);
      }
    } else if (prompt.type === 'altar') {
      const res = attemptBossAltarRitual(this.saveData);
      this.showToast(res.message);
      if (res.ok && !this.saveData.bossDefeated && this.boss.phase === 'dormente') {
        for (const orb of this.world.altar.orbs) {
          (orb.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.0;
        }
        this.world.altar.light.intensity = 3.6;
        this.cutsceneTimer = 0;
        this.activeCutscene = 'boss';
        this.boss.startAwakeningCutscene();
        saveGameToStorage(this.saveData);
      }
    } else if (prompt.type === 'gate_crank') {
      this.saveData.gateOpened = !this.saveData.gateOpened;
      this.targetGateProgress = this.saveData.gateOpened ? 1.0 : 0.0;
      this.world.village.gateCollider.height = this.saveData.gateOpened ? 0 : 4.5;
      soundEngine.playCrankCreak();
      saveGameToStorage(this.saveData);
      this.showToast(this.saveData.gateOpened ? 'Portão Sul erguido — ponte livre!' : 'Portão Sul baixado.');
    } else if (prompt.type === 'pickup') {
      if (prompt.id.startsWith('chest_')) {
        const chestId = prompt.id.replace('chest_', '');
        const chest = this.world.chests.find((c) => c.id === chestId);
        if (chest && !chest.opened) {
          if (chest.requiresKey && getItemCount(this.saveData, chest.requiresKey) <= 0) {
            this.showToast('Requer a Chave das Catacumbas do Silêncio.');
            return;
          }
          const addRes = addItemToInventory(this.saveData, chest.itemId, 1);
          if (!addRes.added) {
            this.showToast(addRes.reason ?? 'Inventário cheio!');
            return;
          }
          chest.opened = true;
          chest.lid.rotation.x = -0.8;
          const itemDef = getItemById(chest.itemId);
          this.showToast(`Obtido: ${itemDef?.name ?? chest.itemId}`);
          saveGameToStorage(this.saveData);
        }
      } else {
        const idx = this.worldDrops.findIndex((d) => d.id === prompt.id);
        if (idx >= 0) {
          const drop = this.worldDrops[idx];
          const addRes = addItemToInventory(this.saveData, drop.itemId, drop.quantity);
          if (!addRes.added) {
            this.showToast(addRes.reason ?? 'Inventário cheio! Item permanece no chão.');
            return;
          }
          this.scene.remove(drop.mesh);
          this.worldDrops.splice(idx, 1);
          const itemDef = getItemById(drop.itemId);
          this.showToast(`Recolhido: ${itemDef?.name ?? drop.itemId}`);
          saveGameToStorage(this.saveData);
        }
      }
    } else if (prompt.type === 'inscription') {
      const ins = WORLD_INSCRIPTIONS.find((i) => i.id === prompt.id);
      if (ins) {
        this.onOpenModal('npc', undefined, { title: ins.title, text: ins.text });
      }
    }
  }

  private findNearestPrompt(): InteractionPrompt | null {
    for (const s of this.world.shrines) {
      if (Math.hypot(s.x - this.px, s.z - this.pz) < 2.8) {
        return { id: s.id, label: `[E] Descansar em ${s.name}`, type: 'shrine' };
      }
    }
    if (this.saveData.gateCutsceneSeen && Math.hypot(3.4 - this.px, 18.3 - this.pz) < 2.8) {
      return {
        id: 'south_gate_crank',
        label: this.saveData.gateOpened ? '[E] Fechar Portão Sul' : '[E] Girar Manivela e Abrir Portão Sul',
        type: 'gate_crank',
      };
    }
    if (!this.saveData.bossDefeated && this.boss.phase === 'dormente') {
      if (Math.hypot(this.world.altar.x - this.px, this.world.altar.z - this.pz) < 3.4) {
        const souls = getItemCount(this.saveData, 'alma_natureza');
        return {
          id: 'boss_altar',
          label: `[E] Altar do Vigia (${souls}/3 Almas da Natureza)`,
          type: 'altar',
        };
      }
    }
    for (const n of this.world.npcs) {
      if (Math.hypot(n.x - this.px, n.z - this.pz) < 2.9) {
        const info = NPCS[n.id];
        return { id: n.id, label: `[E] Falar com ${info?.name ?? n.id}`, type: 'npc' };
      }
    }
    for (const c of this.world.chests) {
      if (!c.opened && Math.hypot(c.x - this.px, c.z - this.pz) < 2.4) {
        return { id: `chest_${c.id}`, label: '[E] Abrir Baú Antigo', type: 'pickup' };
      }
    }
    for (const d of this.worldDrops) {
      if (!d.autoPickup && Math.hypot(d.x - this.px, d.z - this.pz) < 2.3) {
        const def = getItemById(d.itemId);
        return { id: d.id, label: `[E] Pegar ${def?.name ?? d.itemId}`, type: 'pickup' };
      }
    }
    for (const ins of WORLD_INSCRIPTIONS) {
      if (Math.hypot(ins.x - this.px, ins.z - this.pz) < 2.4) {
        return { id: ins.id, label: `[E] Ler ${ins.title}`, type: 'inscription' };
      }
    }
    return null;
  }

  private getMovementVector(): { x: number; z: number; lenSq: number } {
    let f = 0;
    let r = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) f += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) f -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) r += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) r -= 1;
    if (f === 0 && r === 0) return { x: 0, z: 0, lenSq: 0 };

    const sin = Math.sin(this.camYaw);
    const cos = Math.cos(this.camYaw);
    // Camera looks along (-sin, -cos)
    const forwardX = -sin;
    const forwardZ = -cos;
    const rightX = cos;
    const rightZ = -sin;

    let wx = forwardX * f + rightX * r;
    let wz = forwardZ * f + rightZ * r;
    const len = Math.hypot(wx, wz) || 1;
    wx /= len;
    wz /= len;
    return { x: wx, z: wz, lenSq: 1 };
  }

  private applyDamageToEnemy(enemy: EnemyInstance, rawDmg: number, poiseDmg: number) {
    const race = getRaceById(this.saveData.character.raceId);
    let dmg = rawDmg;
    if (race.trait.critBonus && Math.random() < race.trait.critBonus) {
      dmg = Math.round(dmg * 1.45);
    }
    const hit = enemy.takeDamage(dmg, poiseDmg, (dead) => {
      this.saveData.fragments += dead.config.fragmentsReward;
      this.showToast(`+${dead.config.fragmentsReward} Fragmentos de Eryndor`);
      if (dead.config.dropItemId) {
        const shouldDrop = dead.config.guaranteedDrop || Math.random() < (dead.config.dropChance ?? 0);
        if (shouldDrop) {
          this.spawnWorldDrop(dead.config.dropItemId, 1, dead.x, dead.z);
        }
      }
      saveGameToStorage(this.saveData);
    });
    if (hit) {
      soundEngine.playHit(poiseDmg > 30);
      this.hitstopTimer = poiseDmg > 35 ? 0.045 : 0.025;
      this.camShake = Math.max(this.camShake, 0.12);
      if (race.trait.lifestealOnHit) {
        this.hp = Math.min(this.maxHp, this.hp + Math.max(1, Math.round(dmg * race.trait.lifestealOnHit)));
      }
    }
  }

  private applyDamageToBoss(rawDmg: number, poiseDmg: number) {
    const hit = this.boss.takeDamage(rawDmg, poiseDmg, () => {
      const granted = grantVigiaReward(this.saveData);
      this.victoryBannerTimer = 6.0;
      this.showToast(
        granted
          ? 'Vigia de Pedra derrotado! Martelo do Coração Enraizado obtido!'
          : 'Vigia de Pedra derrotado!'
      );
      saveGameToStorage(this.saveData);
    });
    if (hit) {
      soundEngine.playHit(poiseDmg > 35);
      this.hitstopTimer = poiseDmg > 35 ? 0.05 : 0.025;
      this.camShake = Math.max(this.camShake, 0.16);
    }
  }

  private spawnWorldDrop(itemId: string, quantity: number, x: number, z: number) {
    if (this.worldDrops.length >= 24) return;
    const def = getItemById(itemId);
    if (!def) return;
    const autoPickup = def.category === 'material' || def.category === 'consumivel' || def.id === 'alma_natureza';
    const color =
      def.id === 'alma_natureza'
        ? '#4ade80'
        : def.category === 'arma' || def.category === 'unico'
        ? '#f59e0b'
        : '#60a5fa';
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(autoPickup ? 0.25 : 0.34, 0),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.5 })
    );
    const gy = getGroundHeight(x, z);
    mesh.position.set(x, gy + 0.45, z);
    this.scene.add(mesh);
    this.worldDrops.push({
      id: `drop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      itemId,
      quantity,
      autoPickup,
      x,
      y: gy + 0.45,
      z,
      mesh,
    });
  }

  private receiveHitFromEnemy(
    rawDmg: number,
    poiseDmg: number,
    parriable: boolean,
    attacker?: EnemyInstance
  ) {
    if (this.actionState === 'dead' || this.boss.phase === 'despertando') return;
    if (this.iframeTimer > 0) {
      this.showToast('Esquiva perfeita!');
      return;
    }

    // Check active Parry window
    if (this.actionState === 'parry') {
      if (parriable && attacker) {
        attacker.parryInterrupt();
        soundEngine.playParry();
        this.hitstopTimer = 0.065;
        this.camShake = 0.22;
        this.showToast('Aparada executada! Inimigo vulnerável!');
        return;
      } else {
        // Failed parry (either mistimed or unparriable attack)
        this.stamina = Math.max(0, this.stamina - 22);
      }
    }

    const race = getRaceById(this.saveData.character.raceId);
    const armor = getItemById(this.saveData.equippedArmorId);
    const shield = this.saveData.equippedShieldId ? getItemById(this.saveData.equippedShieldId) : null;
    const res = computeResistances(this.saveData.attributes, race, armor);

    let blocking = this.isGuarding && !!shield?.shield;
    if (blocking && shield?.shield) {
      const stability = Math.min(0.95, shield.shield.stability + (race.trait.blockStabilityBonus ?? 0));
      const staminaCost = poiseDmg * (1.1 - stability);
      if (this.stamina >= staminaCost) {
        this.stamina -= staminaCost;
        soundEngine.playBlock();
      } else {
        // Guard break!
        this.stamina = 0;
        blocking = false;
        this.actionState = 'staggered';
        this.stateTimer = 0.9;
        this.showToast('Guarda quebrada!');
      }
    }

    let finalDmg = applyDamageMitigation(
      rawDmg,
      res.fisico,
      blocking,
      shield?.shield?.damageReduction ?? 0
    );
    if (this.shieldBuffTimer > 0) {
      finalDmg = Math.max(1, Math.round(finalDmg * 0.72));
    }

    this.hp = Math.max(0, this.hp - finalDmg);
    this.camShake = Math.max(this.camShake, blocking ? 0.12 : 0.28);
    if (!blocking) {
      soundEngine.playHit(true);
      this.poise -= poiseDmg;
      if (this.poise <= 0 && this.hp > 0) {
        this.actionState = 'staggered';
        this.stateTimer = 0.55;
        this.poise = this.maxPoise;
      }
    }

    if (this.hp <= 0) {
      this.triggerPlayerDeath('Abatido nas cinzas de Eryndor');
    }
  }

  private triggerPlayerDeath(reason: string) {
    if (this.actionState === 'dead') return;
    this.actionState = 'dead';
    this.deathReason = reason;
    this.isGuarding = false;
    soundEngine.playDeath();
    const region = getRegionAtPosition(this.px, this.pz);
    handlePlayerDeathBloodstain(this.saveData, this.px, this.py, this.pz, region, false);
    this.updateBloodstainVisual();
    saveGameToStorage(this.saveData);
    this.emitHud();
  }

  private loop = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.stepSimulation(dt, now * 0.001);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private syncGateVisuals() {
    const v = this.world.village;
    // gateProgress: 1.0 = raised at y=4.5, 0.0 = closed flush at y=0
    const yPos = this.gateProgress * 4.5;
    v.gateGroup.position.y = yPos;
    const chainLen = Math.max(0.4, 6.2 - yPos);
    v.chainLeft.scale.y = chainLen;
    v.chainLeft.position.y = yPos + 4.4 + chainLen * 0.5;
    v.chainRight.scale.y = chainLen;
    v.chainRight.position.y = yPos + 4.4 + chainLen * 0.5;

    v.crankGroup.rotation.x = this.crankAngle;
    v.gear1.rotation.z = this.crankAngle * 0.65;
    v.gear2.rotation.z = -this.crankAngle * 0.92;
  }

  private spawnImpactBurst(x: number, y: number, z: number) {
    const palette = ['#6b4c35', '#78716c', '#4ade80', '#5c4028'];
    for (let i = 0; i < 28; i++) {
      const color = palette[i % palette.length];
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
      const size = i % 3 === 0 ? 0.16 : 0.11;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.85, size), mat);
      mesh.position.set(x + (Math.random() - 0.5) * 3.4, y + 0.12, z + (Math.random() - 0.5) * 0.6);
      this.scene.add(mesh);
      const angle = (Math.random() - 0.5) * Math.PI * 1.4;
      const sideSign = i % 2 === 0 ? 1 : -1;
      const speed = 2.4 + Math.random() * 4.5;
      this.impactDebris.push({
        mesh,
        vx: Math.sin(angle) * speed,
        vy: 3.0 + Math.random() * 4.2,
        vz: sideSign * (1.2 + Math.random() * 3.4),
        life: 1.3 + Math.random() * 0.6,
      });
    }
  }

  private spawnAnvilSparks() {
    const p = this.world.village.anvilPos;
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#fde047' : '#fb923c', transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), mat);
      mesh.position.set(p.x, p.y + 0.05, p.z);
      this.scene.add(mesh);
      this.forgeSparks.push({
        mesh,
        vx: (Math.random() - 0.5) * 3.4,
        vy: 1.8 + Math.random() * 2.6,
        vz: (Math.random() - 0.5) * 3.4,
        life: 0.35 + Math.random() * 0.25,
      });
    }
  }

  private updateVillageAmbiance(dt: number, elapsedSec: number) {
    const v = this.world.village;

    // 1. Fountain ripples & arcing water droplets
    for (let i = 0; i < v.fountainRipples.length; i++) {
      const rip = v.fountainRipples[i];
      const t = (elapsedSec * 0.55 + i * 0.5) % 1;
      const scale = 0.6 + t * 2.8;
      rip.scale.set(scale, scale, 1);
      (rip.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.52;
    }
    for (let i = 0; i < v.fountainDrops.length; i++) {
      const d = v.fountainDrops[i];
      const t = (elapsedSec * 1.15 + d.phase / (Math.PI * 2)) % 1;
      const r = t * d.radiusMax;
      const y = 3.55 - 2.75 * t * t + Math.sin(t * Math.PI) * 0.55;
      d.mesh.position.set(Math.cos(d.angle) * r, y, Math.sin(d.angle) * r);
    }

    // 2. Chimney smoke plumes
    for (let i = 0; i < v.smokePuffs.length; i++) {
      const s = v.smokePuffs[i];
      const t = (elapsedSec * 0.24 * s.speed + s.phase / (Math.PI * 2)) % 1;
      s.mesh.position.set(
        s.originX + Math.sin(elapsedSec * 0.9 + s.phase) * 0.35 + t * 0.9,
        s.originY + t * 4.2,
        s.originZ + Math.cos(elapsedSec * 0.7 + s.phase) * 0.25
      );
      const scale = 0.65 + t * 1.65;
      s.mesh.scale.setScalar(scale);
    }

    // 3. Swaying Fortress Banners
    for (let i = 0; i < v.flagsToSway.length; i++) {
      v.flagsToSway[i].rotation.y = Math.sin(elapsedSec * 2.4 + i * 1.3) * 0.24;
      v.flagsToSway[i].rotation.z = Math.sin(elapsedSec * 1.9 + i) * 0.08;
    }

    // 4. Blacksmith Bramm hammering + anvil sparks
    const hammerWave = Math.sin(elapsedSec * 5.2);
    v.blacksmithRig.rightArm.rotation.x = -0.75 - hammerWave * 0.72;
    v.forgeLight.intensity = 3.0 + Math.sin(elapsedSec * 9.0) * 0.55;
    if (this.anvilClangCooldown > 0) this.anvilClangCooldown -= dt;
    if (hammerWave > 0.95 && this.anvilClangCooldown <= 0) {
      this.anvilClangCooldown = 0.95;
      this.spawnAnvilSparks();
      const distForge = Math.hypot(this.px - v.anvilPos.x, this.pz - v.anvilPos.z);
      if (
        this.screenMode === 'playing' &&
        (distForge < 16 || (this.activeCutscene === 'village_intro' && this.cutsceneTimer >= 6.5 && this.cutsceneTimer <= 11.5))
      ) {
        soundEngine.playAnvilClang();
      }
    }

    // Update active forge sparks
    for (let i = this.forgeSparks.length - 1; i >= 0; i--) {
      const sp = this.forgeSparks[i];
      sp.life -= dt;
      sp.vy -= 9.5 * dt;
      sp.mesh.position.x += sp.vx * dt;
      sp.mesh.position.y += sp.vy * dt;
      sp.mesh.position.z += sp.vz * dt;
      (sp.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, sp.life * 2);
      if (sp.life <= 0) {
        this.scene.remove(sp.mesh);
        this.forgeSparks.splice(i, 1);
      }
    }

    // Update impact debris (dirt, pebbles, grass)
    for (let i = this.impactDebris.length - 1; i >= 0; i--) {
      const db = this.impactDebris[i];
      db.life -= dt;
      db.vy -= 14.0 * dt;
      db.mesh.position.x += db.vx * dt;
      db.mesh.position.y = Math.max(0.05, db.mesh.position.y + db.vy * dt);
      db.mesh.position.z += db.vz * dt;
      db.mesh.rotation.x += dt * 7;
      db.mesh.rotation.z += dt * 5;
      (db.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(1, db.life * 1.4);
      if (db.life <= 0) {
        this.scene.remove(db.mesh);
        this.impactDebris.splice(i, 1);
      }
    }

    // 5. Strolling villagers around Market & Central Plaza
    for (let i = 0; i < v.villagers.length; i++) {
      const vw = v.villagers[i];
      const [tx, tz] = vw.waypoints[vw.wpIdx];
      const dx = tx - vw.x;
      const dz = tz - vw.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.45) {
        vw.wpIdx = (vw.wpIdx + 1) % vw.waypoints.length;
      } else {
        vw.x += (dx / dist) * vw.speed * dt;
        vw.z += (dz / dist) * vw.speed * dt;
        vw.yaw = Math.atan2(dx, dz);
        vw.rig.root.position.set(vw.x, getGroundHeight(vw.x, vw.z), vw.z);
        vw.rig.root.rotation.y = vw.yaw;
        const step = Math.sin(elapsedSec * 6.5 + i) * 0.45;
        vw.rig.leftLeg.rotation.x = step;
        vw.rig.rightLeg.rotation.x = -step;
        vw.rig.rightArm.rotation.x = -step * 0.5;
        vw.rig.leftArm.rotation.x = step * 0.5;
      }
    }

    // 6. Idle bounce for Gate Slime before impact
    if (!this.gateSlimeDead && this.activeCutscene !== 'gate_slime') {
      const hop = Math.abs(Math.sin(elapsedSec * 3.2));
      v.gateSlime.jellyGroup.position.y = hop * 0.25;
      v.gateSlime.jellyGroup.scale.set(1 + (1 - hop) * 0.12, 0.88 + hop * 0.2, 1 + (1 - hop) * 0.12);
    }

    // 7. Smooth post-cutscene manual gate crank motion
    if (this.activeCutscene !== 'gate_slime' && Math.abs(this.gateProgress - this.targetGateProgress) > 0.005) {
      const dir = this.targetGateProgress > this.gateProgress ? 1 : -1;
      this.gateProgress = THREE.MathUtils.clamp(this.gateProgress + dir * dt * 0.45, 0, 1);
      this.crankAngle -= dir * dt * 5.2;
      this.syncGateVisuals();
    }
  }

  private getVillageIntroCutsceneFrame(t: number): {
    camPos: THREE.Vector3;
    lookAt: THREE.Vector3;
  } {
    const smooth = (a: number, b: number) => {
      const k = THREE.MathUtils.clamp((t - a) / Math.max(0.01, b - a), 0, 1);
      return k * k * (3 - 2 * k);
    };

    if (t < 6.5) {
      // Scene 1: Panoramic aerial sweep across elevated bridge, wall & walled city
      const k = smooth(0, 6.5);
      return {
        camPos: new THREE.Vector3(
          THREE.MathUtils.lerp(20, -16, k),
          THREE.MathUtils.lerp(18, 13.5, k),
          THREE.MathUtils.lerp(56, 26, k)
        ),
        lookAt: new THREE.Vector3(0, 2.5, THREE.MathUtils.lerp(12, 0, k)),
      };
    }
    if (t < 11.5) {
      // Scene 2: Forge close-up
      const k = smooth(6.5, 11.5);
      return {
        camPos: new THREE.Vector3(THREE.MathUtils.lerp(-4.8, -7.2, k), THREE.MathUtils.lerp(3.2, 2.3, k), THREE.MathUtils.lerp(12.2, 9.6, k)),
        lookAt: new THREE.Vector3(-12.2, 1.3, 8.0),
      };
    }
    if (t < 16.5) {
      // Scene 3: Market Street
      const k = smooth(11.5, 16.5);
      return {
        camPos: new THREE.Vector3(7.4, 3.0, THREE.MathUtils.lerp(10.5, -6.5, k)),
        lookAt: new THREE.Vector3(12.2, 1.5, THREE.MathUtils.lerp(6.0, -4.5, k)),
      };
    }
    if (t < 21.0) {
      // Scene 4: Tavern
      const k = smooth(16.5, 21.0);
      return {
        camPos: new THREE.Vector3(THREE.MathUtils.lerp(-6.5, -8.5, k), THREE.MathUtils.lerp(3.1, 2.2, k), THREE.MathUtils.lerp(-4.5, -10.5, k)),
        lookAt: new THREE.Vector3(-14.2, 1.9, -10.5),
      };
    }
    if (t < 24.5) {
      // Scene 5: Monumental Fountain Orbit
      const k = smooth(21.0, 24.5);
      const ang = THREE.MathUtils.lerp(0.6, -0.8, k);
      return {
        camPos: new THREE.Vector3(Math.sin(ang) * 7.2, 3.4, Math.cos(ang) * 7.2),
        lookAt: new THREE.Vector3(0, 1.7, 0),
      };
    }
    if (t < 27.8) {
      // Scene 6: Player walking into Central Plaza & pausing to look around
      const k = smooth(24.5, 27.0);
      this.px = -1.2;
      this.pz = THREE.MathUtils.lerp(-10.5, -4.5, k);
      this.py = getGroundHeight(this.px, this.pz);
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.rotation.y = 0;

      if (t < 27.0) {
        const step = Math.sin(t * 9) * 0.5;
        this.playerRig.leftLeg.rotation.x = step;
        this.playerRig.rightLeg.rotation.x = -step;
        this.playerRig.rightArm.rotation.x = -step * 0.4;
      } else {
        this.playerRig.leftLeg.rotation.x = 0;
        this.playerRig.rightLeg.rotation.x = 0;
        this.playerRig.rightArm.rotation.x = 0;
        this.playerRig.headGroup.rotation.y = Math.sin((t - 27.0) * 4.5) * 0.35;
      }
      return {
        camPos: new THREE.Vector3(THREE.MathUtils.lerp(3.2, -3.6, k), 2.1, this.pz + 2.6),
        lookAt: new THREE.Vector3(this.px, 1.4, this.pz + 1.0),
      };
    }
    // Scene 7: Smooth camera blend into standard gameplay third-person position behind player
    const k = smooth(27.8, 29.0);
    this.playerRig.headGroup.rotation.y *= 1 - k;
    return {
      camPos: new THREE.Vector3(
        THREE.MathUtils.lerp(-3.6, this.px, k),
        THREE.MathUtils.lerp(2.1, 3.6, k),
        THREE.MathUtils.lerp(this.pz + 2.6, this.pz - 5.6, k)
      ),
      lookAt: new THREE.Vector3(this.px, 1.45, this.pz + 2.0),
    };
  }

  private stepGateSlimeCutscene(dt: number, elapsedSec: number) {
    this.cutsceneTimer += dt;
    const t = this.cutsceneTimer;
    const v = this.world.village;
    const g = v.guardRig;

    if (t < 3.6) {
      // Scene 1: Player asks to open/enter; Guard nods and walks to crank mechanism
      if (t < 1.3) {
        this.camera.position.lerp(_vec3A.set(0, 2.6, 12.2), 1 - Math.exp(-8 * dt));
        this.camera.lookAt(_vec3B.set(0, 1.45, 19.2));
      } else {
        this.camera.position.lerp(_vec3A.set(-2.6, 2.0, 14.5), 1 - Math.exp(-7 * dt));
        this.camera.lookAt(_vec3B.set(1.2, 1.35, 17.6));
      }

      if (t < 2.2) {
        g.head.rotation.x = Math.sin(t * 7.5) * 0.22;
      } else {
        g.head.rotation.x = 0;
        const wk = THREE.MathUtils.clamp((t - 2.2) / 1.3, 0, 1);
        const gx = THREE.MathUtils.lerp(v.guardHomePos.x, 3.85, wk);
        const gz = THREE.MathUtils.lerp(v.guardHomePos.z, 18.3, wk);
        g.root.position.set(gx, 0, gz);
        g.root.rotation.y = Math.atan2(3.4 - gx, 18.3 - gz);
        const sw = Math.sin(t * 9) * 0.45;
        g.leftLeg.rotation.x = sw;
        g.rightLeg.rotation.x = -sw;
      }
    } else if (t < 7.4) {
      // Scene 2: Close-up on Crank; Guard grips with both hands and rotates crank -> Gate begins descending
      g.root.position.set(3.95, 0, 18.3);
      g.root.rotation.y = -Math.PI / 2;
      g.leftLeg.rotation.x = 0;
      g.rightLeg.rotation.x = 0;
      g.leftArm.rotation.x = -1.38 + Math.sin(t * 5) * 0.14;
      g.rightArm.rotation.x = -1.38 - Math.sin(t * 5) * 0.14;

      this.crankAngle += dt * 4.8;
      this.gateProgress = THREE.MathUtils.lerp(1.0, 0.56, (t - 3.6) / 3.8);
      this.syncGateVisuals();

      this.crankCreakAccum += dt;
      if (this.crankCreakAccum >= 0.9) {
        this.crankCreakAccum = 0;
        soundEngine.playCrankCreak();
      }

      this.camera.position.lerp(_vec3A.set(1.3, 2.05, 16.2), 1 - Math.exp(-9 * dt));
      this.camera.lookAt(_vec3B.set(3.45, 1.32, 18.3));
    } else if (t < 10.2) {
      // Scene 3: Exterior low-angle camera; Green Slime hops happily right under the descending gate!
      const k = (t - 7.4) / 2.8;
      this.crankAngle += dt * 5.2;
      this.gateProgress = THREE.MathUtils.lerp(0.56, 0.0, k);
      this.syncGateVisuals();

      this.crankCreakAccum += dt;
      if (this.crankCreakAccum >= 0.85) {
        this.crankCreakAccum = 0;
        soundEngine.playCrankCreak();
      }

      const slimeZ = THREE.MathUtils.lerp(23.6, 20.0, k);
      const hop = Math.abs(Math.sin(k * Math.PI * 4));
      v.gateSlime.root.position.set(0, 0, slimeZ);
      v.gateSlime.root.rotation.y = Math.PI;
      v.gateSlime.jellyGroup.position.y = hop * 0.42;
      v.gateSlime.jellyGroup.scale.set(1 + (1 - hop) * 0.16, 0.85 + hop * 0.25, 1 + (1 - hop) * 0.16);

      this.camera.position.lerp(_vec3A.set(-2.7, 0.95, 25.0), 1 - Math.exp(-10 * dt));
      this.camera.lookAt(_vec3B.set(0, 1.15, 20.4));
    } else if (t < 11.8) {
      // Scene 4: EXACT IMPACT FRAME! Gate stops flush at y=0, Slime squashes, 3D particle burst + shake + heavy impact SFX!
      this.gateProgress = 0;
      this.syncGateVisuals();
      v.gateCollider.height = 4.5;

      if (!this.gateSlimeImpactTriggered) {
        this.gateSlimeImpactTriggered = true;
        this.gateSlimeDead = true;
        v.gateSlime.root.position.set(0, 0.02, 20.0);
        v.gateSlime.jellyGroup.position.y = 0;
        v.gateSlime.jellyGroup.scale.set(1.65, 0.12, 1.65);
        this.spawnImpactBurst(0, 0.12, 20.0);
        this.camShake = 0.34;
        soundEngine.playGateImpact();
        soundEngine.playSlimeSquash();
      }

      const shakeX = (Math.random() - 0.5) * this.camShake;
      const shakeY = (Math.random() - 0.5) * this.camShake;
      this.camShake = Math.max(0, this.camShake - dt * 1.4);
      this.camera.position.set(-2.5 + shakeX, 0.95 + shakeY, 24.4);
      this.camera.lookAt(_vec3B.set(0, 0.85, 20.0));
    } else if (t < 14.0) {
      // Scene 5: Wider exterior shot as dust settles, showing closed gate & guard releasing crank
      const k = THREE.MathUtils.clamp((t - 11.8) / 1.5, 0, 1);
      g.leftArm.rotation.x *= 1 - k;
      g.rightArm.rotation.x *= 1 - k;
      g.root.position.set(
        THREE.MathUtils.lerp(3.95, v.guardHomePos.x, k),
        0,
        THREE.MathUtils.lerp(18.3, v.guardHomePos.z, k)
      );
      g.root.rotation.y = Math.PI;
      v.gateSlime.root.visible = false;

      this.camera.position.lerp(_vec3A.set(4.6, 2.8, 25.5), 1 - Math.exp(-6 * dt));
      this.camera.lookAt(_vec3B.set(0, 1.4, 19.5));
    } else if (t < 15.6) {
      // Scene 6: Smooth camera return behind player
      const k = THREE.MathUtils.clamp((t - 14.0) / 1.6, 0, 1);
      const ease = k * k * (3 - 2 * k);
      this.camera.position.set(
        THREE.MathUtils.lerp(4.6, this.px, ease),
        THREE.MathUtils.lerp(2.8, 3.6, ease),
        THREE.MathUtils.lerp(25.5, this.pz - 5.6, ease)
      );
      this.camera.lookAt(_vec3B.set(this.px, 1.45, this.pz + 2.0));
    } else {
      void elapsedSec;
      this.finalizeGateSlimeCutscene();
    }
  }

  private stepSimulation(dt: number, elapsedSec: number) {
    // Animate subtle ash drift & trees & shrine embers
    const pAttr = this.world.ashParticles.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pAttr.count; i++) {
      let y = pAttr.getY(i) - dt * 0.65;
      let x = pAttr.getX(i) + Math.sin(elapsedSec + i) * dt * 0.25;
      if (y < 0.2) y = 14;
      if (x > 50) x = -50;
      pAttr.setXY(i, x, y);
    }
    pAttr.needsUpdate = true;

    for (let i = 0; i < this.world.treesToSway.length; i++) {
      this.world.treesToSway[i].rotation.z = Math.sin(elapsedSec * 0.9 + i) * 0.025;
    }
    for (const s of this.world.shrines) {
      s.ember.rotation.y += dt * 1.4;
      s.ember.position.y = 2.45 + Math.sin(elapsedSec * 2.2) * 0.08;
    }

    // Living village animations (fountain, smoke, banners, forge, villagers, gate)
    this.updateVillageAmbiance(dt, elapsedSec);

    // Day/Night cycle progression (gentle 4-minute full cycle, preserving visibility)
    this.saveData.timeOfDay = (this.saveData.timeOfDay + dt / 240) % 1;
    this.updateAtmosphereAndLighting();

    if (this.screenMode !== 'playing') {
      // Title / Character creation scenic sweeping camera framing the Elevated Bridge & Walled City
      const angle = elapsedSec * 0.11;
      this.camera.position.set(Math.sin(angle) * 24, 13.5 + Math.sin(angle * 2) * 1.8, 42 + Math.cos(angle) * 14);
      this.camera.lookAt(0, 3.2, 6);
      return;
    }

    if (this.activeModal !== 'none') return;

    // Gentle ambient music notes during exploration
    this.ambientNoteTimer -= dt;
    if (this.ambientNoteTimer <= 0) {
      this.ambientNoteTimer = 4.6;
      const scaleNotes = [146.83, 174.61, 220.0, 261.63, 293.66];
      soundEngine.playAmbientNote(scaleNotes[Math.floor(elapsedSec) % scaleNotes.length]);
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }
    if (this.victoryBannerTimer > 0) this.victoryBannerTimer -= dt;
    if (this.pendingCutsceneTitleTimer > 0) this.pendingCutsceneTitleTimer -= dt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    // Cutscene 1: Village Intro
    if (this.activeCutscene === 'village_intro') {
      this.cutsceneTimer += dt;
      if (this.cutsceneTimer >= 29.0) {
        this.finalizeVillageIntroCutscene();
        return;
      }
      const frame = this.getVillageIntroCutsceneFrame(this.cutsceneTimer);
      this.camera.position.lerp(frame.camPos, 1 - Math.exp(-7 * dt));
      this.camera.lookAt(frame.lookAt);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.06) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    // Cutscene 2: Gate & Slime
    if (this.activeCutscene === 'gate_slime') {
      this.stepGateSlimeCutscene(dt, elapsedSec);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    // Boss Cutscene override
    if (this.boss.phase === 'despertando') {
      this.cutsceneTimer += dt;
      const info = this.boss.getCutsceneInfo(this.cutsceneTimer);
      this.camera.position.lerp(info.cameraPos, 1 - Math.exp(-6 * dt));
      this.camera.lookAt(info.lookAt);
      const res = this.boss.update(dt, this.px, this.pz, true, () => undefined);
      if (res.cutsceneFinished) {
        this.activeCutscene = 'none';
        this.pendingCutsceneTitleTimer = 2.0;
        this.showToast('Combate contra o Vigia de Pedra iniciado!');
      }
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.06) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    // Trigger Cutscene 2 once when player approaches Southern Main Gate!
    if (
      !this.saveData.gateCutsceneSeen &&
      this.actionState !== 'dead' &&
      Math.abs(this.px) < 4.5 &&
      this.pz >= 14.5 &&
      this.pz <= 19.6
    ) {
      this.startGateSlimeCutscene();
      return;
    }

    // Cooldowns & regeneration
    if (this.dodgeCooldownTimer > 0) this.dodgeCooldownTimer -= dt;
    if (this.iframeTimer > 0) this.iframeTimer -= dt;
    if (this.skillQCd > 0) this.skillQCd -= dt;
    if (this.skillRCd > 0) this.skillRCd -= dt;
    if (this.staminaBuffTimer > 0) this.staminaBuffTimer -= dt;
    if (this.shieldBuffTimer > 0) this.shieldBuffTimer -= dt;
    if (this.staminaRegenDelay > 0) this.staminaRegenDelay -= dt;

    const race = getRaceById(this.saveData.character.raceId);
    if (this.actionState === 'idle' && this.staminaRegenDelay <= 0) {
      const guardPenalty = this.isGuarding ? 0.32 : 1.0;
      const buff = this.staminaBuffTimer > 0 ? 1.5 : 1.0;
      const regen = 28 * (race.trait.staminaRegenMult ?? 1) * guardPenalty * buff;
      this.stamina = Math.min(this.maxStamina, this.stamina + regen * dt);
    }
    const manaRegen = (3.6 + this.saveData.attributes.espirito * 0.25) * (race.trait.manaRegenMult ?? 1);
    this.mana = Math.min(this.maxMana, this.mana + manaRegen * dt);

    // Player movement & combat states
    this.updatePlayerState(dt, elapsedSec);

    // Update projectiles
    this.updateProjectiles(dt);

    // Update traps
    this.updateTraps(dt);

    // Update summons
    this.updateSummons(dt);

    // Update world drops (spin + auto-pickup + bloodstain recovery)
    this.updateDropsAndBloodstain(dt, elapsedSec);

    // Update enemies
    const playerAlive = this.actionState !== 'dead';
    for (const enemy of this.enemies) {
      enemy.update(dt, this.px, this.pz, playerAlive, this.world.colliders, (dmg, poiseDmg, parriable, _atkId, attacker) => {
        this.receiveHitFromEnemy(dmg, poiseDmg, parriable, attacker);
      });
    }

    // Update Vigia de Pedra Boss
    this.boss.update(dt, this.px, this.pz, playerAlive, (dmg, poiseDmg, parriable, isRoot) => {
      if (isRoot) {
        this.stamina = Math.max(0, this.stamina - 25);
        this.showToast('Preso pelas raízes!');
      }
      this.receiveHitFromEnemy(dmg, poiseDmg, parriable);
    });

    // Camera follow + Lock-on + Wall collision clamping
    this.updateCamera(dt);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updatePlayerState(dt: number, elapsedSec: number) {
    if (this.actionState === 'dead') {
      this.playerRig.bodyPivot.rotation.x = Math.min(Math.PI / 2, this.playerRig.bodyPivot.rotation.x + dt * 3.5);
      return;
    }

    const cls = getClassById(this.saveData.character.classId);

    if (this.actionState === 'dodge') {
      this.stateTimer -= dt;
      const speed = cls.dodgeDistance / 0.34;
      const next = resolveCircleCollisions(
        this.px + this.dodgeDirX * speed * dt,
        this.pz + this.dodgeDirZ * speed * dt,
        0.48,
        this.world.colliders
      );
      this.px = next.x;
      this.pz = next.z;
      this.playerRig.bodyPivot.rotation.x = 0.48;
      if (this.stateTimer <= 0) {
        this.actionState = 'idle';
        this.playerRig.bodyPivot.rotation.x = 0;
      }
    } else if (this.actionState === 'attack') {
      this.stateTimer -= dt;
      const weapon = getItemById(this.saveData.equippedWeaponId);
      const w = weapon?.weapon;
      const rec = w ? (this.attackIsHeavy ? w.recoveryHeavy : w.recoveryLight) : 0.25;

      // Active hit detection window
      if (w && !w.isRanged && this.stateTimer <= this.attackWindowEnd && this.stateTimer > rec) {
        this.playerRig.rightArm.rotation.x = 0.95;
        this.performMeleeHitboxCheck(weapon);
      } else if (this.stateTimer > this.attackWindowEnd) {
        this.playerRig.rightArm.rotation.x = -1.55; // Windup raise
      } else {
        this.playerRig.rightArm.rotation.x *= 0.85;
      }

      if (this.stateTimer <= 0) {
        this.actionState = 'idle';
        this.playerRig.rightArm.rotation.x = 0;
      }
    } else if (this.actionState === 'parry') {
      this.stateTimer -= dt;
      this.playerRig.leftArm.rotation.x = -1.2;
      this.playerRig.leftArm.rotation.y = 0.5;
      if (this.stateTimer <= 0) {
        this.actionState = 'idle';
        this.playerRig.leftArm.rotation.set(0, 0, 0);
      }
    } else if (this.actionState === 'staggered') {
      this.stateTimer -= dt;
      this.playerRig.bodyPivot.rotation.x = -0.22;
      if (this.stateTimer <= 0) {
        this.actionState = 'idle';
        this.playerRig.bodyPivot.rotation.x = 0;
      }
    } else {
      // Idle / Move / Sprint
      const move = this.getMovementVector();
      const sprinting = (this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight')) && !this.isGuarding && this.stamina > 2;
      const overEncumbered = this.getCurrentEquipWeight() > computeMaxEquipLoad(this.saveData.attributes);

      if (move.lenSq > 0.01) {
        let speed = sprinting ? 7.6 : 4.9;
        if (this.isGuarding) speed *= 0.58;
        if (overEncumbered) speed *= 0.72;
        if (sprinting) {
          this.stamina = Math.max(0, this.stamina - 15 * dt);
          this.staminaRegenDelay = 0.5;
        }
        const next = resolveCircleCollisions(
          this.px + move.x * speed * dt,
          this.pz + move.z * speed * dt,
          0.48,
          this.world.colliders
        );
        this.px = next.x;
        this.pz = next.z;

        const targetYaw = Math.atan2(move.x, move.z);
        const diff = Math.atan2(Math.sin(targetYaw - this.pyaw), Math.cos(targetYaw - this.pyaw));
        this.pyaw += diff * Math.min(1, dt * 14);

        const swing = Math.sin(elapsedSec * (sprinting ? 14 : 9)) * 0.55;
        this.playerRig.leftLeg.rotation.x = swing;
        this.playerRig.rightLeg.rotation.x = -swing;
        this.playerRig.rightArm.rotation.x = -swing * 0.45;
        this.footstepTimer -= dt;
        if (this.footstepTimer <= 0) {
          this.footstepTimer = sprinting ? 0.28 : 0.42;
          soundEngine.playFootstep();
        }
      } else {
        this.playerRig.leftLeg.rotation.x *= 0.82;
        this.playerRig.rightLeg.rotation.x *= 0.82;
        this.playerRig.rightArm.rotation.x *= 0.82;
      }

      if (this.isGuarding) {
        this.playerRig.leftArm.rotation.x = -0.95;
        this.playerRig.leftArm.rotation.y = 0.55;
      } else {
        this.playerRig.leftArm.rotation.set(0, 0, 0);
      }
    }

    this.py = getGroundHeight(this.px, this.pz);
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pyaw;
    this.playerLight.position.set(this.px, this.py + 2.2, this.pz);
    this.keyLight.position.set(this.px + 18, 28, this.pz + 14);
    this.keyLight.target.position.set(this.px, this.py, this.pz);
  }

  private performMeleeHitboxCheck(weapon: ReturnType<typeof getItemById>) {
    if (!weapon?.weapon) return;
    const w = weapon.weapon;
    const race = getRaceById(this.saveData.character.raceId);
    const dmg = computeWeaponDamage(weapon, this.saveData.attributes, race, this.attackIsHeavy);
    const poiseDmg = this.attackIsHeavy ? w.poiseDamageHeavy : w.poiseDamageLight;
    const fwdX = Math.sin(this.pyaw);
    const fwdZ = Math.cos(this.pyaw);
    const minCos = Math.cos(THREE.MathUtils.degToRad(w.arcDeg * 0.55));

    for (const enemy of this.enemies) {
      if (enemy.state === 'morte' || this.attackHitIds.has(enemy.config.id)) continue;
      const dx = enemy.x - this.px;
      const dz = enemy.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist <= w.range + 0.55) {
        const dot = (dx / (dist || 1)) * fwdX + (dz / (dist || 1)) * fwdZ;
        if (dot >= minCos || dist < 1.1) {
          this.attackHitIds.add(enemy.config.id); // Single hit per swing!
          this.applyDamageToEnemy(enemy, dmg, poiseDmg);
        }
      }
    }

    if (
      !this.attackHitIds.has('boss_vigia') &&
      this.boss.phase !== 'dormente' &&
      this.boss.phase !== 'derrotado'
    ) {
      const dx = this.boss.x - this.px;
      const dz = this.boss.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist <= w.range + 2.0) {
        const dot = (dx / (dist || 1)) * fwdX + (dz / (dist || 1)) * fwdZ;
        if (dot >= minCos * 0.7 || dist < 2.6) {
          this.attackHitIds.add('boss_vigia');
          this.applyDamageToBoss(dmg, poiseDmg);
        }
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.ttl -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.y += dt * 8;

      let remove = p.ttl <= 0;
      // Check wall collisions
      const resolved = resolveCircleCollisions(p.x, p.z, 0.25, this.world.colliders);
      if (Math.hypot(resolved.x - p.x, resolved.z - p.z) > 0.05) {
        remove = true;
      }

      if (!remove) {
        for (const e of this.enemies) {
          if (e.state === 'morte') continue;
          if (Math.hypot(e.x - p.x, e.z - p.z) < 0.95) {
            if (p.slow) e.slowTimer = 3.5;
            this.applyDamageToEnemy(e, p.damage, p.poiseDamage);
            remove = true;
            break;
          }
        }
      }

      if (!remove && this.boss.phase !== 'dormente' && this.boss.phase !== 'derrotado') {
        if (Math.hypot(this.boss.x - p.x, this.boss.z - p.z) < 2.2) {
          this.applyDamageToBoss(p.damage, p.poiseDamage);
          remove = true;
        }
      }

      if (remove) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateTraps(dt: number) {
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const tr = this.traps[i];
      tr.ttl -= dt;
      let triggered = false;
      for (const e of this.enemies) {
        if (e.state !== 'morte' && Math.hypot(e.x - tr.x, e.z - tr.z) < 2.0) {
          this.applyDamageToEnemy(e, tr.damage, tr.poiseDamage);
          triggered = true;
          break;
        }
      }
      if (!triggered && this.boss.phase !== 'dormente' && this.boss.phase !== 'derrotado') {
        if (Math.hypot(this.boss.x - tr.x, this.boss.z - tr.z) < 2.8) {
          this.applyDamageToBoss(tr.damage, tr.poiseDamage);
          triggered = true;
        }
      }
      if (triggered || tr.ttl <= 0) {
        if (triggered) soundEngine.playBossSlam();
        this.scene.remove(tr.mesh);
        this.traps.splice(i, 1);
      }
    }
  }

  private updateSummons(dt: number) {
    for (let i = this.summons.length - 1; i >= 0; i--) {
      const s = this.summons[i];
      s.ttl -= dt;
      s.attackCd -= dt;
      if (s.ttl <= 0 || s.hp <= 0) {
        this.scene.remove(s.mesh);
        this.summons.splice(i, 1);
        continue;
      }

      // Find nearest valid enemy or active boss
      let tx = this.px;
      let tz = this.pz;
      let targetEnemy: EnemyInstance | null = null;
      let targetBoss = false;
      let bestDist = 18;

      for (const e of this.enemies) {
        if (e.state === 'morte') continue;
        const d = Math.hypot(e.x - s.x, e.z - s.z);
        if (d < bestDist) {
          bestDist = d;
          tx = e.x;
          tz = e.z;
          targetEnemy = e;
        }
      }
      if (this.boss.phase !== 'dormente' && this.boss.phase !== 'derrotado') {
        const bd = Math.hypot(this.boss.x - s.x, this.boss.z - s.z);
        if (bd < bestDist + 4) {
          bestDist = bd;
          tx = this.boss.x;
          tz = this.boss.z;
          targetEnemy = null;
          targetBoss = true;
        }
      }

      const dx = tx - s.x;
      const dz = tz - s.z;
      const dist = Math.hypot(dx, dz);
      if (dist > s.attackRange) {
        const next = resolveCircleCollisions(
          s.x + (dx / (dist || 1)) * s.speed * dt,
          s.z + (dz / (dist || 1)) * s.speed * dt,
          0.4,
          this.world.colliders
        );
        s.x = next.x;
        s.z = next.z;
      } else if ((targetEnemy || targetBoss) && s.attackCd <= 0) {
        s.attackCd = 1.1;
        if (targetEnemy) {
          this.applyDamageToEnemy(targetEnemy, s.damage, 10);
        } else if (targetBoss) {
          // Cap summon poise damage so summons never perma-stun the boss
          this.applyDamageToBoss(s.damage, 6);
        }
      }

      s.mesh.position.set(s.x, getGroundHeight(s.x, s.z), s.z);
      if (dist > 0.1) s.mesh.rotation.y = Math.atan2(dx, dz);
    }
  }

  private updateDropsAndBloodstain(dt: number, elapsedSec: number) {
    // Auto-pickup materials / consumables / Almas da Natureza when inventory has space
    for (let i = this.worldDrops.length - 1; i >= 0; i--) {
      const d = this.worldDrops[i];
      d.mesh.rotation.y += dt * 2.2;
      d.mesh.position.y = d.y + Math.sin(elapsedSec * 3) * 0.12;
      if (d.autoPickup && Math.hypot(d.x - this.px, d.z - this.pz) < 1.65) {
        const res = addItemToInventory(this.saveData, d.itemId, d.quantity);
        if (res.added) {
          const def = getItemById(d.itemId);
          this.showToast(`Recolhido: ${def?.name ?? d.itemId}`);
          this.scene.remove(d.mesh);
          this.worldDrops.splice(i, 1);
          saveGameToStorage(this.saveData);
        }
      }
    }

    // Recover bloodstain once on walk-over
    if (this.saveData.bloodstain.active) {
      this.bloodstainMesh.rotation.y += dt * 1.8;
      const bs = this.saveData.bloodstain;
      if (Math.hypot(bs.x - this.px, bs.z - this.pz) < 1.8) {
        const recovered = recoverBloodstain(this.saveData);
        if (recovered > 0) {
          this.showToast(`Fragmentos recuperados: +${recovered}`);
          soundEngine.playShrine();
          this.updateBloodstainVisual();
          saveGameToStorage(this.saveData);
        }
      }
    }
  }

  private updateAtmosphereAndLighting() {
    const region = this.screenMode !== 'playing' ? 'vila_das_cinzas' : getRegionAtPosition(this.px, this.pz);
    const info = REGIONS[region];
    const sunCurve = Math.sin(this.saveData.timeOfDay * Math.PI * 2);
    const dayFactor = THREE.MathUtils.clamp((sunCurve + 1) * 0.5, 0.38, 1.0);

    const fogColor =
      region === 'vila_das_cinzas'
        ? new THREE.Color(info.fogHex).multiplyScalar(0.75 + dayFactor * 0.35)
        : new THREE.Color(info.fogHex).multiplyScalar(0.55 + dayFactor * 0.55);

    this.scene.background = fogColor;
    (this.scene.fog as THREE.FogExp2).color.copy(fogColor);
    (this.scene.fog as THREE.FogExp2).density = info.fogDensity;

    if (region === 'vila_das_cinzas') {
      this.keyLight.intensity = 1.25 + dayFactor * 0.9;
      this.hemiLight.intensity = 0.85 + dayFactor * 0.4;
    } else {
      this.keyLight.intensity = 0.75 + dayFactor * 1.15;
      this.hemiLight.intensity = 0.55 + dayFactor * 0.45;
    }
  }

  private updateCamera(dt: number) {
    const locked = this.getLockedTargetPos();
    if (locked) {
      const desiredYaw = Math.atan2(this.px - locked.x, this.pz - locked.z);
      const diff = Math.atan2(Math.sin(desiredYaw - this.camYaw), Math.cos(desiredYaw - this.camYaw));
      this.camYaw += diff * Math.min(1, dt * 6.5);
    }

    const horiz = Math.cos(this.camPitch) * this.camDist;
    const vert = Math.sin(this.camPitch) * this.camDist;
    const rawCx = this.px + Math.sin(this.camYaw) * horiz;
    const rawCy = this.py + 1.55 + vert;
    const rawCz = this.pz + Math.cos(this.camYaw) * horiz;

    const safe = clampCameraAgainstWalls(
      this.px,
      this.py + 1.4,
      this.pz,
      rawCx,
      rawCy,
      rawCz,
      this.world.colliders
    );

    if (this.camShake > 0) {
      this.camShake = Math.max(0, this.camShake - dt * 1.8);
    }
    const shakeX = (Math.random() - 0.5) * this.camShake;
    const shakeY = (Math.random() - 0.5) * this.camShake;

    _vec3A.set(safe.x + shakeX, Math.max(getGroundHeight(safe.x, safe.z) + 0.65, safe.y + shakeY), safe.z);
    this.camera.position.lerp(_vec3A, 1 - Math.exp(-16 * dt));

    if (locked) {
      _vec3B.set((this.px + locked.x) * 0.5, this.py + 1.5, (this.pz + locked.z) * 0.5);
    } else {
      _vec3B.set(this.px, this.py + 1.45, this.pz);
    }
    this.camera.lookAt(_vec3B);
  }

  private emitHud() {
    const race = getRaceById(this.saveData.character.raceId);
    const cls = getClassById(this.saveData.character.classId);
    const weapon = getItemById(this.saveData.equippedWeaponId);
    const shield = this.saveData.equippedShieldId ? getItemById(this.saveData.equippedShieldId) : null;
    const spell = getSpellById(this.saveData.equippedSpellId);
    const regionId = getRegionAtPosition(this.px, this.pz);
    const regionInfo = REGIONS[regionId];

    let lockedTarget: HudSnapshot['lockedTarget'] = null;
    const lt = this.getLockedTargetPos();
    if (lt) {
      _vec3A.set(lt.x, lt.y, lt.z).project(this.camera);
      lockedTarget = {
        name: lt.name,
        hp: lt.hp,
        maxHp: lt.maxHp,
        screenX: ((_vec3A.x + 1) / 2) * this.container.clientWidth,
        screenY: ((-_vec3A.y + 1) / 2) * this.container.clientHeight,
        visible: _vec3A.z < 1,
      };
    }

    const qSkill = weapon?.weapon?.exclusiveSkillId === 'ruptura_enraizada'
      ? { name: 'Ruptura Enraizada', cd: 7.0 }
      : { name: cls.classSkillQ.name, cd: cls.classSkillQ.cooldown };

    const bossActive =
      this.boss.phase !== 'dormente' &&
      this.boss.phase !== 'derrotado' &&
      this.boss.phase !== 'despertando';

    let cutscene: HudSnapshot['cutscene'] = null;
    if (this.activeCutscene === 'village_intro') {
      const t = this.cutsceneTimer;
      if (t < 6.5) {
        cutscene = {
          active: true,
          kind: 'village_intro',
          title: 'VILA DAS CINZAS',
          subtitle: 'Muralhas, torres e a grande ponte sobre o abismo',
          caption: 'Último bastião habitado de Eryndor sob a luz cinzenta do dia.',
          canSkip: true,
        };
      } else if (t < 11.5) {
        cutscene = {
          active: true,
          kind: 'village_intro',
          title: 'FORJA',
          subtitle: 'Armas, armaduras e melhorias',
          caption: 'O ferreiro Bramm molda aço e ferro quente no coração da oficina.',
          canSkip: true,
        };
      } else if (t < 16.5) {
        cutscene = {
          active: true,
          kind: 'village_intro',
          title: 'MERCADO',
          subtitle: 'Compre, venda e negocie',
          caption: 'Comerciantes, herbalistas e relíquias movem as ruas de pedra.',
          canSkip: true,
        };
      } else if (t < 21.0) {
        cutscene = {
          active: true,
          kind: 'village_intro',
          title: 'TABERNA',
          subtitle: 'Rumores, encontros e histórias',
          caption: 'Na Taberna O Último Braseiro correm relatos das ruínas distantes.',
          canSkip: true,
        };
      } else if (t < 24.5) {
        cutscene = {
          active: true,
          kind: 'village_intro',
          title: 'PRAÇA CENTRAL',
          subtitle: 'A Fonte das Águas Antigas',
          caption: 'Todas as avenidas convergem diante da fonte monumental.',
          canSkip: true,
        };
      } else {
        cutscene = {
          active: true,
          kind: 'village_intro',
          title: this.saveData.character.name.toUpperCase(),
          subtitle: `${race.name} · ${cls.name}`,
          caption: 'Um novo errante cruza as ruas de Vila das Cinzas.',
          canSkip: true,
        };
      }
    } else if (this.activeCutscene === 'gate_slime') {
      const t = this.cutsceneTimer;
      if (t < 3.6) {
        cutscene = {
          active: true,
          kind: 'gate_slime',
          title: 'PORTÃO PRINCIPAL',
          subtitle: 'Entrada Fortificada de Vila das Cinzas',
          speaker: 'Personagem',
          caption: '“Ei! Abram os portões! Preciso entrar!”',
          canSkip: true,
        };
      } else if (t < 7.4) {
        cutscene = {
          active: true,
          kind: 'gate_slime',
          title: 'MECANISMO DO PORTÃO',
          subtitle: 'Engrenagens e Correntes',
          speaker: 'Guarda da Muralha',
          caption: '“Segurem firme! Descendo o portão sul!”',
          canSkip: true,
        };
      } else if (t < 10.2) {
        cutscene = {
          active: true,
          kind: 'gate_slime',
          title: 'CAMINHO DA PONTE',
          subtitle: 'Lado Exterior',
          caption: 'Um Slime verde salta despreocupado diretamente sob a trajetória do portão...',
          canSkip: true,
        };
      } else if (t < 11.8) {
        cutscene = {
          active: true,
          kind: 'gate_slime',
          title: 'IMPACTO!',
          subtitle: 'Portão Fechado',
          caption: 'O portão pesado atinge o solo com estrondo, esmagando o Slime!',
          canSkip: true,
        };
      } else {
        cutscene = {
          active: true,
          kind: 'gate_slime',
          title: 'ENTRADA SELADA',
          subtitle: 'Vila das Cinzas Protegida',
          caption: 'A poeira baixa enquanto o guarda solta a manivela do portão.',
          canSkip: true,
        };
      }
    } else if (this.boss.phase === 'despertando') {
      const cInfo = this.boss.getCutsceneInfo(this.cutsceneTimer);
      cutscene = {
        active: true,
        kind: 'boss',
        title: this.boss.name,
        subtitle: this.boss.subtitle,
        caption: cInfo.caption,
        canSkip: true,
      };
    } else if (this.pendingCutsceneTitleTimer > 0) {
      cutscene = {
        active: false,
        kind: 'boss',
        title: this.boss.name,
        subtitle: this.boss.subtitle,
        caption: '',
      };
    }

    const tod = this.saveData.timeOfDay;
    const timeLabel = tod < 0.25 ? 'Alvorada Cinzenta' : tod < 0.6 ? 'Dia Sombrio' : tod < 0.8 ? 'Crepúsculo' : 'Noite Sem Estrelas';

    this.onHudUpdate({
      screen: this.screenMode,
      playerName: this.saveData.character.name,
      raceName: race.name,
      className: cls.name,
      level: this.saveData.level,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      mana: Math.round(this.mana),
      maxMana: this.maxMana,
      poise: Math.round(this.poise),
      maxPoise: this.maxPoise,
      healCharges: this.saveData.healCharges,
      maxHealCharges: this.saveData.maxHealCharges,
      fragments: this.saveData.fragments,
      natureSouls: getItemCount(this.saveData, 'alma_natureza'),
      regionId,
      regionName: regionInfo.name,
      timeOfDay: tod,
      timeLabel,
      equippedWeaponName: weapon?.name ?? 'Desarmado',
      equippedShieldName: shield?.name ?? null,
      equippedSpellName: spell?.name ?? null,
      skillQName: qSkill.name,
      skillQCooldown: Math.max(0, Number(this.skillQCd.toFixed(1))),
      skillQMaxCooldown: qSkill.cd,
      skillRName: cls.specialSkillR.name,
      skillRCooldown: Math.max(0, Number(this.skillRCd.toFixed(1))),
      skillRMaxCooldown: cls.specialSkillR.cooldown,
      activeSummons: this.summons.length,
      maxSummons: 2,
      lockedTarget,
      boss: bossActive
        ? {
            active: true,
            name: this.boss.name,
            subtitle: this.boss.subtitle,
            hp: this.boss.hp,
            maxHp: this.boss.maxHp,
            poise: this.boss.poise,
            maxPoise: this.boss.maxPoise,
            phase: this.boss.phase,
            currentAttackLabel: this.boss.getCurrentAttackLabel(),
          }
        : null,
      cutscene,
      prompt: this.findNearestPrompt(),
      toastMessage: this.toastMessage,
      isDead: this.actionState === 'dead',
      deathReason: this.deathReason,
      bloodstainActive: this.saveData.bloodstain.active,
      bloodstainAmount: this.saveData.bloodstain.amount,
      victoryBanner: this.victoryBannerTimer > 0,
      playerStateLabel: this.actionState,
      isGuarding: this.isGuarding,
      isOverencumbered: this.getCurrentEquipWeight() > computeMaxEquipLoad(this.saveData.attributes),
      pointerLocked: this.pointerLocked,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
