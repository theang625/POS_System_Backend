<?php

namespace Database\Factories;

use App\Models\Order;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Order>
 */
class OrderFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $queue = fake()->unique()->numberBetween(1, 9999);

        return [
            'order_number' => 'ORD-'.now()->format('Ymd').'-'.str_pad((string) $queue, 3, '0', STR_PAD_LEFT),
            'queue_number' => $queue,
            'user_id' => User::factory(),
            'subtotal' => 5.00,
            'discount_amount' => 0.00,
            'total_amount' => 5.00,
            'exchange_rate' => 4100.00,
            'total_khr' => 20500,
            'payment_method' => 'cash',
            'cash_tendered' => 10.00,
            'change_due' => 5.00,
            'status' => 'completed',
        ];
    }

    /**
     * Indicate that the order has been voided.
     */
    public function voided(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => 'voided',
        ]);
    }
}
