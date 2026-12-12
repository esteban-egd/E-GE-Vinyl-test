// Logique API partagée entre le serveur de dev (server.ts) et Vercel (api/router.js).
// Métadonnées : Deezer (public, sans clé). Lecture : correspondance YouTube Music.

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const DZ = 'https://api.deezer.com';
const YTM_VERSION = '1.20241120.01.00';

// ---------- petit cache mémoire ----------
const cache = new Map();
async function cached(key, ttlMs, fn) {
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.value;
  const value = await fn();
  cache.set(key, { value, exp: Date.now() + ttlMs });
  if (cache.size > 500) cache.delete(cache.keys().next().value);
  return value;
}

async function getJson(url, init = {}, timeout = 6000) {
  const res = await fetch(url, {
    ...init,
    headers: { 'User-Agent': UA, 'Accept-Language': 'fr-FR,fr;q=0.9', ...(init.headers || {}) },
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

// ---------- normalisation Deezer ----------
const mapTrack = (t, album) => ({
  id: `dz${t.id}`,
  deezerId: t.id,
  title: t.title_short || t.title,
  version: t.title_version || '',
  artist: t.artist?.name || album?.artist?.name || '',
  artistId: t.artist?.id || album?.artist?.id || null,
  album: t.album?.title || album?.title || '',
  albumId: t.album?.id || album?.id || null,
  cover: t.album?.cover_xl || t.album?.cover_big || album?.cover_xl || album?.cover_big || '',
  coverSmall: t.album?.cover_medium || album?.cover_medium || '',
  duration: t.duration || 0,
  explicit: !!t.explicit_lyrics,
  preview: t.preview || null,
});

const mapArtist = (a) => ({
  id: a.id,
  name: a.name,
  picture: a.picture_xl || a.picture_big || a.picture_medium || '',
  pictureSmall: a.picture_medium || '',
  fans: a.nb_fan || 0,
  albums: a.nb_album || 0,
});

const mapAlbum = (a) => ({
  id: a.id,
  title: a.title,
  artist: a.artist?.name || '',
  artistId: a.artist?.id || null,
  cover: a.cover_xl || a.cover_big || '',
  coverSmall: a.cover_medium || '',
  year: (a.release_date || '').slice(0, 4),
  type: a.record_type || 'album',
  tracks: a.nb_tracks || 0,
});

const uniqBy = (arr, key) => {
  const seen = new Set();
  return arr.filter((x) => (seen.has(x[key]) ? false : (seen.add(x[key]), true)));
};

// ---------- endpoints métadonnées ----------
export async function search({ q }) {
  q = String(q || '').trim();
  if (!q) return { tracks: [], artists: [], albums: [] };
  return cached(`s:${q.toLowerCase()}`, 10 * 60e3, async () => {
    const e = encodeURIComponent(q);
    const [t, a, al] = await Promise.all([
      getJson(`${DZ}/search?q=${e}&limit=30`).catch(() => ({ data: [] })),
      getJson(`${DZ}/search/artist?q=${e}&limit=12`).catch(() => ({ data: [] })),
      getJson(`${DZ}/search/album?q=${e}&limit=16`).catch(() => ({ data: [] })),
    ]);
    return {
      tracks: uniqBy((t.data || []).map((x) => mapTrack(x)), 'id'),
      artists: uniqBy((a.data || []).map(mapArtist), 'id'),
      albums: uniqBy((al.data || []).map(mapAlbum), 'id'),
    };
  });
}

export async function suggest({ q }) {
  q = String(q || '').trim();
  if (q.length < 2) return [];
  return cached(`sg:${q.toLowerCase()}`, 10 * 60e3, async () => {
    const d = await getJson(`${DZ}/search?q=${encodeURIComponent(q)}&limit=8`, {}, 3000).catch(() => ({ data: [] }));
    return (d.data || []).map((x) => mapTrack(x));
  });
}

export async function charts() {
  return cached('charts', 30 * 60e3, async () => {
    const d = await getJson(`${DZ}/chart/0?limit=30`);
    return {
      tracks: (d.tracks?.data || []).map((x) => mapTrack(x)),
      albums: (d.albums?.data || []).map(mapAlbum),
      artists: (d.artists?.data || []).map(mapArtist),
    };
  });
}

export async function releases() {
  return cached('releases', 60 * 60e3, async () => {
    let d = await getJson(`${DZ}/editorial/0/releases?limit=24`).catch(() => ({ data: [] }));
    if (!d.data?.length) d = await getJson(`${DZ}/chart/0/albums?limit=24`).catch(() => ({ data: [] }));
    return (d.data || []).map(mapAlbum);
  });
}

export async function genres() {
  return cached('genres', 24 * 3600e3, async () => {
    const d = await getJson(`${DZ}/genre`);
    return (d.data || [])
      .filter((g) => g.id !== 0 && !/livre|podcast/i.test(g.name))
      .map((g) => ({ id: g.id, name: g.name, picture: g.picture_xl || g.picture_big }));
  });
}

export async function genre({ id }) {
  return cached(`g:${id}`, 60 * 60e3, async () => {
    const [info, artists] = await Promise.all([
      getJson(`${DZ}/genre/${id}`),
      getJson(`${DZ}/genre/${id}/artists?limit=20`).catch(() => ({ data: [] })),
    ]);
    // Le « radio » du genre donne une sélection de titres jouables
    const radios = await getJson(`${DZ}/genre/${id}/radios`).catch(() => ({ data: [] }));
    let tracks = [];
    if (radios.data?.[0]) {
      const r = await getJson(`${DZ}/radio/${radios.data[0].id}/tracks?limit=40`).catch(() => ({ data: [] }));
      tracks = (r.data || []).map((x) => mapTrack(x));
    }
    return {
      genre: { id: info.id, name: info.name, picture: info.picture_xl },
      artists: (artists.data || []).map(mapArtist),
      tracks,
    };
  });
}

export async function artist({ id }) {
  return cached(`a:${id}`, 60 * 60e3, async () => {
    const [info, top, albums, related] = await Promise.all([
      getJson(`${DZ}/artist/${id}`),
      getJson(`${DZ}/artist/${id}/top?limit=20`).catch(() => ({ data: [] })),
      getJson(`${DZ}/artist/${id}/albums?limit=50`).catch(() => ({ data: [] })),
      getJson(`${DZ}/artist/${id}/related?limit=12`).catch(() => ({ data: [] })),
    ]);
    const all = (albums.data || []).map((a) => mapAlbum({ ...a, artist: { name: info.name, id: info.id } }));
    all.sort((a, b) => (b.year || '').localeCompare(a.year || ''));
    return {
      artist: mapArtist(info),
      top: (top.data || []).map((x) => mapTrack(x)),
      albums: all.filter((a) => a.type === 'album'),
      singles: all.filter((a) => a.type !== 'album'),
      related: (related.data || []).map(mapArtist),
    };
  });
}

export async function album({ id }) {
  return cached(`al:${id}`, 60 * 60e3, async () => {
    const a = await getJson(`${DZ}/album/${id}`);
    const tracks = (a.tracks?.data || []).map((t) => mapTrack(t, a));
    return {
      album: { ...mapAlbum(a), label: a.label || '', duration: a.duration || 0, fans: a.fans || 0 },
      tracks,
    };
  });
}

// Radio pour la lecture automatique : mélange titres de l'artiste + artistes proches
export async function radio({ artistId }) {
  if (!artistId) return [];
  return cached(`r:${artistId}`, 30 * 60e3, async () => {
    const d = await getJson(`${DZ}/artist/${artistId}/radio?limit=40`).catch(() => ({ data: [] }));
    return (d.data || []).map((x) => mapTrack(x));
  });
}

// ---------- correspondance YouTube Music ----------
const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\(.*?\)|\[.*?\]/g, ' ')
    .replace(/feat\.?|ft\.?|&|,|x /g, ' ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const parseDur = (txt) => {
  const m = String(txt || '').match(/^(?:(\d+):)?(\d{1,2}):(\d{2})$/);
  if (!m) return 0;
  return (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3];
};

const BAD = /\b(live|cover|karaoke|instrumental|remix|sped up|slowed|nightcore|8d|reverb|acoustic|version acoustique|lyrics?|paroles|clip officiel|official video|reaction|tutorial|extended)\b/;

function overlap(a, b) {
  const A = new Set(norm(a).split(' ').filter(Boolean));
  const B = norm(b).split(' ').filter(Boolean);
  if (!A.size || !B.length) return 0;
  return B.filter((w) => A.has(w)).length / Math.max(A.size, B.length);
}

async function ytmSearch(query) {
  const body = {
    context: { client: { clientName: 'WEB_REMIX', clientVersion: YTM_VERSION, hl: 'fr', gl: 'FR' } },
    query,
    params: 'EgWKAQIIAWoQEAMQBBAJEAoQBRAREBAQFQ%3D%3D', // filtre « Titres »
  };
  const data = await getJson(
    'https://music.youtube.com/youtubei/v1/search?prettyPrint=false',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://music.youtube.com',
        Referer: 'https://music.youtube.com/',
        'X-YouTube-Client-Name': '67',
        'X-YouTube-Client-Version': YTM_VERSION,
      },
      body: JSON.stringify(body),
    },
    7000
  );
  const sections =
    data?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
  const out = [];
  for (const s of sections) {
    for (const it of s?.musicShelfRenderer?.contents || []) {
      const r = it.musicResponsiveListItemRenderer;
      if (!r) continue;
      const videoId =
        r.playlistItemData?.videoId ||
        r.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint
          ?.watchEndpoint?.videoId;
      if (!videoId) continue;
      const col = (i) => r.flexColumns?.[i]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
      const title = col(0).map((x) => x.text).join('');
      const runs = col(1).map((x) => x.text).filter((x) => x.trim() && x.trim() !== '•');
      const duration = parseDur(runs[runs.length - 1]);
      const artist = runs.slice(0, Math.max(1, runs.length - 2)).join(' ');
      out.push({ videoId, title, artist, duration });
    }
  }
  return out;
}

