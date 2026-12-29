import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  IconArrowLeft,
  IconBox,
  IconCheck,
  IconEye,
  IconFileText,
  IconLayers,
  IconPencil,
  IconPlus,
  IconPrinter,
  IconTrash,
} from '../components/Icons';
import { TemplatePicker } from '../components/TemplatePicker';
import {
  calcEstimate,
  isMaterialActive,
  isWorkActive,
  lineTotalCents,
  sanitizeDecimalInput,
} from '../lib/calc';
import { formatMoney } from '../lib/format';
import { newId } from '../lib/id';
import {
  MATERIAL_UNITS,
  WORK_UNITS,
  type Estimate,
  type MaterialItem,
  type MaterialTemplate,
  type MaterialUnit,
  type WorkItem,
  type WorkTemplate,
  type WorkUnit,
} from '../types';

interface EditorPageProps {
  estimate: Estimate;
  workTemplates: WorkTemplate[];
  materialTemplates: MaterialTemplate[];
  onUpdate: (updater: (estimate: Estimate) => Estimate) => void;
  onBack: () => void;
  onPreview: () => void;
}

type PickerKind = 'work' | 'material';

interface FocusTarget {
  kind: PickerKind;
  id: string;
  field: 'name' | 'price' | 'qty';
}

interface DeleteLineTarget {
  kind: PickerKind;
  id: string;
  label: string;
}

type TextField = 'number' | 'date' | 'customerName' | 'customerPhone' | 'address' | 'notes';

