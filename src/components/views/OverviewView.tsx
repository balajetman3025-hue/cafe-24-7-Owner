import { useState } from 'react';
import { ArrowRight, PackagePlus, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { OrderStatusLabel } from '../StatusText';
import { ProductThumbnail } from '../ProductThumbnail';
import { formatCurrency, formatRelativeTime, ORDER_STATUS_META } from '../../lib/utils';
import type { CurrencyCode, Order, OrderStatus, PortalSection, Product, Shop } from '../../types/database';

interface OverviewViewProps {
  shop: Shop;
  orders: Order[];
  products: Product[];
  onNavigate: (section: PortalSection) => void;
  onSelectOrder: (order: Order) => void;
  onAdvanceOrder: (orderId: string, nextStatus: OrderStatus) => Promise<void>;
  onQuickRestock: (productId: string, delta: number) => Promise<void>;
}

const WEEKLY_SERIES = [
  { day: 'Mon', revenue: 482, orders: 14 },
  { day: 'Tue', revenue: 536, orders: 17 },
  { day: 'Wed', revenue: 618, orders: 19 },
  { day: 'Thu', revenue: 584, orders: 18 },
  { day: 'Fri', revenue: 842, orders: 25 },
  { day: 'Sat', revenue: 964, orders: 29 },
  { day: 'Sun', revenue: 728, orders: 22 },
];

export function OverviewView({
  shop,
  orders,
  products,
  onNavigate,
  onSelectOrder,
  onAdvanceOrder,
  onQuickRestock,
}: OverviewViewProps) {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);

  const currency: CurrencyCode = shop.currency;
  const activeOrders = orders.filter((o) => !['delivered', 'cancelled'].includes(o.status));
  const pendingCount = orders.filter((o) => o.status === 'pending').length;
  const todayRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.total_amount, 0);
  const lowStockItems = products.filter((p) => p.stock_quantity <= p.low_stock_threshold);

  const maxRevenue = Math.max(...WEEKLY_SERIES.map((d) => d.revenue), 1);

  const handleAdvance = async (e: React.MouseEvent, orderId: string, nextStatus: OrderStatus) => {
    e.stopPropagation();
    setBusyOrderId(orderId);
    try {
      await onAdvanceOrder(orderId, nextStatus);
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleRestock = async (productId: string) => {
    setBusyProductId(productId);
    try {
      await onQuickRestock(productId, 10);
    } finally {
      setBusyProductId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Storefront Hero Summary Strip */}
      <div className="rounded-xl border border-[#E4E6EF] bg-white overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{shop.category}</span>
              <span aria-hidden="true">·</span>
              <span>
                {shop.neighbourhood}, {shop.city}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{shop.rating.toFixed(2)} ★ store rating</span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              {shop.name}
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
              {shop.description || 'Manage incoming neighbourhood orders, real-time rider handoffs, and shelf stock levels.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button size="sm" onClick={() => onNavigate('orders')}>
              View Live Queue ({activeOrders.length})
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => onNavigate('catalog')}>
              Manage Catalog ({products.length})
            </Button>
          </div>
        </div>
        <div className="lg:col-span-4 min-h-[160px] bg-slate-100">
          <img
            src={shop.banner_url || '/src/assets/images/store_hero_cover_1796551913578.jpg'}
            alt={`${shop.name} storefront`}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E4E6EF] bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Recent Order Volume</p>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {formatCurrency(todayRevenue, currency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Across {orders.filter((o) => o.status !== 'cancelled').length} active &amp; completed orders
          </p>
        </div>

        <div className="rounded-xl border border-[#E4E6EF] bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Live Fulfillment Queue</p>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {activeOrders.length}
          </p>
          <p className="mt-1.5 text-xs text-violet-700 font-medium tabular-nums">
            {pendingCount > 0 ? `${pendingCount} awaiting owner acceptance` : 'All incoming orders accepted'}
          </p>
        </div>

        <div className="rounded-xl border border-[#E4E6EF] bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Target Prep Window</p>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {shop.prep_time_minutes} min
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {shop.delivery_radius_km} km delivery radius
          </p>
        </div>

        <div className="rounded-xl border border-[#E4E6EF] bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Inventory Attention</p>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {lowStockItems.length}
          </p>
          <p className="mt-1.5 text-xs text-amber-700 font-medium tabular-nums">
            {lowStockItems.length > 0 ? 'Items at or below reorder threshold' : 'All items stocked'}
          </p>
        </div>
      </div>

      {/* Main Content Split: Orders Queue + Weekly Chart / Restock Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Priority Incoming & Preparing Orders */}
        <Card className="xl:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-[#E4E6EF]">
            <div>
              <CardTitle>Priority Fulfillment Queue</CardTitle>
              <CardDescription>Click any row to inspect packing items or assign a Cafe 24/7 driver.</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('orders')}>
              All Orders
            </Button>
          </CardHeader>
          <CardContent className="p-0 sm:p-0">
            {activeOrders.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-medium text-slate-900">Queue is clear</p>
                <p className="text-xs text-slate-500">
                  New orders placed in the Cafe 24/7 Customer Portal appear here in real time.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E4E6EF]">
                {activeOrders.slice(0, 5).map((order) => {
                  const meta = ORDER_STATUS_META[order.status];
                  const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);
                  return (
                    <div
                      key={order.id}
                      onClick={() => onSelectOrder(order)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectOrder(order);
                        }
                      }}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 hover:bg-[#F8F9FC] transition-colors cursor-pointer"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                            {order.order_number}
                          </span>
                          <OrderStatusLabel status={order.status} />
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-xs text-slate-500 tabular-nums">
                            {formatRelativeTime(order.created_at)}
                          </span>
                        </div>
                        <p className="text-sm text-slate-700 truncate">
                          {order.customer_name} · {itemCount} {itemCount === 1 ? 'item' : 'items'} ·{' '}
                          {order.delivery_address}
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(order.total_amount, currency)}
                        </span>
                        {meta.nextAction && meta.nextStatus && (
                          <Button
                            size="sm"
                            variant={order.status === 'pending' ? 'default' : 'outline'}
                            disabled={busyOrderId === order.id}
                            onClick={(e) => handleAdvance(e, order.id, meta.nextStatus!)}
                          >
                            {busyOrderId === order.id ? 'Updating...' : meta.nextAction}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Column: 7-Day Revenue Rhythm & Low Stock Alerts */}
        <div className="xl:col-span-5 space-y-6">
          <Card>
            <CardHeader className="border-b border-[#E4E6EF]">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <CardTitle>7-Day Sales Velocity</CardTitle>
                  <CardDescription>Daily gross revenue across neighbourhood deliveries</CardDescription>
                </div>
                <span className="font-mono text-sm font-semibold text-violet-700 tabular-nums">
                  {formatCurrency(
                    WEEKLY_SERIES.reduce((a, b) => a + b.revenue, 0),
                    currency
                  )}
                </span>
              </div>
            </CardHeader>
            <CardContent className="pt-5">
              <div className="flex items-end justify-between gap-2.5 h-40 pt-4">
                {WEEKLY_SERIES.map((item) => {
                  const heightPct = Math.max(16, Math.round((item.revenue / maxRevenue) * 100));
                  const isHovered = hoveredDay === item.day;
                  return (
                    <div
                      key={item.day}
                      onMouseEnter={() => setHoveredDay(item.day)}
                      onMouseLeave={() => setHoveredDay(null)}
                      className="flex-1 flex flex-col items-center gap-2 h-full justify-end group"
                    >
                      <span
                        className={`font-mono text-[11px] tabular-nums transition-opacity ${
                          isHovered ? 'opacity-100 text-violet-800 font-semibold' : 'opacity-0'
                        }`}
                      >
                        {formatCurrency(item.revenue, currency).replace(/\.00$/, '')}
                      </span>
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full max-w-[34px] rounded-t-md transition-colors ${
                          item.day === 'Sat' || isHovered ? 'bg-[#5B21B6]' : 'bg-violet-200'
                        }`}
                        title={`${item.day}: ${formatCurrency(item.revenue, currency)} (${item.orders} orders)`}
                      />
                      <span className="text-xs font-medium text-slate-500">{item.day}</span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-[#E4E6EF]">
              <div>
                <CardTitle>Low-Stock Shelf Alerts</CardTitle>
                <CardDescription>Restock quickly to avoid customer cancellations</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => onNavigate('catalog')}>
                Catalog
              </Button>
            </CardHeader>
            <CardContent className="p-0 sm:p-0">
              {lowStockItems.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  Every catalog item is above its reorder threshold.
                </div>
              ) : (
                <div className="divide-y divide-[#E4E6EF]">
                  {lowStockItems.slice(0, 4).map((prod) => (
                    <div key={prod.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <ProductThumbnail src={prod.image_url} alt={prod.name} className="h-10 w-10" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">{prod.name}</p>
                          <p className="text-xs text-amber-700 font-mono tabular-nums">
                            {prod.stock_quantity} left · alert at {prod.low_stock_threshold}
                          </p>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyProductId === prod.id}
                        onClick={() => handleRestock(prod.id)}
                      >
                        {busyProductId === prod.id ? (
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <PackagePlus className="h-3.5 w-3.5" />
                        )}
                        +10
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
