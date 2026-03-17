import { useEffect, useRef, useCallback, useState } from 'react';
import { wsUrl } from '../utils/api';
import type { WsMessage } from '../types';

interface UseWsOptions {
  runId: string | null;
  onMessage?: (msg: WsMessage) => void;
}

export function useWs({ runId, onMessage }: UseWsOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const retryRef = useRef(0);
  const onMessageRef = useRef(onMessage);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keep the ref updated with the latest callback
  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  const connect = useCallback(() => {
    if (!runId) return;

    const ws = new WebSocket(wsUrl(runId));
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setError(null);
      retryRef.current = 0;
    };

    ws.onmessage = (e) => {
      try {
        const msg: WsMessage = JSON.parse(e.data);
        onMessageRef.current?.(msg);
      } catch {
        console.warn('WS: unparseable message', e.data);
      }
    };

    let isCleaningUp = false;

    ws.onclose = (event) => {
      setConnected(false);
      // Do not reconnect if unmounted or normally closed (e.g. run finished)
      if (isCleaningUp || event.code === 1000) return;
      
      // exponential backoff reconnect
      const delay = Math.min(1000 * 2 ** retryRef.current, 30000);
      retryRef.current++;
      setTimeout(connect, delay);
    };

    ws.onerror = () => {
      setError('WebSocket connection error');
      ws.close();
    };

    // heartbeat ping every 30s
    const heartbeat = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'ping' }));
      }
    }, 30000);

    return () => {
      isCleaningUp = true;
      clearInterval(heartbeat);
      ws.close();
    };
  }, [runId]);

  useEffect(() => {
    const cleanup = connect();
    return () => cleanup?.();
  }, [connect]);

  const stop = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'stop' }));
    }
  }, []);

  return { connected, error, stop };
}
