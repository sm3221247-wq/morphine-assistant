import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { copyFileSync, mkdirSync, existsSync, writeFileSync } from 'fs';
import { buildSync } from 'esbuild';

function copyAssetsAndBuildPageBridge() {
  return {
    name: 'copy-assets-and-page-bridge',
    closeBundle() {
      const distDir = resolve(__dirname, 'dist');
      const stylesDir = resolve(distDir, 'styles');
      const contentDir = resolve(distDir, 'content');
      if (!existsSync(stylesDir)) mkdirSync(stylesDir, { recursive: true });
      if (!existsSync(contentDir)) mkdirSync(contentDir, { recursive: true });

      // Copy manifest
      copyFileSync(resolve(__dirname, 'manifest.json'), resolve(distDir, 'manifest.json'));

      // Copy rules
      const rulesFile = resolve(__dirname, 'rules.json');
      if (existsSync(rulesFile)) copyFileSync(rulesFile, resolve(distDir, 'rules.json'));

      // Copy CSS
      const uiCss = resolve(__dirname, 'content/ui/styles.css');
      if (existsSync(uiCss)) {
        copyFileSync(uiCss, resolve(stylesDir, 'content.css'));
      }

      // Build pageBridge.js into dist/content/pageBridge.js (pure standalone script)
      buildSync({
        entryPoints: [resolve(__dirname, 'content/automation/pageBridge.ts')],
        outfile: resolve(contentDir, 'pageBridge.js'),
        bundle: true,
        minify: false,
        format: 'iife',
        target: 'es2020',
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), copyAssetsAndBuildPageBridge()],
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
    emptyOutDir: false,
    sourcemap: true,
    lib: {
      entry: resolve(__dirname, 'content/index.tsx'),
      name: 'Free4TalkWingman',
      formats: ['iife'],
      fileName: () => 'content/index.js',
    },
    rollupOptions: {
      output: {
        extend: true,
        assetFileNames: (asset) => {
          if (asset.name?.endsWith('.css')) return 'styles/content.css';
          return 'assets/[name][extname]';
        },
      },
    },
  },
});
