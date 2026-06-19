// AdminPendingPage.js — Записи требующие подтверждения
import React, { useState, useEffect, useCallback } from 'react';
import { useApi } from '../../hooks/useApi';
import StatusBadge from '../../components/StatusBadge';
import AppointmentModal from '../../components/AppointmentModal';

function formatDate(ds) {
  const [y,m,d]=ds.split('-').map(Number);
  return new Date(y,m-1,d).toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'});
}

export default function AdminPendingPage() {
  const api = useApi();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [selectedId, setSelectedId] = useState(null);

  const fetchPending = useCallback(() => {
    setLoading(true);
    // Загружаем pending + cancel_request
    Promise.all([
      api.get('/appointments?status=pending'),
      api.get('/appointments?status=cancel_request'),
    ]).then(([pending, cancelReq]) => {
      const all = [...pending, ...cancelReq].sort((a,b)=>
        a.appointment_date.localeCompare(b.appointment_date)||a.start_time.localeCompare(b.start_time)
      );
      setAppointments(all);
    }).catch(()=>{}).finally(()=>setLoading(false));
  }, []);

  useEffect(() => { fetchPending(); }, [fetchPending]);

  async function handleAction(id, status) {
    setActionLoading(id+status);
    try { await api.put(`/appointments/${id}`, { status }); fetchPending(); }
    catch(err) { alert(err.message); }
    finally { setActionLoading(null); }
  }

  function handleUpdate(updated) {
    setAppointments(prev => {
      const filtered = prev.filter(a => a.id!==updated.id);
      if (['pending','cancel_request'].includes(updated.status)) return [...filtered, updated].sort((a,b)=>a.appointment_date.localeCompare(b.appointment_date));
      return filtered;
    });
  }

  const pending = appointments.filter(a=>a.status==='pending');
  const cancelReq = appointments.filter(a=>a.status==='cancel_request');

  return (
    <div className="admin-page">
      <div className="container">
        <div className="admin-page-header">
          <div>
            <h1>
              ⚡ Требуют подтверждения
              {appointments.length>0 && <span className="pending-badge">{appointments.length}</span>}
            </h1>
            <p>Новые записи и запросы на отмену</p>
          </div>
          <button className="btn btn-secondary" onClick={fetchPending}>🔄 Обновить</button>
        </div>

        {loading ? (
          <div className="loading-center"><div className="loading-spinner"></div></div>
        ) : appointments.length===0 ? (
          <div className="card" style={{textAlign:'center',padding:'60px 24px'}}>
            <div style={{fontSize:48,marginBottom:16}}>✅</div>
            <h2 style={{marginBottom:8}}>Всё подтверждено!</h2>
            <p style={{color:'var(--color-text-muted)'}}>Нет записей требующих вашего внимания</p>
          </div>
        ) : (
          <>
            {/* Ожидают подтверждения */}
            {pending.length>0 && (
              <div style={{marginBottom:28}}>
                <h2 className="section-heading" style={{marginBottom:14}}>⏳ Ожидают подтверждения ({pending.length})</h2>
                <div style={{display:'flex',flexDirection:'column',gap:10}}>
                  {pending.map(a=>(
                    <PendingCard key={a.id} appt={a} onOpen={()=>setSelectedId(a.id)}
                      onConfirm={()=>handleAction(a.id,'confirmed')}
                      onCancel={()=>handleAction(a.id,'cancelled')}
                      loading={actionLoading} />
                  ))}
                </div>
              </div>
            )}

            {/* Запросы на отмену */}
            {cancelReq.length>0 && (
              <div>
                <h2 className="section-heading" style={{marginBottom:14}}>🔔 Запросы на отмену ({cancelReq.length})</h2>
                <div style={{display:'flex',flexDirection:'column',gap:10}}>
                  {cancelReq.map(a=>(
                    <PendingCard key={a.id} appt={a} onOpen={()=>setSelectedId(a.id)}
                      onConfirm={()=>handleAction(a.id,'cancelled')}
                      confirmLabel="✓ Подтвердить отмену"
                      onCancel={()=>handleAction(a.id,'confirmed')}
                      cancelLabel="↩ Отклонить запрос"
                      loading={actionLoading} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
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

function PendingCard({ appt, onOpen, onConfirm, onCancel, confirmLabel='✓ Подтвердить', cancelLabel='✕ Отменить', loading }) {
  const isCancelReq = appt.status==='cancel_request';
  return (
    <div className={`card pending-card ${isCancelReq?'pending-card-cancel':''}`} style={{cursor:'default'}}>
      <div className="pending-card-body" onClick={onOpen} style={{cursor:'pointer',flex:1}}>
        <div className="pending-card-top">
          <StatusBadge status={appt.status} />
          <span className="pending-card-date">
            📅 {new Date(appt.appointment_date+'T12:00:00').toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'short'})} · 🕐 {appt.start_time}
          </span>
        </div>
        <div className="pending-card-client">{appt.client_name||appt.client_phone}</div>
        <div className="pending-card-service">{appt.service_name} · {appt.duration_minutes} мин · {Number(appt.total_price??appt.price).toLocaleString('ru-RU')} ₽</div>
      </div>
      <div className="pending-card-actions">
        <button className="btn btn-success btn-sm" onClick={onConfirm} disabled={loading===appt.id+(isCancelReq?'cancelled':'confirmed')}>
          {loading===appt.id+(isCancelReq?'cancelled':'confirmed')?'...':confirmLabel}
        </button>
        <button className="btn btn-danger btn-sm" onClick={onCancel} disabled={loading===appt.id+(isCancelReq?'confirmed':'cancelled')}>
          {loading===appt.id+(isCancelReq?'confirmed':'cancelled')?'...':cancelLabel}
        </button>
      </div>
    </div>
  );
}
