#!/usr/bin/env python3
"""
TRIQUI — Detector de Impactos LiDAR
Jetson Nano / Linux

Algoritmo:
  1. Construye un modelo de fondo (N frames sin objetos)
  2. En cada frame compara distancias actuales vs fondo
  3. Solo los puntos que están MÁS CERCA que el fondo son "objetos nuevos"
  4. Filtra esos puntos al área del tablero (9 cuadrantes)
  5. El cuadrante con más puntos nuevos gana → envía por WebSocket

Comunicación:
  WebSocket Server en ws://0.0.0.0:<puerto>
  → Envía:  {"event": "ball_detected", "cell": 0-8}
            {"event": "debug_point",   "cell": N, "angle": deg, "distance": m, "points": N}
            {"event": "lidar_status",  "background_ready": bool, "background_progress": 0-100}
            {"event": "calibration_data", "config": {...}}
  ← Recibe: {"type": "set_calibration", "config": {...}}
            {"type": "get_calibration"}
            {"type": "reset_background"}
            {"type": "start_calibration_mode"}
            {"type": "stop_calibration_mode"}
"""

import sys
import os
import json
import math
import time
import threading
import asyncio
import logging
import websockets
import numpy as np
from collections import defaultdict

# Silenciar errores de handshake del browser (comportamiento normal al reconectar)
logging.getLogger('websockets').setLevel(logging.CRITICAL)

# ── Configuración ─────────────────────────────────────────────────────────────
CONFIG_PATH = os.path.join(os.path.dirname(__file__), 'config_lidar.json')

CONFIG_DEFAULT = {
    "puerto_serial":      "/dev/ttyUSB0",
    # tipo_lidar: "TOF" para X4 Pro/G2/T15 | "TRIANGLE" para X4/G4/S2/F4
    "tipo_lidar":         "TOF",
    # baudrate: X4 Pro=512000 | X4=128000 | G4=230400 | S2=115200
    "baudrate":           512000,
    "frecuencia_scan":    12.0,
    "sample_rate":        4,

    # Área del tablero (ajustar según montaje del sensor)
    "lim_izq":            135.0,   # ángulo izquierdo del tablero (°)
    "lim_der":            225.0,   # ángulo derecho del tablero (°)
    "dist_min":           0.15,    # distancia mínima válida (m)
    "dist_max":           1.10,    # distancia máxima válida (m)
    "f_corte1":           0.43,    # corte fila cercana/media (m)
    "f_corte2":           0.76,    # corte fila media/lejana (m)

    # Detección
    "umbral_diferencia":  0.05,    # cuánto más cerca que el fondo para ser "objeto" (m)
    "min_puntos":         8,       # puntos mínimos en un cuadrante para disparar
    "cooldown_seg":       1.5,     # segundos entre detecciones

    # Fondo
    "background_frames":  40,      # frames para construir el modelo de fondo
    "alpha_adaptacion":   0.015,   # velocidad de adaptación del fondo (0=fijo, 1=instantáneo)

    # WebSocket
    "ws_puerto":          8765
}


def load_config():
    if os.path.exists(CONFIG_PATH):
        try:
            with open(CONFIG_PATH, 'r') as f:
                cfg = json.load(f)
            for k, v in CONFIG_DEFAULT.items():
                cfg.setdefault(k, v)
            return cfg
        except Exception as e:
            print(f"[Config] Error al leer config: {e}. Usando defaults.")
    return CONFIG_DEFAULT.copy()


def save_config(cfg):
    try:
        with open(CONFIG_PATH, 'w') as f:
            json.dump(cfg, f, indent=2, ensure_ascii=False)
    except Exception as e:
        print(f"[Config] Error al guardar: {e}")


# ── Estado compartido entre hilo principal (LiDAR) y hilo WS ─────────────────
class State:
    def __init__(self):
        self.lock            = threading.Lock()
        self.config          = load_config()
        self.clients         = set()

        # Modelo de fondo
        self.background      = {}       # {angle_bucket: dist_mediana}
        self.bg_samples      = []       # frames acumulados durante construcción
        self.bg_ready        = False
        self.bg_progress     = 0        # 0-100%

        # Control de detección
        self.last_hit_time   = 0.0
        self.calibration_mode = False

        # Loop asyncio del hilo WS (para run_coroutine_threadsafe)
        self.loop            = None

    def update_config(self, new_values: dict):
        with self.lock:
            for k, v in new_values.items():
                if k in self.config:
                    try:
                        # Preservar tipo original
                        orig = self.config[k]
                        self.config[k] = type(orig)(v)
                    except (ValueError, TypeError):
                        self.config[k] = v
            save_config(self.config)

    def reset_background(self):
        with self.lock:
            self.background  = {}
            self.bg_samples  = []
            self.bg_ready    = False
            self.bg_progress = 0


