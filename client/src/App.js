import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

import Navbar from './components/Navbar';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import BookingPage from './pages/BookingPage';
import MyAppointmentsPage from './pages/MyAppointmentsPage';
import ProfilePage from './pages/ProfilePage';
import AppointmentPage from './pages/AppointmentPage';

import AdminAppointmentsPage from './pages/admin/AdminAppointmentsPage';
import AdminServicesPage from './pages/admin/AdminServicesPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';
import AdminCalendarPage from './pages/admin/AdminCalendarPage';
import AdminPendingPage from './pages/admin/AdminPendingPage';
import AdminWarehousePage from './pages/admin/AdminWarehousePage';
import AdminDesignsPage from './pages/admin/AdminDesignsPage';
import AdminRemindersPage from './pages/admin/AdminRemindersPage';

import './pages/admin/AdminPages.css';

function PrivateRoute({ children, adminOnly=false }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-center" style={{minHeight:'100vh'}}><div className="loading-spinner"></div></div>;
  if (!user) return <Navigate to="/login" replace/>;
  if (adminOnly && user.role!=='admin') return <Navigate to="/booking" replace/>;
  return children;
}

function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to={user.role==='admin'?'/admin/pending':'/booking'} replace/>;
  return children;
}

function AppRoutes() {
  return (
    <>
      <Navbar/>
      <main>
        <Routes>
          <Route path="/" element={<HomePage/>}/>
          <Route path="/login" element={<PublicOnlyRoute><LoginPage/></PublicOnlyRoute>}/>

          {/* Клиент */}
          <Route path="/booking" element={<PrivateRoute><BookingPage/></PrivateRoute>}/>
          <Route path="/my-appointments" element={<PrivateRoute><MyAppointmentsPage/></PrivateRoute>}/>
          <Route path="/profile" element={<PrivateRoute><ProfilePage/></PrivateRoute>}/>

          {/* Публичная ссылка на запись (с авторизацией) */}
          <Route path="/appointment/:id" element={<PrivateRoute><AppointmentPage/></PrivateRoute>}/>

          {/* Администратор */}
          <Route path="/admin/appointments" element={<PrivateRoute adminOnly><AdminAppointmentsPage/></PrivateRoute>}/>
          <Route path="/admin/pending" element={<PrivateRoute adminOnly><AdminPendingPage/></PrivateRoute>}/>
          <Route path="/admin/calendar" element={<PrivateRoute adminOnly><AdminCalendarPage/></PrivateRoute>}/>
          <Route path="/admin/services" element={<PrivateRoute adminOnly><AdminServicesPage/></PrivateRoute>}/>
          <Route path="/admin/users" element={<PrivateRoute adminOnly><AdminUsersPage/></PrivateRoute>}/>
          <Route path="/admin/settings" element={<PrivateRoute adminOnly><AdminSettingsPage/></PrivateRoute>}/>
          <Route path="/admin/warehouse" element={<PrivateRoute adminOnly><AdminWarehousePage/></PrivateRoute>}/>
          <Route path="/admin/designs" element={<PrivateRoute adminOnly><AdminDesignsPage/></PrivateRoute>}/>
          <Route path="/admin/reminders" element={<PrivateRoute adminOnly><AdminRemindersPage/></PrivateRoute>}/>

          <Route path="*" element={<Navigate to="/" replace/>}/>
        </Routes>
      </main>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes/>
      </AuthProvider>
    </BrowserRouter>
  );
}
