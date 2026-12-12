import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Clock, Loader2, MessageCircle, Search, Sparkles, UserCheck, UserPlus, Users, X } from 'lucide-react';
import { useSocial, presenceOf } from '../state/social';
import { useAuth } from '../state/auth';
import { timeAgo } from '../lib/format';
import { PresenceAvatar, SchemaNotice, presenceText } from '../components/social/bits';
import { Avatar, Button, Empty, PageHeader, Section, Segmented, Skel, cx } from '../components/ui/primitives';

// Titre partagé (ancien format) → objet titre jouable
export const sharedToTrack = (r) => ({
  id: r.video_id,
  deezerId: /^dz\d+$/.test(r.video_id || '') ? +r.video_id.slice(2) : null,
  videoId: /^[\w-]{11}$/.test(r.video_id || '') ? r.video_id : null,
  title: r.title,
  artist: r.artist,
  cover: r.thumbnail,
  duration: 0,
});

export default function Friends() {
  const { isCloud, signOut } = useAuth();
  const s = useSocial();
  const navigate = useNavigate();
  const [tab, setTab] = useState('friends');
  const [q, setQ] = useState('');

  useEffect(() => {
    if (s.incoming.length && !s.friends.length) setTab('requests');
  }, [s.incoming.length]); // eslint-disable-line

  if (!isCloud)
    return (
      <Empty
        icon={Users}
        title="Écoute avec tes amis"
        text="Ajoute tes amis, vois ce qu’ils écoutent en direct et discute musique avec eux. Il faut un compte pour ça."
        action={<Button onClick={() => signOut()}>Se connecter ou créer un compte</Button>}
      />
    );

  const searching = q.trim().length >= 2;
  const onlineCount = s.friends.filter((f) => presenceOf(f) !== 'offline').length;

  return (
    <div>
      <PageHeader
        icon={Users}
        title="Amis"
        subtitle={s.friends.length ? `${s.friends.length} ami${s.friends.length > 1 ? 's' : ''} · ${onlineCount} en ligne` : 'Trouve tes amis et partage tes sons'}
        className="!mb-6"
        actions={
          <Button variant="chip" icon={MessageCircle} onClick={() => navigate('/messages')}>
            Messages
            {s.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-accent-ink">{s.unread}</span>}
          </Button>
        }
      />

      {s.schema === 'missing' && <SchemaNotice />}

      {/* Moteur de recherche */}
      <div className="glass-strong mb-6 flex h-14 items-center gap-3 rounded-2xl px-4 transition focus-within:shadow-[0_0_0_2px_var(--accent),0_20px_40px_-20px_var(--accent)]">
        <Search className="h-5 w-5 text-ink-3" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Chercher quelqu’un par pseudo ou par nom…"
          className="h-full flex-1 bg-transparent text-[16px] font-medium outline-none placeholder:text-ink-3"
          aria-label="Chercher des amis"
        />
        {q && (
          <button onClick={() => setQ('')} aria-label="Effacer" className="grid h-8 w-8 place-items-center rounded-full text-ink-3 hover:bg-[var(--chip)] hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {searching ? (
        <SearchResults q={q} />
      ) : (
        <>
          <div className="mb-6">
            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: 'friends', label: `Amis · ${s.friends.length}` },
                { value: 'requests', label: s.incoming.length ? `Demandes · ${s.incoming.length}` : 'Demandes' },
                { value: 'discover', label: 'Suggestions' },
              ]}
            />
          </div>
          {tab === 'friends' && <FriendList onFind={() => setTab('discover')} />}
          {tab === 'requests' && <Requests />}
          {tab === 'discover' && <Suggestions />}
        </>
      )}
    </div>
  );
}

// Bouton d'action selon la relation avec la personne
export function RelationButton({ p, big = false }) {
  const s = useSocial();
  const navigate = useNavigate();
  const rel = s.relation(p.id);
  const size = big ? '' : '!h-9 !px-4';
  if (rel === 'friends')
    return (
      <Button variant="chip" icon={MessageCircle} className={size} onClick={() => navigate(`/messages/${p.id}`)}>
        Message
      </Button>
    );
  if (rel === 'sent')
    return (
      <Button variant="ghost" icon={Clock} className={cx(size, 'border border-[var(--line)]')} onClick={() => s.cancel(s.linkWith(p.id)?.id)} title="Annuler la demande">
        Demande envoyée
      </Button>
    );
  if (rel === 'received')
    return (
      <Button icon={Check} className={size} onClick={() => s.accept(s.linkWith(p.id)?.id)}>
        Accepter
      </Button>
    );
  return (
    <Button icon={UserPlus} className={size} onClick={() => s.addFriend(p.id)}>
      Ajouter
    </Button>
  );
}

