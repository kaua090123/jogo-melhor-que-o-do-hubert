import type { Attributes, ItemDef, RaceDef, Resistances } from '../types';

export const SAVE_VERSION = 1;
export const INVENTORY_MAX_SLOTS = 32;
export const NATURE_SOULS_REQUIRED = 3;

export function softCap(value: number, cap1 = 25, cap2 = 45): number {
  if (value <= cap1) return value;
  if (value <= cap2) return cap1 + (value - cap1) * 0.55;
  return cap1 + (cap2 - cap1) * 0.55 + (value - cap2) * 0.25;
}

export function computeMaxHp(attrs: Attributes): number {
  return Math.round(110 + softCap(attrs.vitalidade) * 18 + softCap(attrs.forca) * 2);
}

export function computeMaxStamina(attrs: Attributes): number {
  return Math.round(80 + softCap(attrs.resistencia) * 7.5 + softCap(attrs.destreza) * 1.5);
}

export function computeMaxMana(attrs: Attributes): number {
  return Math.round(45 + softCap(attrs.inteligencia) * 8 + softCap(attrs.espirito) * 5);
}

export function computeMaxPoise(attrs: Attributes, armorPoise: number, race?: RaceDef): number {
  const base = 30 + softCap(attrs.resistencia) * 1.2 + armorPoise + (race?.trait.poiseBonus ?? 0);
  return Math.round(base);
}

export function computeMaxEquipLoad(attrs: Attributes): number {
  return Math.round(28 + softCap(attrs.carga) * 2.4 + softCap(attrs.forca) * 0.6);
}

export function computeLevelUpCost(currentLevel: number): number {
  return Math.round(120 * Math.pow(1.22, currentLevel - 1) + currentLevel * 45);
}

export function computeWeaponDamage(
  weapon: ItemDef,
  attrs: Attributes,
  race: RaceDef | undefined,
  heavy: boolean
): number {
  if (!weapon.weapon) return 15;
  const w = weapon.weapon;
  let scalingSum = 0;
  for (const [key, coeff] of Object.entries(w.scaling)) {
    const statVal = attrs[key as keyof Attributes] ?? 10;
    scalingSum += softCap(statVal) * (coeff ?? 0);
  }
  let dmg = w.baseDamage + scalingSum * 1.85;
  if (heavy) dmg *= 1.55;
  if (w.isMagicFocus && race?.trait.spellDamageMult) {
    dmg *= race.trait.spellDamageMult;
  } else if (!w.isMagicFocus && race?.trait.physicalDamageMult) {
    dmg *= race.trait.physicalDamageMult;
  }
  return Math.round(dmg);
}

export function computeResistances(
  attrs: Attributes,
  race?: RaceDef,
  armor?: ItemDef | null
): Resistances {
  const baseDef = Math.min(42, softCap(attrs.resistencia) * 0.6 + (armor?.armor?.defense ?? 0));
  return {
    fisico: Math.min(68, baseDef + (race?.resistances.fisico ?? 0)),
    fogo: Math.min(75, softCap(attrs.resistencia) * 0.4 + (race?.resistances.fogo ?? 0) + (armor?.armor?.resistances.fogo ?? 0)),
    gelo: Math.min(75, softCap(attrs.resistencia) * 0.4 + (race?.resistances.gelo ?? 0) + (armor?.armor?.resistances.gelo ?? 0)),
    eletrico: Math.min(75, softCap(attrs.destreza) * 0.35 + (race?.resistances.eletrico ?? 0) + (armor?.armor?.resistances.eletrico ?? 0)),
    arcano: Math.min(75, softCap(attrs.inteligencia) * 0.45 + (race?.resistances.arcano ?? 0) + (armor?.armor?.resistances.arcano ?? 0)),
    abissal: Math.min(75, softCap(attrs.espirito) * 0.5 + (race?.resistances.abissal ?? 0) + (armor?.armor?.resistances.abissal ?? 0)),
  };
}

export function applyDamageMitigation(
  rawDamage: number,
  resistancePct: number,
  isBlocking: boolean,
  shieldReduction: number
): number {
  const afterRes = rawDamage * (1 - Math.min(0.7, Math.max(-0.2, resistancePct / 100)));
  const afterBlock = isBlocking ? afterRes * (1 - shieldReduction) : afterRes;
  return Math.max(1, Math.round(afterBlock));
}

export const NEUTRAL_BASELINE_ATTRS: Attributes = {
  vitalidade: 11,
  forca: 11,
  destreza: 11,
  inteligencia: 11,
  espirito: 11,
  resistencia: 11,
  carga: 11,
};

export interface RaceStatComparison {
  vida: number;
  defesa: number;
  ataque: number;
  vidaBase: number;
  defesaBase: number;
  ataqueBase: number;
  vidaDelta: number;
  defesaDelta: number;
  ataqueDelta: number;
}

/**
 * Computes consistent Vida, Defesa, and Ataque values for a race against the neutral
 * baseline (0 racial modifiers, 1.0 trait multipliers) using the exact same game formulas.
 */
export function computeRaceComparisonStats(race: RaceDef, baseAttrs: Attributes = NEUTRAL_BASELINE_ATTRS): RaceStatComparison {
  const modded: Attributes = {
    vitalidade: Math.max(4, baseAttrs.vitalidade + (race.attributeMods.vitalidade ?? 0)),
    forca: Math.max(4, baseAttrs.forca + (race.attributeMods.forca ?? 0)),
    destreza: Math.max(4, baseAttrs.destreza + (race.attributeMods.destreza ?? 0)),
    inteligencia: Math.max(4, baseAttrs.inteligencia + (race.attributeMods.inteligencia ?? 0)),
    espirito: Math.max(4, baseAttrs.espirito + (race.attributeMods.espirito ?? 0)),
    resistencia: Math.max(4, baseAttrs.resistencia + (race.attributeMods.resistencia ?? 0)),
    carga: Math.max(4, baseAttrs.carga + (race.attributeMods.carga ?? 0)),
  };

  const vidaBase = computeMaxHp(baseAttrs);
  const vida = computeMaxHp(modded);

  const resBase = computeResistances(baseAttrs, undefined, null);
  const resRace = computeResistances(modded, race, null);
  const defesaBase = Math.round(resBase.fisico * 3 + computeMaxPoise(baseAttrs, 0, undefined) * 0.5);
  const defesa = Math.round(resRace.fisico * 3 + computeMaxPoise(modded, 0, race) * 0.5);

  const calcAttack = (a: Attributes, r?: RaceDef) => {
    const physPower = 38 + softCap(a.forca) * 1.45 + softCap(a.destreza) * 1.25;
    const arcanePower = 24 + softCap(a.inteligencia) * 1.15 + softCap(a.espirito) * 0.7;
    const physMult = r?.trait.physicalDamageMult ?? 1;
    const spellMult = r?.trait.spellDamageMult ?? 1;
    return Math.round(physPower * physMult * 0.72 + arcanePower * spellMult * 0.45);
  };

  const ataqueBase = calcAttack(baseAttrs, undefined);
  const ataque = calcAttack(modded, race);

  return {
    vida,
    defesa,
    ataque,
    vidaBase,
    defesaBase,
    ataqueBase,
    vidaDelta: vida - vidaBase,
    defesaDelta: defesa - defesaBase,
    ataqueDelta: ataque - ataqueBase,
  };
}

