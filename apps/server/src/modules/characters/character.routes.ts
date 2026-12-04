import { Router } from 'express';
import { CreateCharacterSchema, UpdateCharacterSchema } from '@rpg-game/shared';
import type { CampaignRepository } from '../campaigns/campaign.repository.js';
import type { CharacterRepository } from './character.repository.js';

export function createCharacterRoutes(deps: {
  campaigns: CampaignRepository;
  characters: CharacterRepository;
  onCharacterChanged?: (campaignId: string) => void;
}): Router {
  const router = Router();

  router.post('/campaigns/:campaignId/characters', (req, res, next) => {
    try {
      deps.campaigns.requireOwned(req.params.campaignId, req.master!.id);
      const parsed = CreateCharacterSchema.parse(req.body);
      const character = deps.characters.create(req.params.campaignId, parsed);
      deps.onCharacterChanged?.(req.params.campaignId);
      res.status(201).json({ character });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/campaigns/:campaignId/characters/:characterId', (req, res, next) => {
    try {
      deps.campaigns.requireOwned(req.params.campaignId, req.master!.id);
      const parsed = UpdateCharacterSchema.parse(req.body);
      const character = deps.characters.update(req.params.campaignId, req.params.characterId, parsed);
      deps.onCharacterChanged?.(req.params.campaignId);
      res.json({ character });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/campaigns/:campaignId/characters/:characterId', (req, res, next) => {
    try {
      deps.campaigns.requireOwned(req.params.campaignId, req.master!.id);
      const result = deps.characters.delete(req.params.campaignId, req.params.characterId);
      deps.onCharacterChanged?.(req.params.campaignId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
