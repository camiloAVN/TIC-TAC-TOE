const { Database } = require('node-sqlite3-wasm');
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'triqui.db');

// Limpiar lock huérfano si el proceso anterior crasheó
const lockPath = dbPath + '.lock';
if (fs.existsSync(lockPath)) {
  fs.rmSync(lockPath, { recursive: true, force: true });
}

const db = new Database(dbPath);

try { db.exec('PRAGMA foreign_keys = ON'); } catch (_) {}

// Crear tablas base
db.exec(`
  CREATE TABLE IF NOT EXISTS companies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER,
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

// Migración: agregar company_id a players si viene de una versión anterior
try {
  const cols = db.prepare("PRAGMA table_info(players)").all().map(c => c.name);
  if (!cols.includes('company_id')) {
    db.exec('ALTER TABLE players ADD COLUMN company_id INTEGER');
  }
} catch (_) {}

module.exports = db;
