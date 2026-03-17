const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `API error: ${res.status}`);
  }
  return res.json();
}

/* ── Runs ───────────────────────────────────────────────── */
import type {
  RunSummary,
  RunDetail,
  RunConfig,
  Trade,
  EquityPoint,
  SignalStats,
  MonthlyReturn,
  ModelTestResult,
  Ohlcv,
} from '../types';

export const api = {
  /* runs */
  getRuns: () => request<RunSummary[]>('/runs'),

  getRun: (id: string) => request<RunDetail>(`/runs/${id}`),

  getTrades: (
    id: string,
    page = 1,
    perPage = 25,
    sortBy = 'trade_num',
    sortDir: 'asc' | 'desc' = 'asc'
  ) =>
    request<{ trades: Trade[]; total: number }>(
      `/runs/${id}/trades?page=${page}&per_page=${perPage}&sort_by=${sortBy}&sort_dir=${sortDir}`
    ),

  getEquity: (id: string) => request<EquityPoint[]>(`/runs/${id}/equity`),

  getOhlcv: (id: string) => request<Ohlcv[]>(`/runs/${id}/ohlcv`),

  getSignalStats: (id: string) => request<SignalStats[]>(`/runs/${id}/signals`),

  getMonthlyReturns: (id: string) => request<MonthlyReturn[]>(`/runs/${id}/monthly`),

  startBacktest: (config: RunConfig) =>
    request<{ run_id: string }>('/runs/backtest', {
      method: 'POST',
      body: JSON.stringify(config),
    }),

  startPaperTrade: (config: RunConfig) =>
    request<{ run_id: string }>('/runs/paper', {
      method: 'POST',
      body: JSON.stringify(config),
    }),

  deleteRun: (id: string) =>
    request<void>(`/runs/${id}`, { method: 'DELETE' }),

  /* models */
  uploadModel: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return fetch(`${API_BASE}/models/upload`, {
      method: 'POST',
      body: form,
    }).then(async (res) => {
      if (!res.ok) throw new Error('Upload failed');
      return res.json() as Promise<{ model_id: string; class_names: string[] }>;
    });
  },

  testModel: (modelId: string) =>
    request<ModelTestResult>('/models/test', {
      method: 'POST',
      body: JSON.stringify({ model_id: modelId }),
    }),

  /* symbols */
  getSymbols: (market: string) =>
    request<string[]>(`/symbols?market=${market}`),
};

/* ── WebSocket URL builder ──────────────────────────────── */
export function wsUrl(runId: string): string {
  const base = API_BASE.replace(/^http/, 'ws');
  return `${base}/ws/runs/${runId}`;
}
