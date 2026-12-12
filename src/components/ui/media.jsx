import { memo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, MoreHorizontal, Play, Pause } from 'lucide-react';
import { Cover, cx } from './primitives';
import { Tilt } from './fx';
import { usePlayer } from '../../state/player';
import { useLibrary } from '../../state/library';
import { useUI } from '../../state/ui';
import { fmtTime, fmtCount } from '../../lib/format';

// ---------- Ligne de titre ----------
export const TrackRow = memo(function TrackRow({ track, list, n, showCover = true, showAlbum = false, menuExtra }) {
  const { current, isPlaying, playTrack, toggle } = usePlayer();
  const { isLiked, toggleLike } = useLibrary();
  const { openMenu } = useUI();
  const active = current?.id === track.id;
  const liked = isLiked(track);

  const play = () => (active ? toggle() : playTrack(track, list));

  return (
    <div
      onDoubleClick={play}
      onContextMenu={(e) => {
        e.preventDefault();
        openMenu(e.currentTarget, track, menuExtra);
      }}
      className={cx('group flex h-16 items-center gap-3 rounded-2xl px-2 transition hover:bg-[var(--chip)]', active && 'bg-[var(--chip)]')}
    >
      {n !== undefined && (
        <div className="w-6 text-center text-sm text-ink-3 tabular">
          {active ? (
            <span className={cx('eq', !isPlaying && 'paused')}>
              <i />
              <i />
              <i />
            </span>
          ) : (
            <span className="group-hover:hidden">{n}</span>
          )}
          {!active && (
            <button onClick={play} aria-label="Lire" className="hidden group-hover:inline">
              <Play className="h-4 w-4 text-ink" fill="currentColor" />
            </button>
          )}
        </div>
      )}
      {showCover && (
        <button onClick={play} aria-label={`Lire ${track.title}`} className="relative">
          <Cover src={track.coverSmall || track.cover} className="h-11 w-11" rounded="rounded-lg">
            <span className={cx('absolute inset-0 grid place-items-center bg-black/45 transition', active || 'opacity-0 group-hover:opacity-100')}>
              {active && isPlaying ? (
                <Pause className="h-4 w-4 text-white" fill="currentColor" />
              ) : (
                <Play className="h-4 w-4 text-white" fill="currentColor" />
              )}
            </span>
          </Cover>
        </button>
      )}
      <button onClick={play} className="min-w-0 flex-1 text-left">
        <div className={cx('flex items-center gap-1.5 truncate text-[15px] font-medium', active && 'text-accent')}>
          <span className="truncate">{track.title}</span>
          {track.explicit && <span className="rounded bg-[var(--chip-hover)] px-1 text-[10px] font-bold text-ink-2">E</span>}
        </div>
        <div className="flex items-center gap-1.5 truncate text-[13px] text-ink-2">
          <span className="truncate">{track.artist}</span>
        </div>
      </button>
      {showAlbum && track.album && (
        <Link to={track.albumId ? `/album/${track.albumId}` : '#'} className="hidden w-1/4 truncate text-sm text-ink-2 hover:text-ink hover:underline lg:block">
          {track.album}
        </Link>
      )}
      <button
        onClick={() => toggleLike(track)}
        aria-label={liked ? 'Retirer des favoris' : 'Ajouter aux favoris'}
        className={cx('grid h-9 w-9 place-items-center rounded-full transition', liked ? 'text-accent' : 'text-ink-3 opacity-0 group-hover:opacity-100 max-md:opacity-100')}
      >
        <Heart className="h-[17px] w-[17px]" fill={liked ? 'currentColor' : 'none'} />
      </button>
      {track.duration > 0 && <span className="hidden w-11 text-right text-sm text-ink-3 tabular sm:block">{fmtTime(track.duration)}</span>}
      <button onClick={(e) => openMenu(e.currentTarget, track, menuExtra)} aria-label="Plus d’options" className="grid h-9 w-9 place-items-center rounded-full text-ink-2 hover:bg-[var(--chip-hover)] hover:text-ink">
        <MoreHorizontal className="h-[18px] w-[18px]" />
      </button>
    </div>
  );
});

export function TrackList({ tracks, numbered = false, showAlbum = false, menuExtra }) {
  return (
    <div className="space-y-0.5">
      {tracks.map((t, i) => (
        <TrackRow key={`${t.id}-${i}`} track={t} list={tracks} n={numbered ? i + 1 : undefined} showAlbum={showAlbum} menuExtra={menuExtra?.(t, i)} />
      ))}
    </div>
  );
}

// ---------- Cartes ----------
// vinyle qui glisse hors de la pochette au survol
function SleeveDisc({ label }) {
  return (
    <div
      className="pointer-events-none absolute inset-y-[5%] right-0 -z-10 aspect-square rounded-full shadow-[0_10px_30px_-8px_rgb(0_0_0/.7)] transition-transform duration-500 ease-out group-hover:translate-x-[24%] group-hover:rotate-[30deg]"
      style={{ background: 'repeating-radial-gradient(circle, #19191b 0 1.4px, #0b0b0c 1.4px 3px)' }}
    >
      {label && <img src={label} alt="" className="absolute inset-[34%] h-[32%] w-[32%] rounded-full object-cover opacity-90" loading="lazy" />}
      <span className="absolute left-1/2 top-1/2 h-[3%] w-[3%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/60" />
      <span className="absolute inset-0 rounded-full" style={{ background: 'conic-gradient(from 200deg, transparent, rgb(255 255 255 / .09) 30deg, transparent 70deg, transparent 200deg, rgb(255 255 255 / .06) 230deg, transparent 260deg)' }} />
    </div>
  );
}

