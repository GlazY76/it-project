import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { en, type Dict } from './en';
import { pl } from './pl';
import { ru } from './ru';

export type Locale = 'en' | 'ru' | 'pl';

const dictionaries: Record<Locale, Dict> = { en, ru, pl };
const KEY = 'folio.locale';

interface I18n {
  locale: Locale;
  t: Dict;
  setLocale: (locale: Locale) => void;
  intl: string;
}

const Ctx = createContext<I18n | null>(null);

function readLocale(): Locale {
  const saved = localStorage.getItem(KEY);
  return saved === 'ru' || saved === 'pl' ? saved : 'en';
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readLocale);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  const value = useMemo<I18n>(
    () => ({
      locale,
      t: dictionaries[locale],
      intl: locale === 'en' ? 'en-GB' : locale,
      setLocale: (next) => {
        localStorage.setItem(KEY, next);
        setLocaleState(next);
      },
    }),
    [locale],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const value = useContext(Ctx);
  if (!value) throw new Error('useI18n outside LocaleProvider');
  return value;
}

export function fill(template: string, vars: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}
