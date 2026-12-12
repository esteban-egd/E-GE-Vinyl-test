import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import toast from 'react-hot-toast';
import { ArrowRight, AudioLines, Disc3, Eye, EyeOff, Headphones, Lock, Mail, Mic2, Sparkles, User, Users, WifiOff } from 'lucide-react';
import { music } from '../lib/api';
import { cx } from '../components/ui/primitives';
import { useAuth } from '../state/auth';

const SB_URL = import.meta.env.VITE_SUPABASE_URL;
const SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Le serveur de comptes répond-il ? (null = en cours, true / false)
function useCloudStatus(hasCloud) {
  const [ok, setOk] = useState(hasCloud ? null : false);
  useEffect(() => {
    if (!hasCloud) return;
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), 6000);
    fetch(`${SB_URL}/auth/v1/health`, { headers: { apikey: SB_KEY }, signal: ac.signal })
      .then((r) => setOk(r.status < 500))
      .catch(() => setOk(false))
      .finally(() => clearTimeout(t));
    return () => ac.abort();
  }, [hasCloud]);
  return ok;
}

// Mur de pochettes qui défile lentement en fond
function CoverWall() {
  const [covers, setCovers] = useState([]);
  useEffect(() => {
    music
      .charts()
      .then((c) => setCovers([...(c.albums || []), ...(c.tracks || [])].map((x) => x.cover).filter(Boolean)))
      .catch(() => {});
  }, []);
  if (!covers.length) return null;
  const cols = [0, 1, 2, 3, 4, 5];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div className="absolute -inset-x-10 -inset-y-20 flex rotate-[-8deg] gap-4 opacity-[.28]">
        {cols.map((c) => {
          const list = Array.from({ length: 8 }, (_, i) => covers[(c * 5 + i * 3) % covers.length]);
          return (
            <div key={c} className="flex min-w-[180px] flex-1 flex-col gap-4" style={{ animation: `wall-${c % 2 ? 'up' : 'down'} ${70 + c * 9}s linear infinite` }}>
              {[...list, ...list].map((src, i) => (
                <img key={i} src={src} alt="" loading="lazy" className="aspect-square w-full rounded-2xl object-cover" />
              ))}
            </div>
          );
        })}
      </div>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_40%,transparent,var(--bg)_70%)]" />
      <div className="absolute inset-0 bg-gradient-to-r from-[var(--bg)] via-[color-mix(in_srgb,var(--bg)_70%,transparent)] to-[color-mix(in_srgb,var(--bg)_35%,transparent)]" />
    </div>
  );
}

function Input({ icon: Icon, right, ...rest }) {
  return (
    <label className="group relative block">
      <Icon className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-3 transition group-focus-within:text-accent" />
      <input
        className="h-[52px] w-full rounded-2xl border border-[var(--line)] bg-[var(--chip)] pl-11 pr-12 text-[15px] text-ink outline-none transition placeholder:text-ink-3 focus:border-accent/70 focus:bg-transparent focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_18%,transparent)]"
        {...rest}
      />
      {right && <span className="absolute right-2 top-1/2 -translate-y-1/2">{right}</span>}
    </label>
  );
}

const FEATURES = [
  { icon: Disc3, text: 'Platine animée, bras manipulable' },
  { icon: Mic2, text: 'Paroles synchronisées' },
  { icon: Sparkles, text: 'Mixes et radios d’artistes' },
  { icon: Users, text: 'Amis et partage de sons' },
];

