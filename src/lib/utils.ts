import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { CurrencyCode, OrderStatus, DeliveryStatus } from '../types/database';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const CURRENCY_CONFIG: Record<CurrencyCode, { locale: string; currency: string }> = {
  USD: { locale: 'en-US', currency: 'USD' },
  INR: { locale: 'en-IN', currency: 'INR' },
  GBP: { locale: 'en-GB', currency: 'GBP' },
  EUR: { locale: 'de-DE', currency: 'EUR' },
};

export function formatCurrency(amount: number, currencyCode: CurrencyCode = 'USD'): string {
  const cfg = CURRENCY_CONFIG[currencyCode] ?? CURRENCY_CONFIG.USD;
  return new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency: cfg.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatRelativeTime(isoDate: string): string {
  const timestamp = new Date(isoDate).getTime();
  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) return `${diffSeconds}s ago`;
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export function formatShortDate(isoDate: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(isoDate));
}

export function formatTimeClock(isoDate: string): string {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(isoDate));
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; nextAction?: string; nextStatus?: OrderStatus; tone: 'violet' | 'amber' | 'emerald' | 'crimson' | 'slate' }
> = {
  pending: {
    label: 'New Order',
    nextAction: 'Accept Order',
    nextStatus: 'accepted',
    tone: 'violet',
  },
  accepted: {
    label: 'Accepted',
    nextAction: 'Start Packing',
    nextStatus: 'preparing',
    tone: 'violet',
  },
  preparing: {
    label: 'Packing',
    nextAction: 'Mark Ready',
    nextStatus: 'ready_for_pickup',
    tone: 'amber',
  },
  ready_for_pickup: {
    label: 'Ready for Pickup',
    nextAction: 'Hand to Driver',
    nextStatus: 'out_for_delivery',
    tone: 'amber',
  },
  out_for_delivery: {
    label: 'Out for Delivery',
    nextAction: 'Mark Delivered',
    nextStatus: 'delivered',
    tone: 'violet',
  },
  delivered: {
    label: 'Delivered',
    tone: 'emerald',
  },
  cancelled: {
    label: 'Cancelled',
    tone: 'crimson',
  },
};

export const DELIVERY_STATUS_META: Record<
  DeliveryStatus,
  { label: string; tone: 'amber' | 'violet' | 'emerald' | 'crimson' }
> = {
  awaiting_driver: { label: 'Awaiting Driver', tone: 'amber' },
  assigned: { label: 'Driver Assigned', tone: 'violet' },
  arrived_at_shop: { label: 'At Storefront', tone: 'amber' },
  picked_up: { label: 'In Transit', tone: 'violet' },
  delivered: { label: 'Completed', tone: 'emerald' },
  failed: { label: 'Delivery Issue', tone: 'crimson' },
};

export function downloadCsv(filename: string, rows: Array<Record<string, string | number | boolean | null>>) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escape = (val: string | number | boolean | null) => {
    const str = val === null || val === undefined ? '' : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
