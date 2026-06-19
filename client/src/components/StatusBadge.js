import React from 'react';

const STATUS_CONFIG = {
  pending:        { label:'Ожидает',         icon:'⏳', className:'status-pending' },
  confirmed:      { label:'Подтверждено',    icon:'✅', className:'status-confirmed' },
  cancelled:      { label:'Отменено',        icon:'❌', className:'status-cancelled' },
  cancel_request: { label:'Запрос отмены',   icon:'🔔', className:'status-cancel-req' },
  completed:      { label:'Завершено',        icon:'🏁', className:'status-completed' },
};

export default function StatusBadge({ status }) {
  const config = STATUS_CONFIG[status] || { label:status, icon:'?', className:'' };
  return (
    <span className={`status-badge ${config.className}`}>
      <span>{config.icon}</span>
      <span>{config.label}</span>
    </span>
  );
}
