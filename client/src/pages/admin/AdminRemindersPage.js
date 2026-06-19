import React, { useState, useEffect, useCallback } from 'react';
import { useApi } from '../../hooks/useApi';
import StatusBadge from '../../components/StatusBadge';
import './AdminRemindersPage.css';

function formatTomorrow(ds) {
  const [y,m,d] = ds.split('-').map(Number);
  return new Date(y,m-1,d).toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
}

export default function AdminRemindersPage() {
  const api = useApi();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedAppt, setSelectedAppt] = useState(null);
  const [error, setError] = useState('');

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  const fetchTomorrow = useCallback(() => {
    setLoading(true);
    api.get('/appointments/tomorrow')
      .then(setAppointments)
      .catch(() => setError('Не удалось загрузить записи'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchTomorrow(); }, [fetchTomorrow]);

  function handleUpdate(updated) {
    setAppointments(prev => prev.map(a => a.id === updated.id ? updated : a));
  }

  return (
    <div className="admin-page">
      <div className="container">
        <div className="admin-page-header">
          <div>
            <h1>🔔 Напоминания клиентам</h1>
            <p>Записи на завтра — {formatTomorrow(tomorrowStr)}</p>
          </div>
          <button className="btn btn-secondary" onClick={fetchTomorrow}>🔄 Обновить</button>
        </div>

        {error && <div className="alert alert-error"><span>⚠️</span><span>{error}</span></div>}

        {loading ? (
          <div className="loading-center"><div className="loading-spinner"></div></div>
        ) : appointments.length === 0 ? (
          <div className="reminders-empty card">
            <div className="reminders-empty-icon">📅</div>
            <h2>На завтра записей нет</h2>
            <p>Нет активных записей на следующий день</p>
          </div>
        ) : (
          <>
            <div className="reminders-header-info">
              <span className="reminders-count-badge">{appointments.length} записей на завтра</span>
              <span className="reminders-sent-badge">
                ✅ Уведомлено: {appointments.filter(a => a.reminder_sent).length} из {appointments.length}
              </span>
            </div>
            <div className="reminders-list">
              {appointments.map(appt => (
                <div
                  key={appt.id}
                  className={`reminder-card card ${appt.reminder_sent ? 'reminder-sent' : ''}`}
                  onClick={() => setSelectedAppt(appt)}
                >
                  {/* Бейдж статуса отправки */}
                  <div className="reminder-sent-badge-wrap">
                    {appt.reminder_sent
                      ? <span className="reminder-sent-label">✅ Уведомлено</span>
                      : <span className="reminder-notsent-label">📬 Не отправлено</span>
                    }
                  </div>

                  <div className="reminder-card-left">
                    <div className="reminder-time">{appt.start_time}</div>
                    <div className="reminder-info">
                      <div className="reminder-client">
                        {appt.client_name && <span className="reminder-client-name">{appt.client_name}</span>}
                        <span className="reminder-client-phone">{appt.client_phone}</span>
                        {appt.client_email && <span className="reminder-client-email">📧 {appt.client_email}</span>}
                      </div>
                      <div className="reminder-service">{appt.service_name} · {appt.duration_minutes} мин · {Number(appt.total_price ?? appt.price).toLocaleString('ru-RU')} ₽</div>
                      {appt.reminder && <div className="reminder-note">📌 {appt.reminder}</div>}
                    </div>
                  </div>
                  <div className="reminder-card-right">
                    <StatusBadge status={appt.status} />
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={e => { e.stopPropagation(); setSelectedAppt(appt); }}
                    >
                      📢 Уведомить
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {selectedAppt && (
        <ReminderNotifModal
          appt={selectedAppt}
          api={api}
          onClose={() => setSelectedAppt(null)}
          onUpdate={updated => { handleUpdate(updated); setSelectedAppt(null); }}
        />
      )}
    </div>
  );
}

function ReminderNotifModal({ appt, api, onClose, onUpdate }) {
  const [text, setText] = useState('');
  const [customText, setCustomText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState('');
  const [autoSentResult, setAutoSentResult] = useState(null);
  const [markingManual, setMarkingManual] = useState(false);

  useEffect(() => {
    const h = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    // Загружаем текст шаблона при открытии
    api.post(`/appointments/${appt.id}/reminder-notification`, { custom_text: '' })
      .then(({ text: t }) => setText(t))
      .catch(e => console.error(e))
      .finally(() => setLoading(false));
    return () => window.removeEventListener('keydown', h);
  }, []);

  async function regenerate() {
    setLoading(true);
    try {
      const { text: t } = await api.post(`/appointments/${appt.id}/reminder-notification`, { custom_text: customText });
      setText(t);
    } catch(e) { console.error(e); }
    finally { setLoading(false); }
  }

  async function autoSend() {
    setSending(true); setAutoSentResult(null);
    try {
      const result = await api.post(`/appointments/${appt.id}/reminder-notification`, { custom_text: customText, autoSend: true });
      setAutoSentResult(result.autoSent);
      if (result.autoSent?.sent) {
        // Обновляем запись с reminder_sent=1
        const updated = await api.post(`/appointments/${appt.id}/mark-reminder-sent`, { sent: true });
        onUpdate(updated);
      }
    } catch(e) { console.error(e); }
    finally { setSending(false); }
  }

  async function markManual(sent) {
    setMarkingManual(true);
    try {
      const updated = await api.post(`/appointments/${appt.id}/mark-reminder-sent`, { sent });
      onUpdate(updated);
    } catch(e) { console.error(e); }
    finally { setMarkingManual(false); }
  }

  async function copyText() {
    try { await navigator.clipboard.writeText(text); } catch {}
    setCopied('copied'); setTimeout(() => setCopied(''), 2500);
  }

  const dateStr = new Date(appt.appointment_date + 'T12:00:00').toLocaleDateString('ru-RU', {weekday:'long', day:'numeric', month:'long'});

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="reminders-modal" onClick={e => e.stopPropagation()}>
        <div className="reminders-modal-header">
          <h3>🔔 Напоминание о записи</h3>
          <button className="modal-close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="reminders-modal-body">
          {/* Параметры записи */}
          <div className="reminders-modal-appt">
            <div className="rma-row"><span>👤 Клиент</span><span>{appt.client_name || '—'} · {appt.client_phone}</span></div>
            {appt.client_email && <div className="rma-row"><span>📧 Email</span><span>{appt.client_email}</span></div>}
            <div className="rma-row"><span>💅 Услуга</span><span>{appt.service_name}</span></div>
            <div className="rma-row"><span>📅 Дата</span><span>{dateStr}</span></div>
            <div className="rma-row"><span>🕐 Время</span><span style={{fontWeight:700,color:'var(--color-rose-dark)'}}>{appt.start_time}</span></div>
            <div className="rma-row"><span>⏱ Длительность</span><span>{appt.duration_minutes} мин</span></div>
            <div className="rma-row"><span>💰 Стоимость</span><span>{Number(appt.total_price ?? appt.price).toLocaleString('ru-RU')} ₽</span></div>
            {appt.reminder && <div className="rma-row rma-reminder"><span>📌 Напоминание</span><span>{appt.reminder}</span></div>}
          </div>

          {/* Статус уведомления */}
          <div className="rma-sent-status">
            <span>{appt.reminder_sent ? '✅ Уведомление уже отправлено' : '📬 Уведомление не отправлено'}</span>
            <button
              className={`btn btn-sm ${appt.reminder_sent ? 'btn-secondary' : 'btn-success'}`}
              onClick={() => markManual(!appt.reminder_sent)}
              disabled={markingManual}
            >
              {markingManual ? '...' : (appt.reminder_sent ? '↩ Снять отметку' : '✓ Отметить вручную')}
            </button>
          </div>

          {/* Доп. текст */}
          <div className="form-group">
            <label className="form-label">Дополнительный текст</label>
            <textarea className="form-input" rows={2} value={customText}
              onChange={e => setCustomText(e.target.value)} placeholder="Необязательно..."/>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={regenerate} disabled={loading} style={{marginBottom:14}}>
            {loading ? '...' : '🔄 Обновить текст'}
          </button>

          {/* Текст уведомления */}
          <div className="form-group">
            <label className="form-label">Текст для отправки</label>
            <textarea className="form-input notif-textarea" rows={9} value={text} onChange={e => setText(e.target.value)}/>
          </div>

          {/* Результат автоотправки */}
          {autoSentResult && (
            <div className={`alert ${autoSentResult.sent ? 'alert-success' : 'alert-info'}`} style={{marginBottom:12}}>
              <span>{autoSentResult.sent ? '✅' : 'ℹ️'}</span>
              <span>
                {autoSentResult.sent
                  ? `Отправлено через: ${autoSentResult.channels.join(', ')}`
                  : 'Автоотправка не настроена. Используйте ручную отправку ниже.'}
              </span>
            </div>
          )}

          {/* Кнопки */}
          <div className="rma-actions-grid">
            {/* Автоотправка */}
            <button className="btn btn-primary rma-auto-btn" onClick={autoSend} disabled={sending}>
              {sending ? <><span className="loading-spinner"></span> Отправка...</> : '🚀 Отправить автоматически'}
            </button>

            <div className="notif-actions">
              <button className={`notif-btn notif-copy ${copied === 'copied' ? 'copied' : ''}`} onClick={copyText}>
                {copied === 'copied' ? '✅ Скопировано!' : '📋 Скопировать'}
              </button>
              <button className="notif-btn notif-tg" onClick={() => { window.open(`https://t.me/share/url?url=&text=${encodeURIComponent(text)}`, '_blank'); markManual(true); }}>
                ✈️ Telegram
              </button>
              <button className="notif-btn notif-wa" onClick={() => { window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank'); markManual(true); }}>
                💬 WhatsApp
              </button>
              <button className="notif-btn notif-viber" onClick={() => { window.open(`viber://forward?text=${encodeURIComponent(text)}`, '_blank'); markManual(true); }}>
                📳 Viber
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
