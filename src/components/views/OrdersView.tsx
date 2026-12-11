import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { OrderStatusLabel } from '../StatusText';
import {
  downloadCsv,
  formatCurrency,
  formatRelativeTime,
  ORDER_STATUS_META,
} from '../../lib/utils';
import type { CurrencyCode, Order, OrderStatus } from '../../types/database';

interface OrdersViewProps {
  orders: Order[];
  currency: CurrencyCode;
  onSelectOrder: (order: Order) => void;
  onAdvanceOrder: (orderId: string, nextStatus: OrderStatus) => Promise<void>;
}

const FILTER_TABS: Array<{ id: 'all' | 'active' | OrderStatus; label: string }> = [
  { id: 'all', label: 'All Orders' },
  { id: 'pending', label: 'New' },
  { id: 'preparing', label: 'Packing' },
  { id: 'ready_for_pickup', label: 'Ready' },
  { id: 'out_for_delivery', label: 'In Transit' },
  { id: 'delivered', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

export function OrdersView({ orders, currency, onSelectOrder, onAdvanceOrder }: OrdersViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | OrderStatus>('all');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter === 'active') {
        if (['delivered', 'cancelled'].includes(order.status)) return false;
      } else if (statusFilter !== 'all' && order.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        order.order_number.toLowerCase().includes(q) ||
        order.customer_name.toLowerCase().includes(q) ||
        order.delivery_address.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, query]);

  const handleAdvance = async (e: React.MouseEvent, orderId: string, nextStatus: OrderStatus) => {
    e.stopPropagation();
    setBusyId(orderId);
    try {
      await onAdvanceOrder(orderId, nextStatus);
    } finally {
      setBusyId(null);
    }
  };

  const handleExport = () => {
    downloadCsv(
      `cafe247-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      filteredOrders.map((o) => ({
        order_number: o.order_number,
        customer_name: o.customer_name,
        status: o.status,
        items_count: o.items.reduce((acc, i) => acc + i.quantity, 0),
        total_amount: o.total_amount,
        payment_method: o.payment_method,
        delivery_address: o.delivery_address,
        created_at: o.created_at,
      }))
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">Orders</h1>
          <p className="text-sm text-slate-500">
            Accept incoming customer orders, manage kitchen/shelf packing, and hand off to drivers.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExport} disabled={filteredOrders.length === 0}>
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[#E4E6EF] bg-[#F3F4F8] p-1">
          {FILTER_TABS.map((tab) => {
            const count =
              tab.id === 'all'
                ? orders.length
                : orders.filter((o) => o.status === tab.id).length;
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label} <span className="font-mono text-slate-400 ml-1 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
          <Input
            placeholder="Search order #, customer, address..."
            className="pl-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Orders Table */}
      <div className="rounded-xl border border-[#E4E6EF] bg-white overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900">No matching orders</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Adjust your search query or status tab to see orders from your shared Cafe 24/7 store.
            </p>
            {(statusFilter !== 'all' || query) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setStatusFilter('all');
                  setQuery('');
                }}
              >
                Reset Filters
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E6EF] bg-[#F8F9FC] text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">Order</th>
                  <th className="py-3 px-4 whitespace-nowrap">Placed</th>
                  <th className="py-3 px-4 whitespace-nowrap">Customer &amp; Address</th>
                  <th className="py-3 px-4 whitespace-nowrap">Items</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Total</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E6EF] text-sm">
                {filteredOrders.map((order) => {
                  const meta = ORDER_STATUS_META[order.status];
                  const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);
                  return (
                    <tr
                      key={order.id}
                      onClick={() => onSelectOrder(order)}
                      className="hover:bg-[#F8F9FC] transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                        {order.order_number}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {formatRelativeTime(order.created_at)}
                      </td>
                      <td className="py-3.5 px-4 max-w-[260px]">
                        <p className="font-medium text-slate-900 truncate">{order.customer_name}</p>
                        <p className="text-xs text-slate-500 truncate">{order.delivery_address}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                        {itemCount} {itemCount === 1 ? 'item' : 'items'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <OrderStatusLabel status={order.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                        {formatCurrency(order.total_amount, currency)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {meta.nextAction && meta.nextStatus ? (
                          <Button
                            size="sm"
                            variant={order.status === 'pending' ? 'default' : 'outline'}
                            disabled={busyId === order.id}
                            onClick={(e) => handleAdvance(e, order.id, meta.nextStatus!)}
                          >
                            {busyId === order.id ? 'Saving...' : meta.nextAction}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectOrder(order);
                            }}
                          >
                            View
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
