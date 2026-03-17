/* ─── Signal enum ────────────────────────────────────────── */
export type Signal = 'BUY' | 'SELL' | 'HOLD';

/* ─── Run config (sent to backend) ───────────────────────── */
export interface RunConfig {
  mode: 'backtest' | 'paper';
  market: 'spot' | 'futures';
  symbol: string;
  interval: string;
  window: number;
  initial_balance: number;

  // backtest-only
  start_date?: string;
  end_date?: string;
  data_source?: 'bybit' | 'csv';
  fill_mode?: 'next_open' | 'current_close';

  // model
  model_id?: string;
  model_name: string;
  model_class?: string;

  // sizer
  sizer_type: 'fixed_fractional' | 'volatility_scaled' | 'custom';
  base_fraction: number;
  vol_scale?: boolean;

  // execution
  fee_rate: number;
  slippage_bps: number;
  slippage_mode: 'fixed' | 'volatility';
}

/* ─── Trade record ───────────────────────────────────────── */
export interface Trade {
  trade_num: number;
  side: 'long' | 'short';
  entry_time: string;
  exit_time: string;
  entry_price: number;
  exit_price: number;
  quantity: number;
  gross_pnl: number;
  fees: number;
  net_pnl: number;
  holding_candles: number;
}

/* ─── Eval report from backend ───────────────────────────── */
export interface EvalReport {
  total_return_pct: number;
  annualized_return_pct: number;
  sharpe_ratio: number;
  sortino_ratio: number;
  max_drawdown_pct: number;
  max_drawdown_duration: number;
  n_trades: number;
  win_rate_pct: number;
  avg_win_usdt: number;
  avg_loss_usdt: number;
  profit_factor: number;
  avg_holding_candles: number;
  directional_accuracy_pct: number;
  buy_hold_return_pct: number;
  alpha_pct: number;
}

/* ─── Run summary (from GET /runs) ───────────────────────── */
export interface RunSummary {
  id: string;
  model_name: string;
  mode: 'backtest' | 'paper';
  market: 'spot' | 'futures';
  symbol: string;
  interval: string;
  date_range: string;
  status: 'running' | 'completed' | 'failed';
  total_return_pct?: number;
  sharpe_ratio?: number;
  max_drawdown_pct?: number;
  win_rate_pct?: number;
  n_trades?: number;
  error_message?: string;
}

/* ─── Full run detail (from GET /runs/:id) ───────────────── */
export interface RunDetail {
  id: string;
  config: RunConfig;
  status: 'running' | 'completed' | 'failed';
  report?: EvalReport;
  error_message?: string;
}

/* ─── Equity point ───────────────────────────────────────── */
export interface EquityPoint {
  timestamp: string;
  equity: number;
  price: number;
  drawdown_pct?: number;
  signal?: Signal;
}

/* ─── Signal distribution ────────────────────────────────── */
export interface SignalStats {
  signal: Signal;
  count: number;
  pct: number;
  accuracy_pct: number;
}

/* ─── OHLCV Candle ───────────────────────────────────────── */
export interface Ohlcv {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

/* ─── Monthly return cell ────────────────────────────────── */
export interface MonthlyReturn {
  year: number;
  month: number;
  return_pct: number;
  n_trades: number;
  best_trade: number;
  worst_trade: number;
}

/* ─── WebSocket message types ────────────────────────────── */
export interface WsTick {
  type: 'tick';
  step: number;
  timestamp: string;
  signal: Signal;
  price: number;
  equity: number;
  position: {
    side: 'long' | 'short' | 'flat';
    entry_price?: number;
    unrealized_pnl?: number;
  } | null;
  candle?: Ohlcv;
}

export interface WsTrade {
  type: 'trade';
  trade: Trade;
}

export interface WsComplete {
  type: 'complete';
  report: EvalReport;
}

export interface WsError {
  type: 'error';
  message: string;
}

export type WsMessage = WsTick | WsTrade | WsComplete | WsError;

/* ─── Model test result ──────────────────────────────────── */
export interface ModelTestResult {
  signal?: Signal;
  latency_ms?: number;
  error?: string;
}

/* ─── Theme ──────────────────────────────────────────────── */
export type Theme = 'dark' | 'light';
