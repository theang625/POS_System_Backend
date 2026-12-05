<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportController extends Controller
{
    /**
     * Get daily (or all-time) sales summary in USD and KHR.
     */
    public function summary(Request $request): JsonResponse
    {
        $date = $request->string('date', now()->toDateString())->toString();

        $baseQuery = Order::query();
        if ($date !== 'all') {
            $baseQuery->whereDate('created_at', $date);
        }

        $completedQuery = (clone $baseQuery)->where('status', 'completed');
        $voidedCount = (clone $baseQuery)->where('status', 'voided')->count();

        $orderCount = (clone $completedQuery)->count();
        $totalRevenueUsd = (float) (clone $completedQuery)->sum('total_amount');
        $totalRevenueKhr = (int) (clone $completedQuery)->sum('total_khr');
        $cashRevenueUsd = (float) (clone $completedQuery)->where('payment_method', 'cash')->sum('total_amount');
        $khqrRevenueUsd = (float) (clone $completedQuery)->where('payment_method', 'khqr')->sum('total_amount');
        $cashOrderCount = (clone $completedQuery)->where('payment_method', 'cash')->count();
        $khqrOrderCount = (clone $completedQuery)->where('payment_method', 'khqr')->count();

        return response()->json([
            'data' => [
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
            ],
        ]);
    }

    /**
     * Get top 5 selling drinks for the given date (or all-time).
     */
    public function topProducts(Request $request): JsonResponse
    {
        $date = $request->string('date', now()->toDateString())->toString();

        $query = DB::table('order_items')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->join('products', 'order_items.product_id', '=', 'products.id')
            ->where('orders.status', 'completed');

        if ($date !== 'all') {
            $query->whereDate('orders.created_at', $date);
        }

        $topProducts = $query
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

        return response()->json([
            'data' => $topProducts,
        ]);
    }
}
