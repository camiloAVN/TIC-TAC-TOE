const express = require('express');
const router = express.Router();
const db = require('../db');

// POST /api/players — Registrar un jugador
router.post('/', (req, res) => {
  const { name, age, email, symbol } = req.body;

  if (!name || !age || !email || !symbol) {
    return res.status(400).json({ error: 'Faltan campos requeridos' });
  }

  try {
    const stmt = db.prepare(
      'INSERT INTO players (name, age, email, symbol) VALUES (?, ?, ?, ?)'
    );
    stmt.run([name, age, email, symbol]);
    const lastId = db.prepare('SELECT last_insert_rowid() as id').get().id;
    const player = db.prepare('SELECT * FROM players WHERE id = ?').get([lastId]);
    res.status(201).json(player);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
