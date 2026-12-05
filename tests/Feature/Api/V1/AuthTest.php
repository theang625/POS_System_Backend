<?php

use App\Models\User;
use Laravel\Sanctum\Sanctum;

it('authenticates an active staff user and returns a bearer token', function () {
    $user = User::factory()->cashier()->create([
        'email' => 'cashier@example.com',
        'password' => 'secret123',
    ]);

    $response = $this->postJson('/api/v1/auth/login', [
        'email' => 'cashier@example.com',
        'password' => 'secret123',
    ]);

    $response->assertOk()
        ->assertJsonStructure(['message', 'token', 'token_type', 'user' => ['id', 'name', 'email', 'role', 'is_active']])
        ->assertJsonPath('user.id', $user->id)
        ->assertJsonPath('user.role', 'cashier');
});

it('rejects invalid credentials with 401', function () {
    User::factory()->create([
        'email' => 'cashier@example.com',
        'password' => 'secret123',
    ]);

    $this->postJson('/api/v1/auth/login', [
        'email' => 'cashier@example.com',
        'password' => 'wrong-password',
    ])->assertUnauthorized()
        ->assertJsonPath('message', 'Invalid email or password.');
});

it('rejects disabled staff accounts on login with 403', function () {
    User::factory()->inactive()->create([
        'email' => 'disabled@example.com',
        'password' => 'secret123',
    ]);

    $this->postJson('/api/v1/auth/login', [
        'email' => 'disabled@example.com',
        'password' => 'secret123',
    ])->assertForbidden()
        ->assertJsonPath('message', 'Your staff account is disabled.');
});

it('returns the authenticated user on /auth/me', function () {
    $user = User::factory()->admin()->create();
    Sanctum::actingAs($user);

    $this->getJson('/api/v1/auth/me')
        ->assertOk()
        ->assertJsonPath('user.id', $user->id)
        ->assertJsonPath('user.role', 'admin');
});

it('blocks disabled users with an existing token from protected endpoints', function () {
    $user = User::factory()->inactive()->create();
    Sanctum::actingAs($user);

    $this->getJson('/api/v1/auth/me')
        ->assertForbidden()
        ->assertJsonPath('message', 'Your staff account is disabled.');
});

it('revokes the current Sanctum token on logout', function () {
    $user = User::factory()->cashier()->create();
    $token = $user->createToken('pos-api-token')->plainTextToken;

    $this->withToken($token)
        ->postJson('/api/v1/auth/logout')
        ->assertOk()
        ->assertJsonPath('message', 'Logged out successfully.');

    $this->assertDatabaseCount('personal_access_tokens', 0);

    app('auth')->forgetGuards();

    $this->withToken($token)
        ->getJson('/api/v1/auth/me')
        ->assertUnauthorized();
});
