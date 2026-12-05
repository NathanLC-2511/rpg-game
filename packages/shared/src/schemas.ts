import { z } from 'zod';

export const CampaignStatusSchema = z.enum(['active', 'archived']);
export const ScenarioModeSchema = z.enum(['tilemap', 'image_grid']);
export const TilesetThemeSchema = z.enum(['tavern', 'forest', 'dungeon', 'custom']);
export const AtmosphereSchema = z.enum(['default', 'night', 'fog', 'tension']);
export const ControlModeSchema = z.enum(['LOCKED_NARRATION', 'PLAYER_TURN', 'FREE_EXPLORATION']);
export const DiceTypeSchema = z.enum(['D4', 'D6', 'D8', 'D10', 'D12', 'D20']);
export const MasterDiceTypeSchema = z.enum(['D4', 'D6', 'D8', 'D10', 'D12', 'D20', 'D100']);
export const MoveDirectionSchema = z.enum(['up', 'down', 'left', 'right']);
export const ConnectionStatusSchema = z.enum(['online', 'disconnected']);

export const DICE_SIDES: Record<z.infer<typeof DiceTypeSchema>, number> = {
  D4: 4,
  D6: 6,
  D8: 8,
  D10: 10,
  D12: 12,
  D20: 20
};

export const ALL_DICE_SIDES: Record<z.infer<typeof MasterDiceTypeSchema>, number> = {
  ...DICE_SIDES,
  D100: 100
};

export const CreateCampaignSchema = z.object({
  title: z.string().trim().min(3, 'O título deve ter pelo menos 3 caracteres.').max(100, 'O título pode ter no máximo 100 caracteres.'),
  theme: z.string().trim().min(2, 'O tema deve ter pelo menos 2 caracteres.').max(60, 'O tema pode ter no máximo 60 caracteres.'),
  summary: z.string().trim().max(2000).optional().default(''),
  basicRules: z.string().trim().max(4000).optional().default('')
});

export const UpdateCampaignSchema = z.object({
  title: z.string().trim().min(3).max(100).optional(),
  theme: z.string().trim().min(2).max(60).optional(),
  summary: z.string().trim().max(2000).optional(),
  basicRules: z.string().trim().max(4000).optional(),
  status: CampaignStatusSchema.optional(),
  currentScenarioId: z.string().nullable().optional()
});

export const SaveSnapshotSchema = z.object({
  currentScenarioId: z.string().nullable().optional(),
  sessionNotes: z.string().max(4000).optional()
});

export const UpdateMemorySchema = z.object({
  loreSummary: z.string().max(20000),
  privateNotes: z.string().max(20000)
});

export const CreateMilestoneSchema = z.object({
  title: z.string().trim().min(2, 'O título do marco deve ter pelo menos 2 caracteres.').max(120),
  description: z.string().trim().max(1000).optional().default('')
});

export const UpdateMilestoneSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(1000).optional(),
  isCompleted: z.boolean().optional()
});

export const ReorderMilestonesSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1)
});

export const GridObstacleSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  type: z.string().min(1).default('wall')
});

export const DynamicElementSchema = z.object({
  id: z.string().min(1),
  label: z.string().trim().min(1).max(80),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  visible: z.boolean().default(false),
  icon: z.string().default('clue')
});

export const SpawnPointSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  label: z.string().trim().max(60).optional().default('Entrada')
});

export const ScenarioLayersSchema = z.object({
  ground: z.array(z.array(z.number().int().min(0))).default([]),
  obstacles: z.array(GridObstacleSchema).default([]),
  dynamicElements: z.array(DynamicElementSchema).default([]),
  atmosphere: AtmosphereSchema.default('default')
});

export const CreateScenarioSchema = z.object({
  name: z.string().trim().min(2, 'O nome do cenário deve ter pelo menos 2 caracteres.').max(100),
  mode: ScenarioModeSchema,
  gridWidth: z.number().int().min(6).max(40).default(16),
  gridHeight: z.number().int().min(6).max(30).default(12),
  tilesetTheme: TilesetThemeSchema.default('tavern'),
  backgroundImageUrl: z.string().nullable().optional().default(null),
  layers: ScenarioLayersSchema.optional().default({
    ground: [],
    obstacles: [],
    dynamicElements: [],
    atmosphere: 'default'
  }),
  spawnPoints: z.array(SpawnPointSchema).optional().default([{ x: 1, y: 1, label: 'Entrada' }])
});

