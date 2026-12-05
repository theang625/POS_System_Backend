import { Head, Link } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import AppLayout from '../../layouts/AppLayout';
import type { Category, Order, Product } from '../../types/pos';

interface PosPageProps {
    categories: Category[];
    products: Product[];
}

interface CartItem {
    key: string;
    product_id: number;
    name: string;
    unit_price: number;
    quantity: number;
    options_note: string;
}

const EXCHANGE_RATE = 4100;

function getXsrfToken(): string {
    const match = document.cookie.match(/XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

export default function PosIndex({ categories, products: initialProducts }: PosPageProps) {
    const [products, setProducts] = useState<Product[]>(initialProducts);
    const [selectedCategory, setSelectedCategory] = useState<number | 'all'>('all');
    const [search, setSearch] = useState('');
    const [cart, setCart] = useState<CartItem[]>([]);
    const [discount, setDiscount] = useState('0');
    const [paymentMethod, setPaymentMethod] = useState<'cash' | 'khqr'>('cash');
    const [cashTendered, setCashTendered] = useState('');
    const [isAwaitingPayment, setIsAwaitingPayment] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

    // Quick options modal
    const [optionProduct, setOptionProduct] = useState<Product | null>(null);
    const [size, setSize] = useState('Medium');
    const [sugar, setSugar] = useState('50% Sugar');
    const [ice, setIce] = useState('Normal Ice');

    const filteredProducts = useMemo(() => {
        return products.filter((p) => {
            if (selectedCategory !== 'all' && p.category_id !== selectedCategory) {
                return false;
            }
            if (search.trim() !== '') {
                const term = search.toLowerCase();
                return (
                    p.name.toLowerCase().includes(term) ||
                    p.sku.toLowerCase().includes(term)
                );
            }
            return true;
        });
    }, [products, selectedCategory, search]);

    const subtotal = useMemo(
        () => cart.reduce((sum, item) => sum + item.unit_price * item.quantity, 0),
        [cart]
    );

    const discountAmount = Math.min(subtotal, Math.max(0, Number(discount) || 0));
    const totalUsd = Math.max(0, Number((subtotal - discountAmount).toFixed(2)));
    const totalKhr = Math.round(totalUsd * EXCHANGE_RATE);
    const tenderedAmount = Number(cashTendered) || 0;
    const changeDue = Math.max(0, Number((tenderedAmount - totalUsd).toFixed(2)));

    // Sync cart to Customer Display whenever cart, total, or awaitingPayment changes
    useEffect(() => {
        if (completedOrder) {
            return;
        }

        const status =
            cart.length === 0
                ? 'idle'
                : isAwaitingPayment
                  ? 'awaiting_payment'
                  : 'ordering';

        void fetch('/pos/display', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-XSRF-TOKEN': getXsrfToken(),
            },
            body: JSON.stringify({
                status,
                cart_json: cart.map((item) => ({
                    product_id: item.product_id,
                    name: item.name,
                    quantity: item.quantity,
                    unit_price: item.unit_price,
                    options_note: item.options_note || null,
                })),
                total_usd: totalUsd,
            }),
        });
    }, [cart, totalUsd, isAwaitingPayment, completedOrder]);

    const openOptionsModal = (product: Product) => {
        if (product.stock_qty <= 0) {
            setErrorMsg(`${product.name} is out of stock.`);
            return;
        }
        setErrorMsg(null);
        setOptionProduct(product);
        setSize('Medium');
        setSugar('50% Sugar');
        setIce('Normal Ice');
    };

    const addToCartWithOptions = () => {
        if (!optionProduct) {
            return;
        }
        const optionsNote = `${size}, ${sugar}, ${ice}`;
        const key = `${optionProduct.id}::${optionsNote}`;

        setCart((prev) => {
            const existing = prev.find((i) => i.key === key);
            if (existing) {
                return prev.map((i) =>
                    i.key === key ? { ...i, quantity: i.quantity + 1 } : i
                );
            }
            return [
                ...prev,
                {
                    key,
                    product_id: optionProduct.id,
                    name: optionProduct.name,
                    unit_price: Number(optionProduct.price),
                    quantity: 1,
                    options_note: optionsNote,
                },
            ];
        });

        setOptionProduct(null);
        setCompletedOrder(null);
        setIsAwaitingPayment(false);
    };

    const updateQty = (key: string, delta: number) => {
        setCart((prev) =>
            prev
                .map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i))
                .filter((i) => i.quantity > 0)
        );
    };

    const handleCheckout = async () => {
        if (cart.length === 0) {
            return;
        }
        setErrorMsg(null);
        setSubmitting(true);

        try {
            const res = await fetch('/pos/checkout', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': getXsrfToken(),
                },
                body: JSON.stringify({
                    items: cart.map((i) => ({
                        product_id: i.product_id,
                        quantity: i.quantity,
                        options_note: i.options_note,
                    })),
                    discount_amount: discountAmount,
                    payment_method: paymentMethod,
                    cash_tendered: paymentMethod === 'cash' ? tenderedAmount : null,
                }),
            });

            const data = await res.json();

            if (!res.ok) {
                const firstError = data.errors
                    ? (Object.values(data.errors).flat()[0] as string)
                    : data.message;
                setErrorMsg(firstError || 'Checkout failed.');
                return;
            }

            // Deduct stock locally in UI
            setProducts((prev) =>
                prev.map((p) => {
                    const orderedQty = cart
                        .filter((c) => c.product_id === p.id)
                        .reduce((s, c) => s + c.quantity, 0);
                    return orderedQty > 0
                        ? { ...p, stock_qty: Math.max(0, p.stock_qty - orderedQty) }
                        : p;
                })
            );

            setCompletedOrder(data);
            setCart([]);
            setDiscount('0');
            setCashTendered('');
            setIsAwaitingPayment(false);
        } catch {
            setErrorMsg('Network error during checkout.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleNewOrder = async () => {
        setCompletedOrder(null);
        setCart([]);
        setDiscount('0');
        setCashTendered('');
        setIsAwaitingPayment(false);
        await fetch('/pos/display/reset', {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'X-XSRF-TOKEN': getXsrfToken(),
            },
        });
    };

    return (
        <AppLayout title="Cashier POS Terminal">
            <Head title="Cashier POS" />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Left: Menu Grid */}
                <div className="space-y-4 lg:col-span-7 xl:col-span-8">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-3 shadow-sm">
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={() => setSelectedCategory('all')}
                                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                    selectedCategory === 'all'
                                        ? 'bg-amber-600 text-white'
                                        : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                                }`}
                            >
                                All
                            </button>
                            {categories.map((cat) => (
                                <button
                                    key={cat.id}
                                    type="button"
                                    onClick={() => setSelectedCategory(cat.id)}
                                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                        selectedCategory === cat.id
                                            ? 'bg-amber-600 text-white'
                                            : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                                    }`}
                                >
                                    {cat.name}
                                </button>
                            ))}
                        </div>

                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search drink..."
                            className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-sm sm:w-52 focus:border-amber-600 focus:outline-none"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                        {filteredProducts.map((product) => {
                            const outOfStock = product.stock_qty <= 0;
                            return (
                                <button
                                    key={product.id}
                                    type="button"
                                    disabled={outOfStock}
                                    onClick={() => openOptionsModal(product)}
                                    className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                                        outOfStock
                                            ? 'cursor-not-allowed border-stone-200 bg-stone-100 opacity-60'
                                            : 'border-stone-200 bg-white shadow-sm hover:border-amber-500 hover:shadow'
                                    }`}
                                >
                                    <div>
                                        <div className="flex items-center justify-between text-[11px] text-stone-400">
                                            <span className="font-mono">{product.sku}</span>
                                            <span>{product.category?.name}</span>
                                        </div>
                                        <div className="mt-1.5 font-semibold text-stone-900">
                                            {product.name}
                                        </div>
                                    </div>

                                    <div className="mt-3 flex items-center justify-between">
                                        <span className="text-base font-bold text-amber-700">
                                            ${Number(product.price).toFixed(2)}
                                        </span>
                                        <span
                                            className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                                                outOfStock
                                                    ? 'bg-rose-100 text-rose-700'
                                                    : product.stock_qty <= product.low_stock_limit
                                                      ? 'bg-amber-100 text-amber-800'
                                                      : 'bg-stone-100 text-stone-600'
                                            }`}
                                        >
                                            {outOfStock ? 'Out' : `${product.stock_qty} left`}
                                        </span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Right: Cart & Checkout */}
                <div className="lg:col-span-5 xl:col-span-4">
                    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
                        <div className="mb-3 flex items-center justify-between border-b border-stone-200 pb-3">
                            <h2 className="text-base font-bold text-stone-900">
                                Current Order
                            </h2>
                            {cart.length > 0 && (
                                <button
                                    type="button"
                                    onClick={handleNewOrder}
                                    className="text-xs font-medium text-rose-600 hover:underline"
                                >
                                    Clear Cart
                                </button>
                            )}
                        </div>

                        {errorMsg && (
                            <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                                {errorMsg}
                            </div>
                        )}

                        {completedOrder ? (
                            <div className="space-y-4 py-4 text-center">
                                <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-700">
                                    ✓
                                </div>
                                <div>
                                    <div className="text-xs uppercase tracking-wider text-stone-500">
                                        Order Completed
                                    </div>
                                    <div className="mt-1 text-3xl font-extrabold text-amber-600">
                                        Queue #{completedOrder.queue_number}
                                    </div>
                                    <div className="mt-1 font-mono text-xs text-stone-600">
                                        {completedOrder.order_number}
                                    </div>
                                </div>

                                <div className="flex flex-col gap-2">
                                    <Link
                                        href={`/admin/orders/${completedOrder.id}/receipt`}
                                        className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                                    >
                                        View / Print Receipt
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={handleNewOrder}
                                        className="rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
                                    >
                                        Next Customer (Reset Screen)
                                    </button>
                                </div>
                            </div>
                        ) : cart.length === 0 ? (
                            <div className="py-10 text-center text-sm text-stone-400">
                                Tap a drink to start an order.
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                                    {cart.map((item) => (
                                        <div
                                            key={item.key}
                                            className="flex items-start justify-between gap-2 rounded-lg border border-stone-100 bg-stone-50 p-2.5"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="text-sm font-semibold text-stone-900">
                                                    {item.name}
                                                </div>
                                                <div className="text-[11px] text-stone-500">
                                                    {item.options_note}
                                                </div>
                                                <div className="mt-1 text-xs font-medium text-amber-700">
                                                    ${(item.unit_price * item.quantity).toFixed(2)}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => updateQty(item.key, -1)}
                                                    className="h-6 w-6 rounded border border-stone-300 bg-white text-xs font-bold"
                                                >
                                                    -
                                                </button>
                                                <span className="w-5 text-center text-xs font-semibold">
                                                    {item.quantity}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => updateQty(item.key, 1)}
                                                    className="h-6 w-6 rounded border border-stone-300 bg-white text-xs font-bold"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="space-y-2 border-t border-stone-200 pt-3 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-stone-600">Subtotal</span>
                                        <span className="font-medium">${subtotal.toFixed(2)}</span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-stone-600">Discount ($)</span>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.25"
                                            value={discount}
                                            onChange={(e) => setDiscount(e.target.value)}
                                            className="w-24 rounded border border-stone-300 px-2 py-1 text-right text-xs"
                                        />
                                    </div>
                                    <div className="flex justify-between text-base font-bold text-stone-900">
                                        <span>Total (USD)</span>
                                        <span>${totalUsd.toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between text-sm font-semibold text-amber-700">
                                        <span>Total (KHR)</span>
                                        <span>{totalKhr.toLocaleString()} ៛</span>
                                    </div>
                                </div>

                                {/* Payment Method */}
                                <div className="space-y-2 border-t border-stone-200 pt-3">
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setPaymentMethod('cash');
                                                setIsAwaitingPayment(false);
                                            }}
                                            className={`rounded-lg border py-2 text-xs font-semibold ${
                                                paymentMethod === 'cash'
                                                    ? 'border-amber-600 bg-amber-50 text-amber-800'
                                                    : 'border-stone-300 text-stone-700'
                                            }`}
                                        >
                                            Cash
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setPaymentMethod('khqr');
                                                setIsAwaitingPayment(true);
                                            }}
                                            className={`rounded-lg border py-2 text-xs font-semibold ${
                                                paymentMethod === 'khqr'
                                                    ? 'border-amber-600 bg-amber-50 text-amber-800'
                                                    : 'border-stone-300 text-stone-700'
                                            }`}
                                        >
                                            KHQR (Show QR)
                                        </button>
                                    </div>

                                    {paymentMethod === 'cash' && (
                                        <div className="space-y-2 rounded-lg bg-stone-50 p-2.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-medium text-stone-600">
                                                    Cash Tendered ($)
                                                </span>
                                                <input
                                                    type="number"
                                                    step="0.50"
                                                    min="0"
                                                    value={cashTendered}
                                                    onChange={(e) => setCashTendered(e.target.value)}
                                                    placeholder={totalUsd.toFixed(2)}
                                                    className="w-24 rounded border border-stone-300 bg-white px-2 py-1 text-right text-sm font-semibold"
                                                />
                                            </div>
                                            <div className="flex justify-between text-xs font-semibold text-emerald-700">
                                                <span>Change Due:</span>
                                                <span>${changeDue.toFixed(2)}</span>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={handleCheckout}
                                    className="w-full rounded-lg bg-amber-600 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-60"
                                >
                                    {submitting
                                        ? 'Processing...'
                                        : `Complete ${paymentMethod.toUpperCase()} Checkout`}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Drink Options Modal */}
            {optionProduct && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
                        <h3 className="text-lg font-bold text-stone-900">
                            {optionProduct.name}
                        </h3>
                        <p className="text-xs text-stone-500">
                            ${Number(optionProduct.price).toFixed(2)} • Select quick options
                        </p>

                        <div className="mt-4 space-y-3">
                            <div>
                                <div className="mb-1 text-xs font-semibold uppercase text-stone-500">
                                    Size
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    {['Medium', 'Large'].map((opt) => (
                                        <button
                                            key={opt}
                                            type="button"
                                            onClick={() => setSize(opt)}
                                            className={`rounded-lg border py-1.5 text-xs font-medium ${
                                                size === opt
                                                    ? 'border-amber-600 bg-amber-50 text-amber-800'
                                                    : 'border-stone-300 text-stone-700'
                                            }`}
                                        >
                                            {opt}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <div className="mb-1 text-xs font-semibold uppercase text-stone-500">
                                    Sugar Level
                                </div>
                                <div className="grid grid-cols-3 gap-1.5">
                                    {['0% Sugar', '50% Sugar', '100% Sugar'].map((opt) => (
                                        <button
                                            key={opt}
                                            type="button"
                                            onClick={() => setSugar(opt)}
                                            className={`rounded-lg border py-1.5 text-xs font-medium ${
                                                sugar === opt
                                                    ? 'border-amber-600 bg-amber-50 text-amber-800'
                                                    : 'border-stone-300 text-stone-700'
                                            }`}
                                        >
                                            {opt}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <div className="mb-1 text-xs font-semibold uppercase text-stone-500">
                                    Ice Level
                                </div>
                                <div className="grid grid-cols-3 gap-1.5">
                                    {['Less Ice', 'Normal Ice', 'Hot'].map((opt) => (
                                        <button
                                            key={opt}
                                            type="button"
                                            onClick={() => setIce(opt)}
                                            className={`rounded-lg border py-1.5 text-xs font-medium ${
                                                ice === opt
                                                    ? 'border-amber-600 bg-amber-50 text-amber-800'
                                                    : 'border-stone-300 text-stone-700'
                                            }`}
                                        >
                                            {opt}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setOptionProduct(null)}
                                className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-medium text-stone-700"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={addToCartWithOptions}
                                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                            >
                                Add to Order
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
