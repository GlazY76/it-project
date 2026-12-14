import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, ApiError, getToken, setToken } from './api/client';
import type { AuthResult, BookSummary, Cart, GuestLine, StockShortage, User } from './api/types';

const GUEST_KEY = 'folio.guestCart';

export type NoticeInput =
  | { kind: 'added'; title: string }
  | { kind: 'merged' }
  | { kind: 'text'; tone: 'ok' | 'err' | 'info'; text: string };

export type Notice = NoticeInput & { id: number };

function readGuest(): GuestLine[] {
  try {
    const raw = JSON.parse(localStorage.getItem(GUEST_KEY) || '[]') as GuestLine[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeGuest(lines: GuestLine[]) {
  localStorage.setItem(GUEST_KEY, JSON.stringify(lines));
}

interface StoreValue {
  user: User | null;
  ready: boolean;
  cartCount: number;
  serverCart: Cart | null;
  guestLines: GuestLine[];
  deliveryFee: number;
  notice: Notice | null;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshCart: () => Promise<void>;
  addBook: (book: BookSummary, quantity?: number) => Promise<void>;
  setLineQty: (bookId: number, quantity: number) => Promise<void>;
  removeLine: (bookId: number) => Promise<void>;
  clearNotice: () => void;
  toast: (notice: NoticeInput) => void;
  replaceCart: (cart: Cart | null) => void;
  updateUser: (user: User) => void;
}

const Ctx = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [guestLines, setGuestLines] = useState<GuestLine[]>(readGuest);
  const [serverCart, setServerCart] = useState<Cart | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const toast = useCallback((next: NoticeInput) => {
    const id = Date.now();
    setNotice({ ...next, id });
    window.setTimeout(() => setNotice((current) => (current?.id === id ? null : current)), 5000);
  }, []);

  const clearNotice = useCallback(() => setNotice(null), []);

  const refreshCart = useCallback(async () => {
    if (!getToken()) {
      setServerCart(null);
      return;
    }
    setServerCart(await api<Cart>('/cart'));
  }, []);

  const mergeGuest = useCallback(async () => {
    const lines = readGuest();
    let short = false;
    for (const line of lines) {
      try {
        setServerCart(
          await api<Cart>('/cart/items', {
            method: 'POST',
            json: { bookId: line.bookId, quantity: line.quantity },
          }),
        );
      } catch (err) {
        short = true;
        if (err instanceof ApiError && err.code === 'INSUFFICIENT_STOCK') {
          const available = (err.details as StockShortage[] | undefined)?.[0]?.available ?? 0;
          if (available > 0) {
            try {
              setServerCart(
                await api<Cart>('/cart/items', {
                  method: 'POST',
                  json: { bookId: line.bookId, quantity: available },
                }),
              );
            } catch {
              /* keep merging the other lines */
            }
          }
        }
      }
    }
    writeGuest([]);
    setGuestLines([]);
    await refreshCart();
    if (short) toast({ kind: 'merged' });
  }, [refreshCart, toast]);

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
      setServerCart(null);
    };
    window.addEventListener('codeshelf:unauthorized', onUnauthorized);
    if (!getToken()) {
      setReady(true);
      return () => window.removeEventListener('codeshelf:unauthorized', onUnauthorized);
    }
    api<User>('/auth/me')
      .then(async (me) => {
        setUser(me);
        setServerCart(await api<Cart>('/cart'));
      })
      .catch(() => setUser(null))
      .finally(() => setReady(true));
    return () => window.removeEventListener('codeshelf:unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await api<AuthResult>('/auth/login', { method: 'POST', json: { email, password } });
      setToken(result.token);
      setUser(result.user);
      await mergeGuest();
      return result.user;
    },
    [mergeGuest],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const result = await api<AuthResult>('/auth/register', {
        method: 'POST',
        json: { name, email, password },
      });
      setToken(result.token);
      setUser(result.user);
      await mergeGuest();
      return result.user;
    },
    [mergeGuest],
  );

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      /* the token is dropped on the client either way */
    }
    setToken(null);
    setUser(null);
    setServerCart(null);
  }, []);

  const addBook = useCallback(
    async (book: BookSummary, quantity = 1) => {
      if (!user) {
        if (book.stock < 1) {
          throw new ApiError(409, 'INSUFFICIENT_STOCK', 'stock', [
            { bookId: book.id, title: book.title, requested: quantity, available: 0 },
          ]);
        }
        const lines = readGuest();
        const existing = lines.find((line) => line.bookId === book.id);
        const requested = (existing?.quantity ?? 0) + quantity;
        const nextQty = Math.min(book.stock, requested);
        const line: GuestLine = {
          bookId: book.id,
          quantity: nextQty,
          title: book.title,
          author: book.author,
          price: book.price,
          currency: book.currency,
          coverUrl: book.coverUrl,
          stock: book.stock,
        };
        const next = existing
          ? lines.map((item) => (item.bookId === book.id ? line : item))
          : [...lines, line];
        writeGuest(next);
        setGuestLines(next);
        if (requested > book.stock) {
          throw new ApiError(409, 'INSUFFICIENT_STOCK', 'stock', [
            { bookId: book.id, title: book.title, requested, available: book.stock },
          ]);
        }
        toast({ kind: 'added', title: book.title });
        return;
      }
      setServerCart(
        await api<Cart>('/cart/items', { method: 'POST', json: { bookId: book.id, quantity } }),
      );
      toast({ kind: 'added', title: book.title });
    },
    [toast, user],
  );

  const setLineQty = useCallback(
    async (bookId: number, quantity: number) => {
      if (!user) {
        const next = readGuest().map((line) =>
          line.bookId === bookId ? { ...line, quantity: Math.min(line.stock, Math.max(1, quantity)) } : line,
        );
        writeGuest(next);
        setGuestLines(next);
        return;
      }
      setServerCart(await api<Cart>(`/cart/items/${bookId}`, { method: 'PATCH', json: { quantity } }));
    },
    [user],
  );

  const removeLine = useCallback(
    async (bookId: number) => {
      if (!user) {
        const next = readGuest().filter((line) => line.bookId !== bookId);
        writeGuest(next);
        setGuestLines(next);
        return;
      }
      setServerCart(await api<Cart>(`/cart/items/${bookId}`, { method: 'DELETE' }));
    },
    [user],
  );

  const cartCount = user
    ? (serverCart?.totalQuantity ?? 0)
    : guestLines.reduce((sum, line) => sum + line.quantity, 0);

  const value = useMemo<StoreValue>(
    () => ({
      user,
      ready,
      cartCount,
      serverCart,
      guestLines,
      deliveryFee: serverCart?.deliveryFee ?? 14.99,
      notice,
      login,
      register,
      logout,
      refreshCart,
      addBook,
      setLineQty,
      removeLine,
      clearNotice,
      toast,
      replaceCart: setServerCart,
      updateUser: setUser,
    }),
    [
      user,
      ready,
      cartCount,
      serverCart,
      guestLines,
      notice,
      login,
      register,
      logout,
      refreshCart,
      addBook,
      setLineQty,
      removeLine,
      clearNotice,
      toast,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const value = useContext(Ctx);
  if (!value) throw new Error('useStore outside StoreProvider');
  return value;
}
