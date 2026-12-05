<?php

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

it('returns daily sales summary and top 5 products while excluding voided orders', function () {
    $cashier = User::factory()->create(['role' => 'cashier']);
    Sanctum::actingAs($cashier);

    $latte = Product::factory()->create(['name' => 'Iced Latte', 'price' => 3.50]);
    $americano = Product::factory()->create(['name' => 'Iced Americano', 'price' => 2.50]);

    $completedCash = Order::factory()->create([
        'user_id' => $cashier->id,
        'subtotal' => 7.00,
        'discount_amount' => 0.00,
        'total_amount' => 7.00,
        'total_khr' => 28700,
        'payment_method' => 'cash',
        'status' => 'completed',
    ]);
    OrderItem::factory()->create([
        'order_id' => $completedCash->id,
        'product_id' => $latte->id,
        'quantity' => 2,
        'unit_price' => 3.50,
        'line_total' => 7.00,
    ]);

    $completedKhqr = Order::factory()->create([
        'user_id' => $cashier->id,
        'subtotal' => 2.50,
        'discount_amount' => 0.00,
        'total_amount' => 2.50,
        'total_khr' => 10250,
        'payment_method' => 'khqr',
        'cash_tendered' => null,
        'change_due' => 0.00,
        'status' => 'completed',
    ]);
    OrderItem::factory()->create([
        'order_id' => $completedKhqr->id,
        'product_id' => $americano->id,
        'quantity' => 1,
        'unit_price' => 2.50,
        'line_total' => 2.50,
    ]);

    $voided = Order::factory()->voided()->create([
        'user_id' => $cashier->id,
        'total_amount' => 50.00,
        'total_khr' => 205000,
    ]);
    OrderItem::factory()->create([
        'order_id' => $voided->id,
        'product_id' => $americano->id,
        'quantity' => 10,
        'unit_price' => 5.00,
        'line_total' => 50.00,
    ]);

    $summary = $this->getJson('/api/v1/reports/summary');
    $summary->assertOk()
        ->assertJsonPath('data.order_count', 2)
        ->assertJsonPath('data.voided_count', 1)
        ->assertJsonPath('data.total_revenue_usd', '9.50')
        ->assertJsonPath('data.total_revenue_khr', 38950)
        ->assertJsonPath('data.cash_revenue_usd', '7.00')
        ->assertJsonPath('data.khqr_revenue_usd', '2.50');

    $top = $this->getJson('/api/v1/reports/top-products');
    $top->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.product_id', $latte->id)
        ->assertJsonPath('data.0.total_qty', 2);
});

it('requires authentication for report endpoints', function () {
    $this->getJson('/api/v1/reports/summary')->assertUnauthorized();
    $this->getJson('/api/v1/reports/top-products')->assertUnauthorized();
});
