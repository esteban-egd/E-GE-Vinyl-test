import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, hasCloud } from '../lib/supabase';

// Profil unifié : { id, username, name, avatar, bio, banner, isLocal }
const LOCAL_KEY = 'egev.localProfile';
const Ctx = createContext(null);

const readLocal = () => {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null');
  } catch {
    return null;
  }
};

const fromRow = (row, user) => ({
  id: row?.id || user?.id,
  username: row?.username || user?.email?.split('@')[0] || '',
  name: row?.full_name || user?.user_metadata?.full_name || row?.username || 'Mélomane',
  avatar: row?.avatar_url || '',
  bio: user?.user_metadata?.bio || '',
  banner: user?.user_metadata?.banner || '',
  privacy: row?.privacy_likes || 'friends',
  email: user?.email || '',
  isLocal: false,
});

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined); // undefined = en cours
  const [profile, setProfile] = useState(null);
  const [local, setLocal] = useState(readLocal);

  // Session Supabase
  useEffect(() => {
    if (!hasCloud) {
      setSession(null);
      return;
    }
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .catch(() => setSession(null));
    const t = setTimeout(() => setSession((s) => (s === undefined ? null : s)), 6000);
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => {
      clearTimeout(t);
      data.subscription.unsubscribe();
    };
  }, []);

  // Profil distant
  useEffect(() => {
    const user = session?.user;
    if (!user) return setProfile(null);
    let alive = true;
    (async () => {
      let row = null;
      try {
        ({ data: row } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle());
      } catch {
        // serveur injoignable : on garde un profil minimal plutôt que de bloquer l'app
        if (alive) setProfile(fromRow(null, user));
        return;
      }
      if (!row) {
        const username = (user.user_metadata?.username || user.email.split('@')[0]).toLowerCase().replace(/[^a-z0-9_]/g, '');
        const { data } = await supabase
          .from('profiles')
          .upsert({ id: user.id, username, full_name: user.user_metadata?.full_name || username })
          .select()
          .maybeSingle();
        row = data;
      }
      if (alive) setProfile(fromRow(row, user));
    })();
    return () => {
      alive = false;
    };
  }, [session]);

  const startLocal = useCallback((name = 'Mélomane') => {
    const p = { id: 'local', username: name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9_]/g, '') || 'invite', name, avatar: 'preset:capybara', bio: '', banner: '', isLocal: true };
    localStorage.setItem(LOCAL_KEY, JSON.stringify(p));
    setLocal(p);
  }, []);

  const signIn = useCallback(async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  const signUp = useCallback(async (email, password, name) => {
    const username = name.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24) || email.split('@')[0];
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name, username } },
    });
    if (error) throw error;
    return { needsConfirm: !data.session };
  }, []);

  const resetPassword = useCallback(async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    if (session) await supabase.auth.signOut();
    localStorage.removeItem(LOCAL_KEY);
    setLocal(null);
  }, [session]);

  const updateProfile = useCallback(
    async (patch) => {
      if (!session) {
        const p = { ...local, ...patch };
        localStorage.setItem(LOCAL_KEY, JSON.stringify(p));
        setLocal(p);
        return;
      }
      const row = {};
      if ('name' in patch) row.full_name = patch.name;
      if ('username' in patch) row.username = patch.username;
      if ('avatar' in patch) row.avatar_url = patch.avatar;
      if ('privacy' in patch) Object.assign(row, { privacy_likes: patch.privacy, privacy_playlists: patch.privacy, privacy_artists: patch.privacy });
      if (Object.keys(row).length) {
        const { error } = await supabase.from('profiles').update(row).eq('id', session.user.id);
        if (error) throw error;
      }
      if ('bio' in patch || 'banner' in patch) {
        await supabase.auth.updateUser({ data: { bio: patch.bio ?? profile.bio, banner: patch.banner ?? profile.banner } });
      }
      setProfile((p) => ({ ...p, ...patch }));
    },
    [session, local, profile]
  );

  const me = session ? profile : local;
  const value = useMemo(
    () => ({
      loading: session === undefined || (session && !profile),
      me,
      userId: session?.user?.id || null, // id cloud (null en local)
      isCloud: !!session,
      hasCloud,
      startLocal,
      signIn,
      signUp,
      signOut,
      resetPassword,
      updateProfile,
    }),
    [session, profile, me, startLocal, signIn, signUp, signOut, resetPassword, updateProfile]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
