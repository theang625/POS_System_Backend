<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CategoryController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $quary = Category::orderBy('name');

        if ($request -> boolean('with_counts')){
            $quary -> withCount('products');
        }

        return response() -> json($quary -> get());
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $data = $request -> validate([
            'name' => 'required|string|max:100|unique:categories,name',
        ]);

        return response() -> json(Category::create($data), 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(Category $category)
    {
        return response() -> json($category -> loadCount('products'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Category $category)
    {
        $data = $request -> validate([
            'name' => ['required', 'string', 'max:100', Rule::unique('categories', 'name')->ignore($category->id)],
        ]);

        $category -> update($data);

        return response() -> json($category);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Category $category)
    {
        // products.category_id has no cascade, so deleting a used category would crash

        if ($category -> products() -> exists()){
            return response() -> json([
                'message' => 'Cannot delete a category that still has products.'
            ], 409);
        }

        $category -> delete();

        return response() -> noContent();
    }
}
