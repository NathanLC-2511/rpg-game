import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { Character, CharacterAttributes } from '@rpg-game/shared';
import { HttpError } from '../../utils/errors.js';

interface CharacterRow {
  id: string;
  campaign_id: string;
  name: string;
  archetype: string;
  sprite_id: string;
  attributes_json: string;
  notes: string;
  pos_x: number;
  pos_y: number;
  updated_at: string;
}

const DEFAULT_ATTRIBUTES: CharacterAttributes = {
  hp: 20,
  maxHp: 20,
  strength: 10,
  agility: 10,
  intelligence: 10,
  charisma: 10
};

function mapCharacter(row: CharacterRow): Character {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    name: row.name,
    archetype: row.archetype,
    spriteId: row.sprite_id,
    attributes: { ...DEFAULT_ATTRIBUTES, ...JSON.parse(row.attributes_json || '{}') },
    notes: row.notes,
    posX: row.pos_x,
    posY: row.pos_y,
    updatedAt: row.updated_at
  };
}

export class CharacterRepository {
  constructor(private readonly db: DatabaseSync) {}

  listByCampaign(campaignId: string): Character[] {
    const rows = this.db
      .prepare('SELECT * FROM characters WHERE campaign_id = ? ORDER BY name ASC')
      .all(campaignId) as unknown as CharacterRow[];
    return rows.map(mapCharacter);
  }

  findById(characterId: string, campaignId?: string): Character | null {
    const row = (
      campaignId
        ? this.db.prepare('SELECT * FROM characters WHERE id = ? AND campaign_id = ?').get(characterId, campaignId)
        : this.db.prepare('SELECT * FROM characters WHERE id = ?').get(characterId)
    ) as unknown as CharacterRow | undefined;
    return row ? mapCharacter(row) : null;
  }

  create(
    campaignId: string,
    data: {
      name: string;
      archetype?: string;
      spriteId?: string;
      attributes?: CharacterAttributes;
      notes?: string;
      posX?: number;
      posY?: number;
    }
  ): Character {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const attributes = { ...DEFAULT_ATTRIBUTES, ...(data.attributes || {}) };

    this.db
      .prepare(
        `INSERT INTO characters (id, campaign_id, name, archetype, sprite_id, attributes_json, notes, pos_x, pos_y, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        campaignId,
        data.name,
        data.archetype || 'Aventureiro',
        data.spriteId || 'hero-knight',
        JSON.stringify(attributes),
        data.notes || '',
        data.posX ?? 1,
        data.posY ?? 1,
        now
      );

    this.db.prepare('UPDATE campaigns SET updated_at = ? WHERE id = ?').run(now, campaignId);
    return this.findById(id, campaignId)!;
  }

  update(
    campaignId: string,
    characterId: string,
    data: Partial<{
      name: string;
      archetype: string;
      spriteId: string;
      attributes: CharacterAttributes;
      notes: string;
      posX: number;
      posY: number;
    }>
  ): Character {
    const existing = this.findById(characterId, campaignId);
    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Personagem não encontrado.');
    }

    const now = new Date().toISOString();
    const mergedAttributes = data.attributes
      ? { ...existing.attributes, ...data.attributes }
      : existing.attributes;

    this.db
      .prepare(
        `UPDATE characters
         SET name = ?, archetype = ?, sprite_id = ?, attributes_json = ?, notes = ?, pos_x = ?, pos_y = ?, updated_at = ?
         WHERE id = ? AND campaign_id = ?`
      )
      .run(
        data.name ?? existing.name,
        data.archetype ?? existing.archetype,
        data.spriteId ?? existing.spriteId,
        JSON.stringify(mergedAttributes),
        data.notes ?? existing.notes,
        data.posX ?? existing.posX,
        data.posY ?? existing.posY,
        now,
        characterId,
        campaignId
      );

    this.db.prepare('UPDATE campaigns SET updated_at = ? WHERE id = ?').run(now, campaignId);
    return this.findById(characterId, campaignId)!;
  }

  updatePosition(characterId: string, posX: number, posY: number): void {
    this.db
      .prepare('UPDATE characters SET pos_x = ?, pos_y = ?, updated_at = ? WHERE id = ?')
      .run(posX, posY, new Date().toISOString(), characterId);
  }

  delete(campaignId: string, characterId: string): { deletedId: string } {
    const result = this.db
      .prepare('DELETE FROM characters WHERE id = ? AND campaign_id = ?')
      .run(characterId, campaignId);
    if (result.changes === 0) {
      throw new HttpError(404, 'NOT_FOUND', 'Personagem não encontrado.');
    }
    this.db.prepare('UPDATE campaigns SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), campaignId);
    return { deletedId: characterId };
  }
}
