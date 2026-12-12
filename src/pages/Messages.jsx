import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Disc3, Heart, Loader2, MessageCircle, Music2, Pause, Pencil, Play, Plus, Search, SendHorizontal, Trash2, Users, X } from 'lucide-react';
import { useSocial, presenceOf } from '../state/social';
import { useAuth } from '../state/auth';
import { usePlayer } from '../state/player';
import { useLibrary } from '../state/library';
import { music } from '../lib/api';
import { fmtTime, timeAgo } from '../lib/format';
import { PresenceAvatar, SchemaNotice, presenceText } from '../components/social/bits';
import { Avatar, Button, Cover, Empty, Sheet, cx } from '../components/ui/primitives';

const REACTIONS = ['❤️', '🔥', '😍', '😂', '👏'];

export default function Messages() {
  const { id } = useParams();
  const { isCloud, signOut } = useAuth();
  const s = useSocial();

  if (!isCloud)
    return (
      <Empty
        icon={MessageCircle}
        title="Discute musique avec tes amis"
        text="Envoie des messages et des sons à tes amis. Il faut un compte pour ça."
        action={<Button onClick={() => signOut()}>Se connecter ou créer un compte</Button>}
      />
    );

  return (
    <div>
      {s.schema === 'missing' && <SchemaNotice />}
      <div className="glass grid h-[calc(100dvh-12rem)] min-h-[460px] overflow-hidden rounded-[28px] md:h-[calc(100dvh-10rem)] md:grid-cols-[300px_minmax(0,1fr)] lg:grid-cols-[340px_minmax(0,1fr)]">
        <aside className={cx('min-h-0 flex-col border-r border-[var(--line)]', id ? 'hidden md:flex' : 'flex')}>
          <ConversationList activeId={id} />
        </aside>
        <section className={cx('min-h-0 min-w-0 flex-col', id ? 'flex' : 'hidden md:flex')}>{id ? <Thread key={id} otherId={id} /> : <NoThread />}</section>
      </div>
    </div>
  );
}

// ---------- liste des conversations ----------
function ConversationList({ activeId }) {
  const s = useSocial();
  const { userId } = useAuth();
  const [q, setQ] = useState('');
  const [picking, setPicking] = useState(false);
  const list = s.conversations.filter((c) => !q.trim() || (c.profile?.name || '').toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-4">
        <h1 className="text-2xl font-extrabold tracking-tight">Messages</h1>
        <button onClick={() => setPicking(true)} aria-label="Nouveau message" title="Nouveau message" className="grid h-10 w-10 place-items-center rounded-full bg-accent text-accent-ink shadow-[0_8px_20px_-8px_var(--accent)] transition hover:scale-105">
          <Pencil className="h-[18px] w-[18px]" />
        </button>
      </div>
      <div className="px-4 pb-3">
        <div className="glass-soft flex h-10 items-center gap-2 rounded-xl px-3">
          <Search className="h-4 w-4 text-ink-3" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une conversation" className="h-full flex-1 bg-transparent text-sm outline-none placeholder:text-ink-3" />
        </div>
      </div>
      {/* amis en ligne, accès rapide */}
      {s.friends.some((f) => presenceOf(f) !== 'offline') && (
        <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-3">
          {s.friends
            .filter((f) => presenceOf(f) !== 'offline')
            .map((f) => (
              <Link key={f.id} to={`/messages/${f.id}`} className="flex w-14 shrink-0 flex-col items-center gap-1">
                <PresenceAvatar p={f} size={48} />
                <span className="w-full truncate text-center text-[11px] text-ink-2">{f.name.split(' ')[0]}</span>
              </Link>
            ))}
        </div>
      )}
      <div className="scroll-area min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {list.map((c) => {
          const p = c.profile;
          const mine = c.last.sender_id === userId;
          const preview = c.last.track ? `🎵 ${c.last.track.title}${c.last.body ? ` · ${c.last.body}` : ''}` : c.last.body;
          return (
            <Link
              key={c.id}
              to={`/messages/${c.id}`}
              className={cx('flex items-center gap-3 rounded-2xl p-2.5 transition', activeId === c.id ? 'bg-[var(--chip-hover)]' : 'hover:bg-[var(--chip)]')}
            >
              {p ? <PresenceAvatar p={p} size={48} /> : <div className="h-12 w-12 rounded-full bg-[var(--chip)]" />}
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className={cx('truncate', c.unread ? 'font-bold' : 'font-semibold')}>{p?.name || '…'}</span>
                  <span className="shrink-0 text-[11px] text-ink-3">{shortTime(c.last.created_at)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={cx('min-w-0 flex-1 truncate text-[13px]', c.unread ? 'font-semibold text-ink' : 'text-ink-3')}>
                    {mine && 'Toi : '}
                    {preview}
                  </span>
                  {c.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-accent-ink">{c.unread}</span>}
                </div>
              </div>
            </Link>
          );
        })}
        {!s.conversations.length && (
          <div className="px-4 py-10 text-center text-sm text-ink-3">
            Aucune conversation.
            <br />
            <button onClick={() => setPicking(true)} className="mt-2 font-semibold text-accent hover:underline">
              Écrire à un ami
            </button>
          </div>
        )}
      </div>
      <FriendPicker open={picking} onClose={() => setPicking(false)} />
    </>
  );
}

