import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// null = pas de backend configuré : l'app fonctionne en mode local (IndexedDB).
export const supabase = url && key ? createClient(url, key) : null;
export const hasCloud = !!supabase;
