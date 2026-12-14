import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import type { Book, CategoryWithCount, Page } from '../api/types';
import { cardMeta, fill, money } from '../format';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { Banner, Cover, Pagination, useMobile } from '../ui';

const SORTS = ['newest', 'title', 'price', 'year'] as const;

function readList(params: URLSearchParams, key: string) {
  return params.getAll(key).flatMap((value) => value.split(',')).filter(Boolean);
}

export function CatalogPage() {
  const { t } = useI18n();
  const { addBook } = useStore();
  const mobile = useMobile();
  const [params, setParams] = useSearchParams();
  const [books, setBooks] = useState<Page<Book> | null>(null);
  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [matchCount, setMatchCount] = useState<number | null>(null);

  const q = params.get('q') ?? '';
  const languages = readList(params, 'language');
  const topics = readList(params, 'topic');
  const level = params.get('level') ?? '';
  const inStock = params.get('inStock') === 'true';
  const sort = SORTS.includes(params.get('sort') as (typeof SORTS)[number])
    ? (params.get('sort') as (typeof SORTS)[number])
    : 'newest';
  const page = Math.max(1, Number(params.get('page') || '1'));
  const limit = mobile ? 6 : 8;

  const [draft, setDraft] = useState({ languages, topics, level, inStock, sort });

  useEffect(() => {
    api<CategoryWithCount[]>('/categories')
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    const query = new URLSearchParams();
    if (q) query.set('q', q);
    languages.forEach((value) => query.append('language', value));
    topics.forEach((value) => query.append('topic', value));
    if (level) query.set('level', level);
    if (inStock) query.set('inStock', 'true');
    query.set('sort', sort);
    query.set('order', sort === 'title' || sort === 'price' ? 'asc' : 'desc');
    query.set('page', String(page));
    query.set('limit', String(limit));
    let cancel = false;
    setLoading(true);
    setError('');
    api<Page<Book>>(`/books?${query}`)
      .then((result) => {
        if (!cancel) setBooks(result);
      })
      .catch((err: unknown) => {
        if (!cancel) setError(err instanceof ApiError ? err.message : t.genericError);
      })
      .finally(() => {
        if (!cancel) setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, [q, languages.join(','), topics.join(','), level, inStock, sort, page, limit, t.genericError]);

  useEffect(() => {
    if (!drawer) return;
    const query = new URLSearchParams();
    draft.languages.forEach((value) => query.append('language', value));
    draft.topics.forEach((value) => query.append('topic', value));
    if (draft.level) query.set('level', draft.level);
    if (draft.inStock) query.set('inStock', 'true');
    if (q) query.set('q', q);
    query.set('limit', '1');
    api<Page<Book>>(`/books?${query}`)
      .then((result) => setMatchCount(result.total))
      .catch(() => setMatchCount(null));
  }, [drawer, draft, q]);

  function write(next: URLSearchParams) {
    next.delete('page');
    setParams(next);
  }

  function toggle(key: 'language' | 'topic', slug: string) {
    const next = new URLSearchParams(params);
    const values = readList(next, key).filter((value) => value !== slug);
    if (!readList(params, key).includes(slug)) values.push(slug);
    next.delete(key);
    values.forEach((value) => next.append(key, value));
    write(next);
  }

  function setLevel(value: string) {
    const next = new URLSearchParams(params);
    if (level === value) next.delete('level');
    else next.set('level', value);
    write(next);
  }

  const langs = categories.filter((category) => category.type === 'language');
  const topicList = categories.filter((category) => category.type === 'topic');
  const sortLabel = { newest: t.sortNewest, title: t.sortTitle, price: t.sortPrice, year: t.sortYear };
  const from = books && books.total > 0 ? (books.page - 1) * books.limit + 1 : 0;
  const to = books ? Math.min(books.page * books.limit, books.total) : 0;
  const active = [
    ...languages.map((slug) => ({ key: 'language', slug, name: langs.find((item) => item.slug === slug)?.name ?? slug })),
    ...topics.map((slug) => ({ key: 'topic', slug, name: topicList.find((item) => item.slug === slug)?.name ?? slug })),
    ...(level ? [{ key: 'level', slug: level, name: t[level as 'beginner'] }] : []),
    ...(inStock ? [{ key: 'stock', slug: 'true', name: t.inStockOnly }] : []),
  ];

  function clearFilters() {
    const next = new URLSearchParams();
    if (q) next.set('q', q);
    setParams(next);
  }

  async function onAdd(book: Book) {
    setError('');
    try {
      await addBook(book, 1);
    } catch (err) {
      setError(err instanceof ApiError ? t.stockBanner.replace('{title}', book.title).replaceAll('{available}', String(book.stock)).replace('{requested}', '1') : t.genericError);
    }
  }

  const filters = (source: typeof draft, live: boolean) => (
    <>
      <div className="filter-block">
        <h3>{t.programmingLanguage}</h3>
        {langs.map((category) => (
          <label key={category.id} className="check">
            <input
              type="checkbox"
              checked={source.languages.includes(category.slug)}
              onChange={() =>
                live
                  ? toggle('language', category.slug)
                  : setDraft((current) => ({
                      ...current,
                      languages: current.languages.includes(category.slug)
                        ? current.languages.filter((slug) => slug !== category.slug)
                        : [...current.languages, category.slug],
                    }))
              }
            />
            {category.name}
          </label>
        ))}
      </div>
      <div className="filter-block">
        <h3>{t.topic}</h3>
        {topicList.map((category) => (
          <label key={category.id} className="check">
            <input
              type="checkbox"
              checked={source.topics.includes(category.slug)}
              onChange={() =>
                live
                  ? toggle('topic', category.slug)
                  : setDraft((current) => ({
                      ...current,
                      topics: current.topics.includes(category.slug)
                        ? current.topics.filter((slug) => slug !== category.slug)
                        : [...current.topics, category.slug],
                    }))
              }
            />
            {category.name}
          </label>
        ))}
      </div>
      <div className="filter-block">
        <h3>{t.level}</h3>
        {(['beginner', 'intermediate', 'advanced'] as const).map((value) => (
          <label key={value} className="check">
            <input
              type="checkbox"
              checked={source.level === value}
              onChange={() => (live ? setLevel(value) : setDraft((current) => ({ ...current, level: current.level === value ? '' : value })))}
            />
            {t[value]}
          </label>
        ))}
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={source.inStock}
          onChange={() => {
            if (live) {
              const next = new URLSearchParams(params);
              if (inStock) next.delete('inStock');
              else next.set('inStock', 'true');
              write(next);
            } else setDraft((current) => ({ ...current, inStock: !current.inStock }));
          }}
        />
        {t.inStockOnly}
      </label>
    </>
  );

  return (
    <main className="wrap page">
      <section className="hero">
        <div>
          <div className="kicker">{t.heroKicker}</div>
          <h1>{t.heroTitle}</h1>
          <p className="lede">{t.heroText}</p>
        </div>
        <div className="lime">
          <strong>{t.heroBannerTitle}</strong>
          <span>{t.heroBannerText}</span>
        </div>
        <p className="mobile-only muted">{t.mobileKicker}</p>
      </section>
      {loading && (
        <Banner tone="info">
          {t.loadingCatalog}
          <div className="progress" aria-hidden="true">
            <span />
          </div>
        </Banner>
      )}
      {error && <Banner tone="err">{error}</Banner>}
      <div className="catalog">
        <aside className="side">
          <div className="line">
            <h2>{t.filters}</h2>
            <button type="button" className="linkish" onClick={clearFilters}>
              {t.resetAll}
            </button>
          </div>
          {filters({ languages, topics, level, inStock, sort }, true)}
          <p className="muted">{t.checkoutHint}</p>
        </aside>
        <section>
          <div className="toolbar">
            <div>
              <h2>{t.allBooks}</h2>
              <p className="muted">{fill(t.titlesCount, { n: books?.total ?? 0 })}</p>
            </div>
            <label>
              <span className="muted">{t.sortBy}</span>
              <select
                aria-label={t.sortBy}
                value={sort}
                onChange={(event) => {
                  const next = new URLSearchParams(params);
                  next.set('sort', event.target.value);
                  write(next);
                }}
              >
                {SORTS.map((value) => (
                  <option key={value} value={value}>
                    {sortLabel[value]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button
            type="button"
            className="btn-ghost filter-launch"
            onClick={() => {
              setDraft({ languages, topics, level, inStock, sort });
              setDrawer(true);
            }}
          >
            {t.filtersSort}
          </button>
          {active.length > 0 && (
            <div className="chips">
              {active.map((chip) => (
                <button
                  key={`${chip.key}-${chip.slug}`}
                  type="button"
                  className="chip"
                  onClick={() => {
                    if (chip.key === 'level') setLevel(chip.slug);
                    else if (chip.key === 'stock') {
                      const next = new URLSearchParams(params);
                      next.delete('inStock');
                      write(next);
                    } else toggle(chip.key as 'language' | 'topic', chip.slug);
                  }}
                >
                  {chip.name} ×
                </button>
              ))}
            </div>
          )}
          {!loading && books && books.total === 0 && (
            <div className="empty">
              <h2>{t.noBooks}</h2>
              <p>{t.noBooksText}</p>
              <button type="button" className="btn" onClick={clearFilters}>
                {t.clearAll}
              </button>
            </div>
          )}
          <div className="grid">
            {books?.items.map((book) => (
              <article key={book.id} className="card">
                <Link to={`/books/${book.id}`} className="card-cover">
                  <Cover src={book.coverUrl} title={book.title} />
                  {!book.inStock && <span className="stock-flag">{t.outOfStock}</span>}
                </Link>
                <div className="meta">{cardMeta(book, t)}</div>
                <h3>
                  <Link to={`/books/${book.id}`}>{book.title}</Link>
                </h3>
                <div className="muted">{book.author}</div>
                <div className="price">{money(book.price, book.currency)}</div>
                {book.inStock ? (
                  <button type="button" className="btn" onClick={() => void onAdd(book)}>
                    {t.addToCart}
                  </button>
                ) : (
                  <button type="button" className="btn" disabled>
                    {t.outOfStock}
                  </button>
                )}
              </article>
            ))}
          </div>
          {books && books.total > 0 && (
            <p className="muted" style={{ marginTop: 16 }}>
              {fill(t.showing, { from, to, total: books.total })}
            </p>
          )}
          {books && (
            <Pagination
              page={books.page}
              pages={books.totalPages}
              prevLabel={t.prev}
              nextLabel={t.next}
              variant="store"
              onPage={(nextPage) => {
                const next = new URLSearchParams(params);
                next.set('page', String(nextPage));
                setParams(next);
              }}
            />
          )}
        </section>
      </div>
      {drawer && (
        <div className="drawer" role="presentation" onClick={() => setDrawer(false)}>
          <div className="drawer-card" role="dialog" aria-label={t.filtersSort} onClick={(event) => event.stopPropagation()}>
            <div className="line">
              <h2>{t.filtersSort}</h2>
              <button type="button" className="linkish" onClick={() => setDrawer(false)}>
                {t.close}
              </button>
            </div>
            <p>{t.filterIntro}</p>
            <div className="filter-block">
              <h3>{t.sortBy}</h3>
              {SORTS.map((value) => (
                <button key={value} type="button" className={`btn-ghost ${draft.sort === value ? 'btn' : ''}`} onClick={() => setDraft((current) => ({ ...current, sort: value }))}>
                  {sortLabel[value]}
                </button>
              ))}
            </div>
            {filters(draft, false)}
            <p>{matchCount !== null ? fill(t.booksMatch, { n: matchCount }) : t.loading}</p>
            <div className="row-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setDraft({ languages: [], topics: [], level: '', inStock: false, sort: 'newest' })}
              >
                {t.resetAll}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const next = new URLSearchParams();
                  if (q) next.set('q', q);
                  draft.languages.forEach((value) => next.append('language', value));
                  draft.topics.forEach((value) => next.append('topic', value));
                  if (draft.level) next.set('level', draft.level);
                  if (draft.inStock) next.set('inStock', 'true');
                  next.set('sort', draft.sort);
                  setParams(next);
                  setDrawer(false);
                }}
              >
                {fill(t.showBooks, { n: matchCount ?? 0 })}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
