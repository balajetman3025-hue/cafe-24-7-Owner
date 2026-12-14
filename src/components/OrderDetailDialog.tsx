import { useState } from 'react';
import { MapPin, Phone, Truck, User } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { DeliveryStatusLabel, OrderStatusLabel } from './StatusText';
import { HyperlocalMap } from './HyperlocalMap';
import { formatCurrency, formatRelativeTime, formatTimeClock, ORDER_STATUS_META } from '../lib/utils';
import type { CurrencyCode, Order, OrderStatus, Shop } from '../types/database';

interface OrderDetailDialogProps {
  order: Order | null;
  shop?: Shop | null;
  currency: CurrencyCode;
  onClose: () => void;
  onAdvanceStatus: (orderId: string, nextStatus: OrderStatus) => Promise<void>;
  onCancelOrder: (orderId: string, reason: string) => Promise<void>;
  onRequestDriver: (orderId: string) => Promise<void>;
}

export function OrderDetailDialog({
  order,
  shop,
  currency,
  onClose,
  onAdvanceStatus,
  onCancelOrder,
  onRequestDriver,
}: OrderDetailDialogProps) {
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!order) return null;

  const statusMeta = ORDER_STATUS_META[order.status];
  const canCancel = !['delivered', 'cancelled', 'out_for_delivery'].includes(order.status);

  const handleAdvance = async () => {
    if (!statusMeta.nextStatus) return;
    setBusy(true);
    try {
      await onAdvanceStatus(order.id, statusMeta.nextStatus);
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onCancelOrder(order.id, cancelReason.trim() || 'Item unavailable at shop');
      setShowCancelForm(false);
      setCancelReason('');
    } finally {
      setBusy(false);
    }
  };

  const handleDispatch = async () => {
    setBusy(true);
    try {
      await onRequestDriver(order.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={Boolean(order)} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-3">
            <DialogTitle className="font-mono text-lg">{order.order_number}</DialogTitle>
            <OrderStatusLabel status={order.status} />
          </div>
          <DialogDescription>
            Placed {formatRelativeTime(order.created_at)} · {formatTimeClock(order.created_at)} ·{' '}
            {order.payment_method} ({order.payment_status})
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-5">
          {/* Customer & Delivery Address */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-[#E4E6EF] bg-[#F8F9FC] p-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Customer</p>
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <User className="h-4 w-4 text-slate-400 shrink-0" />
                <span>{order.customer_name}</span>
              </p>
              <p className="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
                <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>{order.customer_phone}</span>
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Drop-off Address</p>
              <p className="flex items-start gap-2 text-sm text-slate-800">
                <MapPin className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                <span>{order.delivery_address}</span>
              </p>
              {order.delivery_notes && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200/70 rounded-md px-2.5 py-1.5">
                  Note: {order.delivery_notes}
                </p>
              )}
            </div>
          </div>

          {/* Itemized Packing List */}
          <div>
            <h4 className="text-sm font-semibold text-slate-900 mb-2">
              Items to Pack ({order.items.reduce((acc, i) => acc + i.quantity, 0)})
            </h4>
            <div className="rounded-xl border border-[#E4E6EF] divide-y divide-[#E4E6EF]">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">
                      <span className="font-mono text-violet-700 mr-2 tabular-nums">{item.quantity}×</span>
                      {item.product_name}
                    </p>
                    <p className="text-xs text-slate-500">{item.unit}</p>
                  </div>
                  <span className="font-mono text-sm font-medium text-slate-900 tabular-nums shrink-0">
                    {formatCurrency(item.total_price, currency)}
                  </span>
                </div>
              ))}
              <div className="bg-[#F8F9FC] px-4 py-3 space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatCurrency(order.subtotal, currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery Fee</span>
                  <span className="font-mono tabular-nums">{formatCurrency(order.delivery_fee, currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tax</span>
                  <span className="font-mono tabular-nums">{formatCurrency(order.tax_amount, currency)}</span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-[#E4E6EF] text-sm font-semibold text-slate-900">
                  <span>Order Total</span>
                  <span className="font-mono tabular-nums">{formatCurrency(order.total_amount, currency)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Driver / Dispatch Section */}
          <div className="rounded-xl border border-[#E4E6EF] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-500">Cafe 24/7 Driver Dispatch</p>
              {order.delivery ? (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <DeliveryStatusLabel status={order.delivery.status} />
                    {order.delivery.driver_name && (
                      <span className="text-sm font-semibold text-slate-900">
                        {order.delivery.driver_name}
                      </span>
                    )}
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      Pickup OTP: <strong className="text-slate-900">{order.delivery.pickup_otp}</strong>
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {order.delivery.vehicle_info || 'Waiting for nearby Cafe 24/7 driver to claim'}
                    {order.delivery.eta_minutes !== null && order.delivery.eta_minutes > 0
                      ? ` · ETA ${order.delivery.eta_minutes} min`
                      : ''}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-slate-600">
                  No driver requested yet. Dispatch automatically when marked Ready, or request one now.
                </p>
              )}
            </div>
            {!order.delivery && order.status !== 'cancelled' && order.status !== 'delivered' && (
              <Button type="button" variant="outline" size="sm" onClick={handleDispatch} disabled={busy}>
                <Truck className="h-3.5 w-3.5" />
                Request Driver
              </Button>
            )}
          </div>

          {((order.delivery_lat != null && order.delivery_lng != null) ||
            (order.shop_lat != null && order.shop_lng != null) ||
            (shop?.latitude != null && shop?.longitude != null)) && (
            <HyperlocalMap
              heightClass="h-56"
              shopPoint={
                order.shop_lat != null && order.shop_lng != null
                  ? { lat: order.shop_lat, lng: order.shop_lng, label: shop?.name || 'Store Pickup' }
                  : shop?.latitude != null && shop?.longitude != null
                  ? { lat: shop.latitude, lng: shop.longitude, label: shop.name }
                  : null
              }
              driverPoint={
                order.driver_lat != null && order.driver_lng != null && order.status !== 'delivered'
                  ? {
                      lat: order.driver_lat,
                      lng: order.driver_lng,
                      label: order.delivery?.driver_name || 'Driver',
                    }
                  : null
              }
              customerPoint={
                order.delivery_lat != null && order.delivery_lng != null
                  ? { lat: order.delivery_lat, lng: order.delivery_lng, label: order.customer_name }
                  : null
              }
              etaMins={order.delivery?.eta_minutes ?? null}
              trackingActive={Boolean(order.driver_lat && order.driver_lng && order.status !== 'delivered')}
            />
          )}

          {showCancelForm && (
            <form onSubmit={handleCancel} className="rounded-xl border border-red-200 bg-red-50/70 p-4 space-y-3">
              <p className="text-sm font-medium text-red-900">Cancel Order {order.order_number}</p>
              <Input
                placeholder="Reason for cancellation (shown to customer)..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                required
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowCancelForm(false)}>
                  Keep Order
                </Button>
                <Button type="submit" variant="destructive" size="sm" disabled={busy}>
                  Confirm Cancellation
                </Button>
              </div>
            </form>
          )}
        </div>

        <DialogFooter className="sm:justify-between">
          <div>
            {canCancel && !showCancelForm && (
              <Button
                type="button"
                variant="ghost"
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                onClick={() => setShowCancelForm(true)}
                disabled={busy}
              >
                Cancel Order
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
            {statusMeta.nextAction && (
              <Button type="button" onClick={handleAdvance} disabled={busy}>
                {busy ? 'Updating...' : statusMeta.nextAction}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
