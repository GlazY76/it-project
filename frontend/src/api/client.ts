const BASE_URL = `${import.meta.env.VITE_API_URL ?? ''}/api`;
export const TOKEN_KEY = 'codeshelf.token';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

type Options = Omit<RequestInit, 'body'> & { json?: unknown; body?: BodyInit };

export async function api<T>(path: string, { json, body, headers, ...init }: Options = {}): Promise<T> {
  const requestHeaders = new Headers(headers);
  const token = getToken();
  if (token) requestHeaders.set('Authorization', `Bearer ${token}`);
  if (json !== undefined) requestHeaders.set('Content-Type', 'application/json');

  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: requestHeaders,
    body: json !== undefined ? JSON.stringify(json) : body,
  });
  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = data?.error ?? {};
    if (res.status === 401 && error.code === 'UNAUTHORIZED') {
      setToken(null);
      window.dispatchEvent(new Event('codeshelf:unauthorized'));
    }
    throw new ApiError(res.status, error.code ?? 'UNKNOWN', error.message ?? res.statusText, error.details);
  }
  return data as T;
}

export function fieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof ApiError) || err.code !== 'VALIDATION_ERROR' || !Array.isArray(err.details)) {
    return {};
  }
  return Object.fromEntries(
    (err.details as { field: string; message: string }[]).map((issue) => [
      issue.field.replace(/^(body|query|params)\.?/, ''),
      issue.message,
    ]),
  );
}
