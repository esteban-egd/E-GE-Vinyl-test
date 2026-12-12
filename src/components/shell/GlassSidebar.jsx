import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AudioLines, ChevronLeft, ChevronRight, Flame, Moon, Search, Sparkles, Sun, Volume1, Volume2, VolumeX } from 'lucide-react';
import { NAV } from './nav';
import MiniDisc from './MiniDisc';
import { Avatar, cx } from '../ui/primitives';
import { useSettings } from '../../state/settings';
import { usePlayer } from '../../state/player';
import { useLibrary } from '../../state/library';
import { useAuth } from '../../state/auth';
import { useSocial } from '../../state/social';
import { startMix } from '../../services/mixes';

const MIXES = [
  { kind: 'trending', label: 'Tendances', icon: Flame, bg: 'linear-gradient(145deg,#ff9a3d,#ff4d3d)' },
  { kind: 'night', label: 'Mix nuit', icon: Moon, bg: 'linear-gradient(145deg,#8b7bff,#5a3fd6)' },
  { kind: 'discover', label: 'Découvertes', icon: Sparkles, bg: 'linear-gradient(145deg,#38e6a8,#13a38a)' },
];

// Info-bulle en verre à droite de l'icône (mode replié) — en portail pour ne pas être rognée
function RailItem({ open, label, children, badge }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  const show = () => {
    if (open) return;
    const r = ref.current.getBoundingClientRect();
    setPos({ left: r.right + 18, top: r.top + r.height / 2 });
  };
  return (
    <div ref={ref} className="relative" onMouseEnter={show} onMouseLeave={() => setPos(null)}>
      {children}
      {badge > 0 && <span className="absolute right-2 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-ink">{badge}</span>}
      {createPortal(
        <AnimatePresence>
          {pos && !open && (
            <motion.span
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -4 }}
              transition={{ duration: 0.12 }}
              style={{ left: pos.left, top: pos.top, y: '-50%' }}
              className="glass-strong pointer-events-none fixed z-[95] max-w-[260px] truncate whitespace-nowrap rounded-xl px-3 py-1.5 text-[13px] font-semibold"
            >
              {label}
            </motion.span>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}

export default function GlassSidebar() {
  const { sidebarOpen: open, set, theme } = useSettings();
  const { current, volume, muted, setVolume, setMuted, playList } = usePlayer();
  const lib = useLibrary();
  const { me, isCloud } = useAuth();
  const social = useSocial();
  const navigate = useNavigate();
  const railRef = useRef(null);
  const [glowY, setGlowY] = useState(null);
  const [volOpen, setVolOpen] = useState(false);

  const VolIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  const item = 'flex h-11 items-center gap-3 rounded-2xl transition';
  const w = open ? 248 : 76;

  return (
    <motion.aside
      ref={railRef}
      animate={{ width: w }}
      transition={{ type: 'spring', stiffness: 380, damping: 34 }}
      onMouseMove={(e) => setGlowY(e.clientY - railRef.current.getBoundingClientRect().top)}
      onMouseLeave={() => setGlowY(null)}
      className="glass relative z-40 my-3 ml-3 hidden shrink-0 flex-col rounded-[30px] py-4 md:flex"
      style={{ height: 'calc(100dvh - 24px)' }}
      aria-label="Navigation principale"
    >
      {/* halo vert qui suit le pointeur (comme sur la maquette) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[30px]">
        <div
          className="absolute -left-10 h-56 w-[calc(100%+80px)] rounded-full transition-opacity duration-300"
          style={{
            top: (glowY ?? 0) - 112,
            opacity: glowY == null ? 0 : 0.55,
            background: 'radial-gradient(closest-side, color-mix(in srgb, var(--accent) 45%, transparent), transparent)',
            filter: 'blur(18px)',
          }}
        />
      </div>

      {/* Logo + bouton déplier */}
      <div className={cx('relative mb-4 flex items-center px-[14px]', open ? 'gap-3' : 'justify-center')}>
        <button onClick={() => navigate('/')} aria-label="Accueil" data-cursor="Accueil" className="brand-logo grid h-12 w-12 shrink-0 place-items-center rounded-full bg-accent text-accent-ink shadow-[0_0_28px_-4px_var(--accent)]">
          <AudioLines className="h-6 w-6" strokeWidth={2.4} />
        </button>
        {open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-w-0">
            <div className="brand text-[15px] leading-none">E-GE Vinyl</div>
            <div className="mt-1 text-[11px] text-ink-3">platine numérique</div>
          </motion.div>
        )}
        <button
          onClick={() => set({ sidebarOpen: !open })}
          aria-label={open ? 'Replier le menu' : 'Déplier le menu'}
          className="absolute -right-4 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-[var(--ink)] text-[var(--bg)] shadow-lg transition hover:scale-110"
        >
          {open ? <ChevronLeft className="h-4 w-4" strokeWidth={2.6} /> : <ChevronRight className="h-4 w-4" strokeWidth={2.6} />}
        </button>
      </div>

      <div className="scroll-area no-scrollbar flex flex-1 flex-col overflow-y-auto overflow-x-visible px-[14px]">
        {/* Recherche */}
        <RailItem open={open} label="Rechercher">
          <button onClick={() => navigate('/search')} className={cx(item, 'glass-soft w-full', open ? 'px-3.5' : 'justify-center')}>
            <Search className="h-[18px] w-[18px] shrink-0" />
            {open && <span className="text-sm text-ink-3">Rechercher…</span>}
            {open && <kbd className="ml-auto rounded-md border border-[var(--line)] px-1.5 text-[10px] text-ink-3">/</kbd>}
          </button>
        </RailItem>

        <div className="mx-auto my-4 h-px w-8 bg-[var(--line)]" />

        {/* Navigation */}
        <nav className="flex flex-col gap-1">
          {NAV.map((n) => (
            <RailItem key={n.to} open={open} label={n.label} badge={n.to === '/friends' ? social.incoming.length : n.to === '/messages' ? social.unread : 0}>
              <NavLink
                to={n.to}
                end={n.end}
                className={({ isActive }) => cx(item, 'relative', open ? 'px-3.5' : 'justify-center', isActive ? 'bg-[var(--chip)] text-ink' : 'text-ink-2 hover:text-ink')}
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="rail-active"
                        className="absolute -left-[14px] top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-accent shadow-[0_0_14px_var(--accent)]"
                      />
                    )}
                    <n.icon className="h-[19px] w-[19px] shrink-0" strokeWidth={isActive ? 2.4 : 2} />
                    {open && <span className="text-sm font-medium">{n.label}</span>}
                  </>
                )}
              </NavLink>
            </RailItem>
          ))}
        </nav>

        <div className="mx-auto my-4 h-px w-8 bg-[var(--line)]" />

        {/* Mixes colorés */}
        {open && <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-ink-3">Mixes instantanés</div>}
        <div className="flex flex-col gap-2">
          {MIXES.map((m) => (
            <RailItem key={m.kind} open={open} label={m.label}>
              <button onClick={() => startMix(m.kind, playList, lib)} className={cx(item, 'w-full hover:bg-[var(--chip)]', open ? 'px-1.5' : 'justify-center')}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] text-white shadow-lg" style={{ background: m.bg }}>
                  <m.icon className="h-[18px] w-[18px]" strokeWidth={2.4} />
                </span>
                {open && <span className="text-sm font-medium">{m.label}</span>}
              </button>
            </RailItem>
          ))}
        </div>

        {/* Playlists (déplié) */}
        {open && lib.playlists.length > 0 && (
          <>
            <div className="mb-2 mt-5 px-1 text-[11px] font-semibold uppercase tracking-wider text-ink-3">Tes playlists</div>
            <div className="flex flex-col">
              {lib.playlists.slice(0, 8).map((p) => (
                <NavLink key={p.id} to={`/playlist/${p.id}`} className={({ isActive }) => cx('truncate rounded-xl px-2 py-1.5 text-sm transition', isActive ? 'text-ink' : 'text-ink-2 hover:text-ink')}>
                  {p.name}
                </NavLink>
              ))}
            </div>
          </>
        )}

        <div className="flex-1" />

        {/* Mode nuit */}
        <RailItem open={open} label={theme === 'dark' ? 'Mode clair' : 'Mode nuit'}>
          <button onClick={() => set({ theme: theme === 'dark' ? 'light' : 'dark' })} className={cx(item, 'mt-4 w-full text-ink-2 hover:text-ink', open ? 'px-3.5' : 'justify-center')}>
            {theme === 'dark' ? <Moon className="h-[19px] w-[19px]" /> : <Sun className="h-[19px] w-[19px]" />}
            {open && <span className="text-sm font-medium">{theme === 'dark' ? 'Mode nuit' : 'Mode clair'}</span>}
          </button>
        </RailItem>
      </div>

      <div className="mx-auto my-3 h-px w-8 bg-[var(--line)]" />

      {/* Lecteur compact */}
      <div className={cx('flex flex-col gap-2 px-[14px]', open && 'px-3')}>
        <RailItem open={open} label={current ? `${current.title} — ${current.artist}` : 'Platine'}>
          <button onClick={() => navigate('/now')} className={cx('flex w-full items-center gap-3 rounded-2xl p-1 transition hover:bg-[var(--chip)]', !open && 'justify-center')}>
            <MiniDisc size={48} />
            {open && (
              <div className="min-w-0 text-left">
                <div className="truncate text-sm font-semibold">{current?.title || 'Rien en cours'}</div>
                <div className="truncate text-xs text-ink-2">{current?.artist || 'Pose un disque'}</div>
              </div>
            )}
          </button>
        </RailItem>

        <div className={cx('relative flex items-center', open ? 'justify-between' : 'flex-col gap-2')}>
          <RailItem open={open} label="Volume">
            <button
              onClick={() => (open ? setMuted(!muted) : setVolOpen((v) => !v))}
              aria-label="Volume"
              className="grid h-10 w-10 place-items-center rounded-full text-ink-2 transition hover:bg-[var(--chip)] hover:text-ink"
            >
              <VolIcon className="h-[18px] w-[18px]" />
            </button>
          </RailItem>
          {open && (
            <input
              type="range"
              className="slider mx-1 flex-1"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              style={{ '--p': `${(muted ? 0 : volume) * 100}%` }}
              onChange={(e) => setVolume(+e.target.value)}
              aria-label="Volume"
            />
          )}
          {open && me && (
            <button onClick={() => navigate('/me')} aria-label="Mon profil">
              <Avatar value={me.avatar} name={me.name} size={34} />
            </button>
          )}
          <AnimatePresence>
            {volOpen && !open && (
              <motion.div
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                className="glass-strong absolute bottom-0 left-[calc(100%+18px)] flex h-10 items-center gap-2 rounded-full px-3"
                onMouseLeave={() => setVolOpen(false)}
              >
                <input
                  type="range"
                  className="slider w-32"
                  min={0}
                  max={1}
                  step={0.01}
                  value={muted ? 0 : volume}
                  style={{ '--p': `${(muted ? 0 : volume) * 100}%` }}
                  onChange={(e) => setVolume(+e.target.value)}
                  aria-label="Volume"
                />
                <span className="w-8 text-right text-xs text-ink-2 tabular">{Math.round((muted ? 0 : volume) * 100)}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.aside>
  );
}
