import { defineConfig } from '@playwright/test';

// E2E průchod scénáři TS-01 až TS-06 (docs/TESTOVACI_SCENARE.md) nad buildnutou aplikací.
// Lokálně se používá nainstalovaný Microsoft Edge (bez stahování prohlížeče).
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173/',
    channel: process.env.PW_CHANNEL ?? 'msedge',
    locale: 'cs-CZ',
    timezoneId: 'Europe/Prague',
    viewport: { width: 1280, height: 900 },
  },
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/',
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
