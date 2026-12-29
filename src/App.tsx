import { useCallback, useEffect, useRef, useState } from 'react';
import {
  IconArrowLeft,
  IconBookOpen,
  IconFileText,
  IconPlus,
  IconSettings,
  LogoMark,
} from './components/Icons';
import type { SyncPanelProps } from './components/SyncCard';
import { isEstimateBlank, nextEstimateNumber } from './lib/calc';
import { todayISO } from './lib/format';
import { newId } from './lib/id';
import { loadAppData, saveAppData } from './lib/storage';
import {
  SyncError,
  fetchRemoteRows,
  getEffectiveConfig,
  isConfigFromEnv,
  loadSyncStore,
  mergeRemote,
  needsRefresh,
  pushRemoteRows,
  recordLocalChanges,
  refreshSession,
  saveSyncStore,
  serverHostOf,
  signInWithPassword,
  syncPhaseTitle,
  type RemoteRow,
  type SyncConfig,
  type SyncSession,
  type SyncStatus,
  type SyncStore,
} from './lib/sync';
import { DirectoryPage } from './pages/DirectoryPage';
import { EditorPage } from './pages/EditorPage';
import { EstimatesPage } from './pages/EstimatesPage';
import { PreviewPage } from './pages/PreviewPage';
import { SettingsPage } from './pages/SettingsPage';
import type {
  AppData,
  Estimate,
  MaterialTemplate,
  MaterialUnit,
  Settings,
  WorkTemplate,
  WorkUnit,
} from './types';

type MainSection = 'list' | 'directory' | 'settings';

type Route =
  | { name: 'list' }
  | { name: 'editor'; id: string }
  | { name: 'preview'; id: string }
  | { name: 'directory' }
  | { name: 'settings' };

function parseHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, '').replace(/\/+$/, '');
  const parts = clean.split('/').filter(Boolean);

  if (parts[0] === 'estimates' && parts[1]) {
    const id = decodeURIComponent(parts[1]);
    return parts[2] === 'preview' ? { name: 'preview', id } : { name: 'editor', id };
  }
  if (parts[0] === 'directory') return { name: 'directory' };
  if (parts[0] === 'settings') return { name: 'settings' };
  return { name: 'list' };
}

function navigate(path: string) {
  const nextHash = `#${path}`;
  if (window.location.hash === nextHash) {
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }
  window.location.hash = nextHash;
}

function initialSyncStatus(store: SyncStore): SyncStatus {
  if (!getEffectiveConfig(store) || !store.session) return { phase: 'disabled' };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { phase: 'offline' };
  return store.lastSyncAt ? { phase: 'synced' } : { phase: 'pending' };
}

function AppHeader({
  active,
  onCreate,
  sync,
}: {
  active: MainSection;
  onCreate: () => void;
  sync: SyncStatus | null;
}) {
  return (
    <header className="topbar no-print">
      <div className="container topbar-inner">
        <a className="brand" href="#/" aria-label="Кошторис — на головну">
          <LogoMark />
          <span className="brand-text">
            <strong>Кошторис</strong>
            <small>роботи та матеріали</small>
          </span>
        </a>

        <nav className="topnav" aria-label="Основні розділи">
          <a
            href="#/"
            className={active === 'list' ? 'active' : ''}
            aria-current={active === 'list' ? 'page' : undefined}
          >
            Кошториси
          </a>
          <a
            href="#/directory"
            className={active === 'directory' ? 'active' : ''}
            aria-current={active === 'directory' ? 'page' : undefined}
          >
            Довідник
          </a>
          <a
            href="#/settings"
            className={active === 'settings' ? 'active' : ''}
            aria-current={active === 'settings' ? 'page' : undefined}
          >
            Налаштування
          </a>
        </nav>

        <div className="topbar-actions">
          {sync && (
            <a
              className={`sync-chip sync-chip-${sync.phase}`}
              href="#/settings"
              title={`Синхронізація: ${syncPhaseTitle(sync.phase)}`}
              aria-label={`Синхронізація: ${syncPhaseTitle(sync.phase)}. Відкрити налаштування`}
            >
              <span className="sync-chip-dot" aria-hidden="true" />
              <span className="sync-chip-label">{syncPhaseTitle(sync.phase)}</span>
            </a>
          )}
          <button type="button" className="btn btn-primary btn-sm topbar-cta" onClick={onCreate}>
            <IconPlus />
            <span className="cta-long">Новий кошторис</span>
            <span className="cta-short">Новий</span>
          </button>
        </div>
      </div>
    </header>
  );
}

