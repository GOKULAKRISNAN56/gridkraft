import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Register service worker on HTTPS web hosts (Capacitor bundles dist/ offline locally)
if ('serviceWorker' in navigator && import.meta.env.PROD && window.location.hostname !== 'localhost') {
  navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
    // Registration skipped if blocked by browser privacy settings
  });
}
