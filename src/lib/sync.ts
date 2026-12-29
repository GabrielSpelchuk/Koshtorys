import type { AppData, Estimate, MaterialTemplate, Settings, WorkTemplate } from '../types';
import {
  normalizeEstimate,
  normalizeMaterialTemplate,
  normalizeSettings,
  normalizeWorkTemplate,
} from './storage';

/** Позначка часу для шаблонів і налаштувань, які користувач ще не змінював. */
export const EPOCH_ISO = '1970-01-01T00:00:00.000Z';

const SYNC_STORAGE_KEY = 'koshtorys:sync:v1';
const TABLE = 'koshtorys_items';
const TOKEN_MARGIN_MS = 60_000;
const REQUEST_TIMEOUT_MS = 15_000;

export type EntityKind = 'settings' | 'work' | 'material' | 'estimate';

export interface EntityMeta {
  updatedAt: string;
  deleted: boolean;
}

/** Час останньої локальної зміни (або видалення) для кожної сутності на цьому пристрої. */
export type SyncMeta = Record<string, EntityMeta>;

export interface SyncConfig {
  url: string;
  anonKey: string;
}

export interface SyncSession {
  accessToken: string;
  refreshToken: string;
  /** Час завершення дії токена (мс з епохи). */
  expiresAt: number;
  userId: string;
  email: string;
}

export interface SyncStore {
  /** Сервер, введений користувачем у налаштуваннях (null — використовується сервер із .env або синхронізація не налаштована). */
  config: SyncConfig | null;
  session: SyncSession | null;
  meta: SyncMeta;
  lastSyncAt: string | null;
}

export type SyncPhase = 'disabled' | 'syncing' | 'synced' | 'pending' | 'offline' | 'error';

export interface SyncStatus {
  phase: SyncPhase;
  message?: string;
}

export type SyncErrorKind = 'offline' | 'auth' | 'server';

export class SyncError extends Error {
  kind: SyncErrorKind;

  constructor(kind: SyncErrorKind, message: string) {
    super(message);
    this.name = 'SyncError';
    this.kind = kind;
  }
}

export interface RemoteRow {
  kind: unknown;
  id: unknown;
  data: unknown;
  updated_at: unknown;
  deleted: unknown;
}

export interface PushRow {
  kind: EntityKind;
  id: string;
  data: unknown;
  updated_at: string;
  deleted: boolean;
}

export interface MergeResult {
  data: AppData;
  meta: SyncMeta;
  /** Чи змінилися локальні дані внаслідок отримання хмарних. */
  changed: boolean;
  /** Локальні записи, яких ще немає в хмарі або які новіші за хмарні. */
  push: PushRow[];
}

interface EntityRecord {
  key: string;
  kind: EntityKind;
  id: string;
  data: unknown;
  updatedAt: string;
  deleted: boolean;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeIso(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/** Детермінований JSON (ключі обʼєктів відсортовані) — для порівняння записів із різних пристроїв. */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys
    .filter((key) => obj[key] !== undefined)
    .map((key) => `${JSON.stringify(key)}:${stableStringify(obj[key])}`)
    .join(',')}}`;
}

/* ---------- Конфігурація сервера ---------- */

export function normalizeServerUrl(value: string): string | null {
  let input = value.trim();
  if (!input) return null;
  input = input.replace(/\/+$/, '');
  input = input.replace(/\/(rest|auth)\/v1$/i, '');
  input = input.replace(/\/+$/, '');
  try {
    const url = new URL(input);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.protocol === 'http:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
      return null;
    }
    if (!url.hostname) return null;
    return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
  } catch {
    return null;
  }
}

export function normalizeAnonKey(value: string): string {
  return value.trim();
}

export function serverHostOf(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.host}${parsed.pathname.replace(/\/+$/, '')}`;
  } catch {
    return url;
  }
}

const envUrl = normalizeServerUrl(import.meta.env.VITE_SUPABASE_URL ?? '');
const envKey = normalizeAnonKey(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '');
/** Сервер, вшитий у збірку через .env (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY). */
export const ENV_CONFIG: SyncConfig | null = envUrl && envKey ? { url: envUrl, anonKey: envKey } : null;

