<?php

use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;

beforeEach(function () {
    $this->withoutVite();
});

it('handles web login, role redirects, and logout', function () {
    $admin = User::factory()->admin()->create(['password' => 'secret123']);
    $cashier = User::factory()->create(['role' => 'cashier', 'password' => 'secret123']);
    $disabled = User::factory()->inactive()->create(['password' => 'secret123']);

    $this->get('/login')->assertOk();

    // Disabled user cannot log in
    $this->post('/login', [
        'email' => $disabled->email,
        'password' => 'secret123',
    ])->assertSessionHasErrors('email');

    // Cashier logs in -> redirected to /admin/reports
    $this->post('/login', [
        'email' => $cashier->email,
        'password' => 'secret123',
    ])->assertRedirect('/admin/reports');
    $this->get('/')->assertRedirect('/admin/reports');

    $this->post('/logout')->assertRedirect('/login');

    // Admin logs in -> redirected to /admin/products
    $this->post('/login', [
        'email' => $admin->email,
        'password' => 'secret123',
    ])->assertRedirect('/admin/products');
    $this->get('/')->assertRedirect('/admin/products');
});

it('allows public customer display and cashier pos checkout flow', function () {
    $cashier = User::factory()->create(['role' => 'cashier']);
    $product = Product::factory()->create(['price' => 3.00, 'stock_qty' => 10]);

    // Public customer display
    $this->get('/customer-display')->assertOk();

    // POS routes require auth
    $this->get('/pos')->assertRedirect('/login');

    $this->actingAs($cashier);
    $this->get('/pos')->assertOk();

    $this->putJson('/pos/display', [
        'status' => 'ordering',
        'cart_json' => [
            [
                'product_id' => $product->id,
                'name' => $product->name,
                'quantity' => 2,
                'unit_price' => 3.00,
                'options_note' => 'Medium, 50% Sugar',
            ],
        ],
        'total_usd' => 6.00,
    ])->assertOk()->assertJsonPath('status', 'ordering');

    $checkout = $this->postJson('/pos/checkout', [
        'items' => [
            ['product_id' => $product->id, 'quantity' => 2, 'options_note' => 'Medium, 50% Sugar'],
        ],
        'discount_amount' => 0,
        'payment_method' => 'cash',
        'cash_tendered' => 10.00,
    ]);

    $checkout->assertCreated()->assertJsonPath('total_amount', '6.00');
    expect($product->fresh()->stock_qty)->toBe(8);

    $this->postJson('/pos/display/reset')->assertOk()->assertJsonPath('status', 'idle');
});

it('enforces admin role on menu, stock, categories, and order void web routes', function () {
    $admin = User::factory()->admin()->create();
    $cashier = User::factory()->create(['role' => 'cashier']);
    $category = Category::factory()->create();
    $product = Product::factory()->create([
        'category_id' => $category->id,
        'stock_qty' => 10,
        'price' => 4.00,
    ]);
    $order = Order::factory()->create([
        'user_id' => $cashier->id,
        'total_amount' => 8.00,
        'total_khr' => 32800,
    ]);
    OrderItem::factory()->create([
        'order_id' => $order->id,
        'product_id' => $product->id,
        'quantity' => 2,
        'unit_price' => 4.00,
        'line_total' => 8.00,
    ]);

    // Cashier can view reports & receipt, but gets 403 on admin mutations
    $this->actingAs($cashier);
    $this->get('/admin/reports')->assertOk();
    $this->get("/admin/orders/{$order->id}/receipt")->assertOk();
    $this->get('/admin/products')->assertForbidden();
    $this->post('/admin/products', [])->assertForbidden();
    $this->put("/admin/products/{$product->id}", [])->assertForbidden();
    $this->delete("/admin/products/{$product->id}")->assertForbidden();
    $this->post('/admin/categories', [])->assertForbidden();
    $this->post("/admin/orders/{$order->id}/void")->assertForbidden();

    // Admin can manage categories, products, and void orders (restoring stock)
    $this->actingAs($admin);
    $this->get('/admin/products')->assertOk();

    $this->post('/admin/categories', ['name' => 'Iced Blended'])->assertRedirect();
    $newCat = Category::where('name', 'Iced Blended')->firstOrFail();
    $this->put("/admin/categories/{$newCat->id}", ['name' => 'Frappe'])->assertRedirect();
    $this->delete("/admin/categories/{$newCat->id}")->assertRedirect();

    $this->post('/admin/products', [
        'category_id' => $category->id,
        'sku' => 'WEB-01',
        'name' => 'Web Mocha',
        'price' => 3.75,
        'stock_qty' => 15,
        'low_stock_limit' => 5,
        'is_active' => true,
    ])->assertRedirect();

    $createdProduct = Product::where('sku', 'WEB-01')->firstOrFail();
    $this->put("/admin/products/{$createdProduct->id}", ['stock_qty' => 25])->assertRedirect();
    expect($createdProduct->fresh()->stock_qty)->toBe(25);
    $this->delete("/admin/products/{$createdProduct->id}")->assertRedirect();

    $this->post("/admin/orders/{$order->id}/void")->assertRedirect();
    expect($order->fresh()->status)->toBe('voided');
    expect($product->fresh()->stock_qty)->toBe(12);
});
