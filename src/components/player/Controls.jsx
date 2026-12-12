import { memo } from 'react';
import { Loader2, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from 'lucide-react';
import { usePlayer, usePlayerTime } from '../../state/player';
import { fmtTime } from '../../lib/format';
import { IconButton, cx } from '../ui/primitives';
import { Magnetic } from '../ui/fx';

export const PlayButton = memo(function PlayButton({ size = 'lg', className = '' }) {
  const { isPlaying, isLoading, toggle, current } = usePlayer();
  const s = size === 'xl' ? 'h-16 w-16' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const i = size === 'xl' ? 'h-7 w-7' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4';
  return (
    <button
      onClick={toggle}
      disabled={!current}
      aria-label={isPlaying ? 'Pause' : 'Lecture'}
      data-cursor={isPlaying ? 'Pause' : 'Play'}
      className={cx('grid shrink-0 place-items-center rounded-full bg-[var(--ink)] text-[var(--bg)] shadow-lg transition hover:scale-105 active:scale-95 disabled:opacity-40', s, className)}
    >
      {isLoading && !isPlaying ? (
        <Loader2 className={cx(i, 'animate-spin')} />
      ) : isPlaying ? (
        <Pause className={i} fill="currentColor" />
      ) : (
        <Play className={cx(i, 'ml-0.5')} fill="currentColor" />
      )}
    </button>
  );
});

export function Transport({ size = 'lg' }) {
  const { next, prev, shuffle, toggleShuffle, repeat, cycleRepeat, current } = usePlayer();
  return (
    <div className="flex items-center justify-center gap-3 md:gap-5">
      <IconButton icon={Shuffle} label="Aléatoire" active={shuffle} onClick={toggleShuffle} />
      <IconButton icon={SkipBack} label="Précédent" data-cursor="Préc." onClick={prev} disabled={!current} filled size="lg" className="text-ink" />
      <Magnetic strength={0.4}>
        <PlayButton size={size === 'lg' ? 'xl' : 'lg'} />
      </Magnetic>
      <IconButton icon={SkipForward} label="Suivant" data-cursor="Suiv." onClick={() => next()} disabled={!current} filled size="lg" className="text-ink" />
      <IconButton icon={repeat === 'one' ? Repeat1 : Repeat} label={repeat === 'off' ? 'Répéter' : repeat === 'all' ? 'Répéter tout' : 'Répéter le titre'} active={repeat !== 'off'} onClick={cycleRepeat} />
    </div>
  );
}

export function Progress({ compact = false }) {
  const { seek, current } = usePlayer();
  const { time, duration } = usePlayerTime();
  const p = duration ? Math.min(100, (time / duration) * 100) : 0;
  return (
    <div className={cx('flex w-full items-center gap-3', compact && 'gap-2')}>
      <span className="w-10 text-right text-xs text-ink-3 tabular">{fmtTime(time)}</span>
      <input
        type="range"
        className="slider flex-1"
        min={0}
        max={duration || 1}
        step={0.5}
        value={time}
        disabled={!current}
        style={{ '--p': `${p}%` }}
        onChange={(e) => seek(+e.target.value)}
        aria-label="Position"
      />
      <span className="w-10 text-xs text-ink-3 tabular">{fmtTime(duration)}</span>
    </div>
  );
}

export function VolumeControl({ className = '' }) {
  const { volume, setVolume, muted, setMuted } = usePlayer();
  const v = muted ? 0 : volume;
  const Icon = v === 0 ? VolumeX : v < 0.5 ? Volume1 : Volume2;
  return (
    <div className={cx('flex items-center gap-1', className)}>
      <IconButton icon={Icon} label={muted ? 'Réactiver le son' : 'Couper le son'} size="sm" onClick={() => setMuted(!muted)} />
      <input
        type="range"
        className="slider w-24"
        min={0}
        max={1}
        step={0.01}
        value={v}
        style={{ '--p': `${v * 100}%` }}
        onChange={(e) => setVolume(+e.target.value)}
        aria-label="Volume"
      />
    </div>
  );
}
