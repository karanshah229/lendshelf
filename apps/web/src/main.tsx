// The platform first: the core's stores and Firebase client read it as they load.
import './platform-setup';
import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app';
import { registerServiceWorker } from './features/pwa/register-sw';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

void registerServiceWorker();
