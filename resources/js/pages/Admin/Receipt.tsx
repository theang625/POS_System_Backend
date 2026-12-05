import { Head, Link } from '@inertiajs/react';
import ReceiptView from '../../components/ReceiptView';
import AppLayout from '../../layouts/AppLayout';
import type { Order } from '../../types/pos';

interface ReceiptPageProps {
    order: Order;
}

export default function Receipt({ order }: ReceiptPageProps) {
    return (
        <AppLayout title={`Receipt ${order.order_number}`}>
            <Head title={`Receipt ${order.order_number}`} />

            <div className="mx-auto mb-6 flex max-w-[340px] items-center justify-between print:hidden">
                <Link
                    href="/admin/reports"
                    className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
                >
                    ← Back to Reports
                </Link>
                <button
                    type="button"
                    onClick={() => window.print()}
                    className="rounded-lg bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                >
                    Print Receipt
                </button>
            </div>

            <ReceiptView order={order} />
        </AppLayout>
    );
}
