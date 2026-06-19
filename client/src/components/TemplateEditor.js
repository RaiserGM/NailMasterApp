// TemplateEditor.js — редактор шаблона с вставкой переменных по позиции курсора
import React, { useRef } from 'react';
import './TemplateEditor.css';

/**
 * Вставляет тег в textarea в позицию курсора
 */
function insertAtCursor(textarea, tag) {
  if (!textarea) return;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const value = textarea.value;
  const newValue = value.slice(0, start) + tag + value.slice(end);
  // Обновляем значение через нативный setter (чтобы React увидел изменение)
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
  nativeInputValueSetter.call(textarea, newValue);
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
  // Ставим курсор после вставленного тега
  const newPos = start + tag.length;
  setTimeout(() => {
    textarea.focus();
    textarea.setSelectionRange(newPos, newPos);
  }, 0);
}

export default function TemplateEditor({ label, value, onChange, tags, rows = 12, hint }) {
  const textareaRef = useRef(null);

  function handleTagClick(tag) {
    insertAtCursor(textareaRef.current, tag);
  }

  return (
    <div className="tmpl-editor">
      {label && <h3 className="tmpl-editor-label">{label}</h3>}
      {hint && <p className="settings-hint" style={{marginBottom:12}}>{hint}</p>}

      {/* Теги переменных */}
      <div className="tmpl-tags-section">
        <p className="form-label" style={{marginBottom:8}}>Нажмите на переменную чтобы вставить в курсор:</p>
        <div className="tmpl-tags-grid">
          {tags.map(t => (
            <button
              key={t.tag}
              type="button"
              className="tmpl-tag-btn"
              onClick={() => handleTagClick(t.tag)}
              title={t.desc}
            >
              <code className="tmpl-tag-code">{t.tag}</code>
              <span className="tmpl-tag-desc">{t.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Textarea */}
      <textarea
        ref={textareaRef}
        className="form-input tmpl-textarea"
        rows={rows}
        value={value}
        onChange={onChange}
        spellCheck={false}
        placeholder="Введите текст шаблона..."
      />
    </div>
  );
}
