// pages/admin/AdminUsersPage.js
import React, { useState, useEffect } from 'react';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import UserModal from '../../components/UserModal';

export default function AdminUsersPage() {
  const api = useApi();
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [actionLoading, setActionLoading] = useState(null);

  // undefined=закрыт, null=создание, number=редактирование
  const [modalUserId, setModalUserId] = useState(undefined);

  const fetchUsers = () => {
    setLoading(true);
    api.get('/users').then(setUsers).catch((err)=>{console.error('Ошибка загрузки пользователей:', err); setError('Не удалось загрузить');}).finally(()=>setLoading(false));
  };
  useEffect(() => { fetchUsers(); }, []);

  async function toggleBlock(u) {
    const newActive = u.is_active===1 ? 0 : 1;
    if (!window.confirm(`${newActive===0?'Заблокировать':'Разблокировать'} ${u.phone}?`)) return;
    setActionLoading(u.id);
    try { await api.put(`/users/${u.id}`, { is_active:newActive }); fetchUsers(); }
    catch(err) { alert(err.message); }
    finally { setActionLoading(null); }
  }

  async function handleDelete(u) {
    if (!window.confirm(`Удалить пользователя ${u.phone}?`)) return;
    setActionLoading(u.id+'del');
    try { await api.delete(`/users/${u.id}`); fetchUsers(); }
    catch(err) { alert(err.message); }
    finally { setActionLoading(null); }
  }

  const filtered = users.filter(u =>
    u.phone.includes(search) || (u.name||'').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="admin-page">
      <div className="container">
        <div className="admin-page-header">
          <div>
            <h1>👥 Управление клиентами</h1>
            <p>Нажмите на строку для редактирования</p>
          </div>
          <button className="btn btn-primary" onClick={() => setModalUserId(null)}>
            + Создать аккаунт
          </button>
        </div>

        {error && <div className="alert alert-error"><span>⚠️</span><span>{error}</span></div>}

        <div className="form-group" style={{maxWidth:360,marginBottom:20}}>
          <input className="form-input" placeholder="🔍 Поиск по телефону или имени..." value={search} onChange={e=>setSearch(e.target.value)} />
        </div>

        <div className="users-stats">
          {[
            {num:users.length, label:'Всего'},
            {num:users.filter(u=>u.is_active!==0).length, label:'Активных'},
            {num:users.filter(u=>u.is_active===0).length, label:'Заблокировано'},
            {num:users.filter(u=>u.role==='admin').length, label:'Администраторов'},
          ].map((s,i)=>(
            <div key={i} className="users-stat-item">
              <span className="users-stat-num">{s.num}</span>
              <span className="users-stat-label">{s.label}</span>
            </div>
          ))}
        </div>

        {loading ? (
          <div className="loading-center"><div className="loading-spinner"></div></div>
        ) : filtered.length===0 ? (
          <div className="empty-table">Пользователи не найдены</div>
        ) : (
          <div className="table-wrapper card">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th><th>Имя / Обращение</th><th>Телефон</th><th>Роль</th>
                  <th>Записей</th><th>Примечание</th><th>Статус</th><th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(u => (
                  <tr key={u.id} className={`appt-table-row ${u.is_active===0?'row-blocked':''}`} onClick={() => setModalUserId(u.id)}>
                    <td className="table-id" onClick={e=>e.stopPropagation()}>#{u.id}</td>
                    <td>
                      <div className="user-avatar-cell">
                        <div className="user-avatar-mini">{u.name?u.name[0].toUpperCase():u.phone[0]}</div>
                        <div>
                          <div style={{fontWeight:600,fontSize:14}}>{u.name||'—'}</div>
                          {u.salutation && <div style={{fontSize:11,color:'var(--color-text-muted)'}}>{u.salutation}</div>}
                        </div>
                      </div>
                    </td>
                    <td style={{fontSize:13}}>{u.phone}</td>
                    <td><span className={`role-pill ${u.role==='admin'?'role-pill-admin':'role-pill-client'}`}>{u.role==='admin'?'👑 Админ':'✨ Клиент'}</span></td>
                    <td style={{textAlign:'center',fontWeight:600}}>{u.appointments_count}</td>
                    <td style={{maxWidth:160}}>
                      {u.notes ? (
                        <span style={{fontSize:12,color:'var(--color-text-muted)',display:'block',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}} title={u.notes}>📝 {u.notes}</span>
                      ) : <span style={{color:'var(--color-grey)',fontSize:12}}>—</span>}
                    </td>
                    <td onClick={e=>e.stopPropagation()}>
                      <span className={`status-badge ${u.is_active===0?'status-cancelled':'status-confirmed'}`}>
                        {u.is_active===0?'🔒 Заблок.':'✅ Активен'}
                      </span>
                    </td>
                    <td onClick={e=>e.stopPropagation()}>
                      <div className="table-actions">
                        {u.id !== currentUser?.id && <>
                          <button className={`btn btn-sm ${u.is_active===0?'btn-success':'btn-danger'}`} onClick={()=>toggleBlock(u)} disabled={actionLoading===u.id} title={u.is_active===0?'Разблокировать':'Заблокировать'}>
                            {actionLoading===u.id?'...':(u.is_active===0?'🔓':'🔒')}
                          </button>
                          <button className="btn btn-danger btn-sm" onClick={()=>handleDelete(u)} disabled={actionLoading===u.id+'del'} title="Удалить">
                            {actionLoading===u.id+'del'?'...':'🗑'}
                          </button>
                        </>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Модальное окно */}
      {modalUserId !== undefined && (
        <UserModal
          userId={modalUserId || undefined}
          onClose={() => setModalUserId(undefined)}
          onSaved={() => { setModalUserId(undefined); fetchUsers(); }}
        />
      )}
    </div>
  );
}
