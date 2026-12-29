import { useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  IconCalendar,
  IconCopy,
  IconFileText,
  IconLayers,
  IconPlus,
  IconPrinter,
  IconSearch,
  IconTrash,
  IconX,
} from '../components/Icons';
import { calcEstimate } from '../lib/calc';
import { formatDateShort, formatMoney, todayISO } from '../lib/format';
import type { Estimate } from '../types';

interface EstimatesPageProps {
  estimates: Estimate[];
  onCreate: () => void;
  onOpen: (id: string) => void;
  onPreview: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

export function EstimatesPage({
  estimates,
  onCreate,
  onOpen,
  onPreview,
  onDuplicate,
  onDelete,
}: EstimatesPageProps) {
  const [query, setQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Estimate | null>(null);

  const rows = useMemo(
    () => estimates.map((estimate) => ({ estimate, totals: calcEstimate(estimate) })),
    [estimates],
  );

  const sortedRows = useMemo(
    () =>
      [...rows].sort(
        (a, b) =>
          b.estimate.date.localeCompare(a.estimate.date) ||
          b.estimate.createdAt.localeCompare(a.estimate.createdAt),
      ),
    [rows],
  );

  const stats = useMemo(() => {
    const totalSum = rows.reduce((sum, row) => sum + row.totals.totalCents, 0);
    const monthPrefix = todayISO().slice(0, 7);
    const monthRows = rows.filter((row) => row.estimate.date.startsWith(monthPrefix));
    const monthSum = monthRows.reduce((sum, row) => sum + row.totals.totalCents, 0);
    return {
      count: rows.length,
      totalSum,
      monthCount: monthRows.length,
      monthSum,
    };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return sortedRows;
    return sortedRows.filter(({ estimate }) =>
      [estimate.number, estimate.customerName, estimate.address, estimate.customerPhone]
        .join(' ')
        .toLowerCase()
        .includes(normalized),
    );
  }, [query, sortedRows]);

  if (estimates.length === 0) {
    return (
      <div className="container page">
        <section className="page-hero">
          <div className="page-hero-text">
            <span className="eyebrow">Роботи + матеріали</span>
            <h1>Кошториси</h1>
            <p>Створюйте розрахунок для замовника, додавайте роботи й матеріали та друкуйте готовий документ.</p>
          </div>
        </section>

        <div className="card empty-state">
          <div className="empty-illustration" aria-hidden="true">
            <span className="empty-illustration-sheet">
              <IconFileText />
            </span>
          </div>
          <h2>Тут зʼявляться ваші кошториси</h2>
          <p className="empty-lead">
            Створіть перший розрахунок для замовника — це займе кілька хвилин.
          </p>
          <div className="empty-steps">
            <div className="empty-step">
              <span className="empty-step-number">1</span>
              <strong>Додайте роботи</strong>
              <small>Ціна × обсяг (м², шт., м.п.)</small>
            </div>
            <div className="empty-step">
              <span className="empty-step-number">2</span>
              <strong>Додайте матеріали</strong>
              <small>Ціна × кількість</small>
            </div>
            <div className="empty-step">
              <span className="empty-step-number">3</span>
              <strong>Надрукуйте PDF</strong>
              <small>Готовий кошторис для замовника</small>
            </div>
          </div>
          <button type="button" className="btn btn-primary btn-lg" onClick={onCreate}>
            <IconPlus /> Створити перший кошторис
          </button>
        </div>
      </div>
    );
  }

  const hasQuery = query.trim() !== '';

  return (
    <div className="container page">
      <section className="page-hero">
        <div className="page-hero-text">
          <span className="eyebrow">Роботи + матеріали</span>
          <h1>Кошториси</h1>
          <p>Створюйте розрахунок для замовника, додавайте роботи й матеріали та друкуйте готовий документ.</p>
        </div>
        <button type="button" className="btn btn-primary btn-lg hero-cta" onClick={onCreate}>
          <IconPlus /> Новий кошторис
        </button>
      </section>

      <section className="stats-grid" aria-label="Коротка статистика">
        <div className="stat-card">
          <span className="stat-icon stat-icon-amber">
            <IconFileText />
          </span>
          <div className="stat-text">
            <span className="stat-label">Усього кошторисів</span>
            <strong className="stat-value">{stats.count}</strong>
            <small>збережено в застосунку</small>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon stat-icon-navy">
            <IconLayers />
          </span>
          <div className="stat-text">
            <span className="stat-label">Загальна сума</span>
            <strong className="stat-value">{formatMoney(stats.totalSum)}</strong>
            <small>по всіх кошторисах</small>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon stat-icon-teal">
            <IconCalendar />
          </span>
          <div className="stat-text">
            <span className="stat-label">Цього місяця</span>
            <strong className="stat-value">{stats.monthCount}</strong>
            <small>на суму {formatMoney(stats.monthSum)}</small>
          </div>
        </div>
      </section>

      <div className="list-toolbar">
        <h2 className="list-title">
          Усі кошториси <span className="count-badge">{estimates.length}</span>
        </h2>
        <div className="search-field">
          <IconSearch />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Пошук: номер, замовник, адреса…"
            aria-label="Пошук кошторисів"
          />
          {query && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setQuery('')}
              aria-label="Очистити пошук"
            >
              <IconX />
            </button>
          )}
        </div>
      </div>

      {filteredRows.length === 0 ? (
        <div className="card list-empty">
          <IconSearch />
          <h3>Нічого не знайдено</h3>
          <p>За запитом «{query.trim()}» кошторисів немає. Спробуйте змінити пошук.</p>
          <button type="button" className="btn btn-secondary" onClick={() => setQuery('')}>
            Скинути пошук
          </button>
        </div>
      ) : (
        <div className="estimate-list">
          {filteredRows.map(({ estimate, totals }) => {
            const customer = estimate.customerName.trim();
            const address = estimate.address.trim();
            const number = estimate.number.trim();
            return (
              <article className="estimate-card" key={estimate.id}>
                <button
                  type="button"
                  className="estimate-open"
                  onClick={() => onOpen(estimate.id)}
                  aria-label={`Відкрити кошторис ${number ? `№ ${number}` : ''}`}
                >
                  <span className="estimate-badge" aria-hidden="true">
                    {number ? `№ ${number}` : '—'}
                  </span>
                  <span className="estimate-info">
                    <strong>{customer || 'Без назви замовника'}</strong>
                    <small>{address || 'Адресу обʼєкта не вказано'}</small>
                    <span className="estimate-meta">
                      <span>{formatDateShort(estimate.date)}</span>
                      <span>Роботи: {totals.worksCount}</span>
                      <span>Матеріали: {totals.materialsCount}</span>
                    </span>
                  </span>
                  <span className="estimate-amount">
                    <small>Всього</small>
                    <strong>{formatMoney(totals.totalCents)}</strong>
                  </span>
                </button>
                <div className="estimate-actions">
                  <button
                    type="button"
                    className="action-btn"
                    onClick={() => onPreview(estimate.id)}
                    title="Друк / PDF"
                  >
                    <IconPrinter />
                    <span>Друк</span>
                  </button>
                  <button
                    type="button"
                    className="action-btn"
                    onClick={() => onDuplicate(estimate.id)}
                    title="Дублювати кошторис"
                  >
                    <IconCopy />
                    <span>Дублювати</span>
                  </button>
                  <button
                    type="button"
                    className="action-btn action-btn-danger"
                    onClick={() => setDeleteTarget(estimate)}
                    title="Видалити кошторис"
                    aria-label={`Видалити кошторис ${number ? `№ ${number}` : ''}`}
                  >
                    <IconTrash />
                    <span className="action-label-desktop">Видалити</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {hasQuery && filteredRows.length > 0 && (
        <p className="list-search-note">
          Знайдено {filteredRows.length} із {estimates.length}.{' '}
          <button type="button" className="link-btn" onClick={() => setQuery('')}>
            Скинути пошук
          </button>
        </p>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Видалити кошторис?"
          message={
            <>
              Кошторис{' '}
              <strong>
                {deleteTarget.number.trim() ? `№ ${deleteTarget.number.trim()}` : 'без номера'}
              </strong>
              {deleteTarget.customerName.trim() && (
                <>
                  {' '}
                  для <strong>{deleteTarget.customerName.trim()}</strong>
                </>
              )}{' '}
              буде видалено назавжди разом з усіма роботами й матеріалами. Цю дію не можна
              скасувати.
            </>
          }
          confirmLabel="Видалити"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            onDelete(deleteTarget.id);
            setDeleteTarget(null);
          }}
        />
      )}
    </div>
  );
}
