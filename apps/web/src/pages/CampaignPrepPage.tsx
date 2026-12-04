import { useEffect, useState } from 'react';
import {
  SPRITE_CATALOG,
  type CampaignDetail,
  type Character,
  type Scenario2D,
  type ScenarioMode
} from '@rpg-game/shared';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookMarked,
  CheckCircle2,
  Circle,
  Edit3,
  Lock,
  Map as MapIcon,
  Play,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Users,
  AlertTriangle
} from 'lucide-react';
import { masterApi } from '../api/client';
import { ScenarioEditorCanvas } from '../components/ScenarioEditorCanvas';
import { clearDraft, loadDraft, saveDraft } from '../utils/draftStorage';

interface CampaignPrepPageProps {
  campaignId: string;
  onBack: () => void;
  onEnterLiveSession: (sessionId: string, campaignId: string) => void;
}

type PrepTab = 'milestones' | 'scenarios' | 'memory' | 'characters';

export function CampaignPrepPage({ campaignId, onBack, onEnterLiveSession }: CampaignPrepPageProps) {
  const [campaign, setCampaign] = useState<CampaignDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<PrepTab>('milestones');
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Marcos
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newMilestoneDesc, setNewMilestoneDesc] = useState('');

  // Bíblia da Campanha
  const [loreSummary, setLoreSummary] = useState('');
  const [privateNotes, setPrivateNotes] = useState('');
  const [savingMemory, setSavingMemory] = useState(false);

  // Cenários
  const [editingScenario, setEditingScenario] = useState<Scenario2D | null | undefined>(undefined);
  const [newScenarioMode, setNewScenarioMode] = useState<ScenarioMode>('tilemap');

  // Personagens
  const [charFormOpen, setCharFormOpen] = useState(false);
  const [editingChar, setEditingChar] = useState<Character | null>(null);
  const [charName, setCharName] = useState('');
  const [charArchetype, setCharArchetype] = useState('Aventureiro');
  const [charSpriteId, setCharSpriteId] = useState('hero-knight');
  const [charHp, setCharHp] = useState(20);
  const [charNotes, setCharNotes] = useState('');

  // Snapshot / Sessão
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [startingSession, setStartingSession] = useState(false);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  async function loadCampaign() {
    setLoading(true);
    setError(null);
    try {
      const { campaign: data } = await masterApi.getCampaign(campaignId);
      setCampaign(data);
      const draftMem = loadDraft<{ loreSummary: string; privateNotes: string }>(`memory:${campaignId}`);
      setLoreSummary(draftMem ? draftMem.value.loreSummary : data.memory.loreSummary);
      setPrivateNotes(draftMem ? draftMem.value.privateNotes : data.memory.privateNotes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar campanha.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadCampaign();
  }, [campaignId]);

  async function handleSaveProgress() {
    if (!campaign) return;
    setSavingSnapshot(true);
    setError(null);
    try {
      const res = await masterApi.saveSnapshot(campaign.id, {
        currentScenarioId: campaign.currentScenarioId
      });
      clearDraft(`snapshot:${campaign.id}`);
      showToast(`Progresso salvo em ${new Date(res.savedAt).toLocaleTimeString('pt-BR')}.`);
      await loadCampaign();
    } catch (err) {
      saveDraft(`snapshot:${campaign.id}`, { currentScenarioId: campaign.currentScenarioId });
      setError(
        err instanceof Error
          ? `${err.message} Um rascunho de segurança foi guardado localmente.`
          : 'Erro ao salvar progresso.'
      );
    } finally {
      setSavingSnapshot(false);
    }
  }

  async function handleStartSession() {
    if (!campaign) return;
    setStartingSession(true);
    setError(null);
    try {
      const { session } = await masterApi.startSession(campaign.id);
      onEnterLiveSession(session.id, campaign.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível iniciar a sessão ao vivo.');
    } finally {
      setStartingSession(false);
    }
  }

  async function handleAddMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (!campaign || newMilestoneTitle.trim().length < 2) return;
    try {
      await masterApi.createMilestone(campaign.id, {
        title: newMilestoneTitle.trim(),
        description: newMilestoneDesc.trim()
      });
      setNewMilestoneTitle('');
      setNewMilestoneDesc('');
      await loadCampaign();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar marco.');
    }
  }

  async function handleToggleMilestone(milestoneId: string, isCompleted: boolean) {
    if (!campaign) return;
    try {
      await masterApi.updateMilestone(campaign.id, milestoneId, { isCompleted: !isCompleted });
      await loadCampaign();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar marco.');
    }
  }

  async function handleMoveMilestone(index: number, dir: -1 | 1) {
    if (!campaign) return;
    const list = [...campaign.milestones];
    const target = index + dir;
    if (target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target], list[index]];
    try {
      await masterApi.reorderMilestones(
        campaign.id,
        list.map((m) => m.id)
      );
      await loadCampaign();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao reordenar marcos.');
    }
  }

  async function handleDeleteMilestone(milestoneId: string) {
    if (!campaign) return;
    try {
      await masterApi.deleteMilestone(campaign.id, milestoneId);
      await loadCampaign();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao excluir marco.');
    }
  }

  async function handleSaveMemory() {
    if (!campaign) return;
    setSavingMemory(true);
    setError(null);
    try {
      await masterApi.updateMemory(campaign.id, { loreSummary, privateNotes });
      clearDraft(`memory:${campaign.id}`);
      showToast('Bíblia da Campanha salva com sucesso.');
      await loadCampaign();
    } catch (err) {
      saveDraft(`memory:${campaign.id}`, { loreSummary, privateNotes });
      setError(err instanceof Error ? err.message : 'Falha ao salvar memória; rascunho guardado localmente.');
    } finally {
      setSavingMemory(false);
    }
  }

  function openCharacterModal(char: Character | null) {
    setEditingChar(char);
    setCharName(char?.name || '');
    setCharArchetype(char?.archetype || 'Aventureiro');
    setCharSpriteId(char?.spriteId || 'hero-knight');
    setCharHp(char?.attributes.hp ?? 20);
    setCharNotes(char?.notes || '');
    setCharFormOpen(true);
  }

  async function handleSaveCharacter(e: React.FormEvent) {
    e.preventDefault();
    if (!campaign || charName.trim().length < 2) return;
    try {
      const payload = {
        name: charName.trim(),
        archetype: charArchetype.trim() || 'Aventureiro',
        spriteId: charSpriteId,
        attributes: {
          ...(editingChar?.attributes || { strength: 10, agility: 10, intelligence: 10, charisma: 10 }),
          hp: charHp,
          maxHp: Math.max(charHp, editingChar?.attributes.maxHp ?? charHp)
        },
        notes: charNotes.trim()
      };
      if (editingChar) {
        await masterApi.updateCharacter(campaign.id, editingChar.id, payload);
      } else {
        await masterApi.createCharacter(campaign.id, payload);
      }
      setCharFormOpen(false);
      showToast(editingChar ? 'Personagem atualizado.' : 'Personagem adicionado à campanha.');
      await loadCampaign();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar personagem.');
    }
  }

  if (loading || !campaign) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-12 text-center text-stone-400">
        {error ? (
          <div className="space-y-3">
            <p className="text-red-300">{error}</p>
            <button onClick={onBack} className="rounded-xl bg-stone-800 px-4 py-2 text-sm text-stone-100 cursor-pointer">
              Voltar para campanhas
            </button>
          </div>
        ) : (
          'Carregando campanha...'
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-stone-800 pb-5">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-stone-400 hover:text-amber-300 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para Minhas Campanhas
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-stone-100">{campaign.title}</h1>
            <span className="rounded-md bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-300">
              {campaign.theme}
            </span>
          </div>
          <p className="mt-1 text-xs text-stone-400">
            Último salvamento: {new Date(campaign.updatedAt).toLocaleString('pt-BR')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={savingSnapshot}
            onClick={() => void handleSaveProgress()}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-700 bg-stone-800 px-4 py-2.5 text-sm font-semibold text-stone-100 hover:bg-stone-700 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-4 w-4 text-emerald-400" />
            {savingSnapshot ? 'Salvando...' : 'Salvar Progresso'}
          </button>
          <button
            type="button"
            disabled={startingSession}
            onClick={() => void handleStartSession()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-stone-950 shadow-lg shadow-emerald-950/40 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
          >
            <Play className="h-4 w-4" />
            {campaign.activeSession ? 'Retomar Sessão Ao Vivo' : startingSession ? 'Abrindo sala...' : 'Iniciar Sessão Ao Vivo'}
          </button>
        </div>
      </header>

      {toast && (
        <div className="mb-5 rounded-xl border border-emerald-700 bg-emerald-950/60 px-4 py-3 text-sm text-emerald-200">
          {toast}
        </div>
      )}

      {error && (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-red-800 bg-red-950/60 px-4 py-3 text-sm text-red-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadCampaign()}
            className="rounded-lg bg-red-900 px-3 py-1 text-xs font-semibold text-white cursor-pointer"
          >
            Recarregar
          </button>
        </div>
      )}

      {/* Navegação por abas simples */}
      <nav className="mb-6 flex flex-wrap gap-2">
        {(
          [
            { id: 'milestones', label: `Marcos da História (${campaign.milestones.length})`, icon: CheckCircle2 },
            { id: 'scenarios', label: `Cenários 2D (${campaign.scenarios.length})`, icon: MapIcon },
            { id: 'memory', label: 'Bíblia da Campanha', icon: BookMarked },
            { id: 'characters', label: `Personagens (${campaign.characters.length})`, icon: Users }
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setEditingScenario(undefined);
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
                tab === item.id
                  ? 'bg-amber-500 text-stone-950'
                  : 'bg-stone-900 text-stone-300 hover:bg-stone-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* ABA 1: Marcos Obrigatórios */}
      {tab === 'milestones' && (
        <div className="space-y-5">
          <form onSubmit={(e) => void handleAddMilestone(e)} className="rounded-2xl border border-stone-800 bg-stone-900/70 p-4">
            <h2 className="text-sm font-semibold text-stone-200">Adicionar Marco Obrigatório da História</h2>
            <p className="mb-3 text-xs text-stone-400">
              Etapas cruciais que mantêm a coesão narrativa e evitam que a campanha quebre.
            </p>
            <div className="grid gap-3 md:grid-cols-3">
              <input
                type="text"
                value={newMilestoneTitle}
                onChange={(e) => setNewMilestoneTitle(e.target.value)}
                placeholder="Título do marco (ex.: Encontrar a chave)"
                className="rounded-xl border border-stone-700 bg-stone-950 px-3.5 py-2 text-sm text-stone-100"
              />
              <input
                type="text"
                value={newMilestoneDesc}
                onChange={(e) => setNewMilestoneDesc(e.target.value)}
                placeholder="Descrição ou condição (opcional)"
                className="rounded-xl border border-stone-700 bg-stone-950 px-3.5 py-2 text-sm text-stone-100"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-amber-400 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Adicionar Marco
              </button>
            </div>
          </form>

          {campaign.milestones.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-800 p-10 text-center text-sm text-stone-400">
              Nenhum marco cadastrado ainda. Adicione o primeiro ponto-chave da sua aventura acima.
            </div>
          ) : (
            <div className="space-y-2.5">
              {campaign.milestones.map((m, idx) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-800 bg-stone-900/80 px-4 py-3.5"
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => void handleToggleMilestone(m.id, m.isCompleted)}
                      className="mt-0.5 text-emerald-400 hover:scale-105 cursor-pointer"
                      title={m.isCompleted ? 'Marcar como pendente' : 'Marcar como concluído'}
                    >
                      {m.isCompleted ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5 text-stone-500" />}
                    </button>
                    <div>
                      <p className={`text-sm font-semibold ${m.isCompleted ? 'text-stone-400 line-through' : 'text-stone-100'}`}>
                        {idx + 1}. {m.title}
                      </p>
                      {m.description && <p className="text-xs text-stone-400">{m.description}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void handleMoveMilestone(idx, -1)}
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 disabled:opacity-30 cursor-pointer"
                      title="Mover para cima"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === campaign.milestones.length - 1}
                      onClick={() => void handleMoveMilestone(idx, 1)}
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 disabled:opacity-30 cursor-pointer"
                      title="Mover para baixo"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteMilestone(m.id)}
                      className="rounded-lg p-1.5 text-red-400 hover:bg-red-950/60 cursor-pointer"
                      title="Remover marco"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ABA 2: Cenários 2D Híbridos */}
      {tab === 'scenarios' && (
        <div>
          {editingScenario !== undefined ? (
            <ScenarioEditorCanvas
              campaignId={campaign.id}
              initialScenario={editingScenario}
              initialMode={newScenarioMode}
              onSaved={() => {
                setEditingScenario(undefined);
                showToast('Cenário 2D salvo com sucesso.');
                void loadCampaign();
              }}
              onCancel={() => setEditingScenario(undefined)}
            />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setNewScenarioMode('tilemap');
                    setEditingScenario(null);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-stone-950 hover:bg-amber-400 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Novo Cenário (Grade Pixel Art)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewScenarioMode('image_grid');
                    setEditingScenario(null);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-sky-700 bg-sky-950/50 px-4 py-2.5 text-sm font-semibold text-sky-200 hover:bg-sky-900/50 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Novo Cenário (Imagem Personalizada)
                </button>
              </div>

              {campaign.scenarios.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-800 p-10 text-center text-sm text-stone-400">
                  Nenhum cenário 2D criado ainda. Monte um mapa em grade pixel art ou suba uma imagem de fundo personalizada.
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {campaign.scenarios.map((sc) => (
                    <div key={sc.id} className="rounded-2xl border border-stone-800 bg-stone-900/80 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="rounded bg-stone-800 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                            {sc.mode === 'tilemap' ? `Grade (${sc.tilesetTheme})` : 'Imagem + Grade'}
                          </span>
                          <h3 className="mt-2 font-bold text-stone-100">{sc.name}</h3>
                          <p className="text-xs text-stone-400">
                            {sc.gridWidth}×{sc.gridHeight} tiles • {sc.layers.dynamicElements.length} elementos reveláveis
                          </p>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-end gap-2 border-t border-stone-800 pt-3">
                        <button
                          type="button"
                          onClick={() => setEditingScenario(sc)}
                          className="inline-flex items-center gap-1 rounded-lg bg-stone-800 px-3 py-1.5 text-xs font-semibold text-stone-100 hover:bg-stone-700 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await masterApi.deleteScenario(campaign.id, sc.id);
                            void loadCampaign();
                          }}
                          className="rounded-lg p-1.5 text-red-400 hover:bg-red-950/60 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ABA 3: Bíblia da Campanha (Memória Narrativa + Notas Privadas) */}
      {tab === 'memory' && (
        <div className="space-y-5 rounded-2xl border border-stone-800 bg-stone-900/80 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-stone-100">Bíblia da Campanha & Notas Privadas</h2>
              <p className="text-xs text-stone-400">
                Este resumo alimentará automaticamente o Assistente de IA (Feature 002) mantendo a coerência da história.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-950/70 px-3 py-1 text-xs font-medium text-purple-300 ring-1 ring-purple-700/50">
              <Sparkles className="h-3.5 w-3.5" />
              Contrato pronto para IA (Feature 002)
            </span>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-stone-200">
                Resumo de Lore e Eventos Passados
              </label>
              <textarea
                rows={9}
                value={loreSummary}
                onChange={(e) => setLoreSummary(e.target.value)}
                placeholder="Descreva o mundo, facções, acontecimentos anteriores e combinados importantes..."
                className="w-full rounded-xl border border-stone-700 bg-stone-950 p-3.5 text-sm text-stone-100 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-amber-300">
                <Lock className="h-4 w-4" />
                Notas Secretas do Mestre (nunca visível na mesa)
              </label>
              <textarea
                rows={9}
                value={privateNotes}
                onChange={(e) => setPrivateNotes(e.target.value)}
                placeholder="Segredos de NPCs, reviravoltas, armadilhas e ramificações ocultas..."
                className="w-full rounded-xl border border-amber-900/50 bg-stone-950 p-3.5 text-sm text-stone-100 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingMemory}
              onClick={() => void handleSaveMemory()}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-stone-950 hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              {savingMemory ? 'Salvando...' : 'Salvar Bíblia da Campanha'}
            </button>
          </div>
        </div>
      )}

      {/* ABA 4: Personagens */}
      {tab === 'characters' && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => openCharacterModal(null)}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-stone-950 hover:bg-amber-400 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Adicionar Personagem
          </button>

          {campaign.characters.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-800 p-10 text-center text-sm text-stone-400">
              Nenhum personagem vinculado à campanha ainda.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {campaign.characters.map((ch) => {
                const sprite = SPRITE_CATALOG.find((s) => s.id === ch.spriteId) || SPRITE_CATALOG[0];
                return (
                  <div key={ch.id} className="rounded-2xl border border-stone-800 bg-stone-900/80 p-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-lg font-bold text-white"
                        style={{ backgroundColor: sprite.primaryColor }}
                      >
                        {sprite.icon}
                      </div>
                      <div>
                        <h3 className="font-bold text-stone-100">{ch.name}</h3>
                        <p className="text-xs text-stone-400">{ch.archetype}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs text-stone-300">
                      <span className="rounded bg-stone-950 px-2 py-1 text-emerald-400">
                        HP {ch.attributes.hp}/{ch.attributes.maxHp}
                      </span>
                      <span className="rounded bg-stone-950 px-2 py-1">FOR {ch.attributes.strength}</span>
                      <span className="rounded bg-stone-950 px-2 py-1">AGI {ch.attributes.agility}</span>
                      <span className="rounded bg-stone-950 px-2 py-1">INT {ch.attributes.intelligence}</span>
                    </div>
                    {ch.notes && <p className="mt-2 text-xs text-stone-400">{ch.notes}</p>}
                    <div className="mt-4 flex justify-end gap-2 border-t border-stone-800 pt-3">
                      <button
                        type="button"
                        onClick={() => openCharacterModal(ch)}
                        className="inline-flex items-center gap-1 rounded-lg bg-stone-800 px-3 py-1.5 text-xs font-semibold text-stone-100 hover:bg-stone-700 cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Ajustar
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await masterApi.deleteCharacter(campaign.id, ch.id);
                          void loadCampaign();
                        }}
                        className="rounded-lg p-1.5 text-red-400 hover:bg-red-950/60 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal de Personagem */}
      {charFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={(e) => void handleSaveCharacter(e)}
            className="w-full max-w-md space-y-4 rounded-2xl border border-stone-700 bg-stone-900 p-6"
          >
            <h3 className="text-lg font-bold text-stone-100">
              {editingChar ? `Ajustar ${editingChar.name}` : 'Novo Personagem'}
            </h3>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-300">Nome *</label>
              <input
                type="text"
                required
                minLength={2}
                value={charName}
                onChange={(e) => setCharName(e.target.value)}
                className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-300">Arquétipo</label>
                <input
                  type="text"
                  value={charArchetype}
                  onChange={(e) => setCharArchetype(e.target.value)}
                  className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-300">Vida (HP)</label>
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={charHp}
                  onChange={(e) => setCharHp(Number(e.target.value))}
                  className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-300">Sprite Pixel Art</label>
              <div className="grid grid-cols-5 gap-2">
                {SPRITE_CATALOG.filter((s) => s.role === 'character').map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setCharSpriteId(sp.id)}
                    className={`flex flex-col items-center rounded-xl border p-2 text-xs cursor-pointer ${
                      charSpriteId === sp.id ? 'border-amber-400 bg-stone-800' : 'border-stone-800 bg-stone-950'
                    }`}
                  >
                    <span
                      className="mb-1 flex h-8 w-8 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: sp.primaryColor }}
                    >
                      {sp.icon}
                    </span>
                    <span className="text-[10px] text-stone-300">{sp.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-300">Traço narrativo</label>
              <input
                type="text"
                value={charNotes}
                onChange={(e) => setCharNotes(e.target.value)}
                placeholder="Ex.: Curioso e protetor do grupo"
                className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCharFormOpen(false)}
                className="rounded-xl px-4 py-2 text-sm text-stone-300 hover:bg-stone-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-stone-950 hover:bg-emerald-400 cursor-pointer"
              >
                Salvar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
