import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { slimTrack } from '../lib/format';
import { useAuth } from './auth';
import { usePlayer } from './player';

// Amis, présence et messagerie. Disponible uniquement avec un compte (Supabase).
const Ctx = createContext(null);
const ONLINE_MS = 3 * 60e3; // vu il y a moins de 3 min = en ligne

const mapProfile = (p) =>
  p && {
    id: p.id,
    username: p.username || '',
    name: p.full_name || p.username || 'Mélomane',
    avatar: p.avatar_url || '',
    status: p.status || 'offline',
    nowPlaying: p.current_track || '',
    lastSeen: p.last_seen || null,
  };

// en ligne / en écoute, d'après la dernière activité
export const presenceOf = (p) => {
  if (!p) return 'offline';
  const fresh = p.lastSeen && Date.now() - new Date(p.lastSeen).getTime() < ONLINE_MS;
  if (!fresh || p.status === 'offline') return 'offline';
  return p.status === 'listening' && p.nowPlaying ? 'listening' : 'online';
};

const isMissingSchema = (e) => e && ['PGRST205', '42P01', '42703', 'PGRST204'].includes(e.code);

export function SocialProvider({ children }) {
  const { userId } = useAuth();
  const [links, setLinks] = useState([]); // lignes friendships
  const [profiles, setProfiles] = useState({}); // id → profil
  const [messages, setMessages] = useState([]); // tous mes messages (envoyés + reçus)
  const [schema, setSchema] = useState('unknown'); // ok | missing | unknown
  const activeChat = useRef(null); // conversation ouverte (pas de notification pour elle)
  const profilesRef = useRef({});
  profilesRef.current = profiles;

  const loadProfiles = useCallback(async (ids) => {
    const need = [...ids].filter(Boolean);
    if (!need.length) return;
    const { data } = await supabase.from('profiles').select('*').in('id', need);
    if (data?.length) setProfiles((m) => ({ ...m, ...Object.fromEntries(data.map((p) => [p.id, mapProfile(p)])) }));
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const [f, m, pr] = await Promise.all([
      supabase.from('friendships').select('*').or(`sender_id.eq.${userId},receiver_id.eq.${userId}`),
      supabase.from('messages').select('*').or(`sender_id.eq.${userId},receiver_id.eq.${userId}`).order('created_at', { ascending: true }).limit(1000),
      supabase.from('profiles').select('last_seen').eq('id', userId).limit(1),
    ]);
    setSchema(isMissingSchema(m.error) || isMissingSchema(pr.error) ? 'missing' : 'ok');
    setLinks(f.data || []);
    if (!m.error) setMessages(m.data || []);
    const ids = new Set();
    (f.data || []).forEach((r) => ids.add(r.sender_id === userId ? r.receiver_id : r.sender_id));
    (m.data || []).forEach((r) => ids.add(r.sender_id === userId ? r.receiver_id : r.sender_id));
    await loadProfiles(ids);
  }, [userId, loadProfiles]);

  // ---------- temps réel ----------
  useEffect(() => {
    if (!userId) {
      setLinks([]);
      setMessages([]);
      setProfiles({});
      return;
    }
    refresh();
    const ch = supabase
      .channel(`social-${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `receiver_id=eq.${userId}` }, async ({ new: msg }) => {
        setMessages((xs) => (xs.some((x) => x.id === msg.id) ? xs : [...xs, msg]));
        if (!profilesRef.current[msg.sender_id]) await loadProfiles([msg.sender_id]);
        if (activeChat.current !== msg.sender_id) {
          const who = profilesRef.current[msg.sender_id]?.name || 'Un ami';
          toast(`${who} : ${msg.track ? `🎵 ${msg.track.title}` : msg.body}`, { icon: '💬' });
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, ({ new: msg }) => {
        setMessages((xs) => xs.map((x) => (x.id === msg.id ? msg : x)));
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, ({ old }) => {
        setMessages((xs) => xs.filter((x) => x.id !== old.id));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, async (p) => {
        if (p.eventType === 'INSERT' && p.new.receiver_id === userId) {
          await loadProfiles([p.new.sender_id]);
          toast(`${profilesRef.current[p.new.sender_id]?.name || 'Quelqu’un'} t’a demandé en ami`, { icon: '👋' });
        }
        if (p.eventType === 'UPDATE' && p.new.status === 'accepted' && p.new.sender_id === userId) {
          toast(`${profilesRef.current[p.new.receiver_id]?.name || 'Ton ami'} a accepté ta demande`, { icon: '🎉' });
        }
        refresh();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles' }, ({ new: p }) => {
        if (profilesRef.current[p.id]) setProfiles((m) => ({ ...m, [p.id]: mapProfile(p) }));
      })
      .subscribe();
    const poll = setInterval(refresh, 90e3);
    return () => {
      clearInterval(poll);
      supabase.removeChannel(ch);
    };
  }, [userId, refresh, loadProfiles]);

  // ---------- présence : je signale que je suis là ----------
  useEffect(() => {
    if (!userId || schema !== 'ok') return;
    // last_seen à chaque battement ; et si mon statut est resté « offline » (défaut, ou onglet
    // fermé avant), je repasse « online » — sans écraser « listening » posé par le lecteur.
    const beat = () => {
      const now = new Date().toISOString();
      supabase.from('profiles').update({ last_seen: now }).eq('id', userId).then(() => {});
      supabase.from('profiles').update({ status: 'online', last_seen: now }).eq('id', userId).eq('status', 'offline').then(() => {});
    };
    const bye = () => supabase.from('profiles').update({ status: 'offline' }).eq('id', userId).then(() => {});
    const vis = () => (document.hidden ? null : beat());
    beat();
    const id = setInterval(beat, 60e3);
    window.addEventListener('pagehide', bye);
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(id);
      window.removeEventListener('pagehide', bye);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [userId, schema]);

  // ---------- présence : « en écoute » seulement pendant la lecture ----------
  const { isPlaying, current } = usePlayer();
  const nowPlaying = isPlaying && current ? `${current.title} — ${current.artist}` : null;
  const sentPlaying = useRef(undefined);
  useEffect(() => {
    if (!userId || schema !== 'ok') return;
    // petit délai : on ignore les pauses éclair entre deux titres
    const t = setTimeout(() => {
      if (sentPlaying.current === nowPlaying) return;
      sentPlaying.current = nowPlaying;
      supabase
        .from('profiles')
        .update(nowPlaying ? { status: 'listening', current_track: nowPlaying, last_seen: new Date().toISOString() } : { status: 'online', current_track: null, last_seen: new Date().toISOString() })
        .eq('id', userId)
        .then(() => {});
    }, nowPlaying ? 400 : 2500);
    return () => clearTimeout(t);
  }, [userId, schema, nowPlaying]);

  // ---------- dérivés ----------
  const other = useCallback((r) => (r.sender_id === userId ? r.receiver_id : r.sender_id), [userId]);
  const friends = useMemo(
    () =>
      links
        .filter((r) => r.status === 'accepted')
        .map((r) => profiles[other(r)])
        .filter(Boolean)
        .sort((a, b) => ['listening', 'online', 'offline'].indexOf(presenceOf(a)) - ['listening', 'online', 'offline'].indexOf(presenceOf(b)) || a.name.localeCompare(b.name)),
    [links, profiles, other]
  );
  const incoming = useMemo(() => links.filter((r) => r.status === 'pending' && r.receiver_id === userId).map((r) => ({ id: r.id, at: r.created_at, from: profiles[r.sender_id] })).filter((r) => r.from), [links, profiles, userId]);
  const outgoing = useMemo(() => links.filter((r) => r.status === 'pending' && r.sender_id === userId).map((r) => ({ id: r.id, at: r.created_at, to: profiles[r.receiver_id] })).filter((r) => r.to), [links, profiles, userId]);

  const conversations = useMemo(() => {
    const m = new Map();
    for (const msg of messages) {
      const o = other(msg);
      const c = m.get(o) || { id: o, last: null, unread: 0 };
      c.last = msg;
      if (msg.receiver_id === userId && !msg.read_at) c.unread++;
      m.set(o, c);
    }
    return [...m.values()].map((c) => ({ ...c, profile: profiles[c.id] })).sort((a, b) => new Date(b.last.created_at) - new Date(a.last.created_at));
  }, [messages, profiles, other, userId]);
  const unread = useMemo(() => conversations.reduce((n, c) => n + c.unread, 0), [conversations]);

  const relation = useCallback(
    (id) => {
      const r = links.find((x) => other(x) === id);
      if (!r) return 'none';
      if (r.status === 'accepted') return 'friends';
      return r.sender_id === userId ? 'sent' : 'received';
    },
    [links, userId, other]
  );
  const linkWith = useCallback((id) => links.find((x) => other(x) === id), [links, other]);

  // ---------- recherche ----------
  const searchUsers = useCallback(
    async (q) => {
      q = q.trim().replace(/^@/, '').replace(/[%,()]/g, '');
      if (q.length < 2) return [];
      const { data } = await supabase.from('profiles').select('*').or(`username.ilike.%${q}%,full_name.ilike.%${q}%`).neq('id', userId).limit(25);
      // les correspondances exactes du pseudo d'abord
      const lq = q.toLowerCase();
      return (data || [])
        .map(mapProfile)
        .sort((a, b) => (b.username.toLowerCase() === lq) - (a.username.toLowerCase() === lq) || (b.username.toLowerCase().startsWith(lq)) - (a.username.toLowerCase().startsWith(lq)));
    },
    [userId]
  );
  // suggestions : derniers inscrits avec qui je n'ai pas encore de lien
  const suggestions = useCallback(async () => {
    const { data } = await supabase.from('profiles').select('*').neq('id', userId).order('updated_at', { ascending: false }).limit(30);
    const known = new Set(links.map(other));
    return (data || []).map(mapProfile).filter((p) => p.username && !known.has(p.id)).slice(0, 12);
  }, [userId, links, other]);

  const getProfile = useCallback(async (id) => {
    const { data } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
    const p = mapProfile(data);
    if (p) setProfiles((m) => ({ ...m, [p.id]: p }));
    return p;
  }, []);

  const getRecentPlays = useCallback(async (id) => {
    const { data } = await supabase.from('listening_history').select('*').eq('user_id', id).order('played_at', { ascending: false }).limit(30);
    return data || [];
  }, []);

  // ---------- demandes d'amis ----------
  const addFriend = useCallback(
    async (id) => {
      const existing = links.find((x) => other(x) === id);
      if (existing?.status === 'pending' && existing.receiver_id === userId) {
        // il m'avait déjà demandé : on accepte directement
        await supabase.from('friendships').update({ status: 'accepted' }).eq('id', existing.id);
        toast.success('Vous êtes maintenant amis');
        return refresh();
      }
      if (existing) return;
      const tmp = { id: `tmp-${id}`, sender_id: userId, receiver_id: id, status: 'pending', created_at: new Date().toISOString() };
      setLinks((l) => [...l, tmp]);
      const { error } = await supabase.from('friendships').insert({ sender_id: userId, receiver_id: id, status: 'pending' });
      if (error) {
        setLinks((l) => l.filter((x) => x.id !== tmp.id));
        return toast.error(error.code === '23505' ? 'Une demande existe déjà' : 'Demande impossible pour le moment');
      }
      toast.success('Demande envoyée');
      refresh();
    },
    [links, other, userId, refresh]
  );

  const accept = useCallback(
    async (rowId) => {
      setLinks((l) => l.map((x) => (x.id === rowId ? { ...x, status: 'accepted' } : x)));
      const { error } = await supabase.from('friendships').update({ status: 'accepted' }).eq('id', rowId);
      if (error) toast.error('Impossible d’accepter');
      else toast.success('Nouvel ami ajouté');
      refresh();
    },
    [refresh]
  );

  const dropLink = useCallback(
    async (rowId) => {
      setLinks((l) => l.filter((x) => x.id !== rowId));
      await supabase.from('friendships').delete().eq('id', rowId);
      refresh();
    },
    [refresh]
  );
  const removeFriend = useCallback(
    async (id) => {
      const r = links.find((x) => other(x) === id);
      if (r) await dropLink(r.id);
    },
    [links, other, dropLink]
  );

  // ---------- messages ----------
  const sendMessage = useCallback(
    async (to, { body = '', track = null, replyTo = null } = {}) => {
      body = body.trim();
      if (!body && !track) return false;
      const row = { sender_id: userId, receiver_id: to, body: body || null, track: track ? slimTrack(track) : null, reply_to: replyTo };
      const tmpId = `tmp-${Math.random().toString(36).slice(2)}`;
      setMessages((xs) => [...xs, { ...row, id: tmpId, created_at: new Date().toISOString(), pending: true }]);
      const { data, error } = await supabase.from('messages').insert(row).select().single();
      if (error) {
        setMessages((xs) => xs.map((x) => (x.id === tmpId ? { ...x, pending: false, failed: true } : x)));
        toast.error(isMissingSchema(error) ? 'La messagerie n’est pas encore installée dans la base' : 'Message non envoyé');
        return false;
      }
      setMessages((xs) => xs.map((x) => (x.id === tmpId ? data : x)));
      return true;
    },
    [userId]
  );

  const shareTrack = useCallback(
    async (friendIds, t, message = '') => {
      const res = await Promise.all(friendIds.map((id) => sendMessage(id, { body: message, track: t })));
      const ok = res.filter(Boolean).length;
      if (ok) toast.success(ok > 1 ? `Envoyé à ${ok} amis` : 'Envoyé');
    },
    [sendMessage]
  );

  const markRead = useCallback(
    async (otherId) => {
      const ids = messages.filter((m) => m.sender_id === otherId && m.receiver_id === userId && !m.read_at).map((m) => m.id);
      if (!ids.length) return;
      const now = new Date().toISOString();
      setMessages((xs) => xs.map((x) => (ids.includes(x.id) ? { ...x, read_at: now } : x)));
      await supabase.from('messages').update({ read_at: now }).in('id', ids);
    },
    [messages, userId]
  );

  const react = useCallback(async (msgId, emoji) => {
    setMessages((xs) => xs.map((x) => (x.id === msgId ? { ...x, reaction: emoji } : x)));
    await supabase.from('messages').update({ reaction: emoji }).eq('id', msgId);
  }, []);

  const deleteMessage = useCallback(async (msgId) => {
    setMessages((xs) => xs.filter((x) => x.id !== msgId));
    await supabase.from('messages').delete().eq('id', msgId);
  }, []);

  const setActiveChat = useCallback((id) => {
    activeChat.current = id;
  }, []);

  const value = useMemo(
    () => ({
      enabled: !!userId,
      schema,
      friends,
      incoming,
      outgoing,
      profiles,
      messages,
      conversations,
      unread,
      relation,
      linkWith,
      searchUsers,
      suggestions,
      getProfile,
      getRecentPlays,
      addFriend,
      accept,
      decline: dropLink,
      cancel: dropLink,
      removeFriend,
      sendMessage,
      shareTrack,
      markRead,
      react,
      deleteMessage,
      setActiveChat,
      refresh,
    }),
    [userId, schema, friends, incoming, outgoing, profiles, messages, conversations, unread, relation, linkWith, searchUsers, suggestions, getProfile, getRecentPlays, addFriend, accept, dropLink, removeFriend, sendMessage, shareTrack, markRead, react, deleteMessage, setActiveChat, refresh]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSocial = () => useContext(Ctx);
