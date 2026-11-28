<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    /**
     * List menu products with optional category, search, active, and low-stock filters.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Product::with('category:id,name')->orderBy('id');

        if ($request->filled('category_id')) {
            $query->where('category_id', $request->integer('category_id'));
        }

        if ($request->filled('search')) {
            $term = '%'.strtolower($request->string('search')->toString()).'%';
            $query->where(function ($q) use ($term): void {
                $q->whereRaw('LOWER(name) LIKE ?', [$term])
                    ->orWhereRaw('LOWER(sku) LIKE ?', [$term]);
            });
        }

        if ($request->boolean('active_only')) {
            $query->where('is_active', true);
        }

        if ($request->boolean('low_stock')) {
            $query->whereColumn('stock_qty', '<=', 'low_stock_limit');
        }

        $products = $query->get()->map(fn (Product $product) => $this->formatProduct($product));

        return response()->json([
            'data' => $products,
        ]);
    }

    /**
     * Create a new menu product (Admin only).
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'sku' => ['required', 'string', 'max:50', 'unique:products,sku'],
            'name' => ['required', 'string', 'max:150'],
            'price' => ['required', 'numeric', 'min:0'],
            'stock_qty' => ['sometimes', 'integer', 'min:0'],
            'low_stock_limit' => ['sometimes', 'integer', 'min:0'],
            'image_url' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $product = Product::create($validated)->load('category:id,name');

        return response()->json([
            'message' => 'Product created successfully.',
            'data' => $this->formatProduct($product),
        ], 201);
    }

    /**
     * Show a single product.
     */
    public function show(Product $product): JsonResponse
    {
        $product->load('category:id,name');

        return response()->json([
            'data' => $this->formatProduct($product),
        ]);
    }

    /**
     * Update an existing product (Admin only).
     */
    public function update(Request $request, Product $product): JsonResponse
    {
        $validated = $request->validate([
            'category_id' => ['sometimes', 'integer', 'exists:categories,id'],
            'sku' => ['sometimes', 'string', 'max:50', Rule::unique('products', 'sku')->ignore($product->id)],
            'name' => ['sometimes', 'string', 'max:150'],
            'price' => ['sometimes', 'numeric', 'min:0'],
            'stock_qty' => ['sometimes', 'integer', 'min:0'],
            'low_stock_limit' => ['sometimes', 'integer', 'min:0'],
            'image_url' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $product->update($validated);
        $product->load('category:id,name');

        return response()->json([
            'message' => 'Product updated successfully.',
            'data' => $this->formatProduct($product),
        ]);
    }

    /**
     * Delete a product if it has no order history (Admin only).
     */
    public function destroy(Product $product): JsonResponse
    {
        if ($product->orderItems()->exists()) {
            return response()->json([
                'message' => 'Cannot delete product with existing order history. Set is_active to false instead.',
            ], 409);
        }

        $product->delete();

        return response()->json([
            'message' => 'Product deleted successfully.',
        ]);
    }

    /**
     * Format product payload consistently for API responses.
     *
     * @return array<string, mixed>
     */
    private function formatProduct(Product $product): array
    {
        return [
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
        ];
    }
}
