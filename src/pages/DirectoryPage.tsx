import { useState, type FormEvent } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  IconAlertTriangle,
  IconBookOpen,
  IconBox,
  IconPencil,
  IconPlus,
  IconTrash,
} from '../components/Icons';
import { Modal } from '../components/Modal';
import { priceCents, sanitizeDecimalInput } from '../lib/calc';
import {
  MATERIAL_UNITS,
  WORK_UNITS,
  type MaterialTemplate,
  type MaterialUnit,
  type WorkTemplate,
  type WorkUnit,
} from '../types';

interface DirectoryPageProps {
  works: WorkTemplate[];
  materials: MaterialTemplate[];
  onAddWork: (name: string, price: string, unit: WorkUnit) => void;
  onUpdateWork: (
    id: string,
    patch: Partial<Pick<WorkTemplate, 'name' | 'price' | 'unit'>>,
  ) => void;
  onDeleteWork: (id: string) => void;
  onAddMaterial: (name: string, price: string, unit: MaterialUnit) => void;
  onUpdateMaterial: (
    id: string,
    patch: Partial<Pick<MaterialTemplate, 'name' | 'price' | 'unit'>>,
  ) => void;
  onDeleteMaterial: (id: string) => void;
}

type TemplateKind = 'work' | 'material';

interface AddTemplateModalProps {
  kind: TemplateKind;
  onClose: () => void;
  onSubmit: (data: { name: string; price: string; unit: WorkUnit | MaterialUnit }) => void;
}

