import toast from 'react-hot-toast';
import { music } from '../lib/api';

// Mixes générés à la volée, lancés depuis la barre latérale / l'accueil.
const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((x) => x[1]);

export async function trendingMix() {
  return (await music.charts()).tracks;
}

export async function nightMix() {
  const queries = ['chill night', 'lofi', 'late night jazz', 'ambient piano'];
  const res = await Promise.all(queries.map((q) => music.search(q).catch(() => ({ tracks: [] }))));
  return shuffle(res.flatMap((r) => r.tracks.slice(0, 8)));
}

// Découvertes : radios des artistes que tu écoutes le plus / que tu suis
export async function discoveryMix(lib) {
  const ids = [...lib.topArtists.map((a) => a.id), ...lib.artists.map((a) => a.id), ...lib.likes.map((t) => t.artistId)]
    .filter((x) => typeof x === 'number');
  const seeds = [...new Set(ids)].slice(0, 3);
  if (!seeds.length) return trendingMix();
  const known = new Set(lib.history.map((t) => t.id));
  const res = await Promise.all(seeds.map((id) => music.radio(id).catch(() => [])));
  const fresh = res.flat().filter((t) => !known.has(t.id));
  return shuffle(fresh.length ? fresh : res.flat()).slice(0, 40);
}

export async function startMix(kind, playList, lib) {
  const id = toast.loading('Préparation du mix…');
  try {
    const list = kind === 'night' ? await nightMix() : kind === 'discover' ? await discoveryMix(lib) : await trendingMix();
    if (!list.length) throw new Error();
    playList(list, 0);
    toast.success(kind === 'night' ? 'Mix nuit lancé' : kind === 'discover' ? 'Mix découvertes lancé' : 'Tendances lancées', { id });
  } catch {
    toast.error('Impossible de préparer le mix', { id });
  }
}
