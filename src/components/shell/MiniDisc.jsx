import { usePlayer, usePlayerTime } from '../../state/player';
import { cx } from '../ui/primitives';

// Petit vinyle qui tourne + anneau de progression (sidebar, mini-lecteur, dock)
export default function MiniDisc({ size = 48, ring = true, className = '' }) {
  const { current, isPlaying } = usePlayer();
  const { time, duration } = usePlayerTime();
  const p = duration ? time / duration : 0;
  const R = 46;
  const circ = 2 * Math.PI * R;
  return (
    <div className={cx('relative shrink-0', className)} style={{ width: size, height: size }}>
      {ring && (
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--line)" strokeWidth="4" />
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - p)} style={{ transition: 'stroke-dashoffset .3s linear' }} />
        </svg>
      )}
      <div
        className="absolute rounded-full"
        style={{
          inset: ring ? '9%' : 0,
          background: 'repeating-radial-gradient(circle, #161618 0 1.5px, #0c0c0d 1.5px 3px)',
          animation: 'spin 1.8s linear infinite',
          animationPlayState: isPlaying ? 'running' : 'paused',
          boxShadow: 'inset 0 0 0 1px rgb(255 255 255 / .06)',
        }}
      >
        <div className="absolute inset-[30%] overflow-hidden rounded-full bg-accent">
          {current?.cover && <img src={current.coverSmall || current.cover} alt="" className="h-full w-full object-cover" />}
        </div>
        <div className="absolute left-1/2 top-1/2 h-[8%] w-[8%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--bg)]" />
      </div>
      <style>{'@keyframes spin{to{transform:rotate(360deg)}}'}</style>
    </div>
  );
}
