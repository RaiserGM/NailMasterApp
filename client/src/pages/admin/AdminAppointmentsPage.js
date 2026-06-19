import React, { useState, useEffect, useCallback } from 'react';
import { useApi } from '../../hooks/useApi';
import StatusBadge from '../../components/StatusBadge';
import AppointmentModal from '../../components/AppointmentModal';

const MONTHS_RU = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];

function pad(n) { return String(n).padStart(2,'0'); }
function formatDateFull(ds) {
  const [y,m,d]=ds.split('-').map(Number);
  return new Date(y,m-1,d).toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
}
function formatDateShort(ds) {
  const [y,m,d]=ds.split('-').map(Number);
  return new Date(y,m-1,d).toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'});
}

export default function AdminAppointmentsPage() {
  const api = useApi();
  const today = new Date();
  const [appointments, setAppointments] = useState([]);
  const [services, setServices] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');
  const [viewMode, setViewMode] = useState('grouped'); // 'grouped' | 'table'
  const [filterYear, setFilterYear] = useState(today.getFullYear());
  const [filterMonth, setFilterMonth] = useState(today.getMonth());
  const [error, setError] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [form, setForm] = useState({clientPhone:'',serviceId:'',date:'',time:'',forceCreate:false});
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [availableTimes, setAvailableTimes] = useState([]);
  const [selectedId, setSelectedId] = useState(null);

  const monthStr = `${filterYear}-${pad(filterMonth+1)}`;

  const fetchAppointments = useCallback(() => {
    setLoading(true);
    let url = `/appointments?month=${monthStr}`;
    if (filterStatus!=='all') url += `&status=${filterStatus}`;
    api.get(url)
      .then(setAppointments)
      .catch(()=>setError('Не удалось загрузить записи'))
      .finally(()=>setLoading(false));
  }, [filterStatus, monthStr]);

  useEffect(()=>{ fetchAppointments(); }, [fetchAppointments]);
  useEffect(()=>{
    api.get('/services').then(setServices).catch(()=>{});
    api.get('/users').then(setUsers).catch(()=>{});
  },[]);
  useEffect(()=>{
    if (!form.date||!form.serviceId){setAvailableTimes([]);return;}
    api.get(`/appointments/available-slots?date=${form.date}&serviceId=${form.serviceId}`)
      .then(setAvailableTimes).catch(()=>setAvailableTimes([]));
  },[form.date,form.serviceId]);

  async function handleCreateAdmin(e) {
    e.preventDefault(); setFormError(''); setFormLoading(true);
    try {
      await api.post('/appointments/admin', form);
      setShowCreateForm(false);
      setForm({clientPhone:'',serviceId:'',date:'',time:'',forceCreate:false});
      fetchAppointments();
    } catch(err) { setFormError(err.message.includes('занят')?'Слот занят.':err.message); }
    finally { setFormLoading(false); }
  }

  function handleUpdate(updated) {
    setAppointments(prev=>prev.map(a=>a.id===updated.id?updated:a));
  }

  // Группировка по дням
  const grouped = {};
  appointments.forEach(a=>{
    if (!grouped[a.appointment_date]) grouped[a.appointment_date]=[];
    grouped[a.appointment_date].push(a);
  });
  const sortedDates = Object.keys(grouped).sort();

  const statuses=[
    {value:'all',label:'Все'},
    {value:'pending',label:'⏳ Ожидают'},
    {value:'confirmed',label:'✅ Подтверждены'},
    {value:'cancel_request',label:'🔔 Запрос отмены'},
    {value:'cancelled',label:'❌ Отменены'},
    {value:'completed',label:'🏁 Завершены'},
  ];
  const pendingCount=appointments.filter(a=>a.status==='pending'||a.status==='cancel_request').length;

  function prevMonth(){
    if(filterMonth===0){setFilterMonth(11);setFilterYear(y=>y-1);}
    else setFilterMonth(m=>m-1);
  }
  function nextMonth(){
    if(filterMonth===11){setFilterMonth(0);setFilterYear(y=>y+1);}
    else setFilterMonth(m=>m+1);
  }

  return (
    <div className="admin-page">
      <div className="container">
        <div className="admin-page-header">
          <div>
            <h1>📋 Записи клиентов {pendingCount>0&&<span className="pending-badge">{pendingCount}</span>}</h1>
            <p>Нажмите на строку чтобы открыть запись</p>
          </div>
          <button className="btn btn-primary" onClick={()=>setShowCreateForm(s=>!s)}>
            {showCreateForm?'Скрыть':'+ Добавить запись'}
          </button>
        </div>

        {/* Форма создания */}
        {showCreateForm&&(
          <div className="admin-create-form card fade-in">
            <h3>Создать запись вручную</h3>
            {formError&&<div className="alert alert-error"><span>⚠️</span><span>{formError}</span></div>}
            <form onSubmit={handleCreateAdmin} className="admin-form-grid">
              <div className="form-group">
                <label className="form-label">Клиент (телефон)</label>
                <input className="form-input" placeholder="+7 999 000-00-00" value={form.clientPhone}
                  onChange={e=>setForm(f=>({...f,clientPhone:e.target.value}))} list="users-list" required/>
                <datalist id="users-list">
                  {users.filter(u=>u.role==='client').map(u=>(
                    <option key={u.id} value={u.phone}>{u.name?`${u.name} (${u.phone})`:u.phone}</option>
                  ))}
                </datalist>
              </div>
              <div className="form-group">
                <label className="form-label">Услуга</label>
                <select className="form-input" value={form.serviceId} onChange={e=>setForm(f=>({...f,serviceId:e.target.value,time:''}))} required>
                  <option value="">Выберите услугу</option>
                  {services.map(s=><option key={s.id} value={s.id}>{s.name} ({s.duration_minutes} мин)</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Дата (любая)</label>
                <input type="date" className="form-input" value={form.date}
                  onChange={e=>setForm(f=>({...f,date:e.target.value,time:''}))} required/>
              </div>
              <div className="form-group">
                <label className="form-label">Время</label>
                {availableTimes.length>0?(
                  <select className="form-input" value={form.time} onChange={e=>setForm(f=>({...f,time:e.target.value}))}>
                    <option value="">Выберите время</option>
                    {availableTimes.map(t=><option key={t} value={t}>{t}</option>)}
                  </select>
                ):(
                  <input type="time" className="form-input" value={form.time} onChange={e=>setForm(f=>({...f,time:e.target.value}))} required/>
                )}
              </div>
              <div className="form-group">
                <button type="submit" className="btn btn-primary" disabled={formLoading}>{formLoading?'...':'Создать'}</button>
              </div>
            </form>
          </div>
        )}

        {error&&<div className="alert alert-error"><span>⚠️</span><span>{error}</span></div>}

        {/* Фильтры */}
        <div className="appts-controls">
          {/* Месяц */}
          <div className="month-filter">
            <button className="cal-nav-btn" onClick={prevMonth}>‹</button>
            <span className="month-filter-label">{MONTHS_RU[filterMonth]} {filterYear}</span>
            <button className="cal-nav-btn" onClick={nextMonth}>›</button>
          </div>

          {/* Статус */}
          <div className="filter-tabs" style={{flex:1}}>
            {statuses.map(s=>(
              <button key={s.value} className={`filter-tab ${filterStatus===s.value?'active':''}`} onClick={()=>setFilterStatus(s.value)}>
                {s.label}
              </button>
            ))}
          </div>

          {/* Вид */}
          <div className="view-toggle">
            <button className={`view-btn ${viewMode==='grouped'?'active':''}`} onClick={()=>setViewMode('grouped')} title="По дням">📅</button>
            <button className={`view-btn ${viewMode==='table'?'active':''}`} onClick={()=>setViewMode('table')} title="Таблица">☰</button>
          </div>
        </div>

        {loading?(
          <div className="loading-center"><div className="loading-spinner"></div></div>
        ):appointments.length===0?(
          <div className="empty-table">Записей в {MONTHS_RU[filterMonth].toLowerCase()} {filterYear} не найдено</div>
        ):viewMode==='grouped'?(
          /* === ГРУППИРОВКА ПО ДНЯМ === */
          <div className="appts-grouped">
            {sortedDates.map(date=>{
              const dayAppts=grouped[date];
              const isPast=date<today.toISOString().split('T')[0];
              return(
                <div key={date} className={`appts-day-group ${isPast?'appts-day-past':''}`}>
                  <div className="appts-day-header">
                    <span className="appts-day-label">{formatDateFull(date)}</span>
                    <span className="appts-day-count">{dayAppts.length} записей</span>
                  </div>
                  <div className="appts-day-list">
                    {dayAppts.map(a=>(
                      <div key={a.id} className="appts-day-row" onClick={()=>setSelectedId(a.id)}>
                        <span className="appts-day-time">{a.start_time}</span>
                        <div className="appts-day-info">
                          <span className="appts-day-client">{a.client_name||a.client_phone}</span>
                          <span className="appts-day-svc">{a.service_name} · {a.duration_minutes} мин</span>
                        </div>
                        <div className="appts-day-right">
                          <StatusBadge status={a.status}/>
                          <span className="appts-day-price">{Number(a.total_price??a.price).toLocaleString('ru-RU')} ₽</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ):(
          /* === ТАБЛИЦА === */
          <div className="table-wrapper card">
            <table className="data-table appointments-table">
              <thead>
                <tr><th>ID</th><th>Клиент</th><th>Услуга</th><th>Дата и время</th><th>Цена</th><th>Статус</th></tr>
              </thead>
              <tbody>
                {appointments.map(a=>(
                  <tr key={a.id} className="appt-table-row" onClick={()=>setSelectedId(a.id)}>
                    <td className="table-id">#{a.id}</td>
                    <td>
                      <div className="table-client-name">{a.client_name||'—'}</div>
                      <div style={{fontSize:12,color:'var(--color-text-muted)'}}>{a.client_phone}</div>
                    </td>
                    <td><div className="table-service">{a.service_name}</div><div className="table-service-meta">{a.duration_minutes} мин</div></td>
                    <td><div style={{fontWeight:600,fontSize:13}}>{formatDateShort(a.appointment_date)}</div><div style={{color:'var(--color-rose-dark)',fontWeight:700}}>🕐 {a.start_time}</div></td>
                    <td style={{fontWeight:700,color:'var(--color-rose-dark)'}}>{Number(a.total_price??a.price).toLocaleString('ru-RU')} ₽</td>
                    <td onClick={e=>e.stopPropagation()}><StatusBadge status={a.status}/></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedId&&(
        <AppointmentModal appointmentId={selectedId} mode="admin"
          onClose={()=>setSelectedId(null)} onUpdate={handleUpdate}/>
      )}
    </div>
  );
}
