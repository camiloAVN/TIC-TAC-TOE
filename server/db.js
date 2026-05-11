const { Database } = require('node-sqlite3-wasm');
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'triqui.db');

// node-sqlite3-wasm usa un directorio .lock para controlar acceso.
// Si el proceso anterior crasheó sin liberarlo, el siguiente arranque falla.
// Lo limpiamos aquí al inicio para evitar ese error.
const lockPath = dbPath + '.lock';
if (fs.existsSync(lockPath)) {
  fs.rmSync(lockPath, { recursive: true, force: true });
}

const db = new Database(dbPath);

// Activar integridad referencial (ignorar si el driver no lo soporta)
try { db.exec('PRAGMA foreign_keys = ON'); } catch (_) {}

// Crear tablas si no existen
db.exec(`
  CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    age INTEGER NOT NULL,
    email TEXT NOT NULL,
    symbol TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS games (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player1_id INTEGER,
    player2_id INTEGER,
    mode TEXT NOT NULL,
    winner_id INTEGER,
    result TEXT,
    moves TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

module.exports = db;
