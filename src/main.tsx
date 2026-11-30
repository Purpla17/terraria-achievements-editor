import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { DesktopOnly } from './components/DesktopOnly.tsx';
import { isMobileDevice } from './lib/device.ts';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isMobileDevice(navigator) ? <DesktopOnly /> : <App />}</StrictMode>,
);
