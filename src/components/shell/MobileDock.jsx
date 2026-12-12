import { NavLink } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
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

const SPRING = { type: 'spring', stiffness: 520, damping: 34, mass: 0.7 };

// Dock flottant compact en verre liquide (mobile) : l'onglet actif est une goutte de verre
// qui glisse d'un onglet à l'autre et s'élargit pour montrer son nom.
export default function MobileDock() {
  const { incoming, unread } = useSocial();
  return (
    <nav className="dock pointer-events-auto flex h-[52px] items-center gap-0.5 p-[5px] md:hidden" aria-label="Navigation">
      {ITEMS.map((it) => (
        <NavLink key={it.to} to={it.to} end={it.end} aria-label={it.label} className="relative">
          {({ isActive }) => (
            <motion.span layout transition={SPRING} whileTap={{ scale: 0.86 }} className="relative flex h-[42px] items-center justify-center rounded-full px-3">
              {isActive && <motion.span layoutId="dock-blob" className="dock-blob" transition={SPRING} />}
              <it.icon className={cx('relative h-[20px] w-[20px] shrink-0 transition-colors', isActive ? 'text-accent' : 'text-ink-2')} strokeWidth={isActive ? 2.4 : 2} />
              <AnimatePresence initial={false}>
                {isActive && (
                  <motion.span
                    key="label"
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: 'auto', opacity: 1 }}
                    exit={{ width: 0, opacity: 0 }}
                    transition={SPRING}
                    className="relative overflow-hidden whitespace-nowrap pl-1.5 text-[12.5px] font-semibold text-ink"
                  >
                    {it.label}
                  </motion.span>
                )}
              </AnimatePresence>
              {it.to === '/me' && incoming.length + unread > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent ring-2 ring-[var(--bg)]" />}
            </motion.span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
