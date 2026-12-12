import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Clock, Heart, Library as LibraryIcon, ListMusic, Mic2, Play, Plus, Shuffle, Trash2 } from 'lucide-react';
import { useLibrary } from '../state/library';
import { usePlayer } from '../state/player';
import { ArtistCard, PlaylistCard, TrackList } from '../components/ui/media';
import { Button, Empty, Field, PageHeader, Sheet, cx } from '../components/ui/primitives';
import { timeAgo } from '../lib/format';

const TABS = [
  { id: 'playlists', label: 'Playlists', icon: ListMusic },
  { id: 'likes', label: 'Favoris', icon: Heart },
  { id: 'artists', label: 'Artistes', icon: Mic2 },
  { id: 'history', label: 'Historique', icon: Clock },
];

export default function Library() {
  const { tab = 'playlists' } = useParams();
  const navigate = useNavigate();
  const lib = useLibrary();
  const { playList } = usePlayer();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');

  const counts = { playlists: lib.playlists.length, likes: lib.likes.length, artists: lib.artists.length, history: lib.recent.length };

  return (
    <div>
      <PageHeader
        icon={LibraryIcon}
        title="Bibliothèque"
        subtitle={`${counts.likes} favoris · ${counts.playlists} playlists · ${counts.artists} artistes`}
        className="!mb-6"
        actions={
          <Button icon={Plus} onClick={() => setCreating(true)}>
            <span className="hidden sm:inline">Nouvelle playlist</span>
          </Button>
        }
      />

      <div className="no-scrollbar -mx-4 mb-8 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => navigate(`/library/${t.id}`, { replace: true })}
            className={cx(
              'flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium transition',
              tab === t.id ? 'bg-[var(--ink)] text-[var(--bg)]' : 'glass-soft text-ink-2 hover:text-ink'
            )}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
            <span className={cx('text-xs tabular', tab === t.id ? 'opacity-60' : 'text-ink-3')}>{counts[t.id]}</span>
          </button>
        ))}
      </div>

      {tab === 'playlists' &&
        (lib.playlists.length ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 [&>a]:w-auto">
            <button onClick={() => setCreating(true)} className="group flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--line)] text-ink-2 transition hover:border-accent hover:text-accent">
              <Plus className="h-8 w-8" />
              <span className="text-sm font-semibold">Créer</span>
            </button>
            {lib.playlists.map((p) => (
              <PlaylistCard key={p.id} playlist={p} />
            ))}
          </div>
        ) : (
          <Empty icon={ListMusic} title="Aucune playlist" text="Crée ta première playlist pour ranger tes sons." action={<Button icon={Plus} onClick={() => setCreating(true)}>Créer une playlist</Button>} />
        ))}

      {tab === 'likes' &&
        (lib.likes.length ? (
          <>
            <PlayBar onPlay={() => playList(lib.likes)} onShuffle={() => playList([...lib.likes].sort(() => Math.random() - 0.5))} />
            <TrackList tracks={lib.likes} numbered showAlbum />
          </>
        ) : (
          <Empty icon={Heart} title="Aucun favori" text="Touche le cœur d’un titre pour le retrouver ici." />
        ))}

      {tab === 'artists' &&
        (lib.artists.length ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 [&>a]:w-auto">
            {lib.artists.map((a) => (
              <ArtistCard key={a.id} artist={a} />
            ))}
          </div>
        ) : (
          <Empty icon={Mic2} title="Aucun artiste suivi" text="Abonne-toi à un artiste depuis sa page." />
        ))}

      {tab === 'history' &&
        (lib.recent.length ? (
          <>
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm text-ink-3">Dernière écoute {timeAgo(lib.recent[0].playedAt)}</span>
              <Button variant="ghost" icon={Trash2} onClick={() => confirm('Effacer l’historique ?') && lib.clearHistory()}>
                Effacer
              </Button>
            </div>
            <TrackList tracks={lib.recent} showAlbum />
          </>
        ) : (
          <Empty icon={Clock} title="Historique vide" text="Les titres écoutés apparaîtront ici." />
        ))}

      <Sheet open={creating} onClose={() => setCreating(false)} title="Nouvelle playlist">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const p = await lib.createPlaylist(name);
            setName('');
            setCreating(false);
            navigate(`/playlist/${p.id}`);
          }}
          className="space-y-4"
        >
          <Field placeholder="Nom de la playlist" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          <Button type="submit" className="w-full">
            Créer
          </Button>
        </form>
      </Sheet>
    </div>
  );
}

function PlayBar({ onPlay, onShuffle }) {
  return (
    <div className="mb-4 flex items-center gap-2">
      <Button icon={Play} onClick={onPlay}>
        Tout lire
      </Button>
      <Button variant="chip" icon={Shuffle} onClick={onShuffle}>
        Aléatoire
      </Button>
    </div>
  );
}
