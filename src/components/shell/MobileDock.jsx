import { NavLink } from 'react-router-dom';
import { motion } from 'motion/react';
import { Compass, Home, Library, Search, UserRound } from 'lucide-react';
import { cx } from '../ui/primitives';
import { useSocial } from '../../state/social';

const ITEMS = [
  { to: '/', icon: Home, label: 'Accueil', end: true },
  { to: '/search', icon: Search, label: 'Recherche' },
  { to: '/explore', icon: Compass, label: 'Explorer' },
  { to: '/library', icon: Library, label: 'Biblio' },
  { to: '/me', icon: UserRound, label: 'Profil' },
];

// Dock flottant en verre (mobile)
export default function MobileDock() {
  const { incoming, unread } = useSocial();
  return (
    <nav className="glass-strong pointer-events-auto mx-auto flex h-[64px] w-full max-w-md items-center justify-around rounded-[26px] px-2 md:hidden" aria-label="Navigation">
      {ITEMS.map((it) => (
        <NavLink key={it.to} to={it.to} end={it.end} aria-label={it.label} className="relative flex h-12 w-14 flex-col items-center justify-center">
          {({ isActive }) => (
            <>
              {isActive && <motion.span layoutId="dock-active" className="absolute inset-0 rounded-[18px] bg-[var(--chip-hover)]" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              <it.icon className={cx('relative h-[22px] w-[22px] transition', isActive ? 'text-ink' : 'text-ink-3')} strokeWidth={isActive ? 2.4 : 2} />
              {it.to === '/me' && incoming.length + unread > 0 && <span className="absolute right-3 top-2 h-2 w-2 rounded-full bg-accent" />}
              {isActive && <span className="absolute -bottom-1 h-1 w-1 rounded-full bg-accent" />}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
