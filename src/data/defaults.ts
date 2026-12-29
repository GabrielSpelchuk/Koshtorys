import type { AppData, MaterialTemplate, WorkTemplate } from '../types';

export const DEFAULT_NOTES = 'Кошторис дійсний протягом 14 днів.';

const SEED_WORKS: ReadonlyArray<readonly [name: string, price: string]> = [
  ['Шпаклювання стін', '5'],
  ['Шпаклювання стель', '6'],
  ['Ґрунтування стін', '2'],
  ['Штукатурка стін', '12'],
  ['Укладання плитки на стіни', '15'],
  ['Укладання плитки на підлогу', '15'],
  ['Укладання ламінату', '10'],
  ['Укладання лінолеуму', '8'],
  ['Фарбування стін', '4'],
  ['Фарбування стель', '4'],
  ['Монтаж натяжної стелі', '12'],
  ['Демонтаж старих покриттів', '4'],
];

const SEED_MATERIALS: ReadonlyArray<MaterialTemplate> = [
  { id: 'seed-mat-1', name: 'Шпаклівка (мішок 25 кг)', price: '18,50', unit: 'міш.' },
  { id: 'seed-mat-2', name: 'Ґрунтівка (каністра 10 л)', price: '25', unit: 'шт.' },
  { id: 'seed-mat-3', name: 'Клей для плитки (мішок 25 кг)', price: '12', unit: 'міш.' },
  { id: 'seed-mat-4', name: 'Затирка для швів', price: '8', unit: 'кг' },
  { id: 'seed-mat-5', name: 'Плитка', price: '20', unit: 'м²' },
  { id: 'seed-mat-6', name: 'Ламінат', price: '18', unit: 'м²' },
  { id: 'seed-mat-7', name: 'Підкладка під ламінат', price: '3', unit: 'м²' },
  { id: 'seed-mat-8', name: 'Плінтус', price: '4', unit: 'м.п.' },
  { id: 'seed-mat-9', name: 'Фарба (10 л)', price: '35', unit: 'шт.' },
  { id: 'seed-mat-10', name: 'Гіпсокартон', price: '8', unit: 'шт.' },
];

export function createDefaultData(): AppData {
  // Ідентифікатори стартових шаблонів фіксовані: однакові на кожному пристрої,
  // щоб синхронізація не створювала дублікатів.
  const workTemplates: WorkTemplate[] = SEED_WORKS.map(([name, price], index) => ({
    id: `seed-work-${index + 1}`,
    name,
    price,
  }));

  const materialTemplates: MaterialTemplate[] = SEED_MATERIALS.map((template) => ({
    ...template,
  }));

  return {
    version: 1,
    settings: {
      contractorName: '',
      contractorPhone: '',
      contractorEmail: '',
      defaultNotes: DEFAULT_NOTES,
    },
    estimates: [],
    workTemplates,
    materialTemplates,
  };
}
