# Промт для разработки системы онлайн-записи к мастеру маникюра

## РОЛЬ И ЗАДАЧА

Ты — senior full-stack разработчик. Создай полностью рабочее веб-приложение для онлайн-записи клиентов к мастеру маникюра. Приложение должно работать одной командой `npm run dev` из корня проекта.

---

## ТЕХНИЧЕСКИЙ СТЕК

- **Frontend**: React 18, React Router v6, Context API для состояния
- **Backend**: Node.js + Express
- **База данных**: SQLite (better-sqlite3) — для простоты развёртывания, без внешних зависимостей
- **Стили**: чистый CSS с CSS-переменными, без UI-фреймворков
- **Шрифты**: Playfair Display + Nunito (Google Fonts)
- **Запуск**: concurrently (фронт :3000 + бэк :5000, proxy настроен)

---

## ДИЗАЙН И UI/UX

- Пастельная бьюти-палитра: розовый (#f8b4c8), бежевый (#f7f0e8), белый, кремовый (#faf7f4)
- CSS-переменные для всех цветов, теней, радиусов
- Адаптивная вёрстка: мобильный (снизу выезжающие модалы), десктоп (центрированный контент)
- Все модальные окна: `overflow-y: auto`, `-webkit-overflow-scrolling: touch`, `overscroll-behavior: contain`
- Sticky шапка и футер в модалах (`flex-shrink: 0`), скролл только внутри body
- Анимации: `fadeIn`, `slideUp` при появлении модалов
- Статусы записей цветами: ожидает (оранжевый), подтверждено (зелёный), отменено (красный), запрос отмены (#ff7043), завершено (серый)

---

## БАЗА ДАННЫХ — СХЕМА

### Таблица `users`
```sql
id, phone (unique), password_hash, role (client|admin), name, salutation,
is_active (0|1), notes, reminder, confirm_text, created_at
```

### Таблица `services`
```sql
id, name, description, duration_minutes, price, is_active
```

### Таблица `service_supplies`
```sql
id, service_id (FK), supply_name, quantity, unit, cost
```

### Таблица `appointments`
```sql
id, user_id (FK), service_id (FK), appointment_date (TEXT YYYY-MM-DD),
start_time (TEXT HH:MM), status (pending|confirmed|cancelled|cancel_request|completed),
total_price, admin_notes, reminder, created_at
```

### Таблица `warehouse`
```sql
id, name, category, unit, quantity, min_quantity, cost_per_unit, notes,
created_at, updated_at
```

### Таблица `warehouse_log`
```sql
id, item_id (FK), operation (in|out|adjust), quantity, comment, created_at
```

### Таблица `settings`
```sql
id, key (unique), value
```

**Ключи настроек:**
- `work_start`, `work_end` — рабочие часы (HH:MM)
- `weekend_days` — JSON-массив дней недели (0=вс...6=сб)
- `holiday_dates` — JSON-массив конкретных дат-выходных (YYYY-MM-DD)
- `day_overrides` — JSON-объект `{"YYYY-MM-DD": {"start":"HH:MM","end":"HH:MM","closed":bool}}`
- `booking_advance_minutes` — за сколько минут до начала разрешена запись на сегодня (default: 90)
- `notify_email`, `notify_telegram`, `notify_phone` — контакты администратора
- `notify_methods` — JSON-массив активных каналов `['email','telegram','sms']`
- `notify_template` — шаблон уведомления о подтверждении
- `cancel_template` — шаблон уведомления об отмене
- `admin_notify_template` — шаблон письма администратору о новой записи
- `reminder_template` — шаблон напоминания о записи на завтра
- `app_url` — URL сайта для генерации ссылок (default: http://localhost:3000)
- `reminder_popup_enabled` — показывать попап напоминания при открытии записи ('1'|'0')

**Начальные данные:**
- Администратор: phone=`admin`, password=`admin123`, role=`admin`
- 4 тестовые услуги: Маникюр классический (60 мин, 1500₽), Педикюр (90 мин, 2000₽), Наращивание (120 мин, 3000₽), Маникюр+гель-лак (75 мин, 2200₽)

---

## BACKEND — API ЭНДПОИНТЫ

### Аутентификация `/api/auth`
- `POST /register` — регистрация (phone, password, confirmPassword, name). Телефон: российский формат 11 цифр (7/8...) или 'admin'. Хэш через bcrypt(10). Возвращает JWT.
- `POST /login` — вход. Проверка is_active. Возвращает JWT.
- `GET /me` — данные текущего пользователя (authMiddleware)
- `PUT /me` — обновить имя, смена пароля (currentPassword + newPassword)

### Услуги `/api/services`
- `GET /` — список активных услуг (публичный)
- `GET /:id` — детали + расходники (adminOnly)
- `POST /` — создать (adminOnly), тело: name, description, duration_minutes, price, supplies[]
- `PUT /:id` — обновить (adminOnly), включая supplies[] (полная замена)
- `DELETE /:id` — мягкое удаление is_active=0 (adminOnly)

### Записи `/api/appointments`
- `GET /available-slots?date=&serviceId=` — свободные слоты. Для клиентов — с учётом рабочего времени, выходных, day_overrides и ограничения booking_advance_minutes для сегодня. Для администратора — только проверка конфликтов (весь день).
- `POST /` — создать запись (клиент). Проверка доступности слота. При создании копирует `reminder` из профиля клиента в запись. Отправляет уведомление администратору.
- `GET /` — список записей. Клиент видит только свои, admin — все. Query: `status`, `month` (YYYY-MM).
- `GET /by-date?date=` — все записи на конкретный день (adminOnly)
- `GET /tomorrow` — записи на завтра со статусом pending/confirmed (adminOnly)
- `GET /:id` — детали одной записи
- `PUT /:id` — изменить статус/поля. Admin: status (pending|confirmed|cancelled|completed), total_price, admin_notes, reminder (синхронизируется в профиль клиента). Клиент: cancelled (из pending), cancel_request (из confirmed — отправляет уведомление admin).
- `POST /admin` — ручная запись администратором (без ограничений рабочего времени, только конфликты). Статус сразу confirmed.
- `POST /:id/notification` — сформировать текст уведомления по шаблону. Body: `{type: 'confirm'|'cancel', custom_text}`.
- `POST /:id/reminder-notification` — сформировать текст напоминания о записи. Body: `{custom_text}`.

### Пользователи `/api/users` (adminOnly)
- `GET /` — список всех пользователей с COUNT записей
- `GET /:id/appointments` — история записей клиента
- `POST /` — создать пользователя (phone, password, name, salutation, role, notes, reminder, confirm_text)
- `PUT /:id` — обновить (все поля + newPassword)
- `DELETE /:id` — удалить или заблокировать если есть записи

### Настройки `/api/settings`
- `GET /` — все настройки (авторизован)
- `PUT /` — сохранить (adminOnly). Принимает любое подмножество ключей.

### Склад `/api/warehouse` (adminOnly)
- `GET /` — список позиций, сгруппированных по category
- `GET /:id/log` — история операций позиции (последние 50)
- `POST /` — добавить позицию
- `PUT /:id` — обновить метаданные (не количество)
- `POST /:id/operation` — операция: `{operation: 'in'|'out'|'adjust', quantity, comment}`
- `DELETE /:id` — удалить позицию + лог

### Middleware
- `authMiddleware` — проверка JWT Bearer токена, `req.user = {id, phone, role}`
- `adminOnly` — проверка `req.user.role === 'admin'`

### Уведомления `server/notifications.js`
Модуль с функцией `sendNotification(methods, contacts, message, subject)`.
Три канала с закомментированными блоками для активации:
- Email: nodemailer + SMTP (env: SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS)
- Telegram: fetch к Bot API (env: TELEGRAM_BOT_TOKEN)
- SMS: SMSC.ru axios (env: SMSC_LOGIN, SMSC_PASSWORD)

Без активации все три канала выводят сообщение в `console.log`.

### Шаблоны уведомлений
Переменные для подстановки: `{{date}}`, `{{time}}`, `{{service}}`, `{{duration}}`, `{{base_price}}`, `{{price}}`, `{{client_name}}`, `{{client_phone}}`, `{{salutation}}`, `{{confirm_text}}`, `{{reminder}}`, `{{link}}`, `{{custom_text}}`.

---

## FRONTEND — СТРУКТУРА КОМПОНЕНТОВ

### Общие компоненты (`src/components/`)

**Navbar** — липкий, `backdrop-filter: blur`. Десктоп: ссылки в строке + кнопка выхода. Мобильный: клик на блок пользователя → выпадающее меню со всеми разделами и кнопкой выхода.

**Calendar** — написан с нуля без библиотек. Сетка 7 колонок, правильное смещение (Пн = первый). Подсветка сегодня, выбранного дня, недоступных дней (прошедшие + за пределами 30 дней). Анимация при выборе.

**StatusBadge** — бейдж статуса с иконкой и цветом. Статусы: pending, confirmed, cancelled, cancel_request, completed.

**TemplateEditor** — редактор шаблона с кликабельными переменными. Вставка точно в позицию курсора (`textarea.selectionStart`). Массив тегов `{tag, desc}` рендерится над textarea. Моноширинный шрифт в textarea.

**AppointmentModal** — модальное окно записи. Режимы:
- `admin` — все поля: клиент, услуга/время, итого цена, примечание, напоминание (синхр. с профилем), управление статусом, кнопки уведомлений
- `client` — только услуга/время/цена, кнопки отмены / запроса отмены
- `readonly` — только просмотр (из истории)

При открытии в режиме admin: если у записи есть `reminder` — показывать `ReminderPopup` (оранжевый попап) если `reminder_popup_enabled === '1'`. Закрытие по Escape и клику на оверлей.

**NotificationModal** — формирование и отправка уведомления. Параметр `type: 'confirm'|'cancel'` — определяет шаблон. Дополнительный текст → кнопка «Обновить». Редактируемая textarea с итоговым текстом. Кнопки: 📋 Скопировать, ✈️ Telegram, 💬 WhatsApp, 📳 Viber.

**ServiceModal** — модал создания/редактирования услуги. `<form>` оборачивает весь модал — footer с кнопкой всегда виден. Скролл внутри `.svc-modal-body`. Таблица расходников: добавить/удалить строку, поля name/quantity/unit/cost. Итого: себестоимость, цена, маржа (зелёная/красная).

**UserModal** — модал клиента. Две вкладки: «Данные» и «История записей». В данных: обращение, имя, телефон (readonly при редактировании), роль, пароль, статус, примечание, напоминание (с предупреждением если заполнено), confirm_text. История: кликабельные карточки → открывает AppointmentModal в режиме readonly. Отображает admin_notes и reminder. Форма обёрнута в `<form>`, кнопка «Сохранить» в sticky footer.

### Страницы клиента (`src/pages/`)

**HomePage** — лендинг для неавторизованных: hero-секция, преимущества, CTA.

**LoginPage** — вкладки «Вход» / «Регистрация». Поля: имя (только при регистрации), телефон, пароль. После входа: redirect на `/admin/pending` для admin, `/booking` для client. Поддержка `sessionStorage.getItem('redirect_appointment')` для открытия записи по ссылке.

**BookingPage** — 3-шаговый визард:
1. Список услуг (карточки, подсветка выбранной)
2. Календарь + слоты времени (загружаются при выборе дня, ограничение по advance_minutes для сегодня)
3. Подтверждение (сводка) → «Отправлено на подтверждение»

**MyAppointmentsPage** — записи клиента. Разделы: предстоящие (pending/confirmed/cancel_request) + история. Карточки кликабельны → AppointmentModal в режиме `client`. Кнопка «+ Новая запись».

**ProfilePage** — редактирование имени, смена пароля (через currentPassword). Телефон readonly.

**AppointmentPage** (`/appointment/:id`) — открытие записи по ссылке из уведомления. Авторизация обязательна. Если не авторизован — сохраняет id в sessionStorage, перенаправляет на /login.

### Страницы администратора (`src/pages/admin/`)

**AdminPendingPage** (`/admin/pending`) — **стартовая страница после входа**. Две секции: «Ожидают подтверждения» + «Запросы на отмену». Быстрые кнопки прямо в карточке. Кнопка «Обновить». Бейдж счётчика в заголовке.

**AdminRemindersPage** (`/admin/reminders`) — записи на завтра. Список с временем, клиентом, услугой, ценой, напоминанием. Кнопка «📢 Уведомить» → встроенный модал `ReminderNotifModal` с параметрами записи + текст по шаблону `reminder_template` + кнопки отправки.

**AdminAppointmentsPage** (`/admin/appointments`) — список записей.
- Фильтр по месяцам (навигация стрелками ‹ ›)
- Фильтр по статусам (все / ожидают / подтверждены / запрос отмены / отменены / завершены)
- Два вида: «📅 По дням» (группировка по датам) и «☰ Таблица»
- Клик на строку → AppointmentModal admin
- Форма добавления записи (клиент из datalist, услуга, дата — любая, время)

**AdminCalendarPage** (`/admin/calendar`) — двухколонный layout: слева календарь с цветными точками по статусам, справа список записей на выбранный день. Клик на день → загрузка через `/by-date`. Клик на запись → AppointmentModal admin.

**AdminServicesPage** (`/admin/services`) — сетка карточек услуг. Кнопки «Изменить» / «Удалить» → ServiceModal.

**AdminUsersPage** (`/admin/users`) — таблица клиентов. Поиск по телефону/имени. Отображение: аватар (первая буква), имя, обращение, телефон, роль, кол-во записей, примечание (обрезанное), статус. Клик на строку → UserModal. Кнопки быстрой блокировки и удаления в ячейке.

**AdminWarehousePage** (`/admin/warehouse`) — склад материалов.
- Статистика: позиций, заканчивается (qty ≤ min), стоимость склада
- Поиск + фильтр «заканчивающиеся»
- Группировка по категориям
- Таблица: наименование, остаток (⚠️ если мало), мин. остаток, цена/ед., стоимость
- Кнопки: + приход, − расход, 📋 история операций, ✏️ редактировать
- `OperationModal` — ввод количества и комментария
- `ItemModal` — создание/редактирование позиции

**AdminSettingsPage** (`/admin/settings`) — 6 вкладок:

1. **🕐 График работы**
   - Стандартные рабочие часы (time input)
   - Выходные дни недели (7 кнопок-тоггл)
   - Календарь управления датами: крупные числа (18px), цвета по типу дня:
     - Зелёный (`#e8f5e9`) — рабочий
     - Розово-красный (`#fde8ef`) — выходная дата или closed override
     - Оранжевый (`#fff3e0`) — выходной по дню недели
     - Синий (`#e3f2fd`) — особые часы
   - Клик на дату → модал «Часы работы» (чекбокс «Выходной» или time inputs начало–конец)
   - Список особых дат снизу с кнопкой удаления

2. **📝 Шаблон подтверждения** — TemplateEditor
3. **📝 Шаблон отмены** — TemplateEditor
4. **📧 Письмо администратору** — TemplateEditor
5. **🔔 Напоминание** — TemplateEditor
6. **🌐 Основные**
   - URL сайта (для `{{link}}`)
   - Настройки уведомлений (каналы: Email / Telegram / SMS, поля контактов)
   - Чекбокс показывать попап напоминания
   - Настройка `booking_advance_minutes` (number input + отображение в часах)

Кнопка «💾 Сохранить всё» — sticky в шапке страницы.

---

## ВАЖНЫЕ БИЗНЕС-ПРАВИЛА

1. **Слоты времени**: шаг 30 минут от workStart до workEnd. Слот доступен если не пересекается с другими записями (статус pending/confirmed/cancel_request) с учётом длительности.

2. **Ограничение записи на сегодня**: клиент не может выбрать слот, до которого остаётся менее `booking_advance_minutes` минут. Администратор видит все слоты без этого ограничения.

3. **Статусы записи**: `pending` → `confirmed` (admin) или `cancelled` (admin/client). `confirmed` → `cancel_request` (клиент) или `cancelled` (admin). Любой статус → `completed` — автоматически когда дата записи < сегодня.

4. **Синхронизация reminder**: при изменении поля `reminder` в записи — обновляется в профиле клиента (users.reminder). При создании записи — копируется из профиля клиента.

5. **Ручная запись администратора**: без ограничений рабочего времени. Только проверка конфликтов с существующими записями. Сразу статус `confirmed`.

6. **Мягкое удаление**: услуги — is_active=0. Пользователи с записями — блокировка (is_active=0) вместо удаления.

7. **Уведомления**: при создании записи клиентом — уведомление admin. При cancel_request от клиента — уведомление admin. Оба используют `admin_notify_template`.

---

## СТРУКТУРА ПРОЕКТА И ЗАПУСК

```
manicure-app/
├── package.json              # "dev": "concurrently \"cd server && node index.js\" \"cd client && npm start\""
├── NOTIFICATIONS_SETUP.md    # Инструкция по интеграции Email/Telegram/SMS
├── server/
│   ├── index.js              # Express app, CORS, все роуты
│   ├── db.js                 # Инициализация SQLite, миграции, начальные данные
│   ├── notifications.js      # sendNotification() с заглушками для трёх каналов
│   ├── middleware/auth.js    # JWT verify, adminOnly
│   └── routes/
│       ├── auth.js, services.js, appointments.js
│       ├── users.js, settings.js, warehouse.js
└── client/
    ├── package.json          # "proxy": "http://localhost:5000"
    └── src/
        ├── App.js            # BrowserRouter + все маршруты + PrivateRoute/PublicOnlyRoute
        ├── context/AuthContext.js   # user, token, login, logout, updateUser
        ├── hooks/useApi.js          # get/post/put/delete с JWT заголовком
        ├── components/              # Navbar, Calendar, StatusBadge, TemplateEditor,
        │                            # AppointmentModal, NotificationModal,
        │                            # ServiceModal, UserModal
        └── pages/
            ├── HomePage, LoginPage, BookingPage
            ├── MyAppointmentsPage, ProfilePage, AppointmentPage
            └── admin/
                ├── AdminPendingPage    # стартовая страница admin
                ├── AdminRemindersPage  # записи на завтра
                ├── AdminAppointmentsPage
                ├── AdminCalendarPage
                ├── AdminServicesPage
                ├── AdminUsersPage
                ├── AdminWarehousePage
                └── AdminSettingsPage  # 6 вкладок
```

---

## ДОПОЛНИТЕЛЬНЫЕ ТРЕБОВАНИЯ

- **Валидация**: телефон на клиенте и сервере, пароль мин. 6 символов, длительность 15–480 мин
- **JWT**: хранить в localStorage, передавать в заголовке `Authorization: Bearer <token>`, срок 7 дней. Автоматический logout при 401.
- **Миграции**: все новые колонки добавляются через `ALTER TABLE ... ADD COLUMN` в try/catch
- **completed**: при каждом запросе к `/api/appointments` — автоматически помечать прошедшие confirmed-записи как completed
- **Deep link**: маршрут `/appointment/:id` — открывает модал записи. Если не авторизован — сохраняет id в sessionStorage → логин → redirect обратно
- **Мобильная навигация**: в Navbar клик на блок с именем пользователя открывает дропдаун со всеми разделами. На десктопе ссылки видны напрямую в строке.
- **Скролл в модалах**: все модалы имеют `max-height: 90vh`, `overflow: hidden` на контейнере, скролл только внутри `.modal-body` через `-webkit-overflow-scrolling: touch`
- **Код**: комментарии на русском языке. Серверные файлы проверены через `node --check`.

---

## ФАЙЛ NOTIFICATIONS_SETUP.md

Включить подробную инструкцию по настройке трёх каналов уведомлений:
- Email (nodemailer + Яндекс/Gmail SMTP, пароли приложений)
- Telegram Bot (BotFather, получение chat_id, раскомментирование fetch-блока)
- SMS SMSC.ru (регистрация, установка axios)
С таблицей частых проблем и их решений.
