import { useEffect, useRef, useState, useCallback } from 'react';

const WS_URL = 'ws://localhost:8765';
const RECONNECT_INTERVAL = 3000;

/**
 * Hook para conexión con el sensor LiDAR vía WebSocket.
 * Cuando no hay conexión, el juego funciona normalmente con clics de mouse.
 * Mensajes esperados: { "event": "ball_detected", "cell": 0-8 }
 */
export function useWebSocket(onCellDetected) {
  const [connected, setConnected] = useState(false);
  const wsRef = useRef(null);
  const reconnectTimer = useRef(null);
  const onCellDetectedRef = useRef(onCellDetected);
  onCellDetectedRef.current = onCellDetected;

  const connect = useCallback(() => {
    // Limpiar instancia anterior si existe
    if (wsRef.current) {
      wsRef.current.onopen = null;
      wsRef.current.onmessage = null;
      wsRef.current.onclose = null;
      wsRef.current.onerror = null;
    }

    try {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        if (reconnectTimer.current) {
          clearTimeout(reconnectTimer.current);
          reconnectTimer.current = null;
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.event === 'ball_detected' && typeof data.cell === 'number') {
            onCellDetectedRef.current(data.cell);
          }
        } catch {
          // Ignorar mensajes mal formados
        }
      };

      ws.onclose = () => {
        setConnected(false);
        // Reintentar conexión automáticamente
        reconnectTimer.current = setTimeout(connect, RECONNECT_INTERVAL);
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      // WebSocket no disponible, reintento silencioso
      reconnectTimer.current = setTimeout(connect, RECONNECT_INTERVAL);
    }
  }, []);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [connect]);

  return { connected };
}
