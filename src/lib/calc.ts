import type { Estimate, MaterialItem, Settings, WorkItem } from '../types';

interface DecimalFraction {
  int: bigint;
  scale: number;
}

const MAX_INPUT_INT_DIGITS = 9;

/**
 * Розбирає додатне десяткове число з рядка (кому або крапку) у точний дріб.
 * Потрібно, щоб множення ціни на кількість не залежало від помилок float.
 */
function parseFraction(value: string): DecimalFraction | null {
  const normalized = value.trim().replace(/\s+/g, '').replace(',', '.');
  if (!normalized) return null;

  const match = /^(\d*)(?:\.(\d*))?$/.exec(normalized);
  if (!match) return null;

  const whole = match[1] ?? '';
  const frac = match[2] ?? '';
  if (!whole && !frac) return null;

  const digits = `${whole || '0'}${frac}`;
  return { int: BigInt(digits), scale: frac.length };
}

export function parseDecimal(value: string): number {
  const normalized = value.trim().replace(/\s+/g, '').replace(',', '.');
  if (!normalized) return 0;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

/** Ціна в центах, округлена до копійок (половина — вгору). */
export function priceCents(price: string): number {
  const fraction = parseFraction(price);
  if (!fraction) return 0;
  const denominator = 10n ** BigInt(fraction.scale);
  const cents = (fraction.int * 100n + denominator / 2n) / denominator;
  return Number(cents);
}

/** Вартість рядка в центах: ціна × кількість, округлення до цента. */
export function lineTotalCents(price: string, qty: string): number {
  const priceFraction = parseFraction(price);
  const qtyFraction = parseFraction(qty);
  if (!priceFraction || !qtyFraction) return 0;

  const numerator = priceFraction.int * qtyFraction.int * 100n;
  const denominator = 10n ** BigInt(priceFraction.scale + qtyFraction.scale);
  const cents = (numerator + denominator / 2n) / denominator;
  return Number(cents);
}

/**
 * Дозволяє вводити лише додатне десяткове число з комою.
 * Повертає відформатований рядок для контрольованого інпута.
 */
export function sanitizeDecimalInput(raw: string, maxDecimals = 2): string {
  let value = raw.replace(/[^\d.,]/g, '').replace(/\./g, ',');
  const commaIndex = value.indexOf(',');

  if (commaIndex !== -1) {
    const wholePart = value.slice(0, commaIndex).replace(/,/g, '');
    const fracPart = value.slice(commaIndex + 1).replace(/,/g, '').slice(0, maxDecimals);
    const cleanWhole = (wholePart || '0')
      .replace(/^0+(?=\d)/, '')
      .slice(0, MAX_INPUT_INT_DIGITS);
    return `${cleanWhole},${fracPart}`;
  }

  return value.replace(/^0+(?=\d)/, '').slice(0, MAX_INPUT_INT_DIGITS);
}

export function isWorkActive(work: WorkItem): boolean {
  return work.name.trim() !== '' || parseDecimal(work.price) > 0 || parseDecimal(work.area) > 0;
}

export function isMaterialActive(material: MaterialItem): boolean {
  return material.name.trim() !== '' || parseDecimal(material.price) > 0 || parseDecimal(material.qty) > 0;
}

export interface CalculatedWork {
  item: WorkItem;
  totalCents: number;
}

export interface CalculatedMaterial {
  item: MaterialItem;
  totalCents: number;
}

export interface EstimateTotals {
  works: CalculatedWork[];
  materials: CalculatedMaterial[];
  worksCount: number;
  materialsCount: number;
  worksTotalCents: number;
  materialsTotalCents: number;
  totalCents: number;
}

export function calcEstimate(estimate: Pick<Estimate, 'works' | 'materials'>): EstimateTotals {
  const works = estimate.works.filter(isWorkActive).map((item) => ({
    item,
    totalCents: lineTotalCents(item.price, item.area),
  }));

  const materials = estimate.materials.filter(isMaterialActive).map((item) => ({
    item,
    totalCents: lineTotalCents(item.price, item.qty),
  }));

  const worksTotalCents = works.reduce((sum, line) => sum + line.totalCents, 0);
  const materialsTotalCents = materials.reduce((sum, line) => sum + line.totalCents, 0);

  return {
    works,
    materials,
    worksCount: works.length,
    materialsCount: materials.length,
    worksTotalCents,
    materialsTotalCents,
    totalCents: worksTotalCents + materialsTotalCents,
  };
}

/** Наступний номер по суті — максимум із числових номерів + 1. */
export function nextEstimateNumber(estimates: Estimate[]): string {
  let max = 0;
  for (const estimate of estimates) {
    const trimmed = estimate.number.trim();
    if (!/^\d+$/.test(trimmed)) continue;
    const numeric = Number(trimmed);
    if (Number.isSafeInteger(numeric) && numeric > max) max = numeric;
  }
  return String(max + 1);
}

/** Порожній новий кошторис, який ще не заповнювали, не залишаємо в історії. */
export function isEstimateBlank(estimate: Estimate, settings: Settings): boolean {
  const hasWorks = estimate.works.some(isWorkActive);
  const hasMaterials = estimate.materials.some(isMaterialActive);
  const hasCustomer = Boolean(
    estimate.customerName.trim() || estimate.customerPhone.trim() || estimate.address.trim(),
  );
  const notes = estimate.notes.trim();
  const hasCustomNotes = notes !== '' && notes !== settings.defaultNotes.trim();
  return !hasWorks && !hasMaterials && !hasCustomer && !hasCustomNotes;
}
