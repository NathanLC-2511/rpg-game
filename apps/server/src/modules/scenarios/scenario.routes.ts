import { Router } from 'express';
import multer from 'multer';
import { CreateScenarioSchema, UpdateScenarioSchema } from '@rpg-game/shared';
import type { CampaignRepository } from '../campaigns/campaign.repository.js';
import type { ScenarioRepository } from './scenario.repository.js';
import {
  MAX_SCENARIO_IMAGE_BYTES,
  type AssetStorage
} from '../../storage/asset-storage.js';
import { HttpError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

export function createScenarioRoutes(deps: {
  campaigns: CampaignRepository;
  scenarios: ScenarioRepository;
  storage: AssetStorage;
}): Router {
  const router = Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_SCENARIO_IMAGE_BYTES }
  });

  router.post('/uploads/scenario-image', upload.single('image'), async (req, res, next) => {
    try {
      if (!req.file) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Nenhum arquivo de imagem enviado no campo "image".');
      }
      const stored = await deps.storage.saveScenarioImage(req.file.buffer, req.file.mimetype);
      logger.info('scenario.image_uploaded', { url: stored.url, sizeBytes: stored.sizeBytes });
      res.status(201).json(stored);
    } catch (err) {
      next(err);
    }
  });

  router.post('/campaigns/:campaignId/scenarios', (req, res, next) => {
    try {
      deps.campaigns.requireOwned(req.params.campaignId, req.master!.id);
      const parsed = CreateScenarioSchema.parse(req.body);
      const scenario = deps.scenarios.create(req.params.campaignId, parsed);
      logger.info('scenario.created', { campaignId: req.params.campaignId, scenarioId: scenario.id, mode: scenario.mode });
      res.status(201).json({ scenario });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/campaigns/:campaignId/scenarios/:scenarioId', (req, res, next) => {
    try {
      deps.campaigns.requireOwned(req.params.campaignId, req.master!.id);
      const parsed = UpdateScenarioSchema.parse(req.body);
      const scenario = deps.scenarios.update(req.params.campaignId, req.params.scenarioId, parsed);
      res.json({ scenario });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/campaigns/:campaignId/scenarios/:scenarioId', (req, res, next) => {
    try {
      deps.campaigns.requireOwned(req.params.campaignId, req.master!.id);
      const result = deps.scenarios.delete(req.params.campaignId, req.params.scenarioId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
