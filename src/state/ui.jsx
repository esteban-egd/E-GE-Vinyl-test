import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Heart, ListEnd, ListPlus, ListStart, Plus, Send, User, Disc3 } from 'lucide-react';
import { Avatar, Button, Cover, Field, Menu, Sheet, cx } from '../components/ui/primitives';
import { useLibrary } from './library';
import { usePlayer } from './player';
import { useSocial } from './social';
import { useAuth } from './auth';

// Feuilles et menus globaux : « ajouter à une playlist », « partager », menu d'un titre.
const Ctx = createContext(null);

export function UIProvider({ children }) {
  const [menu, setMenu] = useState(null); // { anchor, track, extra }
  const [addTrack, setAddTrack] = useState(null);
  const [shareTrack, setShareTrack] = useState(null);
  const [gate, setGate] = useState(null);
  useEffect(() => {
    const on = (e) => setGate(e.detail || 'generic');
    window.addEventListener('egev:members-only', on);
    return () => window.removeEventListener('egev:members-only', on);
  }, []);

  const lib = useLibrary();
  const player = usePlayer();
  const social = useSocial();
  const { isCloud } = useAuth();
  const navigate = useNavigate();

  const openMenu = useCallback((anchor, track, extra = []) => setMenu({ anchor, track, extra }), []);

  const menuItems = useMemo(() => {
    if (!menu) return [];
    const t = menu.track;
    return [
      { label: 'Lire ensuite', icon: ListStart, onClick: () => player.addNext(t) },
      { label: 'Ajouter à la file', icon: ListEnd, onClick: () => player.addToQueue(t) },
      { label: 'Ajouter à une playlist', icon: ListPlus, onClick: () => (lib.guest ? setGate('playlist') : setAddTrack(t)) },
      { label: lib.isLiked(t) ? 'Retirer des favoris' : 'Ajouter aux favoris', icon: Heart, onClick: () => lib.toggleLike(t) },
      { label: 'Envoyer à un ami', icon: Send, onClick: () => (isCloud ? setShareTrack(t) : setGate('friends')) },
      '-',
      t.artistId && { label: 'Voir l’artiste', icon: User, onClick: () => navigate(`/artist/${t.artistId}`) },
      t.albumId && { label: 'Voir l’album', icon: Disc3, onClick: () => navigate(`/album/${t.albumId}`) },
      ...(menu.extra || []),
    ];
  }, [menu, lib, player, isCloud, navigate]);

  const value = useMemo(
    () => ({
      openMenu,
      addToPlaylist: (t) => (lib.guest ? setGate('playlist') : setAddTrack(t)),
      share: (t) => (isCloud ? setShareTrack(t) : setGate('friends')),
      membersOnly: setGate,
    }),
    [openMenu, lib.guest, isCloud]
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {menu && <Menu anchor={menu.anchor} items={menuItems} onClose={() => setMenu(null)} />}
      <AddToPlaylistSheet track={addTrack} onClose={() => setAddTrack(null)} />
      <MembersOnlySheet what={gate} onClose={() => setGate(null)} />
      {social.enabled && <ShareSheet track={shareTrack} onClose={() => setShareTrack(null)} />}
    </Ctx.Provider>
  );
}

function AddToPlaylistSheet({ track, onClose }) {
  const { playlists, addToPlaylist, createPlaylist } = useLibrary();
  const [name, setName] = useState('');
  return (
    <Sheet open={!!track} onClose={onClose} title="Ajouter à une playlist">
      <form
        className="mb-4 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          await createPlaylist(name, [track]);
          setName('');
          onClose();
        }}
      >
        <div className="flex-1">
          <Field placeholder="Nouvelle playlist…" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <Button type="submit" icon={Plus} disabled={!name.trim()}>
          Créer
        </Button>
      </form>
      <div className="space-y-1">
        {playlists.map((p) => {
          const has = track && p.tracks.some((t) => t.id === track.id);
          return (
            <button
              key={p.id}
              disabled={has}
              onClick={() => (addToPlaylist(p.id, track), onClose())}
              className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-[var(--chip)] disabled:opacity-50"
            >
              <Cover src={p.cover || p.tracks[0]?.cover} className="h-11 w-11" rounded="rounded-lg" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{p.name}</div>
                <div className="text-xs text-ink-3">{p.tracks.length} titres</div>
              </div>
              {has && <Check className="h-4 w-4 text-accent" />}
            </button>
          );
        })}
        {!playlists.length && <p className="py-6 text-center text-sm text-ink-3">Aucune playlist pour l’instant.</p>}
      </div>
    </Sheet>
  );
}