export const UpdateScenarioSchema = CreateScenarioSchema.partial();

export const CharacterAttributesSchema = z.object({
  hp: z.number().int().min(0).max(999).default(20),
  maxHp: z.number().int().min(1).max(999).default(20),
  strength: z.number().int().min(1).max(30).default(10),
  agility: z.number().int().min(1).max(30).default(10),
  intelligence: z.number().int().min(1).max(30).default(10),
  charisma: z.number().int().min(1).max(30).default(10)
});

export const CreateCharacterSchema = z.object({
  name: z.string().trim().min(2, 'O nome do personagem deve ter pelo menos 2 caracteres.').max(50),
  archetype: z.string().trim().min(2).max(50).optional().default('Aventureiro'),
  spriteId: z.string().min(1).optional().default('hero-knight'),
  attributes: CharacterAttributesSchema.optional().default({
    hp: 20,
    maxHp: 20,
    strength: 10,
    agility: 10,
    intelligence: 10,
    charisma: 10
  }),
  notes: z.string().max(1000).optional().default(''),
  posX: z.number().int().min(0).optional().default(1),
  posY: z.number().int().min(0).optional().default(1)
});

export const UpdateCharacterSchema = CreateCharacterSchema.partial();

export const NpcTokenSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(60),
  spriteId: z.string().min(1).default('npc-guard'),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  visible: z.boolean().default(true)
});

export const DynamicOverridesSchema = z.object({
  elementVisibility: z.record(z.string(), z.boolean()).optional(),
  atmosphere: AtmosphereSchema.optional(),
  npcs: z.array(NpcTokenSchema).optional()
});

export const MasterSetControlModeSchema = z.object({
  mode: ControlModeSchema,
  activePlayerId: z.string().nullable().optional().default(null)
});

export const MasterSetPermissionsSchema = z.object({
  participantId: z.string().min(1),
  canMove: z.boolean(),
  canRollDice: z.boolean(),
  requestedDice: DiceTypeSchema.nullable().optional().default(null)
});

export const MasterChangeScenarioSchema = z.object({
  scenarioId: z.string().min(1)
});

export const MasterMoveTokenSchema = z.object({
  tokenId: z.string().min(1),
  tokenType: z.enum(['character', 'npc']),
  x: z.number().int().min(0),
  y: z.number().int().min(0)
});

export const PlayerMoveSchema = z.object({
  direction: MoveDirectionSchema
});

export const PlayerRollDiceSchema = z.object({
  diceType: DiceTypeSchema
});

export const MasterRollDiceSchema = z.object({
  diceType: MasterDiceTypeSchema,
  count: z.number().int().min(1).max(20).optional().default(1),
  modifier: z.number().int().min(-20).max(20).optional().default(0)
});

export type CampaignStatus = z.infer<typeof CampaignStatusSchema>;
export type ScenarioMode = z.infer<typeof ScenarioModeSchema>;
export type TilesetTheme = z.infer<typeof TilesetThemeSchema>;
export type Atmosphere = z.infer<typeof AtmosphereSchema>;
export type ControlMode = z.infer<typeof ControlModeSchema>;
export type DiceType = z.infer<typeof DiceTypeSchema>;
export type MasterDiceType = z.infer<typeof MasterDiceTypeSchema>;
export type MoveDirection = z.infer<typeof MoveDirectionSchema>;
export type ConnectionStatus = z.infer<typeof ConnectionStatusSchema>;
export type ScenarioLayers = z.infer<typeof ScenarioLayersSchema>;
export type SpawnPoint = z.infer<typeof SpawnPointSchema>;
export type CharacterAttributes = z.infer<typeof CharacterAttributesSchema>;
export type NpcToken = z.infer<typeof NpcTokenSchema>;
export type DynamicOverrides = z.infer<typeof DynamicOverridesSchema>;

