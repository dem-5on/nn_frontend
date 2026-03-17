import { useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useStartBacktest, useStartPaperTrade } from '../hooks/useRun';
import { useToast } from '../components/layout/ToastProvider';
import { useAppStore } from '../store/useAppStore';
import type { RunConfig } from '../types';

const DEFAULT_CONFIG: RunConfig = {
  mode: 'backtest',
  market: 'futures',
  symbol: 'BTCUSDT',
  interval: '60',
  window: 50,
  initial_balance: 10000,
  start_date: new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10),
  end_date: new Date().toISOString().slice(0, 10),
  data_source: 'bybit',
  fill_mode: 'next_open',
  model_name: '',
  model_class: '',
  sizer_type: 'fixed_fractional',
  base_fraction: 0.1,
  vol_scale: false,
  fee_rate: 0.001,
  slippage_bps: 5,
  slippage_mode: 'fixed',
};

const INTERVALS = [
  { value: '1', label: '1m' },
  { value: '5', label: '5m' },
  { value: '15', label: '15m' },
  { value: '60', label: '1h' },
  { value: '240', label: '4h' },
  { value: 'D', label: '1d' },
];

export default function Config() {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'paper' ? 'paper' : 'backtest';
  const [config, setConfig] = useState<RunConfig>({ ...DEFAULT_CONFIG, mode: initialMode });
  const [modelFile, setModelFile] = useState<File | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const navigate = useNavigate();
  const { addToast } = useToast();
  const backtest = useStartBacktest();
  const paper = useStartPaperTrade();
  const { savedConfigs, saveConfig } = useAppStore();

  const update = useCallback(
    <K extends keyof RunConfig>(key: K, value: RunConfig[K]) =>
      setConfig((prev) => ({ ...prev, [key]: value })),
    []
  );

  const handleLaunch = async () => {
    try {
      const mutation = config.mode === 'backtest' ? backtest : paper;
      const result = await mutation.mutateAsync(config);
      addToast(
        config.mode === 'backtest' ? 'Backtest started!' : 'Paper trade started!',
        'success'
      );
      navigate(`/run/${result.run_id}`);
    } catch (err: any) {
      addToast(err.message || 'Failed to start run', 'error');
    }
  };

  const handleSave = () => {
    const name = prompt('Config profile name:');
    if (name) {
      saveConfig(name, config);
      addToast(`Config "${name}" saved`, 'success');
    }
  };

  const handleLoad = (name: string) => {
    setConfig({ ...savedConfigs[name] });
    addToast(`Loaded config "${name}"`, 'info');
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) setModelFile(file);
  };

  const [testing, setTesting] = useState(false);

  const handleTest = async () => {
    if (!modelFile) {
      setTestResult({ ok: false, msg: 'Upload a model file first' });
      addToast('No model file selected', 'error');
      return;
    }

    setTesting(true);
    setTestResult(null);

    try {
      // Step 1: Upload the model file
      const formData = new FormData();
      formData.append('file', modelFile);

      const uploadRes = await fetch('http://localhost:8000/models/upload', {
        method: 'POST',
        body: formData,
      });

      if (!uploadRes.ok) {
        const err = await uploadRes.json();
        throw new Error(err.detail || 'Upload failed');
      }

      const { model_id } = await uploadRes.json();

      // Step 2: Test the uploaded model
      const testRes = await fetch('http://localhost:8000/models/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model_id }),
      });

      if (!testRes.ok) {
        const err = await testRes.json();
        throw new Error(err.detail || 'Test failed');
      }

      const data = await testRes.json();
      setTestResult({
        ok: true,
        msg: `Model loaded — signal: ${data.signal}, latency: ${data.latency_ms}ms`,
      });
      addToast('Model test passed', 'success');
    } catch (err: any) {
      setTestResult({ ok: false, msg: err.message || 'Test failed' });
      addToast(err.message || 'Model test failed', 'error');
    } finally {
      setTesting(false);
    }
  };

  const feeExample = (config.initial_balance * config.base_fraction * config.fee_rate).toFixed(2);

  return (
    <div className="page-container">
      <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: 24 }}>
        {config.mode === 'backtest' ? 'New Backtest' : 'New Paper Trade'}
      </h1>

      {/* Section 1: Run Settings */}
      <div className="card" style={{ marginBottom: 20 }}>
        <h3 className="section-title">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd"/></svg>
          Run Settings
        </h3>

        {/* Mode toggle */}
        <div className="form-group" style={{ marginBottom: 16 }}>
          <label className="form-label">Mode</label>
          <div className="toggle-group" style={{ maxWidth: 300 }}>
            <button
              className={`toggle-option ${config.mode === 'backtest' ? 'active' : ''}`}
              onClick={() => update('mode', 'backtest')}
            >
              Backtest
            </button>
            <button
              className={`toggle-option ${config.mode === 'paper' ? 'active' : ''}`}
              onClick={() => update('mode', 'paper')}
            >
              Paper Trade
            </button>
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Market</label>
            <select
              className="form-select"
              value={config.market}
              onChange={(e) => update('market', e.target.value as 'spot' | 'futures')}
            >
              <option value="spot">Spot</option>
              <option value="futures">Futures (Linear Perp)</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Symbol</label>
            <input
              className="form-input form-input-mono"
              value={config.symbol}
              onChange={(e) => update('symbol', e.target.value.toUpperCase())}
              placeholder="BTCUSDT"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Interval</label>
            <select
              className="form-select"
              value={config.interval}
              onChange={(e) => update('interval', e.target.value)}
            >
              {INTERVALS.map((i) => (
                <option key={i.value} value={i.value}>{i.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-row" style={{ marginTop: 12 }}>
          <div className="form-group">
            <label className="form-label">Lookback Window</label>
            <input
              className="form-input form-input-mono"
              type="number"
              value={config.window}
              onChange={(e) => update('window', parseInt(e.target.value) || 50)}
              min={5}
              max={500}
            />
            <span className="form-helper">Number of candles fed to the model as state</span>
          </div>

          <div className="form-group">
            <label className="form-label">Initial Balance (USDT)</label>
            <input
              className="form-input form-input-mono"
              type="number"
              value={config.initial_balance}
              onChange={(e) => update('initial_balance', parseFloat(e.target.value) || 10000)}
              min={100}
            />
          </div>
        </div>
      </div>

      {/* Section 2: Backtest Settings (hidden in paper mode) */}
      {config.mode === 'backtest' && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h3 className="section-title">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd"/></svg>
            Backtest Settings
          </h3>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Start Date</label>
              <input
                className="form-input"
                type="date"
                value={config.start_date}
                onChange={(e) => update('start_date', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">End Date</label>
              <input
                className="form-input"
                type="date"
                value={config.end_date}
                onChange={(e) => update('end_date', e.target.value)}
              />
            </div>
          </div>

          <div className="form-group" style={{ marginTop: 12 }}>
            <label className="form-label">Data Source</label>
            <div className="radio-group">
              <label className="radio-label">
                <input
                  type="radio"
                  checked={config.data_source === 'bybit'}
                  onChange={() => update('data_source', 'bybit')}
                />
                Bybit REST API
              </label>
              <label className="radio-label">
                <input
                  type="radio"
                  checked={config.data_source === 'csv'}
                  onChange={() => update('data_source', 'csv')}
                />
                Upload CSV
              </label>
            </div>
          </div>

          <div className="form-group" style={{ marginTop: 12 }}>
            <label className="form-label">Fill Mode</label>
            <div className="radio-group">
              <label className="radio-label">
                <input
                  type="radio"
                  checked={config.fill_mode === 'next_open'}
                  onChange={() => update('fill_mode', 'next_open')}
                />
                Next candle open (realistic)
              </label>
              <label className="radio-label">
                <input
                  type="radio"
                  checked={config.fill_mode === 'current_close'}
                  onChange={() => update('fill_mode', 'current_close')}
                />
                Current candle close (optimistic)
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Section 3: Model */}
      <div className="card" style={{ marginBottom: 20 }}>
        <h3 className="section-title">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd"/></svg>
          Model
        </h3>

        <div
          className={`file-dropzone ${dragOver ? 'drag-over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleFileDrop}
          onClick={() => document.getElementById('model-file-input')?.click()}
          style={{ marginBottom: 16 }}
        >
          <input
            id="model-file-input"
            type="file"
            accept=".pkl,.pt,.h5,.joblib"
            style={{ display: 'none' }}
            onChange={(e) => e.target.files?.[0] && setModelFile(e.target.files[0])}
          />
          {modelFile ? (
            <span style={{ color: 'var(--color-buy)' }}>
              ✓ {modelFile.name} ({(modelFile.size / 1024).toFixed(0)} KB)
            </span>
          ) : (
            <>
              <p style={{ fontSize: '0.9rem', marginBottom: 4 }}>
                Drop your model file here or click to browse
              </p>
              <p style={{ fontSize: '0.75rem' }}>
                Accepts .pkl, .pt, .h5, .joblib
              </p>
            </>
          )}
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Model Name</label>
            <input
              className="form-input"
              value={config.model_name}
              onChange={(e) => update('model_name', e.target.value)}
              placeholder="e.g. LSTM-v3"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Model Class</label>
            <input
              className="form-input form-input-mono"
              value={config.model_class}
              onChange={(e) => update('model_class', e.target.value)}
              placeholder="e.g. MyLSTM"
            />
          </div>
        </div>

        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            className="btn btn-outline btn-sm"
            onClick={handleTest}
            disabled={!modelFile || testing}
          >
            {testing ? 'Testing…' : 'Test Connection'}
          </button>
          {testResult && (
            <span style={{ fontSize: '0.8rem', color: testResult.ok ? 'var(--color-buy)' : 'var(--color-sell)', fontFamily: 'var(--font-mono)' }}>
              {testResult.ok ? '✓' : '✗'} {testResult.msg}
            </span>
          )}
        </div>
      </div>

      {/* Section 4: Position Sizer */}
      <div className="card" style={{ marginBottom: 20 }}>
        <h3 className="section-title">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor"><path d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z"/><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.317-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246A4.535 4.535 0 0011 9.092V7.151c.391.127.68.317.843.504a1 1 0 101.511-1.31c-.563-.649-1.413-1.076-2.354-1.253V5z" clipRule="evenodd"/></svg>
          Position Sizer
        </h3>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Sizer Type</label>
            <select
              className="form-select"
              value={config.sizer_type}
              onChange={(e) => update('sizer_type', e.target.value as RunConfig['sizer_type'])}
            >
              <option value="fixed_fractional">Fixed Fractional</option>
              <option value="volatility_scaled">Volatility Scaled</option>
              <option value="custom">Custom</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Base Fraction</label>
            <input
              className="form-input form-input-mono"
              type="number"
              value={config.base_fraction}
              onChange={(e) => update('base_fraction', parseFloat(e.target.value) || 0.1)}
              min={0.01}
              max={1}
              step={0.01}
            />
            <span className="form-helper">
              {(config.base_fraction * 100).toFixed(0)}% of balance per trade
            </span>
          </div>
        </div>

        {config.sizer_type === 'volatility_scaled' && (
          <label className="radio-label" style={{ marginTop: 12 }}>
            <input
              type="checkbox"
              checked={config.vol_scale}
              onChange={(e) => update('vol_scale', e.target.checked)}
            />
            Enable volatility scaling
          </label>
        )}
      </div>

      {/* Section 5: Execution */}
      <div className="card" style={{ marginBottom: 20 }}>
        <h3 className="section-title">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd"/></svg>
          Execution Settings
        </h3>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Fee Rate</label>
            <input
              className="form-input form-input-mono"
              type="number"
              value={config.fee_rate}
              onChange={(e) => update('fee_rate', parseFloat(e.target.value) || 0.001)}
              min={0}
              max={0.01}
              step={0.0001}
            />
            <span className="form-helper">
              e.g. on a ${(config.initial_balance * config.base_fraction).toFixed(0)} order = ${feeExample} fee
            </span>
          </div>

          <div className="form-group">
            <label className="form-label">Slippage (bps)</label>
            <input
              className="form-input form-input-mono"
              type="number"
              value={config.slippage_bps}
              onChange={(e) => update('slippage_bps', parseFloat(e.target.value) || 5)}
              min={0}
              max={50}
            />
            <span className="form-helper">Basis points of price slippage</span>
          </div>

          <div className="form-group">
            <label className="form-label">Slippage Model</label>
            <div className="radio-group">
              <label className="radio-label">
                <input
                  type="radio"
                  checked={config.slippage_mode === 'fixed'}
                  onChange={() => update('slippage_mode', 'fixed')}
                />
                Fixed
              </label>
              <label className="radio-label">
                <input
                  type="radio"
                  checked={config.slippage_mode === 'volatility'}
                  onChange={() => update('slippage_mode', 'volatility')}
                />
                Volatility-scaled
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', bottom: 0, zIndex: 10 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {Object.keys(savedConfigs).length > 0 && (
            <select
              className="form-select"
              style={{ width: 'auto' }}
              onChange={(e) => e.target.value && handleLoad(e.target.value)}
              defaultValue=""
            >
              <option value="" disabled>Load Config</option>
              {Object.keys(savedConfigs).map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          )}
          <button className="btn btn-outline btn-sm" onClick={handleSave}>
            Save Config
          </button>
        </div>

        <button
          className={`btn ${config.mode === 'backtest' ? 'btn-primary' : 'btn-success'} btn-lg`}
          onClick={handleLaunch}
          disabled={!config.model_name || backtest.isPending || paper.isPending}
        >
          {backtest.isPending || paper.isPending ? 'Starting...' : config.mode === 'backtest' ? 'Run Backtest' : 'Start Paper Trade'}
        </button>
      </div>
    </div>
  );
}
