import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { copyFileSync, mkdirSync, existsSync } from 'fs';

function copyManifest() {
  return {
    name: 'copy-manifest',
    closeBundle() {
      const distDir = resolve(__dirname, 'dist');
      if (!existsSync(distDir)) mkdirSync(distDir, { recursive: true });
      copyFileSync(resolve(__dirname, 'manifest.json'), resolve(distDir, 'manifest.json'));
      const rulesFile = resolve(__dirname, 'rules.json');
      if (existsSync(rulesFile)) copyFileSync(rulesFile, resolve(distDir, 'rules.json'));
    },
  };
}

export default defineConfig({
  base: '',
  plugins: [react(), copyManifest()],
  resolve: {
    alias: {
      '@shared': resolve(__dirname, '../shared'),
    },
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    modulePreload: false,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'popup/popup.html'),
        background: resolve(__dirname, 'background/service-worker.ts'),
        offscreen: resolve(__dirname, 'offscreen/offscreen.html'),
      },
      output: {
        entryFileNames: (chunk) => {
          const names: Record<string, string> = {
            background: 'background/service-worker.js',
            offscreen: 'offscreen/offscreen.js',
          };
          return names[chunk.name] ?? `[name]/[name].js`;
        },
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: (asset) => {
          if (asset.name?.endsWith('.css')) return 'styles/[name][extname]';
          return 'assets/[name]-[hash][extname]';
        },
      },
    },
  },
});
