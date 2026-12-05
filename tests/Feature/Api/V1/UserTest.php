<?php

use App\Models\User;
use Laravel\Sanctum\Sanctum;

it('forbids cashiers from managing staff accounts', function () {
    Sanctum::actingAs(User::factory()->cashier()->create());

    $this->getJson('/api/v1/users')->assertForbidden();
    $this->postJson('/api/v1/users', [])->assertForbidden();
});

it('allows an admin to list, create, show, and update staff accounts', function () {
    Sanctum::actingAs(User::factory()->admin()->create());

    $createResponse = $this->postJson('/api/v1/users', [
        'name' => 'New Cashier',
        'email' => 'new.cashier@example.com',
        'password' => 'password123',
        'role' => 'cashier',
    ]);

    $createResponse->assertCreated()
        ->assertJsonPath('data.email', 'new.cashier@example.com')
        ->assertJsonPath('data.role', 'cashier')
        ->assertJsonPath('data.is_active', true);

    $staffId = $createResponse->json('data.id');

    $this->getJson('/api/v1/users?role=cashier')
        ->assertOk()
        ->assertJsonFragment(['email' => 'new.cashier@example.com']);

    $this->getJson("/api/v1/users/{$staffId}")
        ->assertOk()
        ->assertJsonPath('data.id', $staffId);

    $staff = User::findOrFail($staffId);
    $staff->createToken('existing-session');

    $this->putJson("/api/v1/users/{$staffId}", [
        'name' => 'Updated Cashier',
        'is_active' => false,
    ])->assertOk()
        ->assertJsonPath('data.name', 'Updated Cashier')
        ->assertJsonPath('data.is_active', false);

    $this->assertDatabaseCount('personal_access_tokens', 0);
});

it('prevents an admin from deactivating or demoting their own account', function () {
    $admin = User::factory()->admin()->create();
    Sanctum::actingAs($admin);

    $this->putJson("/api/v1/users/{$admin->id}", [
        'is_active' => false,
    ])->assertStatus(409)
        ->assertJsonPath('message', 'You cannot deactivate your own account.');

    $this->putJson("/api/v1/users/{$admin->id}", [
        'role' => 'cashier',
    ])->assertStatus(409)
        ->assertJsonPath('message', 'You cannot remove your own admin role.');
});