export function getEffectiveConfig(store: SyncStore): SyncConfig | null {
  return store.config ?? ENV_CONFIG;
}

export function isConfigFromEnv(store: SyncStore): boolean {
  return store.config === null && ENV_CONFIG !== null;
}

/* ---------- Локальне сховище стану синхронізації ---------- */

export function createEmptySyncStore(): SyncStore {
  return { config: null, session: null, meta: {}, lastSyncAt: null };
}

function sanitizeMeta(raw: unknown): SyncMeta {
  const out: SyncMeta = {};
  if (!isObject(raw)) return out;
  for (const [key, value] of Object.entries(raw)) {
    if (!isObject(value)) continue;
    const updatedAt = normalizeIso(value.updatedAt);
    if (!updatedAt) continue;
    out[key] = { updatedAt, deleted: value.deleted === true };
  }
  return out;
}

export function loadSyncStore(): SyncStore {
  try {
    const raw = window.localStorage.getItem(SYNC_STORAGE_KEY);
    if (!raw) return createEmptySyncStore();
    const parsed: unknown = JSON.parse(raw);
    if (!isObject(parsed)) return createEmptySyncStore();

    let config: SyncConfig | null = null;
    if (isObject(parsed.config)) {
      const url = normalizeServerUrl(typeof parsed.config.url === 'string' ? parsed.config.url : '');
      const anonKey =
        typeof parsed.config.anonKey === 'string' ? normalizeAnonKey(parsed.config.anonKey) : '';
      if (url && anonKey) config = { url, anonKey };
    }

    let session: SyncSession | null = null;
    if (isObject(parsed.session)) {
      const s = parsed.session;
      if (
        typeof s.accessToken === 'string' &&
        typeof s.refreshToken === 'string' &&
        typeof s.userId === 'string' &&
        typeof s.expiresAt === 'number' &&
        Number.isFinite(s.expiresAt)
      ) {
        session = {
          accessToken: s.accessToken,
          refreshToken: s.refreshToken,
          expiresAt: s.expiresAt,
          userId: s.userId,
          email: typeof s.email === 'string' ? s.email : '',
        };
      }
    }

    // Сеанс без налаштованого сервера (і без сервера з .env) не має сенсу.
    if (session && !config && !ENV_CONFIG) session = null;

    return {
      config,
      session,
      meta: sanitizeMeta(parsed.meta),
      lastSyncAt: normalizeIso(parsed.lastSyncAt),
    };
  } catch {
    return createEmptySyncStore();
  }
}

export function saveSyncStore(store: SyncStore): void {
  try {
    window.localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Приватний режим або переповнене сховище — синхронізація працюватиме до перезавантаження.
  }
}

/* ---------- Сутності: AppData ↔ записи синхронізації ---------- */

function entityKey(kind: EntityKind, id: string): string {
  return kind === 'settings' ? 'settings' : `${kind}:${id}`;
}

function splitKey(key: string): { kind: EntityKind; id: string } | null {
  if (key === 'settings') return { kind: 'settings', id: 'settings' };
  const index = key.indexOf(':');
  if (index < 0) return null;
  const kind = key.slice(0, index);
  const id = key.slice(index + 1);
  if (!id) return null;
  if (kind !== 'work' && kind !== 'material' && kind !== 'estimate') return null;
  return { kind, id };
}

function collectRawEntities(data: AppData): Map<string, unknown> {
  const map = new Map<string, unknown>();
  map.set('settings', data.settings);
  for (const work of data.workTemplates) map.set(entityKey('work', work.id), work);
  for (const material of data.materialTemplates) map.set(entityKey('material', material.id), material);
  for (const estimate of data.estimates) map.set(entityKey('estimate', estimate.id), estimate);
  return map;
}

/**
 * Порівнює два стани даних і повертає оновлену карту часів змін:
 * змінені/додані сутності отримують час `nowIso`, видалені — позначку deleted.
 */
