<?php

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

it('requires authentication to view categories', function () {
    $this->getJson('/api/v1/categories')->assertUnauthorized();
});

it('allows cashiers to list and view categories but forbids mutations', function () {
    $category = Category::factory()->create(['name' => 'Coffee']);
    Product::factory()->for($category)->create();

    Sanctum::actingAs(User::factory()->cashier()->create());

    $this->getJson('/api/v1/categories?with_counts=1')
        ->assertOk()
        ->assertJsonFragment(['name' => 'Coffee', 'products_count' => 1]);

    $this->getJson("/api/v1/categories/{$category->id}")
        ->assertOk()
        ->assertJsonPath('products_count', 1);

    $this->postJson('/api/v1/categories', ['name' => 'Tea'])->assertForbidden();
});

it('allows an admin to create, update, and delete empty categories', function () {
    Sanctum::actingAs(User::factory()->admin()->create());

    $created = $this->postJson('/api/v1/categories', ['name' => 'Bakery'])
        ->assertCreated()
        ->assertJsonPath('name', 'Bakery');

    $categoryId = $created->json('id');

    $this->putJson("/api/v1/categories/{$categoryId}", ['name' => 'Pastry'])
        ->assertOk()
        ->assertJsonPath('name', 'Pastry');

    $this->deleteJson("/api/v1/categories/{$categoryId}")
        ->assertNoContent();

    $this->assertDatabaseMissing('categories', ['id' => $categoryId]);
});

it('prevents deleting a category that still has products with 409', function () {
    $category = Category::factory()->create(['name' => 'Coffee']);
    Product::factory()->for($category)->create();

    Sanctum::actingAs(User::factory()->admin()->create());

    $this->deleteJson("/api/v1/categories/{$category->id}")
        ->assertStatus(409)
        ->assertJsonPath('message', 'Cannot delete a category that still has products.');
});