state = State()
ws_started = threading.Event()


# ── Utilidades geométricas ────────────────────────────────────────────────────
def angle_bucket(angle_deg: float) -> float:
    """Redondea a 0.5° para agrupar rayos del LiDAR."""
    return round(angle_deg * 2) / 2


def celda_de(angulo_deg: float, dist: float, cfg: dict):
    """
    Mapea (ángulo, distancia) → índice de celda 0-8.
    Retorna None si el punto está fuera del tablero.

    Disposición física (vista desde arriba):
        col 0     col 1     col 2
      lim_izq ──────────────── lim_der   (ángulo)
        |  0  |  1  |  2  |   ← fila 0 (lejos, dist > f_corte2)
        |  3  |  4  |  5  |   ← fila 1 (medio)
        |  6  |  7  |  8  |   ← fila 2 (cerca, dist < f_corte1)
    """
    if not (cfg['lim_izq'] < angulo_deg < cfg['lim_der']):
        return None
    if not (cfg['dist_min'] < dist < cfg['dist_max']):
        return None

    ancho = (cfg['lim_der'] - cfg['lim_izq']) / 3.0
    col = int((angulo_deg - cfg['lim_izq']) / ancho)
    col = max(0, min(2, col))

    if dist < cfg['f_corte1']:
        fila = 2
    elif dist < cfg['f_corte2']:
        fila = 1
    else:
        fila = 0

    return fila * 3 + col


# ── Modelo de fondo (Background Subtraction) ─────────────────────────────────
def scan_to_dict(points) -> dict:
    """
    Convierte los puntos del scan a {angle_bucket: distancia_minima}.
    Usa la distancia mínima por bucket para capturar el objeto más cercano.
    """
    result = {}
    for p in points:
        if p.range < 0.05:      # medida inválida del sensor
            continue
        ang = angle_bucket(p.angle * 180.0 / math.pi)
        if ang not in result or p.range < result[ang]:
            result[ang] = p.range
    return result


def acumular_fondo(scan_dict: dict):
    """Acumula frames para construir el fondo inicial con mediana robusta."""
    cfg = state.config
    n_target = cfg['background_frames']

    state.bg_samples.append(scan_dict)
    progress = int(len(state.bg_samples) / n_target * 100)
    state.bg_progress = min(progress, 99)

    if len(state.bg_samples) < n_target:
        return False

    # Calcular mediana por bucket (robusto contra outliers del sensor)
    todos_buckets = set()
    for s in state.bg_samples:
        todos_buckets.update(s.keys())

    for bucket in todos_buckets:
        dists = [s[bucket] for s in state.bg_samples if bucket in s]
        if len(dists) >= n_target // 2:
            state.background[bucket] = float(np.median(dists))

    state.bg_samples = []
    state.bg_ready   = True
    state.bg_progress = 100
    print(f"[LiDAR] Fondo listo — {len(state.background)} rayos calibrados.")
    broadcast_sync({"event": "lidar_status", "background_ready": True, "background_progress": 100})
    return True


def adaptar_fondo(scan_dict: dict):
    """
    Actualización adaptativa lenta: el fondo sigue cambios muy graduales
    (temperatura del sensor, cambios de iluminación) pero no detecta impactos.
    Solo se ejecuta cuando no hay detección reciente.
    """
    alpha = state.config['alpha_adaptacion']
    for ang, dist in scan_dict.items():
        if ang in state.background:
            state.background[ang] = alpha * dist + (1 - alpha) * state.background[ang]


def puntos_foreground(scan_dict: dict, cfg: dict) -> dict:
    """
    Retorna {angle_bucket: distancia} de puntos que están significativamente
    MÁS CERCA que el fondo → nuevos objetos en la escena.
    """
    umbral = cfg['umbral_diferencia']
    fg = {}
    for ang, dist in scan_dict.items():
        bg_dist = state.background.get(ang)
        if bg_dist is None:
            continue
        if (bg_dist - dist) > umbral:   # objeto aparecido por delante del fondo
            fg[ang] = dist
    return fg


# ── Broadcast WebSocket ───────────────────────────────────────────────────────
def broadcast_sync(msg: dict):
    """Llama broadcast desde el hilo del LiDAR (no-async)."""
    loop = state.loop
    if loop and loop.is_running() and state.clients:
        asyncio.run_coroutine_threadsafe(_broadcast(msg), loop)


async def _broadcast(msg: dict):
    if not state.clients:
        return
    data = json.dumps(msg, ensure_ascii=False)
    dead = set()
    for ws in list(state.clients):
        try:
            await ws.send(data)
        except Exception:
            dead.add(ws)
    state.clients -= dead


