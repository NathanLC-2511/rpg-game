import type { Server as SocketIOServer, Namespace, Socket } from 'socket.io';
import {
  DynamicOverridesSchema,
  MasterChangeScenarioSchema,
  MasterMoveTokenSchema,
  MasterRollDiceSchema,
  MasterSetControlModeSchema,
  MasterSetPermissionsSchema,
  PlayerMoveSchema,
  PlayerRollDiceSchema
} from '@rpg-game/shared';
import { ZodError } from 'zod';
import type { SessionEngine } from './session-engine.js';
import { logger } from '../../utils/logger.js';

type AckFn = (response: { ok: boolean; error?: { code: string; message: string }; state?: unknown; roll?: unknown }) => void;

export class SessionGateway {
  private readonly ns: Namespace;
  private readonly masterSockets = new Map<string, Set<string>>();
  private readonly masterDropTimers = new Map<string, NodeJS.Timeout>();

  constructor(
    io: SocketIOServer,
    private readonly engine: SessionEngine,
    private readonly masterHeartbeatTimeoutMs: number
  ) {
    this.ns = io.of('/session');
    this.setupHandlers();
  }

  private publicRoom(sessionId: string): string {
    return `session:${sessionId}:public`;
  }

  private masterRoom(sessionId: string): string {
    return `session:${sessionId}:master`;
  }

  broadcastState(sessionId: string): void {
    try {
      const pub = this.engine.getPublicState(sessionId);
      const master = this.engine.getMasterState(sessionId);
      this.ns.to(this.publicRoom(sessionId)).emit('session:state', pub);
      this.ns.to(this.masterRoom(sessionId)).emit('session:master_state', master);
    } catch {
      // Sessão pode ter sido removida em encerramento
    }
  }

  broadcastSessionClosed(sessionId: string, savedAt: string): void {
    this.clearMasterTimer(sessionId);
    this.ns.to(this.publicRoom(sessionId)).emit('session:closed', {
      sessionId,
      savedAt,
      message: 'Sessão salva e encerrada pelo Mestre.'
    });
    this.ns.to(this.masterRoom(sessionId)).emit('session:closed', {
      sessionId,
      savedAt,
      message: 'Sessão salva e encerrada pelo Mestre.'
    });
  }

  broadcastCampaignUpdate(campaignId: string): void {
    const active = this.engine.findActiveByCampaign(campaignId);
    if (active) {
      this.broadcastState(active.id);
    }
  }

  private clearMasterTimer(sessionId: string): void {
    const existing = this.masterDropTimers.get(sessionId);
    if (existing) {
      clearTimeout(existing);
      this.masterDropTimers.delete(sessionId);
    }
  }

  private scheduleMasterTimeout(sessionId: string): void {
    this.clearMasterTimer(sessionId);
    const timer = setTimeout(() => {
      const activeSockets = this.masterSockets.get(sessionId);
      if (activeSockets && activeSockets.size > 0) return;

      try {
        this.engine.setMasterConnected(sessionId, false, 'HEARTBEAT_TIMEOUT');
        logger.warn('session.master_timeout_autolock', { sessionId });
        this.ns.to(this.publicRoom(sessionId)).emit('session:master_status', {
          connected: false,
          reason: 'HEARTBEAT_TIMEOUT'
        });
        this.broadcastState(sessionId);
      } catch {
        // Ignora se sessão já fechou
      }
    }, this.masterHeartbeatTimeoutMs);
    this.masterDropTimers.set(sessionId, timer);
  }

