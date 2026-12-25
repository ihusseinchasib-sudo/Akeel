import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        manifestFilename: 'manifest.json',
        includeAssets: [],
        manifest: ({
          id: '/',
          name: 'Akeel',
          short_name: 'Akeel',
          description: 'تطبيق Akeel الذكي لقياس وحساب السعرات الحرارية بدقة وسهولة',
          lang: 'ar',
          dir: 'rtl',
          theme_color: '#0b1707',
          background_color: '#0b1707',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icon-maskable-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/apple-touch-icon.png',
              sizes: '180x180',
              type: 'image/png',
              purpose: 'any',
            },
          ],
          widgets: [
            {
              name: 'إجمالي سعرات اليوم',
              short_name: 'سعرات اليوم',
              description: 'ويدجت عرض إجمالي السعرات والماكروز اليومية لتطبيق Akeel',
              tag: 'akeel-calorie-widget',
              template: 'widget-template',
              ms_ac_template: '/widget-template.json',
              data: '/widget-data.json',
              type: 'text/html',
              screenshots: [
                {
                  src: '/icon-512.png',
                  sizes: '512x512',
                  type: 'image/png',
                  label: 'ويدجت سعرات اليوم',
                },
              ],
            },
          ],
        } as any),
        workbox: {
          importScripts: ['/sw-widget.js'],
          cleanupOutdatedCaches: true,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: [
            '**/assets/aistudio/**',
            '**/assets/images/**',
            '**/server.cjs*',
          ],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/robots\.txt$/,
            /^\/sitemap\.xml$/,
            /^\/llms\.txt$/,
            /^\/llms-full\.txt$/,
            /^\/ai-context\.json$/,
            /^\/assets\//,
          ],
          runtimeCaching: [
            {
              urlPattern: /^\/assets\/images\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'akeel-fallback-images',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: false,
      watch: null,
    },
  };
});