async function ytWebSearch(query) {
  const data = await getJson(
    'https://www.youtube.com/youtubei/v1/search?prettyPrint=false',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        context: { client: { clientName: 'WEB', clientVersion: '2.20241120.01.00', hl: 'fr', gl: 'FR' } },
        query,
      }),
    },
    7000
  );
  const out = [];
  const sections = data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
  for (const s of sections)
    for (const it of s?.itemSectionRenderer?.contents || []) {
      const v = it.videoRenderer;
      if (!v?.videoId) continue;
      out.push({
        videoId: v.videoId,
        title: v.title?.runs?.map((r) => r.text).join('') || '',
        artist: v.ownerText?.runs?.[0]?.text || '',
        duration: parseDur(v.lengthText?.simpleText),
      });
    }
  return out;
}

function score(c, { title, artist, duration }) {
  const wantsBad = BAD.test(norm(title));
  let s = overlap(title, c.title) * 50 + overlap(artist, c.artist + ' ' + c.title) * 30;
  if (!wantsBad && BAD.test(norm(c.title))) s -= 40;
  if (/topic|- sujet/i.test(c.artist)) s += 8;
  if (duration && c.duration) {
    const d = Math.abs(duration - c.duration);
    s += d <= 2 ? 25 : d <= 6 ? 15 : d <= 15 ? 0 : -30;
  }
  return s;
}

