<?php

use App\Http\Controllers\Web\AdminProductController;
use App\Http\Controllers\Web\AdminReportController;
use App\Http\Controllers\Web\AuthController;
use App\Http\Controllers\Web\CustomerDisplayPageController;
use App\Http\Controllers\Web\PosController;
use App\Http\Middleware\EnsureAdminRole;
use App\Http\Middleware\EnsureUserIsActive;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/', function (Request $request) {
    if ($request->user()) {
        return redirect($request->user()->isAdmin() ? '/admin/products' : '/admin/reports');
    }

    return redirect('/login');
})->name('home');

Route::get('/customer-display', [CustomerDisplayPageController::class, 'show'])->name('customer-display');

Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
Route::post('/login', [AuthController::class, 'login'])->name('login.attempt');

Route::middleware(['auth', EnsureUserIsActive::class])->group(function (): void {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');

    // Cashier POS Terminal (Admin & Cashier)
    Route::get('/pos', [PosController::class, 'index'])->name('pos');
    Route::put('/pos/display', [PosController::class, 'syncDisplay'])->name('pos.display');
    Route::post('/pos/display/reset', [PosController::class, 'resetDisplay'])->name('pos.display.reset');
    Route::post('/pos/checkout', [PosController::class, 'checkout'])->name('pos.checkout');

    // Orders & Reports (Admin & Cashier)
    Route::get('/admin/reports', [AdminReportController::class, 'index'])->name('admin.reports');
    Route::get('/admin/orders/{order}/receipt', [AdminReportController::class, 'receipt'])->name('admin.orders.receipt');

    // Admin-only routes: Menu/Stock Management & Order Voiding
    Route::middleware(EnsureAdminRole::class)->group(function (): void {
        Route::get('/admin/products', [AdminProductController::class, 'index'])->name('admin.products');
        Route::post('/admin/products', [AdminProductController::class, 'store'])->name('admin.products.store');
        Route::put('/admin/products/{product}', [AdminProductController::class, 'update'])->name('admin.products.update');
        Route::delete('/admin/products/{product}', [AdminProductController::class, 'destroy'])->name('admin.products.destroy');

        Route::post('/admin/categories', [AdminProductController::class, 'storeCategory'])->name('admin.categories.store');
        Route::put('/admin/categories/{category}', [AdminProductController::class, 'updateCategory'])->name('admin.categories.update');
        Route::delete('/admin/categories/{category}', [AdminProductController::class, 'destroyCategory'])->name('admin.categories.destroy');

        Route::post('/admin/orders/{order}/void', [AdminReportController::class, 'void'])->name('admin.orders.void');
    });
});
