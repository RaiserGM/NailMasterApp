const express = require('express');
const router = express.Router();
const db = require('../db');
const { authMiddleware, adminOnly } = require('../middleware/auth');

function getAllSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const s = {};
  rows.forEach(r => { try { s[r.key]=JSON.parse(r.value); } catch { s[r.key]=r.value; } });
  return s;
}

router.get('/', authMiddleware, (req, res) => {
  try { res.json(getAllSettings()); }
  catch(err) { res.status(500).json({ error: 'Ошибка' }); }
});

router.put('/', authMiddleware, adminOnly, (req, res) => {
  try {
    const { work_start, work_end, weekend_days, holiday_dates, day_overrides,
            notify_email, notify_telegram, notify_phone, notify_methods,
            notify_template, cancel_template, admin_notify_template, app_url } = req.body;
    const upsert = db.prepare(`INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`);
    if (work_start!==undefined) upsert.run('work_start', work_start);
    if (work_end!==undefined) upsert.run('work_end', work_end);
    if (weekend_days!==undefined) upsert.run('weekend_days', JSON.stringify(weekend_days));
    if (holiday_dates!==undefined) upsert.run('holiday_dates', JSON.stringify(holiday_dates));
    if (day_overrides!==undefined) upsert.run('day_overrides', JSON.stringify(day_overrides));
    if (notify_email!==undefined) upsert.run('notify_email', notify_email);
    if (notify_telegram!==undefined) upsert.run('notify_telegram', notify_telegram);
    if (notify_phone!==undefined) upsert.run('notify_phone', notify_phone);
    if (notify_methods!==undefined) upsert.run('notify_methods', JSON.stringify(notify_methods));
    if (notify_template!==undefined) upsert.run('notify_template', notify_template);
    if (cancel_template!==undefined) upsert.run('cancel_template', cancel_template);
    const { reminder_popup_enabled, booking_advance_minutes } = req.body;
    if (reminder_popup_enabled!==undefined) upsert.run('reminder_popup_enabled', String(reminder_popup_enabled));
    if (booking_advance_minutes!==undefined) upsert.run('booking_advance_minutes', String(booking_advance_minutes));
    const { reminder_template } = req.body;
    if (reminder_template!==undefined) upsert.run('reminder_template', reminder_template);
    if (admin_notify_template!==undefined) upsert.run('admin_notify_template', admin_notify_template);
    if (app_url!==undefined) upsert.run('app_url', app_url);
    res.json(getAllSettings());
  } catch(err) { console.error(err); res.status(500).json({ error: 'Ошибка сохранения' }); }
});

module.exports = router;
