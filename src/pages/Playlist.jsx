import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, ListMusic, MinusCircle, Pencil, Play, Shuffle, Trash2, Search } from 'lucide-react';
import { fmtLong } from '../lib/format';
import { music } from '../lib/api';
import { usePlayer } from '../state/player';
import { useLibrary } from '../state/library';
import { useAuth } from '../state/auth';
import Hero from '../components/ui/Hero';
import { TrackList, TrackRow } from '../components/ui/media';
import { Button, Empty, Field, IconButton, Sheet } from '../components/ui/primitives';

export default function Playlist() {
  const { id } = useParams();
  const lib = useLibrary();
  const { me } = useAuth();
  const { playList } = usePlayer();
  const navigate = useNavigate();
  const pl = lib.playlists.find((p) => p.id === id);
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState('');
  const [adding, setAdding] = useState('');
  const [results, setResults] = useState([]);

  const covers = useMemo(() => [...new Set((pl?.tracks || []).map((t) => t.cover).filter(Boolean))].slice(0, 4), [pl]);
  const duration = (pl?.tracks || []).reduce((s, t) => s + (t.duration || 0), 0);

  if (!lib.ready) return null;
  if (!pl) return <Empty icon={ListMusic} title="Playlist introuvable" action={<Button onClick={() => navigate('/library')}>Bibliothèque</Button>} />;

  const move = (i, d) => {
    const tracks = pl.tracks.slice();
    const j = i + d;
    if (j < 0 || j >= tracks.length) return;
    [tracks[i], tracks[j]] = [tracks[j], tracks[i]];
    lib.updatePlaylist(pl.id, { tracks });
  };

  const mosaic =
    covers.length >= 4 ? (
      <div className="grid h-52 w-52 grid-cols-2 overflow-hidden rounded-3xl shadow-[0_30px_60px_-20px_rgba(0,0,0,.7)] md:h-60 md:w-60">
        {covers.map((c) => (
          <img key={c} src={c} alt="" className="h-full w-full object-cover" />
        ))}
      </div>
    ) : null;

  return (
    <div>
      <Hero
        image={pl.cover || covers[0]}
        fallback={mosaic}
        kicker="Playlist"
        title={pl.name}
        actions={
          <>
            <Button icon={Play} disabled={!pl.tracks.length} onClick={() => playList(pl.tracks)}>
              Lecture
            </Button>
            <IconButton icon={Shuffle} label="Aléatoire" className="glass-soft" disabled={!pl.tracks.length} onClick={() => playList([...pl.tracks].sort(() => Math.random() - 0.5))} />
            <IconButton icon={Pencil} label="Renommer" className="glass-soft" onClick={() => (setName(pl.name), setEdit(true))} />
            <IconButton
              icon={Trash2}
              label="Supprimer la playlist"
              className="glass-soft hover:!text-red-400"
              onClick={async () => {
                if (!confirm(`Supprimer « ${pl.name} » ?`)) return;
                await lib.deletePlaylist(pl.id);
                navigate('/library');
              }}
            />
          </>
        }
      >
        {me?.name} · {pl.tracks.length} titres{duration ? ` · ${fmtLong(duration)}` : ''}
      </Hero>

      {pl.tracks.length ? (
        <TrackList
          tracks={pl.tracks}
          numbered
          showAlbum
          menuExtra={(t, i) => [
            '-',
            i > 0 && { label: 'Monter', icon: ArrowUp, onClick: () => move(i, -1) },
            i < pl.tracks.length - 1 && { label: 'Descendre', icon: ArrowDown, onClick: () => move(i, 1) },
            { label: 'Retirer de la playlist', icon: MinusCircle, danger: true, onClick: () => lib.updatePlaylist(pl.id, { tracks: pl.tracks.filter((_, k) => k !== i) }) },
          ]}
        />
      ) : (
        <Empty icon={ListMusic} title="Playlist vide" text="Ajoute des titres ci-dessous ou via le menu « … » de n’importe quel morceau." />
      )}

      {/* Ajout rapide */}
      <div className="mt-10">
        <h2 className="mb-3 px-1 text-lg font-bold">Ajouter des titres</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!adding.trim()) return;
            const r = await music.search(adding).catch(() => ({ tracks: [] }));
            setResults(r.tracks.slice(0, 8));
          }}
          className="glass-soft mb-3 flex h-12 items-center gap-3 rounded-2xl px-4"
        >
          <Search className="h-4 w-4 text-ink-3" />
          <input value={adding} onChange={(e) => setAdding(e.target.value)} placeholder="Chercher un titre à ajouter…" className="h-full flex-1 bg-transparent text-sm outline-none placeholder:text-ink-3" />
        </form>
        {results.map((t) => (
          <div key={t.id} className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <TrackRow track={t} list={results} />
            </div>
            <Button variant="chip" className="!h-8 !px-3 text-xs" onClick={() => lib.addToPlaylist(pl.id, t)}>
              Ajouter
            </Button>
          </div>
        ))}
      </div>

      <Sheet open={edit} onClose={() => setEdit(false)} title="Renommer la playlist">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            lib.updatePlaylist(pl.id, { name: name.trim() || pl.name });
            setEdit(false);
          }}
          className="space-y-4"
        >
          <Field value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          <Button type="submit" className="w-full">
            Enregistrer
          </Button>
        </form>
      </Sheet>
    </div>
  );
}
