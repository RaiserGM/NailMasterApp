// pages/admin/AdminServicesPage.js
import React, { useState, useEffect } from 'react';
import { useApi } from '../../hooks/useApi';
import ServiceModal from '../../components/ServiceModal';

export default function AdminServicesPage() {
  const api = useApi();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalServiceId, setModalServiceId] = useState(undefined); // undefined=закрыт, null=новый, number=редакт
  const [deleteLoading, setDeleteLoading] = useState(null);

  const fetchServices = () => {
    setLoading(true);
    api.get('/services').then(setServices).catch(()=>setError('Не удалось загрузить')).finally(()=>setLoading(false));
  };

  useEffect(() => { fetchServices(); }, []);

  async function handleDelete(id, name) {
    if (!window.confirm(`Удалить услугу "${name}"?`)) return;
    setDeleteLoading(id);
    try { await api.delete(`/services/${id}`); fetchServices(); }
    catch(err) { alert(err.message); }
    finally { setDeleteLoading(null); }
  }

  function handleSaved(saved) {
    fetchServices();
  }

  return (
    <div className="admin-page">
      <div className="container">
        <div className="admin-page-header">
          <div>
            <h1>💅 Управление услугами</h1>
            <p>Добавляйте, редактируйте услуги и расходники</p>
          </div>
          <button className="btn btn-primary" onClick={() => setModalServiceId(null)}>
            + Добавить услугу
          </button>
        </div>

        {error && <div className="alert alert-error"><span>⚠️</span><span>{error}</span></div>}

        {loading ? (
          <div className="loading-center"><div className="loading-spinner"></div></div>
        ) : services.length === 0 ? (
          <div className="empty-table">Услуги не найдены</div>
        ) : (
          <div className="services-admin-grid">
            {services.map(service => (
              <div key={service.id} className="service-admin-card card">
                <div className="service-admin-header">
                  <div className="service-admin-icon">💅</div>
                  <div className="service-admin-info">
                    <h3>{service.name}</h3>
                    <p>{service.description || '—'}</p>
                  </div>
                </div>
                <div className="service-admin-stats">
                  <div className="service-stat">
                    <span className="service-stat-label">Длительность</span>
                    <span className="service-stat-value">{service.duration_minutes} мин</span>
                  </div>
                  <div className="service-stat">
                    <span className="service-stat-label">Цена</span>
                    <span className="service-stat-value price">{Number(service.price).toLocaleString('ru-RU')} ₽</span>
                  </div>
                </div>
                <div className="service-admin-actions">
                  <button className="btn btn-secondary btn-sm" onClick={() => setModalServiceId(service.id)}>
                    ✏️ Изменить
                  </button>
                  <button className="btn btn-danger btn-sm" onClick={() => handleDelete(service.id, service.name)} disabled={deleteLoading===service.id}>
                    {deleteLoading===service.id ? '...' : '🗑 Удалить'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Модальное окно */}
      {modalServiceId !== undefined && (
        <ServiceModal
          serviceId={modalServiceId || undefined}
          onClose={() => setModalServiceId(undefined)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
