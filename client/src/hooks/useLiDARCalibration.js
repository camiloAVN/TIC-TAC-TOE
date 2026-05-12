import { useState, useEffect, useCallback, useRef } from 'react';

const RECONNECT_MS = 3000;

/**
 * Hook específico para la pantalla de calibración del LiDAR.
 * Abre su propia conexión WebSocket (independiente del juego).
 */
export function useLiDARCalibration() {
  const [connected,      setConnected]      = useState(false);
  const [config,         setConfig]         = useState(null);
  const [bgReady,        setBgReady]        = useState(false);
  const [bgProgress,     setBgProgress]     = useState(0);
  const [lastCell,       setLastCell]       = useState(null);  // última celda detectada
  const [calibMode,      setCalibModeState] = useState(false);

  const wsRef        = useRef(null);
  const reconnectRef = useRef(null);
  const onMsgRef     = useRef(null);

  const getUrl = () => {
    const host = localStorage.getItem('triqui_ws_host') || 'localhost';
    const port = localStorage.getItem('triqui_ws_port') || '8765';
    return `ws://${host}:${port}`;
  };

  const send = useCallback((msg) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.onopen = wsRef.current.onmessage =
      wsRef.current.onclose = wsRef.current.onerror = null;
    }
    try {
      const ws = new WebSocket(getUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        if (reconnectRef.current) { clearTimeout(reconnectRef.current); reconnectRef.current = null; }
        ws.send(JSON.stringify({ type: 'get_calibration' }));
      };

      ws.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          onMsgRef.current?.(data);

          switch (data.event) {
            case 'calibration_data':
              setConfig(data.config);
              break;
            case 'lidar_status':
              setBgReady(!!data.background_ready);
              if (typeof data.background_progress === 'number') setBgProgress(data.background_progress);
              break;
            case 'ball_detected':
            case 'debug_point':
              setLastCell(data.cell);
              // Limpiar resaltado después de 800ms
              setTimeout(() => setLastCell(null), 800);
              break;
            default: break;
          }
        } catch {}
      };

      ws.onclose = () => {
        setConnected(false);
        reconnectRef.current = setTimeout(connect, RECONNECT_MS);
      };
      ws.onerror = () => ws.close();
    } catch {
      reconnectRef.current = setTimeout(connect, RECONNECT_MS);
    }
  }, []);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      if (wsRef.current) { wsRef.current.onclose = null; wsRef.current.close(); }
      // Asegurarse de salir del modo calibración al desmontar
      send({ type: 'stop_calibration_mode' });
    };
  }, [connect]);

  const saveConfig  = useCallback((cfg) => send({ type: 'set_calibration', config: cfg }), [send]);
  const resetBg     = useCallback(() => { setBgReady(false); setBgProgress(0); send({ type: 'reset_background' }); }, [send]);

  const toggleCalibMode = useCallback((active) => {
    setCalibModeState(active);
    send({ type: active ? 'start_calibration_mode' : 'stop_calibration_mode' });
  }, [send]);

  return {
    connected, config, setConfig,
    bgReady, bgProgress,
    lastCell,
    calibMode, toggleCalibMode,
    saveConfig, resetBg,
  };
}
