import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform, useVelocity } from 'motion/react';
import { useSettings } from '../../state/settings';

// Petits effets interactifs, repris de l'accueil Studio Nara et du portfolio.
// Tous se coupent sur écran tactile, si l'utilisateur demande moins d'animations,
// ou via le réglage « Effets interactifs ».

const finePointer = () =>
  typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useFx() {
  const { fx } = useSettings();
  const [ok, setOk] = useState(false);
  useEffect(() => setOk(fx && finePointer()), [fx]);
  return ok;
}

/* Filtre SVG de réfraction utilisé par `.lg-refract` (Chromium ; ailleurs simple flou) */
export function LiquidFilter() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <filter id="liquid" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.006 0.012" numOctaves="2" seed="7" result="noise" />
        <feGaussianBlur in="noise" stdDeviation="2.5" result="soft" />
        <feDisplacementMap in="SourceGraphic" in2="soft" scale="46" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}

/* Curseur « lentille » : un point précis colle à la souris, une goutte de verre le suit avec
   un ressort vif et s'étire dans le sens du mouvement. Elle grossit sur ce qui se clique et
   affiche un libellé (attribut data-cursor, ex. « Écouter »). */
const TEXT_FIELD = 'textarea, select, [contenteditable], input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit])';
const CLICKABLE = 'a, button, [role="button"], [data-cursor], input, label, summary';
export function CursorLens() {
  const on = useFx();
  const [hover, setHover] = useState({ on: false, label: '' });
  const [down, setDown] = useState(false);
  const [text, setText] = useState(false);
  const last = useRef({ on: false, label: '', text: false });
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const sx = useSpring(x, { stiffness: 900, damping: 48, mass: 0.22 });
  const sy = useSpring(y, { stiffness: 900, damping: 48, mass: 0.22 });
  // étirement « goutte » selon la vitesse (coupé quand la lentille affiche un libellé)
  const vx = useVelocity(sx);
  const vy = useVelocity(sy);
  const calm = useMotionValue(1);
  const stretch = useTransform([vx, vy, calm], ([a, b, c]) => Math.min(Math.hypot(a, b) / 3800, 0.32) * c);
  const scaleX = useTransform(stretch, (k) => 1 + k);
  const scaleY = useTransform(stretch, (k) => 1 - k * 0.55);
  const rotate = useTransform([vx, vy], ([a, b]) => (Math.hypot(a, b) > 40 ? (Math.atan2(b, a) * 180) / Math.PI : 0));

  useEffect(() => {
    if (!on) return;
    document.documentElement.classList.add('has-lens');
    const move = (e) => {
      x.set(e.clientX);
      y.set(e.clientY);
      const t = e.target;
      const typing = !!t?.closest?.(TEXT_FIELD);
      const el = !typing && t?.closest?.(CLICKABLE);
      const label = (el && el.closest('[data-cursor]')?.getAttribute('data-cursor')) || '';
      const next = { on: !!el, label, text: typing };
      const l = last.current;
      if (l.on !== next.on || l.label !== next.label || l.text !== next.text) {
        last.current = next;
        setHover({ on: next.on, label });
        setText(typing);
        calm.set(next.on ? 0 : 1);
      }
    };
    const d = () => setDown(true);
    const u = () => setDown(false);
    const leave = () => (x.set(-100), y.set(-100));
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', d);
    window.addEventListener('pointerup', u);
    document.addEventListener('pointerleave', leave);
    return () => {
      document.documentElement.classList.remove('has-lens');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', d);
      window.removeEventListener('pointerup', u);
      document.removeEventListener('pointerleave', leave);
    };
  }, [on, x, y, calm]);

  if (!on) return null;
  const size = text ? 0 : hover.label ? 84 : hover.on ? 46 : 26;
  return (
    <>
      {/* point précis : suit la souris sans retard */}
      <motion.div aria-hidden className="pointer-events-none fixed left-0 top-0 z-[201]" style={{ x, y }}>
        <motion.div
          className="-translate-x-1/2 -translate-y-1/2 rounded-full bg-accent shadow-[0_0_10px_var(--accent)]"
          animate={{ width: text || hover.label ? 0 : 6, height: text || hover.label ? 0 : 6, scale: down ? 1.6 : 1 }}
          transition={{ type: 'spring', stiffness: 600, damping: 30 }}
        />
      </motion.div>
      {/* goutte de verre */}
      <motion.div aria-hidden className="pointer-events-none fixed left-0 top-0 z-[200]" style={{ x: sx, y: sy }}>
        <motion.div style={{ rotate, scaleX, scaleY }} className="-translate-x-1/2 -translate-y-1/2">
          <motion.div
            className="lg lg-refract grid place-items-center rounded-full"
            animate={{ width: size, height: size, scale: down ? 0.8 : 1, opacity: text ? 0 : 1 }}
            transition={{ type: 'spring', stiffness: 520, damping: 30, mass: 0.6 }}
          >
            {hover.label && (
              <motion.span key={hover.label} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} className="text-[10px] font-bold uppercase tracking-[0.14em] text-white [text-shadow:0_1px_6px_rgb(0_0_0/.85),0_0_2px_rgb(0_0_0/.9)]">
                {hover.label}
              </motion.span>
            )}
          </motion.div>
        </motion.div>
      </motion.div>
    </>
  );
}

