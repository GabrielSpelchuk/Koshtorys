import { EstimateDocument } from '../components/EstimateDocument';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconInfo,
  IconPrinter,
} from '../components/Icons';
import type { Estimate, Settings } from '../types';

interface PreviewPageProps {
  estimate: Estimate;
  settings: Settings;
  onEdit: () => void;
}

export function PreviewPage({ estimate, settings, onEdit }: PreviewPageProps) {
  const hasContractorInfo = Boolean(
    settings.contractorName.trim() || settings.contractorPhone.trim() || settings.contractorEmail.trim(),
  );

  return (
    <div className="preview-page">
      <header className="subbar no-print">
        <div className="container subbar-inner preview-subbar-inner">
          <button type="button" className="btn btn-ghost btn-sm preview-back" onClick={onEdit}>
            <IconArrowLeft /> <span>Редагувати</span>
          </button>
          <div className="preview-heading">
            <strong>
              <span className="preview-title-long">Попередній перегляд</span>
              <span className="preview-title-short">Перегляд</span>
            </strong>
            <span>Так документ виглядатиме на A4</span>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
            <IconPrinter /> Друк / PDF
          </button>
        </div>
      </header>

      <div className="container preview-container">
        <div className="preview-tips no-print">
          <div className="preview-hint">
            <IconInfo />
            <span>
              Щоб зберегти PDF, у вікні друку оберіть <strong>«Зберегти як PDF»</strong>. На
              телефоні це кнопка «Поділитися» → «Зберегти в файли».
            </span>
          </div>
          {!hasContractorInfo && (
            <div className="preview-warning">
              <IconAlertTriangle />
              <span>
                Не заповнено дані виконавця.{' '}
                <a href="#/settings">Додайте імʼя та телефон у налаштуваннях</a>, щоб вони
                зʼявилися в шапці документа.
              </span>
            </div>
          )}
        </div>

        <div className="preview-stage">
          <EstimateDocument estimate={estimate} settings={settings} />
        </div>
      </div>
    </div>
  );
}
