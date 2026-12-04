export function saveDraft<T>(key: string, value: T): void {
  try {
    localStorage.setItem(`rpg_draft:${key}`, JSON.stringify({ savedAt: new Date().toISOString(), value }));
  } catch {
    // Ignora quota cheia do navegador
  }
}

export function loadDraft<T>(key: string): { savedAt: string; value: T } | null {
  try {
    const raw = localStorage.getItem(`rpg_draft:${key}`);
    if (!raw) return null;
    return JSON.parse(raw) as { savedAt: string; value: T };
  } catch {
    return null;
  }
}

export function clearDraft(key: string): void {
  try {
    localStorage.removeItem(`rpg_draft:${key}`);
  } catch {
    // Ignora
  }
}
