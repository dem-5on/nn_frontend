import { Link, useNavigate } from 'react-router-dom';
import { useRuns } from '../hooks/useRun';
import { formatPct, formatNumber } from '../utils/formatters';

export default function Dashboard() {
  const { data: runs, isLoading } = useRuns();
  const navigate = useNavigate();

  const completedRuns = runs?.filter((r) => r.status === 'completed') ?? [];
  const bestSharpe = completedRuns.length
    ? Math.max(...completedRuns.map((r) => r.sharpe_ratio ?? 0))
    : 0;
  const bestReturn = completedRuns.length
    ? Math.max(...completedRuns.map((r) => r.total_return_pct ?? 0))
    : 0;
  const bestWinRate = completedRuns.length
    ? Math.max(...completedRuns.map((r) => r.win_rate_pct ?? 0))
    : 0;

  return (
    <div className="page-container">
      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="card kpi-card">
          <span className="kpi-label">Total Runs</span>
          <span className="kpi-value">{isLoading ? '—' : runs?.length ?? 0}</span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-label">Best Sharpe</span>
          <span className="kpi-value" style={{ color: 'var(--color-accent)' }}>
            {isLoading ? '—' : formatNumber(bestSharpe, 2)}
          </span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-label">Best Return</span>
          <span className="kpi-value" style={{ color: bestReturn >= 0 ? 'var(--color-buy)' : 'var(--color-sell)' }}>
            {isLoading ? '—' : formatPct(bestReturn)}
          </span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-label">Best Win Rate</span>
          <span className="kpi-value" style={{ color: 'var(--color-accent)' }}>
            {isLoading ? '—' : formatPct(bestWinRate, 1)}
          </span>
        </div>
      </div>

      {/* CTA Buttons */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
        <Link to="/config?mode=backtest" className="btn btn-primary btn-lg">
          <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-8.707l-3-3a1 1 0 00-1.414 1.414L10.586 9H7a1 1 0 100 2h3.586l-1.293 1.293a1 1 0 101.414 1.414l3-3a1 1 0 000-1.414z" clipRule="evenodd"/>
          </svg>
          New Backtest
        </Link>
        <Link to="/config?mode=paper" className="btn btn-outline-success btn-lg">
          <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd"/>
          </svg>
          New Paper Trade
        </Link>
      </div>

      {/* Runs Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
          <h2 className="section-title" style={{ marginBottom: 0 }}>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" style={{ color: 'var(--color-accent)' }}>
              <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z"/>
              <path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd"/>
            </svg>
            All Runs
          </h2>
        </div>

        {isLoading ? (
          <div style={{ padding: 20 }}>
            {[...Array(5)].map((_, i) => (
              <div key={i} className="skeleton skeleton-row" />
            ))}
          </div>
        ) : !runs?.length ? (
          <div className="empty-state">
            <svg viewBox="0 0 64 64" fill="currentColor" opacity="0.3">
              <rect x="8" y="40" width="8" height="16" rx="2"/>
              <rect x="20" y="28" width="8" height="28" rx="2"/>
              <rect x="32" y="20" width="8" height="36" rx="2"/>
              <rect x="44" y="12" width="8" height="44" rx="2"/>
            </svg>
            <h3>No runs yet</h3>
            <p>Start a backtest or paper trade to see results here.</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Mode</th>
                  <th>Market</th>
                  <th>Symbol</th>
                  <th>Date Range</th>
                  <th>Return %</th>
                  <th>Sharpe</th>
                  <th>Max DD</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr
                    key={run.id}
                    onClick={() => navigate(`/run/${run.id}`)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {run.model_name}
                    </td>
                    <td>
                      <span className={`badge badge-${run.mode}`}>
                        {run.mode === 'backtest' ? 'Backtest' : 'Paper'}
                      </span>
                    </td>
                    <td>{run.market}</td>
                    <td>{run.symbol}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{run.date_range}</td>
                    <td style={{ color: (run.total_return_pct ?? 0) >= 0 ? 'var(--color-buy)' : 'var(--color-sell)' }}>
                      {run.total_return_pct != null ? formatPct(run.total_return_pct) : '—'}
                    </td>
                    <td>{run.sharpe_ratio != null ? formatNumber(run.sharpe_ratio, 2) : '—'}</td>
                    <td style={{ color: 'var(--color-sell)' }}>
                      {run.max_drawdown_pct != null ? `-${formatNumber(run.max_drawdown_pct, 1)}%` : '—'}
                    </td>
                    <td>
                      <span className={`badge badge-${run.status}`}>
                        {run.status === 'running' && <span className="live-dot" style={{ width: 6, height: 6 }} />}
                        {run.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