function ShareSheet({ track, onClose }) {
  const { friends, shareTrack } = useSocial();
  const [sel, setSel] = useState([]);
  const [msg, setMsg] = useState('');
  const close = () => (setSel([]), setMsg(''), onClose());
  return (
    <Sheet open={!!track} onClose={close} title="Envoyer à un ami">
      {track && (
        <div className="glass-soft mb-4 flex items-center gap-3 rounded-2xl p-2">
          <Cover src={track.cover} className="h-12 w-12" rounded="rounded-lg" />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{track.title}</div>
            <div className="truncate text-xs text-ink-2">{track.artist}</div>
          </div>
        </div>
      )}
      {friends.length ? (
        <>
          <div className="mb-4 grid grid-cols-4 gap-3">
            {friends.map((f) => {
              const on = sel.includes(f.id);
              return (
                <button key={f.id} onClick={() => setSel((s) => (on ? s.filter((x) => x !== f.id) : [...s, f.id]))} className="flex flex-col items-center gap-1.5">
                  <div className={cx('rounded-full p-0.5 transition', on ? 'bg-accent' : 'bg-transparent')}>
                    <Avatar value={f.avatar} name={f.name} size={52} />
                  </div>
                  <span className="w-full truncate text-center text-xs">{f.name}</span>
                </button>
              );
            })}
          </div>
          <Field placeholder="Un petit mot (facultatif)" value={msg} onChange={(e) => setMsg(e.target.value)} />
          <Button className="mt-4 w-full" icon={Send} disabled={!sel.length} onClick={async () => (await shareTrack(sel, track, msg), close())}>
            Envoyer
          </Button>
        </>
      ) : (
        <p className="py-6 text-center text-sm text-ink-3">Ajoute des amis depuis l’onglet Amis pour leur envoyer des sons.</p>
      )}
    </Sheet>
  );
}

export const useUI = () => useContext(Ctx);

const GATE_TEXT = {
  like: ['Garde tes coups de cœur', 'Crée un compte pour liker des titres et les retrouver partout.'],
  playlist: ['Tes playlists, partout', 'Crée un compte pour faire des playlists et les synchroniser sur tous tes appareils.'],
  follow: ['Suis tes artistes', 'Crée un compte pour suivre des artistes et voir leurs sorties.'],
  friends: ['Écoute avec tes amis', 'Crée un compte pour ajouter des amis, voir ce qu’ils écoutent et leur envoyer des sons.'],
  profile: ['Ton profil', 'Crée un compte pour personnaliser ton profil : avatar, bannière, bio.'],
  generic: ['Réservé aux membres', 'Crée un compte gratuit pour débloquer toute l’app.'],
};

function MembersOnlySheet({ what, onClose }) {
  const { signOut } = useAuth();
  const [title, text] = GATE_TEXT[what] || GATE_TEXT.generic;
  const perks = [
    [Heart, 'Favoris et artistes suivis'],
    [ListPlus, 'Playlists synchronisées'],
    [Send, 'Amis et partage de sons'],
    [User, 'Profil personnalisé'],
  ];
  return (
    <Sheet open={!!what} onClose={onClose} title={title}>
      <div className="relative overflow-hidden rounded-2xl p-1">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-accent opacity-25 blur-3xl" />
        <p className="relative text-ink-2">{text}</p>
        <ul className="relative mt-5 grid grid-cols-2 gap-2">
          {perks.map(([I, l]) => (
            <li key={l} className="chip flex items-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-medium">
              <I className="h-4 w-4 shrink-0 text-accent" />
              {l}
            </li>
          ))}
        </ul>
        <div className="relative mt-6 flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={onClose}>
            Plus tard
          </Button>
          <Button
            className="flex-1"
            onClick={() => {
              onClose();
              signOut();
            }}
          >
            Se connecter
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
