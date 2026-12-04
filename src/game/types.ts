export type AttributeKey =
  | 'vitalidade'
  | 'forca'
  | 'destreza'
  | 'inteligencia'
  | 'espirito'
  | 'resistencia'
  | 'carga';

export interface Attributes {
  vitalidade: number;
  forca: number;
  destreza: number;
  inteligencia: number;
  espirito: number;
  resistencia: number;
  carga: number;
}

export type ResistanceType = 'fisico' | 'fogo' | 'gelo' | 'eletrico' | 'arcano' | 'abissal';

export interface Resistances {
  fisico: number;
  fogo: number;
  gelo: number;
  eletrico: number;
  arcano: number;
  abissal: number;
}

export type RaceId =
  | 'humano'
  | 'alto_elfo'
  | 'elfo_floresta'
  | 'anao_ferro'
  | 'orc_guerra'
  | 'meio_elfo'
  | 'draconato'
  | 'fada'
  | 'fae_ancestral'
  | 'celestial'
  | 'umbral'
  | 'elemental'
  | 'feralis'
  | 'felino'
  | 'lupino'
  | 'taurino'
  | 'driade'
  | 'silvano'
  | 'subterraneo'
  | 'cristalino'
  | 'golemanter'
  | 'nascido_abismo'
  | 'igneo'
  | 'glacial'
  | 'tempestario'
  | 'celestial_alado'
  | 'vampirico'
  | 'revenante'
  | 'quimerico'
  | 'primordial';

export interface RaceTrait {
  id: string;
  name: string;
  description: string;
  staminaRegenMult?: number;
  manaRegenMult?: number;
  dodgeIframeBonus?: number;
  dodgeStaminaCostMult?: number;
  lifestealOnHit?: number;
  poiseBonus?: number;
  critBonus?: number;
  spellDamageMult?: number;
  physicalDamageMult?: number;
  summonPowerMult?: number;
  healPowerMult?: number;
  blockStabilityBonus?: number;
}

export interface RaceDef {
  id: RaceId;
  name: string;
  lore: string;
  attributeMods: Partial<Attributes>;
  resistances: Partial<Resistances>;
  trait: RaceTrait;
  appearance: {
    skinColor: string;
    accentColor: string;
    eyeColor: string;
    heightScale: number;
    bulkScale: number;
    hasWings?: boolean;
    hasHorns?: boolean;
    earStyle?: 'human' | 'pointed' | 'beast';
    tailStyle?: 'none' | 'feline' | 'lupine' | 'dragon';
    crystalCrown?: boolean;
    provisionalNote?: string;
  };
}

export type ClassId =
  | 'guerreiro'
  | 'assassino'
  | 'mago'
  | 'invocador'
  | 'guardiao'
  | 'patrulheiro';

export interface SkillDef {
  id: string;
  name: string;
  description: string;
  manaCost: number;
  staminaCost: number;
  cooldown: number;
  castTime: number;
  damageMult: number;
  poiseDamage: number;
  range: number;
  type: 'melee_slam' | 'dash_slash' | 'projectile' | 'aoe_burst' | 'summon' | 'guard_stance' | 'arrow_volley' | 'trap' | 'rooted_rupture';
  element: ResistanceType;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  title: string;
  description: string;
  strengths: string[];
  weaknesses: string[];
  baseAttributes: Attributes;
  startingWeaponId: string;
  startingShieldId: string | null;
  startingArmorId: string;
  startingSpells: string[];
  classSkillQ: SkillDef;
  specialSkillR: SkillDef;
  dodgeCooldown: number;
  dodgeIframes: number;
  dodgeDistance: number;
  cloakColor: string;
}

export type ItemCategory =
  | 'arma'
  | 'escudo'
  | 'armadura'
  | 'consumivel'
  | 'material'
  | 'chave'
  | 'missao'
  | 'unico';

export type ItemRarity = 'comum' | 'incomum' | 'raro' | 'epico' | 'lendario' | 'mitico';

export type WeaponArchetype =
  | 'espada'
  | 'espadao'
  | 'machado'
  | 'martelo'
  | 'adaga'
  | 'cajado'
  | 'arco';

export interface WeaponStats {
  archetype: WeaponArchetype;
  baseDamage: number;
  element: ResistanceType;
  scaling: Partial<Record<AttributeKey, number>>;
  range: number;
  arcDeg: number;
  staminaCostLight: number;
  staminaCostHeavy: number;
  windupLight: number;
  activeLight: number;
  recoveryLight: number;
  windupHeavy: number;
  activeHeavy: number;
  recoveryHeavy: number;
  poiseDamageLight: number;
  poiseDamageHeavy: number;
  exclusiveSkillId?: string;
  isRanged?: boolean;
  isMagicFocus?: boolean;
}

export interface ShieldStats {
  damageReduction: number; // 0 - 1
  stability: number; // reduces stamina loss on block
  parryWindow: number; // seconds
  parryStartup: number;
}

export interface ArmorStats {
  defense: number;
  poise: number;
  resistances: Partial<Resistances>;
}

export interface ConsumableStats {
  effect: 'heal' | 'mana' | 'stamina_buff' | 'cure_antidote';
  power: number;
  duration?: number;
}

export interface ItemDef {
  id: string;
  name: string;
  description: string;
  category: ItemCategory;
  rarity: ItemRarity;
  weight: number;
  value: number; // Fragmentos de Eryndor
  unique?: boolean;
  questItem?: boolean;
  stackable: boolean;
  maxStack: number;
  weapon?: WeaponStats;
  shield?: ShieldStats;
  armor?: ArmorStats;
  consumable?: ConsumableStats;
  visualTint?: string;
}

