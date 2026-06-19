// components/Calendar.js — Интерактивный календарь без сторонних библиотек
import React, { useState } from 'react';
import './Calendar.css';

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const MONTHS = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
];

function formatDate(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Возвращает массив дней для отображения в сетке календаря
 * с учётом смещения для правильного выравнивания (пн = первый день)
 */
function getCalendarDays(year, month) {
  const firstDay = new Date(year, month, 1).getDay();
  // В JS воскресенье = 0, нам нужно пн = 0
  const startOffset = (firstDay === 0 ? 6 : firstDay - 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const days = [];
  // Пустые ячейки до первого дня
  for (let i = 0; i < startOffset; i++) {
    days.push(null);
  }
  // Дни месяца
  for (let d = 1; d <= daysInMonth; d++) {
    days.push(d);
  }
  return days;
}

export default function Calendar({ selectedDate, onSelectDate, maxDays = 30 }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const maxDate = new Date(today);
  maxDate.setDate(maxDate.getDate() + maxDays);

  const days = getCalendarDays(viewYear, viewMonth);

  // Первый месяц доступный для навигации
  const minMonth = today.getMonth();
  const minYear = today.getFullYear();

  // Последний доступный месяц
  const maxMonth = maxDate.getMonth();
  const maxYear = maxDate.getFullYear();

  const canGoBack = !(viewYear === minYear && viewMonth === minMonth);
  const canGoForward = !(viewYear === maxYear && viewMonth === maxMonth);

  function prevMonth() {
    if (!canGoBack) return;
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(y => y - 1);
    } else {
      setViewMonth(m => m - 1);
    }
  }

  function nextMonth() {
    if (!canGoForward) return;
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(y => y + 1);
    } else {
      setViewMonth(m => m + 1);
    }
  }

  function handleDayClick(day) {
    if (!day) return;
    const date = new Date(viewYear, viewMonth, day);
    date.setHours(0, 0, 0, 0);
    if (date < today || date > maxDate) return;
    onSelectDate(formatDate(viewYear, viewMonth, day));
  }

  function getDayClass(day) {
    if (!day) return 'calendar-day empty';
    
    const date = new Date(viewYear, viewMonth, day);
    date.setHours(0, 0, 0, 0);
    const dateStr = formatDate(viewYear, viewMonth, day);

    const isToday = date.getTime() === today.getTime();
    const isPast = date < today;
    const isFuture = date > maxDate;
    const isSelected = selectedDate === dateStr;
    const isUnavailable = isPast || isFuture;

    let cls = 'calendar-day';
    if (isToday) cls += ' today';
    if (isSelected) cls += ' selected';
    if (isUnavailable) cls += ' disabled';
    if (!isUnavailable) cls += ' available';

    return cls;
  }

  return (
    <div className="calendar">
      {/* Шапка с навигацией */}
      <div className="calendar-header">
        <button
          className="calendar-nav"
          onClick={prevMonth}
          disabled={!canGoBack}
          aria-label="Предыдущий месяц"
        >
          ‹
        </button>
        <div className="calendar-title">
          {MONTHS[viewMonth]} {viewYear}
        </div>
        <button
          className="calendar-nav"
          onClick={nextMonth}
          disabled={!canGoForward}
          aria-label="Следующий месяц"
        >
          ›
        </button>
      </div>

      {/* Дни недели */}
      <div className="calendar-grid">
        {WEEKDAYS.map(wd => (
          <div key={wd} className="calendar-weekday">{wd}</div>
        ))}

        {/* Дни месяца */}
        {days.map((day, idx) => (
          <button
            key={idx}
            className={getDayClass(day)}
            onClick={() => handleDayClick(day)}
            disabled={!day || new Date(viewYear, viewMonth, day) < today || new Date(viewYear, viewMonth, day) > maxDate}
            aria-label={day ? `${day} ${MONTHS[viewMonth]}` : undefined}
          >
            {day}
          </button>
        ))}
      </div>

      {/* Легенда */}
      <div className="calendar-legend">
        <span className="legend-item">
          <span className="legend-dot today-dot"></span> Сегодня
        </span>
        <span className="legend-item">
          <span className="legend-dot selected-dot"></span> Выбрано
        </span>
        <span className="legend-item">
          <span className="legend-dot disabled-dot"></span> Недоступно
        </span>
      </div>
    </div>
  );
}
