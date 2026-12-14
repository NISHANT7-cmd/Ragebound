import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    build: {
      cssCodeSplit: false,
      modulePreload: false,
      rollupOptions: {
        output: {
          format: 'iife',
          inlineDynamicImports: true,
          entryFileNames: 'assets/game.js',
          chunkFileNames: 'assets/[name].js',
          assetFileNames: (assetInfo) => {
            if (assetInfo.name && assetInfo.name.endsWith('.css')) {
              return 'assets/game.css';
            }
            return 'assets/[name][extname]';
          },
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      // Convert built index.html script/style tags to classic defer script & plain stylesheet
      // so dist/index.html runs both on CrazyGames CDN subpaths AND when opened directly via file://
      {
        name: 'crazygames-classic-html',
        apply: 'build',
        transformIndexHtml: {
          order: 'post',
          handler(html) {
            return html
              .replace(
                /<script\s+type="module"\s+crossorigin\s+src="([^"]+)"><\/script>/g,
                '<script defer src="$1"></script>'
              )
              .replace(
                /<script\s+type="module"\s+src="([^"]+)"><\/script>/g,
                '<script defer src="$1"></script>'
              )
              .replace(
                /<link\s+rel="stylesheet"\s+crossorigin\s+href="([^"]+)">/g,
                '<link rel="stylesheet" href="$1">'
              );
          },
        },
      },
      // Copies src/assets into dist/ and strips unused workspace screenshot uploads
      // so CrazyGames upload bundles stay minimal and fast.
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
          const unusedUploads = path.resolve(distDir, 'assets/aistudio');
          if (fs.existsSync(unusedUploads)) {
            fs.rmSync(unusedUploads, {recursive: true, force: true});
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
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
