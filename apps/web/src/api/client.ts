import type {
  Campaign,
  CampaignContextPayload,
  CampaignDetail,
  CampaignMemory,
  Character,
  Scenario2D,
  StoryMilestone
} from '@rpg-game/shared';

const DEFAULT_TIMEOUT_MS = 5000;

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: Array<{ field?: string; message: string }>
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(url: string, options: RequestInit = {}, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const isFormData = options.body instanceof FormData;
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...(options.headers || {})
      }
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new ApiError(
        res.status,
        data?.error?.code || 'REQUEST_FAILED',
        data?.error?.message || `Erro inesperado (${res.status}).`,
        data?.error?.details
      );
    }
    return data as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(408, 'TIMEOUT', 'A solicitação excedeu 5 segundos. Seus dados foram preservados localmente.');
    }
    throw new ApiError(0, 'NETWORK_ERROR', 'Sem conexão com o servidor local. Tente novamente.');
  } finally {
    clearTimeout(timer);
  }
}

export const masterApi = {
  listCampaigns: (status: 'active' | 'archived' = 'active') =>
    request<{ campaigns: Campaign[] }>(`/api/campaigns?status=${status}`),

  createCampaign: (payload: { title: string; theme: string; summary?: string; basicRules?: string }) =>
    request<{ campaign: CampaignDetail }>('/api/campaigns', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  getCampaign: (campaignId: string) =>
    request<{ campaign: CampaignDetail }>(`/api/campaigns/${campaignId}`),

  updateCampaign: (
    campaignId: string,
    payload: Partial<{ title: string; theme: string; summary: string; basicRules: string; status: 'active' | 'archived'; currentScenarioId: string | null }>
  ) =>
    request<{ campaign: Campaign }>(`/api/campaigns/${campaignId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  saveSnapshot: (campaignId: string, payload: { currentScenarioId?: string | null; sessionNotes?: string } = {}) =>
    request<{ savedAt: string; campaignId: string }>(`/api/campaigns/${campaignId}/snapshot`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updateMemory: (campaignId: string, payload: { loreSummary: string; privateNotes: string }) =>
    request<{ memory: CampaignMemory }>(`/api/campaigns/${campaignId}/memory`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),

  getContext: (campaignId: string) =>
    request<CampaignContextPayload>(`/api/campaigns/${campaignId}/context`),

  createMilestone: (campaignId: string, payload: { title: string; description?: string }) =>
    request<{ milestone: StoryMilestone }>(`/api/campaigns/${campaignId}/milestones`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updateMilestone: (
    campaignId: string,
    milestoneId: string,
    payload: Partial<{ title: string; description: string; isCompleted: boolean }>
  ) =>
    request<{ milestone: StoryMilestone }>(`/api/campaigns/${campaignId}/milestones/${milestoneId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  reorderMilestones: (campaignId: string, orderedIds: string[]) =>
    request<{ milestones: StoryMilestone[] }>(`/api/campaigns/${campaignId}/milestones/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ orderedIds })
    }),

  deleteMilestone: (campaignId: string, milestoneId: string) =>
    request<{ deletedId: string }>(`/api/campaigns/${campaignId}/milestones/${milestoneId}`, {
      method: 'DELETE'
    }),

  createScenario: (campaignId: string, payload: Record<string, unknown>) =>
    request<{ scenario: Scenario2D }>(`/api/campaigns/${campaignId}/scenarios`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updateScenario: (campaignId: string, scenarioId: string, payload: Record<string, unknown>) =>
    request<{ scenario: Scenario2D }>(`/api/campaigns/${campaignId}/scenarios/${scenarioId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  deleteScenario: (campaignId: string, scenarioId: string) =>
    request<{ deletedId: string }>(`/api/campaigns/${campaignId}/scenarios/${scenarioId}`, {
      method: 'DELETE'
    }),

  uploadScenarioImage: (file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    return request<{ url: string; mimeType: string; sizeBytes: number }>(
      '/api/uploads/scenario-image',
      { method: 'POST', body: formData },
      15000
    );
  },

  createCharacter: (campaignId: string, payload: Record<string, unknown>) =>
    request<{ character: Character }>(`/api/campaigns/${campaignId}/characters`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updateCharacter: (campaignId: string, characterId: string, payload: Record<string, unknown>) =>
    request<{ character: Character }>(`/api/campaigns/${campaignId}/characters/${characterId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  deleteCharacter: (campaignId: string, characterId: string) =>
    request<{ deletedId: string }>(`/api/campaigns/${campaignId}/characters/${characterId}`, {
      method: 'DELETE'
    }),

  startSession: (campaignId: string) =>
    request<{
      session: {
        id: string;
        campaignId: string;
        roomCode: string;
        inviteUrl: string;
        controlMode: string;
        activeScenarioId: string | null;
        status: string;
      };
    }>(`/api/campaigns/${campaignId}/sessions`, { method: 'POST' }),

  closeSession: (sessionId: string) =>
    request<{ sessionId: string; status: string; savedAt: string }>(`/api/sessions/${sessionId}/close`, {
      method: 'POST'
    }),

  releaseParticipant: (sessionId: string, participantId: string) =>
    request<{ participantId: string; released: boolean }>(
      `/api/sessions/${sessionId}/participants/${participantId}/release`,
      { method: 'POST' }
    ),

  addTestParticipant: (sessionId: string, payload: { characterId: string; playerName: string }) =>
    request<{ participant: { id: string; playerToken: string; playerName: string } }>(
      `/api/sessions/${sessionId}/participants`,
      { method: 'POST', body: JSON.stringify(payload) }
    )
};
