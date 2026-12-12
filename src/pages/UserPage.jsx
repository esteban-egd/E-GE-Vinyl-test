import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Headphones, MessageCircle, MoreHorizontal, UserMinus, Users } from 'lucide-react';
import { useSocial, presenceOf } from '../state/social';
import { useAuth } from '../state/auth';
import { gradientOf } from '../lib/avatars';
import { TrackList } from '../components/ui/media';
import { Avatar, Empty, IconButton, Section, Skel, cx } from '../components/ui/primitives';
import { presenceText } from '../components/social/bits';
import { RelationButton, sharedToTrack } from './Friends';

export default function UserPage() {
  const { id } = useParams();
  const { userId } = useAuth();
  const s = useSocial();
  const [p, setP] = useState(undefined);
  const [plays, setPlays] = useState([]);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (!s.enabled) return;
    setP(undefined);
    s.getProfile(id).then((x) => setP(x || null));
    s.getRecentPlays(id).then(setPlays).catch(() => setPlays([]));
  }, [id, s.enabled]); // eslint-disable-line

  // présence en direct (mise à jour par le temps réel)
  const live = s.profiles[id] || p;
  const shared = useMemo(() => s.messages.filter((m) => m.track && ((m.sender_id === id && m.receiver_id === userId) || (m.sender_id === userId && m.receiver_id === id))).map((m) => m.track), [s.messages, id, userId]);

  if (!s.enabled) return <Empty icon={Users} title="Connecte-toi pour voir les profils" />;
  if (p === undefined) return <Skel className="h-64 rounded-3xl" />;
  if (!p) return <Empty title="Profil introuvable" />;
  if (id === userId) return <Empty title="C’est toi !" action={<Link to="/me" className="font-semibold text-accent">Voir mon profil</Link>} />;

  const rel = s.relation(id);
  const pr = presenceOf(live);
  const recentTracks = plays.map((r) => sharedToTrack({ ...r, video_id: r.track_id || r.video_id }));

  return (
    <div>
      <div className="relative -mx-4 -mt-4 mb-20 md:-mx-8 md:-mt-8">
        <div className="relative h-44 overflow-hidden md:h-56 md:rounded-b-[40px]" style={{ background: gradientOf(p.name) }}>
          <div
            className={cx('absolute -right-16 top-1/2 aspect-square h-[150%] -translate-y-1/2 rounded-full opacity-50 md:right-[6%]', pr === 'listening' && 'animate-[spin_6s_linear_infinite]')}
            style={{ background: 'repeating-radial-gradient(circle, rgb(0 0 0 / .55) 0 1.5px, rgb(0 0 0 / .35) 1.5px 3.5px)' }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/40" />
        </div>
        <div className="absolute -bottom-14 left-4 rounded-full bg-[var(--bg)] p-1.5 md:left-8">
          <div className="relative">
            <Avatar value={p.avatar} name={p.name} size={112} />
            <span className={cx('absolute bottom-2 right-2 h-6 w-6 rounded-full border-4 border-[var(--bg)]', pr === 'offline' ? 'bg-zinc-500' : 'bg-accent', pr === 'listening' && 'shadow-[0_0_14px_var(--accent)]')} />
          </div>
        </div>
      </div>

      <div className="mb-10 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">{p.name}</h1>
          <div className="mt-1 text-sm text-ink-2">@{p.username}</div>
          <div className={cx('mt-3 inline-flex max-w-full items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold', pr === 'offline' ? 'bg-[var(--chip)] text-ink-3' : 'bg-accent/15 text-accent')}>
            {pr === 'listening' ? (
              <span className="eq shrink-0">
                <i />
                <i />
                <i />
              </span>
            ) : (
              <span className={cx('h-2 w-2 shrink-0 rounded-full', pr === 'offline' ? 'bg-zinc-500' : 'bg-accent')} />
            )}
            <span className="truncate">{pr === 'listening' ? `Écoute ${live.nowPlaying}` : presenceText(live)}</span>
          </div>
        </div>
        <div className="relative flex items-center gap-2">
          <RelationButton p={p} big />
          {rel === 'friends' && (
            <>
              <IconButton icon={MoreHorizontal} label="Plus" onClick={() => setMenu(!menu)} className="glass-soft" />
              {menu && (
                <div className="glass-strong absolute right-0 top-12 z-20 w-56 rounded-2xl p-1.5">
                  <button
                    onClick={() => (setMenu(false), confirm(`Retirer ${p.name} de tes amis ?`) && s.removeFriend(id))}
                    className="flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-sm text-red-400 hover:bg-[var(--chip-hover)]"
                  >
                    <UserMinus className="h-4 w-4" /> Retirer des amis
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {shared.length > 0 && (
        <Section kicker="Entre vous" title="Sons échangés" action={<Link to={`/messages/${id}`} className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-ink-2 hover:bg-[var(--chip)] hover:text-ink"><MessageCircle className="h-4 w-4" />Conversation</Link>}>
          <TrackList tracks={[...shared].reverse().slice(0, 10)} />
        </Section>
      )}

      <Section kicker="Son historique" title="Écouté récemment">
        {recentTracks.length ? (
          <TrackList tracks={recentTracks.slice(0, 12)} />
        ) : (
          <div className="glass-soft flex items-center gap-3 rounded-2xl p-4 text-sm text-ink-3">
            <Headphones className="h-5 w-5" />
            {rel === 'friends' ? 'Rien écouté récemment (ou son historique est privé).' : 'Son historique est visible par ses amis.'}
          </div>
        )}
      </Section>
    </div>
  );
}
