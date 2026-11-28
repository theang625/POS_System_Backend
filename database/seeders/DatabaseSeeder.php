<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\CustomerDisplayState;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // 1. Users (Admin & Cashier)
        $admin = User::updateOrCreate(
            ['email' => 'admin@coffeeshop.com'],
            [
                'name' => 'Nhim Dara',
                'password' => Hash::make('password123'),
                'role' => 'admin',
                'is_active' => true,
            ]
        );

        $cashier = User::updateOrCreate(
            ['email' => 'cashier@coffeeshop.com'],
            [
                'name' => 'Thorn Chhuntheang',
                'password' => Hash::make('password123'),
                'role' => 'cashier',
                'is_active' => true,
            ]
        );

        // 2. Categories
        $categoryNames = ['Coffee', 'Tea', 'Smoothies', 'Pastry'];
        $categories = [];
        foreach ($categoryNames as $name) {
            $categories[$name] = Category::firstOrCreate(['name' => $name]);
        }

        // 3. Products
        $productsData = [
            [
                'category' => 'Coffee',
                'sku' => 'COF-01',
                'name' => 'Iced Americano',
                'price' => 2.50,
                'stock_qty' => 50,
                'low_stock_limit' => 5,
                'image_url' => null,
                'is_active' => true,
            ],
            [
                'category' => 'Coffee',
                'sku' => 'LAT-01',
                'name' => 'Iced Latte',
                'price' => 3.25,
                'stock_qty' => 45,
                'low_stock_limit' => 5,
                'image_url' => null,
                'is_active' => true,
            ],
            [
                'category' => 'Coffee',
                'sku' => 'CAP-01',
                'name' => 'Hot Cappuccino',
                'price' => 3.00,
                'stock_qty' => 35,
                'low_stock_limit' => 5,
                'image_url' => null,
                'is_active' => true,
            ],
            [
                'category' => 'Coffee',
                'sku' => 'MOC-01',
                'name' => 'Iced Caramel Macchiato',
                'price' => 3.75,
                'stock_qty' => 4,
                'low_stock_limit' => 5,
                'image_url' => null,
                'is_active' => true,
            ],
            [
                'category' => 'Tea',
                'sku' => 'TEA-01',
                'name' => 'Matcha Latte',
                'price' => 3.50,
                'stock_qty' => 30,
                'low_stock_limit' => 5,
                'image_url' => null,
                'is_active' => true,
            ],
            [
                'category' => 'Tea',
                'sku' => 'TEA-02',
                'name' => 'Thai Milk Tea',
                'price' => 2.75,
                'stock_qty' => 40,
                'low_stock_limit' => 5,
                'image_url' => null,
                'is_active' => true,
            ],
            [
                'category' => 'Smoothies',
                'sku' => 'SMO-01',
                'name' => 'Mango Passion Smoothie',
                'price' => 3.75,
                'stock_qty' => 20,
                'low_stock_limit' => 5,
                'image_url' => null,
                'is_active' => true,
            ],
            [
                'category' => 'Pastry',
                'sku' => 'PAS-01',
                'name' => 'Butter Croissant',
                'price' => 2.25,
                'stock_qty' => 15,
                'low_stock_limit' => 5,
                'image_url' => null,
                'is_active' => true,
            ],
        ];

        $products = [];
        foreach ($productsData as $item) {
            $categoryId = $categories[$item['category']]->id;
            $products[$item['sku']] = Product::updateOrCreate(
                ['sku' => $item['sku']],
                [
                    'category_id' => $categoryId,
                    'name' => $item['name'],
                    'price' => $item['price'],
                    'stock_qty' => $item['stock_qty'],
                    'low_stock_limit' => $item['low_stock_limit'],
                    'image_url' => $item['image_url'],
                    'is_active' => $item['is_active'],
                ]
            );
        }

        // 4. Customer Display State (single row id = 1)
        CustomerDisplayState::updateOrCreate(
            ['id' => 1],
            [
                'status' => 'idle',
                'cart_json' => [],
                'total_usd' => 0.00,
                'total_khr' => 0,
                'queue_number' => null,
            ]
        );

        // 5. Sample Orders & 6. Order Items
        $order1 = Order::firstOrCreate(
            ['order_number' => 'ORD-20261128-01'],
            [
                'queue_number' => 101,
                'user_id' => $cashier->id,
                'subtotal' => 5.75,
                'discount_amount' => 0.00,
                'total_amount' => 5.75,
                'exchange_rate' => 4100.00,
                'total_khr' => 23575,
                'payment_method' => 'cash',
                'cash_tendered' => 10.00,
                'change_due' => 4.25,
                'status' => 'completed',
            ]
        );

        if ($order1->items()->count() === 0) {
            OrderItem::create([
                'order_id' => $order1->id,
                'product_id' => $products['LAT-01']->id,
                'quantity' => 1,
                'unit_price' => 3.25,
                'options_note' => 'Large, 50% Sugar, Less Ice',
                'line_total' => 3.25,
            ]);
            OrderItem::create([
                'order_id' => $order1->id,
                'product_id' => $products['COF-01']->id,
                'quantity' => 1,
                'unit_price' => 2.50,
                'options_note' => 'Medium, 0% Sugar, Normal Ice',
                'line_total' => 2.50,
            ]);
        }

        $order2 = Order::firstOrCreate(
            ['order_number' => 'ORD-20261128-02'],
            [
                'queue_number' => 102,
                'user_id' => $admin->id,
                'subtotal' => 5.75,
                'discount_amount' => 0.50,
                'total_amount' => 5.25,
                'exchange_rate' => 4100.00,
                'total_khr' => 21525,
                'payment_method' => 'khqr',
                'cash_tendered' => null,
                'change_due' => 0.00,
                'status' => 'completed',
            ]
        );

        if ($order2->items()->count() === 0) {
            OrderItem::create([
                'order_id' => $order2->id,
                'product_id' => $products['TEA-01']->id,
                'quantity' => 1,
                'unit_price' => 3.50,
                'options_note' => 'Medium, 75% Sugar, Less Ice',
                'line_total' => 3.50,
            ]);
            OrderItem::create([
                'order_id' => $order2->id,
                'product_id' => $products['PAS-01']->id,
                'quantity' => 1,
                'unit_price' => 2.25,
                'options_note' => null,
                'line_total' => 2.25,
            ]);
        }
    }
}
