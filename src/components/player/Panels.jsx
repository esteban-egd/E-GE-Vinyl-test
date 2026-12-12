import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ListX, Mic2, X } from 'lucide-react';
import { usePlayer, usePlayerTime } from '../../state/player';
import { useLyrics } from './hooks';
import { Button, Cover, Empty, cx } from '../ui/primitives';
import { fmtTime } from '../../lib/format';

// ---------- Paroles ----------
// LRCLIB donne le temps de chaque ligne (parfois de chaque mot, format « enhanced »).
// Sans temps par mot, on les estime : la ligne est chantée sur une durée proportionnelle
// à sa longueur, et chaque mot prend une part selon son nombre de lettres.
function timeWords(lines) {
  return lines.map((l, i) => {
    const next = lines[i + 1]?.t ?? l.t + 6;
    const raw = l.text || '';
    // format enhanced : <mm:ss.xx>mot
    if (/<\d+:\d+(\.\d+)?>/.test(raw)) {
      const parts = [...raw.matchAll(/<(\d+):(\d+(?:\.\d+)?)>\s*([^<]*)/g)].map((m) => ({ s: +m[1] * 60 + +m[2], w: m[3].trim() }));
      const words = parts.filter((p) => p.w).map((p, k, arr) => ({ w: p.w, s: p.s, e: arr[k + 1]?.s ?? Math.min(next, p.s + 1) }));
      return { ...l, text: words.map((x) => x.w).join(' '), words };
    }
    const ws = raw.split(/\s+/).filter(Boolean);
    if (!ws.length) return { ...l, words: [] };
    const chars = ws.reduce((n, w) => n + w.length, 0);
    const sung = Math.max(0.6, Math.min(next - l.t - 0.15, chars * 0.075 + ws.length * 0.08 + 0.35));
    const weight = ws.map((w) => w.length + 2);
    const total = weight.reduce((x, y) => x + y, 0);
    let acc = l.t;
    const words = ws.map((w, k) => {
      const d = (weight[k] / total) * sung;
      const o = { w, s: acc, e: acc + d };
      acc += d;
      return o;
    });
    return { ...l, words };
  });
}

export function LyricsPanel() {
  const { current, seek, isPlaying } = usePlayer();
  const { time } = usePlayerTime();
  const { status, lines: rawLines, plain } = useLyrics(current);
  const lines = useMemo(() => timeWords(rawLines), [rawLines]);
  const boxRef = useRef(null);

  // horloge lissée : le temps du lecteur n'arrive que toutes les 250 ms, on interpole entre deux
  const clock = useRef({ t: 0, at: 0, playing: false });
  if (clock.current.t !== time || clock.current.playing !== isPlaying) {
    // à la pause, on fige l'horloge là où elle en était
    const t = !isPlaying && clock.current.playing && clock.current.t === time ? clock.current.t : time;
    clock.current = { t, at: performance.now(), playing: isPlaying };
  }
  const now = useCallback(() => {
    const c = clock.current;
    return c.playing ? c.t + Math.min(0.6, (performance.now() - c.at) / 1000) : c.t;
  }, []);

  const active = useMemo(() => {
    let i = -1;
    for (let k = 0; k < lines.length; k++) if (time + 0.25 >= lines[k].t) i = k;
    return i;
  }, [lines, time]);

  useEffect(() => {
    const el = boxRef.current?.querySelector(`[data-i="${active}"]`);
    // ne fait défiler que le panneau des paroles, jamais la page
    const box = el?.closest('.scroll-area');
    if (!el || !box) return;
    const er = el.getBoundingClientRect();
    const br = box.getBoundingClientRect();
    box.scrollTo({ top: box.scrollTop + er.top - br.top - box.clientHeight / 2 + er.height / 2, behavior: 'smooth' });
  }, [active]);

  if (!current) return null;
  if (status === 'loading')
    return (
      <div className="space-y-4 p-2">
        {[70, 50, 80, 60, 40].map((w, i) => (
          <div key={i} className="skeleton h-6 rounded-lg" style={{ width: `${w}%` }} />
        ))}
      </div>
    );
  if (status === 'instrumental') return <Empty icon={Mic2} title="Instrumental" text="Pas de paroles sur ce morceau, profite du son." />;
  if (status === 'none') return <Empty icon={Mic2} title="Paroles introuvables" text="LRCLIB n’a pas encore les paroles de ce titre." />;

  if (!lines.length)
    return <pre className="whitespace-pre-wrap px-2 font-sans text-lg font-semibold leading-relaxed text-ink-2">{plain}</pre>;

  return (
    <div ref={boxRef} className="lyrics space-y-4 px-3 py-[30%]">
      {lines.map((l, i) => {
        const dist = Math.abs(i - active);
        return (
          <button
            key={i}
            data-i={i}
            onClick={() => seek(l.t)}
            className={cx(
              'relative block w-full text-left text-2xl font-extrabold leading-snug tracking-tight transition-all duration-500 md:text-[30px]',
              i === active ? 'text-ink' : 'text-ink-3 hover:!opacity-100 hover:text-ink-2',
              !l.text && 'text-base'
            )}
            style={{
              transformOrigin: 'left center',
              transform: i === active ? 'scale(1)' : 'scale(.96)',
              opacity: i === active ? 1 : Math.max(0.28, 0.75 - dist * 0.12),
              filter: i === active || dist > 6 ? 'none' : `blur(${Math.min(2, dist * 0.35)}px)`,
            }}
          >
            {i === active && l.words.length ? <SungLine line={l} now={now} /> : l.text || '♪'}
          </button>
        );
      })}
    </div>
  );
}

