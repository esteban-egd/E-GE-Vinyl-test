import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useSpring } from 'motion/react';
import { usePlayer, usePlayerTime } from '../../state/player';
import { useSettings } from '../../state/settings';
import { fmtTime } from '../../lib/format';
import { cx } from '../ui/primitives';
import DeckControls from './DeckControls';
import { useFx } from '../ui/fx';

/*
  Géométrie (repère 0–100) :
  - plateau centré en C, disque de rayon R_REC, sillons de R_OUT (début) à R_IN (fin)
  - bras pivotant en P, longueur effective L (pivot → diamant)
  On calcule l'angle du bras par la loi des cosinus pour que le diamant soit
  EXACTEMENT sur le sillon correspondant à la progression : le bras suit un arc
  réaliste au lieu d'une rotation linéaire.
*/
const C = { x: 42, y: 50 };
const R_PLATTER = 38;
const R_REC = 36;
const R_OUT = 34.5;
const R_IN = 14.5;
const R_LABEL = 12;
const P = { x: 88, y: 15 };
const L = 50;
const D = Math.hypot(C.x - P.x, C.y - P.y);
const PC_ANGLE = (Math.atan2(C.y - P.y, C.x - P.x) * 180) / Math.PI; // direction pivot → centre
const REST_ANGLE = 90; // bras posé sur son repose-bras (vertical)
const deg = (r) => (r * 180) / Math.PI;
const rad = (d) => (d * Math.PI) / 180;

// rayon du sillon → angle écran du bras
function angleForRadius(r) {
  const cosA = (L * L + D * D - r * r) / (2 * L * D);
  return PC_ANGLE - deg(Math.acos(Math.min(1, Math.max(-1, cosA))));
}
// angle écran du bras → rayon du diamant
function radiusForAngle(a) {
  const tip = { x: P.x + L * Math.cos(rad(a)), y: P.y + L * Math.sin(rad(a)) };
  return Math.hypot(tip.x - C.x, tip.y - C.y);
}
const A_OUT = angleForRadius(R_OUT);
const A_IN = angleForRadius(R_IN);
const radiusAt = (p) => R_OUT - (R_OUT - R_IN) * Math.min(1, Math.max(0, p));

// petit crépitement de pose du diamant (synthétisé, pas de fichier)
let actx;
function crackle(gainValue) {
  if (gainValue <= 0) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const len = actx.sampleRate * 0.35;
    const buf = actx.createBuffer(1, len, actx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.exp(-i / (len * 0.18));
      d[i] = (Math.random() < 0.02 ? (Math.random() * 2 - 1) : (Math.random() * 2 - 1) * 0.08) * env;
    }
    const src = actx.createBufferSource();
    const g = actx.createGain();
    const f = actx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 900;
    g.gain.value = gainValue;
    src.buffer = buf;
    src.connect(f).connect(g).connect(actx.destination);
    src.start();
  } catch {}
}

// Matières du socle
const PLINTHS = {
  glass: { className: 'glass', style: {}, edge: 'linear-gradient(180deg, #2a2d31, #121315)' },
  walnut: {
    className: '',
    style: {
      background:
        'repeating-linear-gradient(92deg, rgb(0 0 0 / .10) 0 2px, transparent 2px 9px, rgb(255 255 255 / .04) 9px 10px, transparent 10px 17px), linear-gradient(160deg, #7a4a2a, #4a2a16 55%, #36200f)',
      boxShadow: 'inset 0 1px 0 rgb(255 255 255 / .12), 0 30px 60px -25px rgb(0 0 0 / .8)',
    },
    edge: 'linear-gradient(180deg, #4a2a16, #2a170a)',
  },
  alu: {
    className: '',
    style: {
      background:
        'repeating-linear-gradient(90deg, rgb(255 255 255 / .07) 0 1px, transparent 1px 3px), linear-gradient(150deg, #d8dbde, #a9adb2 50%, #8f9398)',
      boxShadow: 'inset 0 1px 0 rgb(255 255 255 / .6), 0 30px 60px -25px rgb(0 0 0 / .7)',
    },
    edge: 'linear-gradient(180deg, #8d9196, #5b5f64)',
  },
  carbon: {
    className: '',
    style: {
      background:
        'repeating-linear-gradient(45deg, #151617 0 4px, #1c1d1f 4px 8px), repeating-linear-gradient(-45deg, rgb(255 255 255 / .03) 0 4px, transparent 4px 8px)',
      backgroundBlendMode: 'overlay',
      boxShadow: 'inset 0 1px 0 rgb(255 255 255 / .08), 0 30px 60px -25px rgb(0 0 0 / .8)',
    },
    edge: 'linear-gradient(180deg, #1c1d1f, #0b0b0c)',
  },
};

