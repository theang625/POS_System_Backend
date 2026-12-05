import { Head, router } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import AppLayout from '../../layouts/AppLayout';
import type { Category, Product } from '../../types/pos';

interface ProductsPageProps {
    products: Product[];
    categories: Category[];
}

interface ProductFormState {
    category_id: string;
    sku: string;
    name: string;
    price: string;
    stock_qty: string;
    low_stock_limit: string;
    image_url: string;
    is_active: boolean;
}

export default function Products({ products, categories }: ProductsPageProps) {
    const [search, setSearch] = useState('');
    const [categoryFilter, setCategoryFilter] = useState<string>('all');
    const [lowStockOnly, setLowStockOnly] = useState(false);

    // Product modal state
    const [editingProduct, setEditingProduct] = useState<Product | null>(null);
    const [isProductModalOpen, setIsProductModalOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState<ProductFormState>({
        category_id: categories[0]?.id ? String(categories[0].id) : '',
        sku: '',
        name: '',
        price: '',
        stock_qty: '0',
        low_stock_limit: '5',
        image_url: '',
        is_active: true,
    });

    // Category inline management
    const [newCategoryName, setNewCategoryName] = useState('');
    const [editingCategoryId, setEditingCategoryId] = useState<number | null>(null);
    const [editingCategoryName, setEditingCategoryName] = useState('');

    const lowStockProducts = useMemo(
        () => products.filter((p) => p.is_active && p.is_low_stock),
        [products]
    );

    const filteredProducts = useMemo(() => {
        return products.filter((product) => {
            if (categoryFilter !== 'all' && String(product.category_id) !== categoryFilter) {
                return false;
            }
            if (lowStockOnly && !product.is_low_stock) {
                return false;
            }
            if (search.trim() !== '') {
                const term = search.toLowerCase();
                return (
                    product.name.toLowerCase().includes(term) ||
                    product.sku.toLowerCase().includes(term)
                );
            }
            return true;
        });
    }, [products, categoryFilter, lowStockOnly, search]);

    const openCreateModal = () => {
        setEditingProduct(null);
        setForm({
            category_id: categories[0]?.id ? String(categories[0].id) : '',
            sku: '',
            name: '',
            price: '',
            stock_qty: '20',
            low_stock_limit: '5',
            image_url: '',
            is_active: true,
        });
        setIsProductModalOpen(true);
    };

    const openEditModal = (product: Product) => {
        setEditingProduct(product);
        setForm({
            category_id: String(product.category_id),
            sku: product.sku,
            name: product.name,
            price: String(product.price),
            stock_qty: String(product.stock_qty),
            low_stock_limit: String(product.low_stock_limit),
            image_url: product.image_url ?? '',
            is_active: product.is_active,
        });
        setIsProductModalOpen(true);
    };

    const handleSaveProduct = (e: FormEvent) => {
        e.preventDefault();
        setSubmitting(true);

        const payload = {
            category_id: Number(form.category_id),
            sku: form.sku.trim(),
            name: form.name.trim(),
            price: Number(form.price),
            stock_qty: Number(form.stock_qty),
            low_stock_limit: Number(form.low_stock_limit),
            image_url: form.image_url.trim() || null,
            is_active: form.is_active,
        };

        const options = {
            preserveScroll: true,
            onFinish: () => setSubmitting(false),
            onSuccess: () => setIsProductModalOpen(false),
        };

        if (editingProduct) {
            router.put(`/admin/products/${editingProduct.id}`, payload, options);
        } else {
            router.post('/admin/products', payload, options);
        }
    };

    const handleQuickRestock = (product: Product, delta: number) => {
        const nextQty = Math.max(0, product.stock_qty + delta);
        router.put(
            `/admin/products/${product.id}`,
            { stock_qty: nextQty },
            { preserveScroll: true }
        );
    };

    const handleToggleActive = (product: Product) => {
        router.put(
            `/admin/products/${product.id}`,
            { is_active: !product.is_active },
            { preserveScroll: true }
        );
    };

    const handleDeleteProduct = (product: Product) => {
        if (!confirm(`Delete "${product.name}" (${product.sku})?`)) {
            return;
        }
        router.delete(`/admin/products/${product.id}`, { preserveScroll: true });
    };

    const handleAddCategory = (e: FormEvent) => {
        e.preventDefault();
        if (!newCategoryName.trim()) {
            return;
        }
        router.post(
            '/admin/categories',
            { name: newCategoryName.trim() },
            {
                preserveScroll: true,
                onSuccess: () => setNewCategoryName(''),
            }
        );
    };

    const handleUpdateCategory = (category: Category) => {
        if (!editingCategoryName.trim()) {
            return;
        }
        router.put(
            `/admin/categories/${category.id}`,
            { name: editingCategoryName.trim() },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setEditingCategoryId(null);
                    setEditingCategoryName('');
                },
            }
        );
    };

    const handleDeleteCategory = (category: Category) => {
        if (!confirm(`Delete category "${category.name}"?`)) {
            return;
        }
        router.delete(`/admin/categories/${category.id}`, { preserveScroll: true });
    };

    return (
        <AppLayout title="Admin Menu & Stock Management">
            <Head title="Menu & Stock" />

            <div className="space-y-6">
                {/* Header & Low Stock Alert */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-stone-900">
                            Menu & Stock Management
                        </h1>
                        <p className="text-sm text-stone-500">
                            Manage drinks, prices, categories, and stock quantities.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center justify-center rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700"
                    >
                        + Add New Drink
                    </button>
                </div>

                {lowStockProducts.length > 0 && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <div className="text-sm font-semibold text-amber-900">
                                    Low Stock Alert ({lowStockProducts.length} item
                                    {lowStockProducts.length > 1 ? 's' : ''})
                                </div>
                                <div className="mt-1 text-xs text-amber-800">
                                    {lowStockProducts
                                        .map((p) => `${p.name} (${p.stock_qty} left)`)
                                        .join(' • ')}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setLowStockOnly((prev) => !prev)}
                                className="rounded-md border border-amber-400 bg-white px-3 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
                            >
                                {lowStockOnly ? 'Show All Items' : 'Filter Low Stock'}
                            </button>
                        </div>
                    </div>
                )}

                {/* Category Management */}
                <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
                    <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-600">
                            Categories ({categories.length})
                        </h2>
                        <form onSubmit={handleAddCategory} className="flex gap-2">
                            <input
                                type="text"
                                value={newCategoryName}
                                onChange={(e) => setNewCategoryName(e.target.value)}
                                placeholder="New category name..."
                                className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm focus:border-amber-600 focus:outline-none"
                            />
                            <button
                                type="submit"
                                className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
                            >
                                Add Category
                            </button>
                        </form>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {categories.map((cat) => (
                            <div
                                key={cat.id}
                                className="flex items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm"
                            >
                                {editingCategoryId === cat.id ? (
                                    <>
                                        <input
                                            type="text"
                                            value={editingCategoryName}
                                            onChange={(e) => setEditingCategoryName(e.target.value)}
                                            className="w-32 rounded border border-stone-300 bg-white px-2 py-0.5 text-xs"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => handleUpdateCategory(cat)}
                                            className="text-xs font-semibold text-emerald-700 hover:underline"
                                        >
                                            Save
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setEditingCategoryId(null)}
                                            className="text-xs text-stone-500 hover:underline"
                                        >
                                            Cancel
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <span className="font-medium text-stone-800">
                                            {cat.name}
                                        </span>
                                        <span className="rounded bg-stone-200 px-1.5 py-0.5 text-[11px] text-stone-600">
                                            {cat.products_count ?? 0}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditingCategoryId(cat.id);
                                                setEditingCategoryName(cat.name);
                                            }}
                                            className="text-xs text-amber-700 hover:underline"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteCategory(cat)}
                                            className="text-xs text-rose-600 hover:underline"
                                        >
                                            Delete
                                        </button>
                                    </>
                                )}
                            </div>
                        ))}
                    </div>
                </section>

                {/* Filters & Product Table */}
                <section className="rounded-xl border border-stone-200 bg-white shadow-sm">
                    <div className="flex flex-col gap-3 border-b border-stone-200 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-1 flex-wrap items-center gap-3">
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search by drink name or SKU..."
                                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm sm:w-64 focus:border-amber-600 focus:outline-none"
                            />
                            <select
                                value={categoryFilter}
                                onChange={(e) => setCategoryFilter(e.target.value)}
                                className="rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
                            >
                                <option value="all">All Categories</option>
                                {categories.map((cat) => (
                                    <option key={cat.id} value={String(cat.id)}>
                                        {cat.name}
                                    </option>
                                ))}
                            </select>
                            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-stone-700">
                                <input
                                    type="checkbox"
                                    checked={lowStockOnly}
                                    onChange={(e) => setLowStockOnly(e.target.checked)}
                                    className="rounded border-stone-300 text-amber-600"
                                />
                                Low stock only
                            </label>
                        </div>
                        <div className="text-xs text-stone-500">
                            Showing {filteredProducts.length} of {products.length} products
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
                                <tr>
                                    <th className="px-4 py-3">SKU</th>
                                    <th className="px-4 py-3">Drink Name</th>
                                    <th className="px-4 py-3">Category</th>
                                    <th className="px-4 py-3 text-right">Price (USD)</th>
                                    <th className="px-4 py-3">Stock</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                                {filteredProducts.map((product) => (
                                    <tr key={product.id} className="hover:bg-stone-50/70">
                                        <td className="px-4 py-3 font-mono text-xs text-stone-600">
                                            {product.sku}
                                        </td>
                                        <td className="px-4 py-3 font-medium text-stone-900">
                                            {product.name}
                                        </td>
                                        <td className="px-4 py-3 text-stone-600">
                                            {product.category?.name ?? '—'}
                                        </td>
                                        <td className="px-4 py-3 text-right font-semibold text-stone-900">
                                            ${Number(product.price).toFixed(2)}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handleQuickRestock(product, -1)}
                                                    className="h-6 w-6 rounded border border-stone-300 text-xs font-bold hover:bg-stone-100"
                                                    title="Decrease stock by 1"
                                                >
                                                    -
                                                </button>
                                                <span className="w-8 text-center font-semibold">
                                                    {product.stock_qty}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleQuickRestock(product, 1)}
                                                    className="h-6 w-6 rounded border border-stone-300 text-xs font-bold hover:bg-stone-100"
                                                    title="Increase stock by 1"
                                                >
                                                    +
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleQuickRestock(product, 10)}
                                                    className="rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                                                    title="Restock +10"
                                                >
                                                    +10
                                                </button>
                                                {product.stock_qty === 0 ? (
                                                    <span className="rounded bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                                        OUT
                                                    </span>
                                                ) : product.is_low_stock ? (
                                                    <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                                        LOW
                                                    </span>
                                                ) : null}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <button
                                                type="button"
                                                onClick={() => handleToggleActive(product)}
                                                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                                    product.is_active
                                                        ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                                        : 'bg-stone-200 text-stone-600 hover:bg-stone-300'
                                                }`}
                                            >
                                                {product.is_active ? 'Active' : 'Hidden'}
                                            </button>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="inline-flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(product)}
                                                    className="rounded border border-stone-300 px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteProduct(product)}
                                                    className="rounded border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {filteredProducts.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={7}
                                            className="px-4 py-8 text-center text-sm text-stone-500"
                                        >
                                            No products match the current filters.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>

            {/* Add / Edit Product Modal */}
            {isProductModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-lg font-bold text-stone-900">
                                {editingProduct ? 'Edit Drink' : 'Add New Drink'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setIsProductModalOpen(false)}
                                className="text-sm text-stone-500 hover:text-stone-800"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSaveProduct} className="space-y-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-semibold uppercase text-stone-600">
                                        Category
                                    </label>
                                    <select
                                        required
                                        value={form.category_id}
                                        onChange={(e) =>
                                            setForm({ ...form, category_id: e.target.value })
                                        }
                                        className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                                    >
                                        {categories.map((cat) => (
                                            <option key={cat.id} value={String(cat.id)}>
                                                {cat.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-semibold uppercase text-stone-600">
                                        SKU
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={form.sku}
                                        onChange={(e) => setForm({ ...form, sku: e.target.value })}
                                        placeholder="LAT-01"
                                        className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold uppercase text-stone-600">
                                    Drink Name
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={form.name}
                                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    placeholder="Iced Latte"
                                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                                />
                            </div>

                            <div className="grid grid-cols-3 gap-3">
                                <div>
                                    <label className="mb-1 block text-xs font-semibold uppercase text-stone-600">
                                        Price ($)
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        required
                                        value={form.price}
                                        onChange={(e) => setForm({ ...form, price: e.target.value })}
                                        className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold uppercase text-stone-600">
                                        Stock Qty
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        required
                                        value={form.stock_qty}
                                        onChange={(e) =>
                                            setForm({ ...form, stock_qty: e.target.value })
                                        }
                                        className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold uppercase text-stone-600">
                                        Low Limit
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        required
                                        value={form.low_stock_limit}
                                        onChange={(e) =>
                                            setForm({ ...form, low_stock_limit: e.target.value })
                                        }
                                        className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold uppercase text-stone-600">
                                    Image URL (Optional)
                                </label>
                                <input
                                    type="text"
                                    value={form.image_url}
                                    onChange={(e) =>
                                        setForm({ ...form, image_url: e.target.value })
                                    }
                                    placeholder="https://..."
                                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                                />
                            </div>

                            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-stone-700">
                                <input
                                    type="checkbox"
                                    checked={form.is_active}
                                    onChange={(e) =>
                                        setForm({ ...form, is_active: e.target.checked })
                                    }
                                    className="rounded border-stone-300 text-amber-600"
                                />
                                Visible on Cashier POS menu
                            </label>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsProductModalOpen(false)}
                                    className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                                >
                                    {submitting ? 'Saving...' : 'Save Drink'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
