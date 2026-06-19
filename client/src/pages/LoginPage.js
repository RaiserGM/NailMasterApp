// pages/LoginPage.js — Страница входа и регистрации
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './LoginPage.css';

export default function LoginPage() {
  const [isRegister, setIsRegister] = useState(false);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';
      const body = isRegister ? { phone, password, confirmPassword, name } : { phone, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Произошла ошибка'); return; }

      login(data.token, data.user);
      // Проверяем сохранённый redirect (например, после перехода по ссылке из уведомления)
      const savedAppt = sessionStorage.getItem('redirect_appointment');
      if (savedAppt) {
        sessionStorage.removeItem('redirect_appointment');
        navigate(`/appointment/${savedAppt}`);
      } else {
        navigate(data.user.role === 'admin' ? '/admin/pending' : '/booking');
      }
    } catch {
      setError('Не удалось подключиться к серверу');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-bg">
        <div className="login-bg-blob blob-1"></div>
        <div className="login-bg-blob blob-2"></div>
        <div className="login-bg-blob blob-3"></div>
      </div>

      <div className="login-card fade-in">
        <div className="login-logo">
          <div className="login-logo-icon">🌸</div>
          <h1 className="login-logo-title">Manicure Studio</h1>
          <p className="login-logo-sub">Профессиональный маникюр</p>
        </div>

        <div className="login-tabs">
          <button className={`login-tab ${!isRegister ? 'active' : ''}`} onClick={() => { setIsRegister(false); setError(''); }}>Вход</button>
          <button className={`login-tab ${isRegister ? 'active' : ''}`} onClick={() => { setIsRegister(true); setError(''); }}>Регистрация</button>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          {error && <div className="alert alert-error"><span>⚠️</span><span>{error}</span></div>}

          {isRegister && (
            <div className="form-group">
              <label className="form-label">Имя</label>
              <input
                type="text"
                className="form-input"
                placeholder="Ваше имя"
                value={name}
                onChange={e => setName(e.target.value)}
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Номер телефона</label>
            <input
              type="text"
              className="form-input"
              placeholder="+7 (999) 000-00-00"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              required
              autoFocus={!isRegister}
            />
            <p className="form-hint">Российский номер (11 цифр) или «admin»</p>
          </div>

          <div className="form-group">
            <label className="form-label">Пароль</label>
            <input
              type="password"
              className="form-input"
              placeholder="Минимум 6 символов"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </div>

          {isRegister && (
            <div className="form-group">
              <label className="form-label">Подтверждение пароля</label>
              <input
                type="password"
                className="form-input"
                placeholder="Повторите пароль"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                required
              />
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', marginTop: 8 }}>
            {loading ? <><span className="loading-spinner"></span> Загрузка...</> : (isRegister ? '✨ Создать аккаунт' : '🌸 Войти')}
          </button>
        </form>

      </div>
    </div>
  );
}