function FriendPicker({ open, onClose }) {
  const { friends } = useSocial();
  const navigate = useNavigate();
  return (
    <Sheet open={open} onClose={onClose} title="Nouveau message">
      {friends.length ? (
        <div className="space-y-1">
          {friends.map((f) => (
            <button
              key={f.id}
              onClick={() => (onClose(), navigate(`/messages/${f.id}`))}
              className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-[var(--chip)]"
            >
              <PresenceAvatar p={f} size={44} />
              <div className="min-w-0">
                <div className="truncate font-semibold">{f.name}</div>
                <div className="truncate text-xs text-ink-3">{presenceText(f)}</div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="py-6 text-center text-sm text-ink-3">
          Tu n’as pas encore d’amis.
          <br />
          <Link to="/friends" onClick={onClose} className="mt-2 inline-block font-semibold text-accent hover:underline">
            Trouver des amis
          </Link>
        </div>
      )}
    </Sheet>
  );
}

function NoThread() {
  return (
    <div className="grid flex-1 place-items-center p-8 text-center">
      <div>
        <div className="relative mx-auto mb-5 h-24 w-24">
          <div className="absolute inset-0 animate-[spin_6s_linear_infinite] rounded-full" style={{ background: 'repeating-radial-gradient(circle, #19191b 0 1.4px, #0b0b0c 1.4px 3px)' }} />
          <div className="absolute inset-[34%] rounded-full bg-accent" />
        </div>
        <h2 className="text-xl font-bold">Tes conversations</h2>
        <p className="mt-1 max-w-xs text-sm text-ink-2">Choisis un ami à gauche pour discuter et vous envoyer des sons.</p>
      </div>
    </div>
  );
}

// ---------- fil de discussion ----------
function Thread({ otherId }) {
  const s = useSocial();
  const { userId } = useAuth();
  const navigate = useNavigate();
  const [p, setP] = useState(s.profiles[otherId]);
  const scroller = useRef(null);
  const msgs = useMemo(() => s.messages.filter((m) => (m.sender_id === otherId && m.receiver_id === userId) || (m.sender_id === userId && m.receiver_id === otherId)), [s.messages, otherId, userId]);
  const rel = s.relation(otherId);

  useEffect(() => {
    setP(s.profiles[otherId]);
    if (!s.profiles[otherId]) s.getProfile(otherId).then(setP);
  }, [otherId, s.profiles[otherId]]); // eslint-disable-line

  // conversation ouverte : pas de notification, messages marqués comme lus
  useEffect(() => {
    s.setActiveChat(otherId);
    return () => s.setActiveChat(null);
  }, [otherId]); // eslint-disable-line
  const unreadHere = msgs.some((m) => m.sender_id === otherId && !m.read_at);
  useEffect(() => {
    if (!unreadHere) return;
    if (!document.hidden) return void s.markRead(otherId);
    // onglet en arrière-plan : on marque comme lu quand l'utilisateur revient
    const onVis = () => !document.hidden && s.markRead(otherId);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [unreadHere, otherId]); // eslint-disable-line

  // descend en bas à l'ouverture et à chaque nouveau message
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: msgs.length && el.scrollTop > 0 ? 'smooth' : 'auto' });
  }, [msgs.length]);

  const lastMine = [...msgs].reverse().find((m) => m.sender_id === userId);

  return (
    <>
      <header className="flex items-center gap-3 border-b border-[var(--line)] px-3 py-3 md:px-5">
        <button onClick={() => navigate('/messages')} aria-label="Retour" className="grid h-9 w-9 place-items-center rounded-full hover:bg-[var(--chip)] md:hidden">
          <ArrowLeft className="h-5 w-5" />
        </button>
        {p ? (
          <Link to={`/u/${otherId}`} className="flex min-w-0 flex-1 items-center gap-3">
            <PresenceAvatar p={p} size={42} />
            <div className="min-w-0">
              <div className="truncate font-bold">{p.name}</div>
              <div className={cx('truncate text-xs', presenceOf(p) === 'offline' ? 'text-ink-3' : 'text-accent')}>{presenceText(p)}</div>
            </div>
          </Link>
        ) : (
          <div className="flex-1" />
        )}
      </header>

      <div ref={scroller} className="scroll-area min-h-0 flex-1 overflow-y-auto px-3 py-4 md:px-6">
        {!msgs.length && p && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <Avatar value={p.avatar} name={p.name} size={80} />
            <div className="mt-3 text-lg font-bold">{p.name}</div>
            <div className="text-sm text-ink-3">@{p.username}</div>
            <p className="mt-4 max-w-xs text-sm text-ink-2">Dis bonjour, ou envoie-lui un son avec le bouton 🎵 en bas.</p>
          </div>
        )}
        {msgs.map((m, i) => {
          const prev = msgs[i - 1];
          const next = msgs[i + 1];
          const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
          const mine = m.sender_id === userId;
          const grouped = next && next.sender_id === m.sender_id && new Date(next.created_at) - new Date(m.created_at) < 5 * 60e3;
          return (
            <Fragment key={m.id}>
              {newDay && <DaySep date={m.created_at} />}
              <Bubble m={m} mine={mine} tail={!grouped} other={p} status={m === lastMine ? (m.failed ? 'Échec de l’envoi' : m.pending ? 'Envoi…' : m.read_at ? `Vu ${timeAgo(m.read_at)}` : 'Envoyé') : null} />
            </Fragment>
          );
        })}
      </div>

      {rel === 'friends' ? (
        <Composer to={otherId} />
      ) : (
        <div className="border-t border-[var(--line)] p-4 text-center text-sm text-ink-3">
          Vous n’êtes pas (ou plus) amis : tu ne peux pas lui écrire.{' '}
          <Link to={`/u/${otherId}`} className="font-semibold text-accent hover:underline">
            Voir le profil
          </Link>
        </div>
      )}
    </>
  );
}