/* Décalage doux vers la souris (parallaxe), en pixels. */
export function useParallax(strength = 24) {
  const on = useFx();
  const x = useSpring(0, { stiffness: 70, damping: 20 });
  const y = useSpring(0, { stiffness: 70, damping: 20 });
  useEffect(() => {
    if (!on) return;
    const move = (e) => {
      x.set((e.clientX / window.innerWidth - 0.5) * 2 * strength);
      y.set((e.clientY / window.innerHeight - 0.5) * 2 * strength);
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => (window.removeEventListener('pointermove', move), x.set(0), y.set(0));
  }, [on, strength, x, y]);
  return { x, y };
}

/* Petite gerbe de particules (ex. quand on aime un titre). Change `fire` pour la relancer. */
export function Burst({ fire, color = 'var(--accent)', count = 10 }) {
  const on = useFx();
  if (!on || !fire) return null;
  return (
    <span key={fire} aria-hidden className="pointer-events-none absolute left-1/2 top-1/2">
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2;
        const d = 22 + (i % 3) * 7;
        return (
          <motion.i
            key={i}
            className="absolute block h-1.5 w-1.5 rounded-full"
            style={{ background: color, left: -3, top: -3 }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: 0, scale: 0.4 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          />
        );
      })}
    </span>
  );
}

/* Halo qui suit la souris, teinté par la pochette en cours (aurore du portfolio). */
export function PointerHalo() {
  const on = useFx();
  const [seen, setSeen] = useState(false);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 60, damping: 20 });
  const sy = useSpring(y, { stiffness: 60, damping: 20 });
  useEffect(() => {
    if (!on) return;
    const move = (e) => {
      x.set(e.clientX);
      y.set(e.clientY);
      setSeen(true);
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [on, x, y]);
  if (!on) return null;
  return (
    <motion.div aria-hidden className="pointer-halo" style={{ x: sx, y: sy, opacity: seen ? 1 : 0 }}>
      <div className="-translate-x-1/2 -translate-y-1/2" />
    </motion.div>
  );
}

/* Relief 3D + reflet qui suit la souris (cartes, pochettes). */
export function Tilt({ children, className = '', max = 9 }) {
  const on = useFx();
  const ref = useRef(null);
  const rx = useSpring(0, { stiffness: 200, damping: 20 });
  const ry = useSpring(0, { stiffness: 200, damping: 20 });
  const [glare, setGlare] = useState({ x: 50, y: 50, o: 0 });
  if (!on) return <div className={className}>{children}</div>;
  const onMove = (e) => {
    const r = ref.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    ry.set((px - 0.5) * 2 * max);
    rx.set(-(py - 0.5) * 2 * max);
    setGlare({ x: px * 100, y: py * 100, o: 1 });
  };
  const onLeave = () => {
    rx.set(0);
    ry.set(0);
    setGlare((g) => ({ ...g, o: 0 }));
  };
  return (
    <div style={{ perspective: 900 }} className={className}>
      <motion.div ref={ref} onPointerMove={onMove} onPointerLeave={onLeave} style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }} className="relative h-full rounded-[inherit]">
        {children}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-30 mix-blend-overlay transition-opacity duration-500"
          style={{ opacity: glare.o, borderRadius: 'inherit', background: `radial-gradient(circle at ${glare.x}% ${glare.y}%, rgba(255,255,255,.55), transparent 45%)` }}
        />
      </motion.div>
    </div>
  );
}

/* Aimant : l'élément est attiré par la souris quand elle approche. */
export function Magnetic({ children, strength = 0.3, className = '' }) {
  const on = useFx();
  const ref = useRef(null);
  const x = useSpring(0, { stiffness: 260, damping: 18 });
  const y = useSpring(0, { stiffness: 260, damping: 18 });
  if (!on) return <div className={`inline-block ${className}`}>{children}</div>;
  const onMove = (e) => {
    const r = ref.current.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  };
  const reset = () => (x.set(0), y.set(0));
  return (
    <motion.div ref={ref} onPointerMove={onMove} onPointerLeave={reset} style={{ x, y }} className={`inline-block ${className}`}>
      {children}
    </motion.div>
  );
}