export async function resolve({ title, artist, duration }) {
  title = String(title || '').trim();
  artist = String(artist || '').trim();
  duration = Number(duration) || 0;
  if (!title) throw Object.assign(new Error('title requis'), { status: 400 });
  // v2 : renvoie aussi des vidéos de secours (sur mobile, YouTube bloque l'intégration
  // de nombreux clips officiels : le lecteur essaie alors la suivante)
  return cached(`yt2:${norm(title)}|${norm(artist)}`, 24 * 3600e3, async () => {
    const q = `${title} ${artist}`.trim();
    const [ytm, web] = await Promise.all([ytmSearch(q).catch(() => []), ytWebSearch(q).catch(() => [])]);
    const want = { title, artist, duration };
    const rank = (list) => list.slice(0, 10).map((c) => ({ ...c, score: score(c, want) })).sort((a, b) => b.score - a.score);
    const a = rank(ytm);
    const w = rank(web);
    const all = a.length ? a : w;
    if (!all.length) throw Object.assign(new Error('Introuvable'), { status: 404 });
    const best = all[0];
    // secours : les meilleurs autres résultats, en alternant les deux sources (variété des chaînes)
    const seen = new Set([best.videoId]);
    const alts = [];
    const min = Math.min(best.score - 45, 40);
    for (let i = 0; i < 10 && alts.length < 5; i++)
      for (const c of [a[i], w[i]])
        if (c && c.score >= min && !seen.has(c.videoId) && alts.length < 5) {
          seen.add(c.videoId);
          alts.push(c.videoId);
        }
    return { videoId: best.videoId, alts, duration: best.duration, matched: best.title, confidence: Math.round(best.score) };
  });
}

// ---------- routeur ----------
export const routes = {
  search,
  suggest,
  charts,
  releases,
  genres,
  genre,
  artist,
  album,
  radio,
  resolve,
};

export async function handle(path, query) {
  const fn = routes[path];
  if (!fn) throw Object.assign(new Error('Route inconnue'), { status: 404 });
  return fn(query || {});
}
