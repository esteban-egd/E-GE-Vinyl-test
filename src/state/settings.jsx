import { createContext, useContext, useEffect, useMemo, useState } from 'react';

export const ACCENTS = [
  { name: 'Menthe', value: '#22e584' },
  { name: 'Lavande', value: '#8b7bff' },
  { name: 'Braise', value: '#ff7a45' },
  { name: 'Lagon', value: '#2ad4e0' },
  { name: 'Rose', value: '#ff5c9a' },
  { name: 'Or', value: '#f5c542' },
];

export const PLINTH_STYLES = [
  { id: 'glass', name: 'Verre', preview: 'linear-gradient(150deg, rgb(255 255 255 / .18), rgb(255 255 255 / .04))' },
  { id: 'walnut', name: 'Noyer', preview: 'linear-gradient(160deg, #7a4a2a, #36200f)' },
  { id: 'alu', name: 'Alu brossé', preview: 'linear-gradient(150deg, #d8dbde, #8f9398)' },
  { id: 'carbon', name: 'Carbone', preview: 'repeating-linear-gradient(45deg, #151617 0 4px, #1f2022 4px 8px)' },
];

export const VINYL_STYLES = [
  { id: 'black', name: 'Noir classique' },
  { id: 'smoke', name: 'Fumé translucide' },
  { id: 'color', name: 'Couleur de la pochette' },
  { id: 'marble', name: 'Marbré' },
];

const DEFAULTS = {
  theme: 'dark', // 'dark' | 'light'
  accent: ACCENTS[0].value,
  rpm: 33, // 33 | 45
  vinylStyle: 'black',
  plinth: 'glass',
  autoplay: true, // enchaîne sur une radio quand la file est vide
  sidebarOpen: false,
  ambient: true, // halo de couleur issu de la pochette
  needleSound: true, // léger crépitement à la pose du diamant
  fx: true, // curseur lentille, relief des pochettes, halo qui suit la souris
};

const KEY = 'egev.settings';
const Ctx = createContext(null);

const inkFor = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#06120b' : '#ffffff';
};

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => {
    try {
      return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    } catch {
      return DEFAULTS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {}
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.style.setProperty('--accent', settings.accent);
    root.style.setProperty('--accent-ink', inkFor(settings.accent));
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', settings.theme === 'light' ? '#e9ecef' : '#050607');
  }, [settings]);

  const value = useMemo(
    () => ({
      ...settings,
      set: (patch) => setSettings((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) })),
      reset: () => setSettings(DEFAULTS),
    }),
    [settings]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSettings = () => useContext(Ctx);
