import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../utils/api';
import type { RunConfig } from '../types';

/* ── List all runs ───────────────────────────────────────── */
export function useRuns() {
  return useQuery({
    queryKey: ['runs'],
    queryFn: api.getRuns,
    refetchInterval: 5000, // poll while paper trades may be running
    staleTime: 5000,
  });
}

/* ── Single run detail ───────────────────────────────────── */
export function useRun(id: string) {
  return useQuery({
    queryKey: ['run', id],
    queryFn: () => api.getRun(id),
    enabled: !!id,
    refetchInterval: (query) =>
      query.state.data?.status === 'running' ? 5000 : false,
    staleTime: 5000,
    refetchOnWindowFocus: false, // Prevents spamming on tab switch
  });
}

/* ── Equity curve ────────────────────────────────────────── */
export function useEquity(id: string) {
  return useQuery({
    queryKey: ['equity', id],
    queryFn: () => api.getEquity(id),
    enabled: !!id,
  });
}

/* ── OHLCV Candle Data ───────────────────────────────────── */
export function useOhlcv(id: string) {
  return useQuery({
    queryKey: ['ohlcv', id],
    queryFn: () => api.getOhlcv(id),
    enabled: !!id,
  });
}

/* ── Trade log (paginated) ───────────────────────────────── */
export function useTrades(
  id: string,
  page: number,
  perPage = 25,
  sortBy = 'trade_num',
  sortDir: 'asc' | 'desc' = 'asc'
) {
  return useQuery({
    queryKey: ['trades', id, page, perPage, sortBy, sortDir],
    queryFn: () => api.getTrades(id, page, perPage, sortBy, sortDir),
    enabled: !!id,
  });
}

/* ── Signal stats ────────────────────────────────────────── */
export function useSignalStats(id: string) {
  return useQuery({
    queryKey: ['signals', id],
    queryFn: () => api.getSignalStats(id),
    enabled: !!id,
  });
}

/* ── Monthly returns ─────────────────────────────────────── */
export function useMonthlyReturns(id: string) {
  return useQuery({
    queryKey: ['monthly', id],
    queryFn: () => api.getMonthlyReturns(id),
    enabled: !!id,
  });
}

/* ── Start backtest ──────────────────────────────────────── */
export function useStartBacktest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (config: RunConfig) => api.startBacktest(config),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['runs'] }),
  });
}

/* ── Start paper trade ───────────────────────────────────── */
export function useStartPaperTrade() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (config: RunConfig) => api.startPaperTrade(config),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['runs'] }),
  });
}

/* ── Delete run ──────────────────────────────────────────── */
export function useDeleteRun() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteRun(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['runs'] }),
  });
}

/* ── Symbols ─────────────────────────────────────────────── */
export function useSymbols(market: string) {
  return useQuery({
    queryKey: ['symbols', market],
    queryFn: () => api.getSymbols(market),
  });
}
