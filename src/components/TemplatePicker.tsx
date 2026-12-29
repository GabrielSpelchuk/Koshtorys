import { useMemo, useState } from 'react';
import { formatMoney } from '../lib/format';
import { priceCents } from '../lib/calc';
import type { MaterialTemplate, WorkTemplate } from '../types';
import { IconPlus, IconSearch, IconX } from './Icons';
import { Modal } from './Modal';

interface BaseProps {
  onClose: () => void;
  onManual: () => void;
}

type TemplatePickerProps =
  | (BaseProps & {
      kind: 'work';
      templates: WorkTemplate[];
      onPick: (template: WorkTemplate) => void;
    })
  | (BaseProps & {
      kind: 'material';
      templates: MaterialTemplate[];
      onPick: (template: MaterialTemplate) => void;
    });

type AnyTemplate = WorkTemplate | MaterialTemplate;

export function TemplatePicker(props: TemplatePickerProps) {
  const { kind, templates, onClose, onManual } = props;
  const [query, setQuery] = useState('');

  const namedTemplates = useMemo(
    () => (templates as AnyTemplate[]).filter((template) => template.name.trim() !== ''),
    [templates],
  );

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return namedTemplates;
    return namedTemplates.filter((template) => template.name.toLowerCase().includes(normalized));
  }, [namedTemplates, query]);

  const handlePick = (template: AnyTemplate) => {
    if (props.kind === 'work') props.onPick(template as WorkTemplate);
    else props.onPick(template as MaterialTemplate);
  };

  const title = kind === 'work' ? 'Додати роботу' : 'Додати матеріал';

  return (
    <Modal
      title={title}
      subtitle="Оберіть шаблон із довідника або додайте рядок вручну"
      onClose={onClose}
    >
      <div className="picker-search">
        <IconSearch />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Пошук за назвою…"
          aria-label="Пошук шаблону"
          autoComplete="off"
        />
        {query && (
          <button
            type="button"
            className="picker-search-clear"
            onClick={() => setQuery('')}
            aria-label="Очистити пошук"
          >
            <IconX />
          </button>
        )}
      </div>

      <button type="button" className="picker-manual" onClick={onManual}>
        <span className="picker-manual-icon">
          <IconPlus />
        </span>
        <span className="picker-manual-text">
          <strong>Додати вручну</strong>
          <small>Порожній рядок — назву й ціну впишете самі</small>
        </span>
      </button>

      {namedTemplates.length > 0 && (
        <div className="picker-list" role="list">
          {filtered.map((template) => (
            <button
              key={template.id}
              type="button"
              className="picker-item"
              role="listitem"
              onClick={() => handlePick(template)}
            >
              <span className="picker-item-name">{template.name}</span>
              <span className="picker-item-price">
                {formatMoney(priceCents(template.price))}
                <small>
                  {kind === 'work' ? ' / м²' : ` / ${(template as MaterialTemplate).unit}`}
                </small>
              </span>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="picker-empty">
              Нічого не знайдено за запитом «{query.trim()}». Спробуйте іншу назву або додайте
              рядок вручну.
            </div>
          )}
        </div>
      )}

      {namedTemplates.length === 0 && (
        <div className="picker-empty picker-empty-solo">
          У довіднику ще немає шаблонів. Додайте рядок вручну або створіть шаблони в розділі
          «Довідник».
        </div>
      )}
    </Modal>
  );
}