export function EditorPage({
  estimate,
  workTemplates,
  materialTemplates,
  onUpdate,
  onBack,
  onPreview,
}: EditorPageProps) {
  const [picker, setPicker] = useState<PickerKind | null>(null);
  const [deleteLine, setDeleteLine] = useState<DeleteLineTarget | null>(null);
  const [focusTarget, setFocusTarget] = useState<FocusTarget | null>(null);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const isFirstRender = useRef(true);

  const totals = calcEstimate(estimate);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    setSaveState('saving');
    const timer = window.setTimeout(() => setSaveState('saved'), 450);
    return () => window.clearTimeout(timer);
  }, [estimate]);

  useEffect(() => {
    if (!focusTarget) return;
    let raf = 0;
    raf = window.requestAnimationFrame(() => {
      raf = window.requestAnimationFrame(() => {
        const element = document.getElementById(
          `${focusTarget.kind}-${focusTarget.id}-${focusTarget.field}`,
        ) as HTMLInputElement | null;
        if (element) {
          element.focus({ preventScroll: true });
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        setFocusTarget(null);
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [focusTarget]);

  const updateField = (field: TextField, value: string) => {
    onUpdate((current) => ({ ...current, [field]: value }));
  };

  const patchWork = (
    id: string,
    patch: Partial<Pick<WorkItem, 'name' | 'price' | 'qty' | 'unit'>>,
  ) => {
    onUpdate((current) => ({
      ...current,
      works: current.works.map((work) => (work.id === id ? { ...work, ...patch } : work)),
    }));
  };

  const patchMaterial = (
    id: string,
    patch: Partial<Pick<MaterialItem, 'name' | 'price' | 'qty' | 'unit'>>,
  ) => {
    onUpdate((current) => ({
      ...current,
      materials: current.materials.map((material) =>
        material.id === id ? { ...material, ...patch } : material,
      ),
    }));
  };

  const addWork = (template?: WorkTemplate) => {
    const id = newId();
    const item: WorkItem = {
      id,
      name: template?.name ?? '',
      price: template?.price ?? '',
      qty: '',
      unit: template?.unit ?? 'м²',
    };
    onUpdate((current) => ({ ...current, works: [...current.works, item] }));
    setPicker(null);
    setFocusTarget({ kind: 'work', id, field: template ? 'qty' : 'name' });
  };

  const addMaterial = (template?: MaterialTemplate) => {
    const id = newId();
    const item: MaterialItem = {
      id,
      name: template?.name ?? '',
      price: template?.price ?? '',
      qty: '',
      unit: template?.unit ?? 'м²',
    };
    onUpdate((current) => ({ ...current, materials: [...current.materials, item] }));
    setPicker(null);
    setFocusTarget({ kind: 'material', id, field: template ? 'qty' : 'name' });
  };

  const removeLineById = (target: Pick<DeleteLineTarget, 'kind' | 'id'>) => {
    if (target.kind === 'work') {
      onUpdate((current) => ({
        ...current,
        works: current.works.filter((work) => work.id !== target.id),
      }));
    } else {
      onUpdate((current) => ({
        ...current,
        materials: current.materials.filter((material) => material.id !== target.id),
      }));
    }
  };

  const requestRemoveWork = (work: WorkItem) => {
    if (isWorkActive(work)) {
      setDeleteLine({
        kind: 'work',
        id: work.id,
        label: work.name.trim() || 'Рядок роботи',
      });
    } else {
      removeLineById({ kind: 'work', id: work.id });
    }
  };

  const requestRemoveMaterial = (material: MaterialItem) => {
    if (isMaterialActive(material)) {
      setDeleteLine({
        kind: 'material',
        id: material.id,
        label: material.name.trim() || 'Рядок матеріалу',
      });
    } else {
      removeLineById({ kind: 'material', id: material.id });
    }
  };

  const titleNumber = estimate.number.trim();
  const workRowsCount = estimate.works.length;
  const materialRowsCount = estimate.materials.length;

  return (
    <div className="editor-page">
      <header className="subbar no-print">
        <div className="container subbar-inner">
          <button
            type="button"
            className="icon-btn subbar-back"
            onClick={onBack}
            aria-label="Назад до списку кошторисів"
            title="До списку кошторисів"
          >
            <IconArrowLeft />
          </button>
          <div className="subbar-title">
            <strong>{titleNumber ? `Кошторис № ${titleNumber}` : 'Новий кошторис'}</strong>
            <span className={`save-state${saveState === 'saving' ? ' is-saving' : ''}`} aria-live="polite">
              {saveState === 'saving' ? (
                'Зберігаємо…'
              ) : (
                <>
                  <IconCheck /> Збережено
                </>
              )}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm subbar-preview"
            onClick={onPreview}
          >
            <IconEye /> Попередній перегляд
          </button>
        </div>
      </header>

      <div className="container editor-container">
        <div className="editor-layout">
          <div className="editor-main">
            <section className="card form-card">
              <div className="section-head section-head-simple">
                <div className="section-head-title">
                  <span className="section-icon section-icon-navy">
                    <IconFileText />
                  </span>
                  <div>
                    <h2>Основне</h2>
                    <p>Хто замовник і на якому обʼєкті виконуються роботи.</p>
                  </div>
                </div>
              </div>

              <div className="form-grid form-grid-top">
                <div className="field">
                  <label htmlFor="est-number">Номер</label>
                  <input
                    id="est-number"
                    className="input"
                    type="text"
                    value={estimate.number}
                    onChange={(event) => updateField('number', event.target.value)}
                    placeholder="1"
                    maxLength={20}
                    autoComplete="off"
                  />
                </div>
                <div className="field">
                  <label htmlFor="est-date">Дата</label>
                  <input
                    id="est-date"
                    className="input"
                    type="date"
                    value={estimate.date}
                    onChange={(event) => updateField('date', event.target.value)}
                  />
                </div>
              </div>

              <div className="form-grid form-grid-2">
                <div className="field">
                  <label htmlFor="est-customer">Замовник</label>
                  <input
                    id="est-customer"
                    className="input"
                    type="text"
                    value={estimate.customerName}
                    onChange={(event) => updateField('customerName', event.target.value)}
                    placeholder="Імʼя та прізвище"
                    autoComplete="off"
                    maxLength={120}
                  />
                </div>
                <div className="field">
                  <label htmlFor="est-phone">
                    Телефон замовника <span className="label-optional">необовʼязково</span>
                  </label>
                  <input
                    id="est-phone"
                    className="input"
                    type="tel"
                    value={estimate.customerPhone}
                    onChange={(event) => updateField('customerPhone', event.target.value)}
                    placeholder="+380 67 123 45 67"
                    autoComplete="off"
                    maxLength={40}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="est-address">Адреса обʼєкта</label>
                <input
                  id="est-address"
                  className="input"
                  type="text"
                  value={estimate.address}
                  onChange={(event) => updateField('address', event.target.value)}
                  placeholder="Місто, вулиця, будинок, квартира"
                  autoComplete="off"
                  maxLength={200}
                />
              </div>
            </section>

            <section className="card items-card">
              <div className="section-head">
                <div className="section-head-title">
                  <span className="section-icon section-icon-amber">
                    <IconPencil />
                  </span>
                  <div>
                    <h2>
                      Роботи <span className="count-badge">{workRowsCount}</span>
                    </h2>
                    <p>Ціна × обсяг в обраній одиниці (м², м.п., шт. тощо) — сума порахується сама.</p>
                  </div>
                </div>
                <div className="section-subtotal">
                  <span>Разом</span>
                  <strong>{formatMoney(totals.worksTotalCents)}</strong>
                </div>
              </div>

              {workRowsCount > 0 ? (
                <div className="lines">
                  <div className="lines-head lines-head-work" aria-hidden="true">
                    <span>№</span>
                    <span>Назва роботи</span>
                    <span>Ціна, €</span>
                    <span>Обсяг</span>
                    <span>Од.</span>
                    <span className="head-sum">Сума</span>
                    <span />
                  </div>
                  {estimate.works.map((work, index) => (
                    <div className="line line-work" key={work.id}>
                      <span className="line-index" aria-hidden="true">
                        {index + 1}
                      </span>
                      <div className="line-field line-field-name">
                        <label className="line-label" htmlFor={`work-${work.id}-name`}>
                          Назва роботи
                        </label>
                        <input
                          id={`work-${work.id}-name`}
                          className="input"
                          type="text"
                          value={work.name}
                          onChange={(event) => patchWork(work.id, { name: event.target.value })}
                          placeholder="Наприклад, Шпаклювання стін"
                          autoComplete="off"
                          maxLength={120}
                        />
                      </div>
                      <div className="line-field line-field-price">
                        <label className="line-label" htmlFor={`work-${work.id}-price`}>
                          Ціна за од.
                        </label>
                        <div className="input-affix">
                          <input
                            id={`work-${work.id}-price`}
                            className="input input-num"
                            type="text"
                            inputMode="decimal"
                            value={work.price}
                            onChange={(event) =>
                              patchWork(work.id, {
                                price: sanitizeDecimalInput(event.target.value, 2),
                              })
                            }
                            placeholder="0,00"
                            autoComplete="off"
                          />
                          <span className="input-affix-text">€</span>
                        </div>
                      </div>
                      <div className="line-field line-field-qty">
                        <label className="line-label" htmlFor={`work-${work.id}-qty`}>
                          Обсяг
                        </label>
                        <input
                          id={`work-${work.id}-qty`}
                          className="input input-num"
                          type="text"
                          inputMode="decimal"
                          value={work.qty}
                          onChange={(event) =>
                            patchWork(work.id, {
                              qty: sanitizeDecimalInput(event.target.value, 3),
                            })
                          }
                          placeholder="0"
                          autoComplete="off"
                        />
                      </div>
                      <div className="line-field line-field-unit">
                        <label className="line-label" htmlFor={`work-${work.id}-unit`}>
                          Од.
                        </label>
                        <select
                          id={`work-${work.id}-unit`}
                          className="input select-input"
                          value={work.unit}
                          onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                            patchWork(work.id, {
                              unit: event.target.value as WorkUnit,
                            })
                          }
                        >
                          {WORK_UNITS.map((unit) => (
                            <option key={unit} value={unit}>
                              {unit}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="line-sum">
                        <span className="line-label">Сума</span>
                        <strong>{formatMoney(lineTotalCents(work.price, work.qty))}</strong>
                      </div>
                      <button
                        type="button"
                        className="icon-btn line-remove"
                        onClick={() => requestRemoveWork(work)}
                        aria-label={`Видалити роботу ${work.name.trim() || index + 1}`}
                        title="Видалити рядок"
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
                    <strong>Робіт ще немає</strong>
                    <p>Додайте роботу з довідника або вручну — ціна підставиться автоматично.</p>
                  </div>
                </div>
              )}

              <div className="items-footer">
                <button type="button" className="btn btn-add" onClick={() => setPicker('work')}>
                  <IconPlus /> Додати роботу
                </button>
              </div>
            </section>

            <section className="card items-card">
              <div className="section-head">
                <div className="section-head-title">
                  <span className="section-icon section-icon-teal">
                    <IconBox />
                  </span>
                  <div>
                    <h2>
                      Матеріали <span className="count-badge">{materialRowsCount}</span>
                    </h2>
                    <p>Ціна за одиницю × кількість — витрати на матеріали для замовника.</p>
                  </div>
                </div>
                <div className="section-subtotal">
                  <span>Разом</span>
                  <strong>{formatMoney(totals.materialsTotalCents)}</strong>
                </div>
              </div>

              {materialRowsCount > 0 ? (
                <div className="lines">
                  <div className="lines-head lines-head-material" aria-hidden="true">
                    <span>№</span>
                    <span>Назва матеріалу</span>
                    <span>Ціна, €</span>
                    <span>К-сть</span>
                    <span>Од.</span>
                    <span className="head-sum">Сума</span>
                    <span />
                  </div>
                  {estimate.materials.map((material, index) => (
                    <div className="line line-material" key={material.id}>
                      <span className="line-index" aria-hidden="true">
                        {index + 1}
                      </span>
                      <div className="line-field line-field-name">
                        <label className="line-label" htmlFor={`material-${material.id}-name`}>
                          Назва матеріалу
                        </label>
                        <input
                          id={`material-${material.id}-name`}
                          className="input"
                          type="text"
                          value={material.name}
                          onChange={(event) =>
                            patchMaterial(material.id, { name: event.target.value })
                          }
                          placeholder="Наприклад, Шпаклівка Knauf"
                          autoComplete="off"
                          maxLength={120}
                        />
                      </div>
                      <div className="line-field line-field-price">
                        <label className="line-label" htmlFor={`material-${material.id}-price`}>
                          Ціна за од.
                        </label>
                        <div className="input-affix">
                          <input
                            id={`material-${material.id}-price`}
                            className="input input-num"
                            type="text"
                            inputMode="decimal"
                            value={material.price}
                            onChange={(event) =>
                              patchMaterial(material.id, {
                                price: sanitizeDecimalInput(event.target.value, 2),
                              })
                            }
                            placeholder="0,00"
                            autoComplete="off"
                          />
                          <span className="input-affix-text">€</span>
                        </div>
                      </div>
                      <div className="line-field line-field-qty">
                        <label className="line-label" htmlFor={`material-${material.id}-qty`}>
                          Кількість
                        </label>
                        <input
                          id={`material-${material.id}-qty`}
                          className="input input-num"
                          type="text"
                          inputMode="decimal"
                          value={material.qty}
                          onChange={(event) =>
                            patchMaterial(material.id, {
                              qty: sanitizeDecimalInput(event.target.value, 3),
                            })
                          }
                          placeholder="0"
                          autoComplete="off"
                        />
                      </div>
                      <div className="line-field line-field-unit">
                        <label className="line-label" htmlFor={`material-${material.id}-unit`}>
                          Од.
                        </label>
                        <select
                          id={`material-${material.id}-unit`}
                          className="input select-input"
                          value={material.unit}
                          onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                            patchMaterial(material.id, {
                              unit: event.target.value as MaterialUnit,
                            })
                          }
                        >
                          {MATERIAL_UNITS.map((unit) => (
                            <option key={unit} value={unit}>
                              {unit}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="line-sum">
                        <span className="line-label">Сума</span>
                        <strong>{formatMoney(lineTotalCents(material.price, material.qty))}</strong>
                      </div>
                      <button
                        type="button"
                        className="icon-btn line-remove"
                        onClick={() => requestRemoveMaterial(material)}
                        aria-label={`Видалити матеріал ${material.name.trim() || index + 1}`}
                        title="Видалити рядок"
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
                    <strong>Матеріалів ще немає</strong>
                    <p>Додайте матеріали з довідника або вручну — вартість порахується автоматично.</p>
                  </div>
                </div>
              )}

              <div className="items-footer">
                <button type="button" className="btn btn-add" onClick={() => setPicker('material')}>
                  <IconPlus /> Додати матеріал
                </button>
              </div>
            </section>

            <section className="card notes-card">
              <div className="section-head section-head-simple">
                <div className="section-head-title">
                  <span className="section-icon section-icon-navy">
                    <IconFileText />
                  </span>
                  <div>
                    <h2>Примітки для замовника</h2>
                    <p>Необовʼязково. Цей текст потрапить у документ під таблицями.</p>
                  </div>
                </div>
              </div>
              <label className="sr-only" htmlFor="est-notes">
                Примітки для замовника
              </label>
              <textarea
                id="est-notes"
                className="input textarea"
                rows={3}
                value={estimate.notes}
                onChange={(event) => updateField('notes', event.target.value)}
                placeholder="Наприклад: Кошторис дійсний протягом 14 днів."
                maxLength={1000}
              />
            </section>
          </div>

          <aside className="editor-aside">
            <div className="card summary-card">
              <div className="summary-head">
                <span className="summary-icon">
                  <IconLayers />
                </span>
                <div>
                  <h2>Підсумок</h2>
                  <p>Оновлюється автоматично</p>
                </div>
              </div>

              <div className="summary-rows">
                <div className="summary-row">
                  <span>
                    Роботи <em>{totals.worksCount}</em>
                  </span>
                  <strong>{formatMoney(totals.worksTotalCents)}</strong>
                </div>
                <div className="summary-row">
                  <span>
                    Матеріали <em>{totals.materialsCount}</em>
                  </span>
                  <strong>{formatMoney(totals.materialsTotalCents)}</strong>
                </div>
              </div>

              <div className="summary-total">
                <span>Всього до сплати</span>
                <strong>{formatMoney(totals.totalCents)}</strong>
              </div>

              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={onPreview}>
                <IconPrinter /> Друк / PDF
              </button>
              <p className="summary-hint">
                Відкриється готовий документ на A4. Його можна роздрукувати або зберегти в PDF і
                надіслати замовнику.
              </p>
            </div>
          </aside>
        </div>
      </div>

      <div className="editor-sticky-bar no-print">
        <div className="editor-sticky-inner">
          <div className="sticky-total">
            <span>Всього до сплати</span>
            <strong>{formatMoney(totals.totalCents)}</strong>
          </div>
          <button type="button" className="btn btn-primary" onClick={onPreview}>
            <IconPrinter /> Друк / PDF
          </button>
        </div>
      </div>

      {picker === 'work' && (
        <TemplatePicker
          kind="work"
          templates={workTemplates}
          onClose={() => setPicker(null)}
          onPick={(template) => addWork(template)}
          onManual={() => addWork()}
        />
      )}

      {picker === 'material' && (
        <TemplatePicker
          kind="material"
          templates={materialTemplates}
          onClose={() => setPicker(null)}
          onPick={(template) => addMaterial(template)}
          onManual={() => addMaterial()}
        />
      )}

      {deleteLine && (
        <ConfirmDialog
          title="Видалити рядок?"
          message={
            <>
              Рядок «<strong>{deleteLine.label}</strong>» буде видалено з кошторису.
            </>
          }
          confirmLabel="Видалити рядок"
          onCancel={() => setDeleteLine(null)}
          onConfirm={() => {
            removeLineById(deleteLine);
            setDeleteLine(null);
          }}
        />
      )}
    </div>
  );
}
