const { defineConfig, devices } = require("@playwright/test");

const PORT = 4173;

module.exports = defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
    { name: "android-chrome", use: { ...devices["Pixel 7"] } },
    // Safari's engine, not Safari itself: a real iPhone can still behave differently.
    { name: "desktop-safari", use: { ...devices["Desktop Safari"] } },
    { name: "iphone-safari", use: { ...devices["iPhone 15"] } },
  ],
  webServer: {
    command: "node tests/server.js",
    env: { PORT: String(PORT) },
    port: PORT,
    reuseExistingServer: false,
  },
});
