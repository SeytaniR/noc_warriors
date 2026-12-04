/**
 * @file vite.config.js
 * @description Vite configuration for NOC Warriors.
 * Uses relative asset paths ('./') so the built bundle runs identically
 * in standard web servers and Capacitor Android WebViews (APK/AAB).
 */
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false
  },
  server: {
    port: 5173,
    host: true
  }
});
