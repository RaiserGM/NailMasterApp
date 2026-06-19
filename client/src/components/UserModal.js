import React, { useState, useEffect, useCallback } from 'react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import StatusBadge from './StatusBadge';
import AppointmentModal from './AppointmentModal';
import './UserModal.css';

function formatDate(ds) {
  const [y,m,d]=ds.split('-').map(Number);
  return new Date(y,m-1,d).toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'});
}
const EMPTY = {phone:'',name:'',salutation:'',role:'client',newPassword:'',is_active:1,notes:'',reminder:'',confirm_text:'',email:'',telegram:'',whatsapp:'',max_id:''};

export default function UserModal({ userId, onClose, onSaved }) {
  const api = useApi();
  const { user: currentUser } = useAuth();
  const isEdit = Boolean(userId);
  const isAdmin = currentUser?.role === 'admin';

  const [tab, setTab] = useState('info');
  const [form, setForm] = useState(EMPTY);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [preferences, setPreferences] = useState([]);
  const [prefsLoading, setPrefsLoading] = useState(false);
  const [designs, setDesigns] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [userData, setUserData] = useState(null);
  const [selectedApptId, setSelectedApptId] = useState(null);
  const [newPref, setNewPref] = useState({type:'design',service_id:'',value:'',notes:''});
  const [addingPref, setAddingPref] = useState(false);

  useEffect(() => {
    const h=e=>{if(e.key==='Escape'&&!selectedApptId)onClose();};
    window.addEventListener('keydown',h); return ()=>window.removeEventListener('keydown',h);
  },[onClose,selectedApptId]);

  useEffect(()=>{
    api.get('/designs').then(setDesigns).catch(()=>{});
    api.get('/services').then(setServices).catch(()=>{});
  },[]);

  useEffect(()=>{
    if(!isEdit)return;
    api.get('/users').then(users=>{
      const u=users.find(x=>x.id===userId);
      if(u){setUserData(u);setForm({phone:u.phone,name:u.name||'',salutation:u.salutation||'',role:u.role,newPassword:'',is_active:u.is_active,notes:u.notes||'',reminder:u.reminder||'',confirm_text:u.confirm_text||'',email:u.email||'',telegram:u.telegram||'',whatsapp:u.whatsapp||'',max_id:u.max_id||''});}
    }).catch(()=>setError('Ошибка загрузки')).finally(()=>setLoading(false));
  },[userId]);

  useEffect(()=>{
    if(tab==='history'&&userId){setHistoryLoading(true);api.get(`/users/${userId}/appointments`).then(setHistory).catch(()=>setHistory([])).finally(()=>setHistoryLoading(false));}
    if(tab==='prefs'&&userId){setPrefsLoading(true);api.get(`/designs/preferences/${userId}`).then(setPreferences).catch(()=>setPreferences([])).finally(()=>setPrefsLoading(false));}
  },[tab,userId]);

  async function handleSave(e) {
    e.preventDefault(); setError(''); setSuccess('');
    if(!isEdit&&!form.phone){setError('Введите номер телефона');return;}
    if(!isEdit&&form.newPassword.length<6){setError('Пароль минимум 6 символов');return;}
    setSaving(true);
    try {
      const saved=isEdit?await api.put(`/users/${userId}`,form):await api.post('/users',{...form,password:form.newPassword});
      setSuccess('Сохранено!'); setTimeout(()=>setSuccess(''),3000); onSaved&&onSaved(saved);
    } catch(err){setError(err.message);} finally{setSaving(false);}
  }

  async function addPreference(type) {
    const val=newPref.type===type?newPref.value:'';
    if(!val.trim())return;
    setAddingPref(true);
    try{
      const p=await api.post('/designs/preferences',{user_id:userId,...newPref,type});
      setPreferences(prev=>[...prev,p]);
      setNewPref({type:'design',service_id:'',value:'',notes:''});
    }catch(err){alert(err.message);} finally{setAddingPref(false);}
  }

  async function deletePreference(id){
    try{await api.delete(`/designs/preferences/${id}`);setPreferences(p=>p.filter(x=>x.id!==id));}
    catch(err){alert(err.message);}
  }

  const designPrefs=preferences.filter(p=>p.type==='design');
  const materialPrefs=preferences.filter(p=>p.type==='material');

  return (
    <>
      <div className="umodal-overlay" onClick={onClose}>
        <form className="umodal" onClick={e=>e.stopPropagation()} onSubmit={handleSave}>
          <div className="umodal-header">
            <div className="umodal-header-left">
              <div className="umodal-avatar">{form.name?form.name[0].toUpperCase():(form.phone?.[0]||'?')}</div>
              <div><h2 className="umodal-title">{isEdit?(form.name||form.phone):'Новый клиент'}</h2>{isEdit&&<p className="umodal-phone">{form.phone}</p>}</div>
            </div>
            <button type="button" className="modal-close-btn" onClick={onClose}>✕</button>
          </div>

          {isEdit&&(
            <div className="umodal-tabs">
              <button type="button" className={`umodal-tab ${tab==='info'?'active':''}`} onClick={()=>setTab('info')}>👤 Данные</button>
              {isAdmin&&<button type="button" className={`umodal-tab ${tab==='prefs'?'active':''}`} onClick={()=>setTab('prefs')}>🎨 Предпочтения</button>}
              {isAdmin&&<button type="button" className={`umodal-tab ${tab==='history'?'active':''}`} onClick={()=>setTab('history')}>📋 История {userData&&<span className="umodal-tab-count">{userData.appointments_count}</span>}</button>}
            </div>
          )}

          {loading?<div className="loading-center" style={{padding:48,flex:1}}><div className="loading-spinner"></div></div>:(
            <>
              {(tab==='info'||!isEdit)&&(
                <div className="umodal-body">
                  {error&&<div className="alert alert-error"><span>⚠️</span><span>{error}</span></div>}
                  {success&&<div className="alert alert-success"><span>✅</span><span>{success}</span></div>}
                  <div className="umodal-form-grid">
                    <div className="form-group"><label className="form-label">Обращение</label><input className="form-input" placeholder="Уважаемая..." value={form.salutation} onChange={e=>setForm(f=>({...f,salutation:e.target.value}))}/><p className="form-hint">{"{{salutation}}"} в шаблонах</p></div>
                    <div className="form-group"><label className="form-label">Имя</label><input className="form-input" placeholder="Имя клиента" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))}/></div>
                    {!isEdit?<div className="form-group"><label className="form-label">Телефон *</label><input className="form-input" placeholder="+7 999 000-00-00" value={form.phone} onChange={e=>setForm(f=>({...f,phone:e.target.value}))} required/></div>
                    :<div className="form-group"><label className="form-label">Телефон</label><input className="form-input" value={form.phone} readOnly style={{background:'var(--color-beige)',cursor:'not-allowed'}}/></div>}
                    {isAdmin&&<div className="form-group"><label className="form-label">Роль</label><select className="form-input" value={form.role} onChange={e=>setForm(f=>({...f,role:e.target.value}))}><option value="client">✨ Клиент</option><option value="admin">👑 Администратор</option></select></div>}
                    <div className="form-group umodal-full"><label className="form-label">{isEdit?'Новый пароль (необязательно)':'Пароль *'}</label><input type="password" className="form-input" placeholder={isEdit?'Оставьте пустым':'Минимум 6 символов'} value={form.newPassword} onChange={e=>setForm(f=>({...f,newPassword:e.target.value}))} required={!isEdit}/></div>
                    {isAdmin&&isEdit&&<div className="form-group"><label className="form-label">Статус</label><select className="form-input" value={form.is_active} onChange={e=>setForm(f=>({...f,is_active:Number(e.target.value)}))} disabled={userId===currentUser?.id}><option value={1}>✅ Активен</option><option value={0}>🔒 Заблокирован</option></select></div>}
                  </div>

                  {/* Каналы связи — видны всем */}
                  <div className="umodal-contact-section">
                    <h4 className="umodal-section-title">📬 Каналы связи (для уведомлений)</h4>
                    <div className="umodal-form-grid">
                      <div className="form-group"><label className="form-label">📧 Email</label><input type="email" className="form-input" placeholder="client@example.com" value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))}/></div>
                      <div className="form-group"><label className="form-label">✈️ Telegram</label><input className="form-input" placeholder="@username или chat_id" value={form.telegram} onChange={e=>setForm(f=>({...f,telegram:e.target.value}))}/></div>
                      <div className="form-group"><label className="form-label">💬 WhatsApp</label><input className="form-input" placeholder="+7 999 000-00-00" value={form.whatsapp} onChange={e=>setForm(f=>({...f,whatsapp:e.target.value}))}/></div>
                      <div className="form-group"><label className="form-label">📱 MAX (VK)</label><input className="form-input" placeholder="username или chat_id" value={form.max_id} onChange={e=>setForm(f=>({...f,max_id:e.target.value}))}/></div>
                    </div>
                  </div>

                  {/* Только для администратора */}
                  {isAdmin&&(
                    <div className="umodal-admin-section">
                      <h4 className="umodal-section-title">🔐 Только для администратора</h4>
                      <div className="form-group"><label className="form-label">📝 Примечание</label><textarea className="form-input umodal-notes" rows={2} value={form.notes} onChange={e=>setForm(f=>({...f,notes:e.target.value}))} placeholder="Особенности..."/></div>
                      <div className="form-group"><label className="form-label">📌 Напоминание (попап при открытии записи)</label><textarea className="form-input umodal-notes" rows={2} value={form.reminder} onChange={e=>setForm(f=>({...f,reminder:e.target.value}))} style={{borderColor:form.reminder?'#ff7043':undefined}}/>{form.reminder&&<p className="form-hint" style={{color:'#e65100'}}>⚠️ Будет показан попап</p>}</div>
                      <div className="form-group"><label className="form-label">✉️ Доп. текст для подтверждения</label><textarea className="form-input umodal-notes" rows={2} value={form.confirm_text} onChange={e=>setForm(f=>({...f,confirm_text:e.target.value}))} placeholder={"{{confirm_text}} в шаблоне"}/></div>
                    </div>
                  )}
                </div>
              )}

              {/* === ПРЕДПОЧТЕНИЯ === */}
              {tab==='prefs'&&isEdit&&isAdmin&&(
                <div className="umodal-body">
                  {prefsLoading?<div className="loading-center"><div className="loading-spinner"></div></div>:(
                    <>
                      <div className="prefs-section">
                        <h4 className="umodal-section-title">🎨 Предпочтения по дизайнам</h4>
                        <div className="prefs-list">{designPrefs.length===0&&<p className="prefs-empty">Не указаны</p>}{designPrefs.map(p=><div key={p.id} className="pref-tag">🎨 {p.value}{p.service_name&&<span className="pref-service"> ({p.service_name})</span>}{p.notes&&<span className="pref-notes"> — {p.notes}</span>}<button type="button" onClick={()=>deletePreference(p.id)} className="pref-del">✕</button></div>)}</div>
                        <div className="pref-add-form">
                          <select className="form-input" value={newPref.service_id} onChange={e=>setNewPref(p=>({...p,service_id:e.target.value,type:'design'}))} style={{maxWidth:150}}><option value="">Все услуги</option>{services.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
                          <select className="form-input" value={newPref.type==='design'?newPref.value:''} onChange={e=>setNewPref(p=>({...p,value:e.target.value,type:'design'}))} style={{flex:1}}><option value="">Выберите дизайн...</option>{designs.map(d=><option key={d.id} value={d.name}>{d.name}</option>)}</select>
                          <input className="form-input" placeholder="Заметка" value={newPref.type==='design'?newPref.notes:''} onChange={e=>setNewPref(p=>({...p,notes:e.target.value,type:'design'}))} style={{maxWidth:120}}/>
                          <button type="button" className="btn btn-success btn-sm" onClick={()=>addPreference('design')} disabled={addingPref||!newPref.value}>+</button>
                        </div>
                      </div>
                      <div className="prefs-section">
                        <h4 className="umodal-section-title">📦 Предпочтения по материалам</h4>
                        <div className="prefs-list">{materialPrefs.length===0&&<p className="prefs-empty">Не указаны</p>}{materialPrefs.map(p=><div key={p.id} className="pref-tag pref-material">📦 {p.value}{p.service_name&&<span className="pref-service"> ({p.service_name})</span>}{p.notes&&<span className="pref-notes"> — {p.notes}</span>}<button type="button" onClick={()=>deletePreference(p.id)} className="pref-del">✕</button></div>)}</div>
                        <div className="pref-add-form">
                          <select className="form-input" value={newPref.type==='material'?newPref.service_id:''} onChange={e=>setNewPref(p=>({...p,service_id:e.target.value,type:'material'}))} style={{maxWidth:150}}><option value="">Все услуги</option>{services.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
                          <input className="form-input" placeholder="Название материала / бренд..." value={newPref.type==='material'?newPref.value:''} onChange={e=>setNewPref(p=>({...p,value:e.target.value,type:'material'}))} style={{flex:1}}/>
                          <input className="form-input" placeholder="Заметка" value={newPref.type==='material'?newPref.notes:''} onChange={e=>setNewPref(p=>({...p,notes:e.target.value,type:'material'}))} style={{maxWidth:120}}/>
                          <button type="button" className="btn btn-success btn-sm" onClick={()=>addPreference('material')} disabled={addingPref||!newPref.value}>+</button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* === ИСТОРИЯ === */}
              {tab==='history'&&isEdit&&(
                <div className="umodal-history">
                  {historyLoading?<div className="loading-center"><div className="loading-spinner"></div></div>:history.length===0?<div className="umodal-history-empty"><span>📋</span><p>Записей пока нет</p></div>:(
                    <div className="umodal-history-list">{history.map(a=>(
                      <div key={a.id} className="umodal-appt-card umodal-appt-clickable" onClick={()=>setSelectedApptId(a.id)}>
                        <div className="umodal-appt-top"><div className="umodal-appt-service">{a.service_name}</div><StatusBadge status={a.status}/></div>
                        <div className="umodal-appt-details"><span>📅 {formatDate(a.appointment_date)}</span><span>🕐 {a.start_time}</span><span>⏱ {a.duration_minutes} мин</span><span>💰 {Number(a.total_price??a.price).toLocaleString('ru-RU')} ₽</span></div>
                        {a.admin_notes&&<div className="umodal-appt-notes">📝 {a.admin_notes}</div>}
                        {a.reminder&&<div className="umodal-appt-notes" style={{color:'#e65100'}}>📌 {a.reminder}</div>}
                        {a.materials_used&&JSON.parse(a.materials_used||'[]').length>0&&<div className="umodal-appt-notes">📦 {JSON.parse(a.materials_used).join(', ')}</div>}
                      </div>
                    ))}</div>
                  )}
                </div>
              )}
            </>
          )}

          {(tab==='info'||!isEdit)&&(
            <div className="umodal-footer">
              <button type="button" className="btn btn-secondary" onClick={onClose}>Отмена</button>
              <button type="submit" className="btn btn-primary" disabled={saving||loading}>{saving?<><span className="loading-spinner"></span> Сохранение...</>:(isEdit?'💾 Сохранить':'✅ Создать клиента')}</button>
            </div>
          )}
        </form>
      </div>
      {selectedApptId&&<AppointmentModal appointmentId={selectedApptId} mode="readonly" onClose={()=>setSelectedApptId(null)} onUpdate={()=>{}}/>}
    </>
  );
}