function AddTemplateModal({ kind, onClose, onSubmit }: AddTemplateModalProps) {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState<WorkUnit | MaterialUnit>('м²');
  const [error, setError] = useState<string | null>(null);
  const unitOptions: readonly (WorkUnit | MaterialUnit)[] =
    kind === 'work' ? WORK_UNITS : MATERIAL_UNITS;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Вкажіть назву.');
      return;
    }
    if (!price.trim() || priceCents(price) <= 0) {
      setError('Вкажіть ціну більше нуля.');
      return;
    }
    onSubmit({ name: cleanName, price: price.trim(), unit });
  };

  return (
    <Modal
      title={kind === 'work' ? 'Нова робота' : 'Новий матеріал'}
      subtitle="Шаблон зʼявиться в довіднику й у виборі під час створення кошторису."
      onClose={onClose}
    >
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="new-template-name">
            {kind === 'work' ? 'Назва роботи' : 'Назва матеріалу'}
          </label>
          <input
            id="new-template-name"
            className="input"
            type="text"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError(null);
            }}
            placeholder={kind === 'work' ? 'Наприклад, Шпаклювання стін' : 'Наприклад, Шпаклівка Knauf'}
            maxLength={120}
            autoComplete="off"
            autoFocus
          />
        </div>

        <div className="form-grid form-grid-template">
          <div className="field">
            <label htmlFor="new-template-price">
              {kind === 'work' ? `Ціна за ${unit}, €` : 'Ціна за одиницю, €'}
            </label>
            <div className="input-affix">
              <input
                id="new-template-price"
                className="input input-num"
                type="text"
                inputMode="decimal"
                value={price}
                onChange={(event) => {
                  setPrice(sanitizeDecimalInput(event.target.value, 2));
                  if (error) setError(null);
                }}
                placeholder="0,00"
                autoComplete="off"
              />
              <span className="input-affix-text">€</span>
            </div>
          </div>

          <div className="field">
            <label htmlFor="new-template-unit">
              {kind === 'work' ? 'Одиниця вимірювання' : 'Одиниця'}
            </label>
            <select
              id="new-template-unit"
              className="input select-input"
              value={unit}
              onChange={(event) => setUnit(event.target.value as WorkUnit | MaterialUnit)}
            >
              {unitOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="form-error" role="alert">
            <IconAlertTriangle /> {error}
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Скасувати
          </button>
          <button type="submit" className="btn btn-primary">
            <IconPlus /> Додати шаблон
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function DirectoryPage({
  works,
  materials,
  onAddWork,
  onUpdateWork,
  onDeleteWork,
  onAddMaterial,
  onUpdateMaterial,
  onDeleteMaterial,
}: DirectoryPageProps) {
  const [addKind, setAddKind] = useState<TemplateKind | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: TemplateKind;
    id: string;
    name: string;
  } | null>(null);

  const namedWorksCount = works.filter((item) => item.name.trim() !== '').length;
  const namedMaterialsCount = materials.filter((item) => item.name.trim() !== '').length;

  const handleAddSubmit = (data: { name: string; price: string; unit: WorkUnit | MaterialUnit }) => {
    if (addKind === 'work') onAddWork(data.name, data.price, data.unit as WorkUnit);
    else if (addKind === 'material') onAddMaterial(data.name, data.price, data.unit as MaterialUnit);
    setAddKind(null);
  };

  const requestDeleteWork = (template: WorkTemplate) => {
    const name = template.name.trim();
    if (!name) {
      onDeleteWork(template.id);
      return;
    }
    setDeleteTarget({ kind: 'work', id: template.id, name });
  };

  const requestDeleteMaterial = (template: MaterialTemplate) => {
    const name = template.name.trim();
    if (!name) {
      onDeleteMaterial(template.id);
      return;
    }
    setDeleteTarget({ kind: 'material', id: template.id, name });
  };

  return (
    <div className="container page">
      <section className="page-head">
        <span className="eyebrow">Швидкий доступ</span>
        <h1>Довідник</h1>
        <p>
          Типові роботи й матеріали, які можна додавати в кошторис одним дотиком. Зміни в
          довіднику не впливають на вже створені кошториси.
        </p>
      </section>

      <div className="directory-grid">
        <section className="card directory-card">
          <div className="directory-card-head">
            <span className="section-icon section-icon-amber">
              <IconPencil />
            </span>
            <div>
              <h2>
                Роботи <span className="count-badge">{namedWorksCount}</span>
              </h2>
              <p>Шаблони з ціною за одиницю: м², м.п., шт. тощо.</p>
            </div>
          </div>

          {works.length > 0 ? (
            <div className="tpl-list">
              <div className="tpl-head tpl-head-work" aria-hidden="true">
                <span>Назва</span>
                <span>Ціна</span>
                <span>Од.</span>
                <span />
              </div>
              {works.map((template, index) => (
                <div className="tpl-row tpl-row-work" key={template.id}>
                  <input
                    className="input tpl-name"
                    type="text"
                    value={template.name}
                    onChange={(event) => onUpdateWork(template.id, { name: event.target.value })}
                    placeholder="Назва роботи"
                    aria-label={`Назва роботи ${index + 1}`}
                    autoComplete="off"
                    maxLength={120}
                  />
                  <div className="input-affix tpl-price">
                    <input
                      className="input input-num"
                      type="text"
                      inputMode="decimal"
                      value={template.price}
                      onChange={(event) =>
                        onUpdateWork(template.id, {
                          price: sanitizeDecimalInput(event.target.value, 2),
                        })
                      }
                      placeholder="0,00"
                      aria-label={`Ціна роботи ${template.name.trim() || index + 1}`}
                      autoComplete="off"
                    />
                    <span className="input-affix-text">€</span>
                  </div>
                  <select
                    className="input select-input tpl-unit"
                    value={template.unit}
                    onChange={(event) =>
                      onUpdateWork(template.id, { unit: event.target.value as WorkUnit })
                    }
                    aria-label={`Одиниця роботи ${template.name.trim() || index + 1}`}
                  >
                    {WORK_UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="icon-btn icon-btn-danger tpl-del"
                    onClick={() => requestDeleteWork(template)}
                    aria-label={`Видалити шаблон ${template.name.trim() || index + 1}`}
                    title="Видалити шаблон"
                  >
                    <IconTrash />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-block">
              <span className="empty-block-icon">
                <IconPencil />
              </span>
              <div>
                <strong>Шаблонів робіт ще немає</strong>
                <p>Додайте типові роботи, щоб швидко вставляти їх у кошториси.</p>
              </div>
            </div>
          )}

          <div className="items-footer">
            <button type="button" className="btn btn-add" onClick={() => setAddKind('work')}>
              <IconPlus /> Додати роботу
            </button>
          </div>
        </section>

        <section className="card directory-card">
          <div className="directory-card-head">
            <span className="section-icon section-icon-teal">
              <IconBox />
            </span>
            <div>
              <h2>
                Матеріали <span className="count-badge">{namedMaterialsCount}</span>
              </h2>
              <p>Шаблони з ціною за одиницю: мішок, штука, кг, літр тощо.</p>
            </div>
          </div>

          {materials.length > 0 ? (
            <div className="tpl-list">
              <div className="tpl-head tpl-head-material" aria-hidden="true">
                <span>Назва</span>
                <span>Ціна</span>
                <span>Од.</span>
                <span />
              </div>
              {materials.map((template, index) => (
                <div className="tpl-row tpl-row-material" key={template.id}>
                  <input
                    className="input tpl-name"
                    type="text"
                    value={template.name}
                    onChange={(event) =>
                      onUpdateMaterial(template.id, { name: event.target.value })
                    }
                    placeholder="Назва матеріалу"
                    aria-label={`Назва матеріалу ${index + 1}`}
                    autoComplete="off"
                    maxLength={120}
                  />
                  <div className="input-affix tpl-price">
                    <input
                      className="input input-num"
                      type="text"
                      inputMode="decimal"
                      value={template.price}
                      onChange={(event) =>
                        onUpdateMaterial(template.id, {
                          price: sanitizeDecimalInput(event.target.value, 2),
                        })
                      }
                      placeholder="0,00"
                      aria-label={`Ціна матеріалу ${template.name.trim() || index + 1}`}
                      autoComplete="off"
                    />
                    <span className="input-affix-text">€</span>
                  </div>
                  <select
                    className="input select-input tpl-unit"
                    value={template.unit}
                    onChange={(event) =>
                      onUpdateMaterial(template.id, { unit: event.target.value as MaterialUnit })
                    }
                    aria-label={`Одиниця матеріалу ${template.name.trim() || index + 1}`}
                  >
                    {MATERIAL_UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="icon-btn icon-btn-danger tpl-del"
                    onClick={() => requestDeleteMaterial(template)}
                    aria-label={`Видалити шаблон ${template.name.trim() || index + 1}`}
                    title="Видалити шаблон"
                  >
                    <IconTrash />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-block empty-block-teal">
              <span className="empty-block-icon">
                <IconBox />
              </span>
              <div>
                <strong>Шаблонів матеріалів ще немає</strong>
                <p>Додайте типові матеріали, щоб швидко вставляти їх у кошториси.</p>
              </div>
            </div>
          )}

          <div className="items-footer">
            <button type="button" className="btn btn-add" onClick={() => setAddKind('material')}>
              <IconPlus /> Додати матеріал
            </button>
          </div>
        </section>
      </div>

      <div className="directory-note">
        <IconBookOpen />
        <p>
          Порада: якщо ціна змінилася, оновіть її тут або безпосередньо в кошторисі. У вже
          збережених кошторисах ціни залишаються такими, якими були на момент створення.
        </p>
      </div>

      {addKind && (
        <AddTemplateModal
          kind={addKind}
          onClose={() => setAddKind(null)}
          onSubmit={handleAddSubmit}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Видалити шаблон?"
          message={
            <>
              Шаблон {deleteTarget.kind === 'work' ? 'роботи' : 'матеріалу'} «
              <strong>{deleteTarget.name}</strong>» буде видалено з довідника. У вже створених
              кошторисах ціни й позиції не зміняться.
            </>
          }
          confirmLabel="Видалити"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            if (deleteTarget.kind === 'work') onDeleteWork(deleteTarget.id);
            else onDeleteMaterial(deleteTarget.id);
            setDeleteTarget(null);
          }}
        />
      )}
    </div>
  );
}
