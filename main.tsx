import { RemoteCodeEntry } from './components/RemoteCodeEntry';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { loadPreferences } from './sync/matchSyncService';
import { applyLayoutViewport } from './utils/layoutViewport';
import './index.css';

if (typeof window !== 'undefined') {
  try {
    registerSW({ immediate: true });
  } catch {
    // Service worker registration skipped if unsupported
  }
}

// /remote tanpa kode: minta kode yang tampil di Monitor.
const needsCode = /^\/remote\/?$/.test(window.location.pathname) && !/[?&](r|remote)=/.test(window.location.search);

applyLayoutViewport(loadPreferences().layoutChoice ?? 'auto');

createRoot(document.getElementById('root')!).render(needsCode ? <RemoteCodeEntry /> : <App />);
