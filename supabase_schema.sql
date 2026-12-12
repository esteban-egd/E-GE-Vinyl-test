-- E-GE Vinyl : schéma Supabase complet (idempotent, peut être relancé sans risque).
-- À exécuter dans l'éditeur SQL de Supabase.

-- ---------- Profils ----------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  username TEXT UNIQUE,
  full_name TEXT,
  avatar_url TEXT,
  privacy_likes TEXT DEFAULT 'friends',
  privacy_playlists TEXT DEFAULT 'friends',
  privacy_artists TEXT DEFAULT 'friends',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'offline';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS current_track TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_seen TIMESTAMPTZ;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
-- anciennes politiques en double (créées par une version précédente de l'app)
DROP POLICY IF EXISTS "Public profiles are viewable by everyone." ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile." ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile." ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT WITH CHECK ((select auth.uid()) = id);
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING ((select auth.uid()) = id) WITH CHECK ((select auth.uid()) = id);

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
SET search_path = '' AS $$
BEGIN
  INSERT INTO public.profiles (id, username, full_name, avatar_url)
  VALUES (new.id, new.raw_user_meta_data->>'username', new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url')
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
-- fonction de trigger uniquement : pas appelable via l'API
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ---------- Bibliothèque ----------
CREATE TABLE IF NOT EXISTS public.likes (
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  video_id TEXT NOT NULL,          -- id du titre (ex. « dz12345 » pour Deezer)
  title TEXT, artist TEXT, thumbnail TEXT, album TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, video_id)
);
CREATE TABLE IF NOT EXISTS public.playlists (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  cover TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.playlist_tracks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  playlist_id UUID REFERENCES public.playlists(id) ON DELETE CASCADE,
  video_id TEXT NOT NULL,
  title TEXT, artist TEXT, thumbnail TEXT,
  position INT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.playlist_tracks ADD COLUMN IF NOT EXISTS album TEXT;
CREATE TABLE IF NOT EXISTS public.followed_artists (
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  avatar TEXT,
  genre TEXT,                      -- contient l'id Deezer de l'artiste
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, name)
);
CREATE TABLE IF NOT EXISTS public.listening_history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  track_id TEXT, video_id TEXT,
  title TEXT, artist TEXT, thumbnail TEXT,
  played_at TIMESTAMPTZ DEFAULT NOW()
);

