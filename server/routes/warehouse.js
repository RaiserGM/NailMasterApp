// routes/warehouse.js — Склад материалов
const express = require('express');
const router = express.Router();
const db = require('../db');
const { authMiddleware, adminOnly } = require('../middleware/auth');

// GET /api/warehouse — список всех позиций
router.get('/', authMiddleware, adminOnly, (req, res) => {
  try {
    const items = db.prepare('SELECT * FROM warehouse ORDER BY category, name').all();
    res.json(items);
  } catch(err) { res.status(500).json({ error: 'Ошибка' }); }
});

// GET /api/warehouse/:id/log — история операций
router.get('/:id/log', authMiddleware, adminOnly, (req, res) => {
  try {
    const log = db.prepare('SELECT * FROM warehouse_log WHERE item_id=? ORDER BY created_at DESC LIMIT 50').all(req.params.id);
    res.json(log);
  } catch(err) { res.status(500).json({ error: 'Ошибка' }); }
});

// POST /api/warehouse — добавить позицию
router.post('/', authMiddleware, adminOnly, (req, res) => {
  try {
    const { name, category, unit, quantity, min_quantity, cost_per_unit, notes } = req.body;
    if (!name) return res.status(400).json({ error: 'Введите название' });
    const result = db.prepare(`
      INSERT INTO warehouse (name,category,unit,quantity,min_quantity,cost_per_unit,notes)
      VALUES (?,?,?,?,?,?,?)
    `).run(name.trim(), category||'', unit||'шт', Number(quantity)||0, Number(min_quantity)||0, Number(cost_per_unit)||0, notes||'');
    const item = db.prepare('SELECT * FROM warehouse WHERE id=?').get(result.lastInsertRowid);
    // Лог начального остатка
    if (Number(quantity) > 0) {
      db.prepare('INSERT INTO warehouse_log (item_id,operation,quantity,comment) VALUES (?,?,?,?)').run(item.id, 'in', Number(quantity), 'Начальный остаток');
    }
    res.status(201).json(item);
  } catch(err) { console.error(err); res.status(500).json({ error: 'Ошибка создания' }); }
});

// PUT /api/warehouse/:id — обновить позицию
router.put('/:id', authMiddleware, adminOnly, (req, res) => {
  try {
    const { id } = req.params;
    const { name, category, unit, min_quantity, cost_per_unit, notes } = req.body;
    const item = db.prepare('SELECT * FROM warehouse WHERE id=?').get(id);
    if (!item) return res.status(404).json({ error: 'Позиция не найдена' });
    db.prepare(`
      UPDATE warehouse SET name=?,category=?,unit=?,min_quantity=?,cost_per_unit=?,notes=?,updated_at=CURRENT_TIMESTAMP WHERE id=?
    `).run(
      name||item.name, category??item.category, unit||item.unit,
      min_quantity??item.min_quantity, cost_per_unit??item.cost_per_unit,
      notes??item.notes, id
    );
    res.json(db.prepare('SELECT * FROM warehouse WHERE id=?').get(id));
  } catch(err) { res.status(500).json({ error: 'Ошибка обновления' }); }
});

// POST /api/warehouse/:id/operation — приход/расход
router.post('/:id/operation', authMiddleware, adminOnly, (req, res) => {
  try {
    const { id } = req.params;
    const { operation, quantity, comment } = req.body; // operation: 'in'|'out'|'adjust'
    if (!['in','out','adjust'].includes(operation)) return res.status(400).json({ error: 'Тип: in, out, adjust' });
    if (!quantity || Number(quantity) <= 0) return res.status(400).json({ error: 'Количество должно быть > 0' });

    const item = db.prepare('SELECT * FROM warehouse WHERE id=?').get(id);
    if (!item) return res.status(404).json({ error: 'Позиция не найдена' });

    let newQty;
    if (operation==='in') newQty = item.quantity + Number(quantity);
    else if (operation==='out') {
      if (item.quantity < Number(quantity)) return res.status(400).json({ error: 'Недостаточно на складе' });
      newQty = item.quantity - Number(quantity);
    } else { // adjust — установить точное значение
      newQty = Number(quantity);
    }

    db.prepare('UPDATE warehouse SET quantity=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(newQty, id);
    db.prepare('INSERT INTO warehouse_log (item_id,operation,quantity,comment) VALUES (?,?,?,?)').run(id, operation, Number(quantity), comment||'');

    res.json(db.prepare('SELECT * FROM warehouse WHERE id=?').get(id));
  } catch(err) { res.status(500).json({ error: 'Ошибка операции' }); }
});

// DELETE /api/warehouse/:id
router.delete('/:id', authMiddleware, adminOnly, (req, res) => {
  try {
    db.prepare('DELETE FROM warehouse_log WHERE item_id=?').run(req.params.id);
    db.prepare('DELETE FROM warehouse WHERE id=?').run(req.params.id);
    res.json({ message: 'Удалено' });
  } catch(err) { res.status(500).json({ error: 'Ошибка удаления' }); }
});

module.exports = router;
