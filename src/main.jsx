import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';

const isNative = import.meta.env.VITE_IS_APP === 'true' || !!window.Capacitor || !!window.process?.versions?.electron;

if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD && !isNative) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  } else {
    navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister()));
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
