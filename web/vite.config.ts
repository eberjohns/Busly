import { defineConfig } from 'vitest/config';
import { loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

function requireSupabaseEnvInProd(): Plugin {
  return {
    name: 'require-supabase-env-in-prod',
    configResolved(config) {
      if (config.command !== 'build') return;
      const env = loadEnv(config.mode, config.root, 'VITE_');
      const useMock = env.VITE_USE_MOCK_API ?? process.env.VITE_USE_MOCK_API;
      const url = env.VITE_SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
      const key = env.VITE_SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY;
      if (useMock !== 'true' && (!url?.trim() || !key?.trim())) {
        throw new Error(
          'Production build requires VITE_USE_MOCK_API=true or both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY',
        );
      }
    },
  };
}

export default defineConfig({
  plugins: [
    requireSupabaseEnvInProd(),
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,txt}'],
        globIgnores: [
          '**/inter-cyrillic*',
          '**/inter-greek*',
          '**/inter-vietnamese*',
          '**/inter-latin-ext*',
        ],
      },
      manifest: {
        name: 'BUSLY',
        short_name: 'BUSLY',
        description:
          'Estimated bus arrival times for St. Thomas College (Autonomous), Thrissur.',
        theme_color: '#F1F2FD',
        background_color: '#F1F2FD',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
