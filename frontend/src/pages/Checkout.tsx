import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import type { Order, PaymentMethod } from '../api/types';
import { addMoney, fill, formatDate, itemCount, money, orderNo, payText, statusText } from '../format';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { Banner, Cover } from '../ui';

export function CheckoutPage() {
  const { t, intl } = useI18n();
  const { user, serverCart, refreshCart, deliveryFee } = useStore();
  const [params, setParams] = useSearchParams();
  const step = params.get('step') === '2' || params.get('step') === '3' ? Number(params.get('step')) : 1;
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: user?.name ?? '',
    street: '',
    postalCode: '',
    city: '',
    country: 'Poland',
    paymentMethod: 'card' as PaymentMethod,
    cardName: '',
    cardNumber: '',
    expiry: '',
    cvc: '',
  });
  const [fieldError, setFieldError] = useState<Record<string, string>>({});

  useEffect(() => {
    if (user && !form.name) setForm((current) => ({ ...current, name: user.name }));
  }, [user, form.name]);

  useEffect(() => {
    const id = params.get('order');
    if (step !== 3 || !id) return;
    api<Order>(`/orders/${id}`)
      .then(setOrder)
      .catch(() => setError(t.genericError));
  }, [step, params, t.genericError]);

  const cart = serverCart;
  const currency = cart?.currency ?? 'PLN';
  const booksTotal = cart?.total ?? 0;
  const total = addMoney(booksTotal, cart?.deliveryFee ?? deliveryFee);
  const fee = cart?.deliveryFee ?? deliveryFee;

  function go(next: number, orderId?: number) {
    const query = new URLSearchParams();
    query.set('step', String(next));
    if (orderId) query.set('order', String(orderId));
    setParams(query);
  }

  async function place(event: FormEvent) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    for (const key of ['name', 'street', 'postalCode', 'city', 'country'] as const) {
      if (!form[key].trim()) errors[key] = t.fieldRequired;
    }
    if (form.paymentMethod === 'card') {
      const digits = form.cardNumber.replace(/\s/g, '');
      if (form.cardName.trim().length < 2 || digits.length < 12 || !/^\d{2}\s*\/\s*\d{2}$/.test(form.expiry) || !/^\d{3}$/.test(form.cvc)) {
        errors.card = t.cardInvalid;
      }
    }
    setFieldError(errors);
    if (Object.keys(errors).length > 0) return;
    setBusy(true);
    setError('');
    try {
      let created = await api<Order>('/orders', {
        method: 'POST',
        json: {
          name: form.name.trim(),
          street: form.street.trim(),
          postalCode: form.postalCode.trim(),
          city: form.city.trim(),
          country: form.country.trim(),
          paymentMethod: form.paymentMethod,
        },
      });
      if (form.paymentMethod === 'card') {
        created = await api<Order>(`/orders/${created.id}/pay`, { method: 'POST' });
      }
      setForm((current) => ({ ...current, cardName: '', cardNumber: '', expiry: '', cvc: '' }));
      setOrder(created);
      await refreshCart();
      go(3, created.id);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INSUFFICIENT_STOCK') setError(t.stockAtCheckout);
      else if (err instanceof ApiError && err.code === 'CART_EMPTY') setError(t.emptyText);
      else setError(err instanceof ApiError ? err.message : t.genericError);
    } finally {
      setBusy(false);
    }
  }

  if (step === 3 && !order) {
    return (
      <main className="wrap page">
        {error ? <Banner tone="err">{error}</Banner> : <Banner tone="info">{t.loading}</Banner>}
      </main>
    );
  }

  if (step === 3 && order) {
    const when = formatDate(order.createdAt, intl);
    return (
      <main className="wrap page">
        <Steps step={3} />
        <div className="checkout-layout">
          <div>
            <div className="kicker">{t.orderReceived}</div>
            <h1>{t.thankYou}</h1>
            <p>{fill(t.thankYouName, { name: order.name.split(' ')[0] })}</p>
            <p className="muted">{fill(t.emailSent, { email: user?.email ?? '' })}</p>
            <h2>{orderNo(order.id)}</h2>
            <p>
              {when ?? t.unknownDate} · <StatusText status={order.status} />
            </p>
            <p>{order.status === 'paid' ? t.paidBanner : t.prepared}</p>
            {order.items.map((item) => (
              <div key={item.bookId} className="line-book" style={{ marginTop: 12 }}>
                <Cover src={item.coverUrl} title={item.title} />
                <div>
                  <strong>{item.title}</strong>
                  <div>{fill(t.qtyShort, { n: item.quantity })} · {money(item.unitPrice, order.currency)}</div>
                </div>
              </div>
            ))}
            <div className="row-actions" style={{ marginTop: 16 }}>
              <Link className="btn" to={`/orders/${order.id}`}>
                {t.viewOrder}
              </Link>
              <Link className="btn-ghost" to="/">
                {t.continueBrowsing}
              </Link>
            </div>
          </div>
          <aside className="summary">
            <div className="line"><span>{fill(t.booksCount, { n: itemCount(order.items) })}</span><span>{money(order.subtotal, order.currency)}</span></div>
            <div className="line"><span>{t.standardDelivery}</span><span>{money(order.deliveryFee, order.currency)}</span></div>
            <div className="line total"><span>{t.orderTotal}</span><span>{money(order.total, order.currency)}</span></div>
            <p>{payText(order, t)}</p>
            <h3>{t.deliverTo}</h3>
            <Address order={order} />
            <p className="muted">{t.estimated}</p>
          </aside>
        </div>
      </main>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <main className="wrap page">
        <div className="empty">
          <h1>{t.emptyTitle}</h1>
          <p>{t.emptyText}</p>
          <Link className="btn" to="/cart">{t.backToCart}</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="wrap page">
      <Link to={step === 1 ? '/cart' : '/checkout'}>{step === 1 ? `← ${t.backToCart}` : `← ${t.backToReview}`}</Link>
      <h1>{step === 1 ? t.reviewTitle : t.deliveryTitle}</h1>
      <p className="lede">{step === 1 ? t.reviewText : t.deliveryText}</p>
      <Steps step={step} />
      {error && <Banner tone="err">{error}</Banner>}
      {step === 1 ? (
        <div className="checkout-layout">
          <div>
            <h2>{fill(t.yourBooks, { n: cart.totalQuantity })}</h2>
            {cart.items.map((item) => (
              <div key={item.book.id} className="line" style={{ marginTop: 12 }}>
                <div className="line-book">
                  <Cover src={item.book.coverUrl} title={item.book.title} />
                  <div>
                    <strong>{item.book.title}</strong>
                    <div className="muted">{item.book.author}</div>
                    <div>{fill(t.qtyLabel, { n: item.quantity })}</div>
                  </div>
                </div>
                <span>{money(item.lineTotal, item.book.currency)}</span>
              </div>
            ))}
            <p className="muted">{t.editHint}</p>
            <Link className="btn-ghost" to="/cart">{t.editCart}</Link>
          </div>
          <Summary books={booksTotal} fee={fee} total={total} currency={currency} quantity={cart.totalQuantity}>
            <button type="button" className="btn wide" onClick={() => go(2)}>{t.continueDelivery}</button>
            <p className="muted">{fill(t.stepOf, { n: 1 })}</p>
          </Summary>
        </div>
      ) : (
        <form className="checkout-layout" onSubmit={(event) => void place(event)}>
          <div>
            <section className="info-card">
              <h2>{t.deliveryAddress}</h2>
              <p className="muted">{t.allRequired}</p>
              {(['name', 'street', 'postalCode', 'city', 'country'] as const).map((key) => (
                <label key={key} className={`field ${fieldError[key] ? 'has-err' : ''}`}>
                  {key === 'name' ? t.recipient : key === 'street' ? t.street : key === 'postalCode' ? t.postal : key === 'city' ? t.city : t.country}
                  <input
                    value={form[key]}
                    placeholder={key === 'street' ? t.streetPh : key === 'country' ? 'Poland' : ''}
                    onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
                  />
                  {fieldError[key] && <span className="err">{fieldError[key]}</span>}
                </label>
              ))}
              <p>{fill(t.deliveryBlurb, { price: money(fee, currency) })}</p>
              <p className="muted">{t.courier}</p>
            </section>
            <section className="info-card" style={{ marginTop: 16 }}>
              <h2>{t.paymentMethod}</h2>
              <div className="pay-options">
                <button type="button" className={`pay-option ${form.paymentMethod === 'card' ? 'on' : ''}`} onClick={() => setForm((current) => ({ ...current, paymentMethod: 'card' }))}>
                  <input type="radio" readOnly checked={form.paymentMethod === 'card'} />
                  <span><strong>{t.cardTitle}</strong><br />{t.cardHint}</span>
                </button>
                <button type="button" className={`pay-option ${form.paymentMethod === 'cod' ? 'on' : ''}`} onClick={() => setForm((current) => ({ ...current, paymentMethod: 'cod' }))}>
                  <input type="radio" readOnly checked={form.paymentMethod === 'cod'} />
                  <span><strong>{t.codTitle}</strong><br />{t.codHint}</span>
                </button>
              </div>
              {form.paymentMethod === 'card' && (
                <div>
                  <label className="field">{t.nameOnCard}<input value={form.cardName} onChange={(event) => setForm((c) => ({ ...c, cardName: event.target.value }))} /></label>
                  <label className="field">{t.cardNumber}<input inputMode="numeric" autoComplete="off" placeholder="4242 4242 4242 4242" value={form.cardNumber} onChange={(event) => setForm((c) => ({ ...c, cardNumber: event.target.value }))} /></label>
                  <label className="field">{t.expiry}<input placeholder="12 / 28" autoComplete="off" value={form.expiry} onChange={(event) => setForm((c) => ({ ...c, expiry: event.target.value }))} /></label>
                  <label className="field">{t.cvc}<input inputMode="numeric" autoComplete="off" placeholder="123" value={form.cvc} onChange={(event) => setForm((c) => ({ ...c, cvc: event.target.value }))} /></label>
                  <p className="muted">{t.testMode}</p>
                  {fieldError.card && <p className="err">{fieldError.card}</p>}
                </div>
              )}
            </section>
          </div>
          <aside className="summary">
            {cart.items.map((item) => (
              <div key={item.book.id} className="line"><span>{item.book.title}</span><span>{money(item.lineTotal, currency)}</span></div>
            ))}
            <div className="line"><span>{fill(t.booksCount, { n: cart.totalQuantity })}</span><span>{money(booksTotal, currency)}</span></div>
            <div className="line"><span>{t.delivery}</span><span>{money(fee, currency)}</span></div>
            <div className="line total"><span>{t.totalVat}</span><span>{money(total, currency)}</span></div>
            <button className="btn wide" disabled={busy} type="submit">
              {form.paymentMethod === 'card' ? t.payPlace : t.placeOrder}
            </button>
            <p className="muted">{form.paymentMethod === 'card' ? fill(t.testOnly, { price: money(total, currency) }) : t.codHint}</p>
            <p className="muted">{t.agreeOrder}</p>
            <button type="button" className="btn-ghost" onClick={() => go(1)}>{t.backToReview}</button>
          </aside>
        </form>
      )}
    </main>
  );
}

