import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { db, kv } from '../lib/db';
import { supabase } from '../lib/supabase';
import { slimTrack, uid } from '../lib/format';
import { useAuth } from './auth';

// Bibliothèque : favoris, playlists, artistes suivis, historique.
// IndexedDB = source locale (marche hors-ligne) ; Supabase = synchro quand connecté.
const Ctx = createContext(null);

const trackToRow = (t) => ({ video_id: t.id, title: t.title, artist: t.artist, thumbnail: t.cover, album: t.album || '' });
const rowToTrack = (r) => ({
  id: r.video_id,
  deezerId: /^dz\d+$/.test(r.video_id) ? Number(r.video_id.slice(2)) : null,
  title: r.title,
  artist: r.artist,
  cover: r.thumbnail,
  album: r.album || '',
  duration: 0,
});

const quiet = (p) =>
  Promise.resolve(p)
    .then((r) => r?.error && console.warn('[sync]', r.error.message))
    .catch((e) => console.warn('[sync]', e));

export function LibraryProvider({ children }) {
  const { userId, me } = useAuth();
  const [likes, setLikes] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [artists, setArtists] = useState([]);
  const [history, setHistory] = useState([]);
  const [ready, setReady] = useState(false);
  const owner = userId || (me ? 'local' : null);
  const uidRef = useRef(userId);
  uidRef.current = userId;

  const loadLocal = useCallback(async () => {
    const [l, p, a, h] = await Promise.all([
      db.likes.orderBy('likedAt').reverse().toArray(),
      db.playlists.orderBy('updatedAt').reverse().toArray(),
      db.artists.orderBy('followedAt').reverse().toArray(),
      db.history.orderBy('playedAt').reverse().limit(300).toArray(),
    ]);
    setLikes(l);
    setPlaylists(p);
    setArtists(a);
    setHistory(h);
  }, []);

  // Changement de compte : on vide la bibliothèque locale puis on récupère celle du cloud
  useEffect(() => {
    if (!owner) return;
    let alive = true;
    (async () => {
      const prev = await kv.get('owner');
      if (prev && prev !== owner && !(prev === 'local' && owner !== 'local')) {
        await Promise.all([db.likes.clear(), db.playlists.clear(), db.artists.clear(), db.history.clear()]);
      }
      await kv.set('owner', owner);
      if (userId) await pullCloud(userId, prev === 'local');
      if (alive) {
        await loadLocal();
        setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [owner]); // eslint-disable-line

  async function pullCloud(id, pushLocal) {
    try {
      const [{ data: l }, { data: p }, { data: a }] = await Promise.all([
        supabase.from('likes').select('*').eq('user_id', id).order('created_at', { ascending: false }),
        supabase.from('playlists').select('*, playlist_tracks(*)').eq('user_id', id),
        supabase.from('followed_artists').select('*').eq('user_id', id),
      ]);
      // Ce qui existait en local avant connexion part vers le compte
      if (pushLocal) {
        const localLikes = await db.likes.toArray();
        const have = new Set((l || []).map((r) => r.video_id));
        const missing = localLikes.filter((t) => !have.has(t.id));
        if (missing.length) await quiet(supabase.from('likes').upsert(missing.map((t) => ({ ...trackToRow(t), user_id: id }))));
      }
      await db.transaction('rw', db.likes, db.playlists, db.artists, async () => {
        for (const r of l || []) await db.likes.put({ ...rowToTrack(r), likedAt: new Date(r.created_at).getTime() });
        for (const r of p || [])
          await db.playlists.put({
            id: r.id,
            name: r.name,
            cover: r.cover || '',
            description: '',
            tracks: (r.playlist_tracks || []).sort((x, y) => (x.position ?? 0) - (y.position ?? 0)).map(rowToTrack),
            updatedAt: new Date(r.updated_at || r.created_at).getTime(),
          });
        // followed_artists n'a pas de colonne id : l'id Deezer est rangé dans « genre »
        for (const r of a || [])
          await db.artists.put({ id: Number(r.genre) || r.name, name: r.name, picture: r.avatar || '', followedAt: new Date(r.created_at).getTime() });
      });
    } catch (e) {
      console.warn('[sync] pull', e);
    }
  }

  // ---------- favoris ----------
  const likedIds = useMemo(() => new Set(likes.map((t) => t.id)), [likes]);
  const isLiked = useCallback((t) => !!t && likedIds.has(t.id), [likedIds]);

  const toggleLike = useCallback(
    async (track) => {
      if (!track) return;
      const t = slimTrack(track);
      if (likedIds.has(t.id)) {
        setLikes((ls) => ls.filter((x) => x.id !== t.id));
        await db.likes.delete(t.id);
        if (uidRef.current) quiet(supabase.from('likes').delete().eq('user_id', uidRef.current).eq('video_id', t.id));
      } else {
        const row = { ...t, likedAt: Date.now() };
        setLikes((ls) => [row, ...ls]);
        await db.likes.put(row);
        if (uidRef.current) quiet(supabase.from('likes').upsert({ ...trackToRow(t), user_id: uidRef.current }));
        toast('Ajouté à tes favoris', { icon: '♥' });
      }
    },
    [likedIds]
  );

  // ---------- playlists ----------
  const savePlaylist = useCallback(async (pl, { syncTracks = false } = {}) => {
    const next = { ...pl, updatedAt: Date.now() };
    setPlaylists((ps) => [next, ...ps.filter((p) => p.id !== pl.id)]);
    await db.playlists.put(next);
    const id = uidRef.current;
    if (id) {
      await quiet(supabase.from('playlists').upsert({ id: pl.id, user_id: id, name: pl.name, cover: pl.cover || null, updated_at: new Date().toISOString() }));
      if (syncTracks) {
        await quiet(supabase.from('playlist_tracks').delete().eq('playlist_id', pl.id));
        if (pl.tracks.length)
          await quiet(supabase.from('playlist_tracks').insert(pl.tracks.map((t, i) => ({ ...trackToRow(t), playlist_id: pl.id, position: i }))));
      }
    }
    return next;
  }, []);

  const createPlaylist = useCallback(
    async (name, tracks = []) => {
      const pl = { id: uid(), name: name.trim() || 'Nouvelle playlist', description: '', cover: '', tracks: tracks.map(slimTrack) };
      await savePlaylist(pl, { syncTracks: tracks.length > 0 });
      toast.success(`Playlist « ${pl.name} » créée`);
      return pl;
    },
    [savePlaylist]
  );

  const addToPlaylist = useCallback(
    async (plId, track) => {
      const pl = playlists.find((p) => p.id === plId);
      if (!pl) return;
      if (pl.tracks.some((t) => t.id === track.id)) return toast('Déjà dans cette playlist');
      await savePlaylist({ ...pl, tracks: [...pl.tracks, slimTrack(track)] });
      if (uidRef.current)
        quiet(supabase.from('playlist_tracks').insert({ ...trackToRow(track), playlist_id: plId, position: pl.tracks.length }));
      toast.success(`Ajouté à « ${pl.name} »`);
    },
    [playlists, savePlaylist]
  );

  const updatePlaylist = useCallback(
    async (plId, patch) => {
      const pl = playlists.find((p) => p.id === plId);
      if (pl) await savePlaylist({ ...pl, ...patch }, { syncTracks: 'tracks' in patch });
    },
    [playlists, savePlaylist]
  );

  const deletePlaylist = useCallback(async (plId) => {
    setPlaylists((ps) => ps.filter((p) => p.id !== plId));
    await db.playlists.delete(plId);
    if (uidRef.current) quiet(supabase.from('playlists').delete().eq('id', plId));
  }, []);

  // ---------- artistes ----------
  const followedIds = useMemo(() => new Set(artists.map((a) => a.id)), [artists]);
  const isFollowing = useCallback((id) => followedIds.has(id), [followedIds]);
  const toggleFollow = useCallback(
    async (a) => {
      if (followedIds.has(a.id)) {
        setArtists((as) => as.filter((x) => x.id !== a.id));
        await db.artists.delete(a.id);
        if (uidRef.current) quiet(supabase.from('followed_artists').delete().eq('user_id', uidRef.current).eq('name', a.name));
      } else {
        const row = { id: a.id, name: a.name, picture: a.picture || a.pictureSmall || '', followedAt: Date.now() };
        setArtists((as) => [row, ...as]);
        await db.artists.put(row);
        if (uidRef.current)
          quiet(supabase.from('followed_artists').upsert({ user_id: uidRef.current, name: a.name, avatar: row.picture, genre: String(a.id) }));
      }
    },
    [followedIds]
  );

  // ---------- historique ----------
  const logPlay = useCallback(async (track) => {
    const row = { ...slimTrack(track), playedAt: Date.now() };
    setHistory((h) => [row, ...h.filter((x) => x.id !== row.id)].slice(0, 300));
    await db.history.add(row);
    const id = uidRef.current;
    if (id) {
      quiet(
        supabase.from('listening_history').insert({
          user_id: id,
          track_id: row.id,
          video_id: row.videoId || row.id,
          title: row.title,
          artist: row.artist,
          thumbnail: row.cover,
          played_at: new Date().toISOString(),
        })
      );
      // le statut « en écoute » est géré par SocialProvider, d'après l'état du lecteur
    }
  }, []);

  const clearHistory = useCallback(async () => {
    setHistory([]);
    await db.history.clear();
  }, []);

  // historique dédoublonné par titre (récemment joués)
  const recent = useMemo(() => {
    const seen = new Set();
    return history.filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)));
  }, [history]);

  // Top artistes calculé depuis l'historique
  const topArtists = useMemo(() => {
    const m = new Map();
    for (const t of history) {
      const k = t.artistId || t.artist;
      const e = m.get(k) || { id: t.artistId, name: t.artist, cover: t.cover, plays: 0 };
      e.plays++;
      m.set(k, e);
    }
    return [...m.values()].sort((a, b) => b.plays - a.plays).slice(0, 10);
  }, [history]);

  // Mode invité : on peut écouter, pas enregistrer (favoris, playlists, abonnements)
  const guest = !userId;
  const members = useCallback(
    (fn, what) =>
      (...args) => {
        if (guest) {
          window.dispatchEvent(new CustomEvent('egev:members-only', { detail: what }));
          return null;
        }
        return fn(...args);
      },
    [guest]
  );

  const value = useMemo(
    () => ({
      ready,
      guest,
      likes,
      isLiked,
      toggleLike: members(toggleLike, 'like'),
      playlists,
      createPlaylist: members(createPlaylist, 'playlist'),
      addToPlaylist: members(addToPlaylist, 'playlist'),
      updatePlaylist,
      deletePlaylist,
      artists,
      isFollowing,
      toggleFollow: members(toggleFollow, 'follow'),
      history,
      recent,
      topArtists,
      logPlay,
      clearHistory,
    }),
    [ready, guest, members, likes, isLiked, toggleLike, playlists, createPlaylist, addToPlaylist, updatePlaylist, deletePlaylist, artists, isFollowing, toggleFollow, history, recent, topArtists, logPlay, clearHistory]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useLibrary = () => useContext(Ctx);
