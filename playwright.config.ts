import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, defineConfig } from '@playwright/test';

function resolveChromiumExecutable(): string | undefined {
  try {
    const defaultExe = chromium.executablePath();
    if (defaultExe && fs.existsSync(defaultExe)) {
      return undefined; // Default bundled browser exists
    }
  } catch {
    // Fallback below
  }

  const cacheRoot = path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright');
  if (!fs.existsSync(cacheRoot)) return undefined;

  const dirs = fs
    .readdirSync(cacheRoot)
    .filter((d) => d.startsWith('chromium_headless_shell-'))
    .sort()
    .reverse();

  for (const dir of dirs) {
    const candidate = path.join(
      cacheRoot,
      dir,
      'chrome-headless-shell-mac-arm64',
      'chrome-headless-shell'
    );
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

const fallbackExecutable = resolveChromiumExecutable();

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45000,
  workers: 2,
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    trace: 'retain-on-failure',
    launchOptions: fallbackExecutable ? { executablePath: fallbackExecutable } : undefined
  },
  webServer: {
    command: 'npx vite --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 20000
  }
});
