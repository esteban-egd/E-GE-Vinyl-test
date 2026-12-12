import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Disc3, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { avatarSrc, gradientOf } from '../../lib/avatars';
import { Scramble } from './fx';

export const cx = (...a) => a.filter(Boolean).join(' ');

export function Cover({ src, alt = '', className = '', rounded = 'rounded-xl', children }) {
  const [ok, setOk] = useState(true);
  useEffect(() => {
    setOk(true);
  }, [src]);
  return (
    <div className={cx('relative shrink-0 overflow-hidden bg-[var(--chip)]', rounded, className)}>
      {src && ok ? (
        <img src={src} alt={alt} loading="lazy" draggable={false} onError={() => setOk(false)} className="h-full w-full object-cover" />
      ) : (
        <div className="grid h-full w-full place-items-center text-ink-3">
          <Disc3 className="h-1/3 w-1/3" strokeWidth={1.5} />
        </div>
      )}
      {children}
    </div>
  );
}

export function Avatar({ value, name = '', size = 40, className = '', ring = false }) {
  const src = avatarSrc(value);
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <div
      className={cx('relative shrink-0 overflow-hidden rounded-full', ring && 'ring-2 ring-accent ring-offset-2 ring-offset-[var(--bg)]', className)}
      style={{ width: size, height: size, background: src ? undefined : gradientOf(name) }}
    >
      {src ? (
        <img src={src} alt="" className="h-full w-full object-cover" draggable={false} />
      ) : (
        <span className="grid h-full w-full place-items-center font-semibold text-white" style={{ fontSize: size * 0.38 }}>
          {initials || '♪'}
        </span>
      )}
    </div>
  );
}

export function IconButton({ icon: Icon, label, onClick, active, className = '', size = 'md', filled, ...rest }) {
  const s = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const i = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-[18px] w-[18px]';
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cx(
        'grid shrink-0 place-items-center rounded-full transition active:scale-90 disabled:opacity-30',
        s,
        active ? 'text-accent' : 'text-ink-2 hover:text-ink hover:bg-[var(--chip)]',
        className
      )}
      {...rest}
    >
      <Icon className={i} strokeWidth={2} fill={filled ? 'currentColor' : 'none'} />
    </button>
  );
}

export function Button({ children, variant = 'primary', className = '', icon: Icon, ...rest }) {
  const v =
    variant === 'primary'
      ? 'bg-accent text-accent-ink hover:brightness-110 shadow-[0_8px_24px_-8px_var(--accent)]'
      : variant === 'ghost'
        ? 'text-ink-2 hover:text-ink hover:bg-[var(--chip)]'
        : variant === 'danger'
          ? 'bg-red-500/15 text-red-400 hover:bg-red-500/25'
          : 'chip text-ink';
  return (
    <button
      type="button"
      className={cx('inline-flex h-10 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition active:scale-[.97] disabled:opacity-40', v, className)}
      {...rest}
    >
      {Icon && <Icon className="h-4 w-4" strokeWidth={2.2} />}
      {children}
    </button>
  );
}