// tube en S (au repos le bras pointe vers le bas) et coquille de la cellule
const TUBE_D = `M ${P.x} ${P.y + 2.5} C ${P.x + 2.6} ${P.y + 16} ${P.x - 2.8} ${P.y + 28} ${P.x - 1.6} ${P.y + L - 10} S ${P.x - 1.4} ${P.y + L - 7.8} ${P.x - 1.1} ${P.y + L - 7.6}`;
const HEAD_D = `M ${P.x - 1.6} ${P.y + L - 7.2} L ${P.x + 1.6} ${P.y + L - 7.2} L ${P.x + 2.3} ${P.y + L - 0.6} L ${P.x - 2.3} ${P.y + L - 0.6} Z`;
const TILT = 16; // inclinaison du plateau (degrés) : l'avant paraît relevé
const pct = (v) => `${v}%`;
const box = (cx, cy, r) => ({ left: pct(cx - r), top: pct(cy - r), width: pct(r * 2), height: pct(r * 2) });

// bare : juste le disque et le bras, sans socle ni commandes (vue téléphone)
export default function Turntable({ color = [34, 229, 132], className = '', bare = false }) {
  const { current, isPlaying, isLoading, cueing, registerNeedle, toggle, seek, pause, resume, volume, muted } = usePlayer();
  const { time, duration } = usePlayerTime();
  const { rpm, vinylStyle, plinth = 'glass', set, needleSound } = useSettings();

  const rootRef = useRef(null);
  const tilt = bare ? 0 : TILT;
  const wrapRef = useRef(null);
  // reflet qui suit la souris sur le socle (variables CSS, sans re-rendu)
  const fx = useFx();
  const onGlare = (e) => {
    const el = wrapRef.current;
    if (!fx || !el) return;
    const rc = el.getBoundingClientRect();
    el.style.setProperty('--gx', `${((e.clientX - rc.left) / rc.width) * 100}%`);
    el.style.setProperty('--gy', `${((e.clientY - rc.top) / rc.height) * 100}%`);
    el.style.setProperty('--go', '1');
  };
  const offGlare = () => wrapRef.current?.style.setProperty('--go', '0');
  const [persp, setPersp] = useState(0);
  useEffect(() => {
    const el = wrapRef.current;
    const ro = new ResizeObserver(() => setPersp(Math.round(el.offsetWidth * 2.6)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
    const [drag, setDrag] = useState(null);
  const [swapping, setSwapping] = useState(false);

  // ---------- changement de disque ----------
  const prevId = useRef(current?.id);
  useEffect(() => {
    if (prevId.current && current?.id && prevId.current !== current.id) {
      setSwapping(true);
      const t = setTimeout(() => setSwapping(false), 950);
      prevId.current = current.id;
      return () => clearTimeout(t);
    }
    prevId.current = current?.id;
  }, [current?.id]);

  // ---------- platine automatique : un seul bouton ON/OFF ----------
  // ON : le plateau se lance et le bras se pose tout seul ; OFF : le bras revient, le plateau freine.
  // « on » dès la demande de lecture : le plateau se lance, le bras part, et le son
  // n'est libéré par le lecteur qu'une fois le diamant posé (registerNeedle).
  const on = isPlaying || cueing;
  const motorOn = on;
  const armDown = on;

  const progress = duration > 0 ? time / duration : 0;
  const engaged = !!current && !swapping && (armDown || isLoading); // à l'arrêt, le bras retourne sur son support

  // ---------- angle du bras ----------
  const target = drag ? angleForRadius(radiusAt(drag.progress)) : engaged ? angleForRadius(radiusAt(progress)) : REST_ANGLE;
  const angle = useSpring(REST_ANGLE, { stiffness: drag ? 900 : 70, damping: drag ? 60 : 18, mass: 1.2 });
  useEffect(() => {
    angle.set(target);
  }, [target, angle]);

  // Bras levé tant qu'il ne joue pas ou qu'il se déplace
  const lift = useMotionValue(1);
  const [lowered, setLowered] = useState(false);
  useEffect(() => {
    const check = () => {
      const moving = Math.abs(angle.get() - target) > 0.6;
      const down = !drag && !swapping && armDown && !moving;
      setLowered((l) => (l === down ? l : down));
    };
    check();
    return angle.on('change', check);
  }, [angle, target, drag, armDown, swapping]);
  // départ du son en attente : libéré quand le diamant touche le sillon
  const pendingStart = useRef(null);
  const loweredRef = useRef(false);
  const landTimer = useRef(0);
  const fireStart = useCallback(() => {
    const go = pendingStart.current;
    pendingStart.current = null;
    go?.();
  }, []);
  useEffect(
    () =>
      registerNeedle((go) => {
        pendingStart.current = go;
        if (loweredRef.current) fireStart();
      }),
    [registerNeedle, fireStart]
  );
  useEffect(() => {
    loweredRef.current = lowered;
    clearTimeout(landTimer.current);
    animate(lift, lowered ? 0 : 1, { duration: lowered ? 0.45 : 0.3, ease: lowered ? [0.4, 0, 0.2, 1] : 'easeOut' });
    if (lowered) {
      if (needleSound) crackle((muted ? 0 : volume) * 0.05);
      // YouTube met ~0,4 s à sortir le son : on le libère pendant la descente pour qu'il arrive
      // pile quand le diamant touche le sillon
      landTimer.current = setTimeout(fireStart, 0);
    }
    return () => clearTimeout(landTimer.current);
  }, [lowered]); // eslint-disable-line

  const armRef = useRef(null);
  const shadowRef = useRef(null);
  const gripRef = useRef(null);
  useEffect(() => {
    const paint = () => {
      const rot = angle.get() - REST_ANGLE;
      const l = lift.get();
      const s = 1 + l * 0.014;
      armRef.current?.setAttribute('transform', `rotate(${rot} ${P.x} ${P.y}) translate(${P.x} ${P.y}) scale(${s}) translate(${-P.x} ${-P.y})`);
      gripRef.current?.setAttribute('transform', `rotate(${rot} ${P.x} ${P.y})`);
      // ombre séparée (le bras lui-même reste sans filtre, donc net)
      if (shadowRef.current) {
        shadowRef.current.setAttribute('transform', `translate(${0.35 + l * 1.3} ${0.6 + l * 2.2}) rotate(${rot} ${P.x} ${P.y})`);
        shadowRef.current.style.opacity = String(0.55 - l * 0.2);
      }
    };
    paint();
    const a = angle.on('change', paint);
    const b = lift.on('change', paint);
    return () => {
      a();
      b();
    };
  }, [angle, lift]);

  // ---------- rotation du plateau ----------
  // La rotation est confiée au compositeur (Web Animations API) : elle reste parfaitement fluide
  // même quand React re-rend la page. Seule la vitesse (playbackRate) est pilotée en JS pour
  // l'inertie. L'animation n'est jamais remise à zéro : le disque repart d'où il s'est arrêté.
  const anims = useRef(new Map()); // élément -> Animation
  const rate = useRef(0);
  const live = useRef({});
  // le plateau ne tourne que quand le son sort vraiment (pas pendant la mise en mémoire tampon)
  // le plateau tourne dès que le moteur est allumé ; si le diamant est posé, il attend que le son
  // reparte vraiment (mise en mémoire tampon) pour rester calé dessus
  // le plateau se lance dès la demande (avant que le bras se pose) ; en cours de morceau il
  // s'arrête si le son se met en mémoire tampon, pour rester calé dessus
  live.current = { spinning: on && !(isPlaying && isLoading) && !drag && !swapping, rpm };
  const REV_MS = 1800; // 33 ⅓ tours ≈ 1,8 s par tour

  const spinRef = useCallback((el) => {
    if (!el) return;
    const ref = anims.current.values().next().value;
    const a = el.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: REV_MS, iterations: Infinity });
    a.currentTime = ref ? ref.currentTime : 0;
    a.playbackRate = rate.current;
    anims.current.set(el, a);
    return () => {
      a.cancel();
      anims.current.delete(el);
    };
  }, []);

  useEffect(() => {
    let raf;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.12, (now - last) / 1000);
      last = now;
      const { spinning, rpm: r } = live.current;
      const target = spinning ? (r === 45 ? 1.35 : 1) : 0;
      // démarrage quasi instantané (~0,2 s, calé sur le son), freinage court (~0,4 s)
      const k = spinning ? 16 : 9;
      let v = rate.current + (target - rate.current) * (1 - Math.exp(-k * dt));
      if (Math.abs(target - v) < (target === 0 ? 0.03 : 0.002)) v = target;
      if (v !== rate.current) {
        rate.current = v;
        anims.current.forEach((a) => (a.playbackRate = v));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // ---------- manipulation du bras ----------
  // Le plateau est incliné en 3D : on projette le pointeur sur le plan incliné
  // (intersection rayon / plan) pour retrouver des coordonnées locales exactes.
  const localPoint = (e) => {
    const w = wrapRef.current;
    const rc = w.getBoundingClientRect();
    const W = rc.width;
    const H = rc.height;
    const d = parseFloat(getComputedStyle(w).perspective) * (W / w.offsetWidth) || 1e9;
    const t = (tilt * Math.PI) / 180;
    const sx = e.clientX - (rc.left + W / 2);
    const sy = e.clientY - (rc.top + H / 2);
    const yo = (d * (sy - H / 2)) / (d * Math.cos(t) + sy * Math.sin(t));
    const x = (sx * (d - yo * Math.sin(t))) / d;
    return { x: ((x + W / 2) / W) * 100, y: ((yo + H) / H) * 100 };
  };
  const progressFromPointer = (e) => {
    const p = localPoint(e);
    const a = Math.max(A_OUT - 14, Math.min(A_IN, deg(Math.atan2(p.y - P.y, p.x - P.x))));
    return Math.max(-0.3, Math.min(1, (R_OUT - radiusForAngle(a)) / (R_OUT - R_IN)));
  };
  const onArmDown = (e) => {
    if (!current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    if (isPlaying) pause();
    setDrag({ progress: progressFromPointer(e) });
  };
  const onArmMove = (e) => drag && setDrag({ progress: progressFromPointer(e) });
  const onArmUp = () => {
    if (!drag) return;
    const pr = drag.progress;
    setDrag(null);
    if (pr < -0.02) return; // reposé sur le repose-bras : à l'arrêt
    if (duration) seek(Math.max(0, Math.min(0.97, pr)) * duration);
    resume();
  };

  // ---------- rendu ----------
  const [r, g, b] = color;
  const vinylBg = {
    black: '#0c0c0d',
    smoke: 'rgba(18,18,20,.72)',
    color: `rgb(${Math.round(r * 0.55)} ${Math.round(g * 0.55)} ${Math.round(b * 0.55)})`,
    marble: `conic-gradient(from 40deg, rgb(${r} ${g} ${b} / .7), #111 18%, rgb(${r} ${g} ${b} / .35) 34%, #0c0c0d 52%, rgb(${r} ${g} ${b} / .6) 70%, #151515 86%, rgb(${r} ${g} ${b} / .7))`,
  }[vinylStyle];
  const P_ = PLINTHS[plinth] || PLINTHS.glass;
  const lightPlinth = plinth === 'alu';
  const dragTime = drag && duration ? Math.max(0, drag.progress) * duration : null;
  const labelIn = (R_LABEL / R_REC) * 50;
  const grooveMask = `radial-gradient(circle, transparent ${labelIn + 1.5}%, #000 ${labelIn + 2}%, #000 ${(R_OUT / R_REC) * 50}%, transparent ${(R_OUT / R_REC) * 50 + 0.4}%)`;

  return (
    <div ref={wrapRef} onPointerMove={onGlare} onPointerLeave={offGlare} className={cx('relative aspect-square w-full select-none touch-none', className)} style={{ perspective: persp ? `${persp}px` : undefined, containerType: 'inline-size' }}>
      {!bare && (
      <>
      {/* ombre au sol */}
      <div className="pointer-events-none absolute inset-x-[6%] -bottom-[5%] h-[10%] rounded-[50%] bg-black/55 blur-[3cqw]" />
      {/* pieds avant */}
      {['left-[9%]', 'right-[9%]'].map((pos) => (
        <div
          key={pos}
          className={cx('absolute bottom-[-4.9cqw] h-[2.6cqw] w-[13cqw] rounded-b-[1.4cqw] rounded-t-[0.4cqw]', pos)}
          style={{ background: 'linear-gradient(180deg, #2a2b2e, #0c0c0d)', boxShadow: '0 0.6cqw 1cqw rgb(0 0 0 / .6), inset 0 0.15cqw 0 rgb(255 255 255 / .08)' }}
        />
      ))}
      {/* tranche avant (épaisseur du socle) */}
      <div
        className="absolute inset-x-[0.6%] bottom-[-3.4cqw] h-[11cqw] rounded-b-[9cqw]"
        style={{ background: P_.edge, boxShadow: 'inset 0 -0.3cqw 0.6cqw rgb(0 0 0 / .5), inset 0 0.2cqw 0 rgb(255 255 255 / .06)' }}
      />
      </>
      )}
    <div ref={rootRef} className="absolute inset-0" style={{ transform: bare ? 'translateX(4%)' : `rotateX(${TILT}deg)`, transformOrigin: '50% 100%' }}>
      {!bare && (
      <>
      {/* Socle */}
      <div className={cx('absolute inset-0 rounded-[9%]', P_.className)} style={P_.style} />
      {fx && <div aria-hidden className="tt-glare pointer-events-none absolute inset-0 rounded-[9%]" />}
      <div
        className="pointer-events-none absolute inset-0 rounded-[9%]"
        style={{ background: 'linear-gradient(160deg, rgb(255 255 255 / .10), transparent 35%, transparent 70%, rgb(0 0 0 / .12))' }}
      />
      {/* biseau du bord */}
      <div
        className="pointer-events-none absolute inset-0 rounded-[9%]"
        style={{ boxShadow: 'inset 0 0.35cqw 0 rgb(255 255 255 / .12), inset 0.25cqw 0 0 rgb(255 255 255 / .04), inset 0 -0.5cqw 0.9cqw rgb(0 0 0 / .35), inset 0 0 0 0.2cqw rgb(0 0 0 / .25)' }}
      />
      {/* plaque supérieure usinée (filet en retrait) */}
      <div
        className="pointer-events-none absolute inset-[2.4%] rounded-[7.2%]"
        style={{
          boxShadow: `inset 0 0.15cqw 0.3cqw rgb(0 0 0 / ${lightPlinth ? 0.18 : 0.45}), 0 0.12cqw 0 rgb(255 255 255 / ${lightPlinth ? 0.5 : 0.06})`,
          background: lightPlinth
            ? 'radial-gradient(120% 80% at 30% 0%, rgb(255 255 255 / .25), transparent 60%)'
            : 'radial-gradient(120% 80% at 30% 0%, rgb(255 255 255 / .05), transparent 60%)',
        }}
      />
      {/* charnières du capot */}
      {[16, 64].map((x) => (
        <div
          key={x}
          className="pointer-events-none absolute top-[-0.6%] h-[2.4%] w-[9%] rounded-[0.5cqw]"
          style={{ left: `${x}%`, background: 'linear-gradient(180deg, #d9dbde, #7d8186 60%, #4a4d51)', boxShadow: '0 0.3cqw 0.6cqw rgb(0 0 0 / .45), inset 0 0.1cqw 0 rgb(255 255 255 / .6)' }}
        >
          <div className="absolute inset-x-[12%] top-1/2 h-[18%] -translate-y-1/2 rounded-full bg-black/30" />
        </div>
      ))}
      {/* cuvette du plateau */}
      <div
        className="pointer-events-none absolute rounded-full"
        style={{
          ...box(C.x, C.y, R_PLATTER + 1.4),
          background: lightPlinth ? 'rgb(0 0 0 / .12)' : 'rgb(0 0 0 / .35)',
          boxShadow: 'inset 0 0.5cqw 1cqw rgb(0 0 0 / .55), 0 0.15cqw 0 rgb(255 255 255 / .07)',
        }}
      />
      {/* gravure */}
      <div className={cx('absolute left-[5%] top-[4.2%] font-mono text-[2.1cqw] font-medium uppercase tracking-[.3em]', lightPlinth ? 'text-black/40' : 'text-white/30')}>
        E-GE · Vinyl
      </div>

      {/* Lampe stroboscopique */}
      <div className="absolute left-[4.6%] top-[10%] h-[5%] w-[5%]">
        <div className="absolute inset-0 rounded-full border border-white/10 bg-gradient-to-b from-[#3a3c40] to-[#161718] shadow-md" />
        <div
          className="absolute inset-[28%] rounded-full transition-all duration-700"
          style={{
            background: motorOn ? 'var(--accent)' : '#2a2b2d',
            boxShadow: motorOn ? '0 0 2.5cqw var(--accent), 0 0 6cqw color-mix(in srgb, var(--accent) 50%, transparent)' : 'none',
          }}
        />
      </div>

      </>
      )}
      {!bare && (
      <>
      {/* Plateau (alu + bord stroboscopique) */}
      <div
        className="absolute rounded-full"
        style={{
          ...box(C.x, C.y, R_PLATTER),
          background: 'radial-gradient(circle at 40% 35%, #3a3d41, #1b1c1e 62%, #0f1011)',
          boxShadow: `0 1.8cqw 4.5cqw rgb(0 0 0 / .6), inset 0 0 0 1px rgb(255 255 255 / .08), 0 0 ${motorOn ? '7cqw' : '0'} rgb(${r} ${g} ${b} / .28)`,
          transition: 'box-shadow 1.2s ease',
        }}
      />
      <div
        ref={spinRef}
        className="absolute rounded-full will-change-transform"
        style={{
          ...box(C.x, C.y, R_PLATTER),
          background: `repeating-conic-gradient(rgb(255 255 255 / ${motorOn ? 0.75 : 0.28}) 0 1.1deg, transparent 1.1deg 3.6deg)`,
          maskImage: 'radial-gradient(circle, transparent 95.2%, #000 95.6%, #000 98.6%, transparent 99%)',
          WebkitMaskImage: 'radial-gradient(circle, transparent 95.2%, #000 95.6%, #000 98.6%, transparent 99%)',
          filter: motorOn ? 'drop-shadow(0 0 0.6cqw var(--accent))' : 'none',
          transition: 'filter .8s ease',
        }}
      />

      </>
      )}
      {/* Disque : changement animé entre deux morceaux */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={current?.id || 'empty'}
          className="absolute"
          style={box(C.x, C.y, R_REC)}
          initial={{ x: '-70%', y: '-6%', opacity: 0, scale: 1.04 }}
          animate={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          exit={{ y: '-10%', x: '35%', opacity: 0, scale: 1.05 }}
          transition={{ duration: 0.42, ease: [0.25, 0.8, 0.25, 1] }}
        >
          <div className="absolute inset-0 rounded-full" style={{ boxShadow: '0 0.6cqw 1.8cqw rgb(0 0 0 / .65)', backdropFilter: vinylStyle === 'smoke' ? 'blur(6px)' : undefined }} />
          <div ref={spinRef} className="absolute inset-0 rounded-full will-change-transform [backface-visibility:hidden]" style={{ background: vinylBg }}>
            {/* sillons */}
            <div
              className="absolute inset-0 rounded-full"
              style={{ background: 'repeating-radial-gradient(circle at 50% 50%, rgb(255 255 255 / .045) 0 .35%, transparent .35% .9%)', maskImage: grooveMask, WebkitMaskImage: grooveMask }}
            />
            {[0.28, 0.52, 0.74].map((f) => (
              <div key={f} className="absolute rounded-full border border-white/[.06]" style={{ inset: `${50 - ((R_OUT - (R_OUT - R_IN) * f) / R_REC) * 50}%` }} />
            ))}
            {/* étiquette */}
            <div className="absolute overflow-hidden rounded-full" style={{ inset: `${50 - labelIn}%`, background: `rgb(${r} ${g} ${b})`, boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / .35)' }}>
              {current?.cover && <img src={current.cover} alt="" draggable={false} className="h-full w-full object-cover" />}
              <div className="absolute inset-0 rounded-full" style={{ background: 'radial-gradient(circle, transparent 50%, rgb(0 0 0 / .28))' }} />
            </div>
            <div className="absolute left-1/2 top-[3%] h-[1.2%] w-[1.2%] -translate-x-1/2 rounded-full bg-white/10" />
          </div>
          {/* reflets fixes */}
          <div
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{
              background: 'conic-gradient(from 210deg, transparent 0deg, rgb(255 255 255 / .10) 25deg, transparent 55deg, transparent 180deg, rgb(255 255 255 / .06) 205deg, transparent 235deg)',
              maskImage: `radial-gradient(circle, transparent ${labelIn}%, #000 ${labelIn + 1}%)`,
              WebkitMaskImage: `radial-gradient(circle, transparent ${labelIn}%, #000 ${labelIn + 1}%)`,
            }}
          />
        </motion.div>
      </AnimatePresence>

      {/* Axe */}
      <div className="absolute rounded-full" style={{ ...box(C.x, C.y, 1), background: 'radial-gradient(circle at 35% 35%, #f2f2f2, #8a8a8a 60%, #3a3a3a)', boxShadow: '0 1px 2px rgb(0 0 0 / .6)' }} />

      {bare && current && (
        <button
          type="button"
          onClick={toggle}
          aria-label={motorOn ? 'Pause' : 'Lecture'}
          data-cursor={motorOn ? 'Pause' : 'Play'}
          className="absolute rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent active:scale-[.985] transition-transform"
          style={box(C.x, C.y, R_REC)}
        />
      )}

      {/* Bras */}
      <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <linearGradient id="tt-tube" x1="0" x2="1">
            <stop offset="0" stopColor="#6f7378" />
            <stop offset=".38" stopColor="#ffffff" />
            <stop offset=".55" stopColor="#c9ccd0" />
            <stop offset="1" stopColor="#5a5e63" />
          </linearGradient>
          <radialGradient id="tt-base" cx=".38" cy=".32" r=".8">
            <stop offset="0" stopColor="#45484d" />
            <stop offset=".7" stopColor="#1d1e21" />
            <stop offset="1" stopColor="#111214" />
          </radialGradient>
          <linearGradient id="tt-chrome" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset=".4" stopColor="#a5a9ae" />
            <stop offset=".65" stopColor="#e6e8ea" />
            <stop offset="1" stopColor="#6a6e73" />
          </linearGradient>
          <linearGradient id="tt-weight" x1="0" x2="1">
            <stop offset="0" stopColor="#1b1c1f" />
            <stop offset=".3" stopColor="#6b6f75" />
            <stop offset=".5" stopColor="#9a9ea4" />
            <stop offset=".75" stopColor="#3d4044" />
            <stop offset="1" stopColor="#151618" />
          </linearGradient>
          <pattern id="tt-knurl" width="0.7" height="0.7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="0.35" height="0.7" fill="rgb(0 0 0 / .35)" />
          </pattern>
          <filter id="tt-arm-blur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation=".5" />
          </filter>
        </defs>

        {/* repose-bras (berceau + clip) */}
        <g>
          <rect x={P.x - 1.1} y={P.y + L - 6} width="2.2" height="6.5" rx=".6" fill="#1a1b1d" stroke="rgb(255 255 255 / .06)" strokeWidth=".25" />
          <path d={`M ${P.x - 2.4} ${P.y + L - 9.4} Q ${P.x - 2.4} ${P.y + L - 6.4} ${P.x} ${P.y + L - 6.4} Q ${P.x + 2.4} ${P.y + L - 6.4} ${P.x + 2.4} ${P.y + L - 9.4}`} fill="none" stroke="url(#tt-chrome)" strokeWidth=".9" strokeLinecap="round" />
          <rect x={P.x - 1.6} y={P.y + L - 7.2} width="3.2" height=".9" rx=".45" fill="#0d0d0e" />
        </g>

        {/* embase du bras : rosace brossée + anti-skating */}
        <circle cx={P.x} cy={P.y} r="8.2" fill="rgb(0 0 0 / .45)" transform="translate(.35 .6)" filter="url(#tt-arm-blur)" />
        <circle cx={P.x} cy={P.y} r="8" fill="url(#tt-base)" stroke="rgb(255 255 255 / .09)" strokeWidth=".35" />
        {Array.from({ length: 36 }, (_, i) => (
          <line
            key={i}
            x1={P.x + 5.6 * Math.cos((i * Math.PI) / 18)}
            y1={P.y + 5.6 * Math.sin((i * Math.PI) / 18)}
            x2={P.x + 7.4 * Math.cos((i * Math.PI) / 18)}
            y2={P.y + 7.4 * Math.sin((i * Math.PI) / 18)}
            stroke="rgb(255 255 255 / .05)"
            strokeWidth=".18"
          />
        ))}
        <circle cx={P.x} cy={P.y} r="5.2" fill="#141517" stroke="rgb(255 255 255 / .1)" strokeWidth=".3" />
        <circle cx={P.x} cy={P.y} r="4.3" fill="none" stroke="url(#tt-chrome)" strokeWidth=".55" />
        {/* molette anti-skating */}
        <g>
          <circle cx={P.x + 6.6} cy={P.y + 7.4} r="2" fill="#151618" stroke="rgb(255 255 255 / .1)" strokeWidth=".25" />
          <circle cx={P.x + 6.6} cy={P.y + 7.4} r="1.4" fill="url(#tt-chrome)" />
          <line x1={P.x + 6.6} y1={P.y + 7.4} x2={P.x + 6.6} y2={P.y + 6.2} stroke="var(--accent)" strokeWidth=".35" strokeLinecap="round" />
        </g>

        {/* ombre du bras (copie floutée, décalée selon la levée) */}
        <g ref={shadowRef} filter="url(#tt-arm-blur)" fill="#000" stroke="#000">
          <rect x={P.x - 3.3} y={P.y - 15} width="6.6" height="7.6" rx="1.2" stroke="none" />
          <path d={TUBE_D} strokeWidth="1.5" strokeLinecap="round" fill="none" />
          <circle cx={P.x} cy={P.y} r="3.2" stroke="none" />
          <path d={HEAD_D} stroke="none" transform={`rotate(22 ${P.x} ${P.y + L})`} />
        </g>

        {/* bras mobile */}
        <g ref={armRef}>
          {/* tige arrière + contrepoids moleté */}
          <rect x={P.x - 0.6} y={P.y - 8} width="1.2" height="6" fill="url(#tt-tube)" />
          <rect x={P.x - 3.3} y={P.y - 15} width="6.6" height="7.6" rx="1.2" fill="url(#tt-weight)" />
          <rect x={P.x - 3.3} y={P.y - 15} width="6.6" height="7.6" rx="1.2" fill="url(#tt-knurl)" opacity=".7" />
          <rect x={P.x - 3.3} y={P.y - 9.6} width="6.6" height="1.3" fill="url(#tt-chrome)" />
          <rect x={P.x - 3.3} y={P.y - 9.15} width="6.6" height=".35" fill="var(--accent)" opacity=".85" />
          <rect x={P.x - 2.6} y={P.y - 15.6} width="5.2" height=".9" rx=".4" fill="url(#tt-chrome)" />

          {/* tube en S + reflet */}
          <path d={TUBE_D} stroke="#2b2d30" strokeWidth="1.9" strokeLinecap="round" fill="none" />
          <path d={TUBE_D} stroke="url(#tt-tube)" strokeWidth="1.45" strokeLinecap="round" fill="none" />
          <path d={TUBE_D} stroke="rgb(255 255 255 / .75)" strokeWidth=".28" strokeLinecap="round" fill="none" transform="translate(-.32 0)" />

          {/* cardan */}
          <rect x={P.x - 3} y={P.y - 3} width="6" height="6" rx="1.6" fill="#1b1c1f" stroke="rgb(255 255 255 / .12)" strokeWidth=".3" />
          <circle cx={P.x} cy={P.y} r="2.5" fill="url(#tt-chrome)" stroke="#55595e" strokeWidth=".3" />
          <circle cx={P.x} cy={P.y} r="0.9" fill="#1d1e21" />
          <circle cx={P.x - 2.2} cy={P.y} r=".45" fill="url(#tt-chrome)" />
          <circle cx={P.x + 2.2} cy={P.y} r=".45" fill="url(#tt-chrome)" />

          {/* bague + coquille + cellule */}
          <g transform={`rotate(22 ${P.x} ${P.y + L})`}>
            <rect x={P.x - 1.05} y={P.y + L - 8.4} width="2.1" height="1.6" rx=".4" fill="url(#tt-chrome)" />
            <path d={HEAD_D} fill="#1c1d20" stroke="rgb(255 255 255 / .16)" strokeWidth=".25" />
            <path d={`M ${P.x + 2} ${P.y + L - 6.4} Q ${P.x + 3.6} ${P.y + L - 6.9} ${P.x + 4.6} ${P.y + L - 8.2}`} fill="none" stroke="url(#tt-chrome)" strokeWidth=".55" strokeLinecap="round" />
            <rect x={P.x - 1.55} y={P.y + L - 3.4} width="3.1" height="2.7" rx=".35" fill="#0f1011" stroke="rgb(255 255 255 / .12)" strokeWidth=".2" />
            <rect x={P.x - 1.55} y={P.y + L - 3.4} width="3.1" height=".7" rx=".3" fill="var(--accent)" />
            <circle cx={P.x - 0.9} cy={P.y + L - 5.3} r=".35" fill="url(#tt-chrome)" />
            <circle cx={P.x + 0.9} cy={P.y + L - 5.3} r=".35" fill="url(#tt-chrome)" />
            <path d={`M ${P.x - 0.35} ${P.y + L - 0.7} L ${P.x} ${P.y + L + 0.15} L ${P.x + 0.35} ${P.y + L - 0.7} Z`} fill="#cfd2d6" />
          </g>
        </g>
        <g ref={gripRef}>
          <rect
            x={P.x - 5}
            y={P.y + 8}
            width="10"
            height={L - 4}
            fill="transparent"
            data-cursor={current ? (drag ? 'Lâcher' : 'Glisser') : undefined}
            className={cx('pointer-events-auto', current ? (drag ? 'cursor-grabbing' : 'cursor-grab') : '')}
            onPointerDown={onArmDown}
            onPointerMove={onArmMove}
            onPointerUp={onArmUp}
            onPointerCancel={onArmUp}
          >
            <title>Attrape le bras pour te déplacer dans le morceau</title>
          </rect>
        </g>
      </svg>

      {dragTime !== null && (
        <div className="glass-strong pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full px-3 py-1 text-xs font-semibold tabular">
          {drag.progress < -0.02 ? 'Reposer le bras' : `${fmtTime(dragTime)} / ${fmtTime(duration)}`}
        </div>
      )}

      {!bare && (
      <>
      <DeckControls light={lightPlinth} />

      {/* Marche / arrêt : interrupteur à tige (bat-handle) */}
      <button
        onClick={toggle}
        disabled={!current}
        aria-pressed={motorOn}
        aria-label={motorOn ? 'Arrêter la platine' : 'Démarrer la platine'}
        data-cursor={motorOn ? 'Stop' : 'Start'}
        title={motorOn ? 'Arrêter' : 'Démarrer'}
        className="absolute bottom-[1.6%] left-[3.4%] h-[15cqw] w-[10cqw] rounded-[2cqw] outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
      >
        <svg viewBox="6 0 32 54" className="h-full w-full overflow-visible">
          <defs>
            <radialGradient id="tg-well" cx=".5" cy=".4" r=".6">
              <stop offset="0" stopColor="#060607" />
              <stop offset="1" stopColor="#1d1e21" />
            </radialGradient>
            <linearGradient id="tg-nut" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset=".45" stopColor="#9fa3a8" />
              <stop offset=".7" stopColor="#e3e5e8" />
              <stop offset="1" stopColor="#6d7176" />
            </linearGradient>
            <linearGradient id="tg-bat" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#6a6e73" />
              <stop offset=".35" stopColor="#ffffff" />
              <stop offset=".6" stopColor="#c3c6ca" />
              <stop offset="1" stopColor="#55595e" />
            </linearGradient>
            <radialGradient id="tg-tip" cx=".35" cy=".3" r=".75">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset=".45" stopColor="#cfd2d6" />
              <stop offset="1" stopColor="#5d6166" />
            </radialGradient>
          </defs>

          {/* gravures */}
          <text x="22" y="5.5" textAnchor="middle" fontSize="5" fontWeight="800" letterSpacing=".8" fontFamily="JetBrains Mono, monospace"
            fill={motorOn ? 'var(--accent)' : lightPlinth ? 'rgb(0 0 0 / .4)' : 'rgb(255 255 255 / .35)'}
            style={{ filter: motorOn ? 'drop-shadow(0 0 1.5px var(--accent))' : 'none', transition: 'fill .3s' }}>ON</text>
          <text x="22" y="53" textAnchor="middle" fontSize="5" fontWeight="800" letterSpacing=".8" fontFamily="JetBrains Mono, monospace"
            fill={!motorOn ? (lightPlinth ? 'rgb(0 0 0 / .6)' : 'rgb(255 255 255 / .6)') : lightPlinth ? 'rgb(0 0 0 / .3)' : 'rgb(255 255 255 / .25)'}>OFF</text>

          {/* rosace + écrou */}
          <circle cx="22" cy="28" r="12" fill="url(#tg-well)" stroke="rgb(255 255 255 / .08)" strokeWidth=".6" />
          <circle cx="22" cy="28" r="12" fill="none" stroke="rgb(0 0 0 / .6)" strokeWidth=".6" transform="translate(0 .6)" opacity=".5" />
          <polygon points="22,19.5 29.4,23.75 29.4,32.25 22,36.5 14.6,32.25 14.6,23.75" fill="url(#tg-nut)" stroke="rgb(0 0 0 / .35)" strokeWidth=".4" />
          <circle cx="22" cy="28" r="4.6" fill="#2a2c30" />
          <circle cx="22" cy="28" r="3.6" fill="url(#tg-nut)" />

          {/* ombre de la tige */}
          <ellipse
            cx="24.5"
            cy={motorOn ? 18 : 38}
            rx="2.6"
            ry="7.5"
            fill="rgb(0 0 0 / .45)"
            style={{ filter: 'blur(1.2px)', transition: 'cy .22s cubic-bezier(.5,1.6,.5,1)' }}
          />

          {/* tige : bascule haut/bas en passant « face à nous » */}
          <g
            style={{
              transformBox: 'view-box',
              transformOrigin: '22px 28px',
              transform: `scaleY(${motorOn ? 1 : -1})`,
              transition: 'transform .22s cubic-bezier(.5,1.6,.5,1)',
            }}
          >
            <path d="M20.6 28 L19.4 10.5 Q22 9.2 24.6 10.5 L23.4 28 Z" fill="url(#tg-bat)" stroke="rgb(0 0 0 / .25)" strokeWidth=".3" />
            <ellipse cx="22" cy="9.6" rx="4.4" ry="4" fill="url(#tg-tip)" stroke="rgb(0 0 0 / .3)" strokeWidth=".3" />
            <ellipse cx="20.6" cy="8.2" rx="1.4" ry=".9" fill="#fff" opacity=".85" />
          </g>
          <circle cx="22" cy="28" r="1.8" fill="#d9dce0" stroke="#5f6368" strokeWidth=".4" />
        </svg>
      </button>

      {/* Vitesse */}
      <div className="absolute bottom-[3.2%] right-[4%] flex h-[7.4%] gap-[1cqw]">
        {[33, 45].map((v) => (
          <button
            key={v}
            onClick={() => set({ rpm: v })}
            aria-pressed={rpm === v}
            aria-label={`${v} tours par minute`}
            data-cursor={`${v} tours`}
            className={cx(
              'w-[8cqw] rounded-[1.2cqw] border text-[2.2cqw] font-bold transition',
              rpm === v ? 'border-accent/60 bg-accent/20 text-accent' : 'border-black/20 bg-black/25 text-white/55 hover:text-white/80'
            )}
          >
            {v}
          </button>
        ))}
      </div>
      </>
      )}
    </div>
    </div>
  );
}
