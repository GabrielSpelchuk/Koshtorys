import { createDefaultData, DEFAULT_NOTES } from '../data/defaults';
import {
  MATERIAL_UNITS,
  WORK_UNITS,
  type AppData,
  type Estimate,
  type MaterialItem,
  type MaterialTemplate,
  type MaterialUnit,
  type Settings,
  type WorkItem,
  type WorkTemplate,
  type WorkUnit,
} from '../types';
import { todayISO } from './format';
import { newId } from './id';

const STORAGE_KEY = 'koshtorys:data:v1';

type RawObject = Record<string, unknown>;

function isObject(value: unknown): value is RawObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return fallback;
}

function asId(value: unknown): string {
  return typeof value === 'string' && value.trim() ? value : newId();
}

function asUnit(value: unknown): MaterialUnit {
  return MATERIAL_UNITS.includes(value as MaterialUnit) ? (value as MaterialUnit) : 'шт.';
}

function asWorkUnit(value: unknown): WorkUnit {
  return WORK_UNITS.includes(value as WorkUnit) ? (value as WorkUnit) : 'м²';
}

function normalizeWork(raw: unknown): WorkItem | null {
  if (!isObject(raw)) return null;
  // Старі дані (до появи одиниць у роботах) зберігали обсяг у полі `area` у м².
  const qty = raw.qty !== undefined ? raw.qty : raw.area;
  return {
    id: asId(raw.id),
    name: asString(raw.name),
    price: asString(raw.price),
    qty: asString(qty),
    unit: asWorkUnit(raw.unit),
  };
}

function normalizeMaterial(raw: unknown): MaterialItem | null {
  if (!isObject(raw)) return null;
  return {
    id: asId(raw.id),
    name: asString(raw.name),
    price: asString(raw.price),
    qty: asString(raw.qty),
    unit: asUnit(raw.unit),
  };
}

export function normalizeWorkTemplate(raw: unknown): WorkTemplate | null {
  if (!isObject(raw)) return null;
  return {
    id: asId(raw.id),
    name: asString(raw.name),
    price: asString(raw.price),
    unit: asWorkUnit(raw.unit),
  };
}

export function normalizeMaterialTemplate(raw: unknown): MaterialTemplate | null {
  if (!isObject(raw)) return null;
  return {
    id: asId(raw.id),
    name: asString(raw.name),
    price: asString(raw.price),
    unit: asUnit(raw.unit),
  };
}

export function normalizeEstimate(raw: unknown): Estimate | null {
  if (!isObject(raw)) return null;
  const now = new Date().toISOString();
  return {
    id: asId(raw.id),
    number: asString(raw.number),
    date: asString(raw.date) || todayISO(),
    customerName: asString(raw.customerName),
    customerPhone: asString(raw.customerPhone),
    address: asString(raw.address),
    works: Array.isArray(raw.works)
      ? raw.works.map(normalizeWork).filter((item): item is WorkItem => item !== null)
      : [],
    materials: Array.isArray(raw.materials)
      ? raw.materials.map(normalizeMaterial).filter((item): item is MaterialItem => item !== null)
      : [],
    notes: asString(raw.notes),
    createdAt: asString(raw.createdAt) || now,
    updatedAt: asString(raw.updatedAt) || now,
  };
}

export function normalizeSettings(raw: unknown): Settings {
  const obj = isObject(raw) ? raw : {};
  return {
    contractorName: asString(obj.contractorName),
    contractorPhone: asString(obj.contractorPhone),
    contractorEmail: asString(obj.contractorEmail),
    defaultNotes: typeof obj.defaultNotes === 'string' ? obj.defaultNotes : DEFAULT_NOTES,
  };
}

/**
 * Перевіряє та приводить до поточної структури дані застосунку
 * (з localStorage або файлу резервної копії). Повертає null, якщо це не наш формат.
 */
export function normalizeAppData(raw: unknown): AppData | null {
  if (!isObject(raw)) return null;
  if (
    !Array.isArray(raw.estimates) ||
    !Array.isArray(raw.workTemplates) ||
    !Array.isArray(raw.materialTemplates)
  ) {
    return null;
  }

  return {
    version: 1,
    settings: normalizeSettings(raw.settings),
    estimates: raw.estimates
      .map(normalizeEstimate)
      .filter((item): item is Estimate => item !== null),
    workTemplates: raw.workTemplates
      .map(normalizeWorkTemplate)
      .filter((item): item is WorkTemplate => item !== null),
    materialTemplates: raw.materialTemplates
      .map(normalizeMaterialTemplate)
      .filter((item): item is MaterialTemplate => item !== null),
  };
}

export function loadAppData(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultData();
    const normalized = normalizeAppData(JSON.parse(raw));
    return normalized ?? createDefaultData();
  } catch {
    return createDefaultData();
  }
}

export function saveAppData(data: AppData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Наприклад, приватний режим або переповнене сховище — продовжуємо працювати в памʼяті.
  }
}
