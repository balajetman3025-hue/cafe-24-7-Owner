import { useState } from 'react';
import { ExternalLink, MapPin, Phone, Truck } from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { DeliveryStatusLabel, OrderStatusLabel } from '../StatusText';
import { HyperlocalMap } from '../HyperlocalMap';
import { DRIVER_PORTAL_URL } from '../../lib/api';
import { formatRelativeTime } from '../../lib/utils';
import type { Order, OrderStatus, Shop } from '../../types/database';

interface DeliveriesViewProps {
  shop?: Shop;
  orders: Order[];
  onSelectOrder: (order: Order) => void;
  onRequestDriver: (orderId: string) => Promise<void>;
  onAdvanceOrder: (orderId: string, nextStatus: OrderStatus) => Promise<void>;
}

export function DeliveriesView({
  shop,
  orders,
  onSelectOrder,
  onRequestDriver,
  onAdvanceOrder,
}: DeliveriesViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeDeliveries = orders.filter(
    (o) => o.status !== 'cancelled' && (o.delivery !== null || ['accepted', 'preparing', 'ready_for_pickup'].includes(o.status))
  );

  const handleRequest = async (e: React.MouseEvent, orderId: string) => {
    e.stopPropagation();
    setBusyId(orderId);
    try {
      await onRequestDriver(orderId);
    } finally {
      setBusyId(null);
    }
  };

  const handleHandover = async (e: React.MouseEvent, orderId: string) => {
    e.stopPropagation();
    setBusyId(orderId);
    try {
      await onAdvanceOrder(orderId, 'out_for_delivery');
    } finally {
      setBusyId(null);
    }
  };

  const primaryOrderWithCoords = activeDeliveries.find(
    (o) =>
      (o.delivery_lat != null && o.delivery_lng != null) ||
      (o.driver_lat != null && o.driver_lng != null)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Deliveries &amp; Dispatch
          </h1>
          <p className="text-sm text-slate-500">
            Real-time handoff coordination with drivers connected through the Cafe 24/7 Driver Portal.
          </p>
        </div>
        <a
          href={DRIVER_PORTAL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-[#5B21B6] hover:bg-violet-100 transition-colors self-start sm:self-auto"
        >
          <Truck className="h-3.5 w-3.5" />
          Open Driver Portal
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {(primaryOrderWithCoords || (shop?.latitude != null && shop?.longitude != null)) && (
        <HyperlocalMap
          heightClass="h-72"
          shopPoint={
            primaryOrderWithCoords?.shop_lat != null && primaryOrderWithCoords?.shop_lng != null
              ? {
                  lat: primaryOrderWithCoords.shop_lat,
                  lng: primaryOrderWithCoords.shop_lng,
                  label: shop?.name || 'Store Pickup',
                }
              : shop?.latitude != null && shop?.longitude != null
              ? { lat: shop.latitude, lng: shop.longitude, label: shop.name }
              : null
          }
          driverPoint={
            primaryOrderWithCoords?.driver_lat != null && primaryOrderWithCoords?.driver_lng != null
              ? {
                  lat: primaryOrderWithCoords.driver_lat,
                  lng: primaryOrderWithCoords.driver_lng,
                  label: primaryOrderWithCoords.delivery?.driver_name || 'Assigned Driver',
                }
              : null
          }
          customerPoint={
            primaryOrderWithCoords?.delivery_lat != null && primaryOrderWithCoords?.delivery_lng != null
              ? {
                  lat: primaryOrderWithCoords.delivery_lat,
                  lng: primaryOrderWithCoords.delivery_lng,
                  label: primaryOrderWithCoords.customer_name,
                }
              : null
          }
          etaMins={primaryOrderWithCoords?.delivery?.eta_minutes ?? null}
          trackingActive={Boolean(primaryOrderWithCoords?.driver_lat && primaryOrderWithCoords?.driver_lng)}
        />
      )}

      {activeDeliveries.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center space-y-2">
            <Truck className="h-7 w-7 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-900">No active dispatches</p>
            <p className="text-xs text-slate-500">
              Once you accept an order, driver assignment and pickup OTP verification appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {activeDeliveries.map((order) => {
            const delivery = order.delivery;
            return (
              <Card
                key={order.id}
                onClick={() => onSelectOrder(order)}
                className="hover:border-violet-300 transition-colors cursor-pointer"
              >
                <CardHeader className="pb-3 border-b border-[#E4E6EF]">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <CardTitle className="font-mono text-base">{order.order_number}</CardTitle>
                      <OrderStatusLabel status={order.status} />
                    </div>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {formatRelativeTime(order.created_at)}
                    </span>
                  </div>
                  <CardDescription className="flex items-center gap-1.5 pt-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">
                      {order.customer_name} · {order.delivery_address}
                    </span>
                  </CardDescription>
                </CardHeader>

                <CardContent className="pt-4 space-y-4">
                  {delivery ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <DeliveryStatusLabel status={delivery.status} />
                        <p className="text-sm font-semibold text-slate-900">
                          {delivery.driver_name || 'Searching nearby drivers...'}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{delivery.vehicle_info || 'Cafe 24/7 Dispatch Queue'}</span>
                          {delivery.driver_phone && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Phone className="h-3 w-3" />
                                {delivery.driver_phone}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <div className="rounded-lg border border-[#E4E6EF] bg-[#F8F9FC] px-3 py-1.5 text-right">
                          <span className="block text-[11px] text-slate-500">Pickup OTP</span>
                          <span className="font-mono text-base font-bold tracking-widest text-violet-800 tabular-nums">
                            {delivery.pickup_otp}
                          </span>
                        </div>
                        {delivery.eta_minutes !== null && delivery.eta_minutes > 0 && (
                          <span className="font-mono text-xs text-slate-600 tabular-nums">
                            ETA {delivery.eta_minutes} min ({delivery.distance_km ?? 1.2} km)
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm text-slate-600">
                        Order is being prepared. Request a nearby driver ahead of packing completion.
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === order.id}
                        onClick={(e) => handleRequest(e, order.id)}
                      >
                        {busyId === order.id ? 'Requesting...' : 'Request Driver'}
                      </Button>
                    </div>
                  )}

                  {order.status === 'ready_for_pickup' && delivery && (
                    <div className="pt-2 border-t border-[#E4E6EF] flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-500">
                        Verify OTP <strong className="font-mono text-slate-900">{delivery.pickup_otp}</strong> with rider
                      </span>
                      <Button
                        size="sm"
                        disabled={busyId === order.id}
                        onClick={(e) => handleHandover(e, order.id)}
                      >
                        {busyId === order.id ? 'Updating...' : 'Confirm Handover'}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
