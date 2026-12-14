import { useEffect, useState, type ReactNode } from 'react';

export function useMobile() {
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 800px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 800px)');
    const onChange = () => setMobile(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return mobile;
}

export function Cover({ src, title }: { src: string | null; title: string }) {
  if (!src) {
    return (
      <div className="cover cover-empty" aria-hidden="true">
        <span>{title.slice(0, 1)}</span>
      </div>
    );
  }
  return <img className="cover" src={src} alt="" />;
}

export function Qty({
  value,
  max,
  onChange,
  decreaseLabel,
  increaseLabel,
  bad = false,
}: {
  value: number;
  max: number;
  onChange: (value: number) => void;
  decreaseLabel: string;
  increaseLabel: string;
  bad?: boolean;
}) {
  return (
    <div className={bad ? 'qty bad' : 'qty'}>
      <button type="button" aria-label={decreaseLabel} onClick={() => onChange(Math.max(1, value - 1))} disabled={value <= 1}>
        −
      </button>
      <span>{value}</span>
      <button type="button" aria-label={increaseLabel} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max}>
        +
      </button>
    </div>
  );
}

export function Banner({ tone, children }: { tone: 'err' | 'ok' | 'info' | 'warn'; children: ReactNode }) {
  return <div className={`banner banner-${tone}`}>{children}</div>;
}

export function Pagination({
  page,
  pages,
  onPage,
  variant,
  prevLabel,
  nextLabel,
}: {
  page: number;
  pages: number;
  onPage: (page: number) => void;
  variant: 'store' | 'admin';
  prevLabel: string;
  nextLabel: string;
}) {
  if (pages <= 1) return null;
  const items: (number | 'gap')[] = [];
  for (let n = 1; n <= pages; n += 1) {
    if (n === 1 || n === pages || Math.abs(n - page) <= 1) items.push(n);
    else if (items[items.length - 1] !== 'gap') items.push('gap');
  }
  if (variant === 'admin') {
    return (
      <nav className="pager" aria-label="Pagination">
        {Array.from({ length: pages }, (_, index) => index + 1)
          .filter((n) => n <= 3 || n === page)
          .map((n) => (
            <button key={n} type="button" className={n === page ? 'on' : ''} onClick={() => onPage(n)}>
              {n}
            </button>
          ))}
        {page < pages && (
          <button type="button" onClick={() => onPage(page + 1)}>
            {nextLabel}
          </button>
        )}
      </nav>
    );
  }
  return (
    <nav className="pager" aria-label="Pagination">
      <button type="button" aria-label={prevLabel} disabled={page <= 1} onClick={() => onPage(page - 1)}>
        ‹
      </button>
      {items.map((item, index) =>
        item === 'gap' ? (
          <span key={`gap-${index}`}>…</span>
        ) : (
          <button key={item} type="button" className={item === page ? 'on' : ''} onClick={() => onPage(item)}>
            {item}
          </button>
        ),
      )}
      <button type="button" aria-label={nextLabel} disabled={page >= pages} onClick={() => onPage(page + 1)}>
        ›
      </button>
    </nav>
  );
}

export function IconBook() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M5 4.5h9.5A3.5 3.5 0 0 1 18 8v11.5H8.2A3.2 3.2 0 0 0 5 22.5V4.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M5 4.5h9.2A3.3 3.3 0 0 1 17.5 8v12" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function IconSearch() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path d="M16 16.5 20 20.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function IconCart() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 6h15l-1.4 8.2a2 2 0 0 1-2 1.6H9.1a2 2 0 0 1-2-1.6L5.4 4.5H3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="9" cy="19.5" r="1.2" fill="currentColor" />
      <circle cx="17" cy="19.5" r="1.2" fill="currentColor" />
    </svg>
  );
}
