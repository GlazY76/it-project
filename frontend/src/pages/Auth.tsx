import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, fieldErrors } from '../api/client';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { Banner } from '../ui';

function nextPath(raw: string | null) {
  return raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/';
}

export function LoginPage() {
  const { t } = useI18n();
  const { login } = useStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [forgot, setForgot] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      navigate(nextPath(params.get('next')));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'TOO_MANY_REQUESTS') setError(t.tooMany);
      else if (err instanceof ApiError && err.status === 401) setError(t.badLogin);
      else setError(err instanceof ApiError ? err.message : t.genericError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="split">
      <Promo text={t.promoLogin} />
      <form className="auth-form" onSubmit={(event) => void onSubmit(event)}>
        <h1>{t.welcome}</h1>
        <p className="lede">{t.welcomeText}</p>
        {error && <Banner tone="err">{error}</Banner>}
        {forgot && <Banner tone="info">{t.forgotNote}</Banner>}
        <label className="field">
          {t.email}
          <input type="email" required placeholder={t.emailPh} value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="field">
          {t.password}
          <span className="eye">
            <input type={show ? 'text' : 'password'} required placeholder={t.passwordPh} value={password} onChange={(event) => setPassword(event.target.value)} />
            <button type="button" onClick={() => setShow((value) => !value)} aria-label={show ? t.hidePassword : t.showPassword}>
              {show ? t.hidePassword : t.showPassword}
            </button>
          </span>
        </label>
        <button type="button" className="linkish" onClick={() => setForgot(true)}>
          {t.forgot}
        </button>
        <button className="btn wide" disabled={busy} type="submit">
          {t.logIn}
        </button>
        <p>
          {t.newToFolio} <Link to={`/register${params.get('next') ? `?next=${encodeURIComponent(params.get('next')!)}` : ''}`}>{t.register}</Link>
        </p>
      </form>
    </div>
  );
}

export function RegisterPage() {
  const { t } = useI18n();
  const { register } = useStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (form.name.trim().length < 2) next.name = t.nameRequired;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = t.emailInvalid;
    if (form.password.length < 8) next.password = t.passwordShort;
    setErrors(next);
    setFormError('');
    if (Object.keys(next).length > 0) return;
    setBusy(true);
    try {
      await register(form.name.trim(), form.email.trim(), form.password);
      navigate(nextPath(params.get('next')));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'EMAIL_TAKEN') setFormError(t.emailTaken);
      else if (err instanceof ApiError && err.code === 'TOO_MANY_REQUESTS') setFormError(t.tooMany);
      else if (err instanceof ApiError && err.code === 'VALIDATION_ERROR') setErrors(fieldErrors(err));
      else setFormError(err instanceof ApiError ? err.message : t.genericError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="split">
      <Promo text={t.promoRegister} />
      <form className="auth-form" onSubmit={(event) => void onSubmit(event)} noValidate>
        <h1>{t.createTitle}</h1>
        <p className="lede">{t.createText}</p>
        {formError && <Banner tone="err">{formError}</Banner>}
        <label className={`field ${errors.name ? 'has-err' : ''}`}>
          {t.name}
          <input placeholder={t.namePh} value={form.name} onChange={(event) => set('name', event.target.value)} />
          {errors.name && <span className="err">{errors.name}</span>}
        </label>
        <label className={`field ${errors.email ? 'has-err' : ''}`}>
          {t.email}
          <input placeholder={t.emailPh} value={form.email} onChange={(event) => set('email', event.target.value)} />
          {errors.email && <span className="err">{errors.email}</span>}
        </label>
        <label className={`field ${errors.password ? 'has-err' : ''}`}>
          {t.password}
          <span className="eye">
            <input type={show ? 'text' : 'password'} placeholder={t.createPassword} value={form.password} onChange={(event) => set('password', event.target.value)} />
            <button type="button" onClick={() => setShow((value) => !value)} aria-label={show ? t.hidePassword : t.showPassword}>
              {show ? t.hidePassword : t.showPassword}
            </button>
          </span>
          <span className="hint">{errors.password || t.passwordHint}</span>
        </label>
        <button className="btn wide" type="submit" disabled={busy}>
          {t.createAccount}
        </button>
        <p>
          {t.already} <Link to={`/login${params.get('next') ? `?next=${encodeURIComponent(params.get('next')!)}` : ''}`}>{t.logIn}</Link>
        </p>
        <p className="muted">
          {t.agree} <Link to="/info/terms">{t.terms}</Link> · <Link to="/info/privacy">{t.privacy}</Link>
        </p>
      </form>
    </div>
  );
}

function Promo({ text }: { text: string }) {
  const { t } = useI18n();
  return (
    <aside className="promo">
      <div className="kicker">{t.promoKicker}</div>
      <h2>{t.promoTitle}</h2>
      <p>{text}</p>
      <strong>{t.promoFooter}</strong>
    </aside>
  );
}
