// pages/BookingPage.js — Пошаговая запись к мастеру
import React, { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';
import Calendar from '../components/Calendar';
import './BookingPage.css';

// Форматирование даты для отображения
function formatDateDisplay(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function BookingPage() {
  const api = useApi();
  const [step, setStep] = useState(1);

  // Выбранные значения
  const [services, setServices] = useState([]);
  const [selectedService, setSelectedService] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');

  // Состояния загрузки
  const [loadingServices, setLoadingServices] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  // Загрузка списка услуг при монтировании
  useEffect(() => {
    api.get('/services')
      .then(setServices)
      .catch(() => setError('Не удалось загрузить услуги'))
      .finally(() => setLoadingServices(false));
  }, []);

  // Загрузка доступных слотов при выборе даты
  useEffect(() => {
    if (!selectedDate || !selectedService) return;
    setSelectedTime('');
    setLoadingSlots(true);
    api.get(`/appointments/available-slots?date=${selectedDate}&serviceId=${selectedService.id}`)
      .then(setAvailableSlots)
      .catch(() => setAvailableSlots([]))
      .finally(() => setLoadingSlots(false));
  }, [selectedDate, selectedService]);

  async function handleSubmit() {
    setError('');
    setSubmitting(true);
    try {
      await api.post('/appointments', {
        serviceId: selectedService.id,
        date: selectedDate,
        time: selectedTime,
      });
      setSuccess(true);
      setStep(4);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function resetBooking() {
    setStep(1);
    setSelectedService(null);
    setSelectedDate('');
    setSelectedTime('');
    setSuccess(false);
    setError('');
    setAvailableSlots([]);
  }

  // Индикатор шагов
  const StepIndicator = () => (
    <div className="step-indicator">
      {[1, 2, 3].map(s => (
        <React.Fragment key={s}>
          <div className={`step-dot ${step >= s ? 'active' : ''} ${step > s ? 'done' : ''}`}>
            {step > s ? '✓' : s}
          </div>
          {s < 3 && <div className={`step-line ${step > s ? 'active' : ''}`}></div>}
        </React.Fragment>
      ))}
    </div>
  );

  // ШАГ 1: Выбор услуги
  if (step === 1) {
    return (
      <div className="booking-page">
        <div className="container">
          <div className="booking-header">
            <h1>Онлайн-запись</h1>
            <p>Выберите услугу, дату и время для вашего визита</p>
            <StepIndicator />
          </div>

          <div className="booking-step-label">Шаг 1 из 3 — Выберите услугу</div>

          {error && <div className="alert alert-error"><span>⚠️</span><span>{error}</span></div>}

          {loadingServices ? (
            <div className="loading-center"><div className="loading-spinner"></div></div>
          ) : (
            <div className="services-grid">
              {services.map(service => (
                <button
                  key={service.id}
                  className={`service-card ${selectedService?.id === service.id ? 'selected' : ''}`}
                  onClick={() => setSelectedService(service)}
                >
                  <div className="service-card-icon">💅</div>
                  <div className="service-card-content">
                    <h3 className="service-card-name">{service.name}</h3>
                    <p className="service-card-desc">{service.description}</p>
                    <div className="service-card-meta">
                      <span className="service-duration">🕐 {service.duration_minutes} мин</span>
                      <span className="service-price">
                        {Number(service.price).toLocaleString('ru-RU')} ₽
                      </span>
                    </div>
                  </div>
                  {selectedService?.id === service.id && (
                    <div className="service-check">✓</div>
                  )}
                </button>
              ))}
            </div>
          )}

          <div className="booking-actions">
            <div></div>
            <button
              className="btn btn-primary"
              disabled={!selectedService}
              onClick={() => setStep(2)}
            >
              Далее →
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ШАГ 2: Выбор даты и времени
  if (step === 2) {
    return (
      <div className="booking-page">
        <div className="container">
          <div className="booking-header">
            <h1>Выберите дату и время</h1>
            <p>Услуга: <strong>{selectedService.name}</strong> · {selectedService.duration_minutes} мин</p>
            <StepIndicator />
          </div>

          <div className="booking-step-label">Шаг 2 из 3 — Выберите дату и время</div>

          <div className="datetime-layout">
            {/* Календарь */}
            <div>
              <h3 className="section-title">📅 Выберите день</h3>
              <Calendar
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                maxDays={30}
              />
            </div>

            {/* Временные слоты */}
            <div className="time-section">
              <h3 className="section-title">🕐 Доступное время</h3>
              {!selectedDate ? (
                <div className="time-placeholder">
                  <span className="time-placeholder-icon">👆</span>
                  <p>Выберите день на календаре</p>
                </div>
              ) : loadingSlots ? (
                <div className="loading-center"><div className="loading-spinner"></div></div>
              ) : availableSlots.length === 0 ? (
                <div className="time-placeholder">
                  <span className="time-placeholder-icon">😔</span>
                  <p>На {formatDateDisplay(selectedDate)}<br/>нет доступного времени</p>
                  <p className="time-placeholder-hint">Попробуйте другой день</p>
                </div>
              ) : (
                <>
                  <p className="time-date-label">{formatDateDisplay(selectedDate)}</p>
                  <div className="time-grid fade-in">
                    {availableSlots.map(slot => (
                      <button
                        key={slot}
                        className={`time-slot ${selectedTime === slot ? 'selected' : ''}`}
                        onClick={() => setSelectedTime(slot)}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="booking-actions">
            <button className="btn btn-secondary" onClick={() => setStep(1)}>
              ← Назад
            </button>
            <button
              className="btn btn-primary"
              disabled={!selectedDate || !selectedTime}
              onClick={() => setStep(3)}
            >
              Далее →
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ШАГ 3: Подтверждение
  if (step === 3) {
    return (
      <div className="booking-page">
        <div className="container">
          <div className="booking-header">
            <h1>Подтверждение записи</h1>
            <p>Проверьте данные перед отправкой</p>
            <StepIndicator />
          </div>

          <div className="booking-step-label">Шаг 3 из 3 — Подтверждение</div>

          {error && <div className="alert alert-error"><span>⚠️</span><span>{error}</span></div>}

          <div className="confirmation-card">
            <div className="confirmation-icon">💐</div>
            <h2 className="confirmation-title">Ваша запись</h2>

            <div className="confirmation-details">
              <div className="confirmation-row">
                <span className="confirmation-label">💅 Услуга</span>
                <span className="confirmation-value">{selectedService.name}</span>
              </div>
              <div className="confirmation-row">
                <span className="confirmation-label">📅 Дата</span>
                <span className="confirmation-value">{formatDateDisplay(selectedDate)}</span>
              </div>
              <div className="confirmation-row">
                <span className="confirmation-label">🕐 Время начала</span>
                <span className="confirmation-value">{selectedTime}</span>
              </div>
              <div className="confirmation-row">
                <span className="confirmation-label">⏱ Длительность</span>
                <span className="confirmation-value">{selectedService.duration_minutes} минут</span>
              </div>
              <div className="confirmation-row total">
                <span className="confirmation-label">💰 Стоимость</span>
                <span className="confirmation-value price">
                  {Number(selectedService.price).toLocaleString('ru-RU')} ₽
                </span>
              </div>
            </div>

            <div className="confirmation-note">
              <span>ℹ️</span>
              После отправки запись будет ожидать подтверждения от мастера
            </div>
          </div>

          <div className="booking-actions">
            <button className="btn btn-secondary" onClick={() => setStep(2)}>
              ← Назад
            </button>
            <button
              className="btn btn-primary"
              onClick={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <><span className="loading-spinner"></span> Отправка...</>
              ) : (
                '🌸 Подтвердить запись'
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ШАГ 4: Успех
  if (step === 4) {
    return (
      <div className="booking-page">
        <div className="container">
          <div className="success-card fade-in">
            <div className="success-icon">🎉</div>
            <h2>Запись отправлена!</h2>
            <p className="success-message">
              Ваша запись на <strong>{formatDateDisplay(selectedDate)}</strong> в{' '}
              <strong>{selectedTime}</strong> отправлена на подтверждение администратору. Ожидайте.
            </p>
            <div className="success-actions">
              <button className="btn btn-primary" onClick={resetBooking}>
                Записаться ещё раз
              </button>
              <a href="/my-appointments" className="btn btn-secondary">
                Мои записи
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
