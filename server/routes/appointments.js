const express = require('express');
const router = express.Router();
const db = require('../db');
const { authMiddleware, adminOnly } = require('../middleware/auth');
const { sendNotification } = require('../notifications');

function getWorkSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const s = {};
  rows.forEach(r => { s[r.key] = r.value; });
  return {
    workStart: s.work_start||'09:00', workEnd: s.work_end||'19:00',
    weekendDays: JSON.parse(s.weekend_days||'[]'),
    holidayDates: JSON.parse(s.holiday_dates||'[]'),
    dayOverrides: JSON.parse(s.day_overrides||'{}')
  };
}

function getSetting(key, def='') {
  const row = db.prepare('SELECT value FROM settings WHERE key=?').get(key);
  return row ? row.value : def;
}

function timeToMinutes(t) { const [h,m]=t.split(':').map(Number); return h*60+m; }
function minutesToTime(m) { return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`; }

function getAvailableSlots(date, serviceId, excludeId=null) {
  const service = db.prepare('SELECT * FROM services WHERE id=?').get(serviceId);
  if (!service) return [];
  const { workStart, workEnd, weekendDays, holidayDates, dayOverrides } = getWorkSettings();
  if (holidayDates.includes(date)) return [];
  const dow = new Date(date+'T12:00:00').getDay();
  if (weekendDays.includes(dow)) return [];
  let start=workStart, end=workEnd;
  if (dayOverrides[date]) {
    if (dayOverrides[date].closed) return [];
    start=dayOverrides[date].start||workStart;
    end=dayOverrides[date].end||workEnd;
  }
  return _buildSlots(date, service, timeToMinutes(start), timeToMinutes(end), excludeId, true);
}

function getAdminSlots(date, serviceId, excludeId=null) {
  const service = db.prepare('SELECT * FROM services WHERE id=?').get(serviceId);
  if (!service) return [];
  return _buildSlots(date, service, 0, 24*60, excludeId, false);
}

function _buildSlots(date, service, startMin, endMin, excludeId, applyAdvance) {
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  let minSlotMin = startMin;
  if (applyAdvance && date === todayStr) {
    const advanceMin = Number(getSetting('booking_advance_minutes', '90'));
    minSlotMin = Math.max(startMin, now.getHours()*60 + now.getMinutes() + advanceMin);
  }
  let q = `SELECT a.start_time, s.duration_minutes FROM appointments a JOIN services s ON a.service_id=s.id WHERE a.appointment_date=? AND a.status IN ('pending','confirmed','cancel_request')`;
  const params = [date];
  if (excludeId) { q+=' AND a.id!=?'; params.push(excludeId); }
  const booked = db.prepare(q).all(...params);
  const slots = [];
  for (let ss=startMin; ss+service.duration_minutes<=endMin; ss+=30) {
    if (ss < minSlotMin) continue;
    const se = ss + service.duration_minutes;
    if (!booked.some(b=>{ const bs=timeToMinutes(b.start_time),be=bs+b.duration_minutes; return ss<be&&se>bs; }))
      slots.push(minutesToTime(ss));
  }
  return slots;
}

const APPT_SELECT = `
  SELECT a.*, u.phone as client_phone, u.name as client_name,
    u.salutation as client_salutation, u.reminder as client_reminder,
    u.confirm_text as client_confirm_text, u.email as client_email,
    s.name as service_name, s.duration_minutes, s.price
  FROM appointments a JOIN users u ON a.user_id=u.id JOIN services s ON a.service_id=s.id
`;

function markCompleted() {
  const today = new Date().toISOString().split('T')[0];
  db.prepare(`UPDATE appointments SET status='completed' WHERE status='confirmed' AND appointment_date<?`).run(today);
}

function buildFromTemplate(appt, templateKey, customText='') {
  let tmpl = getSetting(templateKey, '');
  const appUrl = getSetting('app_url','http://localhost:3000');
  const dateStr = new Date(appt.appointment_date+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
  const link = `${appUrl}/appointment/${appt.id}`;
  return tmpl
    .replace(/{{date}}/g, dateStr).replace(/{{time}}/g, appt.start_time)
    .replace(/{{service}}/g, appt.service_name).replace(/{{duration}}/g, appt.duration_minutes)
    .replace(/{{base_price}}/g, Number(appt.price).toLocaleString('ru-RU'))
    .replace(/{{price}}/g, Number(appt.total_price||appt.price).toLocaleString('ru-RU'))
    .replace(/{{client_name}}/g, appt.client_name||appt.client_phone||'')
    .replace(/{{client_phone}}/g, appt.client_phone||'')
    .replace(/{{salutation}}/g, appt.client_salutation||'')
    .replace(/{{confirm_text}}/g, appt.client_confirm_text||'')
    .replace(/{{reminder}}/g, appt.reminder ? `📌 Напоминание: ${appt.reminder}` : '')
    .replace(/{{link}}/g, link)
    .replace(/{{custom_text}}/g, customText||'');
}

// Отправка клиенту через настроенные каналы
async function sendClientNotification(appt, templateKey, subject, customText='') {
  const methods = JSON.parse(getSetting('notify_methods','[]'));
  if (!methods.length) return { sent: false, channels: [] };

  const email = getSetting('notify_email','');
  const telegram = getSetting('notify_telegram','');
  const phone = getSetting('notify_phone','');

  const text = buildFromTemplate(appt, templateKey, customText);
  const sentChannels = [];

  // Email — отправляем клиенту если есть email
  if (methods.includes('email') && (appt.client_email || email)) {
    try {
      await sendNotification(['email'], { email: appt.client_email || email }, text, subject);
      sentChannels.push('email');
    } catch(e) { console.error('Email error:', e.message); }
  }
  // SMS — клиенту если есть телефон
  if (methods.includes('sms') && appt.client_phone) {
    try {
      await sendNotification(['sms'], { phone: appt.client_phone }, text, subject);
      sentChannels.push('sms');
    } catch(e) { console.error('SMS error:', e.message); }
  }
  // Telegram — администратору (т.к. telegram клиента мы не знаем)
  if (methods.includes('telegram') && telegram) {
    try {
      await sendNotification(['telegram'], { telegram }, text, subject);
      sentChannels.push('telegram');
    } catch(e) { console.error('Telegram error:', e.message); }
  }

  return { sent: sentChannels.length > 0, channels: sentChannels, text };
}

function sendAdminNewBooking(appt) {
  const methods = JSON.parse(getSetting('notify_methods','[]'));
  if (!methods.length) return;
  const email = getSetting('notify_email','');
  const telegram = getSetting('notify_telegram','');
  const phone = getSetting('notify_phone','');
  const text = buildFromTemplate(appt, 'admin_notify_template');
  sendNotification(methods, { email, telegram, phone }, text, 'Новая запись — Manicure Studio');
}

function sendAdminCancelRequest(appt) {
  const methods = JSON.parse(getSetting('notify_methods','[]'));
  if (!methods.length) return;
  const email = getSetting('notify_email','');
  const telegram = getSetting('notify_telegram','');
  const phone = getSetting('notify_phone','');
  const appUrl = getSetting('app_url','http://localhost:3000');
  const dateStr = new Date(appt.appointment_date+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
  const msg = `🔔 Запрос на отмену!\n\nКлиент: ${appt.client_name||appt.client_phone}\nУслуга: ${appt.service_name}\nДата: ${dateStr} в ${appt.start_time}\n\n🔗 ${appUrl}/appointment/${appt.id}`;
  sendNotification(methods, { email, telegram, phone }, msg, 'Запрос на отмену — Manicure Studio');
}

// ============================================================
// МАРШРУТЫ — статичные ПЕРВЫМИ, динамические (:id) — последними
// ============================================================

// GET /api/appointments/available-slots
router.get('/available-slots', authMiddleware, (req, res) => {
  try {
    const { date, serviceId } = req.query;
    if (!date||!serviceId) return res.status(400).json({ error: 'Необходимы date и serviceId' });
    if (date < new Date().toISOString().split('T')[0]) return res.json([]);
    const slots = req.user.role==='admin' ? getAdminSlots(date,serviceId) : getAvailableSlots(date,serviceId);
    res.json(slots);
  } catch(err) { console.error(err); res.status(500).json({ error: 'Ошибка' }); }
});

// GET /api/appointments/by-date?date=YYYY-MM-DD
router.get('/by-date', authMiddleware, adminOnly, (req, res) => {
  try {
    markCompleted();
    const { date } = req.query;
    if (!date) return res.status(400).json({ error: 'Необходим date' });
    res.json(db.prepare(APPT_SELECT+' WHERE a.appointment_date=? ORDER BY a.start_time ASC').all(date));
  } catch(err) { res.status(500).json({ error: 'Ошибка' }); }
});

// GET /api/appointments/tomorrow
router.get('/tomorrow', authMiddleware, adminOnly, (req, res) => {
  try {
    markCompleted();
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate()+1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    const appts = db.prepare(APPT_SELECT+" WHERE a.appointment_date=? AND a.status IN ('pending','confirmed') ORDER BY a.start_time ASC").all(tomorrowStr);
    res.json(appts);
  } catch(err) { console.error(err); res.status(500).json({ error: 'Ошибка' }); }
});

// GET /api/appointments (список)
router.get('/', authMiddleware, (req, res) => {
  try {
    markCompleted();
    const { status, month } = req.query;
    const isAdmin = req.user.role==='admin';
    let q = APPT_SELECT+' WHERE 1=1';
    const params = [];
    if (!isAdmin) { q+=' AND a.user_id=?'; params.push(req.user.id); }
    if (status&&status!=='all') { q+=' AND a.status=?'; params.push(status); }
    if (month) { q+=` AND strftime('%Y-%m',a.appointment_date)=?`; params.push(month); }
    q+=' ORDER BY a.appointment_date ASC, a.start_time ASC';
    res.json(db.prepare(q).all(...params));
  } catch(err) { console.error(err); res.status(500).json({ error: 'Ошибка' }); }
});

// POST /api/appointments (клиент)
router.post('/', authMiddleware, (req, res) => {
  try {
    const { serviceId, date, time } = req.body;
    if (!serviceId||!date||!time) return res.status(400).json({ error: 'Необходимы serviceId, date и time' });
    const today = new Date().toISOString().split('T')[0];
    if (date<today) return res.status(400).json({ error: 'Нельзя записаться на прошедшую дату' });
    const service = db.prepare('SELECT * FROM services WHERE id=? AND is_active=1').get(serviceId);
    if (!service) return res.status(404).json({ error: 'Услуга не найдена' });
    const slots = getAvailableSlots(date, serviceId);
    if (!slots.includes(time)) {
      const adv = Number(getSetting('booking_advance_minutes','90'));
      const advText = adv>=60 ? Math.round(adv/60*10)/10+' ч' : adv+' мин';
      return res.status(409).json({ error: date===today ? 'Запись на сегодня возможна не ранее чем за '+advText+' до начала.' : 'Этот слот уже занят' });
    }
    const userRow = db.prepare('SELECT reminder FROM users WHERE id=?').get(req.user.id);
    const result = db.prepare(`INSERT INTO appointments (user_id,service_id,appointment_date,start_time,status,total_price,reminder) VALUES (?,?,?,?,'pending',?,?)`).run(req.user.id,serviceId,date,time,service.price,userRow?.reminder||'');
    const appt = db.prepare(APPT_SELECT+' WHERE a.id=?').get(result.lastInsertRowid);
    sendAdminNewBooking(appt);
    res.status(201).json(appt);
  } catch(err) { console.error(err); res.status(500).json({ error: 'Ошибка создания' }); }
});

// POST /api/appointments/admin (ручная запись)
router.post('/admin', authMiddleware, adminOnly, (req, res) => {
  try {
    const { clientPhone, serviceId, date, time, admin_notes } = req.body;
    if (!clientPhone||!serviceId||!date||!time) return res.status(400).json({ error: 'Необходимы все поля' });
    const digits = clientPhone.replace(/\D/g,'');
    const client = db.prepare('SELECT * FROM users WHERE phone=?').get(digits||clientPhone);
    if (!client) return res.status(404).json({ error: 'Клиент не найден' });
    const service = db.prepare('SELECT * FROM services WHERE id=?').get(serviceId);
    if (!service) return res.status(404).json({ error: 'Услуга не найдена' });
    const booked = db.prepare(`SELECT a.start_time,s.duration_minutes FROM appointments a JOIN services s ON a.service_id=s.id WHERE a.appointment_date=? AND a.status IN ('pending','confirmed','cancel_request')`).all(date);
    const ss=timeToMinutes(time), se=ss+service.duration_minutes;
    if (booked.some(b=>{ const bs=timeToMinutes(b.start_time),be=bs+b.duration_minutes; return ss<be&&se>bs; }))
      return res.status(409).json({ error: 'На это время уже есть запись' });
    const result = db.prepare(`INSERT INTO appointments (user_id,service_id,appointment_date,start_time,status,total_price,admin_notes,reminder) VALUES (?,?,?,?,'confirmed',?,?,?)`).run(client.id,serviceId,date,time,service.price,admin_notes||'',client.reminder||'');
    const appt = db.prepare(APPT_SELECT+' WHERE a.id=?').get(result.lastInsertRowid);
    res.status(201).json(appt);
  } catch(err) { console.error(err); res.status(500).json({ error: 'Ошибка создания' }); }
});

// GET /api/appointments/:id — ПОСЛЕ всех статичных маршрутов!
router.get('/:id', authMiddleware, (req, res) => {
  try {
    markCompleted();
    const appt = db.prepare(APPT_SELECT+' WHERE a.id=?').get(req.params.id);
    if (!appt) return res.status(404).json({ error: 'Не найдена' });
    if (req.user.role!=='admin'&&appt.user_id!==req.user.id) return res.status(403).json({ error: 'Нет доступа' });
    res.json(appt);
  } catch(err) { res.status(500).json({ error: 'Ошибка' }); }
});

// PUT /api/appointments/:id
router.put('/:id', authMiddleware, (req, res) => {
  try {
    const { id } = req.params;
    const { status, total_price, admin_notes, reminder } = req.body;
    const isAdmin = req.user.role==='admin';
    const appt = db.prepare('SELECT * FROM appointments WHERE id=?').get(id);
    if (!appt) return res.status(404).json({ error: 'Не найдена' });

    if (isAdmin) {
      const allowed = ['pending','confirmed','cancelled','completed'];
      if (status&&!allowed.includes(status)) return res.status(400).json({ error: 'Недопустимый статус' });
      const newReminder = reminder!==undefined ? reminder : appt.reminder;
      db.prepare('UPDATE appointments SET status=?,total_price=?,admin_notes=?,reminder=? WHERE id=?').run(
        status||appt.status, total_price!==undefined?total_price:appt.total_price,
        admin_notes!==undefined?admin_notes:appt.admin_notes, newReminder, id
      );
      if (reminder!==undefined) db.prepare('UPDATE users SET reminder=? WHERE id=?').run(newReminder, appt.user_id);
    } else {
      if (appt.user_id!==req.user.id) return res.status(403).json({ error: 'Нет доступа' });
      if (status==='cancelled'&&appt.status==='pending') {
        db.prepare('UPDATE appointments SET status=? WHERE id=?').run('cancelled', id);
      } else if (status==='cancel_request'&&appt.status==='confirmed') {
        db.prepare('UPDATE appointments SET status=? WHERE id=?').run('cancel_request', id);
        const full = db.prepare(APPT_SELECT+' WHERE a.id=?').get(id);
        if (full) sendAdminCancelRequest(full);
      } else return res.status(400).json({ error: 'Недопустимое действие' });
    }
    res.json(db.prepare(APPT_SELECT+' WHERE a.id=?').get(id));
  } catch(err) { console.error(err); res.status(500).json({ error: 'Ошибка' }); }
});

// POST /api/appointments/:id/notification — уведомление клиенту (подтверждение/отмена)
router.post('/:id/notification', authMiddleware, adminOnly, async (req, res) => {
  try {
    const appt = db.prepare(APPT_SELECT+' WHERE a.id=?').get(req.params.id);
    if (!appt) return res.status(404).json({ error: 'Не найдена' });
    const templateKey = req.body.type==='cancel' ? 'cancel_template' : 'notify_template';
    const subject = req.body.type==='cancel' ? 'Отмена записи — Manicure Studio' : 'Подтверждение записи — Manicure Studio';
    const text = buildFromTemplate(appt, templateKey, req.body.custom_text||'');

    // Автоотправка если настроены каналы
    let autoSent = { sent: false, channels: [] };
    if (req.body.autoSend) {
      autoSent = await sendClientNotification(appt, templateKey, subject, req.body.custom_text||'');
    }
    res.json({ text, autoSent });
  } catch(err) { res.status(500).json({ error: 'Ошибка' }); }
});

// POST /api/appointments/:id/reminder-notification — напоминание клиенту
router.post('/:id/reminder-notification', authMiddleware, adminOnly, async (req, res) => {
  try {
    const appt = db.prepare(APPT_SELECT+' WHERE a.id=?').get(req.params.id);
    if (!appt) return res.status(404).json({ error: 'Не найдена' });
    const text = buildFromTemplate(appt, 'reminder_template', req.body.custom_text||'');

    let autoSent = { sent: false, channels: [] };
    if (req.body.autoSend) {
      autoSent = await sendClientNotification(appt, 'reminder_template', 'Напоминание о записи — Manicure Studio', req.body.custom_text||'');
      // Помечаем что уведомление отправлено
      if (autoSent.sent) {
        db.prepare('UPDATE appointments SET reminder_sent=1 WHERE id=?').run(req.params.id);
      }
    }
    res.json({ text, autoSent });
  } catch(err) { res.status(500).json({ error: 'Ошибка' }); }
});

// POST /api/appointments/:id/mark-reminder-sent — вручную отметить что уведомление отправлено
router.post('/:id/mark-reminder-sent', authMiddleware, adminOnly, (req, res) => {
  try {
    const { sent } = req.body; // true или false
    db.prepare('UPDATE appointments SET reminder_sent=? WHERE id=?').run(sent?1:0, req.params.id);
    res.json(db.prepare(APPT_SELECT+' WHERE a.id=?').get(req.params.id));
  } catch(err) { res.status(500).json({ error: 'Ошибка' }); }
});

module.exports = router;
