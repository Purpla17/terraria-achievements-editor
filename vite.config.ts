/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/**
 * Production-only Content Security Policy. `connect-src 'none'` makes the browser
 * itself refuse any fetch/XHR/WebSocket from the page, so save files and
 * SteamIDs cannot be sent anywhere. It is not applied in dev because Vite's hot
 * reload needs a WebSocket and inline scripts.
 */
function contentSecurityPolicy(): Plugin {
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "worker-src 'self'",
    "connect-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');

  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
        injectTo: 'head-prepend',
      },
    ],
  };
}

export default defineConfig({
  // Relative asset URLs work both at a domain root (Cloudflare Pages) and under
  // a repository sub-path (GitHub Pages).
  base: './',
  plugins: [react(), tailwindcss(), contentSecurityPolicy()],
  // Lets src/lib/blank.ts embed the blank save with `?inline`.
  assetsInclude: ['**/*.dat'],
  worker: { format: 'es' },
  build: { modulePreload: { polyfill: false } },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
