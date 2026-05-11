const express = require('express');
const router = express.Router();
const db = require('../db');

// POST /api/games — Crear una partida nueva
router.post('/', (req, res) => {
  const { player1_id, player2_id, mode } = req.body;

  if (!player1_id || !mode) {
    return res.status(400).json({ error: 'Faltan campos requeridos' });
  }

  try {
    const stmt = db.prepare(
      'INSERT INTO games (player1_id, player2_id, mode) VALUES (?, ?, ?)'
    );
    stmt.run([player1_id, player2_id || null, mode]);
    const lastId = db.prepare('SELECT last_insert_rowid() as id').get().id;
    res.status(201).json({ game_id: lastId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/games/:id — Actualizar resultado de una partida
router.put('/:id', (req, res) => {
  const { winner_id, result, moves } = req.body;
  const { id } = req.params;

  try {
    const stmt = db.prepare(
      'UPDATE games SET winner_id = ?, result = ?, moves = ? WHERE id = ?'
    );
    stmt.run([winner_id || null, result, JSON.stringify(moves), id]);
    const game = db.prepare('SELECT * FROM games WHERE id = ?').get([id]);
    res.json(game);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/games — Historial de partidas con nombres de jugadores
router.get('/', (req, res) => {
  try {
    const games = db.prepare(`
      SELECT
        g.id,
        g.mode,
        g.result,
        g.moves,
        g.created_at,
        p1.name AS player1_name,
        p1.symbol AS player1_symbol,
        p2.name AS player2_name,
        p2.symbol AS player2_symbol,
        pw.name AS winner_name
      FROM games g
      LEFT JOIN players p1 ON g.player1_id = p1.id
      LEFT JOIN players p2 ON g.player2_id = p2.id
      LEFT JOIN players pw ON g.winner_id = pw.id
      ORDER BY g.created_at DESC
      LIMIT 50
    `).all();
    res.json(games);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/games — Limpiar historial
router.delete('/', (req, res) => {
  try {
    db.exec('DELETE FROM games');
    db.exec('DELETE FROM players');
    res.json({ message: 'Historial eliminado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
