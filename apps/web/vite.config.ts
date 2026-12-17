import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

// The app is served from https://<user>.github.io/buecher/ on GitHub Pages.
const PAGES_BASE = '/buecher/';

export default defineConfig(({ command }) => {
  const base = command === 'build' ? PAGES_BASE : '/';

  return {
    base,
    build: { target: 'es2022' },
    plugins: [
      VitePWA({
        registerType: 'autoUpdate',
        pwaAssets: { config: true },
        manifest: {
          name: 'Bücher',
          short_name: 'Bücher',
          description: 'Verwalte deine Bücher und deine Wunschliste.',
          lang: 'de',
          display: 'standalone',
          orientation: 'portrait',
          theme_color: '#a65940',
          background_color: '#ffffff',
          start_url: base,
          scope: base,
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
          navigateFallback: `${base}index.html`,
        },
      }),
    ],
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.ts'],
      setupFiles: ['src/test/setup.ts'],
    },
  };
});
