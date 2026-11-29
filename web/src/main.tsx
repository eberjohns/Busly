import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { apiClient } from './api/client';
import { App } from './App';
import './index.css';
import { flushOutbox } from './storage/outboxStore';
import { capturePilotCodeFromUrl } from './storage/pilot';
import { hydratePreferencesFromIdb } from './storage/preferences';

capturePilotCodeFromUrl();
void hydratePreferencesFromIdb();

registerSW({ immediate: true });

// Flush outbox on app start, online, and visibilitychange -> visible
void flushOutbox(apiClient);
window.addEventListener('online', () => {
  void flushOutbox(apiClient);
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    void flushOutbox(apiClient);
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
