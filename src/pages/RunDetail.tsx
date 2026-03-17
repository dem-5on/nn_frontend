import { useState, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { useRun, useEquity, useTrades, useSignalStats, useMonthlyReturns } from '../hooks/useRun';
import { useWs } from '../hooks/useWs';
import { useToast } from '../components/layout/ToastProvider';
import { formatUsd, formatPct, formatNumber, formatTimestamp, pnlColor, signalColor } from '../utils/formatters';
import { decimateEquity } from '../utils/decimation';
import type { WsMessage, WsTick } from '../types';
import TradingChart from '../components/charts/TradingChart';

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export default function RunDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const { data: run, isLoading: runLoading } = useRun(id!);
  const { data: equityRaw } = useEquity(id!);
  const { data: signalStats } = useSignalStats(id!);
  const { data: monthlyReturns } = useMonthlyReturns(id!);

  const [tradePage, setTradePage] = useState(1);
  const [sortBy, setSortBy] = useState('trade_num');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const { data: tradesData } = useTrades(id!, tradePage, 25, sortBy, sortDir);

  // Live paper trade state
  const [liveTick, setLiveTick] = useState<WsTick | null>(null);
  const [signalLog, setSignalLog] = useState<WsTick[]>([]);

  const handleWsMessage = useCallback((msg: WsMessage) => {
    if (msg.type === 'tick') {
      setLiveTick(msg);
      setSignalLog((prev) => [msg, ...prev].slice(0, 200));
    } else if (msg.type === 'complete') {
      addToast('Run completed!', 'success');
    } else if (msg.type === 'error') {
      addToast(msg.message, 'error');
    }
  }, [addToast]);

  const { connected, stop } = useWs({
    runId: run?.status === 'running' ? id! : null,
    onMessage: handleWsMessage,
  });

  const equity = useMemo(() => decimateEquity(equityRaw ?? []), [equityRaw]);

  const handleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const handleExportJson = () => {
    if (!run) return;
    const blob = new Blob([JSON.stringify(run, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `run_${id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    if (!tradesData?.trades) return;
    const headers = 'Trade #,Side,Entry Time,Exit Time,Entry Price,Exit Price,Qty,Gross PnL,Fees,Net PnL,Holding Candles\n';
    const rows = tradesData.trades.map((t) =>
      `${t.trade_num},${t.side},${t.entry_time},${t.exit_time},${t.entry_price},${t.exit_price},${t.quantity},${t.gross_pnl},${t.fees},${t.net_pnl},${t.holding_candles}`
    ).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trades_${id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (runLoading) {
    return (
      <div className="page-container">
        <div className="skeleton" style={{ height: 40, width: 300, marginBottom: 20 }} />
        <div className="kpi-grid">
          {[...Array(8)].map((_, i) => <div key={i} className="skeleton skeleton-card" />)}
        </div>
        <div className="skeleton skeleton-chart" style={{ marginBottom: 20 }} />
      </div>
    );
  }

  if (!run) {
    return (
      <div className="page-container">
        <div className="empty-state">
          <h3>Run not found</h3>
          <p>The run you're looking for doesn't exist.</p>
          <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => navigate('/')}>
            Go to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const report = run.report;

  return (
    <div className="page-container">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 10 }}>
            {run.config.model_name || 'Unnamed Model'}
            <span className={`badge badge-${run.config.mode}`}>{run.config.mode === 'backtest' ? 'Backtest' : 'Paper'}</span>
            <span className={`badge badge-${run.status}`}>
              {run.status === 'running' && <span className="live-dot" style={{ width: 6, height: 6 }} />}
              {run.status}
            </span>
          </h1>
          <div style={{ display: 'flex', gap: 8, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            <span>{run.config.symbol}</span>
            <span>•</span>
            <span>{run.config.market}</span>
            {run.config.start_date && (
              <>
                <span>•</span>
                <span>{run.config.start_date} — {run.config.end_date}</span>
              </>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-outline btn-sm" onClick={() => navigate(`/config?mode=${run.config.mode}`)}>
            Re-run
          </button>
          <button className="btn btn-outline btn-sm" onClick={handleExportJson}>
            Export JSON
          </button>
          {run.status === 'running' && (
            <button className="btn btn-danger btn-sm" onClick={stop}>
              Stop Session
            </button>
          )}
        </div>
      </div>

      {/* Live Paper Trade Panel */}
      {run.status === 'running' && liveTick && (
        <div className="card" style={{ marginBottom: 20, borderColor: 'var(--color-buy)', borderWidth: 2 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 4 }}>Current Position</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className={`badge badge-${liveTick.position?.side || 'flat'}`}>
                  {liveTick.position?.side?.toUpperCase() || 'FLAT'}
                </span>
                {liveTick.position?.entry_price && (
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem' }}>
                    Entry: {formatUsd(liveTick.position.entry_price)}
                  </span>
                )}
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Equity</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.3rem', fontWeight: 700 }}>
                {formatUsd(liveTick.equity)}
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Signal</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1rem', fontWeight: 700, color: signalColor(liveTick.signal) }}>
                {liveTick.signal}
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Step</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1rem' }}>{liveTick.step}</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className={`live-dot`} style={{ background: connected ? 'var(--color-buy)' : 'var(--color-sell)' }} />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {connected ? 'Connected' : 'Reconnecting...'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      {report && (
        <div className="kpi-grid">
          {[
            { label: 'Total Return', value: formatPct(report.total_return_pct), color: pnlColor(report.total_return_pct) },
            { label: 'Sharpe Ratio', value: formatNumber(report.sharpe_ratio, 2), color: 'var(--color-accent)' },
            { label: 'Max Drawdown', value: `-${formatNumber(report.max_drawdown_pct, 1)}%`, color: 'var(--color-sell)' },
            { label: 'Win Rate', value: formatPct(report.win_rate_pct, 1), color: report.win_rate_pct > 50 ? 'var(--color-buy)' : 'var(--color-sell)' },
            { label: 'Trades', value: String(report.n_trades), color: 'var(--text-primary)' },
            { label: 'Profit Factor', value: formatNumber(report.profit_factor, 2), color: report.profit_factor > 1 ? 'var(--color-buy)' : 'var(--color-sell)' },
            { label: 'Dir. Accuracy', value: formatPct(report.directional_accuracy_pct, 1), color: 'var(--color-accent)' },
            { label: 'Alpha vs B&H', value: formatPct(report.alpha_pct), color: pnlColor(report.alpha_pct) },
          ].map((kpi) => (
            <div key={kpi.label} className="card kpi-card">
              <span className="kpi-label">{kpi.label}</span>
              <span className="kpi-value" style={{ color: kpi.color }}>{kpi.value}</span>
            </div>
          ))}
        </div>
      )}

      {/* TradingView Candlestick Chart */}
      <div style={{ marginBottom: 20 }}>
        <h3 className="section-title" style={{ marginBottom: 12 }}>Price Action & Trades</h3>
        <TradingChart runId={run.id} trades={tradesData?.trades} liveCandle={liveTick?.candle} />
      </div>

      {/* Equity Curve */}
      <div className="card" style={{ marginBottom: 20 }}>
        <h3 className="section-title">Equity Curve</h3>
        {equity.length > 0 ? (
          <>
            <div className="chart-container">
              <ResponsiveContainer>
                <LineChart data={equity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="timestamp"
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
                    contentStyle={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 8, fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}
                    labelFormatter={(v) => formatTimestamp(v as string)}
                    formatter={(v: number, name: string) => [formatUsd(v), name === 'equity' ? 'Equity' : 'B&H']}
                  />
                  <Line type="monotone" dataKey="equity" stroke="var(--color-equity)" strokeWidth={2} dot={false} name="equity" />
                  <Line type="monotone" dataKey="price" stroke="var(--color-benchmark)" strokeWidth={1} strokeDasharray="5 5" dot={false} name="benchmark" />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Drawdown chart */}
            <div className="chart-container-sm" style={{ marginTop: 8 }}>
              <ResponsiveContainer>
                <AreaChart data={equity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="timestamp" hide />
                  <YAxis
                    stroke="var(--text-muted)"
                    fontSize={11}
                    tickFormatter={(v) => `${v.toFixed(0)}%`}
                  />
                  <Tooltip
                    contentStyle={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 8, fontSize: '0.8rem' }}
                    formatter={(v: number) => [`${v.toFixed(2)}%`, 'Drawdown']}
                  />
                  <Area type="monotone" dataKey="drawdown_pct" stroke="var(--color-sell)" fill="var(--color-drawdown)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </>
        ) : (
          <div className="skeleton skeleton-chart" />
        )}
      </div>

      {/* Trade Log */}
      <div className="card" style={{ marginBottom: 20, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 className="section-title" style={{ marginBottom: 0 }}>Trade Log</h3>
          <button className="btn btn-outline btn-sm" onClick={handleExportCsv}>Export CSV</button>
        </div>

        {tradesData?.trades?.length ? (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    {[
                      { key: 'trade_num', label: '#' },
                      { key: 'side', label: 'Side' },
                      { key: 'entry_time', label: 'Entry' },
                      { key: 'exit_time', label: 'Exit' },
                      { key: 'entry_price', label: 'Entry Price' },
                      { key: 'exit_price', label: 'Exit Price' },
                      { key: 'quantity', label: 'Qty (BTC)' },
                      { key: 'gross_pnl', label: 'Gross PnL' },
                      { key: 'fees', label: 'Fees' },
                      { key: 'net_pnl', label: 'Net PnL' },
                      { key: 'holding_candles', label: 'Candles' },
                    ].map((col) => (
                      <th key={col.key} onClick={() => handleSort(col.key)}>
                        {col.label}
                        {sortBy === col.key && (sortDir === 'asc' ? ' ▲' : ' ▼')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tradesData.trades.map((t) => (
                    <tr key={t.trade_num} className={t.net_pnl > 0 ? 'row-win' : 'row-loss'}>
                      <td>{t.trade_num}</td>
                      <td><span className={`badge badge-${t.side}`}>{t.side.toUpperCase()}</span></td>
                      <td>{formatTimestamp(t.entry_time)}</td>
                      <td>{formatTimestamp(t.exit_time)}</td>
                      <td>{formatUsd(t.entry_price)}</td>
                      <td>{formatUsd(t.exit_price)}</td>
                      <td>{t.quantity.toFixed(6)}</td>
                      <td style={{ color: pnlColor(t.gross_pnl) }}>{formatUsd(t.gross_pnl)}</td>
                      <td style={{ color: 'var(--color-sell)' }}>{formatUsd(t.fees)}</td>
                      <td style={{ color: pnlColor(t.net_pnl), fontWeight: 600 }}>{formatUsd(t.net_pnl)}</td>
                      <td>{t.holding_candles}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination" style={{ padding: '12px 20px' }}>
              <span>
                Showing {(tradePage - 1) * 25 + 1}–{Math.min(tradePage * 25, tradesData.total)} of {tradesData.total}
              </span>
              <div className="pagination-controls">
                <button className="btn btn-outline btn-sm" disabled={tradePage === 1} onClick={() => setTradePage((p) => p - 1)}>
                  Prev
                </button>
                <button className="btn btn-outline btn-sm" disabled={tradePage * 25 >= tradesData.total} onClick={() => setTradePage((p) => p + 1)}>
                  Next
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="empty-state" style={{ padding: '32px 24px' }}>
            <h3>No trades</h3>
            <p>This run has no completed trades yet.</p>
          </div>
        )}
      </div>

      {/* Signal Distribution + Monthly Heatmap row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
        {/* Signal Distribution */}
        <div className="card">
          <h3 className="section-title">Signal Distribution</h3>
          {signalStats?.length ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
              <div style={{ width: 180, height: 180 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={signalStats}
                      dataKey="count"
                      nameKey="signal"
                      innerRadius={50}
                      outerRadius={80}
                      strokeWidth={0}
                    >
                      {signalStats.map((s) => (
                        <Cell key={s.signal} fill={signalColor(s.signal)} />
                      ))}
                    </Pie>
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <table style={{ fontSize: '0.8rem', fontFamily: 'var(--font-mono)' }}>
                <thead>
                  <tr>
                    <th style={{ padding: '6px 12px', textAlign: 'left', color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.7rem' }}>Signal</th>
                    <th style={{ padding: '6px 12px', textAlign: 'right', color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.7rem' }}>Count</th>
                    <th style={{ padding: '6px 12px', textAlign: 'right', color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.7rem' }}>%</th>
                    <th style={{ padding: '6px 12px', textAlign: 'right', color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.7rem' }}>Accuracy</th>
                  </tr>
                </thead>
                <tbody>
                  {signalStats.map((s) => (
                    <tr key={s.signal}>
                      <td style={{ padding: '6px 12px', color: signalColor(s.signal), fontWeight: 600 }}>{s.signal}</td>
                      <td style={{ padding: '6px 12px', textAlign: 'right' }}>{s.count}</td>
                      <td style={{ padding: '6px 12px', textAlign: 'right' }}>{s.pct.toFixed(1)}%</td>
                      <td style={{ padding: '6px 12px', textAlign: 'right' }}>{s.accuracy_pct.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="skeleton" style={{ height: 180 }} />
          )}
        </div>

        {/* Monthly Returns Heatmap */}
        <div className="card">
          <h3 className="section-title">Monthly Returns</h3>
          {monthlyReturns?.length ? (
            <div className="heatmap-grid">
              {/* Month headers */}
              <div />
              {MONTHS.map((m) => (
                <div key={m} className="heatmap-month-header">{m}</div>
              ))}

              {/* Group by year */}
              {Array.from(new Set(monthlyReturns.map((r) => r.year)))
                .sort()
                .map((year) => (
                  <>
                    <div key={`label-${year}`} className="heatmap-label">{year}</div>
                    {Array.from({ length: 12 }, (_, i) => {
                      const cell = monthlyReturns.find((r) => r.year === year && r.month === i + 1);
                      const val = cell?.return_pct ?? 0;
                      const bg = val > 0
                        ? `rgba(34, 197, 94, ${Math.min(Math.abs(val) / 20, 0.8)})`
                        : val < 0
                          ? `rgba(239, 68, 68, ${Math.min(Math.abs(val) / 20, 0.8)})`
                          : 'var(--bg-surface-hover)';
                      return (
                        <div
                          key={`${year}-${i}`}
                          className="heatmap-cell"
                          style={{ background: bg, color: cell ? 'var(--text-primary)' : 'var(--text-muted)' }}
                          title={cell ? `${val.toFixed(2)}% | ${cell.n_trades} trades` : 'No data'}
                        >
                          {cell ? `${val > 0 ? '+' : ''}${val.toFixed(1)}` : '—'}
                        </div>
                      );
                    })}
                  </>
                ))}
            </div>
          ) : (
            <div className="skeleton" style={{ height: 120 }} />
          )}
        </div>
      </div>

      {/* Live Signal Feed (paper mode) */}
      {run.status === 'running' && signalLog.length > 0 && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h3 className="section-title">Live Signal Feed</h3>
          <div className="signal-feed">
            {signalLog.map((tick, i) => (
              <div key={i} className="signal-entry">
                <span style={{ color: 'var(--text-muted)', width: 140, flexShrink: 0 }}>
                  {formatTimestamp(tick.timestamp)}
                </span>
                <span style={{ color: signalColor(tick.signal), fontWeight: 600, width: 50 }}>
                  {tick.signal}
                </span>
                <span style={{ color: 'var(--text-secondary)' }}>
                  {formatUsd(tick.price)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
