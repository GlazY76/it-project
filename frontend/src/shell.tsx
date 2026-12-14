import { useEffect, useState, type FormEvent } from 'react';
import { Link, Outlet, useNavigate, useSearchParams } from 'react-router-dom';
import { useI18n, type Locale } from './i18n';
import { useStore } from './store';
import { IconBook, IconCart, IconSearch } from './ui';

export function Shell() {
  const { t, locale, setLocale } = useI18n();
  const { user, cartCount, notice, clearNotice, logout } = useStore();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => setQ(params.get('q') ?? ''), [params]);

  function onSearch(event: FormEvent) {
    event.preventDefault();
    const next = new URLSearchParams();
    const query = q.trim();
    if (query) next.set('q', query);
    navigate(next.size ? `/?${next}` : '/');
  }

  return (
    <>
      <header className="header">
        <div className="wrap header-row">
          <Link to="/" className="logo" onClick={() => setOpen(false)}>
            <span className="logo-mark">
              <IconBook />
            </span>
            <span>
              folio
              <small>{t.tagline}</small>
            </span>
          </Link>
          <form className="search" onSubmit={onSearch}>
            <IconSearch />
            <input
              aria-label={t.searchLabel}
              placeholder={t.searchPlaceholder}
              value={q}
              onChange={(event) => setQ(event.target.value)}
            />
          </form>
          <div className="tools">
            {user ? (
              <div className="account">
                <button
                  type="button"
                  className="account-btn"
                  aria-expanded={open}
                  aria-haspopup="menu"
                  aria-label={t.accountMenu}
                  onClick={() => setOpen((value) => !value)}
                >
                  {user.name.split(' ')[0]} ▾
                </button>
                {open && (
                  <div className="menu" role="menu">
                    <Link to="/profile" onClick={() => setOpen(false)}>
                      {t.profile}
                    </Link>
                    <Link to="/orders" onClick={() => setOpen(false)}>
                      {t.myOrders}
                    </Link>
                    {user.role === 'admin' && (
                      <Link to="/admin/books" onClick={() => setOpen(false)}>
                        {t.adminPanel}
                      </Link>
                    )}
                    <button
                      type="button"
                      className="danger"
                      onClick={() => {
                        setOpen(false);
                        navigate('/');
                        void logout();
                      }}
                    >
                      {t.logOut}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/login">{t.loginRegister}</Link>
            )}
            <Link to="/cart" className="cart-link">
              <IconCart />
              <span className="cart-word">{t.cart}</span>
              <span className="cart-count">{cartCount}</span>
            </Link>
          </div>
        </div>
      </header>
      {notice && (
        <div className="toast">
          <div className="wrap">
            <div
              className={`banner ${notice.kind === 'text' && notice.tone === 'err' ? 'banner-err' : notice.kind === 'merged' ? 'banner-warn' : 'banner-ok'}`}
            >
              {notice.kind === 'added' && (
                <>
                  {t.addedToCart}: {notice.title}. <Link to="/cart">{t.viewCart}</Link>
                </>
              )}
              {notice.kind === 'merged' && t.mergedCart}
              {notice.kind === 'text' && notice.text}{' '}
              <button type="button" className="linkish" onClick={clearNotice}>
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}
      <Outlet />
      <footer className="footer">
        <div className="wrap">
          <div className="footer-grid">
            <div>
              <strong className="logo">folio</strong>
              <p>{t.footerMotto}</p>
            </div>
            <div className="footer-links">
              <Link to="/info/about">{t.footerAbout}</Link>
              <Link to="/info/delivery">{t.footerDelivery}</Link>
              <Link to="/info/contact">{t.footerContact}</Link>
              <Link to="/info/help">{t.footerHelp}</Link>
            </div>
          </div>
          <div className="footer-bottom">
            <span>{t.rights}</span>
            <span>
              <Link to="/info/privacy">{t.privacy}</Link> · <Link to="/info/terms">{t.terms}</Link>
            </span>
            <span>{t.pricesNote}</span>
            <div className="locales">
              <span>
                {t.siteSettings}: {t.languageName}
              </span>
              {(['en', 'ru', 'pl'] as Locale[]).map((code) => (
                <button key={code} type="button" className={locale === code ? 'on' : ''} onClick={() => setLocale(code)}>
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
