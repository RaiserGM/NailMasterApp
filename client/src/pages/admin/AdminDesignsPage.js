import React, { useState, useEffect, useCallback } from 'react';
import { useApi } from '../../hooks/useApi';

export default function AdminDesignsPage() {
  const api = useApi();
  const [designs, setDesigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name:'', category:'', description:'' });
  const [editId, setEditId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const fetchDesigns = useCallback(() => {
    setLoading(true);
    api.get('/designs').then(setDesigns).catch(()=>setError('Ошибка')).finally(()=>setLoading(false));
  }, []);
  useEffect(()=>{ fetchDesigns(); }, [fetchDesigns]);

  function startEdit(d) { setEditId(d.id); setForm({name:d.name,category:d.category||'',description:d.description||''}); setShowForm(true); setError(''); }
  function startCreate() { setEditId(null); setForm({name:'',category:'',description:''}); setShowForm(true); setError(''); }

  async function handleSave(e) {
    e.preventDefault(); setError(''); setSaving(true);
    try {
      if (editId) await api.put(`/designs/${editId}`, form);
      else await api.post('/designs', form);
      setShowForm(false); setEditId(null); fetchDesigns();
    } catch(err) { setError(err.message); }
    finally { setSaving(false); }
  }

  async function handleDelete(id, name) {
    if (!window.confirm(`Удалить "${name}"?`)) return;
    try { await api.delete(`/designs/${id}`); fetchDesigns(); }
    catch(err) { alert(err.message); }
  }

  const byCategory = {};
  designs.forEach(d => { const c=d.category||'Без категории'; if(!byCategory[c])byCategory[c]=[]; byCategory[c].push(d); });

  return (
    <div className="admin-page">
      <div className="container">
        <div className="admin-page-header">
          <div><h1>🎨 Виды дизайнов</h1><p>Справочник для предпочтений клиентов</p></div>
          <button className="btn btn-primary" onClick={startCreate}>+ Добавить дизайн</button>
        </div>
        {showForm && (
          <div className="admin-create-form card fade-in">
            <h3>{editId?'Редактировать':'Новый дизайн'}</h3>
            {error && <div className="alert alert-error"><span>⚠️</span><span>{error}</span></div>}
            <form onSubmit={handleSave} className="admin-form-grid">
              <div className="form-group"><label className="form-label">Название *</label><input className="form-input" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} required/></div>
              <div className="form-group"><label className="form-label">Категория</label><input className="form-input" value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))} placeholder="Классика, Арт, Эффекты..."/></div>
              <div className="form-group" style={{gridColumn:'span 2'}}><label className="form-label">Описание</label><input className="form-input" value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))}/></div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving?'...':editId?'Сохранить':'Добавить'}</button>
                <button type="button" className="btn btn-secondary" onClick={()=>setShowForm(false)}>Отмена</button>
              </div>
            </form>
          </div>
        )}
        {loading ? <div className="loading-center"><div className="loading-spinner"></div></div> : (
          Object.entries(byCategory).sort().map(([cat, items]) => (
            <div key={cat} style={{marginBottom:20}}>
              <div className="appts-day-header" style={{borderRadius:12}}><span>{cat}</span><span className="appts-day-count">{items.length}</span></div>
              <div className="table-wrapper card" style={{borderRadius:'0 0 12px 12px'}}>
                <table className="data-table"><thead><tr><th>Название</th><th>Описание</th><th>Действия</th></tr></thead>
                <tbody>{items.map(d=>(
                  <tr key={d.id}>
                    <td style={{fontWeight:600}}>🎨 {d.name}</td>
                    <td style={{color:'var(--color-text-muted)',fontSize:13}}>{d.description||'—'}</td>
                    <td><div className="table-actions"><button className="btn btn-secondary btn-sm" onClick={()=>startEdit(d)}>✏️</button><button className="btn btn-danger btn-sm" onClick={()=>handleDelete(d.id,d.name)}>🗑</button></div></td>
                  </tr>
                ))}</tbody></table>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
