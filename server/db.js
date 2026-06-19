const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');
const db = new Database(path.join(__dirname, 'manicure.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'client', name TEXT DEFAULT '',
    salutation TEXT DEFAULT '', is_active INTEGER DEFAULT 1,
    notes TEXT DEFAULT '', reminder TEXT DEFAULT '',
    confirm_text TEXT DEFAULT '', email TEXT DEFAULT '',
    telegram TEXT DEFAULT '', whatsapp TEXT DEFAULT '',
    max_id TEXT DEFAULT '', created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
    description TEXT DEFAULT '', duration_minutes INTEGER NOT NULL,
    price REAL NOT NULL, is_active INTEGER DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS service_supplies (
    id INTEGER PRIMARY KEY AUTOINCREMENT, service_id INTEGER NOT NULL,
    supply_name TEXT NOT NULL, quantity REAL NOT NULL DEFAULT 0,
    unit TEXT DEFAULT 'шт', cost REAL DEFAULT 0,
    FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS design_types (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
    category TEXT DEFAULT '', description TEXT DEFAULT '', is_active INTEGER DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS client_preferences (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
    service_id INTEGER, type TEXT NOT NULL DEFAULT 'design',
    value TEXT NOT NULL, notes TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE SET NULL
  );
  CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
    service_id INTEGER NOT NULL, appointment_date TEXT NOT NULL,
    start_time TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
    total_price REAL, admin_notes TEXT DEFAULT '',
    reminder TEXT DEFAULT '', reminder_sent INTEGER DEFAULT 0,
    materials_used TEXT DEFAULT '[]',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (service_id) REFERENCES services(id)
  );
  CREATE TABLE IF NOT EXISTS warehouse (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
    category TEXT DEFAULT '', unit TEXT DEFAULT 'шт',
    quantity REAL NOT NULL DEFAULT 0, min_quantity REAL DEFAULT 0,
    cost_per_unit REAL DEFAULT 0, notes TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS warehouse_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT, item_id INTEGER NOT NULL,
    operation TEXT NOT NULL, quantity REAL NOT NULL,
    comment TEXT DEFAULT '', created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES warehouse(id)
  );
  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT UNIQUE NOT NULL, value TEXT NOT NULL
  );
`);

[
  `ALTER TABLE users ADD COLUMN name TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN salutation TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN is_active INTEGER DEFAULT 1`,
  `ALTER TABLE users ADD COLUMN notes TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN reminder TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN confirm_text TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN email TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN telegram TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN whatsapp TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN max_id TEXT DEFAULT ''`,
  `ALTER TABLE appointments ADD COLUMN total_price REAL`,
  `ALTER TABLE appointments ADD COLUMN admin_notes TEXT DEFAULT ''`,
  `ALTER TABLE appointments ADD COLUMN reminder TEXT DEFAULT ''`,
  `ALTER TABLE appointments ADD COLUMN reminder_sent INTEGER DEFAULT 0`,
  `ALTER TABLE appointments ADD COLUMN materials_used TEXT DEFAULT '[]'`,
].forEach(sql => { try { db.exec(sql); } catch(e) {} });

const i = db.prepare(`INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)`);
i.run('work_start','09:00'); i.run('work_end','19:00');
i.run('weekend_days','[]'); i.run('holiday_dates','[]');
i.run('day_overrides','{}');
i.run('notify_email',''); i.run('notify_telegram',''); i.run('notify_phone','');
i.run('notify_template',`🌸 Manicure Studio\n\n{{salutation}} {{client_name}},\n\nЗапись подтверждена:\n📅 {{date}} 🕐 {{time}}\n💅 {{service}} ({{duration}} мин)\n💰 {{price}} ₽\n\n{{confirm_text}}\n{{custom_text}}\n🔗 {{link}}\n\nЖдём вас! 💕`);
i.run('cancel_template',`🌸 Manicure Studio\n\n{{salutation}} {{client_name}},\n\nЗапись отменена:\n📅 {{date}} 🕐 {{time}}\n💅 {{service}}\n\n{{custom_text}}\n\nБудем рады видеть снова! 💕`);
i.run('admin_notify_template',`🌸 Новая запись!\n\n👤 {{client_name}} ({{client_phone}})\n💅 {{service}}\n📅 {{date}} 🕐 {{time}}\n⏱ {{duration}} мин · 💰 {{price}} ₽\n{{reminder}}\n\n🔗 {{link}}`);
i.run('reminder_template',`🌸 Manicure Studio\n\n{{salutation}} {{client_name}}, напоминаем!\n\n📅 Завтра: {{date}} 🕐 {{time}}\n💅 {{service}} ({{duration}} мин)\n💰 {{price}} ₽\n\n🔗 {{link}}\n\nЖдём вас! 💕`);
i.run('notify_methods','[]');
i.run('app_url','http://localhost:3000');
i.run('reminder_popup_enabled','1');
i.run('booking_advance_minutes','90');
i.run('max_bot_token',''); i.run('max_admin_chat_id','');
i.run('whatsapp_api_url',''); i.run('whatsapp_api_token',''); i.run('whatsapp_phone_id','');

if (!db.prepare('SELECT id FROM users WHERE phone=?').get('admin')) {
  db.prepare('INSERT INTO users (phone,password_hash,role,name) VALUES (?,?,?,?)').run('admin',bcrypt.hashSync('admin123',10),'admin','Администратор');
  console.log('✅ admin / admin123');
}
if (db.prepare('SELECT COUNT(*) as c FROM services').get().c===0) {
  const ins=db.prepare('INSERT INTO services (name,description,duration_minutes,price) VALUES (?,?,?,?)');
  ins.run('Маникюр классический','Обработка кутикулы, придание формы, нанесение базы и лака',60,1500);
  ins.run('Педикюр','Обработка стоп, кутикулы, придание формы, нанесение лака',90,2000);
  ins.run('Наращивание ногтей','Наращивание на типсы, покрытие гель-лаком',120,3000);
  ins.run('Маникюр + гель-лак','Классическая обработка с покрытием гель-лаком',75,2200);
}
if (db.prepare('SELECT COUNT(*) as c FROM design_types').get().c===0) {
  const ins=db.prepare('INSERT INTO design_types (name,category) VALUES (?,?)');
  ['Однотонный','Французский маникюр'].forEach(n=>ins.run(n,'Классика'));
  ['Омбре','Градиент'].forEach(n=>ins.run(n,'Градиент'));
  ['Цветочный','Геометрия'].forEach(n=>ins.run(n,'Арт'));
  ['Стразы и декор'].forEach(n=>ins.run(n,'Декор'));
  ['Кошачий глаз','Глиттер'].forEach(n=>ins.run(n,'Эффекты'));
  console.log('✅ Дизайны добавлены');
}

module.exports = db;
