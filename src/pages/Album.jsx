import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Calendar, Clock, Disc3, ListMusic, ListPlus, Pause, Play, Shuffle } from 'lucide-react';
import { music } from '../lib/api';
import { fmtLong } from '../lib/format';
import { usePlayer } from '../state/player';
import { useLibrary } from '../state/library';
import Hero from '../components/ui/Hero';
import { AlbumCard, ArtistCard, TrackList } from '../components/ui/media';
import { Button, Cover, Empty, IconButton, Section, SeeAll, Shelf, Skel } from '../components/ui/primitives';

export default function Album() {
  const { id } = useParams();
  const { playList, toggleShuffle, shuffle, current, isPlaying, toggle } = usePlayer();
  const { createPlaylist } = useLibrary();
  const [data, setData] = useState(null);
  const [artist, setArtist] = useState(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    setData(null);
    setArtist(null);
    setErr(false);
    music
      .album(id)
      .then((d) => {
        setData(d);
        // infos de l'artiste : photo, autres sorties, artistes proches
        if (d.album.artistId) music.artist(d.album.artistId).then(setArtist).catch(() => {});
      })
      .catch(() => setErr(true));
  }, [id]);

  if (err) return <Empty icon={Disc3} title="Album introuvable" text="Il n’existe peut-être plus dans le catalogue." />;
  if (!data)
    return (
      <div>
        <Skel className="mb-8 h-80 rounded-3xl" />
        {Array.from({ length: 6 }).map((_, i) => (
          <Skel key={i} className="mb-2 h-14" />
        ))}
      </div>
    );

  const { album, tracks } = data;
  const playingHere = !!current && tracks.some((t) => t.id === current.id);
  const kind = album.type === 'single' ? 'Single' : album.type === 'ep' ? 'EP' : 'Album';
  const others = artist ? [...artist.albums, ...artist.singles].filter((a) => String(a.id) !== String(album.id)).slice(0, 14) : [];

  return (
    <div>
      <Hero
        image={album.cover}
        kicker={kind}
        title={album.title}
        actions={
          <>
            <button
              onClick={() => (playingHere ? toggle() : playList(tracks))}
              aria-label={playingHere && isPlaying ? 'Pause' : 'Lecture'}
              className="grid h-14 w-14 place-items-center rounded-full bg-accent text-accent-ink shadow-[0_12px_34px_-8px_var(--accent)] transition hover:scale-105 active:scale-95"
            >
              {playingHere && isPlaying ? <Pause className="h-6 w-6 fill-current" /> : <Play className="ml-0.5 h-6 w-6 fill-current" />}
            </button>
            <IconButton icon={Shuffle} label="Aléatoire" active={shuffle} onClick={toggleShuffle} className="glass-soft !h-12 !w-12" />
            <IconButton icon={ListPlus} label="Enregistrer comme playlist" onClick={() => createPlaylist(`${album.title} — ${album.artist}`, tracks)} className="glass-soft !h-12 !w-12" />
          </>
        }
      >
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-2 md:justify-start">
          <Link to={`/artist/${album.artistId}`} className="group inline-flex items-center gap-2 font-semibold text-ink">
            {artist?.artist.pictureSmall ? (
              <img src={artist.artist.pictureSmall} alt="" className="h-7 w-7 rounded-full object-cover ring-2 ring-white/15" />
            ) : (
              <span className="h-7 w-7 rounded-full bg-[var(--chip)]" />
            )}
            <span className="group-hover:underline">{album.artist}</span>
          </Link>
          <Meta icon={Calendar}>{album.year || '—'}</Meta>
          <Meta icon={ListMusic}>
            {tracks.length} titre{tracks.length > 1 ? 's' : ''}
          </Meta>
          {album.duration > 0 && <Meta icon={Clock}>{fmtLong(album.duration)}</Meta>}
        </div>
      </Hero>

      {/* en-tête de colonnes */}
      <div className="mb-1 hidden items-center gap-3 border-b border-[var(--line)] px-2 pb-2 text-xs font-semibold uppercase tracking-wider text-ink-3 sm:flex">
        <span className="w-6 text-center">#</span>
        <span className="flex-1">Titre</span>
        <Clock className="mr-[52px] h-4 w-4" />
      </div>
      <TrackList tracks={tracks} numbered />

      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 px-2 text-xs text-ink-3">
        {album.year && <span>Sorti en {album.year}</span>}
        {album.label && <span>℗ {album.label}</span>}
      </div>

      {others.length > 0 && (
        <Section className="mt-14" kicker="Discographie" title={`Plus de ${album.artist}`} action={<SeeAll to={`/artist/${album.artistId}`}>Voir l’artiste</SeeAll>}>
          <Shelf>
            {others.map((a) => (
              <AlbumCard key={a.id} album={{ ...a, artist: a.type === 'album' ? 'Album' : a.type === 'ep' ? 'EP' : 'Single' }} />
            ))}
          </Shelf>
        </Section>
      )}

      {artist?.related?.length > 0 && (
        <Section kicker="Dans le même esprit" title="Les fans aiment aussi">
          <Shelf>
            {artist.related.map((a) => (
              <ArtistCard key={a.id} artist={a} />
            ))}
          </Shelf>
        </Section>
      )}

      {!artist && album.artistId && (
        <div className="mt-14 flex gap-4 overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <Cover key={i} className="aspect-square w-40 shrink-0 animate-pulse md:w-44" rounded="rounded-2xl" />
          ))}
        </div>
      )}
    </div>
  );
}

function Meta({ icon: Icon, children }) {
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white/10 px-2.5 text-xs font-semibold text-ink-2 backdrop-blur-md">
      <Icon className="h-3.5 w-3.5" />
      {children}
    </span>
  );
}

export { Meta };
