import { Link, router, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import type { SharedPageProps } from '../types/pos';

interface AppLayoutProps {
    children: ReactNode;
    title?: string;
}

export default function AppLayout({ children, title }: AppLayoutProps) {
    const { auth, flash, errors } = usePage<SharedPageProps>().props;
    const user = auth.user;
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';

    const errorMessages = Object.values(errors ?? {}).filter(Boolean);

    const handleLogout = () => {
        router.post('/logout');
    };

    return (
        <div className="min-h-screen bg-stone-100 text-stone-900 print:bg-white">
            <header className="bg-stone-900 text-stone-100 shadow-sm print:hidden">
                <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
                    <div className="flex items-center gap-6">
                        <div className="flex items-center gap-2">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-amber-600 text-sm font-bold text-white">
                                ☕
                            </span>
                            <div>
                                <div className="text-sm font-semibold tracking-wide">
                                    Coffee Shop POS
                                </div>
                                {title && (
                                    <div className="text-xs text-stone-400">{title}</div>
                                )}
                            </div>
                        </div>

                        {user && (
                            <nav className="flex items-center gap-2">
                                <Link
                                    href="/pos"
                                    className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                                        currentPath.startsWith('/pos')
                                            ? 'bg-amber-600 text-white'
                                            : 'text-stone-300 hover:bg-stone-800 hover:text-white'
                                    }`}
                                >
                                    Cashier POS
                                </Link>
                                {user.role === 'admin' && (
                                    <Link
                                        href="/admin/products"
                                        className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                                            currentPath.startsWith('/admin/products')
                                                ? 'bg-amber-600 text-white'
                                                : 'text-stone-300 hover:bg-stone-800 hover:text-white'
                                        }`}
                                    >
                                        Menu & Stock
                                    </Link>
                                )}
                                <Link
                                    href="/admin/reports"
                                    className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                                        currentPath.startsWith('/admin/reports') ||
                                        currentPath.startsWith('/admin/orders')
                                            ? 'bg-amber-600 text-white'
                                            : 'text-stone-300 hover:bg-stone-800 hover:text-white'
                                    }`}
                                >
                                    Orders & Reports
                                </Link>
                                <a
                                    href="/customer-display"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="rounded-md px-3 py-1.5 text-sm font-medium text-stone-300 transition hover:bg-stone-800 hover:text-white"
                                >
                                    Customer Screen ↗
                                </a>
                            </nav>
                        )}
                    </div>

                    {user && (
                        <div className="flex items-center gap-3">
                            <div className="hidden text-right sm:block">
                                <div className="text-sm font-medium text-white">
                                    {user.name}
                                </div>
                                <div className="text-xs uppercase tracking-wider text-amber-400">
                                    {user.role}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="rounded-md border border-stone-700 px-3 py-1.5 text-xs font-medium text-stone-200 transition hover:bg-stone-800"
                            >
                                Logout
                            </button>
                        </div>
                    )}
                </div>
            </header>

            <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 print:max-w-none print:p-0">
                {flash?.success && (
                    <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 print:hidden">
                        {flash.success}
                    </div>
                )}

                {errorMessages.length > 0 && (
                    <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 print:hidden">
                        {errorMessages.map((msg, idx) => (
                            <div key={idx}>{msg}</div>
                        ))}
                    </div>
                )}

                {children}
            </main>
        </div>
    );
}
