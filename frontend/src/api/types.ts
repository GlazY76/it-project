export type Level = 'beginner' | 'intermediate' | 'advanced';
export type CategoryType = 'language' | 'topic';
export type Role = 'customer' | 'admin';
export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';
export type PaymentMethod = 'cod' | 'card';
export type PaymentState = 'unpaid' | 'paid' | 'due_on_delivery' | 'cancelled';

export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  type: CategoryType;
}

export interface CategoryWithCount extends Category {
  bookCount: number;
}

export interface Book {
  id: number;
  title: string;
  author: string;
  subtitle: string | null;
  description: string | null;
  isbn: string | null;
  publisher: string | null;
  year: number | null;
  pages: number | null;
  level: Level | null;
  price: number;
  currency: string;
  stock: number;
  inStock: boolean;
  coverUrl: string | null;
  categories: Category[];
  createdAt: string;
}

export type BookSummary = Pick<
  Book,
  'id' | 'title' | 'author' | 'price' | 'currency' | 'stock' | 'inStock' | 'coverUrl'
>;

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface AuthResult {
  user: User;
  token: string;
}

export interface CartLine {
  book: BookSummary;
  quantity: number;
  lineTotal: number;
}

export interface Cart {
  items: CartLine[];
  totalQuantity: number;
  total: number;
  deliveryFee: number;
  currency: string;
}

export interface OrderItem {
  bookId: number;
  title: string;
  author: string;
  coverUrl: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Order {
  id: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentState: PaymentState;
  name: string;
  address: string;
  street: string | null;
  postalCode: string | null;
  city: string | null;
  country: string | null;
  subtotal: number;
  deliveryFee: number;
  total: number;
  currency: string;
  createdAt: string | null;
  activity: { at: string; type: 'placed' }[];
  items: OrderItem[];
}

export interface AdminOrder extends Order {
  user: { id: number; name: string; email: string } | null;
}

export interface AdminOrderPage extends Page<AdminOrder> {
  counts: { pendingPayment: number; readyToShip: number; totalOrders: number };
}

export interface StockShortage {
  bookId: number;
  title: string;
  requested: number;
  available: number;
}

export interface GuestLine {
  bookId: number;
  quantity: number;
  title: string;
  author: string;
  price: number;
  currency: string;
  coverUrl: string | null;
  stock: number;
}

export interface BookInput {
  title: string;
  author: string;
  price: number;
  stock?: number;
  subtitle?: string | null;
  description?: string | null;
  isbn?: string | null;
  publisher?: string | null;
  year?: number | null;
  pages?: number | null;
  level?: Level | null;
  categoryIds?: number[];
}