# ── Procesamiento de cada scan ────────────────────────────────────────────────
def procesar_scan(scan):
    cfg    = state.config
    now    = time.time()
    sdict  = scan_to_dict(scan.points)

    # ── Fase 1: construcción del fondo ────────────────────────────────────────
    if not state.bg_ready:
        acumular_fondo(sdict)
        broadcast_sync({
            "event":               "lidar_status",
            "background_ready":    False,
            "background_progress": state.bg_progress
        })
        return

    # ── Fase 2: adaptación lenta (solo si sin actividad reciente) ─────────────
    if (now - state.last_hit_time) > cfg['cooldown_seg'] * 2.5:
        adaptar_fondo(sdict)

    # ── Fase 3: detección de foreground ──────────────────────────────────────
    fg = puntos_foreground(sdict, cfg)

    # Agrupar foreground por cuadrante
    conteo: dict = defaultdict(list)
    for ang_deg, dist in fg.items():
        celda = celda_de(ang_deg, dist, cfg)
        if celda is not None:
            conteo[celda].append((ang_deg, dist))

    # ── Modo calibración: enviar info de debug sin cooldown ───────────────────
    if state.calibration_mode:
        if conteo:
            for celda, puntos in conteo.items():
                if len(puntos) >= 3:
                    avg_ang  = sum(p[0] for p in puntos) / len(puntos)
                    avg_dist = sum(p[1] for p in puntos) / len(puntos)
                    broadcast_sync({
                        "event":    "debug_point",
                        "cell":     celda,
                        "angle":    round(avg_ang,  2),
                        "distance": round(avg_dist, 3),
                        "points":   len(puntos)
                    })
        return  # en modo calibración NO disparar el juego

    # ── Modo juego: cooldown + umbral mínimo de puntos ────────────────────────
    if (now - state.last_hit_time) < cfg['cooldown_seg']:
        return

    if not conteo:
        return

    mejor_celda   = max(conteo, key=lambda c: len(conteo[c]))
    mejor_puntos  = len(conteo[mejor_celda])

    if mejor_puntos >= cfg['min_puntos']:
        state.last_hit_time = now
        print(f"[LiDAR] IMPACTO → celda {mejor_celda}  ({mejor_puntos} pts)")
        broadcast_sync({"event": "ball_detected", "cell": mejor_celda})


# ── Servidor WebSocket ────────────────────────────────────────────────────────
async def ws_handler(websocket):
    state.clients.add(websocket)
    n = len(state.clients)
    print(f"[WS] Cliente conectado ({n} total)")

    # Enviar estado inicial al cliente que se conecta
    await websocket.send(json.dumps({
        "event":               "lidar_status",
        "background_ready":    state.bg_ready,
        "background_progress": state.bg_progress
    }))
    await websocket.send(json.dumps({
        "event":  "calibration_data",
        "config": state.config
    }))

    try:
        async for raw in websocket:
            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                continue
            await handle_message(websocket, msg)
    except websockets.exceptions.ConnectionClosed:
        pass
    finally:
        state.clients.discard(websocket)
        print(f"[WS] Cliente desconectado ({len(state.clients)} restantes)")


async def handle_message(ws, msg: dict):
    tipo = msg.get('type')

    if tipo == 'ping':
        await ws.send(json.dumps({"event": "pong"}))

    elif tipo == 'get_calibration':
        await ws.send(json.dumps({
            "event":  "calibration_data",
            "config": state.config
        }))

    elif tipo == 'set_calibration':
        new_cfg = msg.get('config', {})
        state.update_config(new_cfg)
        # Reiniciar el fondo si cambiaron los límites del área
        state.reset_background()
        print(f"[WS] Calibración guardada: {new_cfg}")
        await _broadcast({
            "event":  "calibration_data",
            "config": state.config
        })
        await _broadcast({
            "event":               "lidar_status",
            "background_ready":    False,
            "background_progress": 0
        })

    elif tipo == 'reset_background':
        state.reset_background()
        print("[WS] Fondo reiniciado manualmente")
        await _broadcast({
            "event":               "lidar_status",
            "background_ready":    False,
            "background_progress": 0
        })

    elif tipo == 'start_calibration_mode':
        state.calibration_mode = True
        print("[WS] Modo calibración ON")

    elif tipo == 'stop_calibration_mode':
        state.calibration_mode = False
        print("[WS] Modo calibración OFF")


async def _ws_server():
    port = state.config['ws_puerto']
    print(f"[WS] Servidor escuchando en ws://0.0.0.0:{port}")
    async with websockets.serve(ws_handler, "0.0.0.0", port):
        ws_started.set()        # avisar al hilo principal que ya está listo
        await asyncio.Future()  # correr hasta que lo maten


