import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useApi } from '../hooks/useApi';
import './ProfilePage.css';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const api = useApi();

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState('');
  const [telegram, setTelegram] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [maxId, setMaxId] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showPasswordSection, setShowPasswordSection] = useState(false);

  useEffect(() => {
    api.get('/auth/me').then(data => {
      setName(data.name||''); setEmail(data.email||'');
      setTelegram(data.telegram||''); setWhatsapp(data.whatsapp||''); setMaxId(data.max_id||'');
    }).catch(()=>{});
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setError(''); setSuccess('');
    if (showPasswordSection) {
      if (newPassword !== confirmNewPassword) { setError('Новые пароли не совпадают'); return; }
      if (newPassword && newPassword.length < 6) { setError('Новый пароль минимум 6 символов'); return; }
    }
    setSaving(true);
    try {
      const body = { name, email, telegram, whatsapp, max_id: maxId };
      if (showPasswordSection && newPassword) { body.currentPassword = currentPassword; body.newPassword = newPassword; }
      const updated = await api.put('/auth/me', body);
      updateUser(updated);
      setSuccess('Профиль успешно обновлён!');
      setCurrentPassword(''); setNewPassword(''); setConfirmNewPassword('');
      setTimeout(()=>setSuccess(''), 4000);
    } catch(err) { setError(err.message); }
    finally { setSaving(false); }
  }

  return (
    <div className="profile-page">
      <div className="container">
        <div className="profile-header">
          <div className="profile-avatar">{user?.name?user.name[0].toUpperCase():user?.phone?.[0]||'?'}</div>
          <div>
            <h1>{user?.name||'Мой профиль'}</h1>
            <p className="profile-phone">📱 {user?.phone}</p>
            <span className={`role-badge ${user?.role==='admin'?'role-admin':'role-client'}`}>{user?.role==='admin'?'👑 Администратор':'✨ Клиент'}</span>
          </div>
        </div>

        <div className="profile-card card">
          <h2>Данные аккаунта</h2>
          {error && <div className="alert alert-error"><span>⚠️</span><span>{error}</span></div>}
          {success && <div className="alert alert-success"><span>✅</span><span>{success}</span></div>}

          <form onSubmit={handleSave}>
            <div className="form-group">
              <label className="form-label">Имя</label>
              <input className="form-input" placeholder="Ваше имя" value={name} onChange={e=>setName(e.target.value)}/>
            </div>
            <div className="form-group">
              <label className="form-label">Номер телефона</label>
              <input className="form-input" value={user?.phone||''} readOnly style={{background:'var(--color-beige)',cursor:'not-allowed'}}/>
              <p className="form-hint">Номер телефона изменить нельзя</p>
            </div>

            {/* Каналы связи */}
            <div className="profile-contacts-section">
              <h3 style={{fontSize:15,marginBottom:14}}>📬 Каналы связи</h3>
              <p className="form-hint" style={{marginBottom:16}}>Заполните, чтобы получать уведомления о записи в удобном вам мессенджере</p>
              <div className="form-group">
                <label className="form-label">📧 Email</label>
                <input type="email" className="form-input" placeholder="your@email.com" value={email} onChange={e=>setEmail(e.target.value)}/>
              </div>
              <div className="form-group">
                <label className="form-label">✈️ Telegram</label>
                <input className="form-input" placeholder="@username или chat_id" value={telegram} onChange={e=>setTelegram(e.target.value)}/>
              </div>
              <div className="form-group">
                <label className="form-label">💬 WhatsApp</label>
                <input className="form-input" placeholder="+7 999 000-00-00" value={whatsapp} onChange={e=>setWhatsapp(e.target.value)}/>
              </div>
              <div className="form-group">
                <label className="form-label">📱 MAX</label>
                <input className="form-input" placeholder="username или ID" value={maxId} onChange={e=>setMaxId(e.target.value)}/>
              </div>
            </div>

            <div className="password-section">
              <button type="button" className="password-toggle" onClick={()=>setShowPasswordSection(s=>!s)}>
                {showPasswordSection?'▲ Скрыть':'🔑 Изменить пароль'}
              </button>
              {showPasswordSection && (
                <div className="password-fields fade-in">
                  <div className="form-group"><label className="form-label">Текущий пароль</label><input type="password" className="form-input" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)}/></div>
                  <div className="form-group"><label className="form-label">Новый пароль</label><input type="password" className="form-input" placeholder="Минимум 6 символов" value={newPassword} onChange={e=>setNewPassword(e.target.value)}/></div>
                  <div className="form-group"><label className="form-label">Повторите новый пароль</label><input type="password" className="form-input" value={confirmNewPassword} onChange={e=>setConfirmNewPassword(e.target.value)}/></div>
                </div>
              )}
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving} style={{marginTop:8}}>
              {saving ? <><span className="loading-spinner"></span> Сохранение...</> : '💾 Сохранить изменения'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
