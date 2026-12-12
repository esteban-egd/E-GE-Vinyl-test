import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowRight, Cloud, Headphones, Heart, ListMusic, Lock, LogOut, Mic2, Pencil, Settings, Sparkles, Users } from 'lucide-react';
import { useUI } from '../state/ui';
import { useAuth } from '../state/auth';
import { useLibrary } from '../state/library';
import { useSocial } from '../state/social';
import { PRESETS, gradientOf } from '../lib/avatars';
import { ACCENTS } from '../state/settings';
import { PlaylistCard, TrackList } from '../components/ui/media';
import { Avatar, Button, Cover, Field, IconButton, Section, Segmented, Sheet, Shelf, cx } from '../components/ui/primitives';

export default function Profile() {
  const { me, isCloud, signOut } = useAuth();
  const lib = useLibrary();
  const social = useSocial();
  const navigate = useNavigate();
  const ui = useUI();
  const [editing, setEditing] = useState(false);

  const banner = me.banner || gradientOf(me.name);
  const stats = [
    { label: 'Écoutes', value: lib.history.length, icon: Headphones },
    { label: 'Favoris', value: lib.likes.length, icon: Heart, to: '/library/likes' },
    { label: 'Playlists', value: lib.playlists.length, icon: ListMusic, to: '/library/playlists' },
    { label: isCloud ? 'Amis' : 'Artistes', value: isCloud ? social.friends.length : lib.artists.length, icon: isCloud ? Users : Mic2, to: isCloud ? '/friends' : '/library/artists' },
  ];

  return (
    <div>
      {/* Bannière + identité */}
      <div className="relative -mx-4 -mt-4 mb-20 md:-mx-8 md:-mt-8">
        <div className="relative h-44 overflow-hidden md:h-60 md:rounded-b-[40px]" style={{ background: banner }}>
          {/* vinyle décoratif dans la bannière */}
          <div
            className="absolute -right-16 top-1/2 aspect-square h-[150%] -translate-y-1/2 animate-[spin_18s_linear_infinite] rounded-full opacity-60 md:right-[6%]"
            style={{ background: 'repeating-radial-gradient(circle, rgb(0 0 0 / .55) 0 1.5px, rgb(0 0 0 / .35) 1.5px 3.5px)' }}
          >
            <span className="absolute inset-[34%] rounded-full" style={{ background: banner }} />
            <span className="absolute left-1/2 top-1/2 h-[3%] w-[3%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/70" />
          </div>
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/45" />
        </div>
        <div className="absolute right-4 top-[max(16px,env(safe-area-inset-top))] flex gap-2 md:right-8">
          <IconButton icon={Settings} label="Réglages" onClick={() => navigate('/settings')} className="glass !text-white" />
        </div>
        <div className="absolute -bottom-16 left-4 flex items-end gap-4 md:left-8">
          <div className="rounded-full bg-[var(--bg)] p-1.5 shadow-[0_20px_50px_-15px_rgb(0_0_0/.8)]">
            <div className="rounded-full p-[3px]" style={{ background: 'conic-gradient(from 140deg, var(--accent), transparent 45%, var(--accent))' }}>
              <div className="rounded-full bg-[var(--bg)] p-1">
                <Avatar value={me.avatar} name={me.name} size={116} />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">{me.name}</h1>
          <div className="mt-1 flex items-center gap-2 text-sm text-ink-2">
            @{me.username}
            <span className={cx('flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold', isCloud ? 'bg-accent/15 text-accent' : 'bg-[var(--chip)] text-ink-3')}>
              <Cloud className="h-3 w-3" />
              {isCloud ? 'Synchronisé' : 'Invité'}
            </span>
          </div>
          {me.bio && <p className="mt-3 max-w-xl text-[15px] text-ink-2">{me.bio}</p>}
        </div>
        <div className="flex gap-2">
          <Button variant="chip" icon={isCloud ? Pencil : Lock} onClick={() => (isCloud ? setEditing(true) : ui.membersOnly('profile'))}>
            Modifier
          </Button>
        </div>
      </div>

      {!isCloud && (
        <button
          onClick={() => signOut()}
          className="glass group relative mb-10 flex w-full items-center gap-4 overflow-hidden rounded-3xl p-5 text-left transition hover:-translate-y-0.5"
        >
          <div className="pointer-events-none absolute -left-10 -top-16 h-48 w-48 rounded-full bg-accent opacity-25 blur-3xl transition group-hover:opacity-40" />
          <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent text-accent-ink shadow-[0_0_30px_-6px_var(--accent)]">
            <Sparkles className="h-6 w-6" />
          </span>
          <span className="relative min-w-0 flex-1">
            <span className="block text-lg font-bold">Tu écoutes en invité</span>
            <span className="block text-sm text-ink-2">Crée un compte gratuit pour les favoris, les playlists, les amis et un profil à toi.</span>
          </span>
          <ArrowRight className="relative h-5 w-5 shrink-0 text-accent transition group-hover:translate-x-1" />
        </button>
      )}

      <div className="mb-10 grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => {
          const inner = (
            <>
              <s.icon className="h-5 w-5 text-accent" />
              <div className="mt-3 text-3xl font-extrabold tabular">{s.value}</div>
              <div className="text-sm text-ink-2">{s.label}</div>
            </>
          );
          return s.to ? (
            <Link key={s.label} to={s.to} className="glass rounded-3xl p-5 transition hover:bg-[var(--chip-hover)]">
              {inner}
            </Link>
          ) : (
            <div key={s.label} className="glass rounded-3xl p-5">
              {inner}
            </div>
          );
        })}
      </div>

      {lib.topArtists.length > 0 && (
        <Section title="Tes artistes les plus écoutés">
          <Shelf>
            {lib.topArtists.map((a, i) => (
              <Link key={a.name} to={a.id ? `/artist/${a.id}` : `/search?q=${encodeURIComponent(a.name)}`} className="w-32 shrink-0 snap-start text-center">
                <div className="relative">
                  <Cover src={a.cover} className="aspect-square w-full shadow-lg" rounded="rounded-full" />
                  <span className="absolute -left-1 -top-1 grid h-8 w-8 place-items-center rounded-full bg-accent text-sm font-extrabold text-accent-ink shadow">{i + 1}</span>
                </div>
                <div className="mt-2 truncate text-sm font-semibold">{a.name}</div>
                <div className="text-xs text-ink-3">{a.plays} écoute{a.plays > 1 ? 's' : ''}</div>
              </Link>
            ))}
          </Shelf>
        </Section>
      )}

      {lib.recent.length > 0 && (
        <Section title="Écoutés récemment" action={<Link to="/library/history" className="text-sm font-medium text-ink-2 hover:text-ink">Tout voir</Link>}>
          <TrackList tracks={lib.recent.slice(0, 6)} />
        </Section>
      )}

      {lib.playlists.length > 0 && (
        <Section title="Playlists">
          <Shelf>
            {lib.playlists.map((p) => (
              <PlaylistCard key={p.id} playlist={p} />
            ))}
          </Shelf>
        </Section>
      )}

      {/* Compte */}
      <Section title="Compte">
        <div className="glass divide-y divide-[var(--line)] overflow-hidden rounded-3xl">
          {!isCloud && (
            <Row
              icon={Cloud}
              title="Créer un compte ou se connecter"
              text="Synchronise ta bibliothèque et ajoute des amis. Tes favoris locaux seront importés."
              onClick={async () => {
                await signOut();
                toast('Connecte-toi pour importer ta bibliothèque');
              }}
            />
          )}
          {<Row icon={Users} title="Amis et messages" text="Gère tes amis et les sons qu’on t’a envoyés" onClick={() => (isCloud ? navigate('/friends') : ui.membersOnly('friends'))} />}
          <Row icon={Settings} title="Réglages" text="Thème, platine, lecture" onClick={() => navigate('/settings')} />
          <Row
            icon={LogOut}
            title={isCloud ? 'Se déconnecter' : 'Quitter le mode invité'}
            danger
            onClick={() => confirm(isCloud ? 'Se déconnecter ?' : 'Quitter le mode invité ?') && signOut()}
          />
        </div>
      </Section>

      <EditProfile open={editing} onClose={() => setEditing(false)} />
    </div>
  );
}