// Ligne en cours : chaque mot se remplit pendant qu'il est chanté, et un halo
// lumineux glisse de mot en mot. Animé hors de React (requestAnimationFrame).
function SungLine({ line, now }) {
  const wrap = useRef(null);
  const halo = useRef(null);
  useEffect(() => {
    let raf;
    const spans = [...wrap.current.querySelectorAll('[data-w]')];
    const tick = () => {
      const t = now();
      let cur = -1;
      line.words.forEach((w, k) => {
        const p = Math.max(0, Math.min(1, (t - w.s) / Math.max(0.05, w.e - w.s)));
        const el = spans[k];
        el.style.setProperty('--p', p.toFixed(3));
        const on = t >= w.s && t < w.e + 0.08;
        if (on) cur = k;
        if (on !== el.hasAttribute('data-on')) el.toggleAttribute('data-on', on);
      });
      const h = halo.current;
      if (h) {
        const target = cur >= 0 ? spans[cur] : null;
        if (target) {
          h.style.transform = `translate(${target.offsetLeft + target.offsetWidth / 2}px, ${target.offsetTop + target.offsetHeight / 2}px) translate(-50%, -50%)`;
          h.style.width = `${target.offsetWidth + 70}px`;
        }
        h.style.opacity = target ? '1' : '0';
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [line, now]);
  return (
    <span ref={wrap} className="relative isolate inline">
      <span ref={halo} aria-hidden className="lyric-halo" />
      {line.words.map((w, k) => (
        <span key={k}>
          <span data-w={k} className="lyric-word">
            {w.w}
          </span>{' '}
        </span>
      ))}
    </span>
  );
}

export function QueuePanel() {
  const { queue, index, jumpTo, removeAt, clearQueue } = usePlayer();
  const cur = queue[index];
  const upcoming = queue.slice(index + 1);
  const played = queue.slice(0, Math.max(0, index));
  if (!cur) return <Empty icon={ListX} title="File vide" text="Lance un titre pour remplir la file." />;
  return (
    <div className="space-y-6 p-1">
      <div>
        <h4 className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-ink-3">En cours</h4>
        <QRow t={cur} active />
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between px-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-3">À suivre · {upcoming.length}</h4>
          {upcoming.length > 0 && (
            <Button variant="ghost" className="!h-7 !px-3 text-xs" onClick={clearQueue}>
              Vider
            </Button>
          )}
        </div>
        {upcoming.length ? (
          upcoming.map((t, k) => <QRow key={`${t.id}-${k}`} t={t} onPlay={() => jumpTo(index + 1 + k)} onRemove={() => removeAt(index + 1 + k)} />)
        ) : (
          <p className="px-2 text-sm text-ink-3">La lecture automatique enchaînera sur des titres proches.</p>
        )}
      </div>
      {played.length > 0 && (
        <div className="opacity-60">
          <h4 className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-ink-3">Déjà écoutés</h4>
          {played.map((t, k) => (
            <QRow key={`${t.id}-p${k}`} t={t} onPlay={() => jumpTo(k)} />
          ))}
        </div>
      )}
    </div>
  );
}

function QRow({ t, active, onPlay, onRemove }) {
  return (
    <div className={cx('group flex items-center gap-3 rounded-xl p-2 transition hover:bg-[var(--chip)]', active && 'bg-[var(--chip)]')}>
      <button onClick={onPlay} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <Cover src={t.coverSmall || t.cover} className="h-10 w-10" rounded="rounded-lg" />
        <div className="min-w-0">
          <div className={cx('truncate text-sm font-medium', active && 'text-accent')}>{t.title}</div>
          <div className="truncate text-xs text-ink-2">{t.artist}</div>
        </div>
      </button>
      {t.duration > 0 && <span className="text-xs text-ink-3 tabular">{fmtTime(t.duration)}</span>}
      {onRemove && (
        <button onClick={onRemove} aria-label="Retirer" className="grid h-8 w-8 place-items-center rounded-full text-ink-3 opacity-0 transition hover:text-ink group-hover:opacity-100 max-md:opacity-100">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function InfoPanel() {
  const { current } = usePlayer();
  if (!current) return null;
  return (
    <div className="space-y-3 p-1">
      {[
        ['Titre', current.title],
        ['Artiste', current.artistId ? <Link className="hover:underline" to={`/artist/${current.artistId}`}>{current.artist}</Link> : current.artist],
        ['Album', current.albumId ? <Link className="hover:underline" to={`/album/${current.albumId}`}>{current.album}</Link> : current.album || '—'],
        ['Durée', current.duration ? fmtTime(current.duration) : '—'],
        ['Source', current.videoId ? 'Flux YouTube Music' : 'Résolution en cours…'],
      ].map(([k, v]) => (
        <div key={k} className="glass-soft flex items-center justify-between gap-4 rounded-xl px-4 py-3 text-sm">
          <span className="text-ink-3">{k}</span>
          <span className="truncate text-right font-medium">{v}</span>
        </div>
      ))}
    </div>
  );
}
