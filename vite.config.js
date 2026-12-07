/**
 * @file vite.config.js
 * @description Vite configuration for NOC Warriors.
 * Uses relative asset paths ('./') so the built bundle runs identically in
 * GitHub Pages, static HTTP servers, and Capacitor Android WebViews (APK/AAB).
 * Copies static game sprites from root `assets/` into `dist/assets/` while
 * placing hashed JS/CSS chunks in `dist/bundles/`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

/**
 * Vite plugin copying root `assets/` into `dist/assets/` after bundling.
 * Keeping game PNGs at root `assets/` ensures both raw static GitHub Pages
 * (`Deploy from branch`) and Vite/GitHub Actions builds (`dist/`) resolve
 * `./assets/*.png` with zero 404 errors.
 */
function copyStaticGameAssets() {
  return {
    name: 'copy-static-game-assets',
    closeBundle() {
      const srcDir = path.resolve('assets');
      const outDir = path.resolve('dist/assets');
      if (fs.existsSync(srcDir)) {
        fs.mkdirSync(outDir, { recursive: true });
        fs.cpSync(srcDir, outDir, { recursive: true });
      }
    }
  };
}

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'bundles',
    sourcemap: false
  },
  plugins: [copyStaticGameAssets()],
  server: {
    port: 5173,
    host: true
  }
});