function DaySep({ date }) {
  const d = new Date(date);
  const today = new Date();
  const y = new Date(Date.now() - 864e5);
  const label = d.toDateString() === today.toDateString() ? 'Aujourd’hui' : d.toDateString() === y.toDateString() ? 'Hier' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <div className="my-4 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-ink-3">
      <span className="h-px flex-1 bg-[var(--line)]" />
      {label}
      <span className="h-px flex-1 bg-[var(--line)]" />
    </div>
  );
}

function Bubble({ m, mine, tail, status }) {
  const s = useSocial();
  const [menu, setMenu] = useState(false);
  const time = new Date(m.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return (
    <motion.div initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.22 }} className={cx('group flex', mine ? 'justify-end' : 'justify-start', tail ? 'mb-3' : 'mb-1')}>
      <div className={cx('relative flex max-w-[82%] flex-col md:max-w-[68%]', mine ? 'items-end' : 'items-start')}>
        <div className="flex items-center gap-1.5">
          {mine && <BubbleTools m={m} mine open={menu} setOpen={setMenu} />}
          <div
            onDoubleClick={() => !mine && s.react(m.id, m.reaction ? null : '❤️')}
            className={cx(
              'relative overflow-hidden text-[15px] leading-snug',
              mine ? 'bg-accent text-accent-ink' : 'glass-soft text-ink',
              m.track ? 'rounded-3xl p-1.5' : 'rounded-[22px] px-4 py-2.5',
              tail && (mine ? 'rounded-br-md' : 'rounded-bl-md'),
              m.failed && 'opacity-60 ring-2 ring-red-500/60'
            )}
            title={time}
          >
            {m.track && <TrackCard track={m.track} mine={mine} />}
            {m.body && <div className={cx('whitespace-pre-wrap break-words', m.track && 'px-2.5 pb-1.5 pt-2')}>{m.body}</div>}
          </div>
          {!mine && <BubbleTools m={m} open={menu} setOpen={setMenu} />}
        </div>
        {m.reaction && (
          <button
            onClick={() => !mine && s.react(m.id, null)}
            className={cx('-mt-2 rounded-full border-2 border-[var(--bg)] bg-[var(--chip-hover)] px-1.5 text-sm leading-6 shadow', mine ? 'mr-3' : 'ml-3')}
            aria-label="Réaction"
          >
            {m.reaction}
          </button>
        )}
        {status && <span className="mt-1 px-1 text-[11px] text-ink-3">{status}</span>}
      </div>
    </motion.div>
  );
}

