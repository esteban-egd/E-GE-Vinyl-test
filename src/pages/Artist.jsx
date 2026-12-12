import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Disc3, Mic2, Pause, Play, Plus, Radio, Users } from 'lucide-react';
import { music } from '../lib/api';
import { fmtCount } from '../lib/format';
import { usePlayer } from '../state/player';
import { useLibrary } from '../state/library';
import { useCoverColor } from '../components/player/hooks';
import { AlbumCard, ArtistCard, TrackList } from '../components/ui/media';
import { Button, Cover, Empty, Section, Segmented, Shelf, Skel, cx } from '../components/ui/primitives';

export default function Artist() {
  const { id } = useParams();
  const { playList, current, isPlaying, toggle } = usePlayer();
  const { isFollowing, toggleFollow, history } = useLibrary();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);
  const [more, setMore] = useState(false);
  const [disco, setDisco] = useState('all');

  useEffect(() => {
    setData(null);
    setErr(false);
    setMore(false);
    setDisco('all');
    music.artist(id).then(setData).catch(() => setErr(true));
  }, [id]);

  const [r, g, b] = useCoverColor(data?.artist.picture, false);

  // nombre d'écoutes de cet artiste dans ton historique
  const myPlays = useMemo(() => (data ? history.filter((t) => String(t.artistId) === String(data.artist.id) || t.artist === data.artist.name).length : 0), [history, data]);

  if (err) return <Empty icon={Mic2} title="Artiste introuvable" text="Il n’existe peut-être plus dans le catalogue." />;
  if (!data)
    return (
      <div>
        <Skel className="-mx-4 -mt-4 mb-8 h-[340px] rounded-none md:-mx-8 md:-mt-8 md:rounded-b-[40px]" />
        {Array.from({ length: 5 }).map((_, i) => (
          <Skel key={i} className="mb-2 h-14" />
        ))}
      </div>
    );

  const { artist, top, albums, singles, related } = data;
  const following = isFollowing(artist.id);
  const playingHere = !!current && top.some((t) => t.id === current.id);
  const latest = [...albums, ...singles].sort((x, y) => (y.year || '').localeCompare(x.year || ''))[0];
  const discoItems = disco === 'albums' ? albums : disco === 'singles' ? singles : [...albums, ...singles].sort((x, y) => (y.year || '').localeCompare(x.year || ''));

  return (
    <div>
      {/* Bannière plein cadre */}
      <header className="relative isolate -mx-4 -mt-4 mb-8 overflow-hidden md:-mx-8 md:-mt-8 md:rounded-b-[40px]">
        <img src={artist.picture} alt="" className="absolute inset-0 -z-20 h-full w-full scale-110 object-cover object-[50%_25%] opacity-90" />
        <div className="absolute inset-0 -z-10" style={{ background: `linear-gradient(180deg, rgb(0 0 0 / .1), rgb(${r} ${g} ${b} / .35) 45%, var(--bg) 100%)` }} />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/50 via-transparent to-transparent" />
        <div className="flex min-h-[340px] flex-col justify-end px-4 pb-7 pt-24 md:min-h-[420px] md:px-8">
          <span className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-black/30 px-3 py-1 text-[11px] font-bold uppercase tracking-[.18em] text-white backdrop-blur-md">
            <Mic2 className="h-3.5 w-3.5 text-accent" /> Artiste
          </span>
          <h1 className="text-5xl font-black leading-[.95] tracking-tight text-white [text-shadow:0_6px_40px_rgb(0_0_0/.5)] text-balance md:text-7xl xl:text-8xl">{artist.name}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-white/85">
            <Stat icon={Users}>{fmtCount(artist.fans)} fans</Stat>
            <Stat icon={Disc3}>
              {artist.albums} sortie{artist.albums > 1 ? 's' : ''}
            </Stat>
            {myPlays > 0 && (
              <Stat icon={Play} accent>
                Tu l’as écouté {myPlays} fois
              </Stat>
            )}
          </div>
        </div>
      </header>

      {/* Actions */}
      <div className="mb-10 flex flex-wrap items-center gap-3">
        <button
          onClick={() => (playingHere ? toggle() : playList(top))}
          disabled={!top.length}
          aria-label={playingHere && isPlaying ? 'Pause' : 'Lecture'}
          className="grid h-14 w-14 place-items-center rounded-full bg-accent text-accent-ink shadow-[0_12px_34px_-8px_var(--accent)] transition hover:scale-105 active:scale-95 disabled:opacity-40"
        >
          {playingHere && isPlaying ? <Pause className="h-6 w-6 fill-current" /> : <Play className="ml-0.5 h-6 w-6 fill-current" />}
        </button>
        <Button
          variant="chip"
          icon={Radio}
          onClick={async () => {
            const rr = await music.radio(artist.id);
            playList(rr);
          }}
        >
          Radio
        </Button>
        <Button variant={following ? 'chip' : 'ghost'} icon={following ? Check : Plus} onClick={() => toggleFollow(artist)} className={following ? '!text-accent' : 'border border-[var(--line)]'}>
          {following ? 'Abonné' : 'S’abonner'}
        </Button>
      </div>

      {/* Populaires + dernière sortie */}
      <div className="mb-12 grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px]">
        {top.length > 0 && (
          <section>
            <div className="mb-4 px-1">
              <div className="mb-1 text-[11px] font-bold uppercase tracking-[.18em] text-accent">Les plus écoutés</div>
              <h2 className="text-[22px] font-extrabold tracking-tight">Populaires</h2>
            </div>
            <TrackList tracks={top.slice(0, more ? 20 : 5)} numbered showAlbum />
            {top.length > 5 && (
              <button onClick={() => setMore(!more)} className="mt-2 h-9 rounded-full px-4 text-sm font-semibold text-ink-2 transition hover:bg-[var(--chip)] hover:text-ink">
                {more ? 'Afficher moins' : `Voir les ${Math.min(20, top.length)} titres`}
              </button>
            )}
          </section>
        )}
        {latest && <Latest album={latest} artistName={artist.name} />}
      </div>

      {discoItems.length > 0 && (
        <Section
          kicker="Toutes les sorties"
          title="Discographie"
          action={
            albums.length > 0 && singles.length > 0 ? (
              <Segmented
                value={disco}
                onChange={setDisco}
                options={[
                  { value: 'all', label: 'Tout' },
                  { value: 'albums', label: 'Albums' },
                  { value: 'singles', label: 'Singles et EP' },
                ]}
              />
            ) : null
          }
        >
          <Shelf key={disco}>
            {discoItems.map((a) => (
              <AlbumCard key={a.id} album={{ ...a, artist: a.type === 'album' ? 'Album' : a.type === 'ep' ? 'EP' : 'Single' }} />
            ))}
          </Shelf>
        </Section>
      )}

      {related.length > 0 && (
        <Section kicker="Dans le même esprit" title="Artistes similaires">
          <Shelf>
            {related.map((a) => (
              <ArtistCard key={a.id} artist={a} />
            ))}
          </Shelf>
        </Section>
      )}

      {/* À propos */}
      <section className="glass relative isolate mb-6 overflow-hidden rounded-[32px] p-6 md:p-8">
        <img src={artist.picture} alt="" className="absolute inset-0 -z-10 h-full w-full scale-125 object-cover opacity-25 blur-2xl" />
        <div className="flex flex-col gap-6 md:flex-row md:items-center">
          <Cover src={artist.picture} className="h-32 w-32 shadow-2xl ring-4 ring-white/10" rounded="rounded-full" />
          <div className="min-w-0 flex-1">
            <div className="mb-1 text-[11px] font-bold uppercase tracking-[.18em] text-accent">À propos</div>
            <h3 className="text-2xl font-extrabold tracking-tight">{artist.name}</h3>
            <div className="mt-4 grid max-w-lg grid-cols-3 gap-3">
              <Big value={fmtCount(artist.fans)} label="fans" />
              <Big value={albums.length} label={albums.length > 1 ? 'albums' : 'album'} />
              <Big value={singles.length} label="singles et EP" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function Stat({ icon: Icon, children, accent }) {
  return (
    <span className={cx('inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold backdrop-blur-md', accent ? 'bg-accent/25 text-white' : 'bg-black/30')}>
      <Icon className={cx('h-3.5 w-3.5', accent && 'text-accent')} />
      {children}
    </span>
  );
}

function Big({ value, label }) {
  return (
    <div className="rounded-2xl bg-[var(--chip)] p-3">
      <div className="text-xl font-extrabold tabular">{value}</div>
      <div className="text-xs text-ink-2">{label}</div>
    </div>
  );
}

// Carte « dernière sortie »
function Latest({ album, artistName }) {
  const { playList } = usePlayer();
  const play = async (e) => {
    e.preventDefault();
    const d = await music.album(album.id).catch(() => null);
    if (d?.tracks?.length) playList(d.tracks);
  };
  return (
    <section>
      <div className="mb-4 px-1">
        <div className="mb-1 text-[11px] font-bold uppercase tracking-[.18em] text-accent">Nouveau</div>
        <h2 className="text-[22px] font-extrabold tracking-tight">Dernière sortie</h2>
      </div>
      <Link to={`/album/${album.id}`} className="glass group relative isolate block max-w-[360px] overflow-hidden rounded-3xl p-4 transition hover:-translate-y-1">
        <img src={album.cover} alt="" className="absolute inset-0 -z-10 h-full w-full scale-150 object-cover opacity-30 blur-3xl saturate-150" />
        <div className="relative isolate">
          <div
            className="absolute inset-y-[6%] right-0 -z-10 aspect-square rounded-full shadow-2xl transition-transform duration-500 group-hover:translate-x-[16%] group-hover:rotate-45"
            style={{ background: 'repeating-radial-gradient(circle, #19191b 0 1.4px, #0b0b0c 1.4px 3px)' }}
          >
            <img src={album.coverSmall || album.cover} alt="" className="absolute inset-[34%] h-[32%] w-[32%] rounded-full object-cover" />
          </div>
          <Cover src={album.cover} className="aspect-square w-[78%] shadow-[0_20px_40px_-14px_rgb(0_0_0/.8)]" rounded="rounded-2xl" />
        </div>
        <div className="mt-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-lg font-extrabold">{album.title}</div>
            <div className="truncate text-sm text-ink-2">
              {album.type === 'album' ? 'Album' : album.type === 'ep' ? 'EP' : 'Single'} · {album.year} · {artistName}
            </div>
          </div>
          <button onClick={play} aria-label={`Lire ${album.title}`} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-accent text-accent-ink shadow-lg transition hover:scale-105">
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          </button>
        </div>
      </Link>
    </section>
  );
}