function PersonRow({ p, sub }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl p-2.5 transition hover:bg-[var(--chip)]">
      <Link to={`/u/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <PresenceAvatar p={p} size={48} />
        <div className="min-w-0">
          <div className="truncate font-semibold">{p.name}</div>
          <div className="truncate text-xs text-ink-3">{sub ?? `@${p.username}`}</div>
        </div>
      </Link>
      <RelationButton p={p} />
    </div>
  );
}

function SearchResults({ q }) {
  const s = useSocial();
  const [res, setRes] = useState(null);
  useEffect(() => {
    setRes(null);
    const t = setTimeout(() => s.searchUsers(q).then(setRes).catch(() => setRes([])), 280);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line
  if (!res)
    return (
      <div className="flex items-center gap-2 px-2 py-6 text-sm text-ink-3">
        <Loader2 className="h-4 w-4 animate-spin text-accent" /> Recherche…
      </div>
    );
  if (!res.length) return <Empty icon={Search} title={`Personne pour « ${q.trim()} »`} text="Vérifie le pseudo (sans le @) ou essaie avec le nom." />;
  return (
    <div className="glass rounded-3xl p-2">
      {res.map((p) => (
        <PersonRow key={p.id} p={p} sub={`@${p.username}${s.relation(p.id) === 'friends' ? ' · ami' : ''}`} />
      ))}
    </div>
  );
}

function FriendList({ onFind }) {
  const { friends } = useSocial();
  const navigate = useNavigate();
  if (!friends.length)
    return (
      <Empty
        icon={Users}
        title="Pas encore d’amis"
        text="Cherche un pseudo dans la barre au-dessus, ou regarde les suggestions."
        action={
          <Button icon={Sparkles} onClick={onFind}>
            Voir les suggestions
          </Button>
        }
      />
    );
  const live = friends.filter((f) => presenceOf(f) === 'listening');
  const chat = (f) => (
    <button onClick={() => navigate(`/messages/${f.id}`)} aria-label={`Écrire à ${f.name}`} title="Envoyer un message" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--chip)] transition hover:bg-accent hover:text-accent-ink">
      <MessageCircle className="h-[18px] w-[18px]" />
    </button>
  );
  return (
    <>
      {live.length > 0 && (
        <Section kicker="En direct" title="En train d’écouter">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {live.map((f) => (
              <div key={f.id} className="glass relative isolate flex items-center gap-3 overflow-hidden rounded-3xl p-4">
                <div className="pointer-events-none absolute -left-8 -top-8 -z-10 h-28 w-28 rounded-full bg-accent/25 blur-2xl" />
                <PresenceAvatar p={f} size={52} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{f.name}</div>
                  <div className="flex items-center gap-1.5 truncate text-xs text-accent">
                    <span className="eq shrink-0">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className="truncate">{f.nowPlaying}</span>
                  </div>
                </div>
                {chat(f)}
              </div>
            ))}
          </div>
        </Section>
      )}
      <Section kicker="Ton cercle" title="Tous tes amis">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {friends.map((f) => (
            <div key={f.id} className="glass flex items-center gap-3 rounded-3xl p-3 pr-3.5 transition hover:bg-[var(--chip-hover)]">
              <Link to={`/u/${f.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                <PresenceAvatar p={f} size={52} />
                <div className="min-w-0">
                  <div className="truncate font-semibold">{f.name}</div>
                  <div className={cx('truncate text-xs', presenceOf(f) === 'offline' ? 'text-ink-3' : 'text-accent')}>{presenceText(f)}</div>
                </div>
              </Link>
              {chat(f)}
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}

function Requests() {
  const s = useSocial();
  if (!s.incoming.length && !s.outgoing.length) return <Empty icon={UserCheck} title="Aucune demande en attente" text="Les demandes d’amis que tu reçois et envoies apparaîtront ici." />;
  return (
    <>
      {s.incoming.length > 0 && (
        <Section kicker="À traiter" title="Demandes reçues">
          <div className="space-y-2">
            {s.incoming.map((r) => (
              <div key={r.id} className="glass flex items-center gap-3 rounded-3xl p-3">
                <Link to={`/u/${r.from.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar value={r.from.avatar} name={r.from.name} size={52} />
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{r.from.name}</div>
                    <div className="truncate text-xs text-ink-3">
                      @{r.from.username} · {timeAgo(r.at)}
                    </div>
                  </div>
                </Link>
                <Button icon={Check} className="!h-10 !px-4" onClick={() => s.accept(r.id)}>
                  Accepter
                </Button>
                <button aria-label="Refuser" title="Refuser" onClick={() => s.decline(r.id)} className="grid h-10 w-10 place-items-center rounded-full text-ink-3 transition hover:bg-[var(--chip)] hover:text-ink">
                  <X className="h-[18px] w-[18px]" />
                </button>
              </div>
            ))}
          </div>
        </Section>
      )}
      {s.outgoing.length > 0 && (
        <Section kicker="En attente" title="Demandes envoyées">
          <div className="space-y-2">
            {s.outgoing.map((r) => (
              <div key={r.id} className="flex items-center gap-3 rounded-2xl p-2.5 hover:bg-[var(--chip)]">
                <Link to={`/u/${r.to.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar value={r.to.avatar} name={r.to.name} size={44} />
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{r.to.name}</div>
                    <div className="truncate text-xs text-ink-3">Envoyée {timeAgo(r.at)}</div>
                  </div>
                </Link>
                <Button variant="ghost" className="!h-9 !px-4" onClick={() => s.cancel(r.id)}>
                  Annuler
                </Button>
              </div>
            ))}
          </div>
        </Section>
      )}
    </>
  );
}

function Suggestions() {
  const s = useSocial();
  const [list, setList] = useState(null);
  useEffect(() => {
    s.suggestions().then(setList).catch(() => setList([]));
  }, []); // eslint-disable-line
  if (!list)
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skel key={i} className="h-44 rounded-3xl" />
        ))}
      </div>
    );
  if (!list.length) return <Empty icon={Sparkles} title="Pas de suggestion pour l’instant" text="Cherche directement un pseudo dans la barre au-dessus." />;
  return (
    <Section kicker="Sur E-GE Vinyl" title="Des gens à découvrir">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {list.map((p) => (
          <div key={p.id} className="glass flex flex-col items-center rounded-3xl p-5 text-center">
            <Link to={`/u/${p.id}`} className="flex w-full flex-col items-center">
              <PresenceAvatar p={p} size={72} />
              <div className="mt-3 w-full truncate font-semibold">{p.name}</div>
              <div className="w-full truncate text-xs text-ink-3">@{p.username}</div>
            </Link>
            <div className="mt-4">
              <RelationButton p={p} />
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}
