/** Format a number as USD currency */
export const formatUsd = (v: number): string =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v);

/** Format as percentage with sign */
export const formatPct = (v: number, decimals = 2): string => {
  const sign = v > 0 ? '+' : '';
  return `${sign}${v.toFixed(decimals)}%`;
};

/** Format a number with commas */
export const formatNumber = (v: number, decimals = 2): string =>
  new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(v);

/** Format a BTC quantity */
export const formatBtc = (v: number): string => `${v.toFixed(6)} BTC`;

/** Format a timestamp string to readable date/time */
export const formatTimestamp = (ts: string): string => {
  const d = new Date(ts);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  });
};

/** Short date for heatmap cells */
export const formatShortDate = (ts: string): string => {
  const d = new Date(ts);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

/** Duration in human-readable form */
export const formatDuration = (minutes: number): string => {
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h < 24) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  const d = Math.floor(h / 24);
  const rh = h % 24;
  return rh > 0 ? `${d}d ${rh}h` : `${d}d`;
};

/** Clamp a value between min and max */
export const clamp = (v: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, v));

/** Color for PnL: green for positive, red for negative */
export const pnlColor = (v: number): string =>
  v > 0 ? 'var(--color-buy)' : v < 0 ? 'var(--color-sell)' : 'var(--color-hold)';

/** Signal color */
export const signalColor = (signal: string): string => {
  switch (signal) {
    case 'BUY': return 'var(--color-buy)';
    case 'SELL': return 'var(--color-sell)';
    default: return 'var(--color-hold)';
  }
};
