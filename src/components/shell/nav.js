import { Compass, Home, Library, Settings, Users, Disc3, UserRound, MessageCircle } from 'lucide-react';

export const NAV = [
  { to: '/', label: 'Accueil', icon: Home, end: true },
  { to: '/explore', label: 'Explorer', icon: Compass },
  { to: '/now', label: 'Platine', icon: Disc3 },
  { to: '/library', label: 'Bibliothèque', icon: Library },
  { to: '/friends', label: 'Amis', icon: Users, cloud: true },
  { to: '/messages', label: 'Messages', icon: MessageCircle, cloud: true },
  { to: '/me', label: 'Profil', icon: UserRound },
  { to: '/settings', label: 'Réglages', icon: Settings },
];