export interface InventoryEntry {
  itemId: string;
  quantity: number;
}

export type SpellCategory =
  | 'fogo'
  | 'gelo'
  | 'eletricidade'
  | 'arcano'
  | 'espiritual'
  | 'protecao'
  | 'controle';

export interface SpellDef {
  id: string;
  name: string;
  category: SpellCategory;
  description: string;
  manaCost: number;
  castTime: number;
  cooldown: number;
  range: number;
  damage: number;
  poiseDamage: number;
  element: ResistanceType;
  targetType: 'projectile' | 'aoe' | 'self_shield' | 'summon';
  summonId?: string;
  color: string;
  interruptible: boolean;
  manaLossOnInterrupt: number; // 0..1 fraction
}

export interface SummonDef {
  id: string;
  name: string;
  maxHp: number;
  damage: number;
  speed: number;
  attackRange: number;
  duration: number;
  manaCost: number;
  cooldown: number;
  color: string;
}

export type RegionId =
  | 'vila_das_cinzas'
  | 'floresta_enraizada'
  | 'catacumbas_silencio'
  | 'fortaleza_rubra';

export interface RegionInfo {
  id: RegionId;
  name: string;
  subtitle: string;
  ambientHex: string;
  fogHex: string;
  fogDensity: number;
}

export type EnemyState =
  | 'ocioso'
  | 'patrulha'
  | 'investigacao'
  | 'perseguicao'
  | 'preparacao'
  | 'ataque'
  | 'recuperacao'
  | 'atordoamento'
  | 'morte';

export type BossPhase = 'dormente' | 'despertando' | 'fase1' | 'fase2' | 'fase3' | 'atordoado' | 'derrotado';

export interface CharacterConfig {
  name: string;
  raceId: RaceId;
  classId: ClassId;
}

export interface BloodstainData {
  active: boolean;
  amount: number;
  x: number;
  y: number;
  z: number;
  regionId: RegionId;
}

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  cameraSensitivity: number;
  pixelScale: number; // 0.35 (heavy pixel) to 1.0 (crisp native)
}

export interface SaveData {
  version: number;
  timestamp: number;
  character: CharacterConfig;
  level: number;
  attributes: Attributes;
  fragments: number;
  healCharges: number;
  maxHealCharges: number;
  inventory: InventoryEntry[];
  equippedWeaponId: string;
  equippedShieldId: string | null;
  equippedArmorId: string;
  equippedSpellId: string | null;
  quickSlots: (string | null)[];
  lastShrineId: string;
  activatedShrines: string[];
  unlockedRegions: RegionId[];
  bossDefeated: boolean;
  ritualCompleted: boolean;
  introCutsceneSeen: boolean;
  gateCutsceneSeen: boolean;
  gateOpened: boolean;
  uniqueItemsClaimed: string[];
  questsCompleted: string[];
  npcTalkedFlags: Record<string, boolean>;
  bloodstain: BloodstainData;
  timeOfDay: number; // 0..1 (0.35 = moody day)
  settings: GameSettings;
}

export type ActiveModal =
  | 'none'
  | 'inventory'
  | 'shrine'
  | 'npc'
  | 'pause'
  | 'settings'
  | 'credits'
  | 'tests';

export interface InteractionPrompt {
  id: string;
  label: string;
  type: 'shrine' | 'altar' | 'npc' | 'pickup' | 'inscription' | 'gate_crank';
}

export interface NpcShopState {
  npcId: string;
  name: string;
  role: string;
  greeting: string;
  loreLines: string[];
  shopItemIds: string[];
}

export interface HudSnapshot {
  screen: 'title' | 'create' | 'playing';
  playerName: string;
  raceName: string;
  className: string;
  level: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  mana: number;
  maxMana: number;
  poise: number;
  maxPoise: number;
  healCharges: number;
  maxHealCharges: number;
  fragments: number;
  natureSouls: number;
  regionId: RegionId;
  regionName: string;
  timeOfDay: number;
  timeLabel: string;
  equippedWeaponName: string;
  equippedShieldName: string | null;
  equippedSpellName: string | null;
  skillQName: string;
  skillQCooldown: number;
  skillQMaxCooldown: number;
  skillRName: string;
  skillRCooldown: number;
  skillRMaxCooldown: number;
  activeSummons: number;
  maxSummons: number;
  lockedTarget: {
    name: string;
    hp: number;
    maxHp: number;
    screenX: number;
    screenY: number;
    visible: boolean;
  } | null;
  boss: {
    active: boolean;
    name: string;
    subtitle: string;
    hp: number;
    maxHp: number;
    poise: number;
    maxPoise: number;
    phase: BossPhase;
    currentAttackLabel: string;
  } | null;
  cutscene: {
    active: boolean;
    kind: 'boss' | 'village_intro' | 'gate_slime';
    title: string;
    subtitle: string;
    caption: string;
    speaker?: string;
    canSkip?: boolean;
  } | null;
  prompt: InteractionPrompt | null;
  toastMessage: string | null;
  isDead: boolean;
  deathReason: string;
  bloodstainActive: boolean;
  bloodstainAmount: number;
  victoryBanner: boolean;
  playerStateLabel: string;
  isGuarding: boolean;
  isOverencumbered: boolean;
  pointerLocked: boolean;
}

export interface TestCaseResult {
  id: string;
  category: string;
  preconditions: string;
  procedure: string;
  expected: string;
  observed: string;
  status: 'Testado' | 'Teste reprovado' | 'Bloqueado' | 'Implementado, não testado';
  errorFound: string;
  fixApplied: string;
}