/* Texte qui se « décode » lettre par lettre à son apparition, et au survol. */
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&/<>♪';
export function Scramble({ text, className = '' }) {
  const on = useFx();
  const [out, setOut] = useState(text);
  const ref = useRef(null);
  const raf = useRef(0);
  const run = () => {
    if (!on) return;
    cancelAnimationFrame(raf.current);
    const start = performance.now();
    const dur = 650;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      const fixed = Math.floor(p * text.length);
      setOut(
        text
          .split('')
          .map((c, i) => (i < fixed || c === ' ' ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
          .join('')
      );
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => {
    setOut(text);
    const el = ref.current;
    if (!el || !on) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          run();
          io.disconnect();
        }
      },
      { threshold: 0.6 }
    );
    io.observe(el);
    return () => (io.disconnect(), cancelAnimationFrame(raf.current));
  }, [text, on]); // eslint-disable-line
  return (
    <span ref={ref} onPointerEnter={run} className={className} aria-label={text}>
      <span aria-hidden>{out}</span>
    </span>
  );
}

/* Machine à écrire (portfolio) : le texte s'écrit une fois, avec un curseur qui clignote. */
export function Typewriter({ text, speed = 28, delay = 250 }) {
  const on = useFx();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) return;
    setN(0);
    let i = 0;
    let iv;
    const t = setTimeout(() => {
      iv = setInterval(() => {
        i++;
        setN(i);
        if (i >= text.length) clearInterval(iv);
      }, speed);
    }, delay);
    return () => (clearTimeout(t), clearInterval(iv));
  }, [text, on, speed, delay]);
  if (!on) return text;
  return (
    <span aria-label={text}>
      <span aria-hidden>{text.slice(0, n)}</span>
      <span aria-hidden className={n >= text.length ? 'tw-caret done' : 'tw-caret'} />
    </span>
  );
}

/* Vinyle indicateur de défilement (portfolio) : l'anneau suit la page, le disque scratche
   quand on fait défiler, le bras avance ; clic = retour en haut. */
const SIZE = 44;
const STROKE = 2.5;
const RADIUS = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * RADIUS;
export function VinylScroll({ scroller, watch, className = '' }) {
  const [p, setP] = useState(0);
  const [can, setCan] = useState(false);
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let frame = 0;
    let idle;
    const measure = () => {
      frame = 0;
      const total = el.scrollHeight - el.clientHeight;
      setCan(total > 240);
      setP(total > 0 ? Math.min(1, Math.max(0, el.scrollTop / total)) : 0);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
      setMoving(true);
      clearTimeout(idle);
      idle = setTimeout(() => setMoving(false), 380);
    };
    measure();
    const ro = new ResizeObserver(() => !frame && (frame = requestAnimationFrame(measure)));
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      ro.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(idle);
    };
  }, [scroller, watch]);

  const pct = Math.round(p * 100);
  const done = pct >= 99;
  const show = can && p > 0.03;
  return (
    <button
      type="button"
      data-cursor="Haut"
      onClick={() => scroller.current?.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label={`${pct} % de la page — revenir en haut`}
      className={`vinyl-scroll ${show ? 'is-on' : ''} ${className}`}
      data-moving={moving}
      data-done={done}
    >
      <span className="vs-glow" />
      <svg className="vs-ring" width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden>
        <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} strokeWidth={STROKE} className="vs-track" />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          strokeWidth={STROKE}
          className="vs-arc"
          strokeDasharray={CIRC}
          strokeDashoffset={CIRC * (1 - p)}
        />
      </svg>
      <span className="vs-record" style={{ transform: `rotate(${p * 720}deg)` }}>
        <span />
      </span>
      <svg className="vs-arm" width={18} height={24} viewBox="0 0 18 24" style={{ transform: `rotate(${-15 + p * 18}deg)` }} aria-hidden>
        <circle cx="14" cy="4" r="3" fill="#444" />
        <circle cx="14" cy="4" r="1.5" fill="#888" />
        <path d="M 14 4 Q 14 14 6 18" fill="none" stroke="#ccc" strokeWidth="1.5" strokeLinecap="round" />
        <g transform="translate(4, 17) rotate(20)">
          <rect x="-2" y="0" width="4" height="6" rx="1" fill="#222" />
          <rect x="-2" y="4" width="4" height="1" fill="var(--accent)" />
        </g>
      </svg>
      <span className="vs-tip">{done ? 'Fin de page · ↑' : `${pct} % · ↑ Haut`}</span>
    </button>
  );
}
