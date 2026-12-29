import { calcEstimate } from '../lib/calc';
import {
  formatAmount,
  formatDateLong,
  formatMoney,
  formatQuantity,
  formatUnitPrice,
} from '../lib/format';
import type { Estimate, Settings } from '../types';

interface EstimateDocumentProps {
  estimate: Estimate;
  settings: Settings;
}

export function EstimateDocument({ estimate, settings }: EstimateDocumentProps) {
  const totals = calcEstimate(estimate);

  const contractorName = settings.contractorName.trim();
  const contractorPhone = settings.contractorPhone.trim();
  const contractorEmail = settings.contractorEmail.trim();
  const hasContractor = Boolean(contractorName || contractorPhone || contractorEmail);

  const customerName = estimate.customerName.trim();
  const customerPhone = estimate.customerPhone.trim();
  const address = estimate.address.trim();
  const notes = estimate.notes.trim();
  const number = estimate.number.trim();
  const hasAnyLines = totals.worksCount > 0 || totals.materialsCount > 0;

  return (
    <article className="doc" aria-label="Попередній перегляд кошторису">
      <header className="doc-header">
        <div className="doc-contractor">
          <div className="doc-contractor-name">{contractorName || 'Виконавець'}</div>
          {contractorPhone && <div className="doc-contractor-contact">{contractorPhone}</div>}
          {contractorEmail && <div className="doc-contractor-contact">{contractorEmail}</div>}
          {!hasContractor && (
            <div className="doc-contractor-contact doc-contractor-placeholder">
              імʼя та телефон не вказані
            </div>
          )}
        </div>
        <div className="doc-title">
          <div className="doc-title-kicker">Кошторис</div>
          <div className="doc-title-number">{number ? `№ ${number}` : 'без номера'}</div>
          <div className="doc-title-date">від {formatDateLong(estimate.date)}</div>
        </div>
      </header>

      <div className="doc-accent" aria-hidden="true" />

      <section className="doc-info">
        <div className="doc-info-block">
          <div className="doc-info-label">Замовник</div>
          <div className="doc-info-value">{customerName || '—'}</div>
          {customerPhone && <div className="doc-info-extra">{customerPhone}</div>}
        </div>
        <div className="doc-info-block">
          <div className="doc-info-label">Обʼєкт</div>
          <div className="doc-info-value">{address || '—'}</div>
        </div>
      </section>

      {totals.worksCount > 0 && (
        <section className="doc-section">
          <h2 className="doc-section-title">
            Роботи <span>{totals.worksCount}</span>
          </h2>
          <table className="doc-table doc-table-works">
            <thead>
              <tr>
                <th className="doc-c-index">№</th>
                <th className="doc-c-name">Назва робіт</th>
                <th className="doc-c-qty">
                  <span className="th-wide">Обсяг</span>
                  <span className="th-short">К-сть</span>
                </th>
                <th className="doc-c-unit">Од.</th>
                <th className="doc-c-price">
                  <span className="th-wide">Ціна за од., €</span>
                  <span className="th-short">Ціна, €</span>
                </th>
                <th className="doc-c-sum">Сума, €</th>
              </tr>
            </thead>
            <tbody>
              {totals.works.map(({ item, totalCents }, index) => (
                <tr key={item.id}>
                  <td className="doc-c-index">{index + 1}</td>
                  <td className="doc-c-name">{item.name.trim() || '—'}</td>
                  <td className="doc-c-qty">{formatQuantity(item.qty)}</td>
                  <td className="doc-c-unit">{item.unit}</td>
                  <td className="doc-c-price">{formatUnitPrice(item.price)}</td>
                  <td className="doc-c-sum">{formatAmount(totalCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {totals.materialsCount > 0 && (
        <section className="doc-section">
          <h2 className="doc-section-title">
            Матеріали <span>{totals.materialsCount}</span>
          </h2>
          <table className="doc-table doc-table-materials">
            <thead>
              <tr>
                <th className="doc-c-index">№</th>
                <th className="doc-c-name">Назва матеріалу</th>
                <th className="doc-c-qty">К-сть</th>
                <th className="doc-c-unit">Од.</th>
                <th className="doc-c-price">
                  <span className="th-wide">Ціна за од., €</span>
                  <span className="th-short">Ціна, €</span>
                </th>
                <th className="doc-c-sum">Сума, €</th>
              </tr>
            </thead>
            <tbody>
              {totals.materials.map(({ item, totalCents }, index) => (
                <tr key={item.id}>
                  <td className="doc-c-index">{index + 1}</td>
                  <td className="doc-c-name">{item.name.trim() || '—'}</td>
                  <td className="doc-c-qty">{formatQuantity(item.qty)}</td>
                  <td className="doc-c-unit">{item.unit}</td>
                  <td className="doc-c-price">{formatUnitPrice(item.price)}</td>
                  <td className="doc-c-sum">{formatAmount(totalCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {!hasAnyLines && (
        <div className="doc-empty">
          У кошторисі ще немає позицій. Поверніться до редагування й додайте роботи або
          матеріали.
        </div>
      )}

      <section className="doc-summary">
        <div className="doc-summary-box">
          <div className="doc-summary-row">
            <span>Разом за роботи</span>
            <span>{formatMoney(totals.worksTotalCents)}</span>
          </div>
          <div className="doc-summary-row">
            <span>Разом за матеріали</span>
            <span>{formatMoney(totals.materialsTotalCents)}</span>
          </div>
          <div className="doc-summary-grand">
            <span>Всього до сплати</span>
            <strong>{formatMoney(totals.totalCents)}</strong>
          </div>
        </div>
      </section>

      {notes && (
        <section className="doc-notes">
          <div className="doc-section-title doc-notes-title">Примітки</div>
          <p>{notes}</p>
        </section>
      )}

      <footer className="doc-signatures">
        <div className="doc-sign">
          <div className="doc-sign-label">Виконавець</div>
          <div className="doc-sign-line" />
          <div className="doc-sign-name">{contractorName || 'підпис'}</div>
        </div>
        <div className="doc-sign">
          <div className="doc-sign-label">Замовник</div>
          <div className="doc-sign-line" />
          <div className="doc-sign-name">{customerName || 'підпис'}</div>
        </div>
      </footer>
    </article>
  );
}