  private setupHandlers(): void {
    this.ns.on('connection', (socket: Socket) => {
      const auth = (socket.handshake.auth || {}) as {
        role?: 'HOST_MASTER' | 'TABLETOP_VIEW' | 'PLAYER';
        sessionId?: string;
        roomCode?: string;
        playerToken?: string;
      };

      const role = auth.role;
      let sessionId = auth.sessionId;

      if (!sessionId && auth.roomCode) {
        const found = this.engine.findByRoomCode(auth.roomCode);
        sessionId = found?.id;
      }

      if (!sessionId || !role) {
        socket.emit('session:error', { code: 'INVALID_HANDSHAKE', message: 'Sessão ou papel inválido.' });
        socket.disconnect();
        return;
      }

      let participantId: string | null = null;

      try {
        if (role === 'HOST_MASTER') {
          socket.join(this.masterRoom(sessionId));
          if (!this.masterSockets.has(sessionId)) {
            this.masterSockets.set(sessionId, new Set());
          }
          this.masterSockets.get(sessionId)!.add(socket.id);
          this.clearMasterTimer(sessionId);
          this.engine.setMasterConnected(sessionId, true);
          socket.emit('session:master_state', this.engine.getMasterState(sessionId));
          this.ns.to(this.publicRoom(sessionId)).emit('session:master_status', { connected: true });
          this.ns.to(this.publicRoom(sessionId)).emit('session:state', this.engine.getPublicState(sessionId));
        } else if (role === 'TABLETOP_VIEW') {
          socket.join(this.publicRoom(sessionId));
          socket.emit('session:state', this.engine.getPublicState(sessionId));
        } else if (role === 'PLAYER') {
          socket.join(this.publicRoom(sessionId));
          if (auth.playerToken) {
            const p = this.engine.findParticipantByToken(sessionId, auth.playerToken);
            if (p) {
              participantId = p.id;
              socket.join(`session:${sessionId}:player:${p.id}`);
              this.engine.setParticipantConnection(p.id, 'online');
              this.broadcastState(sessionId);
            }
          }
          socket.emit('session:state', this.engine.getPublicState(sessionId));
        }
      } catch (err) {
        socket.emit('session:error', {
          code: 'NOT_FOUND',
          message: err instanceof Error ? err.message : 'Sessão indisponível.'
        });
        socket.disconnect();
        return;
      }

      const requireMaster = (ack?: AckFn): boolean => {
        if (role !== 'HOST_MASTER') {
          ack?.({
            ok: false,
            error: { code: 'FORBIDDEN', message: 'Apenas o Mestre pode executar este comando.' }
          });
          return false;
        }
        return true;
      };

      const safeMasterAction = (fn: () => unknown, ack?: AckFn) => {
        if (!requireMaster(ack)) return;
        try {
          const state = fn();
          this.broadcastState(sessionId!);
          ack?.({ ok: true, state });
        } catch (err) {
          ack?.({
            ok: false,
            error: {
              code: 'COMMAND_FAILED',
              message: err instanceof Error ? err.message : 'Falha ao executar comando.'
            }
          });
        }
      };

      socket.on('master:set_control_mode', (payload: unknown, ack?: AckFn) => {
        safeMasterAction(() => {
          const parsed = MasterSetControlModeSchema.parse(payload);
          return this.engine.setControlMode(sessionId!, parsed.mode, parsed.activePlayerId);
        }, ack);
      });

      socket.on('master:set_player_permissions', (payload: unknown, ack?: AckFn) => {
        safeMasterAction(() => {
          const parsed = MasterSetPermissionsSchema.parse(payload);
          return this.engine.setPlayerPermissions(sessionId!, parsed.participantId, parsed);
        }, ack);
      });

      socket.on('master:change_scenario', (payload: unknown, ack?: AckFn) => {
        safeMasterAction(() => {
          const parsed = MasterChangeScenarioSchema.parse(payload);
          return this.engine.changeScenario(sessionId!, parsed.scenarioId);
        }, ack);
      });

      socket.on('master:update_dynamic_scene', (payload: unknown, ack?: AckFn) => {
        safeMasterAction(() => {
          const parsed = DynamicOverridesSchema.parse(payload);
          return this.engine.updateDynamicScene(sessionId!, parsed);
        }, ack);
      });

      socket.on('master:move_token', (payload: unknown, ack?: AckFn) => {
        safeMasterAction(() => {
          const parsed = MasterMoveTokenSchema.parse(payload);
          return this.engine.moveTokenByMaster(sessionId!, parsed.tokenId, parsed.tokenType, parsed.x, parsed.y);
        }, ack);
      });

      socket.on('master:roll_dice', (payload: unknown, ack?: AckFn) => {
        if (role !== 'HOST_MASTER') {
          ack?.({ ok: false, error: { code: 'FORBIDDEN', message: 'Apenas o Mestre pode executar este comando.' } });
          return;
        }
        try {
          const parsed = MasterRollDiceSchema.parse(payload);
          const result = this.engine.handleMasterRollDice(sessionId!, parsed.diceType, parsed.count, parsed.modifier);
          if (!result.ok || !result.roll) {
            ack?.({
              ok: false,
              error: { code: result.code || 'COMMAND_FAILED', message: result.message || 'Não foi possível rolar os dados.' }
            });
            return;
          }
          this.ns.to(this.publicRoom(sessionId!)).emit('session:dice_rolled', result.roll);
          this.ns.to(this.masterRoom(sessionId!)).emit('session:dice_rolled', result.roll);
          this.broadcastState(sessionId!);
          ack?.({ ok: true, roll: result.roll, state: result.state });
        } catch (err) {
          if (err instanceof ZodError) {
            ack?.({
              ok: false,
              error: { code: 'VALIDATION_ERROR', message: err.issues[0]?.message || 'Parâmetros de rolagem inválidos.' }
            });
            return;
          }
          ack?.({
            ok: false,
            error: { code: 'COMMAND_FAILED', message: err instanceof Error ? err.message : 'Erro ao executar rolagem pública.' }
          });
        }
      });

      socket.on('master:heartbeat', () => {
        if (role !== 'HOST_MASTER') return;
        this.clearMasterTimer(sessionId!);
      });

      socket.on('player:move', (payload: unknown, ack?: AckFn) => {
        if (role !== 'PLAYER' || !participantId) {
          ack?.({ ok: false, error: { code: 'FORBIDDEN', message: 'Participante não autenticado.' } });
          return;
        }
        try {
          const parsed = PlayerMoveSchema.parse(payload);
          const result = this.engine.handlePlayerMove(sessionId!, participantId, parsed.direction);
          if (!result.ok) {
            ack?.({ ok: false, error: { code: result.code || 'ACTION_LOCKED', message: result.message || 'Bloqueado.' } });
            socket.emit('session:state', this.engine.getPublicState(sessionId!));
            return;
          }
          this.broadcastState(sessionId!);
          ack?.({ ok: true, state: result.state });
        } catch (err) {
          ack?.({ ok: false, error: { code: 'VALIDATION_ERROR', message: err instanceof Error ? err.message : 'Inválido.' } });
        }
      });

      socket.on('player:roll_dice', (payload: unknown, ack?: AckFn) => {
        if (role !== 'PLAYER' || !participantId) {
          ack?.({ ok: false, error: { code: 'FORBIDDEN', message: 'Participante não autenticado.' } });
          return;
        }
        try {
          const parsed = PlayerRollDiceSchema.parse(payload);
          const result = this.engine.handlePlayerRollDice(sessionId!, participantId, parsed.diceType);
          if (!result.ok) {
            ack?.({ ok: false, error: { code: result.code || 'ACTION_LOCKED', message: result.message || 'Bloqueado.' } });
            return;
          }
          this.ns.to(this.publicRoom(sessionId!)).emit('session:dice_rolled', result.roll);
          this.ns.to(this.masterRoom(sessionId!)).emit('session:dice_rolled', result.roll);
          this.broadcastState(sessionId!);
          ack?.({ ok: true, roll: result.roll, state: result.state });
        } catch (err) {
          ack?.({ ok: false, error: { code: 'VALIDATION_ERROR', message: err instanceof Error ? err.message : 'Inválido.' } });
        }
      });

      socket.on('disconnect', () => {
        if (role === 'HOST_MASTER' && sessionId) {
          const set = this.masterSockets.get(sessionId);
          set?.delete(socket.id);
          if (!set || set.size === 0) {
            this.scheduleMasterTimeout(sessionId);
          }
        } else if (role === 'PLAYER' && participantId && sessionId) {
          this.engine.setParticipantConnection(participantId, 'disconnected');
          this.broadcastState(sessionId);
        }
      });
    });
  }

  cleanup(): void {
    for (const timer of this.masterDropTimers.values()) {
      clearTimeout(timer);
    }
    this.masterDropTimers.clear();
  }
}
