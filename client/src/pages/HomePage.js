// pages/HomePage.js — Главная страница (для неавторизованных)
import React from 'react';
import { Link } from 'react-router-dom';
import './HomePage.css';

export default function HomePage() {
  return (
    <div className="home-page">
      {/* Hero секция */}
      <section className="hero">
        <div className="container">
          <div className="hero-content">
            <div className="hero-text">
              <div className="hero-label">✨ Профессиональный уход</div>
              <h1 className="hero-title">
                Запишитесь<br/>
                <span className="hero-title-accent">онлайн</span><br/>
                к мастеру
              </h1>
              <p className="hero-desc">
                Удобная онлайн-запись к мастеру маникюра. Выбирайте удобное время и получайте безупречный результат.
              </p>
              <div className="hero-actions">
                <Link to="/login" className="btn btn-primary hero-btn">
                  🌸 Записаться
                </Link>
              </div>
            </div>
            <div className="hero-visual">
              <div className="hero-card">
                <div className="hero-card-icon">💅</div>
                <div className="hero-card-services">
                  {['Маникюр', 'Педикюр', 'Наращивание', 'Гель-лак'].map(s => (
                    <div key={s} className="hero-service-pill">{s}</div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Преимущества */}
      <section className="features">
        <div className="container">
          <h2 className="features-title">Почему выбирают нас</h2>
          <div className="features-grid">
            {[
              { icon: '🕐', title: 'Онлайн 24/7', desc: 'Записывайтесь в любое время суток без звонков' },
              { icon: '✅', title: 'Быстрое подтверждение', desc: 'Мастер подтверждает запись в течение нескольких часов' },
              { icon: '💎', title: 'Качество', desc: 'Только профессиональные материалы и проверенные техники' },
              { icon: '📱', title: 'Удобно с телефона', desc: 'Адаптивный интерфейс для записи с любого устройства' },
            ].map((f, i) => (
              <div key={i} className="feature-card">
                <div className="feature-icon">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="cta">
        <div className="container">
          <div className="cta-inner">
            <h2>Готовы к преображению?</h2>
            <p>Зарегистрируйтесь и запишитесь прямо сейчас</p>
            <Link to="/login" className="btn btn-primary">
              Начать →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
