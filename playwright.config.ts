import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://localhost:${PORT}`;

// Shared by the app under test, the global setup and the helpers. Local dummies only.
const env = {
  DATABASE_URL:
    process.env.E2E_DATABASE_URL ??
    "postgresql://incident:local-dev-only@127.0.0.1:5432/incident_response_e2e_test",
  APP_URL: baseURL,
  BETTER_AUTH_SECRET: "e2e-only-secret-that-is-long-enough",
  MAIL_TRANSPORT: "smtp",
  MAIL_FROM: "Incident Response <noreply@example.com>",
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: process.env.SMTP_PORT ?? "1025",
  // A `.env` with an allow list would otherwise hold back the emails the tests wait for.
  EMAIL_ALLOWLIST: "",
  SIGNIN_MAX_FAILURES: "5",
  TEAM_TIME_ZONE: "Asia/Kolkata",
};
Object.assign(process.env, env);

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    // Runs first, while there are no incidents.
    {
      name: "empty-database",
      testMatch: "empty-lists.spec.ts",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "chromium",
      testIgnore: ["empty-lists.spec.ts", "mail-outage.spec.ts", "follow-through.spec.ts"],
      grepInvert: /@alone/,
      dependencies: ["empty-database"],
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "phone",
      testMatch: [
        "declare.spec.ts",
        "current-picture.spec.ts",
        "status-updates.spec.ts",
        "status-emails.spec.ts",
        "touch-targets.spec.ts",
        "follow-ups.spec.ts",
        "long-names.spec.ts",
      ],
      grep: /E2E-0[4568]|touch targets|@phone/,
      grepInvert: /@alone/,
      dependencies: ["empty-database"],
      use: { ...devices["iPhone 13"] },
    },
    // One at a time: these measure where a row is on a page that lists every test's follow-ups.
    {
      name: "alone",
      grep: /@alone/,
      dependencies: ["chromium", "phone"],
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "alone-phone",
      grep: /@alone/,
      dependencies: ["alone"],
      use: { ...devices["iPhone 13"] },
    },
    // Runs after the others and alone: while it makes sending fail, no other test could send mail.
    {
      name: "mail-outage",
      testMatch: "mail-outage.spec.ts",
      dependencies: ["alone-phone"],
      use: { ...devices["Desktop Chrome"] },
    },
    // Runs last and alone: it empties the database, to count its own follow-ups only.
    {
      name: "follow-through",
      testMatch: "follow-through.spec.ts",
      dependencies: ["mail-outage"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `${baseURL}/api/health`,
    env,
    timeout: 180_000,
    // Lets a server started by hand be reused between local runs.
    reuseExistingServer: !process.env.CI,
  },
});
