import { parseDecimal, priceCents } from './calc';

const amountFormatter = new Intl.NumberFormat('uk-UA', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const quantityFormatter = new Intl.NumberFormat('uk-UA', {
  maximumFractionDigits: 3,
});

const shortDateFormatter = new Intl.DateTimeFormat('uk-UA', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const longDateFormatter = new Intl.DateTimeFormat('uk-UA', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

export function formatAmount(cents: number): string {
  return amountFormatter.format((Number.isFinite(cents) ? cents : 0) / 100);
}

export function formatMoney(cents: number): string {
  return `${formatAmount(cents)}\u00A0€`;
}

/** Ціна за одиницю для документа (округлена до копійок, без символа валюти). */
export function formatUnitPrice(price: string): string {
  return formatAmount(priceCents(price));
}

/** Кількість для документа: без зайвих нулів, максимум 3 знаки після коми. */
export function formatQuantity(value: string): string {
  return quantityFormatter.format(parseDecimal(value));
}

function parseISODate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function formatDateShort(iso: string): string {
  const date = parseISODate(iso);
  return date ? shortDateFormatter.format(date) : '—';
}

export function formatDateLong(iso: string): string {
  const date = parseISODate(iso);
  return date ? longDateFormatter.format(date) : '—';
}

const dateTimeFormatter = new Intl.DateTimeFormat('uk-UA', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDateTime(iso: string): string {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? '—' : dateTimeFormatter.format(new Date(ms));
}

export function todayISO(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
