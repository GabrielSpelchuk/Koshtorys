import { useState, type FormEvent } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconCloud,
  IconLogOut,
  IconRefresh,
} from './Icons';
import { formatDateTime } from '../lib/format';
import {
  normalizeAnonKey,
  normalizeServerUrl,
  syncPhaseTitle,
  type SyncConfig,
  type SyncStatus,
} from '../lib/sync';

export interface SyncPanelProps {
  configured: boolean;
  configFromEnv: boolean;
  serverHost: string;
  connected: boolean;
  email: string;
  status: SyncStatus;
  lastSyncAt: string | null;
  onConnectServer: (config: SyncConfig) => void;
  onResetServer: () => void;
  onSignIn: (email: string, password: string) => Promise<string | null>;
  onSignOut: () => void;
  onSyncNow: () => void;
}

export function SyncCard({
  configured,
  configFromEnv,
  serverHost,
  connected,
  email,
  status,
  lastSyncAt,
  onConnectServer,
  onResetServer,
  onSignIn,
  onSignOut,
  onSyncNow,
}: SyncPanelProps) {
  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleConnect = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedUrl = normalizeServerUrl(url);
    if (!normalizedUrl) {
      setFormError(
        'Вкажіть адресу проєкту Supabase, наприклад https://abcdefgh.supabase.co (без зайвих шляхів).',
      );
      return;
    }
    const key = normalizeAnonKey(anonKey);
    if (key.length < 20 || /\s/.test(key)) {
      setFormError('Вставте публічний ключ anon key із Supabase (Project Settings → API).');
      return;
    }
    setFormError(null);
    onConnectServer({ url: normalizedUrl, anonKey: key });
  };

  const handleSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedEmail = emailInput.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setFormError('Вкажіть email, із яким створено користувача в Supabase.');
      return;
    }
    if (!password) {
      setFormError('Введіть пароль.');
      return;
    }
    setFormError(null);
    setBusy(true);
    const error = await onSignIn(trimmedEmail, password);
    setBusy(false);
    if (error) {
      setFormError(error);
    } else {
      setPassword('');
    }
  };

  const statusDetails = (() => {
    switch (status.phase) {
      case 'syncing':
        return 'Оновлюємо дані з хмарою…';
      case 'synced':
        return lastSyncAt ? `Оновлено ${formatDateTime(lastSyncAt)}` : 'Дані синхронізовано.';
      case 'pending':
        return 'Зміни буде надіслано на сервер за мить.';
      case 'offline':
        return 'Зміни збережено на цьому пристрої. Щойно зʼявиться інтернет, усе синхронізується автоматично.';
      default:
        return status.message ?? 'Спробуйте синхронізувати ще раз.';
    }
  })();

  const loginError = formError ?? (status.phase === 'error' ? (status.message ?? null) : null);

  return (
    <section className="card settings-card sync-card" id="sync">
      <div className="section-head section-head-simple">
        <div className="section-head-title">
          <span className="section-icon section-icon-teal">
            <IconCloud />
          </span>
          <div>
            <h2>Синхронізація між пристроями</h2>
            <p>
              Кошториси зберігаються в хмарі й автоматично зʼявляються на телефоні та компʼютері.
            </p>
          </div>
        </div>
      </div>

      {!configured && (
        <>
          <form className="sync-form" onSubmit={handleConnect} noValidate>
            <div className="field">
              <label htmlFor="sync-url">Адреса проєкту Supabase (Project URL)</label>
              <input
                id="sync-url"
                className="input"
                type="url"
                inputMode="url"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://abcdefgh.supabase.co"
              />
            </div>
            <div className="field">
              <label htmlFor="sync-key">Публічний ключ (anon key)</label>
              <input
                id="sync-key"
                className="input"
                type="text"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={anonKey}
                onChange={(event) => setAnonKey(event.target.value)}
                placeholder="eyJhbGciOi… або sb_publishable_…"
              />
            </div>
            {formError && (
              <div className="inline-alert inline-alert-error" role="alert">
                <IconAlertTriangle />
                <span>{formError}</span>
              </div>
            )}
            <button type="submit" className="btn btn-primary">
              Підключити сервер
            </button>
          </form>

          <details className="sync-help">
            <summary>Як підключити синхронізацію (один раз)</summary>
            <ol>
              <li>
                Створіть безкоштовний проєкт на <strong>supabase.com</strong>.
              </li>
              <li>
                У Supabase відкрийте <strong>SQL Editor</strong> і виконайте скрипт із файлу{' '}
                <code>supabase/schema.sql</code> (лежить поруч із застосунком, описаний у README).
              </li>
              <li>
                У <strong>Authentication → Users</strong> створіть користувача (email і пароль) з
                позначкою «Auto Confirm User» — це буде акаунт для синхронізації.
              </li>
              <li>
                У <strong>Project Settings → API</strong> скопіюйте Project URL і anon key та
                вставте їх у поля вище.
              </li>
              <li>
                Увійдіть цим email і паролем на телефоні й на компʼютері — і все.
              </li>
            </ol>
          </details>
        </>
      )}

      {configured && !connected && (
        <>
          <p className="sync-server-line">
            Сервер: <strong>{serverHost}</strong>
            {!configFromEnv && (
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setFormError(null);
                  onResetServer();
                }}
              >
                Змінити сервер
              </button>
            )}
          </p>
          <form className="sync-form" onSubmit={(event) => void handleSignIn(event)} noValidate>
            <div className="form-grid form-grid-2">
              <div className="field">
                <label htmlFor="sync-email">Email</label>
                <input
                  id="sync-email"
                  className="input"
                  type="email"
                  inputMode="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={emailInput}
                  onChange={(event) => setEmailInput(event.target.value)}
                  placeholder="tato@example.com"
                  maxLength={160}
                />
              </div>
              <div className="field">
                <label htmlFor="sync-password">Пароль</label>
                <input
                  id="sync-password"
                  className="input"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  maxLength={200}
                />
              </div>
            </div>
            {loginError && (
              <div className="inline-alert inline-alert-error" role="alert">
                <IconAlertTriangle />
                <span>{loginError}</span>
              </div>
            )}
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Входимо…' : 'Увійти'}
            </button>
          </form>
          <p className="settings-note">
            Увійдіть тим самим акаунтом на телефоні й компʼютері — кошториси синхронізуватимуться
            автоматично. Дані, вже створені на цьому пристрої, обʼєднаються з хмарними.
          </p>
        </>
      )}

      {configured && connected && (
        <>
          <div className={`sync-status sync-status-${status.phase}`} role="status">
            <span className="sync-status-icon">
              {status.phase === 'error' ? (
                <IconAlertTriangle />
              ) : status.phase === 'synced' ? (
                <IconCheck />
              ) : status.phase === 'syncing' ? (
                <IconRefresh className="sync-spin" />
              ) : (
                <IconCloud />
              )}
            </span>
            <div className="sync-status-text">
              <strong>{syncPhaseTitle(status.phase)}</strong>
              <span>{statusDetails}</span>
            </div>
          </div>

          <div className="sync-account">
            <span>Акаунт:</span>
            <strong>{email || '—'}</strong>
          </div>

          <div className="sync-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onSyncNow}
              disabled={status.phase === 'syncing'}
            >
              <IconRefresh /> Синхронізувати зараз
            </button>
            <button type="button" className="btn btn-ghost" onClick={onSignOut}>
              <IconLogOut /> Вийти
            </button>
          </div>

          <p className="settings-note">
            Зміни зберігаються на пристрої навіть без інтернету й синхронізуються автоматично, коли
            зʼявляється звʼязок. Після виходу дані залишаються на цьому пристрої.
          </p>
        </>
      )}
    </section>
  );
}