export interface Campaign {
  id: string;
  ownerId: string;
  title: string;
  theme: string;
  summary: string;
  basicRules: string;
  status: CampaignStatus;
  currentScenarioId: string | null;
  createdAt: string;
  updatedAt: string;
  counts?: {
    milestones: number;
    completedMilestones: number;
    scenarios: number;
    characters: number;
  };
}

export interface StoryMilestone {
  id: string;
  campaignId: string;
  orderIndex: number;
  title: string;
  description: string;
  isCompleted: boolean;
  completedAt: string | null;
}

export interface CampaignMemory {
  campaignId: string;
  loreSummary: string;
  privateNotes: string;
  updatedAt: string;
}

export interface Scenario2D {
  id: string;
  campaignId: string;
  name: string;
  mode: ScenarioMode;
  gridWidth: number;
  gridHeight: number;
  tilesetTheme: TilesetTheme;
  backgroundImageUrl: string | null;
  layers: ScenarioLayers;
  spawnPoints: SpawnPoint[];
  createdAt: string;
  updatedAt: string;
}

export interface Character {
  id: string;
  campaignId: string;
  name: string;
  archetype: string;
  spriteId: string;
  attributes: CharacterAttributes;
  notes: string;
  posX: number;
  posY: number;
  updatedAt: string;
}

export interface PublicParticipant {
  id: string;
  characterId: string;
  characterName: string;
  spriteId: string;
  playerName: string;
  connectionStatus: ConnectionStatus;
  canMove: boolean;
  canRollDice: boolean;
  requestedDice: DiceType | null;
}

export interface DiceRollEvent {
  id: string;
  actorRole?: 'HOST_MASTER' | 'PLAYER';
  characterId: string;
  characterName: string;
  diceType: MasterDiceType;
  count?: number;
  modifier?: number;
  rolls?: number[];
  formula?: string;
  result: number;
  timestamp: string;
}

export interface SessionTokenView {
  id: string;
  type: 'character' | 'npc';
  name: string;
  spriteId: string;
  x: number;
  y: number;
  isActiveTurn: boolean;
  visible: boolean;
}

export interface PublicSessionState {
  sessionId: string;
  campaignId: string;
  campaignTitle: string;
  roomCode: string;
  inviteUrl: string;
  status: 'active' | 'paused' | 'closed';
  controlMode: ControlMode;
  activePlayerId: string | null;
  activeScenario: Scenario2D | null;
  dynamicOverrides: {
    elementVisibility: Record<string, boolean>;
    atmosphere: Atmosphere;
    npcs: NpcToken[];
  };
  tokens: SessionTokenView[];
  participants: PublicParticipant[];
  masterConnected: boolean;
  lastDiceRoll: DiceRollEvent | null;
}

export interface SessionEventRecord {
  id: string;
  sessionId: string;
  type: string;
  actorRole: string;
  actorId: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface MasterSessionState extends PublicSessionState {
  privateNotes: string;
  loreSummary: string;
  milestones: StoryMilestone[];
  recentEvents: SessionEventRecord[];
}

export interface CampaignDetail extends Campaign {
  milestones: StoryMilestone[];
  memory: CampaignMemory;
  scenarios: Scenario2D[];
  characters: Character[];
  activeSession: {
    id: string;
    roomCode: string;
    inviteUrl: string;
    controlMode: ControlMode;
    status: 'active' | 'paused' | 'closed';
  } | null;
}

export interface CampaignContextPayload {
  campaign: {
    id: string;
    title: string;
    theme: string;
    summary: string;
    basicRules: string;
  };
  memory: {
    loreSummary: string;
    privateNotes: string;
  };
  milestones: Array<{
    id: string;
    orderIndex: number;
    title: string;
    description: string;
    isCompleted: boolean;
  }>;
  characters: Array<{
    id: string;
    name: string;
    archetype: string;
    attributes: CharacterAttributes;
    notes: string;
  }>;
  scenarios: Array<{
    id: string;
    name: string;
    mode: ScenarioMode;
    tilesetTheme: TilesetTheme;
  }>;
}
