import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_DICE_COUNT,
  MAX_DICE_MODIFIER,
  MAX_QUICK_DICE_HISTORY,
  MIN_DICE_COUNT,
  MIN_DICE_MODIFIER,
  QUICK_DICE_OPTIONS,
  appendRollHistory,
  createQuickDiceRoll,
  diceRollEventToQuickRoll,
  formatDiceBreakdown,
  formatDiceFormula,
  resolveDiceRollAction,
  rollDie,
  type QuickDiceRoll
} from '../src/utils/quickDice.js';

test('QUICK_DICE_OPTIONS expõe exatamente d4, d6, d8, d10, d12, d20 e d100', () => {
  assert.deepEqual(
    QUICK_DICE_OPTIONS.map((opt) => [opt.type, opt.sides]),
    [
      ['d4', 4],
      ['d6', 6],
      ['d8', 8],
      ['d10', 10],
      ['d12', 12],
      ['d20', 20],
      ['d100', 100]
    ]
  );
});

test('rollDie usa crypto.getRandomValues e mantém valores no intervalo [1, sides] para todos os dados', () => {
  for (const option of QUICK_DICE_OPTIONS) {
    for (let i = 0; i < 200; i += 1) {
      const value = rollDie(option.sides);
      assert.ok(Number.isInteger(value), `Esperado inteiro para ${option.type}`);
      assert.ok(value >= 1 && value <= option.sides, `Valor ${value} fora de [1, ${option.sides}]`);
    }
  }
});

test('rollDie aplica rejection sampling quando amostra cai na zona de viés de Uint32', () => {
  const samples = [0xffffffff, 0xfffffffe, 19]; // para d20, limit = 4294967280 (0xfffffff0)
  let calls = 0;
  const fakeCrypto = {
    getRandomValues<T extends ArrayBufferView>(array: T): T {
      const view = array as unknown as Uint32Array;
      view[0] = samples[calls++] ?? 0;
      return array;
    }
  };

  const result = rollDie(20, fakeCrypto);
  assert.equal(calls, 3);
  assert.equal(result, 20);
});

test('rollDie usa Math.random como fallback quando crypto.getRandomValues não está disponível', () => {
  assert.equal(rollDie(100, null, () => 0), 1);
  assert.equal(rollDie(100, null, () => 0.9999), 100);
  assert.equal(rollDie(6, null, () => 0.5), 4);
});

test('rollDie rejeita quantidade inválida de lados', () => {
  assert.throws(() => rollDie(1), RangeError);
  assert.throws(() => rollDie(0), RangeError);
  assert.throws(() => rollDie(6.5), RangeError);
});

test('formatDiceFormula e formatDiceBreakdown formatam corretamente 1d, múltiplos dados e modificadores', () => {
  assert.equal(formatDiceFormula('d20', 1, 0), '1d20');
  assert.equal(formatDiceFormula('d6', 2, 3), '2d6+3');
  assert.equal(formatDiceFormula('d8', 3, -2), '3d8-2');

  assert.equal(formatDiceBreakdown([8], 0), '8');
  assert.equal(formatDiceBreakdown([4, 6], 3), '4 + 6 (+3)');
  assert.equal(formatDiceBreakdown([5, 2], -1), '5 + 2 (-1)');
});

test('createQuickDiceRoll calcula múltiplos dados, modificador, origem padrão e clamp de limites', () => {
  const values = [0.0, 0.5, 0.99];
  let idx = 0;
  const roll = createQuickDiceRoll(
    { type: 'd6', sides: 6 },
    {
      count: 3,
      modifier: 2,
      authorLabel: 'Mestre',
      visibility: 'secret',
      cryptoSource: null,
      fallbackRandom: () => values[idx++] ?? 0
    }
  );

  assert.deepEqual(roll.rolls, [1, 4, 6]);
  assert.equal(roll.total, 13);
  assert.equal(roll.value, 13);
  assert.equal(roll.formula, '3d6+2');
  assert.equal(roll.breakdown, '1 + 4 + 6 (+2)');
  assert.equal(roll.authorLabel, 'Mestre');
  assert.equal(roll.visibility, 'secret');

  const clampedHigh = createQuickDiceRoll(
    { type: 'd4', sides: 4 },
    { count: 999, modifier: 999, cryptoSource: null, fallbackRandom: () => 0 }
  );
  assert.equal(clampedHigh.count, MAX_DICE_COUNT);
  assert.equal(clampedHigh.modifier, MAX_DICE_MODIFIER);

  const clampedLow = createQuickDiceRoll(
    { type: 'd4', sides: 4 },
    { count: -5, modifier: -999, cryptoSource: null, fallbackRandom: () => 0 }
  );
  assert.equal(clampedLow.count, MIN_DICE_COUNT);
  assert.equal(clampedLow.modifier, MIN_DICE_MODIFIER);
});

