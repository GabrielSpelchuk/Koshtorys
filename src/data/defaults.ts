import type { AppData, MaterialTemplate, WorkTemplate, WorkUnit } from '../types';

export const DEFAULT_NOTES = 'Кошторис дійсний протягом 14 днів.';

const SEED_WORKS: ReadonlyArray<readonly [name: string, price: string, unit: WorkUnit]> = [
  ['Шпаклювання стін', '5', 'м²'],
  ['Шпаклювання стель', '6', 'м²'],
  ['Ґрунтування стін', '2', 'м²'],
  ['Штукатурка стін', '12', 'м²'],
  ['Укладання плитки на стіни', '15', 'м²'],
  ['Укладання плитки на підлогу', '15', 'м²'],
  ['Укладання ламінату', '10', 'м²'],
  ['Укладання лінолеуму', '8', 'м²'],
  ['Фарбування стін', '4', 'м²'],
  ['Фарбування стель', '4', 'м²'],
  ['Монтаж натяжної стелі', '12', 'м²'],
  ['Демонтаж старих покриттів', '4', 'м²'],
  ['Монтаж плінтуса', '4', 'м.п.'],
  ['Висвердлювання отворів у стінах', '5', 'шт.'],
  ['Монтаж розетки або вимикача', '8', 'шт.'],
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
  const workTemplates: WorkTemplate[] = SEED_WORKS.map(([name, price, unit], index) => ({
    id: `seed-work-${index + 1}`,
    name,
    price,
    unit,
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
