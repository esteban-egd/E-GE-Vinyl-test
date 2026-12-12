import { motion } from 'motion/react';
import { lazy, Suspense, useEffect, useRef } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { SettingsProvider } from './state/settings';
import { AuthProvider, useAuth } from './state/auth';
import { LibraryProvider } from './state/library';
import { PlayerProvider, usePlayer } from './state/player';
import { SocialProvider } from './state/social';
import { UIProvider } from './state/ui';
import GlassSidebar from './components/shell/GlassSidebar';
import MobileDock from './components/shell/MobileDock';
import MiniPlayer from './components/shell/MiniPlayer';
import { useCoverColor } from './components/player/hooks';
import { useSettings } from './state/settings';
import Welcome from './pages/Welcome';
import { CursorLens, LiquidFilter, PointerHalo, VinylScroll } from './components/ui/fx';
import Home from './pages/Home';
import NowPlaying from './pages/NowPlaying';

const Search = lazy(() => import('./pages/Search'));
const Explore = lazy(() => import('./pages/Explore'));
const Genre = lazy(() => import('./pages/Genre'));
const Artist = lazy(() => import('./pages/Artist'));
const Album = lazy(() => import('./pages/Album'));
const Playlist = lazy(() => import('./pages/Playlist'));
const Library = lazy(() => import('./pages/Library'));
const Profile = lazy(() => import('./pages/Profile'));
const UserPage = lazy(() => import('./pages/UserPage'));
const Friends = lazy(() => import('./pages/Friends'));
const Messages = lazy(() => import('./pages/Messages'));
const Settings = lazy(() => import('./pages/Settings'));

export default function App() {
  return (
    <HashRouter>
      <SettingsProvider>
        <AuthProvider>
          <LibraryProvider>
            <PlayerProvider>
              <SocialProvider>
                <UIProvider>
                  <LiquidFilter />
                  <Gate />
                  <CursorLens />
                  <Toaster
                    position="top-center"
                    toastOptions={{
                      duration: 2600,
                      className: '!glass-strong !rounded-2xl !text-sm !font-medium',
                      style: { background: 'var(--glass-strong)', color: 'var(--ink)', backdropFilter: 'blur(30px)', border: '1px solid var(--glass-border)' },
                    }}
                  />
                </UIProvider>
              </SocialProvider>
            </PlayerProvider>
          </LibraryProvider>
        </AuthProvider>
      </SettingsProvider>
    </HashRouter>
  );
}

function Gate() {
  const { loading, me } = useAuth();
  if (loading)
    return (
      <div className="grid h-dvh place-items-center">
        <div className="ambient" />
        <div className="relative h-10 w-10 animate-spin rounded-full border-2 border-[var(--line)] border-t-accent" />
      </div>
    );
  if (!me) return <Welcome />;
  return <Shell />;
}

function Shell() {
  const { current, toggle, next, prev, seek } = usePlayer();
  const { ambient } = useSettings();
  useCoverColor(current?.cover, ambient);
  const loc = useLocation();
  const navigate = useNavigate();
  const mainRef = useRef(null);
  const onNow = loc.pathname === '/now';

  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
    window.scrollTo(0, 0); // mobile : c'est la page entière qui défile
  }, [loc.pathname]);

  // Raccourcis clavier
  useEffect(() => {
    const k = (e) => {
      if (e.target.closest('input, textarea, [contenteditable]')) return;
      if (e.code === 'Space') (e.preventDefault(), toggle());
      else if (e.key === '/') (e.preventDefault(), navigate('/search'));
      else if (e.shiftKey && e.key === 'ArrowRight') next();
      else if (e.shiftKey && e.key === 'ArrowLeft') prev();
      else if (e.key === 'n') navigate('/now');
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [toggle, next, prev, seek, navigate]);

  return (
    // Mobile : la page entière défile (Safari peut alors réduire ses barres et le contenu passe
    // dessous, sous l'encoche et la barre d'accueil). Ordinateur : zone de défilement interne.
    <div className="relative flex min-h-dvh md:h-dvh md:overflow-hidden">
      <div className="ambient" />
      <div aria-hidden className="status-veil md:hidden" />
      <PointerHalo />
      <GlassSidebar />
      <div className="relative z-10 min-w-0 flex-1">
      <main ref={mainRef} className="scroll-area overflow-x-clip md:h-full md:overflow-y-auto md:overflow-x-hidden">
        <div className={`mx-auto w-full max-w-[1500px] px-4 pt-safe md:px-8 ${current && !onNow ? 'pb-40 md:pb-32' : 'pb-24 md:pb-10'}`}>
          <div className="pt-3 md:pt-8">
            <Suspense fallback={<div className="skeleton h-40 rounded-3xl" />}>
              <motion.div key={loc.pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}>
              <Routes location={loc}>
                <Route path="/" element={<Home />} />
                <Route path="/now" element={<NowPlaying />} />
                <Route path="/search" element={<Search />} />
                <Route path="/explore" element={<Explore />} />
                <Route path="/genre/:id" element={<Genre />} />
                <Route path="/artist/:id" element={<Artist />} />
                <Route path="/album/:id" element={<Album />} />
                <Route path="/playlist/:id" element={<Playlist />} />
                <Route path="/library" element={<Library />} />
                <Route path="/library/:tab" element={<Library />} />
                <Route path="/me" element={<Profile />} />
                <Route path="/u/:id" element={<UserPage />} />
                <Route path="/friends" element={<Friends />} />
                <Route path="/messages" element={<Messages />} />
                <Route path="/messages/:id" element={<Messages />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              </motion.div>
            </Suspense>
          </div>
        </div>
      </main>

      {/* vinyle indicateur de défilement (touche du portfolio) */}
      {!onNow && (
        <div className="hidden md:block">
          <VinylScroll scroller={mainRef} watch={loc.pathname} className={current ? 'bottom-32' : 'bottom-6'} />
        </div>
      )}

      {/* Couche flottante bas d'écran : mini-lecteur + dock mobile */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 px-3 pb-[max(8px,env(safe-area-inset-bottom))] md:absolute md:items-stretch md:px-8 md:pb-4">
        {!onNow && <MiniPlayer />}
        <MobileDock />
      </div>
      </div>
    </div>
  );
}
