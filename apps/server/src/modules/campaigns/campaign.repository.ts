import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type {
  Campaign,
  CampaignMemory,
  CampaignStatus,
  StoryMilestone
} from '@rpg-game/shared';
import { HttpError } from '../../utils/errors.js';

interface CampaignRow {
  id: string;
  owner_id: string;
  title: string;
  theme: string;
  summary: string;
  basic_rules: string;
  status: CampaignStatus;
  current_scenario_id: string | null;
  snapshot_json: string | null;
  created_at: string;
  updated_at: string;
}

interface MilestoneRow {
  id: string;
  campaign_id: string;
  order_index: number;
  title: string;
  description: string;
  is_completed: number;
  completed_at: string | null;
}

interface MemoryRow {
  campaign_id: string;
  lore_summary: string;
  private_notes: string;
  updated_at: string;
}

function mapCampaign(row: CampaignRow): Campaign {
  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    theme: row.theme,
    summary: row.summary,
    basicRules: row.basic_rules,
    status: row.status,
    currentScenarioId: row.current_scenario_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapMilestone(row: MilestoneRow): StoryMilestone {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    orderIndex: row.order_index,
    title: row.title,
    description: row.description,
    isCompleted: row.is_completed === 1,
    completedAt: row.completed_at
  };
}

export class CampaignRepository {
  constructor(private readonly db: DatabaseSync) {}

  listByOwner(ownerId: string, status: CampaignStatus = 'active'): Campaign[] {
    const rows = this.db
      .prepare('SELECT * FROM campaigns WHERE owner_id = ? AND status = ? ORDER BY updated_at DESC')
      .all(ownerId, status) as unknown as CampaignRow[];

    const milestoneCountStmt = this.db.prepare(
      'SELECT COUNT(*) as total, SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END) as done FROM story_milestones WHERE campaign_id = ?'
    );
    const scenarioCountStmt = this.db.prepare('SELECT COUNT(*) as total FROM scenarios_2d WHERE campaign_id = ?');
    const charCountStmt = this.db.prepare('SELECT COUNT(*) as total FROM characters WHERE campaign_id = ?');

    return rows.map((row) => {
      const m = milestoneCountStmt.get(row.id) as { total: number; done: number | null };
      const s = scenarioCountStmt.get(row.id) as { total: number };
      const c = charCountStmt.get(row.id) as { total: number };
      return {
        ...mapCampaign(row),
        counts: {
          milestones: Number(m?.total || 0),
          completedMilestones: Number(m?.done || 0),
          scenarios: Number(s?.total || 0),
          characters: Number(c?.total || 0)
        }
      };
    });
  }

  findById(campaignId: string, ownerId?: string): Campaign | null {
    const row = (
      ownerId
        ? this.db.prepare('SELECT * FROM campaigns WHERE id = ? AND owner_id = ?').get(campaignId, ownerId)
        : this.db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId)
    ) as unknown as CampaignRow | undefined;

