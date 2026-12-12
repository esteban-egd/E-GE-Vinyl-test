import { useRef } from 'react';
import { usePlayer, usePlayerTime } from '../../state/player';
import { VINYL_STYLES, useSettings } from '../../state/settings';
import { fmtTime } from '../../lib/format';
import { cx } from '../ui/primitives';

// Petites commandes physiques posées sur le socle de la platine.
// Toutes les tailles sont en cqw (largeur de la platine) pour suivre son échelle.

/** Bouton rotatif de volume : glisser vers le haut/bas, molette, ou flèches. */
function VolumeKnob() {
  const { volume, setVolume, muted, setMuted } = usePlayer();
  const v = muted ? 0 : volume;
  const start = useRef(null);
  const angle = -135 + v * 270;

  const onDown = (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { y: e.clientY, v };
  };
  const onMove = (e) => {
    if (!start.current) return;
    const nv = Math.max(0, Math.min(1, start.current.v + (start.current.y - e.clientY) / 160));
    if (muted && nv > 0) setMuted(false);
    setVolume(nv);
  };
  const onUp = () => (start.current = null);
  const nudge = (d) => {
    if (muted) setMuted(false);
    setVolume(Math.max(0, Math.min(1, v + d)));
  };

  // arc de niveau
  const R = 46;
  const arc = (from, to) => {
    const p = (a) => [50 + R * Math.sin((a * Math.PI) / 180), 50 - R * Math.cos((a * Math.PI) / 180)];
    const [x1, y1] = p(from);
    const [x2, y2] = p(to);
    return `M ${x1} ${y1} A ${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`;
  };

  return (
    <div className="absolute left-[89.5%] top-[77%] flex w-[10cqw] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-[0.8cqw]">
      <div
        role="slider"
        tabIndex={0}
        aria-label="Volume"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(v * 100)}
        title={`Volume ${Math.round(v * 100)} %`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onDoubleClick={() => setMuted(!muted)}
        onWheel={(e) => nudge(e.deltaY < 0 ? 0.05 : -0.05)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') (e.preventDefault(), nudge(0.05));
          if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') (e.preventDefault(), nudge(-0.05));
        }}
        className="relative aspect-square w-full cursor-ns-resize touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <svg viewBox="0 0 100 100" className="absolute -inset-[14%] h-[128%] w-[128%] overflow-visible">
          <path d={arc(-135, 135)} stroke="rgb(0 0 0 / .35)" strokeWidth="5" fill="none" strokeLinecap="round" />
          {v > 0.005 && <path d={arc(-135, angle)} stroke="var(--accent)" strokeWidth="5" fill="none" strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 3px var(--accent))' }} />}
        </svg>
        <div
          className="absolute inset-[8%] rounded-full shadow-[0_0.8cqw_1.6cqw_rgb(0_0_0/.55)]"
          style={{
            background: 'repeating-conic-gradient(from 0deg, #2f3236 0 4deg, #232528 4deg 8deg)',
            transform: `rotate(${angle}deg)`,
          }}
        >
          <div className="absolute inset-[16%] rounded-full bg-gradient-to-b from-[#3d4045] to-[#1b1c1f] shadow-inner" />
          <div className="absolute left-1/2 top-[8%] h-[26%] w-[7%] -translate-x-1/2 rounded-full bg-accent shadow-[0_0_1cqw_var(--accent)]" />
        </div>
      </div>
      <span className="font-mono text-[1.7cqw] font-semibold uppercase tracking-[.2em] text-white/40">Vol</span>
    </div>
  );
}

/** Interrupteur à levier miniature */
function Switch({ label, on, onClick, hint }) {
  return (
    <button onClick={onClick} aria-pressed={!!on} aria-label={hint || label} title={hint || label} data-cursor={label} className="group flex h-full flex-col items-center justify-between">
      <span className="relative h-[3.6cqw] w-[2.2cqw] rounded-[0.6cqw] border border-white/10 bg-black/45 shadow-inner">
        <span
          className={cx(
            'absolute left-1/2 h-[1.7cqw] w-[1.5cqw] -translate-x-1/2 rounded-[0.4cqw] transition-all duration-200',
            on ? 'top-[0.25cqw] bg-accent shadow-[0_0_1.2cqw_var(--accent)]' : 'top-[1.55cqw] bg-gradient-to-b from-[#d9dcdf] to-[#8e9297]'
          )}
        />
      </span>
      <span className={cx('font-mono text-[1.5cqw] font-semibold uppercase tracking-wider transition', on ? 'text-accent' : 'text-white/40 group-hover:text-white/65')}>{label}</span>
    </button>
  );
}

