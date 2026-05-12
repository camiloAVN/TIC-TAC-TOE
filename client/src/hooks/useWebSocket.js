import { useEffect, useRef, useState, useCallback } from 'react';

const RECONNECT_MS = 3000;

/**
 * Hook WebSocket bidireccional para comunicación con el sensor LiDAR.
 *
 * @param {function} onCellDetected  - callback(cellIndex: 0-8) al detectar impacto
 * @param {function} onMessage       - callback(msg: object) para TODOS los eventos entrantes
 * @param {string}   wsUrl           - URL del WebSocket (default: localStorage o ws://localhost:8765)
 */
export function useWebSocket(onCellDetected, onMessage, wsUrl) {
  const [connected, setConnected] = useState(false);
  const [bgReady, setBgReady] = useState(false);
  const [bgProgress, setBgProgress] = useState(0);

  const wsRef        = useRef(null);
  const reconnectRef = useRef(null);
  const onCellRef    = useRef(onCellDetected);
  const onMsgRef     = useRef(onMessage);
  onCellRef.current  = onCellDetected;
  onMsgRef.current   = onMessage;

  // URL efectiva: argumento > localStorage > default
  const getUrl = useCallback(() => {
    if (wsUrl) return wsUrl;
    const host = localStorage.getItem('triqui_ws_host') || 'localhost';
    const port = localStorage.getItem('triqui_ws_port') || '8765';
    return `ws://${host}:${port}`;
  }, [wsUrl]);

  const sendMessage = useCallback((msg) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.onopen    = null;
      wsRef.current.onmessage = null;
      wsRef.current.onclose   = null;
      wsRef.current.onerror   = null;
    }

    try {
      const ws = new WebSocket(getUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        if (reconnectRef.current) {
          clearTimeout(reconnectRef.current);
          reconnectRef.current = null;
        }
      };

      ws.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);

          if (data.event === 'ball_detected' && typeof data.cell === 'number') {
            onCellRef.current?.(data.cell);
          }
          if (data.event === 'lidar_status') {
            setBgReady(!!data.background_ready);
            if (typeof data.background_progress === 'number') {
              setBgProgress(data.background_progress);
            }
          }

          // Pasar todos los eventos al handler opcional
          onMsgRef.current?.(data);
        } catch {}
      };

      ws.onclose = () => {
        setConnected(false);
        setBgReady(false);
        reconnectRef.current = setTimeout(connect, RECONNECT_MS);
      };

      ws.onerror = () => { ws.close(); };
    } catch {
      reconnectRef.current = setTimeout(connect, RECONNECT_MS);
    }
  }, [getUrl]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [connect]);

  return { connected, bgReady, bgProgress, sendMessage };
}
