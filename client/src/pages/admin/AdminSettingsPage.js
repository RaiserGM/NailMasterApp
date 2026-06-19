// pages/admin/AdminSettingsPage.js
import React, { useState, useEffect } from 'react';
import { useApi } from '../../hooks/useApi';
import TemplateEditor from '../../components/TemplateEditor';

const DAYS_OF_WEEK = [
  {value:1,label:'Понедельник',short:'Пн'},{value:2,label:'Вторник',short:'Вт'},
  {value:3,label:'Среда',short:'Ср'},{value:4,label:'Четверг',short:'Чт'},
  {value:5,label:'Пятница',short:'Пт'},{value:6,label:'Суббота',short:'Сб'},
  {value:0,label:'Воскресенье',short:'Вс'},
];
const MONTHS = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];

function getCalendarDays(y,m) {
  const fd = new Date(y,m,1).getDay();
  const offset = fd===0?6:fd-1;
  const dim = new Date(y,m+1,0).getDate();
  const days=[];
  for(let i=0;i<offset;i++) days.push(null);
  for(let d=1;d<=dim;d++) days.push(d);
  return days;
}
function pad(n){return String(n).padStart(2,'0');}
function toDateStr(y,m,d){return `${y}-${pad(m+1)}-${pad(d)}`;}
function getCalDays(y, m) {
  const fd = new Date(y,m,1).getDay();
  const offset = fd===0?6:fd-1;
  const dim = new Date(y,m+1,0).getDate();
  const days = [];
  for(let i=0;i<offset;i++) days.push(null);
  for(let d=1;d<=dim;d++) days.push(d);
  return days;
}
function formatDate(ds) {
  const [y,m,d]=ds.split('-').map(Number);
  return new Date(y,m-1,d).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
}

const DEFAULT_TEMPLATE = `🌸 Manicure Studio

{{salutation}} {{client_name}},

Ваша запись подтверждена:
📅 Дата: {{date}}
🕐 Время: {{time}}
💅 Услуга: {{service}}
⏱ Длительность: {{duration}} мин.
💵 Базовая цена: {{base_price}} ₽
💰 Итоговая стоимость: {{price}} ₽

{{custom_text}}

Ждём вас! 💕`;

const DEFAULT_CANCEL_TEMPLATE = `🌸 Manicure Studio

{{salutation}} {{client_name}},

К сожалению, ваша запись отменена:
📅 Дата: {{date}}
🕐 Время: {{time}}
💅 Услуга: {{service}}

{{custom_text}}

Будем рады видеть вас снова! 💕`;

