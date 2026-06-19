import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import AppointmentModal from '../components/AppointmentModal';
import './MyAppointmentsPage.css';

function formatDate(ds) {
  const [y,m,d]=ds.split('-').map(Number);
  return new Date(y,m-1,d).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
}

export default function MyAppointmentsPage() {
  const api = useApi();
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  const fetchAppointments = () => {
    setLoading(true);
    api.get('/appointments')
      .then(setAppointments)
      .catch(()=>setError('Не удалось загрузить записи'))
      .finally(()=>setLoading(false));
  };

  useEffect(() => { fetchAppointments(); }, []);

  function handleUpdate(updated) {
    setAppointments(prev => prev.map(a => a.id===updated.id ? updated : a));
  }

  const today = new Date().toISOString().split('T')[0];
  const upcoming = appointments.filter(a =>
    ['pending','confirmed','cancel_request'].includes(a.status) && a.appointment_date >= today
  );
  const past = appointments.filter(a =>
    a.status==='cancelled' || a.appointment_date < today
  );

  if (loading) return <div className="loading-center" style={{minHeight:'60vh'}}><div className="loading-spinner"></div></div>;

  return (
    <div className="my-appointments-page">
      <div className="container">
        <div className="page-header">
          <div>
            <h1>✨ Мои записи</h1>
            <p>{user?.name ? `${user.name}, история` : 'История'} и предстоящие визиты</p>
          </div>
          <Link to="/booking" className="btn btn-primary">+ Новая запись</Link>
        </div>

        {error && <div className="alert alert-error"><span>⚠️</span><span>{error}</span></div>}

        {appointments.length===0 ? (
          <div className="empty-state">
            <div className="empty-icon">💅</div>
            <h2>Записей пока нет</h2>
            <p>Запишитесь на услугу и приходите к нам!</p>
            <Link to="/booking" className="btn btn-primary">Записаться</Link>
          </div>
        ) : (
          <>
            {upcoming.length>0 && (
              <div className="appointments-section">
                <h2 className="section-heading">📅 Предстоящие</h2>
                <div className="appointments-list">
                  {upcoming.map(appt => (
                    <AppointmentCard key={appt.id} appt={appt} onClick={()=>setSelectedId(appt.id)} />
                  ))}
                </div>
              </div>
            )}
            {past.length>0 && (
              <div className="appointments-section">
                <h2 className="section-heading">🗓 История</h2>
                <div className="appointments-list">
                  {past.slice().reverse().map(appt => (
                    <AppointmentCard key={appt.id} appt={appt} onClick={()=>setSelectedId(appt.id)} />
                  ))}
                </div>
              </div>
            )}
            <div className="new-booking-cta">
              <Link to="/booking" className="btn btn-primary">🌸 Записаться ещё раз</Link>
            </div>
          </>
        )}
      </div>

      {selectedId && (
        <AppointmentModal
          appointmentId={selectedId}
          mode="client"
          onClose={()=>setSelectedId(null)}
          onUpdate={handleUpdate}
        />
      )}
    </div>
  );
}

function AppointmentCard({ appt, onClick }) {
  return (
    <div className="appointment-card fade-in appt-card-clickable" onClick={onClick}>
      <div className="appointment-card-left">
        <div className="appointment-service-icon">💅</div>
        <div>
          <div className="appointment-service">{appt.service_name}</div>
          <div className="appointment-datetime">📅 {formatDate(appt.appointment_date)} · 🕐 {appt.start_time}</div>
          <div className="appointment-meta">⏱ {appt.duration_minutes} мин · 💰 {Number(appt.total_price??appt.price).toLocaleString('ru-RU')} ₽</div>
        </div>
      </div>
      <div className="appointment-card-right">
        <StatusBadge status={appt.status} />
        <span className="appt-card-hint">Нажмите для деталей</span>
      </div>
    </div>
  );
}
