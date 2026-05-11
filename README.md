# TRIQUI — Interfaz Futurista

Juego de triqui (tic-tac-toe) con estética cyberpunk diseñado para pantallas LED modulares de gran formato. Se controla con clic de mouse o con un balón detectado por sensor LiDAR vía WebSocket.

---

## Requisitos previos

- [Node.js](https://nodejs.org/) v18 o superior
- npm v9 o superior (viene incluido con Node.js)

Verifica tu versión con:

```bash
node -v
npm -v
```

---

## Instalación

Clona el repositorio y desde la carpeta raíz ejecuta:

```bash
npm run install:all
```

Esto instala las dependencias de los tres paquetes: raíz, cliente y servidor.

---

## Correr el proyecto

```bash
npm run dev
```

Esto levanta los dos servicios al mismo tiempo:

| Servicio | URL |
|----------|-----|
| Interfaz (React) | http://localhost:5173 |
| Backend (Express) | http://localhost:3001 |

Abre el navegador en **http://localhost:5173** para jugar.

### Correr por separado (opcional)

```bash
npm run dev:client   # Solo el frontend
npm run dev:server   # Solo el backend
```

---

## Modos de juego

| Modo | Descripción |
|------|-------------|
| **1 Jugador** | Humano vs CPU con algoritmo Minimax (invencible) |
| **2 Jugadores** | Dos jugadores en el mismo equipo, turnos por clic |

---

## Modo offline

Si el backend no está corriendo, el juego funciona igualmente pero **sin guardar historial**. Un indicador en el menú principal muestra si la base de datos está conectada.

---

## Integración con sensor LiDAR

El frontend se conecta automáticamente a `ws://localhost:8765` (script Python del sensor). Si no hay conexión WebSocket, el juego usa clics de mouse como fallback. Un punto en la esquina inferior derecha indica el estado de conexión.

Formato de mensaje esperado del sensor:

```json
{ "event": "ball_detected", "cell": 4 }
```

`cell` es el índice de la casilla del 0 al 8, contando de izquierda a derecha, fila por fila:

```
0 | 1 | 2
---------
3 | 4 | 5
---------
6 | 7 | 8
```

---

## Estructura del proyecto

```
INTERFACE/
├── package.json              ← scripts raíz (dev, install:all)
├── client/                   ← Frontend React + Vite
│   ├── src/
│   │   ├── components/       ← Pantallas y componentes UI
│   │   ├── hooks/            ← useGameLogic, useWebSocket, useCPU
│   │   ├── utils/            ← minimax.js, checkWinner.js, api.js
│   │   ├── context/          ← GameContext (estado global)
│   │   └── styles/           ← global.css, animations.css
│   └── vite.config.js        ← proxy /api → localhost:3001
└── server/                   ← Backend Express + SQLite
    ├── routes/
    │   ├── players.js
    │   └── games.js
    ├── db.js                 ← Inicialización SQLite
    └── index.js              ← Servidor Express (puerto 3001)
```

---

## API REST

| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/api/health` | Estado del servidor |
| `POST` | `/api/players` | Registrar jugador |
| `POST` | `/api/games` | Crear partida |
| `PUT` | `/api/games/:id` | Guardar resultado |
| `GET` | `/api/games` | Historial de partidas |
| `DELETE` | `/api/games` | Limpiar historial |

---

## Solución de problemas comunes

**El servidor no arranca — "database is locked"**

Ocurre si el proceso anterior terminó de forma abrupta. Solución:

```bash
# Eliminar el lock de SQLite (Windows)
rmdir /s /q server\triqui.db.lock

# macOS / Linux
rm -rf server/triqui.db.lock
```

El servidor ya hace esto automáticamente al arrancar, pero si persiste, hazlo manualmente.

**El puerto 3001 ya está en uso**

```bash
# Windows — encontrar y matar el proceso
netstat -ano | findstr :3001
taskkill /PID <numero_pid> /F

# macOS / Linux
lsof -ti :3001 | xargs kill
```

**La página no carga en localhost:5173**

Asegúrate de haber corrido `npm run install:all` antes de `npm run dev`.
