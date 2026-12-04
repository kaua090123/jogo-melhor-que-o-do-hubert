import { getClassById } from '../data/classes';
import { computeLevelUpCost, INVENTORY_MAX_SLOTS, NATURE_SOULS_REQUIRED, SAVE_VERSION } from '../data/formulas';
import { getItemById } from '../data/items';
import { getRaceById } from '../data/races';
import type { AttributeKey, Attributes, CharacterConfig, InventoryEntry, SaveData } from '../types';

const SAVE_STORAGE_KEY = 'ethra_adventure_save_v1';

export function createInitialAttributes(char: CharacterConfig): Attributes {
  const cls = getClassById(char.classId);
  const race = getRaceById(char.raceId);
  const base = { ...cls.baseAttributes };
  for (const key of Object.keys(base) as AttributeKey[]) {
    base[key] = Math.max(4, base[key] + (race.attributeMods[key] ?? 0));
  }
  return base;
}

export function createNewSave(char: CharacterConfig): SaveData {
  const cls = getClassById(char.classId);
  const inventory: InventoryEntry[] = [
    { itemId: cls.startingWeaponId, quantity: 1 },
    { itemId: cls.startingArmorId, quantity: 1 },
    { itemId: 'raiz_revigorante', quantity: 2 },
  ];
  if (cls.startingShieldId) {
    inventory.push({ itemId: cls.startingShieldId, quantity: 1 });
  }
  if (char.classId === 'mago' || char.classId === 'invocador') {
    inventory.push({ itemId: 'elixir_mana', quantity: 2 });
  }

  return {
    version: SAVE_VERSION,
    timestamp: Date.now(),
    character: {
      name: char.name.trim() || 'Errante',
      raceId: char.raceId,
      classId: char.classId,
    },
    level: 1,
    attributes: createInitialAttributes(char),
    fragments: 180,
    healCharges: 3,
    maxHealCharges: 3,
    inventory,
    equippedWeaponId: cls.startingWeaponId,
    equippedShieldId: cls.startingShieldId,
    equippedArmorId: cls.startingArmorId,
    equippedSpellId: cls.startingSpells[0] ?? null,
    quickSlots: ['elixir_mana', 'raiz_revigorante', 'frasco_cinza_extra', null],
    lastShrineId: 'santuario_vila',
    activatedShrines: ['santuario_vila'],
    unlockedRegions: ['vila_das_cinzas'],
    bossDefeated: false,
    ritualCompleted: false,
    introCutsceneSeen: false,
    gateCutsceneSeen: false,
    gateOpened: false,
    uniqueItemsClaimed: [],
    questsCompleted: [],
    npcTalkedFlags: {},
    bloodstain: {
      active: false,
      amount: 0,
      x: 0,
      y: 0,
      z: 0,
      regionId: 'vila_das_cinzas',
    },
    timeOfDay: 0.34, // Starts during bright atmospheric daylight
    settings: {
      masterVolume: 0.65,
      musicVolume: 0.45,
      sfxVolume: 0.75,
      muted: false,
      cameraSensitivity: 1.0,
      pixelScale: 0.62,
    },
  };
}

