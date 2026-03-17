import { create } from 'zustand';
import type { Theme, RunConfig } from '../types';

interface AppState {
  /* ── Theme ─────────────────────────────── */
  theme: Theme;
  toggleTheme: () => void;

  /* ── Sidebar ───────────────────────────── */
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;

  /* ── Active paper trade run id ──────────── */
  activePaperRunId: string | null;
  setActivePaperRunId: (id: string | null) => void;

  /* ── Saved config profiles ─────────────── */
  savedConfigs: Record<string, RunConfig>;
  saveConfig: (name: string, config: RunConfig) => void;
  deleteConfig: (name: string) => void;
}

const getInitialTheme = (): Theme => {
  if (typeof window === 'undefined') return 'dark';
  return (localStorage.getItem('btc-env-theme') as Theme) || 'dark';
};

const getSavedConfigs = (): Record<string, RunConfig> => {
  if (typeof window === 'undefined') return {};
  try {
    return JSON.parse(localStorage.getItem('btc-env-configs') || '{}');
  } catch {
    return {};
  }
};

export const useAppStore = create<AppState>((set, get) => ({
  theme: getInitialTheme(),
  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('btc-env-theme', next);
    document.documentElement.dataset.theme = next;
    set({ theme: next });
  },

  sidebarCollapsed: false,
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

  activePaperRunId: null,
  setActivePaperRunId: (id) => set({ activePaperRunId: id }),

  savedConfigs: getSavedConfigs(),
  saveConfig: (name, config) => {
    const updated = { ...get().savedConfigs, [name]: config };
    localStorage.setItem('btc-env-configs', JSON.stringify(updated));
    set({ savedConfigs: updated });
  },
  deleteConfig: (name) => {
    const { [name]: _, ...rest } = get().savedConfigs;
    localStorage.setItem('btc-env-configs', JSON.stringify(rest));
    set({ savedConfigs: rest });
  },
}));
