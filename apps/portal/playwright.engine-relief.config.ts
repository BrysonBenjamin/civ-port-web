import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: /engine-relief-render-profiles\.spec\.ts/,
  timeout: 300_000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:5173",
    launchOptions: {
      args: [
        "--enable-unsafe-webgpu",
        "--ignore-gpu-blocklist",
      ],
    },
  },
  webServer: {
    command: "pnpm --filter @civ/engine exec vite --host 127.0.0.1 --port 5173",
    url: "http://127.0.0.1:5173/?env=sandbox",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