export function Section({ title, kicker, action, children, className = '' }) {
  return (
    <section className={cx('mb-12', className)}>
      {(title || action) && (
        <div className="mb-4 flex items-end justify-between gap-4 px-1">
          <div className="min-w-0">
            {kicker && <div className="mb-1 text-[11px] font-bold uppercase tracking-[.18em] text-accent">{typeof kicker === 'string' ? <Scramble text={kicker} /> : kicker}</div>}
            <h2 className="truncate text-[22px] font-extrabold tracking-tight">{title}</h2>
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

// Lien « Tout voir » des sections
export function SeeAll({ to, children = 'Tout voir' }) {
  return (
    <Link to={to} className="group inline-flex h-8 shrink-0 items-center gap-0.5 rounded-full pl-3 pr-2 text-[13px] font-semibold text-ink-2 transition hover:bg-[var(--chip)] hover:text-ink">
      {children}
      <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
    </Link>
  );
}

// En-tête de page : pastille d'icône, titre, sous-titre et actions
export function PageHeader({ icon: Icon, title, subtitle, actions, className = '' }) {
  return (
    <header className={cx('relative mb-8 flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="flex min-w-0 items-center gap-4">
        {Icon && (
          <div className="relative grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-accent-ink shadow-[0_12px_30px_-10px_var(--accent)] md:h-16 md:w-16" style={{ background: 'linear-gradient(140deg, var(--accent), color-mix(in srgb, var(--accent) 45%, #000))' }}>
            <Icon className="h-7 w-7" strokeWidth={2} />
            <span className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/25" />
          </div>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-3xl font-extrabold tracking-tight md:text-[40px] md:leading-[1.1]">{title}</h1>
          {subtitle && <p className="mt-0.5 truncate text-sm text-ink-2">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}

// Étagère horizontale, avec flèches de défilement sur grand écran
export function Shelf({ children }) {
  const ref = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const update = () => {
    const el = ref.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  };
  useEffect(() => {
    update();
    const el = ref.current;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const go = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' });
  const arrow = 'glass-strong absolute top-[38%] z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-ink shadow-xl transition hover:scale-105 md:grid';
  return (
    <div className="group/shelf relative">
      <div ref={ref} onScroll={update} className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 pt-1 md:-mx-1 md:px-1">
        {children}
      </div>
      {!edges.start && (
        <button aria-label="Précédent" onClick={() => go(-1)} className={cx(arrow, '-left-3 opacity-0 group-hover/shelf:opacity-100')}>
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}
      {!edges.end && (
        <button aria-label="Suivant" onClick={() => go(1)} className={cx(arrow, '-right-3 opacity-0 group-hover/shelf:opacity-100')}>
          <ChevronRight className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}

export function Empty({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      {Icon && (
        <div className="glass-soft mb-5 grid h-16 w-16 place-items-center rounded-2xl text-ink-2">
          <Icon className="h-7 w-7" strokeWidth={1.6} />
        </div>
      )}
      <h3 className="text-lg font-semibold">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-sm text-ink-2 text-balance">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Sheet({ open, onClose, title, children, wide = false }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center md:items-center">
          <motion.div className="absolute inset-0 bg-black/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-label={title}
            className={cx('glass-strong relative max-h-[85dvh] w-full overflow-hidden rounded-t-3xl pb-safe md:rounded-3xl', wide ? 'md:max-w-2xl' : 'md:max-w-md')}
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
          >
            <div className="flex items-center justify-between px-5 pb-2 pt-4">
              <h3 className="text-base font-semibold">{title}</h3>
              <IconButton icon={X} label="Fermer" size="sm" onClick={onClose} />
            </div>
            <div className="scroll-area max-h-[calc(85dvh-60px)] overflow-y-auto px-5 pb-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

// Menu contextuel positionné près du déclencheur
export function Menu({ anchor, onClose, items }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  useEffect(() => {
    if (!anchor) return;
    const r = anchor.getBoundingClientRect();
    const w = 240;
    const h = items.length * 40 + 12;
    const left = Math.min(window.innerWidth - w - 12, Math.max(12, r.right - w));
    const top = r.bottom + h + 8 > window.innerHeight ? Math.max(12, r.top - h - 6) : r.bottom + 6;
    setPos({ left, top });
    const close = (e) => !ref.current?.contains(e.target) && onClose();
    const esc = (e) => e.key === 'Escape' && onClose();
    setTimeout(() => window.addEventListener('pointerdown', close), 0);
    window.addEventListener('keydown', esc);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', esc);
      window.removeEventListener('resize', onClose);
    };
  }, [anchor, items.length, onClose]);
  if (!anchor || !pos) return null;
  return createPortal(
    <motion.div
      ref={ref}
      role="menu"
      className="glass-strong fixed z-[90] w-60 rounded-2xl p-1.5"
      style={pos}
      initial={{ opacity: 0, scale: 0.96, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.14 }}
    >
      {items.filter(Boolean).map((it, i) =>
        it === '-' ? (
          <div key={i} className="mx-2 my-1 h-px bg-[var(--line)]" />
        ) : (
          <button
            key={i}
            role="menuitem"
            onClick={() => {
              onClose();
              it.onClick();
            }}
            className={cx('flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-sm transition hover:bg-[var(--chip-hover)]', it.danger ? 'text-red-400' : 'text-ink')}
          >
            {it.icon && <it.icon className="h-4 w-4 text-ink-2" strokeWidth={2} />}
            <span className="truncate">{it.label}</span>
          </button>
        )
      )}
    </motion.div>,
    document.body
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx('relative h-7 w-12 shrink-0 rounded-full transition', checked ? 'bg-accent' : 'bg-[var(--chip-hover)]')}
    >
      <span className={cx('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-6' : 'left-1')} />
    </button>
  );
}

export function Segmented({ value, onChange, options }) {
  return (
    <div className="glass-soft inline-flex rounded-full p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx('h-8 rounded-full px-4 text-sm font-medium transition', value === o.value ? 'bg-[var(--ink)] text-[var(--bg)]' : 'text-ink-2 hover:text-ink')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, ...rest }) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-xs font-medium text-ink-2">{label}</span>}
      <input
        className="glass-soft h-11 w-full rounded-xl px-4 text-sm text-ink outline-none transition placeholder:text-ink-3 focus:border-accent"
        {...rest}
      />
    </label>
  );
}

export const Skel = ({ className = '' }) => <div className={cx('skeleton rounded-xl', className)} />;
