import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, ApiError, fieldErrors } from '../api/client';
import type { AdminOrder, AdminOrderPage, Book, BookInput, CategoryWithCount, Level, Page } from '../api/types';
import { fill, formatDate, itemCount, money, NEXT_STATUS, orderNo, statusText } from '../format';
import { useI18n } from '../i18n';
import { Banner, Cover, Pagination, useMobile } from '../ui';
import { Address } from './Checkout';

export function AdminBar() {
  const { t } = useI18n();
  return (
    <div className="adminbar">
      <div className="wrap">
        <span className="kicker">{t.admin}</span>
        <NavLink to="/admin/books">{t.booksTab}</NavLink>
        <NavLink to="/admin/categories">{t.categoriesTab}</NavLink>
        <NavLink to="/admin/orders">{t.ordersTab}</NavLink>
      </div>
    </div>
  );
}

export function AdminBooksPage() {
  const { t } = useI18n();
  const mobile = useMobile();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const page = Math.max(1, Number(params.get('page') || '1'));
  const [draft, setDraft] = useState(q);
  const [data, setData] = useState<Page<Book> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState<Book | null>(null);

  useEffect(() => setDraft(q), [q]);
  useEffect(() => {
    let cancel = false;
    setLoading(true);
    const query = new URLSearchParams({ page: String(page), limit: '8', sort: 'title', order: 'asc' });
    if (q) query.set('q', q);
    api<Page<Book>>(`/books?${query}`)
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
  }, [q, page, t.genericError]);

  async function remove(book: Book) {
    setError('');
    try {
      await api(`/admin/books/${book.id}`, { method: 'DELETE' });
      setConfirm(null);
      setData((current) => current && { ...current, items: current.items.filter((item) => item.id !== book.id), total: current.total - 1 });
    } catch (err) {
      setConfirm(null);
      setError(err instanceof ApiError && err.code === 'BOOK_HAS_ORDERS' ? t.bookHasOrders : t.genericError);
    }
  }

  return (
    <>
      <AdminBar />
      <main className="wrap page">
        <div className="crumbs"><Link to="/">{t.home}</Link> / {t.admin} / {t.booksTab}</div>
        <h1>{t.booksTab}</h1>
        <p className="lede">{t.manageBooks}</p>
        {loading && <Banner tone="info">{t.refreshing}<div className="progress"><span /></div></Banner>}
        {error && <Banner tone="err">{error}</Banner>}
        {confirm && (
          <Banner tone="warn">
            {fill(t.deleteBookConfirm, { title: confirm.title })}
            <div className="row-actions">
              <button type="button" className="btn-solid-danger" onClick={() => void remove(confirm)}>{t.delete}</button>
              <button type="button" className="btn-ghost" onClick={() => setConfirm(null)}>{t.cancel}</button>
            </div>
          </Banner>
        )}
        <form className="filters-row" onSubmit={(event) => { event.preventDefault(); const next = new URLSearchParams(); if (draft.trim()) next.set('q', draft.trim()); setParams(next); }}>
          <label className="search"><input placeholder={mobile ? t.searchBooks : t.searchPlaceholder} value={draft} onChange={(event) => setDraft(event.target.value)} /></label>
          <Link className="btn" to="/admin/books/new">+ {t.addBook}</Link>
        </form>
        <table className="table admin-table table-desktop">
          <thead><tr><th>{t.bookCol}</th><th>{t.author}</th><th>{t.price}</th><th>{t.stock}</th><th>{t.actions}</th></tr></thead>
          <tbody>
            {data?.items.map((book) => (
              <tr key={book.id}>
                <td><div className="line-book"><Cover src={book.coverUrl} title={book.title} /><span>{book.title}</span></div></td>
                <td>{book.author}</td>
                <td>{money(book.price, book.currency)}</td>
                <td className={book.inStock ? '' : 'err'}>{book.inStock ? fill(t.available, { n: book.stock }) : t.outOfStock}</td>
                <td className="row-actions"><Link className="btn-ghost" to={`/admin/books/${book.id}`}>{t.edit}</Link><button type="button" className="linkish" onClick={() => setConfirm(book)}>{t.delete}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mobile-lines">
          {data?.items.map((book) => (
            <article key={book.id} className="m-card">
              <div className="line-book"><Cover src={book.coverUrl} title={book.title} /><div><strong>{book.title}</strong><div>{book.author}</div><div>{money(book.price, book.currency)}</div><div>{book.inStock ? fill(t.inStockN, { n: book.stock }) : t.outOfStock}</div></div></div>
              <div className="row-actions"><Link className="btn-ghost" to={`/admin/books/${book.id}`}>{t.edit}</Link><button type="button" className="btn-danger" onClick={() => setConfirm(book)}>{t.delete}</button></div>
            </article>
          ))}
        </div>
        {data && <p className="muted">{fill(t.showing, { from: data.total ? (data.page - 1) * data.limit + 1 : 0, to: Math.min(data.page * data.limit, data.total), total: data.total })}</p>}
        {data && <Pagination page={data.page} pages={data.totalPages} variant="admin" prevLabel={t.prev} nextLabel={t.next} onPage={(next) => { const query = new URLSearchParams(params); query.set('page', String(next)); setParams(query); }} />}
      </main>
    </>
  );
}

const emptyForm = { title: '', author: '', subtitle: '', description: '', isbn: '', publisher: '', year: '', pages: '', level: '' as '' | Level, price: '', stock: '0', categoryIds: [] as number[] };

export function BookFormPage() {
  const { id } = useParams();
  const isNew = !id;
  const { t } = useI18n();
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyForm);
  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removeCover, setRemoveCover] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [blocked, setBlocked] = useState('');

  useEffect(() => {
    api<CategoryWithCount[]>('/categories').then(setCategories).catch(() => undefined);
    if (!id) return;
    api<Book>(`/books/${id}`).then((book) => {
      setForm({
        title: book.title,
        author: book.author,
        subtitle: book.subtitle ?? '',
        description: book.description ?? '',
        isbn: book.isbn ?? '',
        publisher: book.publisher ?? '',
        year: book.year ? String(book.year) : '',
        pages: book.pages ? String(book.pages) : '',
        level: book.level ?? '',
        price: String(book.price),
        stock: String(book.stock),
        categoryIds: book.categories.map((category) => category.id),
      });
      setCoverUrl(book.coverUrl);
    }).catch(() => setError(t.genericError));
  }, [id, t.genericError]);

  function body(): BookInput {
    return {
      title: form.title.trim(),
      author: form.author.trim(),
      price: Number(form.price),
      stock: Number(form.stock || 0),
      subtitle: form.subtitle.trim() || null,
      description: form.description.trim() || null,
      isbn: form.isbn.trim() || null,
      publisher: form.publisher.trim() || null,
      year: form.year ? Number(form.year) : null,
      pages: form.pages ? Number(form.pages) : null,
      level: form.level || null,
      categoryIds: form.categoryIds,
    };
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!form.title.trim()) next.title = t.fieldRequired;
    if (!form.author.trim()) next.author = t.fieldRequired;
    if (form.price === '' || Number.isNaN(Number(form.price))) next.price = t.fieldRequired;
    if (form.categoryIds.length === 0) next.categoryIds = t.chooseOne;
    const digits = form.isbn.replace(/[\s-]/g, '');
    if (digits && !/^(\d{9}[\dX]|\d{13})$/i.test(digits)) next.isbn = t.isbnError;
    setFields(next);
    setError(Object.keys(next).length ? t.checkForm : '');
    setOk('');
    if (Object.keys(next).length) return;
    try {
      const saved = isNew
        ? await api<Book>('/admin/books', { method: 'POST', json: body() })
        : await api<Book>(`/admin/books/${id}`, { method: 'PATCH', json: body() });
      let current = saved;
      if (file) {
        const data = new FormData();
        data.append('cover', file);
        current = await api<Book>(`/admin/books/${saved.id}/cover`, { method: 'POST', body: data });
      } else if (removeCover && !isNew) {
        current = await api<Book>(`/admin/books/${saved.id}/cover`, { method: 'DELETE' });
      }
      setCoverUrl(current.coverUrl);
      setFile(null);
      setPreview(null);
      setRemoveCover(false);
      setOk(isNew ? t.notPublished : t.changesSaved);
      if (isNew) navigate(`/admin/books/${saved.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ISBN_TAKEN') setFields({ isbn: t.isbnTaken });
      else if (err instanceof ApiError && err.code === 'FILE_TOO_LARGE') setError(t.fileTooBig);
      else if (err instanceof ApiError && err.code === 'INVALID_IMAGE') setError(t.badImage);
      else if (err instanceof ApiError && err.code === 'VALIDATION_ERROR') setFields(fieldErrors(err));
      else setError(err instanceof ApiError ? err.message : t.genericError);
    }
  }

  async function removeBook() {
    if (!id) return;
    try {
      await api(`/admin/books/${id}`, { method: 'DELETE' });
      navigate('/admin/books');
    } catch (err) {
      setBlocked(err instanceof ApiError && err.code === 'BOOK_HAS_ORDERS' ? t.bookHasOrders : t.genericError);
    }
  }

  const shownCover = removeCover ? null : preview || coverUrl;

  return (
    <>
      <AdminBar />
      <main className="wrap page">
        <div className="crumbs"><Link to="/">{t.home}</Link> / {t.admin} / {isNew ? t.addBookTitle : t.editBookTitle}</div>
        <h1>{isNew ? t.addBookTitle : t.editBookTitle}</h1>
        <p className="lede">{isNew ? t.addBookText : t.editBookText}</p>
        {error && <Banner tone="err">{error}</Banner>}
        {ok && <Banner tone="ok">{ok}</Banner>}
        {blocked && <Banner tone="err">{blocked}</Banner>}
        <form className="admin-grid" onSubmit={(event) => void onSubmit(event)}>
          <section className="info-card">
            <h2>{t.bookDetails}</h2>
            <p className="muted">{t.fieldsRequired}</p>
            <label className={`field ${fields.title ? 'has-err' : ''}`}>{t.title} *<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />{fields.title && <span className="err">{fields.title}</span>}</label>
            <label className={`field ${fields.author ? 'has-err' : ''}`}>{t.author} *<input value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} />{fields.author && <span className="err">{fields.author}</span>}</label>
            <label className="field">{t.subtitle}<input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} /></label>
            <label className="field">{t.description}<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
            <label className={`field ${fields.isbn ? 'has-err' : ''}`}>{t.isbn}<input value={form.isbn} onChange={(e) => setForm({ ...form, isbn: e.target.value })} />{fields.isbn && <span className="err">{fields.isbn}</span>}</label>
            <label className="field">{t.publisher}<input value={form.publisher} onChange={(e) => setForm({ ...form, publisher: e.target.value })} /></label>
            <label className="field">{t.pubYear}<input value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} /></label>
            <label className="field">{t.pages}<input value={form.pages} onChange={(e) => setForm({ ...form, pages: e.target.value })} /></label>
            <label className="field">{t.level}
              <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as '' | Level })}>
                <option value="">{t.dash}</option>
                <option value="beginner">{t.beginner}</option>
                <option value="intermediate">{t.intermediate}</option>
                <option value="advanced">{t.advanced}</option>
              </select>
            </label>
            <label className={`field ${fields.price ? 'has-err' : ''}`}>{t.price} *<input value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />{fields.price && <span className="err">{fields.price}</span>}</label>
            <label className="field">{t.stockQty}<input value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /><span className="hint">{t.stockHint}</span></label>
            <div className="field">
              <span>{t.categories}</span>
              <div className="cat-picks">
                {categories.map((category) => {
                  const on = form.categoryIds.includes(category.id);
                  return (
                    <button type="button" key={category.id} className={on ? 'on' : ''} onClick={() => setForm({ ...form, categoryIds: on ? form.categoryIds.filter((item) => item !== category.id) : [...form.categoryIds, category.id] })}>
                      {on ? '✓ ' : ''}{category.name}
                    </button>
                  );
                })}
              </div>
              {fields.categoryIds && <span className="err">{fields.categoryIds}</span>}
            </div>
          </section>
          <div>
            <section className="info-card">
              <h2>{t.cover}</h2>
              <div className="book-cover" style={{ minHeight: 220 }}>
                {shownCover ? <img className="cover" alt="" src={shownCover} style={{ maxHeight: 220 }} /> : <p>{t.coverEmpty}</p>}
              </div>
              <label className="btn-ghost">{file || coverUrl ? t.replaceCover : t.uploadCover}
                <input hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
                  const next = event.target.files?.[0] ?? null;
                  setFile(next);
                  setRemoveCover(false);
                  setPreview(next ? URL.createObjectURL(next) : null);
                }} />
              </label>
              {!isNew && coverUrl && <button type="button" className="btn-ghost" onClick={() => { setRemoveCover(true); setFile(null); setPreview(null); }}>{t.removeCover}</button>}
              <p className="muted">{t.coverHint}</p>
            </section>
            <section className="info-card" style={{ marginTop: 16 }}>
              <h2>{isNew ? t.readyTitle : t.keepCurrent}</h2>
              <p>{isNew ? t.readyText : t.keepCurrentText}</p>
              <button className="btn" type="submit">{t.save}</button>
              <Link className="btn-ghost" to="/admin/books">{t.cancel}</Link>
              {!isNew && <button type="button" className="btn" disabled={Boolean(blocked)} onClick={() => void removeBook()}>{t.delete}</button>}
              {isNew && <p className="muted">{t.notPublished}</p>}
            </section>
          </div>
        </form>
      </main>
    </>
  );
}

export function CategoriesPage() {
  const { t } = useI18n();
  const [items, setItems] = useState<CategoryWithCount[]>([]);
  const [name, setName] = useState('');
  const [type, setType] = useState<'language' | 'topic' | ''>('');
  const [edit, setEdit] = useState<CategoryWithCount | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CategoryWithCount | null>(null);
  const [ok, setOk] = useState('');
  const [error, setError] = useState('');

  function load() {
    api<CategoryWithCount[]>('/categories').then(setItems).catch(() => setError(t.genericError));
  }
  useEffect(load, []);

  async function add(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!name.trim() || !type) { setError(t.fieldRequired); return; }
    try {
      await api('/admin/categories', { method: 'POST', json: { name: name.trim(), type } });
      setOk(fill(t.categoryAdded, { name: name.trim() }));
      setName('');
      setType('');
      load();
    } catch (err) {
      setError(err instanceof ApiError && err.code === 'CATEGORY_EXISTS' ? t.categoryExists : t.genericError);
    }
  }

  async function saveEdit() {
    if (!edit) return;
    try {
      await api(`/admin/categories/${edit.id}`, { method: 'PATCH', json: { name: edit.name, type: edit.type } });
      setEdit(null);
      load();
    } catch (err) {
      setError(err instanceof ApiError && err.code === 'CATEGORY_EXISTS' ? t.categoryExists : t.genericError);
    }
  }

  async function remove() {
    if (!pendingDelete) return;
    await api(`/admin/categories/${pendingDelete.id}`, { method: 'DELETE' });
    setPendingDelete(null);
    load();
  }

  const books = items.reduce((sum, item) => sum + item.bookCount, 0);

  return (
    <>
      <AdminBar />
      <main className="wrap page">
        <div className="crumbs"><Link to="/">{t.home}</Link> / {t.admin} / {t.categoriesTitle}</div>
        <h1>{t.categoriesTitle}</h1>
        <p className="lede">{t.categoriesText}</p>
        {ok && <Banner tone="ok">{ok}</Banner>}
        {error && <Banner tone="err">{error}</Banner>}
        {edit && <Banner tone="info">{t.editing}</Banner>}
        <div className="admin-grid">
          <div>
            <table className="table admin-table table-desktop">
              <thead><tr><th>{t.name}</th><th>{t.type}</th><th>{t.books}</th><th>{t.actions}</th></tr></thead>
              <tbody>
                {items.map((category) => (
                  <tr key={category.id}>
                    <td>{edit?.id === category.id ? <input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /> : category.name}</td>
                    <td>{edit?.id === category.id ? (
                      <select value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value as 'language' | 'topic' })}>
                        <option value="language">{t.languageType}</option>
                        <option value="topic">{t.topicType}</option>
                      </select>
                    ) : (category.type === 'language' ? t.languageType : t.topicType)}</td>
                    <td>{category.bookCount}</td>
                    <td className="row-actions">
                      {edit?.id === category.id ? (
                        <>
                          <button type="button" className="btn" onClick={() => void saveEdit()}>{t.save}</button>
                          <button type="button" className="btn-ghost" onClick={() => setEdit(null)}>{t.cancel}</button>
                        </>
                      ) : (
                        <>
                          <button type="button" className="btn-ghost" onClick={() => setEdit(category)}>{t.edit}</button>
                          <button type="button" className="linkish" onClick={() => setPendingDelete(category)}>{t.delete}</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mobile-lines">
              {items.map((category) => (
                <article key={category.id} className="m-card">
                  <strong>{category.name}</strong>
                  <div>{category.type === 'language' ? t.languageType : t.topicType} · {fill(t.nBooks, { n: category.bookCount })}</div>
                  <div className="row-actions">
                    <button type="button" className="btn-ghost" onClick={() => setEdit(category)}>{t.edit}</button>
                    <button type="button" className="btn-danger" onClick={() => setPendingDelete(category)}>{t.delete}</button>
                  </div>
                </article>
              ))}
            </div>
            {pendingDelete && (
              <Banner tone="err">
                <strong>{fill(t.deleteCategoryAsk, { name: pendingDelete.name })}</strong>
                <p>{t.deleteCategoryText}</p>
                <div className="row-actions">
                  <button type="button" className="btn-solid-danger" onClick={() => void remove()}>{t.deleteCategory}</button>
                  <button type="button" className="btn-ghost" onClick={() => setPendingDelete(null)}>{t.cancel}</button>
                </div>
              </Banner>
            )}
            <p className="muted">{fill(t.categoriesFoot, { categories: items.length, books })}</p>
          </div>
          <form className="info-card" onSubmit={(event) => void add(event)}>
            <h2>{t.addCategory}</h2>
            <label className="field">{t.name}<input placeholder={t.categoryNamePh} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="field">{t.type}
              <select value={type} onChange={(e) => setType(e.target.value as 'language' | 'topic' | '')}>
                <option value="">{t.selectType}</option>
                <option value="language">{t.languageType}</option>
                <option value="topic">{t.topicType}</option>
              </select>
            </label>
            <p className="muted">{t.typeHint}</p>
            <button className="btn" type="submit">{t.addCategory}</button>
          </form>
        </div>
      </main>
    </>
  );
}

export function AdminOrdersPage() {
  const { t, intl } = useI18n();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const page = Math.max(1, Number(params.get('page') || '1'));
  const [draft, setDraft] = useState(q);
  const [data, setData] = useState<AdminOrderPage | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    setError(false);
    const query = new URLSearchParams({ page: String(page), limit: '8' });
    if (q) query.set('q', q);
    if (status) query.set('status', status);
    api<AdminOrderPage>(`/admin/orders?${query}`)
      .then((result) => { if (!cancel) setData(result); })
      .catch(() => { if (!cancel) setError(true); })
      .finally(() => { if (!cancel) setLoading(false); });
    return () => { cancel = true; };
  }, [q, status, page, tick]);

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  }

  return (
    <>
      <AdminBar />
      <main className="wrap page">
        <h1>{t.ordersTab}</h1>
        <p className="lede">{t.ordersAdminText}</p>
        {data && (
          <div className="stats">
            <div className="stat"><b>{data.counts.pendingPayment}</b>{t.pendingPayment}</div>
            <div className="stat"><b>{data.counts.readyToShip}</b>{t.readyToShip}</div>
            <div className="stat"><b>{data.counts.totalOrders}</b>{t.totalOrders}</div>
          </div>
        )}
        <form className="filters-row" onSubmit={(event) => { event.preventDefault(); update('q', draft.trim()); }}>
          <label className="search"><input placeholder={t.searchOrdersPh} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={t.searchOrders} /></label>
          <select aria-label={t.status} value={status} onChange={(e) => update('status', e.target.value)}>
            <option value="">{t.allStatuses}</option>
            {(['pending', 'paid', 'shipped', 'delivered', 'cancelled'] as const).map((value) => <option key={value} value={value}>{t[value]}</option>)}
          </select>
        </form>
        {loading && <Banner tone="info">{t.loading}</Banner>}
        {error && <Banner tone="err">{t.loadError}<button type="button" className="btn" onClick={() => setTick((n) => n + 1)}>{t.retry}</button></Banner>}
        {data && <p className="muted">{fill(t.newestFirst, { n: data.total })}</p>}
        <table className="table admin-table table-desktop">
          <thead><tr><th>{t.orderNumber}</th><th>{t.date}</th><th>{t.customer}</th><th>{t.total}</th><th>{t.status}</th><th></th></tr></thead>
          <tbody>
            {data?.items.map((order) => (
              <tr key={order.id}>
                <td>{orderNo(order.id)}</td>
                <td>{formatDate(order.createdAt, intl) ?? t.unknownDate}</td>
                <td>{order.user ? <><div>{order.user.name}</div><div className="muted">{order.user.email}</div></> : <span className="muted">{t.guest}</span>}</td>
                <td>{money(order.total, order.currency)}</td>
                <td><span className={`status oval status-${order.status}`}>{statusText(order.status, t)}</span></td>
                <td><Link className="btn-ghost" to={`/admin/orders/${order.id}`}>{t.view}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mobile-lines">
          {data?.items.map((order) => (
            <article key={order.id} className="m-card">
              <div className="line"><strong>{orderNo(order.id)}</strong><span className={`status oval status-${order.status}`}>{statusText(order.status, t)}</span></div>
              <div>{order.user?.name ?? t.guest}</div>
              <div>{money(order.total, order.currency)}</div>
              <Link className="btn" to={`/admin/orders/${order.id}`}>{t.viewOrder}</Link>
            </article>
          ))}
        </div>
        {data && <Pagination page={data.page} pages={data.totalPages} variant="admin" prevLabel={t.prev} nextLabel={t.next} onPage={(next) => update('page', String(next))} />}
      </main>
    </>
  );
}

export function AdminOrderPage() {
  const { id } = useParams();
  const { t, intl } = useI18n();
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [next, setNext] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  useEffect(() => {
    api<AdminOrder>(`/admin/orders/${id}`).then((result) => {
      setOrder(result);
      setNext(NEXT_STATUS[result.status][0] ?? '');
    }).catch(() => setError(t.genericError));
  }, [id, t.genericError]);

  async function update(event: FormEvent) {
    event.preventDefault();
    if (!order || !next) return;
    setError('');
    try {
      const updated = await api<AdminOrder>(`/admin/orders/${order.id}/status`, { method: 'PATCH', json: { status: next } });
      setOrder(updated);
      setNext(NEXT_STATUS[updated.status][0] ?? '');
      setOk(t.statusUpdated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.genericError);
    }
  }

  if (!order) return <><AdminBar /><main className="wrap page">{error ? <Banner tone="err">{error}</Banner> : <Banner tone="info">{t.loading}</Banner>}</main></>;
  const allowed = NEXT_STATUS[order.status];
  const when = formatDate(order.createdAt, intl, true);

  return (
    <>
      <AdminBar />
      <main className="wrap page">
        <div className="crumbs"><Link to="/">{t.home}</Link> / {t.admin} / <Link to="/admin/orders">{t.ordersTab}</Link> / {orderNo(order.id)}</div>
        <Link to="/admin/orders">← {t.backToOrders}</Link>
        <h1>{orderNo(order.id)}</h1>
        <p>{when ? fill(t.placedOn, { date: when }) : t.unknownDate}</p>
        <Banner tone={order.status === 'cancelled' ? 'err' : order.status === 'pending' ? 'warn' : 'info'}>{t.awaiting}</Banner>
        {ok && <Banner tone="ok">{ok}</Banner>}
        {error && <Banner tone="err">{error}</Banner>}
        <div className="cards-3">
          <section className="info-card">
            <h2>{t.customer}</h2>
            {order.user ? <><p>{order.user.name}</p><p>{order.user.email}</p></> : <p>{t.noAccount}</p>}
            <p className="muted">{t.emailNote}</p>
          </section>
          <section className="info-card">
            <h2>{t.recipientDelivery}</h2>
            <Address order={order} />
            <p className="muted">{t.courier}</p>
          </section>
          <section className="info-card">
            <h2>{t.paymentMethod}</h2>
            <p>{order.paymentMethod === 'card' ? t.creditCard : t.codTitle}</p>
            <p>{order.paymentState === 'unpaid' ? t.awaitingPayment : order.paymentState === 'due_on_delivery' ? t.codAdmin : order.paymentState === 'paid' ? t.paymentReceived : t.cancelled}</p>
          </section>
        </div>
        <h2>{t.orderedBooks.replace('({n})', '')}</h2>
        <table className="table admin-table">
          <thead><tr><th>{t.bookCol}</th><th>{t.unitPrice}</th><th>{t.quantity}</th><th>{t.lineTotal}</th></tr></thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.bookId}>
                <td>{item.title}</td>
                <td>{money(item.unitPrice, order.currency)}</td>
                <td>{item.quantity}</td>
                <td>{money(item.lineTotal, order.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>{fill(t.subtotalBooks, { n: itemCount(order.items) })} {money(order.subtotal, order.currency)}</p>
        <p>{t.delivery} {money(order.deliveryFee, order.currency)}</p>
        <p><strong>{t.total} {money(order.total, order.currency)}</strong></p>
        <p className="muted">{t.vatLine}</p>
        <form className="info-card" onSubmit={(event) => void update(event)}>
          <h2>{t.updateStatus}</h2>
          <p>{fill(t.currentStatus, { status: statusText(order.status, t) })}</p>
          {allowed.length > 0 ? (
            <>
              <label className="field">{t.nextStatus}
                <select value={next} onChange={(e) => setNext(e.target.value)}>
                  {allowed.map((status) => <option key={status} value={status}>{statusText(status, t)}</option>)}
                </select>
              </label>
              <p className="muted">{t.onlyValid}</p>
              <button className="btn" type="submit">{t.updateStatus}</button>
              <p className="muted">{t.notifyNote}</p>
            </>
          ) : <p>{t.ruleFinal}</p>}
        </form>
        <section className="info-card" style={{ marginTop: 16 }}>
          <h2>{t.statusRules}</h2>
          <p>{t.rulePending}</p>
          <p>{t.rulePaid}</p>
          <p>{t.ruleShipped}</p>
          <p>{t.ruleFinal}</p>
        </section>
        <section className="info-card" style={{ marginTop: 16 }}>
          <h2>{t.activity}</h2>
          {order.activity.length === 0 && <p>{t.noActivity}</p>}
          {order.activity.map((event) => (
            <p key={event.at}>{formatDate(event.at, intl, true)}. {t.orderPlaced}</p>
          ))}
          <p className="muted">{fill(t.currentStatus, { status: statusText(order.status, t) })}</p>
        </section>
      </main>
    </>
  );
}
