import { defineConfig } from "@playwright/test";
import "dotenv/config";

const baseURL = "http://127.0.0.1:3194";
export default defineConfig({
  testDir: "tests",
  reporter: "list",
  use: { baseURL, trace: "off" },
  webServer: {
    command: "npm run start -- -H 127.0.0.1 -p 3194",
    url: baseURL + "/api/health",
    env: { AUTH_URL: baseURL },
  },
});
