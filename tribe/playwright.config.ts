import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 4315);   // hubs of the specs' own use PORT + 1 .. PORT + 4

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'off',
    screenshot: 'only-on-failure',
    launchOptions: { executablePath: process.env.E2E_CHROME || undefined, args: ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] },
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } }, grepInvert: /@small|@portrait/ },
    { name: 'portrait', use: { ...devices['Pixel 7'], browserName: 'chromium' }, grep: /@portrait/ },
    { name: 'small', use: { ...devices['Pixel 7'], browserName: 'chromium', viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, grep: /@small/ },
  ],
  // `node` runs the hub itself (not npx), so that stopping it leaves nothing on the port
  webServer: {
    command: `node -e "require('fs').rmSync('.rooms-e2e',{recursive:true,force:true})" && node node_modules/vite/bin/vite.js build && node --import tsx server/hub.ts --port ${PORT} --host 127.0.0.1 --no-qr --data .rooms-e2e --seed 7`,
    url: `http://127.0.0.1:${PORT}/healthz`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
