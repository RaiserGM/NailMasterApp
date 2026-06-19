// AdminCalendarPage.js — Календарь записей с просмотром по дням
import React, { useState, useEffect, useCallback } from 'react';
import { useApi } from '../../hooks/useApi';
import StatusBadge from '../../components/StatusBadge';
import AppointmentModal from '../../components/AppointmentModal';
import './AdminCalendarPage.css';

const MONTHS = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const WDAYS = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];

function pad(n) { return String(n).padStart(2,'0'); }
function toStr(y,m,d) { return `${y}-${pad(m+1)}-${pad(d)}`; }

function getCalDays(y, m) {
  const fd = new Date(y,m,1).getDay();
  const offset = fd===0?6:fd-1;
  const dim = new Date(y,m+1,0).getDate();
  const days = [];
  for(let i=0;i<offset;i++) days.push(null);
  for(let d=1;d<=dim;d++) days.push(d);
  return days;
}

const STATUS_COLOR = {
  pending:'#f5a623', confirmed:'#7bc67e', cancelled:'#e57373',
  cancel_request:'#ff7043', completed:'#90a4ae'
};

export default function AdminCalendarPage() {
  const api = useApi();
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [allAppts, setAllAppts] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [dayAppts, setDayAppts] = useState([]);
  const [dayLoading, setDayLoading] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);

  // Загружаем все записи месяца
  const fetchMonth = useCallback(() => {
    setLoading(true);
    const m = `${year}-${pad(month+1)}`;
    api.get(`/appointments?month=${m}`)
      .then(setAllAppts)
      .catch(()=>{})
      .finally(()=>setLoading(false));
  }, [year, month]);

  useEffect(() => { fetchMonth(); }, [fetchMonth]);

  async function selectDate(dateStr) {
    setSelectedDate(dateStr);
    setDayLoading(true);
    try {
      const data = await api.get(`/appointments/by-date?date=${dateStr}`);
      setDayAppts(data);
    } catch { setDayAppts([]); }
    finally { setDayLoading(false); }
  }

  function prevMonth() {
    if (month===0) { setMonth(11); setYear(y=>y-1); }
    else setMonth(m=>m-1);
  }
  function nextMonth() {
    if (month===11) { setMonth(0); setYear(y=>y+1); }
    else setMonth(m=>m+1);
  }

  // Группируем записи по дате для индикаторов
  const apptsByDate = {};
  allAppts.forEach(a => {
    if (!apptsByDate[a.appointment_date]) apptsByDate[a.appointment_date] = [];
    apptsByDate[a.appointment_date].push(a);
  });

  const calDays = getCalDays(year, month);
  const todayStr = today.toISOString().split('T')[0];

  function handleUpdate(updated) {
    setDayAppts(prev => prev.map(a => a.id===updated.id ? updated : a));
    setAllAppts(prev => prev.map(a => a.id===updated.id ? updated : a));
  }

  const selectedDateLabel = selectedDate
    ? new Date(selectedDate+'T12:00:00').toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'})
    : null;

  return (
    <div className="admin-page">
      <div className="container">
        <div className="admin-page-header">
          <div>
            <h1>🗓 Календарь записей</h1>
            <p>Нажмите на день чтобы увидеть записи</p>
          </div>
        </div>

        <div className="adcal-layout">
          {/* Календарь */}
          <div className="adcal-calendar card">
            <div className="adcal-nav">
              <button className="cal-nav-btn" onClick={prevMonth}>‹</button>
              <span className="adcal-title">{MONTHS[month]} {year}</span>
              <button className="cal-nav-btn" onClick={nextMonth}>›</button>
            </div>

            {loading ? (
              <div className="loading-center" style={{padding:32}}><div className="loading-spinner"></div></div>
            ) : (
              <div className="adcal-grid">
                {WDAYS.map(d=><div key={d} className="adcal-wd">{d}</div>)}
                {calDays.map((day,i) => {
                  const ds = day ? toStr(year,month,day) : null;
                  const appts = ds ? (apptsByDate[ds]||[]) : [];
                  const isToday = ds===todayStr;
                  const isSelected = ds===selectedDate;
                  const isPast = ds && ds < todayStr;
                  return (
                    <div
                      key={i}
                      className={`adcal-day ${day?'adcal-day-active':''} ${isToday?'adcal-today':''} ${isSelected?'adcal-selected':''} ${isPast?'adcal-past':''}`}
                      onClick={()=>day&&selectDate(ds)}
                    >
                      {day && (
                        <>
                          <span className="adcal-daynum">{day}</span>
                          {appts.length>0 && (
                            <div className="adcal-dots">
                              {appts.slice(0,4).map((a,idx)=>(
                                <span key={idx} className="adcal-dot" style={{background:STATUS_COLOR[a.status]||'#ccc'}} title={a.service_name}></span>
                              ))}
                              {appts.length>4 && <span className="adcal-more">+{appts.length-4}</span>}
                            </div>
                          )}
                          {appts.length>0 && (
                            <span className="adcal-count">{appts.length}</span>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Легенда */}
            <div className="adcal-legend">
              {Object.entries(STATUS_COLOR).map(([st,color])=>(
                <span key={st} className="adcal-legend-item">
                  <span style={{background:color}} className="adcal-legend-dot"></span>
                  <span className="adcal-legend-label">{{pending:'Ожидает',confirmed:'Подтверждено',cancelled:'Отменено',cancel_request:'Запрос отмены',completed:'Завершено'}[st]}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Записи выбранного дня */}
          <div className="adcal-day-panel">
            {!selectedDate ? (
              <div className="adcal-empty-panel card">
                <div className="adcal-empty-icon">📅</div>
                <p>Выберите день в календаре</p>
              </div>
            ) : (
              <div className="card adcal-day-card">
                <h3 className="adcal-day-title">
                  {selectedDateLabel}
                  <span className="adcal-day-badge">{dayAppts.length} записей</span>
                </h3>

                {dayLoading ? (
                  <div className="loading-center" style={{padding:24}}><div className="loading-spinner"></div></div>
                ) : dayAppts.length===0 ? (
                  <div className="adcal-day-empty">Записей на этот день нет</div>
                ) : (
                  <div className="adcal-day-list">
                    {dayAppts.map(a=>(
                      <div key={a.id} className="adcal-appt-row" onClick={()=>setSelectedId(a.id)}>
                        <div className="adcal-appt-time">{a.start_time}</div>
                        <div className="adcal-appt-info">
                          <div className="adcal-appt-name">{a.client_name||a.client_phone}</div>
                          <div className="adcal-appt-service">{a.service_name} · {a.duration_minutes} мин</div>
                        </div>
                        <div className="adcal-appt-right">
                          <StatusBadge status={a.status} />
                          <div className="adcal-appt-price">{Number(a.total_price??a.price).toLocaleString('ru-RU')} ₽</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {selectedId && (
        <AppointmentModal
          appointmentId={selectedId}
          mode="admin"
          onClose={()=>setSelectedId(null)}
          onUpdate={handleUpdate}
        />
      )}
    </div>
  );
}
