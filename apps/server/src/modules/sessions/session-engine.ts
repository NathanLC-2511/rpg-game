import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  ALL_DICE_SIDES,
  DICE_SIDES,
  TILESET_THEMES,
  type Atmosphere,
  type ConnectionStatus,
  type ControlMode,
  type DiceRollEvent,
  type DiceType,
  type DynamicOverrides,
  type MasterDiceType,
  type MasterSessionState,
  type MoveDirection,
  type NpcToken,
  type PublicParticipant,
  type PublicSessionState,
  type SessionEventRecord,
  type SessionTokenView
} from '@rpg-game/shared';
import type { CampaignRepository } from '../campaigns/campaign.repository.js';
import type { ScenarioRepository } from '../scenarios/scenario.repository.js';
import type { CharacterRepository } from '../characters/character.repository.js';
import { HttpError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS_PER_SESSION = 8;

interface SessionRow {
  id: string;
  campaign_id: string;
  room_code: string;
  control_mode: ControlMode;
  active_player_id: string | null;
  active_scenario_id: string | null;
  dynamic_overrides_json: string;
  status: 'active' | 'paused' | 'closed';
  created_at: string;
  closed_at: string | null;
}

interface ParticipantRow {
  id: string;
  session_id: string;
  character_id: string;
  player_name: string;
  player_token: string;
  connection_status: ConnectionStatus;
  can_move: number;
  can_roll_dice: number;
  requested_dice: DiceType | null;
  last_seen_at: string;
}

interface EventRow {
  id: string;
  session_id: string;
  type: string;
  actor_role: string;
  actor_id: string;
  payload_json: string;
  created_at: string;
}

export interface LiveSessionSummary {
  id: string;
  campaignId: string;
  roomCode: string;
  inviteUrl: string;
  controlMode: ControlMode;
  activePlayerId: string | null;
  activeScenarioId: string | null;
  status: 'active' | 'paused' | 'closed';
  createdAt: string;
}

interface NormalizedDynamicOverrides {
  elementVisibility: Record<string, boolean>;
  atmosphere: Atmosphere;
  npcs: NpcToken[];
}

export class SessionEngine {
  private readonly masterConnectedMap = new Map<string, boolean>();
  private readonly lastRollMap = new Map<string, DiceRollEvent>();

  constructor(
    private readonly db: DatabaseSync,
    private readonly campaigns: CampaignRepository,
    private readonly scenarios: ScenarioRepository,
    private readonly characters: CharacterRepository,
    private readonly publicBaseUrl: string
  ) {}

  private generateUniqueRoomCode(): string {
    for (let attempt = 0; attempt < 20; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += ROOM_CODE_ALPHABET[crypto.randomInt(0, ROOM_CODE_ALPHABET.length)];
      }
      const exists = this.db.prepare('SELECT id FROM live_sessions WHERE room_code = ?').get(code);
      if (!exists) return code;
    }
    throw new HttpError(500, 'ROOM_CODE_EXHAUSTED', 'Não foi possível gerar código único para a sala.');
  }

  private buildInviteUrl(roomCode: string): string {
    return `${this.publicBaseUrl}/join/${roomCode}`;
  }

  private mapSessionSummary(row: SessionRow): LiveSessionSummary {
    return {
      id: row.id,
      campaignId: row.campaign_id,
      roomCode: row.room_code,
      inviteUrl: this.buildInviteUrl(row.room_code),
      controlMode: row.control_mode,
      activePlayerId: row.active_player_id,
      activeScenarioId: row.active_scenario_id,
      status: row.status,
      createdAt: row.created_at
    };
  }

  private requireSessionRow(sessionId: string): SessionRow {
    const row = this.db.prepare('SELECT * FROM live_sessions WHERE id = ?').get(sessionId) as unknown as SessionRow | undefined;
    if (!row) {
      throw new HttpError(404, 'NOT_FOUND', 'Sessão ao vivo não encontrada.');
    }
    return row;
  }

  private parseOverrides(raw: string): NormalizedDynamicOverrides {
    const parsed = JSON.parse(raw || '{}') as Partial<NormalizedDynamicOverrides>;
    return {
      elementVisibility: parsed.elementVisibility || {},
      atmosphere: parsed.atmosphere || 'default',
      npcs: parsed.npcs || []
    };
  }

  recordEvent(
    sessionId: string,
    type: string,
    actorRole: string,
    actorId: string,
    payload: Record<string, unknown>
  ): SessionEventRecord {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO session_events (id, session_id, type, actor_role, actor_id, payload_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, sessionId, type, actorRole, actorId, JSON.stringify(payload), createdAt);
    return { id, sessionId, type, actorRole, actorId, payload, createdAt };
  }

  listRecentEvents(sessionId: string, limit = 25): SessionEventRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM session_events WHERE session_id = ? ORDER BY created_at DESC LIMIT ?')
      .all(sessionId, limit) as unknown as EventRow[];
    return rows.map((r) => ({
      id: r.id,
      sessionId: r.session_id,
      type: r.type,
      actorRole: r.actor_role,
      actorId: r.actor_id,
      payload: JSON.parse(r.payload_json || '{}'),
      createdAt: r.created_at
    }));
  }

  findActiveByCampaign(campaignId: string): LiveSessionSummary | null {
    const row = this.db
      .prepare("SELECT * FROM live_sessions WHERE campaign_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1")
      .get(campaignId) as unknown as SessionRow | undefined;
    return row ? this.mapSessionSummary(row) : null;
  }

  findByRoomCode(roomCode: string): LiveSessionSummary | null {
    const row = this.db
      .prepare('SELECT * FROM live_sessions WHERE room_code = ?')
      .get(roomCode.trim().toUpperCase()) as unknown as SessionRow | undefined;
    return row ? this.mapSessionSummary(row) : null;
  }

  startSession(campaignId: string, ownerId: string): LiveSessionSummary {
    const campaign = this.campaigns.requireOwned(campaignId, ownerId);
    const existing = this.findActiveByCampaign(campaignId);
    if (existing) return existing;

    const scenarios = this.scenarios.listByCampaign(campaignId);
    const initialScenarioId =
      campaign.currentScenarioId && scenarios.some((s) => s.id === campaign.currentScenarioId)
        ? campaign.currentScenarioId
        : scenarios[0]?.id ?? null;

    const id = crypto.randomUUID();
    const roomCode = this.generateUniqueRoomCode();
    const now = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO live_sessions (id, campaign_id, room_code, control_mode, active_player_id, active_scenario_id, dynamic_overrides_json, status, created_at, closed_at)
         VALUES (?, ?, ?, 'LOCKED_NARRATION', NULL, ?, ?, 'active', ?, NULL)`
      )
      .run(
        id,
        campaignId,
        roomCode,
        initialScenarioId,
        JSON.stringify({ elementVisibility: {}, atmosphere: 'default', npcs: [] }),
        now
      );

    this.masterConnectedMap.set(id, true);
    this.recordEvent(id, 'MODE_CHANGED', 'HOST_MASTER', ownerId, { mode: 'LOCKED_NARRATION', reason: 'SESSION_STARTED' });

    return this.mapSessionSummary(this.requireSessionRow(id));
  }

  setMasterConnected(sessionId: string, connected: boolean, reason?: string): void {
    const row = this.requireSessionRow(sessionId);
    if (row.status === 'closed') return;

    this.masterConnectedMap.set(sessionId, connected);
    if (!connected && row.control_mode !== 'LOCKED_NARRATION') {
      this.setControlMode(sessionId, 'LOCKED_NARRATION', null, 'SYSTEM');
      this.recordEvent(sessionId, 'MASTER_DISCONNECTED', 'SYSTEM', 'server', {
        reason: reason || 'HEARTBEAT_TIMEOUT'
      });
    }
  }

  joinParticipant(
    sessionId: string,
    characterId: string,
    playerName: string
  ): { id: string; playerToken: string; playerName: string; characterId: string } {
    const row = this.requireSessionRow(sessionId);
    if (row.status !== 'active') {
      throw new HttpError(409, 'SESSION_CLOSED', 'Sessão já encerrada.');
    }

    const participants = this.listParticipantRows(sessionId);
    if (participants.length >= MAX_PLAYERS_PER_SESSION) {
      throw new HttpError(409, 'ROOM_FULL', 'Sala cheia (máximo de 8 jogadores).');
    }

    const character = this.characters.findById(characterId, row.campaign_id);
    if (!character) {
      throw new HttpError(404, 'NOT_FOUND', 'Personagem não encontrado nesta campanha.');
    }

    const alreadyLinked = participants.find((p) => p.character_id === characterId);
    const now = new Date().toISOString();
    if (alreadyLinked) {
      this.db
        .prepare("UPDATE session_participants SET connection_status = 'online', player_name = ?, last_seen_at = ? WHERE id = ?")
        .run(playerName, now, alreadyLinked.id);
      return {
        id: alreadyLinked.id,
        playerToken: alreadyLinked.player_token,
        playerName,
        characterId
      };
    }

    const id = crypto.randomUUID();
    const playerToken = crypto.randomBytes(24).toString('hex');
    const canAct = row.control_mode === 'FREE_EXPLORATION' ? 1 : 0;

    this.db
      .prepare(
        `INSERT INTO session_participants (id, session_id, character_id, player_name, player_token, connection_status, can_move, can_roll_dice, requested_dice, last_seen_at)
         VALUES (?, ?, ?, ?, ?, 'online', ?, ?, NULL, ?)`
      )
      .run(id, sessionId, characterId, playerName, playerToken, canAct, canAct, now);

    return { id, playerToken, playerName, characterId };
  }

  findParticipantByToken(sessionId: string, playerToken: string): ParticipantRow | null {
    const row = this.db
      .prepare('SELECT * FROM session_participants WHERE session_id = ? AND player_token = ?')
      .get(sessionId, playerToken) as unknown as ParticipantRow | undefined;
    return row || null;
  }

  setParticipantConnection(participantId: string, status: ConnectionStatus): void {
    this.db
      .prepare('UPDATE session_participants SET connection_status = ?, last_seen_at = ? WHERE id = ?')
      .run(status, new Date().toISOString(), participantId);
  }

  releaseParticipant(sessionId: string, participantId: string): { participantId: string; released: boolean } {
    this.requireSessionRow(sessionId);
    const result = this.db
      .prepare('DELETE FROM session_participants WHERE id = ? AND session_id = ?')
      .run(participantId, sessionId);
    if (result.changes === 0) {
      throw new HttpError(404, 'NOT_FOUND', 'Participante não encontrado nesta sessão.');
    }
    this.db
      .prepare('UPDATE live_sessions SET active_player_id = CASE WHEN active_player_id = ? THEN NULL ELSE active_player_id END WHERE id = ?')
      .run(participantId, sessionId);
    return { participantId, released: true };
  }

  setControlMode(
    sessionId: string,
    mode: ControlMode,
    activePlayerId: string | null = null,
    actorRole = 'HOST_MASTER'
  ): PublicSessionState {
    const row = this.requireSessionRow(sessionId);
    if (row.status === 'closed') {
      throw new HttpError(409, 'SESSION_CLOSED', 'Não é possível alterar sessão já encerrada.');
    }

    if (mode === 'PLAYER_TURN') {
      if (!activePlayerId) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Selecione um jogador para o modo PLAYER_TURN.');
      }
      const target = this.db
        .prepare('SELECT id FROM session_participants WHERE id = ? AND session_id = ?')
        .get(activePlayerId, sessionId);
      if (!target) {
        throw new HttpError(404, 'NOT_FOUND', 'Jogador selecionado não está nesta sessão.');
      }
    }

    this.db.exec('BEGIN');
    try {
      this.db
        .prepare('UPDATE live_sessions SET control_mode = ?, active_player_id = ? WHERE id = ?')
        .run(mode, mode === 'PLAYER_TURN' ? activePlayerId : null, sessionId);

      if (mode === 'LOCKED_NARRATION') {
        this.db
          .prepare('UPDATE session_participants SET can_move = 0, can_roll_dice = 0, requested_dice = NULL WHERE session_id = ?')
          .run(sessionId);
      } else if (mode === 'FREE_EXPLORATION') {
        this.db
          .prepare('UPDATE session_participants SET can_move = 1, can_roll_dice = 1, requested_dice = NULL WHERE session_id = ?')
          .run(sessionId);
      } else if (mode === 'PLAYER_TURN' && activePlayerId) {
        this.db
          .prepare('UPDATE session_participants SET can_move = 0, can_roll_dice = 0, requested_dice = NULL WHERE session_id = ?')
          .run(sessionId);
        this.db
          .prepare('UPDATE session_participants SET can_move = 1, can_roll_dice = 1 WHERE id = ? AND session_id = ?')
          .run(activePlayerId, sessionId);
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    this.recordEvent(sessionId, 'MODE_CHANGED', actorRole, actorRole === 'SYSTEM' ? 'server' : 'master', {
      mode,
      activePlayerId: mode === 'PLAYER_TURN' ? activePlayerId : null
    });

    return this.getPublicState(sessionId);
  }

  setPlayerPermissions(
    sessionId: string,
    participantId: string,
    perms: { canMove: boolean; canRollDice: boolean; requestedDice?: DiceType | null }
  ): PublicSessionState {
    this.requireSessionRow(sessionId);
    const result = this.db
      .prepare(
        `UPDATE session_participants
         SET can_move = ?, can_roll_dice = ?, requested_dice = ?
         WHERE id = ? AND session_id = ?`
      )
      .run(
        perms.canMove ? 1 : 0,
        perms.canRollDice ? 1 : 0,
        perms.requestedDice ?? null,
        participantId,
        sessionId
      );

    if (result.changes === 0) {
      throw new HttpError(404, 'NOT_FOUND', 'Participante não encontrado nesta sessão.');
    }

    this.recordEvent(sessionId, 'PERMISSIONS_CHANGED', 'HOST_MASTER', 'master', {
      participantId,
      canMove: perms.canMove,
      canRollDice: perms.canRollDice,
      requestedDice: perms.requestedDice ?? null
    });

    return this.getPublicState(sessionId);
  }

  changeScenario(sessionId: string, scenarioId: string): PublicSessionState {
    const row = this.requireSessionRow(sessionId);
    const scenario = this.scenarios.findById(scenarioId, row.campaign_id);
    if (!scenario) {
      throw new HttpError(404, 'NOT_FOUND', 'Cenário 2D não encontrado nesta campanha.');
    }

    // Reposiciona personagens fora dos limites do novo mapa nos spawnPoints (EC-04)
    const chars = this.characters.listByCampaign(row.campaign_id);
    const spawns = scenario.spawnPoints.length > 0 ? scenario.spawnPoints : [{ x: 0, y: 0, label: 'Padrão' }];
    chars.forEach((char, idx) => {
      if (char.posX >= scenario.gridWidth || char.posY >= scenario.gridHeight || char.posX < 0 || char.posY < 0) {
        const sp = spawns[idx % spawns.length];
        const safeX = Math.min(Math.max(sp.x, 0), scenario.gridWidth - 1);
        const safeY = Math.min(Math.max(sp.y, 0), scenario.gridHeight - 1);
        this.characters.updatePosition(char.id, safeX, safeY);
      }
    });

    const initialVisibility: Record<string, boolean> = {};
    for (const el of scenario.layers.dynamicElements) {
      initialVisibility[el.id] = el.visible;
    }

    const nextOverrides: NormalizedDynamicOverrides = {
      elementVisibility: initialVisibility,
      atmosphere: scenario.layers.atmosphere || 'default',
      npcs: []
    };

    this.db
      .prepare('UPDATE live_sessions SET active_scenario_id = ?, dynamic_overrides_json = ? WHERE id = ?')
      .run(scenarioId, JSON.stringify(nextOverrides), sessionId);

    this.db
      .prepare('UPDATE campaigns SET current_scenario_id = ?, updated_at = ? WHERE id = ?')
      .run(scenarioId, new Date().toISOString(), row.campaign_id);

    this.recordEvent(sessionId, 'SCENARIO_CHANGED', 'HOST_MASTER', 'master', {
      scenarioId,
      scenarioName: scenario.name
    });

    return this.getPublicState(sessionId);
  }

  updateDynamicScene(sessionId: string, delta: DynamicOverrides): PublicSessionState {
    const row = this.requireSessionRow(sessionId);
    const current = this.parseOverrides(row.dynamic_overrides_json);
    const merged: NormalizedDynamicOverrides = {
      elementVisibility: {
        ...current.elementVisibility,
        ...(delta.elementVisibility || {})
      },
      atmosphere: delta.atmosphere ?? current.atmosphere,
      npcs: delta.npcs ?? current.npcs
    };

    this.db
      .prepare('UPDATE live_sessions SET dynamic_overrides_json = ? WHERE id = ?')
      .run(JSON.stringify(merged), sessionId);

    this.recordEvent(sessionId, 'DYNAMIC_UPDATE', 'HOST_MASTER', 'master', {
      atmosphere: merged.atmosphere,
      npcCount: merged.npcs.length
    });

    return this.getPublicState(sessionId);
  }

  moveTokenByMaster(
    sessionId: string,
    tokenId: string,
    tokenType: 'character' | 'npc',
    x: number,
    y: number
  ): PublicSessionState {
    const row = this.requireSessionRow(sessionId);
    const scenario = row.active_scenario_id
      ? this.scenarios.findById(row.active_scenario_id, row.campaign_id)
      : null;

    if (scenario && (x < 0 || y < 0 || x >= scenario.gridWidth || y >= scenario.gridHeight)) {
      throw new HttpError(400, 'OUT_OF_BOUNDS', 'Coordenada fora dos limites do cenário ativo.');
    }

    if (tokenType === 'character') {
      const char = this.characters.findById(tokenId, row.campaign_id);
      if (!char) throw new HttpError(404, 'NOT_FOUND', 'Personagem não encontrado.');
      this.characters.updatePosition(tokenId, x, y);
    } else {
      const overrides = this.parseOverrides(row.dynamic_overrides_json);
      const npc = overrides.npcs.find((n) => n.id === tokenId);
      if (!npc) throw new HttpError(404, 'NOT_FOUND', 'NPC não encontrado na cena.');
      npc.x = x;
      npc.y = y;
      this.db
        .prepare('UPDATE live_sessions SET dynamic_overrides_json = ? WHERE id = ?')
        .run(JSON.stringify(overrides), sessionId);
    }

    this.recordEvent(sessionId, 'MOVE', 'HOST_MASTER', 'master', { tokenId, tokenType, x, y });
    return this.getPublicState(sessionId);
  }

  handlePlayerMove(
    sessionId: string,
    participantId: string,
    direction: MoveDirection
  ): { ok: boolean; code?: string; message?: string; state?: PublicSessionState } {
    const row = this.requireSessionRow(sessionId);
    const participant = this.db
      .prepare('SELECT * FROM session_participants WHERE id = ? AND session_id = ?')
      .get(participantId, sessionId) as unknown as ParticipantRow | undefined;

    if (!participant) {
      return { ok: false, code: 'NOT_FOUND', message: 'Participante não encontrado na sessão.' };
    }
    if (row.control_mode === 'LOCKED_NARRATION' || participant.can_move !== 1) {
      return { ok: false, code: 'ACTION_LOCKED', message: 'Movimentação travada pelo Mestre.' };
    }

    const character = this.characters.findById(participant.character_id, row.campaign_id);
    if (!character) {
      return { ok: false, code: 'NOT_FOUND', message: 'Personagem não encontrado.' };
    }

    const scenario = row.active_scenario_id
      ? this.scenarios.findById(row.active_scenario_id, row.campaign_id)
      : null;

    const deltaMap: Record<MoveDirection, [number, number]> = {
      up: [0, -1],
      down: [0, 1],
      left: [-1, 0],
      right: [1, 0]
    };
    const [dx, dy] = deltaMap[direction];
    const nextX = character.posX + dx;
    const nextY = character.posY + dy;

    if (scenario) {
      if (nextX < 0 || nextY < 0 || nextX >= scenario.gridWidth || nextY >= scenario.gridHeight) {
        return { ok: false, code: 'OUT_OF_BOUNDS', message: 'Limite do mapa atingido.' };
      }

      const hasObstacle = scenario.layers.obstacles.some((o) => o.x === nextX && o.y === nextY);
      if (hasObstacle) {
        return { ok: false, code: 'TILE_BLOCKED', message: 'Caminho bloqueado por obstáculo.' };
      }

      if (scenario.mode === 'tilemap') {
        const tileId = scenario.layers.ground[nextY]?.[nextX];
        const theme = TILESET_THEMES[scenario.tilesetTheme];
        const tileDef = theme?.tiles.find((t) => t.id === tileId);
        if (tileDef?.solid) {
          return { ok: false, code: 'TILE_BLOCKED', message: 'Terreno sólido intransponível.' };
        }
      }
    } else if (nextX < 0 || nextY < 0) {
      return { ok: false, code: 'OUT_OF_BOUNDS', message: 'Limite do mapa atingido.' };
    }

    const otherChars = this.characters.listByCampaign(row.campaign_id);
    const occupied = otherChars.some((c) => c.id !== character.id && c.posX === nextX && c.posY === nextY);
    if (occupied) {
      return { ok: false, code: 'TILE_OCCUPIED', message: 'Outro personagem já ocupa essa posição.' };
    }

    this.characters.updatePosition(character.id, nextX, nextY);
    this.recordEvent(sessionId, 'MOVE', 'PLAYER', participantId, {
      characterId: character.id,
      x: nextX,
      y: nextY
    });

    return { ok: true, state: this.getPublicState(sessionId) };
  }

  handlePlayerRollDice(
    sessionId: string,
    participantId: string,
    diceType: DiceType
  ): { ok: boolean; code?: string; message?: string; roll?: DiceRollEvent; state?: PublicSessionState } {
    const row = this.requireSessionRow(sessionId);
    const participant = this.db
      .prepare('SELECT * FROM session_participants WHERE id = ? AND session_id = ?')
      .get(participantId, sessionId) as unknown as ParticipantRow | undefined;

    if (!participant) {
      return { ok: false, code: 'NOT_FOUND', message: 'Participante não encontrado na sessão.' };
    }
    if (participant.can_roll_dice !== 1) {
      return { ok: false, code: 'ACTION_LOCKED', message: 'Rolagem de dados travada pelo Mestre.' };
    }
    if (participant.requested_dice && participant.requested_dice !== diceType) {
      return {
        ok: false,
        code: 'INVALID_DICE',
        message: `O Mestre solicitou especificamente um ${participant.requested_dice}.`
      };
    }

    const character = this.characters.findById(participant.character_id, row.campaign_id);
    const sides = DICE_SIDES[diceType];
    const result = crypto.randomInt(1, sides + 1);
    const roll: DiceRollEvent = {
      id: crypto.randomUUID(),
      actorRole: 'PLAYER',
      characterId: participant.character_id,
      characterName: character?.name || participant.player_name,
      diceType,
      count: 1,
      modifier: 0,
      rolls: [result],
      formula: `1${diceType.toLowerCase()}`,
      result,
      timestamp: new Date().toISOString()
    };

    this.lastRollMap.set(sessionId, roll);
    this.recordEvent(sessionId, 'DICE_ROLL', 'PLAYER', participantId, {
      actorRole: 'PLAYER',
      characterId: roll.characterId,
      characterName: roll.characterName,
      diceType,
      count: 1,
      modifier: 0,
      rolls: [result],
      formula: roll.formula,
      result
    });

    return { ok: true, roll, state: this.getPublicState(sessionId) };
  }

  handleMasterRollDice(
    sessionId: string,
    diceType: MasterDiceType,
    count = 1,
    modifier = 0
  ): { ok: boolean; code?: string; message?: string; roll?: DiceRollEvent; state?: MasterSessionState } {
    const row = this.requireSessionRow(sessionId);
    if (row.status === 'closed') {
      return { ok: false, code: 'SESSION_CLOSED', message: 'Esta sessão já foi encerrada.' };
    }

    const safeCount = Math.min(20, Math.max(1, Math.trunc(count)));
    const safeModifier = Math.min(20, Math.max(-20, Math.trunc(modifier)));
    const sides = ALL_DICE_SIDES[diceType];
    const rolls: number[] = [];
    let sum = 0;

    for (let i = 0; i < safeCount; i += 1) {
      const rolled = crypto.randomInt(1, sides + 1);
      rolls.push(rolled);
      sum += rolled;
    }

    const total = sum + safeModifier;
    const modSuffix = safeModifier > 0 ? `+${safeModifier}` : safeModifier < 0 ? `${safeModifier}` : '';
    const formula = `${safeCount}${diceType.toLowerCase()}${modSuffix}`;

    const roll: DiceRollEvent = {
      id: crypto.randomUUID(),
      actorRole: 'HOST_MASTER',
      characterId: 'HOST_MASTER',
      characterName: 'Mestre',
      diceType,
      count: safeCount,
      modifier: safeModifier,
      rolls,
      formula,
      result: total,
      timestamp: new Date().toISOString()
    };

    this.lastRollMap.set(sessionId, roll);
    this.recordEvent(sessionId, 'DICE_ROLL', 'HOST_MASTER', 'HOST_MASTER', {
      actorRole: 'HOST_MASTER',
      characterId: roll.characterId,
      characterName: roll.characterName,
      diceType,
      count: safeCount,
      modifier: safeModifier,
      rolls,
      formula,
      result: total
    });
    logger.info('session.master_dice_rolled', { sessionId, formula, result: total });

    return { ok: true, roll, state: this.getMasterState(sessionId) };
  }

  closeSession(sessionId: string, ownerId: string): { sessionId: string; status: 'closed'; savedAt: string } {
    const row = this.requireSessionRow(sessionId);
    const campaign = this.campaigns.requireOwned(row.campaign_id, ownerId);

    const snapshot = this.campaigns.saveSnapshot(
      campaign.id,
      ownerId,
      {
        sessionId,
        milestones: this.campaigns.listMilestones(campaign.id),
        memory: this.campaigns.getMemory(campaign.id),
        characters: this.characters.listByCampaign(campaign.id),
        currentScenarioId: row.active_scenario_id
      },
      row.active_scenario_id
    );

    if (row.status !== 'closed') {
      this.db
        .prepare("UPDATE live_sessions SET status = 'closed', control_mode = 'LOCKED_NARRATION', closed_at = ? WHERE id = ?")
        .run(snapshot.savedAt, sessionId);
      this.recordEvent(sessionId, 'SESSION_CLOSED', 'HOST_MASTER', ownerId, { savedAt: snapshot.savedAt });
    }

    this.masterConnectedMap.delete(sessionId);
    return { sessionId, status: 'closed', savedAt: snapshot.savedAt };
  }

  private listParticipantRows(sessionId: string): ParticipantRow[] {
    return this.db
      .prepare('SELECT * FROM session_participants WHERE session_id = ? ORDER BY last_seen_at ASC')
      .all(sessionId) as unknown as ParticipantRow[];
  }

  /**
   * Projeção estritamente pública: nunca expõe privateNotes, loreSummary,
   * marcos secretos nem tokens de reconexão (RN-06).
   */
  getPublicState(sessionId: string): PublicSessionState {
    const row = this.requireSessionRow(sessionId);
    const campaign = this.campaigns.findById(row.campaign_id);
    const activeScenario = row.active_scenario_id
      ? this.scenarios.findById(row.active_scenario_id, row.campaign_id)
      : null;
    const overrides = this.parseOverrides(row.dynamic_overrides_json);
    const chars = this.characters.listByCampaign(row.campaign_id);
    const participantRows = this.listParticipantRows(sessionId);

    const charById = new Map(chars.map((c) => [c.id, c]));
    const activeParticipant = participantRows.find((p) => p.id === row.active_player_id);

    const participants: PublicParticipant[] = participantRows.map((p) => {
      const char = charById.get(p.character_id);
      return {
        id: p.id,
        characterId: p.character_id,
        characterName: char?.name || p.player_name,
        spriteId: char?.spriteId || 'hero-knight',
        playerName: p.player_name,
        connectionStatus: p.connection_status,
        canMove: p.can_move === 1,
        canRollDice: p.can_roll_dice === 1,
        requestedDice: p.requested_dice
      };
    });

    const tokens: SessionTokenView[] = [
      ...chars.map((c) => ({
        id: c.id,
        type: 'character' as const,
        name: c.name,
        spriteId: c.spriteId,
        x: c.posX,
        y: c.posY,
        isActiveTurn: activeParticipant?.character_id === c.id,
        visible: true
      })),
      ...overrides.npcs
        .filter((npc) => npc.visible)
        .map((npc) => ({
          id: npc.id,
          type: 'npc' as const,
          name: npc.name,
          spriteId: npc.spriteId,
          x: npc.x,
          y: npc.y,
          isActiveTurn: false,
          visible: true
        }))
    ];

    return {
      sessionId: row.id,
      campaignId: row.campaign_id,
      campaignTitle: campaign?.title || 'Campanha',
      roomCode: row.room_code,
      inviteUrl: this.buildInviteUrl(row.room_code),
      status: row.status,
      controlMode: row.control_mode,
      activePlayerId: row.active_player_id,
      activeScenario,
      dynamicOverrides: overrides,
      tokens,
      participants,
      masterConnected: this.masterConnectedMap.get(sessionId) ?? true,
      lastDiceRoll: this.lastRollMap.get(sessionId) ?? null
    };
  }

  getMasterState(sessionId: string): MasterSessionState {
    const publicState = this.getPublicState(sessionId);
    const memory = this.campaigns.getMemory(publicState.campaignId);
    const milestones = this.campaigns.listMilestones(publicState.campaignId);
    const recentEvents = this.listRecentEvents(sessionId, 25);

    return {
      ...publicState,
      privateNotes: memory.privateNotes,
      loreSummary: memory.loreSummary,
      milestones,
      recentEvents
    };
  }
}
