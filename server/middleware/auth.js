// middleware/auth.js — JWT аутентификация и проверка ролей
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'manicure_super_secret_2024';

/**
 * Проверяет JWT токен из заголовка Authorization
 */
function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Необходима авторизация' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload; // { id, phone, role }
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Недействительный или просроченный токен' });
  }
}

/**
 * Проверяет что пользователь является администратором
 */
function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Доступ запрещён. Требуются права администратора' });
  }
  next();
}

/**
 * Генерирует JWT токен для пользователя
 */
function generateToken(user) {
  return jwt.sign(
    { id: user.id, phone: user.phone, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

module.exports = { authMiddleware, adminOnly, generateToken };
