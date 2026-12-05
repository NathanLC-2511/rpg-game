import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/db/database.js';
import { CampaignRepository } from '../src/modules/campaigns/campaign.repository.js';
import { ScenarioRepository } from '../src/modules/scenarios/scenario.repository.js';
import { CharacterRepository } from '../src/modules/characters/character.repository.js';
import { SessionEngine } from '../src/modules/sessions/session-engine.js';

test('SessionEngine: máquina de estados autoritativa, colisões, dados no servidor e isolamento de notas privadas', () => {
  const db = openDatabase(':memory:');
  const campaignRepo = new CampaignRepository(db);
  const scenarioRepo = new ScenarioRepository(db);
  const characterRepo = new CharacterRepository(db);
  const engine = new SessionEngine(db, campaignRepo, scenarioRepo, characterRepo, 'http://localhost:3000');

  const campaign = campaignRepo.create('local-master-1', {
    title: 'Crônicas do Norte',
    theme: 'Fantasia',
    summary: 'Teste de motor',
    basicRules: 'D20'
  });

  campaignRepo.updateMemory(campaign.id, {
    loreSummary: 'Segredo arcano do norte.',
    privateNotes: 'O rei é um dragão disfarçado!'
  });

  const sc1 = scenarioRepo.create(campaign.id, {
    name: 'Sala 1',
    mode: 'tilemap',
    gridWidth: 8,
    gridHeight: 8,
    tilesetTheme: 'dungeon',
    backgroundImageUrl: null,
    layers: {
      ground: Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => 0)),
      obstacles: [{ x: 2, y: 1, type: 'wall' }],
      dynamicElements: [{ id: 'door-secret', label: 'Porta Secreta', x: 5, y: 5, visible: false, icon: 'trapdoor' }],
      atmosphere: 'default'
    },
    spawnPoints: [
      { x: 1, y: 1, label: 'Spawn A' },
      { x: 1, y: 2, label: 'Spawn B' }
    ]
  });

  const scSmall = scenarioRepo.create(campaign.id, {
    name: 'Câmara Pequena',
    mode: 'tilemap',
    gridWidth: 6,
    gridHeight: 6,
    tilesetTheme: 'tavern',
    backgroundImageUrl: null,
    layers: {
      ground: Array.from({ length: 6 }, () => Array.from({ length: 6 }, () => 0)),
      obstacles: [],
      dynamicElements: [],
      atmosphere: 'default'
    },
    spawnPoints: [{ x: 2, y: 2, label: 'Centro' }]
  });

  const charA = characterRepo.create(campaign.id, { name: 'Aria', posX: 1, posY: 1 });
  const charB = characterRepo.create(campaign.id, { name: 'Bram', posX: 1, posY: 2 });

  const session = engine.startSession(campaign.id, 'local-master-1');
  assert.equal(session.controlMode, 'LOCKED_NARRATION');
  assert.match(session.roomCode, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);

  const pA = engine.joinParticipant(session.id, charA.id, 'Jogador A');
  const pB = engine.joinParticipant(session.id, charB.id, 'Jogador B');

  // 1. Em LOCKED_NARRATION, movimento e dado são rejeitados
  const lockedMove = engine.handlePlayerMove(session.id, pA.id, 'down');
  assert.equal(lockedMove.ok, false);
  assert.equal(lockedMove.code, 'ACTION_LOCKED');

  const lockedRoll = engine.handlePlayerRollDice(session.id, pA.id, 'D20');
  assert.equal(lockedRoll.ok, false);
  assert.equal(lockedRoll.code, 'ACTION_LOCKED');

  // 2. PLAYER_TURN libera apenas pA; pB permanece travado
  engine.setControlMode(session.id, 'PLAYER_TURN', pA.id);
  const pBMove = engine.handlePlayerMove(session.id, pB.id, 'right');
  assert.equal(pBMove.ok, false);
  assert.equal(pBMove.code, 'ACTION_LOCKED');

  // Colisão com parede em (2,1)
  const blockedMove = engine.handlePlayerMove(session.id, pA.id, 'right');
  assert.equal(blockedMove.ok, false);
  assert.equal(blockedMove.code, 'TILE_BLOCKED');

  // Colisão com outro personagem em (1,2)
  const occupiedMove = engine.handlePlayerMove(session.id, pA.id, 'down');
  assert.equal(occupiedMove.ok, false);
  assert.equal(occupiedMove.code, 'TILE_OCCUPIED');

  // Movimento válido para (1,0)
  const okMove = engine.handlePlayerMove(session.id, pA.id, 'up');
  assert.equal(okMove.ok, true);

  // 3. Permissão granular: pedir D20 apenas para pB sem movimento
  engine.setPlayerPermissions(session.id, pB.id, { canMove: false, canRollDice: true, requestedDice: 'D20' });
  const wrongDice = engine.handlePlayerRollDice(session.id, pB.id, 'D6');
  assert.equal(wrongDice.ok, false);
  assert.equal(wrongDice.code, 'INVALID_DICE');

  const goodDice = engine.handlePlayerRollDice(session.id, pB.id, 'D20');
  assert.equal(goodDice.ok, true);
  assert.ok(goodDice.roll && goodDice.roll.result >= 1 && goodDice.roll.result <= 20);

  // 4. Troca de cenário reposiciona token fora dos limites (EC-04)
  engine.moveTokenByMaster(session.id, charA.id, 'character', 7, 7);
  engine.changeScenario(session.id, scSmall.id);
  const pubState = engine.getPublicState(session.id);
  const tokenA = pubState.tokens.find((t) => t.id === charA.id);
  assert.ok(tokenA && tokenA.x < 6 && tokenA.y < 6);

  // 5. Projeção pública NUNCA contém notas privadas nem loreSummary (RN-06)
  const serializedPublic = JSON.stringify(pubState);
  assert.equal(serializedPublic.includes('dragão disfarçado'), false);
  assert.equal(serializedPublic.includes('privateNotes'), false);

  const masterState = engine.getMasterState(session.id);
  assert.equal(masterState.privateNotes, 'O rei é um dragão disfarçado!');
  assert.ok(sc1.id);

  // 6. Rolagem pública do Mestre (D4..D100, múltiplos dados, modificador, auditoria e bloqueio em sessão fechada)
  const masterRoll = engine.handleMasterRollDice(session.id, 'D100', 2, 5);
  assert.equal(masterRoll.ok, true);
  assert.ok(masterRoll.roll);
  assert.equal(masterRoll.roll.actorRole, 'HOST_MASTER');
  assert.equal(masterRoll.roll.characterId, 'HOST_MASTER');
  assert.equal(masterRoll.roll.characterName, 'Mestre');
  assert.equal(masterRoll.roll.diceType, 'D100');
  assert.equal(masterRoll.roll.count, 2);
  assert.equal(masterRoll.roll.modifier, 5);
  assert.equal(masterRoll.roll.formula, '2d100+5');
  assert.equal(masterRoll.roll.rolls?.length, 2);
  const sumRolls = (masterRoll.roll.rolls || []).reduce((acc, v) => acc + v, 0);
  assert.equal(masterRoll.roll.result, sumRolls + 5);
  for (const val of masterRoll.roll.rolls || []) {
    assert.ok(val >= 1 && val <= 100);
  }

  const stateAfterMasterRoll = engine.getMasterState(session.id);
  assert.equal(stateAfterMasterRoll.lastDiceRoll?.id, masterRoll.roll.id);
  assert.ok(
    stateAfterMasterRoll.recentEvents.some(
      (ev) => ev.type === 'DICE_ROLL' && ev.actorRole === 'HOST_MASTER' && ev.payload.formula === '2d100+5'
    )
  );

  // Encerrar sessão e confirmar bloqueio SESSION_CLOSED para handleMasterRollDice
  engine.closeSession(session.id, 'local-master-1');
  const closedRoll = engine.handleMasterRollDice(session.id, 'D20', 1, 0);
  assert.equal(closedRoll.ok, false);
  assert.equal(closedRoll.code, 'SESSION_CLOSED');

  db.close();
});
