export interface TileDefinition {
  id: number;
  key: string;
  label: string;
  color: string;
  accent: string;
  solid: boolean;
}

export interface TilesetThemeDefinition {
  id: 'tavern' | 'forest' | 'dungeon' | 'custom';
  label: string;
  description: string;
  tiles: TileDefinition[];
}

export interface SpriteDefinition {
  id: string;
  label: string;
  role: 'character' | 'npc';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  icon: string;
}

export const TILESET_THEMES: Record<TilesetThemeDefinition['id'], TilesetThemeDefinition> = {
  tavern: {
    id: 'tavern',
    label: 'Taverna Acolhedora',
    description: 'Piso de madeira, mesas, balcão e paredes de pedra.',
    tiles: [
      { id: 0, key: 'wood_floor', label: 'Piso de Madeira', color: '#8b5e3c', accent: '#724b2e', solid: false },
      { id: 1, key: 'stone_wall', label: 'Parede de Pedra', color: '#475569', accent: '#334155', solid: true },
      { id: 2, key: 'carpet', label: 'Tapete Vermelho', color: '#991b1b', accent: '#b91c1c', solid: false },
      { id: 3, key: 'table', label: 'Mesa / Balcão', color: '#b45309', accent: '#78350f', solid: true },
      { id: 4, key: 'hearth', label: 'Lareira', color: '#ea580c', accent: '#facc15', solid: true },
      { id: 5, key: 'door', label: 'Porta', color: '#a16207', accent: '#f59e0b', solid: false }
    ]
  },
  forest: {
    id: 'forest',
    label: 'Floresta Antiga',
    description: 'Grama, trilha de terra, árvores densas e riacho.',
    tiles: [
      { id: 0, key: 'grass', label: 'Grama', color: '#3f7d3a', accent: '#2f642b', solid: false },
      { id: 1, key: 'tree', label: 'Árvore', color: '#14532d', accent: '#166534', solid: true },
      { id: 2, key: 'dirt_path', label: 'Trilha de Terra', color: '#a17449', accent: '#855c37', solid: false },
      { id: 3, key: 'water', label: 'Riacho', color: '#1d4ed8', accent: '#38bdf8', solid: true },
      { id: 4, key: 'rock', label: 'Rocha', color: '#64748b', accent: '#475569', solid: true },
      { id: 5, key: 'bridge', label: 'Ponte', color: '#92400e', accent: '#b45309', solid: false }
    ]
  },
  dungeon: {
    id: 'dungeon',
    label: 'Masmorra de Pedra',
    description: 'Lajes úmidas, muros escuros, grades e abismos.',
    tiles: [
      { id: 0, key: 'cobble', label: 'Laje de Pedra', color: '#4b5563', accent: '#374151', solid: false },
      { id: 1, key: 'wall', label: 'Muro Sólido', color: '#1f2937', accent: '#111827', solid: true },
      { id: 2, key: 'abyss', label: 'Abismo', color: '#090d16', accent: '#1e1b4b', solid: true },
      { id: 3, key: 'pillar', label: 'Pilar', color: '#6b7280', accent: '#9ca3af', solid: true },
      { id: 4, key: 'moss', label: 'Musgo', color: '#365314', accent: '#4d7c0f', solid: false },
      { id: 5, key: 'gate', label: 'Grade / Portão', color: '#71717a', accent: '#d4d4d8', solid: false }
    ]
  },
  custom: {
    id: 'custom',
    label: 'Personalizado (Imagem)',
    description: 'Grade lógica sobre imagem enviada pelo Mestre.',
    tiles: [
      { id: 0, key: 'walkable', label: 'Livre', color: 'rgba(34,197,94,0.12)', accent: 'rgba(34,197,94,0.3)', solid: false },
      { id: 1, key: 'blocked', label: 'Obstáculo', color: 'rgba(239,68,68,0.45)', accent: 'rgba(239,68,68,0.8)', solid: true }
    ]
  }
};

export const SPRITE_CATALOG: SpriteDefinition[] = [
  { id: 'hero-knight', label: 'Guerreiro', role: 'character', primaryColor: '#3b82f6', secondaryColor: '#e2e8f0', accentColor: '#f59e0b', icon: '⚔' },
  { id: 'hero-mage', label: 'Mago', role: 'character', primaryColor: '#7c3aed', secondaryColor: '#c4b5fd', accentColor: '#38bdf8', icon: '✦' },
  { id: 'hero-rogue', label: 'Ladino', role: 'character', primaryColor: '#059669', secondaryColor: '#1e293b', accentColor: '#fde047', icon: '🗡' },
  { id: 'hero-cleric', label: 'Clérigo', role: 'character', primaryColor: '#eab308', secondaryColor: '#fef9c3', accentColor: '#f97316', icon: '✚' },
  { id: 'hero-ranger', label: 'Arqueiro', role: 'character', primaryColor: '#15803d', secondaryColor: '#92400e', accentColor: '#bef264', icon: '🏹' },
  { id: 'npc-innkeeper', label: 'Taverneiro', role: 'npc', primaryColor: '#b45309', secondaryColor: '#fef3c7', accentColor: '#d97706', icon: '🍺' },
  { id: 'npc-guard', label: 'Guarda', role: 'npc', primaryColor: '#475569', secondaryColor: '#cbd5e1', accentColor: '#ef4444', icon: '🛡' },
  { id: 'npc-monster', label: 'Criatura', role: 'npc', primaryColor: '#dc2626', secondaryColor: '#450a0a', accentColor: '#fbbf24', icon: '☠' }
];

export const DYNAMIC_ELEMENT_ICONS = [
  { id: 'trapdoor', label: 'Alçapão Secreto', color: '#f59e0b' },
  { id: 'chest', label: 'Baú / Tesouro', color: '#eab308' },
  { id: 'portal', label: 'Portal Arcano', color: '#a855f7' },
  { id: 'clue', label: 'Pista / Pergaminho', color: '#38bdf8' },
  { id: 'fire', label: 'Fogo / Armadilha', color: '#f97316' }
] as const;

export function createEmptyGroundGrid(width: number, height: number, fillTileId = 0): number[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => fillTileId));
}
