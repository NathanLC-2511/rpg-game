import { useState } from 'react';
import {
  createEmptyGroundGrid,
  DYNAMIC_ELEMENT_ICONS,
  TILESET_THEMES,
  type Scenario2D,
  type ScenarioMode,
  type TilesetTheme
} from '@rpg-game/shared';
import { Upload, Save, Trash2, Layers, Sparkles } from 'lucide-react';
import { masterApi, ApiError } from '../api/client';
import { PixelMapCanvas } from './PixelMapCanvas';

interface ScenarioEditorCanvasProps {
  campaignId: string;
  initialScenario?: Scenario2D | null;
  initialMode?: ScenarioMode;
  onSaved: (scenario: Scenario2D) => void;
  onCancel: () => void;
}

type BrushTool = 'tile' | 'obstacle' | 'spawn' | 'dynamic';

export function ScenarioEditorCanvas({
  campaignId,
  initialScenario,
  initialMode = 'tilemap',
  onSaved,
  onCancel
}: ScenarioEditorCanvasProps) {
  const [name, setName] = useState(initialScenario?.name || '');
  const [mode, setMode] = useState<ScenarioMode>(initialScenario?.mode || initialMode);
  const [gridWidth, setGridWidth] = useState(initialScenario?.gridWidth || 16);
  const [gridHeight, setGridHeight] = useState(initialScenario?.gridHeight || 12);
  const [tilesetTheme, setTilesetTheme] = useState<TilesetTheme>(
    initialScenario?.tilesetTheme || (initialMode === 'image_grid' ? 'custom' : 'tavern')
  );
  const [backgroundImageUrl, setBackgroundImageUrl] = useState<string | null>(
    initialScenario?.backgroundImageUrl || null
  );
  const [ground, setGround] = useState<number[][]>(
    initialScenario?.layers.ground?.length
      ? initialScenario.layers.ground
      : createEmptyGroundGrid(16, 12, 0)
  );
  const [obstacles, setObstacles] = useState(initialScenario?.layers.obstacles || []);
  const [dynamicElements, setDynamicElements] = useState(initialScenario?.layers.dynamicElements || []);
  const [spawnPoints, setSpawnPoints] = useState(
    initialScenario?.spawnPoints || [{ x: 1, y: 1, label: 'Entrada' }]
  );

  const [tool, setTool] = useState<BrushTool>(mode === 'image_grid' ? 'obstacle' : 'tile');
  const [selectedTileId, setSelectedTileId] = useState(1);
  const [newElementLabel, setNewElementLabel] = useState('Alçapão Secreto');
  const [newElementIcon, setNewElementIcon] = useState<string>('trapdoor');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewScenario: Scenario2D = {
    id: initialScenario?.id || 'draft',
    campaignId,
    name: name || 'Rascunho',
    mode,
    gridWidth,
    gridHeight,
    tilesetTheme,
    backgroundImageUrl,
    layers: {
      ground,
      obstacles,
      dynamicElements,
      atmosphere: initialScenario?.layers.atmosphere || 'default'
    },
    spawnPoints,
    createdAt: '',
    updatedAt: ''
  };

  function handleResize(nextW: number, nextH: number) {
    const w = Math.min(40, Math.max(6, nextW));
    const h = Math.min(30, Math.max(6, nextH));
    setGridWidth(w);
    setGridHeight(h);
    setGround((prev) =>
      Array.from({ length: h }, (_, y) =>
        Array.from({ length: w }, (_, x) => prev[y]?.[x] ?? 0)
      )
    );
    setObstacles((prev) => prev.filter((o) => o.x < w && o.y < h));
    setDynamicElements((prev) => prev.filter((el) => el.x < w && el.y < h));
    setSpawnPoints((prev) => prev.filter((sp) => sp.x < w && sp.y < h));
  }

  function applyTool(x: number, y: number, isDrag = false) {
    if (tool === 'tile' && mode === 'tilemap') {
      setGround((prev) =>
        prev.map((row, ry) => (ry === y ? row.map((cell, cx) => (cx === x ? selectedTileId : cell)) : row))
      );
      return;
    }

    if (tool === 'obstacle') {
      setObstacles((prev) => {
        const exists = prev.some((o) => o.x === x && o.y === y);
        if (exists) {
          return isDrag ? prev : prev.filter((o) => !(o.x === x && o.y === y));
        }
        return [...prev, { x, y, type: 'wall' }];
      });
      return;
    }

    if (tool === 'spawn' && !isDrag) {
      setSpawnPoints((prev) => {
        const exists = prev.some((sp) => sp.x === x && sp.y === y);
        if (exists) return prev.filter((sp) => !(sp.x === x && sp.y === y));
        return [...prev, { x, y, label: `Spawn ${prev.length + 1}` }];
      });
      return;
    }

    if (tool === 'dynamic' && !isDrag) {
      setDynamicElements((prev) => {
        const exists = prev.find((el) => el.x === x && el.y === y);
        if (exists) return prev.filter((el) => el.id !== exists.id);
        return [
          ...prev,
          {
            id: `el-${Date.now()}-${x}-${y}`,
            label: newElementLabel.trim() || 'Elemento Secreto',
            x,
            y,
            visible: false,
            icon: newElementIcon
          }
        ];
      });
    }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (file.size > 5 * 1024 * 1024) {
      setError('A imagem selecionada excede o limite de 5 MB.');
      return;
    }
    setUploading(true);
    try {
      const uploaded = await masterApi.uploadScenarioImage(file);
      setBackgroundImageUrl(uploaded.url);
      setMode('image_grid');
      setTilesetTheme('custom');
      setTool('obstacle');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Falha ao enviar imagem.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    setError(null);
    if (name.trim().length < 2) {
      setError('Informe um nome para o cenário (mínimo 2 caracteres).');
      return;
    }
    if (mode === 'image_grid' && !backgroundImageUrl) {
      setError('Envie uma imagem de fundo PNG, JPG ou WEBP antes de salvar.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        mode,
        gridWidth,
        gridHeight,
        tilesetTheme,
        backgroundImageUrl,
        layers: {
          ground,
          obstacles,
          dynamicElements,
          atmosphere: initialScenario?.layers.atmosphere || 'default'
        },
        spawnPoints: spawnPoints.length > 0 ? spawnPoints : [{ x: 1, y: 1, label: 'Entrada' }]
      };

      const res = initialScenario
        ? await masterApi.updateScenario(campaignId, initialScenario.id, payload)
        : await masterApi.createScenario(campaignId, payload);

      onSaved(res.scenario);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar cenário.');
    } finally {
      setSaving(false);
    }
  }

  const activeTileset = TILESET_THEMES[tilesetTheme] || TILESET_THEMES.tavern;

  return (
    <div className="space-y-5 rounded-2xl border border-stone-800 bg-stone-900/90 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-4">
        <div>
          <h3 className="text-lg font-bold text-stone-100">
            {initialScenario ? `Editar Cenário: ${initialScenario.name}` : 'Novo Cenário 2D Híbrido'}
          </h3>
          <p className="text-xs text-stone-400">
            Pinte blocos pixel art ou envie sua própria imagem de mapa marcando obstáculos e elementos reveláveis.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl px-4 py-2 text-sm text-stone-300 hover:bg-stone-800 cursor-pointer"
          >
            Voltar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-stone-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Salvando...' : 'Salvar Cenário'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-800 bg-red-950/70 px-4 py-3 text-sm text-red-200">{error}</div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-300">Nome do cenário *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Salão da Taverna"
            className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-stone-300">Formato do mapa</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('tilemap');
                if (tilesetTheme === 'custom') setTilesetTheme('tavern');
                setTool('tile');
              }}
              className={`rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer ${
                mode === 'tilemap'
                  ? 'bg-amber-500 text-stone-950'
                  : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              Grade Pixel Art
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('image_grid');
                setTilesetTheme('custom');
                setTool('obstacle');
              }}
              className={`rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer ${
                mode === 'image_grid'
                  ? 'bg-amber-500 text-stone-950'
                  : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              Imagem + Grade
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-300">Largura (tiles)</label>
            <input
              type="number"
              min={6}
              max={40}
              value={gridWidth}
              onChange={(e) => handleResize(Number(e.target.value), gridHeight)}
              className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-300">Altura (tiles)</label>
            <input
              type="number"
              min={6}
              max={30}
              value={gridHeight}
              onChange={(e) => handleResize(gridWidth, Number(e.target.value))}
              className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100"
            />
          </div>
        </div>
      </div>

      {mode === 'tilemap' ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-stone-950/70 p-3">
          <span className="text-xs font-semibold text-stone-400">Tileset:</span>
          {(['tavern', 'forest', 'dungeon'] as const).map((themeId) => (
            <button
              key={themeId}
              type="button"
              onClick={() => setTilesetTheme(themeId)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                tilesetTheme === themeId
                  ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/50'
                  : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              {TILESET_THEMES[themeId].label}
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-stone-700 bg-stone-950/70 p-4">
          <div className="text-xs text-stone-300">
            <p className="font-semibold text-stone-100">Imagem de fundo personalizada (PNG, JPG ou WEBP até 5 MB)</p>
            <p className="text-stone-400">
              {backgroundImageUrl ? `Imagem carregada: ${backgroundImageUrl}` : 'Nenhuma imagem enviada ainda.'}
            </p>
          </div>
          <label className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-stone-950 hover:bg-sky-400 cursor-pointer">
            <Upload className="h-4 w-4" />
            {uploading ? 'Enviando...' : 'Enviar Imagem'}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void handleImageUpload(e)} />
          </label>
        </div>
      )}

      {/* Barra de ferramentas de pintura */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-stone-950/70 p-3">
        <Layers className="h-4 w-4 text-amber-400" />
        {mode === 'tilemap' && (
          <button
            type="button"
            onClick={() => setTool('tile')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              tool === 'tile' ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-stone-300'
            }`}
          >
            Pintar Terreno
          </button>
        )}
        <button
          type="button"
          onClick={() => setTool('obstacle')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
            tool === 'obstacle' ? 'bg-red-500 text-white' : 'bg-stone-800 text-stone-300'
          }`}
        >
          Marcar Obstáculo
        </button>
        <button
          type="button"
          onClick={() => setTool('spawn')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
            tool === 'spawn' ? 'bg-sky-500 text-stone-950' : 'bg-stone-800 text-stone-300'
          }`}
        >
          Ponto de Entrada (Spawn)
        </button>
        <button
          type="button"
          onClick={() => setTool('dynamic')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
            tool === 'dynamic' ? 'bg-purple-500 text-white' : 'bg-stone-800 text-stone-300'
          }`}
        >
          Elemento Revelável
        </button>
      </div>

      {/* Paleta de tiles ou configuração de elemento revelável */}
      {tool === 'tile' && mode === 'tilemap' && (
        <div className="flex flex-wrap gap-2">
          {activeTileset.tiles.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTileId(t.id)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs cursor-pointer ${
                selectedTileId === t.id
                  ? 'border-amber-400 bg-stone-800 text-amber-200'
                  : 'border-stone-800 bg-stone-950 text-stone-300'
              }`}
            >
              <span className="h-4 w-4 rounded-sm border border-white/20" style={{ backgroundColor: t.color }} />
              {t.label}
              {t.solid && <span className="text-[10px] text-red-400">(bloqueia)</span>}
            </button>
          ))}
        </div>
      )}

      {tool === 'dynamic' && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-purple-800/40 bg-purple-950/20 p-3 text-xs">
          <Sparkles className="h-4 w-4 text-purple-400" />
          <input
            type="text"
            value={newElementLabel}
            onChange={(e) => setNewElementLabel(e.target.value)}
            placeholder="Nome do elemento (ex.: Alçapão Secreto)"
            className="rounded-lg border border-stone-700 bg-stone-950 px-3 py-1.5 text-stone-100"
          />
          <select
            value={newElementIcon}
            onChange={(e) => setNewElementIcon(e.target.value)}
            className="rounded-lg border border-stone-700 bg-stone-950 px-3 py-1.5 text-stone-100"
          >
            {DYNAMIC_ELEMENT_ICONS.map((icon) => (
              <option key={icon.id} value={icon.id}>
                {icon.label}
              </option>
            ))}
          </select>
          <span className="text-stone-400">Clique no mapa para adicionar ou remover (nasce oculto até você revelar na sessão).</span>
        </div>
      )}

      <PixelMapCanvas
        scenario={previewScenario}
        showHiddenForMaster
        showGrid
        onCellClick={(x, y) => applyTool(x, y, false)}
        onCellDrag={(x, y) => applyTool(x, y, true)}
      />

      {dynamicElements.length > 0 && (
        <div className="rounded-xl bg-stone-950/60 p-3">
          <p className="mb-2 text-xs font-semibold text-stone-300">Elementos reveláveis neste cenário:</p>
          <div className="flex flex-wrap gap-2">
            {dynamicElements.map((el) => (
              <span
                key={el.id}
                className="inline-flex items-center gap-2 rounded-lg border border-stone-800 bg-stone-900 px-2.5 py-1 text-xs text-stone-200"
              >
                {el.label} ({el.x},{el.y})
                <button
                  type="button"
                  onClick={() => setDynamicElements((prev) => prev.filter((item) => item.id !== el.id))}
                  className="text-red-400 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