export function recordLocalChanges(
  meta: SyncMeta,
  previous: AppData,
  next: AppData,
  nowIso: string,
): SyncMeta {
  const prev = collectRawEntities(previous);
  const nxt = collectRawEntities(next);
  let changed = false;
  const out: SyncMeta = { ...meta };

  for (const [key, value] of nxt) {
    const before = prev.get(key);
    if (before === undefined || stableStringify(before) !== stableStringify(value)) {
      out[key] = { updatedAt: nowIso, deleted: false };
      changed = true;
    }
  }
  for (const key of prev.keys()) {
    if (!nxt.has(key)) {
      out[key] = { updatedAt: nowIso, deleted: true };
      changed = true;
    }
  }
  return changed ? out : meta;
}

function collectLocalRecords(data: AppData, meta: SyncMeta): Map<string, EntityRecord> {
  const map = new Map<string, EntityRecord>();
  const metaTime = (key: string, fallback: string): string => meta[key]?.updatedAt ?? fallback;

  map.set('settings', {
    key: 'settings',
    kind: 'settings',
    id: 'settings',
    data: data.settings,
    updatedAt: metaTime('settings', EPOCH_ISO),
    deleted: false,
  });

  for (const template of data.workTemplates) {
    const key = entityKey('work', template.id);
    map.set(key, {
      key,
      kind: 'work',
      id: template.id,
      data: template,
      updatedAt: metaTime(key, EPOCH_ISO),
      deleted: false,
    });
  }

  for (const template of data.materialTemplates) {
    const key = entityKey('material', template.id);
    map.set(key, {
      key,
      kind: 'material',
      id: template.id,
      data: template,
      updatedAt: metaTime(key, EPOCH_ISO),
      deleted: false,
    });
  }

  for (const estimate of data.estimates) {
    const key = entityKey('estimate', estimate.id);
    map.set(key, {
      key,
      kind: 'estimate',
      id: estimate.id,
      data: estimate,
      updatedAt: metaTime(key, normalizeIso(estimate.updatedAt) ?? EPOCH_ISO),
      deleted: false,
    });
  }

  // Надгробки (tombstones) для записів, видалених на цьому пристрої.
  for (const [key, entry] of Object.entries(meta)) {
    if (!entry.deleted || map.has(key)) continue;
    const parsed = splitKey(key);
    if (!parsed || parsed.kind === 'settings') continue;
    map.set(key, {
      key,
      kind: parsed.kind,
      id: parsed.id,
      data: null,
      updatedAt: entry.updatedAt,
      deleted: true,
    });
  }

  return map;
}

function collectRemoteRecords(rows: RemoteRow[]): Map<string, EntityRecord> {
  const map = new Map<string, EntityRecord>();
  for (const row of rows) {
    const kind = row.kind;
    if (kind !== 'settings' && kind !== 'work' && kind !== 'material' && kind !== 'estimate') {
      continue;
    }
    const id = kind === 'settings' ? 'settings' : typeof row.id === 'string' ? row.id : '';
    if (!id) continue;
    const deleted = row.deleted === true;
    if (kind === 'settings' && deleted) continue;
    const key = entityKey(kind, id);
    map.set(key, {
      key,
      kind,
      id,
      data: deleted ? null : row.data,
      updatedAt: normalizeIso(row.updated_at) ?? EPOCH_ISO,
      deleted,
    });
  }
  return map;
}

/**
 * Правила перемоги для одного запису: новіший час; при однаковому часі
 * видалення перемагає редагування; далі — детерміноване порівняння вмісту.
 * Повертає 1, якщо перемагає a, -1 — якщо b, 0 — записи ідентичні.
 */
function compareRecords(a: EntityRecord, b: EntityRecord): number {
  const ta = Date.parse(a.updatedAt);
  const tb = Date.parse(b.updatedAt);
  if (ta !== tb) return ta > tb ? 1 : -1;
  if (a.deleted !== b.deleted) return a.deleted ? 1 : -1;
  if (a.deleted) return 0;
  const ja = stableStringify(a.data ?? null);
  const jb = stableStringify(b.data ?? null);
  if (ja === jb) return 0;
  return ja > jb ? 1 : -1;
}

