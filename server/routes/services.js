const express = require('express');
const router = express.Router();
const db = require('../db');
const { authMiddleware, adminOnly } = require('../middleware/auth');

// GET /api/services
router.get('/', (req, res) => {
  try {
    const services = db.prepare('SELECT * FROM services WHERE is_active=1 ORDER BY id').all();
    res.json(services);
  } catch(err) { res.status(500).json({ error: 'Ошибка получения услуг' }); }
});

// GET /api/services/:id — детали + расходники
router.get('/:id', authMiddleware, adminOnly, (req, res) => {
  try {
    const service = db.prepare('SELECT * FROM services WHERE id=?').get(req.params.id);
    if (!service) return res.status(404).json({ error: 'Услуга не найдена' });
    const supplies = db.prepare('SELECT * FROM service_supplies WHERE service_id=? ORDER BY id').all(req.params.id);
    res.json({ ...service, supplies });
  } catch(err) { res.status(500).json({ error: 'Ошибка' }); }
});

// POST /api/services
router.post('/', authMiddleware, adminOnly, (req, res) => {
  try {
    const { name, description, duration_minutes, price, supplies } = req.body;
    if (!name || !duration_minutes || price === undefined) return res.status(400).json({ error: 'Обязательны: название, длительность, цена' });
    if (duration_minutes < 15 || duration_minutes > 480) return res.status(400).json({ error: 'Длительность от 15 до 480 мин' });
    if (price < 0) return res.status(400).json({ error: 'Цена не может быть отрицательной' });

    const result = db.prepare(`INSERT INTO services (name,description,duration_minutes,price) VALUES (?,?,?,?)`).run(name.trim(), description?.trim()||'', duration_minutes, price);
    const id = result.lastInsertRowid;

    if (supplies && supplies.length > 0) saveSupplies(id, supplies);

    const service = db.prepare('SELECT * FROM services WHERE id=?').get(id);
    const savedSupplies = db.prepare('SELECT * FROM service_supplies WHERE service_id=?').all(id);
    res.status(201).json({ ...service, supplies: savedSupplies });
  } catch(err) { console.error(err); res.status(500).json({ error: 'Ошибка создания' }); }
});

// PUT /api/services/:id
router.put('/:id', authMiddleware, adminOnly, (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, duration_minutes, price, supplies } = req.body;
    const service = db.prepare('SELECT * FROM services WHERE id=?').get(id);
    if (!service) return res.status(404).json({ error: 'Услуга не найдена' });

    db.prepare(`UPDATE services SET name=?,description=?,duration_minutes=?,price=? WHERE id=?`).run(
      name?.trim() || service.name,
      description?.trim() ?? service.description,
      duration_minutes || service.duration_minutes,
      price ?? service.price,
      id
    );

    if (supplies !== undefined) saveSupplies(id, supplies);

    const updated = db.prepare('SELECT * FROM services WHERE id=?').get(id);
    const savedSupplies = db.prepare('SELECT * FROM service_supplies WHERE service_id=?').all(id);
    res.json({ ...updated, supplies: savedSupplies });
  } catch(err) { console.error(err); res.status(500).json({ error: 'Ошибка обновления' }); }
});

// DELETE /api/services/:id
router.delete('/:id', authMiddleware, adminOnly, (req, res) => {
  try {
    const service = db.prepare('SELECT * FROM services WHERE id=?').get(req.params.id);
    if (!service) return res.status(404).json({ error: 'Услуга не найдена' });
    db.prepare('UPDATE services SET is_active=0 WHERE id=?').run(req.params.id);
    res.json({ message: 'Услуга удалена' });
  } catch(err) { res.status(500).json({ error: 'Ошибка удаления' }); }
});

// Сохранение расходников (полная замена)
function saveSupplies(serviceId, supplies) {
  db.prepare('DELETE FROM service_supplies WHERE service_id=?').run(serviceId);
  const ins = db.prepare('INSERT INTO service_supplies (service_id,supply_name,quantity,unit,cost) VALUES (?,?,?,?,?)');
  supplies.forEach(s => {
    if (s.supply_name?.trim()) ins.run(serviceId, s.supply_name.trim(), s.quantity||0, s.unit||'шт', s.cost||0);
  });
}

module.exports = router;
