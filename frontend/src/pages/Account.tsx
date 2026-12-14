import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError, fieldErrors } from '../api/client';
import type { Order, Page, User } from '../api/types';
import { fill, formatDate, itemCount, money, orderNo, payText, statusText } from '../format';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { Banner, Cover, Pagination, useMobile } from '../ui';
import { Address } from './Checkout';

function AccountNav() {
  const { t } = useI18n();
  const { logout } = useStore();
  const navigate = useNavigate();
  return (
    <nav className="account-nav tabs">
      <NavLink to="/profile" className={({ isActive }) => (isActive ? 'on' : '')}>
        {t.profile}
      </NavLink>
      <NavLink to="/orders" className={({ isActive }) => (isActive ? 'on' : '')}>
        {t.myOrders}
      </NavLink>
      <button
        type="button"
        className="desktop-only linkish"
        onClick={() => {
          navigate('/');
          void logout();
        }}
      >
        {t.logOut}
      </button>
    </nav>
  );
}

export function ProfilePage() {
  const { t } = useI18n();
  const { user, toast, updateUser } = useStore();
  const [profile, setProfile] = useState({ name: user?.name ?? '', email: user?.email ?? '' });
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '' });
  const [ok, setOk] = useState('');
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});

  useEffect(() => {
    api<User>('/users/me')
      .then((me) => setProfile({ name: me.name, email: me.email }))
      .catch(() => setError(t.genericError));
  }, [t.genericError]);

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    setOk('');
    setError('');
    const next: Record<string, string> = {};
    if (profile.name.trim().length < 2) next.name = t.nameRequired;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim())) next.email = t.emailInvalid;
    setFields(next);
    if (Object.keys(next).length) return;
    try {
      const me = await api<User>('/users/me', { method: 'PATCH', json: { name: profile.name.trim(), email: profile.email.trim() } });
      setProfile({ name: me.name, email: me.email });
      updateUser(me);
      setOk(t.savedProfile);
      toast({ kind: 'text', tone: 'ok', text: t.savedProfile });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'EMAIL_TAKEN') setError(t.emailTaken);
      else if (err instanceof ApiError && err.code === 'VALIDATION_ERROR') setFields(fieldErrors(err));
      else setError(err instanceof ApiError ? err.message : t.genericError);
    }
  }

  async function savePassword(event: FormEvent) {
    event.preventDefault();
    setOk('');
    setError('');
    if (password.newPassword.length < 8) {
      setFields({ newPassword: t.passwordShort });
      return;
    }
    try {
      await api('/users/me/password', { method: 'PUT', json: password });
      setPassword({ currentPassword: '', newPassword: '' });
      setOk(t.passwordUpdated);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INVALID_PASSWORD') setError(t.badPassword);
      else if (err instanceof ApiError && err.code === 'VALIDATION_ERROR') setFields(fieldErrors(err));
      else setError(err instanceof ApiError ? err.message : t.genericError);
    }
  }

  return (
    <main className="wrap page">
      <div className="crumbs">
        <Link to="/">{t.home}</Link> / <span>{t.myAccount}</span>
      </div>
      <h1>{t.yourProfile}</h1>
      <p className="lede">{t.profileText}</p>
      {ok && <Banner tone="ok">{ok}</Banner>}
      {error && <Banner tone="err">{error}</Banner>}
      <div className="account">
        <AccountNav />
        <div>
          <form className="info-card" onSubmit={(event) => void saveProfile(event)}>
            <h2>{t.personal}</h2>
            <p className="muted">{t.personalText}</p>
            <label className={`field ${fields.name ? 'has-err' : ''}`}>
              {t.name}
              <input value={profile.name} onChange={(event) => setProfile((c) => ({ ...c, name: event.target.value }))} />
              {fields.name && <span className="err">{fields.name}</span>}
            </label>
            <label className={`field ${fields.email ? 'has-err' : ''}`}>
              {t.email}
              <input value={profile.email} onChange={(event) => setProfile((c) => ({ ...c, email: event.target.value }))} />
              {fields.email && <span className="err">{fields.email}</span>}
            </label>
            <button className="btn" type="submit">{t.saveChanges}</button>
          </form>
          <form className="info-card" style={{ marginTop: 16 }} onSubmit={(event) => void savePassword(event)}>
            <h2>{t.changePassword}</h2>
            <p className="muted">{t.changePasswordText}</p>
            <label className="field">
              {t.currentPassword}
              <input type="password" value={password.currentPassword} onChange={(event) => setPassword((c) => ({ ...c, currentPassword: event.target.value }))} />
            </label>
            <label className={`field ${fields.newPassword ? 'has-err' : ''}`}>
              {t.newPassword}
              <input type="password" value={password.newPassword} onChange={(event) => setPassword((c) => ({ ...c, newPassword: event.target.value }))} />
              <span className="hint">{fields.newPassword || t.passwordHint}</span>
            </label>
            <button className="btn" type="submit">{t.updatePassword}</button>
          </form>
          <Banner tone="info">{t.profileNote}</Banner>
        </div>
      </div>
    </main>
  );
}

