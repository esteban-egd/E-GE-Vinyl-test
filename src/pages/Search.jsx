import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Clock, Loader2, Play, Search as SearchIcon, X } from 'lucide-react';
import { music } from '../lib/api';
import { db } from '../lib/db';
import { fmtCount } from '../lib/format';
import { usePlayer } from '../state/player';
import { AlbumCard, ArtistCard, TrackList } from '../components/ui/media';
import { Cover, Empty, PageHeader, Section, Segmented, Shelf, Skel, cx } from '../components/ui/primitives';

const FILTERS = [
  { value: 'all', label: 'Tout' },
  { value: 'tracks', label: 'Titres' },
  { value: 'artists', label: 'Artistes' },
  { value: 'albums', label: 'Albums' },
];

export default function Search() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [filter, setFilter] = useState('all');
  const [res, setRes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [recent, setRecent] = useState([]);
  const [genres, setGenres] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    db.searches.orderBy('at').reverse().limit(8).toArray().then(setRecent);
    music.genres().then(setGenres).catch(() => setGenres([]));
  }, []);

  // Recherche instantanée (anti-rebond 280 ms, requêtes précédentes annulées)
  useEffect(() => {
    const term = q.trim();
    setParams(term ? { q: term } : {}, { replace: true });
    if (!term) return setRes(null);
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await music.search(term, { signal: ctl.signal });
        setRes(r);
        if (r.tracks.length || r.artists.length) {
          await db.searches.put({ q: term.toLowerCase(), label: term, at: Date.now() });
          db.searches.orderBy('at').reverse().limit(8).toArray().then(setRecent);
        }
      } catch (e) {
        if (e.name !== 'AbortError') setRes({ tracks: [], artists: [], albums: [], error: true });
      } finally {
        setLoading(false);
      }
    }, 280);
    return () => (clearTimeout(t), ctl.abort());
  }, [q]); // eslint-disable-line

  const top = res && pickTop(q, res);

  return (
    <div>
      {!q.trim() && <PageHeader icon={SearchIcon} title="Rechercher" subtitle="Plus de 90 millions de titres, artistes et albums" className="!mb-4" />}
      {/* Champ de recherche */}
      <div className="sticky top-0 z-20 -mx-4 mb-6 px-4 pb-3 pt-1 md:-mx-8 md:px-8">
        <div className="glass-strong flex h-14 items-center gap-3 rounded-2xl px-4 transition focus-within:shadow-[0_0_0_2px_var(--accent),0_20px_40px_-20px_var(--accent)]">
          {loading ? <Loader2 className="h-5 w-5 animate-spin text-accent" /> : <SearchIcon className="h-5 w-5 text-ink-3" />}
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Titres, artistes, albums…"
            className="h-full flex-1 bg-transparent text-[17px] font-medium outline-none placeholder:text-ink-3"
            aria-label="Rechercher"
            enterKeyHint="search"
          />
          {q && (
            <button onClick={() => (setQ(''), inputRef.current?.focus())} aria-label="Effacer" className="grid h-8 w-8 place-items-center rounded-full text-ink-3 hover:bg-[var(--chip)] hover:text-ink">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {res && (
          <div className="no-scrollbar mt-3 overflow-x-auto">
            <Segmented value={filter} onChange={setFilter} options={FILTERS} />
          </div>
        )}
      </div>

      {!q.trim() && (
        <>
          {recent.length > 0 && (
            <Section kicker="Historique" title="Recherches récentes" action={<button onClick={async () => (await db.searches.clear(), setRecent([]))} className="text-sm text-ink-2 hover:text-ink">Effacer</button>}>
              <div className="flex flex-wrap gap-2">
                {recent.map((r) => (
                  <button key={r.q} onClick={() => setQ(r.label)} className="glass-soft flex h-9 items-center gap-2 rounded-full px-4 text-sm transition hover:bg-[var(--chip-hover)]">
                    <Clock className="h-3.5 w-3.5 text-ink-3" />
                    {r.label}
                  </button>
                ))}
              </div>
            </Section>
          )}
          <Section kicker="Pas d'idée ?" title="Parcourir par genre">
            <GenreGrid genres={genres} />
          </Section>
        </>
      )}

      {res?.error && <Empty icon={SearchIcon} title="Recherche indisponible" text="Le service ne répond pas. Vérifie ta connexion et réessaie." />}

      {res && !res.error && !res.tracks.length && !res.artists.length && !res.albums.length && !loading && (
        <Empty icon={SearchIcon} title={`Aucun résultat pour « ${q} »`} text="Vérifie l’orthographe ou essaie un autre mot-clé." />
      )}

      {res && !res.error && (filter === 'all' ? <AllResults res={res} top={top} /> : filter === 'tracks' ? <TrackList tracks={res.tracks} showAlbum /> : filter === 'artists' ? <Grid items={res.artists} Card={ArtistCard} k="artist" /> : <Grid items={res.albums} Card={AlbumCard} k="album" />)}
    </div>
  );
}

// Meilleur résultat : artiste si le nom correspond exactement, sinon premier titre
function pickTop(q, r) {
  const n = q.trim().toLowerCase();
  const a = r.artists[0];
  if (a && a.name.toLowerCase() === n) return { type: 'artist', item: a };
  if (r.tracks[0]) return { type: 'track', item: r.tracks[0] };
  if (a) return { type: 'artist', item: a };
  return null;
}

function AllResults({ res, top }) {
  const { playTrack } = usePlayer();
  return (
    <>
      {(top || res.tracks.length > 0) && (
        <div className="mb-10 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          {top && (
            <div>
              <h2 className="mb-4 px-1 text-xl font-bold">Meilleur résultat</h2>
              {top.type === 'artist' ? (
                <Link to={`/artist/${top.item.id}`} className="glass group relative isolate block overflow-hidden rounded-3xl p-5 transition hover:bg-[var(--chip-hover)]">
                  <img src={top.item.picture} alt="" className="absolute inset-0 -z-10 h-full w-full scale-150 object-cover opacity-30 blur-3xl saturate-150" />
                  <Cover src={top.item.picture} className="h-28 w-28 shadow-xl" rounded="rounded-full" />
                  <div className="mt-5 text-3xl font-extrabold tracking-tight">{top.item.name}</div>
                  <div className="mt-1 text-sm text-ink-2">Artiste · {fmtCount(top.item.fans)} fans</div>
                </Link>
              ) : (
                <div className="glass group relative isolate overflow-hidden rounded-3xl p-5 transition hover:bg-[var(--chip-hover)]">
                  <img src={top.item.cover} alt="" className="absolute inset-0 -z-10 h-full w-full scale-150 object-cover opacity-30 blur-3xl saturate-150" />
                  <Cover src={top.item.cover} className="h-28 w-28 shadow-xl" rounded="rounded-2xl" />
                  <div className="mt-5 truncate text-3xl font-extrabold tracking-tight">{top.item.title}</div>
                  <div className="mt-1 text-sm text-ink-2">Titre · {top.item.artist}</div>
                  <button
                    onClick={() => playTrack(top.item, res.tracks)}
                    aria-label="Lire"
                    className="absolute bottom-5 right-5 grid h-14 w-14 place-items-center rounded-full bg-accent text-accent-ink shadow-xl transition hover:scale-105"
                  >
                    <Play className="ml-0.5 h-6 w-6" fill="currentColor" />
                  </button>
                </div>
              )}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="mb-4 px-1 text-xl font-bold">Titres</h2>
            <TrackList tracks={res.tracks.slice(0, 5)} />
          </div>
        </div>
      )}
      {res.artists.length > 0 && (
        <Section title="Artistes">
          <Shelf>
            {res.artists.map((a) => (
              <ArtistCard key={a.id} artist={a} />
            ))}
          </Shelf>
        </Section>
      )}
      {res.albums.length > 0 && (
        <Section title="Albums">
          <Shelf>
            {res.albums.map((a) => (
              <AlbumCard key={a.id} album={a} />
            ))}
          </Shelf>
        </Section>
      )}
      {res.tracks.length > 5 && (
        <Section title="Plus de titres">
          <TrackList tracks={res.tracks.slice(5)} showAlbum />
        </Section>
      )}
    </>
  );
}

function Grid({ items, Card, k }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 [&>a]:w-auto">
      {items.map((it) => (
        <Card key={it.id} {...{ [k]: it }} />
      ))}
    </div>
  );
}

export function GenreGrid({ genres }) {
  if (!genres)
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 10 }).map((_, i) => (
          <Skel key={i} className="aspect-[16/10]" />
        ))}
      </div>
    );
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {genres.map((g, i) => (
        <Link
          key={g.id}
          to={`/genre/${g.id}`}
          className={cx('group relative aspect-[16/10] overflow-hidden rounded-2xl shadow-lg transition duration-300 hover:-translate-y-1 hover:shadow-2xl')}
          style={{ background: `linear-gradient(135deg, hsl(${(i * 47) % 360} 62% 46%), hsl(${(i * 47 + 40) % 360} 58% 24%))` }}
        >
          <img src={g.picture} alt="" loading="lazy" className="absolute -bottom-3 -right-5 h-[85%] rotate-[18deg] rounded-xl object-cover shadow-2xl transition duration-500 group-hover:rotate-[10deg] group-hover:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-br from-black/30 to-transparent" />
          <span className="absolute left-3 top-3 text-lg font-extrabold text-white drop-shadow">{g.name}</span>
          <span className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/15" />
        </Link>
      ))}
    </div>
  );
}