function Row({ icon: Icon, title, text, onClick, danger }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-4 px-5 py-4 text-left transition hover:bg-[var(--chip)]">
      <Icon className={cx('h-5 w-5', danger ? 'text-red-400' : 'text-ink-2')} />
      <div>
        <div className={cx('text-sm font-semibold', danger && 'text-red-400')}>{title}</div>
        {text && <div className="text-xs text-ink-3">{text}</div>}
      </div>
    </button>
  );
}

const BANNERS = [
  '',
  ...ACCENTS.map((a) => `linear-gradient(135deg, ${a.value}, #0a0b0c)`),
  'linear-gradient(135deg,#ff9a3d,#8b7bff)',
  'linear-gradient(135deg,#2ad4e0,#22e584)',
];

function EditProfile({ open, onClose }) {
  const { me, updateProfile, isCloud } = useAuth();
  const [f, setF] = useState(null);
  const form = f || { name: me.name, username: me.username, bio: me.bio || '', avatar: me.avatar || '', banner: me.banner || '', privacy: me.privacy || 'friends' };
  const up = (patch) => setF({ ...form, ...patch });

  return (
    <Sheet open={open} onClose={() => (setF(null), onClose())} title="Modifier le profil" wide>
      <form
        className="space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await updateProfile({ ...form, username: form.username.toLowerCase().replace(/[^a-z0-9_]/g, '') });
            toast.success('Profil mis à jour');
            setF(null);
            onClose();
          } catch (err) {
            toast.error(err.message?.includes('duplicate') ? 'Ce pseudo est déjà pris' : 'Mise à jour impossible');
          }
        }}
      >
        <div>
          <div className="mb-2 text-xs font-medium text-ink-2">Avatar</div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => up({ avatar: '' })} className={cx('rounded-full p-0.5', !form.avatar && 'bg-accent')}>
              <Avatar value="" name={form.name} size={56} />
            </button>
            {Object.entries(PRESETS).map(([k, p]) => (
              <button key={k} type="button" title={p.name} onClick={() => up({ avatar: `preset:${k}` })} className={cx('rounded-full p-0.5', form.avatar === `preset:${k}` && 'bg-accent')}>
                <Avatar value={`preset:${k}`} size={56} />
              </button>
            ))}
          </div>
          <div className="mt-3">
            <Field placeholder="…ou l’URL d’une image (https://)" value={form.avatar.startsWith('http') ? form.avatar : ''} onChange={(e) => up({ avatar: e.target.value })} />
          </div>
        </div>
        <div>
          <div className="mb-2 text-xs font-medium text-ink-2">Bannière</div>
          <div className="flex flex-wrap gap-2">
            {BANNERS.map((b) => (
              <button
                key={b || 'auto'}
                type="button"
                onClick={() => up({ banner: b })}
                className={cx('h-10 w-16 rounded-xl ring-offset-2 ring-offset-[var(--bg)] transition', form.banner === b && 'ring-2 ring-accent')}
                style={{ background: b || gradientOf(form.name) }}
                aria-label="Choisir la bannière"
              />
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom affiché" value={form.name} onChange={(e) => up({ name: e.target.value })} maxLength={40} />
          <Field label="Pseudo" value={form.username} onChange={(e) => up({ username: e.target.value })} maxLength={24} />
        </div>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-2">Bio</span>
          <textarea
            value={form.bio}
            onChange={(e) => up({ bio: e.target.value })}
            maxLength={160}
            rows={3}
            placeholder="Ce que tu écoutes en ce moment, tes genres préférés…"
            className="glass-soft w-full resize-none rounded-xl px-4 py-3 text-sm outline-none placeholder:text-ink-3 focus:border-accent"
          />
        </label>
        {isCloud && (
          <div>
            <div className="mb-2 text-xs font-medium text-ink-2">Qui peut voir mon activité</div>
            <Segmented
              value={form.privacy}
              onChange={(v) => up({ privacy: v })}
              options={[
                { value: 'public', label: 'Tout le monde' },
                { value: 'friends', label: 'Amis' },
                { value: 'private', label: 'Moi seul' },
              ]}
            />
          </div>
        )}
        <Button type="submit" className="w-full">
          Enregistrer
        </Button>
      </form>
    </Sheet>
  );
}
