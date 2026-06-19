import React, { useState, useEffect, useCallback } from 'react';
import { useApi } from '../../hooks/useApi';
import './AdminWarehousePage.css';

const UNITS = ['шт','мл','г','кг','л','упак','пара','м','рулон'];
const EMPTY_ITEM = { name:'', category:'', unit:'шт', quantity:0, min_quantity:0, cost_per_unit:0, notes:'' };

function formatDate(ds) {
  return new Date(ds).toLocaleDateString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
}

export default function AdminWarehousePage() {
  const api = useApi();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterLow, setFilterLow] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null); // для операции / деталей
  const [showItemModal, setShowItemModal] = useState(false);
  const [editItem, setEditItem] = useState(null); // null=новый, object=редактирование
  const [error, setError] = useState('');

  const fetchItems = useCallback(() => {
    setLoading(true);
    api.get('/warehouse').then(setItems).catch(()=>setError('Ошибка загрузки')).finally(()=>setLoading(false));
  }, []);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  const filtered = items.filter(it => {
    const q = search.toLowerCase();
    const matchSearch = !q || it.name.toLowerCase().includes(q) || (it.category||'').toLowerCase().includes(q);
    const matchLow = !filterLow || it.quantity <= it.min_quantity;
    return matchSearch && matchLow;
  });

  // Группируем по категориям
  const categories = {};
  filtered.forEach(it => {
    const cat = it.category || 'Без категории';
    if (!categories[cat]) categories[cat] = [];
    categories[cat].push(it);
  });

  const lowCount = items.filter(it => it.quantity <= it.min_quantity && it.min_quantity > 0).length;
  const totalValue = items.reduce((s,it) => s + it.quantity * it.cost_per_unit, 0);

  return (
    <div className="admin-page">
      <div className="container">
        <div className="admin-page-header">
          <div>
            <h1>📦 Склад материалов
              {lowCount > 0 && <span className="pending-badge" style={{background:'#ff7043'}}>{lowCount}</span>}
            </h1>
            <p>Учёт расходных материалов</p>
          </div>
          <button className="btn btn-primary" onClick={()=>{ setEditItem(null); setShowItemModal(true); }}>
            + Добавить позицию
          </button>
        </div>

        {/* Статистика */}
        <div className="wh-stats">
          <div className="wh-stat-card">
            <span className="wh-stat-num">{items.length}</span>
            <span className="wh-stat-label">Позиций</span>
          </div>
          <div className="wh-stat-card">
            <span className="wh-stat-num" style={{color:'#ff7043'}}>{lowCount}</span>
            <span className="wh-stat-label">Заканчивается</span>
          </div>
          <div className="wh-stat-card">
            <span className="wh-stat-num">{totalValue.toLocaleString('ru-RU')} ₽</span>
            <span className="wh-stat-label">Стоимость склада</span>
          </div>
        </div>

        {/* Фильтры */}
        <div className="wh-controls">
          <input className="form-input" placeholder="🔍 Поиск по названию или категории..." value={search} onChange={e=>setSearch(e.target.value)} style={{maxWidth:320}}/>
          <label className="wh-filter-low">
            <input type="checkbox" checked={filterLow} onChange={e=>setFilterLow(e.target.checked)}/>
            Только заканчивающиеся
          </label>
        </div>

        {error && <div className="alert alert-error"><span>⚠️</span><span>{error}</span></div>}

        {loading ? (
          <div className="loading-center"><div className="loading-spinner"></div></div>
        ) : filtered.length === 0 ? (
          <div className="empty-table">{search ? 'Ничего не найдено' : 'Склад пуст. Добавьте первую позицию!'}</div>
        ) : (
          Object.entries(categories).sort().map(([cat, catItems]) => (
            <div key={cat} className="wh-category-group">
              <div className="wh-category-header">
                <span>{cat}</span>
                <span className="wh-category-count">{catItems.length} позиций</span>
              </div>
              <div className="table-wrapper card" style={{marginBottom:0,borderRadius:'0 0 12px 12px'}}>
                <table className="data-table wh-table">
                  <thead>
                    <tr>
                      <th>Наименование</th>
                      <th>Остаток</th>
                      <th>Мин. остаток</th>
                      <th>Цена/ед.</th>
                      <th>Стоимость</th>
                      <th>Действия</th>
                    </tr>
                  </thead>
                  <tbody>
                    {catItems.map(it => {
                      const isLow = it.min_quantity > 0 && it.quantity <= it.min_quantity;
                      return (
                        <tr key={it.id} className={isLow ? 'wh-row-low' : ''}>
                          <td>
                            <div className="wh-item-name">{it.name}</div>
                            {it.notes && <div className="wh-item-notes">{it.notes}</div>}
                          </td>
                          <td>
                            <span className={`wh-qty ${isLow ? 'wh-qty-low' : ''}`}>
                              {isLow && '⚠️ '}{it.quantity} {it.unit}
                            </span>
                          </td>
                          <td className="wh-muted">{it.min_quantity > 0 ? `${it.min_quantity} ${it.unit}` : '—'}</td>
                          <td className="wh-muted">{it.cost_per_unit > 0 ? `${Number(it.cost_per_unit).toLocaleString('ru-RU')} ₽` : '—'}</td>
                          <td style={{fontWeight:600,color:'var(--color-rose-dark)'}}>
                            {(it.quantity * it.cost_per_unit).toLocaleString('ru-RU')} ₽
                          </td>
                          <td>
                            <div className="table-actions">
                              <button className="btn btn-success btn-sm" onClick={()=>setSelectedItem({...it, op:'in'})} title="Приход">+</button>
                              <button className="btn btn-danger btn-sm" onClick={()=>setSelectedItem({...it, op:'out'})} title="Расход">−</button>
                              <button className="btn btn-secondary btn-sm" onClick={()=>setSelectedItem({...it, op:'log'})} title="История">📋</button>
                              <button className="btn btn-secondary btn-sm" onClick={()=>{ setEditItem(it); setShowItemModal(true); }} title="Редактировать">✏️</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Модал операции / истории */}
      {selectedItem && (
        <OperationModal
          item={selectedItem}
          onClose={()=>setSelectedItem(null)}
          onDone={()=>{ setSelectedItem(null); fetchItems(); }}
          api={api}
        />
      )}

      {/* Модал создания / редактирования позиции */}
      {showItemModal && (
        <ItemModal
          item={editItem}
          onClose={()=>{ setShowItemModal(false); setEditItem(null); }}
          onSaved={()=>{ setShowItemModal(false); setEditItem(null); fetchItems(); }}
          api={api}
        />
      )}
    </div>
  );
}

// Модал операции (приход/расход/история)
function OperationModal({ item, onClose, onDone, api }) {
  const [qty, setQty] = useState('');
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [log, setLog] = useState([]);
  const [logLoading, setLogLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const h = e => { if (e.key==='Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  useEffect(() => {
    if (item.op !== 'log') return;
    setLogLoading(true);
    api.get(`/warehouse/${item.id}/log`).then(setLog).catch(()=>setLog([])).finally(()=>setLogLoading(false));
  }, [item]);

  async function handleOp() {
    if (!qty || Number(qty) <= 0) { setError('Введите количество > 0'); return; }
    setSaving(true); setError('');
    try {
      await api.post(`/warehouse/${item.id}/operation`, { operation: item.op, quantity: Number(qty), comment });
      onDone();
    } catch(err) { setError(err.message); setSaving(false); }
  }

  const opLabels = { in:'📥 Приход', out:'📤 Расход', log:'📋 История операций' };
  const opColors = { in:'var(--color-success)', out:'var(--color-error)', log:'var(--color-text)' };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={e=>e.stopPropagation()} style={{maxWidth:440}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
          <h3 style={{color:opColors[item.op]}}>{opLabels[item.op]}</h3>
          <button className="modal-close-btn" onClick={onClose}>✕</button>
        </div>
        <p style={{fontWeight:600,marginBottom:16}}>{item.name} · остаток: {item.quantity} {item.unit}</p>

        {item.op !== 'log' ? (
          <>
            {error && <div className="alert alert-error"><span>⚠️</span><span>{error}</span></div>}
            <div className="form-group">
              <label className="form-label">Количество ({item.unit})</label>
              <input type="number" className="form-input" value={qty} onChange={e=>setQty(e.target.value)} min="0.01" step="0.01" autoFocus/>
            </div>
            <div className="form-group">
              <label className="form-label">Комментарий</label>
              <input className="form-input" value={comment} onChange={e=>setComment(e.target.value)} placeholder="Необязательно"/>
            </div>
            <div style={{display:'flex',gap:10,justifyContent:'flex-end',marginTop:8}}>
              <button className="btn btn-secondary" onClick={onClose}>Отмена</button>
              <button className={`btn ${item.op==='in'?'btn-success':'btn-danger'}`} onClick={handleOp} disabled={saving}>
                {saving ? '...' : (item.op==='in' ? '+ Добавить' : '− Списать')}
              </button>
            </div>
          </>
        ) : (
          <div className="wh-log-list">
            {logLoading ? <div className="loading-center"><div className="loading-spinner"></div></div>
            : log.length === 0 ? <p style={{color:'var(--color-text-muted)',textAlign:'center',padding:24}}>История пуста</p>
            : log.map(l => (
              <div key={l.id} className={`wh-log-row ${l.operation}`}>
                <div className="wh-log-icon">{l.operation==='in'?'📥':l.operation==='out'?'📤':'🔧'}</div>
                <div style={{flex:1}}>
                  <div style={{fontWeight:600}}>{l.operation==='in'?'+':l.operation==='out'?'−':'='}{l.quantity} {item.unit}</div>
                  {l.comment && <div style={{fontSize:12,color:'var(--color-text-muted)'}}>{l.comment}</div>}
                </div>
                <div style={{fontSize:11,color:'var(--color-text-muted)'}}>{formatDate(l.created_at)}</div>
              </div>
            ))}
            <button className="btn btn-secondary" onClick={onClose} style={{width:'100%',marginTop:12}}>Закрыть</button>
          </div>
        )}
      </div>
    </div>
  );
}

// Модал создания/редактирования позиции
function ItemModal({ item, onClose, onSaved, api }) {
  const [form, setForm] = useState(item || EMPTY_ITEM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const h = e => { if (e.key==='Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  async function handleSave(e) {
    e.preventDefault();
    if (!form.name.trim()) { setError('Введите название'); return; }
    setSaving(true); setError('');
    try {
      if (item) { await api.put(`/warehouse/${item.id}`, form); }
      else { await api.post('/warehouse', form); }
      onSaved();
    } catch(err) { setError(err.message); setSaving(false); }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal-card" onClick={e=>e.stopPropagation()} onSubmit={handleSave} style={{maxWidth:520}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
          <h3>{item ? '✏️ Редактировать позицию' : '➕ Добавить позицию'}</h3>
          <button type="button" className="modal-close-btn" onClick={onClose}>✕</button>
        </div>
        {error && <div className="alert alert-error"><span>⚠️</span><span>{error}</span></div>}
        <div className="admin-form-grid">
          <div className="form-group" style={{gridColumn:'span 2'}}>
            <label className="form-label">Наименование *</label>
            <input className="form-input" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="Гель-лак, файл, топ..." required/>
          </div>
          <div className="form-group">
            <label className="form-label">Категория</label>
            <input className="form-input" value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))} placeholder="Гель-лаки, инструменты..."/>
          </div>
          <div className="form-group">
            <label className="form-label">Единица измерения</label>
            <select className="form-input" value={form.unit} onChange={e=>setForm(f=>({...f,unit:e.target.value}))}>
              {UNITS.map(u=><option key={u} value={u}>{u}</option>)}
            </select>
          </div>
          {!item && (
            <div className="form-group">
              <label className="form-label">Начальный остаток</label>
              <input type="number" className="form-input" value={form.quantity} onChange={e=>setForm(f=>({...f,quantity:e.target.value}))} min="0" step="0.01"/>
            </div>
          )}
          <div className="form-group">
            <label className="form-label">Мин. остаток (для предупреждения)</label>
            <input type="number" className="form-input" value={form.min_quantity} onChange={e=>setForm(f=>({...f,min_quantity:e.target.value}))} min="0" step="0.01"/>
          </div>
          <div className="form-group">
            <label className="form-label">Цена за единицу (₽)</label>
            <input type="number" className="form-input" value={form.cost_per_unit} onChange={e=>setForm(f=>({...f,cost_per_unit:e.target.value}))} min="0" step="0.01"/>
          </div>
          <div className="form-group" style={{gridColumn:'span 2'}}>
            <label className="form-label">Примечание</label>
            <input className="form-input" value={form.notes} onChange={e=>setForm(f=>({...f,notes:e.target.value}))} placeholder="Необязательно"/>
          </div>
        </div>
        <div style={{display:'flex',gap:10,justifyContent:'flex-end',marginTop:8}}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Отмена</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving?'...':item?'💾 Сохранить':'✅ Добавить'}
          </button>
        </div>
      </form>
    </div>
  );
}
