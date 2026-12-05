import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 4245);
// WebGL must work headless: software GL through SwiftShader. `E2E_CHROME` points at a system Chrome when the bundled Chromium is missing.
const ARGS = [
  '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
];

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
    launchOptions: { executablePath: process.env.E2E_CHROME || undefined, args: ARGS },
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } }, grepInvert: /@small|@portrait/ },
    { name: 'portrait', use: { ...devices['Pixel 7'], browserName: 'chromium' }, grep: /@portrait/ },
    { name: 'small', use: { ...devices['Pixel 7'], browserName: 'chromium', viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, grep: /@small/ },
  ],
  webServer: {
    command: `node -e "require('fs').rmSync('.rooms-e2e',{recursive:true,force:true})" && npx vite build && npx tsx server/hub.ts --port ${PORT} --host 127.0.0.1 --no-qr --data .rooms-e2e`,
    url: `http://127.0.0.1:${PORT}/healthz`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