function normalizeRemoteEntity(
  kind: EntityKind,
  id: string,
  raw: unknown,
): WorkTemplate | MaterialTemplate | Estimate | null {
  if (!isObject(raw)) return null;
  if (kind === 'work') return normalizeWorkTemplate({ ...raw, id });
  if (kind === 'material') return normalizeMaterialTemplate({ ...raw, id });
  if (kind === 'estimate') return normalizeEstimate({ ...raw, id });
  return null;
}

function toPushRow(record: EntityRecord): PushRow {
  return {
    kind: record.kind,
    id: record.id,
    data: record.deleted ? null : record.data,
    updated_at: record.updatedAt,
    deleted: record.deleted,
  };
}

/**
 * Зливає локальний стан із хмарними записами без втрати даних:
 * для кожної сутності перемагає новіша версія (за часом останньої зміни),
 * видалення також поширюються між пристроями. Чиста функція без мережі.
 */
export function mergeRemote(data: AppData, meta: SyncMeta, rows: RemoteRow[]): MergeResult {
  const localRecords = collectLocalRecords(data, meta);
  const remoteRecords = collectRemoteRecords(rows);
  const nextMeta: SyncMeta = { ...meta };
  const push: PushRow[] = [];

  const removedKeys = new Set<string>();
  let remoteSettings: Settings | null = null;
  const remoteWorks = new Map<string, { entity: WorkTemplate; updatedAt: string }>();
  const remoteMaterials = new Map<string, { entity: MaterialTemplate; updatedAt: string }>();
  const remoteEstimates = new Map<string, { entity: Estimate; updatedAt: string }>();

  for (const [key, remote] of remoteRecords) {
    const local = localRecords.get(key);
    if (local && compareRecords(local, remote) >= 0) continue;

    // Перемагає хмарний запис.
    nextMeta[key] = { updatedAt: remote.updatedAt, deleted: remote.deleted };
    if (remote.deleted) {
      if (remote.kind !== 'settings') removedKeys.add(key);
      continue;
    }
    if (remote.kind === 'settings') {
      remoteSettings = normalizeSettings(remote.data);
      continue;
    }
    const normalized = normalizeRemoteEntity(remote.kind, remote.id, remote.data);
    if (!normalized) {
      // Пошкоджений запис у хмарі: вважаємо його видаленим, щоб не зламати застосунок.
      nextMeta[key] = { updatedAt: remote.updatedAt, deleted: true };
      removedKeys.add(key);
      continue;
    }
    if (remote.kind === 'work') {
      remoteWorks.set(remote.id, { entity: normalized as WorkTemplate, updatedAt: remote.updatedAt });
    } else if (remote.kind === 'material') {
      remoteMaterials.set(remote.id, {
        entity: normalized as MaterialTemplate,
        updatedAt: remote.updatedAt,
      });
    } else {
      remoteEstimates.set(remote.id, { entity: normalized as Estimate, updatedAt: remote.updatedAt });
    }
  }

  for (const [key, local] of localRecords) {
    const remote = remoteRecords.get(key);
    if (remote) {
      const cmp = compareRecords(local, remote);
      if (cmp > 0) {
        push.push(toPushRow(local));
        if (!local.deleted) nextMeta[key] = { updatedAt: local.updatedAt, deleted: false };
      } else if (cmp === 0) {
        // Однакові записи: зберігаємо час хмари, щоб наступні синхронізації не надсилали їх повторно.
        nextMeta[key] = { updatedAt: remote.updatedAt, deleted: remote.deleted };
      }
      continue;
    }
    // Запису немає в хмарі.
    if (!local.deleted && local.updatedAt === EPOCH_ISO) {
      // Незаймані шаблони/налаштування за замовчуванням не завантажуємо в хмару:
      // на кожному пристрої вони однакові, а в хмарі мають зʼявлятися лише змінені.
      continue;
    }
    push.push(toPushRow(local));
    if (!local.deleted) nextMeta[key] = { updatedAt: local.updatedAt, deleted: false };
  }

  const mergeList = <T extends { id: string }>(
    localItems: T[],
    removedPrefix: string,
    remoteItems: Map<string, { entity: T; updatedAt: string }>,
  ): T[] => {
    const result: T[] = [];
    for (const item of localItems) {
      const key = `${removedPrefix}:${item.id}`;
      if (removedKeys.has(key)) continue;
      const remote = remoteItems.get(item.id);
      result.push(remote ? remote.entity : item);
    }
    const additions: { entity: T; updatedAt: string }[] = [];
    for (const entry of remoteItems.values()) {
      if (!localItems.some((item) => item.id === entry.entity.id)) additions.push(entry);
    }
    additions.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    return [...additions.map((entry) => entry.entity), ...result];
  };

  const merged: AppData = {
    version: 1,
    settings: remoteSettings ?? data.settings,
    workTemplates: mergeList(data.workTemplates, 'work', remoteWorks),
    materialTemplates: mergeList(data.materialTemplates, 'material', remoteMaterials),
    estimates: mergeList(data.estimates, 'estimate', remoteEstimates),
  };

  const changed = stableStringify(merged) !== stableStringify(data);
  return { data: changed ? merged : data, meta: nextMeta, changed, push };
}

