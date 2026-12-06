import {
  AlertCircle,
  CheckCircle2,
  Clock,
  PackageCheck,
  ShoppingBag,
  Truck,
  XCircle,
} from 'lucide-react';
import { cn, DELIVERY_STATUS_META, ORDER_STATUS_META } from '../lib/utils';
import type { DeliveryStatus, OrderStatus, PayoutStatus } from '../types/database';

export function OrderStatusLabel({ status, className }: { status: OrderStatus; className?: string }) {
  const meta = ORDER_STATUS_META[status];
  const toneStyles = {
    violet: 'text-violet-700',
    amber: 'text-amber-700',
    emerald: 'text-emerald-700',
    crimson: 'text-red-700',
    slate: 'text-slate-600',
  };

  const Icon =
    status === 'pending'
      ? ShoppingBag
      : status === 'accepted' || status === 'preparing'
      ? Clock
      : status === 'ready_for_pickup'
      ? PackageCheck
      : status === 'out_for_delivery'
      ? Truck
      : status === 'delivered'
      ? CheckCircle2
      : XCircle;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0',
        toneStyles[meta.tone],
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

export function DeliveryStatusLabel({
  status,
  className,
}: {
  status: DeliveryStatus;
  className?: string;
}) {
  const meta = DELIVERY_STATUS_META[status];
  const toneStyles = {
    violet: 'text-violet-700',
    amber: 'text-amber-700',
    emerald: 'text-emerald-700',
    crimson: 'text-red-700',
  };

  const Icon =
    status === 'awaiting_driver'
      ? Clock
      : status === 'delivered'
      ? CheckCircle2
      : status === 'failed'
      ? AlertCircle
      : Truck;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0',
        toneStyles[meta.tone],
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

export function PayoutStatusLabel({ status }: { status: PayoutStatus }) {
  const map: Record<PayoutStatus, { label: string; color: string; Icon: typeof CheckCircle2 }> = {
    scheduled: { label: 'Scheduled', color: 'text-violet-700', Icon: Clock },
    processing: { label: 'Processing', color: 'text-amber-700', Icon: Clock },
    paid: { label: 'Paid', color: 'text-emerald-700', Icon: CheckCircle2 },
    failed: { label: 'Failed', color: 'text-red-700', Icon: AlertCircle },
  };
  const cfg = map[status];
  const Icon = cfg.Icon;

  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap', cfg.color)}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