/** Écran LCD : temps, vitesse, état */
function Display() {
  const { current, isPlaying, isLoading, repeat, shuffle } = usePlayer();
  const { time, duration } = usePlayerTime();
  const { rpm } = useSettings();
  const remaining = duration ? Math.max(0, duration - time) : 0;
  return (
    <div className="relative flex h-full w-[24cqw] flex-col justify-center overflow-hidden rounded-[1cqw] border border-black/40 bg-[#07110c] px-[1.4cqw] shadow-[inset_0_0.4cqw_1cqw_rgb(0_0_0/.8)]">
      <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgb(255_255_255/.025)_0_1px,transparent_1px_3px)]" />
      <div className="flex items-baseline justify-between font-mono leading-none text-accent [text-shadow:0_0_1cqw_var(--accent)]">
        <span className="text-[3cqw] font-bold tabular-nums">{current ? (isLoading && !time ? '--:--' : fmtTime(time)) : '00:00'}</span>
        <span className="text-[1.6cqw] opacity-70 tabular-nums">-{fmtTime(remaining)}</span>
      </div>
      <div className="mt-[0.6cqw] flex items-center gap-[1cqw] font-mono text-[1.4cqw] uppercase leading-none tracking-wider text-accent/60">
        <span>{rpm === 45 ? '45' : '33⅓'} t</span>
        <span className={cx(isPlaying ? 'text-accent' : '')}>{isLoading ? 'cue' : isPlaying ? '▶ play' : current ? 'Ⅱ hold' : 'vide'}</span>
        {shuffle && <span>shf</span>}
        {repeat !== 'off' && <span>{repeat === 'one' ? 'rpt1' : 'rpt'}</span>}
      </div>
    </div>
  );
}

/** Sélecteur de disque (style du vinyle) */
function RecordPicker({ light }) {
  const { vinylStyle, set } = useSettings();
  const i = Math.max(0, VINYL_STYLES.findIndex((v) => v.id === vinylStyle));
  const next = VINYL_STYLES[(i + 1) % VINYL_STYLES.length];
  const dots = { black: '#0c0c0d', smoke: 'rgb(60 60 66 / .7)', color: 'var(--accent)', marble: 'conic-gradient(#888, #111, #aaa, #222, #888)' };
  return (
    <button
      onClick={() => set({ vinylStyle: next.id })}
      title={`Disque : ${VINYL_STYLES[i].name} (cliquer pour ${next.name.toLowerCase()})`}
      aria-label="Changer de disque"
      data-cursor="Disque"
      className={cx('absolute left-[40%] top-[3.4%] flex items-center gap-[0.8cqw] rounded-full px-[1.2cqw] py-[0.6cqw] font-mono text-[1.6cqw] font-semibold uppercase tracking-wider transition', light ? 'bg-black/10 text-black/55 hover:bg-black/15' : 'bg-white/[.06] text-white/50 hover:bg-white/10 hover:text-white/80')}
    >
      {VINYL_STYLES.map((v) => (
        <span key={v.id} className={cx('h-[1.5cqw] w-[1.5cqw] rounded-full border transition', v.id === vinylStyle ? 'scale-125 border-accent' : 'border-white/20 opacity-60')} style={{ background: dots[v.id] }} />
      ))}
      <span className="ml-[0.4cqw]">Disque</span>
    </button>
  );
}

export default function DeckControls({ light }) {
  const { shuffle, toggleShuffle, repeat, cycleRepeat } = usePlayer();
  const { needleSound, set } = useSettings();
  return (
    <>
      <RecordPicker light={light} />
      <VolumeKnob />
      <div className="absolute bottom-[3.2%] left-[22%] flex h-[7.4%] items-stretch gap-[1.8cqw]">
        <Display />
        <Switch label="Shf" hint="Lecture aléatoire" on={shuffle} onClick={toggleShuffle} />
        <Switch label={repeat === 'one' ? 'Rpt1' : 'Rpt'} hint="Répéter (tout / un titre)" on={repeat !== 'off'} onClick={cycleRepeat} />
        <Switch label="Crk" hint="Crépitement du diamant" on={needleSound} onClick={() => set({ needleSound: !needleSound })} />
      </div>
    </>
  );
}
