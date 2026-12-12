import { Database } from 'lucide-react';
import { presenceOf } from '../../state/social';
import { timeAgo } from '../../lib/format';
import { Avatar, cx } from '../ui/primitives';

// Avatar + pastille de présence
export function PresenceAvatar({ p, size = 44 }) {
  const pr = presenceOf(p);
  const dot = Math.max(10, Math.round(size * 0.26));
  return (
    <div className="relative shrink-0">
      <Avatar value={p?.avatar} name={p?.name || ''} size={size} />
      <span
        className={cx('absolute bottom-0 right-0 rounded-full border-[2.5px] border-[var(--bg)]', pr === 'offline' ? 'bg-zinc-500' : 'bg-accent', pr === 'listening' && 'shadow-[0_0_10px_var(--accent)]')}
        style={{ width: dot, height: dot }}
      />
    </div>
  );
}

// « En écoute : … », « En ligne », « Vu il y a 2 h »
export function presenceText(p) {
  const pr = presenceOf(p);
  if (pr === 'listening') return `♪ ${p.nowPlaying}`;
  if (pr === 'online') return 'En ligne';
  return p?.lastSeen ? `Vu ${timeAgo(p.lastSeen)}` : 'Hors ligne';
}

// Base Supabase pas encore mise à jour
export function SchemaNotice() {
  return (
    <div className="glass relative mb-8 overflow-hidden rounded-3xl border border-amber-400/30 p-5">
      <div className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-amber-400/20 blur-3xl" />
      <div className="relative flex gap-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-400/20 text-amber-300">
          <Database className="h-5 w-5" />
        </span>
        <div className="min-w-0 text-sm">
          <div className="text-base font-bold">La base de données n’est pas à jour</div>
          <p className="mt-1 text-ink-2">
            La messagerie et la présence en ligne ont besoin de nouvelles tables. Ouvre Supabase → <b>SQL Editor</b>, colle le contenu du fichier{' '}
            <code className="rounded bg-[var(--chip)] px-1.5 py-0.5 text-xs">supabase_schema.sql</code> et clique sur <b>Run</b>. Le script peut être relancé sans risque.
          </p>
        </div>
      </div>
    </div>
  );
}
