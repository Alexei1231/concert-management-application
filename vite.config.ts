/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages: relativní base ('./') funguje pro libovolný název repozitáře,
// protože aplikace používá HashRouter (viz docs/NESOULADY.md, R-09).
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts'],
  },
});
