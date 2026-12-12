import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ChevronDown, Disc3, Heart, Info, ListMusic, Mic2, MoreHorizontal, Moon, Share2 } from 'lucide-react';
import Turntable from '../components/player/Turntable';
import { useCoverColor } from '../components/player/hooks';
import { Progress, Transport, VolumeControl } from '../components/player/Controls';
import { InfoPanel, LyricsPanel, QueuePanel } from '../components/player/Panels';
import { IconButton, Menu, Empty, Button, Segmented, cx } from '../components/ui/primitives';
import { usePlayer } from '../state/player';
import { useLibrary } from '../state/library';
import { useUI } from '../state/ui';
import { useSettings } from '../state/settings';
import { useAuth } from '../state/auth';
import { Burst, Scramble, useParallax } from '../components/ui/fx';

// vrai sur téléphone : la platine se réduit au disque et au bras
function useIsPhone() {
  const q = '(max-width: 767px)';
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return m;
}

const TABS = [
  { value: 'lyrics', label: 'Paroles', icon: Mic2 },
  { value: 'queue', label: 'File', icon: ListMusic },
  { value: 'info', label: 'Infos', icon: Info },
];

export default function NowPlaying() {
  const { current, isPlaying, error, sleepAt, setSleep } = usePlayer();
  const { isLiked, toggleLike } = useLibrary();
  const { openMenu, share } = useUI();
  const { isCloud } = useAuth();
  const { ambient } = useSettings();
  const color = useCoverColor(current?.cover, ambient);
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') || 'lyrics');
  const [sleepAnchor, setSleepAnchor] = useState(null);
  const moreRef = useRef(null);
  const navigate = useNavigate();
  const phone = useIsPhone();
  const halo = useParallax(36); // le halo coloré glisse vers la souris
  const [likeFire, setLikeFire] = useState(0);

  if (!current)
    return (
      <div className="mx-auto grid min-h-[70dvh] max-w-5xl items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className={phone ? 'phone-deck -mx-4' : 'mx-auto w-full max-w-[520px]'}>
          {phone ? (
            <div className="phone-deck-inner">
              <Turntable bare />
            </div>
          ) : (
            <Turntable />
          )}
        </motion.div>
        <Empty
          icon={Disc3}
          title="La platine t’attend"
          text="Choisis un titre, un album ou une playlist pour poser le diamant."
          action={<Button onClick={() => navigate('/search')}>Chercher de la musique</Button>}
        />
      </div>
    );

  const [r, g, b] = color;
  const liked = isLiked(current);
  const sleepLabel = sleepAt === 'end' ? 'Fin du titre' : typeof sleepAt === 'number' ? `${Math.max(1, Math.round((sleepAt - Date.now()) / 60e3))} min` : null;

  return (
    <div className="relative mx-auto flex max-w-[1400px] flex-col pb-8 lg:min-h-[calc(100dvh-4.5rem)] lg:justify-center lg:py-6">
      {/* En-tête mobile */}
      <div className="-mt-1 mb-1 flex items-center justify-between md:hidden">
        <IconButton icon={ChevronDown} label="Réduire" onClick={() => navigate(-1)} />
        <div className="text-center">
          <div className="text-[11px] font-semibold uppercase tracking-widest text-ink-3">En lecture</div>
          <div className="max-w-[60vw] truncate text-xs font-medium text-ink-2">{current.album || current.artist}</div>
        </div>
        <IconButton icon={MoreHorizontal} label="Options" onClick={(e) => openMenu(e.currentTarget, current)} />
      </div>

      {/* téléphone : platine + titre + commandes tiennent sur un écran ; paroles/file en dessous */}
      <div className="grid items-start gap-3 md:gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-center lg:gap-12">
        {/* Platine */}
        <div className="relative lg:sticky lg:top-6">
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-[6%] -z-10 rounded-full blur-[70px]"
            style={{ background: `rgb(${r} ${g} ${b})`, x: halo.x, y: halo.y }}
            animate={isPlaying ? { opacity: [0.35, 0.55, 0.35], scale: [0.95, 1.03, 0.95] } : { opacity: 0.18, scale: 0.92 }}
            transition={isPlaying ? { duration: 3.6, repeat: Infinity, ease: 'easeInOut' } : { duration: 1.2 }}
          />
          {phone ? (
            // téléphone : disque + bras en grand, bord à bord. La platine reste carrée (repère 0–100),
            // on rogne juste le vide au-dessus et en dessous.
            <div className="phone-deck -mx-4">
              <div className="phone-deck-inner">
                <Turntable color={color} bare />
              </div>
            </div>
          ) : (
            <div className="mx-auto w-full md:max-w-[min(640px,78dvh)]">
              <Turntable color={color} />
            </div>
          )}
        </div>

        {/* Infos + commandes + panneaux */}
        <div className="flex min-w-0 flex-col">
          <div className="mb-3 flex items-start gap-3 md:mb-5 md:gap-4">
            <div className="min-w-0 flex-1">
              <motion.h1 key={current.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="line-clamp-2 text-2xl font-extrabold leading-tight tracking-tight text-balance md:text-4xl">
                <Scramble text={current.title} />
              </motion.h1>
              <div className="mt-1 flex min-w-0 items-center gap-x-2 whitespace-nowrap text-sm text-ink-2 md:mt-1.5 md:text-base">
                {current.artistId ? (
                  <Link to={`/artist/${current.artistId}`} className="font-medium hover:text-ink hover:underline">
                    {current.artist}
                  </Link>
                ) : (
                  <span className="font-medium">{current.artist}</span>
                )}
                {current.album && (
                  <>
                    <span className="text-ink-3">·</span>
                    {current.albumId ? (
                      <Link to={`/album/${current.albumId}`} className="truncate hover:text-ink hover:underline">
                        {current.album}
                      </Link>
                    ) : (
                      <span className="truncate">{current.album}</span>
                    )}
                  </>
                )}
              </div>
              {error && <div className="mt-2 text-sm text-red-400">{error}</div>}
            </div>
            <div className="flex items-center gap-1">
              <span className="relative">
                <IconButton
                  icon={Heart}
                  label={liked ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                  data-cursor={liked ? 'Retirer' : 'J’aime'}
                  active={liked}
                  filled={liked}
                  onClick={() => (!liked && setLikeFire(Date.now()), toggleLike(current))}
                />
                <Burst fire={likeFire} />
              </span>
              {isCloud && <IconButton icon={Share2} label="Envoyer à un ami" data-cursor="Envoyer" onClick={() => share(current)} />}
              <span ref={moreRef} className="hidden md:block">
                <IconButton icon={MoreHorizontal} label="Options" onClick={(e) => openMenu(e.currentTarget, current)} />
              </span>
            </div>
          </div>

          <div className="glass rounded-[26px] px-4 py-3.5 md:rounded-3xl md:p-5">
            <Progress />
            <div className="mt-2 md:mt-3">
              <Transport />
            </div>
            <div className="mt-2 flex items-center justify-between md:mt-4">
              <button
                onClick={(e) => setSleepAnchor(e.currentTarget)}
                className={cx('flex h-8 items-center gap-2 rounded-full px-3 text-xs font-medium transition', sleepLabel ? 'bg-accent/15 text-accent' : 'text-ink-2 hover:bg-[var(--chip)]')}
              >
                <Moon className="h-3.5 w-3.5" />
                {sleepLabel || 'Minuterie'}
              </button>
              <VolumeControl className="hidden sm:flex" />
            </div>
          </div>

          <div className="mt-6">
            <Segmented value={tab} onChange={setTab} options={TABS} />
          </div>
          <div className="glass scroll-area mt-4 h-[52dvh] overflow-y-auto rounded-3xl p-4 lg:h-[calc(100dvh-470px)] lg:min-h-[320px]">
            {tab === 'lyrics' ? <LyricsPanel /> : tab === 'queue' ? <QueuePanel /> : <InfoPanel />}
          </div>
        </div>
      </div>

      {sleepAnchor && (
        <Menu
          anchor={sleepAnchor}
          onClose={() => setSleepAnchor(null)}
          items={[
            ...[15, 30, 45, 60].map((m) => ({ label: `Dans ${m} minutes`, icon: Moon, onClick: () => setSleep(m) })),
            { label: 'À la fin du titre', icon: Moon, onClick: () => setSleep('end') },
            sleepAt && '-',
            sleepAt && { label: 'Désactiver la minuterie', danger: true, onClick: () => setSleep(null) },
          ]}
        />
      )}
    </div>
  );
}
