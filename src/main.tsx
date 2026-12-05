import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

try {
  registerSW({
    immediate: true,
    onOfflineReady() {
      // Service worker ready for offline shell support
    },
  });
} catch {
  // Ignore SW registration failures in restricted browser contexts
}

createRoot(document.getElementById('root')!).render(<App />);
