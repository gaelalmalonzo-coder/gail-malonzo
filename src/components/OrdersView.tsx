import { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Receipt, Search, Trash2, XCircle } from 'lucide-react';
import type { OrderStatus, PosOrder } from '../types/pos';

interface OrdersViewProps {
  orders: PosOrder[];
  isAdmin: boolean;
  onViewReceipt: (order: PosOrder) => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => void;
  onDeleteOrder: (orderId: string) => Promise<void>;
  isSignedIn: boolean;
}

export function OrdersView({
  orders,
  isAdmin,
  onViewReceipt,
  onUpdateStatus,
  onDeleteOrder,
  isSignedIn,
}: OrdersViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const grossSales = activeOrders.reduce((sum, o) => sum + o.total, 0);
    const totalDeliveryFees = activeOrders.reduce((sum, o) => sum + o.deliveryFee, 0);
    const preparingCount = orders.filter((o) => o.status === 'preparing').length;
    return {
      totalCount: activeOrders.length,
      grossSales,
      totalDeliveryFees,
      preparingCount,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders
      .filter((o) => statusFilter === 'all' || o.status === statusFilter)
      .filter(
        (o) =>
          !q ||
          o.receiptNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.cashierName.toLowerCase().includes(q)
      )
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [orders, statusFilter, searchQuery]);

  const handleConfirmDelete = async (orderId: string) => {
    if (!isAdmin) return;
    setDeletingId(orderId);
    try {
      await onDeleteOrder(orderId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Team Orders & Receipts
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {isSignedIn
              ? 'Live synced across all signed-in Pepper Spot team devices'
              : 'Showing local session orders · Sign in to sync across your store team'}
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search receipt #, customer..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
          />
        </div>
      </div>

      {/* 4-Column Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Active Orders</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {metrics.totalCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Gross Sales</p>
          <p className="font-mono text-2xl font-bold text-[#C81E1E] tabular-nums mt-1">
            ₱{metrics.grossSales.toLocaleString('en-PH')}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Delivery Fees</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            ₱{metrics.totalDeliveryFees.toLocaleString('en-PH')}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">In Kitchen</p>
          <p className="font-mono text-2xl font-bold text-amber-600 tabular-nums mt-1">
            {metrics.preparingCount}
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl w-fit overflow-x-auto">
        {(['all', 'preparing', 'completed', 'cancelled'] as const).map((status) => {
          const active = statusFilter === status;
          const label = status.charAt(0).toUpperCase() + status.slice(1);
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Orders Table / List */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">No orders recorded yet</p>
          <p className="text-xs text-slate-500">
            Completed orders and generated picture receipts from the Register will appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Receipt</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4">Type & Customer</th>
                  <th className="py-3 px-4 text-right">Delivery</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 align-top">
                      <p className="font-mono font-bold text-slate-900">{order.receiptNumber}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {new Date(order.createdAtMs).toLocaleTimeString('en-PH', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        · {order.cashierName}
                      </p>
                    </td>

                    <td className="py-3 px-4 align-top max-w-[260px]">
                      <p className="font-medium text-slate-900 line-clamp-2">
                        {order.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                      </p>
                      {order.notes && (
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                          Note: {order.notes}
                        </p>
                      )}
                    </td>

                    <td className="py-3 px-4 align-top">
                      <p className="font-semibold text-slate-800 uppercase">{order.orderType}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {order.customerName || 'Walk-in'}
                        {order.deliveryNote ? ` · ${order.deliveryNote}` : ''}
                      </p>
                    </td>

                    <td className="py-3 px-4 align-top text-right font-mono tabular-nums text-slate-700">
                      ₱{order.deliveryFee.toLocaleString('en-PH')}
                    </td>

                    <td className="py-3 px-4 align-top text-right">
                      <p className="font-mono font-bold text-slate-900 tabular-nums">
                        ₱{order.total.toLocaleString('en-PH')}
                      </p>
                      <p className="text-[11px] text-slate-500 uppercase">{order.paymentMethod}</p>
                    </td>

                    <td className="py-3 px-4 align-top">
                      {order.status === 'preparing' && (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Preparing</span>
                        </span>
                      )}
                      {order.status === 'completed' && (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Completed</span>
                        </span>
                      )}
                      {order.status === 'cancelled' && (
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Cancelled</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 align-top text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {order.status === 'preparing' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(order.id, 'completed')}
                            className="px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded border border-emerald-200 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Complete
                          </button>
                        )}
                        {order.status === 'preparing' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(order.id, 'cancelled')}
                            className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded border border-slate-200 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onViewReceipt(order)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Receipt className="w-3 h-3" />
                          <span>Receipt</span>
                        </button>

                        {isAdmin &&
                          (confirmDeleteId === order.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={deletingId === order.id}
                                onClick={() => handleConfirmDelete(order.id)}
                                className="px-2 py-1 text-[11px] font-bold text-white bg-slate-900 hover:bg-slate-800 rounded whitespace-nowrap cursor-pointer"
                              >
                                {deletingId === order.id ? 'Deleting...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(order.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-[#C81E1E] hover:bg-red-50 rounded border border-slate-200 transition-colors whitespace-nowrap cursor-pointer"
                              aria-label={`Delete order ${order.receiptNumber}`}
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
