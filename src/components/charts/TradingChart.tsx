import { useEffect, useRef } from 'react';
import { createChart, CandlestickSeries, createSeriesMarkers } from 'lightweight-charts';
import type { IChartApi, ISeriesApi, Time, SeriesMarker } from 'lightweight-charts';
import { useOhlcv } from '../../hooks/useRun';
import type { Ohlcv, Trade } from '../../types';

interface TradingChartProps {
  runId: string;
  trades?: Trade[];
  liveCandle?: Ohlcv;
}

export default function TradingChart({ runId, trades, liveCandle }: TradingChartProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);

  const { data: ohlcvData, isLoading } = useOhlcv(runId);

  // Initialize chart
  useEffect(() => {
    if (!chartContainerRef.current) return;

    chartRef.current = createChart(chartContainerRef.current, {
      layout: {
        background: { color: '#0f172a' },
        textColor: '#94a3b8',
      },
      grid: {
        vertLines: { color: '#1e293b' },
        horzLines: { color: '#1e293b' },
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
      },
      autoSize: true,
    });

    seriesRef.current = chartRef.current.addSeries(CandlestickSeries, {
      upColor: '#10b981',
      downColor: '#ef4444',
      borderVisible: false,
      wickUpColor: '#10b981',
      wickDownColor: '#ef4444',
    });

    return () => {
      chartRef.current?.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  // Update data
  useEffect(() => {
    if (!seriesRef.current || !ohlcvData) return;

    const formattedData = ohlcvData
      .map(d => ({
        time: d.time as Time,
        open: d.open,
        high: d.high,
        low: d.low,
        close: d.close,
      }))
      .sort((a, b) => (a.time as number) - (b.time as number));

    seriesRef.current.setData(formattedData);
  }, [ohlcvData]);

  // Update live candle
  useEffect(() => {
    if (!seriesRef.current || !liveCandle) return;

    seriesRef.current.update({
      time: liveCandle.time as Time,
      open: liveCandle.open,
      high: liveCandle.high,
      low: liveCandle.low,
      close: liveCandle.close,
    });
  }, [liveCandle]);

  // Map trades to markers
  useEffect(() => {
    if (!seriesRef.current || !trades) return;

    const markers: SeriesMarker<Time>[] = [];

    const toTime = (iso: string) => Math.floor(new Date(iso).getTime() / 1000) as Time;

    trades.forEach(trade => {
      // Entry marker
      markers.push({
        time: toTime(trade.entry_time),
        position: trade.side === 'long' ? 'belowBar' : 'aboveBar',
        color: trade.side === 'long' ? '#10b981' : '#ef4444',
        shape: trade.side === 'long' ? 'arrowUp' : 'arrowDown',
        text: trade.side === 'long' ? 'LONG' : 'SHORT',
        size: 2,
      });

      // Exit marker
      if (trade.exit_time) {
        const isWin = trade.net_pnl >= 0;
        markers.push({
          time: toTime(trade.exit_time),
          position: trade.side === 'long' ? 'aboveBar' : 'belowBar',
          color: isWin ? '#10b981' : '#ef4444',
          shape: 'circle',
          text: `Exit (${trade.net_pnl > 0 ? '+' : ''}${trade.net_pnl.toFixed(2)})`,
          size: 1,
        });
      }
    });

    // Markers must be sorted by time
    markers.sort((a, b) => (a.time as number) - (b.time as number));

    createSeriesMarkers(seriesRef.current, markers);
  }, [trades]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '500px' }} className="card">
      {isLoading && (
        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: 'var(--text-secondary)' }}>
          Loading chart data...
        </div>
      )}
      <div ref={chartContainerRef} style={{ width: '100%', height: '100%' }} />
    </div>
  );
}
