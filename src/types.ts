/** Одиниці вимірювання робіт: площа, погонні метри, штуки, точки, комплекти, години. */
export const WORK_UNITS = ['м²', 'м.п.', 'шт.', 'точк.', 'компл.', 'год'] as const;
export type WorkUnit = (typeof WORK_UNITS)[number];

export const MATERIAL_UNITS = ['м²', 'шт.', 'міш.', 'кг', 'л', 'м.п.'] as const;
export type MaterialUnit = (typeof MATERIAL_UNITS)[number];

export interface WorkItem {
  id: string;
  name: string;
  /** Ціна за одиницю роботи в євро, як рядок, щоб зберігати те, що ввів користувач. */
  price: string;
  /** Обсяг робіт в одиницях `unit` (площа, метри, штуки тощо). */
  qty: string;
  /** Одиниця вимірювання роботи. */
  unit: WorkUnit;
}

export interface MaterialItem {
  id: string;
  name: string;
  /** Ціна за одиницю матеріалу в євро. */
  price: string;
  /** Кількість одиниць матеріалу. */
  qty: string;
  unit: MaterialUnit;
}

export interface WorkTemplate {
  id: string;
  name: string;
  price: string;
  unit: WorkUnit;
}

export interface MaterialTemplate {
  id: string;
  name: string;
  price: string;
  unit: MaterialUnit;
}

export interface Estimate {
  id: string;
  number: string;
  /** Дата кошторису у форматі YYYY-MM-DD. */
  date: string;
  customerName: string;
  customerPhone: string;
  address: string;
  works: WorkItem[];
  materials: MaterialItem[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  contractorName: string;
  contractorPhone: string;
  contractorEmail: string;
  defaultNotes: string;
}

export interface AppData {
  version: 1;
  settings: Settings;
  estimates: Estimate[];
  workTemplates: WorkTemplate[];
  materialTemplates: MaterialTemplate[];
}
