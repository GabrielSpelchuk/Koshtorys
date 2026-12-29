import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SyncCard, type SyncPanelProps } from '../components/SyncCard';
import {
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconInfo,
  IconUpload,
  IconUser,
} from '../components/Icons';
import { todayISO } from '../lib/format';
import { normalizeAppData } from '../lib/storage';
import type { AppData, Settings } from '../types';

interface SettingsPageProps {
  data: AppData;
  sync: SyncPanelProps;
  onUpdateSettings: (patch: Partial<Settings>) => void;
  onImport: (data: AppData) => void;
}

export function SettingsPage({ data, sync, onUpdateSettings, onImport }: SettingsPageProps) {
  const { settings } = data;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<AppData | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `koshtorys-backup-${todayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setImportError(null);
    setNotice('Файл резервної копії завантажено.');
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setNotice(null);
      setImportError('Файл завеликий. Оберіть резервну копію застосунку «Кошторис» (JSON).');
      return;
    }

    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const normalized = normalizeAppData(parsed);
      if (!normalized) {
        setNotice(null);
        setImportError(
          'Це не схоже на резервну копію застосунку «Кошторис». Оберіть файл, який було завантажено кнопкою «Експортувати дані».',
        );
        return;
      }
      setImportError(null);
      setPendingImport(normalized);
    } catch {
      setNotice(null);
      setImportError('Не вдалося прочитати файл. Переконайтеся, що це резервна копія у форматі JSON.');
    }
  };

  return (
    <div className="container page">
      <section className="page-head">
        <span className="eyebrow">Налаштування</span>
        <h1>Профіль і дані</h1>
        <p>
          Заповніть дані виконавця один раз — вони автоматично зʼявляться в кожному кошторисі.
        </p>
      </section>

      <div className="settings-grid">
        <SyncCard {...sync} />

        <div className="settings-main">
          <section className="card settings-card">
            <div className="section-head section-head-simple">
              <div className="section-head-title">
                <span className="section-icon section-icon-navy">
                  <IconUser />
                </span>
                <div>
                  <h2>Виконавець</h2>
                  <p>Ці дані друкуються в шапці кошторису.</p>
                </div>
              </div>
            </div>

            <div className="form-stack">
              <div className="field">
                <label htmlFor="set-name">Імʼя або назва</label>
                <input
                  id="set-name"
                  className="input"
                  type="text"
                  value={settings.contractorName}
                  onChange={(event) => onUpdateSettings({ contractorName: event.target.value })}
                  placeholder="Наприклад, Іван Петренко або ФОП Петренко І. І."
                  autoComplete="name"
                  maxLength={120}
                />
              </div>
              <div className="form-grid form-grid-2">
                <div className="field">
                  <label htmlFor="set-phone">Телефон</label>
                  <input
                    id="set-phone"
                    className="input"
                    type="tel"
                    value={settings.contractorPhone}
                    onChange={(event) => onUpdateSettings({ contractorPhone: event.target.value })}
                    placeholder="+380 67 123 45 67"
                    autoComplete="tel"
                    maxLength={40}
                  />
                </div>
                <div className="field">
                  <label htmlFor="set-email">
                    Email <span className="label-optional">необовʼязково</span>
                  </label>
                  <input
                    id="set-email"
                    className="input"
                    type="email"
                    value={settings.contractorEmail}
                    onChange={(event) => onUpdateSettings({ contractorEmail: event.target.value })}
                    placeholder="name@example.com"
                    autoComplete="email"
                    maxLength={120}
                  />
                </div>
              </div>
            </div>
          </section>

          <section className="card settings-card">
            <div className="section-head section-head-simple">
              <div className="section-head-title">
                <span className="section-icon section-icon-amber">
                  <IconInfo />
                </span>
                <div>
                  <h2>Примітки за замовчуванням</h2>
                  <p>
                    Автоматично підставляються в нові кошториси. У вже створених кошторисах текст
                    не змінюється.
                  </p>
                </div>
              </div>
            </div>
            <label className="sr-only" htmlFor="set-notes">
              Примітки за замовчуванням
            </label>
            <textarea
              id="set-notes"
              className="input textarea"
              rows={3}
              value={settings.defaultNotes}
              onChange={(event) => onUpdateSettings({ defaultNotes: event.target.value })}
              placeholder="Наприклад: Кошторис дійсний протягом 14 днів."
              maxLength={1000}
            />
          </section>
        </div>

        <div className="settings-side">
          <section className="card settings-card backup-card">
            <div className="section-head section-head-simple">
              <div className="section-head-title">
                <span className="section-icon section-icon-teal">
                  <IconDownload />
                </span>
                <div>
                  <h2>Резервна копія</h2>
                  <p>Переносьте кошториси між телефоном і компʼютером.</p>
                </div>
              </div>
            </div>

            <div className="backup-actions">
              <button type="button" className="btn btn-secondary btn-block" onClick={handleExport}>
                <IconDownload /> Експортувати дані
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload /> Імпортувати дані
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(event) => {
                  void handleFileChange(event);
                }}
                tabIndex={-1}
                aria-hidden="true"
              />
            </div>

            {importError && (
              <div className="inline-alert inline-alert-error" role="alert">
                <IconAlertTriangle />
                <span>{importError}</span>
              </div>
            )}
            {!importError && notice && (
              <div className="inline-alert inline-alert-success" role="status">
                <IconCheck />
                <span>{notice}</span>
              </div>
            )}

            <p className="settings-note">
              Резервна копія — додатковий спосіб зберегти дані. Якщо ви увійшли в акаунт
              синхронізації, дані також зберігаються в хмарі. Імпорт замінює всі поточні дані на
              цьому пристрої (і синхронізує їх із хмарою, якщо синхронізацію ввімкнено).
            </p>
          </section>

          <section className="card settings-card install-card">
            <div className="section-head section-head-simple">
              <div className="section-head-title">
                <span className="section-icon section-icon-amber">
                  <IconInfo />
                </span>
                <div>
                  <h2>Як встановити на телефон</h2>
                  <p>Застосунок працює офлайн і відкривається з іконки, як звичайна програма.</p>
                </div>
              </div>
            </div>
            <ul className="install-list">
              <li>
                <strong>Android (Chrome):</strong> меню ⋮ → «Встановити застосунок» або «Додати на
                головний екран».
              </li>
              <li>
                <strong>iPhone (Safari):</strong> «Поділитися» → «На екран „Домівка“».
              </li>
            </ul>
          </section>

          <p className="settings-version">Кошторис · версія 1.0 · валюта €</p>
        </div>
      </div>

      {pendingImport && (
        <ConfirmDialog
          title="Імпортувати резервну копію?"
          message={
            <>
              Імпорт замінить усі поточні дані: кошториси, шаблони й налаштування. У файлі:
              кошторисів — <strong>{pendingImport.estimates.length}</strong>, шаблонів робіт —{' '}
              <strong>{pendingImport.workTemplates.length}</strong>, шаблонів матеріалів —{' '}
              <strong>{pendingImport.materialTemplates.length}</strong>. Цю дію не можна скасувати.
            </>
          }
          confirmLabel="Імпортувати"
          onCancel={() => setPendingImport(null)}
          onConfirm={() => {
            onImport(pendingImport);
            setPendingImport(null);
            setImportError(null);
            setNotice('Дані з резервної копії імпортовано.');
          }}
        />
      )}
    </div>
  );
}
