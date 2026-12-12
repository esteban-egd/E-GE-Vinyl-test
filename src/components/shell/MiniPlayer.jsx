import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Heart, ListMusic, SkipBack, SkipForward } from 'lucide-react';
import MiniDisc from './MiniDisc';
import { PlayButton, Progress, VolumeControl } from '../player/Controls';
import { IconButton } from '../ui/primitives';
import { usePlayer, usePlayerTime } from '../../state/player';
import { useLibrary } from '../../state/library';

// Lecteur flottant en verre, en bas du contenu (masqué sur la page Platine)
export default function MiniPlayer() {
  const { current, next, prev, error } = usePlayer();
  const { time, duration } = usePlayerTime();
  const { isLiked, toggleLike } = useLibrary();
  const navigate = useNavigate();
  if (!current) return null;
  const liked = isLiked(current);
  const p = duration ? (time / duration) * 100 : 0;

  return (
    <motion.div
      initial={{ y: 30, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="glass-strong pointer-events-auto relative mx-auto flex h-[60px] w-full max-w-[1100px] items-center gap-3 overflow-hidden rounded-[22px] pl-1.5 pr-2.5 md:h-[76px] md:rounded-[24px] md:pl-2 md:pr-3 md:gap-5 md:pr-4"
    >
      {/* progression fine (mobile) */}
      <div className="absolute inset-x-5 bottom-0 h-[2px] rounded-full bg-[var(--line)] md:hidden">
        <div className="h-full rounded-full bg-accent" style={{ width: `${p}%` }} />
      </div>

      <button onClick={() => navigate('/now')} className="flex min-w-0 flex-1 items-center gap-3 text-left md:w-[28%] md:flex-none" aria-label="Ouvrir la platine">
        <MiniDisc size={52} ring={false} className="md:hidden" />
        <MiniDisc size={56} ring={false} className="hidden md:block" />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{current.title}</div>
          <div className="truncate text-xs text-ink-2">{error ? <span className="text-red-400">{error}</span> : current.artist}</div>
        </div>
      </button>

      <div className="hidden flex-1 flex-col items-center gap-0.5 md:flex">
        <div className="flex items-center gap-3">
          <IconButton icon={SkipBack} label="Précédent" onClick={prev} filled size="sm" className="text-ink" />
          <PlayButton size="md" />
          <IconButton icon={SkipForward} label="Suivant" onClick={() => next()} filled size="sm" className="text-ink" />
        </div>
        <div className="w-full max-w-[520px]">
          <Progress compact />
        </div>
      </div>

      <div className="flex items-center gap-1 md:w-[24%] md:justify-end">
        <IconButton icon={Heart} label="Favori" active={liked} filled={liked} onClick={() => toggleLike(current)} />
        <IconButton icon={ListMusic} label="File d’attente" onClick={() => navigate('/now?tab=queue')} className="hidden md:grid" />
        <VolumeControl className="hidden lg:flex" />
        <div className="md:hidden">
          <PlayButton size="md" />
        </div>
      </div>
    </motion.div>
  );
}
