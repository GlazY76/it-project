import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useI18n } from './i18n';
import { useStore } from './store';
import { Shell } from './shell';
import { LoginPage, RegisterPage } from './pages/Auth';
import { BookPage } from './pages/Book';
import { CartPage } from './pages/Cart';
import { CatalogPage } from './pages/Catalog';
import { CheckoutPage } from './pages/Checkout';
import { OrderPage, OrdersPage, ProfilePage } from './pages/Account';
import { AdminBooksPage, AdminOrderPage, AdminOrdersPage, BookFormPage, CategoriesPage } from './pages/Admin';
import { ForbiddenPage, InfoPage, NotFoundPage } from './pages/Misc';

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useStore();
  const { t } = useI18n();
  const location = useLocation();
  if (!ready) return <main className="wrap page">{t.loading}</main>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  return children;
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, ready } = useStore();
  const { t } = useI18n();
  const location = useLocation();
  if (!ready) return <main className="wrap page">{t.loading}</main>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (user.role !== 'admin') return <ForbiddenPage />;
  return children;
}

export function App() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route path="/" element={<CatalogPage />} />
        <Route path="/books/:id" element={<BookPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<RequireAuth><CheckoutPage /></RequireAuth>} />
        <Route path="/profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
        <Route path="/orders" element={<RequireAuth><OrdersPage /></RequireAuth>} />
        <Route path="/orders/:id" element={<RequireAuth><OrderPage /></RequireAuth>} />
        <Route path="/admin" element={<RequireAdmin><Navigate to="/admin/books" replace /></RequireAdmin>} />
        <Route path="/admin/books" element={<RequireAdmin><AdminBooksPage /></RequireAdmin>} />
        <Route path="/admin/books/new" element={<RequireAdmin><BookFormPage /></RequireAdmin>} />
        <Route path="/admin/books/:id" element={<RequireAdmin><BookFormPage /></RequireAdmin>} />
        <Route path="/admin/categories" element={<RequireAdmin><CategoriesPage /></RequireAdmin>} />
        <Route path="/admin/orders" element={<RequireAdmin><AdminOrdersPage /></RequireAdmin>} />
        <Route path="/admin/orders/:id" element={<RequireAdmin><AdminOrderPage /></RequireAdmin>} />
        <Route path="/info/:page" element={<InfoPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
