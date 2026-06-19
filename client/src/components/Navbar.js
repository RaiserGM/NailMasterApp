import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Navbar.css';

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userDropOpen, setUserDropOpen] = useState(false);
  const dropRef = useRef(null);

  const isAdmin = user?.role === 'admin';

  // Закрываем дропдаун при клике вне
  useEffect(() => {
    function handleClickOutside(e) {
      if (dropRef.current && !dropRef.current.contains(e.target)) setUserDropOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Закрываем меню при смене роута
  useEffect(() => { setMenuOpen(false); setUserDropOpen(false); }, [location.pathname]);

  function handleLogout() { logout(); navigate('/'); }

  const clientLinks = [
    { to:'/booking', label:'✂️ Записаться' },
    { to:'/my-appointments', label:'📋 Мои записи' },
    { to:'/profile', label:'👤 Профиль' },
  ];
  const adminLinks = [
    { to:'/admin/pending', label:'⚡ Подтверждения' },
    { to:'/admin/reminders', label:'🔔 Напоминания' },
    { to:'/admin/appointments', label:'📋 Записи' },
    { to:'/admin/calendar', label:'🗓 Календарь' },
    { to:'/admin/services', label:'💅 Услуги' },
    { to:'/admin/users', label:'👥 Клиенты' },
    { to:'/admin/warehouse', label:'📦 Склад' },
    { to:'/admin/designs', label:'🎨 Дизайны' },
    { to:'/admin/settings', label:'⚙️ Настройки' },
  ];
  const links = isAdmin ? adminLinks : clientLinks;

  return (
    <nav className="navbar">
      <div className="navbar-inner container">
        {/* Логотип */}
        <Link to={user ? (isAdmin?'/admin/appointments':'/booking') : '/'} className="navbar-logo">
          <span className="navbar-logo-icon">🌸</span>
          <div>
            <div className="navbar-logo-title">Manicure Studio</div>
            <div className="navbar-logo-sub">{isAdmin?'Панель управления':'Онлайн-запись'}</div>
          </div>
        </Link>

        {/* Ссылки десктоп */}
        {user && (
          <div className="navbar-links">
            {links.map(l => (
              <Link key={l.to} to={l.to} className={`navbar-link ${location.pathname.startsWith(l.to)?'active':''}`}>
                {l.label}
              </Link>
            ))}
          </div>
        )}

        {/* Правая часть */}
        <div className="navbar-right">
          {user ? (
            <>
              {/* Данные пользователя — на мобильном кликабельны */}
              <div className="navbar-user-wrap" ref={dropRef}>
                <button
                  className="navbar-user-btn"
                  onClick={() => setUserDropOpen(o => !o)}
                  aria-label="Меню пользователя"
                >
                  <span className="navbar-user-icon">{isAdmin?'👑':'✨'}</span>
                  <div className="navbar-user-details">
                    {user.name && <span className="navbar-user-name">{user.name}</span>}
                    <span className="navbar-user-phone">{user.phone}</span>
                  </div>
                  <span className="navbar-user-chevron">{userDropOpen?'▲':'▼'}</span>
                </button>

                {/* Дропдаун с подменю — на мобильном главный способ навигации */}
                {userDropOpen && (
                  <div className="navbar-user-dropdown">
                    {links.map(l => (
                      <Link key={l.to} to={l.to} className={`navbar-drop-link ${location.pathname.startsWith(l.to)?'active':''}`}>
                        {l.label}
                      </Link>
                    ))}
                    <div className="navbar-drop-divider" />
                    <button className="navbar-drop-logout" onClick={handleLogout}>
                      🚪 Выйти из аккаунта
                    </button>
                  </div>
                )}
              </div>

              {/* Кнопка выхода — только на десктопе */}
              <button onClick={handleLogout} className="btn btn-logout navbar-logout-desk" title="Выйти">
                <span className="logout-icon">🚪</span>
                <span className="logout-label">Выйти</span>
              </button>
            </>
          ) : (
            <Link to="/login" className="btn btn-primary btn-sm">Войти</Link>
          )}
        </div>
      </div>
    </nav>
  );
}
