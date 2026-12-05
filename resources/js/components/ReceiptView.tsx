import type { Order } from '../types/pos';

interface ReceiptViewProps {
    order: Order;
}

export default function ReceiptView({ order }: ReceiptViewProps) {
    const formattedDate = new Date(order.created_at).toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    });

    return (
        <div className="mx-auto w-full max-w-[340px] rounded-lg border border-stone-200 bg-white p-5 font-mono text-xs text-stone-900 shadow-sm print:max-w-[80mm] print:rounded-none print:border-0 print:p-2 print:shadow-none">
            <div className="border-b border-dashed border-stone-400 pb-3 text-center">
                <div className="text-base font-bold tracking-wider">COFFEE SHOP POS</div>
                <div className="text-[11px] text-stone-600">
                    Walk-In Coffee & Pastry Bar
                </div>
                <div className="text-[11px] text-stone-600">
                    1 USD = {Number(order.exchange_rate).toLocaleString()} KHR
                </div>
            </div>

            {order.status === 'voided' && (
                <div className="my-2 border-2 border-rose-600 py-1 text-center text-sm font-bold tracking-widest text-rose-600">
                    *** VOIDED ***
                </div>
            )}

            <div className="space-y-1 border-b border-dashed border-stone-400 py-3">
                <div className="flex justify-between">
                    <span>Order #:</span>
                    <span className="font-semibold">{order.order_number}</span>
                </div>
                <div className="flex justify-between">
                    <span>Queue #:</span>
                    <span className="text-sm font-bold">#{order.queue_number}</span>
                </div>
                <div className="flex justify-between">
                    <span>Date:</span>
                    <span>{formattedDate}</span>
                </div>
                <div className="flex justify-between">
                    <span>Cashier:</span>
                    <span>{order.user?.name ?? `Staff #${order.user_id}`}</span>
                </div>
            </div>

            <div className="border-b border-dashed border-stone-400 py-3">
                <div className="mb-2 flex justify-between font-bold">
                    <span>ITEM</span>
                    <span>TOTAL</span>
                </div>
                <div className="space-y-2">
                    {order.items.map((item) => (
                        <div key={item.id}>
                            <div className="flex justify-between gap-2">
                                <span className="font-medium">
                                    {item.quantity}x {item.product?.name ?? `Item #${item.product_id}`}
                                </span>
                                <span className="shrink-0">
                                    ${Number(item.line_total).toFixed(2)}
                                </span>
                            </div>
                            <div className="flex justify-between text-[11px] text-stone-600">
                                <span>
                                    {item.options_note
                                        ? item.options_note
                                        : `@ $${Number(item.unit_price).toFixed(2)}`}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <div className="space-y-1 border-b border-dashed border-stone-400 py-3">
                <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span>${Number(order.subtotal).toFixed(2)}</span>
                </div>
                {Number(order.discount_amount) > 0 && (
                    <div className="flex justify-between text-rose-700">
                        <span>Discount:</span>
                        <span>-${Number(order.discount_amount).toFixed(2)}</span>
                    </div>
                )}
                <div className="flex justify-between pt-1 text-sm font-bold">
                    <span>TOTAL (USD):</span>
                    <span>${Number(order.total_amount).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold">
                    <span>TOTAL (KHR):</span>
                    <span>{Number(order.total_khr).toLocaleString()} ៛</span>
                </div>
            </div>

            <div className="space-y-1 border-b border-dashed border-stone-400 py-3">
                <div className="flex justify-between">
                    <span>Payment:</span>
                    <span className="font-bold uppercase">{order.payment_method}</span>
                </div>
                {order.payment_method === 'cash' && (
                    <>
                        <div className="flex justify-between">
                            <span>Cash Tendered:</span>
                            <span>${Number(order.cash_tendered ?? 0).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between font-semibold">
                            <span>Change Due:</span>
                            <span>${Number(order.change_due).toFixed(2)}</span>
                        </div>
                    </>
                )}
            </div>

            <div className="pt-3 text-center text-[11px] text-stone-600">
                <div>Thank you for your order!</div>
                <div>Please check your queue number #{order.queue_number}</div>
            </div>
        </div>
    );
}
