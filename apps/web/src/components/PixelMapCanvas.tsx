import { useEffect, useRef, useState } from 'react';
import {
  DYNAMIC_ELEMENT_ICONS,
  SPRITE_CATALOG,
  TILESET_THEMES,
  type Atmosphere,
  type Scenario2D,
  type SessionTokenView
} from '@rpg-game/shared';

interface PixelMapCanvasProps {
  scenario: Scenario2D;
  tokens?: SessionTokenView[];
  elementVisibility?: Record<string, boolean>;
  atmosphere?: Atmosphere;
  showHiddenForMaster?: boolean;
  showGrid?: boolean;
  selectedTokenId?: string | null;
  onCellClick?: (x: number, y: number) => void;
  onCellDrag?: (x: number, y: number) => void;
  tileSize?: number;
}

export function PixelMapCanvas({
  scenario,
  tokens = [],
  elementVisibility = {},
  atmosphere,
  showHiddenForMaster = true,
  showGrid = true,
  selectedTokenId = null,
  onCellClick,
  onCellDrag,
  tileSize = 36
}: PixelMapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    if (scenario.mode !== 'image_grid' || !scenario.backgroundImageUrl) {
      setBgImage(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => setBgImage(img);
    img.onerror = () => setBgImage(null);
    img.src = scenario.backgroundImageUrl;
  }, [scenario.mode, scenario.backgroundImageUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = scenario.gridWidth * tileSize;
    const height = scenario.gridHeight * tileSize;
    canvas.width = width;
    canvas.height = height;
    ctx.imageSmoothingEnabled = false;

    // 1. Fundo: tilemap pixel art ou imagem personalizada
    if (scenario.mode === 'image_grid' && bgImage) {
      ctx.drawImage(bgImage, 0, 0, width, height);
    } else {
      const theme = TILESET_THEMES[scenario.tilesetTheme] || TILESET_THEMES.tavern;
      for (let y = 0; y < scenario.gridHeight; y++) {
        for (let x = 0; x < scenario.gridWidth; x++) {
          const tileId = scenario.layers.ground[y]?.[x] ?? 0;
          const tile = theme.tiles.find((t) => t.id === tileId) || theme.tiles[0];
          const px = x * tileSize;
          const py = y * tileSize;

          ctx.fillStyle = tile.color;
          ctx.fillRect(px, py, tileSize, tileSize);

          // Textura pixel art sutil determinística
          ctx.fillStyle = tile.accent;
          const p = Math.max(3, Math.floor(tileSize / 9));
          ctx.fillRect(px + p, py + p, p * 2, p);
          ctx.fillRect(px + tileSize - p * 3, py + tileSize - p * 2, p * 2, p);
          if (tile.solid) {
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.fillRect(px, py + tileSize - p, tileSize, p);
          }
        }
      }
    }

    // 2. Obstáculos lógicos
    for (const obs of scenario.layers.obstacles) {
      const px = obs.x * tileSize;
      const py = obs.y * tileSize;
      ctx.fillStyle = scenario.mode === 'image_grid' ? 'rgba(239,68,68,0.42)' : 'rgba(15,23,42,0.58)';
      ctx.fillRect(px + 2, py + 2, tileSize - 4, tileSize - 4);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 3, py + 3, tileSize - 6, tileSize - 6);
    }

    // 3. Pontos de entrada (spawnPoints) visíveis para o mestre
    if (showHiddenForMaster) {
      for (const sp of scenario.spawnPoints) {
        const px = sp.x * tileSize;
        const py = sp.y * tileSize;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(px + 4, py + 4, tileSize - 8, tileSize - 8);
        ctx.setLineDash([]);
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 10px monospace';
        ctx.fillText('SP', px + 7, py + 15);
      }
    }

    // 4. Elementos dinâmicos (reveláveis)
    for (const el of scenario.layers.dynamicElements) {
      const isVisible = elementVisibility[el.id] ?? el.visible;
      if (!isVisible && !showHiddenForMaster) continue;
      const iconDef = DYNAMIC_ELEMENT_ICONS.find((i) => i.id === el.icon) || DYNAMIC_ELEMENT_ICONS[0];
      const px = el.x * tileSize;
      const py = el.y * tileSize;

      ctx.save();
      ctx.globalAlpha = isVisible ? 1 : 0.45;
      ctx.fillStyle = iconDef.color;
      ctx.fillRect(px + 6, py + 6, tileSize - 12, tileSize - 12);
      ctx.strokeStyle = isVisible ? '#fff' : '#f59e0b';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 6, py + 6, tileSize - 12, tileSize - 12);
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(isVisible ? '★' : '?', px + tileSize / 2 - 4, py + tileSize / 2 + 4);
      ctx.restore();
    }

    // 5. Grade
    if (showGrid) {
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= scenario.gridWidth; x++) {
        ctx.beginPath();
        ctx.moveTo(x * tileSize + 0.5, 0);
        ctx.lineTo(x * tileSize + 0.5, height);
        ctx.stroke();
      }
      for (let y = 0; y <= scenario.gridHeight; y++) {
        ctx.beginPath();
        ctx.moveTo(0, y * tileSize + 0.5);
        ctx.lineTo(width, y * tileSize + 0.5);
        ctx.stroke();
      }
    }

    // 6. Tokens (Personagens e NPCs)
    for (const token of tokens) {
      if (!token.visible) continue;
      const sprite = SPRITE_CATALOG.find((s) => s.id === token.spriteId) || SPRITE_CATALOG[0];
      const px = token.x * tileSize;
      const py = token.y * tileSize;

      if (token.isActiveTurn || selectedTokenId === token.id) {
        ctx.strokeStyle = token.isActiveTurn ? '#22c55e' : '#f59e0b';
        ctx.lineWidth = 3;
        ctx.strokeRect(px + 2, py + 2, tileSize - 4, tileSize - 4);
      }

      // Corpo pixel art estilizado
      ctx.fillStyle = sprite.primaryColor;
      ctx.fillRect(px + 7, py + 11, tileSize - 14, tileSize - 15);
      ctx.fillStyle = sprite.secondaryColor;
      ctx.fillRect(px + 10, py + 5, tileSize - 20, 9);
      ctx.fillStyle = sprite.accentColor;
      ctx.fillRect(px + 10, py + 15, tileSize - 20, 4);

      // Etiqueta com nome
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(px, py + tileSize - 11, tileSize, 11);
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(token.name.slice(0, 8), px + tileSize / 2, py + tileSize - 2);
      ctx.textAlign = 'left';
    }

    // 7. Atmosfera dinâmica
    const activeAtmosphere = atmosphere ?? scenario.layers.atmosphere ?? 'default';
    if (activeAtmosphere === 'night') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
      ctx.fillRect(0, 0, width, height);
    } else if (activeAtmosphere === 'fog') {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
      ctx.fillRect(0, 0, width, height);
    } else if (activeAtmosphere === 'tension') {
      ctx.fillStyle = 'rgba(127, 29, 29, 0.25)';
      ctx.fillRect(0, 0, width, height);
    }
  }, [scenario, bgImage, tokens, elementVisibility, atmosphere, showHiddenForMaster, showGrid, selectedTokenId, tileSize]);

  function resolveCell(e: React.MouseEvent<HTMLCanvasElement>): { x: number; y: number } | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = Math.floor(((e.clientX - rect.left) * scaleX) / tileSize);
    const y = Math.floor(((e.clientY - rect.top) * scaleY) / tileSize);
    if (x < 0 || y < 0 || x >= scenario.gridWidth || y >= scenario.gridHeight) return null;
    return { x, y };
  }

  return (
    <div className="overflow-auto rounded-xl border border-stone-800 bg-stone-950 p-3">
      <canvas
        ref={canvasRef}
        className="pixel-canvas mx-auto block max-w-full cursor-crosshair rounded-lg shadow-inner"
        onMouseDown={(e) => {
          draggingRef.current = true;
          const cell = resolveCell(e);
          if (cell) onCellClick?.(cell.x, cell.y);
        }}
        onMouseMove={(e) => {
          if (!draggingRef.current) return;
          const cell = resolveCell(e);
          if (cell) onCellDrag?.(cell.x, cell.y);
        }}
        onMouseUp={() => {
          draggingRef.current = false;
        }}
        onMouseLeave={() => {
          draggingRef.current = false;
        }}
      />
    </div>
  );
}