def run_ws_thread():
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    state.loop = loop
    loop.run_until_complete(_ws_server())


# ── Main ─────────────────────────────────────────────────────────────────────
def main():
    save_config(state.config)   # garantizar que el archivo existe

    # Iniciar WebSocket en hilo separado
    t = threading.Thread(target=run_ws_thread, daemon=True, name="WS-Thread")
    t.start()
    ws_started.wait(timeout=5)
    if not ws_started.is_set():
        print("[WS] Advertencia: el servidor WebSocket tardó demasiado en iniciar.")

    # Inicializar YDLidar
    try:
        import ydlidar
    except ImportError:
        print("[LiDAR] ERROR: El módulo 'ydlidar' no está instalado.")
        print("        Instálalo con: pip install ydlidar  (o compila desde fuente)")
        print("[LiDAR] Corriendo en modo SOLO WebSocket (sin sensor real).")
        _modo_demo()
        return

    cfg   = state.config
    port  = cfg['puerto_serial']

    # Verificar que el puerto existe y es accesible
    if not os.path.exists(port):
        print(f"[LiDAR] Puerto {port} no encontrado.")
        print(f"        Puertos disponibles: {os.popen('ls /dev/ttyUSB* /dev/ttyACM* 2>/dev/null').read().strip() or 'ninguno'}")
        print("[LiDAR] Corriendo en modo demo (sin sensor).")
        _modo_demo()
        return

    if not os.access(port, os.R_OK | os.W_OK):
        print(f"[LiDAR] Sin permisos en {port}. Ejecuta:")
        print(f"        sudo chmod 666 {port}")
        print(f"        o agrega tu usuario al grupo dialout:")
        print(f"        sudo usermod -aG dialout $USER  (requiere reiniciar sesión)")
        print("[LiDAR] Corriendo en modo demo (sin sensor).")
        _modo_demo()
        return

    # Seleccionar tipo de LiDAR según config
    _tipo_map = {
        "TOF":      ydlidar.TYPE_TOF,
        "TRIANGLE": ydlidar.TYPE_TRIANGLE,
    }
    tipo_lidar = _tipo_map.get(cfg.get('tipo_lidar', 'TOF').upper(), ydlidar.TYPE_TOF)

    laser = ydlidar.CYdLidar()
    laser.setlidaropt(ydlidar.LidarPropSerialPort,     port)
    laser.setlidaropt(ydlidar.LidarPropSerialBaudrate, cfg['baudrate'])
    laser.setlidaropt(ydlidar.LidarPropLidarType,      tipo_lidar)
    laser.setlidaropt(ydlidar.LidarPropScanFrequency,  cfg['frecuencia_scan'])
    laser.setlidaropt(ydlidar.LidarPropSampleRate,     cfg['sample_rate'])
    laser.setlidaropt(ydlidar.LidarPropSingleChannel,  False)

    if not laser.initialize():
        print(f"[LiDAR] No se pudo inicializar en {port} (tipo={cfg.get('tipo_lidar','TOF')}, baud={cfg['baudrate']}).")
        print("[LiDAR] Si el modelo es X4 (sin Pro), prueba en config_lidar.json:")
        print('        "tipo_lidar": "TRIANGLE", "baudrate": 128000')
        print("[LiDAR] Corriendo en modo demo (sin sensor).")
        _modo_demo()
        return

    laser.turnOn()
    scan = ydlidar.LaserScan()
    print(f"[LiDAR] Sensor iniciado. Construyendo fondo ({cfg['background_frames']} frames)...")

    try:
        while ydlidar.os_isOk():
            if laser.doProcessSimple(scan):
                procesar_scan(scan)
    except KeyboardInterrupt:
        print("\n[LiDAR] Detenido por el usuario.")
    finally:
        laser.turnOff()
        laser.disconnecting()
        print("[LiDAR] Sensor desconectado.")


def _modo_demo():
    """
    Modo sin sensor: espera comandos WebSocket para pruebas de la interfaz.
    El servidor WS sigue funcionando — puedes enviar eventos desde la UI.
    """
    print("[Demo] Modo sin sensor activo. Presiona Ctrl+C para salir.")
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("[Demo] Saliendo.")


if __name__ == "__main__":
    if '--demo' in sys.argv:
        # Arrancar solo el WS en modo demo sin intentar el sensor
        save_config(state.config)
        t = threading.Thread(target=run_ws_thread, daemon=True, name="WS-Thread")
        t.start()
        ws_started.wait(timeout=5)
        _modo_demo()
    else:
        main()
