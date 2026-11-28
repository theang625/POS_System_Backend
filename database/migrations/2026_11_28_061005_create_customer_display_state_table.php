<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('customer_display_state', function (Blueprint $table) {
            $table->unsignedInteger('id')->primary();
            $table->string('status', 25)->default('idle');
            $table->json('cart_json')->nullable();
            $table->decimal('total_usd', 10, 2)->default(0.00);
            $table->integer('total_khr')->default(0);
            $table->integer('queue_number')->nullable();
            $table->timestamp('updated_at')->useCurrent()->useCurrentOnUpdate();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('customer_display_state');
    }
};