function PlayFab({ onClick }) {
  return (
    <button
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }}
      aria-label="Lire"
      data-cursor="Lire"
      className="absolute bottom-2 right-2 grid h-11 w-11 translate-y-2 place-items-center rounded-full bg-accent text-accent-ink opacity-0 shadow-xl transition group-hover:translate-y-0 group-hover:opacity-100"
    >
      <Play className="ml-0.5 h-5 w-5" fill="currentColor" />
    </button>
  );
}

export function AlbumCard({ album, onPlay }) {
  return (
    <Link to={`/album/${album.id}`} data-cursor="Ouvrir" className="group block w-40 shrink-0 snap-start md:w-44">
      <div className="relative isolate transition-transform duration-300 group-hover:-translate-y-1">
        <SleeveDisc label={album.coverSmall || album.cover} />
        <Tilt className="rounded-2xl">
          <Cover src={album.coverSmall || album.cover} className="aspect-square w-full shadow-[0_14px_30px_-12px_rgb(0_0_0/.7)]" rounded="rounded-2xl">
            {onPlay && <PlayFab onClick={onPlay} />}
          </Cover>
        </Tilt>
      </div>
      <div className="mt-2.5 truncate text-sm font-semibold">{album.title}</div>
      <div className="truncate text-xs text-ink-2">
        {album.year ? `${album.year} · ` : ''}
        {album.artist || (album.type === 'single' ? 'Single' : 'Album')}
      </div>
    </Link>
  );
}

export function ArtistCard({ artist }) {
  return (
    <Link to={`/artist/${artist.id}`} data-cursor="Artiste" className="group block w-36 shrink-0 snap-start text-center md:w-40">
      <div className="relative">
        <span className="absolute -inset-1.5 rounded-full opacity-0 transition duration-300 group-hover:opacity-100" style={{ background: 'conic-gradient(from 0deg, var(--accent), transparent 40%, var(--accent) 70%, transparent)' }} />
        <Cover src={artist.pictureSmall || artist.picture} className="aspect-square w-full shadow-[0_14px_30px_-12px_rgb(0_0_0/.7)] ring-4 ring-[var(--bg)] transition duration-300 group-hover:scale-[1.03]" rounded="rounded-full" />
      </div>
      <div className="mt-2.5 truncate text-sm font-semibold">{artist.name}</div>
      <div className="text-xs text-ink-3">{artist.fans ? `${fmtCount(artist.fans)} fans` : 'Artiste'}</div>
    </Link>
  );
}

export function PlaylistCard({ playlist }) {
  const { playList } = usePlayer();
  const covers = [...new Set(playlist.tracks.map((t) => t.cover).filter(Boolean))].slice(0, 4);
  return (
    <Link to={`/playlist/${playlist.id}`} data-cursor="Ouvrir" className="group block w-40 shrink-0 snap-start md:w-44">
      <div className="relative isolate transition-transform duration-300 group-hover:-translate-y-1">
      <SleeveDisc label={playlist.cover || covers[0]} />
      <Tilt className="rounded-2xl">
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-[var(--chip)] shadow-[0_14px_30px_-12px_rgb(0_0_0/.7)]">
        {playlist.cover || covers.length < 4 ? (
          <Cover src={playlist.cover || covers[0]} className="h-full w-full" rounded="" />
        ) : (
          <div className="grid h-full w-full grid-cols-2">
            {covers.map((c) => (
              <img key={c} src={c} alt="" className="h-full w-full object-cover" loading="lazy" />
            ))}
          </div>
        )}
        {playlist.tracks.length > 0 && <PlayFab onClick={() => playList(playlist.tracks)} />}
      </div>
      </Tilt>
      </div>
      <div className="mt-2.5 truncate text-sm font-semibold">{playlist.name}</div>
      <div className="text-xs text-ink-2">{playlist.tracks.length} titres</div>
    </Link>
  );
}

// Tuile compacte (accès rapide sur l'accueil)
export function QuickTile({ title, cover, to, onPlay, icon: Icon, gradient }) {
  const nav = useNavigate();
  return (
    <div onClick={() => nav(to)} className="glass group flex h-16 cursor-pointer items-center gap-3 overflow-hidden rounded-2xl pr-2 transition hover:bg-[var(--chip-hover)]">
      {Icon ? (
        <div className="grid h-16 w-14 shrink-0 place-items-center md:w-16" style={{ background: gradient }}>
          <Icon className="h-6 w-6 text-white" fill="currentColor" />
        </div>
      ) : (
        <Cover src={cover} className="h-16 w-14 md:w-16" rounded="" />
      )}
      <span className="line-clamp-2 min-w-0 flex-1 text-[13px] font-semibold leading-tight md:text-sm">{title}</span>
      {onPlay && (
        <button
          onClick={(e) => (e.stopPropagation(), onPlay())}
          aria-label={`Lire ${title}`}
          className="hidden h-9 w-9 shrink-0 place-items-center rounded-full bg-accent text-accent-ink opacity-0 shadow-lg transition group-hover:opacity-100 md:grid"
        >
          <Play className="ml-0.5 h-4 w-4" fill="currentColor" />
        </button>
      )}
    </div>
  );
}
