import { Router } from 'express';
import {
  CampaignStatusSchema,
  CreateCampaignSchema,
  CreateMilestoneSchema,
  ReorderMilestonesSchema,
  SaveSnapshotSchema,
  UpdateCampaignSchema,
  UpdateMemorySchema,
  UpdateMilestoneSchema,
  type CampaignContextPayload,
  type CampaignDetail
} from '@rpg-game/shared';
import type { CampaignRepository } from './campaign.repository.js';
import type { ScenarioRepository } from '../scenarios/scenario.repository.js';
import type { CharacterRepository } from '../characters/character.repository.js';
import type { SessionEngine } from '../sessions/session-engine.js';
import { logger } from '../../utils/logger.js';

export function createCampaignRoutes(deps: {
  campaigns: CampaignRepository;
  scenarios: ScenarioRepository;
  characters: CharacterRepository;
  sessions: SessionEngine;
}): Router {
  const router = Router();

  router.get('/campaigns', (req, res, next) => {
    try {
      const status = CampaignStatusSchema.catch('active').parse(req.query.status);
      const list = deps.campaigns.listByOwner(req.master!.id, status);
      res.json({ campaigns: list });
    } catch (err) {
      next(err);
    }
  });

  router.post('/campaigns', (req, res, next) => {
    try {
      const parsed = CreateCampaignSchema.parse(req.body);
      const created = deps.campaigns.create(req.master!.id, parsed);
      const detail = buildCampaignDetail(created.id, req.master!.id, deps);
      logger.info('campaign.created', { campaignId: created.id, ownerId: req.master!.id });
      res.status(201).json({ campaign: detail });
    } catch (err) {
      next(err);
    }
  });

  router.get('/campaigns/:campaignId', (req, res, next) => {
    try {
      const detail = buildCampaignDetail(req.params.campaignId, req.master!.id, deps);
      res.json({ campaign: detail });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/campaigns/:campaignId', (req, res, next) => {
    try {
      const parsed = UpdateCampaignSchema.parse(req.body);
      const updated = deps.campaigns.update(req.params.campaignId, req.master!.id, parsed);
      logger.info('campaign.updated', { campaignId: updated.id, status: updated.status });
      res.json({ campaign: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post('/campaigns/:campaignId/snapshot', (req, res, next) => {
    try {
      const parsed = SaveSnapshotSchema.parse(req.body || {});
      const campaign = deps.campaigns.requireOwned(req.params.campaignId, req.master!.id);
      const snapshotPayload = {
        milestones: deps.campaigns.listMilestones(campaign.id),
        memory: deps.campaigns.getMemory(campaign.id),
        characters: deps.characters.listByCampaign(campaign.id),
        currentScenarioId: parsed.currentScenarioId ?? campaign.currentScenarioId,
        sessionNotes: parsed.sessionNotes || ''
      };
      const result = deps.campaigns.saveSnapshot(
        campaign.id,
        req.master!.id,
        snapshotPayload,
        parsed.currentScenarioId
      );
      logger.info('campaign.snapshot_saved', { campaignId: campaign.id, savedAt: result.savedAt });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.put('/campaigns/:campaignId/memory', (req, res, next) => {
    try {
      deps.campaigns.requireOwned(req.params.campaignId, req.master!.id);
      const parsed = UpdateMemorySchema.parse(req.body);
      const memory = deps.campaigns.updateMemory(req.params.campaignId, parsed);
      logger.info('campaign.memory_updated', { campaignId: req.params.campaignId });
      res.json({ memory });
    } catch (err) {
      next(err);
    }
  });

  router.get('/campaigns/:campaignId/context', (req, res, next) => {
    try {
      const campaign = deps.campaigns.requireOwned(req.params.campaignId, req.master!.id);
      const memory = deps.campaigns.getMemory(campaign.id);
      const milestones = deps.campaigns.listMilestones(campaign.id);
      const characters = deps.characters.listByCampaign(campaign.id);
      const scenarios = deps.scenarios.listByCampaign(campaign.id);

      const payload: CampaignContextPayload = {
        campaign: {
          id: campaign.id,
          title: campaign.title,
          theme: campaign.theme,
          summary: campaign.summary,
          basicRules: campaign.basicRules
        },
        memory: {
          loreSummary: memory.loreSummary,
          privateNotes: memory.privateNotes
        },
        milestones: milestones.map((m) => ({
          id: m.id,
          orderIndex: m.orderIndex,
          title: m.title,
          description: m.description,
          isCompleted: m.isCompleted
        })),
        characters: characters.map((c) => ({
          id: c.id,
          name: c.name,
          archetype: c.archetype,
          attributes: c.attributes,
          notes: c.notes
        })),
        scenarios: scenarios.map((s) => ({
          id: s.id,
          name: s.name,
          mode: s.mode,
          tilesetTheme: s.tilesetTheme
        }))
      };

      res.json(payload);
    } catch (err) {
      next(err);
    }
  });

  router.post('/campaigns/:campaignId/milestones', (req, res, next) => {
    try {
      deps.campaigns.requireOwned(req.params.campaignId, req.master!.id);
      const parsed = CreateMilestoneSchema.parse(req.body);
      const milestone = deps.campaigns.createMilestone(req.params.campaignId, parsed);
      res.status(201).json({ milestone });
    } catch (err) {
      next(err);
    }
  });

  router.put('/campaigns/:campaignId/milestones/reorder', (req, res, next) => {
    try {
      deps.campaigns.requireOwned(req.params.campaignId, req.master!.id);
      const parsed = ReorderMilestonesSchema.parse(req.body);
      const milestones = deps.campaigns.reorderMilestones(req.params.campaignId, parsed.orderedIds);
      res.json({ milestones });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/campaigns/:campaignId/milestones/:milestoneId', (req, res, next) => {
    try {
      deps.campaigns.requireOwned(req.params.campaignId, req.master!.id);
      const parsed = UpdateMilestoneSchema.parse(req.body);
      const milestone = deps.campaigns.updateMilestone(req.params.campaignId, req.params.milestoneId, parsed);
      res.json({ milestone });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/campaigns/:campaignId/milestones/:milestoneId', (req, res, next) => {
    try {
      deps.campaigns.requireOwned(req.params.campaignId, req.master!.id);
      const result = deps.campaigns.deleteMilestone(req.params.campaignId, req.params.milestoneId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

function buildCampaignDetail(
  campaignId: string,
  ownerId: string,
  deps: {
    campaigns: CampaignRepository;
    scenarios: ScenarioRepository;
    characters: CharacterRepository;
    sessions: SessionEngine;
  }
): CampaignDetail {
  const campaign = deps.campaigns.requireOwned(campaignId, ownerId);
  const activeSession = deps.sessions.findActiveByCampaign(campaignId);
  return {
    ...campaign,
    milestones: deps.campaigns.listMilestones(campaignId),
    memory: deps.campaigns.getMemory(campaignId),
    scenarios: deps.scenarios.listByCampaign(campaignId),
    characters: deps.characters.listByCampaign(campaignId),
    activeSession: activeSession
      ? {
          id: activeSession.id,
          roomCode: activeSession.roomCode,
          inviteUrl: activeSession.inviteUrl,
          controlMode: activeSession.controlMode,
          status: activeSession.status
        }
      : null
  };
}
