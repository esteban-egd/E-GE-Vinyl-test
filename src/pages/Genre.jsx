import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Play, Shuffle } from 'lucide-react';
import { music } from '../lib/api';
import { usePlayer } from '../state/player';
import Hero from '../components/ui/Hero';
import { ArtistCard, TrackList } from '../components/ui/media';
import { Button, Empty, Section, Shelf, Skel } from '../components/ui/primitives';

export default function Genre() {
  const { id } = useParams();
  const { playList } = usePlayer();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    setData(null);
    music.genre(id).then(setData).catch(() => setErr(true));
  }, [id]);

  if (err) return <Empty title="Genre introuvable" />;
  if (!data) return <Skel className="h-72 rounded-3xl" />;

  return (
    <div>
      <Hero
        image={data.genre.picture}
        kicker="Genre"
        title={data.genre.name}
        actions={
          data.tracks.length > 0 && (
            <>
              <Button icon={Play} onClick={() => playList(data.tracks)}>
                Lancer la radio
              </Button>
              <Button variant="chip" icon={Shuffle} onClick={() => playList([...data.tracks].sort(() => Math.random() - 0.5))}>
                Aléatoire
              </Button>
            </>
          )
        }
      />
      {data.artists.length > 0 && (
        <Section title="Artistes phares">
          <Shelf>
            {data.artists.map((a) => (
              <ArtistCard key={a.id} artist={a} />
            ))}
          </Shelf>
        </Section>
      )}
      {data.tracks.length > 0 && (
        <Section title="Sélection">
          <TrackList tracks={data.tracks} showAlbum />
        </Section>
      )}
    </div>
  );
}
