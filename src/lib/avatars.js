import capybara from '../assets/avatars/capybara.jpg';
import cyberCat from '../assets/avatars/cyber_cat.jpg';
import raccoon from '../assets/avatars/raccoon.jpg';
import redPanda from '../assets/avatars/red_panda.jpg';
import polarFox from '../assets/avatars/polar_fox.jpg';

export const PRESETS = {
  capybara: { name: 'Capybara', src: capybara },
  cyber_cat: { name: 'Chat cyber', src: cyberCat },
  raccoon: { name: 'Raton', src: raccoon },
  red_panda: { name: 'Panda roux', src: redPanda },
  polar_fox: { name: 'Renard polaire', src: polarFox },
};

// « preset:xxx » → image fournie ; URL http(s) → telle quelle ; sinon null (initiales)
export const avatarSrc = (value) => {
  if (!value) return null;
  if (value.startsWith('preset:')) return PRESETS[value.slice(7)]?.src || null;
  return /^https?:|^data:/.test(value) ? value : null;
};

// Dégradé stable dérivé d'une chaîne (pour avatars sans image et bannières)
export const hueOf = (s = '') => {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
};
export const gradientOf = (s) => {
  const h = hueOf(s);
  return `linear-gradient(135deg, hsl(${h} 70% 55%), hsl(${(h + 60) % 360} 70% 40%))`;
};
