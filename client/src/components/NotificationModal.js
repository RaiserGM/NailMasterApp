// NotificationModal.js — тип confirm или cancel
import React, { useState, useRef, useEffect } from 'react';
import { useApi } from '../hooks/useApi';
import './NotificationModal.css';

export default function NotificationModal({ appointmentId, initialText, type='confirm', onClose, onConfirm, pendingStatus }) {
  const api = useApi();
  const [text, setText] = useState(initialText||'');
  const [customText, setCustomText] = useState('');
  const [copied, setCopied] = useState('');
  const [regenerating, setRegenerating] = useState(false);
  const textareaRef = useRef(null);

  useEffect(() => {
    const h = e => { if (e.key==='Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  async function regenerate() {
    setRegenerating(true);
    try {
      const { text: t } = await api.post(`/appointments/${appointmentId}/notification`, { custom_text:customText, type });
      setText(t);
    } catch(e) { console.error(e); }
    finally { setRegenerating(false); }
  }

  async function copyToClipboard() {
    try { await navigator.clipboard.writeText(text); }
    catch { if (textareaRef.current) { textareaRef.current.select(); document.execCommand('copy'); } }
    setCopied('clipboard'); setTimeout(()=>setCopied(''), 2500);
  }

  const isCancel = type==='cancel';

  return (
    <div className="notif-overlay" onClick={onClose}>
      <div className="notif-modal" onClick={e=>e.stopPropagation()}>
        <div className="notif-header">
          <div>
            <h3>{isCancel ? '📢 Уведомление об отмене' : '📢 Уведомление клиенту'}</h3>
            <p className="notif-type-badge" style={{ background: isCancel ? 'var(--color-error-bg)' : 'var(--color-success-bg)', color: isCancel ? 'var(--color-error)' : '#2e7d32' }}>
              {isCancel ? '❌ Шаблон отмены' : '✅ Шаблон подтверждения'}
            </p>
          </div>
          <button className="appt-modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="notif-body">
          <div className="form-group">
            <label className="form-label">Дополнительный текст</label>
            <textarea className="form-input" rows={2} value={customText} onChange={e=>setCustomText(e.target.value)} placeholder="Добавьте свой текст..." />
          </div>
          <button className="btn btn-secondary btn-sm" onClick={regenerate} disabled={regenerating} style={{marginBottom:16}}>
            {regenerating?'...':'🔄 Обновить текст'}
          </button>

          <div className="form-group">
            <label className="form-label">Текст для отправки (можно редактировать)</label>
            <textarea ref={textareaRef} className="form-input notif-textarea" value={text} onChange={e=>setText(e.target.value)} rows={10} />
          </div>

          <div className="notif-actions">
            <button className={`notif-btn notif-copy ${copied==='clipboard'?'copied':''}`} onClick={copyToClipboard}>
              {copied==='clipboard'?'✅ Скопировано!':'📋 Скопировать текст'}
            </button>
            <button className="notif-btn notif-tg" onClick={()=>window.open(`https://t.me/share/url?url=&text=${encodeURIComponent(text)}`, '_blank')}>
              ✈️ Telegram
            </button>
            <button className="notif-btn notif-wa" onClick={()=>window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')}>
              💬 WhatsApp
            </button>
            <button className="notif-btn notif-viber" onClick={()=>window.open(`viber://forward?text=${encodeURIComponent(text)}`, '_blank')}>
              📳 Viber
            </button>
          </div>

          {pendingStatus && (
            <div className="notif-confirm-row">
              <p className="notif-confirm-hint">После закрытия статус записи будет изменён</p>
              <button className="btn btn-primary" onClick={()=>onConfirm(text)}>Продолжить →</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
