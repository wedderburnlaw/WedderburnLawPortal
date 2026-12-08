import fs from 'fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  const BUILD_TIMESTAMP = Date.now();
  const BUILD_ID = `${BUILD_TIMESTAMP.toString(36)}-${Math.random().toString(36).substring(2, 6)}`;

  return {
    plugins: [
      react(), 
      tailwindcss(),
      {
        name: 'generate-version-json',
        buildStart() {
          const versionData = JSON.stringify({
            buildId: BUILD_ID,
            buildTime: new Date(BUILD_TIMESTAMP).toISOString(),
            version: '1.0.0'
          }, null, 2);
          try {
            fs.writeFileSync(path.resolve(__dirname, 'public', 'version.json'), versionData);
          } catch (e) {}
        },
        closeBundle() {
          const versionData = JSON.stringify({
            buildId: BUILD_ID,
            buildTime: new Date(BUILD_TIMESTAMP).toISOString(),
            version: '1.0.0'
          }, null, 2);
          try {
            fs.writeFileSync(path.resolve(__dirname, 'dist', 'version.json'), versionData);
          } catch (e) {}
        }
      },
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],
        manifest: {
          name: 'Dashboard App',
          short_name: 'Dashboard',
          description: 'Management Dashboard',
          theme_color: '#000000',
          background_color: '#000000',
          display: 'standalone',
          icons: [
            {
              src: '/images/logo.png',
              sizes: '192x192',
              type: 'image/png'
            },
            {
              src: '/images/logo.png',
              sizes: '512x512',
              type: 'image/png'
            }
          ]
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 10000000,
          cleanupOutdatedCaches: true,
          skipWaiting: true,
          clientsClaim: true,
          globIgnores: ['**/index.html', '**/*.html', '**/version.json'],
          navigateFallback: null,
          runtimeCaching: [
            {
              urlPattern: ({ request }) => request.mode === 'navigate',
              handler: 'NetworkOnly'
            }
          ]
        }
      })
    ],
    define: {
      '__APP_BUILD_ID__': JSON.stringify(BUILD_ID),
      '__APP_BUILD_TIME__': JSON.stringify(new Date(BUILD_TIMESTAMP).toISOString()),
      'process.env.SQUARE_APP_ID': JSON.stringify(
        process.env.SQUARE_APP_ID || 
        process.env.VITE_SQUARE_APP_ID || 
        process.env.SQUARE_APPLICATION_ID || 
        process.env.VITE_SQUARE_APPLICATION_ID || 
        ''
      ),
      'process.env.VITE_SQUARE_APP_ID': JSON.stringify(
        process.env.VITE_SQUARE_APP_ID || 
        process.env.SQUARE_APP_ID || 
        ''
      ),
    },
    build: {
      chunkSizeWarningLimit: 10000,
      rollupOptions: {
        output: {
          entryFileNames: `assets/[name]-[hash]-${BUILD_ID}.js`,
          chunkFileNames: `assets/[name]-[hash]-${BUILD_ID}.js`,
          assetFileNames: `assets/[name]-[hash]-${BUILD_ID}.[ext]`
        }
      }
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
