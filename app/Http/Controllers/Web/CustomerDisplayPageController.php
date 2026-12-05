<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Models\CustomerDisplayState;
use Inertia\Inertia;
use Inertia\Response;

class CustomerDisplayPageController extends Controller
{
    /**
     * Render the public Customer-Facing Display page.
     */
    public function show(): Response
    {
        $state = CustomerDisplayState::find(1);

        return Inertia::render('CustomerDisplay', [
            'initialState' => $state ? [
                'status' => $state->status,
                'cart_json' => $state->cart_json ?? [],
                'total_usd' => (float) $state->total_usd,
                'total_khr' => (int) $state->total_khr,
                'queue_number' => $state->queue_number,
                'updated_at' => $state->updated_at,
            ] : [
                'status' => 'idle',
                'cart_json' => [],
                'total_usd' => 0,
                'total_khr' => 0,
                'queue_number' => null,
                'updated_at' => null,
            ],
        ]);
    }
}