-- Mise à niveau des tables créées par une ancienne version de l'app
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS privacy_likes TEXT DEFAULT 'friends';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS privacy_playlists TEXT DEFAULT 'friends';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS privacy_artists TEXT DEFAULT 'friends';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.likes ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE public.likes ADD COLUMN IF NOT EXISTS artist TEXT;
ALTER TABLE public.likes ADD COLUMN IF NOT EXISTS thumbnail TEXT;
ALTER TABLE public.likes ADD COLUMN IF NOT EXISTS album TEXT;
ALTER TABLE public.likes ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.playlists ADD COLUMN IF NOT EXISTS cover TEXT;
ALTER TABLE public.playlists ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.playlist_tracks ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE public.playlist_tracks ADD COLUMN IF NOT EXISTS artist TEXT;
ALTER TABLE public.playlist_tracks ADD COLUMN IF NOT EXISTS thumbnail TEXT;
ALTER TABLE public.playlist_tracks ADD COLUMN IF NOT EXISTS position INT;
ALTER TABLE public.followed_artists ADD COLUMN IF NOT EXISTS avatar TEXT;
ALTER TABLE public.followed_artists ADD COLUMN IF NOT EXISTS genre TEXT;
ALTER TABLE public.listening_history ADD COLUMN IF NOT EXISTS track_id TEXT;
ALTER TABLE public.listening_history ADD COLUMN IF NOT EXISTS video_id TEXT;
ALTER TABLE public.listening_history ADD COLUMN IF NOT EXISTS thumbnail TEXT;

ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playlist_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.followed_artists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listening_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lecture des likes par proprietaire" ON public.likes;
DROP POLICY IF EXISTS "Ajout de likes par proprietaire" ON public.likes;
DROP POLICY IF EXISTS "Suppression de likes par proprietaire" ON public.likes;
DROP POLICY IF EXISTS "Users can manage their own likes" ON public.likes;
CREATE POLICY "Users can manage their own likes" ON public.likes FOR ALL USING ((select auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users can manage their own playlists" ON public.playlists;
CREATE POLICY "Users can manage their own playlists" ON public.playlists FOR ALL USING ((select auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users can manage tracks in their playlists" ON public.playlist_tracks;
CREATE POLICY "Users can manage tracks in their playlists" ON public.playlist_tracks FOR ALL
  USING (EXISTS (SELECT 1 FROM public.playlists WHERE id = playlist_id AND user_id = (select auth.uid())));
DROP POLICY IF EXISTS "Users can manage their own followed artists" ON public.followed_artists;
CREATE POLICY "Users can manage their own followed artists" ON public.followed_artists FOR ALL USING ((select auth.uid()) = user_id);

-- ---------- Amis ----------
CREATE TABLE IF NOT EXISTS public.friendships (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,   -- demandeur
  receiver_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, -- destinataire
  status TEXT DEFAULT 'pending',                                -- pending | accepted
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
-- anciennes politiques en double ; certaines laissaient le demandeur accepter sa propre demande
DROP POLICY IF EXISTS "Envoi de demande" ON public.friendships;
DROP POLICY IF EXISTS "Lecture des amis" ON public.friendships;
DROP POLICY IF EXISTS "Mise a jour statut demande" ON public.friendships;
DROP POLICY IF EXISTS "Suppression ami" ON public.friendships;
DROP POLICY IF EXISTS "delete_friendships" ON public.friendships;
DROP POLICY IF EXISTS "insertion_friendships" ON public.friendships;
DROP POLICY IF EXISTS "lecture_friendships" ON public.friendships;
DROP POLICY IF EXISTS "update_friendships" ON public.friendships;
DROP POLICY IF EXISTS "See own friendships" ON public.friendships;
CREATE POLICY "See own friendships" ON public.friendships FOR SELECT USING ((select auth.uid()) IN (sender_id, receiver_id));
DROP POLICY IF EXISTS "Send friend requests" ON public.friendships;
-- une demande part toujours « en attente » : impossible de s'auto-déclarer ami
CREATE POLICY "Send friend requests" ON public.friendships FOR INSERT
  WITH CHECK ((select auth.uid()) = sender_id AND sender_id <> receiver_id AND status = 'pending');
DROP POLICY IF EXISTS "Accept friend requests" ON public.friendships;
CREATE POLICY "Accept friend requests" ON public.friendships FOR UPDATE
  USING ((select auth.uid()) = receiver_id) WITH CHECK ((select auth.uid()) = receiver_id);
-- seul le statut peut changer (pas de détournement de sender_id)
REVOKE UPDATE ON public.friendships FROM anon, authenticated;
GRANT UPDATE (status) ON public.friendships TO authenticated;
CREATE INDEX IF NOT EXISTS friendships_receiver_idx ON public.friendships (receiver_id);
DROP POLICY IF EXISTS "Remove friendships" ON public.friendships;
CREATE POLICY "Remove friendships" ON public.friendships FOR DELETE USING ((select auth.uid()) IN (sender_id, receiver_id));

-- Historique : visible par soi-même et par ses amis (sauf profil privé)
CREATE INDEX IF NOT EXISTS listening_history_user_idx ON public.listening_history (user_id, played_at DESC);
DROP POLICY IF EXISTS "Own history" ON public.listening_history;
DROP POLICY IF EXISTS "Own history insert" ON public.listening_history;
DROP POLICY IF EXISTS "Own history update" ON public.listening_history;
DROP POLICY IF EXISTS "Own history delete" ON public.listening_history;
CREATE POLICY "Own history insert" ON public.listening_history FOR INSERT WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Own history update" ON public.listening_history FOR UPDATE USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Own history delete" ON public.listening_history FOR DELETE USING ((select auth.uid()) = user_id);
DROP POLICY IF EXISTS "Friends can read history" ON public.listening_history;
CREATE POLICY "Friends can read history" ON public.listening_history FOR SELECT USING (
  (select auth.uid()) = user_id
  OR EXISTS (
    SELECT 1 FROM public.friendships f
    JOIN public.profiles p ON p.id = listening_history.user_id
    WHERE f.status = 'accepted' AND p.privacy_likes <> 'private'
      AND ((f.sender_id = (select auth.uid()) AND f.receiver_id = listening_history.user_id)
        OR (f.receiver_id = (select auth.uid()) AND f.sender_id = listening_history.user_id))
  )
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = listening_history.user_id AND p.privacy_likes = 'public')
);

-- ---------- Sons partagés ----------
CREATE TABLE IF NOT EXISTS public.shared_tracks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  receiver_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  video_id TEXT, title TEXT, artist TEXT, thumbnail TEXT,
  message TEXT,
  is_liked BOOLEAN DEFAULT false,
  reply_to_id UUID REFERENCES public.shared_tracks(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.shared_tracks ADD COLUMN IF NOT EXISTS message TEXT;
ALTER TABLE public.shared_tracks ADD COLUMN IF NOT EXISTS is_liked BOOLEAN DEFAULT false;
ALTER TABLE public.shared_tracks ADD COLUMN IF NOT EXISTS reply_to_id UUID REFERENCES public.shared_tracks(id) ON DELETE SET NULL;
ALTER TABLE public.shared_tracks ADD COLUMN IF NOT EXISTS thumbnail TEXT;
ALTER TABLE public.shared_tracks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "insertion_shared_tracks" ON public.shared_tracks;
DROP POLICY IF EXISTS "lecture_shared_tracks" ON public.shared_tracks;
CREATE INDEX IF NOT EXISTS shared_tracks_sender_idx ON public.shared_tracks (sender_id);
CREATE INDEX IF NOT EXISTS shared_tracks_receiver_idx ON public.shared_tracks (receiver_id);
CREATE INDEX IF NOT EXISTS shared_tracks_reply_idx ON public.shared_tracks (reply_to_id);
DROP POLICY IF EXISTS "Users can insert shared tracks they send" ON public.shared_tracks;
CREATE POLICY "Users can insert shared tracks they send" ON public.shared_tracks FOR INSERT WITH CHECK ((select auth.uid()) = sender_id);
DROP POLICY IF EXISTS "Users can view shared tracks they sent or received" ON public.shared_tracks;
CREATE POLICY "Users can view shared tracks they sent or received" ON public.shared_tracks FOR SELECT USING ((select auth.uid()) IN (sender_id, receiver_id));
DROP POLICY IF EXISTS "Users can update shared tracks they sent or received" ON public.shared_tracks;
CREATE POLICY "Users can update shared tracks they sent or received" ON public.shared_tracks FOR UPDATE USING ((select auth.uid()) IN (sender_id, receiver_id));
DROP POLICY IF EXISTS "Users can delete shared tracks they sent" ON public.shared_tracks;
CREATE POLICY "Users can delete shared tracks they sent" ON public.shared_tracks FOR DELETE USING ((select auth.uid()) = sender_id);

-- Temps réel pour les notifications de sons reçus / demandes d'amis
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.shared_tracks;
EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.friendships;
EXCEPTION WHEN others THEN NULL; END $$;

-- ---------- Amitiés : une seule relation par paire ----------
-- (supprime d'abord les doublons éventuels créés par l'ancienne app)
DELETE FROM public.friendships a USING public.friendships b
  WHERE a.ctid < b.ctid
    AND LEAST(a.sender_id, a.receiver_id) = LEAST(b.sender_id, b.receiver_id)
    AND GREATEST(a.sender_id, a.receiver_id) = GREATEST(b.sender_id, b.receiver_id);
CREATE UNIQUE INDEX IF NOT EXISTS friendships_pair_idx
  ON public.friendships (LEAST(sender_id, receiver_id), GREATEST(sender_id, receiver_id));

-- ---------- Messagerie ----------
-- Un message = du texte, un son (track en JSON), ou les deux.
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body TEXT,
  track JSONB,
  reply_to UUID REFERENCES public.messages(id) ON DELETE SET NULL,
  reaction TEXT,                 -- réaction du destinataire (ex. ❤️)
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CHECK (body IS NOT NULL OR track IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS messages_pair_idx ON public.messages (sender_id, receiver_id, created_at DESC);
CREATE INDEX IF NOT EXISTS messages_receiver_idx ON public.messages (receiver_id, read_at);
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read own messages" ON public.messages;
CREATE POLICY "Read own messages" ON public.messages FOR SELECT USING ((select auth.uid()) IN (sender_id, receiver_id));
-- on n'écrit qu'à ses amis
DROP POLICY IF EXISTS "Send messages to friends" ON public.messages;
CREATE POLICY "Send messages to friends" ON public.messages FOR INSERT WITH CHECK (
  (select auth.uid()) = sender_id AND EXISTS (
    SELECT 1 FROM public.friendships f
    WHERE f.status = 'accepted'
      AND ((f.sender_id = (select auth.uid()) AND f.receiver_id = messages.receiver_id)
        OR (f.receiver_id = (select auth.uid()) AND f.sender_id = messages.receiver_id))
  )
);
CREATE INDEX IF NOT EXISTS messages_reply_idx ON public.messages (reply_to);
DROP POLICY IF EXISTS "Update own conversations" ON public.messages;
CREATE POLICY "Update own conversations" ON public.messages FOR UPDATE
  USING ((select auth.uid()) IN (sender_id, receiver_id)) WITH CHECK ((select auth.uid()) IN (sender_id, receiver_id));
-- on ne peut modifier que la lecture et la réaction, jamais le contenu ni les participants
REVOKE UPDATE ON public.messages FROM anon, authenticated;
GRANT UPDATE (read_at, reaction) ON public.messages TO authenticated;
DROP POLICY IF EXISTS "Delete own messages" ON public.messages;
CREATE POLICY "Delete own messages" ON public.messages FOR DELETE USING ((select auth.uid()) = sender_id);

-- Reprend les anciens « sons partagés » dans la messagerie (une seule fois).
-- L'ancienne app stockait aussi les messages texte seuls avec video_id = 'text_msg' :
-- ceux-là deviennent des messages sans son. Les ids « dz_123 » deviennent « dz123 ».
INSERT INTO public.messages (id, sender_id, receiver_id, body, track, reaction, created_at)
SELECT s.id, s.sender_id, s.receiver_id, NULLIF(s.message, ''),
       CASE WHEN s.video_id IS NULL OR s.video_id = 'text_msg' THEN NULL
            WHEN s.video_id ~ '^dz_?\d+$' THEN jsonb_build_object(
              'id', 'dz' || regexp_replace(s.video_id, '\D', '', 'g'),
              'deezerId', regexp_replace(s.video_id, '\D', '', 'g')::bigint,
              'title', s.title, 'artist', s.artist, 'cover', s.thumbnail)
            ELSE jsonb_build_object('id', s.video_id, 'videoId', s.video_id,
              'title', s.title, 'artist', s.artist, 'cover', s.thumbnail) END,
       CASE WHEN s.is_liked THEN '❤️' END, s.created_at
FROM public.shared_tracks s
WHERE s.sender_id IS NOT NULL AND s.receiver_id IS NOT NULL
  AND (NULLIF(s.message, '') IS NOT NULL OR (s.video_id IS NOT NULL AND s.video_id <> 'text_msg'))
ON CONFLICT (id) DO NOTHING;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
EXCEPTION WHEN others THEN NULL; END $$;
