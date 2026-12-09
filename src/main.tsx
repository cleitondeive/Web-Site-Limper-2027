import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        registrations.forEach((reg) => {
          reg.unregister().catch(() => {});
        });
      })
      .catch(() => {});
  } else {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let isReloadingForUpdate = false;

    // When a newly deployed Service Worker replaces an older active one, reload once so
    // the user immediately gets the fresh Admin & Storefront bundle instead of stale cache.
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || isReloadingForUpdate) return;
      isReloadingForUpdate = true;
      window.location.reload();
    });

    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        const checkUpdate = () => {
          registration.update().catch(() => {});
        };
        checkUpdate();
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            checkUpdate();
          }
        });
        window.setInterval(checkUpdate, 60 * 1000);
      },
      onRegisterError(error) {
        console.warn('[Limper MT PWA] Service worker registration error:', error);
      },
    });
  }
}

createRoot(document.getElementById('root')!).render(<App />);