function BottomNav({ active }: { active: MainSection }) {
  return (
    <nav className="bottom-nav no-print" aria-label="Мобільна навігація">
      <a
        href="#/"
        className={active === 'list' ? 'active' : ''}
        aria-current={active === 'list' ? 'page' : undefined}
      >
        <IconFileText />
        <span>Кошториси</span>
      </a>
      <a
        href="#/directory"
        className={active === 'directory' ? 'active' : ''}
        aria-current={active === 'directory' ? 'page' : undefined}
      >
        <IconBookOpen />
        <span>Довідник</span>
      </a>
      <a
        href="#/settings"
        className={active === 'settings' ? 'active' : ''}
        aria-current={active === 'settings' ? 'page' : undefined}
      >
        <IconSettings />
        <span>Налаштування</span>
      </a>
    </nav>
  );
}

function NotFound({ onHome }: { onHome: () => void }) {
  return (
    <div className="not-found">
      <div className="card not-found-card">
        <span className="section-icon section-icon-amber">
          <IconFileText />
        </span>
        <h1>Кошторис не знайдено</h1>
        <p>Можливо, його видалено або посилання застаріле.</p>
        <button type="button" className="btn btn-primary" onClick={onHome}>
          <IconArrowLeft /> До списку кошторисів
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const [data, setDataState] = useState<AppData>(() => loadAppData());
  const dataRef = useRef(data);
  dataRef.current = data;
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));

  const [store, setStore] = useState<SyncStore>(() => loadSyncStore());
  const storeRef = useRef(store);
  storeRef.current = store;
  const [status, setStatus] = useState<SyncStatus>(() => initialSyncStatus(storeRef.current));

  // Лічильник локальних змін: якщо під час запиту до хмари щось змінилося,
  // результат синхронізації не застосовується, а синхронізація запускається повторно.
  const localVersionRef = useRef(0);
  const syncBusyRef = useRef(false);
  const syncQueuedRef = useRef(false);
  const syncTimerRef = useRef<number | null>(null);
  const runSyncRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    saveAppData(data);
  }, [data]);

  useEffect(() => {
    if (!window.location.hash) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}#/`,
      );
    }

    const handleHashChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo({ top: 0, behavior: 'auto' });
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (route.name === 'editor' || route.name === 'preview') {
      const estimate = data.estimates.find((item) => item.id === route.id);
      const number = estimate?.number.trim();
      const prefix = route.name === 'preview' ? 'Друк' : 'Редагування';
      document.title = number
        ? `${prefix} · Кошторис № ${number} — Кошторис`
        : `${prefix} — Кошторис`;
    } else if (route.name === 'directory') {
      document.title = 'Довідник — Кошторис';
    } else if (route.name === 'settings') {
      document.title = 'Налаштування — Кошторис';
    } else {
      document.title = 'Кошторис — розрахунок робіт і матеріалів';
    }
  }, [route, data.estimates]);

  const updateStore = useCallback((updater: (previous: SyncStore) => SyncStore) => {
    const previous = storeRef.current;
    const next = updater(previous);
    if (next === previous) return;
    storeRef.current = next;
    saveSyncStore(next);
    setStore(next);
  }, []);

  const scheduleSync = useCallback((delayMs: number) => {
    const currentStore = storeRef.current;
    if (!getEffectiveConfig(currentStore) || !currentStore.session) return;
    if (syncBusyRef.current) {
      syncQueuedRef.current = true;
      return;
    }
    if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(
      () => {
        syncTimerRef.current = null;
        void runSyncRef.current();
      },
      Math.max(0, delayMs),
    );
  }, []);

  /**
   * Єдина точка для локальних змін даних: зберігає стан, фіксує час зміни кожної
   * сутності для синхронізації й планує відправлення в хмару (з невеликою затримкою).
   */
  const commitLocal = useCallback(
    (updater: (previous: AppData) => AppData) => {
      const previous = dataRef.current;
      const next = updater(previous);
      if (next === previous) return;
      dataRef.current = next;
      localVersionRef.current += 1;
      setDataState(next);
      const now = new Date().toISOString();
      updateStore((previousStore) => {
        const nextMeta = recordLocalChanges(previousStore.meta, previous, next, now);
        return nextMeta === previousStore.meta ? previousStore : { ...previousStore, meta: nextMeta };
      });
      const currentStore = storeRef.current;
      if (getEffectiveConfig(currentStore) && currentStore.session) {
        setStatus((previousStatus) =>
          previousStatus.phase === 'syncing' ? previousStatus : { phase: 'pending' },
        );
        scheduleSync(700);
      }
    },
    [scheduleSync, updateStore],
  );

  const runSync = useCallback(async () => {
    const currentStore = storeRef.current;
    const config = getEffectiveConfig(currentStore);
    const initialSession = currentStore.session;
    if (!config || !initialSession) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setStatus({ phase: 'offline' });
      return;
    }
    if (syncBusyRef.current) {
      syncQueuedRef.current = true;
      return;
    }
    syncBusyRef.current = true;
    syncQueuedRef.current = false;
    const versionAtStart = localVersionRef.current;
    setStatus({ phase: 'syncing' });

    try {
      let session = initialSession;
      if (needsRefresh(session)) {
        session = await refreshSession(config, session);
        updateStore((previous) => (previous.session ? { ...previous, session } : previous));
      }

      let rows: RemoteRow[];
      try {
        rows = await fetchRemoteRows(config, session);
      } catch (error) {
        if (error instanceof SyncError && error.kind === 'auth') {
          // Токен міг бути відкликаний — пробуємо оновити сеанс один раз.
          session = await refreshSession(config, session);
          updateStore((previous) => (previous.session ? { ...previous, session } : previous));
          rows = await fetchRemoteRows(config, session);
        } else {
          throw error;
        }
      }

      if (storeRef.current.session?.userId !== initialSession.userId) return;
      if (localVersionRef.current !== versionAtStart) {
        // Користувач щось змінив, поки тривав запит: зливаємо заново зі свіжими даними.
        syncQueuedRef.current = true;
        return;
      }

      const result = mergeRemote(dataRef.current, storeRef.current.meta, rows);
      updateStore((previous) => ({ ...previous, meta: result.meta, session }));
      if (result.changed) {
        dataRef.current = result.data;
        setDataState(result.data);
      }
      if (result.push.length > 0) {
        await pushRemoteRows(config, session, result.push);
      }
      const syncedAt = new Date().toISOString();
      updateStore((previous) => ({ ...previous, lastSyncAt: syncedAt }));
      setStatus({ phase: 'synced' });
    } catch (error) {
      if (error instanceof SyncError) {
        if (error.kind === 'auth') {
          updateStore((previous) => ({ ...previous, session: null }));
          setStatus({ phase: 'error', message: error.message });
        } else if (error.kind === 'offline') {
          setStatus({ phase: 'offline' });
        } else {
          setStatus({ phase: 'error', message: error.message });
        }
      } else {
        setStatus({
          phase: 'error',
          message: 'Не вдалося синхронізувати дані. Перевірте інтернет і спробуйте ще раз.',
        });
      }
    } finally {
      syncBusyRef.current = false;
      if (syncQueuedRef.current) {
        syncQueuedRef.current = false;
        scheduleSync(0);
      }
    }
  }, [scheduleSync, updateStore]);

  runSyncRef.current = runSync;

  // Синхронізація при відкритті, поверненні до вкладки, появі інтернету та раз на 30 с.
  useEffect(() => {
    const handleOnline = () => {
      scheduleSync(0);
    };
    const handleOffline = () => {
      if (storeRef.current.session) {
        setStatus((previous) => (previous.phase === 'syncing' ? previous : { phase: 'offline' }));
      }
    };
    const handleVisible = () => {
      if (document.visibilityState === 'visible') scheduleSync(0);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisible);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') scheduleSync(0);
    }, 30000);

    scheduleSync(0);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisible);
      window.clearInterval(interval);
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [scheduleSync]);

  const handleConnectServer = useCallback(
    (config: SyncConfig) => {
      updateStore((previous) => ({ ...previous, config, session: null }));
      setStatus({ phase: 'disabled' });
    },
    [updateStore],
  );

  const handleResetServer = useCallback(() => {
    updateStore((previous) => ({ ...previous, config: null, session: null }));
    setStatus({ phase: 'disabled' });
  }, [updateStore]);

  const handleSignIn = useCallback(
    async (email: string, password: string): Promise<string | null> => {
      const config = getEffectiveConfig(storeRef.current);
      if (!config) return 'Спочатку підключіть сервер синхронізації.';
      try {
        const session: SyncSession = await signInWithPassword(config, email, password);
        updateStore((previous) => ({ ...previous, session }));
        setStatus({ phase: 'pending' });
        scheduleSync(0);
        return null;
      } catch (error) {
        if (error instanceof SyncError) return error.message;
        return 'Не вдалося увійти. Перевірте інтернет і спробуйте ще раз.';
      }
    },
    [scheduleSync, updateStore],
  );

  const handleSignOut = useCallback(() => {
    updateStore((previous) => ({ ...previous, session: null }));
    setStatus({ phase: 'disabled' });
  }, [updateStore]);

  const handleSyncNow = useCallback(() => {
    scheduleSync(0);
  }, [scheduleSync]);

  const updateEstimate = (id: string, updater: (estimate: Estimate) => Estimate) => {
    commitLocal((previous) => ({
      ...previous,
      estimates: previous.estimates.map((estimate) =>
        estimate.id === id
          ? { ...updater(estimate), updatedAt: new Date().toISOString() }
          : estimate,
      ),
    }));
  };

  const createEstimate = () => {
    const id = newId();
    commitLocal((previous) => {
      const now = new Date().toISOString();
      const estimate: Estimate = {
        id,
        number: nextEstimateNumber(previous.estimates),
        date: todayISO(),
        customerName: '',
        customerPhone: '',
        address: '',
        works: [],
        materials: [],
        notes: previous.settings.defaultNotes,
        createdAt: now,
        updatedAt: now,
      };
      return { ...previous, estimates: [estimate, ...previous.estimates] };
    });
    navigate(`/estimates/${id}/edit`);
  };

  const duplicateEstimate = (id: string) => {
    if (!data.estimates.some((estimate) => estimate.id === id)) return;
    const copyId = newId();
    commitLocal((previous) => {
      const source = previous.estimates.find((estimate) => estimate.id === id);
      if (!source) return previous;
      const now = new Date().toISOString();
      const copy: Estimate = {
        ...source,
        id: copyId,
        number: nextEstimateNumber(previous.estimates),
        date: todayISO(),
        works: source.works.map((work) => ({ ...work, id: newId() })),
        materials: source.materials.map((material) => ({ ...material, id: newId() })),
        createdAt: now,
        updatedAt: now,
      };
      return { ...previous, estimates: [copy, ...previous.estimates] };
    });
    navigate(`/estimates/${copyId}/edit`);
  };

  const deleteEstimate = (id: string) => {
    commitLocal((previous) => ({
      ...previous,
      estimates: previous.estimates.filter((estimate) => estimate.id !== id),
    }));
  };

  const cleanupBlankEstimate = (id: string) => {
    commitLocal((previous) => {
      const estimate = previous.estimates.find((item) => item.id === id);
      if (!estimate || !isEstimateBlank(estimate, previous.settings)) return previous;
      return {
        ...previous,
        estimates: previous.estimates.filter((item) => item.id !== id),
      };
    });
  };

  const addWorkTemplate = (name: string, price: string, unit: WorkUnit) => {
    commitLocal((previous) => ({
      ...previous,
      workTemplates: [{ id: newId(), name, price, unit }, ...previous.workTemplates],
    }));
  };

  const updateWorkTemplate = (
    id: string,
    patch: Partial<Pick<WorkTemplate, 'name' | 'price' | 'unit'>>,
  ) => {
    commitLocal((previous) => ({
      ...previous,
      workTemplates: previous.workTemplates.map((template) =>
        template.id === id ? { ...template, ...patch } : template,
      ),
    }));
  };

  const deleteWorkTemplate = (id: string) => {
    commitLocal((previous) => ({
      ...previous,
      workTemplates: previous.workTemplates.filter((template) => template.id !== id),
    }));
  };

  const addMaterialTemplate = (name: string, price: string, unit: MaterialUnit) => {
    commitLocal((previous) => ({
      ...previous,
      materialTemplates: [{ id: newId(), name, price, unit }, ...previous.materialTemplates],
    }));
  };

  const updateMaterialTemplate = (
    id: string,
    patch: Partial<Pick<MaterialTemplate, 'name' | 'price' | 'unit'>>,
  ) => {
    commitLocal((previous) => ({
      ...previous,
      materialTemplates: previous.materialTemplates.map((template) =>
        template.id === id ? { ...template, ...patch } : template,
      ),
    }));
  };

  const deleteMaterialTemplate = (id: string) => {
    commitLocal((previous) => ({
      ...previous,
      materialTemplates: previous.materialTemplates.filter((template) => template.id !== id),
    }));
  };

  const updateSettings = (patch: Partial<Settings>) => {
    commitLocal((previous) => ({
      ...previous,
      settings: { ...previous.settings, ...patch },
    }));
  };

  // Якщо користувач пішов з редактора чи перегляду (зокрема кнопкою «Назад» у браузері)
  // і кошторис так і залишився порожнім — прибираємо його з історії.
  const previousRouteRef = useRef<Route | null>(null);
  useEffect(() => {
    const previous = previousRouteRef.current;
    previousRouteRef.current = route;
    if (!previous || (previous.name !== 'editor' && previous.name !== 'preview')) return;
    const staysOnSameEstimate =
      (route.name === 'editor' || route.name === 'preview') && route.id === previous.id;
    if (!staysOnSameEstimate) cleanupBlankEstimate(previous.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);

  if (route.name === 'editor') {
    const estimate = data.estimates.find((item) => item.id === route.id);
    if (!estimate) return <NotFound onHome={() => navigate('/')} />;

    return (
      <EditorPage
        key={estimate.id}
        estimate={estimate}
        workTemplates={data.workTemplates}
        materialTemplates={data.materialTemplates}
        onUpdate={(updater) => updateEstimate(estimate.id, updater)}
        onBack={() => navigate('/')}
        onPreview={() => navigate(`/estimates/${estimate.id}/preview`)}
      />
    );
  }

  if (route.name === 'preview') {
    const estimate = data.estimates.find((item) => item.id === route.id);
    if (!estimate) return <NotFound onHome={() => navigate('/')} />;

    return (
      <PreviewPage
        estimate={estimate}
        settings={data.settings}
        onEdit={() => navigate(`/estimates/${estimate.id}/edit`)}
      />
    );
  }

  const active: MainSection =
    route.name === 'directory' ? 'directory' : route.name === 'settings' ? 'settings' : 'list';

  const effectiveConfig = getEffectiveConfig(store);
  const syncPanel: SyncPanelProps = {
    configured: effectiveConfig !== null,
    configFromEnv: isConfigFromEnv(store),
    serverHost: effectiveConfig ? serverHostOf(effectiveConfig.url) : '',
    connected: store.session !== null,
    email: store.session?.email ?? '',
    status,
    lastSyncAt: store.lastSyncAt,
    onConnectServer: handleConnectServer,
    onResetServer: handleResetServer,
    onSignIn: handleSignIn,
    onSignOut: handleSignOut,
    onSyncNow: handleSyncNow,
  };

  return (
    <div className="app-shell">
      <AppHeader
        active={active}
        onCreate={createEstimate}
        sync={store.session ? status : null}
      />
      <main className="main-content">
        {route.name === 'directory' && (
          <DirectoryPage
            works={data.workTemplates}
            materials={data.materialTemplates}
            onAddWork={addWorkTemplate}
            onUpdateWork={updateWorkTemplate}
            onDeleteWork={deleteWorkTemplate}
            onAddMaterial={addMaterialTemplate}
            onUpdateMaterial={updateMaterialTemplate}
            onDeleteMaterial={deleteMaterialTemplate}
          />
        )}
        {route.name === 'settings' && (
          <SettingsPage
            data={data}
            sync={syncPanel}
            onUpdateSettings={updateSettings}
            onImport={(imported) => commitLocal(() => imported)}
          />
        )}
        {route.name === 'list' && (
          <EstimatesPage
            estimates={data.estimates}
            onCreate={createEstimate}
            onOpen={(id) => navigate(`/estimates/${id}/edit`)}
            onPreview={(id) => navigate(`/estimates/${id}/preview`)}
            onDuplicate={duplicateEstimate}
            onDelete={deleteEstimate}
          />
        )}
      </main>
      <BottomNav active={active} />
    </div>
  );
}
