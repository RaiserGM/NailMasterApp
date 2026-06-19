import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useApi } from '../hooks/useApi';
import StatusBadge from './StatusBadge';
import NotificationModal from './NotificationModal';
import './AppointmentModal.css';

function formatDateFull(ds) {
  if (!ds) return '';
  const [y,m,d]=ds.split('-').map(Number);
  return new Date(y,m-1,d).toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
}

// Попап напоминания — показывается поверх модала при наличии reminder
function ReminderPopup({ text, onClose }) {
  return (
    <div className="reminder-popup-overlay">
      <div className="reminder-popup">
        <div className="reminder-popup-icon">📌</div>
        <h3 className="reminder-popup-title">Напоминание по клиенту</h3>
        <p className="reminder-popup-text">{text}</p>
        <button className="btn btn-primary" onClick={onClose} style={{width:'100%'}}>Понятно</button>
      </div>
    </div>
  );
}

export default function AppointmentModal({ appointmentId, onClose, onUpdate, mode }) {
  const { user } = useAuth();
  const api = useApi();
  const effectiveMode = mode || (user?.role==='admin' ? 'admin' : 'client');
  const isAdmin = effectiveMode === 'admin';
  const isReadonly = effectiveMode === 'readonly';

  const [appt, setAppt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [totalPrice, setTotalPrice] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [materialsUsed, setMaterialsUsed] = useState([]);
  const [newMaterial, setNewMaterial] = useState('');
  const [clientPrefs, setClientPrefs] = useState([]);
  const [serviceSupplies, setServiceSupplies] = useState([]);
  const [reminder, setReminder] = useState('');

  const [showNotification, setShowNotification] = useState(false);
  const [notificationText, setNotificationText] = useState('');
  const [notificationType, setNotificationType] = useState('confirm');
  const [pendingStatus, setPendingStatus] = useState(null);
  const [cancelConfirm, setCancelConfirm] = useState(false);

  // Попап напоминания
  const [showReminderPopup, setShowReminderPopup] = useState(false);

  useEffect(() => {
    if (!appointmentId) return;
    setLoading(true);
    api.get(`/appointments/${appointmentId}`)
      .then(data => {
        setAppt(data);
        setTotalPrice(data.total_price??data.price??'');
        setAdminNotes(data.admin_notes||'');
        try { setMaterialsUsed(JSON.parse(data.materials_used||'[]')); } catch { setMaterialsUsed([]); }
        if (data.user_id) {
          api.get(`/designs/preferences/${data.user_id}`).then(prefs => {
            setClientPrefs(prefs.filter(p => !p.service_id || p.service_id === data.service_id));
          }).catch(()=>{});
        }
        if (data.service_id) {
          api.get(`/services/${data.service_id}`).then(svc => {
            setServiceSupplies(svc.supplies||[]);
          }).catch(()=>{});
        }
        setReminder(data.reminder||data.client_reminder||'');
        // Показываем попап если есть reminder и включено в настройках
        if (isAdmin && !isReadonly && (data.reminder||data.client_reminder)) {
          api.get('/settings').then(s => {
            if (s.reminder_popup_enabled !== '0' && s.reminder_popup_enabled !== false) {
              setShowReminderPopup(true);
            }
          }).catch(()=>{});
        }
      })
      .catch(() => setError('Не удалось загрузить запись'))
      .finally(() => setLoading(false));
  }, [appointmentId]);

  useEffect(() => {
    const h = e => { if (e.key==='Escape' && !showNotification && !showReminderPopup) onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose, showNotification, showReminderPopup]);

  async function saveAdminFields() {
    setSaving(true); setError('');
    try {
      const updated = await api.put(`/appointments/${appointmentId}`, { total_price:Number(totalPrice), admin_notes:adminNotes, reminder, materials_used:materialsUsed });
      setAppt(updated); onUpdate&&onUpdate(updated);
    } catch(e) { setError(e.message); }
    finally { setSaving(false); }
  }

  async function openNotification(newStatus) {
    const type = newStatus==='cancelled' ? 'cancel' : 'confirm';
    setNotificationType(type);
    try {
      const { text } = await api.post(`/appointments/${appointmentId}/notification`, { custom_text:'', type });
      setNotificationText(text);
      setPendingStatus(newStatus||null);
      setShowNotification(true);
    } catch { await applyStatus(newStatus); }
  }

  async function applyStatus(status) {
    setSaving(true); setError('');
    try {
      const updated = await api.put(`/appointments/${appointmentId}`, { status });
      setAppt(updated); onUpdate&&onUpdate(updated);
    } catch(e) { setError(e.message); }
    finally { setSaving(false); }
  }

  async function handleNotificationDone() {
    setShowNotification(false);
    if (pendingStatus) { await applyStatus(pendingStatus); setPendingStatus(null); }
  }

  async function handleClientCancelRequest() {
    setSaving(true); setError('');
    try {
      const updated = await api.put(`/appointments/${appointmentId}`, { status:'cancel_request' });
      setAppt(updated); onUpdate&&onUpdate(updated); setCancelConfirm(false);
    } catch(e) { setError(e.message); }
    finally { setSaving(false); }
  }

  async function handleClientCancel() {
    setSaving(true); setError('');
    try {
      const updated = await api.put(`/appointments/${appointmentId}`, { status:'cancelled' });
      setAppt(updated); onUpdate&&onUpdate(updated); setCancelConfirm(false);
    } catch(e) { setError(e.message); }
    finally { setSaving(false); }
  }

  if (!appointmentId) return null;

  return (
    <>
      <div className="appt-modal-overlay" onClick={onClose}>
        <div className="appt-modal" onClick={e=>e.stopPropagation()}>
          <div className="appt-modal-header">
            <div>
              <h2 className="appt-modal-title">
                {loading ? 'Загрузка...' : isReadonly ? '📋 Запись' : `Запись #${appt?.id}`}
              </h2>
              {appt && <StatusBadge status={appt.status}/>}
            </div>
            <button className="appt-modal-close" onClick={onClose} title="Закрыть (Esc)">✕</button>
          </div>

          {loading ? (
            <div className="loading-center" style={{padding:48}}><div className="loading-spinner"></div></div>
          ) : error ? (
            <div className="alert alert-error" style={{margin:24}}><span>⚠️</span><span>{error}</span></div>
          ) : appt && (
            <div className="appt-modal-body">
              {appt.status==='cancel_request'&&isAdmin&&(
                <div className="alert alert-info" style={{marginBottom:0}}><span>🔔</span><span>Клиент запросил отмену</span></div>
              )}

              {/* Услуга и время */}
              <div className="appt-section">
                <h3 className="appt-section-title">💅 Услуга и время</h3>
                <div className="appt-info-grid">
                  <div className="appt-info-row"><span className="appt-info-label">Услуга</span><span className="appt-info-value">{appt.service_name}</span></div>
                  <div className="appt-info-row"><span className="appt-info-label">Дата</span><span className="appt-info-value">{formatDateFull(appt.appointment_date)}</span></div>
                  <div className="appt-info-row"><span className="appt-info-label">Время</span><span className="appt-info-value appt-highlight">{appt.start_time}</span></div>
                  <div className="appt-info-row"><span className="appt-info-label">Длительность</span><span className="appt-info-value">{appt.duration_minutes} мин</span></div>
                  <div className="appt-info-row"><span className="appt-info-label">Стоимость</span><span className="appt-info-value">{Number(appt.total_price??appt.price).toLocaleString('ru-RU')} ₽</span></div>
                  {isAdmin&&<div className="appt-info-row"><span className="appt-info-label">Создана</span><span className="appt-info-value" style={{fontSize:12}}>{new Date(appt.created_at).toLocaleString('ru-RU')}</span></div>}
                </div>
              </div>

              {/* Клиент (только admin) */}
              {isAdmin&&(
                <div className="appt-section">
                  <h3 className="appt-section-title">👤 Клиент</h3>
                  <div className="appt-info-grid">
                    <div className="appt-info-row"><span className="appt-info-label">Имя</span><span className="appt-info-value">{appt.client_name||'—'}</span></div>
                    <div className="appt-info-row"><span className="appt-info-label">Телефон</span><span className="appt-info-value">{appt.client_phone}</span></div>
                    {(appt.client_reminder||appt.reminder)&&(
                      <div className="appt-info-row appt-reminder-row">
                        <span className="appt-info-label">📌 Напоминание</span>
                        <span className="appt-info-value appt-reminder-val">{appt.client_reminder||appt.reminder}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Блок только для администратора */}
              {isAdmin&&(
                <div className="appt-section appt-admin-section">
                  <h3 className="appt-section-title">🔐 Только для администратора</h3>
                  <div className="form-group">
                    <label className="form-label">💰 Итого цена (₽)</label>
                    <input type="number" className="form-input" value={totalPrice} onChange={e=>setTotalPrice(e.target.value)} min="0"/>
                  </div>
                  <div className="form-group">
                    <label className="form-label">📌 Напоминание по клиенту</label>
                    <textarea className="form-input appt-textarea" rows={2} value={reminder} onChange={e=>setReminder(e.target.value)} placeholder="Аллергия, особые пожелания... Сохраняется в профиле клиента"/>
                  </div>
                  <div className="form-group">
                    <label className="form-label">📝 Примечание к записи</label>
                    <textarea className="form-input appt-textarea" rows={2} value={adminNotes} onChange={e=>setAdminNotes(e.target.value)} placeholder="Внутренние заметки..."/>
                  </div>
                  {/* Использованные материалы */}
                  <div className="form-group">
                    <label className="form-label">📦 Использованные материалы</label>
                    <div className="appt-materials-list">
                      {materialsUsed.map((m,i)=>(
                        <div key={i} className="appt-material-tag">
                          <span>{m}</span>
                          <button type="button" onClick={()=>setMaterialsUsed(ms=>ms.filter((_,idx)=>idx!==i))}>✕</button>
                        </div>
                      ))}
                    </div>
                    {clientPrefs.filter(p=>p.type==='material').length>0&&(
                      <div className="appt-materials-prefs">
                        <p className="form-hint">⭐ Предпочтения клиента:</p>
                        <div className="appt-prefs-chips">
                          {clientPrefs.filter(p=>p.type==='material').map(p=>(
                            <button key={p.id} type="button" className="appt-pref-chip"
                              onClick={()=>{ if(!materialsUsed.includes(p.value)) setMaterialsUsed(ms=>[...ms,p.value]); }}>
                              ⭐ {p.value}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {serviceSupplies.length>0&&(
                      <div className="appt-materials-prefs">
                        <p className="form-hint">📦 Расходники услуги:</p>
                        <div className="appt-prefs-chips">
                          {serviceSupplies.map((s,i)=>(
                            <button key={i} type="button" className="appt-pref-chip appt-pref-supply"
                              onClick={()=>{ if(!materialsUsed.includes(s.supply_name)) setMaterialsUsed(ms=>[...ms,s.supply_name]); }}>
                              📦 {s.supply_name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <div style={{display:'flex',gap:8,marginTop:8}}>
                      <input className="form-input" placeholder="Добавить материал..." value={newMaterial}
                        onChange={e=>setNewMaterial(e.target.value)}
                        onKeyDown={e=>{ if(e.key==='Enter'&&newMaterial.trim()){e.preventDefault();setMaterialsUsed(ms=>[...ms,newMaterial.trim()]);setNewMaterial('');}}}/>
                      <button type="button" className="btn btn-secondary btn-sm"
                        onClick={()=>{ if(newMaterial.trim()){setMaterialsUsed(ms=>[...ms,newMaterial.trim()]);setNewMaterial('');} }}>+</button>
                    </div>
                  </div>
                  <button className="btn btn-secondary btn-sm" onClick={saveAdminFields} disabled={saving}>
                    {saving?'...':'💾 Сохранить'}
                  </button>
                </div>
              )}

              {/* Управление статусом */}
              {isAdmin&&!isReadonly&&(
                <div className="appt-section">
                  <h3 className="appt-section-title">⚡ Управление статусом</h3>
                  <div className="appt-status-actions">
                    {appt.status!=='confirmed'&&<button className="btn btn-success" onClick={()=>openNotification('confirmed')} disabled={saving}>✅ Подтвердить</button>}
                    {appt.status!=='pending'&&<button className="btn btn-secondary" onClick={()=>applyStatus('pending')} disabled={saving}>⏳ В ожидание</button>}
                    {appt.status!=='cancelled'&&<button className="btn btn-danger" onClick={()=>openNotification('cancelled')} disabled={saving}>❌ Отменить</button>}
                  </div>
                </div>
              )}

              {/* Кнопки уведомлений */}
              {isAdmin&&!isReadonly&&(
                <div className="appt-section">
                  <div className="appt-notify-buttons">
                    <button className="btn btn-notification" onClick={()=>openNotification(null)}>📢 Сформировать уведомление</button>
                    <button className="btn btn-notification btn-notification-cancel" onClick={async ()=>{
                      setNotificationType('cancel');
                      try {
                        const { text } = await api.post('/appointments/' + appointmentId + '/notification', { custom_text:'', type:'cancel' });
                        setNotificationText(text);
                        setPendingStatus(null);
                        setShowNotification(true);
                      } catch(e) { setError(e.message); }
                    }}>📢 Уведомление об отмене</button>
                  </div>
                </div>
              )}

              {/* Кнопки для клиента */}
              {effectiveMode==='client'&&!isReadonly&&(
                <div className="appt-section">
                  {appt.status==='pending'&&!cancelConfirm&&<button className="btn btn-danger" style={{width:'100%'}} onClick={()=>setCancelConfirm(true)}>Отменить запись</button>}
                  {appt.status==='confirmed'&&!cancelConfirm&&<button className="btn btn-secondary" style={{width:'100%'}} onClick={()=>setCancelConfirm(true)}>🔔 Запросить отмену</button>}
                  {appt.status==='cancel_request'&&<div className="alert alert-info"><span>🔔</span><span>Запрос отправлен администратору</span></div>}
                  {cancelConfirm&&(
                    <div className="appt-cancel-confirm">
                      <p>{appt.status==='confirmed'?'Отправить запрос на отмену?':'Вы уверены, что хотите отменить запись?'}</p>
                      <div className="appt-cancel-actions">
                        <button className="btn btn-danger" onClick={appt.status==='confirmed'?handleClientCancelRequest:handleClientCancel} disabled={saving}>{saving?'...':'Да, подтверждаю'}</button>
                        <button className="btn btn-secondary" onClick={()=>setCancelConfirm(false)}>Нет</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Попап напоминания */}
      {showReminderPopup && (
        <ReminderPopup text={appt?.reminder||appt?.client_reminder} onClose={()=>setShowReminderPopup(false)}/>
      )}

      {showNotification&&(
        <NotificationModal appointmentId={appointmentId} initialText={notificationText} type={notificationType}
          onClose={()=>{ setShowNotification(false); setPendingStatus(null); }}
          onConfirm={handleNotificationDone} pendingStatus={pendingStatus}/>
      )}
    </>
  );
}
