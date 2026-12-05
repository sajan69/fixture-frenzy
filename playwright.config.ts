import { defineConfig } from "@playwright/test";

const url = "http://127.0.0.1:4177";

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: url },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 4177",
    url,
    reuseExistingServer: false,
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    {
      name: "phone",
      use: { viewport: { width: 375, height: 812 }, hasTouch: true },
    },
  ],
});
