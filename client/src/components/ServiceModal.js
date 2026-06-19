import React, { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';
import './ServiceModal.css';

const UNITS = ['шт','мл','г','упак','пара','м'];
const EMPTY_SUPPLY = { supply_name:'', quantity:1, unit:'шт', cost:0 };

export default function ServiceModal({ serviceId, onClose, onSaved }) {
  const api = useApi();
  const isEdit = Boolean(serviceId);

  const [form, setForm] = useState({ name:'', description:'', duration_minutes:60, price:1500 });
  const [supplies, setSupplies] = useState([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const h = e => { if (e.key==='Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/services/${serviceId}`)
      .then(data => {
        setForm({ name:data.name, description:data.description||'', duration_minutes:data.duration_minutes, price:data.price });
        setSupplies(data.supplies||[]);
      })
      .catch(() => setError('Не удалось загрузить услугу'))
      .finally(() => setLoading(false));
  }, [serviceId]);

  function addSupply() { setSupplies(s=>[...s,{...EMPTY_SUPPLY}]); }
  function updateSupply(i,field,val) { setSupplies(s=>s.map((x,idx)=>idx===i?{...x,[field]:val}:x)); }
  function removeSupply(i) { setSupplies(s=>s.filter((_,idx)=>idx!==i)); }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) { setError('Введите название услуги'); return; }
    if (form.duration_minutes < 15) { setError('Длительность минимум 15 минут'); return; }
    if (form.price < 0) { setError('Цена не может быть отрицательной'); return; }
    setSaving(true);
    try {
      const payload = { ...form, duration_minutes:Number(form.duration_minutes), price:Number(form.price), supplies };
      const saved = isEdit ? await api.put(`/services/${serviceId}`, payload) : await api.post('/services', payload);
      onSaved(saved);
      onClose();
    } catch(err) { setError(err.message); }
    finally { setSaving(false); }
  }

  const suppliesCost = supplies.reduce((sum,s)=>sum+(Number(s.cost)||0), 0);
  const margin = Number(form.price) - suppliesCost;

  return (
    <div className="svc-modal-overlay" onClick={onClose}>
      {/* form — СНАРУЖИ модала-скролла, чтобы футер всегда был виден */}
      <form className="svc-modal" onClick={e=>e.stopPropagation()} onSubmit={handleSave}>

        {/* Шапка */}
        <div className="svc-modal-header">
          <h2>{isEdit ? '✏️ Редактировать услугу' : '➕ Новая услуга'}</h2>
          <button type="button" className="modal-close-btn" onClick={onClose} title="Закрыть (Esc)">✕</button>
        </div>

        {loading ? (
          <div className="loading-center" style={{padding:48,flex:1}}><div className="loading-spinner"></div></div>
        ) : (
          <div className="svc-modal-body">
            {error && <div className="alert alert-error"><span>⚠️</span><span>{error}</span></div>}

            {/* Основные поля */}
            <div className="svc-section">
              <h3 className="svc-section-title">💅 Основная информация</h3>
              <div className="svc-form-grid">
                <div className="form-group svc-full">
                  <label className="form-label">Название *</label>
                  <input className="form-input" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="Маникюр классический" required/>
                </div>
                <div className="form-group svc-full">
                  <label className="form-label">Описание</label>
                  <textarea className="form-input" rows={2} value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} placeholder="Краткое описание..." style={{resize:'vertical',fontFamily:'var(--font-body)'}}/>
                </div>
                <div className="form-group">
                  <label className="form-label">Длительность (мин) *</label>
                  <input type="number" className="form-input" value={form.duration_minutes} onChange={e=>setForm(f=>({...f,duration_minutes:e.target.value}))} min="15" max="480" required/>
                </div>
                <div className="form-group">
                  <label className="form-label">Цена (₽) *</label>
                  <input type="number" className="form-input" value={form.price} onChange={e=>setForm(f=>({...f,price:e.target.value}))} min="0" required/>
                </div>
              </div>
            </div>

            {/* Расходники */}
            <div className="svc-section">
              <div className="svc-supplies-header">
                <h3 className="svc-section-title">📦 Расходные материалы</h3>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addSupply}>+ Добавить</button>
              </div>
              <p className="svc-hint">Только для администратора. Учёт себестоимости.</p>

              {supplies.length===0 ? (
                <div className="svc-supplies-empty"><span>📭</span> Расходники не добавлены</div>
              ) : (
                <div className="svc-supplies-table-wrap">
                  <table className="svc-supplies-table">
                    <thead>
                      <tr><th>Наименование</th><th>Кол-во</th><th>Ед.</th><th>Стоимость (₽)</th><th></th></tr>
                    </thead>
                    <tbody>
                      {supplies.map((s,i)=>(
                        <tr key={i}>
                          <td><input className="form-input svc-supply-input" value={s.supply_name} onChange={e=>updateSupply(i,'supply_name',e.target.value)} placeholder="Гель-лак, файл..."/></td>
                          <td><input type="number" className="form-input svc-supply-input svc-supply-num" value={s.quantity} onChange={e=>updateSupply(i,'quantity',e.target.value)} min="0" step="0.1"/></td>
                          <td>
                            <select className="form-input svc-supply-input svc-supply-unit" value={s.unit} onChange={e=>updateSupply(i,'unit',e.target.value)}>
                              {UNITS.map(u=><option key={u} value={u}>{u}</option>)}
                            </select>
                          </td>
                          <td><input type="number" className="form-input svc-supply-input svc-supply-num" value={s.cost} onChange={e=>updateSupply(i,'cost',e.target.value)} min="0" step="0.01"/></td>
                          <td><button type="button" className="svc-supply-del" onClick={()=>removeSupply(i)}>✕</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {supplies.length>0 && (
                <div className="svc-supplies-summary">
                  <div className="svc-summary-row"><span>Себестоимость расходников:</span><span>{suppliesCost.toLocaleString('ru-RU')} ₽</span></div>
                  <div className="svc-summary-row"><span>Цена услуги:</span><span>{Number(form.price).toLocaleString('ru-RU')} ₽</span></div>
                  <div className={`svc-summary-row svc-summary-margin ${margin>=0?'positive':'negative'}`}>
                    <span>Маржа:</span><span>{margin>=0?'+':''}{margin.toLocaleString('ru-RU')} ₽</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Футер — всегда виден, не скроллируется */}
        <div className="svc-modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Отмена</button>
          <button type="submit" className="btn btn-primary" disabled={saving||loading}>
            {saving ? <><span className="loading-spinner"></span> Сохранение...</> : (isEdit?'💾 Сохранить':'✅ Создать услугу')}
          </button>
        </div>
      </form>
    </div>
  );
}