test('appendRollHistory deduplica por id e respeita o limite curto da sessão', () => {
  const first = createQuickDiceRoll({ type: 'd20', sides: 20 });
  const duplicate = { ...first, authorLabel: 'Mestre (atualizado)' };

  const deduped = appendRollHistory([first], duplicate);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0]!.id, first.id);

  let history: QuickDiceRoll[] = [];
  for (let i = 0; i < MAX_QUICK_DICE_HISTORY + 5; i += 1) {
    const roll = {
      ...createQuickDiceRoll(QUICK_DICE_OPTIONS[i % QUICK_DICE_OPTIONS.length]!),
      id: `roll-${i}`
    };
    history = appendRollHistory(history, roll);
  }

  assert.equal(history.length, MAX_QUICK_DICE_HISTORY);
  assert.equal(history[0]!.id, `roll-${MAX_QUICK_DICE_HISTORY + 4}`);
});

test('diceRollEventToQuickRoll converte rolagens públicas do Mestre e oficiais de jogadores', () => {
  const playerConverted = diceRollEventToQuickRoll({
    id: 'evt-player-1',
    actorRole: 'PLAYER',
    characterId: 'char-1',
    characterName: 'Lyra',
    diceType: 'D20',
    result: 18,
    timestamp: '2026-12-04T23:50:00.000Z'
  });

  assert.equal(playerConverted.id, 'evt-player-1');
  assert.equal(playerConverted.dice, 'd20');
  assert.equal(playerConverted.sides, 20);
  assert.equal(playerConverted.formula, '1d20');
  assert.equal(playerConverted.total, 18);
  assert.equal(playerConverted.authorLabel, 'Lyra');
  assert.equal(playerConverted.visibility, 'official');

  const masterConverted = diceRollEventToQuickRoll({
    id: 'evt-master-1',
    actorRole: 'HOST_MASTER',
    characterId: 'HOST_MASTER',
    characterName: 'Mestre',
    diceType: 'D100',
    count: 2,
    modifier: -5,
    rolls: [40, 25],
    formula: '2d100-5',
    result: 60,
    timestamp: '2026-12-04T23:51:00.000Z'
  });

  assert.equal(masterConverted.id, 'evt-master-1');
  assert.equal(masterConverted.dice, 'd100');
  assert.equal(masterConverted.total, 60);
  assert.equal(masterConverted.breakdown, '40 + 25 (-5)');
  assert.equal(masterConverted.authorLabel, 'Mestre');
  assert.equal(masterConverted.visibility, 'public');
});

test('resolveDiceRollAction diferencia modo Mestre (secreta/pública) e modo Jogador híbrido (oficial/local)', () => {
  assert.equal(resolveDiceRollAction({ mode: 'master', dice: 'd20', masterVisibility: 'secret' }), 'master-secret');
  assert.equal(resolveDiceRollAction({ mode: 'master', dice: 'd100', masterVisibility: 'public' }), 'master-public');

  // Jogador com pedido oficial ativo para d20 -> d20 dispara servidor; outro dado sorteia local
  assert.equal(
    resolveDiceRollAction({ mode: 'player', dice: 'd20', requestedDice: 'd20', canRollOfficial: true }),
    'player-official'
  );
  assert.equal(
    resolveDiceRollAction({ mode: 'player', dice: 'd100', requestedDice: 'd20', canRollOfficial: true }),
    'player-local'
  );
  // Jogador sem permissão oficial ativa ou sem pedido -> rolagem local livre
  assert.equal(
    resolveDiceRollAction({ mode: 'player', dice: 'd20', requestedDice: 'd20', canRollOfficial: false }),
    'player-local'
  );
  assert.equal(
    resolveDiceRollAction({ mode: 'player', dice: 'd6', requestedDice: null, canRollOfficial: true }),
    'player-local'
  );
});
