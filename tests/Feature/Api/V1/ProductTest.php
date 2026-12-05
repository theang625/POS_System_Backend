<?php

use App\Models\Category;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

it('lists products with category, search, active, and low-stock filters', function () {
    $coffee = Category::factory()->create(['name' => 'Coffee']);
    $tea = Category::factory()->create(['name' => 'Tea']);

    Product::factory()->for($coffee)->create(['name' => 'Iced Latte', 'sku' => 'LAT-01', 'stock_qty' => 20, 'low_stock_limit' => 5]);
    Product::factory()->for($coffee)->lowStock()->create(['name' => 'Hot Espresso', 'sku' => 'ESP-01']);
    Product::factory()->for($tea)->inactive()->create(['name' => 'Old Tea', 'sku' => 'TEA-99']);

    Sanctum::actingAs(User::factory()->cashier()->create());

    $this->getJson('/api/v1/products?active_only=1&category_id='.$coffee->id)
        ->assertOk()
        ->assertJsonCount(2, 'data');

    $this->getJson('/api/v1/products?low_stock=1')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.sku', 'ESP-01');

    $this->getJson('/api/v1/products?search=latte')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.sku', 'LAT-01');
});

it('forbids cashiers from creating, updating, or deleting products', function () {
    $product = Product::factory()->create();
    Sanctum::actingAs(User::factory()->cashier()->create());

    $this->postJson('/api/v1/products', [])->assertForbidden();
    $this->putJson("/api/v1/products/{$product->id}", ['name' => 'X'])->assertForbidden();
    $this->deleteJson("/api/v1/products/{$product->id}")->assertForbidden();
});

it('allows an admin to create, update, and delete unused products', function () {
    $category = Category::factory()->create();
    Sanctum::actingAs(User::factory()->admin()->create());

    $created = $this->postJson('/api/v1/products', [
        'category_id' => $category->id,
        'sku' => 'COF-10',
        'name' => 'Flat White',
        'price' => 3.50,
        'stock_qty' => 15,
        'low_stock_limit' => 5,
    ])->assertCreated()
        ->assertJsonPath('data.sku', 'COF-10');

    $productId = $created->json('data.id');

    $this->putJson("/api/v1/products/{$productId}", [
        'price' => 4.00,
    ])->assertOk()
        ->assertJsonPath('data.price', '4.00');

    $this->deleteJson("/api/v1/products/{$productId}")->assertOk();
    $this->assertDatabaseMissing('products', ['id' => $productId]);
});

it('prevents deleting a product with existing order history with 409', function () {
    $product = Product::factory()->create();
    OrderItem::factory()->for($product)->create();

    Sanctum::actingAs(User::factory()->admin()->create());

    $this->deleteJson("/api/v1/products/{$product->id}")
        ->assertStatus(409)
        ->assertJsonPath('message', 'Cannot delete product with existing order history. Set is_active to false instead.');
});