export default function AdminSettingsPage() {
  const api = useApi();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Рабочее время
  const [workStart, setWorkStart] = useState('09:00');
  const [workEnd, setWorkEnd] = useState('19:00');
  const [weekendDays, setWeekendDays] = useState([]);
  const [holidayDates, setHolidayDates] = useState([]);
  const [dayOverrides, setDayOverrides] = useState({});
  const [overrideModal, setOverrideModal] = useState(null);

  // Уведомления
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifyTelegram, setNotifyTelegram] = useState('');
  const [notifyPhone, setNotifyPhone] = useState('');
  const [notifyMethods, setNotifyMethods] = useState([]);
  const [notifyTemplate, setNotifyTemplate] = useState(DEFAULT_TEMPLATE);
  const [adminNotifyTemplate, setAdminNotifyTemplate] = useState('');
  const [reminderNotifyTemplate, setReminderNotifyTemplate] = useState('');
  const [appUrl, setAppUrl] = useState('http://localhost:3000');
  const [reminderPopupEnabled, setReminderPopupEnabled] = useState(true);
  const [bookingAdvanceMinutes, setBookingAdvanceMinutes] = useState(90);
  const [maxBotToken, setMaxBotToken] = useState('');
  const [maxAdminChatId, setMaxAdminChatId] = useState('');
  const [whatsappPhoneId, setWhatsappPhoneId] = useState('');
  const [whatsappToken, setWhatsappToken] = useState('');
  const [cancelTemplate, setCancelTemplate] = useState('');

  // Активная вкладка настроек
  const [tab, setTab] = useState('schedule');

  // Календарь
  const today = new Date();
  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth());

  useEffect(() => {
    api.get('/settings').then(data => {
      setWorkStart(data.work_start||'09:00');
      setWorkEnd(data.work_end||'19:00');
      setWeekendDays(data.weekend_days||[]);
      setHolidayDates(data.holiday_dates||[]);
      setDayOverrides(data.day_overrides||{});
      setNotifyEmail(data.notify_email||'');
      setNotifyTelegram(data.notify_telegram||'');
      setNotifyPhone(data.notify_phone||'');
      setNotifyMethods(data.notify_methods||[]);
      setNotifyTemplate(data.notify_template||DEFAULT_TEMPLATE);
      setAdminNotifyTemplate(data.admin_notify_template||'');
      setReminderNotifyTemplate(data.reminder_template||'');
      setAppUrl(data.app_url||'http://localhost:3000');
      setReminderPopupEnabled(data.reminder_popup_enabled !== '0' && data.reminder_popup_enabled !== false);
      setBookingAdvanceMinutes(Number(data.booking_advance_minutes) || 90);
      setMaxBotToken(data.max_bot_token||'');
      setMaxAdminChatId(data.max_admin_chat_id||'');
      setWhatsappPhoneId(data.whatsapp_phone_id||'');
      setWhatsappToken(data.whatsapp_api_token||'');
      setCancelTemplate(data.cancel_template||DEFAULT_CANCEL_TEMPLATE);
    }).catch(()=>setError('Не удалось загрузить настройки')).finally(()=>setLoading(false));
  }, []);

  function toggleWeekend(day) { setWeekendDays(p=>p.includes(day)?p.filter(d=>d!==day):[...p,day]); }
  function toggleHoliday(ds) { setHolidayDates(p=>p.includes(ds)?p.filter(d=>d!==ds):[...p,ds]); }
  function toggleMethod(m) { setNotifyMethods(p=>p.includes(m)?p.filter(x=>x!==m):[...p,m]); }

  function openOverride(ds) {
    const ex = dayOverrides[ds];
    setOverrideModal({ date:ds, start:ex?.start||workStart, end:ex?.end||workEnd, closed:ex?.closed||false });
  }
  function saveOverride() {
    const { date, start, end, closed } = overrideModal;
    setDayOverrides(p=>({...p,[date]:{start,end,closed}}));
    setOverrideModal(null);
  }
  function removeOverride(ds) { setDayOverrides(p=>{ const n={...p}; delete n[ds]; return n; }); }

  async function handleSave() {
    setError(''); setSuccess('');
    if (workStart>=workEnd) { setError('Время начала должно быть раньше конца'); return; }
    setSaving(true);
    try {
      await api.put('/settings', {
        cancel_template: cancelTemplate,
        admin_notify_template: adminNotifyTemplate,
        reminder_template: reminderNotifyTemplate,
        app_url: appUrl,
        reminder_popup_enabled: reminderPopupEnabled ? '1' : '0',
        booking_advance_minutes: bookingAdvanceMinutes,
        max_bot_token: maxBotToken, max_admin_chat_id: maxAdminChatId,
        whatsapp_phone_id: whatsappPhoneId, whatsapp_api_token: whatsappToken,
        work_start:workStart, work_end:workEnd, weekend_days:weekendDays,
        holiday_dates:holidayDates, day_overrides:dayOverrides,
        notify_email:notifyEmail, notify_telegram:notifyTelegram,
        notify_phone:notifyPhone, notify_methods:notifyMethods, notify_template:notifyTemplate
      });
      setSuccess('Настройки сохранены!');
      setTimeout(()=>setSuccess(''),3000);
    } catch(err) { setError(err.message); }
    finally { setSaving(false); }
  }

  function getDayClass(ds) {
    const cls=[];
    const dow=new Date(ds+'T12:00:00').getDay();
    if(holidayDates.includes(ds)) cls.push('cal-holiday');
    else if(weekendDays.includes(dow)) cls.push('cal-weekend');
    else cls.push('cal-workday');
    if(dayOverrides[ds]) cls.push('cal-override');
    if(ds===today.toISOString().split('T')[0]) cls.push('cal-today');
    return cls.join(' ');
  }

  const calDays = getCalendarDays(calYear, calMonth);

  if (loading) return <div className="loading-center" style={{minHeight:'60vh'}}><div className="loading-spinner"></div></div>;

  return (
    <div className="admin-page">
      <div className="container">
        <div className="admin-page-header">
          <div>
            <h1>⚙️ Настройки</h1>
            <p>Рабочее время, уведомления, шаблоны</p>
          </div>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? <><span className="loading-spinner"></span> Сохранение...</> : '💾 Сохранить всё'}
          </button>
        </div>

        {error && <div className="alert alert-error"><span>⚠️</span><span>{error}</span></div>}
        {success && <div className="alert alert-success"><span>✅</span><span>{success}</span></div>}

        {/* Вкладки */}
        <div className="settings-tabs">
          {[{id:'schedule',label:'🕐 График работы'},{id:'template',label:'📝 Шаблон подтверждения'},{id:'cancel_tmpl',label:'📝 Шаблон отмены'},{id:'admin_tmpl',label:'📧 Письмо администратору'},{id:'reminder_tmpl',label:'🔔 Напоминание'},{id:'general',label:'🌐 Основные'}].map(t=>(
            <button key={t.id} className={`settings-tab ${tab===t.id?'active':''}`} onClick={()=>setTab(t.id)}>{t.label}</button>
          ))}
        </div>

        {/* === ВКЛАДКА: ГРАФИК === */}
        {tab==='schedule' && (
          <div className="schedule-layout">
            {/* Стандартные часы */}
            <div className="card settings-block">
              <h3 className="settings-section-title">🕐 Стандартные рабочие часы</h3>
              <div className="settings-time-row">
                <div className="form-group"><label className="form-label">Начало</label><input type="time" className="form-input" value={workStart} onChange={e=>setWorkStart(e.target.value)}/></div>
                <div className="settings-time-sep">—</div>
                <div className="form-group"><label className="form-label">Конец</label><input type="time" className="form-input" value={workEnd} onChange={e=>setWorkEnd(e.target.value)}/></div>
              </div>
            </div>

            {/* Выходные дни недели */}
            <div className="card settings-block">
              <h3 className="settings-section-title">📅 Выходные дни недели</h3>
              <div className="weekdays-grid">
                {DAYS_OF_WEEK.map(day=>(
                  <button key={day.value} type="button"
                    className={`weekday-btn ${weekendDays.includes(day.value)?'weekday-off':'weekday-on'}`}
                    onClick={()=>toggleWeekend(day.value)}>
                    <span className="weekday-short">{day.short}</span>
                    <span className="weekday-status">{weekendDays.includes(day.value)?'Вых':'Раб'}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Новый календарь управления датами */}
            <div className="card settings-block schedule-cal-block">
              <h3 className="settings-section-title">🗓 Управление датами</h3>
              <p className="settings-hint">
                <span className="sched-legend-dot sched-work"></span> Рабочий &nbsp;
                <span className="sched-legend-dot sched-holiday"></span> Выходной &nbsp;
                <span className="sched-legend-dot sched-override"></span> Особые часы
              </p>

              <div className="sched-cal-nav">
                <button className="cal-nav-btn" type="button" onClick={()=>{if(calMonth===0){setCalMonth(11);setCalYear(y=>y-1);}else setCalMonth(m=>m-1);}}>‹</button>
                <span className="settings-cal-title">{MONTHS[calMonth]} {calYear}</span>
                <button className="cal-nav-btn" type="button" onClick={()=>{if(calMonth===11){setCalMonth(0);setCalYear(y=>y+1);}else setCalMonth(m=>m+1);}}>›</button>
              </div>

              <div className="sched-cal-grid">
                {['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=><div key={d} className="sched-cal-wd">{d}</div>)}
                {getCalDays(calYear,calMonth).map((day,i)=>{
                  if (!day) return <div key={i} className="sched-cal-empty"/>;
                  const ds = toDateStr(calYear,calMonth,day);
                  const dow = new Date(ds+'T12:00:00').getDay();
                  const isHoliday = holidayDates.includes(ds);
                  const hasOverride = !!dayOverrides[ds];
                  const isWeekend = weekendDays.includes(dow);
                  const isToday = ds === today.toISOString().split('T')[0];

                  let type = 'work';
                  if (isHoliday) type = 'holiday';
                  else if (hasOverride && dayOverrides[ds].closed) type = 'holiday';
                  else if (isWeekend) type = 'weekend-week';
                  else if (hasOverride) type = 'override';

                  const overrideInfo = hasOverride && !dayOverrides[ds].closed
                    ? dayOverrides[ds].start + '–' + dayOverrides[ds].end
                    : null;

                  return (
                    <div key={i} className={`sched-cal-day sched-day-${type} ${isToday?'sched-day-today':''}`}
                      onClick={()=>openOverride(ds)} title="Нажмите для изменения">
                      <span className="sched-day-num">{day}</span>
                      {overrideInfo && <span className="sched-day-hours">{overrideInfo}</span>}
                      {(isHoliday || (hasOverride && dayOverrides[ds].closed)) && <span className="sched-day-label">вых</span>}
                    </div>
                  );
                })}
              </div>

              {/* Список особых дат */}
              {(holidayDates.length > 0 || Object.keys(dayOverrides).length > 0) && (
                <div className="sched-dates-list">
                  <h4 className="sched-dates-title">Особые даты:</h4>
                  {[...holidayDates.map(d=>({date:d,type:'holiday'})),
                    ...Object.entries(dayOverrides).map(([d,v])=>({date:d,type:'override',...v}))
                  ].sort((a,b)=>a.date.localeCompare(b.date)).map(item=>(
                    <div key={item.date+item.type} className="sched-date-row">
                      <span className={`sched-legend-dot ${item.type==='holiday'?'sched-holiday':'sched-override'}`}></span>
                      <span className="sched-date-label">{formatDate(item.date)}</span>
                      <span className="sched-date-info">
                        {item.type==='holiday' ? 'Выходной' : item.closed ? 'Выходной' : item.start+'–'+item.end}
                      </span>
                      <button type="button" className="btn btn-danger btn-sm" style={{padding:'3px 8px',fontSize:11}}
                        onClick={()=>{
                          if(item.type==='holiday') toggleHoliday(item.date);
                          else removeOverride(item.date);
                        }}>✕</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

                {/* === ВКЛАДКА: ШАБЛОН === */}
        {tab==='template' && (
          <div className="card" style={{maxWidth:720}}>
            <TemplateEditor
              label="📝 Шаблон уведомления о подтверждении"
              hint="Используется при нажатии «Сформировать уведомление» в карточке записи."
              value={notifyTemplate}
              onChange={e=>setNotifyTemplate(e.target.value)}
              tags={[
                  {tag:'{{salutation}}',desc:'Обращение'},
                  {tag:'{{client_name}}',desc:'Имя клиента'},
                  {tag:'{{date}}',desc:'Дата'},
                  {tag:'{{time}}',desc:'Время'},
                  {tag:'{{service}}',desc:'Услуга'},
                  {tag:'{{duration}}',desc:'Длительность'},
                  {tag:'{{base_price}}',desc:'Базовая цена'},
                  {tag:'{{price}}',desc:'Итоговая цена'},
                  {tag:'{{confirm_text}}',desc:'Доп. текст клиента'},
                  {tag:'{{reminder}}',desc:'Напоминание клиента'},
                  {tag:'{{link}}',desc:'Ссылка на запись'},
                  {tag:'{{custom_text}}',desc:'Доп. текст из формы'},
                ]}
              rows={14}
            />
            <div className="template-actions" style={{marginTop:12}}>
              <button className="btn btn-secondary" onClick={()=>setNotifyTemplate(DEFAULT_TEMPLATE)}>🔄 Сбросить</button>
            </div>
          </div>
        )}

                {/* === ВКЛАДКА: ШАБЛОН ОТМЕНЫ === */}
        {tab==='cancel_tmpl' && (
          <div className="card" style={{maxWidth:720}}>
            <TemplateEditor
              label="📝 Шаблон уведомления об отмене"
              hint="Используется при нажатии «Уведомление об отмене» в карточке записи."
              value={cancelTemplate}
              onChange={e=>setCancelTemplate(e.target.value)}
              tags={[
                  {tag:'{{salutation}}',desc:'Обращение'},
                  {tag:'{{client_name}}',desc:'Имя клиента'},
                  {tag:'{{date}}',desc:'Дата'},
                  {tag:'{{time}}',desc:'Время'},
                  {tag:'{{service}}',desc:'Услуга'},
                  {tag:'{{duration}}',desc:'Длительность'},
                  {tag:'{{base_price}}',desc:'Базовая цена'},
                  {tag:'{{price}}',desc:'Итоговая цена'},
                  {tag:'{{confirm_text}}',desc:'Доп. текст клиента'},
                  {tag:'{{reminder}}',desc:'Напоминание клиента'},
                  {tag:'{{link}}',desc:'Ссылка на запись'},
                  {tag:'{{custom_text}}',desc:'Доп. текст из формы'},
                ]}
              rows={12}
            />
            <div className="template-actions" style={{marginTop:12}}>
              <button className="btn btn-secondary" onClick={()=>setCancelTemplate(DEFAULT_CANCEL_TEMPLATE)}>🔄 Сбросить</button>
            </div>
          </div>
        )}

                {/* === ВКЛАДКА: ПИСЬМО АДМИНИСТРАТОРУ === */}
        {tab==='admin_tmpl' && (
          <div className="card" style={{maxWidth:720}}>
            <TemplateEditor
              label="📧 Шаблон письма администратору"
              hint="Отправляется администратору при создании новой записи клиентом."
              value={adminNotifyTemplate}
              onChange={e=>setAdminNotifyTemplate(e.target.value)}
              tags={[
                  {tag:'{{client_name}}',desc:'Имя клиента'},
                  {tag:'{{client_phone}}',desc:'Телефон'},
                  {tag:'{{salutation}}',desc:'Обращение'},
                  {tag:'{{date}}',desc:'Дата'},
                  {tag:'{{time}}',desc:'Время'},
                  {tag:'{{service}}',desc:'Услуга'},
                  {tag:'{{duration}}',desc:'Длительность'},
                  {tag:'{{base_price}}',desc:'Базовая цена'},
                  {tag:'{{price}}',desc:'Стоимость'},
                  {tag:'{{reminder}}',desc:'Напоминание клиента'},
                  {tag:'{{link}}',desc:'Ссылка на запись'},
                ]}
              rows={12}
            />
          </div>
        )}

                {/* === ВКЛАДКА: ШАБЛОН НАПОМИНАНИЯ === */}
        {tab==='reminder_tmpl' && (
          <div className="card" style={{maxWidth:720}}>
            <TemplateEditor
              label="🔔 Шаблон напоминания клиенту"
              hint="Используется во вкладке «Напоминания» при отправке уведомления о записи на завтра."
              value={reminderNotifyTemplate}
              onChange={e=>setReminderNotifyTemplate(e.target.value)}
              tags={[
                {tag:'{{salutation}}',desc:'Обращение'},
                {tag:'{{client_name}}',desc:'Имя клиента'},
                {tag:'{{date}}',desc:'Дата'},
                {tag:'{{time}}',desc:'Время'},
                {tag:'{{service}}',desc:'Услуга'},
                {tag:'{{duration}}',desc:'Длительность'},
                {tag:'{{base_price}}',desc:'Базовая цена'},
                {tag:'{{price}}',desc:'Итоговая цена'},
                {tag:'{{link}}',desc:'Ссылка на запись'},
                {tag:'{{custom_text}}',desc:'Доп. текст'},
              ]}
              rows={12}
            />
          </div>
        )}

        {/* === ВКЛАДКА: ОСНОВНЫЕ НАСТРОЙКИ === */}
        {tab==='general' && (
          <div style={{display:'flex',flexDirection:'column',gap:20,maxWidth:580}}>
            {/* URL сайта */}
            <div className="card" style={{padding:24}}>
              <h3 style={{marginBottom:16}}>🌐 Адрес сайта</h3>
              <div className="form-group">
                <label className="form-label">URL сайта</label>
                <input className="form-input" value={appUrl} onChange={e=>setAppUrl(e.target.value)} placeholder="https://example.com"/>
                <p className="form-hint">Используется в параметре {'{{link}}'} во всех шаблонах. При переходе по ссылке открывается карточка записи.</p>
              </div>
              <div className="form-group" style={{marginTop:12}}>
                <label className="checkbox-label" style={{fontSize:15}}>
                  <input type="checkbox" checked={reminderPopupEnabled} onChange={e=>setReminderPopupEnabled(e.target.checked)}/>
                  Показывать попап напоминания при открытии записи клиента
                </label>
                <p className="form-hint">Если у клиента заполнено поле "Напоминание", при открытии его записи будет показан попап с текстом напоминания.</p>
              </div>
              <div className="form-group" style={{marginTop:12}}>
                <label className="form-label">⏰ За сколько минут до начала разрешена запись на сегодня</label>
                <div style={{display:'flex',alignItems:'center',gap:12}}>
                  <input type="number" className="form-input" value={bookingAdvanceMinutes}
                    onChange={e=>setBookingAdvanceMinutes(Number(e.target.value))}
                    min="0" max="1440" step="15" style={{maxWidth:120}}/>
                  <span style={{color:'var(--color-text-muted)',fontSize:13}}>
                    минут {bookingAdvanceMinutes>=60?'('+Math.round(bookingAdvanceMinutes/60*10)/10+' ч)':''}
                  </span>
                </div>
                <p className="form-hint">Клиент не сможет записаться на сегодня в слот, до которого осталось меньше указанного времени. По умолчанию: 90 минут (1.5 часа).</p>
              </div>
            </div>

            {/* Настройки уведомлений */}
            <div className="card" style={{padding:24}}>
              <h3 style={{marginBottom:8}}>📢 Уведомления администратору</h3>
              <p className="settings-hint" style={{marginBottom:16}}>При создании новой записи клиентом и запросе отмены.</p>

              <div className="notify-methods" style={{marginBottom:16}}>
                <p className="form-label" style={{marginBottom:10}}>Способы уведомления</p>
                {[
                  {id:'email',label:'📧 Email'},
                  {id:'telegram',label:'✈️ Telegram'},
                  {id:'sms',label:'📱 SMS'},
                  {id:'max',label:'📱 MAX'},
                  {id:'whatsapp',label:'💬 WhatsApp'},
                ].map(m=>(
                  <label key={m.id} className={`notify-method-toggle ${notifyMethods.includes(m.id)?'active':''}`}>
                    <input type="checkbox" checked={notifyMethods.includes(m.id)} onChange={()=>toggleMethod(m.id)} style={{display:'none'}}/>
                    <span>{m.label}</span>
                    {notifyMethods.includes(m.id)&&<span className="notify-check">✓</span>}
                  </label>
                ))}
              </div>

              {notifyMethods.includes('email')&&(
                <div className="form-group">
                  <label className="form-label">📧 Email администратора</label>
                  <input type="email" className="form-input" placeholder="admin@example.com" value={notifyEmail} onChange={e=>setNotifyEmail(e.target.value)}/>
                </div>
              )}
              {notifyMethods.includes('telegram')&&(
                <div className="form-group">
                  <label className="form-label">✈️ Telegram Chat ID или @username</label>
                  <input className="form-input" placeholder="@username или 123456789" value={notifyTelegram} onChange={e=>setNotifyTelegram(e.target.value)}/>
                  <p className="form-hint">Инструкция в файле NOTIFICATIONS_SETUP.md</p>
                </div>
              )}
              {notifyMethods.includes('sms')&&(
                <div className="form-group">
                  <label className="form-label">📱 Номер телефона для SMS</label>
                  <input className="form-input" placeholder="+7 999 000-00-00" value={notifyPhone} onChange={e=>setNotifyPhone(e.target.value)}/>
                  <p className="form-hint">Требуется аккаунт на smsc.ru — подробнее в NOTIFICATIONS_SETUP.md</p>
                </div>
              )}
              {notifyMethods.includes('max')&&(
                <div className="form-group">
                  <label className="form-label">📱 MAX Bot Token</label>
                  <input className="form-input" placeholder="Токен бота MAX" value={maxBotToken} onChange={e=>setMaxBotToken(e.target.value)}/>
                  <label className="form-label" style={{marginTop:8}}>MAX Admin Chat ID</label>
                  <input className="form-input" placeholder="chat_id администратора" value={maxAdminChatId} onChange={e=>setMaxAdminChatId(e.target.value)}/>
                  <p className="form-hint">Создайте бота в MAX и получите токен. Клиент получает уведомления, если указал MAX ID в профиле.</p>
                </div>
              )}
              {notifyMethods.includes('whatsapp')&&(
                <div className="form-group">
                  <label className="form-label">💬 WhatsApp Phone Number ID</label>
                  <input className="form-input" placeholder="Phone Number ID из Meta" value={whatsappPhoneId} onChange={e=>setWhatsappPhoneId(e.target.value)}/>
                  <label className="form-label" style={{marginTop:8}}>WhatsApp Access Token</label>
                  <input className="form-input" placeholder="Access Token из Meta Developers" value={whatsappToken} onChange={e=>setWhatsappToken(e.target.value)}/>
                  <p className="form-hint">WhatsApp Business Cloud API (Meta). 1000 бесплатных разговоров/мес.</p>
                </div>
              )}

              <div className="alert alert-info" style={{marginTop:8}}>
                <span>ℹ️</span>
                <span>Сейчас уведомления выводятся в консоль сервера. Для реальной отправки см. файл <strong>NOTIFICATIONS_SETUP.md</strong></span>
              </div>
            </div>
          </div>
        )}

        {/* Модал переопределения часов */}
        {overrideModal && (
          <div className="modal-overlay" onClick={()=>setOverrideModal(null)}>
            <div className="modal-card" onClick={e=>e.stopPropagation()}>
              <h3>✏️ Часы работы: {formatDate(overrideModal.date)}</h3>
              <div className="form-group" style={{marginTop:16}}>
                <label className="checkbox-label" style={{fontSize:15}}>
                  <input type="checkbox" checked={overrideModal.closed} onChange={e=>setOverrideModal(m=>({...m,closed:e.target.checked}))} />
                  Выходной день
                </label>
              </div>
              {!overrideModal.closed && (
                <div className="settings-time-row" style={{marginTop:12}}>
                  <div className="form-group"><label className="form-label">Начало</label><input type="time" className="form-input" value={overrideModal.start} onChange={e=>setOverrideModal(m=>({...m,start:e.target.value}))} /></div>
                  <div className="settings-time-sep">—</div>
                  <div className="form-group"><label className="form-label">Конец</label><input type="time" className="form-input" value={overrideModal.end} onChange={e=>setOverrideModal(m=>({...m,end:e.target.value}))} /></div>
                </div>
              )}
              <div className="modal-actions">
                <button className="btn btn-primary" onClick={saveOverride}>Применить</button>
                <button className="btn btn-secondary" onClick={()=>setOverrideModal(null)}>Отмена</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
