import { Router } from 'express';
import { z } from 'zod';
import type { SessionEngine } from './session-engine.js';
import type { SessionGateway } from './session.gateway.js';
import { logger } from '../../utils/logger.js';

const AddParticipantSchema = z.object({
  characterId: z.string().min(1),
  playerName: z.string().trim().min(1).max(60)
});

export function createSessionRoutes(deps: {
  sessions: SessionEngine;
  gateway: SessionGateway;
}): Router {
  const router = Router();

  router.post('/campaigns/:campaignId/sessions', (req, res, next) => {
    try {
      const existing = deps.sessions.findActiveByCampaign(req.params.campaignId);
      const session = deps.sessions.startSession(req.params.campaignId, req.master!.id);
      logger.info('session.started', { sessionId: session.id, roomCode: session.roomCode });
      res.status(existing ? 200 : 201).json({ session });
    } catch (err) {
      next(err);
    }
  });

  router.post('/sessions/:sessionId/close', (req, res, next) => {
    try {
      const result = deps.sessions.closeSession(req.params.sessionId, req.master!.id);
      deps.gateway.broadcastSessionClosed(req.params.sessionId, result.savedAt);
      logger.info('session.closed', { sessionId: result.sessionId, savedAt: result.savedAt });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/sessions/:sessionId/participants', (req, res, next) => {
    try {
      const parsed = AddParticipantSchema.parse(req.body);
      const participant = deps.sessions.joinParticipant(
        req.params.sessionId,
        parsed.characterId,
        parsed.playerName
      );
      deps.gateway.broadcastState(req.params.sessionId);
      res.status(201).json({ participant });
    } catch (err) {
      next(err);
    }
  });

  router.post('/sessions/:sessionId/participants/:participantId/release', (req, res, next) => {
    try {
      const result = deps.sessions.releaseParticipant(req.params.sessionId, req.params.participantId);
      deps.gateway.broadcastState(req.params.sessionId);
      logger.info('session.participant_released', {
        sessionId: req.params.sessionId,
        participantId: req.params.participantId
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
