import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import type { StockShortage } from '../api/types';
import { fill, money } from '../format';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { Banner, Cover, Qty } from '../ui';

export function CartPage() {
  const { t } = useI18n();
  const { user, serverCart, guestLines, setLineQty, removeLine } = useStore();
  const navigate = useNavigate();
  const lines = user
    ? (serverCart?.items ?? []).map((item) => ({
        bookId: item.book.id,
        title: item.book.title,
        author: item.book.author,
        price: item.book.price,
        currency: item.book.currency,
        coverUrl: item.book.coverUrl,
        stock: item.book.stock,
        quantity: item.quantity,
        lineTotal: item.lineTotal,
      }))
    : guestLines.map((line) => ({
        ...line,
        lineTotal: Math.round(line.price * line.quantity * 100) / 100,
      }));
  const currency = lines[0]?.currency ?? 'PLN';
  const booksTotal = user ? (serverCart?.total ?? 0) : lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);
  const shortage = lines.find((line) => line.quantity > line.stock);

  async function change(bookId: number, next: number) {
    try {
      await setLineQty(bookId, next);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INSUFFICIENT_STOCK') {
        const available = (err.details as StockShortage[])[0]?.available;
        if (available) await setLineQty(bookId, available).catch(() => undefined);
      }
    }
  }

  return (
    <main className="wrap page">
      <Link to="/">← {t.continueBrowsing}</Link>
      <h1>{t.yourCart}</h1>
      <p className="lede">{lines.length === 0 ? t.cartEmptyLead : fill(t.cartPromise, { n: quantity })}</p>
      {lines.length > 0 && (
        <div className="steps">
          <span className="on">1 {t.stepCart}</span>
          <span>2 {t.stepDetails}</span>
          <span>3 {t.stepPayment}</span>
        </div>
      )}
      {shortage && (
        <Banner tone="err">
          {fill(t.stockBanner, {
            title: shortage.title,
            available: shortage.stock,
            requested: shortage.quantity,
          })}
        </Banner>
      )}
      {lines.length === 0 ? (
        <div className="empty">
          <IconCartLarge />
          <h2>{t.emptyTitle}</h2>
          <p>{t.emptyText}</p>
          <Link className="btn" to="/">
            {t.explore}
          </Link>
        </div>
      ) : (
        <div className="cart-layout">
          <div>
            <table className="table table-desktop">
              <thead>
                <tr>
                  <th>{t.bookCol}</th>
                  <th>{t.unitPrice}</th>
                  <th>{t.quantity}</th>
                  <th>{t.lineTotal}</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => (
                  <tr key={line.bookId}>
                    <td>
                      <div className="line-book">
                        <Cover src={line.coverUrl} title={line.title} />
                        <div>
                          <Link to={`/books/${line.bookId}`}>{line.title}</Link>
                          <div className="muted">{line.author}</div>
                          <button type="button" className="linkish" onClick={() => void removeLine(line.bookId)}>
                            {t.remove}
                          </button>
                        </div>
                      </div>
                    </td>
                    <td>{money(line.price, line.currency)}</td>
                    <td>
                      <Qty
                        value={line.quantity}
                        max={Math.max(line.quantity, line.stock)}
                        bad={line.quantity > line.stock}
                        onChange={(value) => void change(line.bookId, value)}
                        decreaseLabel={t.decrease}
                        increaseLabel={t.increase}
                      />
                    </td>
                    <td>{money(line.lineTotal, line.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mobile-lines">
              {lines.map((line) => (
                <article key={line.bookId} className="m-card">
                  <div className="line-book">
                    <Cover src={line.coverUrl} title={line.title} />
                    <div>
                      <strong>{line.title}</strong>
                      <div className="muted">{line.author}</div>
                      <div>{fill(t.eachPrice, { price: money(line.price, line.currency) })}</div>
                    </div>
                  </div>
                  <Qty
                    value={line.quantity}
                    max={Math.max(line.quantity, line.stock)}
                    bad={line.quantity > line.stock}
                    onChange={(value) => void change(line.bookId, value)}
                    decreaseLabel={t.decrease}
                    increaseLabel={t.increase}
                  />
                  <button type="button" className="linkish" onClick={() => void removeLine(line.bookId)}>
                    {t.remove}
                  </button>
                  <div>{fill(t.lineShort, { price: money(line.lineTotal, line.currency) })}</div>
                </article>
              ))}
            </div>
          </div>
          <aside className="summary">
            <h2>{t.orderSummary}</h2>
            <div className="line">
              <span>{fill(t.booksCount, { n: quantity })}</span>
              <span>{money(booksTotal, currency)}</span>
            </div>
            <div className="line">
              <span>{t.deliveryLater}</span>
            </div>
            <div className="line total">
              <span>{t.orderTotal}</span>
              <span>{money(booksTotal, currency)}</span>
            </div>
            <p className="muted">{t.vatNoDelivery}</p>
            <button
              type="button"
              className="btn wide"
              disabled={Boolean(shortage)}
              onClick={() => navigate(user ? '/checkout' : '/login?next=/checkout')}
            >
              {shortage ? t.updateToCheckout : t.checkout}
            </button>
            {shortage && <p className="err">{t.reduceToContinue}</p>}
            <p className="muted">{t.secureNote}</p>
          </aside>
        </div>
      )}
    </main>
  );
}

function IconCartLarge() {
  return (
    <svg width="48" height="48" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 6h15l-1.4 8.2a2 2 0 0 1-2 1.6H9.1a2 2 0 0 1-2-1.6L5.4 4.5H3" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}
