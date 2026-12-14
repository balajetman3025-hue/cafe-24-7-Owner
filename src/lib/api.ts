const TOKEN_STORAGE_KEY = 'zaplocal_owner_token';

function resolveApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_URL || import.meta.env.VITE_BACKEND_URL || '').trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:3000';
    }
  }
  return 'https://zaplocal.onrender.com';
}

export const API_BASE_URL = resolveApiBaseUrl();
export const CUSTOMER_PORTAL_URL = (import.meta.env.VITE_CUSTOMER_URL as string | undefined)?.trim() || 'https://zaplocal.vercel.app';
export const DRIVER_PORTAL_URL = (import.meta.env.VITE_DRIVER_URL as string | undefined)?.trim() || 'https://drivercafe24.vercel.app';

export function resolveAssetUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('/uploads/')) {
    return `${API_BASE_URL}${url}`;
  }
  if (
    url.startsWith('/src/assets/images/product_') ||
    url.startsWith('/src/assets/images/shop_') ||
    url.startsWith('/src/assets/images/driver_') ||
    url.startsWith('/src/assets/images/hero_')
  ) {
    return `${CUSTOMER_PORTAL_URL}${url}`;
  }
  return url;
}

let authToken: string | null = null;

function readStoredToken(): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_STORAGE_KEY) : null;
  } catch {
    return null;
  }
}

export function setOwnerToken(token: string | null): void {
  authToken = token;
  try {
    if (typeof window !== 'undefined') {
      if (token) {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      } else {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage failures
  }
}

export function getOwnerToken(): string | null {
  if (!authToken) {
    authToken = readStoredToken();
  }
  return authToken;
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'ZapLocal');
  const token = getOwnerToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE_URL}/api${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}
