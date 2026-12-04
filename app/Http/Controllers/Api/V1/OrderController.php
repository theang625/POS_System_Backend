<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    private const EXCHANGE_RATE = 4100;

    // POST /api/v1/orders  (checkout)
    public function store(Request $request)
    {
        $data = $request->validate([
            'items'                => 'required|array|min:1',
            'items.*.product_id'   => 'required|integer',
            'items.*.quantity'     => 'required|integer|min:1|max:99',
            'items.*.options_note' => 'nullable|string|max:150',
            'discount_amount'      => 'nullable|numeric|min:0',
            'payment_method'       => 'required|in:cash,khqr',
            'cash_tendered'        => 'required_if:payment_method,cash|nullable|numeric|min:0',
        ]);

        $order = DB::transaction(function () use ($data, $request) {
            // 1. Serialize checkouts so two cashiers never get the same queue number
            DB::table('customer_display_state')->where('id', 1)->lockForUpdate()->first();

            // 2. Lock all ordered products (sorted by id to avoid deadlocks)
            $lines = collect($data['items']);
            $ids   = $lines->pluck('product_id')->unique()->sort()->values();
            $products = Product::whereIn('id', $ids)->orderBy('id')->lockForUpdate()->get()->keyBy('id');

            // 3. Validate existence, is_active, stock (total qty per product,
            //    because "Latte Large" + "Latte Small" share the same stock)
            foreach ($lines->groupBy('product_id') as $pid => $group) {
                $product = $products->get($pid);
                $qty     = $group->sum('quantity');

                if (!$product || !$product->is_active) {
                    throw ValidationException::withMessages(['items' => "Product #{$pid} is not available."]);
                }
                if ($product->stock_qty < $qty) {
                    throw ValidationException::withMessages([
                        'items' => "Not enough stock for {$product->name} (available: {$product->stock_qty}).",
                    ]);
                }
            }

            // 4. Price everything from the DB, never trust prices from the client
            $orderItems = [];
            $subtotal = 0;
            foreach ($lines as $line) {
                $product   = $products[$line['product_id']];
                $lineTotal = round($product->price * $line['quantity'], 2);
                $subtotal += $lineTotal;

                $orderItems[] = [
                    'product_id'   => $product->id,
                    'quantity'     => $line['quantity'],
                    'unit_price'   => $product->price,
                    'options_note' => $line['options_note'] ?? null,
                    'line_total'   => $lineTotal,
                ];
            }

            $subtotal = round($subtotal, 2);
            $discount = round($data['discount_amount'] ?? 0, 2);
            if ($discount > $subtotal) {
                throw ValidationException::withMessages(['discount_amount' => 'Discount cannot exceed the subtotal.']);
            }

            $total    = round($subtotal - $discount, 2);
            $totalKhr = (int) round($total * self::EXCHANGE_RATE);

            // 5. Payment
            if ($data['payment_method'] === 'cash') {
                $tendered = round($data['cash_tendered'], 2);
                if ($tendered < $total) {
                    throw ValidationException::withMessages(['cash_tendered' => 'Cash given is less than the total.']);
                }
                $change = round($tendered - $total, 2);
            } else {
                $tendered = null;
                $change   = 0;
            }

            // 6. Daily queue number (safe because of the lock in step 1)
            $queue = (int) Order::whereDate('created_at', today())->max('queue_number') + 1;
            $orderNumber = 'ORD-' . now()->format('Ymd') . '-' . str_pad($queue, 3, '0', STR_PAD_LEFT);

            // 7. Save order + items
            $order = Order::create([
                'order_number'    => $orderNumber,
                'queue_number'    => $queue,
                'user_id'         => $request->user()->id,
                'subtotal'        => $subtotal,
                'discount_amount' => $discount,
                'total_amount'    => $total,
                'exchange_rate'   => self::EXCHANGE_RATE,
                'total_khr'       => $totalKhr,
                'payment_method'  => $data['payment_method'],
                'cash_tendered'   => $tendered,
                'change_due'      => $change,
                'status'          => 'completed',
            ]);
            $order->items()->createMany($orderItems);

            // 8. Deduct stock
            foreach ($lines->groupBy('product_id') as $pid => $group) {
                $products[$pid]->decrement('stock_qty', $group->sum('quantity'));
            }

            // 9. Tell the customer screen the order is paid
            DB::table('customer_display_state')->where('id', 1)->update([
                'status'       => 'paid',
                'total_usd'    => $total,
                'total_khr'    => $totalKhr,
                'queue_number' => $queue,
                'updated_at'   => now(),
            ]);

            return $order;
        });

        return response()->json($order->load('user', 'items.product'), 201);
    }

    // GET /api/v1/orders
    public function index(Request $request)
    {
        $q = Order::with('user')->latest();

        if ($request->filled('from'))           $q->whereDate('created_at', '>=', $request->from);
        if ($request->filled('to'))             $q->whereDate('created_at', '<=', $request->to);
        if ($request->filled('status'))         $q->where('status', $request->status);
        if ($request->filled('payment_method')) $q->where('payment_method', $request->payment_method);
        if ($request->filled('user_id'))        $q->where('user_id', $request->user_id);

        if ($request->filled('search')) {
            $s = $request->search;
            $q->where(function ($w) use ($s) {
                $w->where('order_number', 'like', "%{$s}%");
                if (ctype_digit($s)) $w->orWhere('queue_number', (int) $s);
            });
        }

        $perPage = min($request->integer('per_page', 15), 100);

        return response()->json($q->paginate($perPage));
    }

    // GET /api/v1/orders/{order}
    public function show(Order $order)
    {
        return response()->json($order->load('user', 'items.product'));
    }

    // POST /api/v1/orders/{order}/void  (Admin)
    public function void(Order $order)
    {
        return DB::transaction(function () use ($order) {
            // re-fetch with a lock so two voids can't run at once
            $order = Order::lockForUpdate()->findOrFail($order->id);

            if ($order->status === 'voided') {
                return response()->json(['message' => 'Order is already voided.'], 409);
            }

            foreach ($order->items()->orderBy('product_id')->get() as $item) {
                Product::whereKey($item->product_id)->increment('stock_qty', $item->quantity);
            }

            $order->update(['status' => 'voided']);

            return response()->json($order->load('user', 'items.product'));
        });
    }
}