export function OrdersPage() {
  const { t, intl } = useI18n();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page<Order> | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    api<Page<Order>>(`/orders?page=${page}&limit=8`)
      .then((result) => {
        if (!cancel) setData(result);
      })
      .catch(() => {
        if (!cancel) setError(t.genericError);
      })
      .finally(() => {
        if (!cancel) setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, [page, t.genericError]);

  return (
    <main className="wrap page">
      <div className="crumbs">
        <Link to="/">{t.home}</Link> / <span>{t.myAccount}</span>
      </div>
      <h1>{t.ordersTitle}</h1>
      <p className="lede">{t.ordersText}</p>
      <div className="account">
        <AccountNav />
        <div>
          {loading && <Banner tone="info">{t.loading}</Banner>}
          {error && <Banner tone="err">{error}</Banner>}
          {data && data.total === 0 && (
            <div className="empty">
              <div className="kicker">{t.emptyOrdersKicker}</div>
              <h2>{t.emptyOrders}</h2>
              <p>{t.emptyOrdersText}</p>
              <Link className="btn" to="/">{t.browse}</Link>
            </div>
          )}
          {data && data.total > 0 && (
            <>
              <h2>{t.orderHistory}</h2>
              <p className="muted">{fill(t.ordersCount, { n: data.total })}</p>
              <table className="table table-desktop">
                <thead>
                  <tr>
                    <th>{t.orderNumber}</th><th>{t.date}</th><th>{t.status}</th><th>{t.books}</th><th>{t.total}</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <strong>{orderNo(order.id)}</strong>
                        <div className="muted">{payText(order, t)}</div>
                      </td>
                      <td>{formatDate(order.createdAt, intl) ?? t.dash}</td>
                      <td><span className={`status status-${order.status}`}>{statusText(order.status, t)}</span></td>
                      <td>{itemCount(order.items)}</td>
                      <td>{money(order.total, order.currency)}</td>
                      <td><Link to={`/orders/${order.id}`}>{t.viewOrderArrow}</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mobile-lines">
                {data.items.map((order) => (
                  <article key={order.id} className="m-card">
                    <div className="line"><strong>{orderNo(order.id)}</strong><span className={`status status-${order.status}`}>{statusText(order.status, t)}</span></div>
                    <div className="muted">{formatDate(order.createdAt, intl) ?? t.dash} · {fill(t.nBooks, { n: itemCount(order.items) })}</div>
                    <div>{payText(order, t)}</div>
                    <strong>{money(order.total, order.currency)}</strong>
                    <Link className="btn-ghost" to={`/orders/${order.id}`}>{t.viewOrder}</Link>
                  </article>
                ))}
              </div>
              <p className="muted">{t.pricesWithDelivery}</p>
              <Pagination page={data.page} pages={data.totalPages} onPage={setPage} variant="store" prevLabel={t.prev} nextLabel={t.next} />
            </>
          )}
        </div>
      </div>
    </main>
  );
}

export function OrderPage() {
  const { id } = useParams();
  const { t, intl } = useI18n();
  const mobile = useMobile();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  function load() {
    setError('');
    api<Order>(`/orders/${id}`)
      .then(setOrder)
      .catch(() => setError(t.genericError));
  }
  useEffect(load, [id]);

  if (!order) {
    return <main className="wrap page">{error ? <Banner tone="err">{error}</Banner> : <Banner tone="info">{t.loading}</Banner>}</main>;
  }

  const banner =
    order.paymentState === 'unpaid'
      ? fill(t.unpaidBanner, {})
      : order.paymentState === 'due_on_delivery'
        ? fill(t.codBanner, { price: money(order.total, order.currency) })
        : order.status === 'shipped'
          ? t.shippedBanner
          : order.status === 'delivered'
            ? t.deliveredBanner
            : order.status === 'cancelled'
              ? t.cancelledBanner
              : order.status === 'paid'
                ? t.paidBanner
                : t.prepared;

  async function pay() {
    setBusy(true);
    try {
      setOrder(await api<Order>(`/orders/${order!.id}/pay`, { method: 'POST' }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.genericError);
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    setBusy(true);
    try {
      setOrder(await api<Order>(`/orders/${order!.id}/cancel`, { method: 'POST' }));
      setConfirm(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.genericError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="wrap page">
      <Link to="/orders">← {t.myOrders}</Link>
      <h1>{orderNo(order.id)}</h1>
      <p>{fill(t.placedOn, { date: formatDate(order.createdAt, intl) ?? t.unknownDate })}</p>
      <span className={`status status-${order.status}`}>{statusText(order.status, t)}</span>
      <Banner tone={order.paymentState === 'unpaid' ? 'err' : order.status === 'shipped' ? 'info' : order.status === 'cancelled' ? 'err' : 'ok'}>{banner}</Banner>
      {error && <Banner tone="err">{error}</Banner>}
      {confirm && (
        <Banner tone="warn">
          {t.cancelConfirm}
          <div className="row-actions">
            <button type="button" className="btn-danger" disabled={busy} onClick={() => void cancel()}>{t.confirmCancel}</button>
            <button type="button" className="btn-ghost" onClick={() => setConfirm(false)}>{t.keepOrder}</button>
          </div>
        </Banner>
      )}
      <div className={mobile ? '' : 'cards-3'}>
        <section className="info-card"><h2>{t.recipientAddress}</h2><Address order={order} /></section>
        <section className="info-card">
          <h2>{t.deliveryCard}</h2>
          <p>{t.standardDelivery}</p>
          <p>{money(order.deliveryFee, order.currency)}</p>
          <p className="muted">{t.courier}</p>
          <p className="muted">{t.vatWindow}</p>
        </section>
        <section className="info-card">
          <h2>{t.paymentCard}</h2>
          <p>{order.paymentMethod === 'card' ? t.cardTitle : t.codTitle}</p>
          <p className={order.paymentState === 'unpaid' ? 'err' : ''}>
            {order.paymentState === 'unpaid' ? t.unpaidCard : order.paymentState === 'due_on_delivery' ? t.dueOnDelivery : order.paymentState === 'paid' ? t.amountPaid : t.cancelled}
          </p>
          <p>{order.paymentState === 'paid' ? t.amountPaid : t.amountDue}: {money(order.total, order.currency)}</p>
        </section>
      </div>
      <h2>{fill(t.orderedBooks, { n: itemCount(order.items) })}</h2>
      <table className="table table-desktop">
        <thead><tr><th>{t.bookCol}</th><th>{t.unitPrice}</th><th>{t.quantity}</th><th>{t.lineTotal}</th></tr></thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.bookId}>
              <td><div className="line-book"><Cover src={item.coverUrl} title={item.title} /><div><strong>{item.title}</strong><div className="muted">{item.author}</div></div></div></td>
              <td>{money(item.unitPrice, order.currency)}</td>
              <td>{item.quantity}</td>
              <td>{money(item.lineTotal, order.currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mobile-lines">
        {order.items.map((item) => (
          <article key={item.bookId} className="m-card">
            <strong>{item.title}</strong>
            <div>{fill(t.qtyShort, { n: item.quantity })} · {money(item.lineTotal, order.currency)}</div>
          </article>
        ))}
      </div>
      <p className="muted">{t.questions}</p>
      <aside className="summary" style={{ marginTop: 16 }}>
        <div className="line"><span>{fill(t.booksCount, { n: itemCount(order.items) })}</span><span>{money(order.subtotal, order.currency)}</span></div>
        <div className="line"><span>{t.delivery}</span><span>{money(order.deliveryFee, order.currency)}</span></div>
        <div className="line total"><span>{t.orderTotal}</span><span>{money(order.total, order.currency)}</span></div>
        <p className="muted">{t.includingBoth}</p>
        {order.paymentState === 'unpaid' && (
          <button type="button" className="btn" disabled={busy} onClick={() => void pay()}>
            {t.pay} · {fill(t.testOnly, { price: money(order.total, order.currency) })}
          </button>
        )}
        {order.status === 'pending' && (
          <button type="button" className="btn-danger" onClick={() => setConfirm(true)}>{t.cancelOrder}</button>
        )}
        {order.status === 'pending' && <p className="muted">{t.cancelHint}</p>}
        {order.paymentState === 'paid' && order.paymentMethod === 'card' && <p>{t.paidInFull}</p>}
        {order.status === 'shipped' && <p className="muted">{t.cannotCancel}</p>}
        {(order.status === 'delivered' || order.status === 'cancelled') && <p className="muted">{t.finalStatus}</p>}
      </aside>
    </main>
  );
}
