<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

class CategoryController extends Controller
{
    /**
     * Display a listing of categories.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Category::orderBy('name');

        if ($request->boolean('with_counts')) {
            $query->withCount('products');
        }

        return response()->json($query->get());
    }

    /**
     * Store a newly created category.
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100', 'unique:categories,name'],
        ]);

        return response()->json(Category::create($data), 201);
    }

    /**
     * Display the specified category.
     */
    public function show(Category $category): JsonResponse
    {
        return response()->json($category->loadCount('products'));
    }

    /**
     * Update the specified category.
     */
    public function update(Request $request, Category $category): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100', Rule::unique('categories', 'name')->ignore($category->id)],
        ]);

        $category->update($data);

        return response()->json($category);
    }

    /**
     * Remove the specified category if it has no products.
     */
    public function destroy(Category $category): JsonResponse|Response
    {
        // products.category_id uses restrictOnDelete, so return 409 instead of a DB error.
        if ($category->products()->exists()) {
            return response()->json([
                'message' => 'Cannot delete a category that still has products.',
            ], 409);
        }

        $category->delete();

        return response()->noContent();
    }
}
