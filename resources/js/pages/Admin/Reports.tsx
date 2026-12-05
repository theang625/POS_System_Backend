import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import ReceiptView from '../../components/ReceiptView';
import AppLayout from '../../layouts/AppLayout';
import type { Order, SalesSummary, SharedPageProps, TopProduct } from '../../types/pos';

interface ReportsPageProps {
    filters: {
        date: string;
        status: string;
        payment_method: string;
        search: string;
    };
    summary: SalesSummary;
    topProducts: TopProduct[];
    orders: Order[];
}

export default function Reports({
    filters,
    summary,
    topProducts,
    orders,
}: ReportsPageProps) {
    const { auth } = usePage<SharedPageProps>().props;
    const isAdmin = auth.user?.role === 'admin';

    const [date, setDate] = useState(filters.date);
    const [status, setStatus] = useState(filters.status);
    const [paymentMethod, setPaymentMethod] = useState(filters.payment_method);
    const [search, setSearch] = useState(filters.search);
    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

    const applyFilters = (next: Partial<typeof filters>) => {
        const merged = {
            date: next.date ?? date,
            status: next.status ?? status,
            payment_method: next.payment_method ?? paymentMethod,
            search: next.search ?? search,
        };
        router.get('/admin/reports', merged, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const handleSearchSubmit = (e: FormEvent) => {
        e.preventDefault();
        applyFilters({ search });
    };

    const handleVoidOrder = (order: Order) => {
        if (
            !confirm(
                `Void order ${order.order_number} (#${order.queue_number}) and restore stock for all items?`
            )
        ) {
            return;
        }
        router.post(
            `/admin/orders/${order.id}/void`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    if (selectedOrder?.id === order.id) {
                        setSelectedOrder({ ...order, status: 'voided' });
                    }
                },
            }
        );
    };

    return (
        <AppLayout title="Orders & Sales Reports">
            <Head title="Orders & Reports" />

            {/* Main Dashboard Content (hidden when printing a receipt) */}
            <div className="space-y-6 print:hidden">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-stone-900">
                            Orders & Sales Dashboard
                        </h1>
                        <p className="text-sm text-stone-500">
                            Daily revenue, top 5 selling drinks, order history, receipts, and
                            order voiding.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            type="date"
                            value={date === 'all' ? '' : date}
                            onChange={(e) => {
                                const val = e.target.value || 'all';
                                setDate(val);
                                applyFilters({ date: val });
                            }}
                            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                        />
                        <button
                            type="button"
                            onClick={() => {
                                setDate('all');
                                applyFilters({ date: 'all' });
                            }}
                            className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                                date === 'all'
                                    ? 'border-amber-600 bg-amber-600 text-white'
                                    : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                            }`}
                        >
                            All Dates
                        </button>
                    </div>
                </div>

                {/* Sales Summary Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
                        <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                            Daily Revenue
                        </div>
                        <div className="mt-2 text-2xl font-bold text-stone-900">
                            ${summary.total_revenue_usd}
                        </div>
                        <div className="mt-1 text-xs font-medium text-amber-700">
                            {summary.total_revenue_khr.toLocaleString()} ៛
                        </div>
                    </div>

                    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
                        <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                            Completed Orders
                        </div>
                        <div className="mt-2 text-2xl font-bold text-stone-900">
                            {summary.order_count}
                        </div>
                        <div className="mt-1 text-xs text-stone-500">
                            Avg. ${summary.average_order_usd} / order
                        </div>
                    </div>

                    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
                        <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                            Cash vs KHQR
                        </div>
                        <div className="mt-2 flex items-baseline justify-between text-sm">
                            <span className="text-stone-600">
                                Cash ({summary.cash_order_count})
                            </span>
                            <span className="font-bold text-stone-900">
                                ${summary.cash_revenue_usd}
                            </span>
                        </div>
                        <div className="mt-1 flex items-baseline justify-between text-sm">
                            <span className="text-stone-600">
                                KHQR ({summary.khqr_order_count})
                            </span>
                            <span className="font-bold text-stone-900">
                                ${summary.khqr_revenue_usd}
                            </span>
                        </div>
                    </div>

                    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
                        <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                            Voided Orders
                        </div>
                        <div className="mt-2 text-2xl font-bold text-rose-600">
                            {summary.voided_count}
                        </div>
                        <div className="mt-1 text-xs text-stone-500">
                            Excluded from revenue
                        </div>
                    </div>
                </div>

                {/* Top 5 Selling Drinks */}
                <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
                    <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-stone-600">
                        Top 5 Selling Drinks ({date === 'all' ? 'All Time' : date})
                    </h2>
                    {topProducts.length === 0 ? (
                        <p className="text-sm text-stone-500">
                            No completed drink sales for this period.
                        </p>
                    ) : (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                            {topProducts.map((item, idx) => (
                                <div
                                    key={item.product_id}
                                    className="rounded-lg border border-stone-200 bg-stone-50 p-3"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="rounded bg-amber-600 px-2 py-0.5 text-xs font-bold text-white">
                                            #{idx + 1}
                                        </span>
                                        <span className="font-mono text-[11px] text-stone-500">
                                            {item.sku}
                                        </span>
                                    </div>
                                    <div className="mt-2 font-semibold text-stone-900">
                                        {item.name}
                                    </div>
                                    <div className="mt-1 flex justify-between text-xs text-stone-600">
                                        <span>{item.total_qty} cups</span>
                                        <span className="font-semibold text-stone-900">
                                            ${item.total_revenue_usd}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                {/* Order History Table */}
                <section className="rounded-xl border border-stone-200 bg-white shadow-sm">
                    <div className="flex flex-col gap-3 border-b border-stone-200 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <h2 className="text-base font-bold text-stone-900">
                            Order History ({orders.length})
                        </h2>
                        <form
                            onSubmit={handleSearchSubmit}
                            className="flex flex-wrap items-center gap-2"
                        >
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Order # or Queue #..."
                                className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm focus:border-amber-600 focus:outline-none"
                            />
                            <select
                                value={status}
                                onChange={(e) => {
                                    setStatus(e.target.value);
                                    applyFilters({ status: e.target.value });
                                }}
                                className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
                            >
                                <option value="">All Status</option>
                                <option value="completed">Completed</option>
                                <option value="voided">Voided</option>
                            </select>
                            <select
                                value={paymentMethod}
                                onChange={(e) => {
                                    setPaymentMethod(e.target.value);
                                    applyFilters({ payment_method: e.target.value });
                                }}
                                className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
                            >
                                <option value="">All Payments</option>
                                <option value="cash">Cash</option>
                                <option value="khqr">KHQR</option>
                            </select>
                            <button
                                type="submit"
                                className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
                            >
                                Search
                            </button>
                        </form>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
                                <tr>
                                    <th className="px-4 py-3">Order #</th>
                                    <th className="px-4 py-3">Queue</th>
                                    <th className="px-4 py-3">Cashier</th>
                                    <th className="px-4 py-3">Payment</th>
                                    <th className="px-4 py-3 text-right">Total</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3">Time</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                                {orders.map((order) => (
                                    <tr key={order.id} className="hover:bg-stone-50/70">
                                        <td className="px-4 py-3 font-mono text-xs font-semibold text-stone-900">
                                            {order.order_number}
                                        </td>
                                        <td className="px-4 py-3 font-semibold text-stone-800">
                                            #{order.queue_number}
                                        </td>
                                        <td className="px-4 py-3 text-stone-600">
                                            {order.user?.name ?? `Staff #${order.user_id}`}
                                        </td>
                                        <td className="px-4 py-3 uppercase text-xs font-semibold text-stone-700">
                                            {order.payment_method}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="font-semibold text-stone-900">
                                                ${Number(order.total_amount).toFixed(2)}
                                            </div>
                                            <div className="text-[11px] text-stone-500">
                                                {Number(order.total_khr).toLocaleString()} ៛
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span
                                                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                                    order.status === 'completed'
                                                        ? 'bg-emerald-100 text-emerald-800'
                                                        : 'bg-rose-100 text-rose-700'
                                                }`}
                                            >
                                                {order.status}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-xs text-stone-500">
                                            {new Date(order.created_at).toLocaleTimeString([], {
                                                hour: '2-digit',
                                                minute: '2-digit',
                                            })}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="inline-flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedOrder(order)}
                                                    className="rounded border border-stone-300 px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
                                                >
                                                    Receipt
                                                </button>
                                                {isAdmin && order.status === 'completed' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleVoidOrder(order)}
                                                        className="rounded border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                                                    >
                                                        Void
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {orders.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={8}
                                            className="px-4 py-8 text-center text-sm text-stone-500"
                                        >
                                            No orders found for this filter.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>

            {/* Receipt Modal (Print Layout prints ONLY this receipt) */}
            {selectedOrder && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:static print:bg-transparent print:p-0">
                    <div className="w-full max-w-md rounded-2xl bg-stone-50 p-5 shadow-xl print:max-w-none print:rounded-none print:bg-white print:p-0 print:shadow-none">
                        <div className="mb-4 flex items-center justify-between print:hidden">
                            <h3 className="text-base font-bold text-stone-900">
                                Receipt Preview
                            </h3>
                            <div className="flex items-center gap-2">
                                <Link
                                    href={`/admin/orders/${selectedOrder.id}/receipt`}
                                    className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
                                >
                                    Full Page
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => window.print()}
                                    className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                                >
                                    Print Receipt
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedOrder(null)}
                                    className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100"
                                >
                                    Close
                                </button>
                            </div>
                        </div>

                        <ReceiptView order={selectedOrder} />
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
