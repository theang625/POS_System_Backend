export interface StaffUser {
    id: number;
    name: string;
    email: string;
    role: 'admin' | 'cashier';
    is_active: boolean;
}

export interface Category {
    id: number;
    name: string;
    products_count?: number;
}

export interface Product {
    id: number;
    category_id: number;
    category: {
        id: number;
        name: string;
    } | null;
    sku: string;
    name: string;
    price: string;
    stock_qty: number;
    low_stock_limit: number;
    is_low_stock: boolean;
    image_url: string | null;
    is_active: boolean;
}

export interface OrderItem {
    id: number;
    order_id: number;
    product_id: number;
    quantity: number;
    unit_price: string;
    options_note: string | null;
    line_total: string;
    product: {
        id: number;
        sku: string;
        name: string;
    } | null;
}

export interface Order {
    id: number;
    order_number: string;
    queue_number: number;
    user_id: number;
    user: {
        id: number;
        name: string;
        role: string;
    } | null;
    subtotal: string;
    discount_amount: string;
    total_amount: string;
    exchange_rate: string;
    total_khr: number;
    payment_method: 'cash' | 'khqr';
    cash_tendered: string | null;
    change_due: string;
    status: 'completed' | 'voided';
    created_at: string;
    items: OrderItem[];
}

export interface SalesSummary {
    date: string;
    total_revenue_usd: string;
    total_revenue_khr: number;
    order_count: number;
    voided_count: number;
    average_order_usd: string;
    cash_revenue_usd: string;
    khqr_revenue_usd: string;
    cash_order_count: number;
    khqr_order_count: number;
}

export interface TopProduct {
    product_id: number;
    sku: string;
    name: string;
    total_qty: number;
    total_revenue_usd: string;
}

export interface SharedPageProps {
    name: string;
    auth: {
        user: StaffUser | null;
    };
    flash?: {
        success?: string | null;
    };
    errors: Record<string, string>;
}
