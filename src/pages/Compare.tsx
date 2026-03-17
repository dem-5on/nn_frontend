import { useState, useMemo } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Legend,
} from 'recharts';
import { useRuns, useEquity } from '../hooks/useRun';
import { formatUsd, formatPct, formatNumber } from '../utils/formatters';
import type { RunSummary, EquityPoint } from '../types';

const COLORS = ['#4f8ef7', '#a855f7', '#f59e0b', '#ec4899'];

export default function Compare() {
  const { data: runs } = useRuns();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const completedRuns = runs?.filter((r) => r.status === 'completed') ?? [];

  const toggleRun = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 4
          ? [...prev, id]
          : prev
    );
  };

  const selectedRuns = completedRuns.filter((r) => selectedIds.includes(r.id));

  // Check if runs share the same symbol
  const symbols = new Set(selectedRuns.map((r) => r.symbol));
  const compatible = symbols.size <= 1;

  const handleExportCsv = () => {
    if (!selectedRuns.length) return;
    const metrics = ['Total Return %', 'Sharpe Ratio', 'Max Drawdown %', 'Win Rate %', 'Profit Factor', 'Dir. Accuracy %', 'Alpha vs B&H %'];
    const header = ['Metric', ...selectedRuns.map((r) => r.model_name)].join(',');
    const rows = metrics.map((m, i) => {
      const values = selectedRuns.map((r) => {
        switch (i) {
          case 0: return r.total_return_pct ?? 0;
          case 1: return r.sharpe_ratio ?? 0;
          case 2: return r.max_drawdown_pct ?? 0;
          case 3: return r.win_rate_pct ?? 0;
          default: return 0;
        }
      });
      return [m, ...values].join(',');
    });
    const blob = new Blob([header + '\n' + rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'comparison.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const metricsRows = useMemo(() => {
    if (!selectedRuns.length) return [];
    const defs = [
      { label: 'Total Return %', key: 'total_return_pct' as keyof RunSummary, fmt: formatPct },
      { label: 'Sharpe Ratio', key: 'sharpe_ratio' as keyof RunSummary, fmt: (v: number) => formatNumber(v, 3) },
      { label: 'Max Drawdown %', key: 'max_drawdown_pct' as keyof RunSummary, fmt: (v: number) => `-${formatNumber(v, 2)}%` },
      { label: 'Win Rate %', key: 'win_rate_pct' as keyof RunSummary, fmt: (v: number) => formatPct(v, 1) },
      { label: 'Trades', key: 'n_trades' as keyof RunSummary, fmt: (v: number) => String(v) },
    ];
    return defs.map((d) => {
      const values = selectedRuns.map((r) => (r[d.key] as number) ?? 0);
      const best = d.key === 'max_drawdown_pct' ? Math.min(...values) : Math.max(...values);
      return { ...d, values, best };
    });
  }, [selectedRuns]);

  return (
    <div className="page-container">
      <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: 24 }}>Compare Models</h1>

      {/* Run Selector */}
      <div className="card" style={{ marginBottom: 20 }}>
        <h3 className="section-title">Select Runs (max 4)</h3>
        {!completedRuns.length ? (
          <div className="empty-state" style={{ padding: '24px 0' }}>
            <h3>No completed runs</h3>
            <p>Complete some backtests first to compare them here.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {completedRuns.map((r) => {
              const idx = selectedIds.indexOf(r.id);
              const isSelected = idx !== -1;
              return (
                <button
                  key={r.id}
                  className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => toggleRun(r.id)}
                  style={isSelected ? { background: COLORS[idx], borderColor: COLORS[idx] } : {}}
                >
                  {r.model_name}
                </button>
              );
            })}
          </div>
        )}

        {selectedRuns.length > 0 && !compatible && (
          <div style={{ marginTop: 12, padding: '8px 12px', background: 'var(--color-sell-bg)', borderRadius: 'var(--radius-sm)', fontSize: '0.8rem', color: 'var(--color-sell)' }}>
            ⚠ Selected runs use different symbols. Comparison may not be meaningful.
          </div>
        )}

        {selectedRuns.length > 0 && compatible && (
          <div style={{ marginTop: 12, padding: '8px 12px', background: 'var(--color-buy-bg)', borderRadius: 'var(--radius-sm)', fontSize: '0.8rem', color: 'var(--color-buy)' }}>
            ✓ All runs share {selectedRuns[0].symbol}
          </div>
        )}
      </div>

      {selectedRuns.length > 0 && (
        <>
          {/* Overlaid Equity Curves */}
          <div className="card" style={{ marginBottom: 20 }}>
            <h3 className="section-title">Equity Curves</h3>
            <div className="chart-container">
              <EquityOverlay runIds={selectedIds} runs={selectedRuns} />
            </div>
          </div>

          {/* Metrics Table */}
          <div className="card" style={{ marginBottom: 20, padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between' }}>
              <h3 className="section-title" style={{ marginBottom: 0 }}>Performance Metrics</h3>
              <button className="btn btn-outline btn-sm" onClick={handleExportCsv}>Export CSV</button>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Metric</th>
                    {selectedRuns.map((r, i) => (
                      <th key={r.id} style={{ color: COLORS[i] }}>{r.model_name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {metricsRows.map((row) => (
                    <tr key={row.label}>
                      <td style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        {row.label}
                      </td>
                      {row.values.map((v, i) => {
                        const isBest = v === row.best;
                        return (
                          <td
                            key={i}
                            style={{
                              fontWeight: isBest ? 700 : 400,
                              color: isBest ? 'var(--color-buy)' : 'var(--text-primary)',
                              background: isBest ? 'var(--color-buy-bg)' : undefined,
                            }}
                          >
                            {row.fmt(v)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* Sub-component: Overlaid equity curves for selected runs */
function EquityOverlay({ runIds, runs }: { runIds: string[]; runs: RunSummary[] }) {
  // We'll fetch equity for each selected run
  const eq0 = useEquity(runIds[0] ?? '');
  const eq1 = useEquity(runIds[1] ?? '');
  const eq2 = useEquity(runIds[2] ?? '');
  const eq3 = useEquity(runIds[3] ?? '');

  const allEquities = [eq0.data, eq1.data, eq2.data, eq3.data];

  // Merge into a single dataset keyed by timestamp
  const merged = useMemo(() => {
    const map = new Map<string, Record<string, number>>();
    runIds.forEach((id, i) => {
      const data = allEquities[i];
      if (!data) return;
      data.forEach((pt: EquityPoint) => {
        const existing = map.get(pt.timestamp) || { timestamp: new Date(pt.timestamp).getTime() };
        existing[`equity_${i}`] = pt.equity;
        existing['benchmark'] = pt.price;
        map.set(pt.timestamp, existing);
      });
    });
    return Array.from(map.values()).sort((a, b) => (a.timestamp as number) - (b.timestamp as number));
  }, [runIds, allEquities]);

  if (!merged.length) {
    return <div className="skeleton skeleton-chart" />;
  }

  return (
    <ResponsiveContainer>
      <LineChart data={merged}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis
          dataKey="timestamp"
          type="number"
          domain={['dataMin', 'dataMax']}
          stroke="var(--text-muted)"
          fontSize={11}
          tickFormatter={(v) => new Date(v).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
        />
        <YAxis
          stroke="var(--text-muted)"
          fontSize={11}
          tickFormatter={(v) => `$${(v / 1000).toFixed(1)}k`}
        />
        <Tooltip
          contentStyle={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 8, fontSize: '0.8rem' }}
          labelFormatter={(v) => new Date(v as number).toLocaleDateString()}
          formatter={(v: number, name: string) => {
            const idx = parseInt(name.split('_')[1]);
            const label = isNaN(idx) ? 'Buy & Hold' : runs[idx]?.model_name ?? name;
            return [formatUsd(v), label];
          }}
        />
        {runIds.map((_, i) => (
          <Line
            key={i}
            type="monotone"
            dataKey={`equity_${i}`}
            stroke={COLORS[i]}
            strokeWidth={2}
            dot={false}
            connectNulls
          />
        ))}
        <Line
          type="monotone"
          dataKey="benchmark"
          stroke="var(--color-benchmark)"
          strokeWidth={1}
          strokeDasharray="5 5"
          dot={false}
          connectNulls
        />
        <Legend
          formatter={(value: string) => {
            const idx = parseInt(value.split('_')[1]);
            return isNaN(idx) ? 'Buy & Hold' : runs[idx]?.model_name ?? value;
          }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
