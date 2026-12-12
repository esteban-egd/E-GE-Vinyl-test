import { useCoverColor } from '../player/hooks';
import { Cover, cx } from './primitives';
import { Tilt } from './fx';

// En-tête de page détail (album, artiste, playlist, genre) : fond flou tiré de l'image,
// pochette avec un vinyle qui en dépasse (sauf artistes, en rond).
export default function Hero({ image, round = false, kicker, title, children, actions, fallback }) {
  const [r, g, b] = useCoverColor(image, false);
  return (
    <div className="relative isolate -mx-4 -mt-4 mb-8 overflow-hidden px-4 pb-7 pt-10 md:-mx-8 md:-mt-8 md:rounded-b-[40px] md:px-8 md:pt-16">
      {image && <img src={image} alt="" className="absolute inset-0 -z-10 h-full w-full scale-125 object-cover opacity-45 blur-3xl saturate-150" />}
      <div className="absolute inset-0 -z-10" style={{ background: `linear-gradient(180deg, rgb(${r} ${g} ${b} / .45), rgb(${r} ${g} ${b} / .1) 65%, var(--bg))` }} />
      <div className="relative flex flex-col items-center gap-7 md:flex-row md:items-end">
        <div className={cx('relative isolate shrink-0', !round && !fallback && 'md:mr-16')}>
          {!round && !fallback && (
            <div
              className="absolute inset-y-[4%] right-0 -z-10 hidden aspect-square translate-x-[38%] rounded-full shadow-2xl md:block"
              style={{ background: 'repeating-radial-gradient(circle, #19191b 0 1.4px, #0a0a0b 1.4px 3px)' }}
            >
              {image && <img src={image} alt="" className="absolute inset-[34%] h-[32%] w-[32%] rounded-full object-cover" />}
              <span className="absolute left-1/2 top-1/2 h-[2.5%] w-[2.5%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/60" />
              <span className="absolute inset-0 rounded-full" style={{ background: 'conic-gradient(from 200deg, transparent, rgb(255 255 255 / .1) 30deg, transparent 70deg)' }} />
            </div>
          )}
          {fallback || (
            <Tilt className={round ? 'rounded-full' : 'rounded-3xl'} max={7}>
              <Cover
                src={image}
                className={cx('h-52 w-52 shadow-[0_30px_60px_-20px_rgba(0,0,0,.8)] md:h-60 md:w-60', round && '!rounded-full ring-4 ring-white/10')}
                rounded={round ? 'rounded-full' : 'rounded-3xl'}
              />
            </Tilt>
          )}
        </div>
        <div className="min-w-0 text-center md:text-left">
          {kicker && (
            <div className="mb-3 inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[.18em] text-ink backdrop-blur-md">{kicker}</div>
          )}
          <h1 className="text-4xl font-extrabold leading-[1.02] tracking-tight text-balance md:text-6xl xl:text-7xl">{title}</h1>
          {children && <div className="mt-3 text-sm text-ink-2">{children}</div>}
        </div>
      </div>
      {actions && <div className="relative mt-7 flex flex-wrap items-center justify-center gap-3 md:justify-start">{actions}</div>}
    </div>
  );
}
