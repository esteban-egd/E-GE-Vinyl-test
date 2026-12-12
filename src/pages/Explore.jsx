import { useEffect, useState } from 'react';
import { Compass, Flame, Moon, Play, Sparkles } from 'lucide-react';
import { music } from '../lib/api';
import { usePlayer } from '../state/player';
import { useLibrary } from '../state/library';
import { startMix } from '../services/mixes';
import { AlbumCard, ArtistCard, TrackList } from '../components/ui/media';
import { PageHeader, Section, Shelf, Skel } from '../components/ui/primitives';
import { GenreGrid } from './Search';

const MIXES = [
  { kind: 'trending', title: 'Tendances', text: 'Ce que tout le monde écoute maintenant', icon: Flame, bg: 'linear-gradient(135deg,#ff9a3d,#ff4d3d 60%,#9b1d3a)' },
  { kind: 'night', title: 'Mix nuit', text: 'Chill, lo-fi et jazz feutré', icon: Moon, bg: 'linear-gradient(135deg,#8b7bff,#5a3fd6 55%,#1d1450)' },
  { kind: 'discover', title: 'Découvertes', text: 'Des artistes proches de tes goûts', icon: Sparkles, bg: 'linear-gradient(135deg,#38e6a8,#13a38a 55%,#0a3b3a)' },
];

export default function Explore() {
  const { playList } = usePlayer();
  const lib = useLibrary();
  const [charts, setCharts] = useState(null);
  const [genres, setGenres] = useState(null);

  useEffect(() => {
    music.charts().then(setCharts).catch(() => setCharts({ tracks: [], albums: [], artists: [] }));
    music.genres().then(setGenres).catch(() => setGenres([]));
  }, []);

  return (
    <div>
      <PageHeader icon={Compass} title="Explorer" subtitle="Mixes, classements et genres pour sortir de tes habitudes" />

      <div className="mb-10 grid gap-4 md:grid-cols-3">
        {MIXES.map((m) => (
          <button key={m.kind} onClick={() => startMix(m.kind, playList, lib)} className="group relative h-44 overflow-hidden rounded-3xl p-6 text-left text-white shadow-xl transition duration-300 hover:-translate-y-1 hover:shadow-2xl" style={{ background: m.bg }}>
            <span className="pointer-events-none absolute inset-0 rounded-3xl ring-1 ring-inset ring-white/20" />
            <span className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/15 blur-2xl transition duration-500 group-hover:scale-125" />
            <m.icon className="absolute -bottom-4 -right-4 h-36 w-36 opacity-20 transition duration-500 group-hover:rotate-12 group-hover:scale-110" strokeWidth={1.4} />
            <div className="relative text-2xl font-extrabold">{m.title}</div>
            <div className="relative mt-1 max-w-[70%] text-sm text-white/80">{m.text}</div>
            <span className="absolute bottom-5 left-5 grid h-11 w-11 place-items-center rounded-full bg-white text-black shadow-lg transition group-hover:scale-110">
              <Play className="ml-0.5 h-5 w-5" fill="currentColor" />
            </span>
          </button>
        ))}
      </div>

      <Section kicker="Classement" title="Top 30 France & monde">
        {charts ? (
          <TrackList tracks={charts.tracks} numbered showAlbum />
        ) : (
          <div className="space-y-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skel key={i} className="h-14" />
            ))}
          </div>
        )}
      </Section>

      {charts?.albums?.length > 0 && (
        <Section kicker="À écouter en entier" title="Albums du moment">
          <Shelf>
            {charts.albums.map((a) => (
              <AlbumCard key={a.id} album={a} />
            ))}
          </Shelf>
        </Section>
      )}

      {charts?.artists?.length > 0 && (
        <Section kicker="Les plus écoutés" title="Artistes populaires">
          <Shelf>
            {charts.artists.map((a) => (
              <ArtistCard key={a.id} artist={a} />
            ))}
          </Shelf>
        </Section>
      )}

      <Section kicker="Toutes les ambiances" title="Genres">
        <GenreGrid genres={genres} />
      </Section>
    </div>
  );
}
