import type { DiceRollEvent, MasterDiceType } from '@rpg-game/shared';

export type QuickDiceType = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20' | 'd100';

export type QuickDiceVisibility = 'secret' | 'public' | 'official' | 'local';

export type QuickDiceRoleMode = 'master' | 'player';

export type MasterRollVisibility = 'secret' | 'public';

export type DiceRollResolution = 'master-secret' | 'master-public' | 'player-official' | 'player-local';

export interface QuickDiceOption {
  type: QuickDiceType;
  sides: number;
}

export interface QuickDiceRoll {
  id: string;
  dice: QuickDiceType;
  sides: number;
  count: number;
  modifier: number;
  rolls: number[];
  total: number;
  value: number;
  formula: string;
  breakdown: string;
  rolledAt: string;
  authorLabel: string;
  visibility: QuickDiceVisibility;
}

export const QUICK_DICE_OPTIONS: readonly QuickDiceOption[] = [
  { type: 'd4', sides: 4 },
  { type: 'd6', sides: 6 },
  { type: 'd8', sides: 8 },
  { type: 'd10', sides: 10 },
  { type: 'd12', sides: 12 },
  { type: 'd20', sides: 20 },
  { type: 'd100', sides: 100 }
] as const;

export const MIN_DICE_COUNT = 1;
export const MAX_DICE_COUNT = 20;
export const MIN_DICE_MODIFIER = -20;
export const MAX_DICE_MODIFIER = 20;
export const MAX_QUICK_DICE_HISTORY = 30;

const DICE_SIDES_BY_TYPE: Record<QuickDiceType, number> = {
  d4: 4,
  d6: 6,
  d8: 8,
  d10: 10,
  d12: 12,
  d20: 20,
  d100: 100
};

type CryptoRandomSource = Pick<Crypto, 'getRandomValues'>;

/**
 * Sorteia um inteiro uniforme no intervalo [1, sides].
 * Usa crypto.getRandomValues() com rejection sampling para evitar viés de módulo,
 * recorrendo a Math.random() apenas se a Web Crypto API não estiver disponível.
 */
export function rollDie(
  sides: number,
  cryptoSource: CryptoRandomSource | null | undefined = globalThis.crypto,
  fallbackRandom: () => number = Math.random
): number {
  if (!Number.isInteger(sides) || sides < 2) {
    throw new RangeError(`Quantidade de lados inválida: ${sides}`);
  }

  if (cryptoSource && typeof cryptoSource.getRandomValues === 'function') {
    const range = 0x100000000; // 2^32
    const limit = range - (range % sides);
    const buffer = new Uint32Array(1);
    let sample = 0;

    do {
      cryptoSource.getRandomValues(buffer);
      sample = buffer[0]!;
    } while (sample >= limit);

    return (sample % sides) + 1;
  }

  return Math.floor(fallbackRandom() * sides) + 1;
}

export function toServerDiceType(dice: QuickDiceType): MasterDiceType {
  return dice.toUpperCase() as MasterDiceType;
}

export function fromServerDiceType(diceType: string): QuickDiceType {
  const normalized = diceType.toLowerCase() as QuickDiceType;
  return normalized in DICE_SIDES_BY_TYPE ? normalized : 'd20';
}

export function formatDiceFormula(dice: QuickDiceType, count: number, modifier: number): string {
  const base = `${count}${dice}`;
  if (modifier > 0) return `${base}+${modifier}`;
  if (modifier < 0) return `${base}${modifier}`;
  return base;
}

export function formatDiceBreakdown(rolls: readonly number[], modifier: number): string {
  const rollsText = rolls.join(' + ');
  if (modifier > 0) return `${rollsText} (+${modifier})`;
  if (modifier < 0) return `${rollsText} (${modifier})`;
  return rollsText;
}

export function resolveDiceRollAction(params: {
  mode: QuickDiceRoleMode;
  dice: QuickDiceType;
  masterVisibility?: MasterRollVisibility;
  requestedDice?: QuickDiceType | null;
  canRollOfficial?: boolean;
}): DiceRollResolution {
  if (params.mode === 'master') {
    return params.masterVisibility === 'public' ? 'master-public' : 'master-secret';
  }
  if (params.canRollOfficial && params.requestedDice && params.requestedDice === params.dice) {
    return 'player-official';
  }
  return 'player-local';
}

export function createQuickDiceRoll(
  option: QuickDiceOption,
  options?: {
    count?: number;
    modifier?: number;
    authorLabel?: string;
    visibility?: QuickDiceVisibility;
    cryptoSource?: CryptoRandomSource | null;
    fallbackRandom?: () => number;
  }
): QuickDiceRoll {
  const rawCount = options?.count ?? 1;
  const rawModifier = options?.modifier ?? 0;
  const count = Math.min(MAX_DICE_COUNT, Math.max(MIN_DICE_COUNT, Math.trunc(rawCount)));
  const modifier = Math.min(MAX_DICE_MODIFIER, Math.max(MIN_DICE_MODIFIER, Math.trunc(rawModifier)));

  const rolls: number[] = [];
  let sum = 0;
  for (let i = 0; i < count; i += 1) {
    const rolled = rollDie(option.sides, options?.cryptoSource, options?.fallbackRandom);
    rolls.push(rolled);
    sum += rolled;
  }

  const total = sum + modifier;
  const now = new Date();
  const visibility = options?.visibility ?? 'secret';
  const authorLabel = options?.authorLabel ?? (visibility === 'local' ? 'Você' : 'Mestre');

  return {
    id: `${visibility}-${option.type}-${now.getTime()}-${Math.floor(Math.random() * 100000)}`,
    dice: option.type,
    sides: option.sides,
    count,
    modifier,
    rolls,
    total,
    value: total,
    formula: formatDiceFormula(option.type, count, modifier),
    breakdown: formatDiceBreakdown(rolls, modifier),
    rolledAt: now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    authorLabel,
    visibility
  };
}

export function diceRollEventToQuickRoll(event: DiceRollEvent): QuickDiceRoll {
  const dice = fromServerDiceType(event.diceType);
  const sides = DICE_SIDES_BY_TYPE[dice];
  const count = event.count ?? event.rolls?.length ?? 1;
  const modifier = event.modifier ?? 0;
  const rolls = event.rolls && event.rolls.length > 0 ? event.rolls : [event.result - modifier];
  const formula = event.formula || formatDiceFormula(dice, count, modifier);
  const breakdown = formatDiceBreakdown(rolls, modifier);
  const isMaster = event.actorRole === 'HOST_MASTER' || event.characterId === 'HOST_MASTER';
  const date = new Date(event.timestamp);
  const rolledAt = Number.isNaN(date.getTime())
    ? new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return {
    id: event.id,
    dice,
    sides,
    count,
    modifier,
    rolls,
    total: event.result,
    value: event.result,
    formula,
    breakdown,
    rolledAt,
    authorLabel: isMaster ? 'Mestre' : event.characterName,
    visibility: isMaster ? 'public' : 'official'
  };
}

export function appendRollHistory(
  history: readonly QuickDiceRoll[],
  roll: QuickDiceRoll,
  maxItems: number = MAX_QUICK_DICE_HISTORY
): QuickDiceRoll[] {
  const filtered = history.filter((item) => item.id !== roll.id);
  return [roll, ...filtered].slice(0, Math.max(1, maxItems));
}
