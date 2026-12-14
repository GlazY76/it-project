import type { Book, Order, OrderStatus } from './api/types';
import type { Dict } from './i18n/en';

export { fill } from './i18n';

export function money(amount: number, currency = 'PLN') {
  return `${amount.toFixed(2)} ${currency}`;
}

export function addMoney(a: number, b: number) {
  return Math.round((a + b) * 100) / 100;
}

export function orderNo(id: number) {
  return `#FL-${id}`;
}

export function formatDate(iso: string | null, intl: string, withTime = false) {
  if (!iso) return null;
  const date = new Date(iso);
  const day = new Intl.DateTimeFormat(intl, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Europe/Warsaw',
  }).format(date);
  if (!withTime) return day;
  const time = new Intl.DateTimeFormat(intl, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Europe/Warsaw',
  }).format(date);
  return `${day}, ${time}`;
}

export function statusText(status: OrderStatus, t: Dict) {
  return t[status];
}

export function payText(order: Order, t: Dict) {
  if (order.paymentState === 'unpaid') return t.unpaidCard;
  if (order.paymentState === 'due_on_delivery') return t.cashLabel;
  if (order.paymentMethod === 'card') return t.paidCard;
  return t.cashLabel;
}

export function cardMeta(book: Pick<Book, 'categories' | 'level'>, t: Dict) {
  const lang = book.categories.find((c) => c.type === 'language');
  const topic = book.categories.find((c) => c.type === 'topic');
  const level = book.level ? t[book.level] : null;
  return [lang?.name ?? topic?.name, level].filter(Boolean).join(' / ');
}

export function itemCount(items: { quantity: number }[]) {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['paid', 'shipped', 'cancelled'],
  paid: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};
