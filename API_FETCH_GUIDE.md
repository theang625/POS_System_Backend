# Coffee Shop POS — API Fetch Guide (`/api/v1`)

Base URL (local): `http://127.0.0.1:8000/api/v1`

## Demo Credentials
- **Admin:** `admin@coffeeshop.com` / `password123`
- **Cashier:** `cashier@coffeeshop.com` / `password123`

## Common Headers
Every request should send:
```http
Accept: application/json
Content-Type: application/json
```
Protected routes also require:
```http
Authorization: Bearer <token>
```

### Reusable JS `apiFetch` Helper
```js
const BASE_URL = 'http://127.0.0.1:8000/api/v1';

async function apiFetch(path, { method = 'GET', body, token } = {}) {
    const headers = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${BASE_URL}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
    });

    if (res.status === 204) {
        return null;
    }

    const data = await res.json();
    if (!res.ok) {
        throw { status: res.status, ...data };
    }
    return data;
}
```

---

## 1. Auth

### `POST /auth/login` (Public)
```js
const { token, user } = await apiFetch('/auth/login', {
    method: 'POST',
    body: {
        email: 'admin@coffeeshop.com',
        password: 'password123',
    },
});
```

### `GET /auth/me` (Staff)
```js
const me = await apiFetch('/auth/me', { token });
```

### `POST /auth/logout` (Staff)
```js
await apiFetch('/auth/logout', { method: 'POST', token });
```

---

## 2. Categories

### `GET /categories` (Staff)
Optional query param: `?with_counts=1`
```js
const categories = await apiFetch('/categories?with_counts=1', { token });
```

### `GET /categories/{id}` (Staff)
```js
const category = await apiFetch('/categories/1', { token });
```

### `POST /categories` (Admin Only)
```js
const created = await apiFetch('/categories', {
    method: 'POST',
    token,
    body: { name: 'Frappe' },
});
```

### `PUT /categories/{id}` (Admin Only)
```js
const updated = await apiFetch('/categories/1', {
    method: 'PUT',
    token,
    body: { name: 'Hot & Iced Coffee' },
});
```

### `DELETE /categories/{id}` (Admin Only — returns `204`, or `409` if category has products)
```js
await apiFetch('/categories/5', { method: 'DELETE', token });
```

---

## 3. Products

### `GET /products` (Staff)
Optional query params:
- `category_id` (e.g. `1`)
- `search` (matches `name` or `sku`)
- `active_only=1`
- `low_stock=1`
```js
const products = await apiFetch('/products?active_only=1&category_id=1', { token });
```

### `GET /products/{id}` (Staff)
```js
const product = await apiFetch('/products/1', { token });
```

### `POST /products` (Admin Only)
```js
const newProduct = await apiFetch('/products', {
    method: 'POST',
    token,
    body: {
        category_id: 1,
        sku: 'ESP-01',
        name: 'Double Espresso',
        price: 2.25,
        stock_qty: 30,
        low_stock_limit: 5,
        image_url: null,
        is_active: true,
    },
});
```

### `PUT /products/{id}` (Admin Only)
```js
const updatedProduct = await apiFetch('/products/1', {
    method: 'PUT',
    token,
    body: {
        price: 2.75,
        stock_qty: 60,
    },
});
```

### `DELETE /products/{id}` (Admin Only — returns `409` if product has order history)
```js
await apiFetch('/products/9', { method: 'DELETE', token });
```

---

## 4. Customer Display

### `GET /customer-display` (Public — no token needed)
```js
const display = await apiFetch('/customer-display');
```

### `PUT /customer-display` (Staff)
Allowed `status`: `'idle' | 'ordering' | 'awaiting_payment'`
```js
const updatedDisplay = await apiFetch('/customer-display', {
    method: 'PUT',
    token,
    body: {
        status: 'awaiting_payment',
        cart_json: [
            {
                product_id: 2,
                name: 'Iced Latte',
                quantity: 2,
                unit_price: 3.25,
                options_note: 'Large, 50% Sugar, Less Ice',
            },
        ],
        total_usd: 6.50,
    },
});
```

### `POST /customer-display/reset` (Staff)
```js
await apiFetch('/customer-display/reset', { method: 'POST', token });
```

---

## 5. Orders & Checkout

### `POST /orders` (Staff — creates order, deducts stock, sets display to `paid`)
`payment_method`: `'cash'` (requires `cash_tendered`) or `'khqr'`
```js
const order = await apiFetch('/orders', {
    method: 'POST',
    token,
    body: {
        items: [
            {
                product_id: 2,
                quantity: 2,
                options_note: 'Large, 50% Sugar, Less Ice',
            },
        ],
        discount_amount: 0,
        payment_method: 'cash',
        cash_tendered: 10.00,
    },
});
```

### `GET /orders` (Staff)
Optional query params: `from=YYYY-MM-DD`, `to=YYYY-MM-DD`, `status=completed|voided`, `payment_method=cash|khqr`, `user_id`, `search`, `per_page=15`
```js
const orders = await apiFetch('/orders?status=completed&per_page=20', { token });
```

### `GET /orders/{id}` (Staff)
```js
const receipt = await apiFetch('/orders/1', { token });
```

### `POST /orders/{id}/void` (Admin Only — restores stock, returns `409` if already voided)
```js
const voided = await apiFetch('/orders/1/void', {
    method: 'POST',
    token,
});
```

---

## 6. Reports

### `GET /reports/summary` (Staff)
Optional query param: `date=YYYY-MM-DD` (defaults to today) or `date=all`
```js
const summary = await apiFetch('/reports/summary', { token });
```

### `GET /reports/top-products` (Staff)
Optional query param: `date=YYYY-MM-DD` (defaults to today) or `date=all`
```js
const topProducts = await apiFetch('/reports/top-products', { token });
```

---

## 7. Staff Users (Admin Only)

### `GET /users` (Admin Only)
Optional query params: `role=admin|cashier`, `active_only=1`, `search`
```js
const users = await apiFetch('/users', { token });
```

### `POST /users` (Admin Only)
```js
const staff = await apiFetch('/users', {
    method: 'POST',
    token,
    body: {
        name: 'New Cashier',
        email: 'newcashier@coffeeshop.com',
        password: 'password123',
        role: 'cashier',
        is_active: true,
    },
});
```

### `GET /users/{id}` (Admin Only)
```js
const staffDetail = await apiFetch('/users/2', { token });
```

### `PUT /users/{id}` (Admin Only)
```js
const updatedStaff = await apiFetch('/users/2', {
    method: 'PUT',
    token,
    body: {
        is_active: false,
    },
});
```

---

## Status Codes
| Code | Meaning |
| --- | --- |
| `200` | Success |
| `201` | Resource created |
| `204` | Deleted (no body) |
| `401` | Missing/invalid Bearer token or bad login credentials |
| `403` | Forbidden (Admin role required or staff account disabled) |
| `404` | Record not found |
| `409` | Conflict (e.g., already voided, category has products, product has order history) |
| `422` | Validation error (check `errors` object) |
