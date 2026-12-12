import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Moon, Sparkles, Flame, Search, Play, Pause, Disc3, ListMusic, Mic2, Headphones, MessageCircle } from 'lucide-react';
import { useSocial } from '../state/social';
import { motion } from 'motion/react';
import { music } from '../lib/api';
import { greeting } from '../lib/format';
import { useAuth } from '../state/auth';
import { useLibrary } from '../state/library';
import { usePlayer, usePlayerTime } from '../state/player';
import { GenreGrid } from './Search';
import { startMix } from '../services/mixes';
import { AlbumCard, ArtistCard, PlaylistCard, QuickTile, TrackRow } from '../components/ui/media';
import { Avatar, Cover, Section, SeeAll, Shelf, Skel, cx } from '../components/ui/primitives';
import { Magnetic, Tilt, Typewriter } from '../components/ui/fx';

export default function Home() {
  const { me } = useAuth();
  const lib = useLibrary();
  const { playList } = usePlayer();
  const navigate = useNavigate();
  const social = useSocial();
  const [charts, setCharts] = useState(null);
  const [releases, setReleases] = useState(null);
  const [forYou, setForYou] = useState(null);
  const [genres, setGenres] = useState(null);

  useEffect(() => {
    music.charts().then(setCharts).catch(() => setCharts({ tracks: [], albums: [], artists: [] }));
    music.releases().then(setReleases).catch(() => setReleases([]));
    music.genres().then(setGenres).catch(() => setGenres([]));
  }, []);

  // « Pour toi » : radio de l'artiste le plus écouté
  const seed = lib.topArtists.find((a) => typeof a.id === 'number');
  useEffect(() => {
    if (!seed) return setForYou(null);
    music
      .radio(seed.id)
      .then((t) => setForYou({ name: seed.name, tracks: t.slice(0, 12) }))
      .catch(() => {});
  }, [seed?.id]); // eslint-disable-line

  const firstName = (me?.name || '').split(' ')[0];
  const stats = [
    lib.likes.length && { icon: Heart, label: `${lib.likes.length} favori${lib.likes.length > 1 ? 's' : ''}`, to: '/library/likes' },
    lib.playlists.length && { icon: ListMusic, label: `${lib.playlists.length} playlist${lib.playlists.length > 1 ? 's' : ''}`, to: '/library/playlists' },
    lib.artists.length && { icon: Mic2, label: `${lib.artists.length} artiste${lib.artists.length > 1 ? 's' : ''} suivi${lib.artists.length > 1 ? 's' : ''}`, to: '/library/artists' },
    lib.recent.length && { icon: Headphones, label: `${lib.recent.length} titre${lib.recent.length > 1 ? 's' : ''} écouté${lib.recent.length > 1 ? 's' : ''}`, to: '/library/history' },
  ].filter(Boolean);

  return (
    <div>
      {/* En-tête */}
      <header className="mb-8 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-ink-3">{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="text-3xl font-extrabold tracking-tight md:text-[44px] md:leading-[1.1]">
            {greeting()}
            {firstName ? (
              <>
                , <span className="bg-gradient-to-r from-accent to-[color-mix(in_srgb,var(--accent)_55%,#fff)] bg-clip-text text-transparent">{firstName}</span>
              </>
            ) : (
              ''
            )}
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            <Typewriter text={moodLine()} />
          </p>
          {stats.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {stats.map((st) => (
                <Link key={st.to} to={st.to} className="glass-soft inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-ink-2 transition hover:text-ink">
                  <st.icon className="h-3.5 w-3.5 text-accent" />
                  {st.label}
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          {social?.enabled && (
            <Link to="/messages" aria-label="Messages" className="glass relative grid h-11 w-11 place-items-center rounded-full md:hidden">
              <MessageCircle className="h-5 w-5" />
              {social.unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-ink">{social.unread}</span>}
            </Link>
          )}
          <button onClick={() => navigate('/search')} aria-label="Rechercher" className="glass grid h-11 w-11 place-items-center rounded-full md:hidden">
            <Search className="h-5 w-5" />
          </button>
          <Link to="/me" aria-label="Profil" className="md:hidden">
            <Avatar value={me?.avatar} name={me?.name} size={44} />
          </Link>
        </div>
      </header>

      <Spotlight charts={charts} />

      {/* Accès rapide */}
      <div className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <QuickTile title="Titres likés" to="/library/likes" icon={Heart} gradient="linear-gradient(135deg,var(--accent),#0b6b47)" onPlay={lib.likes.length ? () => playList(lib.likes) : undefined} />
        <QuickTile title="Tendances" to="/explore" icon={Flame} gradient="linear-gradient(145deg,#ff9a3d,#ff4d3d)" onPlay={() => startMix('trending', playList, lib)} />
        <QuickTile title="Mix nuit" to="/explore" icon={Moon} gradient="linear-gradient(145deg,#8b7bff,#5a3fd6)" onPlay={() => startMix('night', playList, lib)} />
        <QuickTile title="Découvertes" to="/explore" icon={Sparkles} gradient="linear-gradient(145deg,#38e6a8,#13a38a)" onPlay={() => startMix('discover', playList, lib)} />
        {lib.playlists.slice(0, 4).map((p) => (
          <QuickTile key={p.id} title={p.name} cover={p.cover || p.tracks[0]?.cover} to={`/playlist/${p.id}`} onPlay={p.tracks.length ? () => playList(p.tracks) : undefined} />
        ))}
      </div>

      {lib.recent.length > 0 && (
        <Section kicker="Reprends où tu en étais" title="Écoutés récemment" action={<SeeAll to="/library/history">Historique</SeeAll>}>
          <Shelf>
            {lib.recent.slice(0, 14).map((t) => (
              <RecentCard key={t.id} track={t} list={lib.recent.slice(0, 30)} />
            ))}
          </Shelf>
        </Section>
      )}

      {forYou && forYou.tracks.length > 0 && (
        <Section kicker="Pour toi" title={`Parce que tu écoutes ${forYou.name}`}>
          <div className="grid gap-x-6 md:grid-cols-2">
            {forYou.tracks.map((t) => (
              <TrackRow key={t.id} track={t} list={forYou.tracks} />
            ))}
          </div>
        </Section>
      )}

      {lib.topArtists.length > 2 && (
        <Section kicker="D'après ton historique" title="Tes artistes du moment">
          <Shelf>
            {lib.topArtists.map((a, i) => (
              <TopArtist key={a.id || a.name} artist={a} rank={i + 1} />
            ))}
          </Shelf>
        </Section>
      )}

      <Section kicker="Tendances" title="Top du moment" action={<SeeAll to="/explore" />}>
        {charts ? (
          <div className="grid gap-x-6 md:grid-cols-2">
            <Podium tracks={charts.tracks.slice(0, 3)} all={charts.tracks} />
            {charts.tracks.slice(3, 11).map((t, i0) => { const i = i0 + 3; return (
              <div key={t.id} className="flex items-center gap-1">
                <span className="w-7 shrink-0 text-center text-lg font-extrabold text-ink-3 tabular">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <TrackRow track={t} list={charts.tracks} />
                </div>
              </div>
            ); })}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skel key={i} className="h-14" />
            ))}
          </div>
        )}
      </Section>

      <Section kicker="Tout juste sortis" title="Nouveautés">
        <Shelf>
          {releases
            ? releases.map((a) => <AlbumCard key={a.id} album={a} />)
            : Array.from({ length: 6 }).map((_, i) => <Skel key={i} className="aspect-square w-40 shrink-0 md:w-44" />)}
        </Shelf>
      </Section>

      <Section kicker="Change d'ambiance" title="Explorer par genre" action={<SeeAll to="/explore">Tous les genres</SeeAll>}>
        <GenreGrid genres={genres?.slice(0, 10)} />
      </Section>

      {charts?.artists?.length > 0 && (
        <Section kicker="Ça monte" title="Artistes en vogue">
          <Shelf>
            {charts.artists.map((a) => (
              <ArtistCard key={a.id} artist={a} />
            ))}
          </Shelf>
        </Section>
      )}

      {lib.playlists.length > 0 && (
        <Section kicker="Ta collection" title="Tes playlists" action={<SeeAll to="/library/playlists" />}>
          <Shelf>
            {lib.playlists.map((p) => (
              <PlaylistCard key={p.id} playlist={p} />
            ))}
          </Shelf>
        </Section>
      )}
    </div>
  );
}

// petite phrase d'ambiance selon l'heure
function moodLine() {
  const h = new Date().getHours();
  if (h < 6) return 'Nuit calme : un vinyle doux et on éteint tout.';
  if (h < 11) return 'Un café, une pochette, et c’est parti.';
  if (h < 14) return 'Pause de midi : de quoi te remettre en forme.';
  if (h < 18) return 'L’après-midi a besoin d’un bon groove.';
  if (h < 22) return 'La soirée commence : monte le son.';
  return 'Fin de journée : place aux sons feutrés.';
}

function TopArtist({ artist, rank }) {
  const inner = (
    <>
      <div className="relative">
        <Cover src={artist.cover} className="aspect-square w-full shadow-[0_14px_30px_-12px_rgb(0_0_0/.7)] transition duration-300 group-hover:scale-[1.04]" rounded="rounded-full" />
        <span className="absolute -bottom-1 -left-1 grid h-8 w-8 place-items-center rounded-full bg-accent text-sm font-black text-accent-ink shadow-lg ring-4 ring-[var(--bg)]">{rank}</span>
      </div>
      <div className="mt-2.5 truncate text-sm font-semibold">{artist.name}</div>
      <div className="text-xs text-ink-3">
        {artist.plays} écoute{artist.plays > 1 ? 's' : ''}
      </div>
    </>
  );
  const cls = 'group block w-32 shrink-0 snap-start text-center md:w-36';
  return typeof artist.id === 'number' || (artist.id && /^\d+$/.test(String(artist.id))) ? (
    <Link to={`/artist/${artist.id}`} className={cls}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

function RecentCard({ track, list }) {
  const { playTrack, current, isPlaying } = usePlayer();
  const active = current?.id === track.id;
  return (
    <button onClick={() => playTrack(track, list)} data-cursor="Écouter" className="group w-36 shrink-0 snap-start text-left md:w-40">
      <div className="relative isolate">
        <Tilt className="rounded-2xl">
          <Cover src={track.cover} className="aspect-square w-full shadow-lg" rounded="rounded-2xl" />
        </Tilt>
        {/* petit vinyle qui dépasse de la pochette au survol */}
        <div
          className="absolute inset-y-[6%] right-0 -z-10 aspect-square rounded-full transition-transform duration-500 group-hover:translate-x-[22%]"
          style={{ background: 'repeating-radial-gradient(circle, #161618 0 1.5px, #0b0b0c 1.5px 3px)' }}
        />
      </div>
      <div className={`mt-2.5 truncate text-sm font-semibold ${active ? 'text-accent' : ''}`}>
        {active && isPlaying ? '▶ ' : ''}
        {track.title}
      </div>
      <div className="truncate text-xs text-ink-2">{track.artist}</div>
    </button>
  );
}

// Grande carte « À la une » : le titre en cours, sinon le n°1 des tendances
function Spotlight({ charts }) {
  const { current, isPlaying, toggle, playList } = usePlayer();
  const navigate = useNavigate();
  const top = charts?.tracks || [];
  const t = current || top[0];
  if (!t) return <Skel className="mb-8 h-56 rounded-[32px] md:h-64" />;
  const live = !!current;
  const play = () => (live ? toggle() : playList(top, 0));
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass group relative mb-8 h-56 overflow-hidden rounded-[32px] md:h-64"
    >
      <img src={t.cover} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-50 blur-3xl saturate-150" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-transparent" />
      {/* pochette + vinyle qui sort */}
      <div className="absolute right-[6%] top-1/2 hidden aspect-square h-[78%] -translate-y-1/2 sm:block">
        <div
          className={cx('absolute inset-0 translate-x-[34%] rounded-full shadow-2xl transition-transform duration-700 group-hover:translate-x-[44%]', live && isPlaying && 'animate-[spin_3.2s_linear_infinite]')}
          style={{ background: 'repeating-radial-gradient(circle, #141414 0 1.2px, #0a0a0a 1.2px 3px)' }}
        >
          <img src={t.cover} alt="" className="absolute inset-[33%] h-[34%] w-[34%] rounded-full object-cover" />
          <div className="absolute left-1/2 top-1/2 h-[3%] w-[3%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/70" />
        </div>
        <Tilt className="relative h-full w-full rounded-2xl" max={7}>
          <img src={t.cover} alt="" className="h-full w-full rounded-2xl object-cover shadow-[0_20px_50px_-10px_rgb(0_0_0/.7)]" />
        </Tilt>
      </div>
      <div className="relative flex h-full max-w-[min(560px,62%)] flex-col justify-end p-6 text-white md:p-8">
        <span className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[.16em] backdrop-blur-md">
          {live ? (
            <>
              <span className={cx('eq', !isPlaying && 'paused')}><i /><i /><i /></span>
              {isPlaying ? 'Sur la platine' : 'En pause'}
            </>
          ) : (
            <>
              <Flame className="h-3.5 w-3.5 text-orange-300" /> N°1 des tendances
            </>
          )}
        </span>
        <h2 className="line-clamp-2 text-3xl font-extrabold leading-[1.05] tracking-tight md:text-5xl">{t.title}</h2>
        <p className="mt-1.5 truncate text-white/70">{t.artist}</p>
        {live && <SpotProgress />}
        <div className="mt-5 flex items-center gap-3">
          <Magnetic>
          <button
            onClick={play}
            data-cursor={live ? (isPlaying ? 'Pause' : 'Play') : 'Play'}
            className="flex h-12 items-center gap-2 whitespace-nowrap rounded-full bg-accent px-5 md:px-6 font-bold text-accent-ink shadow-[0_10px_30px_-8px_var(--accent)] transition hover:scale-[1.03] active:scale-95"
          >
            {live && isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current" />}
            {live ? (isPlaying ? 'Pause' : 'Reprendre') : 'Écouter le top'}
          </button>
          </Magnetic>
          <button onClick={() => navigate('/now')} data-cursor="Platine" className="flex h-12 items-center gap-2 rounded-full bg-white/15 px-5 font-semibold backdrop-blur-md transition hover:bg-white/25">
            <Disc3 className="h-5 w-5" /> Platine
          </button>
        </div>
      </div>
    </motion.section>
  );
}

function SpotProgress() {
  const { time, duration } = usePlayerTime();
  const p = duration ? Math.min(1, time / duration) : 0;
  return (
    <div className="mt-3 h-1 w-full max-w-xs overflow-hidden rounded-full bg-white/20">
      <div className="h-full rounded-full bg-accent shadow-[0_0_10px_var(--accent)] transition-[width] duration-500" style={{ width: `${p * 100}%` }} />
    </div>
  );
}

// Les 3 premiers des tendances, en grandes cartes
function Podium({ tracks, all }) {
  const { playTrack, current, isPlaying } = usePlayer();
  return (
    <div className="col-span-full mb-4 grid grid-cols-3 gap-3">
      {tracks.map((t, i) => {
        const on = current?.id === t.id;
        return (
          <button
            key={t.id}
            onClick={() => playTrack(t, all)}
            className="group relative aspect-[4/5] overflow-hidden rounded-3xl text-left shadow-lg sm:aspect-[16/11]"
          >
            <img src={t.cover} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
            <span className="absolute left-3 top-2 text-5xl font-black italic text-white/90 [text-shadow:0_4px_20px_rgb(0_0_0/.6)] md:text-6xl">{i + 1}</span>
            <span className={cx('absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-accent text-accent-ink shadow-lg transition', on ? 'scale-100 opacity-100' : 'scale-90 opacity-0 group-hover:scale-100 group-hover:opacity-100')}>
              {on && isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
            </span>
            <span className="absolute inset-x-3 bottom-3 text-white">
              <span className="line-clamp-1 text-sm font-bold md:text-base">{t.title}</span>
              <span className="line-clamp-1 text-xs text-white/70">{t.artist}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