export function validateSaveData(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<SaveData>;
  if (typeof obj.version !== 'number' || obj.version > SAVE_VERSION) return null;
  if (!obj.character || typeof obj.character.name !== 'string') return null;
  if (!obj.attributes || typeof obj.attributes.vitalidade !== 'number') return null;
  if (!Array.isArray(obj.inventory)) return null;
  if (typeof obj.fragments !== 'number' || obj.fragments < 0) return null;

  // Sanitize unique items so none are duplicated on load
  const seenUniques = new Set<string>();
  const cleanInventory: InventoryEntry[] = [];
  for (const entry of obj.inventory) {
    if (!entry || typeof entry.itemId !== 'string' || typeof entry.quantity !== 'number' || entry.quantity <= 0) {
      continue;
    }
    const def = getItemById(entry.itemId);
    if (!def) continue;
    if (def.unique) {
      if (seenUniques.has(def.id)) continue;
      seenUniques.add(def.id);
      cleanInventory.push({ itemId: def.id, quantity: 1 });
    } else {
      cleanInventory.push({
        itemId: def.id,
        quantity: Math.min(def.maxStack, Math.floor(entry.quantity)),
      });
    }
  }

  const defaults = createNewSave(obj.character);
  return {
    ...defaults,
    ...obj,
    settings: {
      ...defaults.settings,
      ...(obj.settings ?? {}),
    },
    introCutsceneSeen: typeof obj.introCutsceneSeen === 'boolean' ? obj.introCutsceneSeen : true,
    gateCutsceneSeen: typeof obj.gateCutsceneSeen === 'boolean' ? obj.gateCutsceneSeen : false,
    gateOpened: typeof obj.gateOpened === 'boolean' ? obj.gateOpened : false,
    inventory: cleanInventory,
    fragments: Math.floor(obj.fragments),
    level: Math.max(1, Math.floor(obj.level ?? 1)),
  };
}

export function saveGameToStorage(data: SaveData): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const payload = JSON.stringify({ ...data, timestamp: Date.now() });
    window.localStorage.setItem(SAVE_STORAGE_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function loadGameFromStorage(): SaveData | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return validateSaveData(parsed);
  } catch {
    return null;
  }
}

