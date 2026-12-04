import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { loadConfig, type ServerConfig } from './config/env.js';
import { openDatabase } from './db/database.js';
import { createMasterIdentityMiddleware } from './middleware/master-identity.js';
import { LocalAssetStorage } from './storage/asset-storage.js';
import { CampaignRepository } from './modules/campaigns/campaign.repository.js';
import { createCampaignRoutes } from './modules/campaigns/campaign.routes.js';
import { ScenarioRepository } from './modules/scenarios/scenario.repository.js';
import { createScenarioRoutes } from './modules/scenarios/scenario.routes.js';
import { CharacterRepository } from './modules/characters/character.repository.js';
import { createCharacterRoutes } from './modules/characters/character.routes.js';
import { SessionEngine } from './modules/sessions/session-engine.js';
import { SessionGateway } from './modules/sessions/session.gateway.js';
import { createSessionRoutes } from './modules/sessions/session.routes.js';
import { errorHandler } from './utils/errors.js';

export function createServerApp(overrides: Partial<ServerConfig> = {}) {
  const config = loadConfig(overrides);
  fs.mkdirSync(config.uploadDir, { recursive: true });

  const db = openDatabase(config.dbPath);
  const app = express();
  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: { origin: '*' }
  });

  const campaigns = new CampaignRepository(db);
  const scenarios = new ScenarioRepository(db);
  const characters = new CharacterRepository(db);
  const storage = new LocalAssetStorage(config.uploadDir);
  const sessions = new SessionEngine(db, campaigns, scenarios, characters, config.publicBaseUrl);
  const gateway = new SessionGateway(io, sessions, config.masterHeartbeatTimeoutMs);

  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      authMode: config.authMode,
      publicBaseUrl: config.publicBaseUrl
    });
  });

  // Uploads estáticos com cabeçalhos seguros
  app.use(
    '/uploads',
    express.static(config.uploadDir, {
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
    })
  );

  // Rotas do Painel do Mestre
  const masterAuth = createMasterIdentityMiddleware(config.authMode);
  app.use('/api', masterAuth, createCampaignRoutes({ campaigns, scenarios, characters, sessions }));
  app.use('/api', masterAuth, createScenarioRoutes({ campaigns, scenarios, storage }));
  app.use(
    '/api',
    masterAuth,
    createCharacterRoutes({
      campaigns,
      characters,
      onCharacterChanged: (campaignId) => gateway.broadcastCampaignUpdate(campaignId)
    })
  );
  app.use('/api', masterAuth, createSessionRoutes({ sessions, gateway }));

  // Build estático do frontend (quando compilado para porta única / deploy web)
  if (fs.existsSync(config.webDistDir)) {
    app.use(express.static(config.webDistDir));
    app.get(/^(?!\/api|\/uploads|\/socket\.io).*/, (_req, res) => {
      res.sendFile(path.join(config.webDistDir, 'index.html'));
    });
  }

  app.use(errorHandler);

  async function close(): Promise<void> {
    gateway.cleanup();
    await new Promise<void>((resolve) => io.close(() => resolve()));
    if (httpServer.listening) {
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    }
    db.close();
  }

  return { app, httpServer, io, config, db, sessions, gateway, close };
}