// Réactions (messages reçus) et suppression (mes messages)
function BubbleTools({ m, mine, open, setOpen }) {
  const s = useSocial();
  return (
    <div className="relative opacity-0 transition group-hover:opacity-100 max-md:opacity-100">
      {mine ? (
        <button onClick={() => confirm('Supprimer ce message ?') && s.deleteMessage(m.id)} aria-label="Supprimer" className="grid h-8 w-8 place-items-center rounded-full text-ink-3 hover:bg-[var(--chip)] hover:text-red-400">
          <Trash2 className="h-4 w-4" />
        </button>
      ) : (
        <>
          <button onClick={() => setOpen(!open)} aria-label="Réagir" className="grid h-8 w-8 place-items-center rounded-full text-ink-3 hover:bg-[var(--chip)] hover:text-ink">
            <Heart className="h-4 w-4" />
          </button>
          <AnimatePresence>
            {open && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="glass-strong absolute bottom-9 left-0 z-10 flex gap-1 rounded-full p-1 shadow-xl"
              >
                {REACTIONS.map((e) => (
                  <button key={e} onClick={() => (s.react(m.id, m.reaction === e ? null : e), setOpen(false))} className={cx('grid h-9 w-9 place-items-center rounded-full text-lg transition hover:scale-125', m.reaction === e && 'bg-[var(--chip-hover)]')}>
                    {e}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}

// Son envoyé dans la conversation : pochette, lecture, favori
function TrackCard({ track, mine }) {
  const { current, isPlaying, playTrack, toggle } = usePlayer();
  const { isLiked, toggleLike } = useLibrary();
  const on = current?.id === track.id;
  const liked = isLiked(track);
  return (
    <div className={cx('flex w-[280px] max-w-full items-center gap-3 rounded-[20px] p-1.5 pr-2', mine ? 'bg-black/15' : 'bg-[var(--chip)]')}>
      <button onClick={() => (on ? toggle() : playTrack(track))} className="group/c relative shrink-0" aria-label={on && isPlaying ? 'Pause' : `Lire ${track.title}`}>
        <Cover src={track.coverSmall || track.cover} className={cx('h-16 w-16 shadow-lg', on && isPlaying && 'animate-[spin_4s_linear_infinite] !rounded-full')} rounded="rounded-2xl" />
        <span className={cx('absolute inset-0 grid place-items-center rounded-2xl bg-black/35 transition', on ? 'opacity-100' : 'opacity-0 group-hover/c:opacity-100', on && isPlaying && '!rounded-full')}>
          {on && isPlaying ? <Pause className="h-6 w-6 fill-white text-white" /> : <Play className="ml-0.5 h-6 w-6 fill-white text-white" />}
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <div className={cx('flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider', mine ? 'text-accent-ink/70' : 'text-accent')}>
          <Disc3 className="h-3 w-3" /> Son partagé
        </div>
        <div className="truncate text-sm font-bold">{track.title}</div>
        <div className={cx('truncate text-xs', mine ? 'text-accent-ink/75' : 'text-ink-2')}>
          {track.artist}
          {track.duration ? ` · ${fmtTime(track.duration)}` : ''}
        </div>
      </div>
      {!mine && (
        <button onClick={() => toggleLike(track)} aria-label={liked ? 'Retirer des favoris' : 'Ajouter aux favoris'} className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-full transition hover:bg-[var(--chip-hover)]', liked ? 'text-accent' : 'text-ink-3')}>
          <Heart className="h-[18px] w-[18px]" fill={liked ? 'currentColor' : 'none'} />
        </button>
      )}
    </div>
  );
}

// ---------- zone d'écriture ----------
function Composer({ to }) {
  const s = useSocial();
  const { current } = usePlayer();
  const [text, setText] = useState('');
  const [track, setTrack] = useState(null);
  const [picker, setPicker] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, [to]);

  const send = async () => {
    if (!text.trim() && !track) return;
    const body = text;
    const t = track;
    setText('');
    setTrack(null);
    const ok = await s.sendMessage(to, { body, track: t });
    if (!ok) {
      setText(body);
      setTrack(t);
    }
  };

  return (
    <div className="border-t border-[var(--line)] p-3 md:p-4">
      <AnimatePresence>
        {track && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="glass-soft mb-2 flex items-center gap-3 rounded-2xl p-2 pr-2">
            <Cover src={track.coverSmall || track.cover} className="h-11 w-11" rounded="rounded-xl" />
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-accent">Son joint</div>
              <div className="truncate text-sm font-semibold">{track.title}</div>
              <div className="truncate text-xs text-ink-2">{track.artist}</div>
            </div>
            <button onClick={() => setTrack(null)} aria-label="Retirer le son" className="grid h-8 w-8 place-items-center rounded-full text-ink-3 hover:bg-[var(--chip)] hover:text-ink">
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="flex items-end gap-2">
        <button
          onClick={() => setPicker(true)}
          aria-label="Joindre un son"
          title="Joindre un son"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--chip)] text-ink-2 transition hover:bg-[var(--chip-hover)] hover:text-accent"
        >
          <Music2 className="h-5 w-5" />
        </button>
        {current && !track && (
          <button
            onClick={() => setTrack(current)}
            title={`Joindre « ${current.title} »`}
            className="hidden h-11 shrink-0 items-center gap-2 rounded-full bg-[var(--chip)] pl-1.5 pr-3 text-xs font-semibold text-ink-2 transition hover:bg-[var(--chip-hover)] hover:text-ink sm:flex"
          >
            <Cover src={current.coverSmall || current.cover} className="h-8 w-8" rounded="rounded-full" />
            <Plus className="h-3.5 w-3.5" /> En cours
          </button>
        )}
        <div className="glass-soft flex min-h-11 flex-1 items-center rounded-[22px] px-4">
          <textarea
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            maxLength={2000}
            placeholder={track ? 'Ajoute un petit mot…' : 'Écris un message…'}
            className="max-h-32 w-full resize-none bg-transparent py-2.5 text-[15px] outline-none placeholder:text-ink-3 [field-sizing:content]"
          />
        </div>
        <button
          onClick={send}
          disabled={!text.trim() && !track}
          aria-label="Envoyer"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-accent-ink shadow-[0_8px_20px_-8px_var(--accent)] transition hover:scale-105 active:scale-95 disabled:scale-100 disabled:opacity-35"
        >
          <SendHorizontal className="h-5 w-5" />
        </button>
      </div>
      <TrackPicker open={picker} onClose={() => setPicker(false)} onPick={(t) => (setTrack(t), setPicker(false), inputRef.current?.focus())} />
    </div>
  );
}

// Choisir un son : en cours, récents, favoris ou recherche
function TrackPicker({ open, onClose, onPick }) {
  const { current } = usePlayer();
  const lib = useLibrary();
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) setQ('');
  }, [open]);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return setRes(null);
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await music.search(term, { signal: ctl.signal });
        setRes(r.tracks.slice(0, 20));
      } catch {
        setRes([]);
      } finally {
        setLoading(false);
      }
    }, 280);
    return () => (clearTimeout(t), ctl.abort());
  }, [q]);

  const Row = ({ t }) => (
    <button onClick={() => onPick(t)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-[var(--chip)]">
      <Cover src={t.coverSmall || t.cover} className="h-11 w-11" rounded="rounded-lg" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{t.title}</div>
        <div className="truncate text-xs text-ink-2">{t.artist}</div>
      </div>
      <SendHorizontal className="h-4 w-4 text-ink-3" />
    </button>
  );
  const Block = ({ title, items }) =>
    items.length > 0 && (
      <div className="mb-4">
        <div className="mb-1 px-2 text-[11px] font-bold uppercase tracking-[.16em] text-ink-3">{title}</div>
        {items.map((t) => (
          <Row key={t.id} t={t} />
        ))}
      </div>
    );

  return (
    <Sheet open={open} onClose={onClose} title="Envoyer un son">
      <div className="glass-soft sticky top-0 z-10 mb-4 flex h-11 items-center gap-2 rounded-xl px-3">
        {loading ? <Loader2 className="h-4 w-4 animate-spin text-accent" /> : <Search className="h-4 w-4 text-ink-3" />}
        <input value={q} onChange={(e) => setQ(e.target.value)} autoFocus placeholder="Chercher un titre, un artiste…" className="h-full flex-1 bg-transparent text-sm outline-none placeholder:text-ink-3" />
      </div>
      {res ? (
        res.length ? (
          res.map((t) => <Row key={t.id} t={t} />)
        ) : (
          <p className="py-6 text-center text-sm text-ink-3">Aucun titre trouvé.</p>
        )
      ) : (
        <>
          <Block title="En cours" items={current ? [current] : []} />
          <Block title="Écoutés récemment" items={lib.recent.slice(0, 6)} />
          <Block title="Tes favoris" items={lib.likes.slice(0, 8)} />
          {!current && !lib.recent.length && !lib.likes.length && (
            <div className="py-6 text-center text-sm text-ink-3">
              <Users className="mx-auto mb-2 h-6 w-6" />
              Cherche un titre au-dessus.
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}

function shortTime(d) {
  const t = new Date(d);
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'maintenant';
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (t.toDateString() === new Date().toDateString()) return t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (s < 7 * 86400) return t.toLocaleDateString('fr-FR', { weekday: 'short' });
  return t.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
