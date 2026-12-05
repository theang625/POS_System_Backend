<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Product;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class AdminReportController extends Controller
{
    /**
     * Render the Sales Dashboard, Top 5 Drinks, and Order History page.
     */
    public function index(Request $request): Response
    {
        $date = $request->string('date', now()->toDateString())->toString();
        $status = $request->string('status', '')->toString();
        $paymentMethod = $request->string('payment_method', '')->toString();
        $search = trim($request->string('search', '')->toString());

        $baseOrderQuery = Order::query();
        if ($date !== 'all') {
            $baseOrderQuery->whereDate('created_at', $date);
        }

        $completedQuery = (clone $baseOrderQuery)->where('status', 'completed');
        $orderCount = (clone $completedQuery)->count();
        $voidedCount = (clone $baseOrderQuery)->where('status', 'voided')->count();
        $totalRevenueUsd = (float) (clone $completedQuery)->sum('total_amount');
        $totalRevenueKhr = (int) (clone $completedQuery)->sum('total_khr');
        $cashRevenueUsd = (float) (clone $completedQuery)->where('payment_method', 'cash')->sum('total_amount');
        $khqrRevenueUsd = (float) (clone $completedQuery)->where('payment_method', 'khqr')->sum('total_amount');
        $cashOrderCount = (clone $completedQuery)->where('payment_method', 'cash')->count();
        $khqrOrderCount = (clone $completedQuery)->where('payment_method', 'khqr')->count();

        $summary = [
            'date' => $date,
            'total_revenue_usd' => number_format($totalRevenueUsd, 2, '.', ''),
            'total_revenue_khr' => $totalRevenueKhr,
            'order_count' => $orderCount,
            'voided_count' => $voidedCount,
            'average_order_usd' => $orderCount > 0
                ? number_format($totalRevenueUsd / $orderCount, 2, '.', '')
                : '0.00',
            'cash_revenue_usd' => number_format($cashRevenueUsd, 2, '.', ''),
            'khqr_revenue_usd' => number_format($khqrRevenueUsd, 2, '.', ''),
            'cash_order_count' => $cashOrderCount,
            'khqr_order_count' => $khqrOrderCount,
        ];

        $topQuery = DB::table('order_items')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->join('products', 'order_items.product_id', '=', 'products.id')
            ->where('orders.status', 'completed');

        if ($date !== 'all') {
            $topQuery->whereDate('orders.created_at', $date);
        }

        $topProducts = $topQuery
            ->select(
                'products.id as product_id',
                'products.sku',
                'products.name',
                DB::raw('SUM(order_items.quantity) as total_qty'),
                DB::raw('SUM(order_items.line_total) as total_revenue_usd')
            )
            ->groupBy('products.id', 'products.sku', 'products.name')
            ->orderByDesc('total_qty')
            ->orderByDesc('total_revenue_usd')
            ->limit(5)
            ->get()
            ->map(fn ($row) => [
                'product_id' => (int) $row->product_id,
                'sku' => $row->sku,
                'name' => $row->name,
                'total_qty' => (int) $row->total_qty,
                'total_revenue_usd' => number_format((float) $row->total_revenue_usd, 2, '.', ''),
            ]);

        $ordersQuery = (clone $baseOrderQuery)
            ->with(['user:id,name,role', 'items.product:id,sku,name'])
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        if ($status !== '') {
            $ordersQuery->where('status', $status);
        }

        if ($paymentMethod !== '') {
            $ordersQuery->where('payment_method', $paymentMethod);
        }

        if ($search !== '') {
            $ordersQuery->where(function ($q) use ($search): void {
                $q->whereRaw('LOWER(order_number) LIKE ?', ['%'.strtolower($search).'%']);
                if (ctype_digit($search)) {
                    $q->orWhere('queue_number', (int) $search);
                }
            });
        }

        return Inertia::render('Admin/Reports', [
            'filters' => [
                'date' => $date,
                'status' => $status,
                'payment_method' => $paymentMethod,
                'search' => $search,
            ],
            'summary' => $summary,
            'topProducts' => $topProducts,
            'orders' => $ordersQuery->get(),
        ]);
    }

    /**
     * Render a dedicated printable receipt view for an order.
     */
    public function receipt(Order $order): Response
    {
        return Inertia::render('Admin/Receipt', [
            'order' => $order->load(['user:id,name,role', 'items.product:id,sku,name']),
        ]);
    }

    /**
     * Void a completed order and restore product stock (Admin only).
     */
    public function void(Order $order): RedirectResponse
    {
        $alreadyVoided = DB::transaction(function () use ($order): bool {
            $lockedOrder = Order::lockForUpdate()->findOrFail($order->id);

            if ($lockedOrder->status === 'voided') {
                return true;
            }

            foreach ($lockedOrder->items()->orderBy('product_id')->get() as $item) {
                Product::whereKey($item->product_id)->increment('stock_qty', $item->quantity);
            }

            $lockedOrder->update(['status' => 'voided']);

            return false;
        });

        if ($alreadyVoided) {
            return back()->withErrors([
                'order' => 'Order is already voided.',
            ]);
        }

        return back()->with('success', "Order {$order->order_number} voided and stock restored.");
    }
}
