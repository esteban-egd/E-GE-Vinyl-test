import { useEffect, useState } from 'react';
import { dominantColor } from '../../lib/color';

// Couleur d'accent de l'app (repli pour les pochettes sans couleur)
const accentRgb = () => {
  const hex = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().replace('#', '');
  const n = parseInt(hex.length === 3 ? hex.replace(/./g, '$&$&') : hex, 16);
  return Number.isNaN(n) ? [34, 229, 132] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// Couleur de la pochette en cours → variable CSS --ambient (halo de fond)
export function useCoverColor(src, apply = true) {
  const [rgb, setRgb] = useState([34, 229, 132]);
  useEffect(() => {
    let alive = true;
    dominantColor(src).then((c) => {
      if (!alive) return;
      setRgb(c || accentRgb());
    });
    return () => {
      alive = false;
    };
  }, [src]);
  useEffect(() => {
    if (apply) document.documentElement.style.setProperty('--ambient', rgb.join(' '));
  }, [rgb, apply]);
  return rgb;
}

// Paroles synchronisées (LRCLIB, gratuit, sans clé)
const lyricsCache = new Map();
export function useLyrics(track) {
  const [state, setState] = useState({ status: 'idle', lines: [], plain: '' });
  useEffect(() => {
    if (!track) return;
    const key = track.id;
    if (lyricsCache.has(key)) return setState(lyricsCache.get(key));
    let alive = true;
    setState({ status: 'loading', lines: [], plain: '' });
    (async () => {
      const clean = (s) => String(s || '').replace(/\(.*?\)|\[.*?\]|- .*remaster.*$/gi, '').trim();
      const artist = clean(track.artist.split(/,|&| feat\.? | ft\.? /i)[0]);
      const title = clean(track.title);
      let data = null;
      try {
        const qs = new URLSearchParams({ track_name: title, artist_name: artist });
        if (track.album) qs.set('album_name', track.album);
        if (track.duration) qs.set('duration', String(track.duration));
        const r = await fetch(`https://lrclib.net/api/get?${qs}`);
        if (r.ok) data = await r.json();
        if (!data) {
          const s = await fetch(`https://lrclib.net/api/search?${new URLSearchParams({ track_name: title, artist_name: artist })}`);
          const arr = s.ok ? await s.json() : [];
          // la recherche floue de LRCLIB renvoie parfois un autre morceau : on vérifie artiste et durée
          const n = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
          const ok = arr.filter(
            (x) =>
              (n(x.artistName).includes(n(artist)) || n(artist).includes(n(x.artistName))) &&
              (!track.duration || !x.duration || Math.abs(x.duration - track.duration) <= 8)
          );
          data = ok.find((x) => x.syncedLyrics) || ok[0] || null;
        }
      } catch {}
      const lines = parseLrc(data?.syncedLyrics);
      const result = {
        status: data?.instrumental ? 'instrumental' : lines.length || data?.plainLyrics ? 'ok' : 'none',
        lines,
        plain: data?.plainLyrics || '',
      };
      lyricsCache.set(key, result);
      if (alive) setState(result);
    })();
    return () => {
      alive = false;
    };
  }, [track?.id]); // eslint-disable-line
  return state;
}

function parseLrc(lrc) {
  if (!lrc) return [];
  const out = [];
  for (const line of lrc.split('\n')) {
    const m = line.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)/);
    if (m) out.push({ t: +m[1] * 60 + +m[2], text: m[3].trim() });
  }
  return out;
}
