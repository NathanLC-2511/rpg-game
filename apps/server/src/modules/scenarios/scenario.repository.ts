import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  createEmptyGroundGrid,
  type Scenario2D,
  type ScenarioLayers,
  type ScenarioMode,
  type SpawnPoint,
  type TilesetTheme
} from '@rpg-game/shared';
import { HttpError } from '../../utils/errors.js';

interface ScenarioRow {
  id: string;
  campaign_id: string;
  name: string;
  mode: ScenarioMode;
  grid_width: number;
  grid_height: number;
  tileset_theme: TilesetTheme;
  background_image_url: string | null;
  layers_json: string;
  spawn_points_json: string;
  created_at: string;
  updated_at: string;
}

function mapScenario(row: ScenarioRow): Scenario2D {
  const layers = JSON.parse(row.layers_json) as ScenarioLayers;
  const spawnPoints = JSON.parse(row.spawn_points_json) as SpawnPoint[];
  return {
    id: row.id,
    campaignId: row.campaign_id,
    name: row.name,
    mode: row.mode,
    gridWidth: row.grid_width,
    gridHeight: row.grid_height,
    tilesetTheme: row.tileset_theme,
    backgroundImageUrl: row.background_image_url,
    layers,
    spawnPoints,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export class ScenarioRepository {
  constructor(private readonly db: DatabaseSync) {}

  listByCampaign(campaignId: string): Scenario2D[] {
    const rows = this.db
      .prepare('SELECT * FROM scenarios_2d WHERE campaign_id = ? ORDER BY created_at ASC')
      .all(campaignId) as unknown as ScenarioRow[];
    return rows.map(mapScenario);
  }

  findById(scenarioId: string, campaignId?: string): Scenario2D | null {
    const row = (
      campaignId
        ? this.db.prepare('SELECT * FROM scenarios_2d WHERE id = ? AND campaign_id = ?').get(scenarioId, campaignId)
        : this.db.prepare('SELECT * FROM scenarios_2d WHERE id = ?').get(scenarioId)
    ) as unknown as ScenarioRow | undefined;
    return row ? mapScenario(row) : null;
  }

  create(
    campaignId: string,
    data: {
      name: string;
      mode: ScenarioMode;
      gridWidth: number;
      gridHeight: number;
      tilesetTheme: TilesetTheme;
      backgroundImageUrl?: string | null;
      layers?: ScenarioLayers;
      spawnPoints?: SpawnPoint[];
    }
  ): Scenario2D {
    if (data.mode === 'image_grid' && !data.backgroundImageUrl) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Cenários com imagem personalizada exigem uma imagem de fundo enviada.');
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const ground =
      data.layers?.ground && data.layers.ground.length === data.gridHeight
        ? data.layers.ground
        : createEmptyGroundGrid(data.gridWidth, data.gridHeight, 0);

    const layers: ScenarioLayers = {
      ground,
      obstacles: data.layers?.obstacles || [],
      dynamicElements: data.layers?.dynamicElements || [],
      atmosphere: data.layers?.atmosphere || 'default'
    };

    const spawnPoints: SpawnPoint[] =
      data.spawnPoints && data.spawnPoints.length > 0
        ? data.spawnPoints
        : [{ x: 1, y: 1, label: 'Entrada' }];

    this.db
      .prepare(
        `INSERT INTO scenarios_2d (id, campaign_id, name, mode, grid_width, grid_height, tileset_theme, background_image_url, layers_json, spawn_points_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        campaignId,
        data.name,
        data.mode,
        data.gridWidth,
        data.gridHeight,
        data.tilesetTheme,
        data.backgroundImageUrl ?? null,
        JSON.stringify(layers),
        JSON.stringify(spawnPoints),
        now,
        now
      );

    // Se a campanha ainda não tem cenário ativo, define este automaticamente
    this.db
      .prepare('UPDATE campaigns SET current_scenario_id = COALESCE(current_scenario_id, ?), updated_at = ? WHERE id = ?')
      .run(id, now, campaignId);

    return this.findById(id, campaignId)!;
  }

  update(
    campaignId: string,
    scenarioId: string,
    data: Partial<{
      name: string;
      mode: ScenarioMode;
      gridWidth: number;
      gridHeight: number;
      tilesetTheme: TilesetTheme;
      backgroundImageUrl: string | null;
      layers: ScenarioLayers;
      spawnPoints: SpawnPoint[];
    }>
  ): Scenario2D {
    const existing = this.findById(scenarioId, campaignId);
    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Cenário 2D não encontrado.');
    }

    const nextMode = data.mode ?? existing.mode;
    const nextBg = data.backgroundImageUrl !== undefined ? data.backgroundImageUrl : existing.backgroundImageUrl;
    if (nextMode === 'image_grid' && !nextBg) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Cenários com imagem personalizada exigem uma imagem de fundo enviada.');
    }

    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE scenarios_2d
         SET name = ?, mode = ?, grid_width = ?, grid_height = ?, tileset_theme = ?, background_image_url = ?, layers_json = ?, spawn_points_json = ?, updated_at = ?
         WHERE id = ? AND campaign_id = ?`
      )
      .run(
        data.name ?? existing.name,
        nextMode,
        data.gridWidth ?? existing.gridWidth,
        data.gridHeight ?? existing.gridHeight,
        data.tilesetTheme ?? existing.tilesetTheme,
        nextBg,
        JSON.stringify(data.layers ?? existing.layers),
        JSON.stringify(data.spawnPoints ?? existing.spawnPoints),
        now,
        scenarioId,
        campaignId
      );

    this.db.prepare('UPDATE campaigns SET updated_at = ? WHERE id = ?').run(now, campaignId);
    return this.findById(scenarioId, campaignId)!;
  }

  delete(campaignId: string, scenarioId: string): { deletedId: string } {
    const result = this.db
      .prepare('DELETE FROM scenarios_2d WHERE id = ? AND campaign_id = ?')
      .run(scenarioId, campaignId);
    if (result.changes === 0) {
      throw new HttpError(404, 'NOT_FOUND', 'Cenário 2D não encontrado.');
    }
    this.db
      .prepare('UPDATE campaigns SET current_scenario_id = CASE WHEN current_scenario_id = ? THEN NULL ELSE current_scenario_id END, updated_at = ? WHERE id = ?')
      .run(scenarioId, new Date().toISOString(), campaignId);
    return { deletedId: scenarioId };
  }
}
