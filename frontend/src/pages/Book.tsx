import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import type { Book, StockShortage } from '../api/types';
import { cardMeta, fill, money } from '../format';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { Banner, Cover, Qty } from '../ui';

export function BookPage() {
  const { id } = useParams();
  const { t } = useI18n();
  const { addBook } = useStore();
  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [qty, setQty] = useState(1);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    setMissing(false);
    api<Book>(`/books/${id}`)
      .then((result) => {
        if (!cancel) {
          setBook(result);
          setQty(1);
        }
      })
      .catch(() => {
        if (!cancel) setMissing(true);
      })
      .finally(() => {
        if (!cancel) setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, [id]);

  if (loading) {
    return (
      <main className="wrap page">
        <Banner tone="info">{t.loading}</Banner>
      </main>
    );
  }
  if (!book || missing) {
    return (
      <main className="wrap page">
        <div className="empty">
          <h1>{t.noBooks}</h1>
          <Link className="btn" to="/">
            {t.backCatalog}
          </Link>
        </div>
      </main>
    );
  }

  const language = book.categories.find((category) => category.type === 'language');
  const paragraphs = (book.description ?? '').split(/\n\s*\n/).filter(Boolean);

  return (
    <main className="wrap page">
      <div className="crumbs">
        <Link to="/">{t.allBooks}</Link>
        {language && (
          <>
            <span>/</span>
            <Link to={`/?language=${language.slug}`}>{language.name}</Link>
          </>
        )}
        <span>/</span>
        <span>{book.title}</span>
      </div>
      <p className="mobile-only">
        <Link to="/">← {t.allBooks}</Link>
      </p>
      {error && <Banner tone="err">{error}</Banner>}
      <article className="book">
        <div className="book-cover">
          <Cover src={book.coverUrl} title={book.title} />
        </div>
        <div>
          <div className="meta">{cardMeta(book, t)}</div>
          <h1>{book.title}</h1>
          <p className="lede">{fill(t.byAuthor, { name: book.author })}</p>
          {book.subtitle && <p>{book.subtitle}</p>}
          <div className="big-price">{money(book.price, book.currency)}</div>
          <div className="muted">{t.includingVat}</div>
          <p>
            <span className={book.inStock ? 'pill pill-ok' : 'pill pill-off'}>
              {book.inStock ? t.inStock : t.outOfStock}
            </span>
          </p>
          <div className="buy-row">
            <Qty
              value={qty}
              max={Math.max(1, book.stock)}
              onChange={setQty}
              decreaseLabel={t.decrease}
              increaseLabel={t.increase}
            />
            <button
              type="button"
              className="btn"
              disabled={!book.inStock}
              onClick={() => {
                setError('');
                void addBook(book, qty).catch((err: unknown) => {
                  if (err instanceof ApiError && err.code === 'INSUFFICIENT_STOCK') {
                    const shortage = (err.details as StockShortage[] | undefined)?.[0];
                    setError(
                      fill(t.stockBanner, {
                        title: shortage?.title ?? book.title,
                        available: shortage?.available ?? book.stock,
                        requested: shortage?.requested ?? qty,
                      }),
                    );
                  } else setError(err instanceof ApiError ? err.message : t.genericError);
                });
              }}
            >
              {book.inStock ? t.addToCart : t.outOfStock}
            </button>
          </div>
          <p className="muted">{book.inStock ? t.dispatch : t.unavailable}</p>
          <p className="muted">{t.secureCheckout}</p>
        </div>
      </article>
      <section className="page">
        <h2>{t.aboutBook}</h2>
        {paragraphs.length > 0 ? paragraphs.map((paragraph) => (
          <p key={paragraph.slice(0, 24)} className="prose" style={{ marginTop: 12 }}>
            {paragraph}
          </p>
        )) : <p className="muted">{t.noDescription}</p>}
        <div className="desktop-only" style={{ marginTop: 24 }}>
          <h2>{t.learnTitle}</h2>
          <ul>
            <li>{t.learn1}</li>
            <li>{t.learn2}</li>
            <li>{t.learn3}</li>
          </ul>
        </div>
        <h2 style={{ marginTop: 24 }}>{t.bookDetails}</h2>
        <table className="specs">
          <tbody>
            <tr><th>{t.publisher}</th><td>{book.publisher ?? t.dash}</td></tr>
            <tr><th>{t.pubYear}</th><td>{book.year ?? t.dash}</td></tr>
            <tr><th>{t.pages}</th><td>{book.pages ?? t.dash}</td></tr>
            <tr><th>{t.isbn}</th><td>{book.isbn ?? t.dash}</td></tr>
            <tr><th>{t.level}</th><td>{book.level ? t[book.level] : t.dash}</td></tr>
            <tr><th>{t.categories}</th><td>{book.categories.map((category) => category.name).join(', ') || t.dash}</td></tr>
          </tbody>
        </table>
      </section>
    </main>
  );
}
