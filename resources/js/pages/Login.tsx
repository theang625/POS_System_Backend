import { Head, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';

export default function Login() {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        post('/login');
    };

    const fillDemo = (email: string) => {
        setData({
            ...data,
            email,
            password: 'password123',
        });
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-stone-100 px-4">
            <Head title="Staff Login" />
            <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
                <div className="mb-6 text-center">
                    <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-amber-600 text-xl text-white">
                        ☕
                    </div>
                    <h1 className="text-xl font-bold text-stone-900">Coffee Shop POS</h1>
                    <p className="mt-1 text-sm text-stone-500">
                        Staff & Admin Portal Login
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label
                            htmlFor="email"
                            className="mb-1 block text-sm font-medium text-stone-700"
                        >
                            Email
                        </label>
                        <input
                            id="email"
                            type="email"
                            required
                            autoFocus
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            placeholder="admin@coffeeshop.com"
                            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20 focus:outline-none"
                        />
                        {errors.email && (
                            <p className="mt-1 text-xs text-rose-600">{errors.email}</p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="password"
                            className="mb-1 block text-sm font-medium text-stone-700"
                        >
                            Password
                        </label>
                        <input
                            id="password"
                            type="password"
                            required
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            placeholder="••••••••"
                            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20 focus:outline-none"
                        />
                        {errors.password && (
                            <p className="mt-1 text-xs text-rose-600">{errors.password}</p>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-60"
                    >
                        {processing ? 'Signing in...' : 'Sign In'}
                    </button>
                </form>

                <div className="mt-6 rounded-lg border border-stone-200 bg-stone-50 p-3">
                    <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
                        Demo Accounts (password: password123)
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => fillDemo('admin@coffeeshop.com')}
                            className="rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
                        >
                            Fill Admin
                        </button>
                        <button
                            type="button"
                            onClick={() => fillDemo('cashier@coffeeshop.com')}
                            className="rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
                        >
                            Fill Cashier
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
