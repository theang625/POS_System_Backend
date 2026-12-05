import { Head } from '@inertiajs/react';
import { useEffect, useState } from 'react';

interface DisplayCartItem {
    product_id: number;
    name: string;
    quantity: number;
    unit_price: number;
    options_note?: string | null;
}

interface DisplayState {
    status: 'idle' | 'ordering' | 'awaiting_payment' | 'paid';
    cart_json: DisplayCartItem[];
    total_usd: number;
    total_khr: number;
    queue_number: number | null;
}

interface CustomerDisplayProps {
    initialState: DisplayState;
}

export default function CustomerDisplay({ initialState }: CustomerDisplayProps) {
    const [state, setState] = useState<DisplayState>(initialState);

    useEffect(() => {
        const interval = setInterval(async () => {
            try {
                const res = await fetch('/api/v1/customer-display', {
                    headers: { Accept: 'application/json' },
                });
                if (res.ok) {
                    const data = await res.json();
                    setState(data);
                }
            } catch {
                // Ignore transient polling errors
            }
        }, 1500);

        return () => clearInterval(interval);
    }, []);

    return (
        <div className="min-h-screen bg-stone-950 p-6 text-stone-100">
            <Head title="Customer Display" />

            <div className="mx-auto max-w-4xl">
                <header className="mb-8 flex items-center justify-between border-b border-stone-800 pb-4">
                    <div className="flex items-center gap-3">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-600 text-lg">
                            ☕
                        </span>
                        <div>
                            <h1 className="text-xl font-bold">Coffee Shop POS</h1>
                            <p className="text-xs text-stone-400">
                                1 USD = 4,100 KHR
                            </p>
                        </div>
                    </div>
                    <span className="rounded-full bg-stone-900 px-3 py-1 text-xs font-medium uppercase tracking-wider text-amber-400">
                        {state.status.replace('_', ' ')}
                    </span>
                </header>

                {state.status === 'idle' && (
                    <div className="rounded-2xl border border-stone-800 bg-stone-900/70 p-16 text-center">
                        <div className="text-5xl">☕</div>
                        <h2 className="mt-4 text-3xl font-bold">Welcome!</h2>
                        <p className="mt-2 text-stone-400">
                            Please tell the cashier your drink order.
                        </p>
                    </div>
                )}

                {state.status === 'paid' && (
                    <div className="rounded-2xl border border-emerald-700/50 bg-emerald-950/40 p-14 text-center">
                        <div className="text-sm font-semibold uppercase tracking-widest text-emerald-400">
                            Payment Confirmed
                        </div>
                        <div className="mt-3 text-6xl font-extrabold text-amber-400">
                            Queue #{state.queue_number}
                        </div>
                        <div className="mt-4 text-lg text-stone-200">
                            Total Paid: ${Number(state.total_usd).toFixed(2)} (
                            {Number(state.total_khr).toLocaleString()} ៛)
                        </div>
                        <p className="mt-2 text-sm text-stone-400">
                            Thank you! Your drinks are being prepared.
                        </p>
                    </div>
                )}

                {(state.status === 'ordering' || state.status === 'awaiting_payment') && (
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
                        <div className="rounded-2xl border border-stone-800 bg-stone-900 p-6 md:col-span-7">
                            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-stone-400">
                                Your Order
                            </h2>
                            <div className="space-y-3">
                                {state.cart_json.map((item, idx) => (
                                    <div
                                        key={idx}
                                        className="flex items-start justify-between border-b border-stone-800 pb-3"
                                    >
                                        <div>
                                            <div className="text-base font-semibold">
                                                {item.quantity}x {item.name}
                                            </div>
                                            {item.options_note && (
                                                <div className="text-xs text-stone-400">
                                                    {item.options_note}
                                                </div>
                                            )}
                                        </div>
                                        <div className="font-mono text-base font-semibold text-amber-400">
                                            ${(item.quantity * Number(item.unit_price)).toFixed(2)}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-4 md:col-span-5">
                            <div className="rounded-2xl border border-stone-800 bg-stone-900 p-6">
                                <div className="text-xs uppercase tracking-wider text-stone-400">
                                    Total Amount
                                </div>
                                <div className="mt-2 text-4xl font-extrabold text-white">
                                    ${Number(state.total_usd).toFixed(2)}
                                </div>
                                <div className="mt-1 text-2xl font-bold text-amber-400">
                                    {Number(state.total_khr).toLocaleString()} ៛
                                </div>
                            </div>

                            {state.status === 'awaiting_payment' && (
                                <div className="rounded-2xl border border-rose-700/50 bg-white p-6 text-center text-stone-900">
                                    <div className="inline-block rounded bg-rose-600 px-3 py-1 text-xs font-bold tracking-wider text-white">
                                        KHQR PAYMENT
                                    </div>
                                    <div className="my-4 flex justify-center">
                                        <div className="flex h-40 w-40 items-center justify-center rounded-xl border-2 border-dashed border-stone-400 bg-stone-100 font-mono text-xs text-stone-600">
                                            [ KHQR SCAN ]
                                            <br />${Number(state.total_usd).toFixed(2)}
                                        </div>
                                    </div>
                                    <div className="text-xs font-semibold text-stone-700">
                                        Scan with any Bakong / KHQR banking app
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