export function clearSavedGame(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(SAVE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getItemCount(save: SaveData, itemId: string): number {
  return save.inventory.reduce((sum, entry) => (entry.itemId === itemId ? sum + entry.quantity : sum), 0);
}

export function addItemToInventory(save: SaveData, itemId: string, qty = 1): { added: boolean; reason?: string } {
  const def = getItemById(itemId);
  if (!def || qty <= 0) return { added: false, reason: 'Item inválido.' };

  if (def.unique && (getItemCount(save, itemId) > 0 || save.uniqueItemsClaimed.includes(itemId))) {
    return { added: false, reason: 'Item único já obtido.' };
  }

  if (def.stackable) {
    const existing = save.inventory.find((e) => e.itemId === itemId && e.quantity < def.maxStack);
    if (existing) {
      const space = def.maxStack - existing.quantity;
      const toAdd = Math.min(space, qty);
      existing.quantity += toAdd;
      const rem = qty - toAdd;
      if (rem > 0) {
        if (save.inventory.length >= INVENTORY_MAX_SLOTS) {
          return { added: true };
        }
        save.inventory.push({ itemId, quantity: Math.min(def.maxStack, rem) });
      }
      return { added: true };
    }
  }

  if (save.inventory.length >= INVENTORY_MAX_SLOTS) {
    return { added: false, reason: 'Inventário cheio.' };
  }

  save.inventory.push({ itemId, quantity: def.stackable ? Math.min(def.maxStack, qty) : 1 });
  if (def.unique && !save.uniqueItemsClaimed.includes(itemId)) {
    save.uniqueItemsClaimed.push(itemId);
  }
  return { added: true };
}

export function removeItemFromInventory(save: SaveData, itemId: string, qty = 1): boolean {
  if (getItemCount(save, itemId) < qty) return false;
  let remaining = qty;
  for (let i = save.inventory.length - 1; i >= 0 && remaining > 0; i--) {
    const entry = save.inventory[i];
    if (entry.itemId !== itemId) continue;
    if (entry.quantity <= remaining) {
      remaining -= entry.quantity;
      save.inventory.splice(i, 1);
    } else {
      entry.quantity -= remaining;
      remaining = 0;
    }
  }
  return true;
}

export function buyShopItem(save: SaveData, itemId: string): { ok: boolean; message: string } {
  const def = getItemById(itemId);
  if (!def || def.value <= 0) return { ok: false, message: 'Este item não está à venda.' };
  if (save.fragments < def.value) return { ok: false, message: 'Fragmentos de Eryndor insuficientes.' };
  if (def.unique && save.uniqueItemsClaimed.includes(itemId)) {
    return { ok: false, message: 'Você já possui esta relíquia única.' };
  }

  const res = addItemToInventory(save, itemId, 1);
  if (!res.added) {
    return { ok: false, message: res.reason ?? 'Não há espaço no inventário.' };
  }
  save.fragments -= def.value;
  return { ok: true, message: `${def.name} adquirido.` };
}

export function sellShopItem(save: SaveData, itemId: string): { ok: boolean; message: string } {
  const def = getItemById(itemId);
  if (!def) return { ok: false, message: 'Item não encontrado.' };
  if (def.questItem || def.unique) {
    return { ok: false, message: 'Itens de missão e relíquias únicas não podem ser vendidos.' };
  }
  if (
    save.equippedWeaponId === itemId ||
    save.equippedShieldId === itemId ||
    save.equippedArmorId === itemId
  ) {
    return { ok: false, message: 'Desequipe o item antes de vendê-lo.' };
  }
  if (!removeItemFromInventory(save, itemId, 1)) {
    return { ok: false, message: 'Você não possui este item.' };
  }
  const payout = Math.max(5, Math.floor(def.value * 0.5));
  save.fragments += payout;
  return { ok: true, message: `Vendido por ${payout} Fragmentos.` };
}

export function tryLevelUpAttribute(save: SaveData, attr: AttributeKey): { ok: boolean; cost: number } {
  const cost = computeLevelUpCost(save.level);
  if (save.fragments < cost) return { ok: false, cost };
  save.fragments -= cost;
  save.attributes[attr] += 1;
  save.level += 1;
  return { ok: true, cost };
}

export function handlePlayerDeathBloodstain(
  save: SaveData,
  deathX: number,
  deathY: number,
  deathZ: number,
  regionId: SaveData['bloodstain']['regionId'],
  wasInaccessibleFall = false
): number {
  const dropped = save.fragments;
  save.fragments = 0;

  // Contingency if player died out-of-bounds: place bloodstain safely near arena/region path
  const safeX = wasInaccessibleFall ? Math.max(-45, Math.min(45, deathX)) : deathX;
  const safeZ = wasInaccessibleFall ? Math.max(-75, Math.min(12, deathZ)) : deathZ;

  // Previous unrecovered bloodstain is permanently lost on a second death
  save.bloodstain = {
    active: dropped > 0,
    amount: dropped,
    x: safeX,
    y: Math.max(0, deathY),
    z: safeZ,
    regionId,
  };
  return dropped;
}

export function recoverBloodstain(save: SaveData): number {
  if (!save.bloodstain.active || save.bloodstain.amount <= 0) return 0;
  const amount = save.bloodstain.amount;
  save.fragments += amount;
  save.bloodstain = { ...save.bloodstain, active: false, amount: 0 };
  return amount;
}

export function attemptBossAltarRitual(save: SaveData): { ok: boolean; message: string } {
  if (save.bossDefeated) {
    return { ok: false, message: 'O Vigia de Pedra já foi derrotado e seu selo silenciou.' };
  }
  if (save.ritualCompleted) {
    return { ok: true, message: 'O altar já foi despertado.' };
  }
  const souls = getItemCount(save, 'alma_natureza');
  if (souls < NATURE_SOULS_REQUIRED) {
    return {
      ok: false,
      message: `O Altar exige ${NATURE_SOULS_REQUIRED} Almas da Natureza (você possui ${souls}). Derrote as Crias de Pedra na Floresta Enraizada.`,
    };
  }
  removeItemFromInventory(save, 'alma_natureza', NATURE_SOULS_REQUIRED);
  save.ritualCompleted = true;
  return { ok: true, message: 'As três Almas da Natureza despertam o Vigia de Pedra!' };
}

export function grantVigiaReward(save: SaveData): boolean {
  save.bossDefeated = true;
  if (save.uniqueItemsClaimed.includes('martelo_coracao_enraizado')) {
    return false;
  }
  const res = addItemToInventory(save, 'martelo_coracao_enraizado', 1);
  if (!save.uniqueItemsClaimed.includes('martelo_coracao_enraizado')) {
    save.uniqueItemsClaimed.push('martelo_coracao_enraizado');
  }
  save.fragments += 950;
  return res.added;
}
