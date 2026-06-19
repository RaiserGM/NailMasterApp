// AppointmentPage.js — открывается по ссылке из уведомления
// URL: /appointment/:id
import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AppointmentModal from '../components/AppointmentModal';

export default function AppointmentPage() {
  const { id } = useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      // Сохраняем ID чтобы вернуться после логина
      sessionStorage.setItem('redirect_appointment', id);
      navigate('/login');
    }
  }, [user, loading, id, navigate]);

  // После логина — восстанавливаем redirect
  useEffect(() => {
    if (user) {
      const saved = sessionStorage.getItem('redirect_appointment');
      if (saved) sessionStorage.removeItem('redirect_appointment');
    }
  }, [user]);

  if (loading) return (
    <div className="loading-center" style={{minHeight:'100vh'}}>
      <div className="loading-spinner"></div>
    </div>
  );

  if (!user) return null;

  if (closed) {
    // После закрытия модала — перенаправляем в зависимости от роли
    navigate(user.role==='admin' ? '/admin/appointments' : '/my-appointments');
    return null;
  }

  return (
    <div>
      <AppointmentModal
        appointmentId={Number(id)}
        mode={user.role==='admin' ? 'admin' : 'client'}
        onClose={() => setClosed(true)}
        onUpdate={() => {}}
      />
    </div>
  );
}
