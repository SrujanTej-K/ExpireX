import { supabase } from './supabase';

const rawApiUrl = import.meta.env.VITE_API_URL;
const API_BASE =
  rawApiUrl !== undefined && rawApiUrl !== ''
    ? rawApiUrl.replace(/\/+$/, '')
    : import.meta.env.DEV
    ? 'http://localhost:5000'
    : '';

async function request(method, path, body = undefined) {
  let token = null;
  if (supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    token = session?.access_token || null;
  }

  const headers = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload.error || `Request failed with status ${res.status}`);
  }
  return payload;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  delete: (path) => request('DELETE', path),
};
