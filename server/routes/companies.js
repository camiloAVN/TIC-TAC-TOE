const express = require('express');
const router = express.Router();
const db = require('../db');

// GET /api/companies — listar todas las empresas
router.get('/', (req, res) => {
  try {
    const companies = db.prepare(`
      SELECT c.*, COUNT(p.id) AS player_count
      FROM companies c
      LEFT JOIN players p ON p.company_id = c.id
      GROUP BY c.id
      ORDER BY c.created_at DESC
    `).all();
    res.json(companies);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/companies — crear empresa
router.post('/', (req, res) => {
  const { name } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Nombre requerido' });

  try {
    db.prepare('INSERT INTO companies (name) VALUES (?)').run([name.trim()]);
    const id = db.prepare('SELECT last_insert_rowid() as id').get().id;
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get([id]);
    res.status(201).json(company);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/companies/:id — actualizar nombre
router.put('/:id', (req, res) => {
  const { name } = req.body;
  const { id } = req.params;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Nombre requerido' });

  try {
    db.prepare('UPDATE companies SET name = ? WHERE id = ?').run([name.trim(), id]);
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get([id]);
    res.json(company);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/companies/:id — eliminar empresa y sus jugadores
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  try {
    db.prepare('DELETE FROM players WHERE company_id = ?').run([id]);
    db.prepare('DELETE FROM companies WHERE id = ?').run([id]);
    res.json({ message: 'Empresa eliminada' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/companies/:id/players — registros de jugadores de una empresa
router.get('/:id/players', (req, res) => {
  const { id } = req.params;
  try {
    const players = db.prepare(`
      SELECT id, name, age, email, symbol, created_at
      FROM players
      WHERE company_id = ?
      ORDER BY created_at ASC
    `).all([id]);
    res.json(players);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
