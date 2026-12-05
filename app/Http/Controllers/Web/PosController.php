<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Api\V1\CustomerDisplayController;
use App\Http\Controllers\Api\V1\OrderController;
use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PosController extends Controller
{
    /**
     * Render the Cashier POS Terminal page.
     */
    public function index(): Response
    {
        $categories = Category::orderBy('name')->get(['id', 'name']);

        $products = Product::with('category:id,name')
            ->where('is_active', true)
            ->orderBy('name')
            ->get()
            ->map(fn (Product $product) => [
                'id' => $product->id,
                'category_id' => $product->category_id,
                'category' => $product->category ? [
                    'id' => $product->category->id,
                    'name' => $product->category->name,
                ] : null,
                'sku' => $product->sku,
                'name' => $product->name,
                'price' => $product->price,
                'stock_qty' => $product->stock_qty,
                'low_stock_limit' => $product->low_stock_limit,
                'is_low_stock' => $product->stock_qty <= $product->low_stock_limit,
                'image_url' => $product->image_url,
                'is_active' => $product->is_active,
            ]);

        return Inertia::render('Pos/Index', [
            'categories' => $categories,
            'products' => $products,
        ]);
    }

    /**
     * Sync live cart to customer display from the web POS session.
     */
    public function syncDisplay(Request $request): JsonResponse
    {
        return app(CustomerDisplayController::class)->update($request);
    }

    /**
     * Reset customer display back to idle from the web POS session.
     */
    public function resetDisplay(): JsonResponse
    {
        return app(CustomerDisplayController::class)->reset();
    }

    /**
     * Process POS checkout atomically from the web POS session.
     */
    public function checkout(Request $request): JsonResponse
    {
        return app(OrderController::class)->store($request);
    }
}
