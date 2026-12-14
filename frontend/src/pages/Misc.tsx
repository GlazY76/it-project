import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import type { CategoryWithCount } from '../api/types';
import { useI18n } from '../i18n';

const pages = {
  about: ['infoAboutTitle', 'infoAbout'],
  delivery: ['infoDeliveryTitle', 'infoDelivery'],
  contact: ['infoContactTitle', 'infoContact'],
  help: ['infoHelpTitle', 'infoHelp'],
  privacy: ['infoPrivacyTitle', 'infoPrivacy'],
  terms: ['infoTermsTitle', 'infoTerms'],
} as const;

export function InfoPage() {
  const { page } = useParams();
  const { t } = useI18n();
  const key = pages[page as keyof typeof pages];
  if (!key) return <NotFoundPage />;
  return (
    <main className="wrap page">
      <div className="crumbs"><Link to="/">{t.home}</Link> / <span>{t[key[0]]}</span></div>
      <h1>{t[key[0]]}</h1>
      <p style={{ maxWidth: 720, marginTop: 16 }}>{t[key[1]]}</p>
    </main>
  );
}

export function NotFoundPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [languages, setLanguages] = useState<CategoryWithCount[]>([]);
  useEffect(() => {
    api<CategoryWithCount[]>('/categories?type=language').then(setLanguages).catch(() => undefined);
  }, []);
  return (
    <main className="wrap page">
      <div className="crumbs"><Link to="/">{t.home}</Link> / 404</div>
      <h1>{t.notFoundTitle}</h1>
      <p className="lede">{t.notFoundText}</p>
      <div className="not-found">
        <section className="not-found-hero">
          <b>404</b>
          <h2>{t.chapterMissing}</h2>
          <p>{t.missingText}</p>
          <div className="row-actions">
            <Link className="btn-lime" to="/">{t.backCatalog}</Link>
            <button type="button" className="btn-ghost" onClick={() => navigate(-1)}>{t.goBack}</button>
          </div>
          <p>{t.stillClose}</p>
        </section>
        <section className="info-card">
          <p>{t.notSure}</p>
          <div className="quick">
            {languages.map((language) => (
              <Link key={language.id} className="btn-ghost" to={`/?language=${language.slug}`}>{language.name}</Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

export function ForbiddenPage() {
  const { t } = useI18n();
  return (
    <main className="wrap page">
      <div className="empty">
        <h1>{t.forbidden}</h1>
        <Link className="btn" to="/">{t.backCatalog}</Link>
      </div>
    </main>
  );
}
