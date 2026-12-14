/*
 * Instellingen van Vite (de tool die het spel start en bouwt).
 */

import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 8080,
  },
  build: {
    // Phaser zelf is al groot, dus pas later waarschuwen.
    chunkSizeWarningLimit: 1500,
  },
});
