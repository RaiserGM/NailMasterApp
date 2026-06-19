// routes/auth.js — маршруты регистрации и входа
const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();
const db = require('../db');
const { generateToken, authMiddleware } = require('../middleware/auth');

function normalizePhone(phone) {
  if (phone === 'admin') return 'admin';
  return phone.replace(/\D/g, '');
}

function validatePhone(phone) {
  if (phone === 'admin') return 'admin';
  const digits = normalizePhone(phone);
  if (!/^[78]\d{10}$/.test(digits)) return null;
  return digits;
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { phone, password, confirmPassword, name } = req.body;
    if (!phone || !password || !confirmPassword) return res.status(400).json({ error: 'Все поля обязательны' });
    if (password !== confirmPassword) return res.status(400).json({ error: 'Пароли не совпадают' });
    if (password.length < 6) return res.status(400).json({ error: 'Пароль должен содержать минимум 6 символов' });

    const normalizedPhone = validatePhone(phone);
    if (!normalizedPhone) return res.status(400).json({ error: 'Введите корректный российский номер телефона (11 цифр, начиная с 7 или 8)' });

    const existing = db.prepare('SELECT id FROM users WHERE phone = ?').get(normalizedPhone);
    if (existing) return res.status(409).json({ error: 'Пользователь с таким номером уже зарегистрирован' });

    const passwordHash = await bcrypt.hash(password, 10);
    const result = db.prepare('INSERT INTO users (phone, password_hash, role, name) VALUES (?, ?, ?, ?)').run(normalizedPhone, passwordHash, 'client', (name || '').trim());

    const user = { id: result.lastInsertRowid, phone: normalizedPhone, role: 'client', name: (name || '').trim() };
    const token = generateToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    console.error('Ошибка регистрации:', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { phone, password } = req.body;
    if (!phone || !password) return res.status(400).json({ error: 'Введите номер телефона и пароль' });

    const normalizedPhone = normalizePhone(phone);
    const user = db.prepare('SELECT * FROM users WHERE phone = ?').get(normalizedPhone);
    if (!user) return res.status(401).json({ error: 'Неверный номер телефона или пароль' });
    if (user.is_active === 0) return res.status(403).json({ error: 'Аккаунт заблокирован. Обратитесь к администратору' });

    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) return res.status(401).json({ error: 'Неверный номер телефона или пароль' });

    const token = generateToken(user);
    res.json({ token, user: { id: user.id, phone: user.phone, role: user.role, name: user.name || '' } });
  } catch (err) {
    console.error('Ошибка входа:', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

// GET /api/auth/me — получить данные текущего пользователя
router.get('/me', authMiddleware, (req, res) => {
  const user = db.prepare('SELECT id, phone, role, name, created_at FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
  res.json(user);
});

// PUT /api/auth/me — обновить имя (и пароль) текущего пользователя
router.put('/me', authMiddleware, async (req, res) => {
  try {
    const { name, currentPassword, newPassword } = req.body;
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (!user) return res.status(404).json({ error: 'Пользователь не найден' });

    // Обновляем имя
    const newName = name !== undefined ? name.trim() : user.name;

    // Смена пароля если передана
    let newHash = user.password_hash;
    if (newPassword) {
      if (!currentPassword) return res.status(400).json({ error: 'Введите текущий пароль' });
      const valid = await bcrypt.compare(currentPassword, user.password_hash);
      if (!valid) return res.status(400).json({ error: 'Текущий пароль неверен' });
      if (newPassword.length < 6) return res.status(400).json({ error: 'Новый пароль должен быть минимум 6 символов' });
      newHash = await bcrypt.hash(newPassword, 10);
    }

    const { email, telegram, whatsapp, max_id } = req.body;
    const u2 = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
    db.prepare('UPDATE users SET name=?,password_hash=?,email=?,telegram=?,whatsapp=?,max_id=? WHERE id=?').run(
      newName, newHash,
      email!==undefined?email:(u2.email||''),
      telegram!==undefined?telegram:(u2.telegram||''),
      whatsapp!==undefined?whatsapp:(u2.whatsapp||''),
      max_id!==undefined?max_id:(u2.max_id||''),
      req.user.id
    );
    const updated = db.prepare('SELECT id,phone,role,name,email,telegram,whatsapp,max_id FROM users WHERE id=?').get(req.user.id);
    res.json(updated);
  } catch (err) {
    console.error('Ошибка обновления профиля:', err);
    res.status(500).json({ error: 'Ошибка обновления профиля' });
  }
});

module.exports = router;
