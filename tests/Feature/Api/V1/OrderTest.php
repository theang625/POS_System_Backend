<?php

use App\Models\CustomerDisplayState;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

it('requires authentication for all order endpoints', function () {
    $order = Order::factory()->create();

    $this->getJson('/api/v1/orders')->assertUnauthorized();
    $this->getJson("/api/v1/orders/{$order->id}")->assertUnauthorized();
    $this->postJson('/api/v1/orders', [])->assertUnauthorized();
    $this->postJson("/api/v1/orders/{$order->id}/void")->assertUnauthorized();
});

it('completes a cash checkout, deducts stock, assigns queue number, and updates customer display', function () {
    CustomerDisplayState::updateOrCreate(['id' => 1], [
        'status' => 'awaiting_payment',
        'cart_json' => [],
        'total_usd' => 0,
        'total_khr' => 0,
        'queue_number' => null,
    ]);

    $cashier = User::factory()->cashier()->create();
    $latte = Product::factory()->create(['price' => 3.25, 'stock_qty' => 10]);
    $croissant = Product::factory()->create(['price' => 2.25, 'stock_qty' => 5]);

    Sanctum::actingAs($cashier);

    $response = $this->postJson('/api/v1/orders', [
        'items' => [
            ['product_id' => $latte->id, 'quantity' => 2, 'options_note' => 'Less Ice'],
            ['product_id' => $croissant->id, 'quantity' => 1],
        ],
        'discount_amount' => 0.75,
        'payment_method' => 'cash',
        'cash_tendered' => 10.00,
    ]);

    // Subtotal = (3.25 * 2) + 2.25 = 8.75; Total = 8.00; KHR = 32800; Change = 2.00
    $response->assertCreated()
        ->assertJsonPath('user_id', $cashier->id)
        ->assertJsonPath('queue_number', 1)
        ->assertJsonPath('subtotal', '8.75')
        ->assertJsonPath('discount_amount', '0.75')
        ->assertJsonPath('total_amount', '8.00')
        ->assertJsonPath('total_khr', 32800)
        ->assertJsonPath('cash_tendered', '10.00')
        ->assertJsonPath('change_due', '2.00')
        ->assertJsonPath('status', 'completed');

    expect($latte->fresh()->stock_qty)->toBe(8)
        ->and($croissant->fresh()->stock_qty)->toBe(4);

    $this->assertDatabaseHas('customer_display_state', [
        'id' => 1,
        'status' => 'paid',
        'total_khr' => 32800,
        'queue_number' => 1,
    ]);
});

it('completes a khqr checkout with null cash_tendered and zero change_due', function () {
    $cashier = User::factory()->cashier()->create();
    $product = Product::factory()->create(['price' => 4.00, 'stock_qty' => 10]);

    Sanctum::actingAs($cashier);

    $this->postJson('/api/v1/orders', [
        'items' => [
            ['product_id' => $product->id, 'quantity' => 1],
        ],
        'payment_method' => 'khqr',
    ])->assertCreated()
        ->assertJsonPath('payment_method', 'khqr')
        ->assertJsonPath('cash_tendered', null)
        ->assertJsonPath('change_due', '0.00')
        ->assertJsonPath('total_khr', 16400);
});

it('rejects checkout when combined lines exceed product stock or product is inactive', function () {
    $cashier = User::factory()->cashier()->create();
    $limited = Product::factory()->create(['stock_qty' => 3]);
    $inactive = Product::factory()->inactive()->create(['stock_qty' => 10]);

    Sanctum::actingAs($cashier);

    $this->postJson('/api/v1/orders', [
        'items' => [
            ['product_id' => $limited->id, 'quantity' => 2, 'options_note' => 'Large'],
            ['product_id' => $limited->id, 'quantity' => 2, 'options_note' => 'Small'],
        ],
        'payment_method' => 'khqr',
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['items']);

    $this->postJson('/api/v1/orders', [
        'items' => [
            ['product_id' => $inactive->id, 'quantity' => 1],
        ],
        'payment_method' => 'khqr',
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['items']);
});

it('rejects cash checkout when cash tendered is less than total or discount exceeds subtotal', function () {
    $cashier = User::factory()->cashier()->create();
    $product = Product::factory()->create(['price' => 5.00, 'stock_qty' => 10]);

    Sanctum::actingAs($cashier);

    $this->postJson('/api/v1/orders', [
        'items' => [['product_id' => $product->id, 'quantity' => 1]],
        'payment_method' => 'cash',
        'cash_tendered' => 3.00,
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['cash_tendered']);

    $this->postJson('/api/v1/orders', [
        'items' => [['product_id' => $product->id, 'quantity' => 1]],
        'discount_amount' => 6.00,
        'payment_method' => 'khqr',
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['discount_amount']);
});

it('filters orders by status, payment method, and search query', function () {
    $cashier = User::factory()->cashier()->create();
    Order::factory()->for($cashier)->create([
        'order_number' => 'ORD-20261205-007',
        'queue_number' => 7,
        'payment_method' => 'khqr',
        'status' => 'completed',
    ]);
    Order::factory()->for($cashier)->voided()->create([
        'order_number' => 'ORD-20261205-008',
        'queue_number' => 8,
        'payment_method' => 'cash',
    ]);

    Sanctum::actingAs($cashier);

    $this->getJson('/api/v1/orders?status=completed&payment_method=khqr&search=7')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.order_number', 'ORD-20261205-007');
});

it('allows only admins to void an order, restores stock once, and blocks double void', function () {
    $cashier = User::factory()->cashier()->create();
    $admin = User::factory()->admin()->create();
    $product = Product::factory()->create(['stock_qty' => 10]);

    Sanctum::actingAs($cashier);
    $orderId = $this->postJson('/api/v1/orders', [
        'items' => [['product_id' => $product->id, 'quantity' => 3]],
        'payment_method' => 'khqr',
    ])->assertCreated()->json('id');

    expect($product->fresh()->stock_qty)->toBe(7);

    $this->postJson("/api/v1/orders/{$orderId}/void")->assertForbidden();

    Sanctum::actingAs($admin);
    $this->postJson("/api/v1/orders/{$orderId}/void")
        ->assertOk()
        ->assertJsonPath('status', 'voided');

    expect($product->fresh()->stock_qty)->toBe(10);

    $this->postJson("/api/v1/orders/{$orderId}/void")
        ->assertStatus(409)
        ->assertJsonPath('message', 'Order is already voided.');
});
