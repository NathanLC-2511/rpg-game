import { useEffect, useState } from 'react';
import type { Campaign } from '@rpg-game/shared';
import {
  Archive,
  BookOpen,
  CheckCircle2,
  Compass,
  Map as MapIcon,
  Plus,
  RotateCcw,
  Sparkles,
  Users,
  AlertTriangle
} from 'lucide-react';
import { masterApi, ApiError } from '../api/client';
import { clearDraft, loadDraft, saveDraft } from '../utils/draftStorage';

interface CampaignsPageProps {
  onOpenCampaign: (campaignId: string) => void;
}

interface WizardDraft {
  title: string;
  theme: string;
  summary: string;
  basicRules: string;
  firstMilestone: string;
}

const EMPTY_DRAFT: WizardDraft = {
  title: '',
  theme: 'Fantasia Medieval',
  summary: '',
  basicRules: 'Use D20 para testes difíceis e conte ao Mestre o que seu personagem deseja fazer.',
  firstMilestone: ''
};

export function CampaignsPage({ onOpenCampaign }: CampaignsPageProps) {
  const [tab, setTab] = useState<'active' | 'archived'>('active');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Assistente guiado (máx. 3 campos por etapa)
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2>(1);
  const [form, setForm] = useState<WizardDraft>(EMPTY_DRAFT);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState<Campaign | null>(null);

  async function fetchCampaigns(status: 'active' | 'archived' = tab) {
    setLoading(true);
    setError(null);
    try {
      const data = await masterApi.listCampaigns(status);
      setCampaigns(data.campaigns);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar campanhas.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchCampaigns(tab);
  }, [tab]);

  function openWizard() {
    const recovered = loadDraft<WizardDraft>('new-campaign');
    setForm(recovered ? recovered.value : EMPTY_DRAFT);
    setWizardStep(1);
    setFieldError(null);
    setWizardOpen(true);
  }

  function nextStep() {
    if (form.title.trim().length < 3) {
      setFieldError('Informe um título com pelo menos 3 caracteres para continuar.');
      return;
    }
    if (form.theme.trim().length < 2) {
      setFieldError('Informe o tema narrativo da campanha (ex.: Fantasia Medieval).');
      return;
    }
    setFieldError(null);
    saveDraft('new-campaign', form);
    setWizardStep(2);
  }

  async function handleCreateCampaign() {
    setSaving(true);
    setFieldError(null);
    try {
      const { campaign } = await masterApi.createCampaign({
        title: form.title.trim(),
        theme: form.theme.trim(),
        summary: form.summary.trim(),
        basicRules: form.basicRules.trim()
      });

      if (form.firstMilestone.trim().length >= 2) {
        await masterApi.createMilestone(campaign.id, {
          title: form.firstMilestone.trim(),
          description: 'Marco inicial definido na criação da campanha.'
        });
      }

      clearDraft('new-campaign');
      setWizardOpen(false);
      onOpenCampaign(campaign.id);
    } catch (err) {
      saveDraft('new-campaign', form);
      setFieldError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível criar a campanha. Seu rascunho foi salvo localmente.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleArchive(campaign: Campaign) {
    try {
      const nextStatus = campaign.status === 'active' ? 'archived' : 'active';
      await masterApi.updateCampaign(campaign.id, { status: nextStatus });
      setConfirmArchive(null);
      await fetchCampaigns(tab);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar campanha.');
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-stone-800 pb-6">
        <div>
          <div className="flex items-center gap-2 text-amber-400">
            <Compass className="h-5 w-5" />
            <span className="text-xs font-semibold uppercase tracking-widest">Painel do Mestre • Modo Local</span>
          </div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-stone-100">Minhas Campanhas</h1>
          <p className="mt-1 text-sm text-stone-400">
            Organize múltiplas aventuras, cenários 2D em pixel art e sessões ao vivo com seus amigos.
          </p>
        </div>

        <button
          type="button"
          onClick={openWizard}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-semibold text-stone-950 shadow-lg shadow-amber-950/40 transition hover:bg-amber-400 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Nova Campanha
        </button>
      </header>

      <div className="mb-6 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('active')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition cursor-pointer ${
            tab === 'active'
              ? 'bg-stone-800 text-amber-300 ring-1 ring-amber-500/40'
              : 'text-stone-400 hover:bg-stone-900 hover:text-stone-200'
          }`}
        >
          Campanhas Ativas
        </button>
        <button
          type="button"
          onClick={() => setTab('archived')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition cursor-pointer ${
            tab === 'archived'
              ? 'bg-stone-800 text-amber-300 ring-1 ring-amber-500/40'
              : 'text-stone-400 hover:bg-stone-900 hover:text-stone-200'
          }`}
        >
          Arquivadas
        </button>
      </div>

      {error && (
        <div className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-red-800 bg-red-950/60 px-4 py-3 text-sm text-red-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchCampaigns(tab)}
            className="rounded-lg bg-red-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-2xl border border-stone-800 bg-stone-900/60" />
          ))}
        </div>
      ) : campaigns.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-700 bg-stone-900/40 px-6 py-16 text-center">
          <Sparkles className="mb-3 h-10 w-10 text-amber-400" />
          <h2 className="text-xl font-semibold text-stone-100">
            {tab === 'active' ? 'Nenhuma campanha ativa ainda' : 'Nenhuma campanha arquivada'}
          </h2>
          <p className="mt-2 max-w-md text-sm text-stone-400">
            {tab === 'active'
              ? 'Crie sua primeira campanha em 2 passos rápidos para começar a montar cenários 2D, marcos de história e conduzir sua mesa.'
              : 'Campanhas arquivadas aparecem aqui para consulta sem perder o histórico salvo.'}
          </p>
          {tab === 'active' && (
            <button
              type="button"
              onClick={openWizard}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-stone-950 hover:bg-amber-400 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Criar primeira campanha
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {campaigns.map((camp) => (
            <article
              key={camp.id}
              className="flex flex-col justify-between rounded-2xl border border-stone-800 bg-stone-900/80 p-5 transition hover:border-amber-500/40"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-md bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-300">
                    {camp.theme}
                  </span>
                  <button
                    type="button"
                    onClick={() => setConfirmArchive(camp)}
                    title={camp.status === 'active' ? 'Arquivar campanha' : 'Restaurar campanha'}
                    className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
                  >
                    {camp.status === 'active' ? <Archive className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
                  </button>
                </div>

                <h3 className="mt-3 text-lg font-bold text-stone-100">{camp.title}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-stone-400">
                  {camp.summary || 'Sem resumo inicial cadastrado.'}
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-stone-950/70 p-2.5 text-center text-xs text-stone-300">
                  <div>
                    <div className="flex items-center justify-center gap-1 font-semibold text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {camp.counts?.completedMilestones ?? 0}/{camp.counts?.milestones ?? 0}
                    </div>
                    <span className="text-[11px] text-stone-500">Marcos</span>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-1 font-semibold text-sky-400">
                      <MapIcon className="h-3.5 w-3.5" />
                      {camp.counts?.scenarios ?? 0}
                    </div>
                    <span className="text-[11px] text-stone-500">Cenários</span>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-1 font-semibold text-amber-400">
                      <Users className="h-3.5 w-3.5" />
                      {camp.counts?.characters ?? 0}
                    </div>
                    <span className="text-[11px] text-stone-500">Heróis</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-stone-800 pt-3">
                <span className="text-xs text-stone-500">
                  Salvo em {new Date(camp.updatedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenCampaign(camp.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-stone-800 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-stone-700 cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Abrir Campanha
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal Assistente Guiado de Nova Campanha (2 etapas, máx. 3 campos cada) */}
      {wizardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-stone-700 bg-stone-900 p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Etapa {wizardStep} de 2
                </span>
                <h2 className="text-xl font-bold text-stone-100">
                  {wizardStep === 1 ? 'Identidade da Campanha' : 'Regras Básicas e Primeiro Marco'}
                </h2>
              </div>
              <div className="flex gap-1.5">
                <span className={`h-2 w-8 rounded-full ${wizardStep >= 1 ? 'bg-amber-400' : 'bg-stone-700'}`} />
                <span className={`h-2 w-8 rounded-full ${wizardStep >= 2 ? 'bg-amber-400' : 'bg-stone-700'}`} />
              </div>
            </div>

            {fieldError && (
              <div className="mb-4 rounded-xl border border-red-800 bg-red-950/70 px-3.5 py-2.5 text-sm text-red-200">
                {fieldError}
              </div>
            )}

            {wizardStep === 1 ? (
              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-stone-200">
                    Título da campanha *
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Ex.: A Taverna Sombria"
                    className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3.5 py-2.5 text-sm text-stone-100 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-stone-200">
                    Tema narrativo *
                  </label>
                  <input
                    type="text"
                    value={form.theme}
                    onChange={(e) => setForm({ ...form, theme: e.target.value })}
                    placeholder="Ex.: Fantasia Medieval, Mistério Urbano, Cyberpunk"
                    className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3.5 py-2.5 text-sm text-stone-100 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-stone-200">
                    Resumo inicial (opcional)
                  </label>
                  <textarea
                    rows={3}
                    value={form.summary}
                    onChange={(e) => setForm({ ...form, summary: e.target.value })}
                    placeholder="Uma frase sobre o ponto de partida da aventura..."
                    className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3.5 py-2.5 text-sm text-stone-100 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-stone-200">
                    Regras básicas da mesa
                  </label>
                  <textarea
                    rows={3}
                    value={form.basicRules}
                    onChange={(e) => setForm({ ...form, basicRules: e.target.value })}
                    className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3.5 py-2.5 text-sm text-stone-100 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-stone-200">
                    Primeiro marco obrigatório da história (opcional)
                  </label>
                  <input
                    type="text"
                    value={form.firstMilestone}
                    onChange={(e) => setForm({ ...form, firstMilestone: e.target.value })}
                    placeholder="Ex.: Descobrir a pista escondida na taverna"
                    className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3.5 py-2.5 text-sm text-stone-100 focus:border-amber-400 focus:outline-none"
                  />
                  <p className="mt-1 text-xs text-stone-400">
                    Marcos ajudam a evitar que etapas cruciais sejam puladas durante a sessão.
                  </p>
                </div>
              </div>
            )}

            <div className="mt-6 flex items-center justify-between border-t border-stone-800 pt-4">
              <button
                type="button"
                onClick={() => (wizardStep === 2 ? setWizardStep(1) : setWizardOpen(false))}
                className="rounded-xl px-4 py-2 text-sm font-medium text-stone-300 hover:bg-stone-800 cursor-pointer"
              >
                {wizardStep === 2 ? 'Voltar' : 'Cancelar'}
              </button>

              {wizardStep === 1 ? (
                <button
                  type="button"
                  onClick={nextStep}
                  className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-stone-950 hover:bg-amber-400 cursor-pointer"
                >
                  Continuar
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleCreateCampaign()}
                  className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-stone-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Criando campanha...' : 'Criar Campanha'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmação explícita de arquivamento */}
      {confirmArchive && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-stone-700 bg-stone-900 p-6">
            <h3 className="text-lg font-bold text-stone-100">
              {confirmArchive.status === 'active' ? 'Arquivar campanha?' : 'Restaurar campanha?'}
            </h3>
            <p className="mt-2 text-sm text-stone-400">
              {confirmArchive.status === 'active'
                ? `"${confirmArchive.title}" sairá da lista ativa, mas todo o histórico, cenários e personagens continuarão salvos.`
                : `"${confirmArchive.title}" voltará para a lista de campanhas ativas.`}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmArchive(null)}
                className="rounded-xl px-4 py-2 text-sm text-stone-300 hover:bg-stone-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleToggleArchive(confirmArchive)}
                className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-amber-400 cursor-pointer"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