    return row ? mapCampaign(row) : null;
  }

  requireOwned(campaignId: string, ownerId: string): Campaign {
    const found = this.findById(campaignId, ownerId);
    if (!found) {
      throw new HttpError(404, 'NOT_FOUND', 'Campanha não encontrada.');
    }
    return found;
  }

  create(
    ownerId: string,
    data: { title: string; theme: string; summary?: string; basicRules?: string }
  ): Campaign {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO campaigns (id, owner_id, title, theme, summary, basic_rules, status, current_scenario_id, snapshot_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'active', NULL, NULL, ?, ?)`
      )
      .run(id, ownerId, data.title, data.theme, data.summary || '', data.basicRules || '', now, now);

    this.db
      .prepare(
        `INSERT INTO campaign_memory (campaign_id, lore_summary, private_notes, updated_at)
         VALUES (?, '', '', ?)`
      )
      .run(id, now);

    return this.requireOwned(id, ownerId);
  }

  update(
    campaignId: string,
    ownerId: string,
    data: Partial<{
      title: string;
      theme: string;
      summary: string;
      basicRules: string;
      status: CampaignStatus;
      currentScenarioId: string | null;
    }>
  ): Campaign {
    const current = this.requireOwned(campaignId, ownerId);
    const now = new Date().toISOString();
    const nextScenarioId =
      data.currentScenarioId !== undefined ? data.currentScenarioId : current.currentScenarioId;

    this.db
      .prepare(
        `UPDATE campaigns
         SET title = ?, theme = ?, summary = ?, basic_rules = ?, status = ?, current_scenario_id = ?, updated_at = ?
         WHERE id = ? AND owner_id = ?`
      )
      .run(
        data.title ?? current.title,
        data.theme ?? current.theme,
        data.summary ?? current.summary,
        data.basicRules ?? current.basicRules,
        data.status ?? current.status,
        nextScenarioId,
        now,
        campaignId,
        ownerId
      );

    return this.requireOwned(campaignId, ownerId);
  }

  saveSnapshot(
    campaignId: string,
    ownerId: string,
    snapshotPayload: Record<string, unknown>,
    currentScenarioId?: string | null
  ): { savedAt: string; campaignId: string } {
    const current = this.requireOwned(campaignId, ownerId);
    const now = new Date().toISOString();
    const nextScenarioId =
      currentScenarioId !== undefined ? currentScenarioId : current.currentScenarioId;

    this.db
      .prepare(
        `UPDATE campaigns
         SET current_scenario_id = ?, snapshot_json = ?, updated_at = ?
         WHERE id = ? AND owner_id = ?`
      )
      .run(nextScenarioId, JSON.stringify({ ...snapshotPayload, savedAt: now }), now, campaignId, ownerId);

    return { savedAt: now, campaignId };
  }

  getMemory(campaignId: string): CampaignMemory {
    const row = this.db
      .prepare('SELECT * FROM campaign_memory WHERE campaign_id = ?')
      .get(campaignId) as unknown as MemoryRow | undefined;

    if (!row) {
      const now = new Date().toISOString();
      this.db
        .prepare('INSERT OR IGNORE INTO campaign_memory (campaign_id, lore_summary, private_notes, updated_at) VALUES (?, ?, ?, ?)')
        .run(campaignId, '', '', now);
      return { campaignId, loreSummary: '', privateNotes: '', updatedAt: now };
    }

    return {
      campaignId: row.campaign_id,
      loreSummary: row.lore_summary,
      privateNotes: row.private_notes,
      updatedAt: row.updated_at
    };
  }

  updateMemory(campaignId: string, data: { loreSummary: string; privateNotes: string }): CampaignMemory {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO campaign_memory (campaign_id, lore_summary, private_notes, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(campaign_id) DO UPDATE SET
           lore_summary = excluded.lore_summary,
           private_notes = excluded.private_notes,
           updated_at = excluded.updated_at`
      )
      .run(campaignId, data.loreSummary, data.privateNotes, now);

    this.db.prepare('UPDATE campaigns SET updated_at = ? WHERE id = ?').run(now, campaignId);
    return this.getMemory(campaignId);
  }

  listMilestones(campaignId: string): StoryMilestone[] {
    const rows = this.db
      .prepare('SELECT * FROM story_milestones WHERE campaign_id = ? ORDER BY order_index ASC')
      .all(campaignId) as unknown as MilestoneRow[];
    return rows.map(mapMilestone);
  }

  createMilestone(campaignId: string, data: { title: string; description?: string }): StoryMilestone {
    const id = crypto.randomUUID();
    const maxRow = this.db
      .prepare('SELECT MAX(order_index) as maxIdx FROM story_milestones WHERE campaign_id = ?')
      .get(campaignId) as { maxIdx: number | null };
    const nextIndex = maxRow?.maxIdx === null || maxRow?.maxIdx === undefined ? 0 : Number(maxRow.maxIdx) + 1;

    this.db
      .prepare(
        `INSERT INTO story_milestones (id, campaign_id, order_index, title, description, is_completed, completed_at)
         VALUES (?, ?, ?, ?, ?, 0, NULL)`
      )
      .run(id, campaignId, nextIndex, data.title, data.description || '');

    this.db.prepare('UPDATE campaigns SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), campaignId);
    const created = this.db.prepare('SELECT * FROM story_milestones WHERE id = ?').get(id) as unknown as MilestoneRow;
    return mapMilestone(created);
  }

  updateMilestone(
    campaignId: string,
    milestoneId: string,
    data: Partial<{ title: string; description: string; isCompleted: boolean }>
  ): StoryMilestone {
    const existing = this.db
      .prepare('SELECT * FROM story_milestones WHERE id = ? AND campaign_id = ?')
      .get(milestoneId, campaignId) as unknown as MilestoneRow | undefined;

    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Marco narrativo não encontrado.');
    }

    const isCompleted = data.isCompleted !== undefined ? (data.isCompleted ? 1 : 0) : existing.is_completed;
    const completedAt =
      data.isCompleted !== undefined
        ? data.isCompleted
          ? new Date().toISOString()
          : null
        : existing.completed_at;

    this.db
      .prepare(
        `UPDATE story_milestones
         SET title = ?, description = ?, is_completed = ?, completed_at = ?
         WHERE id = ? AND campaign_id = ?`
      )
      .run(
        data.title ?? existing.title,
        data.description ?? existing.description,
        isCompleted,
        completedAt,
        milestoneId,
        campaignId
      );

    this.db.prepare('UPDATE campaigns SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), campaignId);
    const updated = this.db.prepare('SELECT * FROM story_milestones WHERE id = ?').get(milestoneId) as unknown as MilestoneRow;
    return mapMilestone(updated);
  }

  reorderMilestones(campaignId: string, orderedIds: string[]): StoryMilestone[] {
    const existing = this.listMilestones(campaignId);
    const existingSet = new Set(existing.map((m) => m.id));
    for (const id of orderedIds) {
      if (!existingSet.has(id)) {
        throw new HttpError(400, 'VALIDATION_ERROR', `Marco ${id} não pertence a esta campanha.`);
      }
    }

    this.db.exec('BEGIN');
    try {
      const stmt = this.db.prepare('UPDATE story_milestones SET order_index = ? WHERE id = ? AND campaign_id = ?');
      orderedIds.forEach((id, idx) => stmt.run(idx, id, campaignId));
      // Mantém eventuais marcos omitidos ao final
      let nextIdx = orderedIds.length;
      const providedSet = new Set(orderedIds);
      for (const m of existing) {
        if (!providedSet.has(m.id)) {
          stmt.run(nextIdx++, m.id, campaignId);
        }
      }
      this.db.prepare('UPDATE campaigns SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), campaignId);
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return this.listMilestones(campaignId);
  }

  deleteMilestone(campaignId: string, milestoneId: string): { deletedId: string } {
    const result = this.db
      .prepare('DELETE FROM story_milestones WHERE id = ? AND campaign_id = ?')
      .run(milestoneId, campaignId);
    if (result.changes === 0) {
      throw new HttpError(404, 'NOT_FOUND', 'Marco narrativo não encontrado.');
    }
    this.db.prepare('UPDATE campaigns SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), campaignId);
    return { deletedId: milestoneId };
  }
}