function Steps({ step }: { step: number }) {
  const { t } = useI18n();
  const labels = [t.stepReview, t.stepDelivery, t.stepConfirm];
  return (
    <div className="steps">
      {labels.map((label, index) => (
        <span key={label} className={index + 1 === step ? 'on' : ''}>
          {index + 1 < step ? '✓ ' : `${index + 1} `}
          {label}
        </span>
      ))}
    </div>
  );
}

function Summary({ books, fee, total, currency, quantity, children }: { books: number; fee: number; total: number; currency: string; quantity: number; children?: ReactNode }) {
  const { t } = useI18n();
  return (
    <aside className="summary">
      <h2>{t.orderSummary}</h2>
      <div className="line"><span>{fill(t.booksCount, { n: quantity })}</span><span>{money(books, currency)}</span></div>
      <div className="line"><span>{t.standardDelivery}</span><span>{money(fee, currency)}</span></div>
      <div className="line total"><span>{t.orderTotal}</span><span>{money(total, currency)}</span></div>
      <p className="muted">{t.vatWindow}</p>
      {children}
    </aside>
  );
}

export function Address({ order }: { order: { name: string; address: string; street: string | null; postalCode: string | null; city: string | null; country: string | null } }) {
  if (order.street) {
    return (
      <div>
        <div>{order.name}</div>
        <div>{order.street}</div>
        <div>{order.postalCode} {order.city}</div>
        <div>{order.country}</div>
      </div>
    );
  }
  return (
    <div>
      <div>{order.name}</div>
      <div>{order.address}</div>
    </div>
  );
}

function StatusText({ status }: { status: Order['status'] }) {
  const { t } = useI18n();
  return <span className={`status status-${status}`}>{statusText(status, t)}</span>;
}
