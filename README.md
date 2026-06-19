# 🌸 Manicure Studio — Онлайн-запись

Полноценное веб-приложение для записи клиентов к мастеру маникюра.

## 🚀 Запуск (3 команды)

```bash
# 1. Установить зависимости
npm run install:all

# 2. Запустить сервер + клиент
npm run dev
```

- **Клиент**: http://localhost:3000
- **API сервер**: http://localhost:5000

> Node.js 16+ обязателен. При первом запуске база данных создаётся автоматически.

## 👤 Тестовые аккаунты

| Роль | Логин | Пароль |
|------|-------|--------|
| Администратор | `admin` | `admin123` |
| Клиент | зарегистрируйтесь | — |

## 📁 Структура

```
manicure-app/
├── package.json              # npm run dev / install:all
├── server/                   # Node.js + Express + SQLite
│   ├── index.js
│   ├── db.js
│   ├── middleware/auth.js
│   └── routes/
│       ├── auth.js           # /api/auth/*
│       ├── services.js       # /api/services
│       ├── appointments.js   # /api/appointments
│       ├── users.js          # /api/users
│       └── settings.js       # /api/settings
└── client/                   # React SPA
    └── src/
        ├── App.js
        ├── context/AuthContext.js
        ├── hooks/useApi.js
        ├── components/       # Navbar, Calendar, StatusBadge
        └── pages/
            ├── HomePage.js
            ├── LoginPage.js       # вход / регистрация с именем
            ├── BookingPage.js     # 3-шаговая запись
            ├── MyAppointmentsPage.js
            ├── ProfilePage.js     # имя, смена пароля
            └── admin/
                ├── AdminAppointmentsPage.js
                ├── AdminServicesPage.js
                ├── AdminUsersPage.js      # создание/блокировка аккаунтов
                └── AdminSettingsPage.js  # календарь выходных и часов
```

## ⚙️ Функциональность

**Клиент:** регистрация с именем · пошаговая запись · история · профиль · смена пароля  
**Администратор:** управление записями · услугами · аккаунтами · рабочим временем  
**Настройки времени:** выходные дни недели · конкретные даты-выходные · индивидуальные часы по дате

## ❗ Решение проблем

```bash
# Порт занят — изменить порт сервера
PORT=5001 npm run server

# Сбросить базу данных
rm server/manicure.db

# Пересобрать better-sqlite3 (если ошибка при установке)
cd server && npm install --build-from-source better-sqlite3
```
