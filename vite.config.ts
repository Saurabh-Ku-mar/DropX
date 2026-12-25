import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: [
          'favicon.ico',
          'icon.svg',
          'apple-touch-icon.png',
          'site.webmanifest',
          'og-dropx.jpg',
          'pwa-maskable-192x192.png',
        ],
        manifest: {
          id: '/',
          name: 'DropX',
          short_name: 'DropX',
          description:
            'Share files instantly with DropX. Transfer documents using QR codes, edit PDFs, use local Wi-Fi file sharing and print documents through a simple browser-based platform.',
          theme_color: '#070B14',
          background_color: '#070B14',
          display: 'standalone',
          display_override: ['standalone', 'minimal-ui'],
          orientation: 'any',
          start_url: '/',
          scope: '/',
          lang: 'en',
          categories: ['utilities', 'productivity'],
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
              src: '/pwa-maskable-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: [
            {
              name: 'Send Files',
              short_name: 'Send',
              description: 'Start a direct peer-to-peer file transfer',
              url: '/send',
              icons: [{src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png'}],
            },
            {
              name: 'Receive Files',
              short_name: 'Receive',
              description: 'Join a session by code or QR scan',
              url: '/receive',
              icons: [{src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png'}],
            },
            {
              name: 'PDF Tools',
              short_name: 'PDF',
              description: 'Merge, split, rotate, and edit PDFs offline',
              url: '/documents',
              icons: [{src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png'}],
            },
            {
              name: 'Smart Print',
              short_name: 'Print',
              description: 'Submit a CSC print job with live pricing',
              url: '/print',
              icons: [{src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png'}],
            },
          ],
        },
        workbox: {
          skipWaiting: false,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          // Precache app shell, bundles, icons, and offline PDF.js worker (.mjs) — never private data
          globPatterns: ['index.html', '**/*.{js,mjs,css,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/404.html', '**/_spa.html'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [
            /^\/api(?:\/|$)/,
            /^\/ws(?:\/|$)/,
            /^\/session(?:\/|$)/,
            /^\/hi\/session(?:\/|$)/,
            /^\/operator(?:\/|$)/,
            /^\/hi\/operator(?:\/|$)/,
            /^\/customer(?:\/|$)/,
            /^\/hi\/customer(?:\/|$)/,
            /^\/history(?:\/|$)/,
            /^\/hi\/history(?:\/|$)/,
            /^\/upi\/dashboard(?:\/|$)/,
            /^\/hi\/upi\/dashboard(?:\/|$)/,
            /^\/upi\/admin(?:\/|$)/,
            /^\/hi\/upi\/admin(?:\/|$)/,
            /^\/robots\.txt$/,
            /^\/sitemap\.xml$/,
            /^\/site\.webmanifest$/,
          ],
          runtimeCaching: [
            {
              // Never cache API calls, authentication, print uploads, SSE streams, or private workspaces
              urlPattern: ({url}) =>
                url.pathname.startsWith('/api/') ||
                url.pathname.startsWith('/ws') ||
                url.pathname.startsWith('/session') ||
                url.pathname.startsWith('/hi/session') ||
                url.pathname.startsWith('/operator') ||
                url.pathname.startsWith('/hi/operator') ||
                url.pathname.startsWith('/customer') ||
                url.pathname.startsWith('/hi/customer') ||
                url.pathname.startsWith('/history') ||
                url.pathname.startsWith('/hi/history') ||
                url.pathname.startsWith('/upi/dashboard') ||
                url.pathname.startsWith('/hi/upi/dashboard') ||
                url.pathname.startsWith('/upi/admin') ||
                url.pathname.startsWith('/hi/upi/admin'),
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'dropx-google-fonts-css',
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
                cacheName: 'dropx-google-fonts-woff',
                expiration: {
                  maxEntries: 20,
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
          enabled: true,
          type: 'module',
        },
      }),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
