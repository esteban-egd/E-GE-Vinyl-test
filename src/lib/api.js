// Client de l'API /api (même origine sur le web, VITE_API_BASE pour les apps natives).
const BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');

export const apiUrl = (path, params = {}) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  return `${BASE}/api/${path}${qs.toString() ? `?${qs}` : ''}`;
};

const mem = new Map();

export async function api(path, params, { signal, ttl = 5 * 60e3 } = {}) {
  const url = apiUrl(path, params);
  const hit = mem.get(url);
  if (hit && hit.exp > Date.now()) return hit.data;
  const res = await fetch(url, { signal });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Erreur ${res.status}`);
  }
  const data = await res.json();
  mem.set(url, { data, exp: Date.now() + ttl });
  return data;
}

export const music = {
  search: (q, o) => api('search', { q }, o),
  suggest: (q, o) => api('suggest', { q }, o),
  charts: () => api('charts', {}, { ttl: 30 * 60e3 }),
  releases: () => api('releases', {}, { ttl: 60 * 60e3 }),
  genres: () => api('genres', {}, { ttl: 24 * 3600e3 }),
  genre: (id) => api('genre', { id }),
  artist: (id) => api('artist', { id }),
  album: (id) => api('album', { id }),
  radio: (artistId) => api('radio', { artistId }, { ttl: 0 }),
  resolve: (t) => api('resolve', { title: t.title, artist: t.artist, duration: t.duration }, { ttl: 24 * 3600e3 }),
};