/* ---------- Мережа: Supabase Auth + PostgREST ---------- */

function authHeaders(anonKey: string): Record<string, string> {
  return { apikey: anonKey, 'Content-Type': 'application/json' };
}

async function httpFetch(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' });
  } catch {
    throw new SyncError('offline', 'Немає зв’язку із сервером. Перевірте інтернет.');
  } finally {
    clearTimeout(timer);
  }
}

async function readJsonObject(res: Response): Promise<Record<string, unknown> | null> {
  try {
    const parsed: unknown = await res.json();
    return isObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function authErrorMessage(payload: Record<string, unknown> | null, status: number): string {
  const code = String(payload?.code ?? payload?.error_code ?? payload?.error ?? '').toLowerCase();
  const raw = String(payload?.error_description ?? payload?.msg ?? payload?.message ?? '');
  const text = `${code} ${raw}`.toLowerCase();
  if (text.includes('invalid login credentials') || code === 'invalid_credentials') {
    return 'Невірний email або пароль.';
  }
  if (text.includes('email not confirmed') || code === 'email_not_confirmed') {
    return 'Email ще не підтверджено. У Supabase відкрийте Authentication → Users і підтвердьте користувача.';
  }
  if (text.includes('rate limit') || status === 429) {
    return 'Забагато спроб входу. Спробуйте за хвилину.';
  }
  if (status === 404) {
    return 'Сервер не знайдено. Перевірте адресу проєкту (Project URL).';
  }
  return `Не вдалося увійти (HTTP ${status}). Перевірте email, пароль і налаштування сервера.`;
}

function sessionFromPayload(
  payload: Record<string, unknown> | null,
  previous?: SyncSession,
  fallbackEmail = '',
): SyncSession {
  const accessToken = typeof payload?.access_token === 'string' ? payload.access_token : '';
  const refreshToken =
    typeof payload?.refresh_token === 'string' ? payload.refresh_token : (previous?.refreshToken ?? '');
  const user = isObject(payload?.user) ? payload.user : null;
  const userId = typeof user?.id === 'string' ? user.id : (previous?.userId ?? '');
  const email =
    typeof user?.email === 'string' ? user.email : fallbackEmail || previous?.email || '';
  if (!accessToken || !refreshToken || !userId) {
    throw new SyncError('server', 'Сервер повернув неочікувану відповідь. Перевірте адресу проєкту.');
  }
  const expiresIn = typeof payload?.expires_in === 'number' ? payload.expires_in : 3600;
  const expiresAt =
    typeof payload?.expires_at === 'number'
      ? payload.expires_at * 1000
      : Date.now() + expiresIn * 1000;
  return { accessToken, refreshToken, expiresAt, userId, email };
}

export function needsRefresh(session: SyncSession): boolean {
  return session.expiresAt - TOKEN_MARGIN_MS <= Date.now();
}

export async function signInWithPassword(
  config: SyncConfig,
  email: string,
  password: string,
): Promise<SyncSession> {
  const res = await httpFetch(`${config.url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: authHeaders(config.anonKey),
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const payload = await readJsonObject(res);
  if (!res.ok) {
    throw new SyncError('auth', authErrorMessage(payload, res.status));
  }
  return sessionFromPayload(payload, undefined, email.trim());
}

export async function refreshSession(config: SyncConfig, session: SyncSession): Promise<SyncSession> {
  const res = await httpFetch(`${config.url}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: authHeaders(config.anonKey),
    body: JSON.stringify({ refresh_token: session.refreshToken }),
  });
  if (!res.ok) {
    if (res.status === 400 || res.status === 401 || res.status === 422) {
      throw new SyncError('auth', 'Сеанс завершився. Увійдіть ще раз.');
    }
    throw new SyncError('server', `Не вдалося оновити сеанс (HTTP ${res.status}).`);
  }
  const payload = await readJsonObject(res);
  return sessionFromPayload(payload, session);
}

function tableMissingMessage(): string {
  return 'У хмарі немає таблиці для синхронізації. Виконайте SQL-скрипт із файлу supabase/schema.sql у Supabase (SQL Editor).';
}

export async function fetchRemoteRows(
  config: SyncConfig,
  session: SyncSession,
): Promise<RemoteRow[]> {
  const res = await httpFetch(
    `${config.url}/rest/v1/${TABLE}?select=kind,id,data,updated_at,deleted&order=updated_at.asc`,
    {
      method: 'GET',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${session.accessToken}`,
        Accept: 'application/json',
      },
    },
  );
  if (res.status === 401) throw new SyncError('auth', 'Сеанс завершився. Увійдіть ще раз.');
  if (!res.ok) {
    const payload = await readJsonObject(res);
    const code = String(payload?.code ?? '');
    if (res.status === 404 || code === 'PGRST205' || code === '42P01') {
      throw new SyncError('server', tableMissingMessage());
    }
    throw new SyncError('server', `Не вдалося отримати дані з хмари (HTTP ${res.status}).`);
  }
  const data: unknown = await res.json().catch(() => null);
  return Array.isArray(data) ? (data as RemoteRow[]) : [];
}

export async function pushRemoteRows(
  config: SyncConfig,
  session: SyncSession,
  rows: PushRow[],
): Promise<void> {
  if (rows.length === 0) return;
  const body = rows.map((row) => ({
    user_id: session.userId,
    kind: row.kind,
    id: row.id,
    data: row.data,
    updated_at: row.updated_at,
    deleted: row.deleted,
  }));
  const res = await httpFetch(`${config.url}/rest/v1/${TABLE}?on_conflict=user_id,kind,id`, {
    method: 'POST',
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${session.accessToken}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(body),
  });
  if (res.status === 401) throw new SyncError('auth', 'Сеанс завершився. Увійдіть ще раз.');
  if (!res.ok) {
    const payload = await readJsonObject(res);
    const code = String(payload?.code ?? '');
    if (res.status === 404 || code === 'PGRST205' || code === '42P01') {
      throw new SyncError('server', tableMissingMessage());
    }
    throw new SyncError('server', `Не вдалося зберегти зміни в хмарі (HTTP ${res.status}).`);
  }
}

export function syncPhaseTitle(phase: SyncPhase): string {
  switch (phase) {
    case 'syncing':
      return 'Синхронізація…';
    case 'synced':
      return 'Синхронізовано';
    case 'pending':
      return 'Є нові зміни';
    case 'offline':
      return 'Немає зв’язку';
    case 'error':
      return 'Помилка синхронізації';
    default:
      return 'Синхронізацію вимкнено';
  }
}