export default function Welcome() {
  const { hasCloud, signIn, signUp, startLocal, resetPassword } = useAuth();
  const cloud = useCloudStatus(hasCloud);
  const [mode, setMode] = useState('signin'); // signin | signup | reset
  const [form, setForm] = useState({ email: '', password: '', name: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const up = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const explain = (err) => {
    const m = err?.message || '';
    if (m === 'Invalid login credentials') return 'E-mail ou mot de passe incorrect.';
    if (/confirm/i.test(m)) return 'Confirme d’abord ton adresse e-mail (regarde tes mails).';
    if (/already registered/i.test(m)) return 'Un compte existe déjà avec cet e-mail : connecte-toi.';
    if (/fetch|network/i.test(m)) return 'Serveur de comptes injoignable. Le projet Supabase est en pause ou supprimé : vérifie-le sur supabase.com.';
    return m;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!hasCloud) return toast.error('Comptes indisponibles : Supabase n’est pas configuré (fichier .env).');
    setBusy(true);
    try {
      if (mode === 'signin') await signIn(form.email.trim(), form.password);
      else if (mode === 'reset') {
        await resetPassword(form.email.trim());
        toast.success('E-mail envoyé ! Suis le lien pour choisir un nouveau mot de passe.', { duration: 6000 });
        setMode('signin');
      } else {
        const { needsConfirm } = await signUp(form.email.trim(), form.password, form.name.trim() || form.email.split('@')[0]);
        if (needsConfirm) toast.success('Compte créé ! Confirme ton e-mail puis connecte-toi.', { duration: 6000 });
      }
    } catch (err) {
      toast.error(explain(err), { duration: 6000 });
    } finally {
      setBusy(false);
    }
  };

  const title = { signin: 'Content de te revoir', signup: 'Crée ton compte', reset: 'Mot de passe oublié' }[mode];
  const sub = {
    signin: 'Retrouve tes favoris, tes playlists et tes amis.',
    signup: 'Gratuit. Tes sons, synchronisés sur tous tes appareils.',
    reset: 'On t’envoie un lien pour en choisir un nouveau.',
  }[mode];

  return (
    <div className="relative min-h-dvh overflow-y-auto overflow-x-hidden">
      <div className="ambient" />
      <CoverWall />

      {/* Vinyle géant qui tourne en fond */}
      <div className="pointer-events-none absolute -right-[18vmin] top-1/2 hidden aspect-square w-[78vmin] -translate-y-1/2 lg:block" aria-hidden>
        <div className="absolute inset-0 animate-[spin_9s_linear_infinite] rounded-full shadow-[0_40px_120px_-30px_rgb(0_0_0/.9)]" style={{ background: 'repeating-radial-gradient(circle, #121212 0 1.5px, #0a0a0a 1.5px 4px)' }}>
          <div className="absolute inset-[34%] rounded-full bg-accent" />
          <div className="absolute inset-[34%] rounded-full bg-[radial-gradient(circle,transparent_40%,rgb(0_0_0/.35))]" />
          <div className="absolute left-1/2 top-1/2 h-[2%] w-[2%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--bg)]" />
        </div>
        <div className="absolute inset-0 rounded-full bg-[conic-gradient(from_200deg,transparent,rgb(255_255_255/.08)_30deg,transparent_60deg,transparent_180deg,rgb(255_255_255/.05)_210deg,transparent_240deg)]" />
      </div>

      <div className="relative z-10 mx-auto grid min-h-dvh max-w-6xl items-center gap-10 px-5 py-10 lg:grid-cols-[1.05fr_440px] lg:gap-16">
        {/* Présentation */}
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}>
          <div className="mb-8 flex items-center gap-3">
            <span className="brand-logo grid h-12 w-12 place-items-center rounded-2xl bg-accent text-accent-ink shadow-[0_0_40px_-6px_var(--accent)]">
              <AudioLines className="h-6 w-6" strokeWidth={2.4} />
            </span>
            <span className="brand text-xl">E-GE Vinyl</span>
          </div>
          <h1 className="text-[44px] font-extrabold leading-[0.98] tracking-[-0.03em] text-balance md:text-7xl">
            Toute ta musique,
            <br />
            <span className="bg-gradient-to-r from-accent to-[color-mix(in_srgb,var(--accent)_45%,white)] bg-clip-text text-transparent">posée sur vinyle.</span>
          </h1>
          <p className="mt-6 max-w-md text-lg text-ink-2">Cherche n’importe quel titre, pose le diamant et laisse tourner.</p>
          <ul className="mt-8 hidden max-w-lg grid-cols-2 gap-2.5 sm:grid">
            {FEATURES.map(({ icon: I, text }, i) => (
              <motion.li
                key={text}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 + i * 0.07 }}
                className="glass-soft flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">
                  <I className="h-4 w-4" />
                </span>
                {text}
              </motion.li>
            ))}
          </ul>
        </motion.div>

        {/* Carte de connexion */}
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.1, ease: [0.2, 0.8, 0.2, 1] }}
          className="glass-strong relative w-full overflow-hidden rounded-[32px] p-6 shadow-[0_40px_100px_-30px_rgb(0_0_0/.8)] sm:p-8"
        >
          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-accent opacity-20 blur-3xl" />

          {mode !== 'reset' && (
            <div className="relative mb-7 grid grid-cols-2 rounded-2xl bg-[var(--chip)] p-1">
              {[
                ['signin', 'Connexion'],
                ['signup', 'Inscription'],
              ].map(([v, l]) => (
                <button key={v} type="button" onClick={() => setMode(v)} className={cx('relative h-10 rounded-xl text-sm font-semibold transition', mode === v ? 'text-ink' : 'text-ink-3 hover:text-ink-2')}>
                  {mode === v && <motion.span layoutId="auth-tab" className="absolute inset-0 rounded-xl bg-[var(--glass-strong)] shadow-md ring-1 ring-[var(--line)]" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                  <span className="relative">{l}</span>
                </button>
              ))}
            </div>
          )}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={mode} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.18 }} className="relative">
              <h2 className="text-2xl font-extrabold tracking-tight">{title}</h2>
              <p className="mt-1 text-sm text-ink-2">{sub}</p>
            </motion.div>
          </AnimatePresence>

          {cloud === false && (
            <div className="relative mt-5 flex gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs leading-relaxed text-amber-200">
              <WifiOff className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {hasCloud
                  ? 'Le serveur de comptes ne répond pas : le projet Supabase est en pause ou supprimé. Restaure-le sur supabase.com (ou mets une nouvelle URL dans .env). En attendant, tu peux écouter en invité.'
                  : 'Les comptes ne sont pas configurés : remplis VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans .env puis relance le serveur.'}
              </span>
            </div>
          )}

          <form onSubmit={submit} className="relative mt-6 space-y-3">
            {mode === 'signup' && <Input icon={User} placeholder="Prénom ou pseudo" value={form.name} onChange={up('name')} autoComplete="nickname" />}
            <Input icon={Mail} type="email" required placeholder="E-mail" value={form.email} onChange={up('email')} autoComplete="email" />
            {mode !== 'reset' && (
              <Input
                icon={Lock}
                type={show ? 'text' : 'password'}
                required
                minLength={6}
                placeholder="Mot de passe"
                value={form.password}
                onChange={up('password')}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                right={
                  <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Masquer' : 'Afficher'} className="grid h-9 w-9 place-items-center rounded-xl text-ink-3 hover:bg-[var(--chip)] hover:text-ink">
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />
            )}
            {mode === 'signin' && (
              <div className="flex justify-end">
                <button type="button" onClick={() => setMode('reset')} className="text-xs font-medium text-ink-3 hover:text-accent">
                  Mot de passe oublié ?
                </button>
              </div>
            )}
            <button
              type="submit"
              disabled={busy}
              className="group mt-2 flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-accent font-bold text-accent-ink shadow-[0_14px_40px_-12px_var(--accent)] transition hover:brightness-110 active:scale-[.99] disabled:opacity-60"
            >
              {busy ? (
                <Disc3 className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  {mode === 'signin' ? 'Se connecter' : mode === 'signup' ? 'Créer mon compte' : 'Envoyer le lien'}
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </>
              )}
            </button>
            {mode === 'reset' && (
              <button type="button" onClick={() => setMode('signin')} className="w-full py-1 text-sm font-medium text-ink-2 hover:text-ink">
                Retour à la connexion
              </button>
            )}
          </form>

          <div className="relative my-6 flex items-center gap-3 text-xs text-ink-3">
            <span className="h-px flex-1 bg-[var(--line)]" />
            ou
            <span className="h-px flex-1 bg-[var(--line)]" />
          </div>

          <button
            type="button"
            onClick={() => startLocal('Invité')}
            className="relative flex w-full items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--chip)] p-3 text-left transition hover:bg-[var(--chip-hover)]"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--chip-hover)]">
              <Headphones className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Écouter sans compte</span>
              <span className="block text-xs text-ink-3">Mode invité : pas de favoris, playlists ni amis</span>
            </span>
            <ArrowRight className="h-4 w-4 text-ink-3" />
          </button>
        </motion.div>
      </div>
    </div>
  );
}
